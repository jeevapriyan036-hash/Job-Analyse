"""Prediction route: analyzes a job posting using LinearSVC + rule-based indicators."""

from __future__ import annotations

from flask import Blueprint, g, jsonify, request

from app.database import SessionLocal
from app.models import JobPrediction
from ml.predictor import predictor
from services.auth_service import login_required
from services.explanation_service import VERIFICATION_CHECKLIST, build_explanation
from services.risk_engine import (
    analyze_indicators,
    calculate_risk_score,
    evaluate_disagreement,
)

prediction_bp = Blueprint("prediction", __name__, url_prefix="/api")

MAX_FIELD_LENGTHS = {
    "title": 255,
    "company_name": 255,
    "company_profile": 10000,
    "description": 20000,
    "qualifications": 10000,
    "salary_range": 120,
    "employment_type": 80,
    "experience": 100,
    "location": 180,
    "application_method": 255,
}


def _clean_text(data: dict, key: str) -> str:
    val = data.get(key)
    if val is None:
        return ""
    return str(val).strip()


@prediction_bp.post("/predict")
@login_required
def predict_job():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Invalid JSON request body."}), 400

    cleaned = {key: _clean_text(data, key) for key in MAX_FIELD_LENGTHS}

    errors: dict[str, str] = {}
    if not cleaned["title"]:
        errors["title"] = "Job title is required."
    if not cleaned["description"]:
        errors["description"] = "Job description is required."
    for key, max_len in MAX_FIELD_LENGTHS.items():
        if len(cleaned[key]) > max_len:
            errors[key] = f"{key.replace('_', ' ').title()} exceeds maximum length ({max_len} characters)."
    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    try:
        model_result = predictor.predict(cleaned)
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 503

    indicators = analyze_indicators(cleaned)
    score_info = calculate_risk_score(model_result["decision_score"], indicators)
    disagreement = evaluate_disagreement(model_result["classification"], indicators)
    explanation = build_explanation(
        classification=model_result["classification"],
        decision_score=model_result["decision_score"],
        risk_score=score_info["risk_score"],
        risk_category=score_info["risk_category"],
        indicators=indicators,
        disagreement=disagreement,
    )

    db = SessionLocal()
    try:
        record = JobPrediction(
            user_id=g.current_user.id,
            job_title=cleaned["title"],
            company_name=cleaned["company_name"] or None,
            company_profile=cleaned["company_profile"] or None,
            description=cleaned["description"],
            qualifications=cleaned["qualifications"] or None,
            salary_range=cleaned["salary_range"] or None,
            employment_type=cleaned["employment_type"] or None,
            experience=cleaned["experience"] or None,
            location=cleaned["location"] or None,
            application_method=cleaned["application_method"] or None,
            classification=model_result["classification"],
            prediction_class=model_result["prediction_class"],
            decision_score=model_result["decision_score"],
            risk_score=score_info["risk_score"],
            risk_category=score_info["risk_category"],
            model_component=score_info["model_component"],
            rule_component=score_info["rule_component"],
            has_disagreement=disagreement["has_disagreement"],
            disagreement_message=disagreement["message"] if disagreement["has_disagreement"] else None,
            indicators_json=indicators,
            explanation=explanation,
        )
        db.add(record)
        db.commit()
        db.refresh(record)

        result = record.to_detail_dict()
        result["model_name"] = model_result["model_name"]
        result["preprocessing_flags"] = model_result["preprocessing_flags"]
        result["verification_advice"] = VERIFICATION_CHECKLIST
        return jsonify(result), 201
    finally:
        db.close()
