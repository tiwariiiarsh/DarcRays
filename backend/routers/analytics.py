"""routers/analytics.py  —  All chart-ready analytics endpoints"""
from fastapi import APIRouter, Query, HTTPException
from functools import lru_cache
from typing import Optional
import numpy as np
import pandas as pd
from core.model_loader import ModelStore

router = APIRouter()

BAND_COLORS = {"A": "#10b981", "B": "#3b82f6", "C": "#f59e0b", "D": "#ef4444"}
BAND_LABELS = {
    "A": "Excellent (750–900)", "B": "Good (650–749)",
    "C": "Fair (550–649)",      "D": "Poor (300–549)",
}

# ── Required columns in predictions CSV ─────────────────────────────────────
REQUIRED_COLS = {"CREDIT_SCORE", "RISK_BAND", "DEFAULT_PROBA", "RISK_BUCKET", "LOAN_DECISION"}


def _get_predictions_safe() -> pd.DataFrame:
    """Load predictions and validate required columns exist."""
    df = ModelStore.get_predictions()
    missing = REQUIRED_COLS - set(df.columns)
    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"Predictions CSV missing columns: {missing}"
        )
    return df


def _df(user_type: Optional[str] = None, risk_band: Optional[str] = None) -> pd.DataFrame:
    df = _get_predictions_safe()
    if user_type and "user_type" in df.columns:
        df = df[df["user_type"] == user_type]
    if risk_band:
        df = df[df["RISK_BAND"] == risk_band.upper()]
    return df


# ── Precompute GMM cluster distribution once at startup ──────────────────────
_gmm_cluster_cache: Optional[dict] = None

def _get_gmm_cluster_dist() -> dict:
    global _gmm_cluster_cache
    if _gmm_cluster_cache is not None:
        return _gmm_cluster_cache

    # Use imputed features — already cleaned, no fillna(0) hack needed
    df_imp = ModelStore.get_test_imputed()
    fc     = ModelStore.feat_cols

    # Only use columns present in imputed file
    available_cols = [c for c in fc if c in df_imp.columns]
    X   = df_imp[available_cols].fillna(0).values
    X_s = ModelStore.scaler.transform(X)

    proba     = ModelStore.gmm.predict_proba(X_s)
    avg_proba = proba.mean(axis=0)

    _gmm_cluster_cache = {
        f"cluster_{i}": round(float(p) * 100, 2)
        for i, p in enumerate(avg_proba)
    }
    return _gmm_cluster_cache


# ── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/score-distribution")
def score_distribution(bins: int = Query(30, ge=5, le=100)):
    df     = _df()
    scores = df["CREDIT_SCORE"].dropna().values
    if len(scores) == 0:
        raise HTTPException(status_code=404, detail="No score data available")

    # Use 300–900 as standard range but clip actual outliers gracefully
    lo, hi = min(300, int(scores.min())), max(900, int(scores.max()))
    hist, edges = np.histogram(scores, bins=bins, range=(lo, hi))
    return {
        "labels": [f"{int(edges[i])}–{int(edges[i+1])}" for i in range(len(edges)-1)],
        "counts": hist.tolist(),
        "mean":   round(float(scores.mean()), 1),
        "median": round(float(np.median(scores)), 1),
        "std":    round(float(scores.std()), 1),
        "min":    int(scores.min()),
        "max":    int(scores.max()),
        "total":  len(scores),
    }


@router.get("/band-distribution")
def band_distribution():
    df    = _df()
    total = len(df)
    vc    = df["RISK_BAND"].value_counts()
    bands = []
    for band in ["A", "B", "C", "D"]:
        count = int(vc.get(band, 0))
        bands.append({
            "band":  band,
            "label": BAND_LABELS[band],
            "count": count,
            "pct":   round(count / total * 100, 2) if total else 0,
            "color": BAND_COLORS[band],
        })
    return {"total": total, "bands": bands}


@router.get("/risk-bucket-distribution")
def risk_bucket_distribution():
    df    = _df()
    order = ["Very Low", "Low", "Medium", "High", "Very High"]
    vc    = df["RISK_BUCKET"].value_counts()
    return {
        "labels": order,
        "counts": [int(vc.get(b, 0)) for b in order],
        "colors": ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6"],
    }


@router.get("/feature-importance")
def feature_importance(top_n: int = Query(20, ge=5, le=100)):
    ms  = ModelStore
    mdl = ms.xgb_model   # xgb.Booster
    xc  = ms.xgboost_cols

    # Booster uses get_score(), not .feature_importances_
    scores = mdl.get_score(importance_type="gain")

    # Map back to ordered xgboost_cols, default 0 for unused features
    paired = [
        (col, round(scores.get(col, 0.0), 6))
        for col in xc
    ]
    paired = sorted(paired, key=lambda x: x[1], reverse=True)[:top_n]

    return {
        "features":    [p[0] for p in paired],
        "importances": [p[1] for p in paired],
    }


@router.get("/gmm-cluster-distribution")
def gmm_cluster_distribution():
    """Returns average GMM cluster membership % across all test users (cached)."""
    return _get_gmm_cluster_dist()


@router.get("/default-rate-by-bucket")
def default_rate_by_bucket():
    df = _df()
    if "DEFAULT_TRUE" not in df.columns:
        return {"detail": "DEFAULT_TRUE column not available in predictions"}
    grp = df.groupby("RISK_BUCKET", observed=True)["DEFAULT_TRUE"].mean()
    return {str(k): round(float(v), 4) for k, v in grp.items()}


@router.get("/top-risky-users")
def top_risky_users(n: int = Query(10, ge=1, le=50)):
    df = _df()
    cols = ["CUST_ID", "CREDIT_SCORE", "DEFAULT_PROBA", "RISK_BAND", "RISK_BUCKET", "LOAN_DECISION"]
    available_cols = [c for c in cols if c in df.columns]
    top  = df.nlargest(n, "DEFAULT_PROBA")[available_cols]
    return top.to_dict(orient="records")


@router.get("/dashboard-stats")
def dashboard_stats():
    df    = _df()
    total = len(df)
    if total == 0:
        raise HTTPException(status_code=404, detail="No prediction data found")

    avg_sc = round(float(df["CREDIT_SCORE"].mean()), 1)
    med_sc = round(float(df["CREDIT_SCORE"].median()), 1)
    auto_a = round(len(df[df["RISK_BAND"] == "A"]) / total * 100, 2)
    manual = round(len(df[df["RISK_BAND"] == "C"]) / total * 100, 2)
    rej    = round(len(df[df["RISK_BAND"] == "D"]) / total * 100, 2)

    predicted_defaults = (
        int(df["DEFAULT_PREDICTED"].sum())
        if "DEFAULT_PREDICTED" in df.columns else None
    )
    actual_defaults = (
        int(df["DEFAULT_TRUE"].sum())
        if "DEFAULT_TRUE" in df.columns else None
    )

    return {
        "total_users":        total,
        "avg_credit_score":   avg_sc,
        "median_score":       med_sc,
        "auto_approve_pct":   auto_a,
        "manual_review_pct":  manual,
        "reject_pct":         rej,
        "avg_default_proba":  round(float(df["DEFAULT_PROBA"].mean()), 4),
        "predicted_defaults": predicted_defaults,
        "actual_defaults":    actual_defaults,
    }