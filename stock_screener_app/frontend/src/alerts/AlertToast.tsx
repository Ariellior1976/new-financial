import { useEffect } from 'react';
import { Bell, X } from 'lucide-react';
import type { Lang } from '../data/types';
import type { Fired } from './store';

/** Small notice in the corner when a check fires alerts. */
export default function AlertToast({ items, lang, onOpen, onDismiss }: { items: Fired[]; lang: Lang; onOpen: () => void; onDismiss: () => void }) {
  useEffect(() => {
    if (!items.length) return;
    const t = window.setTimeout(onDismiss, 20000);
    return () => window.clearTimeout(t);
  }, [items, onDismiss]);

  return (
    <div className="alert-toast-region" aria-live="polite">
      {items.length > 0 && (
        <div className="alert-toast" role="status">
          <Bell size={18} aria-hidden="true" />
          <button type="button" className="alert-toast-body" onClick={onOpen}>
            <strong>{items[0].title[lang]}</strong>
            {items.length > 1 && <span>{lang === 'he' ? `ועוד ${items.length - 1} התראות` : `and ${items.length - 1} more`}</span>}
          </button>
          <button type="button" className="icon-btn" onClick={onDismiss} aria-label={lang === 'he' ? 'סגירה' : 'Dismiss'}><X size={16} /></button>
        </div>
      )}
    </div>
  );
}
