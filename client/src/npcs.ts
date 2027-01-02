import { armouryTextures, armouryOrigin, AR_TX } from "./armoury";
import { lutierTextures, lutierOrigin, LU_TX } from "./lutierArt";
import "@fontsource/pixelify-sans/400.css";
import { actionKey } from "./keymode";
import { icon as pxIcon } from "./pixelicons";
import "@fontsource/pixelify-sans/700.css";
import "./npcs.css";
import { pixelText } from "./pixeltext";
import Phaser from "phaser";
import { META, metaOf } from "../../shared/questSteps";
import { CAMP_PIVOT, TX as CAMP_TX, witchCampTextures } from "./witchCamp";
import { worldPropTextures } from "./worldProps";
import { ANVIL_TOP, FORGE_FLUE, SMITHY_ORIGIN, TX as SMITHY_TX, smithyTextures } from "./smithy";
import { smokeTexture } from "./bonfireArt";
import type { WarTowns } from "./warTowns";
import { CLANS } from "../../shared/war/clans";
import { TOWN, townAt, townById } from "../../shared/war/towns";
import { NPCS, NPC_DECOR, Npc, npcById, npcNear, TALK_RANGE } from "../../shared/npcs";
import {
  mentorOffer, CHAINS, chainOpen, chainState, questSig, tutorialDone, USE_RANGE, TUT_CHAIN, npcPresent, ZONE_ARCS, npcQuestMark, questDef, questDialog, questObjective, questStep, stepFor, DialogPage, Quester, QuestTarget, questTargets, stepGoal, stepProgress,
} from "../../shared/quests";
import { QuestObjects } from "./questObjects";
import { TITLES } from "../../shared/cosmetics";
import { MAGS, RumourBook, type RumourEnd } from "./rumours";
import { conceptTextures } from "./questConceptArt";
import { TILE } from "../../shared/constants";
import { ISO } from "./isoflag";
import { routeVia } from "../../shared/dungeon";
import { ferryOpen } from "../../shared/ferry";
import { actAt, waygateById, WAYGATES } from "../../shared/act2";
import type { MapMarker } from "./minimap";
import { QuestLog } from "./questlog";
import { MASTER_LEVELS, sellPrice, shopBuys, shopFuses } from "../../shared/shops";
import { forgeVersion, shopOf } from "./forgePack";
import { GEAR_SLOTS, GearSlot, keepsBoundOf, gearDef, gearName, itemLevel, itemRarity, itemText, reqProblem, TIER_NAMES, wearProblem } from "../../shared/gear";
import { CHAR_GROW, CHAR_SCALE, CHAR_ORIGIN, CharacterName, ensureCharSheet, playCharAnim, SHEET_RANGE } from "./artAssets";
import { iconCanvas, itemColor, rarityLabel, reqInfoOf } from "./gear";
import { fuseCost, fuseProblem, looseRuneCounts, parseRune, RUNE_FUSE_COUNT, RUNE_KIND_NAMES, RUNES, runeName, runeText } from "../../shared/runes";
import { runeCanvas, runeCss } from "./runeArt";
import { itemTexture, potionTex } from "./textures";
import { potionAmount, potionName, potionSlots, slotsAfter, total, unpackPotions } from "../../shared/potions";
import { BAG_SIZE } from "../../shared/gear";
import { isoAnchor, screenOf } from "./iso";
import { hudRects } from "./hudcache";
import { speechBubble } from "./weathered";
import { msUntilUndeadNight } from "../../shared/daynight";
import { dayTime } from "./details";
import { lmTabsHtml, lutemakerBody, LmState, LmTab } from "./lutemaker";
import { getSongbook } from "./songbookData";
import { matCanvas } from "./matArt";
import { TEXT_FONT, TITLE_FONT, TEXT_PX, TITLE_PX, WT } from "./pixelfont";
import { hudOccludes, hudSlot } from "./hudSlots";
import { own } from "./own";
import { CITY, cityNpcRole, cityPrice } from "../../shared/capitals";
import type { CityLayer } from "./capitals";
import type { ClanKey } from "../../shared/war/clans";
/** Escapes text for HTML text and attributes (the shop's wear reason goes into both). */
const escAttr = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

type Me = { x: number; y: number } | undefined;
/** The local player's synced state (only the fields NPCs care about). */
type QuestState = (Quester & { cls?: string } & Partial<Record<GearSlot, string>>) | undefined; // bag, gold, points: own(q)

/**
 * What an NPC says, as this hero's class hears it. shared `questDialog` has no class, so the Songweaver's `byCls`
 * words (`say`, `nag`) are swapped in here for the step that gave the page.
 */
function pageFor(id: string, q: QuestState): DialogPage | undefined {
  const page = questDialog(id, q);
  const cls = q?.cls;
  if (!page || !cls) return page;
  for (let c = 0; c < CHAINS.length; c++) {
    const st = chainState(q, c), s = st && questStep(st);
    const o = s && st ? s.byCls?.[cls] : undefined;
    if (!s || !st || !o) continue;
    const fillT = (t: string) => t.replace("{n}", String(stepProgress(s, st.questCount))).replace("{goal}", String(stepGoal(s)));
    if (o.say && page.text === s.say) return { ...page, text: o.say };
    if (o.nag && s.nag && page.text.length === 1 && page.text[0] === fillT(s.nag)) return { ...page, text: [fillT(o.nag)] };
  }
  return page;
}

/**
 * Village NPCs (shared/npcs.ts): sprites by the bonfire, "!"/"?" quest markers, an "E Talk" prompt when close,
 * a dialog panel and the quest tracker. The server checks distance and owns quest progress.
 */
/** Where the way to the other act starts, for the tracker (shared/desert.ts WAYGATE_OAKVALE / WAYGATE_DESERT). */
const GATE_HINT: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: "Step through the waygate, just outside Oakvale's south gate",
  2: "Step through the waygate in the Sunstone Circle, south-west of Kel Ashar",
  3: "Touch the Cairnwatch portal stone, or step back through the Moorgate by the stone ring",
  4: "Walk back through the Red Pass at the badlands' east edge",
  5: "Climb back up the Sinkway by the cave mouth at the sinkholes' north-west edge",
  6: "Take any of the five Crownways back from the Crown's rim, the gate on your homeland's side",
};
/** Where each homeland's Crownway dais stands (shared/crown.ts CROWNWAYS), for the tracker. */
const CROWNWAY_HINT: Record<string, string> = {
  oakvale: "Take the Greenward Gate on Oakvale's south-east coast, east of Gullrock Cove",
  moors: "Take the Mourning Gate in the heather south of the Host's Muster",
  badlands: "Take the Red Gate on the flats south of Fangrock's stockade",
  sinkholes: "Take the Deep Gate in the dells west of Hidehall's palisade",
  sunscar: "Take the Sun Gate in the sand east of the Veiled Sanctum",
};
/** Act 1's way to the moors: the Moorgate is not Oakvale's south waygate. */
const MOORGATE_HINT = "Step through the Moorgate in the forest north of the Hollow Throne";
/** Act 1's way to the badlands: the Red Pass on the west edge. */
const REDPASS_HINT = "Take the Red Pass on Oakvale's west edge, between Mirror Pond and the Barrow Downs";
/** Act 1's way to the sinkholes: the Sinkway, a cave on the beach. */
const SINKWAY_HINT = "Take the Sinkway on the beach south of Sunken Lake, west of the river mouth";
const gateHint = (me: { x: number; y: number }, gateId?: string) =>
  gateId === "moorsgate" ? MOORGATE_HINT : gateId === "redpass" ? REDPASS_HINT : gateId === "sinkway" ? SINKWAY_HINT : gateId?.startsWith("crownway_") ? CROWNWAY_HINT[gateId.slice(9)] ?? GATE_HINT[6] : GATE_HINT[actAt(me.y, me.x)];

/** This act's gate whose twin lies in the target's act (else any gate of this act): where to head for another act's target. */
function gateToward(me: { x: number; y: number }, target: { x: number; y: number }) {
  const here = actAt(me.y, me.x), there = actAt(target.y, target.x);
  const mine = WAYGATES.filter((g) => actAt(g.y, g.x) === here);
  return mine.find((g) => { const t = waygateById(g.to); return !!t && actAt(t.y, t.x) === there; }) ?? mine[0];
}

/** Who gives a zone arc (shared/quests.ts ZONE_ARCS), and the first quest's level of each of their arcs (some give two). */
const ZONE_GIVERS = new Map<string, number[]>();
for (const a of ZONE_ARCS) ZONE_GIVERS.set(a.quests[0].giver, [...(ZONE_GIVERS.get(a.quests[0].giver) ?? []), a.quests[0].minLevel]);
/** A zone arc fits a hero from its first quest's level to a few levels past it (beyond that it is only a "!" on the map). */
export const arcFits = (giver: string, level: number) => (ZONE_GIVERS.get(giver) ?? []).some((l) => level >= l && level <= l + 6);

/** The town id of a steward NPC (`steward_<town>`), if it is one. */
const stewardTown = (n: Npc): string | undefined => { const id = n.id.startsWith("steward_") ? n.id.slice(8) : ""; return townById(id) ? id : undefined; };

export class NpcLayer {
  private bubbles = new Map<string, Phaser.GameObjects.Image>();
  private sprites = new Map<string, { sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text; mark: Phaser.GameObjects.Text }>();
  /** NPCs whose sheet has arrived (only these are drawn, can be talked to and are clicked). */
  private ready = new Set<string>();
  /** NPCs whose sheet has been asked for. */
  private asked = new Set<string>();
  private loadAt = 0;
  private prompt = document.createElement("div");
  private dialog = document.createElement("div");
  private tracker = document.createElement("div");
  private toast = document.createElement("div");
  private near?: Npc;
  private talking?: Npc;
  /** Capturable towns (client/src/warTowns.ts): the stewards' look and lines, and the holder's shop discount. */
  towns?: WarTowns;
  /** The capital cities (client/src/capitals.ts): the leader's, oath-keeper's and trainer's panels, and the hero's oath for the quartermaster's discount. */
  city?: CityLayer;
  heroClan?: () => ClanKey | "" | undefined;
  private talkSeq = 0;
  /** Trader page instead of the quest talk (traders who also give quests get a "Trade" button) */
  private trading = false;
  private q: QuestState;
  readonly objects: QuestObjects;
  /** Tavern Rumours: Mags' offers and the active errand (client/src/rumours.ts) */
  readonly rumours = new RumourBook();
  private rumourRev = -1;
  private nearObj?: ReturnType<QuestObjects["near"]>;
  /** A quest NPC or quest object is in reach (other E prompts step aside). */
  get busy() { return !!this.near || !!this.nearObj; }
  private trackerHtml = "";
  /** Title of the quest just advanced: scrolled to the top of the tracker once its block is drawn. */
  private reveal = "";
  private promptHtml = "";
  private trackQ: QuestState | undefined;
  private trackAt = 0;
  /**
   * Folding in the tracker (Murat 2026-11-07): a quest is folded to its title by default and opens once it is started;
   * a click on the title flips that, remembered per title ("opened" for folded-by-default ones, "folded" for started ones).
   */
  private folded = new Set<string>((() => { try { return JSON.parse(localStorage.getItem("qtfolded") ?? "[]") as string[]; } catch { return []; } })());
  private opened = new Set<string>((() => { try { return JSON.parse(localStorage.getItem("qtopened") ?? "[]") as string[]; } catch { return []; } })());
  private isFolded(title: string, started: boolean) { return started ? this.folded.has(title) : !this.opened.has(title); }
  /** Arrow around the hero pointing to the first tracked objective, with its distance in steps (tiles). */
  private pointer = document.createElement("div");
  private aim?: { dx: number; dy: number; d: number };
  /** The quest followed with the small button on its card: its objective gets a marker on the ground and the arrow. */
  private followed = (() => { try { return localStorage.getItem("qtfollow") ?? ""; } catch { return ""; } })();
  private goal?: { x: number; y: number; r: number };
  private goalRing?: Phaser.GameObjects.Graphics;
  private goalBeam?: Phaser.GameObjects.Image;
  /** The local hero's feet on the screen, HUD px (TownScene sets it every frame). */
  heroScreen?: { x: number; y: number; lift?: number };
  private stage: unknown = -1;
  private shopMsg = "";
  readonly log = new QuestLog();
  /** Quest giver / trader / quest area markers for the minimap and world map. */
  markers: MapMarker[] = [];
  /** Extra tracker block: the bounty hunt in progress (client/src/bounty.ts). */
  extraBlock = "";

  constructor(private scene: Phaser.Scene, private send: (type: string, msg?: unknown) => void) {
    const hud = document.getElementById("hud")!;
    this.prompt.id = "npcprompt";
    this.dialog.id = "npcdialog";
    this.tracker.id = "questtracker";
    this.pointer.id = "questpointer";
    this.toast.id = "questtoast";
    hud.append(this.dialog, this.toast, this.pointer);
    hudSlot("promptstack").append(this.prompt);
    hudSlot("topright").append(this.tracker); // under the location line (flex order, hudSlots.css)
    this.prompt.onclick = () => this.interact();
    // 1-3 press the option buttons of an open dialog; the capture listener runs before the skill hotbar sees the key
    window.addEventListener("keydown", (ev) => {
      if (!this.optKeys.length || ev.repeat || ev.ctrlKey || ev.metaKey || !this.isOpen) return; // (Alt held to read a monster: still picks)
      const a = document.activeElement;
      if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) return;
      const i = /^(?:Digit|Numpad)([1-3])$/.exec(ev.code)?.[1];
      const v = i ? this.optKeys[Number(i) - 1] : undefined;
      if (v === undefined) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      this.answer(v);
    }, true);
    // Click a quest's title to fold it down to that line (remembered); anywhere else opens the quest log
    // Each quest is a card: its follow button marks the objective on the ground, its header folds / opens it,
    // anywhere else opens the quest log
    this.tracker.onclick = (ev) => {
      const el = ev.target as HTMLElement;
      const fb = el.closest(".qt-follow") as HTMLElement | null;
      if (fb) {
        const k = (fb.closest(".qt-block") as HTMLElement).dataset.key ?? "";
        this.followed = this.followed === k ? "" : k;
        try { localStorage.setItem("qtfollow", this.followed); } catch { /* storage off */ }
        this.trackerHtml = ""; this.trackAt = 0;
        return;
      }
      const t = el.closest(".qt-head") as HTMLElement | null;
      const block = t?.closest(".qt-block") as HTMLElement | null;
      const key = block?.dataset.key ?? "";
      if (!block || !key) { this.log.toggle(true); return; }
      const started = block.dataset.started === "1";
      const set = started ? this.folded : this.opened;
      if (set.has(key)) set.delete(key); else set.add(key);
      try { localStorage.setItem("qtfolded", JSON.stringify([...this.folded])); localStorage.setItem("qtopened", JSON.stringify([...this.opened])); } catch { /* storage off */ }
      this.trackerHtml = ""; this.trackAt = 0; // redraw on the next update
      block.classList.toggle("folded", this.isFolded(key, started));
    };
    for (const n of NPCS) {
      // The sheet loads when the hero comes near (update): until then a hidden stand-in, no click target
      const sprite = scene.add.sprite(n.x, n.y, "__DEFAULT").setOrigin(CHAR_ORIGIN.x, CHAR_ORIGIN.y).setScale(CHAR_SCALE).setDepth(n.y).setVisible(false);
      const label = scene.add.text(n.x, n.y - Math.round(21 * CHAR_GROW), n.name, {
        fontFamily: TEXT_FONT, fontSize: `${TEXT_PX}px`, color: n.shop ? "#ffd166" : "#b9f27c", stroke: "#000", strokeThickness: 2,
      }).setOrigin(0.5, 1).setScale(WT).setResolution(1).setDepth(n.y + 1);
      const mark = scene.add.text(n.x, n.y - Math.round(25 * CHAR_GROW), "", {
        fontFamily: TITLE_FONT, fontSize: `${TITLE_PX}px`, color: "#ffd166", stroke: "#000", strokeThickness: 2,
      }).setOrigin(0.5, 1).setScale(WT).setResolution(1).setDepth(n.y + 1);
      scene.tweens.add({ targets: mark, y: n.y - Math.round(27 * CHAR_GROW), duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      // iso view: name and quest mark stand straight above the NPC, not at a world point north of it
      isoAnchor(label, sprite); isoAnchor(mark, sprite);
      this.sprites.set(n.id, { sprite, label, mark });
    }
    this.addSurroundings(scene);
    this.objects = new QuestObjects(scene);
    this.rumours.onEnd = (e) => this.onRumourEnd(e);
    this.log.rumours = { html: () => this.rumours.logHtml(), active: () => !!this.rumours.current(), count: (hero) => { const st = this.rumours.st; return !st ? undefined : tutorialDone(hero) && !this.rumours.current() ? st.offers.filter((o) => !o.done).length : 0; } }; // offers Mags would give now (her dialog's gate); none received yet: no badge
  }

  /** A rumour ended (server "rumour" end): banner in the pixel lettering, and the outro as a story card when it was solved. */
  private onRumourEnd(e: RumourEnd) {
    const [big, small, color] = RumourBook.endLines(e);
    this.banner(big, small, color);
    if (e.why === "done" && e.outro) this.showStory(e.name, "Rumour solved", [e.outro]);
  }

  /** Veteran's mentoring as the server last sent it ("mentor": on, recruits so far, the next title). */
  private mentor?: { on: boolean; n: number; next?: { at: number; title: number | string } };

  /** Server "mentor": the state for Hale's page; on a payout a banner (the recruit's name, the new title if any). */
  onMentor(m: { on?: boolean; n?: number; next?: { at: number; title: number | string }; recruit?: string; title?: number | string }) {
    if (!m || typeof m.n !== "number") return;
    this.mentor = { on: !!m.on, n: m.n, next: m.next };
    this.stage = -1; // redraw Hale's page
    if (m.recruit) {
      const t = m.title !== undefined ? this.titleName(m.title) : "";
      this.banner(`${m.recruit} beat their first boss`, `Recruits: ${m.n}${t ? ` · New title: ${t}` : ""}`, "#b9f27c");
    }
  }
  /** A great boss (or enough champions, `head`) gave this hero a title (server "title" {earned}); it shows under the name only if none does. */
  onTitleEarned(name: string, head = "Boss slain!") { this.banner(head, `New title: ${name} · pick it in the hero panel`, "#ffd24a"); }
  /** TITLES index (or an already spelled name) to the name. */
  private titleName(t: number | string) { return typeof t === "number" ? TITLES[t] ?? "" : String(t); }

  /** Hale's mentoring block: what he asks, where the hero stands, and the one button. Empty below Lv 11. */
  private mentorHtml(q: QuestState) {
    const o = mentorOffer(q?.level ?? 1, !!this.mentor?.on);
    if (!o) return "";
    const m = this.mentor;
    const next = m?.next ? ` Next title: <b>${this.titleName(m.next.title)}</b> at ${m.next.at} recruit${m.next.at === 1 ? "" : "s"}.` : m ? " All mentor titles earned." : "";
    const status = m ? `<div class="nd-mstat">Mentoring: <b class="${m.on ? "on" : "off"}">${m.on ? "on" : "off"}</b> · Recruits: <b>${m.n}</b>.${next}</div>` : "";
    return `<div class="nd-mentor"><h5>Mentoring</h5>${o.text.map((t) => `<p>${t}</p>`).join("")}${status}<button class="nd-mbtn" data-on="${o.send ? 1 : 0}">${o.button}</button></div>`;
  }

  private banner(big: string, small: string, color = "#b9f27c") {
    this.toast.replaceChildren(pixelText(big, color, 13, 3), pixelText(small, "#ffffff", 11, 2));
    this.toast.classList.remove("show"); void this.toast.offsetWidth; this.toast.classList.add("show");
    clearTimeout((this.toast as any)._t);
    (this.toast as any)._t = setTimeout(() => this.toast.classList.remove("show"), 3500);
  }

  /** Morwen's tent and alchemy rig, Brann's forge… around the traders, plus Brann hammering at his anvil. */
  private addSurroundings(scene: Phaser.Scene) {
    worldPropTextures(scene);
    witchCampTextures(scene);
    smithyTextures(scene);
    armouryTextures(scene);
    lutierTextures(scene);
    for (const d of NPC_DECOR) {
      const x = d.x * TILE, y = d.y * TILE;
      if (d.prop.startsWith("wc_")) { // pixel-art camp props, 1.5 texels per world px
        scene.add.sprite(x, y, d.prop, 0).setOrigin(0.5, CAMP_PIVOT[d.prop]).setScale(1 / CAMP_TX).setDepth(y).setFlipX(!!d.flip).play(`${d.prop}_idle`);
        continue;
      }
      if (d.prop.startsWith("sm_")) { // Brann's smithy, same pixel grid
        const [ox, oy] = SMITHY_ORIGIN[d.prop];
        scene.add.sprite(x, y, d.prop, 0).setOrigin(ox, oy).setScale(1 / SMITHY_TX).setDepth(y).setFlipX(!!d.flip).play({ key: `${d.prop}_idle`, startFrame: Math.floor(d.x * 7) % 12 });
        if (d.prop === "sm_forge") this.chimneySmoke(scene, x, y);
        if (d.prop === "sm_quench") this.quenchSteam(scene, x, y);
        continue;
      }
      if (d.prop.startsWith("ar_")) { // the armourers' stands and racks (armoury.ts), same pixel grid
        const [ox, oy] = armouryOrigin(d.prop);
        scene.add.sprite(x, y, d.prop, 0).setOrigin(ox, oy).setScale(d.scale / AR_TX).setDepth(y).setFlipX(!!d.flip).play({ key: `${d.prop}_idle`, startFrame: Math.floor(d.x * 5) % 12 });
        continue;
      }
      if (d.prop === "ale_cart") { // Mags' barrels on a cart (questConceptData.ts)
        conceptTextures(scene);
        scene.add.image(x, y, "ale_cart").setOrigin(0.5, 1).setScale(d.scale * 1.5).setDepth(y).setFlipX(!!d.flip);
        continue;
      }
      if (d.prop.startsWith("lu_")) { // Wren's bench and lute rack (lutierArt.ts)
        const [ox, oy] = lutierOrigin(d.prop, scene);
        scene.add.sprite(x, y, d.prop, 0).setOrigin(ox, oy).setScale(d.scale / LU_TX).setDepth(y).setFlipX(!!d.flip).play({ key: `${d.prop}_idle`, startFrame: Math.floor(d.x * 5) % 6 });
        continue;
      }
      if (d.prop === "weapon_rack") { // pixel-art rack shared with the camps (worldProps.ts)
        scene.add.sprite(x, y, "wp_weapon_rack", 0).setOrigin(0.5, 1).setScale(0.62).setDepth(y).setFlipX(!!d.flip);
        continue;
      }
      const img = scene.add.sprite(x, y, "props", d.animated ? `${d.prop}_0` : d.prop).setOrigin(0.5, 1).setScale(d.scale).setDepth(y).setFlipX(!!d.flip);
      if (d.animated && scene.anims.exists(`props_${d.prop}`)) img.play(`props_${d.prop}`);
    }
    const brann = NPCS.find((n) => n.id === "weaponsmith"), anvil = NPC_DECOR.find((d) => d.prop === "sm_anvil");
    const smith = brann && this.sprites.get(brann.id)?.sprite;
    if (brann && anvil && smith) {
      const ax = anvil.x * TILE - 2, ay = anvil.y * TILE - ANVIL_TOP;
      // A slower take on his attack swing, so the hammer blow reads clearly
      const dir = brann.dir === "left" ? "right" : brann.dir;
      const key = `${brann.sprite}_hammer_${dir}`;
      const strike = () => {
        if (this.talking === brann || !this.ready.has(brann.id)) return; // stops to serve customers; waits for his sheet
        const swing = scene.cache.json.get("characters_meta")?.animations?.[`attack_${dir}`];
        if (swing && !scene.anims.exists(key)) {
          scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(brann.sprite, { frames: swing.frames }), frameRate: 7, repeat: 0 });
        }
        if (!scene.anims.exists(key)) return;
        smith.setFlipX(brann.dir === "left");
        smith.play(key);
        smith.once("animationcomplete", () => playCharAnim(smith, brann.sprite as CharacterName, "idle", brann.dir));
        scene.time.delayedCall(400, () => this.sparks(ax, ay)); // hammer hits the anvil on the 3rd frame
      };
      scene.time.addEvent({ delay: 1600, loop: true, callback: strike });
    }
  }

  /** Pixel smoke rising slowly out of the forge chimney, drifting with the wind like the village chimneys. */
  private chimneySmoke(scene: Phaser.Scene, x: number, y: number) {
    smokeTexture(scene);
    const smoke = scene.add.particles(x + FORGE_FLUE[0], y - FORGE_FLUE[1], "smoke_px", {
      frame: [0, 1, 2, 3],
      lifespan: { min: 4200, max: 6000 },
      speedY: { min: -11, max: -7 },
      speedX: { min: 1, max: 4 },
      accelerationX: 1.5,
      scale: { start: 0.35, end: 1.2 },
      alpha: { start: 0.55, end: 0 },
      frequency: 380,
    }).setDepth(25000);
    isoAnchor(smoke, { x, y });
  }

  /** Thin steam off the quench barrel's water (the baked 3D barrel has no painted wisps). */
  private quenchSteam(scene: Phaser.Scene, x: number, y: number) {
    smokeTexture(scene);
    const steam = scene.add.particles(x, y - 11, "smoke_px", {
      frame: [0, 1, 2, 3], x: { min: -3, max: 3 },
      lifespan: { min: 1600, max: 2400 },
      speedY: { min: -9, max: -6 },
      speedX: { min: -1, max: 2 },
      scale: { start: 0.18, end: 0.55 },
      alpha: { start: 0.32, end: 0 },
      tint: 0xdfe6e4,
      frequency: 520,
    }).setDepth(25000);
    isoAnchor(steam, { x, y });
  }

  private sparks(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, d = 8 + Math.random() * 10;
      const sp = this.scene.add.rectangle(x, y, 1.5, 1.5, Math.random() < 0.5 ? 0xffd166 : 0xff8c42).setDepth(y + 60);
      this.scene.tweens.add({ targets: sp, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d + 6, alpha: 0, duration: 350 + Math.random() * 200, onComplete: () => sp.destroy() });
    }
  }

  get isOpen() { return !!this.talking || !!this.choice; }
  /** Another prompt (a loot chest) has the spot this frame. */
  hidePrompt = false;
  /** Pell's "Take Pell's boat" button: the scene opens the ferry list (client/src/ferry.ts). */
  onFerry?: () => void;

  /** E key: use the quest object you stand next to, talk to the NPC next to you, or close the dialog. */
  /** A villager speaks (server `chat` from `npc:<id>`): a speech bubble over its sprite for a few seconds. */
  say(id: string, text: string): boolean {
    const s = this.sprites.get(id);
    if (!s) return false;
    if (!this.ready.has(id)) return true; // not drawn yet (sheet loading): the chat log has the words, no bubble over nothing
    this.bubbles.get(id)?.destroy();
    const b = speechBubble(this.scene, s.sprite.x, s.sprite.y - Math.round(21 * CHAR_GROW) - 14, text).setDepth(s.sprite.depth + 5);
    isoAnchor(b, s.sprite);
    this.bubbles.set(id, b);
    this.scene.time.delayedCall(4000, () => { if (this.bubbles.get(id) === b) { b.destroy(); this.bubbles.delete(id); } });
    return true;
  }

  interact() {
    if (this.choice) return; // a field choice is answered with its buttons (or 1-3), not dismissed by E
    if (this.story) this.closeStory();
    else if (this.talking) this.close();
    else if (this.nearObj) this.send("use", { id: this.nearObj.id });
    else if (this.near) this.open(this.near);
  }

  /** The scene opens the bag beside a shop (stats to compare) and shows what a piece for sale would change. */
  onShopOpen?: (open: boolean) => void;
  onPreview?: (id?: string, row?: HTMLElement) => void;
  private shopOpen = false;
  /** Masterwork level picked in the shop (undefined: the best the hero can wear). */
  private masterLv?: number;

  close() {
    if (this.shopOpen) { this.shopOpen = false; this.onPreview?.(); this.onShopOpen?.(false); }
    this.talking = undefined;
    this.choice = undefined;
    this.optKeys = [];
    this.dialog.classList.remove("open");
  }

  /** Values of the option buttons on screen, in order: keys 1-3 press them (see the capture listener in the constructor). */
  private optKeys: number[] = [];
  private optChain = 0;
  /** The open page is Mags' rumour list: option buttons send "rumour" instead of "quest" */
  private rumourPage = false;
  /** A choice that belongs to no NPC (server "choice" message: the Hide-Mother's bargain in the field). */
  private choice?: { chain: number; title: string; text: string[]; options: { label: string; v: number }[] };

  /** Option buttons of a choice: one per row (they hold whole sentences), each answers with the intent {chain, opt}. */
  private optionsHtml(options: { label: string; v: number }[]) {
    return `<div class="nd-opts">${options.map((o, i) => `<button class="nd-opt" data-v="${o.v}">${i < 3 ? `<kbd>${i + 1}</kbd>` : ""}${o.label}</button>`).join("")}</div>`;
  }
  private bindOptions(chain: number, options: { label: string; v: number }[]) {
    this.optChain = chain;
    this.optKeys = options.slice(0, 3).map((o) => o.v);
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>(".nd-opt")) b.onclick = () => this.answer(Number(b.dataset.v));
  }
  /** Send the pick as an intent; the server moves the quest on. A field choice closes by itself, a talk page redraws. */
  private answer(v: number) {
    if (!this.dialog.classList.contains("open") || !Number.isFinite(v)) return;
    if (this.talking?.id === MAGS && this.rumourPage) this.send("rumour", v < 0 ? { drop: true } : { take: v });
    else this.send("quest", { chain: this.optChain, opt: v });
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>(".nd-opt")) b.disabled = true;
    this.optKeys = [];
    if (this.rumourPage) setTimeout(() => { this.stage = -1; }, 1500); // a pick the server ignored (too far, not allowed) sends no new state: draw the page again
    if (this.choice) { this.answeredAt.set(this.choice.chain, performance.now()); this.choice = undefined; this.dialog.classList.remove("open"); }
  }
  /** When each chain's field choice was last answered: a resend already in flight must not bring the modal back. */
  private answeredAt = new Map<number, number>();

  /** Server "choice" message: a modal with the same look as a talk, answered with {chain, opt}. */
  onChoice(msg: { chain?: number; title?: string; text?: string[]; options?: { label: string; v: number }[]; close?: boolean }) {
    // The offer ended without a deal (refused, Ursk hit, too far, timeout, death): close that chain's modal
    if (msg?.close) {
      if (this.choice && (!Number.isInteger(msg.chain) || this.choice.chain === msg.chain)) { this.choice = undefined; this.optKeys = []; this.dialog.classList.remove("open"); }
      return;
    }
    const options = (Array.isArray(msg?.options) ? msg.options : []).filter((o) => o && typeof o.label === "string" && Number.isInteger(o.v)).slice(0, 6);
    if (!options.length) return;
    const chain = Number.isInteger(msg.chain) ? msg.chain! : 0, title = String(msg.title ?? "");
    if (performance.now() - (this.answeredAt.get(chain) ?? -1e9) < 2500) return; // just answered: this is a resend that crossed the answer
    // Server resend (every 6 s while the offer is open): the same prompt while its modal is up changes nothing
    const text = (msg.text ?? []).map(String);
    if (this.choice && this.choice.chain === chain && this.dialog.classList.contains("open") && JSON.stringify([this.choice.title, this.choice.text, this.choice.options]) === JSON.stringify([title, text, options])) return;
    if (this.talking) this.close();
    this.story = undefined;
    this.choice = { chain, title, text, options };
    this.dialog.classList.remove("shop");
    this.dialog.innerHTML = `<div class="nd-head"><span class="nd-name">${title}</span></div>` + this.choice.text.map((t) => `<p>${t}</p>`).join("") + this.optionsHtml(options);
    this.bindOptions(chain, options);
    this.dialog.classList.add("open");
  }

  /**
   * The story card (Murat 2026-11-10: quests end and carry on out in the field): what the hero finds when a quest ends
   * away from any giver (QuestDef.outro), then the next quest when it starts by itself (QuestDef.auto). Same look as a
   * talk with an NPC; E or the button closes it.
   */
  private story?: { parts: string[] };
  private showStory(head: string, sub: string, lines: string[], add = false) {
    if (this.talking) this.close();
    const part = `<div class="nd-head"><span class="nd-name">${head}</span><span class="nd-title">${sub}</span></div>` + lines.map((t) => `<p>${t}</p>`).join("");
    this.story = { parts: add && this.story ? [...this.story.parts, part] : [part] };
    this.dialog.classList.remove("shop");
    this.dialog.innerHTML = this.story.parts.join("") + `<div class="nd-btns"><button class="nd-bye">On my way <kbd>E</kbd></button></div>`;
    this.dialog.querySelector<HTMLButtonElement>(".nd-bye")!.onclick = () => this.closeStory();
    this.dialog.classList.add("open");
  }
  private closeStory() {
    this.story = undefined;
    this.dialog.classList.remove("open");
  }

  /** Server says the quest moved on: banner in the pixel font. */
  onQuest(msg: { qid: number; stage: number; done?: boolean; chain?: number; auto?: boolean }) {
    const ch = CHAINS[msg.chain ?? 0] ?? CHAINS[0], quests = ch.quests;
    const ended = msg.done ? quests[msg.qid - 1] : undefined;
    if (ended?.outro) this.showStory(ended.title, "Quest complete", ended.outro);
    if (msg.auto && quests[msg.qid]) {
      // carried on by itself: a zone arc's trail goes on; a story quest comes as word from its giver
      const d = quests[msg.qid], who = npcById(d.giver)?.name ?? "";
      this.showStory(d.title, ch.local ? "The trail goes on" : `Word from ${who}`, d.offer, !!this.story);
    }
    let m: [string, string] | undefined;
    if (msg.done) m = ["Quest complete", quests[msg.qid - 1]?.title ?? ""];
    else {
      const step = stepFor(quests[msg.qid]?.steps[msg.stage - 1], this.q?.cls);
      m = step?.banner;
      // A night step reached by day (the Hollow King, the Marshal...): nothing rises yet, so the banner says to wait
      if (m && step?.night && msUntilUndeadNight(dayTime(Date.now())) > 0) m = ["Wait for nightfall", m[1]];
    }
    if (m && m[0] === "New quest") m = ["New quest", quests[msg.qid].title];
    const adv = quests[msg.done ? msg.qid - 1 : msg.qid]?.title;
    if (adv) this.reveal = adv;
    this.tracker.classList.remove("flash"); void this.tracker.offsetWidth; this.tracker.classList.add("flash");
    if (m) {
      // Same pixel lettering as the zone banners
      this.toast.replaceChildren(pixelText(m[0], "#b9f27c", 13, 3), pixelText(m[1], "#ffffff", 11, 2));
      this.toast.classList.remove("show"); void this.toast.offsetWidth; this.toast.classList.add("show");
      clearTimeout((this.toast as any)._t);
      (this.toast as any)._t = setTimeout(() => this.toast.classList.remove("show"), 3500);
    }
  }

  /** Server answer to a buy / sell. */
  onShop(msg: { ok: boolean; text: string }) {
    this.shopMsg = `<span class="${msg.ok ? "ok" : "no"}">${msg.text}</span>`;
    this.stage = -1;
  }

  /** The towns view changed: every steward takes the holder's name and sheet (client-only: the shared entries are the neutral default). */
  townsChanged() {
    for (const n of NPCS) {
      const id = stewardTown(n); if (!id) continue;
      const st = this.towns?.steward(id), s = this.sprites.get(n.id);
      if (!st || !s) continue;
      if (n.name !== st.name) { n.name = st.name; s.label.setText(st.name); }
      if (n.sprite !== st.sprite) { n.sprite = st.sprite; this.ready.delete(n.id); this.asked.delete(n.id); } // the new sheet loads, the figure waits for it
    }
    this.stage = -1;
  }

  private open(n: Npc) {
    this.talkSeq++;
    this.talking = n;
    this.trading = !pageFor(n.id, this.q);
    this.shopMsg = "";
    this.stage = -1; // force a redraw
    this.dialog.classList.add("open");
  }

  private head(n: Npc) {
    return `<div class="nd-head"><span class="nd-name">${n.name}</span><span class="nd-title">${n.title}</span></div>`;
  }

  /** Shop page: stock to buy, and (for traders who buy) the player's matching bag items to sell. */
  private renderShop(n: Npc, q: QuestState) {
    const shop = shopOf(n.shop)!;
    const o = own(q), { gold, potions } = o, cls = q?.cls, pots = unpackPotions(potions);
    const bag = [...o.bag];
    // masterwork: one level shown at a time (picked with the buttons), by default the best one the hero can wear
    const master = this.masterLv ?? [...MASTER_LEVELS].reverse().find((l) => l <= (q?.level ?? 1)) ?? MASTER_LEVELS[0];
    const tw = this.towns, town = townAt(n.x, n.y), capital = cityNpcRole(n.id)?.city, cut = (p: number) => (capital ? cityPrice(p, capital, this.heroClan?.() || undefined) : tw ? tw.price(p, town) : p); // the holder's sworn heroes pay less (the server charges the same)
    const key = JSON.stringify([n.id, forgeVersion(), master, cut(1000), gold, potions, bag, q?.level, o.ptSta, o.ptStr, o.ptMag, o.ptDex, ...GEAR_SLOTS.map((s) => q?.[s]), this.shopMsg, questSig(q)]);
    if (key === this.stage) return;
    this.stage = key;
    const row = (icon: string, name: string, color: string, desc: string, btn: string, cls2: string, i: number, off: boolean) =>
      `<div class="sh-row"><span class="sh-icon" data-icon="${icon}"></span><span class="sh-info"><b style="color:${color}">${name}</b><small>${desc}</small></span>` +
      `<button class="${cls2}" data-i="${i}"${off ? " disabled" : ""}>${btn}</button></div>`;
    let masterHead = false, lastLv = 0;
    const buy = shop.stock.map((e, i) => {
      if (e.item === "potion" || e.item === "mpotion") {
        const qty = e.qty ?? 1, size = e.size ?? 0, mana = e.item === "mpotion";
        const room = bag.length + slotsAfter(pots, e.item, size, qty) <= BAG_SIZE;
        return row(`${e.item}:${size}`, `${qty > 1 ? `${qty} × ` : ""}${potionName(e.item, size)}`, mana ? "#8ab4ff" : "#ff8a8a",
          `${mana ? "+" : "Heals "}${potionAmount(e.item, size)}${mana ? " mana" : " HP"} · you carry ${total(pots[e.item])} · ${actionKey(mana ? "mana" : "potion")} · ${room ? "10 per bag slot" : "no room in your bag"}`,
          `${cut(e.price)}${pxIcon("coin")}`, "sh-buy", i, gold < cut(e.price) || !room);
      }
      const d = gearDef(e.item)!, lv = itemLevel(e.item), isMaster = itemRarity(e.item) === 3;
      if (isMaster && lv !== master) return "";
      let head = "";
      if (shop.levelHeads && !isMaster && lv !== lastLv) { lastLv = lv; head = `<h5 class="sh-lv">Lv ${lv}</h5>`; } // armourers: one heading per level step
      if (isMaster && !masterHead) {
        masterHead = true;
        head = `<h5 class="sh-lv">Masterwork · Legendary, forged by Brann</h5><div class="sh-lvpick">` +
          MASTER_LEVELS.map((l) => `<button data-lv="${l}"${l === master ? ' class="on"' : ""}>Lv ${l}</button>`).join("") + `</div>`;
      }
      const cant = q ? wearProblem(cls ?? "", e.item) : ""; // a class that can never wear it (buying stays allowed: it can be sold on)
      const why = q && !cant ? reqProblem(e.item, reqInfoOf(q)) : "";
      const html = row(e.item, gearName(e.item, cls), itemColor(e.item), `${rarityLabel(e.item)}${TIER_NAMES[d.tier]} · Lv ${itemLevel(e.item)} · ${itemText(e.item)}${why ? ` · <span class="sh-need">${why}</span>` : ""}` +
        (cant ? `<span class="sh-cant" title="${escAttr(cant)}">${escAttr(cant.split(". ")[0].replace(/\.$/, ""))}</span>` : ""), `${cut(e.price).toLocaleString("en-US")}${pxIcon("coin")}`, "sh-buy", i, gold < cut(e.price));
      return head + (cant ? html.replace('class="sh-row"', 'class="sh-row cant"') : html);
    }).join("");
    const sellable = shop.buys ? bag.map((id, i) => [id, i] as const).filter(([id]) => shopBuys(shop, id, true) && !keepsBoundOf(q?.cls ?? "", [q?.weapon, q?.shield], bag)(id)) : [];
    const sellRow = (id: string, i: number) => {
      const r = parseRune(id); // a loose rune (shared/runes.ts): Morwen buys them
      return r
        ? row(id, runeName(r), runeCss(r), `${RUNE_KIND_NAMES[RUNES[r.key].kind]} · ${runeText(r)}`, `Sell ${sellPrice(id)}${pxIcon("coin")}`, "sh-sell", i, false)
        : row(id, gearName(id, cls), itemColor(id), `${rarityLabel(id)}${TIER_NAMES[gearDef(id)!.tier]} · Lv ${itemLevel(id)} · ${itemText(id)}`, `Sell ${sellPrice(id)}${pxIcon("coin")}`, "sh-sell", i, false);
    };
    const onlyRunes = shop.buys?.length === 1 && shop.buys[0] === "rune";
    const sell = shop.buys
      ? `<h4>${onlyRunes ? "Sell runes from your bag" : "Sell from your bag"}</h4>` + (sellable.length
        ? sellable.map(([id, i]) => sellRow(id, i)).join("")
        : `<p class="sh-empty">${onlyRunes ? "No loose runes in your bag. Take one out of an item in the Bag to sell it." : "Nothing to sell in your bag. Take a piece off in the Bag to sell it."}</p>`)
      : "";
    // rune fusion (shared/runes.ts): one row per key and rank the hero carries loose, the button says why it's off
    const fuseRows = shopFuses(shop) ? [...looseRuneCounts(bag)].sort(([a], [b]) => a.localeCompare(b)).map(([id, have]) => {
      const r = parseRune(id)!, cost = fuseCost(r.rank);
      const why = fuseProblem(id, { bag, gold, reserved: potionSlots(pots), bagSize: BAG_SIZE });
      const into = cost === undefined ? "already the highest rank" : `${RUNE_FUSE_COUNT} → 1 ${runeName({ key: r.key, rank: r.rank + 1 })}`;
      return `<div class="sh-row"><span class="sh-icon" data-icon="${id}"></span><span class="sh-info"><b style="color:${runeCss(r)}">${runeName(r)} × ${have}</b>` +
        `<small>${into}${why ? ` · <span class="sh-need">${why}</span>` : ""}</small></span>` +
        `<button class="sh-fuse" data-id="${id}"${why ? ` disabled title="${why}"` : ""}>${cost === undefined ? "Max rank" : `Fuse ${cost}${pxIcon("coin")}`}</button></div>`;
    }).join("") : "";
    const fuse = shopFuses(shop)
      ? `<h4>Rune fusion</h4><p class="sh-empty">${RUNE_FUSE_COUNT} identical loose runes and gold make one rune of the next rank. Runes set in items don't count.</p>` +
        (fuseRows || `<p class="sh-empty">No loose runes in your bag.</p>`)
      : "";
    const quest = pageFor(n.id, q);
    const lm = n.id === "lutemaker"; // Wren's shop is a tab of her panel
    this.dialog.innerHTML = this.head(n) + (lm ? lmTabsHtml("shop", true) : "") + `<p>${lm ? "Books on the left, spare strings on the right. Anything you can't use, I'll buy or break." : shop.greeting}</p>` +
      `<div class="sh-gold">Your gold: <b>${gold}${pxIcon("coin")}</b> ${this.shopMsg}</div>` +
      (capital && cut(1000) < 1000 ? `<p class="sh-empty">Sworn to ${CLANS[capital.clan].name}: ${Math.round(CITY.discount * 100)}% off everything for sale in their capital.</p>` : !capital && cut(1000) < 1000 ? `<p class="sh-empty">Sworn to ${CLANS[tw!.info(town!.id)!.holder].name}, holders of this town: ${Math.round(TOWN.discount * 100)}% off everything for sale.</p>` : "") +
      `<h4>For sale</h4><div class="sh-list">${buy}</div>${sell}${fuse}` +
      `<div class="nd-btns">${quest ? `<button class="nd-talk">Talk</button>` : ""}<button class="nd-bye">Goodbye <kbd>E</kbd></button></div>`;
    this.dialog.classList.add("shop");
    this.dialog.classList.toggle("lm", lm);
    this.bindLmTabs();
    const talk = this.dialog.querySelector<HTMLButtonElement>(".nd-talk");
    if (talk) talk.onclick = () => { this.trading = false; this.stage = -1; };
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>(".sh-lvpick button")) b.onclick = () => { this.masterLv = Number(b.dataset.lv); this.stage = -1; };
    // hovering a piece for sale shows the item card (what wearing it would change) beside the bag, which opens with the shop
    for (const r of this.dialog.querySelectorAll<HTMLElement>(".sh-row")) {
      const id = r.querySelector<HTMLElement>(".sh-icon")?.dataset.icon;
      if (!id || !gearDef(id) || !r.querySelector(".sh-buy")) continue;
      r.onmouseenter = () => this.onPreview?.(id, r);
      r.onmouseleave = () => this.onPreview?.();
    }
    if (!this.shopOpen) { this.shopOpen = true; this.onShopOpen?.(true); }
    for (const el of this.dialog.querySelectorAll<HTMLElement>(".sh-icon")) {
      const id = el.dataset.icon!;
      el.appendChild(id.startsWith("potion:") || id.startsWith("mpotion:") ? this.potionIcon(potionTex(id.split(":")[0], Number(id.split(":")[1]))) : parseRune(id) ? runeCanvas(id, 32) : iconCanvas(this.scene, id, 32));
    }
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>(".sh-buy, .sh-sell")) {
      b.onclick = () => { this.send(b.classList.contains("sh-buy") ? "buy" : "sell", { i: Number(b.dataset.i) }); b.disabled = true; };
    }
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>(".sh-fuse")) {
      b.onclick = () => { this.send("fuse", { id: b.dataset.id }); b.disabled = true; };
    }
    this.dialog.querySelector<HTMLButtonElement>(".nd-bye")!.onclick = () => this.close();
  }

  /** Lute-maker (Wren): Traits and Break tabs (lutemaker.ts); the Shop tab is renderShop. */
  private lmTab: LmTab = "traits";
  private lmAsk = -1; // bag index waiting for the second "Break" click
  private bindLmTabs() {
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>(".lm-tab")) b.onclick = () => { this.lmTab = b.dataset.tab as LmTab; this.lmAsk = -1; this.stage = -1; };
  }
  private renderLute(n: Npc, q: QuestState) {
    if (this.lmTab === "shop" && !(n.shop && shopOf(n.shop))) this.lmTab = "traits";
    const bag = [...own(q).bag], sb = getSongbook();
    const st: LmState = { tab: this.lmTab, gold: own(q).gold, level: q?.level ?? 1, cls: q?.cls, weapon: q?.weapon, shield: q?.shield, bag, mats: sb.mats, msg: this.shopMsg, breakAsk: this.lmAsk, hasShop: !!(n.shop && shopOf(n.shop)) };
    const key = JSON.stringify([n.id, st]);
    if (key === this.stage) return;
    this.stage = key;
    const hi = q?.cls === "songweaver" ? "Mind the shavings. You have a lute? Let me see it. Oh, you do play it, don't you? Good." : "I make lutes, friend. Do you play?";
    this.dialog.innerHTML = this.head(n) + lmTabsHtml(this.lmTab, st.hasShop) + `<p>${this.lmTab === "break" ? "Break it into something useful? It cannot be put back." : hi}</p>` + lutemakerBody(st) +
      `<div class="nd-btns"><button class="nd-bye">Goodbye <kbd>E</kbd></button></div>`;
    this.dialog.classList.add("shop", "lm");
    if (this.shopOpen) { this.shopOpen = false; this.onPreview?.(); this.onShopOpen?.(false); }
    this.bindLmTabs();
    for (const el of this.dialog.querySelectorAll<HTMLElement>(".lm-mat")) el.appendChild(matCanvas(this.scene, el.dataset.mat!, 24));
    for (const el of this.dialog.querySelectorAll<HTMLElement>(".sh-icon")) el.appendChild(iconCanvas(this.scene, el.dataset.icon!, 32));
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>(".lm-fit")) b.onclick = () => { this.send("lutefit", { trait: b.dataset.trait }); b.disabled = true; };
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>(".lm-break")) {
      b.onclick = () => {
        const i = Number(b.dataset.i);
        if (this.lmAsk !== i) { this.lmAsk = i; this.stage = -1; return; }
        this.lmAsk = -1; this.send("break", { bag: i }); b.disabled = true;
      };
    }
    this.dialog.querySelector<HTMLButtonElement>(".nd-bye")!.onclick = () => this.close();
  }

  private potionIcon(kind = "potion"): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    const src = this.scene.textures.get(itemTexture(this.scene, kind)).getSourceImage() as CanvasImageSource;
    ctx.drawImage(src, 0, 0, 8, 8, 0, 0, 32, 32);
    return c;
  }

  /** A capital's leader, oath-keeper or trainer (capitals.ts builds the page; the server answers each button with a "city" message). */
  private renderCity(n: Npc, city: Parameters<CityLayer["panel"]>[0], role: Parameters<CityLayer["panel"]>[1]) {
    const o = own(this.q), pg = this.city!.panel(city, role, { level: this.q?.level ?? 1, gold: o.gold });
    if (pg.sig === this.stage) return;
    this.stage = pg.sig;
    this.dialog.classList.remove("shop", "lm");
    if (this.shopOpen) { this.shopOpen = false; this.onPreview?.(); this.onShopOpen?.(false); }
    this.dialog.innerHTML = this.head(n) + pg.html;
    this.optKeys = [];
    for (const b of this.dialog.querySelectorAll<HTMLButtonElement>("button[data-act]")) b.onclick = () => { pg.acts[b.dataset.act!]?.(); b.disabled = true; setTimeout(() => { this.stage = -1; }, 1200); };
    this.dialog.querySelector<HTMLButtonElement>(".nd-bye")!.onclick = () => this.close();
  }

  private renderDialog(q: QuestState) {
    const n = this.talking!;
    if (n.id === "lutemaker" && !(this.lmTab === "shop" && n.shop && shopOf(n.shop))) return this.renderLute(n, q);
    const cr = cityNpcRole(n.id);
    if (cr && cr.role !== "quartermaster" && this.city) return this.renderCity(n, cr.city, cr.role);
    const tid = stewardTown(n), st = tid ? this.towns?.steward(tid, this.talkSeq) : undefined;
    const page = st ? { text: st.text, bye: "Farewell", chain: 0 } : pageFor(n.id, q);
    if (n.shop && (this.trading || !page)) return this.renderShop(n, q);
    this.dialog.classList.remove("shop", "lm");
    if (this.shopOpen) { this.shopOpen = false; this.onPreview?.(); }
    const rumourBody = n.id === MAGS && !(page?.accept || page?.options) ? this.rumours.dialogHtml(tutorialDone(q)) : "";
    this.rumourPage = !!rumourBody;
    const key = JSON.stringify([n.id, st?.text, questSig(q), q?.level, metaOf(q, META.flags), rumourBody ? this.rumours.rev : 0, n.id === "captain" ? this.mentor : 0]);
    if (key === this.stage) return;
    this.stage = key;
    if (rumourBody) { // Mags: today's three rumours as option buttons, or the one under way with "Drop it"
      this.dialog.innerHTML = this.head(n) + rumourBody +
        `<div class="nd-btns"><button class="nd-bye">Farewell <kbd>E</kbd></button></div>`;
      this.optChain = 0;
      this.optKeys = this.rumours.current() ? [-1] : this.rumours.st!.offers.slice(0, 3).map((o) => (o.done ? NaN : o.i)); // NaN: a done offer, its key does nothing
      for (const b of this.dialog.querySelectorAll<HTMLButtonElement>("button[data-take], button[data-drop]")) {
        b.onclick = () => this.answer(b.dataset.drop ? -1 : Number(b.dataset.take));
      }
      this.dialog.querySelector<HTMLButtonElement>(".nd-bye")!.onclick = () => this.close();
      return;
    }
    const p = page ?? { text: ["Good day to you."], bye: "Farewell", chain: 0 };
    this.dialog.innerHTML = this.head(n) +
      p.text.map((t) => `<p>${t}</p>`).join("") +
      (p.options?.length ? this.optionsHtml(p.options) : "") +
      (n.id === "captain" ? this.mentorHtml(q) : "") +
      `<div class="nd-btns">${p.accept ? `<button class="nd-accept">${p.accept}</button>` : ""}` +
      `${n.shop ? `<button class="nd-trade">Trade</button>` : ""}${n.id === "pell" && ferryOpen(q) ? `<button class="nd-ferry">Take Pell's boat</button>` : ""}<button class="nd-bye">${p.bye} <kbd>E</kbd></button></div>`;
    const acc = this.dialog.querySelector<HTMLButtonElement>(".nd-accept");
    if (acc) acc.onclick = () => { this.send("quest", { chain: p.chain }); acc.disabled = true; };
    const mb = this.dialog.querySelector<HTMLButtonElement>(".nd-mbtn");
    if (mb) mb.onclick = () => { this.send("mentor", { on: mb.dataset.on === "1" }); mb.disabled = true; setTimeout(() => { this.stage = -1; }, 1500); };
    this.optKeys = [];
    if (p.options?.length) this.bindOptions(p.chain, p.options);
    const trade = this.dialog.querySelector<HTMLButtonElement>(".nd-trade");
    if (trade) trade.onclick = () => { this.trading = true; this.stage = -1; };
    const ferry = this.dialog.querySelector<HTMLButtonElement>(".nd-ferry");
    if (ferry) ferry.onclick = () => { this.close(); this.onFerry?.(); };
    this.dialog.querySelector<HTMLButtonElement>(".nd-bye")!.onclick = () => this.close();
  }

  /** NPCs whose sheet is this near (world px) get it loaded: at zoom 3 the screen shows about 330 px each way. */
  private static readonly LOAD_RANGE = SHEET_RANGE;

  /** Asks for the sheets of NPCs near the hero (nearest first, one at a time: see ensureCharSheet), about 5 times a second. */
  private loadSheets(me: Me, present: (n: Npc) => boolean) {
    const t = performance.now();
    if (!me || t - this.loadAt < 200) return;
    this.loadAt = t;
    for (const n of NPCS) {
      if (this.ready.has(n.id) || this.asked.has(n.id) || !present(n)) continue;
      const d = Math.hypot(n.x - me.x, n.y - me.y);
      if (d > NpcLayer.LOAD_RANGE) continue;
      this.asked.add(n.id);
      if (ensureCharSheet(this.scene, n.sprite, () => this.show(n), d)) this.show(n);
    }
  }

  /** The sheet is there: put the NPC in its pose and make it clickable. */
  private show(n: Npc) {
    const s = this.sprites.get(n.id);
    if (!s || this.ready.has(n.id)) return;
    this.ready.add(n.id);
    s.sprite.setTexture(n.sprite, 0);
    playCharAnim(s.sprite, n.sprite as CharacterName, "idle", n.dir);
    s.sprite.setInteractive({ useHandCursor: true }).on("pointerdown", () => { if (this.near === n) this.open(n); });
  }

  update(me: Me, q: QuestState) {
    this.q = q;
    const present = (n: Npc) => npcPresent(n.id, q) && (!stewardTown(n) || !!this.towns?.info(stewardTown(n)!)); // a steward waits for the towns view
    this.objects.update(q, me);
    if (this.rumourRev !== this.rumours.rev) { this.rumourRev = this.rumours.rev; this.objects.setRumour(this.rumours.objects()); }
    const ro = this.rumours.usable();
    this.nearObj = this.talking ? undefined : this.objects.near(me, q) ?? (me && ro && Math.hypot(ro.x - me.x, ro.y - me.y) <= USE_RANGE ? ro : undefined);
    this.loadSheets(me, present);
    // an NPC whose sheet is still on its way is not drawn, so it gets no "Talk" prompt either
    const drawn = (n: Npc) => present(n) && this.ready.has(n.id);
    this.near = me ? npcNear(me.x, me.y, TALK_RANGE, drawn) : undefined;
    if (this.talking && (!me || npcNear(me.x, me.y, TALK_RANGE * 1.6, drawn) !== this.talking)) this.close(); // walked away
    const showPrompt = (!!this.near || !!this.nearObj) && !this.talking && !this.hidePrompt;
    this.prompt.classList.toggle("open", showPrompt);
    if (showPrompt) {
      const html = this.nearObj
        ? `<kbd>E</kbd> ${this.nearObj.verb}: ${this.nearObj.name}`
        : `<kbd>E</kbd> ${this.near!.shop ? "Trade with" : "Talk to"} ${this.near!.name}`;
      if (html !== this.promptHtml) { this.promptHtml = html; this.prompt.innerHTML = html; }
    }
    if (this.talking) this.renderDialog(q);

    // "!" = quest to pick up, "?" = come and talk to me
    const cam = this.scene.cameras.main, cr = hudRects(this.scene.game.canvas).cr;
    for (const n of NPCS) {
      const s = this.sprites.get(n.id);
      if (!s) continue;
      const here = present(n) && this.ready.has(n.id); // the "!" / "?" and the name wait for the body
      // a name under the minimap, dial or quest tracker would be hard to read: hidden there
      const sp = here ? screenOf(cam, s.label.x, s.label.y, cr, s.sprite) : undefined;
      s.sprite.setVisible(here); s.label.setVisible(here && !hudOccludes(sp!.x, sp!.y)); s.mark.setVisible(here);
      const mark = here ? npcQuestMark(n.id, q) : "";
      if (s.mark.text !== mark) s.mark.setText(mark);
    }
    // Markers and the tracker are rebuilt about 8 times a second (or at once when the quest state or the tracker changed)
    const t = performance.now();
    if (q === this.trackQ && t - this.trackAt < 125) { this.drawPointer(); this.drawGoal(); return; }
    this.trackQ = q; this.trackAt = t;
    // Map markers: "!" / "?" on NPCs, coins on traders, and the current quest targets of every chain
    // A story waiting for the guided first quest (chainOpen) shows nothing yet
    const states = CHAINS.map((_, c) => chainState(q, c)).map((st, c) => (st && st.questStage === 0 && !chainOpen(q, c) ? undefined : st));
    const tracked = states.map((st, c) => (this.log.isTracked(c) ? st : undefined));
    const targets = tracked.flatMap((st) => questTargets(st));
    this.markers = NPCS.filter(present).map((n): MapMarker => {
      const g = npcQuestMark(n.id, q);
      // a zone quest giver's "!" gets a rim arrow on the minimap only while their arc fits the hero's level
      if (g) return { x: n.x, y: n.y, glyph: g, color: "#ffd166", label: n.name, track: this.log.anyTracked && (g === "?" || !ZONE_GIVERS.has(n.id) || arcFits(n.id, q?.level ?? 1)) };
      if (n.shop) return { x: n.x, y: n.y, glyph: "$", color: "#f2c14e", label: n.title, layer: "people" };
      return { x: n.x, y: n.y, glyph: "•", color: "#b9f27c", label: n.name, layer: "people" };
    });
    for (const g of targets) {
      if (g.kind === "area") this.markers.push({ x: g.x, y: g.y, r: g.r, glyph: "", color: "#ffd166", label: g.label, track: true, known: true });
      else if (g.kind === "object") this.markers.push({ x: g.x, y: g.y, glyph: "◆", color: "#7ff3ff", label: g.label, track: true, known: true });
    }
    for (const t of this.rumours.targets()) {
      if (t.kind === "area") this.markers.push({ x: t.x, y: t.y, r: t.r, glyph: "", color: "#e8a45a", label: t.label, track: true, known: true });
      else this.markers.push({ x: t.x, y: t.y, glyph: "◆", color: "#e8a45a", label: t.label, track: true, known: true });
    }
    this.log.render(q);

    // On-screen tracker: one block per chain with its quest, current objective, progress bar and where to go
    let html = "";
    this.aim = undefined;
    this.goal = undefined;
    {
      // The guided first quest on top; only the quests the player chose to track
      const blocks = [tracked[TUT_CHAIN], ...tracked.filter((_, c) => c !== TUT_CHAIN)].map((st) => this.trackBlock(me, st)).filter(Boolean);
      const rb = this.rumourBlock(me);
      if (rb) blocks.push(rb);
      if (this.extraBlock) blocks.push(this.extraBlock);
      if (blocks.length) html = blocks.join("") + `<div class="qt-hint">J: quest log</div>`;
    }
    if (html !== this.trackerHtml) {
      this.trackerHtml = html;
      this.tracker.innerHTML = html;
      this.tracker.classList.toggle("open", !!html);
    }
    // The quest the player last advanced stays in view inside the capped, scrolling tracker
    if (this.reveal && html) {
      const b = [...this.tracker.querySelectorAll<HTMLElement>(".qt-block")].find((el) => el.dataset.key === this.reveal);
      if (b) { this.tracker.scrollTop = Math.max(0, Math.min(b.offsetTop - 6, this.tracker.scrollHeight)); this.reveal = ""; }
    }
    this.drawPointer();
    this.drawGoal();
  }

  /** The quest pointer: an arrow on a ring around the hero (the middle of the screen) toward the objective, and its distance. */
  private drawPointer() {
    const a = this.aim;
    const h = this.heroScreen;
    if (!a || !h) { this.pointer.hidden = true; return; }
    // iso view: a world direction turns on screen (screen x = x - y, screen y = (x + y) / 2)
    const sx = ISO ? a.dx - a.dy : a.dx, sy = ISO ? (a.dx + a.dy) / 2 : a.dy;
    // the ring is centred on the middle of the hero's body (lift: half his height on screen, it follows the zoom)
    const lift = h.lift ?? 20, ang = Math.atan2(sy, sx), R = Math.max(56, lift * 1.9);
    this.pointer.hidden = false;
    this.pointer.style.left = `${h.x + Math.cos(ang) * R}px`;
    this.pointer.style.top = `${h.y - lift + Math.sin(ang) * R * 0.8}px`;
    const steps = String(Math.round(a.d / TILE));
    if (this.pointer.dataset.s !== steps) { this.pointer.dataset.s = steps; this.pointer.innerHTML = `<i></i><b>${steps}</b>`; }
    (this.pointer.firstElementChild as HTMLElement).style.transform = `rotate(${ang}rad)`;
  }

  /** The followed quest's objective, marked on the ground: a pulsing gold ring and a soft beam of light. */
  private drawGoal() {
    const g = this.goal;
    if (!g) { this.goalRing?.setVisible(false); this.goalBeam?.setVisible(false); return; }
    this.goalRing ??= this.scene.add.graphics();
    this.goalBeam ??= this.scene.add.image(0, 0, "light").setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD).setOrigin(0.5, 0.85);
    const t = this.scene.time.now / 1000, r = Math.max(10, Math.min(g.r || 12, 60)), k = 1 + Math.sin(t * 3) * 0.08;
    // circles in world space at the target: the iso view lays the Graphics flat on the ground, centred on the spot
    this.goalRing.clear().setVisible(true).setPosition(0, 0).setDepth(1);
    this.goalRing.lineStyle(2, 0xe3bf6a, 0.9).strokeCircle(g.x, g.y, r * k);
    this.goalRing.lineStyle(1, 0xffe9a8, 0.5).strokeCircle(g.x, g.y, r * 0.65 * k);
    this.goalBeam.setVisible(true).setPosition(g.x, g.y).setDepth(g.y).setScale(0.6, 2.6).setAlpha(0.45 + Math.sin(t * 3) * 0.12);
  }

  /** Tracker block for one chain ("" when it has nothing to show). */
  /** A step that only happens at night (the dead's bosses and rituals): by day the tracker says when night falls. */
  private nightLine(step: ReturnType<typeof questStep>): string {
    if (!step?.night) return "";
    const ms = msUntilUndeadNight(dayTime(Date.now()));
    return ms > 0 ? `<div class="qt-hint2 qt-night">Only at night. The dead rise in ${Math.max(1, Math.ceil(ms / 60000))} min.</div>` : "";
  }

  /** Point the arrow / ground marker at the nearest of these targets, by way of a rope, stair or waygate if it is elsewhere. */
  /** Id of the gate the last aimAt() pointed at (picks the hint text). */
  private gateId?: string;
  private aimAt(me: Me, targets: QuestTarget[], follow: boolean): boolean {
    let target = me && targets.length ? targets.reduce((a, b) => (Math.hypot(a.x - me.x, a.y - me.y) <= Math.hypot(b.x - me.x, b.y - me.y) ? a : b)) : undefined;
    // On another floor of the Mawdeep (or above it): point at the rope or stair first
    const via = target && me ? routeVia(target.x, target.y, me.x, me.y) : undefined;
    if (via) target = { x: via.x, y: via.y, kind: "object", label: via.label };
    // In the other act: point at this side's waygate
    const gate = target && me && actAt(target.y, target.x) !== actAt(me.y, me.x) ? gateToward(me, target) : undefined;
    this.gateId = gate?.id;
    if (gate) target = { x: gate.x, y: gate.y, kind: "object", label: gate.label };
    if (follow && target && me) {
      const dx = target.x - me.x, dy = target.y - me.y, d = Math.hypot(dx, dy) - (target.r ?? 0);
      if (d > TILE * 2) this.aim = { dx, dy, d };
      this.goal = { x: target.x, y: target.y, r: target.r ?? 0 };
    }
    return !!gate;
  }

  private followBtn(follow: boolean) {
    return `<button class="qt-follow" title="${follow ? "Stop following" : "Follow: mark it on the ground"}">${follow ? "◉" : "○"}</button>`;
  }

  /** Tracker card for the active tavern rumour: step, objective, progress, and "only at night" for a night reach step. */
  private rumourBlock(me: Me): string {
    const c = this.rumours.current();
    if (!c) return "";
    const key = "Rumour: " + c.r.title, follow = this.followed === key;
    this.aimAt(me, this.rumours.targets(), follow);
    const bar = c.a.goal > 1 ? `<div class="qt-bar"><div style="width:${Math.min(1, c.a.count / c.a.goal) * 100}%"></div></div>` : "";
    let night = "";
    if (c.a.night) {
      const ms = msUntilUndeadNight(dayTime(Date.now()));
      night = `<div class="qt-hint2 qt-night">Only at night.${ms > 0 ? ` The dead rise in ${Math.max(1, Math.ceil(ms / 60000))} min.` : ""}</div>`;
    }
    return `<div class="qt-block${this.isFolded(key, true) ? " folded" : ""}${follow ? " following" : ""}" data-key="${key}" data-started="1">` +
      `<div class="qt-head"><span class="qt-title">${key}</span>${this.followBtn(follow)}</div>` +
      `<div class="qt-body"><div class="qt-obj">${c.a.obj}</div><div class="qt-where">Step ${c.a.stage} of ${c.a.steps} · ${c.r.zone}</div>${bar}${night}</div></div>`;
  }

  private trackBlock(me: Me, q: ReturnType<typeof chainState>): string {
    const cls = this.q?.cls, def = questDef(q), step = questStep(q, cls), obj = questObjective(q, cls);
    if (!def || !q) return "";
    if (step && obj) {
      const goal = stepGoal(step), n = stepProgress(step, q.questCount);
      const bar = goal > 1 ? `<div class="qt-bar"><div style="width:${(n / goal) * 100}%"></div></div>` : "";
      // The followed quest: its nearest target gets the ground marker and the arrow
      const follow = this.followed === def.title;
      const viaGate = this.aimAt(me, questTargets(q), follow);
      const started = q.questStage > 0;
      const gateLine = viaGate ? `<div class="qt-where">${gateHint(me!, this.gateId)}</div>` : "";
      // the card: header (title, follow button), then just the objective and its progress bar
      return `<div class="qt-block${this.isFolded(def.title, started) ? " folded" : ""}${follow ? " following" : ""}" data-key="${def.title}" data-started="${started ? 1 : 0}">` +
        `<div class="qt-head"><span class="qt-title">${def.title}</span>${this.followBtn(follow)}</div>` +
        `<div class="qt-body"><div class="qt-obj">${obj}</div>${bar}${gateLine}${this.nightLine(step)}</div></div>`;
    }
    // Between quests: point to whoever has the next one and say where they stand (Murat 2026-11-08: "where is Rakhim?"),
    // with a follow button that leads there, through the waygate if they are in the other act
    // (the blob chain's very first quest has its own "!" intro)
    // (a zone arc not begun shows only its giver's "!" on the map: the tracker is for quests under way)
    if (q.questStage === 0 && (q.level ?? 1) >= def.minLevel && (q.questId > 0 || ((q.chain ?? 0) > 0 && !CHAINS[q.chain ?? 0]?.local))) {
      const giver = NPCS.find((n) => n.id === def.giver);
      const key = `new:${def.title}`, follow = this.followed === key;
      const viaGate = this.aimAt(me, questTargets(q), follow);
      const where = giver?.where ? `<div class="qt-where">${giver.where}</div>` : "";
      // In the other act (the step into Act 2): the waygate comes first, then the giver beyond it
      const talk = `${giver?.name ?? ""} <b class="bang">!</b>`;
      const body = viaGate
        ? `<div class="qt-obj">${gateHint(me!, this.gateId)}</div><div class="qt-where">Then talk to ${giver?.name ?? ""}: ${giver?.where ?? ""}</div>`
        : `<div class="qt-obj">Talk to ${talk}</div>${where}`;
      const title = viaGate && actAt(me!.y, me!.x) === 1 ? "The waygate is awake" : "New quest available";
      return `<div class="qt-block${this.isFolded(key, false) ? " folded" : ""}${follow ? " following" : ""}" data-key="${key}" data-started="0">` +
        `<div class="qt-head"><span class="qt-title">${title}</span>${this.followBtn(follow)}</div>` +
        `<div class="qt-body">${body}</div></div>`;
    }
    return "";
  }
}
