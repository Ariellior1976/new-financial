import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { GlossaryContext } from './context';
import GlossaryPanel from './GlossaryPanel';
import type { Lang } from './terms';
import './glossary.css';

export default function GlossaryProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [panel, setPanel] = useState<{ open: boolean; termId?: string; nonce: number }>({ open: false, nonce: 0 });

  const openPanel = useCallback((termId?: string) => {
    setActiveKey(null);
    setPanel(p => ({ open: true, termId, nonce: p.nonce + 1 }));
  }, []);

  const value = useMemo(() => ({ lang, openPanel, activeKey, setActiveKey }), [lang, openPanel, activeKey]);

  return (
    <GlossaryContext.Provider value={value}>
      {children}
      {panel.open && (
        <GlossaryPanel
          key={panel.nonce}
          lang={lang}
          initialTermId={panel.termId}
          onClose={() => setPanel(p => ({ ...p, open: false }))}
        />
      )}
    </GlossaryContext.Provider>
  );
}
