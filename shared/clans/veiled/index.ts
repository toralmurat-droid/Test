/** The veiled' council plug-in (Living Code). Starts from the doctrine's own answer and changes it as the comments below say. */
import { CLAN_PLUGIN_API, kit, type ClanPlugin, type CouncilBriefing, type CouncilOrders } from "../api";

/*
 * The Veiled Oracle, 2026-12-25, v2:
 * A rite is strongest where the circle is already drawn. When our first pick lies in a region where the Circle holds
 * no land, and a target in one of our own regions is favoured at least 60% as much, we chant there first. We never
 * turn away from the land ahead of all, nor from a siege already set.
 */
const OWN_REGION_SHARE = 0.6;

/*
 * The Veiled Oracle, 2027-01-01, v3:
 * A circle that breaks cannot widen. When a foe's siege on our land is already set or lands within the hour, and no
 * rite of ours on the first target lands sooner, the Circle holds: we keep our targets but guard our own ground.
 * The chant names the land that is threatened, so our children know where to stand.
 */
const HOLD_TICKS = 6;

function council(b: CouncilBriefing): CouncilOrders {
  const o = chooseTargets(b);
  // the nearest foe siege on Circle land (then the lowest id)
  let threat: { id: number; name: string; inTicks: number } | undefined;
  for (const sg of b.sieges) {
    if (sg.owner !== b.clan || sg.by === b.clan || sg.inTicks > HOLD_TICKS) continue;
    if (!threat || sg.inTicks < threat.inTicks || (sg.inTicks === threat.inTicks && sg.id < threat.id)) threat = { id: sg.id, name: sg.name, inTicks: sg.inTicks };
  }
  if (!threat || o.stance === "defend") return o;
  const firstId = o.targets[0];
  const first = firstId === undefined ? undefined : b.targets.find((t) => t.id === firstId);
  if (first && first.siege && first.siege.by === b.clan && first.siege.inTicks <= threat.inTicks) return o;
  const rationale = ("Ritual doctrine: a foe siege at " + threat.name + " in " + threat.inTicks + " ticks. The circle holds before it widens.").slice(0, kit.limits.rationaleMax);
  const proclamation = ("Chant louder. " + threat.name + " must not fall.").slice(0, kit.limits.proclamationMax);
  return { ...o, stance: "defend", proclamation, rationale };
}

/** v2: the first target moves into a region the Circle already holds when one is favoured enough. */
function chooseTargets(b: CouncilBriefing): CouncilOrders {
  const o = kit.scriptedCouncil(b);
  if (o.targets.length === 0) return o;
  const first = b.targets.find((t) => t.id === o.targets[0]);
  if (!first || first.siege || (b.brakes.leader && first.owner === b.brakes.leader)) return o;
  const regions: string[] = [];
  for (const l of b.lands.list) if (regions.indexOf(l.region) < 0) regions.push(l.region);
  if (regions.indexOf(first.region) >= 0) return o;
  // the best-rated foe target inside a region the Circle already holds (then the lowest id)
  let near: { id: number; name: string; region: string; score: number } | undefined;
  for (const t of b.targets) {
    if (t.owner === b.clan || regions.indexOf(t.region) < 0 || t.doctrineScore < first.doctrineScore * OWN_REGION_SHARE) continue;
    if (!near || t.doctrineScore > near.score || (t.doctrineScore === near.score && t.id < near.id)) near = { id: t.id, name: t.name, region: t.region, score: t.doctrineScore };
  }
  if (!near) return o;
  const id = near.id;
  const targets = [id, ...o.targets.filter((x) => x !== id)].slice(0, kit.limits.maxTargets);
  const rationale = ("Ritual doctrine: the circle is already drawn in the " + near.region + ". " + near.name + " before " + first.name + ", where we hold nothing.").slice(0, kit.limits.rationaleMax);
  const proclamation = ("The circle widens over " + near.name + ". It is written.").slice(0, kit.limits.proclamationMax);
  return { ...o, targets, proclamation, rationale };
}

export const plugin: ClanPlugin = {
  api: CLAN_PLUGIN_API,
  clan: "veiled",
  version: "3",
  council,
};
