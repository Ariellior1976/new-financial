import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Activity, Bell, LineChart as LineChartIcon, X } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import CompanyAbout from './CompanyAbout';
import DataStamp from './DataStamp';
import { fmtDate, fmtPct, fmtPrice, noData, tone } from './format';
import { isObj, type Lang, type SecurityCardData } from './types';
import AutoTerms from '../glossary/AutoTerms';
import Term from '../glossary/Term';
import { loadProfile } from '../onboarding/questions';
import { useEscapeClose } from './useEscapeClose';
import { usePortfolio } from '../portfolio/store';

interface Props {
  ticker: string;
  lang: Lang;
  onClose: () => void;
  onOpenChart?: (ticker: string) => void;
  onOpenProfile?: (ticker: string) => void;
  /** Hand-written risk notes for this security, if the app has any. */
  extraRisk?: string | null;
  onTrade?: (req: { symbol: string; name: string; side: 'buy' | 'sell'; kind?: string }) => void;
  onAlert?: (p: { symbol: string; name: string; currency: string | null; price: number | null; type: string }) => void;
}

const typeLabel = (t: SecurityCardData['type'], lang: Lang) =>
  ({
    EQUITY: { he: 'מניה', en: 'Stock' },
    ETF: { he: 'קרן סל', en: 'ETF' },
    MUTUALFUND: { he: 'קרן נאמנות', en: 'Mutual fund' },
    INDEX: { he: 'מדד', en: 'Index' },
  })[t]?.[lang] ?? t;

function fmtCompact(v: number | null | undefined, currency: string | null, lang: Lang) {
  if (v === null || v === undefined) return noData(lang);
  try {
    return v.toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
      ...(currency ? { style: 'currency', currency } : {}),
    });
  } catch {
    return v.toLocaleString();
  }
}

const monthLabel = (ym: string | null, lang: Lang) => {
  if (!ym) return '';
  const d = new Date(`${ym}-15T12:00:00`);
  return Number.isNaN(d.getTime()) ? ym : d.toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { month: 'long', year: 'numeric' });
};

/** Bars for one period: the security and its index on the same scale. */
function PerfRow({ label, stock, index, max, lang, stockName, indexName }: {
  label: string; stock: number | null; index: number | null; max: number; lang: Lang; stockName: string; indexName: string;
}) {
  const w = (v: number | null) => (v === null ? 0 : Math.max(2, (Math.abs(v) / max) * 100));
  return (
    <div className="perf-row">
      <span className="perf-period">{label}</span>
      <div className="perf-bars">
        <div className="perf-bar-line">
          <span className="perf-bar-name">{stockName}</span>
          <div className="perf-track"><div className={`perf-bar stock ${tone(stock)}`} style={{ width: `${w(stock)}%` }} /></div>
          <span className={`perf-val ${tone(stock)}`}>{fmtPct(stock, lang, 0)}</span>
        </div>
        <div className="perf-bar-line">
          <span className="perf-bar-name">{indexName}</span>
          <div className="perf-track"><div className="perf-bar index" style={{ width: `${w(index)}%` }} /></div>
          <span className={`perf-val ${tone(index)}`}>{fmtPct(index, lang, 0)}</span>
        </div>
      </div>
    </div>
  );
}

function Fact({ label, value, explain, valueTone }: { label: React.ReactNode; value: React.ReactNode; explain?: string; valueTone?: string }) {
  return (
    <div className="fact">
      <div className="fact-head">
        <span className="fact-label">{label}</span>
        <span className={`fact-value ${valueTone ?? ''}`}>{value}</span>
      </div>
      {explain && <p className="fact-explain"><AutoTerms text={explain} /></p>}
    </div>
  );
}

/** One page per stock or fund: what it is, how it did against its index, how bumpy it is, and the basic numbers. */
export default function SecurityCard({ ticker, lang, onClose, onOpenChart, onOpenProfile, extraRisk, onTrade, onAlert }: Props) {
  const held = usePortfolio()?.holdings[ticker.toUpperCase()]?.qty ?? 0;
  const he = lang === 'he';
  const [data, setData] = useState<SecurityCardData | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const closeRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`/api/security/${encodeURIComponent(ticker)}`)
      .then(res => {
        if (cancelled) return;
        const d = res.data;
        if (isObj(d) && !d.unavailable && typeof d.ticker === 'string' && isObj(d.performance)) {
          setData(d as unknown as SecurityCardData);
          setState('ok');
        } else setState('error');
      })
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => prev?.focus?.();
  }, []);
  useEscapeClose(overlayRef, onClose);

  const profile = loadProfile();

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={onClose}>
      <div className="modal-content security-card" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="security-card-title">
        <div className="modal-header security-header">
          <div className="security-title">
            <h2 id="security-card-title">
              {ticker.replace('.TA', '')}
              {data && <span className="security-name" dir="ltr">{data.name}</span>}
            </h2>
            {data && (
              <div className="security-sub">
                <span className="security-badge">{typeLabel(data.type, lang)}</span>
                <span>{data.exchange === 'TASE' ? (he ? 'בורסת תל אביב' : 'Tel Aviv') : he ? 'בורסה אמריקאית' : 'US exchange'}</span>
                {data.price !== null && <span className="security-price">{fmtPrice(data.price, data.currency, lang)}</span>}
                {data.change_pct !== null && (
                  <span className={`num ${tone(data.change_pct)}`}>
                    {fmtPct(data.change_pct, lang, 2)} {he ? 'היום' : 'today'}
                  </span>
                )}
              </div>
            )}
            {data && onTrade && data.type !== 'INDEX' && data.price !== null && (
              <div className="sc-trade">
                <button type="button" className="mini-btn" onClick={() => onTrade({ symbol: data.ticker, name: data.name, side: 'buy', kind: data.type })}>
                  {he ? 'קנייה וירטואלית' : 'Virtual buy'}
                </button>
                {held > 0 && (
                  <button type="button" className="mini-btn" onClick={() => onTrade({ symbol: data.ticker, name: data.name, side: 'sell', kind: data.type })}>
                    {he ? 'מכירה וירטואלית' : 'Virtual sell'}
                  </button>
                )}
                {onAlert && (
                  <button type="button" className="mini-btn" onClick={() => onAlert({ symbol: data.ticker, name: data.name, currency: data.currency, price: data.price, type: data.type })}>
                    <Bell size={13} /> {he ? 'התראה' : 'Alert'}
                  </button>
                )}
                <span className="sc-note">
                  {held > 0
                    ? he ? `בתיק הווירטואלי שלך: ${held} יחידות` : `In your virtual portfolio: ${held} units`
                    : he ? 'תרגול בכסף לא אמיתי' : 'Practice with pretend money'}
                </span>
              </div>
            )}
          </div>
          <button ref={closeRef} className="close-btn" onClick={onClose} aria-label={he ? 'סגירה' : 'Close'}>
            <X size={24} />
          </button>
        </div>

        <div className="modal-body security-body">
          {state === 'loading' && (
            <div className="chart-loading" aria-live="polite">
              <Activity size={48} className="spinner" />
            </div>
          )}
          {state === 'error' && (
            <p className="empty-note">
              {he
                ? `לא הצלחנו לקבל נתונים על ${ticker} מ-Yahoo Finance. ייתכן שהסימול שגוי, או שהשירות לא זמין כרגע.`
                : `Could not get data for ${ticker} from Yahoo Finance. The symbol may be wrong, or the service is down.`}
            </p>
          )}
          {state === 'ok' && data && <CardBody data={data} lang={lang} profile={profile?.profile ?? null} onOpenChart={onOpenChart} onOpenProfile={onOpenProfile} extraRisk={extraRisk} />}
        </div>
      </div>
    </div>
  );
}

function CardBody({ data, lang, profile, onOpenChart, onOpenProfile, extraRisk }: {
  data: SecurityCardData; lang: Lang; profile: 'conservative' | 'balanced' | 'growth' | null;
  onOpenChart?: (t: string) => void; onOpenProfile?: (t: string) => void; extraRisk?: string | null;
}) {
  const he = lang === 'he';
  const { performance: p, risk: r, financials: f, fund, benchmark } = data;
  const isFund = data.type === 'ETF' || data.type === 'MUTUALFUND';
  const selfName = data.type === 'EQUITY' ? (he ? 'המניה' : 'Stock') : isFund ? (he ? 'הקרן' : 'Fund') : data.ticker;
  const benchName = he ? `מדד ${benchmark.he}` : benchmark.en;
  const periods = (['1y', '3y', '5y'] as const).filter(k => p[k] !== null);
  const maxAbs = Math.max(1, ...periods.flatMap(k => [Math.abs(p[k] ?? 0), Math.abs(p[`${k}_index` as const] ?? 0)]));
  // Last 5 years, with the index rescaled so both lines start from the same amount.
  const slice = data.history.slice(-60);
  const base = slice.find(pt => pt.index !== undefined);
  const k = base?.index ? base.price / base.index : null;
  const recent = slice.map(pt => ({ ...pt, index: k !== null && pt.index !== undefined ? pt.index * k : undefined }));

  // A factual note tying the volatility to the questionnaire answer. Never says what to do.
  let profileNote: string | null = null;
  const ratio = r.vol_ratio;
  if (profile && ratio !== null) {
    if (profile === 'conservative' && ratio >= 1.3) {
      profileNote = he
        ? `בשאלון הפתיחה יצא לך פרופיל שמרני. נייר הערך הזה תנודתי בערך פי ${ratio.toFixed(1)} מהמדד${r.max_drawdown_pct !== null ? `, ובעבר ירד ב-${Math.abs(r.max_drawdown_pct).toFixed(0)}% מהשיא` : ''}. מי שבחר בתשובות שמרניות בדרך כלל מתקשה להחזיק בירידות כאלה.`
        : `Your questionnaire result was conservative. This security is about ${ratio.toFixed(1)}x as volatile as the index${r.max_drawdown_pct !== null ? ` and once fell ${Math.abs(r.max_drawdown_pct).toFixed(0)}% from its peak` : ''}. People who give conservative answers often find drops like that hard to sit through.`;
    } else if (profile === 'balanced' && ratio >= 2) {
      profileNote = he
        ? `בשאלון הפתיחה יצא לך פרופיל מאוזן. נייר הערך הזה תנודתי בערך פי ${ratio.toFixed(1)} מהמדד, יותר ממה שתיק מאוזן כולל בדרך כלל כפריט מרכזי.`
        : `Your questionnaire result was balanced. This security is about ${ratio.toFixed(1)}x as volatile as the index, more than a balanced portfolio usually holds as a core position.`;
    } else if (ratio <= 1.1) {
      profileNote = he ? 'התנודתיות כאן דומה למדד או נמוכה ממנו.' : 'Volatility here is similar to the index or lower.';
    }
  }

  const range = data.range_52w;
  const pe = f?.pe ?? null;

  return (
    <>
      {data.highlights.length > 0 && (
        <section className="sc-section">
          <h3 className="sc-title">{he ? 'בקצרה' : 'In short'}</h3>
          <ul className="highlights">
            {data.highlights.map((h, i) => (
              <li key={i} className={`hl hl-${h.kind}`}><AutoTerms text={h[lang]} /></li>
            ))}
          </ul>
          {profileNote && <p className="profile-note"><AutoTerms text={profileNote} /></p>}
        </section>
      )}

      {(data.about_en || data.sector || data.type === 'EQUITY' || data.details_available === false) && (
        <section className="sc-section">
          <h3 className="sc-title">{data.type === 'EQUITY' ? (he ? 'מה החברה עושה' : 'What the company does') : he ? 'מה זה' : 'What it is'}</h3>
          {data.sector && <p className="sc-meta">{[data.sector, data.industry].filter(Boolean).join(' · ')}</p>}
          {isFund && fund?.category && <p className="sc-meta">{[fund.category, fund.family].filter(Boolean).join(' · ')}</p>}
          {data.type === 'EQUITY' && data.exchange === 'US' ? (
            <CompanyAbout ticker={data.ticker} lang={lang} yahooEn={data.about_en} />
          ) : (
            <>
              {data.about_en && <p className="about-en" dir="ltr" lang="en">{data.about_en}</p>}
              {he && data.about_en && <p className="sc-note">התיאור באנגלית, כפי שהחברה מסרה ל-Yahoo Finance.</p>}
            </>
          )}
          {data.details_available === false && (
            <p className="sc-note">
              {data.details_source === 'SEC EDGAR'
                ? he
                  ? 'Yahoo Finance לא מסר כרגע את פרטי החברה, ולכן הענף, שווי השוק והמספרים של החברה נלקחו מהדוחות שהיא הגישה לרשות ניירות ערך האמריקאית (SEC).'
                  : 'Yahoo Finance is not providing company details right now, so the industry, market cap and company numbers come from its filings with the US Securities and Exchange Commission (SEC).'
                : he
                  ? 'Yahoo Finance לא מסר כרגע את פרטי החברה: תיאור, סקטור, שווי שוק, נתונים פיננסיים ותאריך הדוח. המחיר, הביצועים והגרף מעודכנים.'
                  : 'Yahoo Finance is not providing the details right now: description, sector, market cap, financials and report date. Price, performance and the chart are up to date.'}
            </p>
          )}
          {onOpenProfile && data.type === 'EQUITY' && (
            <button type="button" className="link-btn" onClick={() => onOpenProfile(data.ticker)}>
              {he ? 'תיאור מורחב בעברית (נכתב על ידי AI)' : 'Longer description (written by AI)'}
            </button>
          )}
        </section>
      )}

      <section className="sc-section">
        <h3 className="sc-title"><Term id="rps">{he ? 'ביצוע מול המדד' : 'Performance vs. the index'}</Term></h3>
        {periods.length === 0 ? (
          <p className="empty-note">{he ? 'אין מספיק היסטוריה להשוואה.' : 'Not enough history to compare.'}</p>
        ) : (
          <div className="perf-table">
            {periods.map(k => (
              <PerfRow
                key={k}
                label={he ? { '1y': 'שנה', '3y': '3 שנים', '5y': '5 שנים' }[k] : { '1y': '1 year', '3y': '3 years', '5y': '5 years' }[k]}
                stock={p[k]}
                index={p[`${k}_index` as const]}
                max={maxAbs}
                lang={lang}
                stockName={selfName}
                indexName={benchName}
              />
            ))}
          </div>
        )}
        {recent.length > 12 && (
          <div className="mini-chart" dir="ltr" aria-hidden="true">
            <ResponsiveContainer width="100%" height={150}>
              <LineChart data={recent} margin={{ top: 6, right: 8, left: 8, bottom: 0 }}>
                <XAxis dataKey="date" hide />
                <YAxis hide domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 8 }}
                  formatter={(v, name) => [fmtPrice(Number(v), data.currency, lang), name]}
                />
                <Line name={selfName} dataKey="price" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line name={benchName} dataKey="index" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 3" dot={false} connectNulls isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="sc-note">
          {he
            ? `הקו האפור הוא אותו סכום שהושקע ב${benchName}. במחיר נייר הערך כלולים דיבידנדים, ובמדד לא, ולכן הפער מוגזם מעט לטובת נייר הערך.`
            : `The grey line is the same amount invested in the ${benchName}. The security's price includes dividends and the index does not, so the gap is slightly flattering.`}
        </p>
        {onOpenChart && (
          <button type="button" className="chart-btn" onClick={() => onOpenChart(data.ticker)}>
            <LineChartIcon size={16} /> {he ? 'גרף מלא' : 'Full chart'}
          </button>
        )}
      </section>

      <section className="sc-section">
        <h3 className="sc-title"><Term id="volatility">{he ? 'כמה זה קופץ' : 'How bumpy it is'}</Term></h3>
        <div className="facts">
          <Fact
            label={<Term id="volatility">{he ? 'תנודתיות שנתית' : 'Annual volatility'}</Term>}
            value={r.vol_pct === null ? noData(lang) : `${r.vol_pct.toFixed(0)}%`}
            explain={
              r.vol_pct === null || r.vol_index_pct === null
                ? undefined
                : he
                  ? `ב${benchName}: ${r.vol_index_pct.toFixed(0)}%. מחושב מהתנודות החודשיות בשלוש השנים האחרונות. ככל שהמספר גבוה יותר, השינויים בשווי חדים יותר לשני הכיוונים.`
                  : `${benchName}: ${r.vol_index_pct.toFixed(0)}%. Based on monthly moves over the last three years. The higher it is, the sharper the swings in both directions.`
            }
          />
          <Fact
            label={<Term id="drawdown">{he ? 'הירידה הגדולה ביותר מהשיא' : 'Largest drop from a peak'}</Term>}
            value={<span className="num down">{r.max_drawdown_pct === null ? noData(lang) : `${r.max_drawdown_pct.toFixed(0)}%`}</span>}
            explain={
              r.max_drawdown_pct === null
                ? undefined
                : he
                  ? `השפל היה ב${monthLabel(r.max_drawdown_date, lang)} (מתוך הנתונים מאז ${monthLabel(r.history_start, lang)}). מי שהשקיע 10,000 בשיא ראה בשלב מסוים ${Math.round(10000 * (1 + r.max_drawdown_pct / 100)).toLocaleString('he-IL')}.`
                  : `The low came in ${monthLabel(r.max_drawdown_date, lang)} (data since ${monthLabel(r.history_start, lang)}). 10,000 invested at the peak was worth ${Math.round(10000 * (1 + r.max_drawdown_pct / 100)).toLocaleString('en-US')} at one point.`
            }
          />
        </div>
        {range && (
          <div className="range52">
            <div className="range52-label"><Term id="range-52w">{he ? 'טווח 52 שבועות' : '52-week range'}</Term></div>
            <div className="range52-bar" dir="ltr">
              <span className="range52-end">{fmtPrice(range.low, data.currency, lang)}</span>
              <div className="range52-track">
                {range.position_pct !== null && <div className="range52-dot" style={{ left: `${Math.min(100, Math.max(0, range.position_pct))}%` }} />}
              </div>
              <span className="range52-end">{fmtPrice(range.high, data.currency, lang)}</span>
            </div>
            {range.position_pct !== null && (
              <p className="sc-note">
                {he
                  ? `המחיר היום נמצא ב-${range.position_pct}% מהדרך בין השפל לשיא של השנה האחרונה.`
                  : `Today's price is ${range.position_pct}% of the way from the year's low to its high.`}
              </p>
            )}
          </div>
        )}
      </section>

      {f && (
        <section className="sc-section">
          <h3 className="sc-title">{he ? 'המספרים של החברה' : 'Company numbers'}</h3>
          {data.financials_period_end && (
            <p className="sc-note sc-basis">
              {he
                ? `לפי הדוח השנתי שהוגש ל-SEC, לשנה שהסתיימה ב-${fmtDate(data.financials_period_end, lang)}. מכפיל הרווח, הדיבידנד ושווי השוק מחושבים לפי המחיר של היום.`
                : `From the annual report filed with the SEC, for the year ended ${fmtDate(data.financials_period_end, lang)}. P/E, dividend yield and market cap use today's price.`}
            </p>
          )}
          <div className="facts">
            <Fact
              label={<Term id="pe">{he ? 'מכפיל רווח' : 'P/E'}</Term>}
              value={pe !== null ? pe.toFixed(1) : (f.profit_margin_pct ?? 0) < 0 ? (he ? 'אין (הפסד)' : 'None (loss)') : noData(lang)}
              explain={
                pe === null
                  ? (f.profit_margin_pct ?? 0) < 0
                    ? he ? 'החברה הפסידה כסף בשנה האחרונה, אז אין רווח לחלק בו את המחיר.' : 'The company lost money over the last year, so there are no earnings to divide by.'
                    : undefined
                  : he
                    ? `המשקיעים משלמים היום ${pe.toFixed(0)} על כל 1 של רווח שנתי. כלומר, אם הרווח יישאר כמו שהוא, ייקח לחברה כ-${pe.toFixed(0)} שנה להרוויח את שוויה. מכפיל גבוה אומר שהשוק מצפה לצמיחה מהירה, ושאכזבה עלולה להוריד את המחיר חזק.`
                    : `Investors pay ${pe.toFixed(0)} today for each 1 of annual profit. If profit stays flat, it would take about ${pe.toFixed(0)} years to earn the company's value. A high P/E means the market expects fast growth, and a disappointment can hit the price hard.`
              }
            />
            <Fact
              label={<Term id="revenue">{he ? 'צמיחה בהכנסות' : 'Revenue growth'}</Term>}
              value={<span className={`num ${tone(f.revenue_growth_pct)}`}>{fmtPct(f.revenue_growth_pct, lang)}</span>}
              explain={data.financials_period_end
                ? he ? 'בשנה של הדוח השנתי האחרון לעומת השנה שלפניה.' : 'Latest annual report year versus the year before.'
                : he ? 'ברבעון האחרון לעומת אותו רבעון בשנה שעברה.' : 'Latest quarter versus the same quarter a year earlier.'}
            />
            <Fact
              label={<Term id="margin">{he ? 'שיעור רווח נקי' : 'Net margin'}</Term>}
              value={f.profit_margin_pct === null ? noData(lang) : `${f.profit_margin_pct.toFixed(1)}%`}
              explain={
                f.profit_margin_pct === null
                  ? undefined
                  : he
                    ? `מכל 100 של מכירות נשארים לחברה ${f.profit_margin_pct.toFixed(0)} רווח אחרי כל ההוצאות.`
                    : `Out of every 100 in sales, ${f.profit_margin_pct.toFixed(0)} is left as profit after all costs.`
              }
            />
            <Fact
              label={<Term id="debt-to-equity">{he ? 'חוב' : 'Debt'}</Term>}
              value={f.debt_to_equity === null ? noData(lang) : `${f.debt_to_equity.toFixed(2)}`}
              explain={
                f.cash_exceeds_debt === true
                  ? he ? 'יחס חוב להון. יש לחברה יותר מזומנים מחובות, כך שהחוב לא מכביד עליה כרגע.' : 'Debt-to-equity. The company has more cash than debt, so the debt is not a burden right now.'
                  : f.debt_to_equity === null
                    ? undefined
                    : he
                      ? `יחס חוב להון: ${f.debt_to_equity.toFixed(2)} שקל חוב על כל שקל של הון. ${f.debt_to_equity >= 1.5 ? 'זה חוב גבוה.' : f.debt_to_equity >= 0.8 ? 'זה חוב בינוני.' : 'זה חוב נמוך.'}`
                      : `Debt-to-equity: ${f.debt_to_equity.toFixed(2)} of debt for each 1 of equity. ${f.debt_to_equity >= 1.5 ? 'That is high.' : f.debt_to_equity >= 0.8 ? 'That is moderate.' : 'That is low.'}`
              }
            />
            <Fact
              label={<Term id="dividend">{he ? 'דיבידנד' : 'Dividend'}</Term>}
              value={f.dividend_yield_pct === null ? noData(lang) : f.dividend_yield_pct ? `${f.dividend_yield_pct.toFixed(2)}%` : he ? 'אין' : 'None'}
              explain={
                f.dividend_yield_pct === null
                  ? undefined
                  : f.dividend_yield_pct
                  ? he
                    ? `על השקעה של 10,000 החברה משלמת כ-${Math.round(f.dividend_yield_pct * 100)} בשנה (לפני מס).${f.payout_ratio_pct ? ` היא מחלקת ${f.payout_ratio_pct}% מהרווח.` : ''}`
                    : `On 10,000 invested the company pays about ${Math.round(f.dividend_yield_pct * 100)} a year (before tax).${f.payout_ratio_pct ? ` It pays out ${f.payout_ratio_pct}% of profit.` : ''}`
                  : he ? 'החברה לא מחלקת חלק מהרווח לבעלי המניות. הרווח נשאר בחברה.' : 'The company does not pay out profit to shareholders; it keeps it.'
              }
            />
            <Fact
              label={<Term id="earnings-report">{he ? 'הדוח הבא' : 'Next report'}</Term>}
              value={data.next_earnings ? fmtDate(data.next_earnings, lang) : noData(lang)}
              explain={data.next_earnings
                ? data.next_earnings_estimated
                  ? he
                    ? 'הערכה שלנו: 52 שבועות אחרי הדוח המקביל בשנה שעברה, לפי הדיווחים ל-SEC. החברה עוד לא פרסמה תאריך. סביב הדוח המחיר נוטה לזוז חזק.'
                    : 'Our estimate: 52 weeks after the matching report last year, from SEC filings. The company has not announced a date. Prices often move sharply around it.'
                  : he ? 'תאריך משוער לפי Yahoo. סביב הדוח המחיר נוטה לזוז חזק.' : 'Estimated date from Yahoo. Prices often move sharply around it.'
                : undefined}
            />
            <Fact label={<Term id="market-cap">{he ? 'שווי שוק' : 'Market cap'}</Term>} value={fmtCompact(data.market_cap, data.currency, lang)} />
          </div>
        </section>
      )}

      {fund && (
        <section className="sc-section">
          <h3 className="sc-title">{he ? 'עלויות ותכולה' : 'Costs and contents'}</h3>
          <div className="facts">
            <Fact
              label={<Term id="management-fee">{he ? 'דמי ניהול' : 'Expense ratio'}</Term>}
              value={fund.expense_ratio_pct === null ? noData(lang) : `${fund.expense_ratio_pct.toFixed(2)}%`}
              explain={
                fund.expense_ratio_pct === null
                  ? undefined
                  : he
                    ? `נגבה מהשווי כל שנה, גם בשנים של הפסד: כ-${(fund.expense_ratio_pct * 100).toFixed(0)} על כל 10,000. ${fund.expense_ratio_pct <= 0.2 ? 'זה נמוך יחסית לקרנות.' : fund.expense_ratio_pct >= 0.7 ? 'זה גבוה יחסית לקרנות סל.' : ''}`
                    : `Taken from the value every year, including losing years: about ${(fund.expense_ratio_pct * 100).toFixed(0)} per 10,000. ${fund.expense_ratio_pct <= 0.2 ? 'That is low for a fund.' : fund.expense_ratio_pct >= 0.7 ? 'That is high for an ETF.' : ''}`
              }
            />
            {p['5y'] !== null && p['5y_index'] !== null && (
              <Fact
                label={he ? 'פער מהמדד (5 שנים)' : 'Gap from the index (5 years)'}
                value={<span className={`num ${tone(p['5y'] - p['5y_index'])}`}>{fmtPct(p['5y'] - p['5y_index'], lang, 1)}</span>}
                explain={
                  he
                    ? `ההפרש בנקודות אחוז מול ${benchName}. אצל קרן מחקה הפער אמור להיות קטן; הדיבידנדים מוסיפים לו, ודמי הניהול מורידים ממנו.`
                    : `Difference in percentage points from the ${benchName}. For an index fund it should be small; dividends add to it and fees subtract.`
                }
              />
            )}
            <Fact label={he ? 'גודל הקרן' : 'Fund size'} value={fmtCompact(fund.total_assets, data.currency, lang)} />
            <Fact label={<Term id="dividend">{he ? 'תשואת דיבידנד' : 'Dividend yield'}</Term>} value={fund.dividend_yield_pct === null ? noData(lang) : fund.dividend_yield_pct ? `${fund.dividend_yield_pct.toFixed(2)}%` : he ? 'אין' : 'None'} />
          </div>
          {fund.top_holdings.length > 0 && (
            <>
              <h4 className="sc-subtitle">
                {he ? 'מה יש בפנים: 10 האחזקות הגדולות' : "What's inside: top 10 holdings"}
                <span className="sc-subnote">
                  {he
                    ? ` (${fund.top_holdings.reduce((a, h) => a + h.weight_pct, 0).toFixed(0)}% מהקרן)`
                    : ` (${fund.top_holdings.reduce((a, h) => a + h.weight_pct, 0).toFixed(0)}% of the fund)`}
                </span>
              </h4>
              <ul className="holdings">
                {fund.top_holdings.map(h => (
                  <li key={h.symbol}>
                    <span className="holding-name" dir="ltr">{h.name}</span>
                    <span className="holding-bar"><span style={{ width: `${Math.min(100, h.weight_pct * 4)}%` }} /></span>
                    <span className="holding-w num">{h.weight_pct.toFixed(1)}%</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {extraRisk && (
        <section className="sc-section">
          <h3 className="sc-title risk"><Term id="bear-case">{he ? 'מה יכול להשתבש' : 'What could go wrong'}</Term></h3>
          <p className="profile-section-text"><AutoTerms text={extraRisk} exclude={['bear-case']} /></p>
          <p className="sc-note">{he ? 'נכתב ידנית בצוות האתר, לא מתעדכן אוטומטית.' : 'Written by hand by the site team; not updated automatically.'}</p>
        </section>
      )}

      <DataStamp lang={lang} source={data.source} fetchedAt={data.fetched_at} note={he ? 'מידע תיאורי בלבד, לא המלצה להשקעה' : 'Descriptive information only, not investment advice'} />
    </>
  );
}
