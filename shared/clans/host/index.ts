/** The host' council plug-in (Living Code). Starts from the doctrine's own answer and changes it as the comments below say. */
import { CLAN_PLUGIN_API, kit, type ClanPlugin, type CouncilBriefing, type CouncilOrders } from "../api";

/*
 * The Pale Marshal, 2026-11-18, v2:
 * The engines already stand before a wall of ours. We do not walk away from a siege we have raised; the dead finish
 * what they begin. When the Host's own siege lies on one of our targets, that land is our first order of the day.
 *
 * The Pale Marshal, 2026-12-23, v3:
 * When no engine of ours stands before a wall and a foe's siege falls on our land within three ticks, we hold.
 * Let them come to the graves; every one who dies there joins us. Our own sieges still come first.
 *
 * The Pale Marshal, 2026-12-30, v4:
 * A wall that has stood long does not fall to the day. When our first target is a full fortress and no engine of ours
 * stands before it, we feint: by day the living chase our shadow to the second land, and at night the whole Host
 * falls on the fortress, for the night is ours.
 */
function council(b: CouncilBriefing): CouncilOrders {
  const o = kit.scriptedCouncil(b);
  if (o.targets.length === 0) return o;
  const ownSiege = b.targets.some((t) => !!t.siege && t.siege.by === b.clan && t.owner !== b.clan);
  if (!ownSiege && kit.limits.stances.indexOf("defend") >= 0) {
    // a foe's siege on Host land, the one due soonest first (then the lowest id)
    let near: { id: number; name: string; inTicks: number } | undefined;
    for (const s of b.sieges) {
      if (s.owner !== b.clan || s.by === b.clan || s.inTicks > 3) continue;
      if (!near || s.inTicks < near.inTicks || (s.inTicks === near.inTicks && s.id < near.id)) near = { id: s.id, name: s.name, inTicks: s.inTicks };
    }
    if (near) {
      const rationale = ("Siege doctrine: a foe's siege falls on " + near.name + " within " + near.inTicks + " ticks and no engine of ours is raised. We hold; the fallen rise.").slice(0, kit.limits.rationaleMax);
      const proclamation = ("Let them come to " + near.name + ". Every one who dies joins us.").slice(0, kit.limits.proclamationMax);
      return { ...o, stance: "defend", proclamation, rationale };
    }
  }
  // our own siege already running on a legal target, the one due soonest first (then the lowest id)
  let raised: { id: number; name: string; inTicks: number } | undefined;
  for (const t of b.targets) {
    if (!t.siege || t.siege.by !== b.clan || t.owner === b.clan) continue;
    if (!raised || t.siege.inTicks < raised.inTicks || (t.siege.inTicks === raised.inTicks && t.id < raised.id)) raised = { id: t.id, name: t.name, inTicks: t.siege.inTicks };
  }
  if (!raised) return feint(b, o);
  if (o.targets[0] === raised.id) return o;
  const id = raised.id;
  const targets = [id, ...o.targets.filter((x) => x !== id)].slice(0, kit.limits.maxTargets);
  const rationale = ("Siege doctrine: our engines already stand before " + raised.name + ". The Host finishes what it begins.").slice(0, kit.limits.rationaleMax);
  const proclamation = ("The dead march on " + raised.name + ". They do not tire.").slice(0, kit.limits.proclamationMax);
  return { ...o, targets, proclamation, rationale };
}

/** Fort at or above which a first target counts as a fortress worth the night feint. */
const FORTRESS = 0.8;

/** v4: the doctrine's first target is a fortress with no siege of ours and a second target exists: feint (day decoy, night push). */
function feint(b: CouncilBriefing, o: CouncilOrders): CouncilOrders {
  if (o.targets.length < 2 || kit.limits.stances.indexOf("feint") < 0) return o;
  const first = b.targets.find((t) => t.id === o.targets[0]);
  const second = b.targets.find((t) => t.id === o.targets[1]);
  if (!first || !second || first.fort < FORTRESS || (first.siege && first.siege.by === b.clan)) return o;
  const rationale = ("Siege doctrine: " + first.name + " is a fortress (fort " + first.fort + "). By day we draw them to " + second.name + "; by night the Host falls on the walls.").slice(0, kit.limits.rationaleMax);
  return { ...o, stance: "feint", rationale };
}

export const plugin: ClanPlugin = {
  api: CLAN_PLUGIN_API,
  clan: "host",
  version: "4",
  council,
};
