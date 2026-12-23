"""Generate clear, non-alarmist explanations and employer verification advice."""

from __future__ import annotations

from typing import Any


VERIFICATION_CHECKLIST = [
    "Verify the company domain, official website, and careers page independently via a search engine—not via links inside the posting.",
    "Cross-check the recruiter's email domain against the company's official domain (be cautious of free Gmail/Yahoo/Telegram contacts).",
    "Never pay registration, training, laptop, visa, or security fees to apply or receive an offer letter.",
    "Never share OTPs, banking credentials, card numbers, or government ID scans before a verified interview and official onboarding.",
    "Confirm the role exists on LinkedIn or official job boards and verify the interviewer's identity before attending.",
    "Read the offer letter carefully for vague role details, unrealistic pay promises, or pressure to accept immediately.",
]


def build_explanation(
    classification: str,
    decision_score: float,
    risk_score: int,
    risk_category: str,
    indicators: list[dict[str, Any]],
    disagreement: dict[str, Any],
) -> str:
    triggered = [item for item in indicators if item["triggered"]]

    parts: list[str] = [
        f"JobShield classified this posting as '{classification}' with a heuristic risk score of "
        f"{risk_score}/100 ({risk_category} Risk). This score is a combined index—not a probability."
    ]

    if classification == "Suspicious Job":
        parts.append(
            f"The LinearSVC model returned a positive margin score ({decision_score:+.3f}), meaning the text "
            "patterns and metadata resemble fraudulent postings seen in the EMSCAD dataset."
        )
    else:
        parts.append(
            f"The LinearSVC model returned a non-positive margin score ({decision_score:+.3f}), meaning the text "
            "patterns and metadata align more closely with genuine postings in the EMSCAD dataset."
        )

    if triggered:
        labels = ", ".join(item["label"] for item in triggered)
        parts.append(f"Rule-based screening flagged {len(triggered)} indicator(s): {labels}.")
    else:
        parts.append(
            "Rule-based screening detected no active red-flag indicators (anti-scam disclaimers such as "
            "'we never charge a fee' are excluded from triggering false alarms)."
        )

    if disagreement.get("has_disagreement"):
        parts.append(disagreement["message"])

    return " ".join(parts)
