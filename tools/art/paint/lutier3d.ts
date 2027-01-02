/**
 * Wren the lute-maker's stall rebuilt in 3D (Murat 2027-01-02: "start redrawing props one by one"; the old painted
 * bench and rack in client/src/lutierDraw.ts were flat front views, all right angles). Same palettes, same story: a
 * workbench with a lute half-built, clamp, plane, chisels, mallet, tonewood and shavings; a rack with three finished
 * lutes swaying on cords and a teal sign. Baked by tools/art/bake-props.ts; the client (lutierArt.ts LU3D) uses the
 * baked sheets when present and keeps the painted ones as the fallback.
 */
import { mat, hash3, type Mat, type Prim } from "./mob3d";
import { blob, box, grain, rod, type PropModel, type V3 } from "./prop3d";

const N = 12, TAU = Math.PI * 2;
const WOOD = [0x1c120a, 0x2e1e10, 0x45301a, 0x5e4426, 0x7a5a34, 0x94703f];
const IRON = [0x0e1014, 0x1c1f24, 0x2e3238, 0x464c54, 0x666e78, 0x929ca6, 0xc4ccd2, 0xeef2f4];
const BRASS = [0x241808, 0x3a2a10, 0x6a4c1c, 0x9a722c, 0xc89c44, 0xead07a, 0xfff0b8];
const LEATHER = [0x1a0f0a, 0x321e12, 0x4c2e1a, 0x6a4226, 0x8a5a34, 0xa47446];
const MAPLE = [0x3a2210, 0x5e3a1c, 0x8a5a2c, 0xb88048, 0xd9a868, 0xf0cc92];
const WALNUT = [0x120a06, 0x24160c, 0x3a2414, 0x54361e, 0x6e4a2a, 0x88603a];
const CHERRY = [0x2a0e08, 0x4a1a10, 0x6e2a18, 0x923c22, 0xb8583a, 0xd6805a];
const SHAVE = [0x6a5030, 0x8a6a3c, 0xb88c52, 0xdcb678, 0xf2d8a0];
const TEAL = [0x0a201e, 0x0e2a28, 0x16423e, 0x1f5c56, 0x2e7d74, 0x4aa094];

const M = (pal: number[], o: Parameters<typeof mat>[1] = {}): Mat => mat(0, { ramp: pal, ...o });
const wood = (axis: 0 | 1 | 2, pal = WOOD, bias = 0) => M(pal, { tex: (x, y, z) => grain(axis)(x, y, z) + bias, grain: 0.05 });
const iron = (bias = 0) => M(IRON, { spec: 0.55, shine: 16, tex: () => bias, grain: 0.05 });
const shave = M(SHAVE, { grain: 0.1 });

/**
 * A lute: pear body (centre c, half-length a along the neck, half-width b, depth d), neck and bent-back peg head going
 * along unit `dir`, the belly facing `up` (unit); a dark sound hole with a gold ring, a bridge and three strings.
 */
function lute(P: Prim[], c: V3, dir: V3, up: V3, a: number, b: number, d: number, pal: number[]) {
  const at = (s: number, h = 0): V3 => [c[0] + dir[0] * s + up[0] * h, c[1] + dir[1] * s + up[1] * h, c[2] + dir[2] * s + up[2] * h];
  const body = M(pal, { spec: 0.18, shine: 10, grain: 0.04 });
  // the pear: a big round back and a smaller shoulder toward the neck, melted together
  const side: V3 = [dir[1] * up[2] - dir[2] * up[1], dir[2] * up[0] - dir[0] * up[2], dir[0] * up[1] - dir[1] * up[0]];
  const ext = (ka: number, kb: number, kd: number): [number, number, number] => {
    // radii of an ellipsoid whose axes are dir / side / up, approximated in u, v, z (the lutes lie or hang on axes)
    const out: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < 3; i++) out[i] = Math.abs(dir[i]) * ka + Math.abs(side[i]) * kb + Math.abs(up[i]) * kd;
    return out;
  };
  const big = ext(a, b, d), small = ext(a * 0.55, b * 0.66, d * 0.85);
  P.push(blob(at(-a * 0.15), big[0], big[1], big[2], body, 0.5));
  P.push(blob(at(a * 0.55), small[0], small[1], small[2], body, 1.2));
  // sound hole and its inlaid ring, slightly proud of the belly so they read
  const hole = at(a * 0.25, d * 0.78), rh = ext(b * 0.2, b * 0.3, 0.35);
  P.push(blob(hole, rh[0] * 1.5, rh[1] * 1.5, rh[2], M(BRASS, { spec: 0.6, tex: () => 0.1 }), 0.1));
  P.push(blob(at(a * 0.25, d * 0.86), rh[0], rh[1], rh[2], M(WALNUT, { tex: () => -0.3 }), 0.05));
  // bridge, neck, fingerboard, peg head with pegs
  const br = at(-a * 0.55, d * 0.72);
  P.push(rod([br[0] - side[0] * b * 0.4, br[1] - side[1] * b * 0.4, br[2] - side[2] * b * 0.4], [br[0] + side[0] * b * 0.4, br[1] + side[1] * b * 0.4, br[2] + side[2] * b * 0.4], 0.5, M(WALNUT), 0.5, 0.1));
  const n0 = at(a * 1.05, d * 0.35), n1 = at(a * 2.5, d * 0.3);
  P.push(rod(n0, n1, 1.05, M(WALNUT, { tex: () => 0.15 }), 0.85, 0.4));
  const h0 = at(a * 2.55, d * 0.1), h1 = at(a * 3.05, -d * 0.5);
  P.push(rod(h0, h1, 1.2, M(pal, { tex: () => -0.05 }), 1.1, 0.4));
  for (const s of [-1, 1]) { const q = at(a * 2.8, -d * 0.2); P.push(rod([q[0], q[1], q[2]], [q[0] + side[0] * s * 2, q[1] + side[1] * s * 2, q[2] + side[2] * s * 2], 0.35, M(BRASS, { spec: 0.6 }), 0.35, 0.05)); }
  for (const o of [-0.55, 0, 0.55]) {
    const p0 = at(-a * 0.55, d * 0.86), p1 = at(a * 2.5, d * 0.5);
    P.push(rod([p0[0] + side[0] * o, p0[1] + side[1] * o, p0[2] + side[2] * o], [p1[0] + side[0] * o * 0.6, p1[1] + side[1] * o * 0.6, p1[2] + side[2] * o * 0.6], 0.13, M(IRON.slice(4)), 0.13, 0.02));
  }
}

// ---- the workbench (76 x 68, feet at 38, 50) ---------------------------------------------------------------------
export function bench(f: number): PropModel {
  const P: Prim[] = [], tw = Math.sin((f / N) * TAU);
  const L = 26, D = 7, top = 22;
  // the slab, a thick front edge, worn hollow in the middle
  P.push(box(-L, L, -D, D, top, top + 3.2, M(WOOD, { tex: (x, y, z) => grain(0)(x, y, z) + 0.12 - Math.max(0, 1 - Math.abs(x) / 14) * 0.08, grain: 0.06 }), 0.5, 0.2));
  // legs, splayed a touch, and a low shelf on stretchers
  for (const a of [-1, 1]) for (const b of [-1, 1]) P.push(rod([a * (L - 2.4), b * (D - 2), top], [a * (L - 1.2), b * (D - 1.2), 0.6], 1.35, wood(2, WOOD, -0.05), 1.5, 0.3));
  P.push(box(-L + 2, L - 2, -D + 1.5, D - 1.5, 6.5, 7.8, wood(0, WOOD, -0.08), 0.3, 0.2));
  for (const a of [-1, 1]) P.push(rod([a * (L - 2), -D + 1.5, 4], [a * (L - 2), D - 1.5, 4], 0.7, wood(1, WOOD, -0.1), 0.7, 0.2));
  // tonewood stacked on the shelf, each board a little askew
  for (let k = 0; k < 3; k++) { const o = (hash3(k, 3, 801) - 0.5) * 1.6; P.push(box(-19 + o, -3 + o, -4 - k * 0.2, 4 - k * 0.2, 7.8 + k * 1.4, 9 + k * 1.4, wood(0, MAPLE, 0.05 - k * 0.04), 0.25, 0.1)); }
  // a bucket of shavings under the right end
  P.push(rod([14, 0.5, 0], [14, 0.5, 5.6], 3.2, wood(2, WOOD, 0.02), 3.5, 0.3));
  P.push(rod([14, 0.5, 2], [14, 0.5, 2.6], 3.5, iron(-0.05), 3.6, 0.1));
  P.push(blob([14, 0.5, 5.6], 3, 3, 1.4, shave, 0.6));
  // the lute half-built, lying face up with the neck to the right, on a cloth pad
  P.push(box(-15, -1, -4.5, 4.5, top + 3.2, top + 3.8, M(TEAL, { grain: 0.05 }), 0.3, 0.1));
  lute(P, [-9, 0, top + 5.6], [1, 0, 0], [0, 0, 1], 5.5, 4.4, 1.7, MAPLE);
  // a bar clamp biting a rib at the left end
  P.push(rod([-22, -3, top + 3], [-22, -3, top + 11], 0.55, iron(0.05), 0.55, 0.1));
  P.push(rod([-22, -3, top + 11], [-16, -3, top + 11], 0.55, iron(0.08), 0.55, 0.1));
  P.push(rod([-16.5, -3, top + 11], [-16.5, -3, top + 5.2], 0.4, iron(0), 0.4, 0.1));
  P.push(box(-18, -15, -4.4, -1.6, top + 3.2, top + 5.2, M(LEATHER), 0.3, 0.1));
  P.push(box(-22.5, -16, -3.6, -2.4, top + 3.2, top + 4.2, wood(0, MAPLE, 0.1), 0.2, 0.05));
  // a hand plane with its tote, chisels fanned out, a mallet
  P.push(box(5, 13, 0.5, 4.5, top + 3.2, top + 6, wood(0, WOOD, 0.15), 0.5, 0.2));
  P.push(rod([6, 2.5, top + 6], [6.5, 2.5, top + 8.2], 0.9, M(LEATHER), 0.9, 0.3));
  P.push(box(8, 9, 0.8, 4.2, top + 6, top + 7, iron(0.05), 0.2, 0.05));
  for (let k = 0; k < 3; k++) {
    const v = -5.5 + k * 1.6, a0: V3 = [14 + k * 0.6, v, top + 3.7], a1: V3 = [21 + k * 0.3, v - 0.8, top + 3.7];
    P.push(rod(a0, [a0[0] + 3, v - 0.35, top + 3.7], 0.55, M(LEATHER, { tex: () => 0.05 }), 0.55, 0.1));
    P.push(rod([a0[0] + 3, v - 0.35, top + 3.7], a1, 0.32, iron(0.1), 0.3, 0.05));
  }
  P.push(rod([18, 4.5, top + 3.8], [24, 3.5, top + 3.8], 0.55, wood(0, MAPLE, 0.05), 0.55, 0.1));
  P.push(box(22.5, 25.5, 2, 5.5, top + 3.2, top + 6.2, wood(2, MAPLE, 0.05), 0.6, 0.2));
  // shavings: pale curls on the slab and the floor, twitching in the draught
  for (let i = 0; i < 11; i++) {
    const onTop = i < 6, u = onTop ? 0 + hash3(i, 1, 7) * 12 : -24 + hash3(i, 2, 7) * 50, v = onTop ? -5 + hash3(i, 3, 7) * 4 : -10 + hash3(i, 4, 7) * 20;
    const z = onTop ? top + 3.5 : 0.4, tw2 = tw * 0.25 * (i % 2 ? 1 : -1);
    P.push(blob([u + tw2, v, z], 1.1, 0.7, 0.45, shave, 0.2));
  }
  return { prims: P, shadow: [{ u: 0, v: 0, r: 24, a: 0.3 }], cast: top };
}

// ---- the rack: three finished lutes on cords (84 x 96, feet at 42, 76) ---------------------------------------------
export function rack(f: number): PropModel {
  const P: Prim[] = [], wind = Math.sin((f / N) * TAU + 1), H = 50, L = 24;
  P.push(box(-L - 3, L + 3, -4.5, 4.5, 0, 2.6, wood(0, WOOD, 0.05), 0.6, 0.2));
  for (const a of [-1, 1]) {
    P.push(rod([a * L, 0, 2], [a * (L - 0.3), 0, H + 1], 1.5, wood(2, WOOD, 0), 1.35, 0.3));
    P.push(rod([a * L, -3.5, 2.4], [a * L, 0, 14], 0.8, wood(2, WOOD, -0.08), 0.8, 0.3)); // a brace on each side
    P.push(rod([a * L, 3.5, 2.4], [a * L, 0, 14], 0.8, wood(2, WOOD, -0.08), 0.8, 0.3));
  }
  P.push(box(-L - 3.5, L + 3.5, -1.6, 1.6, H, H + 3, wood(0, WOOD, 0.12), 0.6, 0.2));
  // three lutes hanging by their peg heads, belly to the viewer's left side (+v), swaying in turn
  [MAPLE, WALNUT, CHERRY].forEach((pal, i) => {
    const u = -14 + i * 12, amp = (i === 1 ? -1 : 1) * 1.6, sw = wind * amp;
    P.push(rod([u, 0, H], [u, sw * 0.25, H - 7], 0.35, M(LEATHER), 0.35, 0.05));
    const c: V3 = [u, 1.2 + sw, 21];
    lute(P, c, [0, (sw * 0.25 - sw) / 22, 1], [0, 1, 0], 7, 5.4, 2, pal);
  });
  // a little sign: a gold lute on teal, hanging from the beam on two cords
  const su = L - 6, ss = wind * 0.5;
  for (const du of [-3, 3]) P.push(rod([su + du, 0, H], [su + du, ss, H - 5], 0.3, M(LEATHER), 0.3, 0.05));
  P.push(box(su - 4.5, su + 4.5, -0.6 + ss, 0.6 + ss, H - 14, H - 5, M(TEAL, { grain: 0.05 }), 0.5, 0.2));
  P.push(blob([su - 1, 0.9 + ss, H - 11], 2, 0.5, 2, M(BRASS, { spec: 0.6, tex: () => 0.1 }), 0.2));
  P.push(rod([su, 0.9 + ss, H - 10], [su + 3, 0.9 + ss, H - 7], 0.45, M(BRASS, { spec: 0.6 }), 0.45, 0.1));
  return { prims: P, shadow: [{ u: 0, v: 0, r: 20, a: 0.3 }], cast: H };
}

export const LUTIER3D = [
  { key: "lu_bench", w: 76, h: 68, frames: N, ox: 38, oy: 50, model: bench },
  { key: "lu_rack", w: 84, h: 96, frames: N, ox: 42, oy: 76, model: rack },
];
