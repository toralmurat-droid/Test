import { test } from "node:test";
import assert from "node:assert/strict";
import { SPAWN_ZONES, baseLevelAt, zoneLevelsAt } from "../shared/spawns";

// The area banner shows the monster levels met where the hero stands (game master 2026-12-25).
test("zoneLevelsAt: named zones keep their own levels", () => {
  const z = SPAWN_ZONES.find((s) => s.name === "North Meadow")!;
  assert.deepEqual(zoneLevelsAt(z, z.x + 1, z.y + 1), z.levels);
});

test("zoneLevelsAt: wild zones give the local band, inside the zone's range, rising with distance", () => {
  for (const z of SPAWN_ZONES.filter((s) => s.wild)) {
    let near: [number, number] | undefined, far: [number, number] | undefined, nearB = 1e9, farB = -1;
    for (let ty = z.y; ty < z.y + z.h; ty += 7) for (let tx = z.x; tx < z.x + z.w; tx += 7) {
      const [lo, hi] = zoneLevelsAt(z, tx, ty);
      assert.ok(lo >= z.levels[0] && hi <= z.levels[1] && lo <= hi, `${z.name} ${tx},${ty}: ${lo}-${hi} outside ${z.levels}`);
      assert.ok(hi - lo <= 2, `${z.name}: band ${lo}-${hi} wider than a spot`);
      const b = baseLevelAt(tx, ty);
      if (b < nearB) { nearB = b; near = [lo, hi]; }
      if (b > farB) { farB = b; far = [lo, hi]; }
    }
    assert.ok(near && far && far[0] >= near[0], `${z.name}: levels do not rise outward`);
  }
  const woods = SPAWN_ZONES.find((s) => s.name === "Whispering Woods")!;
  assert.ok(woods.levels[1] - woods.levels[0] > 2, "the Woods span many levels, so the banner needs the local band");
});
