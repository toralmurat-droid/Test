/** The hidekin' council plug-in (Living Code). Starts from the doctrine's own answer and adjusts it in character. */
import { CLAN_PLUGIN_API, kit, type ClanPlugin, type CouncilBriefing, type CouncilOrders } from "../api";

/** A target held by the clan we counter is worth this share of the best doctrine score or more: dig there first. */
const PREY_SHARE = 0.8;
/** A foe's siege on our land lands within this many ticks (the whole warning): dig back under that foe ... */
const BITE_TICKS = 6;
/** ... at its best land that digs at least this share of the best doctrine score. */
const BITE_SHARE = 0.35;

/*
 * The Hide-Mother speaks, 2026-11-19, version 2:
 * The Wardens build their walls high and forget the ground beneath them. When their land is nearly as good a dig as
 * the best one, my children go under the Wardens first. Walls do not stop teeth that come from below.
 */
/*
 * The Hide-Mother speaks, 2026-12-24, version 3:
 * When a foe stamps on our roof and its siege is due to fall, we do not wait in the dark for it. My children come
 * up behind the besieger, under its own land, and bite its feet. Our prey still comes first.
 */
/*
 * The Hide-Mother speaks, 2026-12-31, version 4:
 * When a foe stamps on our roof and none of its land lies within reach of our teeth, we do not run out into the open.
 * My children go down into the warrens of the burrow they besiege and wait for them in the dark. Our own dig, when it
 * is about to break through, still comes first.
 */
function council(b: CouncilBriefing): CouncilOrders {
  const o = kit.scriptedCouncil(b);
  if (!o.targets.length || !b.targets.length) return o;
  const best = Math.max(...b.targets.map((t) => t.doctrineScore));
  if (!(best > 0)) return o;
  return huntPrey(b, o, best) ?? biteFeet(b, o, best);
}

/** Version 2: the countered clan's best land goes first when it digs nearly as well. Null when no prey is close. */
function huntPrey(b: CouncilBriefing, o: CouncilOrders, best: number): CouncilOrders | null {
  // the clan we counter, close enough to the doctrine's best: its best land goes first
  const prey = b.targets
    .filter((t) => t.owner === b.counters && t.doctrineScore >= best * PREY_SHARE)
    .sort((x, y) => y.doctrineScore - x.doctrineScore || x.id - y.id)[0];
  if (!prey) return null;
  if (o.targets[0] === prey.id) return o;
  const targets = [prey.id, ...o.targets.filter((t) => t !== prey.id)].slice(0, kit.limits.maxTargets);
  const proclamation = `Dig under ${prey.name}, my children. Their walls do not reach below.`.slice(0, kit.limits.proclamationMax);
  const rationale = `Tunnel: ${prey.name} is held by our prey (${b.counters}, Control ${prey.control}) and digs nearly as well as the best; go under them first.`.slice(0, kit.limits.rationaleMax);
  return { ...o, targets, stance: "attack", proclamation, rationale };
}

/** Version 3: a foe's siege on our land lands soon: dig back under that besieger's best land first. */
function biteFeet(b: CouncilBriefing, o: CouncilOrders, best: number): CouncilOrders {
  // the foe siege on Hide-Kin land due soonest (then the lowest id)
  let near: { name: string; by: string; inTicks: number; id: number } | undefined;
  for (const s of b.sieges) {
    if (s.owner !== b.clan || s.by === b.clan || s.inTicks > BITE_TICKS) continue;
    if (!near || s.inTicks < near.inTicks || (s.inTicks === near.inTicks && s.id < near.id)) near = s;
  }
  if (!near) return o;
  const foe = near.by;
  const back = b.targets
    .filter((t) => t.owner === foe && t.doctrineScore >= best * BITE_SHARE)
    .sort((x, y) => y.doctrineScore - x.doctrineScore || x.id - y.id)[0];
  if (!back) return warrens(b, o, near);
  if (o.targets[0] === back.id) return o;
  const targets = [back.id, ...o.targets.filter((t) => t !== back.id)].slice(0, kit.limits.maxTargets);
  const proclamation = `They stamp on our roof at ${near.name}. Bite their feet at ${back.name}.`.slice(0, kit.limits.proclamationMax);
  const rationale = `Tunnel: ${foe} besiege ${near.name} within ${near.inTicks} ticks; we come up behind them under ${back.name}.`.slice(0, kit.limits.rationaleMax);
  return { ...o, targets, stance: "attack", proclamation, rationale };
}

/** Version 4: no land of the besieger to bite: defend stance, the army waits in the burrow under siege. */
function warrens(b: CouncilBriefing, o: CouncilOrders, near: { name: string; by: string; inTicks: number }): CouncilOrders {
  // our own siege on the first target lands no later than theirs: finish the dig instead
  const ours = b.sieges.find((s) => s.by === b.clan && s.id === o.targets[0]);
  if (ours && ours.inTicks <= near.inTicks) return o;
  const proclamation = `Into the warrens of ${near.name}, my children. Wait for them in the dark.`.slice(0, kit.limits.proclamationMax);
  const rationale = `Tunnel: ${near.by} besiege ${near.name} within ${near.inTicks} ticks and none of their land is in reach; defend the burrow.`.slice(0, kit.limits.rationaleMax);
  return { ...o, stance: "defend", proclamation, rationale };
}

export const plugin: ClanPlugin = {
  api: CLAN_PLUGIN_API,
  clan: "hidekin",
  version: "4",
  council,
};
