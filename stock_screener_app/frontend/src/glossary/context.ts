import { createContext, useContext, type Dispatch, type SetStateAction } from 'react';
import type { Lang } from './terms';

export interface GlossaryContextValue {
  lang: Lang;
  /** Open the glossary panel, optionally scrolled to a term. */
  openPanel: (termId?: string) => void;
  /** Only one term popover is open at a time; this holds its instance key. */
  activeKey: string | null;
  setActiveKey: Dispatch<SetStateAction<string | null>>;
}

export const GlossaryContext = createContext<GlossaryContextValue | null>(null);

export function useGlossary(): GlossaryContextValue {
  const ctx = useContext(GlossaryContext);
  if (!ctx) throw new Error('useGlossary must be used inside <GlossaryProvider>');
  return ctx;
}
