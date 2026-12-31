/**
 * Phones and tablets (Murat 2026-12-31: phones are supported next to desktop). One switch, read once at load: a touch
 * screen without a mouse gets the touch HUD (touchHud.ts, phone.css), everything else keeps the desktop one.
 * `?phone=1` / `?phone=0` forces it (testing aid). The pure helpers below are tested in tests/phone.test.ts.
 */

/**
 * `coarse`: the main pointer is a finger. `hover`: the main pointer can hover (a mouse, also on touch laptops; some
 * Samsung browsers claim it for a finger, so a phone's own name, `ua`, settles it).
 */
export function wantsPhone(coarse: boolean, hover: boolean, forced: string | null, ua = ""): boolean {
  if (forced === "1") return true;
  if (forced === "0") return false;
  return coarse && (!hover || /Android|iPhone|iPad|iPod/.test(ua));
}

export const PHONE: boolean = typeof window !== "undefined" && typeof matchMedia === "function" &&
  wantsPhone(matchMedia("(pointer: coarse)").matches, matchMedia("(hover: hover)").matches, new URLSearchParams(location.search).get("phone"), navigator.userAgent);

/** Mouse words in hints, for a finger. `twice`: on item cards the first tap has already opened the card. */
export function touchWords(s: string, twice = false, on = PHONE): string {
  if (!on) return s;
  return s.replace(/ or [A-Z] to /g, " to ").replace(/Right-click/g, "Hold").replace(/right-click/g, "hold")
    .replace(/Click/g, twice ? "Tap again" : "Tap").replace(/\bclick\b/g, twice ? "tap again" : "tap");
}

/** The Controls list on a phone (the keyboard one is built in keymode.ts). */
export const PHONE_CONTROLS: { title: string; rows: { keys: string; does: string }[] }[] = [
  { title: "Move", rows: [
    { keys: "Thumbstick", does: "Walk" },
    { keys: "Tap the ground", does: "Walk there" },
    { keys: "Tap a person or thing", does: "Walk up and talk, open or use it" },
    { keys: "Boot", does: "Dodge" },
  ] },
  { title: "Fight", rows: [
    { keys: "Big button", does: "Hold to attack the nearest enemy, tap to swing once" },
    { keys: "Tap an enemy", does: "Attack that one" },
    { keys: "Tap a skill", does: "Cast it at the nearest enemy" },
    { keys: "Pull a skill", does: "Aim it, let go to cast" },
    { keys: "Hold a skill", does: "Put another skill there (the big button's: Menu, Attack)" },
    { keys: "Potions", does: "Tap to drink" },
  ] },
  { title: "Panels", rows: [
    { keys: "Menu button", does: "Quests, hero, skills, bag, group, chat, settings" },
    { keys: "Minimap", does: "World map: drag to move, pinch to zoom" },
    { keys: "Tap an item", does: "Read it, tap again to use or wear it" },
    { keys: "Hold an item", does: "Read it; once it is open, hold it again to drop it" },
  ] },
];

/** The HUD is laid out this many px tall on a phone, whatever the screen: buttons keep a thumb's size, text stays readable. */
export const PHONE_HUD_H = 430;
/** Zoom of the HUD on a phone from the window's short side (the world keeps its own scale, worldscale.ts). */
export function phoneHudZoom(w: number, h: number): number {
  const k = Math.min(w, h) / PHONE_HUD_H;
  return Math.round(Math.min(1.3, Math.max(0.66, k)) * 100) / 100;
}

export interface Spot { x: number; y: number }
/** Centre of the attack button, from the bottom right corner (HUD px). */
export const ATTACK_SPOT: Spot = { x: 72, y: 70 };
export const ATTACK_R = 42, SKILL_SIZE = 56;
const RINGS = [{ r: 104, n: 4, from: 188, step: -33.5 }, { r: 172, n: 7, from: 189, step: -19 }];

/**
 * Thumb-arc places round the attack button, as centres measured from the bottom right corner: the dodge button takes
 * place 0, skills follow (3 more on the inner arc, 7 on the outer one: all 10 slots fit).
 */
export function arcSpot(i: number): Spot {
  let k = i;
  for (const g of RINGS) {
    if (k < g.n) {
      const a = (g.from + g.step * k) * Math.PI / 180;
      return { x: Math.round(ATTACK_SPOT.x - Math.cos(a) * g.r), y: Math.round(ATTACK_SPOT.y + Math.sin(a) * g.r) };
    }
    k -= g.n;
  }
  return arcSpot(RINGS[0].n + RINGS[1].n - 1);
}
export const ARC_SPOTS = RINGS[0].n + RINGS[1].n;

/**
 * The foe a button goes for: the nearest live one within `r` px (its edge counts). Never another hero: a thumb on the
 * attack button must not run at a stranger or lock onto a group mate. A stranger's summons do count (they attack too),
 * and tapping a hero still attacks them.
 */
export function nearestFoe<E extends { sx: number; sy: number; body: number; dead: boolean; hero?: boolean }>(list: E[], me: { x: number; y: number }, r: number): E | undefined {
  let best: E | undefined, bd = r;
  for (const e of list) {
    const d = Math.hypot(e.sx - me.x, e.sy - me.y) - e.body;
    if (!e.dead && !e.hero && d <= bd) { bd = d; best = e; }
  }
  return best;
}

/** How far a thumb pushes from the middle, as a direction and a strength 0..1 (0 inside the dead zone). */
export function thumb(dx: number, dy: number, radius: number, dead = 0.2): { x: number; y: number; k: number } {
  const d = Math.hypot(dx, dy) / radius;
  if (d < dead) return { x: 0, y: 0, k: 0 };
  const l = Math.hypot(dx, dy);
  return { x: dx / l, y: dy / l, k: Math.min(1, d) };
}

/**
 * Tap to read, tap again to act (bag cells, skill tiles): `down` on every press, `allow` on the click that follows.
 * Counted from the touch, not the click: iOS skips the first click when hovering changed the page.
 */
export class TapTwice<T> {
  private armed?: T;
  private fresh = false;
  down(el: T | undefined) { this.fresh = el !== undefined && el !== this.armed; this.armed = el; }
  allow(el: T): boolean { return el === this.armed && !this.fresh; }
}
