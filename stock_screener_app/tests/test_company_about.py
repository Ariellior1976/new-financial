"""Company description from the 10-K business section. No network; the AI is replaced by a fake."""
import sys
import types

from backend import company_about as ca
from backend import sec_data as sec

BODY = ("We design and sell electric bicycles and spare parts to riders in Europe and North America. "
        "Our bicycles are sold through our own stores and online. ") * 20
FILING = ("Table of Contents Item 1. Business 3 Item 1A. Risk Factors 9 "
          "PART I Item 1. Business Overview This Annual Report on Form 10-K contains forward-looking statements. "
          + BODY +
          " Item 1A. Risk Factors Our business depends on ... as described in Item 1. Business of this report.")


def test_business_section_skips_the_table_of_contents_and_cross_references():
    text = sec.business_section(FILING)
    assert text.startswith("Overview This Annual Report")
    assert "Risk Factors" not in text


def test_small_caps_heading():
    assert sec.business_section("ITEM 1. B USINESS GENERAL " + BODY + " ITEM 1A. RISK FACTORS x").startswith("GENERAL")


def test_english_summary_drops_legal_notice_and_heading():
    s = ca.english_summary(sec.business_section(FILING))
    assert s.startswith("We design and sell electric bicycles") and "forward-looking" not in s


def fake_genai(reply: str):
    mod = types.ModuleType("google.generativeai")
    mod.configure = lambda **k: None

    class Model:
        def __init__(self, name):
            pass

        def generate_content(self, prompt):
            assert "<filing>" in prompt and "electric bicycles" in prompt
            return types.SimpleNamespace(text=reply)
    mod.GenerativeModel = Model
    return mod


def use_ai(monkeypatch, reply):
    import google
    fake = fake_genai(reply)
    monkeypatch.setattr("backend.screener.api_key", "k")
    monkeypatch.setitem(sys.modules, "google.generativeai", fake)
    monkeypatch.setattr(google, "generativeai", fake, raising=False)


def test_hebrew_summary_from_the_ai(monkeypatch):
    use_ai(monkeypatch, '{"about_he": "החברה מתכננת ומשווקת אופניים חשמליים לרוכבים באירופה ובצפון אמריקה."}')
    assert ca._hebrew_summary("BIKE", BODY).startswith("החברה מתכננת")


def test_advice_or_non_hebrew_from_the_ai_is_dropped(monkeypatch):
    use_ai(monkeypatch, '{"about_he": "מומלץ לקנות את המניה של החברה הזו עכשיו."}')
    assert ca._hebrew_summary("BIKE", BODY) is None
    use_ai(monkeypatch, '{"about_he": "The company sells bikes."}')
    assert ca._hebrew_summary("BIKE", BODY) is None


def test_no_ai_key_gives_english_only(monkeypatch):
    monkeypatch.setattr("backend.screener.api_key", None)
    monkeypatch.setattr(sec, "latest_annual_business",
                        lambda t: {"text": sec.business_section(FILING), "form": "10-K", "filed": "2026-02-01", "url": "https://www.sec.gov/x"})
    a = ca.get_about("BIKEX")
    assert a["about_he"] is None and a["about_en"].startswith("We design") and a["filed"] == "2026-02-01"
    assert ca.get_about("TEVA.TA") is None
