import Phaser from 'phaser';
import { legible } from '../view.ts';

/** Power number on a soft red (enemy) or blue (yours) glow. */
export class Badge extends Phaser.GameObjects.Container {
  private label: Phaser.GameObjects.Text;
  constructor(s: Phaser.Scene, text: string, color: 'red' | 'blue') {
    super(s, 0, 0);
    this.label = s.add.text(0, -1, text, { fontFamily: '"Noto Sans"', fontSize: '38px', fontStyle: '800', color: '#ffffff', stroke: '#10131c', strokeThickness: 3 }).setOrigin(0.5);
    this.add([s.add.image(0, 0, `badge-${color}`).setScale(0.78, 0.72), this.label]);
    s.add.existing(this);
    this.setDepth(5000);
  }
  set(t: string) { this.label.setText(t); }
}

/** Name of a place or person on a small dark plate, with a mark when there is something new. */
export class Plate extends Phaser.GameObjects.Container {
  private sign: Phaser.GameObjects.Text;
  /** The plate without its "!", so it can fade alone. */
  readonly plate: Phaser.GameObjects.Container;
  constructor(s: Phaser.Scene, text: string, news: boolean) {
    super(s, 0, 0);
    const t = s.add.text(0, 0, text, { fontFamily: '"Noto Sans"', fontSize: '23px', fontStyle: '800', color: '#ffeec8' }).setOrigin(0.5);
    const w = t.width + 30, g = s.add.graphics().fillStyle(0x0c1320, 0.82).fillRoundedRect(-w / 2, -19, w, 38, 12).lineStyle(2, 0xc9954a, 0.9).strokeRoundedRect(-w / 2, -19, w, 38, 12);
    this.sign = s.add.text(0, -52, '!', { fontFamily: '"Noto Sans"', fontSize: '50px', fontStyle: '800', color: '#ffd34a', stroke: '#3a2208', strokeThickness: 8 }).setOrigin(0.5).setVisible(news);
    s.tweens.add({ targets: this.sign, y: -62, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.plate = s.add.container(0, 0, [g, t]);
    this.add([this.plate, this.sign]);
    s.add.existing(this);
    this.setDepth(4900).setScale(legible(s, 23));
  }
  mark(on: boolean) { this.sign.setVisible(on); }
}
