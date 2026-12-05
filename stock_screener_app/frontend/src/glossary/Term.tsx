import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen } from 'lucide-react';
import { useGlossary } from './context';
import { termsById } from './terms';

const POPOVER_WIDTH = 300;
const GAP = 8;
const HOVER_OPEN_MS = 200;
const HOVER_CLOSE_MS = 150;

interface Props {
  id: string;
  children?: ReactNode;
}

/**
 * Inline glossary term: dotted underline, popover with a short definition on
 * hover (mouse), tap or Enter. The popover links to the full glossary panel.
 */
export default function Term({ id, children }: Props) {
  const term = termsById[id];
  const { lang, openPanel, activeKey, setActiveKey } = useGlossary();
  const key = useId();
  const popId = `${key}-pop`;
  const open = activeKey === key;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const focusOnOpen = useRef(false);
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean } | null>(null);

  const clearTimer = () => window.clearTimeout(timer.current);
  const show = useCallback(() => setActiveKey(key), [key, setActiveKey]);
  // Functional update: a delayed close from this term must not close another term's popover.
  const hide = useCallback(() => setActiveKey(k => (k === key ? null : k)), [key, setActiveKey]);

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(POPOVER_WIDTH, vw - 16);
    const popH = popRef.current?.offsetHeight ?? 160;
    const above = r.bottom + GAP + popH > vh && r.top - GAP - popH > 0;
    const top = above ? r.top - GAP - popH : r.bottom + GAP;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - width / 2, vw - width - 8));
    setPos({ top, left, above });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    // Second pass once the popover has its real height.
    const raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    if (focusOnOpen.current) {
      popRef.current?.focus();
      focusOnOpen.current = false;
    }
    const onScroll = () => place();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !popRef.current?.contains(t)) hide();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        hide();
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, place, hide]);

  useEffect(() => clearTimer, []);

  if (!term) return <>{children}</>;

  const onPointerEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    clearTimer();
    timer.current = window.setTimeout(show, open ? 0 : HOVER_OPEN_MS);
  };
  const onPointerLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    clearTimer();
    timer.current = window.setTimeout(hide, HOVER_CLOSE_MS);
  };

  const label = children ?? term.name[lang];
  const showEn = lang === 'he' && term.en && term.en !== term.name.he;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`gl-term ${open ? 'open' : ''}`}
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        aria-haspopup="dialog"
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        onClick={e => {
          // Terms sit inside clickable cards; do not trigger them.
          e.stopPropagation();
          e.preventDefault();
          clearTimer();
          if (open) {
            hide();
          } else {
            focusOnOpen.current = e.detail === 0; // keyboard activation
            show();
          }
        }}
      >
        {label}
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            id={popId}
            role="dialog"
            aria-label={term.name[lang]}
            tabIndex={-1}
            dir={lang === 'he' ? 'rtl' : 'ltr'}
            className={`gl-pop ${pos?.above ? 'above' : 'below'}`}
            style={{
              top: pos?.top ?? -9999,
              left: pos?.left ?? -9999,
              width: Math.min(POPOVER_WIDTH, window.innerWidth - 16),
            }}
            onPointerEnter={e => e.pointerType === 'mouse' && clearTimer()}
            onPointerLeave={onPointerLeave}
            onClick={e => e.stopPropagation()}
          >
            <div className="gl-pop-head">
              <strong>{term.name[lang]}</strong>
              {showEn && <span className="gl-pop-en" dir="ltr">{term.en}</span>}
            </div>
            <p className="gl-pop-text">{term.short[lang]}</p>
            {term.example && (
              <p className="gl-pop-example">
                <span>{lang === 'he' ? 'לדוגמה: ' : 'Example: '}</span>
                {term.example[lang]}
              </p>
            )}
            <button type="button" className="gl-pop-more" onClick={() => openPanel(term.id)}>
              <BookOpen size={14} aria-hidden="true" />
              {lang === 'he' ? 'פתיחה במילון המושגים' : 'Open in glossary'}
            </button>
          </div>,
          document.body
        )}
    </>
  );
}
