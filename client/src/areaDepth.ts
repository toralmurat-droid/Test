import type { LevelTone } from "./monsterInfo";

/**
 * Wild lands span many levels (the Whispering Woods Lv 1-25), so the area banner comes back when walking deeper (or
 * back out) changes how dangerous the land is for the hero. Pure, so tests can drive it.
 */
export const AREA_DEPTH = {
  /** How often the hero's spot is looked at (ms) */
  checkMs: 500,
  /** No banner again sooner than this after the last one (ms): keeps a hero on a level edge from seeing it flicker */
  minGapMs: 20_000,
};

const RANK: Record<LevelTone, number> = { trivial: 0, even: 1, tough: 2, deadly: 3 };

/** What the banner last told the hero: the land, its danger tone, the hero's level then, and when. */
export interface DepthState { name: string; tone: LevelTone; level: number; shownAt: number }

/**
 * Where the hero now stands in the same wild land: "deeper" or "safer" when walking there changed the tone and the
 * last banner is old enough, else null. A level-up changes the tone without a step taken, so it only updates the state.
 */
export function depthChange(st: DepthState, name: string, tone: LevelTone, level: number, now: number): "deeper" | "safer" | null {
  if (st.name !== name) return null;
  if (level !== st.level) { st.level = level; st.tone = tone; return null; }
  if (tone === st.tone || now - st.shownAt < AREA_DEPTH.minGapMs) return null;
  return RANK[tone] > RANK[st.tone] ? "deeper" : "safer";
}
