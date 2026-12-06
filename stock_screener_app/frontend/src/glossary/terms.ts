// Glossary of investing terms used across the app, written for complete beginners.
// `aliases` drive automatic linking inside prose (AI summaries, notes, transcripts).
// Hebrew aliases also match with attached prefixes (ה, ב, ל, ו, מ, ש, כ), e.g. "המדד", "ב-S&P 500".

export type Lang = 'he' | 'en';
type Text = Record<Lang, string>;

export type Category = 'basics' | 'market' | 'metrics' | 'trading' | 'costs';

export interface GlossaryTerm {
  id: string;
  category: Category;
  name: Text;
  /** Original English term or acronym, shown next to the Hebrew name. */
  en?: string;
  aliases: string[];
  /** Very common words are left out of automatic linking to avoid clutter. */
  autoLink?: boolean;
  short: Text;
  example?: Text;
  related?: string[];
}

export const categoryLabels: Record<Category, Text> = {
  basics: { he: 'יסודות', en: 'Basics' },
  market: { he: 'מדדים ושוק', en: 'Indices and market' },
  metrics: { he: 'נתונים פיננסיים', en: 'Financial metrics' },
  trading: { he: 'מסחר וניתוח טכני', en: 'Trading and technicals' },
  costs: { he: 'עמלות ומיסים', en: 'Fees and taxes' },
};

export const terms: GlossaryTerm[] = [
  // ---------------------------------------------------------------- basics
  {
    id: 'stock',
    category: 'basics',
    name: { he: 'מניה', en: 'Stock' },
    en: 'Stock',
    aliases: ['מניה', 'מניות', 'stock', 'stocks'],
    autoLink: false,
    short: {
      he: 'חלק קטן בבעלות על חברה. כשהחברה מרוויחה וגדלה, המניה בדרך כלל עולה. כשהיא נחלשת, המניה יורדת.',
      en: 'A small piece of ownership in a company. When the company earns more and grows, the stock usually rises. When it weakens, the stock falls.',
    },
    example: {
      he: 'מי שמחזיק מניה אחת של חברה שיש לה מיליון מניות מחזיק במיליונית ממנה.',
      en: 'Holding one share of a company with a million shares means owning one millionth of it.',
    },
    related: ['dividend', 'market-cap'],
  },
  {
    id: 'bond',
    category: 'basics',
    name: { he: 'אג״ח (איגרת חוב)', en: 'Bond' },
    en: 'Bond',
    aliases: ['אג"ח', 'אג״ח', 'איגרת חוב', 'איגרות חוב', 'אגרות חוב', 'bond', 'bonds'],
    short: {
      he: 'הלוואה שנותנים למדינה או לחברה. בתמורה מקבלים ריבית ואת הסכום המקורי בסוף התקופה. בדרך כלל יציבה יותר ממניות.',
      en: 'A loan you give to a government or a company. In return you get interest and your original amount back at the end. Usually steadier than stocks.',
    },
    example: {
      he: 'אג״ח ממשלתית ל-5 שנים בריבית 4%: על כל 1,000 ₪ מקבלים 40 ₪ בשנה, ובסוף מקבלים את ה-1,000 ₪ בחזרה.',
      en: 'A 5-year government bond at 4%: every ₪1,000 pays ₪40 a year, and you get the ₪1,000 back at the end.',
    },
    related: ['money-market', 'diversification'],
  },
  {
    id: 'index',
    category: 'basics',
    name: { he: 'מדד', en: 'Index' },
    en: 'Index',
    aliases: ['מדד', 'מדדים', 'index', 'indices'],
    short: {
      he: 'רשימה של מניות שמייצגת שוק או תחום, ומחושב לה ממוצע משוקלל. המדד מראה איך השוק כולו מתנהג.',
      en: 'A list of stocks representing a market or field, tracked as a weighted average. It shows how the market as a whole is doing.',
    },
    example: {
      he: 'מדד ת״א 35 כולל את 35 החברות הגדולות בבורסה בתל אביב.',
      en: 'The TA-35 index includes the 35 largest companies on the Tel Aviv Stock Exchange.',
    },
    related: ['index-fund', 'sp500', 'tase-indices'],
  },
  {
    id: 'index-fund',
    category: 'basics',
    name: { he: 'קרן מחקה / תעודת סל', en: 'Index fund / ETF' },
    en: 'ETF',
    aliases: ['קרן מחקה', 'קרנות מחקות', 'תעודת סל', 'תעודות סל', 'ETF', 'ETFs', 'index fund', 'index funds'],
    short: {
      he: 'קרן שקונה את כל המניות במדד מסוים, כך שבקנייה אחת מקבלים פיזור רחב. דמי הניהול בדרך כלל נמוכים.',
      en: 'A fund that buys every stock in a given index, so one purchase gives you broad diversification. Fees are usually low.',
    },
    example: {
      he: 'קרן שעוקבת אחרי S&P 500 מחזיקה בכ-500 חברות אמריקאיות גדולות.',
      en: 'A fund tracking the S&P 500 holds about 500 large US companies.',
    },
    related: ['index', 'management-fee', 'diversification'],
  },
  {
    id: 'mutual-fund',
    category: 'basics',
    name: { he: 'קרן נאמנות', en: 'Mutual fund' },
    en: 'Mutual fund',
    aliases: ['קרן נאמנות', 'קרנות נאמנות', 'mutual fund', 'mutual funds'],
    short: {
      he: 'קופה משותפת של הרבה משקיעים שמנוהלת על ידי חברה מקצועית. קרן מחקה עוקבת אחרי מדד, וקרן מנוהלת מנסה להשיג יותר מהמדד, בדרך כלל בדמי ניהול גבוהים יותר.',
      en: 'A shared pool of many investors\' money run by a professional manager. An index fund tracks an index; an actively managed fund tries to beat it, usually for higher fees.',
    },
    related: ['index-fund', 'money-market', 'management-fee'],
  },
  {
    id: 'money-market',
    category: 'basics',
    name: { he: 'קרן כספית', en: 'Money market fund' },
    en: 'Money market fund',
    aliases: ['קרן כספית', 'קרנות כספיות', 'money market fund', 'money market funds'],
    short: {
      he: 'קרן נאמנות שמשקיעה בפיקדונות ובאג״ח קצרות מאוד. התשואה קרובה לריבית בנק ישראל והסיכון נמוך מאוד. מתאימה לכסף שנדרש בקרוב.',
      en: 'A mutual fund that invests in deposits and very short-term bonds. Returns track the Bank of Israel rate and the risk is very low. Suited to money you need soon.',
    },
    related: ['bond', 'mutual-fund'],
  },
  {
    id: 'dividend',
    category: 'basics',
    name: { he: 'דיבידנד', en: 'Dividend' },
    en: 'Dividend',
    aliases: ['דיבידנד', 'דיבידנדים', 'dividend', 'dividends'],
    short: {
      he: 'חלק מהרווח שהחברה מחלקת לבעלי המניות במזומן. לא כל חברה מחלקת דיבידנד.',
      en: 'Part of the profit a company pays out to shareholders in cash. Not every company pays one.',
    },
    example: {
      he: 'דיבידנד של 2 ₪ למניה, למי שמחזיק 100 מניות, הוא 200 ₪ לפני מס.',
      en: 'A ₪2 dividend per share on 100 shares is ₪200 before tax.',
    },
    related: ['capital-gains-tax', 'stock'],
  },
  {
    id: 'diversification',
    category: 'basics',
    name: { he: 'פיזור', en: 'Diversification' },
    en: 'Diversification',
    aliases: ['פיזור', 'diversification'],
    short: {
      he: 'חלוקת הכסף בין הרבה השקעות שונות, כדי שנפילה של אחת לא תפגע בכל התיק.',
      en: 'Spreading money across many different investments so one failure does not sink the whole portfolio.',
    },
    example: {
      he: 'מי שמחזיק מניה אחת עלול להפסיד הרבה אם החברה נכשלת. מי שמחזיק 500 מניות כמעט לא ירגיש כישלון של חברה אחת.',
      en: 'Holding one stock can mean a big loss if that company fails. Holding 500 stocks, you would barely notice one failure.',
    },
    related: ['index-fund', 'portfolio'],
  },
  {
    id: 'compound',
    category: 'basics',
    name: { he: 'ריבית דריבית', en: 'Compound interest' },
    en: 'Compound interest',
    aliases: ['ריבית דריבית', 'compound interest', 'compounding'],
    short: {
      he: 'רווח על הרווח. התשואה של כל שנה מצטרפת לקרן, ובשנה הבאה גם היא מרוויחה.',
      en: 'Earning on your earnings. Each year\'s return is added to the pot and earns returns the next year too.',
    },
    example: {
      he: '10,000 ₪ בתשואה של 7% בשנה יגיעו אחרי 10 שנים לכ-19,700 ₪, ואחרי 30 שנה לכ-76,000 ₪.',
      en: '₪10,000 growing 7% a year reaches about ₪19,700 after 10 years and about ₪76,000 after 30.',
    },
    related: ['management-fee', 'inflation'],
  },
  {
    id: 'inflation',
    category: 'basics',
    name: { he: 'אינפלציה', en: 'Inflation' },
    en: 'Inflation',
    aliases: ['אינפלציה', 'inflation'],
    short: {
      he: 'עליית מחירים כללית. כשיש אינפלציה, אותו סכום כסף קונה פחות עם הזמן.',
      en: 'A general rise in prices. With inflation, the same amount of money buys less over time.',
    },
    example: {
      he: 'באינפלציה של 3% בשנה, 100 ₪ יקנו אחרי 10 שנים מה ש-74 ₪ קונים היום.',
      en: 'At 3% inflation a year, ₪100 in 10 years buys what ₪74 buys today.',
    },
    related: ['compound', 'money-market'],
  },
  {
    id: 'portfolio',
    category: 'basics',
    name: { he: 'תיק השקעות', en: 'Portfolio' },
    en: 'Portfolio',
    aliases: ['תיק השקעות', 'תיק ההשקעות', 'portfolio'],
    short: {
      he: 'כל ההשקעות שלך יחד: מניות, אג״ח, קרנות ומזומן.',
      en: 'All your investments together: stocks, bonds, funds and cash.',
    },
    related: ['diversification'],
  },
  {
    id: 'sector',
    category: 'basics',
    name: { he: 'סקטור', en: 'Sector' },
    en: 'Sector',
    aliases: ['סקטור', 'סקטורים', 'sector', 'sectors'],
    short: {
      he: 'ענף בכלכלה, כמו טכנולוגיה, בריאות, אנרגיה או ביטחון. מניות באותו סקטור נוטות לזוז יחד.',
      en: 'A branch of the economy such as technology, healthcare, energy or defence. Stocks in the same sector tend to move together.',
    },
    related: ['diversification'],
  },
  {
    id: 'market-cap',
    category: 'basics',
    name: { he: 'שווי שוק', en: 'Market cap' },
    en: 'Market cap',
    aliases: ['שווי שוק', 'שווי השוק', 'market cap', 'market capitalization'],
    short: {
      he: 'השווי של כל המניות של החברה יחד: מחיר המניה כפול מספר המניות.',
      en: 'The value of all of a company\'s shares together: share price times number of shares.',
    },
    example: {
      he: 'חברה עם 100 מיליון מניות במחיר 50 ₪ שווה 5 מיליארד ₪.',
      en: 'A company with 100 million shares at ₪50 is worth ₪5 billion.',
    },
    related: ['ps', 'pe'],
  },
  {
    id: 'ticker',
    category: 'basics',
    name: { he: 'סימול', en: 'Ticker' },
    en: 'Ticker',
    aliases: ['סימול', 'ticker'],
    autoLink: false,
    short: {
      he: 'קיצור באותיות שמזהה נייר ערך בבורסה. מניות מתל אביב מופיעות כאן עם הסיומת ‎.TA.',
      en: 'A short code that identifies a security on an exchange. Tel Aviv stocks appear here with the .TA suffix.',
    },
    example: {
      he: 'NVDA היא אנבידיה, ו-ESLT.TA היא אלביט מערכות.',
      en: 'NVDA is Nvidia, and ESLT.TA is Elbit Systems.',
    },
  },

  // ---------------------------------------------------------------- market
  {
    id: 'sp500',
    category: 'market',
    name: { he: 'S&P 500', en: 'S&P 500' },
    aliases: ['S&P 500', 'S&P500'],
    short: {
      he: 'מדד של כ-500 החברות הגדולות בארה״ב. הוא נחשב למדד המרכזי של שוק המניות האמריקאי.',
      en: 'An index of about 500 of the largest US companies, seen as the main gauge of the US stock market.',
    },
    related: ['index', 'index-fund', 'nasdaq'],
  },
  {
    id: 'nasdaq',
    category: 'market',
    name: { he: 'נאסד״ק', en: 'Nasdaq' },
    en: 'Nasdaq',
    aliases: ['נאסד"ק', 'נאסד״ק', 'Nasdaq'],
    short: {
      he: 'בורסה אמריקאית שרוב חברות הטכנולוגיה הגדולות נסחרות בה. מדד נאסד״ק 100 כולל את 100 החברות הגדולות בה שאינן פיננסיות.',
      en: 'A US exchange where most big tech companies trade. The Nasdaq-100 index holds its 100 largest non-financial companies.',
    },
    related: ['sp500', 'index'],
  },
  {
    id: 'tase-indices',
    category: 'market',
    name: { he: 'מדדי תל אביב (ת״א 35, ת״א 125)', en: 'Tel Aviv indices (TA-35, TA-125)' },
    en: 'TA-35 / TA-125',
    aliases: ['ת"א 125', 'ת״א 125', 'תל אביב 125', 'ת"א 35', 'ת״א 35', 'תל אביב 35', 'תל אביב 100', 'ת״א 100', 'ת"א 100', 'TA-125', 'TA-35', 'TA-100'],
    short: {
      he: 'המדדים המרכזיים של הבורסה בתל אביב. ת״א 35 כולל את 35 החברות הגדולות, ות״א 125 את 125 הגדולות. מדד ת״א 100 הוחלף ב-2017 במדד ת״א 125.',
      en: 'The main Tel Aviv Stock Exchange indices. TA-35 holds the 35 largest companies and TA-125 the 125 largest. The TA-100 was replaced by the TA-125 in 2017.',
    },
    related: ['index'],
  },
  {
    id: 'bull-bear',
    category: 'market',
    name: { he: 'שוק שורי ושוק דובי', en: 'Bull and bear market' },
    en: 'Bullish / Bearish',
    aliases: ['שוק שורי', 'שוק דובי', 'שורי', 'דובי', 'bullish', 'bearish', 'bull market', 'bear market'],
    short: {
      he: 'שוק שורי הוא תקופה של עליות, ושוק דובי הוא תקופה של ירידות. נהוג לקרוא לירידה של 20% ומעלה מהשיא שוק דובי.',
      en: 'A bull market is a period of rising prices and a bear market one of falling prices. A drop of 20% or more from the peak is usually called a bear market.',
    },
    related: ['drawdown', 'bear-case'],
  },
  {
    id: 'bear-case',
    category: 'market',
    name: { he: 'תרחיש דובי', en: 'Bear case' },
    en: 'Bear case',
    aliases: ['תרחיש דובי', 'תרחיש הדובי', 'bear case'],
    short: {
      he: 'התרחיש הפסימי: מה עלול להשתבש בחברה ולגרום למניה לרדת. כדאי לקרוא אותו לפני כל קנייה.',
      en: 'The pessimistic scenario: what could go wrong for the company and push the stock down. Worth reading before any purchase.',
    },
    related: ['bull-bear', 'valuation'],
  },
  {
    id: 'volatility',
    category: 'market',
    name: { he: 'תנודתיות', en: 'Volatility' },
    en: 'Volatility',
    aliases: ['תנודתיות', 'volatility'],
    short: {
      he: 'כמה המחיר קופץ למעלה ולמטה. תנודתיות גבוהה פירושה סיכוי לרווח גדול וגם להפסד גדול בזמן קצר.',
      en: 'How much the price jumps up and down. High volatility means the chance of a big gain and a big loss in a short time.',
    },
    related: ['vix', 'drawdown'],
  },
  {
    id: 'vix',
    category: 'market',
    name: { he: 'VIX ("מדד הפחד")', en: 'VIX ("fear index")' },
    en: 'VIX',
    aliases: ['VIX', 'מדד הפחד'],
    short: {
      he: 'מדד שמודד כמה תנודתיות המשקיעים מצפים לראות ב-S&P 500 בחודש הקרוב. ערך גבוה מעיד על פחד בשוק.',
      en: 'Measures how much volatility investors expect in the S&P 500 over the next month. A high reading signals fear.',
    },
    example: {
      he: 'ערך של 12 עד 20 נחשב רגוע. מעל 30 השוק בלחץ.',
      en: 'Readings of 12 to 20 are considered calm. Above 30 the market is stressed.',
    },
    related: ['volatility', 'sentiment'],
  },
  {
    id: 'drawdown',
    category: 'market',
    name: { he: 'ירידה מהשיא', en: 'Drawdown' },
    en: 'Drawdown',
    aliases: ['ירידה מהשיא', 'drawdown'],
    short: {
      he: 'בכמה אחוזים ירד המחיר מהנקודה הגבוהה ביותר שלו. ככל שהירידה עמוקה יותר, צריך עלייה גדולה יותר כדי לחזור.',
      en: 'How far the price has fallen from its highest point. The deeper the drop, the bigger the rise needed to recover.',
    },
    example: {
      he: 'מניה שהגיעה ל-100 ₪ וירדה ל-70 ₪ נמצאת בירידה של 30% מהשיא. כדי לחזור לשיא היא צריכה לעלות ב-43%.',
      en: 'A stock that peaked at ₪100 and fell to ₪70 is in a 30% drawdown. To get back it has to rise 43%.',
    },
    related: ['bull-bear', 'volatility'],
  },
  {
    id: 'breadth',
    category: 'market',
    name: { he: 'רוחב שוק', en: 'Market breadth' },
    en: 'Adv/Dec Ratio',
    aliases: ['Adv/Dec Ratio', 'Adv/Dec', 'רוחב שוק', 'רוחב השוק'],
    short: {
      he: 'היחס בין מספר המניות שעלו למספר המניות שירדו. יחס מעל 1 אומר שרוב המניות עלו, כלומר העלייה רחבה ולא נשענת על כמה חברות בודדות.',
      en: 'The ratio of stocks that rose to stocks that fell. Above 1 means most stocks rose, so the rally is broad rather than carried by a few names.',
    },
    example: {
      he: 'יחס של 2.4: על כל מניה שירדה, 2.4 מניות עלו.',
      en: 'A ratio of 2.4: for every stock that fell, 2.4 rose.',
    },
  },
  {
    id: 'sentiment',
    category: 'market',
    name: { he: 'סנטימנט', en: 'Sentiment' },
    en: 'Sentiment',
    aliases: ['סנטימנט', 'sentiment'],
    short: {
      he: 'מצב הרוח של המשקיעים: פחד או אופטימיות. סנטימנט קיצוני מתהפך לפעמים, ולכן יש מי שמשתמשים בו כאות הפוך.',
      en: 'The mood of investors: fear or optimism. Extreme sentiment sometimes reverses, so some treat it as a contrarian signal.',
    },
    related: ['vix', 'institutions'],
  },
  {
    id: 'institutions',
    category: 'market',
    name: { he: 'משקיעים מוסדיים', en: 'Institutional investors' },
    en: 'Institutions',
    aliases: ['משקיעים מוסדיים', 'גופים מוסדיים', 'מוסדיים', 'מוסדית', 'institutions', 'institutional'],
    short: {
      he: 'קרנות פנסיה, חברות ביטוח, קרנות נאמנות וקרנות גידור שמנהלות כסף של הרבה אנשים. הקניות והמכירות שלהם מזיזות מחירים.',
      en: 'Pension funds, insurers, mutual funds and hedge funds managing many people\'s money. Their buying and selling moves prices.',
    },
    related: ['volume'],
  },

  // ---------------------------------------------------------------- metrics
  {
    id: 'revenue',
    category: 'metrics',
    name: { he: 'הכנסות', en: 'Revenue' },
    en: 'Revenue',
    aliases: ['הכנסות', 'ההכנסות', 'revenue', 'revenues'],
    short: {
      he: 'סך הכסף שהחברה קיבלה מלקוחות, לפני שמורידים הוצאות.',
      en: 'All the money a company received from customers, before expenses.',
    },
    related: ['margin', 'ps'],
  },
  {
    id: 'eps',
    category: 'metrics',
    name: { he: 'רווח למניה', en: 'Earnings per share' },
    en: 'EPS',
    aliases: ['EPS', 'רווח למניה'],
    short: {
      he: 'הרווח הנקי של החברה מחולק במספר המניות. כך אפשר להשוות רווחיות בין תקופות.',
      en: 'Net profit divided by the number of shares, which makes profitability comparable over time.',
    },
    example: {
      he: 'רווח של 10 מיליון ₪ ו-5 מיליון מניות: רווח למניה של 2 ₪.',
      en: '₪10 million profit and 5 million shares: EPS of ₪2.',
    },
    related: ['eps-growth', 'pe'],
  },
  {
    id: 'eps-growth',
    category: 'metrics',
    name: { he: 'צמיחת רווח', en: 'EPS growth' },
    en: 'EPS Growth',
    aliases: ['צמיחת רווח', 'צמיחת הרווח', 'EPS Growth', 'EPS (Qtr)'],
    short: {
      he: 'בכמה אחוזים גדל הרווח למניה לעומת אותו רבעון בשנה הקודמת. האות Q מסמנת רבעון (Quarter).',
      en: 'How much earnings per share grew compared with the same quarter a year earlier. Q stands for quarter.',
    },
    example: {
      he: 'רווח למניה של 1.40 ₪ לעומת 1.00 ₪ לפני שנה: צמיחה של 40%.',
      en: 'EPS of ₪1.40 against ₪1.00 a year ago: 40% growth.',
    },
    related: ['eps'],
  },
  {
    id: 'pe',
    category: 'metrics',
    name: { he: 'מכפיל רווח', en: 'Price-to-earnings' },
    en: 'P/E',
    aliases: ['מכפיל רווח', 'מכפיל הרווח', 'P/E'],
    short: {
      he: 'מחיר המניה חלקי הרווח השנתי למניה: כמה שקלים המשקיעים משלמים על כל שקל רווח. מכפיל גבוה אומר שהם מצפים לצמיחה.',
      en: 'Share price divided by annual earnings per share: how much investors pay for each unit of profit. A high P/E means they expect growth.',
    },
    example: {
      he: 'מניה ב-100 ₪ עם רווח שנתי של 5 ₪ למניה: מכפיל 20.',
      en: 'A ₪100 stock earning ₪5 per share a year: a P/E of 20.',
    },
    related: ['ps', 'valuation', 'eps'],
  },
  {
    id: 'ps',
    category: 'metrics',
    name: { he: 'מכפיל מכירות', en: 'Price-to-sales' },
    en: 'P/S',
    aliases: ['מכפיל מכירות', 'מכפיל המכירות', 'P/S'],
    short: {
      he: 'שווי השוק חלקי ההכנסות השנתיות. שימושי לחברות שעדיין לא מרוויחות. מכפיל גבוה מאוד אומר שהמחיר מניח צמיחה מהירה לאורך שנים.',
      en: 'Market cap divided by annual revenue. Useful for companies not yet profitable. A very high P/S means the price assumes fast growth for years.',
    },
    related: ['pe', 'valuation', 'revenue'],
  },
  {
    id: 'roe',
    category: 'metrics',
    name: { he: 'תשואה על ההון', en: 'Return on equity' },
    en: 'ROE',
    aliases: ['ROE', 'תשואה על ההון'],
    short: {
      he: 'הרווח השנתי חלקי ההון של בעלי המניות: כמה רווח החברה מייצרת מכל שקל שהבעלים השקיעו בה.',
      en: 'Annual profit divided by shareholders\' equity: how much profit the company makes from each unit the owners put in.',
    },
    example: {
      he: 'ROE של 18%: על כל 100 ₪ הון, החברה הרוויחה 18 ₪ בשנה. מעל 15% נחשב טוב ברוב הענפים.',
      en: 'An ROE of 18%: for every ₪100 of equity the company earned ₪18 in a year. Above 15% is considered good in most industries.',
    },
    related: ['roic'],
  },
  {
    id: 'roic',
    category: 'metrics',
    name: { he: 'תשואה על ההון המושקע', en: 'Return on invested capital' },
    en: 'ROIC',
    aliases: ['ROIC', 'תשואה על ההון המושקע'],
    short: {
      he: 'כמה רווח תפעולי החברה מייצרת מכל הכסף שהושקע בה, גם מבעלי המניות וגם ממלווים. ROIC גבוה לאורך שנים הוא סימן לעסק איכותי עם יתרון תחרותי.',
      en: 'Operating profit generated from all the money invested in the business, by shareholders and lenders. A high ROIC sustained over years signals a quality business with an edge.',
    },
    example: {
      he: 'ROIC של 5 שנים הוא הממוצע לאורך חמש השנים האחרונות, ולכן הוא פחות מושפע משנה טובה או רעה במיוחד.',
      en: 'A 5-year ROIC is the average over the last five years, so one unusually good or bad year matters less.',
    },
    related: ['roe', 'moat'],
  },
  {
    id: 'fcf',
    category: 'metrics',
    name: { he: 'תזרים מזומנים חופשי', en: 'Free cash flow' },
    en: 'FCF',
    aliases: ['FCF Growth', 'FCF', 'תזרים מזומנים חופשי', 'תזרים חופשי'],
    short: {
      he: 'הכסף שנשאר לחברה אחרי הוצאות התפעול וההשקעות בציוד. ממנו משלמים דיבידנד, קונים מניות חזרה או מקטינים חוב. קשה יותר לייפות אותו מאשר את הרווח החשבונאי.',
      en: 'Cash left after operating costs and investment in equipment. It pays dividends, buybacks or debt reduction, and is harder to dress up than accounting profit.',
    },
    related: ['revenue', 'dividend'],
  },
  {
    id: 'margin',
    category: 'metrics',
    name: { he: 'שולי רווח', en: 'Profit margin' },
    en: 'Margin',
    aliases: ['שולי רווח', 'שולי הרווח', 'רווחיות תפעולית', 'profit margin', 'margin'],
    short: {
      he: 'איזה אחוז מההכנסות נשאר כרווח.',
      en: 'The percentage of revenue left over as profit.',
    },
    example: {
      he: 'הכנסות של 100 ₪ ורווח של 15 ₪: שולי רווח של 15%.',
      en: '₪100 of revenue and ₪15 of profit: a 15% margin.',
    },
    related: ['revenue'],
  },
  {
    id: 'valuation',
    category: 'metrics',
    name: { he: 'הערכת שווי', en: 'Valuation' },
    en: 'Valuation',
    aliases: ['הערכת שווי', 'הערכת השווי', 'valuation'],
    short: {
      he: 'כמה החברה שווה ביחס לרווחים, להכנסות או לנכסים שלה. חברה מצוינת יכולה להיות השקעה גרועה אם המחיר גבוה מדי.',
      en: 'What a company is worth relative to its profits, revenue or assets. A great company can be a poor investment if the price is too high.',
    },
    related: ['pe', 'ps'],
  },
  {
    id: 'moat',
    category: 'metrics',
    name: { he: 'חפיר כלכלי', en: 'Economic moat' },
    en: 'Moat',
    aliases: ['חפיר כלכלי', 'חפיר', 'moat'],
    short: {
      he: 'יתרון שמגן על החברה מפני מתחרים לאורך זמן: מותג חזק, פטנטים, עלויות נמוכות, או לקוחות שקשה להם לעבור לספק אחר.',
      en: 'An advantage that protects a company from competitors over time: a strong brand, patents, low costs, or customers who find it hard to switch.',
    },
    related: ['roic'],
  },
  {
    id: 'backlog',
    category: 'metrics',
    name: { he: 'צבר הזמנות', en: 'Order backlog' },
    en: 'Backlog',
    aliases: ['צבר הזמנות', 'צבר ההזמנות', 'backlog'],
    short: {
      he: 'הזמנות שהחברה כבר קיבלה ועוד לא סיפקה. צבר גדול נותן תמונה על ההכנסות בשנים הקרובות. נפוץ בחברות ביטחון ותשתיות.',
      en: 'Orders already received but not yet delivered. A large backlog gives visibility into revenue for the coming years. Common in defence and infrastructure.',
    },
    related: ['revenue'],
  },

  // ---------------------------------------------------------------- trading
  {
    id: 'debt-to-equity',
    category: 'metrics',
    name: { he: 'יחס חוב להון', en: 'Debt-to-equity' },
    en: 'Debt/Equity',
    aliases: ['יחס חוב להון', 'debt to equity', 'debt-to-equity'],
    short: {
      he: 'כמה החברה חייבת לעומת מה ששייך לבעלי המניות. יחס של 0.5 אומר חצי שקל חוב על כל שקל הון. חוב גבוה מכביד כשהריבית עולה או כשהעסקים נחלשים.',
      en: 'How much the company owes compared with what belongs to shareholders. 0.5 means half a unit of debt per unit of equity. High debt hurts when rates rise or business slows.',
    },
    related: ['margin', 'fcf'],
  },
  {
    id: 'earnings-report',
    category: 'metrics',
    name: { he: 'דוח רבעוני', en: 'Quarterly report' },
    en: 'Earnings report',
    aliases: ['דוח רבעוני', 'דוחות רבעוניים', 'earnings report', 'quarterly results'],
    short: {
      he: 'פעם בשלושה חודשים חברה ציבורית מפרסמת כמה מכרה, כמה הרוויחה ומה היא צופה. ביום הדוח המחיר זז לפעמים ב-10% ויותר.',
      en: 'Every three months a public company publishes its sales, profit and outlook. On report day the price sometimes moves 10% or more.',
    },
    related: ['eps', 'revenue'],
  },
  {
    id: 'range-52w',
    category: 'trading',
    name: { he: 'טווח 52 שבועות', en: '52-week range' },
    en: '52-week range',
    aliases: ['טווח 52 שבועות', '52-week range'],
    short: {
      he: 'המחיר הנמוך והגבוה ביותר בשנה האחרונה. מראה איפה המחיר של היום עומד ביחס לשנה שעברה, ולא מנבא לאן הוא ילך.',
      en: 'The lowest and highest price over the past year. It shows where today\'s price sits relative to last year; it does not predict where it goes.',
    },
    related: ['volatility', 'drawdown'],
  },
  {
    id: 'rps',
    category: 'trading',
    name: { he: 'ביצוע מול המדד', en: 'Performance vs. the index' },
    en: 'Relative performance',
    aliases: ['מול המדד', 'ביצוע מול המדד', 'מדד RPS', 'RPS', 'חוזק יחסי', 'relative strength', 'vs. index'],
    short: {
      he: 'ההפרש בין התשואה של המניה לתשואת המדד שאליו משווים אותה, באותה תקופה. באפליקציה הזו משווים חצי שנה: מניות אמריקאיות מול S&P 500, ומניות מתל אביב מול ת״א 125.',
      en: 'The gap between a stock\'s return and its benchmark index over the same period. This app compares six months: US stocks against the S&P 500, Tel Aviv stocks against the TA-125.',
    },
    example: {
      he: 'המניה עלתה ב-20% והמדד ב-5%: המניה הקדימה את המדד ב-15 נקודות אחוז. זה לא אומר שהיא תמשיך כך.',
      en: 'The stock rose 20% and the index 5%: it beat the index by 15 percentage points. That does not mean it will continue.',
    },
    related: ['momentum'],
  },
  {
    id: 'momentum',
    category: 'trading',
    name: { he: 'מומנטום', en: 'Momentum' },
    en: 'Momentum',
    aliases: ['מומנטום', 'momentum'],
    short: {
      he: 'הנטייה של מניה שעולה להמשיך לעלות לזמן מה, ושל מניה שיורדת להמשיך לרדת. מומנטום יכול להתהפך מהר.',
      en: 'The tendency of a rising stock to keep rising for a while, and a falling one to keep falling. Momentum can reverse quickly.',
    },
    related: ['rps', 'breakout'],
  },
  {
    id: 'moving-average',
    category: 'trading',
    name: { he: 'ממוצע נע', en: 'Moving average' },
    en: 'MA',
    aliases: ['ממוצע נע', 'הממוצע הנע', '50MA', '200MA', 'moving average'],
    short: {
      he: 'ממוצע מחירי הסגירה במספר הימים האחרונים, שמחליק רעשים יומיים. ממוצע של 50 יום משקף מגמה קצרה, וממוצע של 200 יום מגמה ארוכה.',
      en: 'The average closing price over recent days, smoothing out daily noise. A 50-day average reflects the short trend, a 200-day the long one.',
    },
    related: ['stage2'],
  },
  {
    id: 'stage2',
    category: 'trading',
    name: { he: 'שלב 2', en: 'Stage 2' },
    en: 'Stage 2',
    aliases: ['שלב 2', 'Stage 2'],
    short: {
      he: 'מונח משיטת ניתוח השלבים של סטן ויינשטיין: שלב 1 הוא דשדוש, שלב 2 מגמת עלייה, שלב 3 התמתנות בשיא, ושלב 4 מגמת ירידה. באפליקציה הזו מניה נמצאת בשלב 2 כשהמחיר מעל הממוצע הנע של 50 יום, והוא מעל הממוצע של 200 יום.',
      en: 'From Stan Weinstein\'s stage analysis: stage 1 is a sideways base, stage 2 an uptrend, stage 3 a top, stage 4 a downtrend. In this app a stock is in stage 2 when price is above the 50-day moving average and that is above the 200-day.',
    },
    related: ['moving-average', 'breakout'],
  },
  {
    id: 'breakout',
    category: 'trading',
    name: { he: 'פריצה', en: 'Breakout' },
    en: 'Breakout',
    aliases: ['פריצה', 'פרצה', 'פרץ', 'breakout'],
    short: {
      he: 'מצב שבו המחיר עולה מעל רמה שבה הוא נעצר כמה פעמים בעבר. סוחרים טכניים רואים בזה סימן להמשך עלייה, אבל הרבה פריצות נכשלות.',
      en: 'When the price rises above a level where it stalled several times before. Technical traders read it as a sign of further gains, but many breakouts fail.',
    },
    related: ['resistance', 'pivot', 'volume'],
  },
  {
    id: 'resistance',
    category: 'trading',
    name: { he: 'התנגדות ותמיכה', en: 'Resistance and support' },
    en: 'Resistance',
    aliases: ['רמות ההתנגדות', 'רמות התנגדות', 'התנגדות', 'resistance'],
    short: {
      he: 'רמת מחיר שבה המניה נעצרה בעבר בדרך למעלה (התנגדות) או בדרך למטה (תמיכה). אלה כלים של ניתוח טכני ולא חוקי טבע.',
      en: 'A price level where the stock stalled before on the way up (resistance) or down (support). These are technical-analysis tools, not laws of nature.',
    },
    related: ['breakout'],
  },
  {
    id: 'pivot',
    category: 'trading',
    name: { he: 'נקודת קנייה (Pivot)', en: 'Pivot point' },
    en: 'Pivot',
    aliases: ['נקודת קנייה', 'נקודת כניסה', 'pivot'],
    short: {
      he: 'מונח מניתוח טכני: המחיר שמעליו, לפי השיטה, המניה פורצת מתבנית מסחר. זו נקודה שהשיטה מגדירה, לא הבטחה שהמניה תעלה.',
      en: 'A technical-analysis term: the price above which, by the method, a stock breaks out of a pattern. It is a point the method defines, not a promise the stock will rise.',
    },
    related: ['breakout', 'extended'],
  },
  {
    id: 'extended',
    category: 'trading',
    name: { he: 'מורחב (No Chase)', en: 'Extended (no chase)' },
    en: 'No Chase',
    aliases: ['מורחב מדי', 'מורחב', 'no chase'],
    short: {
      he: 'המניה כבר עלתה הרבה מעל נקודת הפריצה. קנייה בשלב הזה מסוכנת יותר, כי ירידה חזרה לרמה הקודמת סבירה.',
      en: 'The stock has already run well above its breakout point. Buying now is riskier, because a pullback to the earlier level is likely.',
    },
    related: ['pivot', 'breakout'],
  },
  {
    id: 'volume',
    category: 'trading',
    name: { he: 'מחזור מסחר', en: 'Trading volume' },
    en: 'Volume',
    aliases: ['מחזור מסחר', 'מחזור המסחר', 'נפח מסחר', 'נפח המסחר', 'נפח גבוה', 'volume'],
    short: {
      he: 'כמה מניות, או כמה כסף, החליפו ידיים ביום. תנועת מחיר עם מחזור גבוה נחשבת משמעותית יותר, כי השתתפו בה הרבה משקיעים.',
      en: 'How many shares, or how much money, changed hands in a day. A price move on high volume counts for more because many investors took part.',
    },
    related: ['breakout', 'institutions'],
  },
  {
    id: 'options',
    category: 'trading',
    name: { he: 'אופציות', en: 'Options' },
    en: 'Options',
    aliases: ['אופציות Call', 'אופציות', 'אופציה', 'OTM', 'מחוץ לכסף', 'options'],
    short: {
      he: 'חוזה שנותן זכות לקנות (Call) או למכור (Put) מניה במחיר קבוע עד תאריך מסוים. אופציה מחוץ לכסף (OTM) היא כזו שעוד לא משתלם לממש. מסוכן מאוד למתחילים: אפשר להפסיד את כל הסכום.',
      en: 'A contract giving the right to buy (call) or sell (put) a stock at a fixed price until a set date. An out-of-the-money (OTM) option is not yet worth exercising. Very risky for beginners: you can lose the whole amount.',
    },
  },
  {
    id: 'order-types',
    category: 'trading',
    name: { he: 'פקודת שוק ופקודת לימיט', en: 'Market and limit orders' },
    en: 'Market / Limit order',
    aliases: ['פקודת שוק', 'פקודת לימיט', 'limit order', 'market order'],
    short: {
      he: 'פקודת שוק קונה מיד במחיר הנוכחי, גם אם הוא זז. פקודת לימיט קונה רק במחיר שקבעת או טוב ממנו, ואולי לא תתבצע בכלל. למתחילים לימיט בטוחה יותר.',
      en: 'A market order buys immediately at the current price, even if it moves. A limit order only buys at your price or better, and may never fill. Limit orders are safer for beginners.',
    },
    related: ['spread'],
  },
  {
    id: 'spread',
    category: 'trading',
    name: { he: 'מרווח קנייה-מכירה', en: 'Bid-ask spread' },
    en: 'Spread',
    aliases: ['מרווח קנייה-מכירה', 'bid-ask spread', 'bid-ask'],
    short: {
      he: 'ההפרש בין המחיר הגבוה ביותר שקונים מוכנים לשלם לבין המחיר הנמוך ביותר שמוכרים מוכנים לקבל. במניות שנסחרות מעט המרווח גדול, וזו עלות נסתרת.',
      en: 'The gap between the highest price buyers will pay and the lowest price sellers will accept. In thinly traded stocks it is wide, which is a hidden cost.',
    },
    related: ['order-types', 'volume'],
  },

  // ---------------------------------------------------------------- costs
  {
    id: 'management-fee',
    category: 'costs',
    name: { he: 'דמי ניהול', en: 'Management fee' },
    en: 'Management fee',
    aliases: ['דמי ניהול', 'דמי הניהול', 'management fee', 'management fees'],
    short: {
      he: 'אחוז שנתי מהכסף שהקרן גובה, בלי קשר לרווח. נשמע קטן, אבל מצטבר לאורך שנים.',
      en: 'An annual percentage of your money the fund charges, regardless of performance. It sounds small but adds up over years.',
    },
    example: {
      he: '100,000 ₪ לאורך 30 שנה בתשואה של 7% לפני עמלות: ההבדל בין דמי ניהול של 0.1% ל-1% הוא בערך 165,000 ₪.',
      en: '₪100,000 over 30 years at 7% before fees: the difference between a 0.1% and a 1% fee is about ₪165,000.',
    },
    related: ['compound', 'index-fund', 'commission'],
  },
  {
    id: 'average-cost',
    category: 'costs',
    name: { he: 'מחיר עלות ממוצע', en: 'Average cost' },
    en: 'Average cost',
    aliases: ['מחיר עלות', 'מחיר העלות', 'average cost'],
    short: {
      he: 'כמה שילמת בממוצע על כל יחידה, כולל עמלות. אם קנית פעמיים במחירים שונים, הממוצע נמצא ביניהם. לפיו מחשבים את הרווח או ההפסד.',
      en: 'What you paid per unit on average, commissions included. Buy twice at different prices and the average sits between them. Gain or loss is measured from it.',
    },
    related: ['commission', 'realized-gain'],
  },
  {
    id: 'realized-gain',
    category: 'costs',
    name: { he: 'רווח ממומש', en: 'Realized gain' },
    en: 'Realized gain',
    aliases: ['רווח ממומש', 'הפסד ממומש', 'realized gain', 'realized loss'],
    short: {
      he: 'רווח או הפסד שנוצר כשמוכרים. כל עוד לא מכרת, הרווח הוא "על הנייר" ויכול להשתנות. על רווח ממומש משלמים מס רווח הון.',
      en: 'The gain or loss locked in when you sell. Until you sell it is only "on paper" and can change. Capital gains tax is paid on realized gains.',
    },
    related: ['capital-gains-tax', 'average-cost'],
  },
  {
    id: 'commission',
    category: 'costs',
    name: { he: 'עמלת קנייה ומכירה', en: 'Trading commission' },
    en: 'Commission',
    aliases: ['עמלת קנייה', 'עמלות', 'עמלה', 'commission', 'commissions'],
    short: {
      he: 'תשלום לבנק או לברוקר על כל פעולה. יש עמלה באחוזים, עמלה קבועה, ועמלת מינימום שפוגעת במיוחד בקניות קטנות.',
      en: 'A charge by the bank or broker on each trade. It can be a percentage, a flat fee, or a minimum fee that hurts small purchases most.',
    },
    example: {
      he: 'עמלת מינימום של 15 ₪ על קנייה של 500 ₪ היא 3% מהסכום.',
      en: 'A ₪15 minimum fee on a ₪500 purchase is 3% of the amount.',
    },
    related: ['custody-fee', 'management-fee'],
  },
  {
    id: 'custody-fee',
    category: 'costs',
    name: { he: 'דמי משמרת', en: 'Custody fee' },
    en: 'Custody fee',
    aliases: ['דמי משמרת', 'custody fee'],
    short: {
      he: 'עמלה שחלק מהבנקים גובים על החזקת ניירות הערך בחשבון, גם כשלא עושים כלום. כדאי לבדוק אותה לפני פתיחת חשבון.',
      en: 'A fee some banks charge just for holding securities in your account, even when you do nothing. Check it before opening an account.',
    },
    related: ['commission'],
  },
  {
    id: 'capital-gains-tax',
    category: 'costs',
    name: { he: 'מס רווח הון', en: 'Capital gains tax' },
    en: 'Capital gains tax',
    aliases: ['מס רווח הון', 'מס רווחי הון', 'מיסוי רווחי הון', 'capital gains tax'],
    short: {
      he: 'מס על הרווח כשמוכרים נייר ערך ביותר ממה שקנית. בישראל השיעור לרוב המשקיעים הוא 25%. המס משולם רק במכירה, לא כל עוד מחזיקים.',
      en: 'Tax on the profit when you sell a security for more than you paid. In Israel the rate for most investors is 25%. It is paid only on sale, not while you hold.',
    },
    example: {
      he: 'קנית ב-10,000 ₪ ומכרת ב-14,000 ₪: מס של 25% על הרווח של 4,000 ₪, כלומר 1,000 ₪.',
      en: 'Bought for ₪10,000 and sold for ₪14,000: 25% tax on the ₪4,000 gain, which is ₪1,000.',
    },
    related: ['study-fund', 'dividend'],
  },
  {
    id: 'study-fund',
    category: 'costs',
    name: { he: 'קרן השתלמות', en: 'Study fund (Keren Hishtalmut)' },
    en: 'Keren Hishtalmut',
    aliases: ['קרן השתלמות', 'קרן ההשתלמות', 'keren hishtalmut', 'study fund'],
    short: {
      he: 'חיסכון לטווח בינוני דרך העבודה או כעצמאי. אחרי 6 שנים אפשר למשוך, והרווחים פטורים ממס רווח הון עד תקרת ההפקדה. אפשר לבחור מסלול השקעה, כולל מסלול שעוקב אחרי מדד.',
      en: 'Medium-term savings through an employer or as self-employed. After 6 years it can be withdrawn and gains are exempt from capital gains tax up to the deposit ceiling. You can choose an investment track, including index-tracking ones.',
    },
    related: ['capital-gains-tax', 'management-fee'],
  },
  {
    id: 'fx-fee',
    category: 'costs',
    name: { he: 'עמלת המרת מטבע', en: 'Currency conversion fee' },
    en: 'FX fee',
    aliases: ['עמלת המרת מטבע', 'עמלת המרה', 'המרת מטבע', 'currency conversion fee', 'fx fee'],
    short: {
      he: 'מה שגובה הבנק או בית ההשקעות כשממירים שקלים לדולרים כדי לקנות נייר ערך בחו״ל, ושוב כשממירים חזרה. לפעמים העמלה מופיעה כאחוז, ולפעמים היא מוסתרת בשער ההמרה.',
      en: 'What a bank or broker charges to convert shekels to dollars to buy a security abroad, and again on the way back. Sometimes it is shown as a percentage, sometimes it is hidden in the exchange rate.',
    },
    example: {
      he: 'עמלה של 0.5% על המרה של 20,000 ₪ היא 100 ₪, עוד לפני הקנייה.',
      en: 'A 0.5% fee on converting ₪20,000 is ₪100, before you have bought anything.',
    },
    related: ['commission', 'foreign-broker'],
  },
  {
    id: 'foreign-broker',
    category: 'costs',
    name: { he: 'ברוקר זר', en: 'Foreign broker' },
    en: 'Foreign broker',
    aliases: ['ברוקר זר', 'ברוקרים זרים', 'ברוקר בחו"ל', 'ברוקר בחו״ל', 'foreign broker'],
    short: {
      he: 'חברת מסחר מחו״ל שמאפשרת לתושבי ישראל לפתוח חשבון. היא מפוקחת במדינה שלה, לא מנכה מס בישראל, ולכן מי שמשתמש בה מדווח ומשלם את המס בעצמו.',
      en: 'A trading firm abroad that lets Israeli residents open an account. It is supervised in its own country and does not withhold Israeli tax, so its users report and pay the tax themselves.',
    },
    related: ['capital-gains-tax', 'w8ben', 'fx-fee'],
  },
  {
    id: 'w8ben',
    category: 'costs',
    name: { he: 'טופס W-8BEN', en: 'Form W-8BEN' },
    en: 'W-8BEN',
    aliases: ['W-8BEN', 'W8BEN', 'W-8 BEN'],
    short: {
      he: 'טופס אמריקאי שבו מצהירים שאינך תושב ארה״ב. בזכותו מנוכה בארה״ב מס של 25% על דיבידנדים במקום 30%, לפי אמנת המס בין ישראל לארה״ב. בתי השקעות מבקשים אותו בפתיחת החשבון.',
      en: 'A US form declaring that you are not a US resident. With it, the US withholds 25% on dividends instead of 30%, under the Israel-US tax treaty. Brokers ask for it when you open the account.',
    },
    related: ['dividend', 'foreign-broker'],
  },
  {
    id: 'loss-offset',
    category: 'costs',
    name: { he: 'קיזוז הפסדים', en: 'Loss offsetting' },
    en: 'Loss offset',
    aliases: ['קיזוז הפסדים', 'קיזוז הפסד', 'קיזוז מס', 'loss offset', 'tax-loss offset'],
    short: {
      he: 'הפסד שמומש במכירה מקטין את הרווח שעליו משלמים מס באותה שנה. בבנק ובבית השקעות ישראלי הקיזוז נעשה אוטומטית בתוך אותו חשבון.',
      en: 'A loss realised on a sale reduces the gain you pay tax on in the same year. At an Israeli bank or broker this happens automatically within the same account.',
    },
    example: {
      he: 'רווח של 8,000 ₪ במניה אחת והפסד של 3,000 ₪ בשנייה: משלמים 25% על 5,000 ₪, כלומר 1,250 ₪.',
      en: 'A ₪8,000 gain on one stock and a ₪3,000 loss on another: 25% on ₪5,000, which is ₪1,250.',
    },
    related: ['capital-gains-tax', 'realized-gain'],
  },
];

export const termsById: Record<string, GlossaryTerm> = Object.fromEntries(terms.map(t => [t.id, t]));
