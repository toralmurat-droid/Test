/**
 * The Mawdeep's grim props (client/src/goreArt.ts: meat hooks, cages, flaying frames, butcher's block, stitching slab,
 * heads on pikes) rebuilt as baked 3D props (Murat 2027-01-02: "start redrawing props one by one"; anything too sharp
 * or right-angled should look more real). The painted ones were flat screen drawings; these are models with the same
 * frames, variants and feet (dungeon.ts ORIGIN), dark and weathered like the other dungeon props. The floor decals
 * (blood, drag smears, remains) stay painted. The painted sheets stay as the fallback.
 */
import { mat, hash3, noise3, type Mat, type Prim } from "./mob3d";
import { blob, box, cloth, grain, rod, type PMat, type PropModel, type V3 } from "./prop3d";

const TAU = Math.PI * 2;
const OLDWOOD = [0x141210, 0x24211c, 0x34302a, 0x504a40, 0x6e665a, 0x8a8274];
const OLDIRON = [0x121214, 0x1e1e21, 0x2e2d2c, 0x45423d, 0x5e5a52, 0x7c776c];
const RUST = [0x1e120c, 0x2e1c12, 0x46291a, 0x5e3a22];
const BLOOD = [0x120303, 0x2a0606, 0x4a0a08, 0x6e120c, 0x9a2216];
const FLESH = [0x2a201c, 0x5a443c, 0x8a7064, 0xb8a08c, 0xccb8a4];
const RAW = [0x220806, 0x441614, 0x6e2a22, 0x9a4a3c, 0xb0604e];
const BONE = [0x2e2a22, 0x5a5242, 0x7a705c, 0xb8ae94, 0xe2dac4];
const ROPE = [0x2a2216, 0x4a3e28, 0x6a5a3c, 0x9a8458, 0xb8a276];
const HIDE = [0x2a1e14, 0x4a3828, 0x6e5440, 0x8a6e54, 0xa88a6a];
const FUR = [0x140e08, 0x2a1c12, 0x46301c, 0x56402a, 0x6e5436];
const SACK = [0x221e16, 0x3a3426, 0x4e4432, 0x6e6046, 0x8a7a5a];
const BUTCHER = [0x120c08, 0x1e140c, 0x2e2014, 0x3e2c1a, 0x523c24, 0x684e30, 0x7e6240];
const STONE = [0x12100e, 0x1a1714, 0x26221e, 0x35302a, 0x464038, 0x5a5248, 0x6e665a];
const TALLOW = [0x6a604a, 0x9a8e70, 0xc8bc98, 0xe0d4b4];
const CLOTH = [[0x181c10, 0x2e3420, 0x46502c, 0x5e6a3c], [0x1e140c, 0x3a2818, 0x5a4028, 0x7a5a3a], [0x14161e, 0x2a2e3e, 0x3e465a, 0x56607a], [0x2a261c, 0x504634, 0x766a52, 0x9a8e70]];
const HAIR = [[0x120a06, 0x24160c, 0x3a2414, 0x54361e], [0x241808, 0x44301a, 0x6a4a22, 0x86642e], [0x3a3426, 0x5a5242, 0x8a7a5a, 0xa8987a]];

const M = (pal: number[], o: Parameters<typeof mat>[1] = {}): Mat => mat(0, { ramp: pal, ...o });
const wood = (axis: 0 | 1 | 2, bias = 0) => M(OLDWOOD, { grain: 0.08, tex: (x, y, z) => grain(axis, 0.2)(x, y, z) + bias - 0.16 });
const iron = (bias = 0) => M(OLDIRON, { spec: 0.25, shine: 10, grain: 0.1, tex: (x, y, z) => bias + (noise3(x * 0.7, y * 0.7, z * 0.5) > 0.7 ? -0.12 : 0) });
const rusty = (bias = 0): PMat => ({ ...iron(bias), sub: (x, y, z) => (noise3(x * 0.6 + 3, y * 0.6, z * 0.6) > 0.72 ? M(RUST, { grain: 0.15 }) : undefined) });
const flesh = (bias = 0) => M(FLESH, { grain: 0.06, tex: () => bias - 0.05 });
const blood = M(BLOOD, { spec: 0.3, shine: 16, grain: 0.1, tex: () => -0.38 });
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** A ragged blood pool on the floor at (u, v): a thin wet blob and a few drops round it. */
function pool(P: Prim[], u: number, v: number, r: number, seed: number) {
  P.push(blob([u, v, 0.02], r, r * 0.8, 0.16, blood, 0.4));
  for (let k = 0; k < 4; k++) { const a = hash3(k, seed, 2) * TAU, d = r * (1 + hash3(k, seed, 3) * 0.6); P.push(blob([u + Math.cos(a) * d, v + Math.sin(a) * d, 0.02], 0.7, 0.6, 0.12, blood, 0.1)); }
}
/** A round body about a vertical axis (sack, pail, candle, carcass): radius r x shape(t), t 0 at z0 .. 1 at z1. */
function lathe(c: [number, number], z0: number, z1: number, r: number, shape: (t: number) => number, m: Mat, k = 0.5): Prim {
  return { m, k, lo: [c[0] - r * 1.4 - 0.5, c[1] - r * 1.4 - 0.5, z0 - 0.5], hi: [c[0] + r * 1.4 + 0.5, c[1] + r * 1.4 + 0.5, z1 + 0.5], d: (x, y, z) => {
    const t = clamp((z - z0) / (z1 - z0));
    return Math.max((Math.hypot(x - c[0], y - c[1]) - r * shape(t)) * 0.9, z0 - z, z - z1);
  } };
}
/** A ring of n rods (chain link, hoop, horseshoe) about c in the plane of e1, e2, from angle a0 to a1. */
function arc(P: Prim[], c: V3, e1: V3, e2: V3, R: number, r: number, a0: number, a1: number, m: Mat, n = 8) {
  const at = (a: number): V3 => [c[0] + (e1[0] * Math.cos(a) + e2[0] * Math.sin(a)) * R, c[1] + (e1[1] * Math.cos(a) + e2[1] * Math.sin(a)) * R, c[2] + (e1[2] * Math.cos(a) + e2[2] * Math.sin(a)) * R];
  for (let i = 0; i < n; i++) P.push(rod(at(a0 + (a1 - a0) * i / n), at(a0 + (a1 - a0) * (i + 1) / n), r, m, r, 0.25));
}
/** A head at c (radius r) with hair on top (and hanging down `long` texels), dark empty eyes facing down-left. */
function head(P: Prim[], eyes: { p: V3; col: number }[], c: V3, r: number, hair: number[], long = 0, beard = false) {
  P.push(blob(c, r * 0.92, r * 0.92, r * 1.12, flesh(0.02), 0.4));
  P.push(blob([c[0] - 0.2, c[1] - 0.2, c[2] + r * 0.35], r * 1.0, r * 1.0, r * 0.8, M(hair, { grain: 0.15 }), 0.5, c[2] + r * 0.1));
  if (long) P.push(blob([c[0] - r * 0.3, c[1] - r * 0.3, c[2] - long * 0.4], r * 1.05, r * 1.05, long * 0.7 + r, M(hair, { grain: 0.15, tex: () => -0.05 }), 0.6));
  if (beard) P.push(blob([c[0] + r * 0.3, c[1] + r * 0.5, c[2] - r * 0.7], r * 0.7, r * 0.6, r * 0.7, M(hair, { grain: 0.15 }), 0.4));
  for (const s of [-1, 1]) eyes.push({ p: [c[0] + r * 0.35 * s + r * 0.25, c[1] + r * 0.8 - r * 0.35 * s, c[2] + r * 0.05], col: 0x1c1410 });
}

// ---- meat hook on a gibbet (36 x 74, feet at 18, 72): 0 a body sewn in sackcloth, 1 hung by the ankles, 2 a carcass ----
export function hook(v: number): PropModel {
  const P: Prim[] = [], eyes: { p: V3; col: number }[] = [];
  P.push(rod([-6, 6, 0], [-6, 6, 66], 1.9, wood(2), 1.6, 0.3));
  P.push(rod([-6, 6, 0], [-6, 6, 2.5], 2.8, wood(2, -0.1), 2.4, 0.6));
  P.push(rod([-7.5, 7.5, 64], [5.5, -5.5, 64], 1.6, wood(0, 0.04), 1.5, 0.3));
  P.push(rod([-6, 6, 53], [-1.5, 1.5, 63.5], 0.9, wood(2, -0.04), 0.9, 0.3));
  const H: [number, number] = [4, -4];
  for (let k = 0; k < 6; k++) arc(P, [H[0], H[1], 62 - k * 1.5], k % 2 ? [1, -1, 0] : [0.7, 0.7, 0], [0, 0, 1], 0.9, 0.28, 0, TAU, iron(0.05), 6);
  arc(P, [H[0] + 0.6, H[1] - 0.6, 52.5], [0.7, -0.7, 0], [0, 0, 1], 1.5, 0.4, Math.PI * 0.5, Math.PI * 1.9, iron(0.08), 6);
  let bot = 14;
  if (v === 0) {
    const sack: PMat = { ...M(SACK, { grain: 0.12, tex: (x, y, z) => (noise3(x, y, z * 0.5) > 0.7 ? -0.1 : 0) }), sub: (x, y, z) => {
      if (Math.abs(((51 - z) % 9) - 4) < 0.55) return M(ROPE, { grain: 0.1 });
      const t = (51 - z) / 36; return t > 0.55 && noise3(x * 0.5, y * 0.5, z * 0.35) < t - 0.15 ? blood : undefined;
    } };
    P.push(lathe(H, 15, 51, 4.6, (t) => 0.35 + 0.75 * Math.sin(clamp((1 - t) * 1.5 + 0.12) * Math.PI * 0.85), sack, 0.6));
    P.push(blob([H[0], H[1], 52], 1.6, 1.6, 1.4, M(HAIR[1], { grain: 0.2 }), 0.3));
  } else if (v === 1) {
    P.push(rod([H[0] - 1.5, H[1] + 1.5, 51], [H[0] + 1.5, H[1] - 1.5, 51], 0.5, M(ROPE), 0.5, 0.1));
    for (const s of [-1, 1]) P.push(rod([H[0] - s * 1, H[1] + s * 1, 51], [H[0] - s * 0.8, H[1] + s * 0.8, 37], 1.2, flesh(0.02 - s * 0.03), 1.3, 0.6));
    const shirt: PMat = { ...flesh(), sub: (_x, _y, z) => (z > 26 && z < 37 ? M(CLOTH[2], { grain: 0.1, tex: (x, y, zz) => (noise3(x, y, zz) > 0.7 ? -0.1 : 0) }) : undefined) };
    P.push(blob([H[0], H[1], 31], 2.9, 2.1, 7.5, shirt, 1.2));
    for (const s of [-1, 1]) P.push(rod([H[0] - s * 2.6, H[1] + s * 2.6, 26], [H[0] - s * 3.4, H[1] + s * 3.4, 15], 0.75, flesh(-s * 0.04), 0.7, 0.4));
    head(P, eyes, [H[0], H[1], 20.5], 2.4, HAIR[0]);
    P.push(blob([H[0], H[1], 16.5], 2.4, 2.4, 2.6, M(HAIR[0], { grain: 0.2 }), 0.6));
    bot = 12;
  } else {
    const meat: PMat = { ...M(RAW, { spec: 0.3, shine: 10, grain: 0.12 }), sub: (x, y, z) => {
      const a = Math.atan2(y - H[1], x - H[0]);
      if (Math.abs(a - Math.PI * 0.25) < 0.22) return M(BONE, { grain: 0.1 }); // the spine, facing the viewer
      return z > 32 && Math.abs(((z - 32) % 3) - 1.5) < 0.45 ? M(BONE, { grain: 0.1, tex: () => -0.08 }) : undefined; // ribs through the meat
    } };
    P.push(lathe(H, 18, 51, 4.6, (t) => 0.35 + 0.72 * Math.sin(clamp((1 - t) * 1.6 + 0.15) * Math.PI * 0.85), meat, 0.6));
    bot = 17;
  }
  for (let k = 0; k < 3; k++) P.push(blob([H[0] - 0.8 + k * 0.6, H[1] + 0.3 - k * 0.4, bot - 2 - k * 2.5], 0.35, 0.35, 0.5, blood, 0.1));
  pool(P, H[0], H[1], 5, v + 60);
  return { prims: P, eyes, cast: 60, shadow: [{ u: -6, v: 6, r: 3.5, a: 0.35 }] };
}

// ---- iron cage (50 x 70, feet at 25, 57): someone dead inside, 0 bones in rags, 1 still with flesh, an arm through ----
export function cage(v: number): PropModel {
  const P: Prim[] = [], eyes: { p: V3; col: number }[] = [], R = 11, H = 34, cl = CLOTH[(v + 1) % CLOTH.length];
  const plate: PMat = { ...iron(-0.02), sub: (x, y, z) => (z > 1.6 && noise3(x * 0.35, y * 0.35, 14 + v) > 0.66 ? blood : undefined) };
  P.push(box(-R - 1, R + 1, -R - 1, R + 1, 0, 2, plate, 0.6, 0.2));
  for (let k = 0; k < 8; k++) { const t = -R + k * (2 * R / 7); for (const [u, w] of [[t, R + 0.6], [R + 0.6, t]]) P.push(blob([u, w, 1.9], 0.45, 0.45, 0.35, iron(0.2), 0.1)); }
  // bars on all four sides, rails at the foot, middle and top
  for (let k = 0; k <= 6; k++) {
    const t = -R + k * (2 * R / 6);
    for (const [u, w] of [[t, -R], [-R, t], [t, R], [R, t]]) P.push(rod([u, w, 2], [u, w, H], 0.42, rusty(0.02), 0.42, 0.1));
  }
  for (const z of [2.6, H * 0.5, H]) for (const [a, b] of [[[-R, -R], [R, -R]], [[-R, -R], [-R, R]], [[-R, R], [R, R]], [[R, -R], [R, R]]] as [number, number][][]) P.push(rod([a[0], a[1], z], [b[0], b[1], z], 0.55, rusty(0.05), 0.55, 0.1));
  // the door in the south side: stiles, hinges, a padlock
  for (const u of [-4, 4]) P.push(rod([u, R + 0.3, 4], [u, R + 0.3, H - 2], 0.55, iron(0.08), 0.55, 0.1));
  for (const z of [10, 26]) P.push(rod([-6, R + 0.6, z], [-4, R + 0.6, z], 0.6, iron(0.15), 0.6, 0.1));
  P.push(box(3.2, 5.2, R + 0.5, R + 1.6, 15, 17.6, iron(0.12), 0.4, 0.1));
  arc(P, [4.2, R + 1, 18], [1, 0, 0], [0, 0, 1], 0.8, 0.22, 0, Math.PI, iron(0.2), 4);
  // the hipped lid: four ribs up to a ring, and the chain
  for (const [a, b] of [[-R, -R], [R, -R], [-R, R], [R, R]]) P.push(rod([a, b, H], [0, 0, H + 7], 0.55, rusty(0.05), 0.5, 0.2));
  arc(P, [0, 0, H + 8], [0.7, -0.7, 0], [0, 0, 1], 1.4, 0.35, 0, TAU, iron(0.1), 8);
  for (let k = 0; k < 6; k++) arc(P, [0, 0, H + 11 + k * 1.5], k % 2 ? [0.7, -0.7, 0] : [0.7, 0.7, 0], [0, 0, 1], 0.85, 0.26, 0, TAU, iron(0.05), 6);
  // the prisoner
  pool(P, 2, 2, 6, 40 + v);
  if (v === 0) {
    P.push(blob([-4, -4, 4.4], 2.2, 2.2, 2.4, M(BONE, { grain: 0.1 }), 0.3));
    eyes.push({ p: [-3.4, -2, 4.6], col: 0x1c1410 }, { p: [-2, -3.4, 4.6], col: 0x1c1410 });
    P.push(rod([-2, -2, 3.2], [3, 3, 2.8], 0.45, M(BONE), 0.45, 0.1)); // the spine
    for (let k = 0; k < 4; k++) arc(P, [-1.2 + k * 1.1, -1.2 + k * 1.1, 3.2], [0.7, -0.7, 0], [0, 0, 1], 1.9 - k * 0.15, 0.28, 0, Math.PI, M(BONE, { tex: () => -k * 0.03 }), 5);
    P.push(cloth([-4, 0, 2.3], [8, 2, 0], [1, -5, 0], M(cl, { grain: 0.12 }), (s, t) => Math.sin(s * 7 + t * 5) * 0.4 + 0.5, (s, t) => hash3(Math.floor(s * 6), Math.floor(t * 4), 8) > 0.2, 0.5));
    P.push(rod([3, 3, 2.6], [9, 6, 2.6], 0.45, M(BONE), 0.4, 0.1));
  } else {
    const coat: PMat = { ...M(cl, { grain: 0.1 }), sub: (x, y, z) => (noise3(x * 0.5, y * 0.5, z * 0.5) > 0.7 ? blood : undefined) };
    P.push(blob([-3, -3, 8.5], 3.6, 2.8, 6.5, coat, 1));
    for (const s of [-1, 1]) P.push(rod([-2 + s * 1.5, -2 - s * 1.5, 3.5], [4 + s * 1.5, 4 - s * 1.5, 2.6], 1.2, M(cl, { grain: 0.1, tex: () => -0.06 }), 1.1, 0.6));
    head(P, eyes, [-2.6, -2.6, 17.5], 2.5, HAIR[2]);
    P.push(rod([-1, -0.5, 12], [5, R + 4, 10.5], 0.8, flesh(0.02), 0.7, 0.5)); // an arm out through the front bars
    P.push(blob([5.3, R + 4.6, 10.3], 1, 0.9, 0.6, flesh(0.06), 0.3));
  }
  return { prims: P, eyes, cast: 44, shadow: [{ u: 0, v: 0, r: 12, a: 0.3 }] };
}

// ---- flaying frame (46 x 66, feet at 23, 63): 0 a villager's skin laced on it, 1 a body chained to an X of timbers ----
export function frame(v: number): PropModel {
  const P: Prim[] = [], eyes: { p: V3; col: number }[] = [], A: V3 = [-8, 8, 0], B: V3 = [8.5, -8.5, 0], top = 57;
  pool(P, 1.5, 1.5, 8, 80 + v);
  if (v === 0) {
    for (const p of [A, B]) { P.push(rod(p, [p[0], p[1], top], 1.8, wood(2), 1.6, 0.3)); P.push(rod(p, [p[0], p[1], 2.5], 2.6, wood(2, -0.1), 2.2, 0.6)); }
    P.push(rod([A[0] - 2, A[1] + 2, top - 2], [B[0] + 2, B[1] - 2, top - 2], 1.6, wood(0, 0.04), 1.5, 0.3));
    P.push(rod([A[0], A[1], 11], [B[0], B[1], 11], 1.2, wood(0, -0.02), 1.2, 0.3));
    // the skin: a pale man-shape spread wide, laced at wrists and ankles, a raw ragged edge
    const W = 30, Z0 = 52, Zh = 38, c0: V3 = [-6.5, 6.5, Z0], e1: V3 = [15, -15, 0];
    const body = (X: number, t: number) => {
      if (t < 0 || t > 1) return false;
      if (t < 0.14) return Math.abs(X) < 3.4 - (t < 0.03 ? 1 : 0);
      if (t < 0.2) return Math.abs(X) < 1.8;
      if (t < 0.3) return Math.abs(X) < 14 - (t - 0.2) * 36;
      if (t < 0.62) return Math.abs(X) < 6.6 - (t - 0.3) * 5;
      return Math.abs(Math.abs(X) - 3.4 - (t - 0.62) * 8) < 2.3;
    };
    const st = (x: number, y: number, z: number): [number, number] => [((x - c0[0]) - (y - c0[1])) / 30, (Z0 - z) / Zh];
    const hide: PMat = { ...M(HIDE, { grain: 0.12, tex: (x, y, z) => (noise3(x * 0.4, y * 0.4, z * 0.4) - 0.5) * 0.3 }), sub: (x, y, z) => {
      const [s, t] = st(x, y, z), X = (s - 0.5) * W;
      if (!body(X - 0.8, t) || !body(X + 0.8, t) || !body(X, t - 0.03) || !body(X, t + 0.03)) return M(RAW, { grain: 0.15 });
      if (Math.abs(X) < 0.5 && t > 0.3 && t < 0.62) return M(RAW, { tex: () => 0.1 }); // the cut it was peeled from
      return undefined;
    } };
    P.push(cloth([c0[0], c0[1] + 0.6, c0[2]], e1, [0, 0, -Zh], hide, (s, t) => Math.sin(t * 6 + s * 3) * 0.35 + (1 - Math.abs(s - 0.5) * 2) * 0.5, (s, t) => body((s - 0.5) * W, t), 0.45));
    eyes.push({ p: [-1.6, 2.2, Z0 - 2.8], col: 0x1c1410 }, { p: [0.8, -0.2, Z0 - 2.8], col: 0x1c1410 });
    for (const [s, z] of [[0.03, Z0 - 10], [0.97, Z0 - 10], [0.3, Z0 - Zh + 1], [0.72, Z0 - Zh + 1]]) {
      const x = c0[0] + e1[0] * s, y = c0[1] + e1[1] * s, toward = s < 0.5 ? A : B;
      P.push(rod([x, y + 0.6, z], [toward[0], toward[1] + 0.8, z + (z < 20 ? -4 : 0)], 0.3, M(ROPE), 0.3, 0.1));
    }
  } else {
    P.push(rod(A, [B[0], B[1], top], 1.9, wood(2), 1.7, 0.4));
    P.push(rod(B, [A[0], A[1], top], 1.9, wood(2, -0.05), 1.7, 0.4));
    const C: V3 = [1.9, 1.5, 30];
    const torso: PMat = { ...flesh(), sub: (x, y, z) => (z < 29 && z > 23 && hash3(Math.round(x * 1.5), Math.round(y * 1.5), Math.round(z * 1.5)) < 0.6 ? M(RAW, { grain: 0.15 }) : z > 31 && Math.abs(((z - 31) % 2.2) - 1.1) < 0.35 ? flesh(-0.12) : undefined) };
    P.push(blob(C, 3.2, 2.3, 8, torso, 1));
    const ends: V3[] = [[-6.2, 7.6, 46], [7.2, -6.6, 46], [-5, 6.6, 13.5], [6, -5.2, 13.5]];
    ends.forEach((e, i) => {
      const from: V3 = [C[0] + (i % 2 ? 1.4 : -1.4), C[1] + (i % 2 ? -1.4 : 1.4), C[2] + (i < 2 ? 6 : -6.5)];
      P.push(rod(from, e, i < 2 ? 0.75 : 1.05, flesh(i % 2 ? -0.05 : 0.03), i < 2 ? 0.65 : 0.9, 0.5));
      P.push(rod([e[0] - 0.9, e[1] - 0.9, e[2]], [e[0] + 0.9, e[1] + 0.9, e[2]], 0.5, iron(0.1), 0.5, 0.1)); // the shackle
    });
    head(P, eyes, [C[0] + 1.2, C[1] - 0.4, C[2] + 10.5], 2.4, HAIR[0]);
    for (let k = 0; k < 3; k++) P.push(blob([C[0] + 0.5 + k * 0.4, C[1] + 0.6, C[2] - 10 - k * 3], 0.35, 0.35, 0.6, blood, 0.1));
  }
  return { prims: P, eyes, cast: 50, shadow: [{ u: 0, v: 0, r: 10, a: 0.28 }] };
}

// ---- butcher's block (56 x 46, model origin 24, 34): 0 a cleaver and a severed leg, 1 a roll of flensing tools and a hand ----
export function block(v: number): PropModel {
  const P: Prim[] = [], A = 13, B = 8, Z = 15;
  pool(P, 3, 3, 7, 45 + v);
  const bw = (b = 0) => M(BUTCHER, { grain: 0.08, tex: (x, y, z) => grain(2, 0.2)(x, y, z) + b });
  for (const [a, b] of [[-A + 2, -B + 2], [A - 2, -B + 2], [-A + 2, B - 2], [A - 2, B - 2]]) P.push(box(a - 1.7, a + 1.7, b - 1.7, b + 1.7, 0, Z - 5.5, bw(-0.05), 0.7, 0.3));
  const endGrain: PMat = { ...M(BUTCHER, { grain: 0.1, tex: (x, y, z) => z > Z - 0.8 ? Math.sin(Math.hypot(x, y * 1.6) * 1.3) * 0.08 + (hash3(Math.floor(x * 2), Math.floor(y), 41 + v) < 0.04 ? -0.25 : 0) + 0.05 : grain(2, 0.2)(x, y, z) - (((x + 20) % 7) < 0.8 ? 0.2 : 0) }), sub: (x, y, z) => {
    const r = Math.hypot(x / A, y / B);
    if (z > Z - 0.8 && noise3(x * 0.3, y * 0.4, 42 + v) + (1 - r) * 0.5 > 0.95) return blood;
    if (z < Z - 0.8 && y > B - 0.6 && noise3(x * 0.5, z * 0.35, 43) > 0.7) return blood; // runs down the front
    return undefined;
  } };
  P.push(box(-A, A, -B, B, Z - 6, Z, endGrain, 1.2, 0.3));
  if (v === 0) {
    const hose: PMat = { ...flesh(0.02), sub: (x) => (x < -5 ? M(CLOTH[3], { grain: 0.1 }) : x > 1 ? M(RAW, { spec: 0.3 }) : undefined) };
    P.push(rod([-10, -3.5, Z + 1.2], [1.6, -1.8, Z + 1.2], 1.3, hose, 1.1, 0.4));
    P.push(blob([2.1, -1.7, Z + 1.2], 0.5, 0.6, 0.6, M(BONE), 0.1));
    P.push(box(4, 10, 1.7, 2.3, Z - 1.5, Z + 4.6, M(OLDIRON, { spec: 0.5, shine: 16, tex: (x, _y, z) => (z > Z + 4 ? 0.25 : 0) + (x > 9.3 ? -0.15 : 0) }), 0.2, 0.1));
    P.push(rod([9.6, 2, Z + 3], [14.5, 2, Z + 7.5], 0.75, wood(0, 0.05), 0.7, 0.2));
  } else {
    P.push(box(-10, -2, -5, -1, Z, Z + 1.2, M(FUR, { grain: 0.1, tex: () => 0.08 }), 0.5, 0.2));
    for (let k = 0; k < 4; k++) P.push(rod([-9 + k * 2, -5.5, Z + 1.6], [-9 + k * 2, -0.5, Z + 1.6], 0.3, iron(k % 2 ? 0.25 : 0.05), 0.25, 0.05));
    P.push(box(2.5, 7.5, 1, 4, Z, Z + 1.5, flesh(0.02), 0.6, 0.2));
    for (let f = 0; f < 4; f++) P.push(rod([2.8, 1.5 + f * 0.75, Z + 0.9], [0.2 - f * 0.2, 1.2 + f * 0.9, Z + 0.7], 0.38, flesh(0.03), 0.32, 0.2));
    P.push(blob([7.8, 2.5, Z + 0.8], 0.7, 1.3, 0.7, M(RAW, { spec: 0.3 }), 0.2));
  }
  // the pail of blood beside it (a carved hole keeps the solid's material, so the pail says where the blood is)
  const pail: PMat = { ...bw(-0.02), sub: (x, y, z) => (z > 8 && Math.hypot(x - (A + 5), y - 1) < 3.2 ? blood : Math.abs((z % 4.5) - 0.5) < 0.5 ? iron(0.02) : undefined) };
  P.push(lathe([A + 5, 1], 0, 9.5, 4, (t) => 0.9 + t * 0.1, pail, 0.4));
  P.push({ ...lathe([A + 5, 1], 8.3, 11, 3.3, () => 1, M(OLDWOOD)), cut: true, k: 0.3 });
  P.push(lathe([A + 5, 1], 7.6, 8.4, 3.5, () => 1, blood, 0.2));
  return { prims: P, cast: 16, shadow: [{ u: 0, v: 0, r: 12, a: 0.28 }] };
}

// ---- stitching slab (72 x 56, model origin 30, 40): a villager with a beast's hide half sewn over them ----------------
export function slab(_v: number): PropModel {
  const P: Prim[] = [], eyes: { p: V3; col: number }[] = [], A = 20, B = 8, Z = 14;
  pool(P, 6, 5, 10, 55);
  const stone = (b = 0) => M(STONE, { grain: 0.14, tex: (x, y, z) => b + (noise3(x * 0.3, y * 0.3, z * 0.3) - 0.5) * 0.2 - (Math.floor(z) % 5 === 0 && z < Z - 4 ? 0.1 : 0) });
  for (const a of [-A + 4, A - 4]) P.push(box(a - 3, a + 3, -B + 2, B - 2, 0, Z - 3.6, stone(0), 0.9, 0.3));
  const top: PMat = { ...stone(0.06), sub: (x, y, z) => {
    if (z < Z - 0.8) return y > B - 0.6 && noise3(x * 0.5, z * 0.5, 53) > 0.62 ? blood : undefined;
    const gx = A - Math.abs(x), gy = B - Math.abs(y), e = Math.min(gx, gy);
    return e > 1.5 && e < 2.6 ? (noise3(x * 0.35, y, 52) > 0.45 ? blood : stone(-0.2)) : undefined;
  } };
  P.push(box(-A, A, -B, B, Z - 4, Z, top, 1.0, 0.3));
  P.push({ ...box(-A + 1.6, A - 1.6, -B + 1.6, B - 1.6, Z - 0.7, Z + 2, stone()), cut: true, k: 0.2 });
  P.push(box(-A + 2.6, A - 2.6, -B + 2.6, B - 2.6, Z - 1.5, Z, top, 0.6, 0.3));
  // the body along the slab (head to the far end), the hide sewn over it from the hips down with gut stitches
  P.push(blob([-7, 0, Z + 1.4], 6.5, 3.1, 1.9, flesh(0.02), 1.2));
  const furM: PMat = { ...M(FUR, { grain: 0.18, tex: (x, y, z) => (noise3(x * 0.8, y * 0.5, z) > 0.55 ? -0.12 : 0) }), sub: (x) => (Math.abs(x + 2.6) < 0.5 ? M([0x5a4a30, 0x8a7a58, 0xc8b890, 0xe0d4b0], { tex: (_x, y) => (Math.round(y * 2) % 2 ? 0.1 : -0.2) }) : undefined) };
  P.push(blob([5, 0, Z + 1.6], 8.5, 3.4, 2.1, furM, 1.2));
  for (const s of [-1, 1]) P.push(rod([8, s * 1.5, Z + 1.6], [13, s * 1.8, Z + 1.2], 1.3, furM, 1.1, 0.8));
  head(P, eyes, [-14.3, 0, Z + 2.2], 2.3, HAIR[0]);
  P.push(rod([-1, 5, Z + 1.1], [5, 6.5, Z + 1.1], 0.2, iron(0.3), 0.15, 0.05));
  P.push(rod([5, 6.5, Z + 1.1], [9, B + 0.6, Z - 3], 0.15, M([0x5a4a30, 0x8a7a58, 0xc8b890, 0xe0d4b0]), 0.15, 0.05));
  // a tallow stub on the far corner
  P.push(lathe([A - 3.2, -B + 2.2], Z, Z + 4, 0.9, (t) => 1 - t * 0.1, M(TALLOW, { grain: 0.08 }), 0.3));
  P.push(blob([A - 3.2, -B + 2.2, Z + 0.2], 1.5, 1.5, 0.5, M(TALLOW, { grain: 0.08, tex: () => -0.08 }), 0.3));
  eyes.push({ p: [A - 3.2, -B + 2.2, Z + 4.9], col: 0xffcc66 }, { p: [A - 3.2, -B + 2.2, Z + 5.8], col: 0xffe8a0 });
  return { prims: P, eyes, cast: 14, shadow: [{ u: 0, v: 0, r: 18, a: 0.28 }], halos: [{ p: [A - 3.2, -B + 2.2, Z + 5], r: 9, col: 0xffb050, a: 0.3 }] };
}

// ---- a head on a stake (22 x 64, feet at 11, 62): 0 a bearded man, 1 a woman with long hair -----------------------------
export function pike(v: number): PropModel {
  const P: Prim[] = [], eyes: { p: V3; col: number }[] = [];
  const stake: PMat = { ...wood(2), sub: (x, y, z) => (z > 30 && z < 47 && x + y > 0.6 && noise3(x, y * 2, z * 0.4 + v) > 0.45 ? blood : undefined) };
  P.push(rod([0, 0, 0], [0, 0, 47], 1.5, stake, 1.1, 0.3));
  P.push(rod([0, 0, 0], [0, 0, 2], 2.3, wood(2, -0.1), 1.8, 0.6));
  head(P, eyes, [0, 0, 50.5], 2.9, HAIR[v ? 1 : 0], v ? 6 : 0, !v);
  P.push(blob([0.2, 0.2, 47.2], 1.8, 1.8, 0.8, M(RAW, { spec: 0.3, grain: 0.15 }), 0.4));
  return { prims: P, eyes, cast: 48, shadow: [{ u: 0, v: 0, r: 2.5, a: 0.35 }] };
}

export const GORE3D = [
  { key: "dg_hook", w: 36, h: 74, frames: 3, ox: 18, oy: 72, model: hook, shadow: 0.5 },
  { key: "dg_cage", w: 50, h: 70, frames: 2, ox: 25, oy: 57, model: cage, shadow: 0.5 },
  { key: "dg_frame", w: 46, h: 66, frames: 2, ox: 23, oy: 63, model: frame, shadow: 0.5 },
  { key: "dg_block", w: 56, h: 46, frames: 2, ox: 24, oy: 34, model: block, shadow: 0.5 },
  { key: "dg_slab", w: 72, h: 56, frames: 1, ox: 30, oy: 40, model: slab, shadow: 0.5 },
  { key: "dg_pike", w: 22, h: 64, frames: 2, ox: 11, oy: 62, model: pike, shadow: 0.5 },
];
