"""
core/scorer.py  —  DARCRAYS
GMM imputation → XGBoost prediction → structured result.
"""
import numpy as np
import pandas as pd
import xgboost as xgb
from typing import Dict, Any
from core.model_loader import ModelStore

BAND_LABELS  = {"A": "Excellent", "B": "Good", "C": "Fair", "D": "Poor"}
DECISION_MAP = {
    "A": "AUTO_APPROVE",
    "B": "APPROVE_LOWER_LIMIT",
    "C": "MANUAL_REVIEW",
    "D": "REJECT",
}
DECISION_COLOR = {
    "AUTO_APPROVE":        "green",
    "APPROVE_LOWER_LIMIT": "blue",
    "MANUAL_REVIEW":       "orange",
    "REJECT":              "red",
}


def _gmm_impute_row(row: np.ndarray, gmm, scaler) -> np.ndarray:
    row = row.copy().astype(float)
    missing_idx  = np.where(np.isnan(row))[0]
    observed_idx = np.where(~np.isnan(row))[0]

    if len(missing_idx) == 0:
        return row

    means_raw = scaler.inverse_transform(gmm.means_)
    log_w     = np.log(gmm.weights_ + 1e-10)
    K         = gmm.n_components

    if len(observed_idx) == 0:
        # No observed values — use weighted mean of all components
        probs  = np.exp(log_w - log_w.max())
        probs /= probs.sum()
        row[missing_idx] = probs @ means_raw[:, missing_idx]
        return row

    # Temporarily fill missing with component means for scaling
    tmp = row.copy()
    tmp[missing_idx] = means_raw[:, missing_idx].mean(axis=0)
    row_sc = scaler.transform(tmp.reshape(1, -1))[0]
    means_sc = gmm.means_

    log_p = log_w.copy()

    # ── Handle full vs diagonal covariance ───────────────────────────────
    cov_type = gmm.covariance_type
    for k in range(K):
        d = row_sc[observed_idx] - means_sc[k, observed_idx]
        if cov_type == "full":
            cov_k  = gmm.covariances_[k]
            cov_o  = cov_k[np.ix_(observed_idx, observed_idx)]
            cov_o += np.eye(len(observed_idx)) * 1e-6
            try:
                sign, logdet = np.linalg.slogdet(cov_o)
                inv_cov = np.linalg.inv(cov_o)
                log_p[k] += -0.5 * (d @ inv_cov @ d + logdet)
            except np.linalg.LinAlgError:
                log_p[k] += -0.5 * np.sum(d**2)
        elif cov_type in ("diag", "spherical"):
            if cov_type == "diag":
                var_o = gmm.covariances_[k][observed_idx] + 1e-6
            else:
                var_o = np.full(len(observed_idx), gmm.covariances_[k] + 1e-6)
            log_p[k] += -0.5 * np.sum(d**2 / var_o + np.log(2 * np.pi * var_o))
        else:  # tied
            cov_o  = gmm.covariances_[np.ix_(observed_idx, observed_idx)]
            cov_o += np.eye(len(observed_idx)) * 1e-6
            try:
                inv_cov = np.linalg.inv(cov_o)
                log_p[k] += -0.5 * (d @ inv_cov @ d)
            except np.linalg.LinAlgError:
                log_p[k] += -0.5 * np.sum(d**2)

    log_p -= log_p.max()
    probs  = np.exp(log_p)
    probs /= probs.sum()
    row[missing_idx] = probs @ means_raw[:, missing_idx]
    return row


def prob_to_score(p: float, lo: int = 300, hi: int = 900) -> int:
    return int(np.clip(round(hi - p * (hi - lo)), lo, hi))


def score_to_band(s: int) -> str:
    if s >= 750: return "A"
    if s >= 650: return "B"
    if s >= 550: return "C"
    return "D"


def score_to_percentile(s: int) -> float:
    return round(float(np.clip((s - 300) / 600 * 100, 0, 100)), 1)


def _safe_dim(val: float, lo: float = 0.0, hi: float = 1.0) -> float:
    """Clip and scale a raw dimension value to 0–100."""
    return round(float(np.clip(val, lo, hi)) * 100, 1)


def score_user(feat_dict: Dict[str, Any]) -> Dict[str, Any]:
    ms = ModelStore
    if not ms.is_loaded():
        raise RuntimeError("Models not loaded")

    fc  = ms.feat_cols
    xc  = ms.xgboost_cols
    sc  = ms.scaler
    gmm = ms.gmm
    mdl = ms.xgb_model  # xgb.Booster

    # ── Input validation ─────────────────────────────────────────────────
    if not feat_dict:
        raise ValueError("feat_dict is empty — no features provided")

    # ── Build raw vector ─────────────────────────────────────────────────
    row = np.array([feat_dict.get(c, np.nan) for c in fc], dtype=float)
    observed_idx  = np.where(~np.isnan(row))[0]
    missing_idx   = np.where( np.isnan(row))[0]
    imputed_feats = [fc[i] for i in missing_idx]

    if len(observed_idx) == 0:
        raise ValueError("All features are missing — cannot score this user")

    # ── Apply structural zeros before imputation ─────────────────────────
    # if ms.structural_zero_cols:
    #     for col in ms.structural_zero_cols:
    for col in (ms.structural_zero_cols or []):
        if col in fc:
            idx = fc.index(col)
            if np.isnan(row[idx]):
                row[idx] = 0.0

    # ── GMM impute ───────────────────────────────────────────────────────
    row = _gmm_impute_row(row, gmm, sc)

    # ── GMM component assignment ─────────────────────────────────────────
    row_sc    = sc.transform(row.reshape(1, -1))
    gmm_comp  = int(gmm.predict(row_sc)[0])
    gmm_proba = gmm.predict_proba(row_sc)[0]

    # ── Build XGBoost input ──────────────────────────────────────────────
    feat_map = dict(zip(fc, row))
    feat_map["GMM_COMPONENT"] = gmm_comp

    # Ensure all xgboost_cols are present
    missing_xc = [c for c in xc if c not in feat_map]
    if missing_xc:
        raise ValueError(f"Missing XGBoost columns after imputation: {missing_xc}")

    X    = pd.DataFrame([feat_map])[xc]
    dmat = xgb.DMatrix(X)

    # .predict() on Booster returns raw probabilities for binary classification
    proba = float(mdl.predict(dmat)[0])
    proba = float(np.clip(proba, 0.0, 1.0))

    score = prob_to_score(proba)
    band  = score_to_band(score)

    # ── Dimension scores (safe fallback to 0 if feature missing) ────────
    f = feat_map
    dims = {
        "Income Stability":     _safe_dim(f.get("R_SAVINGS_INCOME", 0) * 0.6 + 0.4),
        "Debt Burden":          _safe_dim(1 - f.get("R_DEBT_INCOME",  0.5)),
        "Spending Discipline":  _safe_dim(1 - f.get("R_SPEND_INCOME", 0.7)),
        "Savings Rate":         _safe_dim(f.get("R_SAVINGS_INCOME",   0) + 0.3),
        "Gambling Risk":        _safe_dim(1 - f.get("R_GAMBLE_SPEND", 0)),
        "Transaction Activity": _safe_dim(min(f.get("TOTAL_TXNS",    0) / 200, 1)),
        "Balance Diversity":    _safe_dim(min(f.get("ACTIVE_MONTHS", 0) / 12,  1)),
    }
    sorted_dims = sorted(dims.items(), key=lambda x: x[1], reverse=True)

    cluster_membership = {
        f"Cluster_{i}": round(float(p), 4)
        for i, p in sorted(enumerate(gmm_proba), key=lambda x: x[1], reverse=True)[:5]
    }

    decision = DECISION_MAP[band]
    return {
        "credit_score":         score,
        "risk_band":            band,
        "risk_band_label":      BAND_LABELS[band],
        "loan_decision":        decision,
        "decision_color":       DECISION_COLOR[decision],
        "score_percentile":     score_to_percentile(score),
        "default_probability":  round(proba, 4),
        "dimension_scores":     dims,
        "top_positive_factors": dict(sorted_dims[:3]),
        "top_negative_factors": dict(sorted_dims[-3:]),
        "cluster_membership":   cluster_membership,
        "gmm_component":        gmm_comp,
        "imputed_features":     imputed_feats,
        "imputed_count":        len(imputed_feats),
        "features_provided":    len(observed_idx),
        "completeness_pct":     round(len(observed_idx) / len(fc) * 100, 1),
    }