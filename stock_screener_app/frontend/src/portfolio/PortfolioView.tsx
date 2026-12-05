import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { RotateCcw, Settings, Wallet, X } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useEscapeClose } from '../data/useEscapeClose';
import DataStamp from '../data/DataStamp';
import { fmtDate, fmtPct, fmtPrice, tone } from '../data/format';
import { isObj, type Lang } from '../data/types';
import AutoTerms from '../glossary/AutoTerms';
import Term from '../glossary/Term';
import { CAPITAL_GAINS_TAX, DEFAULT_COMMISSION, ils, newPortfolio, savePortfolio, usePortfolio, value, withSnapshot, type Prices } from './store';
import './portfolio.css';

interface Props {
  lang: Lang;
  onClose: () => void;
  onOpenCard: (symbol: string) => void;
  onTrade: (req: { symbol: string; name: string; side: 'buy' | 'sell'; kind?: string }) => void;
}

const pctOf = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);

export default function PortfolioView({ lang, onClose, onOpenCard, onTrade }: Props) {
  const he = lang === 'he';
  const overlayRef = useRef<HTMLDivElement>(null);
  useEscapeClose(overlayRef, onClose);
  const portfolio = usePortfolio();
  const [prices, setPrices] = useState<Prices | null>(null);
  const [priceState, setPriceState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [showSettings, setShowSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const symbolsKey = portfolio ? Object.keys(portfolio.holdings).sort().join(',') : '';
  useEffect(() => {
    let cancelled = false;
    axios
      .get('/api/quotes', { params: { symbols: symbolsKey } })
      .then(res => {
        if (cancelled) return;
        if (isObj(res.data) && isObj(res.data.quotes)) {
          setPrices(res.data as unknown as Prices);
          setPriceState('ok');
        } else setPriceState('error');
      })
      .catch(() => !cancelled && setPriceState('error'));
    return () => {
      cancelled = true;
    };
  }, [symbolsKey]);

  const v = useMemo(() => (portfolio ? value(portfolio, prices) : null), [portfolio, prices]);

  // Record today's value for the history chart once prices are in.
  useEffect(() => {
    if (!portfolio || !v || priceState !== 'ok') return;
    const next = withSnapshot(portfolio, v);
    if (next !== portfolio) savePortfolio(next);
  }, [portfolio, v, priceState]);

  const start = () => savePortfolio(newPortfolio());

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={onClose}>
      <div className="modal-content portfolio-view" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="pf-title">
        <div className="modal-header">
          <h2 id="pf-title"><Wallet size={22} /> {he ? 'התיק הווירטואלי' : 'Virtual portfolio'}</h2>
          <button className="close-btn" onClick={onClose} aria-label={he ? 'סגירה' : 'Close'}><X size={24} /></button>
        </div>
        <div className="modal-body security-body">
          {!portfolio ? (
            <div className="pf-intro">
              <p>
                <AutoTerms text={he
                  ? 'כאן אפשר לתרגל השקעה בלי לסכן כסף. מקבלים 100,000 ₪ וירטואליים, קונים ומוכרים מניות וקרנות במחירים אמיתיים מ-Yahoo Finance, ומשלמים עמלה כמו בבנק.'
                  : 'Practise investing without risking money. You get ₪100,000 of virtual cash, buy and sell stocks and funds at real Yahoo Finance prices, and pay a commission as you would at a bank.'} />
              </p>
              <p>
                {he
                  ? 'לצד התיק שלך האתר מחשב תיק שני: כל שקל שהשקעת הושקע באותו רגע גם במדד (S&P 500 למניות אמריקאיות, ת״א 125 לישראליות). כך רואים אם הבחירות שלך עשו יותר או פחות מהמדד.'
                  : 'Next to your portfolio the site tracks a second one: every shekel you invest is also put into the index at the same moment (S&P 500 for US stocks, TA-125 for Israeli ones). That shows whether your choices did better or worse than the index.'}
              </p>
              <p className="sc-note">{he ? 'הנתונים נשמרים רק בדפדפן הזה. אין כאן כסף אמיתי ולא המלצה.' : 'Data is kept only in this browser. No real money, no recommendation.'}</p>
              <button type="button" className="primary-btn" onClick={start}>{he ? 'פתיחת תיק עם 100,000 ₪ וירטואליים' : 'Open a portfolio with ₪100,000 virtual'}</button>
            </div>
          ) : (
            v && (
              <>
                <Summary lang={lang} v={v} startCash={portfolio.startCash} cash={portfolio.cash} createdAt={portfolio.createdAt} priceState={priceState} />

                {portfolio.snapshots.length >= 2 && (
                  <section className="sc-section">
                    <h3 className="sc-title">{he ? 'שווי התיק לאורך זמן' : 'Portfolio value over time'}</h3>
                    <div dir="ltr">
                      <ResponsiveContainer width="100%" height={200}>
                        <LineChart data={portfolio.snapshots} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--panel-border)" />
                          <XAxis dataKey="date" stroke="var(--text-muted)" minTickGap={40} />
                          <YAxis stroke="var(--text-muted)" width={70} domain={['auto', 'auto']} tickFormatter={x => Number(x).toLocaleString()} />
                          <Tooltip contentStyle={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 8 }} formatter={(x, n) => [ils(Number(x), lang), n]} />
                          <Legend />
                          <Line name={he ? 'התיק שלי' : 'My portfolio'} dataKey="value" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
                          <Line name={he ? 'אותו כסף במדד' : 'Same money in the index'} dataKey="shadow" stroke="#94a3b8" strokeDasharray="5 4" strokeWidth={2} dot={false} isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="sc-note">{he ? 'נקודה אחת לכל יום שבו פתחת את התיק.' : 'One point for each day you opened the portfolio.'}</p>
                  </section>
                )}

                <section className="sc-section">
                  <h3 className="sc-title">{he ? 'האחזקות' : 'Holdings'}</h3>
                  {v.rows.length === 0 ? (
                    <p className="empty-note">
                      {he
                        ? 'התיק עדיין ריק. חפשו מניה או קרן בתיבת החיפוש, פתחו את הכרטיס שלה ולחצו "קנייה וירטואלית".'
                        : 'The portfolio is empty. Search for a stock or fund, open its card and press "Virtual buy".'}
                    </p>
                  ) : (
                    <div className="pf-table-wrap">
                      <table className="pf-table">
                        <thead>
                          <tr>
                            <th>{he ? 'נייר ערך' : 'Security'}</th>
                            <th>{he ? 'יחידות' : 'Units'}</th>
                            <th><Term id="average-cost">{he ? 'מחיר עלות' : 'Avg cost'}</Term></th>
                            <th>{he ? 'מחיר עכשיו' : 'Price now'}</th>
                            <th>{he ? 'שווי' : 'Value'}</th>
                            <th>{he ? 'רווח/הפסד' : 'Gain/loss'}</th>
                            <th>{he ? 'חלק מהתיק' : 'Weight'}</th>
                            <th><span className="visually-hidden">{he ? 'פעולות' : 'Actions'}</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {v.rows.map(r => (
                            <tr key={r.symbol}>
                              <td>
                                <button type="button" className="pf-sym" onClick={() => onOpenCard(r.symbol)}>{r.symbol.replace('.TA', '')}</button>
                                <span className="pf-name" dir="ltr">{r.name}</span>
                              </td>
                              <td className="pf-n">{r.qty.toLocaleString()}</td>
                              <td className="pf-n">{fmtPrice(r.avgPrice, r.currency, lang)}</td>
                              <td className="pf-n">{r.price === null ? '?' : fmtPrice(r.price, r.currency, lang)}</td>
                              <td className="pf-n">{r.valueILS === null ? '?' : ils(r.valueILS, lang)}</td>
                              <td className={`pf-n ${tone(r.plILS)}`}>
                                {r.plILS === null ? '?' : <>{ils(r.plILS, lang)}<br /><small className="num">{fmtPct(r.plPct, lang)}</small></>}
                              </td>
                              <td>
                                <div className="pf-weight"><span style={{ width: `${Math.min(100, r.weightPct ?? 0)}%` }} /></div>
                                <small className="num">{(r.weightPct ?? 0).toFixed(0)}%</small>
                              </td>
                              <td className="pf-actions">
                                <button type="button" className="mini-btn" onClick={() => onTrade({ symbol: r.symbol, name: r.name, side: 'buy', kind: r.kind })}>{he ? 'קנייה' : 'Buy'}</button>
                                <button type="button" className="mini-btn" onClick={() => onTrade({ symbol: r.symbol, name: r.name, side: 'sell', kind: r.kind })}>{he ? 'מכירה' : 'Sell'}</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {v.rows.some(r => r.currency === 'USD') && (
                    <p className="sc-note">
                      {he
                        ? 'השווי והרווח מחושבים בשקלים. במניות אמריקאיות הם כוללים גם את השינוי בשער הדולר מאז הקנייה, ולכן הרווח בשקלים יכול להיות שונה מהשינוי במחיר המניה.'
                        : 'Value and gain are in shekels. For US stocks they include the change in the dollar rate since purchase, so the shekel gain can differ from the change in the share price.'}
                    </p>
                  )}
                  {v.missing.length > 0 && (
                    <p className="sc-note">{he ? `אין כרגע מחיר עבור ${v.missing.join(', ')}; לחישוב הסכום הכולל נלקח מחיר העלות.` : `No price right now for ${v.missing.join(', ')}; the total uses cost instead.`}</p>
                  )}
                </section>

                <Facts lang={lang} v={v} cash={portfolio.cash} />

                {portfolio.trades.length > 0 && (
                  <section className="sc-section">
                    <details>
                      <summary className="sc-title pf-summary">{he ? `היסטוריית עסקאות (${portfolio.trades.length})` : `Trade history (${portfolio.trades.length})`}</summary>
                      <ul className="pf-trades">
                        {portfolio.trades.map(t => (
                          <li key={t.id}>
                            <span className={`pf-side ${t.side}`}>{t.side === 'buy' ? (he ? 'קנייה' : 'Buy') : he ? 'מכירה' : 'Sell'}</span>
                            <span>{fmtDate(t.at.slice(0, 10), lang)}</span>
                            <span dir="ltr">{t.qty} × {t.symbol.replace('.TA', '')} @ {fmtPrice(t.price, t.currency, lang)}</span>
                            <span className="num">{ils(t.totalILS, lang)}</span>
                            <span className="sc-note">{he ? 'עמלה' : 'fee'} {ils(t.feeILS, lang, 2)}</span>
                            {t.realizedILS !== undefined && <span className={`num ${tone(t.realizedILS)}`}>{ils(t.realizedILS, lang)}</span>}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </section>
                )}

                <section className="sc-section pf-settings">
                  <div className="pf-settings-row">
                    <button type="button" className="mini-btn" onClick={() => setShowSettings(s => !s)} aria-expanded={showSettings}>
                      <Settings size={14} /> {he ? 'הגדרות עמלה' : 'Commission settings'}
                    </button>
                    {!confirmReset ? (
                      <button type="button" className="mini-btn" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> {he ? 'איפוס התיק' : 'Reset portfolio'}</button>
                    ) : (
                      <span className="pf-confirm">
                        {he ? 'למחוק את כל העסקאות ולהתחיל מחדש?' : 'Delete all trades and start over?'}
                        <button type="button" className="mini-btn danger" onClick={() => { savePortfolio(newPortfolio()); setConfirmReset(false); }}>{he ? 'כן, לאפס' : 'Yes, reset'}</button>
                        <button type="button" className="mini-btn" onClick={() => setConfirmReset(false)}>{he ? 'ביטול' : 'Cancel'}</button>
                      </span>
                    )}
                  </div>
                  {showSettings && (
                    <div className="pf-commission">
                      <label>
                        {he ? 'עמלה באחוזים' : 'Commission %'}
                        <input type="number" min={0} max={2} step={0.01} value={portfolio.commission.pct}
                          onChange={e => savePortfolio({ ...portfolio, commission: { ...portfolio.commission, pct: Math.max(0, Math.min(2, Number(e.target.value) || 0)) } })} />
                      </label>
                      <label>
                        {he ? 'עמלת מינימום (₪)' : 'Minimum (₪)'}
                        <input type="number" min={0} max={100} step={1} value={portfolio.commission.minILS}
                          onChange={e => savePortfolio({ ...portfolio, commission: { ...portfolio.commission, minILS: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } })} />
                      </label>
                      <p className="sc-note">
                        {he
                          ? `ברירת המחדל (${DEFAULT_COMMISSION.pct}%, מינימום ${DEFAULT_COMMISSION.minILS} ₪) היא דוגמה. כדאי להכניס את העמלה שהבנק או בית ההשקעות שלך גובים בפועל, כי היא שונה מאוד בין גופים ובין בורסות.`
                          : `The default (${DEFAULT_COMMISSION.pct}%, minimum ₪${DEFAULT_COMMISSION.minILS}) is an example. Enter what your bank or broker actually charges; it varies a lot.`}
                      </p>
                    </div>
                  )}
                </section>

                <DataStamp lang={lang} source={prices?.source} fetchedAt={prices?.fetched_at} note={he ? 'כסף וירטואלי, לא המלצה להשקעה' : 'Virtual money, not investment advice'} />
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}

function Summary({ lang, v, startCash, cash, createdAt, priceState }: {
  lang: Lang; v: ReturnType<typeof value>; startCash: number; cash: number; createdAt: string; priceState: string;
}) {
  const he = lang === 'he';
  const gain = v.total - startCash;
  const diff = v.shadowTotal === null ? null : v.total - v.shadowTotal;
  return (
    <section className="sc-section">
      <div className="pf-summary-grid">
        <div className="pf-big">
          <span className="fact-label">{he ? 'שווי התיק' : 'Portfolio value'}</span>
          <strong className="num">{priceState === 'loading' ? '...' : ils(v.total, lang)}</strong>
          <span className={`num ${tone(gain)}`}>{ils(gain, lang)} ({fmtPct(pctOf(v.total, startCash), lang, 2)})</span>
          <span className="sc-note">{he ? `מאז ${fmtDate(createdAt.slice(0, 10), lang)}` : `since ${fmtDate(createdAt.slice(0, 10), lang)}`}</span>
        </div>
        <div className="pf-big">
          <span className="fact-label">{he ? 'אותו כסף במדד' : 'Same money in the index'}</span>
          <strong className="num">{v.shadowTotal === null ? '?' : ils(v.shadowTotal, lang)}</strong>
          {diff !== null && Math.abs(diff) >= 1 && (
            <span className={`num ${tone(diff)}`}>
              {he ? (diff > 0 ? `התיק שלך מקדים ב-${ils(diff, lang)}` : `התיק שלך מפגר ב-${ils(-diff, lang)}`) : diff > 0 ? `You are ${ils(diff, lang)} ahead` : `You are ${ils(-diff, lang)} behind`}
            </span>
          )}
          <span className="sc-note">{he ? 'בלי עמלות ובלי דמי ניהול של קרן מחקה' : 'Without commissions or index-fund fees'}</span>
        </div>
        <div className="pf-big">
          <span className="fact-label">{he ? 'מזומן פנוי' : 'Cash'}</span>
          <strong className="num">{ils(cash, lang)}</strong>
          <span className="sc-note">{he ? `שולמו עמלות: ${ils(v.feesILS, lang, 2)}` : `Commissions paid: ${ils(v.feesILS, lang, 2)}`}</span>
        </div>
      </div>
      {priceState === 'error' && <p className="empty-note">{he ? 'לא הצלחנו לקבל מחירים עדכניים; השווי מחושב לפי מחיר העלות.' : 'Could not get current prices; values use cost.'}</p>}
    </section>
  );
}

function Facts({ lang, v, cash }: { lang: Lang; v: ReturnType<typeof value>; cash: number }) {
  const he = lang === 'he';
  if (v.rows.length === 0 && v.realizedILS === 0) return null;
  const facts: string[] = [];
  const top = v.rows[0];
  if (top && (top.weightPct ?? 0) >= 25) {
    facts.push(he
      ? `${(top.weightPct ?? 0).toFixed(0)}% מהתיק נמצאים ב-${top.symbol.replace('.TA', '')}${top.kind === 'ETF' ? ' (קרן סל, שמחזיקה בעצמה חברות רבות)' : ''}. ירידה של 20% בו תוריד את כל התיק בכ-${((top.weightPct ?? 0) * 0.2).toFixed(0)}%.`
      : `${(top.weightPct ?? 0).toFixed(0)}% of the portfolio is in ${top.symbol}${top.kind === 'ETF' ? ' (an ETF that itself holds many companies)' : ''}. A 20% fall in it would cut the whole portfolio by about ${((top.weightPct ?? 0) * 0.2).toFixed(0)}%.`);
  }
  if (v.rows.length > 0) {
    facts.push(he ? `בתיק ${v.rows.length} ניירות ערך. קרן מחקה על S&P 500 מחזיקה כ-500 חברות.` : `The portfolio holds ${v.rows.length} securities. An S&P 500 index fund holds about 500 companies.`);
  }
  const usShare = v.rows.filter(r => r.market === 'us').reduce((a, r) => a + (r.weightPct ?? 0), 0);
  const ilShare = v.rows.filter(r => r.market === 'il').reduce((a, r) => a + (r.weightPct ?? 0), 0);
  const cashShare = v.total ? (cash / v.total) * 100 : 0;
  if (v.rows.length > 0) {
    facts.push(he
      ? `חלוקה: ${usShare.toFixed(0)}% בארה״ב, ${ilShare.toFixed(0)}% בישראל, ${cashShare.toFixed(0)}% במזומן.`
      : `Split: ${usShare.toFixed(0)}% US, ${ilShare.toFixed(0)}% Israel, ${cashShare.toFixed(0)}% cash.`);
  }
  if (v.realizedILS !== 0) {
    facts.push(v.realizedILS > 0
      ? he
        ? `רווח ממומש עד עכשיו: ${ils(v.realizedILS, lang)}. בתיק אמיתי היה עליו מס רווח הון של כ-${ils(v.realizedILS * CAPITAL_GAINS_TAX, lang)} (25%).`
        : `Realized gain so far: ${ils(v.realizedILS, lang)}. In a real account about ${ils(v.realizedILS * CAPITAL_GAINS_TAX, lang)} capital gains tax (25%) would be due.`
      : he
        ? `הפסד ממומש עד עכשיו: ${ils(-v.realizedILS, lang)}. בתיק אמיתי אפשר לקזז הפסד כזה מול רווחים באותה שנה ולשלם פחות מס רווח הון.`
        : `Realized loss so far: ${ils(-v.realizedILS, lang)}. In a real account it can be offset against gains in the same year to pay less capital gains tax.`);
  }
  return (
    <section className="sc-section">
      <h3 className="sc-title">{he ? 'מה רואים בתיק' : 'What the portfolio shows'}</h3>
      <ul className="highlights">
        {facts.map((f, i) => <li key={i} className="hl hl-info"><AutoTerms text={f} /></li>)}
      </ul>
    </section>
  );
}
