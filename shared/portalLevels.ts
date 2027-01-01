import { TILE } from "./constants";
import type { Portal } from "./portals";
import { levelsAt, zoneAt } from "./spawns";

/** How far from a stone (tiles) to look for the monsters that roam around it: towns and villages have none inside. */
export const PORTAL_LEVEL_REACH = 24;

const cache = new Map<string, [number, number] | null>();

/**
 * The monster levels met around a portal stone, for the travel list (so a hero can see where a trip leads before
 * taking it). The stone's own tile when it stands in a monster zone, otherwise the nearest ring of tiles that has one
 * (a town's stone shows the wilds just outside its walls); the band spans every zoned tile of that ring.
 * Undefined when nothing roams within PORTAL_LEVEL_REACH tiles. Cached: the map never changes.
 */
export function portalLevels(p: Portal): [number, number] | undefined {
  const hit = cache.get(p.id);
  if (hit !== undefined) return hit ?? undefined;
  const cx = Math.floor(p.x / TILE), cy = Math.floor(p.y / TILE);
  let out: [number, number] | null = null;
  for (let r = 0; r <= PORTAL_LEVEL_REACH && !out; r++) {
    let lo = Infinity, hi = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; // the ring's edge only
      const z = zoneAt(cx + dx, cy + dy);
      if (!z) continue;
      const [a, b] = levelsAt(z, cx + dx, cy + dy);
      lo = Math.min(lo, a); hi = Math.max(hi, b);
    }
    if (hi) out = [lo, hi];
  }
  cache.set(p.id, out);
  return out ?? undefined;
}
