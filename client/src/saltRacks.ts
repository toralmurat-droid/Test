import { questFinished, questsOf, type Quester } from "../../shared/quests";

/**
 * What hangs on Saltmere's fish racks for this hero (cosmetic, worked out from the hero's own quests like Bess's and
 * Marta's lines): herring once "Smoke and Salt" has the smokehouse going again, cod once "Salt and Steel" brought the
 * winter's cod back from the Redfang. Before either, the drying lines hang bare. Undefined until the hero's quests
 * have arrived, so a veteran never flashes bare racks at login.
 */
export type RackLook = "bare" | "herring" | "cod" | "full";
export function rackLook(hero: Quester | undefined): RackLook | undefined {
  if (!questsOf(hero)) return undefined;
  const herring = questFinished(hero, "smokesalt"), cod = questFinished(hero, "cod");
  return herring && cod ? "full" : herring ? "herring" : cod ? "cod" : "bare";
}
/** Texture key of each look ("salt_fishline" is the full rack, the one every hero saw before). */
export const RACK_KEY: Record<RackLook, string> = { full: "salt_fishline", herring: "salt_fishline_h", cod: "salt_fishline_c", bare: "salt_fishline_0" };
