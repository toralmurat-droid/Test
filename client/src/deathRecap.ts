/** The death screen's recap: who struck the hero in their last seconds (shared/deathRecap.ts, sent with "died"). */
import type { Recap } from "../../shared/deathRecap";
import { Element, ELEMENT_COLORS } from "../../shared/elements";

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

/** Fills the recap box; empty (hidden by CSS) when the server sent none or nothing struck the hero lately. */
export function fillRecap(box: HTMLElement, recap?: Recap): void {
  box.replaceChildren();
  if (!recap || !recap.lines?.length) return;
  const div = (cls: string, text: string, color?: string) => {
    const d = document.createElement("div"); d.className = cls; d.textContent = text;
    if (color) d.style.color = color;
    return d;
  };
  box.append(div("head", `Last ${recap.secs}s: ${recap.total} damage taken`));
  for (const l of recap.lines) {
    const row = div("row", "");
    const what = l.hits ? `${l.hits} hit${l.hits > 1 ? "s" : ""}${l.dot ? " + over time" : ""}` : "over time";
    row.append(div("who", `${l.by} (${what})`), div("n", String(l.dmg), l.el && ELEMENT_COLORS[l.el as Element] ? hex(ELEMENT_COLORS[l.el as Element]) : undefined));
    box.append(row);
  }
}
