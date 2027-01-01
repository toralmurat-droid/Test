import Phaser from "phaser";
import { ISO } from "./isoflag";
import { dayPhase, dayTime } from "./details";

/**
 * Depth for heroes and monsters (Murat 2026-11-16, "shadows + height"), cosmetic only:
 *  - Cast shadows: each body throws its own silhouette onto the ground, the same frame of the same texture drawn
 *    flat and dark, so it batches with the sprites and costs one quad per character. The sun turns it over the day
 *    (long in the morning and evening, short at noon, light always from the top-left like the art); the moon leaves a
 *    faint one at night; underground it is a short dark pool under the feet.
 *  - Height: a leap, a pounce or a hard blow lifts the body off the ground along an arc while its shadow stays down,
 *    shrinking and fading as it rises. Only the drawing is lifted (iso.ts reads `__z` after projecting), so positions,
 *    movement smoothing, depth sorting and hit tests are untouched.
 */

/** Shadow colour, and its strength by day / by moonlight. */
const INK = 0x0d0a12, DAY_ALPHA = 0.5, MOON_ALPHA = 0.18, CAVE_ALPHA = 0.32;
/** Just above every ground painting (ground -2 .. -1.7, ground decals) and under everything standing. */
const DEPTH = -1.3;
/** The sun's time is read again this often (ms): it turns slowly. */
const SUN_EVERY = 1000;

interface Hop { t0: number; ms: number; h: number }
/** A glow on screen this frame (world x/y, reach in world px, strength 0..1, colour). */
interface Lamp { x: number; y: number; r: number; k: number; c: number }
/** Firelight: at most this many bodies get a lit side at once (the nearest to the strongest lamps win). */
const MAX_LIT = 24;
type Body = { sprite: Phaser.GameObjects.Sprite; mob: boolean; state: any };

export class CastShadows {
  private shadows = new Map<string, Phaser.GameObjects.Image>();
  private hops = new Map<string, Hop>();
  private seen = new Map<string, number>();
  private frame = 0;
  private sunAt = -1e9;
  // the light now: shadow rotation (rad), length and width factors, strength
  private rot = 0; private len = 0.6; private wid = 0.85; private alpha = DAY_ALPHA;
  // firelight: lamps on screen this frame, how dark it is (0 day .. 1 night or underground), lit sides in use
  private lamps: Lamp[] = [];
  private dark = 0;
  private rims = new Map<string, Phaser.GameObjects.Image>();
  private lit = 0;
  /** Which lamp lights each body this frame (set in sync, used by rim). */
  private by = new Map<string, { l: Lamp; w: number }>();

  constructor(private scene: Phaser.Scene, private underground: () => boolean) {}

  /** A body leaves the ground for `ms` along an arc `h` px high at its top (cosmetic). */
  hop(id: string, ms: number, h: number) {
    const cur = this.hops.get(id), now = this.scene.time.now;
    if (cur && now - cur.t0 < cur.ms && cur.h >= h) return; // already higher up
    this.hops.set(id, { t0: now, ms: Math.max(60, ms), h });
  }

  /** Call before the frame's bodies are synced. */
  begin(now: number) {
    this.frame++;
    if (now - this.sunAt >= SUN_EVERY) { this.sunAt = now; this.light(); }
    this.lit = 0; this.by.clear();
    this.lamps.length = 0;
    if (!ISO || this.dark < 0.2) return;
    // every glow drawn this frame ("light" images with ADD blend above the dark: fires, lanterns, torches, windows)
    const list = this.scene.children.list as any[], v = this.scene.cameras.main.worldView, M = 200;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.type !== "Image" || !o.visible || o.alpha < 0.05 || o.blendMode !== Phaser.BlendModes.ADD || o.texture?.key !== "light" || o.depth < 20000) continue;
      if (o.x < v.x - M || o.x > v.right + M || o.y < v.y - M || o.y > v.bottom + M) continue;
      this.lamps.push({ x: o.x, y: o.y, r: 32 * o.scaleX * 1.25, k: Math.min(1, o.alpha * 1.6), c: o.tintTopLeft });
    }
  }

  /** The lamp that lights (x, y) most, and how much (0..1): strength falling off with the square of the distance. */
  private lampAt(x: number, y: number): { l: Lamp; w: number } | undefined {
    let best: Lamp | undefined, bw = 0;
    for (const l of this.lamps) {
      const d = Math.hypot(l.x - x, l.y - y);
      if (d >= l.r || d < 4) continue; // (a glow on the body itself, like the hero's own light, gives no side)
      const w = l.k * (1 - d / l.r) ** 2;
      if (w > bw) { bw = w; best = l; }
    }
    return best && bw > 0.06 ? { l: best, w: bw } : undefined;
  }

  /**
   * Lift and shadow of one body this frame: call after its sprite has its position, frame, flip and visibility, and
   * before anything that copies the sprite (gear overlays read the lift from it).
   */
  sync(id: string, e: Body, now: number) {
    const s = e.sprite as Phaser.GameObjects.Sprite & { __z?: number };
    // height off the ground
    let z = 0;
    const hop = this.hops.get(id);
    if (hop) {
      const u = (now - hop.t0) / hop.ms;
      if (u >= 1 || u < 0) this.hops.delete(id); else z = Math.sin(u * Math.PI) * hop.h;
    }
    s.__z = ISO && z > 0.25 ? Math.round(z) : 0;
    const p = e.state;
    const show = ISO && s.visible && s.alpha > 0.5 && !p.dead && !p.hidden && this.alpha > 0;
    let sh = this.shadows.get(id);
    if (!show) { if (sh?.visible) sh.setVisible(false); return; }
    if (!sh) {
      sh = this.scene.add.image(s.x, s.y, s.texture.key, s.frame.name).setTintFill(INK).setDepth(DEPTH);
      this.shadows.set(id, sh);
    }
    this.seen.set(id, this.frame);
    if (sh.texture !== s.texture || sh.frame !== s.frame) sh.setTexture(s.texture.key, s.frame.name);
    // in the air: the shadow shrinks and fades as the body rises
    const air = z > 0 ? Math.max(0.55, 1 - z / 60) : 1;
    // By a fire at night the shadow falls away from the flame (screen direction of the lamp-to-feet line), stronger
    // and longer than the moon's; the body's side facing it is lit in rim()
    let rot = this.rot, len = this.len, alpha = this.alpha;
    const lamp = this.lamps.length ? this.lampAt(s.x, s.y) : undefined;
    if (lamp) {
      this.by.set(id, lamp);
      const dx = s.x - lamp.l.x, dy = s.y - lamp.l.y, sx = dx - dy, sy = (dx + dy) / 2;
      const f = Math.min(1, lamp.w * 2.2) * this.dark;
      rot = Math.atan2(sy, sx) + Math.PI / 2;
      len = this.len + (0.95 - lamp.w * 0.6 - this.len) * f;
      alpha = this.alpha + (0.42 - this.alpha) * f;
    }
    sh.setPosition(s.x, s.y).setOrigin(s.originX, s.originY).setFlipX(s.flipX).setRotation(rot)
      .setScale(s.scaleX * this.wid * air, s.scaleY * len * air).setAlpha(alpha * air).setVisible(true);
  }

  /**
   * Firelight on the body: the side facing the nearest strong lamp glows in its colour, the far side stays dark. An
   * additive copy of the same frame with a flat colour fading across it (vertex tints, one quad, batches with the
   * sprites), drawn just above the body and its gear so houses in front still hide it. Call after the gear's sync.
   */
  rim(id: string, s: Phaser.GameObjects.Sprite, top = s.depth) {
    const lamp = this.by.get(id);
    let r = this.rims.get(id);
    if (!lamp || this.lit >= MAX_LIT || !s.visible || s.alpha < 0.5) { if (r?.visible) r.setVisible(false); return; }
    this.lit++;
    if (!r) { r = this.scene.add.image(s.x, s.y, s.texture.key, s.frame.name).setBlendMode(Phaser.BlendModes.ADD); this.rims.set(id, r); }
    if (r.texture !== s.texture || r.frame !== s.frame) r.setTexture(s.texture.key, s.frame.name);
    // lamp side on screen: -1 left .. 1 right; near side full colour, far side none, in between by the angle
    const dx = lamp.l.x - s.x, dy = lamp.l.y - s.y, sx = dx - dy, sy = (dx + dy) / 2, d = Math.hypot(sx, sy) || 1;
    const side = sx / d, k = Math.min(1, lamp.w * 1.5) * this.dark * 0.32;
    const c = lamp.l.c, col = (f: number) => {
      const m = Math.max(0, Math.min(1, f)) * k;
      return (Math.round((c >> 16 & 255) * m) << 16) | (Math.round((c >> 8 & 255) * m) << 8) | Math.round((c & 255) * m);
    };
    // a lamp behind the body (up the screen) lights less of it; in front, more
    const front = sy > 0 ? 0.35 : 0.15;
    const L = col(front + 0.5 - side * 0.75), R = col(front + 0.5 + side * 0.75);
    r.setTintFill(L, R, col(front + 0.35 - side * 0.75), col(front + 0.35 + side * 0.75));
    (r as any).__z = (s as any).__z;
    r.setPosition(s.x, s.y).setOrigin(s.originX, s.originY).setScale(s.scaleX, s.scaleY).setFlipX(s.flipX)
      .setAngle(s.angle).setDepth(top + 0.05).setVisible(true);
  }

  /** Call after the frame's bodies: shadows of bodies not synced this frame (off screen, gone from view) hide. */
  end() {
    for (const [id, sh] of this.shadows) if (this.seen.get(id) !== this.frame && sh.visible) sh.setVisible(false);
    for (const [id, r] of this.rims) if (r.visible && (!this.by.has(id) || this.seen.get(id) !== this.frame)) r.setVisible(false);
  }

  drop(id: string) {
    this.rims.get(id)?.destroy(); this.rims.delete(id);
    this.shadows.get(id)?.destroy();
    this.shadows.delete(id); this.hops.delete(id); this.seen.delete(id);
  }

  /** Where the light comes from now: the sun's arc by day, the moon at night, a lamp overhead underground. */
  private light() {
    // Screen direction the shadow falls, in degrees (0 = right, 90 = down the screen), and its length
    let ang: number, len: number, alpha: number;
    if (this.underground()) { ang = 90; len = 0.32; alpha = CAVE_ALPHA; }
    else {
      const t = dayTime(Date.now()), { dark } = dayPhase(t);
      // the sun's way over the day: t 0.9 (dawn) .. 1 .. 0.65 (dusk), as 0 (morning) .. 1 (evening)
      const s = Math.min(1, Math.max(0, (t >= 0.9 ? t - 0.9 : t + 0.1) / 0.75));
      ang = 12 + 50 * s; // morning: falls to the right; evening: down the screen (light stays top-left)
      len = 0.5 + 0.45 * Math.abs(2 * s - 1); // long low sun, short at noon
      alpha = DAY_ALPHA * (1 - dark) + MOON_ALPHA * dark;
      if (dark > 0.5) { ang = 40; len = 0.55; } // moonlight: one soft angle all night
    }
    // The sprite's "up" (feet to head) is turned to point where the shadow falls
    this.dark = this.underground() ? 1 : dayPhase(dayTime(Date.now())).dark;
    this.rot = Phaser.Math.DegToRad(ang + 90);
    this.len = len; this.wid = 0.8; this.alpha = alpha;
  }
}
