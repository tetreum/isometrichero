import Phaser from 'phaser';
import rig from '../../content/hero-rig.json';
import { ARMOR_ART, GEAR, SWORD_ART } from '../../content/gear.ts';
import type { Slot } from '../../content/gear.ts';
import { STRIPS, animKey } from './anims.ts';
import type { Strip } from './anims.ts';

interface Point { head: number[]; near: number[]; far: number[]; belt: number[]; grip?: number[] }
type Img = Phaser.GameObjects.Image;
const FRAMES = rig as unknown as Record<string, Point[] | undefined>;
const DEG = Phaser.Math.RAD_TO_DEG;

export type Outfit = Partial<Record<Slot, string>>;

export function loadGear(s: Phaser.Scene) {
  for (const a of ARMOR_ART) for (const p of ['chest', 'pauldron', 'helmet']) s.load.image(`${a}-${p}`, `assets/gear/${a}-${p}.webp`);
  for (const a of SWORD_ART) s.load.image(`sword-${a}`, `assets/gear/sword-${a}.webp`);
}

/**
 * The hero as layers: weapon on the back, body, chest, far shoulder, weapon in hand, front (head and crossing arm),
 * near shoulder, helmet. Gear follows the pose points in content/hero-rig.json, so new armour needs no new animation.
 */
export class Hero extends Phaser.GameObjects.Container {
  readonly body2: Phaser.GameObjects.Sprite;
  outfit: Outfit = {};
  private rigBox: Phaser.GameObjects.Container;
  private back: Img; private chest: Img; private far: Img; private hand: Img; private front: Phaser.GameObjects.Sprite; private near: Img; private helm: Img;
  private strip: Strip = 'hero_walk';

  constructor(s: Phaser.Scene, x: number, y: number) {
    super(s, x, y);
    const img = (ox: number, oy: number, scale: number) => s.add.image(0, 0, '__DEFAULT').setOrigin(ox, oy).setScale(scale).setVisible(false);
    this.back = img(0.5, 160 / 190, 1); this.hand = img(0.5, 160 / 190, 1);
    this.chest = img(36 / 72, 14 / 94, 0.5);
    this.far = img(36 / 60, 50 / 74, 0.4); this.near = img(36 / 60, 50 / 74, 0.5);
    this.helm = img(66 / 112, 84 / 134, 0.5);
    this.body2 = s.add.sprite(0, 0, 'hero_walk', 0).setOrigin(0);
    this.front = s.add.sprite(0, 0, 'hero_walk_front', 0).setOrigin(0);
    this.rigBox = s.add.container(0, 0, [this.back, this.body2, this.chest, this.far, this.hand, this.front, this.near, this.helm]);
    this.add(this.rigBox);
    s.add.existing(this);
    this.body2.on(Phaser.Animations.Events.ANIMATION_UPDATE, () => this.sync());
    this.body2.on(Phaser.Animations.Events.ANIMATION_START, () => this.sync());
  }

  /** Puts on one piece; returns false if it is unknown. */
  wear(id: string) {
    const g = GEAR[id];
    if (!g) return false;
    this.outfit[g.slot] = id;
    this.sync();
    return true;
  }
  pose(strip: Strip, dir: number, frame: number) {
    this.body2.anims.stop();
    this.body2.setTexture(strip, frame);
    this.turn(strip, dir);
  }
  play(key: string, dir: number) {
    this.body2.play(key, true);
    this.turn(animKey(key), dir);
  }
  tintAll(color: number, mode: number) { for (const i of this.parts()) i.setTint(color).setTintMode(mode); }
  clearTints() { for (const i of this.parts()) i.clearTint().setTintMode(Phaser.TintModes.MULTIPLY); }

  private parts() { return [this.back, this.body2, this.chest, this.far, this.hand, this.front, this.near, this.helm]; }
  private turn(strip: Strip, dir: number) {
    this.strip = strip;
    this.rigBox.setScale(dir * STRIPS[strip].face, 1);
    this.sync();
  }
  private sync() {
    const m = STRIPS[this.strip], frame = Number(this.body2.frame.name), p = FRAMES[this.strip]?.[frame];
    const dx = -m.cx, dy = -m.feet;
    this.body2.setPosition(dx, dy);
    for (const i of [this.back, this.chest, this.far, this.hand, this.front, this.near, this.helm]) i.setVisible(false);
    if (!p) return;
    this.front.setTexture(`${this.strip}_front`, frame).setPosition(dx, dy).setVisible(true);
    const art = (slot: Slot) => { const id = this.outfit[slot]; return id ? GEAR[id].art : null; };
    const [nx, ny] = p.near, [fx, fy] = p.far, mx = (nx + fx) / 2, my = (ny + fy) / 2;
    const lean = -Math.atan2(p.belt[0] - mx, p.belt[1] - my) * DEG;
    const body = art('body'), head = art('head'), weapon = art('weapon');
    if (body) {
      this.chest.setTexture(`${body}-chest`).setPosition(mx + dx, my + dy).setAngle(lean).setScale(0.5, (0.5 * Math.hypot(p.belt[0] - mx, p.belt[1] - my)) / 45).setVisible(true);
      this.far.setTexture(`${body}-pauldron`).setPosition(fx + dx, fy + dy).setAngle(lean).setVisible(true);
      this.near.setTexture(`${body}-pauldron`).setPosition(nx + dx, ny + dy).setAngle(lean).setVisible(true);
    }
    if (head) this.helm.setTexture(`${head}-helmet`).setPosition(p.head[0] + dx, p.head[1] + dy).setAngle(p.head[2]).setVisible(true);
    if (weapon) {
      if (p.grip) {
        const [x, y, tx, ty] = p.grip;
        this.hand.setTexture(`sword-${weapon}`).setPosition(x + dx, y + dy).setAngle(Math.atan2(tx - x, y - ty) * DEG).setVisible(true);
      } else if (this.strip === 'hero_walk') this.back.setTexture(`sword-${weapon}`).setPosition(mx - 22 + dx, my - 14 + dy).setAngle(-145).setVisible(true);
    }
  }
}
