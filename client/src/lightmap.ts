import Phaser from "phaser";
import { isoScreen } from "./iso";

/**
 * Night light map (cosmetic). The night used to be one flat blue MULTIPLY over the world, with additive glows on top:
 * a lamp only hazed the dark, it never showed the colours under it. Now the dark is a small screen-space texture
 * (a quarter of the canvas, scaled up smoothly): filled with the night tint each frame, with every visible glow
 * ("light" images with ADD blend: fires, lanterns, windows, gate torches, the hero's own light) painted into it as a
 * wider warm pool, then multiplied over the world. Ground, walls and people inside a pool keep their true, warm
 * colours and the dark stays dark around them, like the light radius of the genre's classics.
 *
 * Cost: nothing by day (hidden, no work). At night one fill plus one stamp per glow on screen into a ~480x270 target,
 * and one extra full-screen quad. Glows are read from the display list, so new light sources join by themselves.
 */
export class LightMap {
  private rt?: Phaser.GameObjects.RenderTexture;
  private hooked = false;
  /** Night strength 0..1 (the old tint's alpha): 0 hides the map. */
  amount = 0;
  private tint = 0x2a3870;
  /** Lights drawn last frame (for ?perf=1 style probes). */
  count = 0;
  /**
   * The glows themselves stay on top as a halo round each flame, at this share of their strength while the map does
   * the lighting (full strength they would wash the lit colours out to beige). Restored after the frame is drawn, so
   * their owners (and castShadows.ts, which reads them) keep their own alpha.
   */
  private static HALO = 0.35;
  private dimmed: { o: any; a: number }[] = [];

  constructor(private scene: Phaser.Scene, private res = 4, private depth = 27000) {}

  /** Set each frame from the day/night update. The first call hooks the render after the iso projection's own hook. */
  set(amount: number, tint = 0x2a3870) {
    this.amount = amount; this.tint = tint;
    if (this.hooked) return;
    this.hooked = true;
    const ev = this.scene.game.events, draw = () => this.draw(), back = () => this.restore();
    ev.on(Phaser.Core.Events.PRE_RENDER, draw);
    ev.on(Phaser.Core.Events.POST_RENDER, back);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { ev.off(Phaser.Core.Events.PRE_RENDER, draw); ev.off(Phaser.Core.Events.POST_RENDER, back); this.rt?.destroy(); this.rt = undefined; });
  }

  private draw() {
    const a = this.amount;
    if (a <= 0.01) { if (this.rt?.visible) this.rt.setVisible(false); this.count = 0; return; }
    const cam = this.scene.cameras.main, W = cam.width, H = cam.height, z = cam.zoom, R = this.res;
    const w = Math.ceil(W / R), h = Math.ceil(H / R);
    let rt = this.rt;
    if (!rt) {
      rt = this.rt = isoScreen(this.scene.add.renderTexture(0, 0, w, h)).setOrigin(0, 0).setScrollFactor(0)
        .setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(this.depth);
      rt.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    } else if (rt.width !== w || rt.height !== h) rt.resize(w, h);
    // scroll factor 0 is still zoomed about the view's middle: cover exactly the canvas
    rt.setVisible(true).setPosition(W / 2 - W / (2 * z), H / 2 - H / (2 * z)).setDisplaySize(W / z, H / z);
    // the night tint at strength a, as the colour the world is multiplied by
    const t = this.tint, mix = (c: number) => Math.round(255 - (255 - c) * a);
    rt.fill((mix(t >> 16 & 255) << 16) | (mix(t >> 8 & 255) << 8) | mix(t & 255), 1);
    rt.beginDraw();
    let n = 0;
    const list = this.scene.children.list as any[];
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.type !== "Image" || !o.visible || o.alpha < 0.02 || o.blendMode !== Phaser.BlendModes.ADD || o.texture?.key !== "light" || o.depth < 20000) continue;
      // o.x / o.y are already projected (the iso hook ran first): camera px, then map px
      const px = ((o.x - cam.scrollX - W / 2) * z + W / 2) / R, py = ((o.y - cam.scrollY - H / 2) * z + H / 2) / R;
      const s = o.scaleX * z / R * 1.35, r = 32 * s;
      if (px < -r || py < -r || px > w + r || py > h + r) continue;
      rt.stamp("light", undefined, px, py, { scale: s, tint: o.tintTopLeft, alpha: Math.min(0.9, o.alpha * 1.5), blendMode: Phaser.BlendModes.ADD, skipBatch: true });
      this.dimmed.push({ o, a: o.alpha });
      o.alpha *= LightMap.HALO;
      n++;
    }
    rt.endDraw();
    this.count = n;
  }

  private restore() {
    for (const d of this.dimmed) d.o.alpha = d.a;
    this.dimmed.length = 0;
  }
}
