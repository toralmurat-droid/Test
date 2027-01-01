import Phaser from "phaser";
import { setBaseDepth } from "./iso";

/**
 * Smoother monster attacks and deaths, cosmetic only and with no new art (no graphics memory):
 *  - Attacks: most monster sheets have one wind-up and one strike pose. The body now eases back and leans away while
 *    it winds up, then lunges a few px toward its facing with a forward lean as the blow lands and settles back, so
 *    the two poses read as one motion. The offset is on screen only (iso.ts adds `__ox`/`__oy` after projecting),
 *    so positions, hit tests, depth and the server never see it.
 *  - Deaths: a monster used to vanish the frame it died. Now a copy of its last frame falls: blobs splat flat and
 *    spread, everything else topples over about its feet, then it darkens and fades. At most MAX_FALLS at once.
 */
const MAX_FALLS = 30;
/** Screen direction of each facing (iso sheets: "down" faces the viewer). */
const FACE: Record<string, [number, number]> = { down: [0, 0.7], up: [0, -0.7], right: [1, 0], left: [-1, 0] };

type MobSprite = Phaser.GameObjects.Sprite & { __ox?: number; __oy?: number };
interface Body { sprite: Phaser.GameObjects.Sprite; strikeUntil?: number; windAt?: number; leaning?: boolean; fell?: boolean }

export class MobMotion {
  private falls = 0;
  constructor(private scene: Phaser.Scene, private strikeMs: number) {}

  /** Wind-up ease-back and strike lunge for one monster this frame (after its frame, flip and position are set). */
  lunge(e: Body, p: any, now: number, dir: string) {
    const s = e.sprite as MobSprite;
    const striking = now < (e.strikeUntil ?? 0);
    if (p.dead || p.hidden || (!p.winding && !striking)) {
      e.windAt = undefined;
      if (e.leaning) { e.leaning = false; s.__ox = 0; s.__oy = 0; s.setAngle(0); }
      return;
    }
    let k: number; // -1 leaning back (wound up) .. +1 full lunge
    if (striking) {
      const u = 1 - (e.strikeUntil! - now) / this.strikeMs; // 0..1 through the strike
      k = u < 0.22 ? -1 + 2 * Math.sin((u / 0.22) * Math.PI / 2) : Math.cos(((u - 0.22) / 0.78) * Math.PI / 2); // snap out, settle back
      e.windAt = undefined;
    } else {
      e.windAt ??= now;
      const w = Math.min(1, (now - e.windAt) / 220);
      k = -(1 - (1 - w) * (1 - w)); // ease into the gathered pose
    }
    const [fx, fy] = FACE[dir] ?? FACE.down, reach = k > 0 ? 4 : 1.6;
    s.__ox = fx * reach * k; s.__oy = fy * reach * k;
    s.setAngle(fx * (k > 0 ? 6 : 3.5) * k); // lean into the blow, away while gathering (side facings)
    e.leaning = true;
  }

  /** The monster just died: its last frame falls and fades where it stood. */
  fall(e: Body, p: any) {
    const s = e.sprite as MobSprite;
    if (e.fell || !s.visible || s.alpha < 0.5 || this.falls >= MAX_FALLS || !s.texture || s.texture.key === "__DEFAULT") return;
    e.fell = true;
    this.falls++;
    const c = this.scene.add.sprite(s.x, s.y, s.texture.key, s.frame.name).setOrigin(s.originX, s.originY)
      .setScale(s.scaleX, s.scaleY).setFlipX(s.flipX).setTint(0xd8d0d0);
    setBaseDepth(c, s.y);
    const done = () => { c.destroy(); this.falls--; };
    const sx = s.scaleX, sy = s.scaleY;
    if (/blob|slime/.test(p.kind ?? "")) {
      // a blob bursts flat and spreads out, then seeps away
      this.scene.tweens.add({ targets: c, scaleY: sy * 0.22, scaleX: sx * 1.45, duration: 260, ease: "Quad.easeIn" });
      this.scene.tweens.add({ targets: c, alpha: 0, delay: 420, duration: 700, onComplete: done });
      return;
    }
    // everything else topples over about its feet, away from where it faced, with a small bounce as it lands
    const side = s.flipX ? 1 : -1;
    this.scene.tweens.add({ targets: c, angle: side * 84, duration: 360, ease: "Cubic.easeIn",
      onComplete: () => { c.setTint(0x9a9090); this.scene.tweens.add({ targets: c, angle: side * 78, duration: 90, yoyo: true, ease: "Sine.easeOut" }); } });
    this.scene.tweens.add({ targets: c, scaleY: sy * 0.9, duration: 360, ease: "Quad.easeIn" });
    this.scene.tweens.add({ targets: c, alpha: 0, delay: 900, duration: 650, onComplete: done });
  }
}
