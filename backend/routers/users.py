"""routers/users.py  —  User listing, search, detail"""
from fastapi import APIRouter, HTTPException, Query
from typing import Optional
import logging
import math
import numpy as np
import pandas as pd
from core.model_loader import ModelStore
from core.scorer import score_user, BAND_LABELS, DECISION_MAP

router = APIRouter()
logger = logging.getLogger(__name__)

BAND_COLORS = {"A": "#10b981", "B": "#3b82f6", "C": "#f59e0b", "D": "#ef4444"}

# Whitelisted sort columns — prevents arbitrary column injection
ALLOWED_SORT_COLS = {
    "CREDIT_SCORE", "DEFAULT_PROBA", "CUST_ID", "RISK_BAND",
    "RISK_BUCKET", "GMM_COMPONENT", "LOAN_DECISION",
}


def _safe_get(row: pd.Series, *keys, default=None):
    """Try multiple column name variants, return first match."""
    for k in keys:
        if k in row.index and not pd.isna(row[k]):
            return row[k]
    return default


def _summary(r: pd.Series) -> dict:
    """Build standardised user summary from a predictions row."""
    band = str(_safe_get(r, "RISK_BAND", "risk_band", default="D"))
    return {
        "cust_id":       str(_safe_get(r, "CUST_ID",       "cust_id",       default="")),
        "credit_score":  int(_safe_get(r, "CREDIT_SCORE",  "credit_score",  default=0)),
        "risk_band":     band,
        "risk_band_label": BAND_LABELS.get(band, ""),
        "band_color":    BAND_COLORS.get(band, "#6b7280"),
        "default_proba": round(float(_safe_get(r, "DEFAULT_PROBA", "default_proba", default=0.0)), 4),
        "loan_decision": str(_safe_get(r, "LOAN_DECISION", "loan_decision", default="")),
        "risk_bucket":   str(_safe_get(r, "RISK_BUCKET",   "risk_bucket",   default="")),
        "gmm_component": int(_safe_get(r, "GMM_COMPONENT", "gmm_component", default=0)),
    }


# ── GET / ── paginated list ──────────────────────────────────────────────────

@router.get("/", summary="List all test users (paginated)")
def list_users(
    page:      int            = Query(1,    ge=1),
    limit:     int            = Query(20,   ge=1, le=200),
    risk_band: Optional[str]  = Query(None),
    min_score: Optional[int]  = Query(None, ge=300, le=900),
    max_score: Optional[int]  = Query(None, ge=300, le=900),
    sort_by:   str            = Query("CREDIT_SCORE"),
    sort_dir:  str            = Query("desc"),
):
    df = ModelStore.get_predictions()

    # ── Filters ──────────────────────────────────────────────────────────
    if risk_band:
        df = df[df["RISK_BAND"] == risk_band.upper()]
    if min_score is not None:
        df = df[df["CREDIT_SCORE"] >= min_score]
    if max_score is not None:
        df = df[df["CREDIT_SCORE"] <= max_score]

    # ── Sort — whitelisted columns only ──────────────────────────────────
    if sort_by not in ALLOWED_SORT_COLS:
        sort_by = "CREDIT_SCORE"
    if sort_by in df.columns:
        df = df.sort_values(sort_by, ascending=(sort_dir.lower() == "asc"))

    # ── Paginate ─────────────────────────────────────────────────────────
    total  = len(df)
    offset = (page - 1) * limit
    chunk  = df.iloc[offset: offset + limit]

    return {
        "total":   total,
        "page":    page,
        "limit":   limit,
        "pages":   math.ceil(total / limit) if total else 1,
        "results": [_summary(row) for _, row in chunk.iterrows()],
    }


# ── GET /search ──────────────────────────────────────────────────────────────

@router.get("/search", summary="Search users by CUST_ID")
def search(
    q:     str = Query(..., min_length=1),
    limit: int = Query(10, ge=1, le=50),
):
    df = ModelStore.get_predictions()

    # regex=False prevents crash on special chars like ( [ *
    mask   = df["CUST_ID"].astype(str).str.contains(q, case=False, na=False, regex=False)
    result = df[mask]

    return {
        "query":   q,
        "total":   len(result),
        "results": [_summary(row) for _, row in result.head(limit).iterrows()],
    }


# ── GET /{cust_id} ── full detail ────────────────────────────────────────────

@router.get("/{cust_id}", summary="Full user detail + score breakdown")
def get_user(cust_id: str, rescore: bool = False):
    """
    Returns full user detail.

    - By default returns precomputed predictions (fast).
    - Set `rescore=true` to re-run the full GMM + XGBoost pipeline.
    """
    df  = ModelStore.get_predictions()
    row = df[df["CUST_ID"] == cust_id]
    if row.empty:
        raise HTTPException(404, f"User '{cust_id}' not found")

    summary   = _summary(row.iloc[0])
    breakdown = {}
    rescore_status = "skipped"

    if rescore:
        # ── Prefer imputed features for rescoring ─────────────────────────
        df_source = None
        try:
            df_source = ModelStore.get_test_imputed()
        except Exception:
            df_source = ModelStore.get_test_users()

        trow = df_source[df_source["CUST_ID"] == cust_id]
        if not trow.empty:
            fc = ModelStore.feat_cols
            feat_dict = {}
            for c in fc:
                if c in trow.columns:
                    val = trow.iloc[0][c]
                    if not pd.isna(val):
                        try:
                            feat_dict[c] = float(val)
                        except (TypeError, ValueError):
                            pass

            try:
                breakdown      = score_user(feat_dict)
                rescore_status = "success"
            except Exception as e:
                logger.warning(f"Rescore failed for {cust_id}: {e}")
                rescore_status = f"failed: {e}"
        else:
            rescore_status = "user not found in feature data"

    return {
        **summary,
        **breakdown,
        "_rescore_status": rescore_status,
    }


# ── GET /{cust_id}/neighbors ─────────────────────────────────────────────────

@router.get("/{cust_id}/neighbors", summary="Find similar users by credit score")
def neighbors(cust_id: str, n: int = Query(5, ge=1, le=20)):
    df  = ModelStore.get_predictions()
    row = df[df["CUST_ID"] == cust_id]
    if row.empty:
        raise HTTPException(404, f"User '{cust_id}' not found")

    score = int(row.iloc[0]["CREDIT_SCORE"])
    band  = str(row.iloc[0]["RISK_BAND"])

    others         = df[df["CUST_ID"] != cust_id].copy()
    others["_dist"] = (others["CREDIT_SCORE"] - score).abs()
    near           = others.nsmallest(n, "_dist")

    return {
        "cust_id":   cust_id,
        "score":     score,
        "risk_band": band,
        "neighbors": [
            {**_summary(r), "score_distance": int(r["_dist"])}
            for _, r in near.iterrows()
        ],
    }