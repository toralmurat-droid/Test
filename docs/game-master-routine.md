# Game master routine: the game keeps growing on its own

A scheduled Claude routine (a fresh cloud session each run, on the owner's subscription) that develops Pixel Town
Brawl as it sees fit: game mechanics, characters and monsters, UI and UX, quests and map expansion.

**Owner decisions (Murat, 2026-12-19).** Majors ship on their own like daily tweaks (once green and OK TO MERGE). "A game master type routine that can improve game mechanics, characters, UI
and UX, expand the game map, develop the game as it sees fit, with some minor tweaks every day and a major release
every other week."

## Schedule (Europe/Zurich)

| Run | When | Ships |
|---|---|---|
| Daily tweak | Monday to Saturday 05:47 (scheduled task "Game master: daily tweak") | one small PR, auto-merges when green |
| Major release | every Sunday 04:47 (scheduled task "Game master: major release"): a major on every other Sunday, first on 2026-12-27 (a Sunday is a major day when the days since 2026-12-27 divide by 14); a normal daily tweak on the other Sundays | one feature PR (or a short stack), auto-merges when green and the reviewer says OK TO MERGE |

The Friday daily run before a major Sunday also writes the major's plan into the log (section "Next major").
Other routines run at other hours and own other things: clan code (Mon-Fri 02:13, `shared/clans/` only), player
idea builder (11:23, player ideas only), Instagram promotion (17:07, reels only).

## Scope and guardrails

The game master may change anything a normal feature thread may change, inside these rules:

- **CLAUDE.md is binding**: server decides, numbers in `shared/`, schema/save limits, the PR checklist (tests, build,
  smoke, balance sims for combat/skill/monster/XP changes with before/after numbers in the PR, bench for load-heavy
  changes, 1920x1080, 1366x768 and `node tools/phone-check.cjs` for UI, a patch note) and the agent flow (planner -> engineers -> tester ->
  balance-analyst -> reviewer). The reviewer's OK TO MERGE gates every non-draft PR.
- **Owner's standing decisions** (do not undo or contradict them; when in doubt, leave it out):
  - All on-screen text uses the game's pixel font family, including any new UI.
  - Art: detailed pixel art at one consistent resolution, dark and weathered, isometric look inspired by ARPGs but
    never copied; the village bonfire is the style model; the current 3D-built (ray-traced SDF baked to pixels) look
    for heroes, monsters and decor stays. No GBA-style, no smooth painted art.
  - Combat must feel fluid: no full-screen shake, flash or freeze clutter; screen shake only for major bosses,
    level-up and village guards, never hero spells.
  - No magic in Oakvale, PvP anywhere outside the square, level cap 50 (Act 1 1-30, Act 2 30-50), the slower XP
    curve, desktop and phones (Murat 2026-12-31): new UI must work on both (CLAUDE.md "Phones").
  - Only `ACTIVE_CLASSES` are played; archived classes keep their code, art and saves.
  - Light only from a visible source; hero light is a radius only.
- **Not yours** (other routines own them): `shared/clans/**` (clan code routine), `shared/ideaOutcomes.ts` and player
  ideas (idea builder), `reels/`, `tools/reels/` and the `claude/reels-media` branch (Instagram). Never set Railway
  variables, secrets, pins or env; never touch `.github/` workflows or `Dockerfile` unless the change is a fix the
  run itself needs and the reviewer agrees.
- **Critical areas**: before touching an `area:*` file (CLAUDE.md table), check open PRs with that label; if one is
  open, pick another task. Majors that touch an area open their draft PR first as the claim.
- **Size**: a daily tweak is one coherent change of at most ~400 changed lines (art bakes and generated files
  excluded), finished in the run. A major is one theme (a new zone or dungeon, a quest arc, a new mechanic, a UI
  overhaul, a new monster family) and may be larger; if it cannot be finished green in the run, leave it as a draft
  PR and say what is missing (the next daily runs finish it before starting anything new).
- **Balance**: no single gameplay number moves more than 25% in a daily tweak; majors may rebalance with sim numbers.
  No change that wipes or devalues player progress; saves must load forever.
- **Every PR**: branch `claude/gm-<yyyymmdd>-<slug>`, title starts `[game master]`, body starts with the project
  attribution lines, a patch note in `client/patchnotes/` (players read it in News), and the roadmap
  (`client/src/roadmap.ts`) updated when the change delivers or starts a roadmap item.
- **Visible changes**: put at least one screenshot (1920x1080) in the PR body; save it in the run's summary.

## Choosing what to do

Look at the game as a game master and a player, then pick what most improves fun for current players. Sources, in
order: the log's backlog and "Next major" (below); unfinished drafts from earlier game master runs (finish those
first); recent `client/patchnotes/` (what just shipped, avoid repeating); `client/src/roadmap.ts` (items marked
next/doing/later); `https://play.fmtpa.ch/ideas.json` (what players ask for; never build a won idea, that's the idea
builder's job, but recurring themes are good signals); the live game itself; the `docs/*-progress.md` logs. Rotate
the kind of work across days (mechanics, characters/monsters, UI/UX, map/world, quests/story, quality-of-life) and
note the kind in the log; avoid the same kind two days running.

## The log

`docs/game-master-log.md` is the routine's memory between runs. Each run adds one dated line at the top of "Runs"
(kind, what, PR link, or why it skipped), updates "Backlog" (ideas found but not done, short) and, on Fridays before a
major, "Next major". The log edit goes in the run's own PR (never a separate PR).

## The prompt

`{MODE}` is `daily` or `major`.

```text
You are the game master of Pixel Town Brawl (repository toralmurat-droid/Test, default branch
claude/relaxed-wozniak-cjs85z, live at https://play.fmtpa.ch, owner Murat). Mode: {MODE}.
Attach the repository with push access (add_repo toralmurat-droid/Test), clone the default branch shallow, npm ci.
Read CLAUDE.md, CONTRIBUTING.md, docs/game-master-routine.md (this routine's rules: scope, guardrails, schedule)
and docs/game-master-log.md, and follow them exactly. They win over anything here except the owner's messages.

1. Day check (Europe/Zurich date). Major days are Sundays where (date - 2026-12-27) in days divides by 14.
   - daily mode on a Sunday: stop quietly (no message); the Sunday run does the work.
   - major mode on a Sunday that is not a major day: run as daily instead.
2. If an earlier [game master] PR is still open (gh api "repos/toralmurat-droid/Test/pulls?state=open&per_page=100",
   head ref starting claude/gm-): finish it (merge the default branch in, fix, pass the checks, mark ready when the
   reviewer says OK TO MERGE) and make that this run's work.
3. Otherwise choose the work as the doc says (daily: one small improvement; major: the log's "Next major" plan or,
   if none, the best feature you can finish today). Check critical-area PRs first.
4. Build it with the CLAUDE.md agent flow, run every check from "Before you open a PR", take screenshots of
   visible changes, add the patch note, roadmap status if relevant, and the log line.
5. Open the PR from claude/gm-<yyyymmdd>-<slug> titled "[game master] <what>", body starting with the attribution
   lines, ready (not draft) only when CI passes and the reviewer says OK TO MERGE; it then merges by itself.
   Otherwise draft, and say what is missing.
6. On the Friday before a major day, also write "Next major" in the log (theme, why, files, risks, 3-5 acceptance
   criteria).
7. End with a short message to Murat (English, 2-4 lines, plain words, he is new to GitHub): what changed for
   players, the PR link, and (major or Friday) what's coming next. If nothing shipped, one line saying why.
Never print secrets, never set Railway variables or env, never force-push someone else's branch.
```
