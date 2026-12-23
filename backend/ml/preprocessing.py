"""Shared preprocessing utilities used identically during training and prediction."""

from __future__ import annotations

import html
import re
from typing import Any

import pandas as pd

HTML_TAG_RE = re.compile(r"<[^>]+>")
WHITESPACE_RE = re.compile(r"\s+")
PLACEHOLDER_RE = re.compile(r"#(?:URL|EMAIL|PHONE)_[a-fA-F0-9]+#")

TEXT_COLUMNS = ("title", "company_profile", "description", "requirements")
CATEGORICAL_COLUMNS = ("employment_type", "required_experience")
NUMERIC_FLAG_COLUMNS = ("salary_available", "profile_available")
DEDUP_COLUMNS = (
    "title",
    "company_profile",
    "description",
    "requirements",
    "employment_type",
    "required_experience",
    "salary_range",
)


def strip_html(value: Any) -> str:
    """Remove HTML tags, decode HTML entities, and normalize whitespace."""
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return ""
    text = str(value)
    text = html.unescape(text)
    text = HTML_TAG_RE.sub(" ", text)
    text = WHITESPACE_RE.sub(" ", text)
    return text.strip()


def normalize_category(value: Any) -> str:
    """Normalize categorical fields while preserving missing values as 'Unknown'."""
    cleaned = strip_html(value)
    return cleaned if cleaned else "Unknown"


def combine_text_fields(title: str, company_profile: str, description: str, requirements: str) -> str:
    """Create a readable combined text representation if needed by inspection tools."""
    parts = [p for p in (title, company_profile, description, requirements) if p]
    return " ".join(parts)


def prepare_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """Apply deterministic preprocessing to both EMSCAD training rows and live job inputs."""
    out = pd.DataFrame(index=df.index)

    for col in TEXT_COLUMNS:
        series = df[col] if col in df.columns else pd.Series("", index=df.index)
        out[col] = series.fillna("").map(strip_html)

    raw_salary = df["salary_range"] if "salary_range" in df.columns else pd.Series("", index=df.index)
    out["salary_range"] = raw_salary.fillna("").map(strip_html)

    # Derived binary availability indicators (exact same logic in train and inference)
    out["salary_available"] = (out["salary_range"].str.len() > 0).astype(int)
    out["profile_available"] = (out["company_profile"].str.len() > 0).astype(int)

    for col in CATEGORICAL_COLUMNS:
        series = df[col] if col in df.columns else pd.Series("", index=df.index)
        out[col] = series.fillna("").map(normalize_category)

    if "fraudulent" in df.columns:
        out["fraudulent"] = pd.to_numeric(df["fraudulent"], errors="coerce").fillna(0).astype(int)

    return out


def prepare_single_input(payload: dict[str, Any]) -> pd.DataFrame:
    """Convert a validated API request payload into the exact single-row DataFrame schema."""
    row = {
        "title": payload.get("title", ""),
        "company_profile": payload.get("company_profile", ""),
        "description": payload.get("description", ""),
        "requirements": payload.get("qualifications") or payload.get("requirements", ""),
        "salary_range": payload.get("salary_range", ""),
        "employment_type": payload.get("employment_type", ""),
        "required_experience": payload.get("experience") or payload.get("required_experience", ""),
    }
    return prepare_dataframe(pd.DataFrame([row]))
