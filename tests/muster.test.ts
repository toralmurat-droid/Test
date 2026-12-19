import { test } from "node:test";
import assert from "node:assert/strict";
import { learnedRole, liveUnits, musterLine, musterNews, MUSTER, musterUnit, plural, roleCycle, setMusterTick, unitOf, unitPower } from "../shared/war/muster";
import { CLAN_KEYS } from "../shared/war/clans";
import { WAR } from "../shared/war/rules";
import { CLAN_ROLES, fieldRole, TROOP_SHORT, troopName, troopStats } from "../shared/war/troops";
import { bowOf, roleVs } from "../shared/war/troopRoles";

const week = WAR.ticksPerDay * MUSTER.everyDays;

test("muster units stay inside their ranges and power budget, and are deterministic", () => {
  for (const k of CLAN_KEYS) for (let n = 0; n < 300; n++) {
    const u = musterUnit(k, n), p = unitPower(u);
    assert.ok(p >= MUSTER.power.min - 1e-9 && p <= MUSTER.power.max + 1e-9, `${k}#${n} power ${p}`);
    for (const f of ["hp", "dmg", "speed"] as const) assert.ok(u[f] >= MUSTER.range[f][0] - 1e-9 && u[f] <= MUSTER.range[f][1] + 1e-9, `${k}#${n} ${f}`);
    assert.notEqual(u.bane, u.role);
    assert.deepEqual(musterUnit(k, n), u);
  }
});

test("a clan's roles it never fielded come first, and its two live units never share a role", () => {
  for (const k of CLAN_KEYS) {
    const cyc = roleCycle(k), lacks = cyc.filter((r) => !CLAN_ROLES[k][r]);
    assert.deepEqual(cyc.slice(0, lacks.length), lacks);
    for (let n = 1; n < 30; n++) { const [a, b] = liveUnits(k, n * week); assert.notEqual(a.role, b.role); }
  }
});

test("no unit is live without a war tick (tests and sims keep the old troops)", () => {
  setMusterTick(-1);
  assert.equal(unitOf("hidekin", "archer"), undefined);
  assert.equal(fieldRole("hidekin", "archer"), "foot");
});

test("a live unit fields a lacked role, renames and re-numbers its soldiers, and its bane bites", () => {
  const k = "hidekin", u = musterUnit(k, 0); // (Hide-Kin never had archers: their first muster is the bow)
  assert.equal(u.role, "archer");
  setMusterTick(0);
  try {
    assert.equal(unitOf(k, "archer")?.name, u.name);
    assert.equal(fieldRole(k, "archer"), "archer");
    assert.equal(troopName(k, false, false, false, false, "archer"), `Hide-Kin ${u.name}`);
    assert.equal(bowOf(k).shot, u.shot);
    const at = (tick: number, f: () => ReturnType<typeof troopStats>) => { setMusterTick(tick); try { return f(); } finally { setMusterTick(0); } };
    const w = liveUnits("wardens")[0], base = at(-1, () => troopStats("wardens", 20, false, w.role)), now = troopStats("wardens", 20, false, w.role);
    assert.ok(Math.abs(now.hp - base.hp * w.hp) <= 1.5 && Math.abs(now.speed - base.speed * w.speed) < 1e-9);
    assert.equal(troopStats("wardens", 20, true, w.role).hp, at(-1, () => troopStats("wardens", 20, true, w.role)).hp, "officers are never re-made");
    if (u.bane) assert.equal(roleVs("archer", u.bane, k), MUSTER.bane.mult * roleVs("archer", u.bane));
  } finally { setMusterTick(-1); }
});

test("the Herald announces one new unit per clan on each muster day, and only then", () => {
  assert.equal(musterNews(0).length, 0);
  assert.equal(musterNews(week - 1).length, 0);
  const lines = musterNews(week);
  assert.equal(lines.length, CLAN_KEYS.length);
  for (const l of lines) assert.match(l.text, /muster a new unit/);
  assert.equal(plural("bowman"), "bowmen"); assert.equal(plural("pike phalanx"), "pike phalanxes"); assert.equal(plural("outrider"), "outriders");
});

test("a role a clan lacked stays fielded once a muster taught it, and only that muster says 'first'", () => {
  for (const k of CLAN_KEYS) for (const role of roleCycle(k).filter((r) => !CLAN_ROLES[k][r])) {
    const at = roleCycle(k).indexOf(role);
    for (let n = 0; n <= 9; n++) {
      setMusterTick(n * week);
      try { assert.equal(fieldRole(k, role), n >= at ? role : "foot", `${k} ${role} n=${n}`); if (n >= at) assert.ok(troopName(k, false, false, false, false, role).length > TROOP_SHORT[k].length + 1); }
      finally { setMusterTick(-1); }
    }
    for (let n = at; n < at + 10; n++) { const u = musterUnit(k, n); if (u.role !== role) continue; assert.equal(/their first/.test(musterLine(u)), n === at, `${k} n=${n}`); }
    assert.equal(learnedRole(k, role, at * week)?.n, at);
  }
});
