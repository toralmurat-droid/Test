import { test } from "node:test";
import assert from "node:assert/strict";
import { battleHero, CLAN_HEROES, HERO, heroTitle } from "../shared/war/clanHeroes";
import { CLAN_KEYS } from "../shared/war/clans";
import { troopStats } from "../shared/war/troops";

test("a clan hero joins about HERO.chance of battle sides, the same every time, from its own clan's roster", () => {
  let n = 0, tot = 0;
  for (let b = 0; b < 2000; b++) for (const side of [0, 1] as const) for (const k of CLAN_KEYS) {
    const h = battleHero(`b${b}`, side, k);
    tot++;
    if (!h) continue;
    n++;
    assert.ok(CLAN_HEROES[k].includes(h));
    assert.equal(battleHero(`b${b}`, side, k), h);
  }
  assert.ok(Math.abs(n / tot - HERO.chance) < 0.05, `share ${n / tot}`);
});

test("a clan hero is a captain with HERO's extra HP and damage, and a title", () => {
  const cap = troopStats("redfang", 30, true), hero = troopStats("redfang", 30, true, "foot", { hp: HERO.hp, dmg: HERO.dmg });
  assert.ok(Math.abs(hero.hp / cap.hp - HERO.hp) < 0.02 && Math.abs(hero.dmg / cap.dmg - HERO.dmg) < 0.05);
  assert.deepEqual(troopStats("redfang", 30, false, "foot", { hp: 2, dmg: 2 }), troopStats("redfang", 30), "a foot soldier never takes a mod");
  assert.equal(heroTitle("wardens", CLAN_HEROES.wardens[0]), "Ser Brannoc the Oakheart, hero of the Hearthbound Wardens");
});
