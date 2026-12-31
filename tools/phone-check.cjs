// Plays the built game in emulated phones held sideways and fails when the phone HUD (client/src/touchHud.ts, phone.css)
// breaks: something off screen, a button too small for a thumb, a control that does nothing, a page error.
//   npm run build && node tools/phone-check.cjs [folder for screenshots] ["iPad (gen 7) landscape" ...more Playwright devices]
// Takes about a minute (the devices run side by side). It can't judge frame rate or how it feels: that needs a real phone.
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");

const PORT = Number(process.env.PORT ?? 2691), OUT = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(), "phone-check-"));
const DEVICES = ["iPhone 13 landscape", "Galaxy S9+ landscape"].concat(process.argv.slice(3)); // the controls are tried on the first, the layout on all
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "phone-srv-"));
const server = spawn("node", ["server-dist/index.cjs"], { cwd: path.join(__dirname, ".."), stdio: "ignore",
  env: { ...process.env, NODE_ENV: "production", PORT: String(PORT), SAVE_FILE: path.join(dir, "saves.json"), IDEAS_FILE: path.join(dir, "ideas.json") } });
process.on("exit", () => { server.kill("SIGKILL"); fs.rmSync(dir, { recursive: true, force: true }); });

/** Visible parts that stick out of the window, and buttons under 24 screen px. */
const measure = () => {
  const W = innerWidth, H = innerHeight, bad = [];
  const shown = (e) => e.checkVisibility({ checkOpacity: true, visibilityProperty: true });
  for (const e of document.querySelectorAll("#hud [id], #hud button, #hud [data-slot]")) {
    if (!shown(e) || e.closest("canvas")) continue;
    let r = e.getBoundingClientRect(), clipped = false;
    for (let p = e.parentElement; p && p.id !== "hud"; p = p.parentElement) if (getComputedStyle(p).overflow !== "visible") clipped = true; // scrolled inside a panel
    if (clipped || r.width < 2 || r.height < 2) continue;
    const n = e.id || `${e.closest("[id]").id} ${e.dataset.slot ?? e.textContent.trim().slice(0, 14)}`;
    if (r.left < -3 || r.top < -3 || r.right > W + 3 || r.bottom > H + 3) bad.push(`${n} off screen [${[r.left, r.top, r.right, r.bottom].map(Math.round)}]`);
    if (e.tagName === "BUTTON" && Math.min(r.width, r.height) < 24) bad.push(`${n} only ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return bad;
};

async function play(name, controls) {
  // a browser each: two games on one software renderer run it out of memory
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const bad = [], tag = name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const ctx = await browser.newContext({ ...devices[name], deviceScaleFactor: 1 }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  page.on("pageerror", (e) => bad.push(`page error: ${e.message}`));
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id = 1]) => ({ x, y, id })) });
  const mid = (sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r?.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, sel);
  const tap = async (sel) => { const at = await mid(sel); if (!at) { bad.push(`${sel} is not there to tap`); return; } await touch("touchStart", [at]); await wait(60); await touch("touchEnd", []); await wait(700); };
  const look = async (what) => { for (const b of await page.evaluate(measure)) bad.push(`${what}: ${b}`); await page.screenshot({ path: path.join(OUT, `${tag}-${what}.png`) }); };
  const pos = () => page.evaluate(() => { const s = window.__game.scene.scenes[0], m = s.room.state.players.get(s.me); return [m.x, m.y]; });

  await page.addInitScript(() => { try { localStorage.setItem("cls", "wizard"); } catch {} });
  await page.goto(`http://localhost:${PORT}/`);
  await page.fill("#name", `P${Math.random().toString(36).slice(2, 9)}`); await page.fill("#password", "phonecheck1");
  await page.tap("#play");
  await page.waitForSelector("#pkgo", { state: "visible", timeout: 30000 }); await page.tap("#pkgo");
  await page.waitForSelector("#hud:not([hidden])", { timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#hotbar [data-slot="L"]') && window.__game.scene.scenes[0].room, null, { timeout: 60000 }); await wait(5000);
  await look("play");
  if (controls) { // the thumbstick walks, letting go stops
  const a = await pos(), s = await mid("#tstick");
  await touch("touchStart", [s]); await touch("touchMove", [[s[0], s[1] + 60]]); await wait(2500); await touch("touchEnd", []);
  const b = await pos();
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 24) bad.push(`the thumbstick moved the hero ${Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]))} px`);
  if (await page.evaluate(() => window.__game.scene.scenes[0].touch.stick.k)) bad.push("the thumbstick stays pushed after letting go");
  // the attack button asks for swings while held
  await page.evaluate(() => { const r = window.__game.scene.scenes[0].room, f = r.send.bind(r); window.__asked = {}; r.send = (t, m) => { window.__asked[t] = (window.__asked[t] ?? 0) + 1; return f(t, m); }; });
  const l = await mid('#hotbar [data-slot="L"]');
  await touch("touchStart", [l]); await wait(1500); await touch("touchEnd", []);
  if (!((await page.evaluate(() => window.__asked.attack ?? 0)) > 1)) bad.push("holding the attack button does not attack");
  }
  // from here on only the HUD matters: no need to paint the world (slow without a graphics card)
  await page.evaluate(() => { for (const c of window.__game.scene.scenes[0].cameras.cameras) c.setVisible(false); });
  // the menu and its panels
  await tap("#tmenu"); await look("menu");
  for (const [btn, panel] of [["#herobtn", "#hero"], ["#bagbtn", "#gear"], ["#treebtn", "#tree"], ["#questbtn", "#questlog"], ["#partybtn", "#partypanel"], ["#gamemenubtn", "#gamemenu"]]) {
    if (!(await mid(btn))) await tap("#tmenu");
    await tap(btn);
    if (!(await mid(panel))) bad.push(`${btn} does not open ${panel}`);
    await look(panel.slice(1)); await tap("#tmenu");
    if (await mid(panel)) bad.push(`${panel} does not close`);
  }
  await browser.close();
  return bad;
}

(async () => {
  for (let i = 0; ; i++) { try { if ((await fetch(`http://localhost:${PORT}/health`)).ok) break; } catch { /* not up yet */ } if (i > 100) throw new Error("the server did not start (run npm run build first)"); await wait(200); }
  const all = await Promise.all(DEVICES.map((d, i) => play(d, i === 0).then((bad) => [d, bad], (e) => [d, [`stopped: ${e.message.split("\n")[0]}`]])));
  let n = 0;
  for (const [d, bad] of all) { n += bad.length; console.log(bad.length ? `FAIL ${d}\n  ${[...new Set(bad)].join("\n  ")}` : `ok   ${d}`); }
  console.log(`screenshots: ${OUT}`);
  process.exit(n ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
