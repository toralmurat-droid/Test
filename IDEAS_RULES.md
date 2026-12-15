# Player ideas: rules for the idea builder

Players suggest ideas in game (`/idea`, Ideas board). Every hour the best-voted open idea **wins**
(`shared/ideas.ts`, `IDEA.winMinVoters` / `winMinScore`). A daily Claude run, the **idea builder**, turns
winners into pull requests. Murat is the final gate: builder PRs are drafts and only go live when he marks them ready.

## The daily run
1. Read `https://play.fmtpa.ch/ideas.json`. Take every idea with status `won` whose id has no line in
   `shared/ideaOutcomes.ts` yet, oldest first, at most **2 per run**.
2. Judge each one against the rules below.
3. **Rejected:** add `{ id, status: "rejected", reason }` to `shared/ideaOutcomes.ts` (reason: one friendly
   sentence players will read, no code words). All rejections of a run go in one small PR on a `claude/ideas-...`
   branch, **not** a draft (it auto-merges; players see "Rejected" after the deploy).
4. **Accepted:** build it on branch `claude/idea-<id>`, add `{ id, status: "live", pr: <PR number> }` to
   `shared/ideaOutcomes.ts`, a patch note crediting the player ("Suggested by <author>"), and open the PR as a
   **draft**. Title: `Player idea #<id>: <short name>`. Body: the idea text, author, what was built, test results,
   and a screenshot when it is visible. When the build is too big for one run, reject it as "too big for now" instead.
5. Report in the project: which ideas were built (PR links) or rejected, and that Murat marks a draft "Ready for
   review" to ship it (or closes it to drop it; then add a `rejected` line).

## What an idea may change
Allowed (Murat 2026-11-01): new or changed **NPCs, monsters, zones/areas, quests, objects/decor, items, emotes,
cosmetic or text changes**, small quality-of-life fixes, and balance nudges of at most **±10%** on one number.

Not allowed (reject with a kind reason):
- New mechanics or systems (new currencies, classes, PvP rules, game modes), or removing existing content
  ("delete the vampire").
- Anything that touches saves/accounts, the synced schema, the skill engine, deploy files, or the world map
  generators (`area:*` files in CLAUDE.md), or needs a new dependency.
- Anything off-tone: real-world brands/people, copies of other games, modern tech, jokes that break the dark
  medieval mood, anything hateful or sexual.
- Pay-to-win, or one player's personal reward.
- Vague ideas that can't be built without guessing what the player meant.

## How to build it
- Coherent with the world: lore, art style (`docs/art`, the bonfire style reference), level and reward ranges of
  the zone it lands in. All on-screen text in the game's pixel font.
- Small: about 300 changed lines at most (art scripts excluded), in the normal places listed in CLAUDE.md.
- Everything in "Before you open a PR" in CLAUDE.md must pass.
