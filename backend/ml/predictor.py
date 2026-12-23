"""Runtime predictor wrapping the persisted JobShield SVM pipeline."""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Any

import joblib

from ml.preprocessing import prepare_single_input

SAVED_MODELS_DIR = Path(__file__).resolve().parent.parent / "saved_models"
MODEL_PATH = SAVED_MODELS_DIR / "jobshield_svm_pipeline.joblib"
METRICS_PATH = SAVED_MODELS_DIR / "metrics.json"


class JobShieldPredictor:
    """Thread-safe lazy loader for the trained LinearSVC pipeline."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._pipeline = None
        self._metrics: dict[str, Any] | None = None

    def _ensure_loaded(self) -> None:
        if self._pipeline is None:
            with self._lock:
                if self._pipeline is None:
                    if not MODEL_PATH.exists():
                        raise FileNotFoundError(
                            f"Trained model not found at {MODEL_PATH}. "
                            "Run 'python -m ml.train_model' inside backend/ first."
                        )
                    self._pipeline = joblib.load(MODEL_PATH)

    def get_metrics(self) -> dict[str, Any]:
        """Return saved evaluation metrics without hardcoding."""
        if self._metrics is None and METRICS_PATH.exists():
            with open(METRICS_PATH, "r", encoding="utf-8") as f:
                self._metrics = json.load(f)
        return self._metrics or {}

    def is_ready(self) -> bool:
        return MODEL_PATH.exists()

    def predict(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Run identical preprocessing and return raw SVM class + decision score.

        Never returns a confidence percentage because LinearSVC is uncalibrated.
        """
        self._ensure_loaded()
        features_df = prepare_single_input(payload)
        raw_pred = int(self._pipeline.predict(features_df)[0])
        decision_score = float(self._pipeline.decision_function(features_df)[0])

        label = "Suspicious Job" if raw_pred == 1 else "Genuine Job"
        return {
            "prediction_class": raw_pred,
            "classification": label,
            "decision_score": round(decision_score, 4),
            "is_calibrated": False,
            "confidence_percentage": None,
            "model_name": "LinearSVC (TF-IDF + Metadata, Balanced)",
            "preprocessing_flags": {
                "salary_available": int(features_df["salary_available"].iloc[0]),
                "profile_available": int(features_df["profile_available"].iloc[0]),
                "employment_type": str(features_df["employment_type"].iloc[0]),
                "required_experience": str(features_df["required_experience"].iloc[0]),
            },
        }


predictor = JobShieldPredictor()
