# Game master log

Memory of the game master routine between runs (rules: [game-master-routine.md](game-master-routine.md)).
Newest first. Each run adds one line to "Runs" in its own PR.

## Next major

First major release: Sunday 2026-12-27 (plan by the Friday 2026-12-25 run).

**Theme: champions in every land.** Finish the champion system so every land's own monsters can come as named
champions with an affix from their lore: the Crown court family (Act 6) with its own affix, and the Badlands vultures,
Gullet Worms, Crown crows and magi joining a family.
- Why: the backlog's oldest monster item; Act 4-6 players (the highest levels) meet the fewest champions, and the
  champion system (names, affixes, loot, titles) is what makes grinding there exciting. One theme, low save risk.
- Files: `shared/champions.ts` (FAMILIES, FAMILY_OF, AFFIXES, AFFIX_FX), `server/champions.ts` (affix behaviour),
  `client/src/championFx.ts` (affix effect + sound in `sfx.ts`), `shared/forge.ts` affixCost, champion art tint via
  `tools/art/paint/mobs.ts` champOverlay, `tools/art/preview/champions-sheet.ts` for the PR image, tests
  (`tests/champions*.test.ts`, `tests/forge.test.ts`).
- Risks: a new affix that spawns adds (like Barrow-Called) raises per-tick load: bench before/after; flying/burrowing
  kinds (vultures, worms) need affix effects that make sense for them; keep champion HP/loot inside the 25% band of
  the sims (pve.ts before/after); new affix ids are not saved items, so no ACCOUNT_API bump unless a title is added.
- Acceptance: (1) a "court" family exists for the Crown's own monsters with a new affix that works on the server and
  shows on the client (icon, tint, effect, sound); (2) vultures, Gullet Worms, crows and magi can each spawn as a
  champion; (3) pve.ts shows Act 4-6 champion fights winnable for an even-level active class; (4) tests and smoke
  green, bench within 5%; (5) a patch note and a champion sheet image in the PR.

## Backlog

- Titles could also come from elite/champion streaks.
- Act 6 Crown court and the crows/magi, Badlands vultures, Gullet Worms still never come as champions (own family + affix still to come).
- Quest concepts leftovers (docs/quest-concepts-progress.md "Open for a later session"): titles only from Rumours/Apprentice; rumour ambusher farm rate in parties.

## Runs

- 2026-12-26 (Saturday): map/world readability (finishes Friday's backlog item). In wild lands the area banner comes back when walking deeper or back out changes its danger colour for the hero ("Deeper · Lv a-b · Tough"), at most every 20 s, never on a level-up alone (client/src/areaDepth.ts, TownScene showArea/paintArea), PR #607.
- 2026-12-25 (Friday): UI/QoL + world readability. Area banner danger colours: the "Lv a-b" line under an area's name is coloured by the hero's level (grey Easy, white even, orange Tough, red Deadly, same tones as monster name plates) and wild lands show the local band where you stand (shared/spawns.ts levelsAt), PR #606. Wrote "Next major".
- 2026-12-24 (Thursday): monsters/mechanics. Ossuary Host champion family (Act 3 moors: wight, legionary, mistwraith, bonehound, now boghag too) with a new affix Barrow-Called (two bone hounds at half health; shared/champions.ts AFFIX_FX.barrow, server/champions.ts hurt, championFx barrowcall/barrow); pickAffixes handles a 3-affix pool; forge affixCost barrow 0.6.
- 2026-12-23 (Wednesday): quests/progression. Deep dungeon titles: finishing the Hollow Abbot (Lantern Crypt) gives Choirbreaker, the Last Water-King (Undercity) gives Wellbane (shared/cosmetics.ts DUNGEON_TITLES keyed by quest id, server/titles.ts questTitle; past clears get them on load); ACCOUNT_API 6 (backlog item done).
- 2026-12-22 (Tuesday): UI/QoL + onboarding. F1 opens the Controls list from anywhere (keymode.ts FIXED_KEYS.controls, shown in the list and the Esc menu); First Steps hints and Rowan's farewell mention F1 (backlog item done), PR #600.
- 2026-12-21 (Monday): characters/progression. Boss slayer titles: each of the 8 great bosses (constants.ts BOSS) gives its own title to the killer and nearby group (shared/cosmetics.ts BOSS_TITLES, server/titles.ts bossTitle); ACCOUNT_API 5.
- 2026-12-20 (Sunday, not a major day: daily mode): UI/QoL. Controls page in the Esc menu, built from the keyboard layout tables (client/src/controls.ts, keymode.ts controlsList).
- 2026-12-19: routine set up (no run yet).
