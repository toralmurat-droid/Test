/** Public player numbers (server/index.ts /players.json) for the loading screen and the wiki: one line, or "" when unknown. */
const base = import.meta.env.DEV ? `${location.protocol}//${location.hostname}:2567` : "";

let asked: Promise<string> | null = null;
export function playerCountLine(): Promise<string> {
  asked ??= fetch(`${base}/players.json`)
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { accounts?: number; online?: number } | null) => {
      if (!j || typeof j.accounts !== "number") return "";
      const n = j.accounts, on = j.online ?? 0;
      return `${n} ${n === 1 ? "player has" : "players have"} joined · ${on} online now`;
    })
    .catch(() => "");
  return asked;
}

/** Fill `el` with the line once it arrives (hidden while empty). */
export function showPlayerCount(el: HTMLElement | null) {
  if (!el) return;
  el.hidden = true;
  playerCountLine().then((t) => { if (t) { el.textContent = t; el.hidden = false; } });
}
