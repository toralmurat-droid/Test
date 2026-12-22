/**
 * Keyboard layouts (Murat 2026-11-07), picked in the game menu (Esc) and remembered in the browser.
 *
 *   classic: WASD walk, skills on 1-0, Q / V potions, C character, G bag, T skills, E use, F dodge, R ranged weapon.
 *   spells:  Diablo style. The mouse walks (WASD do not), spells on Q W E R T 1 2 3 4 5, C bag, D / F potions,
 *            H character, K skills, G use, X dodge, V ranged weapon. Arrow keys still walk. Space without a spell on it
 *            is a second left click (walk there, attack what is under the mouse). Hold Tab to stand still: clicks
 *            attack in place.
 *
 * Keys are matched by the letter typed (so they follow the keyboard's own layout) and, for digits, by the key's
 * place on the keyboard (on AZERTY the top row types &é"... without Shift).
 */
export type KeyMode = "classic" | "spells";
export type KeyAction = "potion" | "mana" | "ranged" | "dodge" | "hero" | "interact" | "bag" | "tree";

interface Layout { slots: string[]; actions: Record<KeyAction, string>; name: string }

const LAYOUTS: Record<KeyMode, Layout> = {
  classic: {
    name: "Classic (WASD, skills 1-0)",
    slots: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
    actions: { potion: "Q", mana: "V", ranged: "R", dodge: "F", hero: "C", interact: "E", bag: "G", tree: "T" },
  },
  spells: {
    name: "Spell keys (Q W E R T 1-5, mouse walks)",
    slots: ["Q", "W", "E", "R", "T", "1", "2", "3", "4", "5"],
    actions: { potion: "D", mana: "F", ranged: "V", dodge: "X", hero: "H", interact: "G", bag: "C", tree: "K" },
  },
};

const STORE = "keymode";
let mode: KeyMode = (() => {
  try { return localStorage.getItem(STORE) === "spells" ? "spells" : "classic"; } catch { return "classic"; }
})();
const listeners: (() => void)[] = [];

export const keyMode = () => mode;
export const keyModeName = (m: KeyMode = mode) => LAYOUTS[m].name;
export function setKeyMode(m: KeyMode) {
  mode = m;
  try { localStorage.setItem(STORE, m); } catch { /* storage off */ }
  for (const f of listeners) f();
}
export function onKeyMode(f: () => void) { listeners.push(f); }

/** WASD walk in this layout? (In "spells" W is a spell key: the mouse walks.) */
export const wasdWalks = () => mode === "classic";

/** Label of skill slot n's key ("" when the layout has no key for it). */
export const slotKey = (n: number) => LAYOUTS[mode].slots[n] ?? "";
/** How many skill slots have a key in this layout (10 in both). */
export const slotCount = () => LAYOUTS[mode].slots.length;
/** Label of an action's key. */
export const actionKey = (a: KeyAction) => LAYOUTS[mode].actions[a];

/** The key an event stands for, as the layouts write it: "W", "1"... */
function keyOf(ev: KeyboardEvent): string {
  const d = /^(?:Digit|Numpad)(\d)$/.exec(ev.code);
  if (d) return d[1];
  return ev.key.length === 1 ? ev.key.toUpperCase() : "";
}

/** Skill slot this key casts in the current layout, or -1. */
export function slotOfKey(ev: KeyboardEvent): number {
  const k = keyOf(ev);
  return k ? LAYOUTS[mode].slots.indexOf(k) : -1;
}

/** Action this key does in the current layout. */
export function actionOfKey(ev: KeyboardEvent): KeyAction | undefined {
  const k = keyOf(ev);
  if (!k) return undefined;
  const acts = LAYOUTS[mode].actions;
  return (Object.keys(acts) as KeyAction[]).find((a) => acts[a] === k);
}

/** One line of the Controls list: the key(s) and what they do. */
export interface ControlRow { keys: string; does: string }
export interface ControlGroup { title: string; rows: ControlRow[] }

/** Keys that do the same thing in both layouts. Only Z is read from here (questCarry.ts); L J I P N F1 are hard-coded in
 * TownScene.ts and M in minimap.ts: move one there and change it here too. */
export const FIXED_KEYS = { torch: "L", quests: "J", ideas: "I", group: "P", news: "N", map: "M", drop: "Z", controls: "F1" } as const;

/**
 * The Controls list in the Esc menu (client/src/controls.ts), built from the layout tables above so layout keys never go
 * stale. `tests/keymode.test.ts` checks that every key of the layout is listed.
 */
export function controlsList(m: KeyMode = mode): ControlGroup[] {
  const L = LAYOUTS[m], a = L.actions, s = L.slots;
  const classic = m === "classic";
  return [
    { title: "Move", rows: [
      { keys: classic ? "W A S D / arrows" : "Arrows", does: "Walk" },
      { keys: "Left click", does: "Walk there, attack the enemy or use what is under the mouse" },
      { keys: a.dodge, does: "Dodge" },
      ...(classic ? [] : [{ keys: "Hold Tab", does: "Stand still: clicks attack in place" }]),
      { keys: "Shift + left click", does: "Attack in place without walking" },
    ] },
    { title: "Fight", rows: [
      { keys: classic ? `${s[0]} - ${s[9]}` : `${s.slice(0, 5).join(" ")}, ${s[5]} - ${s[9]}`, does: "Use the skill in that slot, aimed at the mouse" },
      { keys: "Right click", does: "Use the chosen skill at the mouse" },
      { keys: "Space", does: classic ? "Same as right click" : "Right click skill, or a left click when it has none" },
      { keys: a.ranged, does: "Shoot your ranged weapon" },
      { keys: a.potion, does: "Drink a life potion" },
      { keys: a.mana, does: "Drink a mana potion" },
      { keys: "Hold Alt", does: "Read the monster under the mouse" },
    ] },
    { title: "Panels", rows: [
      { keys: a.hero, does: "Character" },
      { keys: a.bag, does: "Bag and gear" },
      { keys: a.tree, does: "Skill tree" },
      { keys: FIXED_KEYS.quests, does: "Quests" },
      { keys: FIXED_KEYS.group, does: "Group" },
      { keys: FIXED_KEYS.map, does: "World map (I J K L pan, C centre, + / - zoom)" },
      { keys: FIXED_KEYS.news, does: "News" },
      { keys: FIXED_KEYS.ideas, does: "Ideas board" },
      { keys: FIXED_KEYS.controls, does: "This list of controls" },
      { keys: "Esc", does: "Close panels, or open the game menu" },
    ] },
    { title: "World", rows: [
      { keys: a.interact, does: classic ? "Talk, open, use" : "Talk, open, use (E too when a prompt shows)" },
      { keys: FIXED_KEYS.torch, does: "Light or put out your torch" },
      { keys: FIXED_KEYS.drop, does: "Put down a carried lantern" },
      { keys: "Enter", does: "Chat" },
      { keys: "Alt + Enter", does: "Full screen" },
    ] },
  ];
}
