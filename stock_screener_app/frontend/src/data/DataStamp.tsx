import { fmtDate, fmtTime } from './format';
import type { Lang } from './types';

interface Props {
  lang: Lang;
  source?: string;
  fetchedAt?: string;
  /** Trading date of the last price (YYYY-MM-DD). */
  asOf?: string;
  note?: string;
  delayed?: boolean;
}

/** Small line under every block of numbers: where they came from and how fresh they are. */
export default function DataStamp({ lang, source, fetchedAt, asOf, note, delayed = true }: Props) {
  if (!source) return null;
  const he = lang === 'he';
  const parts = [`${he ? 'מקור' : 'Source'}: ${source}`];
  if (asOf) parts.push(`${he ? 'נכון ל-' : 'As of '}${fmtDate(asOf, lang)}`);
  if (fetchedAt) parts.push(`${he ? 'נשלף ב-' : 'Fetched '}${fmtTime(fetchedAt, lang)}`);
  if (delayed) parts.push(he ? 'ייתכן עיכוב של עד 20 דקות' : 'may be delayed up to 20 min');
  if (note) parts.push(note);
  return <p className="data-stamp">{parts.join(' · ')}</p>;
}
