"""Rule-based fraud indicator detection, negation awareness, and risk score computation."""

from __future__ import annotations

import re
from typing import Any

# Risk score constants (documented formula: 50% SVM margin-scaled index + 50% rule index)
MODEL_MAX_POINTS = 50
RULE_MAX_POINTS = 50
SVM_MARGIN_CLAMP = 1.2  # linear scaling range [-1.2, +1.2] -> [0, 50]

# Negation window checked within the same clause immediately before a match
CLAUSE_SPLIT_RE = re.compile(r"[.!?;:\n]+")
NEGATION_PREFIX_RE = re.compile(
    r"(?:\b(?:no|not|never|zero|without|free of|do not|don't|does not|doesn't|"
    r"will not|won't|cannot|can't|avoid|beware of|scam warning|fake recruiters?)\b"
    r"(?:[\s,/\-]+\w+){0,10}\s*)$",
    re.IGNORECASE,
)

# Positive anti-scam disclaimers that should not raise alarms
SAFE_DISCLAIMER_RE = re.compile(
    r"\b(?:never\s+(?:charge|ask|request|require)|"
    r"no\s+(?:registration|application|training|processing|hidden|upfront)\s+(?:fee|fees|charge|charges|cost|deposit)|"
    r"zero\s+(?:fee|fees|cost|charge)|"
    r"completely\s+free\s+(?:to\s+apply|of\s+cost)|"
    r"free\s+of\s+cost|"
    r"we\s+do\s+not\s+(?:charge|ask\s+for\s+otp|ask\s+for\s+bank)|"
    r"does\s+not\s+charge\s+any\s+fee|"
    r"never\s+ask\s+for\s+(?:your\s+)?(?:otp|password|bank|pin|cvv|card))\b",
    re.IGNORECASE,
)


def _find_non_negated_matches(text: str, patterns: list[tuple[str, re.Pattern[str]]]) -> list[str]:
    """Return human-readable evidence snippets for matches that are not negated."""
    if not text:
        return []

    hits: list[str] = []
    seen: set[str] = set()
    for label, pattern in patterns:
        for match in pattern.finditer(text):
            start, end = match.span()
            raw_prefix = text[max(0, start - 90) : start]
            clause_prefix = CLAUSE_SPLIT_RE.split(raw_prefix)[-1]
            window = text[max(0, start - 20) : min(len(text), end + 25)]

            if NEGATION_PREFIX_RE.search(clause_prefix) or SAFE_DISCLAIMER_RE.search(window):
                continue

            snippet = match.group(0).strip()
            key = f"{label}:{snippet.lower()}"
            if key not in seen:
                seen.add(key)
                hits.append(snippet)
    return hits


UPFRONT_PAYMENT_PATTERNS = [
    ("registration_fee", re.compile(r"\b(?:registration|application|processing|joining|onboarding|training|verification|security|refundable|kit|laptop|equipment|visa|slot|exam|interview)\s+(?:fee|fees|charge|charges|deposit|payment|amount|cost)\b", re.I)),
    ("pay_to_apply", re.compile(r"\b(?:pay|send|transfer|deposit|remit)\s+(?:us\s+|now\s+|first\s+|in\s+advance\s+)?(?:\$|rs\.?|inr|usd|eur|gbp|₹|€|£)?\s*\d[\d,]*(?:\.\d+)?\b", re.I)),
    ("upfront_phrase", re.compile(r"\b(?:upfront\s+(?:fee|payment|deposit|charge)|advance\s+(?:fee|payment|deposit)|wire\s+transfer|western\s+union|moneygram|gift\s+card|buy\s+crypto|cryptocurrency\s+payment|pay\s+before\s+joining|refundable\s+security)\b", re.I)),
]

SENSITIVE_DETAILS_PATTERNS = [
    ("otp_pin", re.compile(r"\b(?:otp|one[- ]time\s+password|atm\s+pin|upi\s+pin|cvv|cvc|net\s+banking\s+password|login\s+password|banking\s+credentials)\b", re.I)),
    ("bank_card", re.compile(r"\b(?:bank\s+account\s+(?:number|details)|credit\s+card\s+(?:number|details)|debit\s+card\s+(?:number|details)|card\s+number\s+and\s+expiry|routing\s+number\s+and\s+account|ifsc\s+and\s+account)\b", re.I)),
    ("identity_docs", re.compile(r"\b(?:share|send|submit|provide|upload)\s+(?:your\s+)?(?:aadhaar|aadhar|pan\s+card|ssn|social\s+security(?:\s+number)?|passport\s+copy|driver'?s?\s+license\s+copy|national\s+id|kyc\s+details|bank\s+passbook)\b", re.I)),
]

UNREALISTIC_EARNINGS_PATTERNS = [
    ("daily_high", re.compile(r"\b(?:earn|make|get\s+paid|income\s+of)\s+(?:up\s+to\s+)?(?:\$|usd\s*|rs\.?\s*|inr\s*|₹\s*)(?:[5-9]\d{2}|\d{1,3},\d{3}|\d{4,})\s*(?:per\s+day|a\s+day|daily|/day)\b", re.I)),
    ("weekly_high", re.compile(r"\b(?:earn|make|get\s+paid)\s+(?:up\s+to\s+)?(?:\$|usd\s*)(?:[3-9],?\d{3}|\d{2,3},?\d{3})\s*(?:per\s+week|a\s+week|weekly|/week)\b", re.I)),
    ("guaranteed_money", re.compile(r"\b(?:guaranteed\s+(?:income|earnings?|salary|profit|returns?)|unlimited\s+(?:income|earning\s+potential)|get\s+rich\s+quick|easy\s+money|work\s+(?:1|2|one|two)\s+hours?\s+(?:a\s+day|daily)\s+(?:and\s+)?earn|no\s+skills?\s+(?:needed|required).{0,25}(?:high\s+pay|earn|salary)|double\s+your\s+(?:money|investment)|100%\s+guaranteed\s+(?:job|income|placement))\b", re.I)),
]

PERSONAL_CONTACT_PATTERNS = [
    ("personal_email", re.compile(r"\b[a-zA-Z0-9._%+-]+@(?:gmail|yahoo|hotmail|outlook|live|rediffmail|protonmail|yandex|aol|icloud|zoho\.in)\.(?:com|in|net|co\.in|me)\b", re.I)),
    ("messaging_app", re.compile(r"\b(?:whatsapp|telegram|signal\s+app|dm\s+(?:us|me)\s+on\s+(?:instagram|facebook|telegram|whatsapp)|contact\s+(?:via|on)\s+(?:whatsapp|telegram|text|sms)|t\.me/|wa\.me/|chat\s+only\s+on\s+(?:whatsapp|telegram|hangouts|skype))\b", re.I)),
]

PRESSURE_PATTERNS = [
    ("urgent_hire", re.compile(r"\b(?:urgent(?:ly)?\s+hiring.{0,30}(?:limited|immediately|today)|immediate\s+joining\s+(?:mandatory|today)|act\s+now|apply\s+within\s+(?:1|2|3|24)\s+hours?|limited\s+slots?\s+(?:left|remaining|only)|first\s+come\s+first\s+serve[d]?|hurry\s+up|spots?\s+filling\s+fast|last\s+chance\s+to\s+apply)\b", re.I)),
    ("no_interview", re.compile(r"\b(?:no\s+interview\s+(?:required|needed)|direct\s+(?:joining|selection|hiring)\s+without\s+interview|instant\s+(?:offer|selection|approval)|guaranteed\s+(?:selection|offer\s+letter)|skip\s+the\s+interview|interview\s+via\s+(?:google\s+hangouts|telegram|whatsapp|yahoo\s+messenger|text\s+only))\b", re.I)),
    ("unusual_instruction", re.compile(r"\b(?:click\s+(?:this|the)\s+link\s+to\s+claim|download\s+(?:our\s+)?(?:apk|exe|installer)|complete\s+(?:a\s+)?paid\s+task|like\s+and\s+subscribe.{0,25}(?:paid|earn)|review\s+products?\s+for\s+commission)\b", re.I)),
]


def analyze_indicators(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Evaluate all 7 required red-flag indicator categories with negation safety."""
    title = (payload.get("title") or "").strip()
    company_name = (payload.get("company_name") or "").strip()
    company_profile = (payload.get("company_profile") or "").strip()
    description = (payload.get("description") or "").strip()
    qualifications = (payload.get("qualifications") or payload.get("requirements") or "").strip()
    application_method = (payload.get("application_method") or "").strip()

    combined_text = "\n".join([title, company_profile, description, qualifications, application_method])
    contact_text = "\n".join([description, qualifications, application_method, company_profile])

    indicators: list[dict[str, Any]] = []

    def add_indicator(
        key: str,
        label: str,
        severity: str,
        weight: int,
        triggered: bool,
        explanation: str,
        evidence: list[str] | None = None,
    ) -> None:
        indicators.append(
            {
                "key": key,
                "label": label,
                "severity": severity,
                "weight": weight if triggered else 0,
                "max_weight": weight,
                "triggered": triggered,
                "explanation": explanation,
                "evidence": (evidence or [])[:4],
            }
        )

    # 1. Upfront payment requests
    payment_hits = _find_non_negated_matches(combined_text, UPFRONT_PAYMENT_PATTERNS)
    add_indicator(
        key="upfront_payment",
        label="Upfront Payment Requests",
        severity="high",
        weight=22,
        triggered=bool(payment_hits),
        explanation=(
            "The posting appears to mention registration, training, equipment, or advance payments. "
            "Legitimate employers do not charge candidates to apply or get hired."
            if payment_hits
            else "No non-negated upfront fee or payment requests were detected."
        ),
        evidence=payment_hits,
    )

    # 2. Requests for OTP, bank, or identity details
    sensitive_hits = _find_non_negated_matches(combined_text, SENSITIVE_DETAILS_PATTERNS)
    add_indicator(
        key="sensitive_details",
        label="OTP, Bank, or Identity Detail Requests",
        severity="high",
        weight=25,
        triggered=bool(sensitive_hits),
        explanation=(
            "The posting appears to request highly sensitive credentials (such as OTP, PIN, bank account, card, "
            "or government ID details) during the application stage. Never share these before verifying the employer."
            if sensitive_hits
            else "No requests for OTPs, banking credentials, or sensitive identity documents were detected."
        ),
        evidence=sensitive_hits,
    )

    # 3. Unrealistic earnings claims
    earning_hits = _find_non_negated_matches(combined_text, UNREALISTIC_EARNINGS_PATTERNS)
    add_indicator(
        key="unrealistic_earnings",
        label="Unrealistic Earnings Claims",
        severity="medium",
        weight=14,
        triggered=bool(earning_hits),
        explanation=(
            "The posting promises unusually high daily/weekly income, guaranteed returns, or high pay for minimal effort."
            if earning_hits
            else "No exaggerated or guaranteed-income claims were detected."
        ),
        evidence=earning_hits,
    )

    # 4. Missing company information
    missing_reasons: list[str] = []
    if not company_name:
        missing_reasons.append("Company name is missing")
    if len(company_profile) < 25:
        missing_reasons.append(
            "Company profile is missing" if not company_profile else "Company profile is very brief (< 25 characters)"
        )
    add_indicator(
        key="missing_company_info",
        label="Missing Company Information",
        severity="low",
        weight=8,
        triggered=bool(missing_reasons),
        explanation=(
            "Key company identity information is missing or overly brief, making independent verification harder."
            if missing_reasons
            else "Both a company name and descriptive company profile are provided."
        ),
        evidence=missing_reasons,
    )

    # 5. Vague descriptions
    word_count = len(description.split())
    vague_reasons: list[str] = []
    if word_count < 25:
        vague_reasons.append(f"Short job description ({word_count} words; fewer than 25)")
    specific_duty_terms = re.findall(
        r"\b(?:responsibilit|develop|design|manage|analyze|support|build|test|coordinate|prepare|maintain|collaborate|report|assist|implement|review|customer|client|team|project|software|data|sales|account|research|operations|schedule|communicate|experience|degree|skills?)\w*\b",
        description,
        re.I,
    )
    if word_count >= 15 and len(specific_duty_terms) < 2:
        vague_reasons.append("Description contains very few concrete role or responsibility terms")
    add_indicator(
        key="vague_description",
        label="Vague Job Description",
        severity="low",
        weight=8,
        triggered=bool(vague_reasons),
        explanation=(
            "The job description is very short or lacks concrete responsibilities, tools, or day-to-day expectations."
            if vague_reasons
            else "The job description includes reasonable detail and role-related terms."
        ),
        evidence=vague_reasons,
    )

    # 6. Personal email or messaging-app contact
    contact_hits = _find_non_negated_matches(contact_text, PERSONAL_CONTACT_PATTERNS)
    add_indicator(
        key="personal_contact",
        label="Personal Email or Messaging-App Contact",
        severity="medium",
        weight=12,
        triggered=bool(contact_hits),
        explanation=(
            "Applications or interviews appear to rely on free personal email domains or messaging apps "
            "(such as WhatsApp or Telegram) instead of an official corporate domain or ATS portal."
            if contact_hits
            else "No personal email addresses or messaging-app contact instructions were detected."
        ),
        evidence=contact_hits,
    )

    # 7. Pressure or unusual application instructions
    pressure_hits = _find_non_negated_matches(combined_text, PRESSURE_PATTERNS)
    add_indicator(
        key="pressure_unusual_instructions",
        label="Pressure or Unusual Application Instructions",
        severity="medium",
        weight=12,
        triggered=bool(pressure_hits),
        explanation=(
            "The posting uses urgency tactics, promises instant hiring without an interview, or asks applicants "
            "to follow unusual instructions (like downloading executables or completing paid tasks)."
            if pressure_hits
            else "No high-pressure tactics or unusual application instructions were detected."
        ),
        evidence=pressure_hits,
    )

    return indicators


def calculate_risk_score(decision_score: float, indicators: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute a transparent, heuristic 0-100 risk score (NOT a probability).

    Documented formula:
        model_component = round(clip((decision_score + 1.2) / 2.4, 0, 1) * 50)
        rule_component  = min(50, sum(weight of triggered indicators))
        risk_score      = min(100, model_component + rule_component)

    Categories:
        Low:    0 - 34  (below 35)
        Medium: 35 - 64 (35 to 64 inclusive)
        High:   65 - 100 (65 and above)
    """
    normalized_margin = max(0.0, min(1.0, (float(decision_score) + SVM_MARGIN_CLAMP) / (2.0 * SVM_MARGIN_CLAMP)))
    model_component = int(round(normalized_margin * MODEL_MAX_POINTS))
    rule_component = int(min(RULE_MAX_POINTS, sum(item["weight"] for item in indicators if item["triggered"])))
    risk_score = int(min(100, model_component + rule_component))

    if risk_score < 35:
        category = "Low"
    elif risk_score <= 64:
        category = "Medium"
    else:
        category = "High"

    return {
        "risk_score": risk_score,
        "risk_category": category,
        "model_component": model_component,
        "rule_component": rule_component,
        "is_probability": False,
        "formula": (
            "risk_score = min(100, round(clip((svm_decision_score + 1.2) / 2.4, 0, 1) * 50) + "
            "min(50, sum(triggered_indicator_weights))). "
            "Heuristic index only — NOT a calibrated probability."
        ),
    }


def evaluate_disagreement(model_label: str, indicators: list[dict[str, Any]]) -> dict[str, Any]:
    """Detect and explain when the SVM model and rule-based indicators disagree."""
    triggered = [item for item in indicators if item["triggered"]]
    high_or_med = [item for item in triggered if item["severity"] in ("high", "medium")]
    rule_total = sum(item["weight"] for item in triggered)

    if model_label == "Genuine Job" and (high_or_med or rule_total >= 20):
        return {
            "has_disagreement": True,
            "type": "model_genuine_rules_flagged",
            "message": (
                "Disagreement detected: The SVM model classified this posting as 'Genuine Job', "
                "but rule-based checks triggered notable warning indicator(s) "
                f"({', '.join(i['label'] for i in high_or_med or triggered)}). "
                "Treat the posting with caution and verify the employer independently before applying."
            ),
        }

    if model_label == "Suspicious Job" and not high_or_med and rule_total <= 8:
        return {
            "has_disagreement": True,
            "type": "model_suspicious_rules_clean",
            "message": (
                "Disagreement detected: The SVM model classified this posting as 'Suspicious Job' "
                "based on text patterns and metadata learned from EMSCAD, even though rule-based checks "
                "found no major explicit scam phrases. Review the posting carefully and verify company details."
            ),
        }

    return {
        "has_disagreement": False,
        "type": "aligned",
        "message": "The SVM model prediction and rule-based indicators are broadly aligned.",
    }
