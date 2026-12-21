// Boss titles (shared/cosmetics.ts BOSS_TITLES, server/titles.ts bossTitle): every great boss gives its own title to the
// killer and the group members close by, once; it shows only when no title is showing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { startRoom, until as untilMs } from "./helpers/room"; // first: sets SAVE_FILE / IDEAS_FILE to a temp dir
import { BOSS_TITLES, cleanOwned, ownedTitles, ownsTitle, TITLES, unpackCosmetics } from "../shared/cosmetics";
import { BOSS, TILE, type MobKind } from "../shared/constants";
import { META, metaOf } from "../shared/questSteps";
import { bossTitle } from "../server/titles";

const until = async (ok: () => boolean, what: string) => assert.ok(await untilMs(ok), what);
const shown = (p: any) => unpackCosmetics(metaOf(p, META.cosm)).title;

test("BOSS_TITLES: one distinct title per boss, nothing else", () => {
  const bosses = Object.keys(BOSS).sort(), titled = Object.keys(BOSS_TITLES).sort();
  assert.deepEqual(titled, bosses, "every boss and only bosses");
  const ids = Object.values(BOSS_TITLES) as number[];
  assert.equal(new Set(ids).size, ids.length, "no two bosses share a title");
  for (const i of ids) assert.ok(i > 0 && i < TITLES.length && i < 32, `title ${i} fits the owned mask`);
  assert.equal(TITLES[BOSS_TITLES.hollowking!], "Crownbreaker");
  const all = ids.reduce((a, i) => a | (1 << i), 0) >>> 0;
  assert.equal(cleanOwned(all, 0), all, "boss titles survive a save and reload");
});

test("bossTitle: new once, kept, never covers a picked title", () => {
  const p: any = { quests: new Map(), titles: 0 };
  assert.equal(bossTitle(p, "banditchief"), "Chiefbreaker");
  assert.equal(shown(p), BOSS_TITLES.banditchief, "shown: none was");
  assert.equal(bossTitle(p, "banditchief"), undefined, "not new the second time");
  assert.equal(bossTitle(p, "sunwright"), "Sunquencher");
  assert.equal(shown(p), BOSS_TITLES.banditchief, "the first one stays shown");
  assert.equal(bossTitle(p, "slime" as MobKind), undefined, "no title for a common monster");
  assert.deepEqual(ownedTitles(p.titles), [BOSS_TITLES.banditchief, BOSS_TITLES.sunwright]);
});

test("room: a boss kill gives its title to the killer and the group close by, not to strangers", async () => {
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
    room.spawnMob("banditchief", -1, "gm_chief", { x, y, level: 12 });
    const m = room.state.mobs.get("gm_chief"); m.stunUntil = Date.now() + 60_000;
    room.hitTarget(A.id, "gm_chief", 1e9, [0, 0]);
    const T = BOSS_TITLES.banditchief!;
    await until(() => ownsTitle(A.p.titles ?? 0, T) && ownsTitle(B.p.titles ?? 0, T), "killer and group member own it");
    assert.ok(!ownsTitle(S.p.titles ?? 0, T), "a stranger close by gets nothing");
    assert.equal(shown(A.p), T, "shown on the killer");
    await until(() => A.msgs.some((x) => x.earned === "Chiefbreaker") && B.msgs.some((x) => x.earned === "Chiefbreaker"), "both told");
    assert.ok(A.msgs.find((x) => x.earned)!.owned.includes(T), "the picker list comes with it");
    // a second kill: nothing new, no second message
    const n = A.msgs.length;
    room.spawnMob("banditchief", -1, "gm_chief2", { x, y, level: 12 });
    room.state.mobs.get("gm_chief2").stunUntil = Date.now() + 60_000;
    room.hitTarget(A.id, "gm_chief2", 1e9, [0, 0]);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(A.msgs.slice(n).filter((x) => x.earned).length, 0, "no second announcement");
  } finally { await srv.stop(); }
});
