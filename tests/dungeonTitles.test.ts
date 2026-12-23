// Deep dungeon titles (shared/cosmetics.ts DUNGEON_TITLES, server/titles.ts questTitle / pastQuestTitles): finishing the
// quest that ends on a deep dungeon's named boss gives its title once; heroes who cleared it before get it on load.
import { test } from "node:test";
import assert from "node:assert/strict";
import { startRoom, until as untilMs } from "./helpers/room"; // first: sets SAVE_FILE / IDEAS_FILE to a temp dir
import { BOSS_TITLES, cleanOwned, DUNGEON_TITLES, ownedTitles, ownsTitle, TITLES, unpackCosmetics } from "../shared/cosmetics";
import { CHAINS } from "../shared/quests";
import { META, metaOf } from "../shared/questSteps";
import { pastQuestTitles, questTitle, titleMsg } from "../server/titles";

const until = async (ok: () => boolean, what: string) => assert.ok(await untilMs(ok), what);
const shown = (p: any) => unpackCosmetics(metaOf(p, META.cosm)).title;
const chainOf = (id: string) => CHAINS.findIndex((ch) => ch.quests.some((q) => q.id === id));

test("DUNGEON_TITLES: each a real boss quest with its own title, apart from the boss titles", () => {
  const ids = Object.values(DUNGEON_TITLES), boss = new Set(Object.values(BOSS_TITLES));
  assert.equal(new Set(ids).size, ids.length, "no two dungeons share a title");
  for (const [q, i] of Object.entries(DUNGEON_TITLES)) {
    assert.ok(i > 0 && i < TITLES.length && i < 32, `${q}: title ${i} fits the owned mask`);
    assert.ok(!boss.has(i), `${q}: not a boss title`);
    const c = chainOf(q);
    assert.ok(c >= 0, `${q} is a quest`);
    assert.equal(CHAINS.filter((ch) => ch.quests.some((d) => d.id === q)).length, 1, `${q}: one quest by that id`);
    const d = CHAINS[c].quests.find((x) => x.id === q)!;
    assert.ok(d.steps.some((s) => s.type === "kill" && s.summon), `${q} ends on a named boss`);
  }
  assert.equal(TITLES[DUNGEON_TITLES.hollowabbot], "Choirbreaker");
  assert.equal(TITLES[DUNGEON_TITLES.waterking], "Wellbane");
  const all = ids.reduce((a, i) => a | (1 << i), 0) >>> 0;
  assert.equal(cleanOwned(all, 0), all, "they survive a save and reload");
});

test("questTitle: new once, nothing for other quests, never covers a picked title", () => {
  const p: any = { quests: new Map(), titles: 0 };
  assert.equal(questTitle(p, "bonechoir"), undefined, "not the last quest of the crypt");
  assert.equal(questTitle(p, "toString"), undefined, "own keys only");
  assert.equal(questTitle(p, "hollowabbot"), "Choirbreaker");
  assert.equal(shown(p), DUNGEON_TITLES.hollowabbot, "shown: none was");
  assert.equal(questTitle(p, "hollowabbot"), undefined, "not new the second time");
  assert.equal(questTitle(p, "waterking"), "Wellbane");
  assert.equal(shown(p), DUNGEON_TITLES.hollowabbot, "the first stays shown");
});

test("pastQuestTitles: dungeons cleared before the titles own them on load", () => {
  const p: any = { quests: new Map(), titles: 0 };
  pastQuestTitles(p, (q) => q === "waterking");
  assert.deepEqual(ownedTitles(p.titles), [DUNGEON_TITLES.waterking]);
  const n: any = { quests: new Map(), titles: 0 };
  pastQuestTitles(n, () => false);
  assert.equal(n.titles, 0, "nothing cleared, nothing owned");
  // shown on the first load, then the hero picks "None": later loads leave it at none
  assert.equal(shown(p), DUNGEON_TITLES.waterking, "shown on the first load (none was)");
  titleMsg(p, { i: 0 });
  pastQuestTitles(p, (q) => q === "waterking");
  assert.equal(shown(p), 0, "None stays picked");
  assert.ok(ownsTitle(p.titles, DUNGEON_TITLES.waterking), "still owned");
});

test("room: finishing the Last Water-King gives Wellbane and says so", async () => {
  const srv = await startRoom();
  try {
    const c = await srv.join({ cls: "wizard" }), msgs: any[] = [];
    c.onMessage("title", (m: any) => msgs.push(m));
    await until(() => !!srv.room?.state.players.get(c.sessionId), "joined");
    const room = srv.room, p = room.state.players.get(c.sessionId), ch = chainOf("waterking");
    const qi = CHAINS[ch].quests.findIndex((q) => q.id === "waterking"), d = CHAINS[ch].quests[qi];
    room.qset(p, ch, { questId: qi, questStage: d.steps.length, questCount: 0 });
    room.nextStep(c.sessionId, p, ch);
    const T = DUNGEON_TITLES.waterking;
    assert.ok(ownsTitle(p.titles ?? 0, T), "owned");
    await until(() => msgs.some((m) => m.earned === "Wellbane"), "told");
    assert.ok(msgs.find((m) => m.earned)!.owned.includes(T), "the picker list comes with it");
  } finally { await srv.stop(); }
});
