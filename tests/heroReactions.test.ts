import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { ACTIVE_CLASSES } from "../shared/classes";

// Painted heroes: hit 4, ko 8 and skill 8 frames (client/src/artAssets.ts plays fewer on sheets drawn before that)
const DIR = "client/public/assets/hd/characters";
const meta = JSON.parse(readFileSync(`${DIR}/characters.json`, "utf8"));
const WANT: Record<string, number> = { hit: 4, ko: 8, skill: 8 };

test("hd layout gives reactions their extra frames, in one row each", () => {
  for (const [anim, n] of Object.entries(WANT)) for (const d of meta.directions) {
    const f: number[] = meta.animations[`${anim}_${d}`].frames;
    assert.equal(f.length, n, `${anim}_${d}`);
    assert.ok(f.every((x, i) => x === f[0] + i) && f[0] % meta.columns === 0, `${anim}_${d} frames ${f}`);
  }
});

for (const hero of ACTIVE_CLASSES) test(`${hero}'s sheet has every reaction frame drawn`, async () => {
  const img = await loadImage(readFileSync(`${DIR}/${hero}.webp`)), F = meta.frameWidth;
  const c = createCanvas(img.width, img.height), ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const cols = Math.floor(img.width / F);
  for (const anim of Object.keys(WANT)) for (const d of meta.directions) for (const n of meta.animations[`${anim}_${d}`].frames) {
    const px = ctx.getImageData((n % cols) * F, Math.floor(n / cols) * F, F, F).data;
    let any = false;
    for (let i = 3; i < px.length && !any; i += 4) any = px[i] > 0;
    assert.ok(any, `${hero} ${anim}_${d} cell ${n} is empty`);
  }
});
