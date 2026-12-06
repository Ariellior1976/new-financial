import { useMemo, type ReactNode } from 'react';
import Term from './Term';
import { terms } from './terms';

// One combined regex over every auto-linkable alias, longest first so that
// "תרחיש דובי" wins over "דובי" and "FCF Growth" over "FCF".
const aliasToId = new Map<string, string>();
for (const t of terms) {
  if (t.autoLink === false) continue;
  for (const a of t.aliases) aliasToId.set(normalize(a), t.id);
}

function normalize(s: string) {
  return s.toLowerCase().replace(/״/g, '"');
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const alternatives = [...new Set(terms.filter(t => t.autoLink !== false).flatMap(t => t.aliases))]
  .sort((a, b) => b.length - a.length)
  .map(a => escapeRe(a).replace(/"|״/g, '["״]'))
  .join('|');

const WORD = 'A-Za-z0-9\\u0590-\\u05FF';
// group 1: boundary, group 2: optional Hebrew prefix letters (+ hyphen), group 3: the term
const TERM_RE = new RegExp(`(^|[^${WORD}])([והבכלמש]{1,3}-?)?(${alternatives})(?![${WORD}])`, 'gi');

interface Props {
  text: string;
  /** Term ids not to link (e.g. the term already shown as a label nearby). */
  exclude?: string[];
}

/**
 * Renders plain text and turns the first occurrence of each known term into
 * a <Term> popover. Safe for any length of text; unknown words pass through.
 */
export default function AutoTerms({ text, exclude }: Props) {
  const nodes = useMemo(() => {
    if (!text) return [text];
    const out: ReactNode[] = [];
    const seen = new Set(exclude);
    let last = 0;
    for (const m of text.matchAll(TERM_RE)) {
      const id = aliasToId.get(normalize(m[3]));
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const start = m.index! + m[1].length + (m[2]?.length ?? 0);
      out.push(text.slice(last, start));
      out.push(
        <Term key={`${id}-${start}`} id={id}>
          {m[3]}
        </Term>
      );
      last = start + m[3].length;
    }
    out.push(text.slice(last));
    return out;
  }, [text, exclude]);

  return <>{nodes}</>;
}
