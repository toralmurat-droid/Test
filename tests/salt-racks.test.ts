// Saltmere's fish racks follow the hero's own quests (client/src/saltRacks.ts): herring after Smoke and Salt, cod after Salt and Steel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAINS, packQuest } from "../shared/quests";
import { rackLook, RACK_KEY } from "../client/src/saltRacks";

/** A hero with `done` quests finished (the chain's index moved past each). */
function hero(done: string[]) {
  const quests = new Map<string, number>();
  for (const id of done) {
    const c = CHAINS.findIndex((ch) => ch.quests.some((q) => q.id === id));
    const i = CHAINS[c].quests.findIndex((q) => q.id === id);
    quests.set(CHAINS[c].packed, packQuest(i + 1, 0, 0));
  }
  return { quests } as any;
}

test("bare racks before either quest; nothing decided before the quests arrive", () => {
  assert.equal(rackLook(undefined), undefined);
  assert.equal(rackLook({} as any), undefined);
  assert.equal(rackLook(hero([])), "bare");
});
test("herring after Smoke and Salt, cod after Salt and Steel, both = the full rack", () => {
  assert.equal(rackLook(hero(["smokesalt"])), "herring");
  assert.equal(rackLook(hero(["cod"])), "cod");
  assert.equal(rackLook(hero(["smokesalt", "cod"])), "full");
});
test("a finished Redfang chain still shows its cod", () => {
  const c = CHAINS.findIndex((ch) => ch.quests.some((q) => q.id === "cod"));
  const quests = new Map([[CHAINS[c].packed, packQuest(CHAINS[c].quests.length, 0, 0)]]);
  assert.equal(rackLook({ quests } as any), "cod");
});
test("every look has its own texture, the full one keeps the old key", () => {
  assert.equal(RACK_KEY.full, "salt_fishline");
  assert.equal(new Set(Object.values(RACK_KEY)).size, 4);
});
