/**
 * Brann's smithy (client/src/smithy.ts) rebuilt as baked 3D props (Murat 2027-01-02: "start redrawing props one by
 * one"; anything too sharp or right-angled should look more real). The painted forge, anvil, quench barrel, grindstone
 * and tool bench were flat screen drawings; these are models with the same frames and feet, so SMITHY_ORIGIN, the
 * forge's fire and flue points and the anvil's spark height stay as they are. The weapon rack was already modelled
 * (isoPaint) and stays painted. Flames, sparks and drips are painted over the bake (PropModel.overlay), like
 * the dungeon braziers. The painted sheets stay as the fallback.
 */
import { mat, hash3, noise3, type Mat, type Prim } from "./mob3d";
import { blob, box, cloth, grain, rod, type PMat, type PropModel, type V3 } from "./prop3d";

const N = 12, TAU = Math.PI * 2;
const STONE = [0x121116, 0x1e1c22, 0x2c2930, 0x3c383e, 0x4f4a4e, 0x655e5e, 0x7c7470];
const SOOT = [0x0c0b0e, 0x161418, 0x221f24, 0x302c30, 0x3c383e];
const WOOD = [0x1c120a, 0x2e1e10, 0x45301a, 0x5e4426, 0x7a5a34, 0x94703f];
const BARK = [0x18110c, 0x2a1e14, 0x3e2c1c, 0x524028, 0x665034];
const IRON = [0x0e1014, 0x1c1f24, 0x2e3238, 0x464c54, 0x666e78, 0x929ca6, 0xc4ccd2];
const LEATHER = [0x1a0f0a, 0x321e12, 0x4c2e1a, 0x6a4226, 0x8a5a34, 0xa47446];
const HOT = [0x2a0a06, 0x581008, 0x922008, 0xcc420e, 0xf2761c, 0xffb040, 0xffe08a, 0xfff6d0];
const COALS = [0x0e0a0a, 0x241210, 0x4a1408, 0x8a240a, 0xc8460e, 0xff8a26, 0xffc860];
const WATER = [0x080c10, 0x111a20, 0x1c2a30, 0x2c4046, 0x4a6266, 0x7a9496];
const CLOTH = [0x200c0c, 0x3a1414, 0x5a1e1a, 0x7a2c22, 0x963c2a];
const BRASS = [0x3a2a10, 0x6a4c1c, 0x9a722c, 0xc89c44, 0xead07a];
const GRIT = [0x2a2826, 0x3e3a36, 0x57514a, 0x726a60, 0x8c8378];
const SAND = [0x2a241e, 0x40372c, 0x5a4e3e, 0x766850, 0x948466, 0xb0a080];
const FIREC = [0x3a0f08, 0x6e1a0a, 0xa82c0c, 0xd84a12, 0xf2761c, 0xffa22e, 0xffcf52, 0xfff0a8, 0xfffbe8]; // bonfireArt FIRE
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dith = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];
const sm = (t: number) => t * t * (3 - 2 * t);
/** Value noise repeating every py steps in y (bonfireArt.vnoise), so rising fire loops over the animation. */
const vnoise = (x: number, y: number, py: number, s: number) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy), m = (v: number) => ((v % py) + py) % py;
  const a = hash3(ix, m(iy), s), b = hash3(ix + 1, m(iy), s), c = hash3(ix, m(iy + 1), s), d = hash3(ix + 1, m(iy + 1), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
};

const M = (pal: number[], o: Parameters<typeof mat>[1] = {}): Mat => mat(0, { ramp: pal, ...o });
const wood = (axis: 0 | 1 | 2, bias = 0, pal = WOOD) => M(pal, { tex: (x, y, z) => grain(axis)(x, y, z) + bias, grain: 0.05 });
const iron = (bias = 0) => M(IRON, { spec: 0.5, shine: 16, grain: 0.05, tex: () => bias - 0.15 });
const cut = (p: Prim, k = 0.4): Prim => ({ ...p, cut: true, k });
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** Dressed stone in courses (course height ch): block joints dark, lit top edges, chips, soot rising with `soot(z)`. */
const masonry = (seed: number, ch = 6, bias = 0, soot: (z: number) => number = () => 0) => (x: number, y: number, z: number) => {
  const row = Math.floor(z / ch), a = x + y + hash3(row, 3, seed) * 9, len = 7 + Math.floor(hash3(row, 4, seed) * 4);
  const col = Math.floor(a / len), fa = a - col * len, fb = z - row * ch;
  if (fa < 0.8 || fb < 0.7) return -0.42 + bias - soot(z);
  let v = (hash3(col, row, seed + 1) - 0.5) * 0.16 + bias - soot(z);
  if (fb > ch - 1.2) v += 0.06;
  if (noise3(x * 0.9, y * 0.9, z * 0.9) > 0.78) v -= 0.14;
  return v;
};
/** A round body about a vertical axis at (cu, cv): elliptic section ru x rv scaled by shape(t), t 0 at z0 .. 1 at z1. */
function lathe(cu: number, cv: number, z0: number, z1: number, ru: number, rv: number, shape: (t: number) => number, m: Mat, k = 0.6): Prim {
  const mx = Math.max(ru, rv) * 1.3 + 0.5;
  return { m, k, lo: [cu - mx, cv - mx, z0 - 0.5], hi: [cu + mx, cv + mx, z1 + 0.5], d: (x, y, z) => {
    const t = clamp((z - z0) / (z1 - z0)), side = (Math.hypot((x - cu) / ru, (y - cv) / rv) - shape(t)) * Math.min(ru, rv) * 0.9;
    return Math.max(side, z0 - z, z - z1);
  } };
}
/** A disc (wheel, lid) of radius r about an axis along u through c, half thickness h, edges rounded. */
function wheelU(c: V3, r: number, h: number, m: Mat, rr = 0.6): Prim {
  return { m, k: 0.3, lo: [c[0] - h - 0.5, c[1] - r - 0.5, c[2] - r - 0.5], hi: [c[0] + h + 0.5, c[1] + r + 0.5, c[2] + r + 0.5], d: (x, y, z) => {
    const a = Math.hypot(y - c[1], z - c[2]) - (r - rr), b = Math.abs(x - c[0]) - (h - rr);
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - rr;
  } };
}
/** A ring (horseshoe, hoop) of radius R and wire r in the plane spanned by e1, e2 about c, from angle a0 to a1. */
function arc(P: Prim[], c: V3, e1: V3, e2: V3, R: number, r: number, a0: number, a1: number, m: Mat, n = 8) {
  const at = (a: number): V3 => [c[0] + (e1[0] * Math.cos(a) + e2[0] * Math.sin(a)) * R, c[1] + (e1[1] * Math.cos(a) + e2[1] * Math.sin(a)) * R, c[2] + (e1[2] * Math.cos(a) + e2[2] * Math.sin(a)) * R];
  for (let i = 0; i < n; i++) P.push(rod(at(a0 + (a1 - a0) * i / n), at(a0 + (a1 - a0) * (i + 1) / n), r, m, r, 0.3));
}
/** Painted flame (the forge's old flame field) rising from screen point (cx, cy), half width hw, `gust` 0..1. */
function flames(px: (x: number, y: number, c: number) => void, cx: number, cy: number, hw: number, f: number, gust: number) {
  for (let y = Math.floor(cy - 24); y <= cy + 3; y++) for (let x = Math.floor(cx - hw); x <= cx + hw; x++) {
    const dx = (x - cx) / hw, hgt = cy - y;
    const n = vnoise(x * 0.32, y * 0.28 + (f / N) * 12, 12, 7);
    const t = n * (1 - Math.abs(dx) ** 1.6) - Math.max(0, hgt) / (12 + gust * 10) + 0.25 + gust * 0.12;
    if (t < 0.34) continue;
    const i = Math.min(FIREC.length - 1, Math.floor((t - 0.34) * 13 + dith(x, y) * 1.2));
    if (hgt < -1 && i < 3) continue;
    px(x, y, FIREC[Math.max(1, i)]);
  }
}

// ---- forge (132 x 132; hearth back corner on the ground at 50, 87, as painted) ------------------------------------
const FW = 46, FD = 32, FH = 22, PIT = { u0: 13, u1: 39, v0: 12, v1: 29 };
const blow = (f: number) => Math.max(0, Math.sin((f / N) * TAU));
const openAt = (f: number) => 0.45 + 0.55 * (0.5 + 0.5 * Math.cos((f / N) * TAU));

export function forge(f: number): PropModel {
  const P: Prim[] = [], gust = blow(f), open = openAt(f);
  const sootUp = (z: number) => Math.max(0, (z - 14) / 8) * 0.18;
  // the hearth: dressed stone, soot creeping up under the lip, a rim of bigger stones round the coal pit
  const top = M(STONE, { grain: 0.15, tex: (x, y) => ((Math.floor(x / 9) + Math.floor(y / 7)) % 2 ? -0.13 : -0.05) + (x > PIT.u0 - 3 && x < PIT.u1 + 3 && y > PIT.v0 - 3 && y < PIT.v1 + 3 ? 0.08 - (hash3(Math.floor((x + y) / 4), 1, 9) < 0.5 ? 0.08 : 0) : 0) });
  const coal = M(COALS, { emit: 0.32 + gust * 0.18, grain: 0.3, tex: (x, y) => {
    const cu = (x - 26) / 13, cv = (y - 20.5) / 8.5, edge = Math.max(Math.abs(cu), Math.abs(cv));
    return vnoise(x * 0.45, y * 0.45 + f * 0.5, 6, 3) * 0.45 + hash3(Math.floor(x / 2), Math.floor(y / 2), f >> 1) * 0.2 - edge * 0.35 + gust * 0.2 - 0.1;
  } });
  // the ash-pit arch's back glows from the coals above: hot at the floor, fading into soot up under the arch
  const glow = M(COALS, { emit: 0.1, grain: 0.35, tex: (x, _y, z) => 0.42 + gust * 0.12 - z * 0.065 - Math.abs(x - 23) / 11 * 0.25 + (hash3(Math.floor(x / 2), Math.floor(z / 2), (f >> 1) + 40) - 0.5) * 0.2 });
  // a carved hole keeps the solid's material, so the hearth itself says where the coals and the arch's glow are
  const hearth: PMat = { ...M(STONE, { grain: 0.12, tex: masonry(1, 6, -0.1, sootUp) }), sub: (x, y, z) => {
    if (z > FH - 5 && x > PIT.u0 - 0.5 && x < PIT.u1 + 0.5 && y > PIT.v0 + 1 && y < PIT.v1 + 0.5) return coal;
    if (((x - 23) / 11.6) ** 2 + ((y - FD - 1) / 7.6) ** 2 + ((z - 6) / 9.6) ** 2 < 1 && y < FD - 0.3) return glow;
    return z > FH - 0.8 ? top : undefined;
  } };
  P.push(box(0, FW, 0, FD, 0, FH, hearth, 1.0, 0.3));
  P.push(cut(box(PIT.u0, PIT.u1, PIT.v0, PIT.v1, FH - 3, FH + 4, M(SOOT, { tex: () => -0.1 }), 1.2), 0.8));
  // the coal bed, glowing brighter when the bellows blow; stray embers on the slab
  P.push(blob([26, 20.5, FH - 2.2], 12.2, 7.6, 1.6, coal, 0.4));
  for (let i = 0; i < 6; i++) P.push(blob([PIT.u0 + 2 + hash3(i, 1, 5) * 22, PIT.v0 + 2 + hash3(i, 2, 5) * 13, FH - 0.9], 1.6, 1.3, 1.1, coal, 0.2));
  // the ash-pit arch in the front face: an arched mouth with coals glowing at its back, voussoirs round it
  P.push(cut(blob([23, FD + 1, 6], 11, 7, 9, M(SOOT, { tex: () => -0.2 }), 0, 0.2), 0.5));
  P.push(blob([23, FD - 2, 0.2], 9, 3, 1.4, M(COALS, { emit: 0.3 + gust * 0.15, grain: 0.45, tex: (x) => 0.1 - Math.abs(x - 23) / 11 * 0.3 }), 0.4));
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (i / 8), c: V3 = [23 - Math.cos(a) * 11.6, FD + 0.3, 6 + Math.sin(a) * 9.6];
    P.push(box(c[0] - 1.5, c[0] + 1.5, c[1] - 0.8, c[1] + 0.8, c[2] - 1.3, c[2] + 1.3, M(STONE, { grain: 0.12, tex: () => (i % 2 ? 0.08 : 0) }), 0.6, 0.2));
  }
  // hood over the back of the hearth, its mantel lip, the chimney on it with a cap course; blackened by smoke
  const hood = M(STONE, { grain: 0.12, tex: masonry(3, 5, -0.13, (z) => Math.max(0, 1 - Math.abs(z - 28) / 10) * 0.12) });
  P.push(box(6, 34, 0, 13, FH, FH + 10.5, hood, 0.8, 0.5));
  P.push(box(5, 35, -0.5, 14, FH + 10, FH + 12.5, M(STONE, { grain: 0.1, tex: () => -0.02 }), 0.8, 0.3));
  P.push(box(13, 27, 2, 11, FH + 12, FH + 52, M(STONE, { grain: 0.12, tex: masonry(4, 5, -0.14, (z) => (z > 60 ? 0.05 : 0) + Math.max(0, (z - 40) / 30) * 0.08) }), 0.7, 0.4));
  P.push(box(12, 28, 1, 12, FH + 52, FH + 56, M(STONE, { grain: 0.1, tex: () => -0.04 }), 0.7, 0.3));
  P.push(cut(box(16, 24, 4.5, 8.5, FH + 53, FH + 60, M(SOOT, { tex: () => -0.3 }), 0.4), 0.2));
  // tongs, poker and a rake leaning on the front of the hearth
  {
    const lean = (u: number, top: number): [V3, V3] => [[u, FD + 4, 0], [u + 2.6, FD + 0.6, top]];
    let [a, b] = lean(1.5, 24);
    P.push(rod(a, b, 0.45, iron(0), 0.4, 0.1)); P.push(rod([a[0] + 1.5, a[1], 0], [b[0] - 0.8, b[1] + 0.2, b[2] - 0.5], 0.45, iron(0.05), 0.4, 0.1));
    P.push(blob([a[0] + 0.9, FD + 2.6, 10], 0.6, 0.6, 0.6, M(BRASS, { spec: 0.5 }), 0.1));
    [a, b] = lean(5, 23);
    P.push(rod([a[0], a[1], 0.5], [a[0] + 0.5, a[1] - 0.5, 5], 0.75, wood(2, 0.05), 0.7, 0.2));
    P.push(rod([a[0] + 0.5, a[1] - 0.5, 5], b, 0.42, iron(0.05), 0.4, 0.1));
    P.push(blob(b, 0.7, 0.7, 0.7, M(HOT, { emit: 0.35, tex: () => 0.05 }), 0.2));
    [a, b] = lean(8.5, 21);
    P.push(rod(a, b, 0.5, wood(2, 0.05), 0.45, 0.1));
    P.push(box(b[0] - 2.4, b[0] + 2.4, b[1] - 0.4, b[1] + 0.4, b[2] - 0.5, b[2] + 0.5, iron(0), 0.3, 0.2));
    for (const k of [-2, 0, 2]) P.push(rod([b[0] + k, b[1], b[2]], [b[0] + k, b[1] + 0.8, b[2] - 1.6], 0.28, iron(0.05), 0.2, 0.05));
  }
  // coal scuttle by the corner, heaped with coal, its bail handle up
  P.push(lathe(-5, FD + 2, 0, 7, 3.6, 3.6, (t) => 0.8 + t * 0.2, iron(-0.05), 0.4));
  P.push(blob([-5, FD + 2, 7], 3.5, 3.5, 1.8, M(SOOT, { grain: 0.5, tex: (x, y, z) => (hash3(Math.round(x * 1.5), Math.round(y * 1.5), Math.round(z * 1.5)) < 0.15 ? 0.35 : 0) }), 0.6));
  arc(P, [-5, FD + 2, 7], [0.7, -0.7, 0], [0, 0, 1], 3.6, 0.3, 0.2, Math.PI - 0.2, iron(0.05), 6);
  // bellows on a trestle to the right of the hearth, its nozzle in the fire; the top board is hinged at the nozzle
  const BV = 15, BZ = 6, U0 = 45, U1 = 76, width = (k: number) => 1.5 + 6 * Math.pow(Math.sin(Math.min(1, k * 1.05) * Math.PI * 0.62), 0.9);
  const K = (x: number) => clamp((x - (U0 + 3)) / (U1 - U0 - 3)), gap = (k: number) => 0.6 + k * 6.5 * open;
  for (const s of [0.35, 0.9]) { const u = U0 + (U1 - U0) * s; for (const dv of [-3, 3]) P.push(rod([u, BV + dv * 0.3, BZ - 0.5], [u + (s > 0.5 ? 1.5 : -1.5), BV + dv, 0], 0.55, wood(2, -0.05), 0.55, 0.2)); }
  P.push(rod([U0 - 4, BV, BZ + 1.5], [U0 + 4, BV, BZ + 1.2], 0.8, iron(0.05), 1.1, 0.3)); // nozzle
  const plate = (z0: (k: number) => number, th: number, m: Mat): Prim => ({ m, k: 0.3, lo: [U0 + 2, BV - 8, BZ - 1], hi: [U1 + 3, BV + 8, BZ + 12], d: (x, y, z) => {
    const k = K(x), zc = z0(k);
    return Math.max(Math.abs(y - BV) - width(k), Math.abs(z - zc) - th, U0 + 3 - x, x - U1) * 0.8;
  } });
  const board = M(WOOD, { grain: 0.06, tex: (x, y, z) => grain(0)(x, y, z) + (Math.floor(y / 3) % 2 ? -0.04 : 0.04) + 0.1 });
  P.push(plate(() => BZ, 0.6, board));
  const leather = M(LEATHER, { grain: 0.06, tex: (x, _y, z) => { const k = K(x), g = gap(k); return ((Math.floor(((z - BZ) / Math.max(0.5, g)) * Math.max(2, Math.round(g / 1.6)))) % 2 ? -0.22 : 0) - k * 0.05 - 0.08; } });
  P.push({ m: leather, k: 0.3, lo: [U0 + 2, BV - 8, BZ - 1], hi: [U1 + 1, BV + 8, BZ + 10], d: (x, y, z) => {
    const k = K(x), g = gap(k), w = width(k) * (0.8 + 0.12 * Math.sin(((z - BZ) / Math.max(0.5, g)) * Math.PI));
    return Math.max(Math.abs(y - BV) - w, BZ - z, z - (BZ + g), U0 + 3 - x, x - U1 + 1) * 0.8;
  } });
  const studs: PMat = { ...board, sub: (x, y) => { const k = K(x); return Math.abs(Math.abs(y - BV) - width(k) + 0.8) < 0.5 && Math.round(x) % 4 === 0 ? iron(0.3) : undefined; } };
  P.push(plate((k) => BZ + gap(k) + 0.6, 0.6, studs));
  const hz = BZ + gap(1) + 1.2;
  P.push(rod([U1 - 1, BV, hz], [U1 + 3, BV, hz], 0.7, wood(0, 0.08), 0.7, 0.2)); // handle
  // lever post with a counterweight stone, a rope down to the handle
  const LX = U1 + 5, LV = BV + 3, tilt = (open - 0.7) * 6;
  P.push(rod([LX, LV, 0], [LX, LV, 30], 0.9, wood(2, 0), 0.8, 0.3));
  const tip: V3 = [LX - 7, LV - 3, 30 - tilt], tail: V3 = [LX + 4, LV + 1.5, 30 + tilt * 0.6];
  P.push(rod(tip, tail, 0.6, wood(0, 0.05), 0.6, 0.2));
  P.push(blob([tail[0] + 0.5, tail[1] + 0.3, tail[2] - 2.6], 2.2, 2, 1.8, M(STONE, { grain: 0.15 }), 0.3));
  P.push(rod([U1 + 2.5, BV, hz + 0.5], [tip[0] + 0.3, tip[1], tip[2] - 0.3], 0.25, M([0x2e2418, 0x4a3c28, 0x6e5c40, 0x8a7654]), 0.25, 0.05));
  const sparks = [...Array(9)].map((_, i) => ({ k: ((f / N) + hash3(i, 1, 77)) % 1, i }));
  return {
    prims: P, cast: 30,
    halos: [{ p: [26, 20.5, FH + 2], r: 26, col: 0xff8a30, a: 0.35 + gust * 0.15 }],
    shadow: [{ u: FW / 2 + 8, v: FD / 2 + 4, r: 28, a: 0.3 }],
    overlay: (px, at) => {
      const [cx, cy] = at([26, 22.5, FH - 1]);
      flames(px, cx, cy, 14, f, gust);
      for (const { k, i } of sparks) {
        if (i > 5 && gust < 0.3 && k < 0.5) continue;
        const [sx, sy] = at([PIT.u0 + 4 + hash3(i, 2, 77) * (PIT.u1 - PIT.u0 - 8), PIT.v0 + 6 + hash3(i, 3, 77) * 8, FH]);
        px(sx + Math.sin(k * 5 + i) * 3 + k * 4, sy - 4 - k * 38, k < 0.4 ? HOT[7] : k < 0.75 ? HOT[5] : HOT[3]);
      }
    },
  };
}

// ---- anvil on its stump (42 x 37, feet at 27 x 0.74, 42 x 0.74, as painted) -------------------------------------
export function anvil(f: number): PropModel {
  const P: Prim[] = [], glow = 0.5 + 0.5 * Math.sin((f / N) * TAU), ST = 8;
  // oak stump: ridged bark, a flared foot, the cut top with rings and a scarred rim
  const bark: PMat = { ...M(BARK, { grain: 0.1, tex: (x, y, z) => (Math.sin(Math.atan2(y, x) * 11 + Math.floor(z / 2) * 0.8) > 0.5 ? -0.12 : 0.02) }), sub: (x, y, z) => {
    if (z < ST - 0.5) return undefined;
    const r = Math.hypot(x, y); return r > 5.3 ? undefined : M(WOOD, { grain: 0.05, tex: () => (Math.round(r * 1.6 + hash3(Math.floor(x), Math.floor(y), 3) * 0.6) % 2 ? -0.1 : 0.06) });
  } };
  P.push(lathe(0, 0, 0, ST, 6.2, 6.2, (t) => (t < 0.25 ? 1.12 - t * 0.5 : 1), bark, 0.5));
  for (const a of [0.6, 2.4, 4.1]) P.push(rod([Math.cos(a) * 5.5, Math.sin(a) * 5.5, 1.6], [Math.cos(a) * 8, Math.sin(a) * 8, 0.2], 1.2, M(BARK, { grain: 0.1 }), 0.5, 0.8));
  // the anvil: foot, waist, body with a hardy hole, the horn off the +u end, iron bands to the stump
  const anv = M(IRON.slice(0, 5), { spec: 0.4, shine: 14, grain: 0.08, tex: (x, y, z) => -0.22 + (noise3(x, y, z) > 0.75 ? -0.1 : 0) });
  P.push(box(-6, 3.6, -2.9, 2.9, ST, ST + 3.5, anv, 0.8, 0.8));
  P.push(box(-4.2, 2, -1.7, 1.7, ST + 3, ST + 8, anv, 0.6, 1.2));
  P.push(box(-7, 4.5, -2.4, 2.4, ST + 7.8, ST + 11.5, anv, 0.6, 1));
  P.push(rod([4, 0, ST + 10.4], [12, 0, ST + 9.8], 1.9, anv, 0.35, 1));
  P.push(box(-6.6, 4.2, -2.1, 2.1, ST + 11.1, ST + 11.6, M(IRON, { spec: 0.8, shine: 22, tex: () => 0.02 }), 0.3, 0.2)); // the polished face
  P.push(cut(box(-5.8, -4.8, -0.5, 0.5, ST + 10.5, ST + 12.5, M(IRON, { tex: () => -0.5 }), 0.2), 0.1));
  for (const u of [-5, 2.8]) P.push(box(u - 0.5, u + 0.5, -3.3, 3.3, ST - 1.5, ST + 1.2, iron(-0.05), 0.3, 0.2));
  // a blade on the face cooling from orange at the tip to black at the tang; tongs hold it
  const bz = ST + 11.9;
  P.push(box(-3.5, 2, -1, 0.1, bz - 0.35, bz + 0.35, iron(0.05), 0.2, 0.1));
  P.push(box(2, 9.5, -1, 0.1, bz - 0.35, bz + 0.35, M(HOT, { emit: 0.35 + glow * 0.12, tex: (x) => (x - 2) / 7.5 * 0.35 + glow * 0.08 }), 0.2, 0.2));
  P.push(rod([-3.5, -0.4, bz], [-9, -3.4, ST + 3], 0.32, iron(0), 0.32, 0.1));
  P.push(rod([-3.5, -0.6, bz - 0.3], [-8, -4.4, ST + 1], 0.32, iron(0.05), 0.32, 0.1));
  // a sledge leaning on the stump, scale and slag on the ground
  P.push(rod([6.5, 5.5, 0], [7.5, 3.6, 12.5], 0.55, wood(2, 0.05), 0.5, 0.1));
  P.push(box(5.6, 9.6, 2.6, 4.6, 11.5, 14, iron(0.05), 0.5, 0.2));
  for (let i = 0; i < 10; i++) { const a = hash3(i, 1, 90) * TAU, r = 8 + hash3(i, 2, 90) * 5; P.push(blob([Math.cos(a) * r, Math.sin(a) * r, 0.1], 0.6, 0.5, 0.3, M(i % 3 ? SOOT : IRON, { grain: 0.2 }), 0.1)); }
  return {
    prims: P, cast: 12, shadow: [{ u: 1, v: 1, r: 8, a: 0.3 }],
    overlay: (px, at) => { for (let i = 0; i < 3; i++) { const k = ((f / N) + i / 3) % 1; if (k > 0.8) continue; const [x, y] = at([8 + Math.sin(k * 6 + i) * 1.2, -0.5, bz + 1.5 + k * 7]); px(x, y, HOT[k < 0.4 ? 5 : 4]); } },
  };
}

// ---- quench barrel (34 x 53, feet at 19 x 0.84, 54 x 0.84) -------------------------------------------------------
export function quench(f: number): PropModel {
  const P: Prim[] = [], R = 6.2, TOP = 16.5;
  const ph = f / N;
  const water = M(WATER, { spec: 0.6, shine: 20, grain: 0.05, tex: (x, y) => {
    const r = Math.hypot(x, y) / (R - 0.8);
    return -0.05 + (Math.abs(r - (ph * 0.8 + 0.05)) < 0.07 || Math.abs(r - ((ph + 0.5) % 1) * 0.8 - 0.05) < 0.06 ? 0.25 : 0);
  } });
  const staveM: PMat = { ...M(WOOD, { grain: 0.06, tex: (x, y, z) => {
    const a = (Math.atan2(y, x) / TAU + 1) * 14, s = Math.floor(a), seam = a - s;
    return (hash3(s, 1, 8) - 0.5) * 0.14 + (seam < 0.12 ? -0.2 : 0) - (z < 3 ? (3 - z) * 0.05 : 0) + (noise3(x * 1.5, y * 1.5, z * 0.6) > 0.8 ? -0.1 : 0);
  } }), sub: (x, y, z) => {
    if (z > TOP - 2.8 && z < TOP - 0.2 && Math.hypot(x, y) < R - 1.1) return water; // a carved hole keeps the solid's material
    return [0.12, 0.45, 0.84].some((h) => Math.abs(z / TOP - (1 - h)) < 0.045) ? iron(-0.05) : undefined;
  } };
  P.push(lathe(0, 0, 0, TOP, R, R, (t) => 1 + Math.sin(t * Math.PI) * 0.13, staveM, 0.5));
  P.push(cut(lathe(0, 0, TOP - 2.2, TOP + 2, R - 0.9, R - 0.9, () => 1.04, M(WOOD, { tex: () => -0.2 })), 0.3));
  // the dark water, a slow ripple ring going out, a spot of light now and then
  P.push(lathe(0, 0, TOP - 2.6, TOP - 1.4, R - 0.7, R - 0.7, () => 1.02, water, 0.2));
  // a hilt standing in the water where a blade cools, the ladle hooked over the rim
  P.push(rod([1.5, -1, TOP - 2], [1.8, -1.2, TOP + 5], 0.45, M(LEATHER), 0.4, 0.1));
  P.push(box(0.2, 3.4, -1.5, -0.8, TOP + 1.6, TOP + 2.3, M(BRASS, { spec: 0.5 }), 0.3, 0.1));
  P.push(blob([1.85, -1.2, TOP + 5.6], 0.7, 0.7, 0.7, M(BRASS, { spec: 0.5 }), 0.1));
  P.push(rod([-3.8, 3.4, TOP + 0.6], [-5, 6.5, TOP - 8], 0.4, wood(2, 0.05), 0.4, 0.2));
  P.push(blob([-5.2, 7, TOP - 9.4], 1.6, 1.6, 1.3, iron(0), 0.3));
  return {
    prims: P, cast: 14, shadow: [{ u: 1, v: 1, r: 8, a: 0.3 }],
    // steam is a particle puff (npcs.ts quenchSteam): a painted wisp gets the sheet's outline and reads as specks
  };
}

// ---- grindstone (52 x 50, feet at 24, 42) -----------------------------------------------------------------------
export function grind(f: number): PropModel {
  const P: Prim[] = [], ph = (f / N) * TAU, C: V3 = [0, 0, 13], R = 9;
  // the water trough along v under the wheel
  const trough: PMat = { ...wood(1, -0.02), sub: (x, y, z) => (z > 3.4 && z < 4.4 && Math.abs(x) < 2.6 && Math.abs(y) < 9.5 ? troughWater : undefined) };
  const troughWater = M(WATER, { spec: 0.6, shine: 20, tex: (_x, y) => (Math.abs(y - Math.sin(ph) * 5) < 1 ? 0.2 : -0.05) });
  P.push(box(-3.6, 3.6, -10.5, 10.5, 0, 5.5, trough, 0.7, 0.3));
  P.push(cut(box(-2.4, 2.4, -9.3, 9.3, 4, 7, M(WOOD, { tex: () => -0.2 }), 0.5), 0.3));
  P.push(box(-2.5, 2.5, -9.4, 9.4, 3.6, 4.1, troughWater, 0.2, 0.1));
  // A-frames either side of the wheel, the axle through it
  for (const u of [-3.4, 3.4]) for (const dv of [-1, 1]) P.push(rod([u, dv * 8, 0], [u, dv * 0.4, C[2] + 0.5], 0.8, wood(2, 0), 0.7, 0.3));
  for (const u of [-3.4, 3.4]) P.push(rod([u, -5, 4.6], [u, 5, 4.6], 0.5, wood(1, -0.05), 0.5, 0.2));
  P.push(rod([-5, 0, C[2]], [6.2, 0, C[2]], 0.75, iron(0.05), 0.75, 0.2));
  // the sandstone wheel: worn bright at the rim, a worn ring, chalk marks and chips turning with it
  const stone = M(SAND, { grain: 0.1, tex: (_x, y, z) => {
    const dy = y - C[1], dz = z - C[2], r = Math.hypot(dy, dz) / R, a = Math.atan2(dz, dy) - ph;
    let v = 0;
    if (r > 0.9) v += 0.12;
    if (Math.abs(r - 0.62) < 0.05) v -= 0.12;
    if (Math.abs(Math.sin(a * 2)) < 0.12 && r > 0.35) v -= 0.18;
    if (hash3(Math.round(Math.cos(a) * r * 5), Math.round(Math.sin(a) * r * 5), 3) < 0.15) v -= 0.1;
    if ((Math.round(Math.atan2(dz, dy) * 5 + ph * 3) % 4 + 4) % 4 === 0 && r > 0.95) v -= 0.15;
    return v;
  } });
  P.push(wheelU(C, R, 1.9, stone, 0.9));
  P.push(wheelU([2.1, 0, C[2]], 1.6, 0.4, iron(0.05), 0.3));
  // the crank going round on the near end, its wooden handle
  const cr: V3 = [6.2, Math.cos(ph) * 3.6, C[2] + Math.sin(ph) * 3.6];
  P.push(rod([6.2, 0, C[2]], cr, 0.45, iron(0), 0.45, 0.2));
  P.push(rod(cr, [cr[0] + 3.4, cr[1], cr[2]], 0.6, wood(0, 0.05), 0.6, 0.2));
  // a blade resting across the trough to be sharpened next
  P.push(box(-1.5, 7.5, 7.5, 8.2, 5.6, 5.9, iron(0.15), 0.15, 0.1));
  P.push(box(-3.5, -1.5, 7.4, 8.3, 5.5, 6, M(LEATHER), 0.2, 0.1));
  P.push(box(-1.7, -1.3, 6.5, 9.2, 5.4, 6.1, M(BRASS, { spec: 0.5 }), 0.15, 0.1));
  return {
    prims: P, cast: 20, shadow: [{ u: 2, v: 2, r: 11, a: 0.3 }],
    overlay: (px, at) => { const k = (f % 4) / 4, [x, y] = at([0, 1.5, C[2] - R - 0.4]); px(x, y + Math.round(k * 4), WATER[5]); },
  };
}

// ---- tool bench and coal heap (84 x 70, feet at 46, 58) -----------------------------------------------------------
export function bench(f: number): PropModel {
  const P: Prim[] = [], ph = (f / N) * TAU;
  const BU0 = -28, BU1 = 12, BV0 = -12.5, BV1 = -9.5, BH = 34;
  // the tool board: upright planks on two posts, a shingle roof keeping the rain off
  P.push(box(BU0, BU1, BV0, BV1, 0, BH, M(WOOD, { grain: 0.06, tex: (x, y, z) => { const pl = Math.floor((x - BU0) / 6); return -0.08 + (hash3(pl, 1, 12) - 0.5) * 0.14 - (((x - BU0) % 6) < 0.8 ? 0.16 : 0) + grain(2, 0.1)(x, y, z) - Math.max(0, (z - 26) / 8) * 0.06; } }), 0.6, 0.2));
  for (const u of [BU0 + 1, BU1 - 1]) P.push(rod([u, BV0 + 1.5, 0], [u, BV0 + 1.5, BH + 4], 1, wood(2, -0.05), 0.9, 0.3));
  P.push(cloth([BU0 - 2.5, BV0 - 2, BH + 5], [BU1 - BU0 + 5, 0, 0], [0, 6.5, -3.2], M(WOOD, { grain: 0.08, tex: (x, y) => { const row = Math.floor((y - BV0 + 2) / 2), sh = Math.floor((x + (row % 2) * 2) / 4); return (hash3(sh, row, 31) - 0.5) * 0.18 - (((x + (row % 2) * 2) % 4 + 4) % 4 < 0.6 ? 0.14 : 0) + (row === 3 ? 0.06 : 0) - 0.2; } }), (s, t) => Math.sin(t * 9) * 0.25 + hash3(Math.floor(s * 11), Math.floor(t * 4), 5) * 0.3, () => true, 0.8));
  // tools on pegs: a hammer, tongs, a cross-pein hammer, a file, two horseshoes (one swinging on its nail)
  const FV = BV1 + 0.7;
  const peg = (u: number, z: number) => P.push(rod([u, BV1, z], [u, FV + 0.5, z], 0.3, iron(0.1), 0.3, 0.05));
  peg(BU0 + 5, 27); P.push(rod([BU0 + 5, FV, 27], [BU0 + 5, FV, 17], 0.5, wood(2, 0.05), 0.5, 0.1)); P.push(box(BU0 + 3.2, BU0 + 6.8, FV - 0.7, FV + 0.7, 26.2, 28.2, iron(0.05), 0.4, 0.2));
  peg(BU0 + 11, 28); P.push(rod([BU0 + 11, FV, 28], [BU0 + 9.6, FV, 16], 0.35, iron(0), 0.3, 0.1)); P.push(rod([BU0 + 11.3, FV, 28], [BU0 + 12.8, FV, 16], 0.35, iron(0.05), 0.3, 0.1));
  peg(BU0 + 17, 27); P.push(rod([BU0 + 17, FV, 27], [BU0 + 17, FV, 18], 0.5, wood(2, 0.05), 0.5, 0.1)); P.push(rod([BU0 + 15.2, FV, 27.6], [BU0 + 19.4, FV, 27.2], 0.75, iron(0.05), 0.35, 0.3));
  peg(BU0 + 23, 28); P.push(rod([BU0 + 23, FV, 28], [BU0 + 23, FV, 25.5], 0.45, wood(2, 0.05), 0.45, 0.1)); P.push(box(BU0 + 22.6, BU0 + 23.4, FV - 0.3, FV + 0.3, 17, 25.5, M(IRON, { grain: 0.4, tex: (_x, _y, z) => (Math.round(z * 2) % 2 ? 0.05 : -0.1) }), 0.15, 0.1));
  for (let k = 0; k < 2; k++) {
    const u = BU0 + 29 + k * 6, sw = k === 1 ? Math.sin(ph) * 0.5 : 0;
    peg(u, 27);
    arc(P, [u, FV + 0.4, 24.6], [Math.cos(sw), 0, Math.sin(sw)], [-Math.sin(sw), 0, Math.cos(sw)], 2.2, 0.45, -Math.PI * 0.25 + Math.PI, Math.PI * 2.25, iron(0.05), 8);
  }
  // the bench in front of the board, on four legs with a stretcher
  const top = 13;
  P.push(box(-22, 16, -9.5, 2, top - 2.5, top, M(WOOD, { grain: 0.06, tex: (x, y, z) => grain(0)(x, y, z) + (Math.floor((y + 10) / 4) % 2 ? -0.05 : 0.04) - 0.04 }), 0.6, 0.2));
  for (const [u, v] of [[-20.5, 0.5], [14.5, 0.5], [14.5, -8], [-20.5, -8]]) P.push(rod([u, v, top - 2.5], [u + (u < 0 ? -0.4 : 0.4), v + (v > 0 ? 0.4 : -0.3), 0], 0.95, wood(2, -0.03), 1.05, 0.3));
  P.push(rod([-20.5, 0.5, 3.5], [14.5, 0.5, 3.5], 0.6, wood(0, -0.08), 0.6, 0.2));
  // on it: an ingot stack, a horseshoe still glowing on the shaping block, a stone mug
  for (let k = 0; k < 3; k++) { const o = (k % 2) * 1.5; P.push(box(-15 + o, -10 + o, -5.5 + k * 0.2 - o * 0.5, -3 + k * 0.2 - o * 0.5, top + k * 1.3, top + 1.2 + k * 1.3, iron(0.08 - k * 0.03), 0.3, 0.1)); }
  P.push(box(-1.5, 4, -6, -1.5, top, top + 1.4, M(STONE, { grain: 0.15 }), 0.5, 0.2));
  arc(P, [1.2, -3.8, top + 1.9], [1, 0, 0], [0, 1, 0], 1.9, 0.5, -Math.PI * 0.2, Math.PI * 1.2, M(HOT, { emit: 0.35 + Math.sin(ph) * 0.08, tex: () => 0.05 }), 8);
  P.push(lathe(10, -4, top, top + 3.6, 1.4, 1.4, (t) => 1 - t * 0.1, M(GRIT, { grain: 0.15 }), 0.3));
  arc(P, [10, -5.6, top + 1.8], [0, -1, 0], [0, 0, 1], 0.9, 0.3, -Math.PI / 2, Math.PI / 2, M(GRIT), 4);
  // iron bar stock leaning on the board's end
  for (let k = 0; k < 3; k++) P.push(rod([BU1 + 2 + k * 1.2, BV1 + 3 + k * 0.6, 0], [BU1 - 0.5 + k * 1.3, BV1 + 0.5, 24 - k * 2], 0.5, iron(0.05 - k * 0.04), 0.5, 0.1));
  // the coal heap in front: a pile of lumps, a few catching the light, a shovel stuck in it
  const coal = M(SOOT, { grain: 0.35, spec: 0.35, shine: 10, tex: (x, y, z) => (hash3(Math.round(x * 0.9), Math.round(y * 0.9), Math.round(z * 0.9)) < 0.12 ? 0.18 : -0.05) });
  const HU = -19, HV = 11;
  P.push(blob([HU, HV, 0], 8.5, 7, 6, coal, 0.6, 0));
  for (let i = 0; i < 22; i++) {
    const a = hash3(i, 1, 50) * TAU, r = Math.sqrt(hash3(i, 2, 50)) * 7.5, u = HU + Math.cos(a) * r, v = HV + Math.sin(a) * r * 0.82;
    const z = 6 * Math.sqrt(Math.max(0, 1 - (r / 8.5) ** 2)), lr = 1.2 + hash3(i, 4, 50) * 1.1;
    P.push(blob([u, v, z], lr * 1.15, lr, lr * 0.8, coal, 0.4));
  }
  P.push(rod([HU + 1, HV + 1, 4], [HU - 2, HV - 3, 20], 0.5, wood(2, 0.05), 0.5, 0.1));
  P.push(box(HU + 0.2, HU + 3.2, HV + 0.6, HV + 1.6, 1, 5, iron(0.05), 0.4, 0.2));
  return { prims: P, cast: 24, shadow: [{ u: -6, v: -2, r: 26, a: 0.3 }] };
}

// the anvil and barrel sheets were drawn on bigger design grids and shrunk; their feet sit at the same fractions
const AW = Math.ceil(56 * 0.74), AH = Math.ceil(50 * 0.74), QW = Math.ceil(40 * 0.84), QH = Math.ceil(62 * 0.84);
export const SMITHY3D = [
  { key: "sm_forge", w: 132, h: 132, frames: N, ox: 50, oy: 87, model: forge },
  { key: "sm_anvil", w: AW, h: AH, frames: N, ox: (27 / 56) * AW, oy: (42 / 50) * AH, model: anvil },
  { key: "sm_quench", w: QW, h: QH, frames: N, ox: (19 / 40) * QW, oy: (54 / 62) * QH, model: quench },
  { key: "sm_grind", w: 52, h: 50, frames: N, ox: 24, oy: 42, model: grind },
  { key: "sm_bench", w: 84, h: 70, frames: N, ox: 46, oy: 58, model: bench },
];
