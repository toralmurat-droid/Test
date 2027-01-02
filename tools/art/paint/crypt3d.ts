/**
 * The deep dungeons' big stone props (client/src/deepArt.ts) rebuilt as baked 3D props (Murat 2027-01-02: anything too
 * sharp or right-angled should look more real): the Lantern Crypt's sarcophagus (0 closed under a monk's effigy, 1 lid
 * shoved off onto the floor, bones in the dark) and the Undercity's fluted sandstone pillar (0 broken off, 1 under a
 * lotus capital). Same frames and model origins as the painted iso boxes, so dungeon.ts placement is unchanged.
 */
import { mat, hash3, noise3, type Mat, type Prim } from "./mob3d";
import { blob, box, rod, type PMat, type PropModel, type V3 } from "./prop3d";

const GREY = [0x121216, 0x1c1c22, 0x2c2c34, 0x3e3e48, 0x52525c, 0x686872, 0x80808a, 0x9a9aa2];
const SAND = [0x1e140c, 0x2a1e14, 0x46321e, 0x64482a, 0x84623a, 0xa47e4c, 0xc29c62, 0xdcb87c];
const BONE = [0x2e2a22, 0x5a5242, 0x7a705c, 0xb8ae94, 0xe2dac4];
const M = (pal: number[], o: Parameters<typeof mat>[1] = {}): Mat => mat(0, { ramp: pal, ...o });
/** Weathered stone: slow blotches, the odd chip, moss-dark where it meets the floor. */
const stone = (pal: number[], b = 0, seed = 0) => M(pal, { grain: 0.14, tex: (x, y, z) => b - (pal === SAND ? 0.2 : 0.1) + (noise3(x * 0.25 + seed, y * 0.25, z * 0.25) - 0.5) * 0.22 + (hash3(Math.floor(x * 1.5), Math.floor(y * 1.5), Math.floor(z * 1.5) + seed) < 0.03 ? -0.2 : 0) - (z < 1.2 ? 0.08 : 0) });

// ---- sarcophagus (64 x 52, model origin 30, 34) -------------------------------------------------------------------
export function sarcophagus(v: number): PropModel {
  const P: Prim[] = [], L = 26, W = 12;
  // the chest: a plinth course, the body with sunk panels along the long side, a moulded top edge
  const body: PMat = { ...stone(GREY, -0.02, 3), sub: (x, y, z) => {
    if (v === 1 && x > 1.4 && x < L - 1.4 && y > 1.4 && y < W - 1.4 && z < 10.2) return M(GREY, { tex: () => -0.55 }); // the dark inside
    if (y > W - 0.7 && z > 2 && z < 8 && ((x - 1.5) % 6 + 6) % 6 > 1.2 && x > 1.5 && x < L - 1.5) return stone(GREY, -0.14, 4); // panels
    return undefined;
  } };
  P.push(box(-0.6, L + 0.6, -0.6, W + 0.6, 0, 1.6, stone(GREY, -0.08, 2), 0.6, 0.2));
  P.push(box(0, L, 0, W, 1, 10, body, 0.8, 0.3));
  if (v === 0) {
    P.push(box(-1, L + 1, -1, W + 1, 10, 12.5, stone(GREY, -0.12, 6), 0.9, 0.3));
    // the effigy: a hooded monk lying with folded hands, the robe falling in folds to his feet
    const robe = stone(GREY, 0.08, 9);
    P.push(blob([13, 6, 13.4], 8.6, 3, 2.4, robe, 0.5));
    P.push(blob([4.2, 6, 14.2], 2.4, 2.4, 2.4, stone(GREY, 0.26, 9), 0.5)); // the hooded head
    P.push(blob([21.8, 6, 13.4], 1.7, 2.6, 2.2, robe, 0.5)); // the feet
    P.push(blob([10, 6.6, 15.6], 1.3, 1.6, 0.9, stone(GREY, 0.3, 9), 0.3)); // the folded hands
    for (let k = 0; k < 3; k++) P.push(rod([13.5 + k * 2.5, 3.4, 14.4], [14.5 + k * 2.5, 8.6, 14.4], 0.4, stone(GREY, 0.02, 9), 0.4, 0.3));
  } else {
    P.push({ ...box(1.2, L - 1.2, 1.2, W - 1.2, 2, 11, stone(GREY)), cut: true, k: 0.3 });
    for (let k = 0; k < 6; k++) P.push(rod([4 + k * 3, 3 + (k % 2) * 3, 2.4], [5.5 + k * 3, 5 + (k % 2) * 2.5, 2.4], 0.4, M(BONE, { grain: 0.1, tex: () => -0.15 }), 0.35, 0.1));
    P.push(blob([5, 6, 3], 1.5, 1.5, 1.4, M(BONE, { grain: 0.1, tex: () => -0.12 }), 0.2));
    // the lid shoved off onto the floor, cracked across, one end propped on the chest's plinth
    const lid: PMat = { ...stone(GREY, 0.02, 10), sub: (x, y) => (Math.abs(y - (W + 3) - (x - 4) / 5) < 0.35 && x > 4 && x < 16 ? M(GREY, { tex: () => -0.5 }) : undefined) };
    P.push(box(-4, L - 3, W + 1.5, W + 11, 0, 2.5, lid, 0.8, 0.3));
  }
  return { prims: P, cast: 12, shadow: [{ u: L / 2, v: W / 2 + 2, r: 16, a: 0.28 }] };
}

// ---- sandstone pillar (34 x 82, model origin 17, 72) ---------------------------------------------------------------
export function pillar(v: number): PropModel {
  const P: Prim[] = [], R = 5, top = v === 0 ? 38 + hash3(v, 1, 2) * 8 : 60;
  P.push(box(-R - 2, R + 2, -R - 2, R + 2, 0, 3, stone(SAND, 0.02, 20), 0.8, 0.3));
  P.push(rod([0, 0, 3], [0, 0, 4.4], R + 1.3, stone(SAND, 0.06, 20), R + 0.8, 0.6));
  // the shaft: twelve flutes, a slight swell, cracks; broken off in a jagged slope (0) or carried up to its capital (1)
  const shaft: PMat = { ...M(SAND, { grain: 0.14, tex: (x, y, z) => -0.2 + (noise3(x * 0.25 + 21, y * 0.25, z * 0.25) - 0.5) * 0.22 - Math.max(0, Math.cos(Math.atan2(y, x) * 12)) ** 2 * 0.16 }), sub: (x, y, z) => (noise3(x * 0.5, y * 0.5, z * 0.12) > 0.78 && noise3(x * 2, y * 2, z * 2) > 0.5 ? M(SAND, { tex: () => -0.45 }) : undefined) };
  const brk = (x: number, y: number) => top - (x - y) * 0.2 - noise3(x * 0.8, y * 0.8, 31) * 4.5;
  P.push({ m: shaft, k: 0.3, lo: [-R - 1, -R - 1, 3], hi: [R + 1, R + 1, top + 3], d: (x, y, z) => {
    const a = Math.atan2(y, x), t = (z - 3) / Math.max(1, top - 3), r = R * (1 + 0.04 * Math.sin(t * Math.PI)) - Math.max(0, Math.cos(a * 12)) ** 2 * 0.45;
    const side = Math.hypot(x, y) - r, cap = v === 0 ? z - brk(x, y) : z - top;
    return Math.max(side * 0.9, 3 - z, cap * 0.8);
  } });
  if (v === 1) {
    // the lotus capital: petals flaring out from the neck, a square abacus on top
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.2; P.push(rod([Math.cos(a) * (R - 1), Math.sin(a) * (R - 1), top - 1.5], [Math.cos(a) * (R + 1.6), Math.sin(a) * (R + 1.6), top + 3.6], 1.1, stone(SAND, 0.06 + (k % 2) * 0.08, 24), 1.5, 0.5)); }
    P.push(box(-R - 1.8, R + 1.8, -R - 1.8, R + 1.8, top + 3.8, top + 6, stone(SAND, 0.12, 25), 0.8, 0.3));
  } else {
    // rubble where the top fell
    for (let k = 0; k < 5; k++) { const a = hash3(k, 7, 3) * Math.PI * 2, d = R + 3 + hash3(k, 8, 3) * 4; P.push(blob([Math.cos(a) * d, Math.sin(a) * d, 0.6], 1.2 + hash3(k, 9, 3), 1 + hash3(k, 10, 3), 0.9, stone(SAND, 0.02, 26 + k), 0.2)); }
  }
  return { prims: P, cast: top, shadow: [{ u: 0, v: 0, r: 8, a: 0.3 }] };
}

export const CRYPT3D = [
  { key: "dp_sarc", w: 64, h: 52, frames: 2, ox: 30, oy: 34, model: sarcophagus, shadow: 0.5 },
  { key: "dp_pillar", w: 34, h: 82, frames: 2, ox: 17, oy: 72, model: pillar, shadow: 0.5 },
];
export type { V3 };
