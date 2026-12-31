import type Phaser from "phaser";

/** While a thumb drags a skill button: a dotted line from the hero and a ring where the skill will go. */
export class AimGuide {
  private dots: Phaser.GameObjects.Graphics[] = [];
  constructor(private scene: Phaser.Scene) {}

  /** `r`: size of the ring (px, world). The parts are single objects, so the iso view places each like any other. */
  show(from: { x: number; y: number }, to: { x: number; y: number }, r: number) {
    const N = 7;
    if (!this.dots.length) for (let i = 0; i < N; i++) {
      const g = this.scene.add.graphics();
      if (i < N - 1) g.fillStyle(0xffe2a0, 0.8).fillEllipse(0, 0, 5, 3);
      this.dots.push(g);
    }
    this.dots.forEach((g, i) => {
      const y = from.y + (to.y - from.y) * (i + 1) / N;
      g.setPosition(from.x + (to.x - from.x) * (i + 1) / N, y).setDepth(y - 30).setVisible(true); // on the ground, under feet
    });
    const ring = this.dots[N - 1];
    ring.clear().lineStyle(2, 0x1a120b, 0.7).strokeEllipse(0, 1, r * 2.8, r * 1.4).lineStyle(2, 0xf2c14e, 0.95).strokeEllipse(0, 0, r * 2.8, r * 1.4);
  }
  hide() { for (const g of this.dots) g.setVisible(false); }
}
