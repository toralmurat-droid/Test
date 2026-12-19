/**
 * Clan heroes (Murat 2026-12-19: "heroes of each clan that join the fight from time to time"). Each clan has a few named
 * champions; now and then one rides into a big battle (shared/war/battles.ts) at the head of its clan's side, in its
 * first captain's place: a captain with HERO's extra HP and damage on top, a name and a title. Felling one pays more
 * valor and the Herald tells the land. Which battles get a hero, and which hero, is a pure function of the battle id and
 * side, so every room (and every restart) agrees. The server's battles (server/warBattles.ts) read this.
 */
import { CLANS, type ClanKey } from "./clans";
import { hashStr } from "./heralds";

export const HERO = {
  /** Master switch. */
  live: true,
  /** A side of a battle has its clan's hero this often. */
  chance: 0.4,
  /** On top of a battle captain's numbers (BATTLE.captainHp x the officer's HP, the officer's damage): troops.ts troopStats `mod`. */
  hp: 2.5, dmg: 1.4,
  /** Valor (and as much renown) for the hero who fells one, on top of the captain's (WAR_TROOPS.killPts.officer + BATTLE.captainValor). */
  valor: 10,
};

/** A clan's champion: a name, an epithet ("the Oakheart"), and the line the Herald reads when it joins a battle. */
export interface ClanHero { name: string; epithet: string; cry: string }
export const CLAN_HEROES: Record<ClanKey, ClanHero[]> = {
  wardens: [
    { name: "Ser Brannoc", epithet: "the Oakheart", cry: "Hold the line! No step back from the hearth!" },
    { name: "Elsabet", epithet: "Greywatch", cry: "Shields up. They break before we do." },
    { name: "Old Tamsin", epithet: "of the Long Bow", cry: "I have buried better men than these." },
  ],
  redfang: [
    { name: "Vargo", epithet: "Bloodtooth", cry: "Take their gold and their teeth!" },
    { name: "Red Ilka", epithet: "the Flayer", cry: "Run if you like. I like it when they run." },
    { name: "Grosk", epithet: "Ironhowl", cry: "Blood for the Compact!" },
  ],
  host: [
    { name: "Lord Osric", epithet: "the Unburied", cry: "Death is a door. I will hold it open for you." },
    { name: "Mother Vell", epithet: "of the Ossuary", cry: "Every one of you will serve the Host in the end." },
    { name: "The Bell-Knight", epithet: "of Cairnwatch", cry: "Hear the bell. It tolls for you." },
  ],
  hidekin: [
    { name: "Gruntmaw", epithet: "the Deep", cry: "Down! Drag them down into the dark!" },
    { name: "Old Rootgnaw", epithet: "the Burrow-King", cry: "The ground is ours. You only walk on it." },
    { name: "Bristle", epithet: "Tusk-Queen", cry: "Gore them! Trample them!" },
  ],
  veiled: [
    { name: "Aurelia", epithet: "Sun-Speaker", cry: "The noon sees all. It sees you fall." },
    { name: "Kesh", epithet: "the Glass-Blade", cry: "Your fate was written in the sand." },
    { name: "Seer Ammon", epithet: "of the Veil", cry: "I have seen this battle. You lose it." },
  ],
};

/** The hero (if any) of side `side` (0 attacker, 1 defender) of clan `k` in battle `id`: the same in every room and on every restart. */
export function battleHero(id: string, side: 0 | 1, k: ClanKey): ClanHero | undefined {
  if (!HERO.live) return undefined;
  const h = hashStr(`${id}:hero:${side}`);
  if ((h % 1000) / 1000 >= HERO.chance) return undefined;
  const list = CLAN_HEROES[k];
  return list[Math.floor(h / 1000) % list.length];
}

/** The hero's name tag: "Ser Brannoc the Oakheart, hero of the Wardens". */
export const heroTitle = (k: ClanKey, h: ClanHero): string => `${h.name} ${h.epithet}, hero of ${CLANS[k].name.replace(/^The /, "the ")}`;
