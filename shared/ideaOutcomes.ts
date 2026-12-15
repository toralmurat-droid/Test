import type { IdeaOutcome } from "./ideas";

/**
 * What happened to each winning player idea (see IDEAS_RULES.md). The daily idea builder adds one line per winner:
 * "live" with the PR that builds it (the line ships inside that PR, so the board says Live once it is deployed),
 * "rejected" with a short friendly reason shown to players, "reverted" if a built idea was taken out again.
 */
export const IDEA_OUTCOMES: IdeaOutcome[] = [
];
