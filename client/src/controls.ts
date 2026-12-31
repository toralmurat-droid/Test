import { controlsList, keyMode, keyModeName, onKeyMode } from "./keymode";
import { PHONE, PHONE_CONTROLS } from "./phone";
import { icon as pxIcon } from "./pixelicons";

/**
 * Controls panel (Esc menu): every key and mouse button of the keyboard layout in use, grouped, so new players can
 * find the dodge or the torch without asking. Built from keymode.ts, so it follows a layout switch at once. Cosmetic only.
 */
export class ControlsPanel {
  private el = document.createElement("div");

  constructor() {
    this.el.id = "ctrlmenu";
    this.el.hidden = true;
    this.el.addEventListener("mousedown", (ev) => ev.preventDefault()); // never take focus from the game
    this.el.addEventListener("click", (ev) => { if ((ev.target as HTMLElement).closest(".pt-close")) this.close(); });
    document.getElementById("hud")!.append(this.el);
    onKeyMode(() => { if (this.open) this.render(); });
  }

  get open() { return !this.el.hidden; }
  show() { this.render(); this.el.hidden = false; }
  close() { this.el.hidden = true; }

  private render() {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const groups = (PHONE ? PHONE_CONTROLS : controlsList(keyMode())).map((g) => `<section><h3>${esc(g.title)}</h3>` +
      g.rows.map((r) => `<div class="ct-row"><kbd>${esc(r.keys)}</kbd><span>${esc(r.does)}</span></div>`).join("") + `</section>`).join("");
    this.el.innerHTML = `<div class="pt-head"><h2>Controls</h2><button class="pt-close" aria-label="Close">${pxIcon("close")}</button></div>` +
      `<div class="ct-grid">${groups}</div>${PHONE ? "" : `<p class="pt-note">Keyboard: ${esc(keyModeName())}. Switch it in the menu (Esc).</p>`}`;
  }
}
