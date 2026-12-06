"""What a US company does, in plain words, from the business section of its latest 10-K.

The text comes from SEC EDGAR (see sec_data.latest_annual_business). Two versions are returned:
- about_en: the first plain sentences of the section itself, skipping the legal notices that
  some reports open with. Always available when the filing is.
- about_he: a short Hebrew summary written by the site's AI from that text only, when the AI is
  configured. It goes through the same advice filter as every other AI text on the site.
"""
from __future__ import annotations

import os
import re
import time
from datetime import timedelta

from backend import market_data as md
from backend import sec_data
from backend.ai_guard import RULES, clean_json, safe_text
from backend.cache import cached

MODEL = os.environ.get("ABOUT_MODEL", "gemini-3.1-flash-lite")
AI_RETRY_SECONDS = 6 * 3600
_ai_failed: dict[str, float] = {}

_BOILERPLATE = re.compile(
    r"(?i)forward-looking|this (annual )?report|form 10-k|incorporated (herein|by reference)|"
    r"referred to as|the terms\b|unless the context|“we,”|\"we,\"|safe harbor|was incorporated in|fiscal year"
)
_ABBREV = re.compile(r"(?:\b(?:Inc|Co|Corp|Ltd|Mr|Ms|Dr|No|St|U\.S|e\.g|i\.e|vs|approx)\.|\b[A-Z]\.)$")


def _sentences(text: str) -> list[str]:
    out, start = [], 0
    for m in re.finditer(r"[.!?](?=\s+[A-Z“\"(])", text):
        head = text[start:m.end()]
        if _ABBREV.search(head):
            continue
        out.append(head.strip())
        start = m.end()
    return out


def english_summary(text: str, max_len: int = 420) -> str | None:
    """Up to two plain sentences about the business, without legal notices."""
    picked: list[str] = []
    for s in _sentences(text)[:25]:
        if len(s) < 40 or _BOILERPLATE.search(s) or s.count("“") > 2:
            continue
        s = _LEADING_HEADING.sub("", s)
        if sum(len(x) for x in picked) + len(s) > max_len:
            break
        picked.append(s)
        if len(picked) == 2 or len(s) >= 120:   # one long sentence already says enough
            break
    return " ".join(picked) or None


_LEADING_HEADING = re.compile(
    r"^(?:(?:Business |Company )?Overview|General|GENERAL|OVERVIEW|Company Background|Our Company|Background|Introduction)\s+(?=[A-Z“\"])"
)
_HEBREW = re.compile(r"[֐-׿]")


def _hebrew_summary(ticker: str, text: str) -> str | None:
    from backend.screener import api_key
    if not api_key:
        return None
    import google.generativeai as genai
    prompt = f"""
Summarise in Hebrew, for a complete beginner, what the company with ticker "{ticker}" does.
Use ONLY the text between <filing> tags, taken from the company's annual report to the SEC.
Ignore legal notices and forward-looking statement warnings in it.
Write 2 or 3 short sentences (at most 60 words): what it makes or provides, and for whom.
Do not add facts, numbers, rankings or opinions that are not in the text. Do not use the words
"קנייה", "מכירה", "למכור" or "לקנות"; say "משווקת" or "מספקת" instead.
If the text does not say what the company does, return null.
{RULES}
Return ONLY raw JSON: {{"about_he": "..."}} or {{"about_he": null}}

<filing>
{text[:6000]}
</filing>
"""
    try:
        genai.configure(api_key=api_key)
        data = clean_json(genai.GenerativeModel(MODEL).generate_content(prompt).text)
    except Exception as e:
        print(f"[about] AI failed for {ticker}: {e}")
        return None
    he = data.get("about_he") if isinstance(data, dict) else None
    if not isinstance(he, str) or not _HEBREW.search(he) or not 20 <= len(he) <= 600:
        return None
    return safe_text(he, None)


def get_about(ticker: str) -> dict | None:
    ticker = (ticker or "").upper().strip()
    if not md.valid_ticker(ticker) or ticker.endswith(".TA"):
        return None

    def fetch():
        filing = sec_data.latest_annual_business(ticker)
        if not filing:
            return None
        he = None
        if time.time() - _ai_failed.get(ticker, 0) > AI_RETRY_SECONDS:
            he = _hebrew_summary(ticker, filing["text"])
            if he is None:
                _ai_failed[ticker] = time.time()   # do not ask the AI again on every card open
        return {
            "ticker": ticker,
            "about_en": english_summary(filing["text"]),
            "about_he": he,
            "form": filing["form"],
            "filed": filing["filed"],
            "source": sec_data.SOURCE,
            "source_url": filing["url"],
        }

    # Kept for 30 days once the Hebrew summary exists. Without it the filing text is still cached
    # in sec_data, and the AI is asked again only after AI_RETRY_SECONDS.
    return cached(f"about:{ticker}", fetch, ttl=timedelta(days=30), ok=lambda d: bool(d and d["about_he"]))
