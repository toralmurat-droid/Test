import { test } from "node:test";
import assert from "node:assert/strict";
import { PORTALS, portalById } from "../shared/portals";
import { portalLevels } from "../shared/portalLevels";
import { TILE } from "../shared/constants";
import { levelsAt, zoneAt } from "../shared/spawns";

test("portal levels: every stone shows a sane monster band for its travel row", () => {
  for (const p of PORTALS) {
    const lv = portalLevels(p);
    assert.ok(lv, `${p.id}: no monsters near`);
    const [lo, hi] = lv!;
    assert.ok(lo >= 1 && lo <= hi && hi <= 50, `${p.id}: ${lo}-${hi}`);
  }
});

test("portal levels: a stone in a monster zone shows its own spot, a town stone the wilds outside", () => {
  const gate = portalById("oakvale")!;
  const z = zoneAt(Math.floor(gate.x / TILE), Math.floor(gate.y / TILE))!;
  assert.deepEqual(portalLevels(gate), levelsAt(z, Math.floor(gate.x / TILE), Math.floor(gate.y / TILE)));
  const town = portalById("saltmere")!;
  assert.equal(zoneAt(Math.floor(town.x / TILE), Math.floor(town.y / TILE)), undefined);
  const [lo, hi] = portalLevels(town)!;
  assert.ok(lo >= 5 && hi <= 20, `Saltmere ${lo}-${hi}`); // Act 1 coast, not the starter fields nor the desert
  assert.ok(portalLevels(portalById("kelashar")!)![0] >= 30); // Act 2 starts at 30
});
