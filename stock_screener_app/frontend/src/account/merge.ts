// Three-way merge of the state shared by all devices of an account (alert rules and virtual portfolio).
// "base" is what this device last saw on the server, "local" is this device now, "server" is the
// account now. A change made on only one side is kept; for the rare case where both sides changed
// the portfolio differently, the newer one is kept and the other is returned as `lost`.

import type { Rule } from '../alerts/store';
import { lessons } from '../learn/lessons';
import type { Progress } from '../learn/progress';
import type { Portfolio, Snapshot } from '../portfolio/store';

export interface Shared {
  rules: Rule[];
  portfolio: Portfolio | null;
  /** Missing on the server until some device sends it. */
  learning?: Progress;
}

/** Stable text for comparing: sorted keys, null and undefined treated alike (the server drops them). */
export function canon(v: unknown): string {
  return JSON.stringify(v, (_k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== null && x[k] !== undefined).map(k => [k, x[k]]))
      : x,
  );
}
export const same = (a: unknown, b: unknown) => canon(a ?? null) === canon(b ?? null);

export function mergeRules(base: Rule[] | null, local: Rule[], server: Rule[]): Rule[] {
  const b = new Map((base ?? []).map(r => [r.id, r]));
  const l = new Map(local.map(r => [r.id, r]));
  const out: Rule[] = [];
  for (const s of server) {
    const loc = l.get(s.id);
    const was = b.get(s.id);
    if (!loc) {
      // Missing here: deleted on this device if it was in the base, otherwise new on another device.
      if (!was) out.push(s);
      continue;
    }
    if (same(loc, s) || (was && same(loc, was))) out.push(s);
    else if (was && same(s, was)) out.push(loc);
    else
      out.push({
        ...loc,
        firedKeys: [...new Set([...s.firedKeys, ...loc.firedKeys])].slice(-50),
        rearm: Math.max(s.rearm ?? 0, loc.rearm ?? 0) || undefined,
      });
  }
  const onServer = new Set(server.map(r => r.id));
  for (const loc of local) {
    // Only here: new on this device, unless it was in the base (then another device deleted it).
    if (!onServer.has(loc.id) && !b.has(loc.id)) out.push(loc);
  }
  return out;
}

const ids = (p: Portfolio | null) => (p ? p.trades.map(t => t.id) : []);
const startsWith = (a: string[], prefix: string[]) => prefix.every((x, i) => a[i] === x);
const lastAt = (p: Portfolio) => p.trades.at(-1)?.at ?? p.createdAt;

function unionSnapshots(a: Snapshot[], b: Snapshot[]): Snapshot[] {
  const byDate = new Map<string, Snapshot>();
  for (const s of [...a, ...b]) byDate.set(s.date, s);
  return [...byDate.values()].sort((x, y) => x.date.localeCompare(y.date));
}

export function mergePortfolio(
  base: Portfolio | null | undefined,
  local: Portfolio | null,
  server: Portfolio | null,
): { portfolio: Portfolio | null; lost: Portfolio | null } {
  const hasBase = base !== undefined;
  if (same(local, server)) return { portfolio: server, lost: null };
  if (hasBase && same(server, base)) return { portfolio: local, lost: null };
  if (hasBase && same(local, base)) return { portfolio: server, lost: null };
  if (!local || !local.trades.length) return { portfolio: server ?? local, lost: null };
  if (!server || !server.trades.length) return { portfolio: local, lost: null };

  if (local.createdAt === server.createdAt) {
    const bt = ids(base ?? null), lt = ids(local), st = ids(server);
    const snapshots = unionSnapshots(server.snapshots, local.snapshots);
    const commission = base && !same(local.commission, base.commission) ? local.commission : server.commission;
    if (same(lt, st)) return { portfolio: { ...server, commission, snapshots }, lost: null };
    if (startsWith(lt, st) && (!hasBase || same(st, bt))) return { portfolio: { ...local, snapshots }, lost: null };
    if (startsWith(st, lt) && (!hasBase || same(lt, bt))) return { portfolio: { ...server, commission, snapshots }, lost: null };
  }
  // Both sides traded differently. Without a base (a device joining an account) the account's copy wins.
  if (!hasBase || lastAt(server) >= lastAt(local)) return { portfolio: server, lost: local };
  return { portfolio: local, lost: server };
}

/**
 * Quiz answers per lesson. A lesson reset on one side (gone from it, unchanged on the other) stays
 * reset; when both sides answered differently, a right answer beats a wrong one and any answer
 * beats an empty one, so a lesson finished on either device stays finished.
 */
export function mergeLearning(base: Progress | null | undefined, local: Progress, server: Progress | undefined): Progress {
  if (!server) return local;
  const b = base?.answers ?? {};
  const l = local.answers;
  const s = server.answers;
  const out: Progress['answers'] = {};
  for (const id of new Set([...Object.keys(l), ...Object.keys(s)])) {
    const lo = l[id], so = s[id], ba = b[id];
    if (!lo) {
      if (!(ba && same(so, ba))) out[id] = so; // reset here, unless the server changed it since
      continue;
    }
    if (!so) {
      if (!(ba && same(lo, ba))) out[id] = lo; // reset on another device, unless changed here since
      continue;
    }
    if (same(lo, so) || (ba && same(lo, ba))) out[id] = so;
    else if (ba && same(so, ba)) out[id] = lo;
    else {
      const quiz = lessons.find(x => x.id === id)?.quiz ?? [];
      const n = Math.max(lo.length, so.length);
      out[id] = Array.from({ length: n }, (_, i) => {
        const right = quiz[i]?.correct;
        if (lo[i] === right) return lo[i];
        if (so[i] === right) return so[i];
        return lo[i] ?? so[i] ?? null;
      });
    }
  }
  return { answers: out };
}

export function merge(base: Shared | null, local: Shared, server: Shared): { next: Shared; lost: Portfolio | null } {
  const rules = mergeRules(base ? base.rules : null, local.rules, server.rules);
  const { portfolio, lost } = mergePortfolio(base ? base.portfolio : undefined, local.portfolio, server.portfolio);
  const learning = mergeLearning(base?.learning, local.learning ?? { answers: {} }, server.learning);
  return { next: { rules, portfolio, learning }, lost };
}
