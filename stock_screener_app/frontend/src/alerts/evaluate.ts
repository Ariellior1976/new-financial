// Turn rules plus fresh data into alert messages. Pure functions, no side effects.
// Messages state facts and give context; they never say what to do.

import type { Market, Rule } from './store';

export interface CheckData {
  quotes: Record<string, { price: number; currency: string | null; change_pct: number | null; as_of: string }>;
  indexChange: Record<Market, number | null>;
  indexAsOf: Record<Market, string | null>;
  benchmarks: Record<Market, { he: string; en: string }>;
  earnings: Record<string, string | null>;
  /** Virtual portfolio value and its highest recorded value, when there is a portfolio. */
  portfolio: { value: number; peak: number } | null;
  today: string;
}

export interface AlertEvent {
  rule: Rule;
  key: string;
  title: { he: string; en: string };
  body: { he: string; en: string };
}

const sym = (s?: string) => (s ?? '').replace('.TA', '');
const money = (v: number, currency: string | null | undefined, lang: 'he' | 'en') => {
  try {
    return v.toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', currency ? { style: 'currency', currency, maximumFractionDigits: 2 } : { maximumFractionDigits: 2 });
  } catch {
    return v.toFixed(2);
  }
};
const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86_400_000);
const dateLabel = (d: string, lang: 'he' | 'en') =>
  new Date(`${d}T12:00:00`).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'numeric', year: 'numeric' });

export function evaluate(rules: Rule[], d: CheckData): AlertEvent[] {
  const events: AlertEvent[] = [];
  const push = (rule: Rule, key: string, title: AlertEvent['title'], body: AlertEvent['body']) => {
    if (!rule.firedKeys.includes(key)) events.push({ rule, key, title, body });
  };

  for (const r of rules) {
    if (!r.enabled) continue;
    const q = r.symbol ? d.quotes[r.symbol] : undefined;

    if ((r.kind === 'price_above' || r.kind === 'price_below') && q) {
      const hit = r.kind === 'price_above' ? q.price >= r.threshold : q.price <= r.threshold;
      if (hit) {
        const up = r.kind === 'price_above';
        push(r, `hit:${r.threshold}`,
          {
            he: `${sym(r.symbol)} ${up ? `עלתה מעל ${money(r.threshold, q.currency, 'he')}` : `ירדה מתחת ל-${money(r.threshold, q.currency, 'he')}`}`,
            en: `${r.symbol} ${up ? 'rose above' : 'fell below'} ${money(r.threshold, q.currency, 'en')}`,
          },
          {
            he: `המחיר האחרון: ${money(q.price, q.currency, 'he')} (נכון ל-${dateLabel(q.as_of, 'he')}). ההתראה כבתה אחרי שנשלחה, ואפשר להפעיל אותה שוב ברשימת ההתראות.`,
            en: `Last price: ${money(q.price, q.currency, 'en')} (as of ${dateLabel(q.as_of, 'en')}). The alert switched itself off; you can turn it back on in your alerts list.`,
          });
      }
    }

    if (r.kind === 'daily_move' && q && q.change_pct !== null && Math.abs(q.change_pct) >= r.threshold) {
      const up = q.change_pct > 0;
      const pct = Math.abs(q.change_pct).toFixed(1);
      push(r, `move:${q.as_of}`,
        {
          he: `${sym(r.symbol)} ${up ? 'עלתה' : 'ירדה'} ב-${pct}% ביום המסחר האחרון`,
          en: `${r.symbol} ${up ? 'rose' : 'fell'} ${pct}% in the last trading day`,
        },
        {
          he: `התנועה גדולה מהסף שהגדרת (${r.threshold}%). תנועה של יום אחד אומרת מעט על הטווח הארוך. בכרטיס של המניה אפשר לראות אם היה דוח או אירוע.`,
          en: `The move is bigger than your ${r.threshold}% threshold. One day says little about the long run. The stock's card may show a report or event.`,
        });
    }

    if (r.kind === 'earnings_soon' && r.symbol) {
      const date = d.earnings[r.symbol];
      if (date) {
        const days = daysBetween(d.today, date);
        if (days >= 0 && days <= r.threshold) {
          push(r, `earn:${date}`,
            {
              he: `ל-${sym(r.symbol)} צפוי דוח רבעוני ${days === 0 ? 'היום' : days === 1 ? 'מחר' : `בעוד ${days} ימים`}`,
              en: `${r.symbol} is expected to report ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}`,
            },
            {
              he: `התאריך המשוער לפי Yahoo: ${dateLabel(date, 'he')}. סביב דוחות המחיר זז לפעמים ב-10% ויותר לשני הכיוונים.`,
              en: `Estimated date from Yahoo: ${dateLabel(date, 'en')}. Around reports the price sometimes moves 10% or more either way.`,
            });
        }
      }
    }

    if (r.kind === 'portfolio_drawdown' && d.portfolio && d.portfolio.peak > 0) {
      const dd = ((d.portfolio.value - d.portfolio.peak) / d.portfolio.peak) * 100;
      if (dd <= -r.threshold) {
        push(r, `dd:${d.today}`,
          {
            he: `התיק הווירטואלי ירד ב-${Math.abs(dd).toFixed(1)}% מהשיא שלו`,
            en: `Your virtual portfolio is ${Math.abs(dd).toFixed(1)}% below its peak`,
          },
          {
            he: `השיא היה ${money(d.portfolio.peak, 'ILS', 'he')}, והשווי עכשיו ${money(d.portfolio.value, 'ILS', 'he')}. זה בדיוק הרגע שעליו מדבר השיעור "זמן, תנודתיות וירידות": כדאי לבדוק מה כתבת מראש שתעשה במצב כזה.`,
            en: `The peak was ${money(d.portfolio.peak, 'ILS', 'en')} and the value is now ${money(d.portfolio.value, 'ILS', 'en')}. This is the moment the "Time, volatility and falls" lesson is about: check what you wrote down in advance for this situation.`,
          });
      }
    }

    if (r.kind === 'market_drop' && r.market) {
      const ch = d.indexChange[r.market];
      const asOf = d.indexAsOf[r.market];
      if (ch !== null && asOf && ch <= -r.threshold) {
        const name = d.benchmarks[r.market];
        push(r, `mkt:${asOf}`,
          {
            he: `מדד ${name.he} ירד ב-${Math.abs(ch).toFixed(1)}% ביום המסחר האחרון`,
            en: `The ${name.en} fell ${Math.abs(ch).toFixed(1)}% in the last trading day`,
          },
          {
            he: 'ירידות יומיות בגודל כזה קורות בדרך כלל כמה פעמים בשנה. הן מרגישות חזקות בזמן אמת, ורובן לא נראות בגרף של עשר שנים.',
            en: 'Daily falls of this size usually happen a few times a year. They feel big in the moment, and most are invisible on a ten-year chart.',
          });
      }
    }
  }
  return events;
}

/** Plain-language description of a rule, for the list. */
export function describeRule(r: Rule, lang: 'he' | 'en', benchmarks?: Record<Market, { he: string; en: string }>): string {
  const he = lang === 'he';
  const s = he ? sym(r.symbol) : r.symbol ?? '';
  switch (r.kind) {
    case 'price_above':
      return he ? `${s} עולה מעל ${money(r.threshold, r.currency, lang)}` : `${s} rises above ${money(r.threshold, r.currency, lang)}`;
    case 'price_below':
      return he ? `${s} יורדת מתחת ל-${money(r.threshold, r.currency, lang)}` : `${s} falls below ${money(r.threshold, r.currency, lang)}`;
    case 'daily_move':
      return he ? `${s} זזה ביום אחד ב-${r.threshold}% או יותר` : `${s} moves ${r.threshold}% or more in a day`;
    case 'earnings_soon':
      return he ? `${s}: דוח רבעוני בעוד ${r.threshold} ימים או פחות` : `${s}: quarterly report within ${r.threshold} days`;
    case 'portfolio_drawdown':
      return he ? `התיק הווירטואלי יורד ב-${r.threshold}% מהשיא` : `Virtual portfolio falls ${r.threshold}% from its peak`;
    case 'market_drop': {
      const n = benchmarks?.[r.market ?? 'us'] ?? { he: r.market === 'il' ? 'ת״א 125' : 'S&P 500', en: r.market === 'il' ? 'TA-125' : 'S&P 500' };
      return he ? `מדד ${n.he} יורד ב-${r.threshold}% או יותר ביום` : `${n.en} falls ${r.threshold}% or more in a day`;
    }
  }
}
