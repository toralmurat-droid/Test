// The Controls list in the Esc menu (client/src/keymode.ts controlsList) is built from the layout tables:
// every slot and action key of each layout is listed, and the fixed keys never clash with a layout key.
import { test } from "node:test";
import assert from "node:assert/strict";
import { controlsList, FIXED_KEYS, setKeyMode, slotKey, actionKey, type KeyAction, type KeyMode } from "../client/src/keymode";

const ACTIONS: KeyAction[] = ["potion", "mana", "ranged", "dodge", "hero", "interact", "bag", "tree"];

for (const m of ["classic", "spells"] as KeyMode[]) {
  test(`controls list covers every ${m} key`, () => {
    setKeyMode(m);
    const groups = controlsList(m);
    const keys = groups.flatMap((g) => g.rows.map((r) => r.keys));
    for (const a of ACTIONS) assert.ok(keys.includes(actionKey(a)), `${a} (${actionKey(a)}) listed`);
    const fight = groups.find((g) => g.title === "Fight")!.rows[0].keys;
    assert.ok(fight.startsWith(slotKey(0)) && fight.endsWith(slotKey(9)), fight);
    for (const k of Object.values(FIXED_KEYS)) assert.ok(keys.includes(k), `${k} listed`);
    for (const g of groups) for (const r of g.rows) assert.ok(r.keys && r.does, `${g.title} row filled`);
  });

  test(`fixed keys do not clash with the ${m} layout`, () => {
    setKeyMode(m);
    const layout = new Set([...ACTIONS.map(actionKey), ...Array.from({ length: 10 }, (_, i) => slotKey(i))]);
    for (const k of Object.values(FIXED_KEYS)) assert.ok(!layout.has(k), `${k} is free in ${m}`);
  });
}

setKeyMode("classic");
