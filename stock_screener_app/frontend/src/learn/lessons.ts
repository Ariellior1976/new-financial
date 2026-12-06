// Learning path: short lessons for someone who has never invested.
// Written by hand, general information only (no named securities to buy).
// Each lesson ends with a few questions and, where it helps, a link to try the idea in the app.

import type { Answers } from '../onboarding/questions';

export type Lang = 'he' | 'en';
type Text = Record<Lang, string>;

export type TryAction =
  | { kind: 'card'; symbol: string; label: Text }
  | { kind: 'portfolio'; label: Text }
  | { kind: 'glossary'; termId?: string; label: Text }
  | { kind: 'onboarding'; label: Text }
  | { kind: 'guide'; label: Text };

export interface Quiz {
  q: Text;
  options: Text[];
  correct: number;
  explain: Text;
}

export interface Lesson {
  id: string;
  stage: 1 | 2 | 3;
  minutes: number;
  title: Text;
  /** Paragraphs. Glossary terms inside are linked automatically. */
  body: Record<Lang, string[]>;
  terms: string[];
  tryIt?: TryAction;
  quiz: Quiz[];
}

export const stageLabels: Record<1 | 2 | 3, Text> = {
  1: { he: 'לפני שמשקיעים', en: 'Before you invest' },
  2: { he: 'הכלים', en: 'The tools' },
  3: { he: 'הצעד הראשון', en: 'The first step' },
};

export const lessons: Lesson[] = [
  // ---------------------------------------------------------------- stage 1
  {
    id: 'what-is-investing',
    stage: 1,
    minutes: 4,
    title: { he: 'מה זה בעצם להשקיע', en: 'What investing actually is' },
    body: {
      he: [
        'כשקונים מניה, קונים חלק קטן מחברה. אם החברה מרוויחה יותר לאורך השנים, החלק שלך שווה יותר, ולפעמים היא גם מחלקת לך חלק מהרווח בתור דיבידנד.',
        'כשקונים אגרת חוב, מלווים כסף למדינה או לחברה ומקבלים ריבית. הסיכון בדרך כלל נמוך יותר, וגם התשואה הצפויה.',
        'מדד הוא רשימה של מניות, למשל 500 החברות הגדולות בארה״ב (S&P 500) או 125 הגדולות בתל אביב. המדד מראה מה קרה לשוק כולו.',
        'הכלל שלא משתנה: אין תשואה גבוהה בלי סיכון. מה שיכול לעלות הרבה בשנה יכול גם לרדת הרבה בשנה. מי שמבטיח אחרת מוכר משהו.',
        'מה שעובד לטובתך הוא הזמן. ריבית דריבית אומרת שהרווח של השנה הזו מרוויח בעצמו בשנה הבאה. 10,000 ₪ בתשואה של 6% בשנה הופכים לכ-17,900 ₪ אחרי 10 שנים ולכ-57,400 ₪ אחרי 30.',
      ],
      en: [
        'Buying a stock means buying a small piece of a company. If the company earns more over the years, your piece is worth more, and it may also pay you part of its profit as a dividend.',
        'Buying a bond means lending money to a government or a company in return for interest. The risk is usually lower, and so is the expected return.',
        'An index is a list of stocks, such as the 500 largest US companies (S&P 500) or the 125 largest in Tel Aviv. It shows what happened to the market as a whole.',
        'The rule that never changes: there is no high return without risk. Whatever can rise a lot in a year can also fall a lot in a year. Anyone promising otherwise is selling something.',
        'What works in your favour is time. Compound interest means this year\'s gain earns its own gain next year. ₪10,000 at 6% a year becomes about ₪17,900 after 10 years and about ₪57,400 after 30.',
      ],
    },
    terms: ['stock', 'bond', 'index', 'dividend', 'compound'],
    tryIt: { kind: 'glossary', label: { he: 'לעיין במילון המושגים', en: 'Browse the glossary' } },
    quiz: [
      {
        q: { he: 'מה מקבלים כשקונים מניה?', en: 'What do you get when you buy a stock?' },
        options: [
          { he: 'הלוואה לחברה עם ריבית קבועה', en: 'A loan to the company at fixed interest' },
          { he: 'חלק קטן מהבעלות על החברה', en: 'A small share of ownership in the company' },
          { he: 'הבטחה לרווח שנתי', en: 'A promise of an annual profit' },
        ],
        correct: 1,
        explain: { he: 'מניה היא חלק מהבעלות. הלוואה עם ריבית היא אגרת חוב, ואף אחד לא מבטיח רווח.', en: 'A stock is part ownership. A loan with interest is a bond, and nobody guarantees a profit.' },
      },
      {
        q: { he: 'מישהו מציע השקעה עם 20% בשנה "בלי סיכון". מה סביר להניח?', en: 'Someone offers 20% a year "with no risk". What is likely?' },
        options: [
          { he: 'שזו הזדמנות נדירה', en: 'It is a rare chance' },
          { he: 'שהסיכון קיים ופשוט לא מסופר', en: 'The risk exists and is not being disclosed' },
          { he: 'שזה תלוי בבנק', en: 'It depends on the bank' },
        ],
        correct: 1,
        explain: { he: 'תשואה גבוהה באה תמיד עם סיכון. הבטחה כזו היא סימן אזהרה, ולפעמים סימן להונאה.', en: 'High returns always come with risk. A promise like that is a warning sign and sometimes a sign of fraud.' },
      },
    ],
  },
  {
    id: 'order-of-things',
    stage: 1,
    minutes: 4,
    title: { he: 'מה עושים לפני הבורסה', en: 'What comes before the stock market' },
    body: {
      he: [
        'השקעה בבורסה היא לא הצעד הראשון. יש שלושה דברים שכדאי לסדר קודם, לפי הסדר הזה.',
        'חובות יקרים. מינוס בעו״ש, הלוואה מחברת אשראי או חוב בכרטיס עולים לרוב יותר מ-10% בשנה. סגירת חוב כזה היא תשואה מובטחת שאף השקעה לא נותנת בוודאות.',
        'כרית ביטחון. 3 עד 6 חודשי הוצאות במקום נזיל ובטוח, כמו פיקדון או קרן כספית. כשמשהו משתבש (פיטורים, תיקון ברכב), לא צריך למכור מניות דווקא כשהן בירידה.',
        'החיסכון שכבר יש לך. לרוב השכירים בישראל יש קרן פנסיה, ולחלק גם קרן השתלמות. שם כבר יש כסף בבורסה. כדאי לבדוק באיזה מסלול הוא ומה דמי הניהול, לפני שפותחים חשבון נוסף.',
        'רק אחרי זה מגיע תורו של חשבון מסחר עצמאי, עם כסף שלא תצטרך בשנים הקרובות.',
      ],
      en: [
        'The stock market is not the first step. Three things are worth sorting out first, in this order.',
        'Expensive debt. An overdraft, a non-bank loan or a credit card balance usually costs more than 10% a year. Paying it off is a guaranteed return that no investment can promise.',
        'An emergency cushion. Three to six months of expenses somewhere safe and liquid, such as a deposit or a money market fund. When something goes wrong (a layoff, a car repair) you do not have to sell stocks while they are down.',
        'The savings you already have. Most Israeli employees have a pension fund, and many have a study fund. That money is already in the market. Check its track and its fees before opening another account.',
        'Only then comes a self-managed trading account, with money you will not need in the next few years.',
      ],
    },
    terms: ['money-market', 'study-fund', 'management-fee'],
    tryIt: { kind: 'onboarding', label: { he: 'לבדוק בשאלון אם הבסיס מסודר', en: 'Check your basics in the questionnaire' } },
    quiz: [
      {
        q: { he: 'יש לך 20,000 ₪ וגם מינוס קבוע של 8,000 ₪ בעו״ש. מה עדיף לעשות קודם?', en: 'You have ₪20,000 and a standing ₪8,000 overdraft. What comes first?' },
        options: [
          { he: 'להשקיע הכול ולסגור את המינוס מהרווחים', en: 'Invest it all and pay the overdraft from gains' },
          { he: 'לסגור את המינוס', en: 'Pay off the overdraft' },
          { he: 'לחלק חצי חצי', en: 'Split it half and half' },
        ],
        correct: 1,
        explain: { he: 'הריבית על מינוס גבוהה ומובטחת. הרווח בבורסה לא מובטח. סגירת המינוס היא הרווח הבטוח ביותר שיש.', en: 'Overdraft interest is high and certain. Market gains are not. Clearing the overdraft is the surest gain available.' },
      },
      {
        q: { he: 'למה צריך כרית ביטחון לפני שמשקיעים?', en: 'Why have an emergency cushion before investing?' },
        options: [
          { he: 'כדי לא להיאלץ למכור מניות בזמן ירידה', en: 'So you are never forced to sell stocks during a fall' },
          { he: 'כי הבנק דורש את זה', en: 'Because the bank requires it' },
          { he: 'כדי לקבל ריבית גבוהה יותר', en: 'To earn higher interest' },
        ],
        correct: 0,
        explain: { he: 'הצורך בכסף מגיע לפעמים בדיוק כשהשוק למטה. עם כרית ביטחון ההשקעות יכולות לחכות.', en: 'The need for cash often arrives exactly when the market is down. With a cushion, investments can wait.' },
      },
    ],
  },
  {
    id: 'time-and-risk',
    stage: 1,
    minutes: 5,
    title: { he: 'זמן, תנודתיות וירידות', en: 'Time, volatility and falls' },
    body: {
      he: [
        'גם השוק כולו יורד לפעמים, ולא מעט. S&P 500 ירד בכ-57% מהשיא בין 2007 ל-2009, בכ-34% בתוך חודש בתחילת 2020, ובכ-25% במהלך 2022. בכל הפעמים האלה הוא חזר לשיא, אבל לקח לזה בין חודשים לכמה שנים.',
        'מניה בודדת יכולה לרדת הרבה יותר מזה, ויש חברות שלא חוזרות בכלל.',
        'לכן הזמן הוא חלק מההחלטה. כסף שצריך בעוד שנה או שנתיים לא שייך למניות, כי אין זמן לחכות לחזרה. כסף לעשר שנים ומעלה יכול לעבור ירידות כאלה.',
        'תנודתיות מודדת כמה המחיר קופץ. ירידה מהשיא מודדת כמה כואב זה היה בפועל. שימו לב: ירידה של 50% דורשת עלייה של 100% כדי לחזור לנקודת ההתחלה.',
        'שאלה ששווה לענות עליה מראש: אם התיק ירד ב-30%, מה תעשה? מי שמוכר בפאניקה הופך ירידה זמנית להפסד קבוע.',
      ],
      en: [
        'Even the whole market falls sometimes, and not by a little. The S&P 500 fell about 57% from its peak between 2007 and 2009, about 34% within a month in early 2020, and about 25% during 2022. Each time it got back to its peak, but that took anywhere from months to several years.',
        'A single stock can fall much further, and some companies never come back.',
        'So time is part of the decision. Money you need in a year or two does not belong in stocks, because there is no time to wait for a recovery. Money for ten years or more can ride out falls like these.',
        'Volatility measures how much the price jumps. Drawdown measures how much it actually hurt. Note that a 50% fall needs a 100% rise just to get back to where you started.',
        'A question worth answering in advance: if your portfolio fell 30%, what would you do? Selling in a panic turns a temporary fall into a permanent loss.',
      ],
    },
    terms: ['volatility', 'drawdown', 'sp500', 'bull-bear'],
    tryIt: { kind: 'card', symbol: 'SPY', label: { he: 'לראות את הירידות של S&P 500 בכרטיס של קרן מחקה', en: 'See S&P 500 falls on an index fund card' } },
    quiz: [
      {
        q: { he: 'מניה ירדה ב-50%. בכמה היא צריכה לעלות כדי לחזור למחיר הקודם?', en: 'A stock fell 50%. How much must it rise to get back?' },
        options: [{ he: '50%', en: '50%' }, { he: '75%', en: '75%' }, { he: '100%', en: '100%' }],
        correct: 2,
        explain: { he: 'מ-100 ל-50 זו ירידה של חצי. מ-50 חזרה ל-100 זה פי 2, כלומר עלייה של 100%.', en: 'From 100 to 50 is half. From 50 back to 100 is double, a 100% rise.' },
      },
      {
        q: { he: 'צריך את הכסף לדירה בעוד שנה וחצי. איפה הוא מתאים יותר?', en: 'You need money for a flat in 18 months. Where does it fit better?' },
        options: [
          { he: 'במניות, כי הן מניבות יותר', en: 'Stocks, because they return more' },
          { he: 'במקום יציב כמו פיקדון או קרן כספית', en: 'Somewhere stable like a deposit or a money market fund' },
          { he: 'במניה אחת שעלתה לאחרונה', en: 'One stock that has risen lately' },
        ],
        correct: 1,
        explain: { he: 'בשנה וחצי השוק יכול להיות 30% למטה, ואין זמן לחכות. מניות מתאימות לכסף לטווח ארוך.', en: 'In 18 months the market could be 30% down with no time to wait. Stocks suit long-term money.' },
      },
    ],
  },

  // ---------------------------------------------------------------- stage 2
  {
    id: 'stock-or-fund',
    stage: 2,
    minutes: 5,
    title: { he: 'מניה בודדת או קרן מחקה', en: 'A single stock or an index fund' },
    body: {
      he: [
        'קרן מחקה (או קרן סל) קונה את כל המניות במדד. בקנייה אחת מקבלים פיזור על מאות חברות, ולא צריך לבחור אף אחת מהן.',
        'לבחור מניות בודדות זה קשה גם למקצוענים. לפי דוחות SPIVA של S&P Dow Jones Indices, רובן הגדול של הקרנות המנוהלות בארה״ב השיגו פחות מ-S&P 500 לאורך 15 שנה. אלה אנשים שזו העבודה שלהם.',
        'מניה בודדת היא הימור על חברה אחת. היא יכולה לעשות הרבה יותר מהמדד, וגם הרבה פחות. אם החברה נקלעת לצרות, כל הכסף שהשקעת בה בסכנה.',
        'הרבה משקיעים משלבים: רוב הכסף בקרנות מחקות רחבות, וחלק קטן במניות שמעניינות אותם. זו גם דרך ללמוד בלי לסכן את רוב החיסכון.',
        'בכל כרטיס באתר יש השוואה מול המדד. זו השאלה שכדאי לשאול על כל מניה: האם היא עשתה יותר מהמדד, ובאיזה מחיר של תנודתיות?',
      ],
      en: [
        'An index fund (or ETF) buys every stock in an index. One purchase spreads your money over hundreds of companies, and you do not have to pick any of them.',
        'Picking single stocks is hard even for professionals. According to the SPIVA reports by S&P Dow Jones Indices, the large majority of actively managed US funds returned less than the S&P 500 over 15 years. These are people for whom it is a full-time job.',
        'A single stock is a bet on one company. It can do much better than the index, or much worse. If the company gets into trouble, everything you put in is at risk.',
        'Many investors combine the two: most of the money in broad index funds and a small part in stocks that interest them. It is also a way to learn without risking most of your savings.',
        'Every card on this site compares the security with its index. That is the question to ask about any stock: did it beat the index, and at what cost in volatility?',
      ],
    },
    terms: ['index-fund', 'diversification', 'mutual-fund', 'rps'],
    tryIt: { kind: 'card', symbol: 'SPY', label: { he: 'לפתוח כרטיס של קרן מחקה ולראות מה יש בתוכה', en: 'Open an index fund card and see what is inside' } },
    quiz: [
      {
        q: { he: 'מה היתרון המרכזי של קרן מחקה רחבה?', en: 'What is the main advantage of a broad index fund?' },
        options: [
          { he: 'היא תמיד עולה', en: 'It always rises' },
          { he: 'פיזור רחב ועלות נמוכה בלי לבחור מניות', en: 'Broad diversification at low cost without picking stocks' },
          { he: 'היא מבטיחה דיבידנד', en: 'It guarantees a dividend' },
        ],
        correct: 1,
        explain: { he: 'קרן מחקה יורדת כשהשוק יורד. היתרון הוא פיזור על מאות חברות ודמי ניהול נמוכים.', en: 'An index fund falls when the market falls. The advantage is spreading over hundreds of companies with low fees.' },
      },
      {
        q: { he: 'מה קורה לתיק שכולו במניה אחת אם החברה נכשלת?', en: 'What happens to a portfolio that is all one stock if the company fails?' },
        options: [
          { he: 'הוא יכול לאבד את רוב הערך', en: 'It can lose most of its value' },
          { he: 'הבורסה מחזירה את הכסף', en: 'The exchange refunds the money' },
          { he: 'כלום, כי המדד מגן עליו', en: 'Nothing, the index protects it' },
        ],
        correct: 0,
        explain: { he: 'אין שום גוף שמחזיר כסף על השקעה שנכשלה. לכן מפזרים.', en: 'Nobody refunds a failed investment. That is why people diversify.' },
      },
    ],
  },
  {
    id: 'costs',
    stage: 2,
    minutes: 4,
    title: { he: 'עמלות ודמי ניהול', en: 'Commissions and fees' },
    body: {
      he: [
        'יש שלושה סוגי עלויות עיקריים: עמלת קנייה ומכירה על כל פעולה, דמי משמרת (שחלק מהגופים גובים על עצם החזקת ניירות הערך), ודמי ניהול שהקרן עצמה גובה מדי שנה.',
        'הם נשמעים קטנים, אבל הם יורדים מהכסף כל שנה, גם בשנים של הפסד, וריבית דריבית עובדת גם עליהם. 100,000 ₪ ל-30 שנה בתשואה של 7%: עם דמי ניהול של 0.1% נשארים כ-165,000 ₪ יותר מאשר עם 1%.',
        'עמלת מינימום פוגעת במיוחד בקניות קטנות. עמלה של 5 ₪ על קנייה של 200 ₪ היא 2.5%, עוד לפני שהמחיר זז.',
        'העמלות שונות מאוד בין בנקים לבתי השקעות, ואפשר לרוב גם לבקש הנחה. כדאי להשוות לפני שפותחים חשבון, ולהסתכל על כל סוגי העלויות יחד.',
      ],
      en: [
        'There are three main kinds of cost: a commission on every buy or sell, a custody fee that some providers charge just for holding securities, and the annual management fee the fund itself takes.',
        'They sound small, but they come off your money every year, losing years included, and compounding works on them too. ₪100,000 over 30 years at 7%: with a 0.1% fee you end up about ₪165,000 better off than with 1%.',
        'A minimum commission hurts small purchases most. A ₪5 fee on a ₪200 purchase is 2.5% before the price has moved at all.',
        'Fees vary a lot between banks and brokers, and you can often ask for a discount. Compare before opening an account, and look at all the costs together.',
      ],
    },
    terms: ['commission', 'custody-fee', 'management-fee', 'compound'],
    tryIt: { kind: 'portfolio', label: { he: 'לנסות קנייה קטנה בתיק הווירטואלי ולראות את העמלה', en: 'Try a small buy in the virtual portfolio and see the fee' } },
    quiz: [
      {
        q: { he: 'עמלת מינימום של 7 ₪. כמה אחוז היא מקנייה של 350 ₪?', en: 'A ₪7 minimum commission. What percent is it of a ₪350 purchase?' },
        options: [{ he: '0.2%', en: '0.2%' }, { he: '2%', en: '2%' }, { he: '7%', en: '7%' }],
        correct: 1,
        explain: { he: '7 חלקי 350 זה 0.02, כלומר 2%. כדי להחזיר רק את העמלה המחיר צריך לעלות ב-2%.', en: '7 divided by 350 is 0.02, so 2%. The price must rise 2% just to cover the fee.' },
      },
      {
        q: { he: 'מתי גובים דמי ניהול של קרן?', en: 'When is a fund\'s management fee charged?' },
        options: [
          { he: 'רק בשנים של רווח', en: 'Only in profitable years' },
          { he: 'כל שנה, בלי קשר לתוצאה', en: 'Every year, whatever the result' },
          { he: 'רק במכירה', en: 'Only when you sell' },
        ],
        correct: 1,
        explain: { he: 'דמי ניהול הם אחוז מהכסף שבקרן, ויורדים גם כשהיא בהפסד.', en: 'The fee is a percentage of the money in the fund and is taken even when it is losing.' },
      },
    ],
  },
  {
    id: 'reading-a-card',
    stage: 2,
    minutes: 5,
    title: { he: 'איך לקרוא כרטיס של מניה', en: 'How to read a stock card' },
    body: {
      he: [
        'כל כרטיס באתר בנוי מאותם חלקים. כדאי להכיר אותם לפני שמסתכלים על מניה מסוימת.',
        'ביצוע מול המדד: האם המניה עשתה יותר או פחות מהשוק בשנה, ב-3 וב-5 שנים. ביצוע בעבר לא מבטיח עתיד, אבל הוא מראה מה היה.',
        'תנודתיות וירידה מהשיא: כמה המחיר קופץ, ומה הייתה הנפילה הגדולה. מניה שירדה פעם ב-70% יכולה לעשות את זה שוב.',
        'מכפיל רווח: כמה המשקיעים משלמים על כל שקל של רווח שנתי. מכפיל גבוה אומר שהשוק מצפה לצמיחה מהירה. אם הצמיחה לא מגיעה, המחיר עלול לרדת חזק.',
        'חוב ושיעור רווח: האם החברה מרוויחה מהמכירות שלה, וכמה היא חייבת. חברה עם חוב גבוה רגישה יותר לריבית ולתקופות קשות.',
        'אף מספר לא אומר לבד אם לקנות. הם עוזרים להבין מה קונים ומה יכול להשתבש.',
      ],
      en: [
        'Every card on the site has the same parts. It helps to know them before looking at any particular stock.',
        'Performance vs. the index: did the stock do better or worse than the market over 1, 3 and 5 years. Past performance does not promise anything, but it shows what happened.',
        'Volatility and drawdown: how much the price jumps, and what the biggest fall was. A stock that once fell 70% can do it again.',
        'P/E: how much investors pay for each unit of annual profit. A high P/E means the market expects fast growth. If the growth does not come, the price can fall hard.',
        'Debt and margin: whether the company makes money on its sales and how much it owes. A company with high debt is more sensitive to interest rates and hard times.',
        'No single number says whether to buy. They help you understand what you are buying and what could go wrong.',
      ],
    },
    terms: ['rps', 'pe', 'debt-to-equity', 'margin', 'range-52w'],
    tryIt: { kind: 'card', symbol: 'AAPL', label: { he: 'לפתוח כרטיס של מניה ולזהות את החלקים', en: 'Open a stock card and find each part' } },
    quiz: [
      {
        q: { he: 'מכפיל רווח של 60 אומר בדרך כלל ש...', en: 'A P/E of 60 usually means...' },
        options: [
          { he: 'החברה זולה', en: 'The company is cheap' },
          { he: 'השוק מצפה לצמיחה מהירה ברווח', en: 'The market expects fast profit growth' },
          { he: 'החברה הפסידה כסף', en: 'The company lost money' },
        ],
        correct: 1,
        explain: { he: 'משלמים 60 על כל 1 של רווח רק אם מצפים שהרווח יגדל הרבה. לחברה מפסידה אין מכפיל בכלל.', en: 'People pay 60 for each 1 of profit only if they expect profit to grow a lot. A loss-making company has no P/E at all.' },
      },
      {
        q: { he: 'מניה עלתה ב-300% בחמש השנים האחרונות. מה זה אומר על חמש השנים הבאות?', en: 'A stock rose 300% over five years. What does that say about the next five?' },
        options: [
          { he: 'שהיא תמשיך לעלות', en: 'It will keep rising' },
          { he: 'שהיא תרד', en: 'It will fall' },
          { he: 'שום דבר ודאי', en: 'Nothing certain' },
        ],
        correct: 2,
        explain: { he: 'ביצוע בעבר מראה מה היה, לא מה יהיה.', en: 'Past performance shows what happened, not what will.' },
      },
    ],
  },

  // ---------------------------------------------------------------- stage 3
  {
    id: 'tax',
    stage: 3,
    minutes: 4,
    title: { he: 'מס על השקעות בישראל', en: 'Tax on investments in Israel' },
    body: {
      he: [
        'על רווח ממכירת ניירות ערך משלמים מס רווח הון. לרוב המשקיעים השיעור הוא 25% מהרווח. בעלי הכנסות גבוהות משלמים גם מס יסף.',
        'המס משולם רק כשמוכרים. כל עוד מחזיקים, הרווח הוא על הנייר ואין עליו מס, גם אם הוא גדול.',
        'הפסד ממומש אפשר לקזז מול רווחים באותה שנה. מי שהרוויח 10,000 ₪ במניה אחת והפסיד 4,000 ₪ באחרת משלם מס על 6,000 ₪.',
        'על דיבידנד יש מס של 25%. במניות אמריקאיות הוא מנוכה בארה״ב, בתנאי שממלאים טופס W-8BEN (בית ההשקעות מבקש אותו בפתיחת החשבון).',
        'בחשבון בבנק או בבית השקעות ישראלי המס מנוכה לרוב אוטומטית. בחשבון אצל ברוקר זר האחריות לדווח היא שלך.',
        'כספים בקרן פנסיה ובקרן השתלמות מקבלים הטבות מס משלהם. עוד סיבה לבדוק אותם קודם.',
        'זה מידע כללי. בשאלות על המצב שלך כדאי לפנות ליועץ מס או לרואה חשבון.',
      ],
      en: [
        'Gains from selling securities are subject to capital gains tax. For most investors the rate is 25% of the gain. High earners also pay a surtax.',
        'Tax is paid only when you sell. As long as you hold, the gain is on paper and untaxed, however large.',
        'Realized losses can be offset against gains in the same year. Someone who gained ₪10,000 on one stock and lost ₪4,000 on another pays tax on ₪6,000.',
        'Dividends are taxed at 25%. For US stocks it is withheld in the US, provided you fill in form W-8BEN (brokers ask for it when you open the account).',
        'At an Israeli bank or broker the tax is usually withheld automatically. With a foreign broker, reporting is your responsibility.',
        'Pension and study fund money has its own tax benefits, one more reason to look at them first.',
        'This is general information. For your own situation, ask a tax adviser or an accountant.',
      ],
    },
    terms: ['capital-gains-tax', 'realized-gain', 'dividend', 'study-fund'],
    quiz: [
      {
        q: { he: 'קנית מניה ב-5,000 ₪ והיא שווה היום 8,000 ₪. עוד לא מכרת. כמה מס שילמת?', en: 'You bought a stock for ₪5,000 and it is worth ₪8,000. You have not sold. How much tax have you paid?' },
        options: [{ he: '0 ₪', en: '₪0' }, { he: '750 ₪', en: '₪750' }, { he: '2,000 ₪', en: '₪2,000' }],
        correct: 0,
        explain: { he: 'מס רווח הון משולם רק במכירה. אם תמכור עכשיו, המס יהיה כ-25% מ-3,000 ₪, כלומר 750 ₪.', en: 'Capital gains tax is paid only on sale. Selling now would mean about 25% of ₪3,000, i.e. ₪750.' },
      },
      {
        q: { he: 'הרווחת 6,000 ₪ במניה אחת והפסדת 2,000 ₪ בשנייה, ומכרת את שתיהן באותה שנה. על כמה משלמים מס?', en: 'You gained ₪6,000 on one stock and lost ₪2,000 on another, both sold in the same year. Tax is due on how much?' },
        options: [{ he: '6,000 ₪', en: '₪6,000' }, { he: '4,000 ₪', en: '₪4,000' }, { he: '8,000 ₪', en: '₪8,000' }],
        correct: 1,
        explain: { he: 'ההפסד מקוזז מול הרווח: 6,000 פחות 2,000 זה 4,000 ₪.', en: 'The loss offsets the gain: 6,000 minus 2,000 is ₪4,000.' },
      },
    ],
  },
  {
    id: 'behaviour',
    stage: 3,
    minutes: 4,
    title: { he: 'הטעויות הנפוצות', en: 'The common mistakes' },
    body: {
      he: [
        'רוב הנזק למשקיעים מתחילים לא מגיע מבחירה של מניה לא נכונה. הוא מגיע מהתגובות שלהם.',
        'מכירה בפאניקה: השוק יורד, הכותרות מפחידות, ומוכרים. כך ירידה זמנית הופכת להפסד קבוע, ולרוב מפספסים גם את העלייה שאחריה.',
        'רדיפה אחרי מה שעלה: מניה שעלתה 200% בשנה מושכת תשומת לב. מי שקונה אחרי שכולם כבר מדברים עליה קונה לפעמים קרוב לשיא.',
        'בדיקה כל שעה: מי שמסתכל על התיק כל יום רואה הרבה ירידות קטנות ומרגיש יותר לחץ. מי שהשקיע לעשר שנים לא צריך לדעת מה קרה היום.',
        'טיפים מקבוצות ורשתות: מי שממליץ על מניה ברשתות לא תמיד אומר אם הוא מחזיק בה ואם הוא ימכור לך אותה ביוקר. ייעוץ השקעות אישי בישראל דורש רישיון מרשות ניירות ערך.',
        'דרך פשוטה להתמודד: לכתוב מראש כמה כסף משקיעים, באיזה תדירות, ומה עושים בירידה של 20% או 30%. לפעול לפי הכתוב ולא לפי ההרגשה של אותו יום.',
      ],
      en: [
        'Most of the damage to new investors does not come from picking the wrong stock. It comes from how they react.',
        'Panic selling: the market falls, headlines get scary, and people sell. A temporary fall becomes a permanent loss, and they usually miss the rebound too.',
        'Chasing what rose: a stock up 200% in a year draws attention. Buying after everyone is already talking about it sometimes means buying near the top.',
        'Checking every hour: watching the portfolio daily shows lots of small falls and raises stress. Someone investing for ten years does not need to know what happened today.',
        'Tips from groups and social media: people promoting a stock online do not always say whether they own it or plan to sell it to you at a high price. Personal investment advice in Israel requires a licence from the Israel Securities Authority.',
        'A simple defence: write down in advance how much you invest, how often, and what you do after a 20% or 30% fall. Then follow what you wrote, not how you feel that day.',
      ],
    },
    terms: ['bull-bear', 'momentum', 'sentiment'],
    quiz: [
      {
        q: { he: 'השוק ירד ב-25% ואתה משקיע לעשר שנים. מה הסיכון הגדול ביותר עכשיו?', en: 'The market is down 25% and you invest for ten years. What is the biggest risk now?' },
        options: [
          { he: 'שהשוק ימשיך לרדת עוד שבוע', en: 'That it falls for another week' },
          { he: 'למכור בפאניקה ולקבע את ההפסד', en: 'Selling in a panic and locking in the loss' },
          { he: 'שהעמלות יעלו', en: 'That fees go up' },
        ],
        correct: 1,
        explain: { he: 'ירידות כאלה קרו הרבה פעמים. מה שהופך אותן להפסד קבוע הוא מכירה בתחתית.', en: 'Falls like this have happened many times. What makes them permanent is selling at the bottom.' },
      },
      {
        q: { he: 'מישהו בקבוצת וואטסאפ אומר שמניה "חייבת להכפיל את עצמה". מה כדאי לשאול?', en: 'Someone in a WhatsApp group says a stock "has to double". What should you ask?' },
        options: [
          { he: 'כמה מהר לקנות', en: 'How fast to buy' },
          { he: 'האם הוא מחזיק בה ומה יש לו להרוויח מזה', en: 'Whether they own it and what they gain from you buying' },
          { he: 'כמה אנשים בקבוצה', en: 'How many people are in the group' },
        ],
        correct: 1,
        explain: { he: 'למי שמחזיק במניה יש אינטרס שאחרים יקנו. ייעוץ אישי בישראל דורש רישיון.', en: 'Someone holding a stock benefits when others buy. Personal advice in Israel requires a licence.' },
      },
    ],
  },
  {
    id: 'first-step',
    stage: 3,
    minutes: 5,
    title: { he: 'איך מתחילים בפועל', en: 'How to actually start' },
    body: {
      he: [
        'קודם מתרגלים. התיק הווירטואלי באתר עובד במחירים אמיתיים ועם עמלות, ומשווה כל בחירה למדד. כמה שבועות שם מלמדים איך מרגישה ירידה, בלי לשלם עליה.',
        'פתיחת חשבון: אפשר בבנק או בבית השקעות. כדאי לוודא שהגוף מפוקח בישראל (רשות ניירות ערך מפרסמת רשימות של בעלי רישיון) ולהשוות עמלה לקנייה ומכירה, דמי משמרת, ועמלה על המרת מטבע אם קונים בחו״ל.',
        'סכום ותדירות: הרבה משקיעים מעדיפים להשקיע סכום קבוע כל חודש במקום לנסות לבחור את הרגע הנכון. כך קונים יותר יחידות כשהמחיר נמוך ופחות כשהוא גבוה. שימו לב שעמלת מינימום על סכומים קטנים יכולה לאכול חלק גדול מזה.',
        'לכתוב תוכנית קצרה: למה הכסף מיועד, מתי צריך אותו, כמה משקיעים בחודש, איך מתחלק בין קרנות רחבות למניות בודדות, ומה עושים בירידה. דף אחד מספיק.',
        'פעם בשנה בודקים: האם החלוקה עדיין מתאימה, מה העמלות, והאם המטרה השתנתה. לא צריך יותר מזה.',
      ],
      en: [
        'Practise first. The site\'s virtual portfolio uses real prices and commissions and compares each choice with the index. A few weeks there teach you how a fall feels without paying for it.',
        'Opening an account: at a bank or a broker. Check that the firm is supervised in Israel (the Israel Securities Authority publishes lists of licence holders) and compare the commission on buys and sells, custody fees, and the currency conversion fee if you buy abroad.',
        'Amount and frequency: many investors prefer to put in a fixed sum every month rather than trying to pick the right moment. That buys more units when prices are low and fewer when they are high. Watch out: a minimum commission on small sums can eat a large part of it.',
        'Write a short plan: what the money is for, when you need it, how much you invest a month, how it splits between broad funds and single stocks, and what you do after a fall. One page is enough.',
        'Once a year, review: is the split still right, what are the fees, has the goal changed. You need nothing more.',
      ],
    },
    terms: ['portfolio', 'order-types', 'commission', 'diversification'],
    tryIt: { kind: 'portfolio', label: { he: 'לפתוח את התיק הווירטואלי', en: 'Open the virtual portfolio' } },
    quiz: [
      {
        q: { he: 'מה כדאי לבדוק לפני שפותחים חשבון מסחר?', en: 'What should you check before opening a trading account?' },
        options: [
          { he: 'שהגוף מפוקח, ומה כל העמלות', en: 'That the firm is supervised, and all its fees' },
          { he: 'כמה עוקבים יש לו ברשתות', en: 'How many followers it has online' },
          { he: 'שהוא מבטיח תשואה', en: 'That it guarantees a return' },
        ],
        correct: 0,
        explain: { he: 'פיקוח מגן עליך אם משהו משתבש, והעמלות קובעות כמה נשאר לך. גוף שמבטיח תשואה הוא סימן אזהרה.', en: 'Supervision protects you if something goes wrong, and fees decide how much you keep. A firm promising returns is a warning sign.' },
      },
      {
        q: { he: 'מה היתרון בהשקעה של סכום קבוע כל חודש?', en: 'What is the advantage of investing a fixed sum every month?' },
        options: [
          { he: 'היא מבטיחה רווח', en: 'It guarantees a profit' },
          { he: 'לא צריך לנחש את הרגע הנכון', en: 'You do not have to guess the right moment' },
          { he: 'אין עליה עמלות', en: 'It has no fees' },
        ],
        correct: 1,
        explain: { he: 'אף אחד לא יודע לזהות מראש את התחתית. סכום קבוע מוריד את הצורך לנחש.', en: 'Nobody can spot the bottom in advance. A fixed sum removes the need to guess.' },
      },
    ],
  },
  {
    id: 'real-money',
    stage: 3,
    minutes: 5,
    title: { he: 'מהתרגול לכסף אמיתי', en: 'From practice to real money' },
    body: {
      he: [
        'בתיק הווירטואלי שום החלטה לא עולה כסף. בחשבון אמיתי יש שלושה דברים שלא היו שם: עמלות שיורדות כל שנה, מס כשמוכרים ברווח, ותחושה אחרת כשהשוק יורד.',
        'דמי ניהול נראים קטנים, אבל הם מצטברים. 10,000 ₪ בהתחלה ועוד 500 ₪ בכל חודש, 20 שנה, בתשואה של 7% בשנה לפני דמי ניהול: עם 0.1% נשארים כ-290,000 ₪, ועם 1% כ-260,000 ₪. ההפרש של כ-30,000 ₪ הוא בערך מה שהופקד ב-5 שנים.',
        'אפשר לפתוח חשבון בבנק, בבית השקעות ישראלי או בברוקר זר. אותה קרן עולה אותו מחיר בכולם. ההבדלים הם העמלות, מי מפקח על הגוף, ומי מטפל במס.',
        'בבנק ובבית השקעות ישראלי המס מנוכה בשבילך. בברוקר זר המס לא מנוכה, ומדווחים ומשלמים לבד.',
        'המס על מניה שנקנתה בדולרים מחושב בשקלים. קנית ב-2,500 דולר כשהדולר היה 3.6 ₪ (9,000 ₪) ומכרת ב-3,200 דולר כשהוא 3.8 ₪ (12,160 ₪): הרווח החייב במס הוא 3,160 ₪, והמס 790 ₪. חלק מהרווח הזה בא מעליית הדולר ולא מהמניה.',
        'במדריך "מעבר לכסף אמיתי" אפשר להכניס מספרים משלך ולראות את החישובים.',
      ],
      en: [
        'In the virtual portfolio no decision costs money. A real account adds three things: fees that come off every year, tax when you sell at a gain, and a different feeling when the market falls.',
        'Management fees look small but they add up. ₪10,000 at the start plus ₪500 a month for 20 years at 7% a year before fees: at 0.1% you end with about ₪290,000, at 1% about ₪260,000. The ₪30,000 gap is roughly five years of deposits.',
        'You can open an account at a bank, an Israeli brokerage or a foreign broker. The same fund costs the same in each. The differences are the fees, who supervises the firm, and who deals with the tax.',
        'At an Israeli bank or brokerage the tax is withheld for you. A foreign broker does not withhold it, so you report and pay yourself.',
        'Tax on a stock bought in dollars is worked out in shekels. Bought for $2,500 at ₪3.6 (₪9,000) and sold for $3,200 at ₪3.8 (₪12,160): the taxable gain is ₪3,160 and the tax ₪790. Part of that gain came from the dollar rising, not from the stock.',
        'In the "Moving to real money" guide you can enter your own numbers and see the calculations.',
      ],
    },
    terms: ['management-fee', 'foreign-broker', 'capital-gains-tax', 'fx-fee'],
    tryIt: { kind: 'guide', label: { he: 'לפתוח את המדריך ולחשב עם מספרים משלך', en: 'Open the guide and use your own numbers' } },
    quiz: [
      {
        q: { he: 'פתחת חשבון בברוקר זר ומכרת מניה ברווח. מי משלם את המס לרשות המסים?', en: 'You use a foreign broker and sold a stock at a gain. Who pays the tax to the Israel Tax Authority?' },
        options: [
          { he: 'הברוקר מנכה אותו אוטומטית', en: 'The broker withholds it automatically' },
          { he: 'אתה מדווח ומשלם בעצמך', en: 'You report and pay it yourself' },
          { he: 'אין מס על רווח בחו״ל', en: 'There is no tax on gains abroad' },
        ],
        correct: 1,
        explain: { he: 'ברוקר זר לא מנכה מס ישראלי. הדיווח והתשלום הם באחריותך.', en: 'A foreign broker does not withhold Israeli tax. Reporting and paying are up to you.' },
      },
      {
        q: { he: 'מניה בדולרים לא זזה, אבל הדולר עלה מ-3.5 ל-3.8 ₪ ומכרת. יש רווח חייב במס?', en: 'A dollar stock did not move, but the dollar rose from ₪3.5 to ₪3.8 and you sold. Is there a taxable gain?' },
        options: [
          { he: 'לא, המניה לא עלתה', en: 'No, the stock did not rise' },
          { he: 'כן, כי המס מחושב בשקלים', en: 'Yes, because the tax is worked out in shekels' },
          { he: 'רק אם מכרת בחו״ל', en: 'Only if you sold abroad' },
        ],
        correct: 1,
        explain: { he: 'בחישוב הבסיסי העלות והתמורה מתורגמות לשקלים, ולכן עליית הדולר יוצרת רווח בשקלים. בחוק יש כללים נוספים שיכולים לשנות את זה במקרים מסוימים.', en: 'In the basic calculation cost and proceeds are converted to shekels, so a rising dollar creates a shekel gain. The law has further rules that can change this in some cases.' },
      },
    ],
  },
];

/** Lesson to suggest first, from the questionnaire answers: basics before markets. */
export function suggestedStart(answers: Answers | undefined): string | null {
  if (!answers) return null;
  if (answers.debt === 'overdraft' || answers.debt === 'expensive' || answers.emergency === 'lt1' || answers.emergency === '1to3') return 'order-of-things';
  if (answers.horizon === 'lt1' || answers.horizon === '1to3') return 'time-and-risk';
  return null;
}
