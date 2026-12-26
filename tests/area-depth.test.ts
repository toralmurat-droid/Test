import { test } from "node:test";
import assert from "node:assert/strict";
import { AREA_DEPTH, depthChange, type DepthState } from "../client/src/areaDepth";

const fresh = (): DepthState => ({ name: "Whispering Woods", tone: "even", level: 10, shownAt: 0 });
const later = AREA_DEPTH.minGapMs + 1;

test("depthChange: walking into a harder band of the same land says deeper, back out says safer", () => {
  assert.equal(depthChange(fresh(), "Whispering Woods", "tough", 10, later), "deeper");
  assert.equal(depthChange(fresh(), "Whispering Woods", "trivial", 10, later), "safer");
});

test("depthChange: nothing for the same tone, another land, or too soon after the last banner", () => {
  assert.equal(depthChange(fresh(), "Whispering Woods", "even", 10, later), null);
  assert.equal(depthChange(fresh(), "Oakvale", "deadly", 10, later), null);
  assert.equal(depthChange(fresh(), "Whispering Woods", "deadly", 10, AREA_DEPTH.minGapMs - 1), null);
});

test("depthChange: a level-up changes the tone without a banner, and the new tone becomes the baseline", () => {
  const st = fresh();
  assert.equal(depthChange(st, "Whispering Woods", "trivial", 13, later), null);
  assert.equal(st.tone, "trivial");
  assert.equal(depthChange(st, "Whispering Woods", "trivial", 13, later), null);
  assert.equal(depthChange(st, "Whispering Woods", "even", 13, later), "deeper");
});
