// Throwaway: concept sprites for the vote reel (bone colossus vs war mammoth), built with the game's 3D mob kit.
import { writeFileSync } from "node:fs";
import { cap, chain, cone, ell, mat, rbox, rng, sphere, torus, renderMob } from "/home/user/test/tools/art/paint/mob3d";
import { pixelize, pixelAlpha } from "/home/user/test/tools/art/paint/body";
import { Canvas, encodePNG } from "/home/user/test/tools/art/canvas";
type V3 = [number, number, number];
const v = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// ---------------- war mammoth (Hide-Kin): shaggy, iron-capped tusks, war howdah with hide banners
function mammoth(ph: number, atk = 0) {
  const P: any[] = [];
  const TAU = Math.PI * 2, lunge = Math.sin(Math.min(1, atk) * Math.PI), toss = atk > 0.5 ? Math.sin((atk - 0.5) * 2 * Math.PI) : 0, dip = atk > 0 && atk <= 0.5 ? Math.sin(atk * 2 * Math.PI) : 0;
  const bob = Math.abs(Math.sin(ph * TAU)) * 1.2;
  const fur = mat(0x6a4024, { lo: 0.34, hi: 1.3, grain: 0.45 }), furD = mat(0x3a2414, { lo: 0.34, hi: 1.25, grain: 0.5 });
  const furL = mat(0x7a5634, { lo: 0.4, hi: 1.25, grain: 0.4 }), ivory = mat(0xe6dcc0, { lo: 0.4, hi: 1.2, grain: 0.12, spec: 0.25 });
  const iron = mat(0x6a6a70, { spec: 0.9, lo: 0.3, hi: 1.35, grain: 0.15 }), wood = mat(0x6a4426, { lo: 0.35, hi: 1.25, grain: 0.35 });
  const hide = mat(0x8a5a2c, { lo: 0.4, hi: 1.25, grain: 0.3 }), red = mat(0x8a2a1c, { lo: 0.4, hi: 1.25, grain: 0.2 });
  const skin = mat(0x3a2c26, { lo: 0.4, hi: 1.2, grain: 0.2 });
  const bz = 30 + bob;
  P.push(ell([-10, 0, bz], [16, 13, 14], fur, { k: 3 }));       // hind barrel
  P.push(ell([6, 0, bz + 3], [16, 14, 16], fur, { k: 3 }));      // shoulder hump
  P.push(ell([10, 0, bz + 14], [9, 8, 7], furD, { k: 3 }));      // hump top
  P.push(ell([0, 0, bz - 11], [20, 11, 5], furD, { k: 2 }));     // hanging belly fur
  const r = rng(5);
  for (let i = 0; i < 26; i++) { const x = -22 + r() * 40, s = r() < 0.5 ? 1 : -1; P.push(cone([x, s * (10 + r() * 3), bz - 4 + r() * 6], [x - 1, s * (12 + r() * 2), bz - 14 - r() * 4], 2.2, r() < 0.5 ? furD : fur)); }
  // legs: pillars with shaggy cuffs
  const legs = [[12, 1, 0], [12, -1, 1], [-14, 1, 1], [-14, -1, 0]];
  for (const [x, s, ph2] of legs) {
    const q = Math.sin((ph + (ph2 ? 0.5 : 0)) * TAU), sw = q * 5 + (x > 0 ? lunge * 4 : -lunge * 2), lift = Math.max(0, Math.cos((ph + (ph2 ? 0.5 : 0)) * TAU)) * 3;
    const hip: V3 = [x, s * 8.5, bz - 6], foot: V3 = [x + sw, s * 9, 2 + lift];
    P.push(cap(hip, foot, 6.2, 5.2, fur, { k: 1.5 }), ell(v(foot, [0, 0, 4]), [6.4, 6.2, 4.6], furD, { k: 1.2 }), ell(v(foot, [0.5, 0, -0.6]), [5.6, 5.4, 2.6], skin, { k: 0.8 }));
  }
  // head, plate, ears
  const hd: V3 = [25 + lunge * 4, 0, bz + 11 - dip * 7 + toss * 5];
  P.push(ell(hd, [10, 9.5, 12], fur, { k: 3 }), ell(v(hd, [-1, 0, 9]), [7.5, 7.5, 6], furL, { k: 2.5 }));
  P.push(torus(v(hd, [4, 0, 4]), 8.6, 0.9, iron, { tilt: 1.2 }));
  for (const s of [-1, 1]) { P.push(sphere(v(hd, [9.2, s * 3.6, 5.2]), 1.1, mat(0xc0b8a0, { spec: 1, lo: 0.5, hi: 1.3 }), { k: 0.2 })); P.push(ell(v(hd, [-4, s * 8.5, 1]), [2.4, 3, 4.4], furD, { k: 1 })); }
  // trunk curling down and forward
  P.push(...chain(toss > 0.2 ? [v(hd, [7, 0, -1]), v(hd, [12, 0, -4]), v(hd, [16, 0, 1]), v(hd, [17, 0, 7]), v(hd, [15, 0, 11])] : [v(hd, [7, 0, -1]), v(hd, [11, 0, -8]), v(hd, [12, 0, -17]), v(hd, [15, 0, -23 + dip * 6]), v(hd, [18 + dip * 3, 0, -22 + dip * 8])], 3.6, 1.8, skin, { k: 1 }));
  
  // tusks: long curves, iron caps with spikes
  for (const s of [-1, 1]) {
    const t: V3[] = [v(hd, [6, s * 5, -6]), v(hd, [12, s * 9, -16]), v(hd, [22, s * 11, -17]), v(hd, [29, s * 9, -8])];
    P.push(...chain(t, 3.2, 1.4, ivory, { k: 0.6 }));
    P.push(cap(t[3], v(t[3], [2.5, -s * 0.6, 3.5]), 1.5, 0.2, iron, { k: 0.3 }));
    P.push(torus(v(hd, [17, s * 10, -17]), 3.0, 0.7, iron, { tilt: 1.57 }));
  }
  // war howdah: hide straps, wooden platform, posts, red hide banner
  P.push(ell([-4, 0, bz + 13], [12, 14.5, 3.5], red, { k: 1.2 }));
  for (const s of [-1, 1]) P.push(rbox([-2, s * 14, bz + 4], [12, 0.8, 8], 0.5, hide, { k: 0.5 }));
  P.push(rbox([-5, 0, bz + 19], [8, 9, 1.4], 0.6, wood, { k: 0.4 }));
  for (const x of [-12, 2]) for (const s of [-1, 1]) P.push(cap([x, s * 9.5, bz + 19], [x, s * 9.5, bz + 27], 0.9, 0.8, wood, { k: 0.2 }));
  for (const s of [-1, 1]) P.push(rbox([-5, s * 9.5, bz + 24], [7.5, 0.6, 1], 0.3, wood, { k: 0.2 }));
  P.push(cap([-12, -9.5, bz + 27], [-12, -9.5, bz + 44], 0.7, 0.6, wood, { k: 0.2 }));
  P.push(rbox([-17, -9.5, bz + 39], [4.6, 0.5, 5], 0.3, red, { k: 0.2 }));
  for (let i = 0; i < 5; i++) P.push(sphere([-2 + (i - 2) * 4, (i % 2 ? 6 : -6), bz + 20.8], 1.1, ivory, { k: 0.3 })); // bone charms
  // tail
  const tw = Math.sin(ph * TAU) * 2.5;
  P.push(...chain([[-25, 0, bz + 4], [-28, tw * 0.5, bz - 4], [-29, tw, bz - 11]], 1.6, 1.0, furD));
  const eyes = [-1, 1].map((s) => ({ p: v(hd, [7.6, s * 5.2, 2.4]) as V3, col: 0xff9a3a }));
  return { prims: P, eyes, shadow: { x: 0, y: 0, rx: 34, ry: 15, a: 0.45 } };
}

// ---------------- bone colossus (Ossuary Host): a giant stitched from bones, a ribcage full of skulls, a ghost-green heart
function colossus(ph: number, atk = 0) {
  const P: any[] = [];
  const TAU = Math.PI * 2, raise = atk > 0 && atk < 0.55 ? Math.sin(atk / 0.55 * Math.PI / 2) : atk >= 0.55 ? Math.max(0, 1 - (atk - 0.55) / 0.12) : 0, slam = atk >= 0.55 ? Math.min(1, (atk - 0.55) / 0.12) : 0;
  const bob = Math.abs(Math.sin(ph * TAU)) * 1.4, lean = slam * 3 - raise * 1.5;
  const B = mat(0xd8cfb4, { lo: 0.34, hi: 1.22, grain: 0.22, spec: 0.12 }), BD = mat(0xa89c80, { lo: 0.32, hi: 1.2, grain: 0.28 });
  const dark = mat(0x10120e, { lo: 0.6, hi: 1 }), iron = mat(0x5c5a60, { spec: 0.9, lo: 0.3, hi: 1.3, grain: 0.15 });
  const ghost = mat(0x7cff9a, { emit: 1, lo: 0.7, hi: 1.35 }), rope = mat(0x6a4a30, { lo: 0.4, hi: 1.2, grain: 0.3 });
  const r = rng(11), hipZ = 28 + bob - slam * 2;
  // legs: thigh bones bundled with iron bands, big skull knees, hoof-feet of stacked vertebrae
  for (const s of [-1, 1]) {
    const q = Math.sin(ph * TAU) * s, fw = q * 4.5, lift = Math.max(0, Math.cos(ph * TAU) * s) * 3;
    const hip: V3 = [0, s * 8, hipZ], knee: V3 = [3 + fw * 0.6, s * 9, hipZ - 13 + lift * 0.5], foot: V3 = [fw + 1, s * 10, 3 + lift];
    for (const o of [-1.4, 1.4]) P.push(cap(v(hip, [0, o, 0]), v(knee, [0, o, 0]), 2.4, 2.0, o > 0 ? B : BD, { k: 0.5 }), cap(v(knee, [0, o, 0]), v(foot, [0, o, 0]), 2.0, 1.8, o > 0 ? BD : B, { k: 0.5 }));
    P.push(torus(v(hip, [1, 0, -6]), 3.6, 0.6, iron, { tilt: 0 }), torus(v(knee, [-1, 0, -6]), 3.4, 0.6, iron, { tilt: 0 }));
    P.push(ell(v(knee, [2, 0, 0]), [3.8, 3.6, 3.4], B, { k: 0.6 }));
    for (const e of [-1, 1]) P.push({ ...sphere(v(knee, [5, e * 1.3, 0.6]), 0.9, dark, { k: 0.2 }), cut: true });
    P.push(ell(v(foot, [2, 0, -0.6]), [6, 4.4, 2.6], BD, { k: 0.8 }));
  }
  P.push(ell([0, 0, hipZ + 2], [6, 10, 4], B, { k: 1.5 })); // pelvis
  // spine + ribcage (hoops) with skulls packed inside and a ghost heart
  const ch: V3 = [1 + lean, 0, hipZ + 20];
  for (let i = 0; i < 8; i++) P.push(sphere([-6, 0, hipZ + 4 + i * 3.4], 1.8, BD, { k: 0.4 }));
  P.push(ell(ch, [8, 13, 12], dark, { k: 0.4 }));
  P.push(ell(ch, [6, 9, 8], ghost, { k: 1.5 }));
  for (let i = 0; i < 9; i++) { const a = r() * 6.28, b = (r() - 0.5) * 1.6; const q = v(ch, [Math.cos(a) * 5 + 2, Math.sin(a) * 8, Math.sin(b) * 8]); P.push(ell(q, [2.4, 2.4, 2.6], B, { k: 0.4 })); for (const e of [-1, 1]) P.push({ ...sphere(v(q, [2, e * 0.9, 0.4]), 0.7, dark, { k: 0.1 }), cut: true }); }
  for (let i = 0; i < 6; i++) {
    const z = ch[2] - 9 + i * 3.4, ry = 13.5 - Math.abs(i - 2.5) * 1.1;
    for (const s of [-1, 1]) P.push(...chain([[-6, s * 2, z], [-2, s * ry, z + 1], [6, s * (ry - 2), z - 1.5], [9.5, s * 2.5, z - 2.5]], 1.25, 1.0, B, { k: 0.4 }));
  }
  P.push(cap([9.5, 0, ch[2] - 10], [9.5, 0, ch[2] + 9], 1.6, 1.4, BD, { k: 0.5 })); // sternum
  for (let i = 0; i < 5; i++) P.push(cap([10, -6, ch[2] - 8 + i * 4], [10, 6, ch[2] - 7 + i * 4], 0.35, 0.35, rope, { k: 0.1 })); // stitches
  // shoulders: huge skull pauldrons, arms of bundled bones; right arm ends in a ram-head club of fused skulls
  const hd: V3 = v(ch, [3, 0, 15]);
  for (const s of [-1, 1]) {
    const sh: V3 = v(ch, [0, s * 14, 8]), sw2 = Math.sin(ph * TAU) * s * 3;
    P.push(ell(sh, [6, 6, 5.5], B, { k: 1 }));
    for (const e of [-1, 1]) P.push({ ...sphere(v(sh, [5, e * 2, 1]), 1.4, dark, { k: 0.2 }), cut: true });
    for (let k = 0; k < 3; k++) P.push(cone(v(sh, [-2 + k * 2, s * 3, 4]), v(sh, [-3 + k * 2, s * 6, 10 + k]), 1.1, BD));
    const elb: V3 = s > 0 ? v(sh, [2 - raise * 6 + slam * 8 - sw2, s * 4, -12 + raise * 22 - slam * 4]) : v(sh, [4 + sw2, s * 4, -12]);
    const hand: V3 = s > 0 ? v(sh, [8 - raise * 14 + slam * 20 - sw2 * 1.5, s * 5, -26 + raise * 40 - slam * 2]) : v(sh, [14 + sw2 * 1.5, s * 3, -18]);
    for (const o of [-1.3, 1.3]) P.push(cap(v(sh, [0, 0, o]), v(elb, [0, 0, o]), 2.6, 2.2, o > 0 ? B : BD, { k: 0.5 }), cap(v(elb, [o, 0, 0]), v(hand, [o, 0, 0]), 2.2, 2.0, o > 0 ? BD : B, { k: 0.5 }));
    P.push(torus(elb, 3.2, 0.6, iron, { tilt: 0.6 }));
    if (s > 0) { // club: a ball of fused skulls on chains
      P.push(ell(v(hand, [1, 0, -4]), [6, 6, 6], BD, { k: 1 }));
      for (let k = 0; k < 7; k++) { const a = k * 0.9, q = v(hand, [1 + Math.cos(a) * 5, Math.sin(a) * 5, -4 + (k % 3 - 1) * 4]); P.push(ell(q, [2.4, 2.2, 2.4], B, { k: 0.4 })); P.push({ ...sphere(v(q, [1.8, 0.8, 0.4]), 0.6, dark, { k: 0.1 }), cut: true }); }
      P.push(cone(v(hand, [1, 0, -10]), v(hand, [1, 0, -14]), 1.4, iron));
    } else { // claw hand of finger bones
      P.push(ell(hand, [3, 3, 2.4], B, { k: 0.6 }));
      for (let k = -1; k <= 1; k++) P.push(cap(hand, v(hand, [5, k * 2, -2]), 0.8, 0.5, B, { k: 0.3 }), cone(v(hand, [5, k * 2, -2]), v(hand, [7, k * 2.2, -4]), 0.6, BD));
    }
  }
  // head: a horned ox skull, ghost-green eyes, iron crown nails
  P.push(ell(hd, [5, 4.6, 4.6], B, { k: 0.8 }), cap(v(hd, [2, 0, -1]), v(hd, [6.5, 0, -3]), 3.4, 2.4, B, { k: 0.6 }));
  for (const s of [-1, 1]) { P.push({ ...sphere(v(hd, [3.6, s * 2, 0.8]), 1.4, dark, { k: 0.2 }), cut: true }); P.push(...chain([v(hd, [0, s * 4, 2]), v(hd, [-1, s * 9, 4]), v(hd, [2, s * 11, 9])], 1.6, 0.4, BD, { k: 0.4 })); }
  for (let k = 0; k < 5; k++) P.push(cone(v(hd, [-2 + k * 1.2, (k - 2) * 1.6, 4]), v(hd, [-2.4 + k * 1.2, (k - 2) * 2, 7.5]), 0.5, iron));
  const eyes = [-1, 1].map((s) => ({ p: v(hd, [4.2, s * 2, 0.8]) as V3, col: 0x9affb0 }));
  const halos = [{ p: ch, r: 18, col: 0x7cff9a, a: 0.35 }];
  return { prims: P, eyes, halos, shadow: { x: 0, y: 0, rx: 20, ry: 9, a: 0.45 } };
}

const TX = 1.5;
function bake(model: any, yaw: number, w: number, h: number, oy: number, out: string) {
  const m = renderMob(model, yaw, w, h, oy, TX), tw = Math.round(w * TX), th = Math.round(h * TX);
  pixelize(m.body, tw, th, true, { y0: Math.round(th * 0.8), y1: th, mud: 0.1, sat: 0.95 }); pixelAlpha(m.under);
  const c = new Canvas(tw, th);
  for (let i = 0; i < tw * th * 4; i += 4) { const src = m.body[i + 3] ? m.body : m.under; for (let k = 0; k < 4; k++) c.data[i + k] = src[i + k]; }
  writeFileSync(out, encodePNG(c));
}
const yaw = -0.55; // three-quarter, facing down-right
const { mkdirSync } = require("node:fs"); mkdirSync("/tmp/concept/fr", { recursive: true });
const N = 12;
for (let i = 0; i < N; i++) { bake(mammoth(i / N), -0.35, 130, 110, 96, `/tmp/concept/fr/m_w${i}.png`); bake(colossus(i / N), -0.75, 100, 130, 116, `/tmp/concept/fr/c_w${i}.png`); }
for (let i = 0; i < 16; i++) { bake(mammoth(0, (i + 1) / 16), -0.35, 130, 110, 96, `/tmp/concept/fr/m_a${i}.png`); bake(colossus(0, (i + 1) / 16), -0.75, 100, 130, 116, `/tmp/concept/fr/c_a${i}.png`); }
console.log("ok");
