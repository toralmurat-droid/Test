/** The redfang' council plug-in (Living Code). Starts from the doctrine's own answer and changes it as the comments below say. */
import { CLAN_PLUGIN_API, kit, type ClanPlugin, type CouncilBriefing, type CouncilOrders } from "../api";

/** A second target must score at least this share of the first target's doctrine score to be worth the knives. */
const SOFT_SHARE = 0.6;
/** A purse held by someone else must score at least this share of a Warden-held first target to go first instead. */
const PURSE_SHARE = 0.75;

/*
 * The Redfang Chief, 2026-12-22, v2:
 * We hit two places at once, so the second knife should go where the walls are thin. Of the lands worth robbing,
 * the lads now take the one with the weakest fort and the thinnest guard as the second raid. Nobody climbs a wall
 * when the back door is open.
 */
/*
 * The Redfang Chief, 2026-12-29, v3:
 * The clan that counters us builds palisades and waits behind them for robbers. When their land tops the list and
 * somebody else's purse is nearly as fat, the lads go for the other purse first, unless the Wardens are the biggest
 * of our foes: then even their stakes must be pulled down. Robbers who climb the stakes for nothing end up on them.
 */
function council(b: CouncilBriefing): CouncilOrders {
  const o = avoidCounter(b, kit.scriptedCouncil(b));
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

/**
 * The first target held by the clan that counters Redfang gives way to the best other-held target worth PURSE_SHARE of
 * it, unless that clan holds the most land among Redfang's foes (or is the briefing's leader).
 */
function avoidCounter(b: CouncilBriefing, o: CouncilOrders): CouncilOrders {
  const first = b.targets.find((t) => t.id === o.targets[0]);
  if (!first || first.owner !== b.counteredBy || !(first.doctrineScore > 0) || first.siege) return o;
  // a counter clan that leads the war in land is everybody's business: no sparing its stakes
  const theirs = b.enemies.find((e) => e.clan === b.counteredBy);
  if (!theirs || b.brakes.leader === b.counteredBy || b.enemies.every((e) => e.land <= theirs.land)) return o;
  const purse = b.targets
    .filter((t) => t.owner !== b.counteredBy && t.doctrineScore >= first.doctrineScore * PURSE_SHARE)
    .sort((x, y) => y.doctrineScore - x.doctrineScore || x.id - y.id)[0];
  if (!purse) return o;
  const targets = [purse.id, ...o.targets.filter((x) => x !== purse.id)].slice(0, kit.limits.maxTargets);
  const rationale = ("Raid doctrine: " + purse.name + " first; " + first.name + " sits behind the stakes of those who counter us.").slice(0, kit.limits.rationaleMax);
  // the march line must name where the knives really go, not the doctrine's first pick
  const proclamation = ("Out on the road, lads. " + purse.name + " is waiting to be robbed.").slice(0, kit.limits.proclamationMax);
  return { ...o, targets, rationale, proclamation };
}

export const plugin: ClanPlugin = {
  api: CLAN_PLUGIN_API,
  clan: "redfang",
  version: "3",
  council,
};
