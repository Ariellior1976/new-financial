import { useRef, useState } from 'react';
import { Bell, BellOff, Check, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useEscapeClose } from '../data/useEscapeClose';
import { fmtPrice } from '../data/format';
import type { Lang } from '../data/types';
import AutoTerms from '../glossary/AutoTerms';
import { getPortfolio } from '../portfolio/store';
import { describeRule } from './evaluate';
import { addRule, clearInbox, hasRule, markAllRead, removeRule, updateRule, useAlerts, type RuleKind } from './store';
import { notificationsSupported } from './useAlertChecker';
import TelegramSection from './TelegramSection';
import './alerts.css';

export interface AlertPrefill {
  symbol: string;
  name: string;
  currency: string | null;
  price: number | null;
  type: string;
}

interface Props {
  lang: Lang;
  onClose: () => void;
  onOpenCard: (symbol: string) => void;
  onCheckNow: () => void;
  checking: boolean;
  prefill?: AlertPrefill | null;
}

const fmtWhen = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function AlertsPanel({ lang, onClose, onOpenCard, onCheckNow, checking, prefill }: Props) {
  const he = lang === 'he';
  const overlayRef = useRef<HTMLDivElement>(null);
  useEscapeClose(overlayRef, onClose);
  const state = useAlerts();
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(notificationsSupported() ? Notification.permission : 'unsupported');
  const unread = state.inbox.filter(f => !f.read).length;

  const askPermission = async () => {
    if (!notificationsSupported()) return;
    setPerm(await Notification.requestPermission());
  };

  const holdings = Object.values(getPortfolio()?.holdings ?? {});

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={onClose}>
      <div className="modal-content alerts-modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="alerts-title">
        <div className="modal-header">
          <h2 id="alerts-title"><Bell size={22} /> {he ? 'התראות' : 'Alerts'}</h2>
          <button className="close-btn" onClick={onClose} aria-label={he ? 'סגירה' : 'Close'}><X size={24} /></button>
        </div>
        <div className="modal-body security-body">
          {prefill && <SecurityForm key={prefill.symbol} lang={lang} p={prefill} />}

          <section className="sc-section">
            <div className="alerts-head">
              <h3 className="sc-title">{he ? 'התראות שהתקבלו' : 'Received'}{unread > 0 && <span className="alerts-count">{unread}</span>}</h3>
              {state.inbox.length > 0 && (
                <span className="alerts-actions">
                  {unread > 0 && <button type="button" className="mini-btn" onClick={markAllRead}>{he ? 'סימון הכול כנקרא' : 'Mark all read'}</button>}
                  <button type="button" className="mini-btn" onClick={clearInbox}><Trash2 size={13} /> {he ? 'ניקוי' : 'Clear'}</button>
                </span>
              )}
            </div>
            {state.inbox.length === 0 ? (
              <p className="empty-note">{he ? 'עוד לא התקבלו התראות.' : 'No alerts yet.'}</p>
            ) : (
              <ul className="inbox">
                {state.inbox.map(f => (
                  <li key={f.id} className={f.read ? '' : 'unread'}>
                    <div className="inbox-top">
                      <strong>{f.title[lang]}</strong>
                      {f.viaTelegram && <span className="tg-tag">{he ? 'נשלח בטלגרם' : 'Sent on Telegram'}</span>}
                      <span className="sc-note">{fmtWhen(f.at, lang)}</span>
                    </div>
                    <p><AutoTerms text={f.body[lang]} /></p>
                    {f.symbol && <button type="button" className="link-btn" onClick={() => onOpenCard(f.symbol!)}>{he ? 'לכרטיס' : 'Open card'}</button>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="sc-section">
            <h3 className="sc-title">{he ? 'ההתראות שלי' : 'My alerts'}</h3>
            {state.rules.length === 0 ? (
              <p className="empty-note">{he ? 'אין עדיין התראות פעילות. אפשר להוסיף מהרשימה למטה או מכרטיס של מניה.' : 'No alerts set. Add one below or from a stock card.'}</p>
            ) : (
              <ul className="rules">
                {state.rules.map(r => (
                  <li key={r.id} className={r.enabled ? '' : 'off'}>
                    <label className="rule-toggle">
                      <input type="checkbox" checked={r.enabled} onChange={e => {
                        const rearm = e.target.checked && (r.kind === 'price_above' || r.kind === 'price_below');
                        updateRule(r.id, rearm ? { enabled: true, firedKeys: [], rearm: (r.rearm ?? 0) + 1 } : { enabled: e.target.checked });
                      }} />
                      <span>{describeRule(r, lang)}</span>
                    </label>
                    <button type="button" className="icon-btn" onClick={() => removeRule(r.id)} aria-label={he ? `מחיקת ההתראה: ${describeRule(r, lang)}` : `Delete alert: ${describeRule(r, lang)}`}>
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="sc-section">
            <h3 className="sc-title">{he ? 'הוספה מהירה' : 'Quick add'}</h3>
            <div className="quick-adds">
              <QuickAdd kind="market_drop" market="us" threshold={2}
                label={he ? 'S&P 500 יורד ב-2% או יותר ביום' : 'S&P 500 falls 2% or more in a day'} />
              <QuickAdd kind="market_drop" market="il" threshold={2}
                label={he ? 'ת״א 125 יורד ב-2% או יותר ביום' : 'TA-125 falls 2% or more in a day'} />
              <QuickAdd kind="portfolio_drawdown" threshold={10}
                label={he ? 'התיק הווירטואלי יורד ב-10% מהשיא' : 'Virtual portfolio falls 10% from its peak'} />
            </div>
            {holdings.length > 0 && (
              <div className="quick-adds">
                <button type="button" className="mini-btn"
                  onClick={() => holdings.forEach(h => !hasRule('daily_move', h.symbol) && addRule({ kind: 'daily_move', symbol: h.symbol, name: h.name, threshold: 5 }))}>
                  {he ? 'תנועה של 5% ביום בכל אחת מהאחזקות בתיק' : 'A 5% daily move in any holding'}
                </button>
                <button type="button" className="mini-btn"
                  onClick={() => holdings.filter(h => h.kind !== 'ETF').forEach(h => !hasRule('earnings_soon', h.symbol) && addRule({ kind: 'earnings_soon', symbol: h.symbol, name: h.name, threshold: 7 }))}>
                  {he ? 'דוח רבעוני בשבוע הקרוב למניות שבתיק' : 'Quarterly reports in the coming week for stocks you hold'}
                </button>
              </div>
            )}
            <p className="sc-note">{he ? 'להתראה על מחיר של מניה מסוימת: פותחים את הכרטיס שלה ולוחצים "התראה".' : 'For a price alert on a specific stock, open its card and press "Alert".'}</p>
          </section>

          <TelegramSection lang={lang} hasRules={state.rules.length > 0} />

          <section className="sc-section alerts-how">
            <div className="alerts-head">
              <span>
                {perm === 'granted'
                  ? he ? 'התראות דפדפן פעילות.' : 'Browser notifications are on.'
                  : perm === 'denied'
                    ? he ? 'התראות דפדפן חסומות. אפשר לאשר אותן בהגדרות האתר בדפדפן.' : 'Browser notifications are blocked. Allow them in the browser\'s site settings.'
                    : perm === 'unsupported'
                      ? he ? 'הדפדפן הזה לא תומך בהתראות.' : 'This browser does not support notifications.'
                      : he ? 'אפשר לקבל התראה גם כשהלשונית ברקע.' : 'You can also get a notification when the tab is in the background.'}
              </span>
              {perm === 'default' && (
                <button type="button" className="mini-btn" onClick={askPermission}><Bell size={13} /> {he ? 'הפעלת התראות דפדפן' : 'Turn on browser notifications'}</button>
              )}
              {perm === 'denied' && <BellOff size={16} aria-hidden="true" />}
              <button type="button" className="mini-btn" onClick={onCheckNow} disabled={checking || state.rules.length === 0}>
                <RefreshCw size={13} className={checking ? 'spin' : ''} /> {he ? 'בדיקה עכשיו' : 'Check now'}
              </button>
            </div>
            <p className="sc-note">
              {he
                ? `הבדיקה רצה כל 5 דקות, רק כשהאתר פתוח באחת הלשוניות. המחירים מ-Yahoo Finance ועשויים להתעכב עד 20 דקות.${state.lastCheck ? ` בדיקה אחרונה: ${fmtWhen(state.lastCheck, lang)}.` : ''}`
                : `Checks run every 5 minutes, only while the site is open in a tab. Prices come from Yahoo Finance and may be up to 20 minutes late.${state.lastCheck ? ` Last check: ${fmtWhen(state.lastCheck, lang)}.` : ''}`}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function QuickAdd({ kind, market, threshold, label }: { kind: RuleKind; market?: 'us' | 'il'; threshold: number; label: string }) {
  const exists = useAlerts().rules.some(r => r.kind === kind && r.market === market);
  return (
    <button type="button" className="mini-btn" disabled={exists} onClick={() => addRule({ kind, market, threshold })}>
      {exists ? <Check size={13} /> : <Plus size={13} />} {label}
    </button>
  );
}

/** Alert options for one security, opened from its card. */
function SecurityForm({ lang, p }: { lang: Lang; p: AlertPrefill }) {
  const he = lang === 'he';
  const short = p.symbol.replace('.TA', '');
  const [above, setAbove] = useState(p.price ? String(Math.round(p.price * 1.1 * 100) / 100) : '');
  const [below, setBelow] = useState(p.price ? String(Math.round(p.price * 0.9 * 100) / 100) : '');
  const [move, setMove] = useState('5');
  const [added, setAdded] = useState<string[]>([]);
  const base = { symbol: p.symbol, name: p.name, currency: p.currency };
  const add = (kind: RuleKind, threshold: number, label: string) => {
    if (!(threshold > 0)) return;
    addRule({ ...base, kind, threshold });
    setAdded(a => [...a, label]);
  };

  return (
    <section className="sc-section alert-form">
      <h3 className="sc-title">{he ? `התראה על ${short}` : `Alert for ${p.symbol}`}</h3>
      {p.price !== null && <p className="sc-note">{he ? 'מחיר אחרון: ' : 'Last price: '}{fmtPrice(p.price, p.currency, lang)}</p>}
      <div className="alert-row">
        <label>{he ? 'כשהמחיר עולה מעל' : 'When the price rises above'}
          <input type="number" min={0} step="any" value={above} onChange={e => setAbove(e.target.value)} />
        </label>
        <button type="button" className="mini-btn" onClick={() => add('price_above', Number(above), he ? `מעל ${above}` : `above ${above}`)}>{he ? 'הוספה' : 'Add'}</button>
      </div>
      <div className="alert-row">
        <label>{he ? 'כשהמחיר יורד מתחת ל-' : 'When the price falls below'}
          <input type="number" min={0} step="any" value={below} onChange={e => setBelow(e.target.value)} />
        </label>
        <button type="button" className="mini-btn" onClick={() => add('price_below', Number(below), he ? `מתחת ל-${below}` : `below ${below}`)}>{he ? 'הוספה' : 'Add'}</button>
      </div>
      <div className="alert-row">
        <label>{he ? 'כשהמחיר זז ביום אחד ביותר מ-(%)' : 'When it moves more than (%) in a day'}
          <input type="number" min={1} max={50} step={0.5} value={move} onChange={e => setMove(e.target.value)} />
        </label>
        <button type="button" className="mini-btn" onClick={() => add('daily_move', Number(move), he ? `תנועה של ${move}%` : `${move}% move`)}>{he ? 'הוספה' : 'Add'}</button>
      </div>
      {p.type === 'EQUITY' && (
        <div className="alert-row">
          <span>{he ? 'שבוע לפני הדוח הרבעוני הבא' : 'A week before the next quarterly report'}</span>
          <button type="button" className="mini-btn" onClick={() => add('earnings_soon', 7, he ? 'דוח רבעוני' : 'report')}>{he ? 'הוספה' : 'Add'}</button>
        </div>
      )}
      {added.length > 0 && <p className="alert-added" role="status">{he ? 'נוספו: ' : 'Added: '}{added.join(', ')}</p>}
      <p className="sc-note">
        {he
          ? 'התראה על מחיר נשלחת פעם אחת ואז כבה. היא מספרת מה קרה, ולא אומרת אם לקנות או למכור.'
          : 'A price alert fires once and then switches off. It tells you what happened, not whether to buy or sell.'}
      </p>
    </section>
  );
}
