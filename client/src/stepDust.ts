import Phaser from "phaser";
import { GROUND, OBJECTS, T } from "../../shared/map";
import { MAP_H, MAP_W, TILE } from "../../shared/constants";
import { smokeTexture } from "./bonfireArt";
import { isoAnchor, isoX, isoY } from "./iso";
import { PHONE } from "./phone";

/**
 * Footfall dust (cosmetic): a running hero kicks up a puff at each footfall, sand and dirt more than grass, water
 * splashes, boards and flagstones stay clean; a sharp stop from a run skids a small fan ahead (a dodge already has its
 * own puff in TownScene.showDodge). One pooled emitter per puff, anchored where it fell, so the dust stays on the ground as the hero runs on.
 */
type Ground = "sand" | "dirt" | "grass" | "stone" | "wood" | "water";
const LOOK: Record<Ground, { tint: number[]; n: number; a: number; walk: boolean } | null> = {
  sand: { tint: [0xeadbb2, 0xd6c394], n: 5, a: 0.75, walk: true },
  dirt: { tint: [0xbcaa88, 0xa69474], n: 4, a: 0.7, walk: true },
  grass: { tint: [0xa49c7c, 0x928c6e], n: 2, a: 0.45, walk: false },
  stone: { tint: [0xb0aea6], n: 1, a: 0.3, walk: false },
  wood: null,
  water: { tint: [0xe4f0f2, 0xb4d4dc], n: 6, a: 0.85, walk: true },
};
const RED_SAND = [0xd08c66, 0xb87450]; // the badlands' red sand (Act 4 paints SAND red)

function groundAt(x: number, y: number): Ground {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return "grass";
  const g = GROUND[ty][tx] as number;
  if (g === T.BRIDGE || OBJECTS[ty][tx] === T.FLOOR) return "wood";
  if (g === T.COBBLE || g === T.MARBLE) return "stone";
  if (g === T.WATER) return "water";
  if (g === T.SAND) return "sand";
  if (g === T.DIRT || g === T.FIELD || g === T.CLAY || g === T.GRAVEL) return "dirt";
  return "grass";
}

const POOL = PHONE ? 10 : 24;
type Puff = { em: Phaser.GameObjects.Particles.ParticleEmitter; at: { x: number; y: number }; free: number; vx: number; vy: number; spread: number; up: number; splash: boolean };
const pool: Puff[] = [];
let sceneRef: Phaser.Scene | undefined;

function puffAt(scene: Phaser.Scene, now: number): Puff | undefined {
  if (sceneRef !== scene) { pool.length = 0; sceneRef = scene; }
  const p = pool.find((q) => now >= q.free && q.em.active);
  if (p || pool.length >= POOL) return p;
  smokeTexture(scene);
  const q = { at: { x: 0, y: 0 }, free: 0, vx: 0, vy: 0, spread: 6, up: 5, splash: false } as Puff;
  q.em = scene.add.particles(0, 0, "smoke_px", {
    frame: [0, 1, 2, 3], emitting: false,
    lifespan: { onEmit: () => (q.splash ? 260 : 380) + Math.random() * 220 },
    speedX: { onEmit: () => q.vx + (Math.random() - 0.5) * q.spread },
    speedY: { onEmit: () => q.vy - q.up * (0.5 + Math.random()) },
    accelerationY: { onEmit: () => (q.splash ? 90 : 6) },
    // onUpdate gets the particle's current scale: growing from that compounded every frame and a puff swelled into a
    // haze over the whole screen (reel 2027-01-02). Grow from the size it was thrown at instead.
    scale: {
      onEmit: (p: any) => { p.grow = q.splash ? 0 : 1.2; return (p.s0 = q.splash ? 0.07 + Math.random() * 0.05 : 0.18 + Math.random() * 0.1); },
      onUpdate: (p: any, _k: any, t: number) => p.s0 * (1 + t * p.grow),
    },
    alpha: { start: 1, end: 0 },
  });
  isoAnchor(q.em, q.at);
  pool.push(q);
  return q;
}

/** Throws one puff at the feet (x, y world), drifting screen-wise along (vx, vy) px/s. */
function kick(scene: Phaser.Scene, now: number, x: number, y: number, ground: Ground, act: number, n: number, vx: number, vy: number, spread = 6) {
  const look = LOOK[ground];
  if (!look) return;
  const q = puffAt(scene, now);
  if (!q) return;
  q.at.x = x; q.at.y = y; q.em.setPosition(x, y);
  q.vx = vx; q.vy = vy; q.spread = spread; q.splash = ground === "water"; q.up = q.splash ? 26 : 5;
  const tint = ground === "sand" && act === 4 ? RED_SAND : look.tint;
  q.em.setParticleTint(tint[Math.floor(Math.random() * tint.length)]);
  q.em.setParticleAlpha({ start: look.a, end: 0 });
  q.em.setDepth(y - 1); // just behind the feet that raised it
  q.em.explode(Math.max(1, Math.round(n * look.n)), 0, 0);
  q.free = now + 700;
}

type Walker = { sprite: Phaser.GameObjects.Sprite; running?: boolean; dust?: { f: number; k: string; x: number; y: number; vx: number; vy: number; ran: number; last: number } };
/** Fewest ms between two puffs of one hero: a real run lands a foot every ~170 ms at most. */
const MIN_GAP = 140;

/** Once per frame for a hero on screen, after its animation is chosen. */
export function stepDust(scene: Phaser.Scene, e: Walker, moving: boolean, now: number, act: number) {
  const s = e.sprite, key = s.anims.currentAnim?.key ?? "", f = s.anims.currentFrame?.index ?? 0;
  const d = (e.dust ??= { f: -1, k: "", x: s.x, y: s.y, vx: 0, vy: 0, ran: 0, last: 0 });
  // screen velocity (smoothed), so the dust trails behind whatever way the hero runs on screen
  const sx = isoX(s.x, s.y) - isoX(d.x, d.y), sy = isoY(s.x, s.y) - isoY(d.x, d.y);
  if (Math.abs(sx) + Math.abs(sy) < 20) { d.vx += (sx - d.vx) * 0.3; d.vy += (sy - d.vy) * 0.3; }
  d.x = s.x; d.y = s.y;
  const run = key.includes("_run_"), walk = key.includes("_walk");
  if (run) d.ran = now;
  const g = groundAt(s.x, s.y);
  // a footfall (frames 1 and 5 of the 8-frame cycles), also when a slow frame rate skipped past it. A new animation
  // (turning, walk <-> run, back from a swing) restarts on frame 1: that is no footfall, or every turn in a fight threw
  // a puff and the pooled dust piled up into a haze over the whole screen.
  const from = key === d.k ? d.f : f, n = (f - from + 8) % 8, hit = n > 0 && n < 8 && [1, 5].find((c) => (c - from + 8) % 8 > 0 && (c - from + 8) % 8 <= n);
  if ((run || walk) && hit && now - d.last >= MIN_GAP) {
    // dust thrown back and out from the planted foot
    const look = LOOK[g];
    if (look && (run || look.walk)) {
      const m = Math.hypot(d.vx, d.vy) || 1, bx = -d.vx / m, by = -d.vy / m, side = hit === 1 ? 1 : -1;
      d.last = now;
      kick(scene, now, s.x + by * side * 2.5, s.y - bx * side * 1.2, g, act, run ? 1 : 0.5, bx * (run ? 14 : 7), by * (run ? 7 : 4));
    }
  }
  // a hard stop from a run skids a fan of dust forward
  if (!moving && d.ran && now - d.ran < 120 && !key.includes("_run_") && now - d.last >= MIN_GAP) {
    d.last = now;
    const m = Math.hypot(d.vx, d.vy) || 1;
    kick(scene, now, s.x, s.y, g, act, 1.5, (d.vx / m) * 18, (d.vy / m) * 8, 14);
    d.ran = 0;
  }
  if (!moving && !run) d.ran = 0;
  d.f = f; d.k = key;
}
