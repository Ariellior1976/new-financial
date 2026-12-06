import { useEffect, useState } from 'react';
import axios from 'axios';
import { fmtDate } from './format';
import { isObj, type Lang } from './types';

interface About {
  about_he: string | null;
  about_en: string | null;
  form: string;
  filed: string;
  source_url: string;
}

/**
 * What a US company does, from the business section of its latest annual report at the SEC.
 * Loaded after the card opens, because fetching the report can take a few seconds the first time.
 * `yahooEn` is Yahoo's English description, shown when there is no Hebrew summary.
 */
export default function CompanyAbout({ ticker, lang, yahooEn }: { ticker: string; lang: Lang; yahooEn: string | null }) {
  const he = lang === 'he';
  const [about, setAbout] = useState<About | null>(null);
  const [state, setState] = useState<'loading' | 'done'>('loading');

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`/api/about/${encodeURIComponent(ticker)}`)
      .then(res => {
        if (cancelled) return;
        const d = res.data;
        if (isObj(d) && !d.unavailable && typeof d.filed === 'string') setAbout(d as unknown as About);
      })
      .catch(() => {})
      .finally(() => !cancelled && setState('done'));
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  const report = about && (
    <a href={about.source_url} target="_blank" rel="noopener noreferrer">{he ? 'הדוח השנתי' : 'annual report'}</a>
  );
  const filed = about ? fmtDate(about.filed, lang) : '';

  if (about?.about_he) {
    return (
      <>
        <p className="about-he">{about.about_he}</p>
        <p className="sc-note">
          {he ? <>סיכום שכתב ה-AI של האתר, רק לפי {report} שהחברה הגישה לרשות ניירות ערך האמריקאית (SEC) ב-{filed}.</>
              : <>Written by the site's AI only from the {report} the company filed with the US SEC on {filed}.</>}
        </p>
        {!he && yahooEn && <p className="about-en" dir="ltr" lang="en">{yahooEn}</p>}
      </>
    );
  }

  const en = yahooEn ?? about?.about_en ?? null;
  return (
    <>
      {en && <p className="about-en" dir="ltr" lang="en">{en}</p>}
      {en && he && (
        <p className="sc-note">
          {yahooEn ? 'התיאור באנגלית, כפי שהחברה מסרה ל-Yahoo Finance.' : <>התיאור באנגלית, מתוך {report} שהחברה הגישה ל-SEC ב-{filed}.</>}
        </p>
      )}
      {!en && state === 'loading' && <p className="sc-note">{he ? 'טוען את התיאור מהדוח השנתי של החברה...' : 'Loading the description from the annual report...'}</p>}
    </>
  );
}
