"""Train and evaluate the JobShield LinearSVC model on the EMSCAD dataset.

Usage:
    python -m ml.train_model
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.svm import LinearSVC

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from ml.preprocessing import (  # noqa: E402
    DEDUP_COLUMNS,
    NUMERIC_FLAG_COLUMNS,
    prepare_dataframe,
)

DATASET_PATH = BASE_DIR / "dataset" / "fake_job_postings.csv"
SAVED_MODELS_DIR = BASE_DIR / "saved_models"
MODEL_PATH = SAVED_MODELS_DIR / "jobshield_svm_pipeline.joblib"
METRICS_PATH = SAVED_MODELS_DIR / "metrics.json"


def build_preprocessor() -> ColumnTransformer:
    """Build the shared feature engineering transformer."""
    return ColumnTransformer(
        transformers=[
            (
                "title_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=8000,
                    sublinear_tf=True,
                    strip_accents="unicode",
                ),
                "title",
            ),
            (
                "profile_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=12000,
                    sublinear_tf=True,
                    strip_accents="unicode",
                ),
                "company_profile",
            ),
            (
                "description_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=25000,
                    sublinear_tf=True,
                    strip_accents="unicode",
                ),
                "description",
            ),
            (
                "requirements_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=15000,
                    sublinear_tf=True,
                    strip_accents="unicode",
                ),
                "requirements",
            ),
            (
                "categories",
                OneHotEncoder(handle_unknown="ignore"),
                ["employment_type", "required_experience"],
            ),
            (
                "availability_flags",
                "passthrough",
                list(NUMERIC_FLAG_COLUMNS),
            ),
        ],
        sparse_threshold=0.3,
    )


def evaluate_predictions(y_true: pd.Series, y_pred: np.ndarray) -> dict[str, Any]:
    """Compute fraud-class precision, recall, F1, overall accuracy, and confusion matrix."""
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = (int(v) for v in cm.ravel())
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "fraud_precision": round(float(precision_score(y_true, y_pred, pos_label=1, zero_division=0)), 4),
        "fraud_recall": round(float(recall_score(y_true, y_pred, pos_label=1, zero_division=0)), 4),
        "fraud_f1": round(float(f1_score(y_true, y_pred, pos_label=1, zero_division=0)), 4),
        "confusion_matrix": {
            "labels": ["Genuine Job (0)", "Suspicious Job (1)"],
            "matrix": [[tn, fp], [fn, tp]],
            "tn": tn,
            "fp": fp,
            "fn": fn,
            "tp": tp,
        },
    }


def extract_top_features(pipeline: Pipeline, top_n: int = 15) -> dict[str, list[dict[str, Any]]]:
    """Extract highest-weight positive (suspicious) and negative (genuine) features from LinearSVC."""
    pre = pipeline.named_steps["preprocessor"]
    clf = pipeline.named_steps["classifier"]
    feature_names = pre.get_feature_names_out()
    coefs = clf.coef_.ravel()

    top_pos_idx = np.argsort(coefs)[-top_n:][::-1]
    top_neg_idx = np.argsort(coefs)[:top_n]

    def clean_name(raw: str) -> str:
        return raw.replace("_tfidf__", ": ").replace("categories__", "").replace("availability_flags__", "flag: ")

    return {
        "suspicious_indicators": [
            {"feature": clean_name(feature_names[i]), "weight": round(float(coefs[i]), 4)}
            for i in top_pos_idx
        ],
        "genuine_indicators": [
            {"feature": clean_name(feature_names[i]), "weight": round(float(coefs[i]), 4)}
            for i in top_neg_idx
        ],
    }


def train() -> dict[str, Any]:
    if not DATASET_PATH.exists():
        raise FileNotFoundError(
            f"EMSCAD dataset not found at {DATASET_PATH}. "
            "Download fake_job_postings.csv from Kaggle "
            "(https://www.kaggle.com/datasets/shivamb/real-or-fake-fake-jobposting-prediction) "
            "or OpenML (ID 46655) and place it in backend/dataset/fake_job_postings.csv."
        )

    raw_df = pd.read_csv(DATASET_PATH)
    required_cols = {"title", "company_profile", "description", "requirements", "fraudulent"}
    missing_cols = required_cols - set(raw_df.columns)
    if missing_cols:
        raise ValueError(f"Dataset missing required columns: {sorted(missing_cols)}")

    raw_rows = int(len(raw_df))
    raw_fraud = int(pd.to_numeric(raw_df["fraudulent"], errors="coerce").fillna(0).sum())

    # 1. Clean HTML, handle missing values, compute availability flags
    cleaned_df = prepare_dataframe(raw_df)

    # 2. Drop duplicate postings BEFORE train-test split to avoid data leakage
    dedup_df = cleaned_df.drop_duplicates(subset=list(DEDUP_COLUMNS), keep="first").reset_index(drop=True)
    duplicates_removed = raw_rows - int(len(dedup_df))

    X = dedup_df[
        [
            "title",
            "company_profile",
            "description",
            "requirements",
            "employment_type",
            "required_experience",
            "salary_available",
            "profile_available",
        ]
    ]
    y = dedup_df["fraudulent"]

    # 3. Stratified split (80/20)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    # 4. Primary Model: TF-IDF + metadata + LinearSVC(class_weight='balanced')
    svm_pipeline = Pipeline(
        steps=[
            ("preprocessor", build_preprocessor()),
            (
                "classifier",
                LinearSVC(
                    C=0.5,
                    class_weight="balanced",
                    random_state=42,
                    max_iter=5000,
                ),
            ),
        ]
    )
    svm_pipeline.fit(X_train, y_train)
    svm_pred = svm_pipeline.predict(X_test)
    svm_metrics = evaluate_predictions(y_test, svm_pred)

    # Inspect decision function distribution on test set (for documentation only, NOT probability)
    test_scores = svm_pipeline.decision_function(X_test)
    score_summary = {
        "min": round(float(np.min(test_scores)), 4),
        "p05": round(float(np.percentile(test_scores, 5)), 4),
        "median": round(float(np.median(test_scores)), 4),
        "p95": round(float(np.percentile(test_scores, 95)), 4),
        "max": round(float(np.max(test_scores)), 4),
    }

    # 5. Baseline 1: Majority class DummyClassifier (illustrates accuracy paradox)
    majority_dummy = DummyClassifier(strategy="most_frequent", random_state=42)
    majority_dummy.fit(X_train, y_train)
    majority_metrics = evaluate_predictions(y_test, majority_dummy.predict(X_test))

    # 6. Baseline 2: Stratified random DummyClassifier
    stratified_dummy = DummyClassifier(strategy="stratified", random_state=42)
    stratified_dummy.fit(X_train, y_train)
    stratified_metrics = evaluate_predictions(y_test, stratified_dummy.predict(X_test))

    # 7. Reference Comparison: Simple balanced Logistic Regression on the same features
    lr_pipeline = Pipeline(
        steps=[
            ("preprocessor", build_preprocessor()),
            (
                "classifier",
                LogisticRegression(
                    C=1.0,
                    class_weight="balanced",
                    max_iter=1000,
                    random_state=42,
                ),
            ),
        ]
    )
    lr_pipeline.fit(X_train, y_train)
    lr_metrics = evaluate_predictions(y_test, lr_pipeline.predict(X_test))

    # Save trained SVM model and metrics
    SAVED_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(svm_pipeline, MODEL_PATH)

    report = {
        "model_name": "LinearSVC (class_weight='balanced', C=0.5)",
        "calibrated": False,
        "confidence_percentage_enabled": False,
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "name": "EMSCAD (Employment Scam Aegean Dataset)",
            "file": "backend/dataset/fake_job_postings.csv",
            "source_attribution": "Laboratory of Information & Communication Systems Security, University of the Aegean",
            "raw_rows": raw_rows,
            "raw_fraudulent_count": raw_fraud,
            "duplicates_removed": duplicates_removed,
            "clean_rows": int(len(dedup_df)),
            "clean_genuine_count": int((y == 0).sum()),
            "clean_fraudulent_count": int((y == 1).sum()),
            "fraud_rate_percent": round(float(y.mean() * 100), 2),
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
            "test_genuine_count": int((y_test == 0).sum()),
            "test_fraudulent_count": int((y_test == 1).sum()),
        },
        "features": {
            "tfidf_fields": ["title", "company_profile", "description", "requirements"],
            "binary_flags": ["salary_available", "profile_available"],
            "categorical_fields": ["employment_type", "required_experience"],
        },
        "decision_score_distribution": score_summary,
        "svm_metrics": svm_metrics,
        "baselines": {
            "majority_dummy": {
                "label": "DummyClassifier (most_frequent)",
                **majority_metrics,
            },
            "stratified_dummy": {
                "label": "DummyClassifier (stratified)",
                **stratified_metrics,
            },
            "logistic_regression": {
                "label": "LogisticRegression (balanced, reference)",
                **lr_metrics,
            },
        },
        "top_features": extract_top_features(svm_pipeline, top_n=15),
    }

    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print(f"Saved SVM pipeline to {MODEL_PATH}")
    print(f"Saved evaluation report to {METRICS_PATH}")
    print("\n--- Dataset Summary ---")
    print(json.dumps(report["dataset"], indent=2))
    print("\n--- LinearSVC (Balanced) Metrics (Fraud Class = 1) ---")
    print(json.dumps(report["svm_metrics"], indent=2))
    print("\n--- Baselines ---")
    for name, m in report["baselines"].items():
        print(f"{name}: acc={m['accuracy']}, prec={m['fraud_precision']}, rec={m['fraud_recall']}, f1={m['fraud_f1']}")

    return report


if __name__ == "__main__":
    train()
