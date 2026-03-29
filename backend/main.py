"""
main.py  —  DARCRAYS FastAPI Backend
Run: uvicorn main:app --reload --port 8000
"""
import os
import time
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn

from core.model_loader import ModelStore
# from routers import predict, users, analytics, batch
from routers import predict, users, analytics, batch

# ── Logging setup ────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("darcrays")

# ── Startup error tracking ───────────────────────────────────────────────────
_startup_error: str | None = None


# ── Lifespan ─────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    global _startup_error
    logger.info("🚀 Loading DARCRAYS models …")
    try:
        ModelStore.load()
        logger.info("✅ Models ready")

        # Warm GMM cluster cache so first analytics request is fast
        try:
            from routers.analytics import _get_gmm_cluster_dist
            _get_gmm_cluster_dist()
            logger.info("✅ GMM cluster cache warmed")
        except Exception as e:
            logger.warning(f"⚠️  GMM cache warm-up failed (non-fatal): {e}")

    except Exception as e:
        _startup_error = str(e)
        logger.error(f"❌ Model load failed: {e} — running in degraded mode")

    yield
    logger.info("👋 DARCRAYS shutting down")


# ── App factory ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="DARCRAYS — AI Credit Scoring API",
    description="""
## DARCRAYS — Alternate Credit Intelligence Engine

GMM imputation + XGBoost on raw bank transaction data.

### Endpoints
- 🎯 **Predict** — real-time score for any user
- 👥 **Users** — browse & search 10k test users
- 📊 **Analytics** — all chart-ready data
- 🗂️ **Batch** — score up to 500 users at once
    """,
    version="1.0.0",
    lifespan=lifespan,
)


# ── CORS ──────────────────────────────────────────────────────────────────────
# Read allowed origins from env — defaults to localhost for dev
_raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:5173")
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,   # never "*" with credentials
    allow_credentials=True,
    allow_methods=["GET", "POST"],   # only what we actually use
    allow_headers=["Content-Type", "Authorization"],
)


# ── Request logging middleware ────────────────────────────────────────────────
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = round((time.perf_counter() - start) * 1000, 1)
    logger.info(
        f"{request.method} {request.url.path} "
        f"→ {response.status_code} ({duration}ms)"
    )
    return response


# ── Global exception handler ──────────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled error on {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error",
            "path":   request.url.path,
        },
    )


# ── 404 handler ───────────────────────────────────────────────────────────────
from fastapi.exceptions import HTTPException as FastAPIHTTPException

@app.exception_handler(404)
async def not_found_handler(request: Request, exc: FastAPIHTTPException):
    return JSONResponse(
        status_code=404,
        content={
            "detail": f"Route not found: {request.url.path}",
            "docs":   "/docs",
        },
    )


# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(predict.router,   prefix="/api/v1/predict",   tags=["🎯 Predict"])
app.include_router(users.router,     prefix="/api/v1/users",     tags=["👥 Users"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["📊 Analytics"])
app.include_router(batch.router,     prefix="/api/v1/batch",     tags=["🗂️ Batch"])


# ── Health endpoints ──────────────────────────────────────────────────────────
@app.get("/", tags=["Health"])
def root():
    return {
        "project":       "DARCRAYS",
        "status":        "running",
        "models_loaded": ModelStore.is_loaded(),
        "docs":          "/docs",
        "version":       "1.0.0",
    }


@app.get("/health", tags=["Health"])
def health():
    loaded = ModelStore.is_loaded()
    return {
        "status":        "ok" if loaded else "degraded",
        "models_loaded": loaded,
        "startup_error": _startup_error,     # None if clean startup
        "feature_count": len(ModelStore.feat_cols) if loaded else 0,
        "xgboost_cols":  len(ModelStore.xgboost_cols) if loaded and ModelStore.xgboost_cols else 0,
    }


# ── Dev entrypoint ────────────────────────────────────────────────────────────
if __name__ == "__main__":
    is_dev = os.getenv("ENV", "development") == "development"
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", 8000)),
        reload=is_dev,   # reload only in dev
        log_level="info",
    )