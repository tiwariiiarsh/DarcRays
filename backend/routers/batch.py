"""routers/batch.py  —  Batch prediction endpoints"""
from fastapi import APIRouter, HTTPException, UploadFile, File
from pydantic import BaseModel
from typing import List, Optional, Dict
import io, logging
import numpy as np
import pandas as pd
from core.scorer import score_user
from core.model_loader import ModelStore

router = APIRouter()
logger = logging.getLogger(__name__)

MAX_JSON_USERS  = 500
MAX_CSV_ROWS    = 1000
MAX_CSV_BYTES   = 10 * 1024 * 1024  # 10 MB hard limit


class BatchItem(BaseModel):
    user_id:  Optional[str] = None
    features: Dict[str, Optional[float]] = {}


class BatchRequest(BaseModel):
    users: List[BatchItem]


def _build_result_row(user_id: str, out: dict) -> dict:
    """Standardised success row."""
    return {
        "user_id":       user_id,
        "credit_score":  out["credit_score"],
        "risk_band":     out["risk_band"],
        "risk_band_label": out["risk_band_label"],
        "loan_decision": out["loan_decision"],
        "default_proba": out["default_probability"],
        "imputed_count": out["imputed_count"],
        "completeness_pct": out["completeness_pct"],
    }


def _build_error_row(user_id: str, error: Exception) -> dict:
    """Standardised error row."""
    return {"user_id": user_id, "error": str(error)}


def _summarise(results: list) -> dict:
    """Compute band summary and avg score from results list."""
    band_cnts = {"A": 0, "B": 0, "C": 0, "D": 0}
    valid_scores = []
    for r in results:
        if "credit_score" in r:
            valid_scores.append(r["credit_score"])
            band = r.get("risk_band")
            if band in band_cnts:
                band_cnts[band] += 1
    return {
        "band_summary": band_cnts,
        "avg_score":    round(float(np.mean(valid_scores)), 1) if valid_scores else 0,
        "success_count": len(valid_scores),
        "error_count":   len(results) - len(valid_scores),
    }


# ── JSON batch endpoint ──────────────────────────────────────────────────────

@router.post("/predict", summary="Batch score up to 500 users (JSON)")
def batch_predict(req: BatchRequest):
    if len(req.users) > MAX_JSON_USERS:
        raise HTTPException(400, f"Max {MAX_JSON_USERS} users per call")
    if len(req.users) == 0:
        raise HTTPException(400, "No users provided")

    results = []
    for item in req.users:
        uid = item.user_id or "unknown"
        try:
            # Strip None values — keep only valid floats
            feat = {
                k: float(v)
                for k, v in item.features.items()
                if v is not None and not (isinstance(v, float) and np.isnan(v))
            }
            if not feat:
                raise ValueError("No valid features provided for this user")

            out = score_user(feat)
            results.append(_build_result_row(uid, out))

        except Exception as e:
            logger.warning(f"Batch score failed for user {uid}: {e}")
            results.append(_build_error_row(uid, e))

    summary = _summarise(results)
    return {
        "total":   len(results),
        "results": results,
        **summary,
    }


# ── CSV batch endpoint ───────────────────────────────────────────────────────

@router.post("/predict-csv", summary="Batch score via CSV upload (max 1000 rows)")
async def batch_csv(file: UploadFile = File(...)):
    # ── Validate file type ───────────────────────────────────────────────
    if not (file.filename or "").endswith(".csv"):
        raise HTTPException(400, "Only CSV files accepted")

    # ── Read with byte size guard ────────────────────────────────────────
    content = await file.read()
    if len(content) > MAX_CSV_BYTES:
        raise HTTPException(
            413, f"File too large — max {MAX_CSV_BYTES // (1024*1024)} MB"
        )

    # ── Parse CSV ────────────────────────────────────────────────────────
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as e:
        raise HTTPException(400, f"CSV parse error: {e}")

    if len(df) > MAX_CSV_ROWS:
        raise HTTPException(400, f"Max {MAX_CSV_ROWS} rows per CSV")
    if len(df) == 0:
        raise HTTPException(400, "CSV is empty")

    # ── Identify feature columns ─────────────────────────────────────────
    fc = ModelStore.feat_cols
    id_col = next(
        (c for c in ["CUST_ID", "user_id", "id"] if c in df.columns), None
    )

    results = []
    for idx, row in df.iterrows():
        uid = str(row[id_col]) if id_col else str(idx)
        try:
            # Use pd.isna() — works correctly for numpy floats, None, NaN
            feat = {}
            for c in fc:
                if c in df.columns:
                    val = row[c]
                    if not pd.isna(val):
                        try:
                            feat[c] = float(val)
                        except (TypeError, ValueError):
                            pass  # skip non-numeric values only

            if not feat:
                raise ValueError("No valid features found in this row")

            out = score_user(feat)
            results.append(_build_result_row(uid, out))

        except Exception as e:
            logger.warning(f"CSV batch score failed for row {uid}: {e}")
            results.append(_build_error_row(uid, e))

    summary = _summarise(results)
    return {
        "filename": file.filename,
        "total":    len(results),
        "results":  results,
        **summary,
    }