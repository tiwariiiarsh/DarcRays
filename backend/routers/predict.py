"""routers/predict.py  —  Real-time scoring endpoints"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator
from typing import Dict, List, Optional
import logging
import numpy as np
import pandas as pd

from core.scorer import score_user
from core.model_loader import ModelStore

router = APIRouter(tags=["Scoring"])
logger = logging.getLogger(__name__)

MAX_FEATURE_KEYS = 300  # sanity cap on input dict size

# ── GMM component → human-readable cluster label ─────────────────────────────
CLUSTER_LABELS = {
    0: "Low Risk — High Savings",
    1: "Medium Risk — Average Income",
    2: "High Risk — High Debt",
    3: "Very Low Risk — High Income",
    4: "Very High Risk — Gambling / Irregular",
}

# ── Credit score band definitions (300–900 CIBIL-style scale) ────────────────
SCORE_BANDS = [
    (820, 900, "A", "Excellent"),
    (760, 819, "B", "Good"),
    (700, 759, "C", "Fair"),
    (640, 699, "D", "Poor"),
    (300, 639, "E", "Very Poor"),
]

# ── Loan decision thresholds (keyed on P(Default)) ───────────────────────────
DECISION_THRESHOLDS = [
    (0.00, 0.15, "AUTO_APPROVE",        "Low default risk — auto approved"),
    (0.15, 0.30, "APPROVE_LOWER_LIMIT", "Moderate risk — approve with reduced credit limit"),
    (0.30, 0.50, "MANUAL_REVIEW",       "Elevated risk — requires manual underwriter review"),
    (0.50, 1.01, "REJECT",              "High default risk — application rejected"),
]


# ── Internal helpers ──────────────────────────────────────────────────────────

def _normalize_cust_id(cust_id: str) -> str:
    """
    Normalise a customer ID: strip surrounding whitespace and upper-case.
    Applied to both the incoming request value and the CSV column so that
    lookups are case- and whitespace-insensitive.
    """
    return cust_id.strip().upper()


def _clean_features(raw: Dict[str, Optional[float]]) -> Dict[str, float]:
    """
    Strip None / NaN values from a raw feature dict.
    pd.isna() correctly handles None, float('nan'), and np.nan.
    """
    cleaned: Dict[str, float] = {}
    for k, v in raw.items():
        if v is None:
            continue
        try:
            fv = float(v)
            if not pd.isna(fv):
                cleaned[k] = fv
        except (TypeError, ValueError):
            logger.debug("Skipping non-numeric feature '%s': %r", k, v)
    return cleaned


def _credit_score_from_proba(proba: float) -> int:
    """Map P(Default) in [0, 1] to credit score in [300, 900]."""
    return int(round(300 + (1.0 - float(np.clip(proba, 0.0, 1.0))) * 600))


def _score_band(credit_score: int) -> Dict[str, str]:
    for lo, hi, grade, label in SCORE_BANDS:
        if lo <= credit_score <= hi:
            return {"grade": grade, "label": label}
    return {"grade": "E", "label": "Very Poor"}


def _loan_decision(proba: float) -> Dict[str, str]:
    for lo, hi, code, reason in DECISION_THRESHOLDS:
        if lo <= proba < hi:
            return {"code": code, "reason": reason}
    return {"code": "REJECT", "reason": "Default probability out of expected range"}


def _dimension_scores(proba: float) -> Dict[str, int]:
    """
    Heuristic dimension scores derived from P(Default).
    Each dimension is weighted differently to reflect real-world credit risk.
    Replace with actual SHAP sub-group scores for true per-feature explainability.
    """
    safe = float(np.clip(1.0 - proba, 0.0, 1.0))
    risk = float(np.clip(proba,       0.0, 1.0))
    return {
        "spending_behaviour": int(round(safe * 100)),
        "savings_health":     int(round(safe * 80)),
        "debt_risk":          int(round(risk * 100)),   # higher = more risky
        "income_stability":   int(round(safe * 90)),
        "payment_behaviour":  int(round(safe * 85)),
        "credit_utilisation": int(round(safe * 75)),
        "income_level":       int(round(safe * 95)),
    }


def _cluster_membership(gmm_component: int, n_components: int = 5) -> Dict[str, float]:
    """One-hot cluster membership dict keyed by human-readable cluster label."""
    return {
        CLUSTER_LABELS.get(i, f"Cluster_{i}"): (1.0 if i == gmm_component else 0.0)
        for i in range(n_components)
    }


def _data_quality_stats(row: pd.Series, feat_cols: List[str]) -> Dict:
    """
    Compute real data-quality metrics from the actual saved row values.

    Strategy A — imputed file row has MISSING_FEATURE_COUNT column (fast).
    Strategy B — count NaN cells directly from the raw file row (accurate).

    Returns dict with keys:
        features_provided, imputed_count, imputed_features, completeness_pct
    """
    total_cols = len(feat_cols) or 1  # avoid div-by-zero

    # Strategy A: imputed file stores MISSING_FEATURE_COUNT directly
    if "MISSING_FEATURE_COUNT" in row.index:
        imputed_count    = int(row["MISSING_FEATURE_COUNT"])
        features_present = sum(
            1 for c in feat_cols
            if c in row.index and not pd.isna(row[c])
        )
        return {
            "features_provided": features_present,
            "imputed_count":     imputed_count,
            "imputed_features":  [],   # column list not preserved in imputed file
            "completeness_pct":  round(features_present / total_cols * 100, 1),
        }

    # Strategy B: scan each expected feature column for NaN
    missing_cols:  List[str] = []
    present_count: int       = 0
    for c in feat_cols:
        if c not in row.index:
            continue
        if pd.isna(row[c]):
            missing_cols.append(c)
        else:
            present_count += 1

    return {
        "features_provided": present_count,
        "imputed_count":     len(missing_cols),
        "imputed_features":  missing_cols,
        "completeness_pct":  round(present_count / total_cols * 100, 1),
    }


def _safe_str(val, default: Optional[str] = "Unknown") -> Optional[str]:
    """Return string value, or default when null / NaN."""
    if val is None:
        return default
    try:
        if pd.isna(val):
            return default
    except (TypeError, ValueError):
        pass
    return str(val)


def _safe_int(val, default: int = 0) -> int:
    """Return int value, or default when null / NaN."""
    try:
        if pd.isna(val):
            return default
        return int(val)
    except (TypeError, ValueError):
        return default


def _safe_float(val) -> Optional[float]:
    """Return float value, or None when null / NaN / missing."""
    try:
        if val is None or pd.isna(val):
            return None
        return float(val)
    except (TypeError, ValueError):
        return None


def _build_full_response(
    source: str,
    cust_id: str,
    proba: float,
    gmm_component: int,
    risk_bucket: str,
    true_label: Optional[int],
    top_risk_driver: Optional[str],
    top_protect_driver: Optional[str],
    top_risk_driver_shap: Optional[float],
    top_protect_driver_shap: Optional[float],
    features_provided: int,
    imputed_count: int,
    imputed_features: List[str],
    completeness_pct: float,
) -> dict:
    """Assemble the full standardised API response payload."""
    credit_score  = _credit_score_from_proba(proba)
    band_info     = _score_band(credit_score)
    decision_info = _loan_decision(proba)

    return {
        "source":  source,
        "cust_id": cust_id,

        # ── Credit score ──────────────────────────────────────────────────
        "credit_score":        credit_score,
        "risk_band":           band_info["grade"],
        "risk_band_label":     band_info["label"],
        "risk_bucket":         risk_bucket,
        "default_probability": round(float(proba), 6),
        "score_percentile":    int(round((1.0 - float(proba)) * 100)),

        # ── Loan decision ─────────────────────────────────────────────────
        "loan_decision":        decision_info["code"],
        "loan_decision_reason": decision_info["reason"],

        # ── Dimension scores (radar chart) ────────────────────────────────
        "dimension_scores": _dimension_scores(proba),

        # ── Explainability — real SHAP values from predictions_output.csv ─
        "top_risk_driver":           top_risk_driver,
        "top_risk_driver_shap":      round(top_risk_driver_shap, 4)    if top_risk_driver_shap    is not None else None,
        "top_protect_driver":        top_protect_driver,
        "top_protect_driver_shap":   round(top_protect_driver_shap, 4) if top_protect_driver_shap is not None else None,

        # ── Clustering ────────────────────────────────────────────────────
        "gmm_component":       gmm_component,
        "gmm_component_label": CLUSTER_LABELS.get(gmm_component, f"Cluster_{gmm_component}"),
        "cluster_membership":  _cluster_membership(gmm_component),

        # ── Ground truth (test-set users only; None for live scoring) ─────
        "true_label": true_label,

        # ── Data quality — computed from real saved data, never hardcoded ──
        "features_provided": features_provided,
        "imputed_count":     imputed_count,
        "imputed_features":  imputed_features,
        "completeness_pct":  completeness_pct,
    }


# ── Request schema ────────────────────────────────────────────────────────────

class PredictRequest(BaseModel):
    features: Dict[str, Optional[float]] = Field(
        default={},
        description=(
            "Feature name to numeric value map. "
            "Null or missing values are imputed via GMM. "
            f"Maximum {MAX_FEATURE_KEYS} keys."
        ),
    )

    @field_validator("features")
    @classmethod
    def check_size(cls, v: dict) -> dict:
        if len(v) > MAX_FEATURE_KEYS:
            raise ValueError(
                f"Too many feature keys ({len(v)}). Maximum allowed: {MAX_FEATURE_KEYS}."
            )
        return v

    model_config = {
        "json_schema_extra": {
            "example": {
                "features": {
                    "INCOME":      75000,
                    "SAVINGS":     25000,
                    "DEBT":        10000,
                    "TOTAL_TXNS":  120,
                    "TOTAL_SPEND": 45000,
                }
            }
        }
    }


# ── POST /predict/score ───────────────────────────────────────────────────────

@router.post("/score", summary="Score a user from raw features")
def predict_score(req: PredictRequest):
    """
    Accept a partial or complete feature dict, run GMM imputation for any
    missing values, and return a full credit scoring response.
    """
    feat = _clean_features(req.features)

    if not feat:
        raise HTTPException(
            400,
            "No valid features provided — all values are null or NaN. "
            "Call GET /predict/features for the list of expected feature names.",
        )

    try:
        return score_user(feat)
    except RuntimeError as e:
        raise HTTPException(503, str(e))           # models not loaded yet
    except ValueError as e:
        raise HTTPException(400, f"Invalid input: {e}")
    except Exception as e:
        logger.exception("Unexpected scoring error: %s", e)
        raise HTTPException(500, f"Scoring failed unexpectedly: {e}")


# ── GET /predict/user/{cust_id} ───────────────────────────────────────────────

@router.get("/user/{cust_id}", summary="Score a test-dataset user by CUST_ID")
def rescore_user(cust_id: str, use_cache: bool = True):
    """
    Score a user from the saved test dataset.

    **Fast path** (`use_cache=true`, default):
    Reads precomputed results from `predictions_output.csv`. Instant response
    with real SHAP drivers, calibrated probabilities, and accurate data-quality
    stats cross-joined from `test_users_raw.csv`.

    **Slow path** (`use_cache=false`):
    Re-runs GMM imputation + XGBoost from `test_users_imputed.csv`.
    Use this after a model update to get fresh scores.

    All data-quality fields (features_provided, imputed_count, completeness_pct,
    imputed_features) are derived from the actual saved CSVs — never hardcoded.

    CUST_ID matching is case-insensitive and whitespace-tolerant.
    """
    # ── FIX: Normalise the incoming ID — strip whitespace + upper-case ────────
    # This prevents 404s caused by trailing spaces or mixed-case IDs.
    cust_id = _normalize_cust_id(cust_id)

    try:
        ms = ModelStore

        # ── Fast path: read from predictions_output.csv ───────────────────
        if use_cache:
            try:
                preds  = ms.get_predictions()              # predictions_output.csv

                # ── FIX: Normalise the CSV column before comparison ───────────
                # Ensures the lookup is case- and whitespace-insensitive.
                cached = preds[preds["CUST_ID"].str.strip().str.upper() == cust_id]

                if not cached.empty:
                    row = cached.iloc[0]

                    # Core prediction fields
                    proba         = float(row["PD_CALIBRATED"])
                    gmm_component = _safe_int(row.get("GMM_COMPONENT"), default=0)
                    risk_bucket   = _safe_str(row.get("RISK_BUCKET"),   default="Unknown")

                    # True label (present in test set, absent in live scoring)
                    true_label = None
                    raw_tl = row.get("DEFAULT_TRUE")
                    if raw_tl is not None and not pd.isna(raw_tl):
                        true_label = int(raw_tl)

                    # SHAP-derived explainability columns saved by the notebook
                    top_risk_driver      = _safe_str(row.get("TOP_RISK_DRIVER"),    default=None)
                    top_protect_driver   = _safe_str(row.get("TOP_PROTECT_DRIVER"), default=None)
                    top_risk_shap        = _safe_float(row.get("TOP_RISK_DRIVER_SHAP"))
                    top_protect_shap     = _safe_float(row.get("TOP_PROTECT_DRIVER_SHAP"))

                    # Real data-quality stats: join with test_users_raw.csv
                    feat_cols = ms.feat_cols or []
                    try:
                        raw_df  = ms.get_test_users()       # test_users_raw.csv

                        # ── FIX: Normalise raw file IDs too ──────────────────
                        raw_row = raw_df[
                            raw_df["CUST_ID"].str.strip().str.upper() == cust_id
                        ]
                        if raw_row.empty:
                            raise ValueError("user not found in raw file")
                        dq = _data_quality_stats(raw_row.iloc[0], feat_cols)
                    except Exception as dq_err:
                        # Graceful fallback: estimate from predictions row
                        logger.debug(
                            "DQ lookup failed for '%s', estimating: %s", cust_id, dq_err
                        )
                        fp = _safe_int(row.get("features_provided"), default=len(feat_cols))
                        ic = _safe_int(row.get("imputed_count"),     default=0)
                        dq = {
                            "features_provided": fp,
                            "imputed_count":     ic,
                            "imputed_features":  [],
                            "completeness_pct":  round(
                                (fp / len(feat_cols) * 100) if feat_cols else 100.0, 1
                            ),
                        }

                    return _build_full_response(
                        source                  = "precomputed",
                        cust_id                 = cust_id,
                        proba                   = proba,
                        gmm_component           = gmm_component,
                        risk_bucket             = risk_bucket,
                        true_label              = true_label,
                        top_risk_driver         = top_risk_driver,
                        top_protect_driver      = top_protect_driver,
                        top_risk_driver_shap    = top_risk_shap,
                        top_protect_driver_shap = top_protect_shap,
                        **dq,
                    )

            except HTTPException:
                raise
            except Exception as cache_err:
                # Cache lookup failed — log and fall through to live rescore
                logger.warning(
                    "Cache lookup failed for '%s', falling back to live rescore: %s",
                    cust_id, cache_err,
                )

        # ── Slow path: live rescore from feature files ────────────────────
        df_source = None
        try:
            df_source = ms.get_test_imputed()       # test_users_imputed.csv (preferred)
        except Exception:
            df_source = ms.get_test_users()         # test_users_raw.csv (fallback)

        if df_source is None or df_source.empty:
            raise HTTPException(503, "Test dataset not available")

        # ── FIX: Normalise slow-path lookup too ───────────────────────────
        user_row = df_source[
            df_source["CUST_ID"].str.strip().str.upper() == cust_id
        ]
        if user_row.empty:
            raise HTTPException(404, f"User '{cust_id}' not found in test dataset")

        r         = user_row.iloc[0]
        feat_cols = ms.feat_cols or []

        # Build clean feature dict — skip NaN (scorer/GMM handles imputation)
        feat_dict: Dict[str, float] = {}
        for c in feat_cols:
            if c not in r.index:
                continue
            val = r[c]
            if not pd.isna(val):
                try:
                    feat_dict[c] = float(val)
                except (TypeError, ValueError):
                    pass

        if not feat_dict:
            raise HTTPException(
                422, f"User '{cust_id}' has no valid features after cleaning"
            )

        # Real data-quality stats before we hand off to scorer
        dq = _data_quality_stats(r, feat_cols)

        # True label from the saved file
        true_label = None
        try:
            tl = r.get("DEFAULT_TRUE") if hasattr(r, "get") else r["DEFAULT_TRUE"]
            if not pd.isna(tl):
                true_label = int(tl)
        except (KeyError, TypeError, ValueError):
            pass

        scored = score_user(feat_dict)

        return _build_full_response(
            source                  = "live_rescore",
            cust_id                 = cust_id,
            proba                   = float(scored.get("default_probability", 0.5)),
            gmm_component           = int(scored.get("gmm_component", 0)),
            risk_bucket             = scored.get("risk_bucket", "Unknown"),
            true_label              = true_label,
            top_risk_driver         = scored.get("top_risk_driver"),
            top_protect_driver      = scored.get("top_protect_driver"),
            top_risk_driver_shap    = _safe_float(scored.get("top_risk_driver_shap")),
            top_protect_driver_shap = _safe_float(scored.get("top_protect_driver_shap")),
            **dq,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Rescore failed for '%s': %s", cust_id, e)
        raise HTTPException(500, f"Rescore failed: {e}")


# ── GET /predict/features ─────────────────────────────────────────────────────

@router.get("/features", summary="List all model feature names and metadata")
def list_features():
    """
    Returns every feature column name the model expects, split by type.
    Useful for building the feature payload for POST /predict/score.
    """
    ms = ModelStore
    if not ms.is_loaded():
        raise HTTPException(503, "Models not loaded — try again after startup.")

    return {
        "total_feat_cols":    len(ms.feat_cols),
        "total_xgboost_cols": len(ms.xgboost_cols) if ms.xgboost_cols else 0,
        "feat_cols":          ms.feat_cols,
        "xgboost_cols":       ms.xgboost_cols,
        "_debug": {
            "miss_cols":            ms.miss_cols,
            "structural_zero_cols": ms.structural_zero_cols,
        },
    }