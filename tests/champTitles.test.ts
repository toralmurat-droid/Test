// Champion hunter titles (shared/cosmetics.ts CHAMPION_TITLES, server/titles.ts champSlain): every champion slain with
// the hero there counts once (killing blow or a group member close by); 25 and 100 give a title. The count is saved.
import { test } from "node:test";
import assert from "node:assert/strict";
import { startRoom, until as untilMs } from "./helpers/room"; // first: sets SAVE_FILE / IDEAS_FILE to a temp dir
import { BOSS_TITLES, CHAMPION_TITLES, DUNGEON_TITLES, cleanOwned, ownsTitle, TITLES, unpackCosmetics } from "../shared/cosmetics";
import { TILE } from "../shared/constants";
import { META, metaOf } from "../shared/questSteps";
import { champSlain, cleanChamps, CHAMPS_MAX, nextChampTitle, titleState } from "../server/titles";

const until = async (ok: () => boolean, what: string) => assert.ok(await untilMs(ok), what);
const shown = (p: any) => unpackCosmetics(metaOf(p, META.cosm)).title;

test("CHAMPION_TITLES: two distinct new titles, rising counts, fit the owned mask", () => {
  const ids = CHAMPION_TITLES.map((t) => t.title);
  assert.deepEqual(ids.map((i) => TITLES[i]), ["Champion Hunter", "Championsbane"]);
  const others = new Set<number>([...Object.values(BOSS_TITLES), ...Object.values(DUNGEON_TITLES)] as number[]);
  for (const i of ids) { assert.ok(i > 0 && i < 32, `title ${i} fits the owned mask`); assert.ok(!others.has(i), "not a boss or dungeon title"); }
  for (let k = 1; k < CHAMPION_TITLES.length; k++) assert.ok(CHAMPION_TITLES[k].at > CHAMPION_TITLES[k - 1].at, "lowest first");
  const all = ids.reduce((a, i) => a | (1 << i), 0) >>> 0;
  assert.equal(cleanOwned(all, 0), all, "they survive a save and reload");
});

test("cleanChamps: garbage reads as none, whole numbers, capped", () => {
  for (const v of [undefined, null, "12", NaN, -5, {}]) assert.equal(cleanChamps(v), 0);
  assert.equal(cleanChamps(7.9), 7);
  assert.equal(cleanChamps(1e12), CHAMPS_MAX);
});

test("champSlain: counts, titles at 25 and 100 once, never covers a picked title", () => {
  const p: any = { quests: new Map(), titles: 0 };
  const [hunter, bane] = CHAMPION_TITLES;
  for (let k = 1; k < hunter.at; k++) assert.equal(champSlain(p), undefined, `nothing at ${k}`);
  assert.equal(p.champs, hunter.at - 1);
  assert.equal(nextChampTitle(p)?.at, hunter.at);
  assert.equal(champSlain(p), "Champion Hunter");
  assert.equal(shown(p), hunter.title, "shown: none was");
  assert.deepEqual(titleState(p).next, bane.at, "the next title's count for the panel");
  assert.equal(champSlain(p), undefined, "owned: not again");
  p.titles = 0; // lost the bit somehow: the next kill past 25 gives it back
  assert.equal(champSlain(p), "Champion Hunter");
  while (p.champs < bane.at - 1) champSlain(p);
  assert.equal(champSlain(p), "Championsbane");
  assert.equal(shown(p), hunter.title, "the first title stays shown");
  assert.equal(titleState(p).next, 0, "all earned");
  assert.equal(champSlain(p), undefined, "nothing past the last");
});

test("room: a champion kill counts for the killer and the group close by, not strangers; the count is saved", async () => {
  const srv = await startRoom();
  try {
    const heroes: { c: any; p: any; id: string; msgs: any[] }[] = [];
    for (let k = 0; k < 3; k++) {
      const c = await srv.join({ cls: "wizard" }), msgs: any[] = [];
      c.onMessage("title", (m: any) => msgs.push(m));
      await until(() => !!srv.room?.state.players.get(c.sessionId), "joined");
      heroes.push({ c, p: srv.room.state.players.get(c.sessionId), id: c.sessionId, msgs });
    }
    const room = srv.room;
    const [A, B, S] = heroes;
    const wild = [...room.state.mobs.values()].find((m: any) => !m.owner && !m.dead && m.kind === "slime") ?? [...room.state.mobs.values()].find((m: any) => !m.owner && !m.dead);
    const x = wild.x, y = wild.y;
    for (const [h, dx] of [[A, 0], [B, TILE], [S, 2 * TILE]] as const) { h.p.x = x + dx; h.p.y = y + 3 * TILE; h.p.dead = false; h.p.invulnUntil = Date.now() + 60_000; }
    A.p.party = B.p.party = "pty";
    A.p.champs = CHAMPION_TITLES[0].at - 1; // one short of Champion Hunter
    let seq = 0;
    const kill = (champion: boolean) => {
      const id = `gm_ch${++seq}`;
      room.spawnMob("slime", -1, id, { x, y, level: 5 });
      const m = room.state.mobs.get(id);
      if (champion) room.champs.make(m, id, ["taint"]); else room.champs.clear(m);
      m.stunUntil = Date.now() + 60_000;
      room.hitTarget(A.id, id, 1e9, [0, 0]);
      return m;
    };
    kill(false);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(A.p.champs, CHAMPION_TITLES[0].at - 1, "a plain monster doesn't count");
    kill(true);
    const T = CHAMPION_TITLES[0].title;
    await until(() => ownsTitle(A.p.titles ?? 0, T), "the killer reaches Champion Hunter");
    assert.equal(A.p.champs, CHAMPION_TITLES[0].at);
    await until(() => B.p.champs === 1, "the group member close by counts it");
    assert.equal(S.p.champs ?? 0, 0, "a stranger close by doesn't");
    await until(() => A.msgs.some((m) => m.earned === "Champion Hunter" && m.head === "Champions slain!"), "announced with its heading");
    await until(() => B.msgs.some((m) => m.champs === 1 && m.next === CHAMPION_TITLES[0].at && !m.earned), "the count reaches the panel");
    assert.equal(room.snapshot(A.p).champs, CHAMPION_TITLES[0].at, "saved");
    assert.equal(room.snapshot(S.p).champs, undefined, "none: left out of the save");
  } finally { await srv.stop(); }
});
