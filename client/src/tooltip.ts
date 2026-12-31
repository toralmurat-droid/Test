/**
 * Weathered pixel tooltips for every HUD element, replacing the browser's plain `title` box.
 *
 * - Any `title="..."` in the page is moved to `data-tip` as soon as it appears (so the browser box never shows).
 * - `data-tip` is the text; an optional `data-tiphead` is a gold heading above it and `data-tiphint` a dim line below.
 * - The card uses the aged bronze frame from weathered.ts (--wf-bronze) and the pixel font (weathered.css #tip).
 * - HUD parts that redraw while hovered (the skill bar during cooldowns) keep their tip: it follows whatever is
 *   under the mouse again.
 */
import { PHONE, touchWords } from "./phone";
import { uiScale } from "./worldscale";

let tip: HTMLDivElement | null = null;
let target: HTMLElement | null = null;
let mx = -1, my = -1;
let timer = 0;
let shownKey = "";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function convert(el: Element) {
  const t = el.getAttribute("title");
  if (t === null) return;
  el.removeAttribute("title");
  if (t && !el.hasAttribute("data-tip")) el.setAttribute("data-tip", t);
}
function convertTree(root: Element) {
  convert(root);
  root.querySelectorAll("[title]").forEach(convert);
}

function tipAt(x: number, y: number): HTMLElement | null {
  const el = document.elementFromPoint(x, y);
  return (el?.closest("[data-tip],[data-tiphead]") as HTMLElement | null) ?? null;
}

/** Phones: a tap somewhere else (there is no mouse to move away). */
export const hideTip = () => { if (target) hide(); };

function hide() {
  target = null;
  shownKey = "";
  if (tip) tip.style.display = "none";
  if (timer) { clearInterval(timer); timer = 0; }
}

function render() {
  if (!tip || !target) return;
  const head = target.getAttribute("data-tiphead") ?? "";
  const body = touchWords(target.getAttribute("data-tip") ?? "");
  const hint = touchWords(target.getAttribute("data-tiphint") ?? "");
  const key = `${head}\u0001${body}\u0001${hint}`;
  if (!head && !body) { hide(); return; }
  if (key !== shownKey) {
    tip.innerHTML = (head ? `<b>${esc(head)}</b>` : "") + (body ? `<p>${esc(body)}</p>` : "") + (hint ? `<small>${esc(hint)}</small>` : "");
    shownKey = key;
  }
  tip.style.display = "block";
  // Above the element, centred, kept on screen; below it when there is no room above
  // The tip is zoomed with the HUD (Screen size, worldscale.ts): measure in screen px, place in its own px
  const z = uiScale(), r = target.getBoundingClientRect();
  const w = tip.offsetWidth * z, h = tip.offsetHeight * z;
  const x = Math.min(Math.max(4, r.left + r.width / 2 - w / 2), innerWidth - w - 4);
  let y = r.top - h - 6;
  if (y < 4) y = Math.min(r.bottom + 6, innerHeight - h - 4);
  tip.style.left = `${Math.round(x / z)}px`;
  tip.style.top = `${Math.round(y / z)}px`;
}

function show(el: HTMLElement) {
  target = el;
  render();
  // Follow redraws (cooldowns rebuild the skill bar) and drop the tip when its element is gone
  if (!timer) timer = window.setInterval(() => {
    if (!target) return;
    if (!target.isConnected) {
      const again = mx >= 0 ? tipAt(mx, my) : null;
      if (!again) { hide(); return; }
      target = again;
    }
    if (PHONE && !target.getClientRects().length) { hide(); return; } // its panel closed: no mouse leaves it there
    render();
  }, 100);
}

export function installTooltips() {
  if (tip) return;
  tip = document.createElement("div");
  tip.id = "tip";
  tip.style.display = "none";
  document.body.appendChild(tip);

  convertTree(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "attributes") convert(m.target as Element);
      else m.addedNodes.forEach((n) => { if (n.nodeType === 1) convertTree(n as Element); });
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["title"] });

  document.addEventListener("mouseover", (e) => {
    const el = (e.target as Element | null)?.closest?.("[data-tip],[data-tiphead]") as HTMLElement | null;
    if (PHONE && el?.closest("#hotbar, #menubtns, #sptabs, #mapbox")) return; // pressed to act, not to read
    if (el) { if (el !== target) show(el); } else if (target) hide();
  }, true);
  document.addEventListener("mousemove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true, capture: true });
  document.addEventListener("mousedown", () => { if (target && !PHONE) hide(); }, true); // (a tap opens the tip and presses at once: touchHud.ts closes it)
  document.addEventListener("mouseleave", hide);
  window.addEventListener("blur", hide);
}
