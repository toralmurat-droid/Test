import { ARC_SPOTS, arcSpot, ATTACK_SPOT, TapTwice, thumb } from "./phone";
import { icon } from "./pixelicons";
import { hideCard } from "./gearCard";
import { hideTip } from "./tooltip";

/**
 * The phone HUD (phone.ts says when): a thumbstick at the bottom left, the skill bar's own cells laid out as buttons
 * round a big attack button at the bottom right, and a menu button for the panels. It only turns touches into the
 * intents the keys and the mouse send; layout and sizes are in phone.css.
 */
export interface TouchHost {
  /** Attack button held / let go. */
  strike(on: boolean): void;
  dodge(): void;
  /** Cast slot `n`; `aim` = where the thumb pulled the button (screen direction, strength 0..1), none for a tap. */
  cast(n: number, aim?: { x: number; y: number; k: number }): void;
  /** The thumb is pulling slot `n`: show where it would go (nothing: it stopped). */
  aiming(n: number, aim?: { x: number; y: number; k: number }): void;
  /** Open the list of skills for slot `n` ("L": the attack button, from the menu). */
  choose(n: string): void;
  panelOpen(): boolean;
  closePanels(): void;
}

/** Cells where the first tap reads and the second acts. */
const TWICE = ".gcell:not(:disabled), .gslot:not(.empty), [data-talent]";
const HOLD_MS = 480, SLOP = 12, PULL = 58, STICK_R = 54;

export class TouchHud {
  /** Where the thumbstick is pushed (screen direction, strength 0 = at rest). */
  stick = { x: 0, y: 0, k: 0 };
  private hud = document.getElementById("hud")!;
  private twice = new TapTwice<Element>();
  private spent = false; // this touch already did something (a hold): the click the browser makes of it is not one

  constructor(private host: TouchHost) {
    this.makeStick();
    this.makeButtons();
    this.bindBar();
    this.bindPanels();
    const turn = document.createElement("div");
    turn.id = "turnphone";
    turn.innerHTML = `<div class="tp-phone"></div><b>Turn your phone sideways</b>`;
    this.hud.append(turn);
  }

  private makeStick() {
    const base = document.createElement("div");
    base.id = "tstick";
    base.innerHTML = `<i></i><b></b>`;
    this.hud.append(base);
    const knob = base.querySelector("b")!;
    let id = -1;
    const rest = () => { id = -1; this.stick = { x: 0, y: 0, k: 0 }; knob.style.transform = ""; base.classList.remove("on"); };
    const move = (ev: PointerEvent) => {
      const r = base.getBoundingClientRect(), z = r.width / (base.offsetWidth || 1);
      const dx = (ev.clientX - r.left - r.width / 2) / z, dy = (ev.clientY - r.top - r.height / 2) / z;
      this.stick = thumb(dx, dy, STICK_R);
      const l = Math.min(1, STICK_R / (Math.hypot(dx, dy) || 1));
      knob.style.transform = `translate(${Math.round(dx * l)}px, ${Math.round(dy * l)}px)`;
    };
    base.addEventListener("pointerdown", (ev) => { if (id >= 0) return; id = ev.pointerId; base.setPointerCapture(id); base.classList.add("on"); move(ev); });
    base.addEventListener("pointermove", (ev) => { if (ev.pointerId === id) move(ev); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"] as const) base.addEventListener(t, (ev) => { if (ev.pointerId === id) rest(); });
    window.addEventListener("blur", rest);
  }

  private makeButtons() {
    const add = (id: string, html: string, label: string) => {
      const b = document.createElement("button");
      b.id = id; b.type = "button"; b.tabIndex = -1; b.innerHTML = html; b.setAttribute("aria-label", label);
      this.hud.append(b);
      return b;
    };
    const dodge = add("tdodge", icon("boots"), "Dodge");
    const s = arcSpot(0);
    dodge.style.right = `${s.x}px`; dodge.style.bottom = `${s.y}px`;
    dodge.addEventListener("pointerdown", () => this.host.dodge());
    const body = document.body.classList;
    add("tmenu", icon("menu") + icon("close"), "Menu").addEventListener("click", () => { if (this.host.panelOpen()) this.host.closePanels(); else body.toggle("phone-menu"); });
    const chat = document.createElement("button");
    chat.id = "tchat"; chat.type = "button"; chat.innerHTML = `${icon("chat")}Chat`;
    document.getElementById("menubtns")!.append(chat);
    const swap = document.createElement("button");
    swap.type = "button"; swap.innerHTML = `${icon("sword")}Attack`;
    swap.addEventListener("click", () => this.host.choose("L")); // the attack button itself is for holding
    document.getElementById("menubtns")!.append(swap);
    const input = document.getElementById("chat") as HTMLInputElement;
    input.placeholder = "Say something";
    chat.addEventListener("click", () => { body.add("phone-chat"); input.focus(); });
    input.addEventListener("blur", () => body.remove("phone-chat"));
    document.getElementById("menubtns")!.addEventListener("click", () => body.remove("phone-menu"));
  }

  /** The skill bar: hold the attack cell to fight, tap a skill to cast it, pull it to aim, hold it to change it. */
  private bindBar() {
    const bar = document.getElementById("hotbar")!;
    let hit = -1; // the finger on the attack button; the skills have their own
    let id = -1, slot = "", x0 = 0, y0 = 0, z = 1, pulled = false, timer = 0;
    const end = (cast: boolean, ev?: PointerEvent) => {
      if (id < 0) return;
      id = -1; clearTimeout(timer);
      const n = Number(slot);
      this.host.aiming(n);
      if (cast && ev) this.host.cast(n, pulled ? thumb((ev.clientX - x0) / z, (ev.clientY - y0) / z, PULL, 0) : undefined);
    };
    bar.addEventListener("pointerdown", (ev) => {
      const cell = (ev.target as HTMLElement).closest<HTMLElement>("[data-slot]");
      if (!cell) return;
      if (cell.dataset.slot === "L") {
        if (hit < 0) { hit = ev.pointerId; bar.setPointerCapture(hit); this.host.strike(true); }
        return;
      }
      if (id >= 0 || !cell.dataset.skill) return; // an empty cell: its click opens the list
      slot = cell.dataset.slot!;
      id = ev.pointerId; bar.setPointerCapture(id);
      x0 = ev.clientX; y0 = ev.clientY; pulled = false;
      z = cell.getBoundingClientRect().width / (cell.offsetWidth || 1);
      const s = slot;
      timer = window.setTimeout(() => { if (id >= 0 && !pulled) { end(false); this.spent = true; this.host.choose(s); } }, HOLD_MS);
    });
    bar.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== id) return;
      const dx = (ev.clientX - x0) / z, dy = (ev.clientY - y0) / z;
      if (!pulled && Math.hypot(dx, dy) > SLOP) { pulled = true; clearTimeout(timer); }
      if (pulled) this.host.aiming(Number(slot), thumb(dx, dy, PULL, 0));
    });
    const letGo = () => { if (hit >= 0) { hit = -1; this.host.strike(false); } };
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"] as const) bar.addEventListener(t, (ev) => { if (ev.pointerId === hit) letGo(); });
    window.addEventListener("blur", letGo);
    bar.addEventListener("pointerup", (ev) => { if (ev.pointerId === id) end(true, ev); });
    for (const t of ["pointercancel", "lostpointercapture"] as const) bar.addEventListener(t, (ev) => { if (ev.pointerId === id) end(false); });
    // the desktop click on a filled cell opens the skill list: here that is a hold
    bar.addEventListener("click", (ev) => {
      const c = (ev.target as HTMLElement).closest<HTMLElement>("[data-slot]");
      if (c && (c.dataset.slot === "L" || c.dataset.skill)) ev.stopImmediatePropagation();
    }, true);
  }

  /** Lays the bar's cells out again (they are rebuilt whenever a cooldown starts or ends). */
  place(bar: HTMLElement) {
    // one column at the top left: orbs, buffs, group, quest (the desktop spreads them over a wide screen)
    const left = document.getElementById("topleft")!;
    for (const id of ["statusrow", "questtracker"]) { const el = document.getElementById(id); if (el && el.parentElement !== left) left.append(el); }
    let i = 1, spare = false;
    for (const c of bar.querySelectorAll<HTMLElement>("[data-slot]")) {
      if (c.dataset.slot === "R") { c.hidden = true; continue; }
      const free = c.dataset.slot !== "L" && !c.dataset.skill;
      if (free && spare || i >= ARC_SPOTS) { c.hidden = true; continue; } // one empty cell is enough to add a skill
      if (free) spare = true;
      const s = c.dataset.slot === "L" ? ATTACK_SPOT : arcSpot(i++);
      c.style.right = `${s.x}px`; c.style.bottom = `${s.y}px`;
    }
  }

  /** Panels: tap twice, hold for right click, and a tap beside a panel closes it. */
  private bindPanels() {
    const cellAt = (ev: Event) => (ev.target as Element).closest?.(TWICE) ?? undefined;
    document.addEventListener("pointerdown", (ev) => this.twice.down(cellAt(ev)), true); // (before touchstart; also a mouse, with ?phone=1)
    let hold = 0, x = 0, y = 0;
    document.addEventListener("touchstart", (ev) => {
      const t = ev.target as Element, p = ev.touches[0];
      clearTimeout(hold); this.spent = false;
      if (!t.closest("[data-tip],[data-tiphead]") || t.closest("#hotbar")) hideTip();
      const cell = cellAt(ev);
      if (!cell) { hideCard(); const s = document.getElementById("skilltip"); if (s) s.style.display = "none"; }
      if (!t.closest("#menubtns, #tmenu")) document.body.classList.remove("phone-menu");
      if (t.closest("#game")) {
        if (this.host.panelOpen()) { ev.preventDefault(); ev.stopPropagation(); this.host.closePanels(); }
        return;
      }
      if (t.closest("#hotbar, #tstick, input, textarea")) return;
      x = p.clientX; y = p.clientY;
      hold = window.setTimeout(() => {
        if (!t.isConnected) return; // the panel was drawn again under the finger: this cell is another item now
        this.spent = true;
        // a cell that is not open yet: holding reads it, like a tap. Only an open one is dropped
        if (cell && !this.twice.allow(cell)) { for (const type of ["mouseover", "mouseenter"]) cell.dispatchEvent(new MouseEvent(type, { bubbles: type === "mouseover" })); return; }
        t.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y }));
      }, HOLD_MS);
      for (const end of ["touchend", "touchcancel"]) t.addEventListener(end, () => clearTimeout(hold), { once: true }); // (a removed element's touch ends on it alone)
    }, { capture: true, passive: false });
    document.addEventListener("touchmove", (ev) => { const p = ev.touches[0]; if (Math.hypot(p.clientX - x, p.clientY - y) > SLOP) clearTimeout(hold); }, { capture: true, passive: true });
    for (const t of ["touchend", "touchcancel"]) document.addEventListener(t, () => clearTimeout(hold), true);
    // a finger never "leaves" a cell: what it opened stays until the next touch
    window.addEventListener("mouseleave", (ev) => { if ((ev.target as Element).matches?.(`${TWICE}, #tree`)) ev.stopImmediatePropagation(); }, true);
    // the browser's own long-press menu: ours above is the only one
    document.addEventListener("contextmenu", (ev) => { if (ev.isTrusted) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
    for (const t of ["mousedown", "mouseup"]) window.addEventListener(t, (ev) => { if (this.spent) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
    window.addEventListener("click", (ev) => {
      const cell = (ev.target as Element).closest?.(TWICE);
      if (this.spent || (cell && !this.twice.allow(cell))) { ev.preventDefault(); ev.stopImmediatePropagation(); }
      this.spent = false;
    }, true);
  }
}
