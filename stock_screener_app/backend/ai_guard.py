"""Shared rules for AI-generated text shown to beginner investors.

The app gives general, educational information. Personalised investment advice
in Israel requires a licence from the Israel Securities Authority, so generated
text must describe, not recommend, and must not invent data it was not given.
"""
import json
import re

RULES = """
Rules you must follow:
- Describe and explain. Never recommend buying, selling or holding, never give entry or exit points,
  price targets, confidence scores or timing advice ("now is a good time").
- Use only the numbers provided to you. Do not invent figures, news, options flow, analyst ratings,
  order sizes or events. If something is unknown, say it is not available.
- Write for a complete beginner in plain Hebrew. Short sentences. Explain any jargon you use.
- Mention at least one risk or limitation of the data.
""".strip()

# Phrases that turn a description into advice. If the model slips, the text is replaced.
_ADVICE = re.compile(
    r"לקנות|למכור|קנייה|קניה|מכירה|(נקודת|מחיר|נקודות) ה?(כניסה|יציאה)|ה?כניסה (נוחה|טובה|אופטימלי)|אופטימלי|"
    r"מומלץ|המלצ|יעד מחיר|הזדמנות|כדאי (להיכנס|לרכוש|להמתין|לחכות|לממש)|לרדוף אחרי|לרכוש|ציון ביטחון|"
    r"\bbuy\b|\bsell\b|\bentry point\b|\bprice target\b",
    re.IGNORECASE,
)


def is_advice(text: str) -> bool:
    return bool(_ADVICE.search(text or ""))


def clean_json(text: str) -> dict:
    text = (text or "").strip()
    text = re.sub(r"^```(?:json)?", "", text).strip()
    text = re.sub(r"```$", "", text).strip()
    return json.loads(text)


def safe_text(text: str | None, fallback: str | None) -> str | None:
    """Return the AI text if it is non-empty and contains no advice wording."""
    if not text or is_advice(text):
        return fallback
    return text.strip()
