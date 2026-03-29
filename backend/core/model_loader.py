# """
# core/model_loader.py  —  DARCRAYS
# Singleton that loads all trained artefacts once at startup.
# """
# import joblib, os
# import numpy as np
# import pandas as pd
# from pathlib import Path

# BASE_DIR   = Path(__file__).resolve().parent.parent
# MODELS_DIR = BASE_DIR / "models"
# DATA_DIR   = BASE_DIR / "data"


# class ModelStore:
#     scaler               = None
#     gmm                  = None
#     xgb_model            = None
#     label_encoder        = None
#     feat_cols            = None
#     xgboost_cols         = None
#     miss_cols            = None
#     structural_zero_cols = None

#     _df_all  = None
#     _df_test = None

#     @classmethod
#     def load(cls):
#         cls.scaler               = joblib.load(MODELS_DIR / "scaler.pkl")
#         cls.gmm                  = joblib.load(MODELS_DIR / "gmm_model.pkl")
#         cls.xgb_model            = joblib.load(MODELS_DIR / "xgb_model.pkl")
#         cls.label_encoder        = joblib.load(MODELS_DIR / "label_encoder.pkl")
#         cls.feat_cols            = joblib.load(MODELS_DIR / "feature_cols.pkl")
#         cls.xgboost_cols         = joblib.load(MODELS_DIR / "xgboost_cols.pkl")
#         cls.miss_cols            = joblib.load(MODELS_DIR / "miss_cols.pkl")
#         cls.structural_zero_cols = joblib.load(MODELS_DIR / "structural_zero_cols.pkl")
#         print(f"✅ Models loaded  feat_cols={len(cls.feat_cols)}")

#     @classmethod
#     def is_loaded(cls) -> bool:
#         return cls.xgb_model is not None

#     @classmethod
#     def get_all_users(cls) -> pd.DataFrame:
#         if cls._df_all is None:
#             cls._df_all = pd.read_csv(DATA_DIR / "all_users.csv")
#         return cls._df_all

#     @classmethod
#     def get_test_users(cls) -> pd.DataFrame:
#         if cls._df_test is None:
#             cls._df_test = pd.read_csv(DATA_DIR / "test.csv")
#         return cls._df_test

#     @classmethod
#     def get_predictions(cls) -> pd.DataFrame:
#         return pd.read_csv(DATA_DIR / "predictions_output.csv")













"""
core/model_loader.py  —  DARCRAYS
Singleton that loads all trained artefacts once at startup.
"""
import joblib
import numpy as np
import pandas as pd
import xgboost as xgb
from pathlib import Path

BASE_DIR   = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"
DATA_DIR   = BASE_DIR / "data"
EDA_DIR    = DATA_DIR / "eda"
TEST_DIR   = DATA_DIR / "test_users"


class ModelStore:
    scaler               = None
    gmm                  = None
    xgb_model            = None
    feat_cols            = None
    xgboost_cols         = None
    miss_cols            = None
    structural_zero_cols = None

    _df_all        = None
    _df_test       = None
    _df_test_raw   = None
    _df_test_preds = None

    @classmethod
    def load(cls):
        try:
            # ── joblib artefacts ──────────────────────────────────────────
            cls.scaler = joblib.load(MODELS_DIR / "scaler.joblib")
            cls.gmm    = joblib.load(MODELS_DIR / "gmm.joblib")

            # ── feature_meta.joblib may contain a dict of multiple cols ──
            # feature_meta = joblib.load(MODELS_DIR / "feature_meta.joblib")
            # if isinstance(feature_meta, dict):
            #     cls.feat_cols            = feature_meta.get("feat_cols", [])
            #     cls.xgboost_cols         = feature_meta.get("xgboost_cols", [])
            #     cls.miss_cols            = feature_meta.get("miss_cols", [])
            #     cls.structural_zero_cols = feature_meta.get("structural_zero_cols", [])
            # else:
            #     # fallback: treat as plain list of feature cols
            #     cls.feat_cols = feature_meta

            # AFTER (matches notebook's uppercase keys)
            feature_meta = joblib.load(MODELS_DIR / "feature_meta.joblib")
            if isinstance(feature_meta, dict):
                cls.feat_cols            = feature_meta.get("FEAT_COLS") or feature_meta.get("feat_cols", [])
                cls.xgboost_cols         = feature_meta.get("XGBOOST_COLS") or feature_meta.get("xgboost_cols", [])
                cls.miss_cols            = feature_meta.get("MISS_COLS") or feature_meta.get("miss_cols", [])
                cls.structural_zero_cols = feature_meta.get("STRUCTURAL_ZERO_COLS") or feature_meta.get("structural_zero_cols", [])
            else:
                cls.feat_cols = list(feature_meta)

            # ── XGBoost native load (.ubj binary format) ─────────────────
            cls.xgb_model = xgb.Booster()
            cls.xgb_model.load_model(str(MODELS_DIR / "xgb_final.ubj"))

            print(f"✅ Models loaded | feat_cols={len(cls.feat_cols) if cls.feat_cols else 'N/A'}")

        except FileNotFoundError as e:
            print(f"❌ Model file not found: {e}")
            raise
        except Exception as e:
            print(f"❌ Error loading models: {e}")
            raise

    @classmethod
    def is_loaded(cls) -> bool:
        return cls.xgb_model is not None

    # ── EDA snapshot (all users) ─────────────────────────────────────────
    @classmethod
    def get_all_users(cls) -> pd.DataFrame:
        if cls._df_all is None:
            path = EDA_DIR / "eda_user_level_snapshot.csv"
            if not path.exists():
                raise FileNotFoundError(f"EDA snapshot not found: {path}")
            cls._df_all = pd.read_csv(path)
        return cls._df_all

    # ── Test users raw features ──────────────────────────────────────────
    @classmethod
    def get_test_users(cls) -> pd.DataFrame:
        if cls._df_test is None:
            path = TEST_DIR / "test_10k_raw_features.csv"
            if not path.exists():
                raise FileNotFoundError(f"Test users file not found: {path}")
            cls._df_test = pd.read_csv(path)
        return cls._df_test

    # ── Test users imputed features ──────────────────────────────────────
    @classmethod
    def get_test_imputed(cls) -> pd.DataFrame:
        if cls._df_test_raw is None:
            path = TEST_DIR / "test_10k_imputed_features.csv"
            if not path.exists():
                raise FileNotFoundError(f"Imputed features not found: {path}")
            cls._df_test_raw = pd.read_csv(path)
        return cls._df_test_raw

    # ── Precomputed predictions ──────────────────────────────────────────
    @classmethod
    def get_predictions(cls) -> pd.DataFrame:
        if cls._df_test_preds is None:
            path = TEST_DIR / "test_10k_predictions.csv"
            if not path.exists():
                raise FileNotFoundError(f"Predictions file not found: {path}")
            cls._df_test_preds = pd.read_csv(path)
        return cls._df_test_preds