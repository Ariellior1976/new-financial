import { useEffect, useId, useRef, useState } from 'react';
import axios from 'axios';
import { Search } from 'lucide-react';
import type { Lang, SearchHit } from './types';

interface Props {
  lang: Lang;
  onSelect: (symbol: string) => void;
}

const TICKER_RE = /^[A-Za-z0-9^.\-=]{1,15}$/;

/** Search box with suggestions from Yahoo Finance (US and Tel Aviv listings). */
export default function SecuritySearch({ lang, onSelect }: Props) {
  const he = lang === 'he';
  const listId = useId();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setStatus('loading');
      axios
        .get('/api/search', { params: { q: term } })
        .then(res => {
          if (cancelled) return;
          setHits(Array.isArray(res.data) ? (res.data as SearchHit[]) : []);
          setActive(-1);
          setStatus('done');
        })
        .catch(() => {
          if (cancelled) return;
          setHits([]);
          setStatus('error');
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [q]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const choose = (symbol: string) => {
    setOpen(false);
    setQ('');
    setHits([]);
    setStatus('idle');
    onSelect(symbol.toUpperCase());
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive(a => Math.min(hits.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(a => Math.max(-1, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0 && hits[active]) choose(hits[active].symbol);
      else if (hits.length > 0) choose(hits[0].symbol);
      else if (TICKER_RE.test(q.trim())) choose(q.trim());
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    }
  };

  const showList = open && q.trim().length >= 2 && status !== 'idle';

  return (
    <div className="security-search" ref={boxRef}>
      <Search size={16} className="security-search-icon" aria-hidden="true" />
      <input
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={he ? 'חיפוש מניה או קרן' : 'Search for a stock or fund'}
        placeholder={he ? 'חיפוש מניה או קרן סל: שם או סימול (למשל טבע, SPY)' : 'Search a stock or ETF by name or symbol (e.g. Apple, SPY)'}
        value={q}
        onChange={e => {
          setQ(e.target.value);
          setOpen(true);
          if (e.target.value.trim().length < 2) setStatus('idle');
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul className="security-search-list" id={listId} role="listbox">
          {status === 'loading' && hits.length === 0 && <li className="search-msg">{he ? 'מחפש...' : 'Searching...'}</li>}
          {status === 'error' && <li className="search-msg">{he ? 'החיפוש לא זמין כרגע.' : 'Search is unavailable right now.'}</li>}
          {status === 'done' && hits.length === 0 && (
            <li className="search-msg">
              {he ? 'לא נמצאו תוצאות. אפשר לחפש בעברית חברות גדולות בתל אביב, ואת כל השאר בשם האנגלי או בסימול (למשל Apple, SPY).' : 'No results.'}
            </li>
          )}
          {hits.map((h, i) => (
            <li
              key={h.symbol}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`search-hit ${i === active ? 'active' : ''}`}
              onMouseDown={e => {
                e.preventDefault();
                choose(h.symbol);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="search-sym" dir="ltr">{h.symbol}</span>
              <span className="search-name" dir="ltr">{h.name}</span>
              <span className="search-tag">
                {h.type === 'ETF' ? (he ? 'קרן סל' : 'ETF') : h.type === 'INDEX' ? (he ? 'מדד' : 'Index') : he ? 'מניה' : 'Stock'}
                {' · '}
                {h.exchange === 'TASE' ? (he ? 'ת״א' : 'TASE') : 'US'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
