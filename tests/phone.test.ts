// Phones (client/src/phone.ts): when the touch HUD is used, where its buttons sit, and what a thumb or a tap means.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ARC_SPOTS, arcSpot, ATTACK_R, ATTACK_SPOT, PHONE, PHONE_HUD_H, phoneHudZoom, SKILL_SIZE, TapTwice, thumb, touchWords, wantsPhone } from "../client/src/phone";

test("phone: only a touch screen without a mouse gets the touch HUD; ?phone forces it", () => {
  assert.equal(wantsPhone(true, false, null), true, "phone");
  assert.equal(wantsPhone(false, true, null), false, "computer");
  assert.equal(wantsPhone(true, true, null), false, "touch laptop: its main pointer can hover");
  assert.equal(wantsPhone(false, true, "1"), true);
  assert.equal(wantsPhone(true, false, "0"), false);
  assert.equal(PHONE, false, "nothing in Node or on a desktop");
});

test("phone: every skill slot and the dodge fit round the attack button, on screen and apart", () => {
  assert.ok(ARC_SPOTS >= 11, "dodge + 10 skills");
  const spots = Array.from({ length: ARC_SPOTS }, (_, i) => arcSpot(i)), r = SKILL_SIZE / 2;
  spots.forEach((s, i) => {
    assert.ok(s.x >= r - 3 && s.y >= r, `spot ${i} inside the right and bottom edges (${s.x}, ${s.y})`);
    assert.ok(s.y + r < PHONE_HUD_H - 140, `spot ${i} below the minimap`);
    assert.ok(Math.hypot(s.x - ATTACK_SPOT.x, s.y - ATTACK_SPOT.y) >= ATTACK_R + r, `spot ${i} clear of the attack button`);
    for (let k = 0; k < i; k++) assert.ok(Math.hypot(s.x - spots[k].x, s.y - spots[k].y) >= SKILL_SIZE, `spots ${k} and ${i} apart`);
  });
});

test("phone: the HUD zoom follows the short side, within limits", () => {
  assert.equal(phoneHudZoom(750, 342), phoneHudZoom(342, 750), "turning the phone keeps it");
  assert.ok(phoneHudZoom(568, 260) >= 0.66);
  assert.ok(phoneHudZoom(1366, 1024) <= 1.3);
});

test("phone: thumbstick direction and strength, with a dead zone", () => {
  assert.deepEqual(thumb(3, 2, 54), { x: 0, y: 0, k: 0 }, "a resting thumb");
  const t = thumb(0, -540, 54);
  assert.ok(t.x === 0 && t.y === -1 && t.k === 1, "straight up, never past full");
  assert.ok(Math.abs(Math.hypot(thumb(20, 30, 54).x, thumb(20, 30, 54).y) - 1) < 1e-9, "a unit direction");
});

test("phone: the first tap on a cell reads, the second acts; another cell starts over", () => {
  const t = new TapTwice<string>();
  t.down("a"); assert.equal(t.allow("a"), false);
  t.down("a"); assert.equal(t.allow("a"), true);
  t.down("b"); assert.equal(t.allow("b"), false);
  t.down(undefined); t.down("b"); assert.equal(t.allow("b"), false, "a touch elsewhere forgets it");
  t.down("b"); assert.equal(t.allow("b"), true, "iOS sends no click for the first tap: the count is by touch");
});

test("phone: hints speak of taps, and stay as they are on a computer", () => {
  assert.equal(touchWords("Click to wear · Right-click to drop", true, true), "Tap again to wear · Hold to drop");
  assert.equal(touchWords("Click or Q to drink", true, true), "Tap again to drink");
  assert.equal(touchWords("Click to wear"), "Click to wear");
});
