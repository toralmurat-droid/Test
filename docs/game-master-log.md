# Game master log

Memory of the game master routine between runs (rules: [game-master-routine.md](game-master-routine.md)).
Newest first. Each run adds one line to "Runs" in its own PR.

## Next major

First major release: Sunday 2026-12-27. Plan written by the Friday 2026-12-25 run.

## Backlog

- Titles could also come from elite/champion streaks.
- Act 6 Crown court and the crows/magi, Badlands vultures, Gullet Worms still never come as champions (own family + affix still to come).
- Quest concepts leftovers (docs/quest-concepts-progress.md "Open for a later session"): titles only from Rumours/Apprentice; rumour ambusher farm rate in parties.

## Runs

- 2026-12-24 (Thursday): monsters/mechanics. Ossuary Host champion family (Act 3 moors: wight, legionary, mistwraith, bonehound, now boghag too) with a new affix Barrow-Called (two bone hounds at half health; shared/champions.ts AFFIX_FX.barrow, server/champions.ts hurt, championFx barrowcall/barrow); pickAffixes handles a 3-affix pool; forge affixCost barrow 0.6.
- 2026-12-23 (Wednesday): quests/progression. Deep dungeon titles: finishing the Hollow Abbot (Lantern Crypt) gives Choirbreaker, the Last Water-King (Undercity) gives Wellbane (shared/cosmetics.ts DUNGEON_TITLES keyed by quest id, server/titles.ts questTitle; past clears get them on load); ACCOUNT_API 6 (backlog item done).
- 2026-12-22 (Tuesday): UI/QoL + onboarding. F1 opens the Controls list from anywhere (keymode.ts FIXED_KEYS.controls, shown in the list and the Esc menu); First Steps hints and Rowan's farewell mention F1 (backlog item done), PR #600.
- 2026-12-21 (Monday): characters/progression. Boss slayer titles: each of the 8 great bosses (constants.ts BOSS) gives its own title to the killer and nearby group (shared/cosmetics.ts BOSS_TITLES, server/titles.ts bossTitle); ACCOUNT_API 5.
- 2026-12-20 (Sunday, not a major day: daily mode): UI/QoL. Controls page in the Esc menu, built from the keyboard layout tables (client/src/controls.ts, keymode.ts controlsList).
- 2026-12-19: routine set up (no run yet).
