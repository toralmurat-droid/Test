/** The redfang' council plug-in (Living Code). Starts from the doctrine's own answer and changes it as the comments below say. */
import { CLAN_PLUGIN_API, kit, type ClanPlugin, type CouncilBriefing, type CouncilOrders } from "../api";

/** A second target must score at least this share of the first target's doctrine score to be worth the knives. */
const SOFT_SHARE = 0.6;

/*
 * The Redfang Chief, 2026-12-22, v2:
 * We hit two places at once, so the second knife should go where the walls are thin. Of the lands worth robbing,
 * the lads now take the one with the weakest fort and the thinnest guard as the second raid. Nobody climbs a wall
 * when the back door is open.
 */
function council(b: CouncilBriefing): CouncilOrders {
  const o = kit.scriptedCouncil(b);
  if (o.targets.length < 2 || kit.limits.maxTargets < 2) return o;
  const first = b.targets.find((t) => t.id === o.targets[0]);
  if (!first || !(first.doctrineScore > 0)) return o;
  // the softest land still worth a raid: lowest fort, then lowest control, then the lowest id
  const soft = b.targets
    .filter((t) => t.id !== first.id && t.doctrineScore >= first.doctrineScore * SOFT_SHARE)
    .sort((x, y) => x.fort - y.fort || x.control - y.control || x.id - y.id)[0];
  if (!soft || o.targets[1] === soft.id) return o;
  const targets = [first.id, soft.id, ...o.targets.filter((x) => x !== first.id && x !== soft.id)].slice(0, kit.limits.maxTargets);
  const rationale = ("Raid doctrine: " + first.name + " first, and " + soft.name + " second, where the walls are thin (fort " + soft.fort + ", Control " + soft.control + ").").slice(0, kit.limits.rationaleMax);
  return { ...o, targets, rationale };
}

export const plugin: ClanPlugin = {
  api: CLAN_PLUGIN_API,
  clan: "redfang",
  version: "2",
  council,
};
