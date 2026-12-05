import { useEffect, useRef, useState } from 'react';
import { useEscapeClose } from './useEscapeClose';
import axios from 'axios';
import { Activity, X } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import DataStamp from './DataStamp';
import { fmtPct, fmtPrice } from './format';
import { isObj, type Lang, type PriceHistory } from './types';
import AutoTerms from '../glossary/AutoTerms';

const abs0 = (v: number | null) => `${Math.abs(v ?? 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}%`;

interface Props {
  ticker: string;
  lang: Lang;
  onClose: () => void;
}

/** Real price history with the benchmark index rescaled to the same starting amount. */
export default function PriceChartModal({ ticker, lang, onClose }: Props) {
  const he = lang === 'he';
  const [data, setData] = useState<PriceHistory | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const overlayRef = useRef<HTMLDivElement>(null);
  useEscapeClose(overlayRef, onClose);

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`/api/chart/${encodeURIComponent(ticker)}`)
      .then(res => {
        if (cancelled) return;
        const d = res.data;
        if (isObj(d) && Array.isArray(d.points) && d.points.length > 1 && !d.unavailable) {
          setData(d as unknown as PriceHistory);
          setState('ok');
        } else setState('error');
      })
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  const years = data ? Math.max(1, Math.round(data.points.length / 12)) : null;
  const benchName = data ? data.benchmark[lang] : '';
  const priceName = he ? 'המניה' : 'Stock';
  const indexName = he ? `${benchName} (אותו סכום)` : `${benchName} (same amount)`;

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={ticker}>
        <div className="modal-header">
          <h2>
            {ticker} · {he ? 'היסטוריית מחיר' : 'Price history'}
            {years ? ` (${years} ${he ? 'שנים' : 'years'})` : ''}
          </h2>
          <button className="close-btn" onClick={onClose} aria-label={he ? 'סגירה' : 'Close'}>
            <X size={24} />
          </button>
        </div>
        <div className="modal-body">
          {state === 'loading' && (
            <div className="chart-loading">
              <Activity size={48} className="spinner" />
            </div>
          )}
          {state === 'error' && (
            <p className="empty-note">
              {he
                ? 'לא הצלחנו לקבל היסטוריית מחירים מ-Yahoo Finance כרגע. אפשר לנסות שוב בעוד כמה דקות.'
                : 'Could not get price history from Yahoo Finance right now. Try again in a few minutes.'}
            </p>
          )}
          {state === 'ok' && data && (
            <>
              <p className="chart-summary">
                <AutoTerms
                  text={
                    he
                      ? `מאז ${data.start} המניה ${(data.stock_return_pct ?? 0) >= 0 ? 'עלתה' : 'ירדה'} ב-${abs0(data.stock_return_pct)}` +
                        (data.benchmark_return_pct !== null
                          ? `, ומדד ${benchName} ${data.benchmark_return_pct >= 0 ? 'עלה' : 'ירד'} ב-${abs0(data.benchmark_return_pct)} באותה תקופה.`
                          : '.') +
                        ' הקו האפור מראה מה היה קורה לאותו סכום אילו הושקע במדד.'
                      : `Since ${data.start} the stock is ${fmtPct(data.stock_return_pct, lang, 0)}` +
                        (data.benchmark_return_pct !== null ? `, and the ${benchName} is ${fmtPct(data.benchmark_return_pct, lang, 0)} over the same period.` : '.') +
                        ' The grey line shows the same amount invested in the index.'
                  }
                />
              </p>
              <div dir="ltr">
                <ResponsiveContainer width="100%" height={360}>
                  <LineChart data={data.points} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--panel-border)" />
                    <XAxis dataKey="date" stroke="var(--text-muted)" minTickGap={40} />
                    <YAxis stroke="var(--text-muted)" width={70} tickFormatter={v => Number(v).toLocaleString()} />
                    <Tooltip
                      contentStyle={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', borderRadius: 8 }}
                      formatter={(v, name) => [fmtPrice(Number(v), data.currency, lang), name]}
                    />
                    <Legend />
                    <Line name={priceName} type="monotone" dataKey="price" stroke="var(--accent)" strokeWidth={2.5} dot={false} />
                    <Line name={indexName} type="monotone" dataKey="index" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <DataStamp
                lang={lang}
                source={data.source}
                fetchedAt={data.fetched_at}
                delayed={false}
                note={he ? 'מחירי סגירה חודשיים, מותאמים לדיבידנדים ולפיצולים' : 'Monthly closes, adjusted for dividends and splits'}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
