import Phaser from "phaser";
import { PHONE } from "./phone";

/**
 * One shared pixel grid for the whole world (heroes, monsters, ground, buildings, props, effects): the camera image
 * is snapped to square blocks of `size` screen px, so everything, however finely it was painted, shows at the same
 * pixel density, and colours are lightly posterized for a crafted pixel-art feel. The HUD is HTML, so it stays crisp.
 */
const FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uSize;
uniform float uLevels;
varying vec2 outTexCoord;
uniform vec3 uShadow;
uniform vec3 uHigh;
// Split toning (the land's mood): a tint in the darks and another in the lights, faded in by brightness, so a land
// gets its colour without more saturation
vec3 tone(vec3 c) {
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  return c + mix(uShadow, uHigh, smoothstep(0.12, 0.62, l)) * (1.0 - abs(l - 0.45));
}
void main() {
  vec2 px = outTexCoord * uResolution;
  vec2 c = (floor(px / uSize) + 0.5) * uSize;
  vec4 col = texture2D(uMainSampler, c / uResolution);
  col.rgb = floor(clamp(tone(col.rgb), 0.0, 1.0) * uLevels + 0.5) / uLevels;
  gl_FragColor = col;
}`;

/**
 * Phones: colour grade, vignette and pixel grid in one full-screen pass (three on desktop, each with its own
 * screen-sized buffers). Same maths and order as Phaser's ColorMatrix and Vignette effects.
 */
const PHONE_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float; // 16-bit positions miss half a pixel on a phone's wide canvas: uneven dots
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uSize;
uniform float uLevels;
uniform float uGrade[20];
varying vec2 outTexCoord;
uniform vec3 uShadow;
uniform vec3 uHigh;
// Split toning (the land's mood): a tint in the darks and another in the lights, faded in by brightness, so a land
// gets its colour without more saturation
vec3 tone(vec3 c) {
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  return c + mix(uShadow, uHigh, smoothstep(0.12, 0.62, l)) * (1.0 - abs(l - 0.45));
}
void main() {
  vec2 at = (floor(outTexCoord * uResolution / uSize) + 0.5) * uSize / uResolution;
  vec4 c = texture2D(uMainSampler, at);
  vec3 col = vec3(
    uGrade[0] * c.r + uGrade[1] * c.g + uGrade[2] * c.b + uGrade[3] + uGrade[4],
    uGrade[5] * c.r + uGrade[6] * c.g + uGrade[7] * c.b + uGrade[8] + uGrade[9],
    uGrade[10] * c.r + uGrade[11] * c.g + uGrade[12] * c.b + uGrade[13] + uGrade[14]);
  float d = length(at - 0.5), v = 1.0;
  if (d <= 0.82) { v = sin(d / 0.82 * 3.14 * 0.55); v = v * v * v; }
  // Phaser's vignette fades to transparent, so the page (#1b1b24, style.css) shows at the edges: the same colour here
  gl_FragColor = vec4(floor(clamp(tone(clamp(col, 0.0, 1.0)), 0.0, 1.0) * (1.0 - v) * uLevels + 0.5) / uLevels + vec3(0.106, 0.106, 0.141) * v, 1.0);
}`;

export class PixelGridFX extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  size = 3;
  levels = 28;
  constructor(game: Phaser.Game) {
    super({ game, name: "PixelGridFX", fragShader: PHONE ? PHONE_FRAG : FRAG });
  }
  /** Phones: the colour grade (TownScene.setGrade). */
  grade?: Phaser.Display.ColorMatrix;
  /** Split-tone tints (added to darks / lights, about -0.05..0.06 per channel), set per land by TownScene. */
  shadow: [number, number, number] = [0, 0, 0];
  high: [number, number, number] = [0, 0, 0];
  onPreRender() {
    this.set1f("uSize", this.size);
    this.set1f("uLevels", this.levels);
    this.set2f("uResolution", this.renderer.width, this.renderer.height);
    if (this.grade) this.set1fv("uGrade", this.grade.getData());
    this.set3f("uShadow", this.shadow[0], this.shadow[1], this.shadow[2]);
    this.set3f("uHigh", this.high[0], this.high[1], this.high[2]);
  }
}

/**
 * World px per art pixel. 2/3 = 1.5 texels per world px (a tile is 48 texels, a texel is 2x2 screen px at the
 * default zoom 3), the density shared with the character art. `?px=1` gives chunkier pixels.
 */
export const ART_PX = (() => {
  const q = Number(new URLSearchParams(location.search).get("px"));
  return q > 0 && q <= 4 ? q : 2 / 3;
})();

export function addPixelGrid(cam: Phaser.Cameras.Scene2D.Camera, grade?: Phaser.Display.ColorMatrix): PixelGridFX | undefined {
  const r = cam.scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  if (!r.pipelines) return undefined;
  if (!r.pipelines.postPipelineClasses.has("PixelGridFX")) r.pipelines.addPostPipeline("PixelGridFX", PixelGridFX);
  cam.setPostPipeline("PixelGridFX");
  const fx = cam.getPostPipeline("PixelGridFX") as PixelGridFX;
  fx.grade = grade;
  // Text in the world (names, damage numbers, quest marks) is drawn by a second camera without the grid, so it stays
  // readable; that camera follows the main one exactly.
  const scene = cam.scene, ui = scene.cameras.add(0, 0, cam.width, cam.height).setName("worldText");
  ui.transparent = true;
  const mainBit = cam.id, uiBit = ui.id;
  const copy = () => { ui.setZoom(cam.zoom); ui.setScroll(cam.scrollX, cam.scrollY); ui.setRoundPixels(cam.roundPixels); };
  cam.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, copy);
  scene.scale.on(Phaser.Scale.Events.RESIZE, (s: Phaser.Structs.Size) => ui.setSize(s.width, s.height));
  const pick = (o: any) => {
    const text = (o.type === "Text" || o.__worldText) && o.scrollFactorX !== 0;
    o.cameraFilter = text ? mainBit : uiBit; // bits set = cameras that skip the object
  };
  // Set once when an object joins the display list (checked at the next frame, once its creator has flagged it),
  // not on every object every frame
  let fresh: any[] = [];
  const list = scene.sys.displayList;
  scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, (o: any) => fresh.push(o));
  const sync = () => {
    fx.size = Math.max(1, Math.round(cam.zoom * ART_PX));
    copy();
    if (!fresh.length) return;
    const add = fresh; fresh = [];
    for (const o of add) if (o.displayList === list && !o.parentContainer) pick(o);
  };
  for (const o of scene.children.list) pick(o);
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, sync);
  return fx;
}
