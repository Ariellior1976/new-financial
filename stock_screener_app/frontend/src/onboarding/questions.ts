// Onboarding questionnaire content and scoring.
// The output is general, educational information. It deliberately avoids naming
// specific securities: personalised investment advice in Israel requires a
// licence from the Israel Securities Authority.

export type Lang = 'he' | 'en';
type Text = Record<Lang, string>;

export type QuestionId =
  | 'emergency'
  | 'debt'
  | 'horizon'
  | 'share'
  | 'drawdown'
  | 'goal'
  | 'experience'
  | 'time';

export type Section = 'readiness' | 'risk' | 'style';

export interface Option {
  value: string;
  label: Text;
}

export interface Question {
  id: QuestionId;
  section: Section;
  title: Text;
  why: Text;
  options: Option[];
}

export type Answers = Partial<Record<QuestionId, string>>;

export const sectionLabels: Record<Section, Text> = {
  readiness: { he: 'מוכנות בסיסית', en: 'Basic readiness' },
  risk: { he: 'סיכון וסבלנות', en: 'Risk and patience' },
  style: { he: 'ניסיון וזמן', en: 'Experience and time' },
};

export const questions: Question[] = [
  {
    id: 'emergency',
    section: 'readiness',
    title: {
      he: 'אם ההכנסה שלך תיפסק מחר, כמה זמן אפשר לחיות מהחסכונות?',
      en: 'If your income stopped tomorrow, how long could you live on your savings?',
    },
    why: {
      he: 'הבורסה יכולה לרדת בדיוק ברגע שצריך את הכסף. כרית ביטחון של 3 עד 6 חודשי הוצאות מאפשרת לא למכור בהפסד.',
      en: 'The market can fall exactly when you need the money. A cushion of 3 to 6 months of expenses means you never have to sell at a loss.',
    },
    options: [
      { value: 'lt1', label: { he: 'פחות מחודש', en: 'Less than a month' } },
      { value: '1to3', label: { he: 'חודש עד 3 חודשים', en: '1 to 3 months' } },
      { value: '3to6', label: { he: '3 עד 6 חודשים', en: '3 to 6 months' } },
      { value: 'gt6', label: { he: 'יותר מ-6 חודשים', en: 'More than 6 months' } },
    ],
  },
  {
    id: 'debt',
    section: 'readiness',
    title: {
      he: 'יש לך חובות כרגע?',
      en: 'Do you have any debt right now?',
    },
    why: {
      he: 'הריבית על מינוס או על הלוואה יקרה גבוהה בדרך כלל ממה שסביר לצפות לו מהבורסה, והיא מובטחת. סגירת חוב כזה היא רווח בטוח.',
      en: 'Interest on an overdraft or an expensive loan is usually higher than what you can reasonably expect from the market, and it is guaranteed. Paying it off is a sure gain.',
    },
    options: [
      { value: 'none', label: { he: 'אין חובות', en: 'No debt' } },
      { value: 'cheap', label: { he: 'רק משכנתא או הלוואה בריבית נמוכה', en: 'Only a mortgage or a low-interest loan' } },
      { value: 'overdraft', label: { he: 'מינוס בעו״ש ברוב החודשים', en: 'Overdraft most months' } },
      { value: 'expensive', label: { he: 'הלוואה יקרה (כרטיס אשראי, חוץ בנקאית)', en: 'Expensive loan (credit card, non-bank lender)' } },
    ],
  },
  {
    id: 'horizon',
    section: 'readiness',
    title: {
      he: 'מתי עשוי להיות לך צורך בכסף הזה?',
      en: 'When might you need this money?',
    },
    why: {
      he: 'בטווח קצר הבורסה יכולה לרדת הרבה. ככל שהטווח ארוך יותר, יש יותר זמן להתאושש מירידות.',
      en: 'Over short periods the market can fall a lot. The longer the horizon, the more time there is to recover from drops.',
    },
    options: [
      { value: 'lt1', label: { he: 'בתוך שנה', en: 'Within a year' } },
      { value: '1to3', label: { he: 'בעוד שנה עד 3 שנים', en: 'In 1 to 3 years' } },
      { value: '3to7', label: { he: 'בעוד 3 עד 7 שנים', en: 'In 3 to 7 years' } },
      { value: 'gt7', label: { he: 'בעוד יותר מ-7 שנים', en: 'In more than 7 years' } },
    ],
  },
  {
    id: 'share',
    section: 'readiness',
    title: {
      he: 'איזה חלק מהחסכונות שלך מיועד להשקעה?',
      en: 'What share of your savings do you plan to invest?',
    },
    why: {
      he: 'ירידה של 30% בחלק קטן מהחסכונות מרגישה אחרת לגמרי מירידה כזו בכל הכסף שיש לך.',
      en: 'A 30% drop on a small part of your savings feels very different from the same drop on everything you have.',
    },
    options: [
      { value: 'lt10', label: { he: 'עד 10%', en: 'Up to 10%' } },
      { value: '10to30', label: { he: '10% עד 30%', en: '10% to 30%' } },
      { value: '30to60', label: { he: '30% עד 60%', en: '30% to 60%' } },
      { value: 'gt60', label: { he: 'יותר מ-60%', en: 'More than 60%' } },
    ],
  },
  {
    id: 'drawdown',
    section: 'risk',
    title: {
      he: 'נניח שהשקעה של 10,000 ₪ שווה אחרי חצי שנה 7,000 ₪. מה התגובה הכי סבירה שלך?',
      en: 'Say an investment of ₪10,000 is worth ₪7,000 six months later. What would you most likely do?',
    },
    why: {
      he: 'ירידות כאלה קורות בבורסה כל כמה שנים. ב-2008 מדד S&P 500 ירד בכ-37% בשנה אחת, וב-2022 בכ-18%. אין כאן תשובה נכונה, רק תשובה כנה.',
      en: 'Drops like this happen every few years. The S&P 500 fell about 37% in 2008 and about 18% in 2022. There is no right answer here, only an honest one.',
    },
    options: [
      { value: 'sellAll', label: { he: 'למכור הכול ולעצור את ההפסד', en: 'Sell everything to stop the loss' } },
      { value: 'sellPart', label: { he: 'למכור חלק', en: 'Sell some of it' } },
      { value: 'hold', label: { he: 'לא לגעת ולחכות', en: 'Leave it and wait' } },
      { value: 'buyMore', label: { he: 'לקנות עוד במחיר הנמוך', en: 'Buy more at the lower price' } },
    ],
  },
  {
    id: 'goal',
    section: 'risk',
    title: {
      he: 'מה המטרה העיקרית של הכסף הזה?',
      en: 'What is the main goal for this money?',
    },
    why: {
      he: 'המטרה קובעת כמה סיכון הגיוני לקחת. כסף לדירה בעוד שלוש שנים וכסף לפרישה בעוד 30 שנה צריכים להתנהל אחרת.',
      en: 'The goal decides how much risk makes sense. Money for a flat in three years and money for retirement in 30 years should be handled differently.',
    },
    options: [
      { value: 'preserve', label: { he: 'לשמור על ערך הכסף מול האינפלציה', en: 'Protect the money from inflation' } },
      { value: 'target', label: { he: 'מטרה מוגדרת בעוד כמה שנים (דירה, לימודים, רכב)', en: 'A specific goal in a few years (home, studies, car)' } },
      { value: 'growth', label: { he: 'צמיחה לטווח ארוך (פרישה, עצמאות כלכלית)', en: 'Long-term growth (retirement, financial independence)' } },
      { value: 'quick', label: { he: 'רווח מהיר', en: 'A quick profit' } },
    ],
  },
  {
    id: 'experience',
    section: 'style',
    title: {
      he: 'מה הניסיון שלך עם השקעות?',
      en: 'What is your experience with investing?',
    },
    why: {
      he: 'זה עוזר להתאים את ההסברים. לא צריך ניסיון כדי להתחיל.',
      en: 'This helps us pitch the explanations at the right level. You do not need experience to start.',
    },
    options: [
      { value: 'none', label: { he: 'אין לי ניסיון בכלל', en: 'None at all' } },
      { value: 'pension', label: { he: 'רק פנסיה או קרן השתלמות דרך העבודה', en: 'Only a pension or study fund through work' } },
      { value: 'some', label: { he: 'קניתי מניה או קרן כמה פעמים', en: 'I have bought a stock or fund a few times' } },
      { value: 'regular', label: { he: 'השקעה קבועה כבר כמה שנים', en: 'I have invested regularly for a few years' } },
    ],
  },
  {
    id: 'time',
    section: 'style',
    title: {
      he: 'כמה זמן בשבוע יש לך להקדיש להשקעות?',
      en: 'How much time a week can you give to investing?',
    },
    why: {
      he: 'השקעה טובה לא חייבת לקחת הרבה זמן. גישה פסיבית דורשת מעט מאוד מעקב.',
      en: 'Good investing does not have to take much time. A passive approach needs very little monitoring.',
    },
    options: [
      { value: 'none', label: { he: 'כמעט כלום', en: 'Almost none' } },
      { value: 'hour', label: { he: 'בערך שעה', en: 'About an hour' } },
      { value: 'hours', label: { he: 'כמה שעות', en: 'Several hours' } },
    ],
  },
];

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

export type Readiness = 'ready' | 'caution' | 'notYet';
export type Profile = 'conservative' | 'balanced' | 'growth';
export type Severity = 'stop' | 'warn' | 'info';

export interface Note {
  severity: Severity;
  text: Text;
}

export interface Evaluation {
  readiness: Readiness;
  profile: Profile;
  score: number;
  notes: Note[];
  nextSteps: Text[];
}

const scoreMaps: Partial<Record<QuestionId, Record<string, number>>> = {
  horizon: { lt1: 0, '1to3': 1, '3to7': 2, gt7: 3 },
  drawdown: { sellAll: 0, sellPart: 1, hold: 2, buyMore: 3 },
  goal: { preserve: 0, target: 1, quick: 1, growth: 2 },
  share: { gt60: 0, '30to60': 1, '10to30': 2, lt10: 2 },
};

export const MAX_SCORE = 10;

export function evaluate(a: Answers): Evaluation {
  const notes: Note[] = [];
  const nextSteps: Text[] = [];

  // Readiness checks
  if (a.emergency === 'lt1') {
    notes.push({
      severity: 'stop',
      text: {
        he: 'אין כרגע כרית ביטחון. הצעד הראשון הוא לצבור בצד כמה חודשי הוצאות בפיקדון או בקרן כספית, לפני כל השקעה בבורסה.',
        en: 'There is no safety cushion yet. The first step is to set aside a few months of expenses in a deposit or money market fund, before investing in the market.',
      },
    });
  } else if (a.emergency === '1to3') {
    notes.push({
      severity: 'warn',
      text: {
        he: 'כרית הביטחון קצרה. כדאי להגדיל אותה ל-3 עד 6 חודשי הוצאות במקביל להשקעה, או לפניה.',
        en: 'The safety cushion is thin. Consider building it to 3 to 6 months of expenses before or alongside investing.',
      },
    });
  }

  if (a.debt === 'overdraft' || a.debt === 'expensive') {
    notes.push({
      severity: 'stop',
      text: {
        he: 'יש חוב בריבית גבוהה. סגירה שלו לפני השקעה חוסכת ריבית בוודאות, בזמן שהבורסה לא מבטיחה כלום.',
        en: 'There is high-interest debt. Paying it off first saves interest for certain, while the market guarantees nothing.',
      },
    });
  }

  if (a.horizon === 'lt1') {
    notes.push({
      severity: 'stop',
      text: {
        he: 'כסף שנדרש בתוך שנה לא מתאים למניות. לטווח כזה מקובל להחזיק פיקדון, קרן כספית או אג״ח קצרות.',
        en: 'Money needed within a year is not suited to stocks. For that horizon people usually use deposits, money market funds or short-term bonds.',
      },
    });
  }

  if (a.share === 'gt60') {
    notes.push({
      severity: 'warn',
      text: {
        he: 'מתוכננת השקעה של רוב החסכונות. ירידה חדה בשוק תשפיע על רוב הכסף שיש לך, ולכן כדאי להשאיר חלק נזיל ובטוח.',
        en: 'Most of your savings would be invested. A sharp drop would hit most of your money, so keep part of it safe and liquid.',
      },
    });
  }

  if (a.goal === 'quick') {
    notes.push({
      severity: 'warn',
      text: {
        he: 'רווח מהיר בבורסה הוא בעיקר הימור. רוב מי שסוחר באופן פעיל משיג לאורך זמן פחות מהמדד. הבורסה מתגמלת בעיקר סבלנות.',
        en: 'A quick profit in the market is mostly a gamble. Most active traders do worse than the index over time. The market mainly rewards patience.',
      },
    });
  }

  const stops = notes.filter(n => n.severity === 'stop').length;
  const warns = notes.filter(n => n.severity === 'warn').length;
  const readiness: Readiness = stops > 0 ? 'notYet' : warns > 0 ? 'caution' : 'ready';

  // Risk profile
  let score = 0;
  for (const [id, map] of Object.entries(scoreMaps) as [QuestionId, Record<string, number>][]) {
    const v = a[id];
    if (v && v in map) score += map[v];
  }

  let profile: Profile = score >= 8 ? 'growth' : score >= 5 ? 'balanced' : 'conservative';

  // Hard caps: a short horizon or a "sell everything" reaction override a high score.
  if (a.horizon === 'lt1' || a.horizon === '1to3' || a.drawdown === 'sellAll') {
    profile = 'conservative';
  } else if (a.horizon === '3to7' && profile === 'growth') {
    profile = 'balanced';
  }

  if (a.drawdown === 'sellAll' && (a.goal === 'growth' || a.horizon === 'gt7')) {
    notes.push({
      severity: 'info',
      text: {
        he: 'יש פער בין המטרה לטווח ארוך לבין התגובה לירידה. מי שמוכר בירידה מקבע את ההפסד ומפספס את ההתאוששות. כדאי ללמוד איך נראו ירידות בעבר וכמה זמן לקח לשוק להתאושש.',
        en: 'There is a gap between a long-term goal and the reaction to a drop. Selling in a downturn locks in the loss and misses the recovery. It helps to study past drops and how long recoveries took.',
      },
    });
  }

  // Next steps (general education, not product recommendations)
  if (a.experience === 'none') {
    nextSteps.push({
      he: 'להתחיל ממושגי היסוד: מה זה מדד, מה זה קרן מחקה, ואיך דמי ניהול שוחקים תשואה לאורך שנים.',
      en: 'Start with the basics: what an index is, what an index fund is, and how fees eat into returns over the years.',
    });
  }
  if (a.experience === 'none' || a.experience === 'pension') {
    nextSteps.push({
      he: 'לבדוק במסלקה הפנסיונית באיזה מסלול השקעה נמצאים הפנסיה וקרן ההשתלמות שלך, ומה דמי הניהול. זה כבר כסף שמושקע בבורסה.',
      en: 'Check the pension clearing house (Maslaka) to see which investment track your pension and study fund are in, and what fees you pay. That money is already invested.',
    });
  }
  nextSteps.push({
    he: 'שכירים ועצמאים יכולים להפקיד לקרן השתלמות. אחרי 6 שנים הרווחים בה פטורים ממס (עד תקרת ההפקדה), וזה יתרון שקשה להשיג בחשבון מסחר רגיל.',
    en: 'Employees and the self-employed can save in a study fund (Keren Hishtalmut). After 6 years its gains are tax-free up to the deposit ceiling, an advantage a regular brokerage account does not have.',
  });
  if (a.time === 'none') {
    nextSteps.push({
      he: 'ללמוד על השקעה פסיבית: הפקדה חודשית קבועה לקרן שעוקבת אחרי מדד רחב, בלי צורך לעקוב אחרי השוק כל יום.',
      en: 'Learn about passive investing: a fixed monthly deposit into a fund that tracks a broad index, with no need to watch the market daily.',
    });
  }
  if (a.time === 'hours' && (a.experience === 'none' || a.experience === 'pension')) {
    nextSteps.push({
      he: 'יש זמן ורצון ללמוד. כדאי לתרגל קודם עם סכום קטן, ולבחון את ההחלטות שלך אחרי כמה חודשים לפני שמגדילים.',
      en: 'You have time and want to learn. Practise with a small amount first and review your decisions after a few months before scaling up.',
    });
  }
  if (a.goal === 'target') {
    nextSteps.push({
      he: 'לכסף שנדרש בתאריך ידוע, כדאי ללמוד איך מקטינים בהדרגה את חלק המניות ככל שהתאריך מתקרב.',
      en: 'For money needed on a known date, learn how to gradually reduce the stock portion as that date approaches.',
    });
  }

  return { readiness, profile, score, notes, nextSteps };
}

export const profileText: Record<Profile, { name: Text; desc: Text; badYear: Text; learn: Text }> = {
  conservative: {
    name: { he: 'שמרני', en: 'Conservative' },
    desc: {
      he: 'יציבות חשובה לך יותר מתשואה גבוהה. ירידות חדות יהיו קשות לך, או שהכסף נדרש בקרוב.',
      en: 'Stability matters more to you than high returns. Sharp drops would be hard to live with, or the money is needed soon.',
    },
    badYear: {
      he: 'תיק שמרני יכול לרדת בשנה רעה בכמה אחוזים בודדים, לפעמים יותר כשהריבית עולה מהר.',
      en: 'A conservative portfolio can lose a few percent in a bad year, sometimes more when interest rates rise fast.',
    },
    learn: {
      he: 'פיקדונות וקרנות כספיות, אג״ח ממשלתיות, ולמה גם חלק קטן במניות עוזר מול אינפלציה לאורך זמן.',
      en: 'Deposits and money market funds, government bonds, and why even a small stock portion helps against inflation over time.',
    },
  },
  balanced: {
    name: { he: 'מאוזן', en: 'Balanced' },
    desc: {
      he: 'אפשר לסבול ירידות בינוניות בתמורה לצמיחה. שילוב של מניות ואג״ח מתאים בדרך כלל לפרופיל כזה.',
      en: 'You can live with moderate drops in return for growth. A mix of stocks and bonds is typical for this profile.',
    },
    badYear: {
      he: 'תיק שמחולק בין מניות לאג״ח ירד בשנים רעות בסדר גודל של 15% עד 25%.',
      en: 'A portfolio split between stocks and bonds has fallen roughly 15% to 25% in bad years.',
    },
    learn: {
      he: 'פיזור בין מניות לאג״ח, איזון תקופתי של התיק, וקרנות מחקות על מדדים רחבים.',
      en: 'Splitting between stocks and bonds, periodic rebalancing, and index funds on broad indices.',
    },
  },
  growth: {
    name: { he: 'צמיחה', en: 'Growth' },
    desc: {
      he: 'הטווח ארוך והסבלנות גבוהה. אפשר לתת למניות חלק גדול בתיק ולעבור ירידות בלי למכור.',
      en: 'Long horizon and high patience. Stocks can take a large share of the portfolio, and you can ride out drops without selling.',
    },
    badYear: {
      he: 'תיק מניות רחב יכול לרדת ב-30% עד 50% בשנה רעה. ב-2008 מדד S&P 500 ירד בכ-37%, והתאושש במלואו רק אחרי כמה שנים.',
      en: 'A broad stock portfolio can fall 30% to 50% in a bad year. The S&P 500 fell about 37% in 2008 and took several years to fully recover.',
    },
    learn: {
      he: 'השקעה חודשית קבועה, פיזור גלובלי, מיסוי רווחי הון (25% בישראל), ולמה דמי ניהול נמוכים חשובים כל כך לאורך עשרות שנים.',
      en: 'Regular monthly investing, global diversification, capital gains tax (25% in Israel), and why low fees matter so much over decades.',
    },
  },
};

export const readinessText: Record<Readiness, { title: Text; body: Text }> = {
  ready: {
    title: { he: 'הבסיס מוכן', en: 'The basics are in place' },
    body: {
      he: 'יש כרית ביטחון, אין חוב יקר, והטווח מתאים להשקעה. אפשר להתחיל ללמוד ולבנות תיק.',
      en: 'You have a cushion, no expensive debt and a suitable horizon. You can start learning and building a portfolio.',
    },
  },
  caution: {
    title: { he: 'אפשר להתחיל, בזהירות', en: 'You can start, carefully' },
    body: {
      he: 'רוב הבסיס קיים, אבל יש נקודות שכדאי לטפל בהן לפני שמגדילים את הסכום.',
      en: 'Most of the basics are there, but a few points are worth fixing before investing larger amounts.',
    },
  },
  notYet: {
    title: { he: 'עוד לא הזמן לבורסה', en: 'Not time for the market yet' },
    body: {
      he: 'יש צעדים שכדאי לעשות קודם. הם יגנו על הכסף שלך יותר מכל השקעה, ואחריהם הבורסה תחכה.',
      en: 'There are steps to take first. They will protect your money better than any investment, and the market will still be there afterwards.',
    },
  },
};

// ---------------------------------------------------------------------------
// Persistence (browser only, nothing is sent to the server)
// ---------------------------------------------------------------------------

export const STORAGE_KEY = 'alpha-investor-profile';
export const SKIP_KEY = 'alpha-onboarding-skipped';

export interface StoredProfile {
  version: 1;
  completedAt: string;
  answers: Answers;
  readiness: Readiness;
  profile: Profile;
}

export function loadProfile(): StoredProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.version === 1 ? (parsed as StoredProfile) : null;
  } catch {
    return null;
  }
}

export function saveProfile(answers: Answers, ev: Evaluation): StoredProfile {
  const stored: StoredProfile = {
    version: 1,
    completedAt: new Date().toISOString(),
    answers,
    readiness: ev.readiness,
    profile: ev.profile,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  localStorage.removeItem(SKIP_KEY);
  return stored;
}
