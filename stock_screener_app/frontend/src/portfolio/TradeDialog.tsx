import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Activity, X } from 'lucide-react';
import { useEscapeClose } from '../data/useEscapeClose';
import { fmtDate, fmtPrice } from '../data/format';
import { isObj, type Lang } from '../data/types';
import AutoTerms from '../glossary/AutoTerms';
import Term from '../glossary/Term';
import {
  buy, getPortfolio, ils, indexILS, marketOf, newPortfolio, previewBuy, previewSell, savePortfolio, sell, value,
  type Prices, type TradeQuote,
} from './store';

export interface TradeRequest {
  symbol: string;
  name: string;
  side: 'buy' | 'sell';
  kind?: string;
}

interface Props extends TradeRequest {
  lang: Lang;
  onClose: () => void;
  onDone?: () => void;
}

/** Buy or sell with practice money at the latest price Yahoo has. */
export default function TradeDialog({ symbol, name, side, kind, lang, onClose, onDone }: Props) {
  const he = lang === 'he';
  const overlayRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEscapeClose(overlayRef, onClose);

  const [prices, setPrices] = useState<Prices | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [qtyText, setQtyText] = useState('1');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    axios
      .get('/api/quotes', { params: { symbols: symbol } })
      .then(res => {
        if (cancelled) return;
        const d = res.data;
        if (isObj(d) && isObj(d.quotes) && (d.quotes as Record<string, unknown>)[symbol]) {
          setPrices(d as unknown as Prices);
          setState('ok');
        } else setState('error');
      })
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
    };
  }, [symbol]);

  useEffect(() => {
    if (state === 'ok') inputRef.current?.focus();
  }, [state]);

  const portfolio = getPortfolio() ?? newPortfolio();
  const held = portfolio.holdings[symbol]?.qty ?? 0;
  const raw = prices?.quotes[symbol];
  const market = marketOf(symbol);
  const lvl = prices ? indexILS(market, prices) : null;
  const quote: TradeQuote | null =
    raw && lvl && (raw.currency === 'USD' || raw.currency === 'ILS')
      ? { price: raw.price, currency: raw.currency, usdIls: prices!.usd_ils, indexILS: lvl }
      : null;

  const qty = Number(qtyText);
  const pv = quote ? (side === 'buy' ? previewBuy(portfolio, qty, quote) : previewSell(portfolio, symbol, qty, quote)) : null;

  // Concentration after a buy: a fact, not a verdict.
  let weightAfter: number | null = null;
  if (side === 'buy' && pv && !pv.error && 'total' in pv && pv.total !== undefined && prices) {
    const v = value(portfolio, prices);
    const holdingNow = v.rows.find(r => r.symbol === symbol)?.valueILS ?? 0;
    weightAfter = ((holdingNow + pv.gross!) / (v.total - pv.fee!)) * 100;
  }

  const errorText = (() => {
    if (!pv?.error || !qtyText) return null;
    if (pv.error === 'qty') return he ? 'הכניסו מספר שלם של יחידות, 1 או יותר.' : 'Enter a whole number of units, 1 or more.';
    if (pv.error === 'cash') return he ? 'אין מספיק מזומן וירטואלי בתיק לעסקה הזו.' : 'Not enough virtual cash for this trade.';
    if (pv.error === 'holding') return he ? `יש לך רק ${held} יחידות.` : `You only hold ${held} units.`;
    return he ? 'אין כרגע מחיר או שער דולר.' : 'No price or exchange rate right now.';
  })();

  const confirm = () => {
    if (!quote || !pv || pv.error) return;
    const next = side === 'buy' ? buy(portfolio, symbol, name, qty, quote, kind) : sell(portfolio, symbol, qty, quote);
    savePortfolio(next);
    setDone(true);
    onDone?.();
  };

  const maxBuy =
    quote && side === 'buy'
      ? (() => {
          const unit = quote.currency === 'USD' ? quote.price * (quote.usdIls ?? 0) : quote.price;
          let n = unit > 0 ? Math.floor(portfolio.cash / unit) : 0;
          while (n > 0 && previewBuy(portfolio, n, quote).error) n--;
          return n;
        })()
      : held;

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={onClose}>
      <div className="modal-content trade-dialog" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="trade-title">
        <div className="modal-header">
          <h2 id="trade-title">
            {side === 'buy' ? (he ? 'קנייה וירטואלית' : 'Virtual buy') : he ? 'מכירה וירטואלית' : 'Virtual sell'}
            <span className="security-name" dir="ltr">{symbol.replace('.TA', '')} · {name}</span>
          </h2>
          <button className="close-btn" onClick={onClose} aria-label={he ? 'סגירה' : 'Close'}><X size={22} /></button>
        </div>
        <div className="modal-body trade-body">
          {state === 'loading' && <div className="chart-loading small"><Activity size={36} className="spinner" /></div>}
          {state === 'error' && (
            <p className="empty-note">{he ? 'לא הצלחנו לקבל מחיר מ-Yahoo Finance כרגע, ולכן אי אפשר לבצע עסקה.' : 'Could not get a price from Yahoo Finance, so no trade is possible right now.'}</p>
          )}
          {state === 'ok' && raw && done && (
            <div className="trade-done" role="status">
              <p>
                {side === 'buy'
                  ? he ? `נקנו ${qty} יחידות של ${symbol.replace('.TA', '')} בתיק הווירטואלי.` : `Bought ${qty} units of ${symbol} in the virtual portfolio.`
                  : he ? `נמכרו ${qty} יחידות של ${symbol.replace('.TA', '')}.` : `Sold ${qty} units of ${symbol}.`}
              </p>
              <button type="button" className="primary-btn" onClick={onClose}>{he ? 'סגירה' : 'Close'}</button>
            </div>
          )}
          {state === 'ok' && raw && !done && (
            <>
              <div className="trade-price">
                <span>{he ? 'מחיר אחרון' : 'Last price'}</span>
                <strong>{fmtPrice(raw.price, raw.currency, lang)}</strong>
                <span className="sc-note">
                  {he ? `נכון ל-${fmtDate(raw.as_of, lang)}` : `as of ${fmtDate(raw.as_of, lang)}`}
                  {raw.currency === 'USD' && prices?.usd_ils ? ` · ${he ? 'דולר' : 'USD'} = ${prices.usd_ils.toFixed(3)} ₪` : ''}
                </span>
              </div>

              <label className="trade-qty">
                <span>{he ? 'כמה יחידות' : 'Units'}</span>
                <input
                  ref={inputRef}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={qtyText}
                  onChange={e => setQtyText(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && confirm()}
                />
                {maxBuy > 0 && (
                  <button type="button" className="link-btn" onClick={() => setQtyText(String(maxBuy))}>
                    {side === 'buy' ? (he ? `מקסימום: ${maxBuy}` : `Max: ${maxBuy}`) : he ? `הכול (${held})` : `All (${held})`}
                  </button>
                )}
              </label>

              {pv && !pv.error && (
                <dl className="trade-breakdown">
                  <div><dt>{he ? 'שווי היחידות' : 'Value of units'}</dt><dd>{ils(pv.gross!, lang, 2)}</dd></div>
                  <div>
                    <dt><Term id="commission">{he ? 'עמלה' : 'Commission'}</Term></dt>
                    <dd>{side === 'buy' ? '+' : '-'} {ils(pv.fee!, lang, 2)}</dd>
                  </div>
                  <div className="total">
                    <dt>{side === 'buy' ? (he ? 'יורד מהמזומן' : 'Taken from cash') : he ? 'נכנס למזומן' : 'Added to cash'}</dt>
                    <dd>{ils(side === 'buy' ? (pv as { total: number }).total : (pv as { net: number }).net, lang, 2)}</dd>
                  </div>
                  <div><dt>{he ? 'מזומן אחרי העסקה' : 'Cash after'}</dt><dd>{ils(pv.cashAfter!, lang)}</dd></div>
                  {side === 'sell' && 'realized' in pv && pv.realized !== undefined && (
                    <div>
                      <dt><Term id="realized-gain">{pv.realized >= 0 ? (he ? 'רווח ממומש' : 'Realized gain') : he ? 'הפסד ממומש' : 'Realized loss'}</Term></dt>
                      <dd className={pv.realized >= 0 ? 'up' : 'down'}>{ils(pv.realized, lang)}</dd>
                    </div>
                  )}
                </dl>
              )}
              {errorText && <p className="trade-error" role="alert">{errorText}</p>}

              {weightAfter !== null && weightAfter >= 25 && (
                <p className="profile-note">
                  <AutoTerms text={kind === 'ETF'
                    ? he
                      ? `אחרי העסקה כ-${weightAfter.toFixed(0)}% מהתיק יהיו בקרן הזו. קרן סל מחזיקה בעצמה הרבה חברות, אז רמת הפיזור תלויה במה שיש בתוכה (רואים את זה בכרטיס שלה).`
                      : `After this trade about ${weightAfter.toFixed(0)}% of the portfolio would be in this fund. An ETF holds many companies itself, so the diversification depends on what is inside (see its card).`
                    : he
                      ? `אחרי העסקה כ-${weightAfter.toFixed(0)}% מהתיק יהיו בנייר ערך אחד. ככל שהחלק גדול יותר, ירידה שלו משפיעה יותר על כל התיק (ראו פיזור).`
                      : `After this trade about ${weightAfter.toFixed(0)}% of the portfolio would be in one security. The bigger that share, the more its fall moves the whole portfolio (see diversification).`} />
                </p>
              )}
              {side === 'buy' && pv && !pv.error && pv.fee! >= pv.gross! * 0.01 && (
                <p className="profile-note">
                  <AutoTerms text={he
                    ? `העמלה כאן היא ${((pv.fee! / pv.gross!) * 100).toFixed(1)}% מהסכום, בגלל עמלת המינימום. בקניות קטנות העמלה אוכלת חלק גדול מהרווח.`
                    : `The commission is ${((pv.fee! / pv.gross!) * 100).toFixed(1)}% of the amount because of the minimum fee. On small buys the fee eats a large part of any gain.`} />
                </p>
              )}

              <button type="button" className="primary-btn trade-confirm" disabled={!pv || !!pv.error} onClick={confirm}>
                {side === 'buy' ? (he ? 'ביצוע קנייה בכסף וירטואלי' : 'Buy with virtual money') : he ? 'ביצוע מכירה בכסף וירטואלי' : 'Sell with virtual money'}
              </button>
              <p className="sc-note">
                {he
                  ? `כסף לא אמיתי. העמלה לדוגמה: ${portfolio.commission.pct}% ולפחות ${portfolio.commission.minILS} ₪ (אפשר לשנות בהגדרות התיק). בבורסה אמיתית המחיר בפועל יכול להיות שונה מעט מהמחיר האחרון.`
                  : `Not real money. Example commission: ${portfolio.commission.pct}%, at least ₪${portfolio.commission.minILS} (change it in portfolio settings). On a real exchange the fill price can differ a little from the last price.`}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
