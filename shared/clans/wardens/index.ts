/** The wardens' council plug-in (Living Code). Starts from the doctrine's own answer and changes it as the comments below say. */
import { CLAN_PLUGIN_API, kit, type ClanPlugin, type CouncilBriefing, type CouncilOrders } from "../api";

/*
 * Captain Hale, 2026-12-28, v2:
 * The palisade is not built to be left empty. When a foe's siege falls on Warden land within three ticks, the watch
 * holds the wall instead of marching out. We keep our targets; we simply do not leave home while the rams are at the gate.
 */
function council(b: CouncilBriefing): CouncilOrders {
  const o = kit.scriptedCouncil(b);
  if (kit.limits.stances.indexOf("defend") < 0) return o;
  // a foe's siege on Warden land, the one due soonest first (then the lowest id)
  let near: { id: number; name: string; inTicks: number } | undefined;
  for (const s of b.sieges) {
    if (s.owner !== b.clan || s.by === b.clan || s.inTicks > 3) continue;
    if (!near || s.inTicks < near.inTicks || (s.inTicks === near.inTicks && s.id < near.id)) near = { id: s.id, name: s.name, inTicks: s.inTicks };
  }
  if (!near || o.stance === "defend") return o;
  const rationale = ("Palisade doctrine: a foe's siege falls on " + near.name + " within " + near.inTicks + " ticks. The watch holds the wall.").slice(0, kit.limits.rationaleMax);
  const proclamation = ("Man the palisade at " + near.name + ". No one leaves the wall.").slice(0, kit.limits.proclamationMax);
  return { ...o, stance: "defend", proclamation, rationale };
}

export const plugin: ClanPlugin = {
  api: CLAN_PLUGIN_API,
  clan: "wardens",
  version: "2",
  council,
};
