import type { Lang, TrendCode } from './types';

export const noData = (lang: Lang) => (lang === 'he' ? 'אין נתון' : 'No data');

/** "+12.3%" / "-4.0%" / "אין נתון". Values are already in percent. */
export function fmtPct(v: number | null | undefined, lang: Lang, digits = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return noData(lang);
  const r = Number(v.toFixed(digits));
  if (r === 0) return `${(0).toFixed(digits)}%`; // avoid "-0.00%"
  return `${r > 0 ? '+' : ''}${r.toFixed(digits)}%`;
}

export function fmtNum(v: number, lang: Lang, digits = 2): string {
  return v.toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtPrice(v: number | null | undefined, currency: string | null | undefined, lang: Lang): string {
  if (v === null || v === undefined) return noData(lang);
  if (!currency) return fmtNum(v, lang);
  try {
    return v.toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 2 });
  } catch {
    return `${fmtNum(v, lang)} ${currency}`;
  }
}

/** CSS class for a signed value. */
export const tone = (v: number | null | undefined) => (v === null || v === undefined ? '' : v >= 0 ? 'up' : 'down');

export function fmtTime(iso: string | undefined, lang: Lang): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(lang === 'he' ? 'he-IL' : 'en-US', { hour: '2-digit', minute: '2-digit' });
}

export function fmtDate(isoDate: string | undefined, lang: Lang): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'numeric', year: 'numeric' });
}

export const trendLabels: Record<TrendCode, Record<Lang, string>> = {
  uptrend_volume: { he: 'מגמת עלייה, מחזור מסחר גבוה מהרגיל', en: 'Uptrend, unusually high volume' },
  uptrend_strong: { he: 'מגמת עלייה, חזקה מהמדד', en: 'Uptrend, beating its index' },
  uptrend_weak: { he: 'מגמת עלייה, חלשה מהמדד', en: 'Uptrend, lagging its index' },
  no_uptrend: { he: 'ללא מגמת עלייה ברורה', en: 'No clear uptrend' },
  insufficient: { he: 'אין מספיק היסטוריה', en: 'Not enough history' },
};

export const vixLabels: Record<'calm' | 'elevated' | 'stressed', Record<Lang, string>> = {
  calm: { he: 'רגוע', en: 'Calm' },
  elevated: { he: 'ערני', en: 'Elevated' },
  stressed: { he: 'לחוץ', en: 'Stressed' },
};
