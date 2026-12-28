import Phaser from 'phaser';
import { CORE, loadStrips, makeAnims, play, pose } from './anims.ts';
import { Badge } from './badge.ts';
import { makeFxTextures } from './fx.ts';
import { speak } from './speech.ts';
import { Hero } from './hero.ts';
import { audio } from '../audio.ts';
import { ui } from '../ui/hud.ts';

const ADD = Phaser.BlendModes.ADD;
const DOOR = { x: 1640, y: 742 };

/** Opening scene: she laughs, leaves through the temple, and he gets up and follows. A tap skips it. */
export class Meadow extends Phaser.Scene {
  constructor() { super('meadow'); }
  preload() { loadStrips(this, ['hero_fall', 'hero_rise', 'woman_idle', 'woman_walk', 'woman_laugh', ...CORE]); }

  create() {
    if (!this.textures.exists('glow')) makeFxTextures(this);
    makeAnims(this);
    this.add.image(0, 0, 'meadow').setOrigin(0).setDepth(-10);
    this.build();
    const cam = this.cameras.main;
    // Close enough to read the scene, never so far that the edge of the painting shows
    const frame = () => { const { width: w, height: h } = this.scale; cam.setZoom(Math.max((1.4 * Math.min(h, 1080)) / 1080, h / 1500, w / 2400)); this.narrow = w / cam.zoom < 1000; if (this.narrow) cam.setZoom(cam.zoom * 1.13); };
    frame();
    cam.setBounds(0, 0, 2400, 1500).centerOn(this.narrow ? 1070 : 1150, this.narrow ? 880 : 830).fadeIn(600, 220, 240, 220);
    this.scale.on('resize', frame);
    this.events.once('shutdown', () => { this.scale.off('resize', frame); ui.skip(false); });
    ui.skip(true);
    audio.play('meadow');
    let left = false;
    const leave = () => {
      if (left) return;
      left = true;
      this.cameras.main.fadeOut(450, 160, 240, 255);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('realm', { map: 'gate' }));
    };
    this.time.delayedCall(700, () => this.input.once('pointerdown', leave));
    void this.act().then(leave);
  }

  /** A tall screen cannot show the hero and the temple at once, so the camera follows. */
  private narrow = false;
  private prop(key: string, x: number, y: number, scale = 1, flip = false) {
    return this.add.image(x, y, key).setOrigin(0.5, 0.92).setScale(scale).setFlipX(flip).setDepth(y);
  }

  private build() {
    const edge = (x: number) => 470 + (x - 1130) * 0.5;
    for (let x = 1500, i = 0; x < 2560; x += 122, i++) // cliff behind the temple, taller to the right
      for (let t = 0; t < Math.min(6, 2 + Math.floor(i * 0.8)); t++)
        this.prop(t % 2 ? 'rock_block' : 'rock_top', x, edge(x) + 40 - t * 122, 1.04, (i + t) % 3 === 0).setDepth(100 + i * 10 + t);
    this.prop('rock_pile', 1385, 640, 0.8); this.prop('bushes', 1320, 650, 0.8); this.prop('bushes2', 1950, 960, 1); this.prop('rock_pile', 2090, 1010, 1); this.prop('rock_ivy', 1890, 905, 1);
    this.prop('climber', 2010, 880, 1.1); this.prop('palm', 1440, 700, 0.9);
    // Light inside the doorway, behind the columns
    const [px, py] = [1625, 720];
    const inside = this.add.image(px + 5, py + 24, 'beam').setOrigin(0.5, 1).setScale(3.1, 1.9).setTint(0x1fa7c4).setDepth(700);
    this.add.image(px + 5, py - 180, 'glow').setScale(1.3, 2).setTint(0xaef4ff).setDepth(701);
    this.add.image(1660, 820, 'temple').setOrigin(0.5, 0.86).setScale(1.16).setDepth(720);
    const glow = this.add.image(px + 20, py - 120, 'glow').setScale(2, 2.4).setTint(0x4fe0ff).setBlendMode(ADD).setAlpha(0.5).setDepth(721);
    this.tweens.add({ targets: [glow, inside], alpha: '-=0.2', duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (let i = 0; i < 11; i++) { // vines along the near edge
      const t = i / 11, x = 1960 - t * 1000, y = 903 + t * 418;
      this.add.image(x, y - 18, `grapes${(i % 3) + 1}`).setOrigin(0.5, 0.12).setScale(i % 2 ? 0.95 : 1.15).setAngle(-22).setDepth(1200 + i);
    }
    this.add.particles(0, 0, 'dot', { x: { min: 0, max: 2400 }, y: { min: 300, max: 1500 }, speedX: { min: 10, max: 34 }, speedY: { min: -14, max: 8 }, lifespan: 6000, scale: { min: 0.1, max: 0.26 },
      alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.8 }, tint: 0xfffbd0, frequency: 130 }).setDepth(2000);
  }

  private wait(ms: number) { return new Promise<void>((r) => this.time.delayedCall(ms, () => r())); }
  private tween(cfg: Phaser.Types.Tweens.TweenBuilderConfig) { return new Promise<void>((r) => this.tweens.add({ ...cfg, onComplete: () => r() })); }

  private async act() {
    const he = this.add.sprite(1090, 950, 'hero_fall', 0).setScale(0.6).setDepth(950);
    pose(he, 'hero_fall', 1, 2);
    const she = this.add.sprite(1010, 830, 'woman_laugh', 0).setScale(0.48).setDepth(830);
    play(she, 'woman-laugh', 1);
    const hers = new Badge(this, '50', 'red'), his = new Badge(this, '3', 'blue');
    let lift = 118;
    let runner: Phaser.GameObjects.Sprite | Hero = he;
    const follow = () => { hers.setPosition(she.x, she.y - 236).setAlpha(she.alpha); his.setPosition(runner.x - (lift < 150 ? 30 : 0), runner.y - lift).setAlpha(runner.alpha); };
    this.events.on('postupdate', follow);
    this.time.addEvent({ delay: 620, repeat: 3, callback: () => { if (he.texture.key === 'hero_fall') pose(he, 'hero_fall', 1, he.frame.name === '2' ? 4 : 2); } });
    await this.wait(700);
    audio.talk(1.7);
    speak(this, 1016, 498, 'You were only ever\na stepping stone!', 1900);
    await this.wait(2100);
    play(she, 'woman-walk', 1);
    she.anims.timeScale = 1.35;
    if (this.narrow) this.cameras.main.pan(1500, 780, 1500, 'Sine.easeInOut');
    await this.tween({ targets: she, x: 1470, y: 880, duration: 1150 });
    she.setDepth(730);
    await this.tween({ targets: she, x: DOOR.x - 20, y: DOOR.y + 40, duration: 520 });
    await this.tween({ targets: she, alpha: 0, x: DOOR.x + 14, y: DOOR.y, duration: 320 });
    pose(he, 'hero_fall', 1, 6);
    if (this.narrow) this.cameras.main.pan(1100, 850, 500, 'Sine.easeInOut');
    await this.wait(350);
    play(he, 'hero-rise', 1);
    await this.tween({ targets: { v: lift }, v: 176, duration: 1140, onUpdate: (t: Phaser.Tweens.Tween) => { lift = t.getValue() ?? lift; } });
    audio.talk(0.8);
    speak(this, 1096, 690, 'I will make you pay for this.', 1300);
    await this.tween({ targets: he, x: he.x + 3, duration: 45, yoyo: true, repeat: 8 });
    await this.wait(500);
    const hero = new Hero(this, he.x, he.y).setScale(0.84).setDepth(951);
    he.destroy();
    runner = hero; lift = 200;
    hero.play('hero-walk', 1);
    this.cameras.main.pan(this.narrow ? 1540 : 1420, this.narrow ? 760 : 700, 1500, 'Sine.easeInOut');
    await this.tween({ targets: hero, x: 1480, y: 890, duration: 950 });
    hero.setDepth(731);
    await this.tween({ targets: hero, x: DOOR.x - 20, y: DOOR.y + 40, duration: 430 });
    await this.tween({ targets: hero, alpha: 0, x: DOOR.x + 14, y: DOOR.y, duration: 300 });
    this.events.off('postupdate', follow);
  }
}
