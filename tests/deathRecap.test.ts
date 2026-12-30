import { test } from "node:test";
import assert from "node:assert/strict";
import { noteHit, RECAP, recapOf, type RecapHit } from "../shared/deathRecap";
import { TILE } from "../shared/constants";
import { isSafeZone, SAFE_ZONE } from "../shared/map";
import { startRoom, until, wait } from "./helpers/room";

test("death recap: sums the last seconds by source, biggest first, old blows left out", () => {
  const log: RecapHit[] = [], now = 100_000;
  noteHit(log, { by: "Old Wolf", dmg: 500, at: now - RECAP.windowMs - 1 });
  noteHit(log, { by: "Sand Skeleton", dmg: 20, at: now - 5000 });
  noteHit(log, { by: "Bog Hag", dmg: 15, at: now - 4000, el: "poison", dot: true });
  noteHit(log, { by: "Sand Skeleton", dmg: 30, at: now - 1000, el: "fire" });
  noteHit(log, { by: "Bog Hag", dmg: 25, at: now - 500, el: "poison" });
  const r = recapOf(log, now);
  assert.deepEqual(r.lines.map((l) => [l.by, l.dmg, l.hits]), [["Sand Skeleton", 50, 2], ["Bog Hag", 40, 1]]);
  assert.equal(r.lines[0].el, "fire");
  assert.equal(r.lines[1].dot, true);
  assert.equal(r.total, 90);
  assert.equal(r.secs, 5);
  assert.deepEqual(recapOf([], now), { lines: [], total: 0, secs: 0 });
  const frac: RecapHit[] = [];
  noteHit(frac, { by: "Bandit", dmg: 63.4172, at: now }); noteHit(frac, { by: "Bandit", dmg: 0.2, at: now });
  assert.deepEqual([frac.length, recapOf(frac, now).total], [1, 63], "whole points, crumbs dropped");
});

test("death recap: keeps a bounded log and shows at most RECAP.show sources", () => {
  const log: RecapHit[] = [];
  for (let i = 0; i < RECAP.keep * 2; i++) noteHit(log, { by: `M${i % 7}`, dmg: 1 + i, at: 1000 + i });
  assert.equal(log.length, RECAP.keep);
  const r = recapOf(log, 1000 + RECAP.keep * 2);
  assert.equal(r.lines.length, RECAP.show);
  assert.ok(r.lines.every((l, i) => i === 0 || r.lines[i - 1].dmg >= l.dmg));
});

test("death recap (room): the fallen hero's died message carries who struck them", async () => {
  const srv = await startRoom();
  try {
    const c = await srv.join({ cls: "wizard" });
    const died: any[] = [];
    c.onMessage("died", (m: any) => died.push(m));
    await wait(150);
    const room = srv.room, id = c.sessionId, p = room.state.players.get(id);
    p.x = (SAFE_ZONE.x + SAFE_ZONE.w + 8) * TILE; p.y = (SAFE_ZONE.y + 2) * TILE; p.invulnUntil = 0;
    assert.ok(!isSafeZone(p.x, p.y));
    p.maxHp = 100; p.hp = 99.6; // regen leaves fractions
    room.damagePlayer(id, 30, "Grave Wight", [0, 0], 0, { mobEl: "cold" });
    room.damagePlayer(id, 1e6, "Bandit", [0, 0], 0, {});
    assert.ok(p.dead);
    assert.ok(await until(() => died.length > 0), "died sent");
    const r = died[0].recap;
    assert.equal(died[0].by, "Bandit");
    assert.deepEqual(r.lines.map((l: any) => l.by), ["Bandit", "Grave Wight"]);
    assert.equal(r.lines[1].el, "cold");
    assert.equal(r.total, 100, "overkill left out: the recap adds up to the hero's health");
    assert.equal(r.lines[0].dmg, 70);
    assert.ok(!room.hurtLogs.has(id), "log cleared after death");
  } finally { await srv.stop(); }
});
