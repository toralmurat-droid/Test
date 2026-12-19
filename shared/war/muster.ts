/**
 * The Muster (Murat 2026-12-19: "clans should create new units every so often"). Every MUSTER.everyDays war days each
 * clan raises a new unit type: one of its soldier roles (archer, pike or rider; a role the clan never fielded comes first,
 * so a Hide-Kin host learns the bow and Redfang the pike) re-made with its own name, HP / damage / speed multipliers in a
 * narrow range, a power budget, and maybe a bane (a troop it is drilled to beat). The clan keeps its MUSTER.live newest
 * units; each takes the place of that role's soldiers wherever the clan fields it (patrols, Holds, columns, sieges,
 * battles...). A role it lacked is fielded from its first muster on, for good (learnedRole, troops.ts fieldRole): once
 * that unit retires, the role keeps its plain numbers and the name of the unit that taught it.
 *
 * Pure and deterministic: a unit is a function of (clan, muster number), and the muster number of the war day, so the
 * server and every client agree without a save field or a message. The war tick is plugged in with setMusterTick (the
 * server on each tick, the client on each "war" snapshot); with none set (tests, the balance sims) no unit is live and
 * every soldier fights as before. Troop numbers never enter the strategic war (rules.ts), so the war sim gate is unchanged.
 */
import type { ClanKey } from "./clans";
import { CLAN_KEYS, CLANS } from "./clans";
import { WAR } from "./rules";
import { CLAN_ROLES, TROOP_SHORT, type TroopRole } from "./troops";

export type MusterRole = Exclude<TroopRole, "foot">;
export const MUSTER_ROLES: readonly MusterRole[] = ["archer", "pike", "rider"];

export const MUSTER = {
  /** Master switch: off, no unit is ever live. */
  live: true,
  /** A new unit per clan every this many war days (a war day is 24 hours: shared/war/council.ts warDay). */
  everyDays: 7,
  /**
   * Units a clan keeps: a new one retires its oldest (Murat 2026-12-19: 5, mixed in the ranks). The roles cycle, so a role
   * has one or two live units at once; its soldiers are split between them (a soldier's unit slot: troops.ts troopWeapon).
   */
  keep: 5,
  /** Multiplier ranges (inclusive, steps of 0.05) on the role's numbers (troops.ts troopStats). */
  range: { hp: [0.8, 1.3], dmg: [0.8, 1.3], speed: [0.9, 1.15] } as Record<"hp" | "dmg" | "speed", [number, number]>,
  /**
   * Power = hp x dmg x sqrt(speed) (+ `baneCost` with a bane) in [min, max]: a new unit is a little stronger than the
   * soldier it replaces, never much (the role squads were tuned to cost a lone hero within ~10 points: pve.ts --roles).
   */
  power: { min: 0.95, max: 1.1 },
  /** A bane: x mult on its blows and shots at soldiers of that role (troop against troop only, never heroes or monsters). */
  bane: { chance: 0.5, mult: 1.3 },
  baneCost: 0.03,
  /** What a new archer unit of a clan that never had archers shoots (client projectile kind, px/s). */
  shot: { wardens: ["arrow", 240], redfang: ["stone", 180], host: ["arrow", 210], hidekin: ["stone", 170], veiled: ["sunbolt", 170] } as Record<ClanKey, [string, number]>,
};

/** Name parts per clan: a word before the role's noun ("Thornwall crossbowman"). */
const PREFIX: Record<ClanKey, string[]> = {
  wardens: ["Oakshield", "Hearthguard", "Greywatch", "Thornwall", "Kingsward", "Ashgrove", "Stonebridge", "Lanternkeep"],
  redfang: ["Bloodtooth", "Rustjaw", "Redmane", "Gorehand", "Scarback", "Cinderfang", "Ironhowl", "Wolfbane"],
  host: ["Gravebound", "Ashen", "Cairn", "Marrow", "Hollow", "Deathless", "Barrow", "Charnel"],
  hidekin: ["Deepburrow", "Mudhide", "Tusk", "Rootgnaw", "Bristleback", "Sinkhole", "Mawborn", "Stonehide"],
  veiled: ["Sunveil", "Glassborn", "Dunewind", "Mirage", "Goldhand", "Starsand", "Ember", "Noonblade"],
};
const NOUN: Record<MusterRole, string[]> = {
  archer: ["crossbowman", "skirmisher", "bowman", "javelineer", "sharpshooter"],
  pike: ["halberdier", "spearwall", "shieldbearer", "guardsman", "spearman"],
  rider: ["outrider", "cavalier", "horseman", "charger", "warhound rider"],
};

/** A clan's mustered unit: the role it re-makes, its name, multipliers, maybe a bane, what it shoots (archers). */
export interface Unit {
  clan: ClanKey; n: number; role: MusterRole; name: string;
  hp: number; dmg: number; speed: number; bane?: TroopRole;
  shot?: string; shotSpeed?: number;
  /** The war day it was raised. */
  day: number;
}

/** Power of a unit (MUSTER.power). */
export const unitPower = (u: Pick<Unit, "hp" | "dmg" | "speed" | "bane">): number => u.hp * u.dmg * Math.sqrt(u.speed) + (u.bane ? MUSTER.baneCost : 0);

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; }
const step = (v: number) => Math.round(v * 20) / 20;
const clamp = (v: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, v));

/** The order clan `k` re-makes its roles in: the roles it never had first, then the rest, each group shuffled per clan. */
export function roleCycle(k: ClanKey): MusterRole[] {
  const r = rng(hash(`${k}:cycle`)), mix = (a: MusterRole[]) => a.map((x) => [r(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const lacks = MUSTER_ROLES.filter((x) => !CLAN_ROLES[k]?.[x]);
  return [...mix(lacks), ...mix(MUSTER_ROLES.filter((x) => !lacks.includes(x)))];
}

/** Clan `k`'s unit of muster number `n` (n >= 0): deterministic, always inside MUSTER's ranges and power budget. */
export function musterUnit(k: ClanKey, n: number): Unit {
  const M = MUSTER, r = rng(hash(`${k}:unit:${n}`)), cyc = roleCycle(k), role = cyc[n % cyc.length];
  const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length) % a.length];
  const name = `${pick(PREFIX[k])} ${pick(NOUN[role])}`;
  const bane = r() < M.bane.chance ? pick((["foot", ...MUSTER_ROLES] as TroopRole[]).filter((x) => x !== role)) : undefined;
  const at = (lo: number, hi: number) => lo + r() * (hi - lo);
  let hp = step(at(...M.range.hp)), dmg = step(at(...M.range.dmg));
  const speed = step(at(...M.range.speed));
  const want = at(M.power.min, M.power.max) - (bane ? M.baneCost : 0), k0 = Math.sqrt(want / (hp * dmg * Math.sqrt(speed)));
  hp = step(clamp(hp * k0, M.range.hp)); dmg = step(clamp(dmg * k0, M.range.dmg));
  // rounding and clamping may leave the budget: nudge damage, then HP, in 0.05 steps until it fits
  for (let i = 0; i < 40 && unitPower({ hp, dmg, speed, bane }) > M.power.max; i++) { if (dmg > M.range.dmg[0]) dmg = step(dmg - 0.05); else hp = step(hp - 0.05); }
  for (let i = 0; i < 40 && unitPower({ hp, dmg, speed, bane }) < M.power.min; i++) { if (hp < M.range.hp[1]) hp = step(hp + 0.05); else dmg = step(dmg + 0.05); }
  const u: Unit = { clan: k, n, role, name, hp, dmg, speed, day: n * M.everyDays };
  if (bane) u.bane = bane;
  if (role === "archer") { const own = CLAN_ROLES[k]?.archer, s = M.shot[k]; u.shot = own?.shot ?? s[0]; u.shotSpeed = own?.shotSpeed ?? s[1]; }
  return u;
}

/** The muster number of a war day: one a clan every MUSTER.everyDays days (the first on day 0). */
export const musterOfDay = (day: number): number => Math.floor(Math.max(0, day) / MUSTER.everyDays);

let liveTick = -1;
const cache = new Map<string, Unit>();
/** Plug in the war tick (server: each war tick; client: each "war" snapshot). Below 0: no unit is live (the default). */
export function setMusterTick(tick: number): void { liveTick = Number.isFinite(tick) ? Math.floor(tick) : -1; }
/** The war tick the units follow (-1: none). */
export const musterTick = (): number => liveTick;

function cached(k: ClanKey, n: number): Unit {
  const key = `${k}:${n}`;
  let u = cache.get(key);
  if (!u) { if (cache.size > 200) cache.clear(); u = musterUnit(k, n); cache.set(key, u); }
  return u;
}
/** Clan `k`'s live units at war tick `tick` (default: the plugged-in tick), newest first. */
export function liveUnits(k: ClanKey, tick = liveTick): Unit[] {
  if (!MUSTER.live || tick < 0) return [];
  const n = musterOfDay(Math.floor(tick / WAR.ticksPerDay)), out: Unit[] = [];
  for (let i = n; i >= 0 && out.length < MUSTER.keep; i--) out.push(cached(k, i));
  return out;
}
/**
 * The unit that first taught clan `k` a role it never had (CLAN_ROLES), once that muster has come (tick: default the
 * plugged-in one): the clan fields the role from then on, with this unit's name and shot when no live unit re-makes it.
 */
export function learnedRole(k: ClanKey, role: TroopRole, tick = liveTick): Unit | undefined {
  if (role === "foot" || !MUSTER.live || tick < 0 || CLAN_ROLES[k]?.[role]) return undefined;
  const i = roleCycle(k).indexOf(role);
  return i >= 0 && musterOfDay(Math.floor(tick / WAR.ticksPerDay)) >= i ? cached(k, i) : undefined;
}

/** Clan `k`'s live units of `role`, newest first (0 to 2 with MUSTER.keep 5: the roles cycle). */
export function roleUnits(k: ClanKey, role: TroopRole, tick = liveTick): Unit[] {
  if (role === "foot" || tick < 0) return [];
  return liveUnits(k, tick).filter((u) => u.role === role);
}
/**
 * The live unit a `role` soldier of clan `k` with unit `slot` (troops.ts unitSlot: 0 the newest unit, 1 the one before)
 * fights as, if any; a slot past the role's live units wraps round (a muster since the soldier was raised).
 */
export function unitOf(k: ClanKey, role: TroopRole, tick = liveTick, slot = 0): Unit | undefined {
  const list = roleUnits(k, role, tick);
  return list.length ? list[Math.max(0, Math.floor(slot)) % list.length] : undefined;
}

const ROLE_WORD: Record<MusterRole, string> = { archer: "archers", pike: "pikes", rider: "riders" };

/** "bowman" -> "bowmen", "pike phalanx" -> "pike phalanxes", "outrider" -> "outriders". */
export const plural = (w: string): string => (w.endsWith("man") ? `${w.slice(0, -3)}men` : /(x|s|ch|sh)$/.test(w) ? `${w}es` : `${w}s`);

/** The Herald's line for a new unit: what it is, what it replaces (or that the clan never fielded that role), its edge. */
export function musterLine(u: Unit): string {
  const first = learnedRole(u.clan, u.role, u.day * WAR.ticksPerDay)?.n === u.n, was = CLAN_ROLES[u.clan]?.[u.role]?.name ?? (first ? undefined : learnedRole(u.clan, u.role, u.day * WAR.ticksPerDay)?.name), pct = (v: number) => `${v >= 1 ? "+" : ""}${Math.round((v - 1) * 100)}%`;
  const mate = roleUnits(u.clan, u.role, u.day * WAR.ticksPerDay).find((x) => x.n !== u.n); // (the role's other live unit, if any: they share the ranks)
  const what = mate ? `beside their ${plural(mate.name)}` : was ? `in place of their ${plural(was)}` : `their first ${ROLE_WORD[u.role]}`;
  const edge = [u.hp !== 1 ? `${pct(u.hp)} life` : "", u.dmg !== 1 ? `${pct(u.dmg)} damage` : "", u.speed !== 1 ? `${pct(u.speed)} speed` : "", u.bane ? `drilled against ${u.bane === "foot" ? "foot soldiers" : ROLE_WORD[u.bane as MusterRole]}` : ""].filter(Boolean).join(", ");
  return `${CLANS[u.clan].name} muster a new unit: ${TROOP_SHORT[u.clan]} ${plural(u.name)}, ${what}${edge ? ` (${edge})` : ""}.`;
}

/** The Herald's lines on war tick `tick`: one per clan on the first tick of a muster day (every MUSTER.everyDays war days), else none. */
export function musterNews(tick: number): { clan: ClanKey; text: string }[] {
  if (!MUSTER.live || tick <= 0 || tick % (WAR.ticksPerDay * MUSTER.everyDays) !== 0) return [];
  return CLAN_KEYS.map((k) => { const u = liveUnits(k, tick)[0]!; return { clan: k, text: musterLine(u) }; });
}
