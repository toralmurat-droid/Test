/**
 * The armourers' wares (client/src/armoury.ts, shared/npcs.ts NPC_DECOR "ar_*") rebuilt as baked 3D props (Murat
 * 2027-01-02: "start redrawing props one by one"; anything too sharp or right-angled should look more real). Same
 * three village looks and frame sizes as the painted ones: Oakvale steel mail and an oxblood tabard, Saltmere riveted
 * sea-leather with blued iron, Kel Ashar brass scale under indigo and linen. The coat is now a rounded body of
 * blended shapes instead of a lathe, the shields are dished and hang on real loops, the boots have toes. A glint
 * sweeps over the metal and the cloth stirs, as before. Same feet, so armouryOrigin() needs no change.
 */
import { mat, hash3, type Mat, type Prim } from "./mob3d";
import { blob, box, cloth, grain, rod, type PMat, type PropModel, type V3 } from "./prop3d";

const N = 12, TAU = Math.PI * 2;
const WOOD = [0x1c120a, 0x2e1e10, 0x45301a, 0x5e4426, 0x7a5a34, 0x94703f];
const IRON = [0x0e1014, 0x1c1f24, 0x2e3238, 0x464c54, 0x666e78, 0x929ca6, 0xc4ccd2, 0xeef2f4];
const BLUED = [0x0a0e14, 0x141c26, 0x22303e, 0x334656, 0x4c6476, 0x708a9a, 0x9cb4c0, 0xdceaee];
const BRASS = [0x241808, 0x3a2a10, 0x6a4c1c, 0x9a722c, 0xc89c44, 0xead07a, 0xfff0b8, 0xfffbe6];
const LEATHER = [0x1a0f0a, 0x321e12, 0x4c2e1a, 0x6a4226, 0x8a5a34, 0xa47446];
const SEALEATHER = [0x120c0a, 0x221814, 0x36261e, 0x4a3628, 0x604834, 0x7a5e44];
const OXBLOOD = [0x1e0808, 0x3a1010, 0x5a1a18, 0x7a2620, 0x96382a];
const SEA = [0x081418, 0x10262c, 0x1a3a42, 0x285058, 0x3a6a70, 0x568a8c];
const INDIGO = [0x0c0a1c, 0x16143a, 0x221f56, 0x302e72, 0x46468e];
const LINEN = [0x4a443a, 0x6e665a, 0x948a78, 0xbab09a, 0xdcd4c0, 0xf2ecdc];
const GOLD = 0xe0b440;

type Coat = "mail" | "brig" | "scale";
interface Style {
  metal: number[]; coatPal: number[]; coat: Coat; cloth: number[]; leather: number[];
  helm: "bascinet" | "kettle" | "spike"; emblem: number; shields: ("kite" | "round" | "buckler")[];
}
const STYLES: Record<string, Style> = {
  oak: { metal: IRON, coatPal: IRON, coat: "mail", cloth: OXBLOOD, leather: LEATHER, helm: "bascinet", emblem: GOLD, shields: ["kite", "round"] },
  salt: { metal: BLUED, coatPal: SEALEATHER, coat: "brig", cloth: SEA, leather: SEALEATHER, helm: "kettle", emblem: 0xd8e4e0, shields: ["round", "buckler"] },
  sand: { metal: BRASS, coatPal: BRASS, coat: "scale", cloth: INDIGO, leather: LEATHER, helm: "spike", emblem: 0xf2ecdc, shields: ["round", "kite"] },
};

/** Upright round disc (a plinth, a ring): radius r from z0 to z1, edges rounded by rr. */
function disc(r: number, z0: number, z1: number, m: Mat, rr = 0.6, k = 0.4): Prim {
  const zc = (z0 + z1) / 2, hz = (z1 - z0) / 2 - rr;
  return { m, k, lo: [-r - 0.5, -r - 0.5, z0 - 0.5], hi: [r + 0.5, r + 0.5, z1 + 0.5], d: (x, y, z) => {
    const a = Math.hypot(x, y) - (r - rr), b = Math.abs(z - zc) - hz;
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - rr;
  } };
}
/** A body turned about the z axis with an elliptic section (radii ru, rv times shape(t), t = 0 at z0 .. 1 at z1). */
function lathe(z0: number, z1: number, ru: number, rv: number, shape: (t: number) => number, m: Mat, k = 0.6): Prim {
  return { m, k, lo: [-ru * 1.2 - 0.5, -rv * 1.2 - 0.5, z0 - 0.5], hi: [ru * 1.2 + 0.5, rv * 1.2 + 0.5, z1 + 0.5], d: (x, y, z) => {
    const t = Math.min(1, Math.max(0, (z - z0) / (z1 - z0))), side = (Math.hypot(x / ru, y / rv) - shape(t)) * rv * 0.9;
    return Math.max(side, z0 - z, z - z1);
  } };
}
const M = (pal: number[], o: Parameters<typeof mat>[1] = {}): Mat => mat(0, { ramp: pal, ...o });
const wood = (axis: 0 | 1 | 2, bias = 0) => M(WOOD, { tex: (x, y, z) => grain(axis)(x, y, z) + bias, grain: 0.05 });

/**
 * A bright band that sweeps across the frame in the first frames of the loop, then rests (same timing as the painted
 * glint): (ox, oy) = the frame's feet, so the band sits where it did on the painted sheet.
 */
const glint = (f: number, ox: number, oy: number) => (x: number, y: number, z: number) => {
  const sx = ox + x - y, sy = oy + (x + y) / 2 - z, d = Math.abs(sx + sy * 0.6 - (-20 + f * 16));
  return d < 1.2 ? 0.32 : d < 2.6 ? 0.16 : 0;
};
const metal = (pal: number[], gl: (x: number, y: number, z: number) => number, bias = 0, pat?: (x: number, y: number, z: number) => number) =>
  M(pal, { spec: 0.5, shine: 18, grain: 0.04, tex: (x, y, z) => bias - 0.22 + gl(x, y, z) + (pat ? pat(x, y, z) : 0) });

// ---- the armour stand (46 x 84, feet at 23, 77) -------------------------------------------------------------------
// The mannequin faces down-left (+v): its shoulders run along u, the viewer sees its front and its right side.
function stand(s: Style) {
  return (f: number): PropModel => {
    const P: Prim[] = [], wind = Math.sin((f / N) * TAU), gl = glint(f, 23, 77);
    // turned plinth: a wide disc, a ring, the post
    P.push(disc(7.5, 0, 2.4, wood(0, -0.1), 0.8));
    P.push(disc(5.2, 2.2, 3.6, wood(0, 0.05), 0.6, 0.6));
    P.push(rod([0, 0, 3], [0, 0, 60], 1.15, wood(2, 0), 1.0, 0.3));
    // the coat: chest, waist and skirt melted together, broad at the shoulders, pulled in at the belt, flaring at the hem
    const zb = 34.3;
    const pat: (x: number, y: number, z: number) => number =
      s.coat === "mail" ? (x, y, z) => ((Math.floor((x + y) * 0.9) + Math.floor(z * 1.3)) % 2 ? 0.1 : -0.08)
      : s.coat === "brig" ? (_x, _y, z) => (Math.floor(z * 0.9) % 5 === 4 ? -0.14 : 0)
      : (x, y, z) => { const row = Math.floor(z * 0.9); return -(((row % 3) + 3) % 3) * 0.1 + ((Math.floor((x - y) * 0.7) + (Math.floor(row / 3) % 2 ? 2 : 0)) % 4 === 0 ? -0.15 : 0.05); };
    const coatM: PMat = s.coat === "brig"
      ? { ...M(s.coatPal, { grain: 0.05, tex: pat }), sub: (x, y, z) => (Math.floor(z * 0.9) % 5 === 2 && (Math.floor((x - y) * 0.5) + Math.floor(z * 0.18)) % 3 === 0 && y > -1 ? metal(BRASS, gl, 0.25) : undefined) }
      : metal(s.coatPal, gl, 0, pat);
    // radius along the height: flared hem, pulled in at the belt (t 0.42), broad chest, shoulders rolling over at the top
    const rad = (t: number) => t > 0.86 ? 1 - ((t - 0.86) / 0.14) ** 2 * 0.55 : t > 0.42 ? 0.74 + (t - 0.42) / 0.44 * 0.26 : 0.74 + ((0.42 - t) / 0.42) ** 1.3 * 0.2;
    P.push(lathe(20, 55, 7.6, 4.6, rad, coatM));
    // a collar ring where the post leaves the coat
    P.push(rod([0, 0, 54], [0, 0, 55.6], 2.6, metal(s.coatPal, gl, 0.05), 2.1, 0.4));
    // belt and buckle
    P.push(blob([0, -0.2, zb], 5.9, 3.8, 1.25, M(s.leather, { grain: 0.06 }), 0.3));
    P.push(box(-1.2, 1.2, 3.3, 4.1, zb - 1.2, zb + 1.2, metal(BRASS, gl, 0.2), 0.35, 0.1));
    // pauldrons: three overlapping lames over each shoulder, domes only
    for (const side of [-1, 1]) for (let lame = 0; lame < 3; lame++) {
      const c: V3 = [side * (6.3 + lame * 0.45), 0.3, 53 - lame * 2];
      P.push(blob(c, 3.2 - lame * 0.35, 3.5 - lame * 0.3, 2.2, metal(s.metal, gl, 0.05 - lame * 0.08), 0.3, c[2] - 1.1));
    }
    if (s.helm === "bascinet") {
      // Oakvale: a tabard down the front with a gold cross, its lower half lifting in the wind
      const top = 51, len = 38;
      const em = M([0x6a4c1c, 0x9a722c, s.emblem, 0xfff0b8], { tex: () => 0.1 });
      const tab: PMat = { ...M(s.cloth, { grain: 0.06, tex: (x, _y, z) => ((Math.round(x * 1.2) + Math.round(z * 0.5)) % 7 === 0 ? -0.1 : 0) }), sub: (x, _y, z) => {
        const u = (x + 2.6) / 5.2, t = (top - z) / len;
        return (Math.abs(u - 0.5) < 0.11 && t > 0.2 && t < 0.48) || (Math.abs(t - 0.3) < 0.04 && Math.abs(u - 0.5) < 0.3) ? em : undefined;
      } };
      P.push(cloth([-2.6, 4.9, top], [5.2, 0, 0], [0, 1.4, -len], tab, (_u, t) => wind * Math.max(0, t - 0.45) * 1.8 + Math.sin(t * 9) * 0.25, (u, t) => !(t > 0.95 && Math.abs(u - 0.5) > 0.28), 0.5));
    } else {
      // a sash across the chest, from the left shoulder round to the right hip
      const sash = M(s.cloth, { grain: 0.06 });
      for (let i = 0; i < 8; i++) {
        const a0 = i / 8, a1 = (i + 1) / 8, pt = (a: number): V3 => { const th = Math.PI * (0.12 + a * 0.78), z = 50 - a * 17, r = z > 40 ? 1.04 : 0.98; return [Math.cos(th) * 7.2 * r, Math.sin(th) * 4.6 * r, z]; };
        P.push(rod(pt(a0), pt(a1), 1.4, sash, 1.4, 0.8));
      }
      if (s.helm === "spike") for (const k of [0, 1]) {
        P.push(rod([-5 + k * 2, 3.6, zb - 1], [-5 + k * 2 + wind * 0.6, 4, zb - 9], 0.5, M(s.cloth), 0.45, 0.1));
        P.push(blob([-5 + k * 2, 3.7, zb - 1.3], 0.7, 0.7, 0.7, metal(BRASS, gl, 0.2), 0.1));
      }
    }
    // the helm on the post
    if (s.helm === "bascinet") {
      P.push(blob([0, 0, 63], 4.2, 4.2, 5.4, metal(s.metal, gl, 0.05), 0.5));
      P.push(blob([0, 0.2, 60.5], 3.9, 4.0, 2.2, metal(s.metal, gl, -0.02), 0.6)); // a gorget flare
      P.push(box(-2.3, 2.3, 3.2, 4.5, 62, 62.9, M(IRON, { tex: () => -0.4 }), 0.35, 0.1)); // eye slit
      P.push(rod([0, 0, 68], [0.6, 0.6, 71], 0.7, M(s.cloth), 0.6, 0.3)); // crest
      P.push(cloth([0.6, 0.6, 71], [7 + wind, -1, -2], [0, 0, -2.5], M(s.cloth, { grain: 0.06 }), (u) => Math.sin(u * 4 + f) * 0.8, (u, t) => Math.abs(t - 0.5) < 0.5 - u * 0.35, 0.5)); // plume
    } else if (s.helm === "kettle") {
      P.push(blob([0, 0, 61], 4, 4, 4.4, metal(s.metal, gl), 0.45, 60.5));
      const brim: PMat = { ...metal(s.metal, gl, 0.02), sub: (x, y) => { const a = Math.atan2(y, x) / TAU + 0.5, r = Math.hypot(x, y); return r > 6.8 && Math.round(a * 24) % 6 === 0 ? M([0x1e3e36, 0x2a5a4e, 0x3a7a6a, 0x5a9a88], { spec: 0.4 }) : undefined; } };
      P.push(blob([0, 0, 60.8], 7.8, 7.8, 0.9, brim, 0.8));
    } else {
      P.push(blob([0, 0, 61], 4.2, 4.2, 4.8, metal(s.metal, gl, 0.05), 0.4, 60));
      P.push(rod([0, 0, 64.5], [0, 0, 70], 1.1, metal(s.metal, gl, 0.1), 0.35, 0.8));
      P.push(rod([0, 0, 58.6], [0, 0, 61.2], 4.6, M(LINEN, { tex: (_x, _y, z) => (Math.round(z * 2) % 2 ? -0.08 : 0.04) }), 4.4, 0.5));
      P.push(cloth([2.4, 3.8, 60.5], [1.5 + wind * 1.2, 1, -9], [2.2, -1, 0], M(LINEN, { grain: 0.05 }), (s2) => Math.sin(s2 * 5 + f * 0.5) * 0.4, (s2, t) => Math.abs(t - 0.5) < 0.5 - s2 * 0.3, 0.4)); // the wrap's tail
    }
    return { prims: P, shadow: [{ u: 1, v: 1, r: 8, a: 0.35 }], cast: 60 };
  };
}

// ---- the rack: shields on pegs, a spare helm on the post, boots on the board (70 x 62, feet at 35, 54) --------------
function rack(s: Style) {
  return (f: number): PropModel => {
    const P: Prim[] = [], wind = Math.sin((f / N) * TAU + 1), gl = glint(f, 35, 54), A = 15;
    // base board, two posts with a foot each, a top beam along u
    P.push(box(-A - 1, A + 1, -3, 3, 0, 2, wood(0, -0.05), 0.5, 0.2));
    for (const u of [-A + 1, A - 1]) {
      P.push(rod([u, 0, 2], [u, 0, 35], 1.25, wood(2, 0), 1.15, 0.3));
      P.push(rod([u, -2.6, 2.2], [u, 0, 9], 0.6, wood(2, -0.1), 0.6, 0.3));
    }
    P.push(box(-A - 2, A + 2, -1.3, 1.3, 33, 35.5, wood(0, 0.05), 0.55, 0.2));
    // shields hung from pegs on leather loops, facing down-left like the stand, swinging a little; dished faces
    s.shields.forEach((k, i) => {
      const cu = -6.5 + i * 13, sw = wind * (i ? -1 : 1) * 0.6, pv = 2.4;
      P.push(rod([cu, 1.3, 32], [cu, 3.2, 32.2], 0.5, wood(1, -0.1), 0.45, 0.2));
      for (const d of [-1.6, 1.6]) P.push(rod([cu + d * 0.5, pv, 32], [cu + d, pv + 0.3, 28.5], 0.3, M(s.leather), 0.3, 0.05));
      const zc = k === "kite" ? 27 : 22.5, R = k === "kite" ? 13 : 7.5;
      const shape = (u: number, z: number) => k === "kite" ? (z > 0 ? Math.abs(u) < 6.2 - z * 0.15 : Math.abs(u) < 6.2 + z * 0.5 && z > -12) : Math.hypot(u, z) < (k === "round" ? 7 : 4.8);
      const at = (x: number, z: number) => [x - (cu + sw * 0.3), z - zc] as const;
      const rimM = metal(s.metal, gl, 0.1), bossM = metal(s.metal, gl, 0.3), embM = M([0x6a4c1c, 0x9a722c, s.emblem, 0xfff0b8], { spec: 0.3, tex: () => 0.1 });
      const planks = k === "round" && s.helm !== "spike";
      const faceM = planks ? M(s.helm === "kettle" ? SEA : WOOD, { grain: 0.06, tex: (x) => -(Math.floor((x - cu + 8) / 2.4) % 2) * 0.08 })
        : M(i === 0 ? s.cloth : s.leather, { grain: 0.06, tex: (x, _y, z) => { const [u, w] = at(x, z); return (Math.floor(Math.atan2(w, u) * 2.5) & 1) ? 0.06 : 0; } });
      const face: PMat = { ...faceM, sub: (x, _y, z) => {
        const [u, w] = at(x, z);
        if (!shape(u * 1.14, w * 1.14 + (k === "kite" && w > 0 ? 0.6 : 0))) return rimM;
        if (k !== "kite" && Math.hypot(u, w) < 1.8) return bossM;
        if (k === "kite" && (Math.abs(u) < 0.9 || Math.abs(w - 1) < 0.9)) return embM;
        return undefined;
      } };
      P.push(cloth([cu - R + sw * 0.3, pv + 0.5, zc + R], [2 * R, 0, 0], [0, 0, -2 * R], face,
        (uu, tt) => { const u = (uu - 0.5) * 2, z = (0.5 - tt) * 2; return (1 - Math.min(1, u * u + z * z)) * 1.6 + sw * (1 - tt); },
        (uu, tt) => shape((uu - 0.5) * 2 * R, (0.5 - tt) * 2 * R), 0.6));
      if (k !== "kite") P.push(blob([cu + sw * 0.3, pv + 2.3 + sw * 0.5, zc], 1.6, 0.9, 1.6, bossM, 0.3));
    });
    // a spare helm on the left post's top, with a rim
    P.push(blob([-A + 1, 0, 38.5], 3.6, 3.6, 3.6, metal(s.metal, gl, 0.05), 0.4, 37.6));
    P.push(blob([-A + 1, 0, 37.9], 4.1, 4.1, 0.7, metal(s.metal, gl, -0.1), 0.4));
    // a pair of boots on the board: shaft, rounded toe pointing down-left, an iron cap over the shin (not Saltmere)
    for (const [u, v] of [[6, 0.5], [9.5, -0.6]]) {
      const lea = M(s.leather, { grain: 0.06, tex: (_x, _y, z) => (Math.abs(z - 8.2) < 0.4 ? -0.15 : 0) });
      P.push(rod([u, v, 2.3], [u + 0.1, v - 0.1, 9], 1.35, lea, 1.25, 0.5));
      P.push(rod([u, v, 3.1], [u - 0.1, v + 3.2, 3], 1.15, lea, 1.0, 1.2));
      P.push(box(u - 1.5, u + 1.5, v - 1.6, v + 4.1, 2, 2.6, M(s.leather, { tex: () => -0.2 }), 0.3, 0.3)); // the sole
      if (s.helm !== "kettle") P.push(blob([u + 0.1, v + 0.7, 6.6], 1.5, 1.2, 1.2, metal(s.metal, gl, 0.1), 0.3));
    }
    // a folded coat at the other end, its layers sagging
    const fold = M(s.coat === "brig" ? s.coatPal : s.cloth, { grain: 0.06, tex: (x, _y, z) => ((Math.floor(x * 1.3) + Math.floor(z * 2)) % 5 === 0 ? -0.1 : 0) });
    for (let k = 0; k < 3; k++) { const o = (hash3(k, 5, 913) - 0.5) * 0.8; P.push(box(-12 + o + k * 0.3, -3 + o - k * 0.3, -2.4, 2.4, 2 + k * 0.85, 2.9 + k * 0.85, fold, 0.45, 0.4)); }
    return { prims: P, shadow: [{ u: 0, v: 2, r: 13, a: 0.32 }], cast: 35 };
  };
}

export const ARMOURY3D = Object.entries(STYLES).flatMap(([k, s]) => [
  { key: `ar_stand_${k}`, w: 46, h: 84, frames: N, ox: 23, oy: 77, model: stand(s) },
  { key: `ar_rack_${k}`, w: 70, h: 62, frames: N, ox: 35, oy: 54, model: rack(s) },
]);
