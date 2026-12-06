// Arithmetic for the real-money guide. Plain functions so they can be checked without a browser.

/**
 * Value after `years` of investing `initial` once and `monthly` at the start of every month,
 * at an annual return of `grossPct` minus an annual fee of `feePct` (both in percent).
 * The fee is taken from the return, so it compounds the same way the return does.
 */
export function futureValue(initial: number, monthly: number, years: number, grossPct: number, feePct: number): number[] {
  const r = Math.pow(1 + (grossPct - feePct) / 100, 1 / 12) - 1;
  const out = [initial];
  let v = initial;
  for (let m = 1; m <= years * 12; m++) {
    v = (v + monthly) * (1 + r);
    if (m % 12 === 0) out.push(v);
  }
  return out;
}

export interface FeeRow { year: number; deposited: number; low: number; high: number }

export function feeTable(initial: number, monthly: number, years: number, grossPct: number, lowFee: number, highFee: number): FeeRow[] {
  const a = futureValue(initial, monthly, years, grossPct, lowFee);
  const b = futureValue(initial, monthly, years, grossPct, highFee);
  return a.map((low, year) => ({ year, deposited: initial + monthly * 12 * year, low, high: b[year] }));
}

/** Share of a purchase that goes to a commission with a minimum. */
export function commissionShare(amount: number, pct: number, minILS: number): { fee: number; share: number } {
  const fee = Math.max(minILS, (amount * pct) / 100);
  return { fee, share: amount > 0 ? (fee / amount) * 100 : 0 };
}

/**
 * Israeli capital gains tax on a security bought and sold in dollars, worked in shekels the
 * simple way: cost in ₪ at the buy rate, proceeds in ₪ at the sell rate, 25% of the gain.
 * The law has other rules for some cases (inflation, choosing to compute in the foreign
 * currency); the guide says so next to the result.
 */
export function usdTax(buyUSD: number, buyRate: number, sellUSD: number, sellRate: number, ratePct = 25) {
  const costILS = buyUSD * buyRate;
  const proceedsILS = sellUSD * sellRate;
  const gainILS = proceedsILS - costILS;
  const gainUSD = sellUSD - buyUSD;
  return { costILS, proceedsILS, gainILS, gainUSD, taxILS: Math.max(0, gainILS) * ratePct / 100 };
}
