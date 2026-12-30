/**
 * Death recap: what struck a hero in the last seconds before they fell, so the death screen can say more than
 * "Killed by X" (a champion's dodgeable ring, a poison cloud, a second monster from behind). The server keeps a
 * short log per hero and sends the summary with "died"; nothing here changes combat.
 */
import type { Element } from "./elements";

export const RECAP = {
  /** blows older than this when the hero falls are left out */
  windowMs: 8000,
  /** blows kept per hero (older ones drop off) */
  keep: 24,
  /** sources shown on the death screen (the rest are summed into the total) */
  show: 4,
};

/** One blow a hero took. */
export interface RecapHit { by: string; dmg: number; at: number; el?: Element; dot?: boolean }

/** One line of the death screen: everything a source did in the window. */
export interface RecapLine { by: string; dmg: number; hits: number; el?: Element; dot?: boolean }

/** What "died" carries: the biggest sources first, and the damage taken in the window. */
export interface Recap { lines: RecapLine[]; total: number; secs: number }

/** Adds a blow to a hero's log (whole points: regen and shields leave fractions), keeping at most RECAP.keep. */
export function noteHit(log: RecapHit[], hit: RecapHit): void {
  const dmg = Math.round(hit.dmg);
  if (dmg <= 0) return;
  log.push({ ...hit, dmg });
  if (log.length > RECAP.keep) log.splice(0, log.length - RECAP.keep);
}

/** Sums the blows of the last RECAP.windowMs by source, biggest first (ties: the latest blow first). */
export function recapOf(log: readonly RecapHit[], now: number): Recap {
  const recent = log.filter((h) => now - h.at <= RECAP.windowMs && h.dmg > 0);
  const by = new Map<string, RecapLine & { last: number }>();
  for (const h of recent) {
    const l = by.get(h.by) ?? { by: h.by, dmg: 0, hits: 0, last: 0 };
    l.dmg += h.dmg; l.last = h.at;
    if (h.dot) l.dot = true; else l.hits++;
    if (h.el) l.el = h.el; // the source's latest element
    by.set(h.by, l);
  }
  const lines = [...by.values()].sort((a, b) => b.dmg - a.dmg || b.last - a.last).slice(0, RECAP.show)
    .map(({ last: _last, ...l }) => l);
  const total = recent.reduce((s, h) => s + h.dmg, 0);
  const secs = recent.length ? Math.max(1, Math.ceil((now - recent[0].at) / 1000)) : 0;
  return { lines, total, secs };
}
