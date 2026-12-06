"""Lesson ids, titles and right answers, for the monthly report. Mirrors frontend/src/learn/lessons.ts.

tests/test_monthly_report.py fails if the two drift apart; update this list when lessons change.
"""
LESSONS = [
    {"id": "what-is-investing", "he": "מה זה בעצם להשקיע", "en": "What investing actually is", "correct": [1, 1]},
    {"id": "order-of-things", "he": "מה עושים לפני הבורסה", "en": "What comes before the stock market", "correct": [1, 0]},
    {"id": "time-and-risk", "he": "זמן, תנודתיות וירידות", "en": "Time, volatility and falls", "correct": [2, 1]},
    {"id": "stock-or-fund", "he": "מניה בודדת או קרן מחקה", "en": "A single stock or an index fund", "correct": [1, 0]},
    {"id": "costs", "he": "עמלות ודמי ניהול", "en": "Commissions and fees", "correct": [1, 1]},
    {"id": "reading-a-card", "he": "איך לקרוא כרטיס של מניה", "en": "How to read a stock card", "correct": [1, 2]},
    {"id": "tax", "he": "מס על השקעות בישראל", "en": "Tax on investments in Israel", "correct": [0, 1]},
    {"id": "behaviour", "he": "הטעויות הנפוצות", "en": "The common mistakes", "correct": [1, 1]},
    {"id": "first-step", "he": "איך מתחילים בפועל", "en": "How to actually start", "correct": [0, 1]},
    {"id": "real-money", "he": "מהתרגול לכסף אמיתי", "en": "From practice to real money", "correct": [1, 1]},
]
