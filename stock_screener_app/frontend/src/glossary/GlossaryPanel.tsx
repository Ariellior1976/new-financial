import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, Search, X } from 'lucide-react';
import { type Category, type Lang, categoryLabels, terms, termsById } from './terms';

interface Props {
  lang: Lang;
  initialTermId?: string;
  onClose: () => void;
}

const ui = {
  he: {
    title: 'מילון מושגים',
    subtitle: 'כל המונחים באתר, במילים פשוטות',
    search: 'חיפוש מושג, למשל ROE או דמי ניהול',
    all: 'הכול',
    example: 'לדוגמה',
    related: 'מושגים קשורים',
    empty: 'לא נמצא מושג כזה. אפשר לנסות מילה אחרת, בעברית או באנגלית.',
    count: (n: number) => `${n} מושגים`,
    close: 'סגירה',
  },
  en: {
    title: 'Glossary',
    subtitle: 'Every term on the site, in plain words',
    search: 'Search a term, e.g. ROE or fees',
    all: 'All',
    example: 'Example',
    related: 'Related terms',
    empty: 'No matching term. Try another word, in English or Hebrew.',
    count: (n: number) => `${n} terms`,
    close: 'Close',
  },
};

const categories = Object.keys(categoryLabels) as Category[];

const norm = (s: string) => s.toLowerCase().replace(/["״׳'\-–\s]/g, '');

export default function GlossaryPanel({ lang, initialTermId, onClose }: Props) {
  const t = ui[lang];
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [expanded, setExpanded] = useState<string | null>(initialTermId ?? null);
  const [highlight, setHighlight] = useState<string | null>(initialTermId ?? null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = norm(query);
    // rank 0: name or alias match, 1: match only in the definition, -1: no match
    const rank = (term: (typeof terms)[number]) => {
      if (!q) return 0;
      const names = [term.name.he, term.name.en, term.en ?? '', ...term.aliases].map(norm);
      if (names.some(h => h.includes(q))) return 0;
      return norm(term.short[lang]).includes(q) ? 1 : -1;
    };
    return terms
      .filter(term => category === 'all' || term.category === category)
      .map(term => ({ term, r: rank(term) }))
      .filter(x => x.r >= 0)
      .sort((x, y) => x.r - y.r)
      .map(x => x.term);
  }, [query, category, lang]);

  const jumpTo = (id: string) => {
    setQuery('');
    setCategory('all');
    setExpanded(id);
    setHighlight(id);
  };

  // Scroll to the highlighted term (on open from a popover, or via a related-term link).
  useEffect(() => {
    if (!highlight) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-term="${highlight}"]`);
    el?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el?.querySelector<HTMLButtonElement>('.gl-item-head')?.focus({ preventScroll: true });
    const done = window.setTimeout(() => setHighlight(null), 1800);
    return () => window.clearTimeout(done);
  }, [highlight]);

  useEffect(() => {
    if (!initialTermId) searchRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Capture phase + stop: do not also close a dialog underneath (e.g. onboarding).
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div className="gl-overlay" onClick={onClose} dir={lang === 'he' ? 'rtl' : 'ltr'}>
      <aside
        className="gl-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gl-title"
        onClick={e => e.stopPropagation()}
      >
        <header className="gl-header">
          <div className="gl-header-row">
            <div>
              <h2 id="gl-title" className="gl-title">
                <BookOpen size={20} aria-hidden="true" /> {t.title}
              </h2>
              <p className="gl-subtitle">{t.subtitle}</p>
            </div>
            <button type="button" className="gl-close" onClick={onClose} aria-label={t.close}>
              <X size={20} />
            </button>
          </div>
          <label className="gl-search">
            <Search size={16} aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t.search}
              aria-label={t.search}
            />
          </label>
          <div className="gl-chips" role="group" aria-label={t.title}>
            {(['all', ...categories] as const).map(c => (
              <button
                key={c}
                type="button"
                className={`gl-chip ${category === c ? 'active' : ''}`}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c === 'all' ? t.all : categoryLabels[c][lang]}
              </button>
            ))}
          </div>
          <p className="gl-count" aria-live="polite">
            {t.count(filtered.length)}
          </p>
        </header>

        <div className="gl-list" ref={listRef}>
          {filtered.length === 0 && <p className="gl-empty">{t.empty}</p>}
          {(query ? (['search'] as const) : categories).map(cat => {
            const items = cat === 'search' ? filtered : filtered.filter(x => x.category === cat);
            if (items.length === 0) return null;
            return (
              <section key={cat} className="gl-group">
                {cat !== 'search' && <h3 className="gl-group-title">{categoryLabels[cat][lang]}</h3>}
                {items.map(term => {
                  const isOpen = expanded === term.id || !!query;
                  const showEn = lang === 'he' && term.en && term.en !== term.name.he;
                  return (
                    <div
                      key={term.id}
                      data-term={term.id}
                      className={`gl-item ${isOpen ? 'open' : ''} ${highlight === term.id ? 'flash' : ''}`}
                    >
                      <button
                        type="button"
                        className="gl-item-head"
                        aria-expanded={isOpen}
                        onClick={() => setExpanded(expanded === term.id ? null : term.id)}
                      >
                        <span className="gl-item-name">{term.name[lang]}</span>
                        {showEn && (
                          <span className="gl-item-en" dir="ltr">
                            {term.en}
                          </span>
                        )}
                        <ChevronDown size={16} className="gl-chev" aria-hidden="true" />
                      </button>
                      <p className="gl-item-short">{term.short[lang]}</p>
                      {isOpen && (
                        <div className="gl-item-more">
                          {term.example && (
                            <p className="gl-item-example">
                              <strong>{t.example}: </strong>
                              {term.example[lang]}
                            </p>
                          )}
                          {term.related && term.related.length > 0 && (
                            <div className="gl-related">
                              <span>{t.related}:</span>
                              {term.related
                                .filter(r => termsById[r])
                                .map(r => (
                                  <button key={r} type="button" className="gl-related-btn" onClick={() => jumpTo(r)}>
                                    {termsById[r].name[lang]}
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
