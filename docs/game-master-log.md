# Game master log

Memory of the game master routine between runs (rules: [game-master-routine.md](game-master-routine.md)).
Newest first. Each run adds one line to "Runs" in its own PR.

## Next major

Next major release: Sunday 2027-01-10 (plan to be written by the Friday 2027-01-08 run).
The first one (2026-12-27, champions in every land) shipped; see Runs.

## Backlog

- Saltmere leftovers (docs/saltmere-rework-progress.md): harbour lanterns lit per hero after the Redfang chain; a real fishing mechanic.
- Quest concepts leftovers (docs/quest-concepts-progress.md "Open for a later session"): titles only from Rumours/Apprentice (rumour ambusher party farm fixed 2026-12-29).

## Runs

- 2027-01-02 (Saturday): quests/story (world reacts to the hero). Saltmere's fish racks follow the hero's own quests: bare drying lines at first, herring after Smoke and Salt, cod after Salt and Steel, both = the old full rack; each look baked only when first needed (client/src/saltRacks.ts, saltmereArt.ts setSaltRacks). Done from docs/saltmere-rework-progress.md "Open for later" (the lanterns half stays open), PR #TBD.
- 2027-01-01 (Friday): map/world QoL. Portal stone travel list shows each destination's monster levels ("Lv a-b"), coloured by the hero's level like name plates; a town's stone shows the nearest wilds (shared/portalLevels.ts, client/src/portal.ts levelTag), PR #620.
- 2026-12-31 (Thursday): characters/progression (backlog item done). Champion hunter titles: each champion slain with the hero there (killing blow or group mate close by, like kill XP) counts, saved as HeroSave.champs; 25 give Champion Hunter, 100 Championsbane (shared/cosmetics.ts CHAMPION_TITLES, server/titles.ts champSlain); the hero panel footer shows the count and the next goal; ACCOUNT_API 7. Also fixed a rumour spot edge case (a "missing" ambusher could rise past its 3-6 tile ring after the snap to open ground; tests/rumours.test.ts failed on 2026-12-31), PR #617.
- 2026-12-30 (Wednesday): UI/UX. Death recap: the death screen lists what struck the hero in the last 8 s (top 4 sources with hits, damage over time and element colour, total taken; overkill left out), from a short per-hero log the server keeps (shared/deathRecap.ts, client/src/deathRecap.ts, TownRoom damagePlayer + "died"), PR #615.
- 2026-12-29 (Tuesday): quests/QoL (backlog item done). A rumour's ambusher felled by a nearby group mate now ends its owner's kill step (decision 9, like chains' own bosses) instead of rising again 15 s later, which made it a party XP farm; strangers and far mates still give no credit (server/rumours.ts kill + RumourHost.groupCredit), PR #613.
- 2026-12-28 (Monday): audio/feel (backlog item done). Every champion affix moment now has a positional sound: rise, split, shift, gang, barrow call + hounds, Siege build/bolts/break (ballista spots kept client-side), pool, burrow/surface, veil/unveil, brand stacks rising in pitch and the flare (client/src/sfx.ts "champ", champ* defs), PR #611.
- 2026-12-27 (Sunday, first major): monsters/mechanics. Champions in every land: the Hollow Court family (Crownguard, Hollow Herald, Court Magus; affixes Hollow Verdict + Risen) and the carrion-eaters (vulture, Gullet Worm, Crown Crow; affix Gorging). Hollow Verdict: a ring at the target's feet striking cold 1.3 s later (dodgeable); Gorging heals 6% max HP per landed blow (shared/champions.ts, server/champions.ts verdicts + struck, championFx/sfx "champ", forge affixCost, pve.ts cases; saved forgings on moved bases keep loading). Every regular Act 4-6 monster now has a family, PR #608.
- 2026-12-26 (Saturday): map/world readability (finishes Friday's backlog item). In wild lands the area banner comes back when walking deeper or back out changes its danger colour for the hero ("Deeper · Lv a-b · Tough"), at most every 20 s, never on a level-up alone (client/src/areaDepth.ts, TownScene showArea/paintArea), PR #607.
- 2026-12-25 (Friday): UI/QoL + world readability. Area banner danger colours: the "Lv a-b" line under an area's name is coloured by the hero's level (grey Easy, white even, orange Tough, red Deadly, same tones as monster name plates) and wild lands show the local band where you stand (shared/spawns.ts levelsAt), PR #606. Wrote "Next major".
- 2026-12-24 (Thursday): monsters/mechanics. Ossuary Host champion family (Act 3 moors: wight, legionary, mistwraith, bonehound, now boghag too) with a new affix Barrow-Called (two bone hounds at half health; shared/champions.ts AFFIX_FX.barrow, server/champions.ts hurt, championFx barrowcall/barrow); pickAffixes handles a 3-affix pool; forge affixCost barrow 0.6.
- 2026-12-23 (Wednesday): quests/progression. Deep dungeon titles: finishing the Hollow Abbot (Lantern Crypt) gives Choirbreaker, the Last Water-King (Undercity) gives Wellbane (shared/cosmetics.ts DUNGEON_TITLES keyed by quest id, server/titles.ts questTitle; past clears get them on load); ACCOUNT_API 6 (backlog item done).
- 2026-12-22 (Tuesday): UI/QoL + onboarding. F1 opens the Controls list from anywhere (keymode.ts FIXED_KEYS.controls, shown in the list and the Esc menu); First Steps hints and Rowan's farewell mention F1 (backlog item done), PR #600.
- 2026-12-21 (Monday): characters/progression. Boss slayer titles: each of the 8 great bosses (constants.ts BOSS) gives its own title to the killer and nearby group (shared/cosmetics.ts BOSS_TITLES, server/titles.ts bossTitle); ACCOUNT_API 5.
- 2026-12-20 (Sunday, not a major day: daily mode): UI/QoL. Controls page in the Esc menu, built from the keyboard layout tables (client/src/controls.ts, keymode.ts controlsList).
- 2026-12-19: routine set up (no run yet).
