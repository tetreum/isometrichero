import Phaser from 'phaser';
import { GEAR } from '../../content/gear.ts';
import { RAIDS, raidReward } from '../../content/maps/raids.ts';
import { FINALE, talkFor } from '../../content/story.ts';
import type { Line } from '../../content/story.ts';
import { audio } from '../audio.ts';
import type { Music } from '../audio.ts';
import { speedOf } from '../core/economy.ts';
import { TILE, boundsOf, depthOf, iso } from '../core/iso.ts';
import { findPath, format, gateOpen, holds, judge, present, resolve, stageOf, route, stages, stepsOf, stopShort, valueNow } from '../core/rules.ts';
import type { State } from '../core/rules.ts';
import type { Cell, Decor, Entity, MapDef, Solid } from '../core/types.ts';
import { G } from '../game.ts';
import { loadStrips, makeAnims, stripsFor, play, pose, variantOf } from './anims.ts';
import { Badge, Plate } from './badge.ts';
import { dress } from './dress.ts';
import { Fx, makeFxTextures } from './fx.ts';
import { dressGate } from './gate-decor.ts';
import { solidsOf } from './solids.ts';
import { Hero } from './hero.ts';
import { speak } from './speech.ts';
import { ui } from '../ui/hud.ts';
import { KIND } from '../core/sizes.ts';
import { unit } from '../view.ts';

const ADD = Phaser.BlendModes.ADD;
const HERO_SCALE = 0.8;

let level: MapDef;

function heightAt(x: number, y: number): number | null {
  const inside = (r: { x: number; y: number; w: number; h: number }) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  for (const t of level.stairs) if (inside(t)) return t.fromZ + ((t.toZ - t.fromZ) * (x - t.x)) / t.w;
  return level.floors.find(inside)?.z ?? null;
}
/** The Kraken's arms stand in the sea beside the land. */
const SEA = -150;
const at = (c: Cell) => iso(c.x, c.y, heightAt(c.x, c.y) ?? (level.id === 'world' ? SEA : 0));

const isBig = (e: Entity) => ['brute', 'reaper', 'skull', 'tentacle'].includes(e.kind!);

interface View { e: Entity; root: Phaser.GameObjects.Container; sprite: Phaser.GameObjects.Sprite; badge: Badge | Plate; zone: Phaser.GameObjects.Zone; top: number; hush?: Phaser.GameObjects.GameObject[]; /** Height the number is held at under the status bar. */ held?: number }
export interface Visit { map: string; at?: Cell | null }

/** Plays any map: dungeons, the open world and raid halls. */
export class Realm extends Phaser.Scene {
  st!: State;
  views = new Map<string, View>();
  private gates = new Map<string, Phaser.GameObjects.Image[]>();
  hero!: Hero;
  private shadow!: Phaser.GameObjects.Image;
  private badge!: Badge;
  private focus!: Phaser.GameObjects.Zone;
  private fx!: Fx;
  private dir = 1;
  busy = true;
  touring = false;
  /** A panel or a talk is open. */
  modal = false;
  private tracks: Phaser.GameObjects.Image | null = null;
  private arrow!: Phaser.GameObjects.Container;
  private leaving = false;
  private saveAt = 0;
  private queued: (() => void) | null = null;
  /** Stops the walk under way, so the next tap can take over. */
  private halt: (() => void) | null = null;
  private solids: Solid[] = [];
  private trail: Phaser.GameObjects.Image[] = [];

  constructor() { super('realm'); }

  init(v: Visit) {
    level = G.map(v.map);
    this.st = G.play;
    if (!G.run) {
      G.save.map = v.map;
      const at = v.at ?? level.start;
      // A saved spot can be off the map after an update; fall back to the door
      this.st.pos = heightAt(at.x, at.y) === null ? { ...level.start } : { ...at };
    }
  }
  preload() {
    const { width: w, height: h } = this.scale, wait = this.add.text(w / 2, h / 2, level.name, { fontFamily: '"Noto Sans"', fontStyle: '800', fontSize: `${Math.min(46, w / 16)}px`, color: '#f0c274' }).setOrigin(0.5);
    loadStrips(this, stripsFor(level));
    this.load.image(`${level.id}:all`, `assets/maps/${level.id}/overview.webp`);
    const p = at(this.st.pos);
    for (const k of this.tilesNear(p.x + 130, p.y - 60, 0)) this.load.image(k, this.tileUrl(k));
    this.load.once('complete', () => wait.destroy());
  }
  // ---------- ground ----------
  // Tiles come and go with the camera: a whole map would take up to 130 MB of graphics memory.
  private tiles = new Map<string, Phaser.GameObjects.Image | null>();
  private tileUrl(k: string) { const [id, xy] = k.split(':'); return `assets/maps/${id}/${xy}.webp`; }
  /** Keys of the tiles that a view centred here shows, widened by `more`. */
  private tilesNear(cx: number, cy: number, more: number) {
    const b = boundsOf(level), hw = this.scale.width / 2, hh = this.scale.height / 2;
    // The camera stops at the edge of the map
    const x = Phaser.Math.Clamp(cx, b.x + hw, Math.max(b.x + hw, b.x + b.w - hw)) - b.x, y = Phaser.Math.Clamp(cy, b.y + hh, Math.max(b.y + hh, b.y + b.h - hh)) - b.y, out: string[] = [];
    for (let i = Math.max(0, Math.floor((x - hw - more) / TILE)); i * TILE < Math.min(b.w, x + hw + more); i++)
      for (let j = Math.max(0, Math.floor((y - hh - more) / TILE)); j * TILE < Math.min(b.h, y + hh + more); j++) out.push(`${level.id}:${i}_${j}`);
    return out;
  }
  private lay(k: string) {
    const b = boundsOf(level), [x, y] = k.split(':')[1].split('_').map(Number);
    this.tiles.set(k, this.add.image(b.x + x * TILE, b.y + y * TILE, k).setOrigin(0).setDisplaySize(TILE + 1, TILE + 1).setDepth(-1000));
  }
  private ground() {
    const v = this.cameras.main.worldView, cx = v.centerX, cy = v.centerY, keep = new Set(this.tilesNear(cx, cy, 1100));
    for (const [k, i] of this.tiles) if (i && !keep.has(k)) { i.destroy(); this.textures.remove(k); this.tiles.delete(k); }
    const need = this.tilesNear(cx, cy, 420).filter((k) => !this.tiles.has(k));
    for (const k of need) { this.tiles.set(k, null); this.load.image(k, this.tileUrl(k)); this.load.once(`filecomplete-image-${k}`, () => this.lay(k)); }
    if (need.length && !this.load.isLoading()) this.load.start();
  }

  create() {
    // Scene restarts reuse this object, so everything is reset here.
    this.views.clear(); this.gates.clear();
    this.dir = 1; this.busy = true; this.queued = null; this.halt = null; this.solids = solidsOf(level); this.trail = []; this.modal = false; this.leaving = false; this.touring = false; this.tracks = null;
    if (!this.textures.exists('glow')) makeFxTextures(this);
    makeAnims(this);
    this.fx = new Fx(this);
    const b = boundsOf(level);
    this.tiles.clear();
    this.add.image(b.x, b.y, `${level.id}:all`).setOrigin(0).setScale(8).setDepth(-1001);
    for (const k of this.textures.getTextureKeys()) if (k.startsWith(`${level.id}:`) && !k.endsWith(':all')) this.lay(k);
    this.pan = { x: 0, y: 0 }; this.drag = null;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.drag = { x: p.x, y: p.y, far: false }; }).on('pointermove', (p: Phaser.Input.Pointer) => this.pull(p));
    this.add.zone(b.x, b.y, b.w, b.h).setOrigin(0).setDepth(-999).setInteractive().on('pointerup', (p: Phaser.Input.Pointer) => { if (this.tapped(p)) this.tapGround(p); });
    if (level.id === 'gate') dressGate(this);
    for (const d of [...level.decor, ...(level.id === 'gate' ? [] : dress(level))]) this.place(d);
    this.weather();
    for (const e of level.entities) if (present(e, this.st.gone)) this.spawn(e);
    this.spread();
    this.spawnGates();
    this.spawnHero();
    this.arrow = this.add.container(0, 0, [this.add.image(0, 0, 'arrow')]).setDepth(5500).setVisible(false);
    ui.mount(this, level);
    const swap = (id: string) => { G.save.outfit[GEAR[id].slot] = id; G.refresh(); this.hero.wear(id); if (!this.busy) this.stand(); G.commit(); this.game.events.emit('gear'); };
    const modal = (on: boolean) => { this.modal = on; };
    const go = (v: Visit) => this.leave(v);
    const grown = () => { this.grow(1.2, 0xffe28a); };
    this.game.events.on('wear', swap).on('modal', modal).on('travel', go).on('grown', grown);
    this.events.once('shutdown', () => {
      this.game.events.off('wear', swap).off('modal', modal).off('travel', go).off('grown', grown);
      ui.unmount();
      // Only the map being played stays in memory
      for (const k of this.textures.getTextureKeys()) if (/:(\d+_\d+|all)$/.test(k)) this.textures.remove(k);
    });
    const cam = this.cameras.main;
    cam.setBounds(b.x, b.y, b.w, b.h).fadeIn(500, 8, 12, 20);
    audio.play(level.theme as Music);
    void this.arriveOn();
  }

  /** First steps on a map: its tour the first time, then control. */
  private async arriveOn() {
    if (G.run) { this.begin(); this.say('Beat the hall. Relics that double are worth most late.'); return; }
    if (level.id === 'world' && !this.st.gone.has('in-world')) this.st.gone.add('in-world');
    const first = !G.save.seen.includes(level.id);
    if (first) G.save.seen.push(level.id);
    if (first && level.id === 'gate') await this.tour();
    else if (first && level.tour) await this.look();
    else this.begin();
    this.settle();
  }
  /** The camera sits a little ahead of the hero where there is room for it. */
  private get ahead() { return ui.side ? 0 : Math.max(0, Math.min(130, (this.scale.width - 1000) * 0.3)); }
  /** Dragging looks around; walking brings the view back. */
  private pan = { x: 0, y: 0 };
  private drag: { x: number; y: number; far: boolean } | null = null;
  /** A press that began and ended on the world, without dragging. Phaser also reports presses on the buttons above it. */
  private tapped(p: Phaser.Input.Pointer) { const c = this.game.canvas; return !this.drag?.far && p.downElement === c && p.upElement === c; }
  private pull(p: Phaser.Input.Pointer) {
    const d = this.drag;
    if (!d || !p.isDown || this.touring || this.modal || this.leaving) return;
    if (!d.far && Math.hypot(p.x - d.x, p.y - d.y) < 9 * unit(this)) return;
    if (!d.far) { d.far = true; d.x = p.x; d.y = p.y; }
    this.pan.x -= p.x - d.x; this.pan.y -= p.y - d.y; d.x = p.x; d.y = p.y;
  }
  private follow() {
    if (this.touring) return;
    const b = boundsOf(level), hw = this.scale.width / 2, hh = this.scale.height / 2, x = this.hero.x + this.ahead, y = this.hero.y - 60, held = Boolean(this.drag?.far && this.input.activePointer.isDown);
    if (this.busy && !held) { this.pan.x *= 0.9; this.pan.y *= 0.9; }
    const fx = Phaser.Math.Clamp(x + this.pan.x, b.x + hw, Math.max(b.x + hw, b.x + b.w - hw)), fy = Phaser.Math.Clamp(y + this.pan.y, b.y + hh, Math.max(b.y + hh, b.y + b.h - hh));
    if (held) { this.pan.x = fx - x; this.pan.y = fy - y; }
    this.focus.setPosition(fx, fy);
    this.cameras.main.setLerp(held ? 0.6 : 0.07);
  }
  private begin() {
    this.touring = false;
    this.focus.setPosition(this.hero.x + this.ahead, this.hero.y - 60);
    this.cameras.main.startFollow(this.focus, false, 0.07, 0.07).centerOn(this.focus.x, this.focus.y);
    this.busy = false;
  }
  /** Visits the places in `level.tour`, then comes back. A tap ends it. */
  private async look() {
    this.touring = true;
    let cut = () => {}, skip = false;
    const tapped = new Promise<void>((r) => { cut = r; });
    this.input.once('pointerdown', () => { skip = true; cut(); });
    const cam = this.cameras.main, home = { x: this.hero.x + this.ahead, y: this.hero.y - 60 };
    this.focus.setPosition(home.x, home.y);
    cam.startFollow(this.focus, false, 1, 1);
    let ghost: Phaser.GameObjects.Sprite | null = null;
    if (level.id === 'world') { const w = at({ x: 32, y: 7 }); ghost = this.add.sprite(w.x, w.y, 'woman_walk', 0).setScale(0.46).setDepth(depthOf(32, 7)); play(ghost, 'woman-idle', 1); }
    for (const t of level.tour!) {
      const p = at(t);
      if (!skip) await Promise.race([this.tween({ targets: this.focus, x: p.x, y: p.y - 90, duration: 1500, ease: 'Sine.easeInOut' }), tapped]);
      if (!skip && t.say) speak(this, p.x + (level.id === 'world' ? -20 : 0), p.y - 300, t.say, 1700);
      if (!skip && ghost && t.say) { const g = ghost, e = at({ x: 36.6, y: 7 }); void this.wait(700).then(() => { play(g, 'woman-walk', 1); void this.tween({ targets: g, x: e.x, y: e.y, duration: 1500 }).then(() => this.tween({ targets: g, alpha: 0, duration: 300 })); }); }
      if (!skip) await Promise.race([this.wait(t.say ? 2300 : 900), tapped]);
    }
    this.tweens.killTweensOf(this.focus);
    if (ghost) { this.tweens.killTweensOf(ghost); ghost.destroy(); }
    await this.tween({ targets: this.focus, x: home.x, y: home.y, duration: skip ? 400 : 1500, ease: 'Sine.easeInOut' });
    this.begin();
  }

  update(time: number, delta: number) {
    const p = this.hero;
    this.badge.setPosition(p.x, p.y - 196);
    this.shadow.setPosition(p.x, this.shadow.getData('lock') ?? p.y - 2);
    this.follow();
    this.ground();
    this.drift();
    G.save.played += Math.min(delta, 250);
    if (time > this.saveAt) { this.saveAt = time + 5000; G.collect(); if (!this.leaving) G.commit(); this.game.events.emit('favor'); }
    if (G.run) this.clock(delta);
    // The number of someone tall stays below the status bar while the body is in view
    const w = this.cameras.main.worldView, k = unit(this), ceil = w.y + ui.head * k + 34;
    for (const v of this.views.values()) if (v.badge instanceof Badge && v.badge.active && !this.tweens.isTweening(v.badge)) {
      const home = v.root.y - v.top - 18, y = home < ceil && v.root.y > ceil + 60 && v.top > 180 ? Math.min(ceil, home + v.top * 0.45) : home;
      if (v.held !== y) { if (v.held !== undefined || y !== home) v.badge.y = y; v.held = y; }
    }
    // Name plates give way to the hero's number and to talk
    for (const v of this.views.values()) if (v.badge instanceof Plate && v.badge.active) {
      const line = (v.badge.y - w.y) / w.height, covered = (ui.bannerOn && Math.abs(v.badge.x - w.centerX) < 420 && (w.height > w.width ? line > 0.1 && line < 0.32 : line < 0.4 || line > 0.6)) || Math.abs(v.badge.x - this.badge.x) < 175 && Math.abs(v.badge.y - this.badge.y) < 44 || (Math.abs(v.badge.x - p.x) < 120 && v.badge.y > p.y - 170 && v.badge.y < p.y);
      v.badge.plate.setAlpha(Phaser.Math.Linear(v.badge.plate.alpha, covered ? 0 : 1, 0.15));
    }
    this.point(time);
  }
  /** Raid extras: the hourglass, and veiled numbers that show up close. */
  private clock(delta: number) {
    const run = G.run!;
    if (run.endsAt !== null && !this.touring && !this.modal && !this.leaving) {
      run.endsAt -= delta;
      this.game.events.emit('clock', Math.max(0, run.endsAt));
      if (run.endsAt <= 0 && !this.busy) { this.leaving = true; this.modal = true; this.game.events.emit('raid-over', { stars: 0, favor: raidReward(run.tier, 0, run.mods, G.save.perks.includes('echo')), text: 'The sand ran out' }); }
    }
    if (run.mods.includes('veil')) for (const v of this.views.values()) if (v.e.type === 'enemy' && v.badge.active && !this.st.gone.has(v.e.id)) {
      const near = Math.hypot(v.e.x - this.st.pos.x, v.e.y - this.st.pos.y) < 4.2;
      (v.badge as Badge).set(near ? format(valueNow(v.e, this.st.gone)) : '?');
    }
  }
  /** Arrow over the current goal, or at the screen edge when it is out of view. */
  private point(time: number) {
    const g = G.run ? null : G.goal(), a = this.arrow;
    let t: Cell | null = null;
    if (g?.step?.at) {
      const [map, id] = g.step.at;
      const ids = g.step.done.split('&').filter((f) => !this.st.gone.has(f));
      if (map === level.id) t = level.entities.find((e) => ids.includes(e.id) && this.views.has(e.id)) ?? level.entities.find((e) => e.id === id && this.views.has(e.id)) ?? null;
      else t = level.entities.find((e) => e.type === 'door' && e.to === (level.id === 'world' ? map : 'world')) ?? null;
    }
    if (!t || this.touring || this.modal || !this.views.has((t as Entity).id)) { a.setVisible(false); return; }
    const v = this.views.get((t as Entity).id)!, w = this.cameras.main.worldView, x = v.root.x, y = v.root.y - v.top - 78, k = unit(this), m = 44 * k, side = ui.side * k, foot = ui.foot * k + 30;
    const cx = Phaser.Math.Clamp(x, w.x + m + side, w.right - m), cy = Phaser.Math.Clamp(y, w.y + ui.head * k + 40, w.bottom - foot), off = cx !== x || cy !== y;
    a.setVisible(true).setPosition(cx, cy + Math.sin(time / 180) * 6).setRotation(off ? Math.atan2(y - cy, x - cx) - Math.PI / 2 : 0).setScale((off ? 1.25 : 0.85) * Math.max(1, Math.min(1.4, k * 0.7)));
  }

  // ---------- building the room ----------

  /** One entry of a map's prop list. Its foot is the middle of the painted base, worked out from the picture's shape. */
  private place(d: Decor) {
    const f = this.textures.getFrame(d.key), scale = d.scale ?? 1, i = this.prop(d.key, d.x, d.y, { z: d.z, scale, flip: d.flip, oy: d.oy ?? 1 - Math.min(f.width * 0.25, f.height * 0.35) / f.height });
    if (d.key === 'sails') { i.setOrigin(0.5).setPosition(i.x + 26, i.y - 268); this.tracks = i; if (G.has('mill-done')) this.turn(); }
    if (d.glow) this.light(i, d.glow, d.key.startsWith('fire') ? 0.62 : /fire|brazier|tripod|bowl|lamp|obelisk|hang|candle/.test(d.key) ? 0.8 : 0.5);
    return i;
  }
  private turn() { if (this.tracks) this.tweens.add({ targets: this.tracks, angle: 360, duration: 9000, repeat: -1 }); }
  private light(i: Phaser.GameObjects.Image, color: number, up: number) {
    const g = this.add.image(i.x, i.y - i.displayHeight * i.originY * up, 'glow').setTint(color).setBlendMode(ADD).setDepth(i.depth + 1).setScale(1.3).setAlpha(level.theme === 'world' ? 0.24 : 0.42);
    this.tweens.add({ targets: g, alpha: '*=0.6', scale: 1.1, duration: Phaser.Math.Between(300, 520), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  /** Motes in the air. They hang in the world, so the camera moves past them. */
  private motes!: Phaser.GameObjects.Particles.ParticleEmitter;
  private weather() {
    const color = { marble: 0x8fe8ff, ash: 0xff8a4a, gothic: 0xff7a3a, jade: 0x9ffff0, world: 0xfffbd0 }[level.theme];
    const view = this.cameras.main.worldView;
    this.motes = this.add.particles(0, 0, 'dot', {
      x: { onEmit: () => view.x + Math.random() * view.width }, y: { onEmit: () => view.y + Math.random() * view.height }, speedX: { min: -14, max: level.theme === 'world' ? 40 : 14 }, speedY: { min: level.theme === 'ash' ? -60 : -26, max: -6 }, lifespan: 6000,
      scale: { min: 0.08, max: 0.22 }, alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.5 }, tint: color, blendMode: 'ADD', frequency: 160,
    }).setDepth(6000);
  }
  /** Motes left behind come back on the other side, just out of sight, so the air is never empty. */
  private drift() {
    const v = this.cameras.main.worldView, m = 80, w = v.width + 2 * m, h = v.height + 2 * m;
    this.motes.forEachAlive((q) => { q.x = v.x - m + Phaser.Math.Wrap(q.x - v.x + m, 0, w); q.y = v.y - m + Phaser.Math.Wrap(q.y - v.y + m, 0, h); }, this);
  }

  prop(key: string, x: number, y: number, o: { z?: number; scale?: number; flip?: boolean; oy?: number; depth?: number; tint?: number } = {}) {
    const p = iso(x, y, o.z ?? heightAt(x, y) ?? 0);
    const i = this.add.image(p.x, p.y, key).setOrigin(0.5, o.oy ?? 0.92).setScale(o.scale ?? 1).setFlipX(!!o.flip).setDepth(o.depth ?? depthOf(x, y));
    if (o.tint) i.setTint(o.tint);
    return i;
  }

  fire(x: number, y: number, blue = true, scale = 1, z?: number) {
    const i = this.prop(blue ? 'fire_blue' : 'fire_orange', x, y, { scale, z });
    const color = blue ? 0x27d8ff : 0xff8a2a;
    const top = i.y - i.displayHeight * 0.62;
    const g = this.add.image(i.x, top, 'glow').setTint(color).setBlendMode(ADD).setDepth(i.depth + 1).setScale(1.5 * scale).setAlpha(0.42);
    this.tweens.add({ targets: g, alpha: 0.25, scale: 1.25 * scale, duration: Phaser.Math.Between(260, 420), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.particles(i.x, top + 12, 'dot', {
      x: { min: -26 * scale, max: 26 * scale }, speedY: { min: -150, max: -60 }, speedX: { min: -14, max: 14 }, lifespan: { min: 500, max: 1000 },
      scale: { start: 0.8 * scale, end: 0 }, alpha: { start: 0.7, end: 0 }, tint: [color, 0xffffff], blendMode: 'ADD', frequency: 70,
    }).setDepth(i.depth + 1);
  }

  portal(x: number, y: number, key: string, color: number) {
    const p = iso(x, y), d = depthOf(x, y);
    const light = this.add.image(p.x, p.y, key).setOrigin(0.5, 0.92).setScale(2.05).setDepth(d - 2);
    const g = this.add.image(p.x, p.y - 270, 'glow').setTint(color).setBlendMode(ADD).setScale(3.8, 4.5).setAlpha(0.4).setDepth(d - 1);
    this.tweens.add({ targets: g, alpha: 0.24, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: light, alpha: 0.86, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.prop('arch', x, y, { scale: 2.05 });
  }

  private spawn(e: Entity) {
    const p = at(e), depth = depthOf(e.x, e.y);
    const root = this.add.container(p.x, p.y).setDepth(depth);
    let sprite: Phaser.GameObjects.Sprite, w: number, h: number, top: number, badge: Badge | Plate, hush: Phaser.GameObjects.GameObject[] | undefined;
    const base = (tint: number, size = 1) => {
      const ring = this.add.image(0, 0, 'ring').setTint(tint).setBlendMode(ADD).setScale(0.62 * size), beam = this.add.image(0, 14, 'beam').setOrigin(0.5, 1).setTint(tint).setBlendMode(ADD).setScale(size, 0.62 * size).setAlpha(0.42);
      this.tweens.add({ targets: ring, scale: 0.7 * size, alpha: 0.6, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return [beam, ring];
    };
    const still = (key: string) => this.add.sprite(0, 0, key);
    if (e.type === 'enemy') {
      const k = KIND[e.kind!], s = k.scale * (e.scale ?? 1);
      w = k.w * (e.scale ?? 1); h = k.h * (e.scale ?? 1); top = h;
      if (e.kind !== 'tentacle') root.add(this.add.image(0, 2, 'glow').setTint(0x000000).setAlpha(0.6).setScale((w / 256) * 1.15, (w / 256) * 0.5));
      sprite = e.kind === 'tentacle' ? still(e.art!) : still('bones');
      sprite.setScale(s);
      root.add(sprite);
      if (e.kind === 'bones') { pose(sprite, 'bones', -1, 0); this.tweens.add({ targets: sprite, scaleY: s * 1.03, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }
      else if (e.kind === 'tentacle') { sprite.setOrigin(0.5, 0.93); w = Math.min(330, sprite.displayWidth); h = top = sprite.displayHeight * 0.92; this.sway(sprite, s); }
      else play(sprite, this.idleOf(e), this.dirOf(e));
      if (sprite.anims.currentAnim) sprite.anims.setProgress(Math.random());
      badge = new Badge(this, format(valueNow(e, this.st.gone)), 'red');
    } else if (e.type === 'item') {
      if (e.art === 'prisoner') {
        w = 150; h = 230; top = 228;
        sprite = this.add.sprite(0, 0, 'prisoner_bound', 0).setScale(0.47);
        play(sprite, 'prisoner-bound', 1);
        root.add(sprite);
      } else {
        const s = { sword_stone: 1, c_orb: 0.9, treasure: 0.75, gold1: 0.75, gold2: 0.8, j_heart: 0.85, g_shield: 0.9, g_basin: 0.95 }[e.art!] ?? 0.95;
        const floats = ['armor', 'blades', 'c_orb', 'g_shield'].includes(e.art!), [beam, ring] = base(0xcff4ff);
        beam.setTint(0x7fdcff);
        sprite = this.add.sprite(0, floats ? -34 : 22, e.art!).setOrigin(0.5, 1).setScale(s);
        if (floats) this.tweens.add({ targets: sprite, y: -46, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        root.add([beam, ring, sprite]);
        if (e.epic) { ring.setVisible(false); beam.setScale(1.6, 1.1).setTint(0x8fa8ff); sprite.y = 34; }
        w = 140; h = e.epic ? 270 : 150; top = sprite.displayHeight + (floats ? 60 : -8);
      }
      badge = new Badge(this, e.tag ?? (e.times ? `×${e.times}` : `+${format(e.value!)}`), 'blue');
    } else if (e.type === 'npc') {
      const s = { oracle: 0.47, prisoner_free: 0.47 }[e.art!] ?? 0.84;
      root.add(this.add.image(0, 2, 'glow').setTint(0x000000).setAlpha(0.5).setScale(0.6, 0.26));
      if (s < 0.6) { sprite = still(e.art!).setScale(s); play(sprite, e.art === 'oracle' ? 'oracle-idle' : 'prisoner-free', 1); }
      else { sprite = still(e.art!).setScale(s).setOrigin(164 / 336, 266 / 310); this.tweens.add({ targets: sprite, scaleY: s * 1.02, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }
      root.add(sprite);
      w = 140; h = 210; top = s < 0.6 ? 222 : 186;
      badge = new Plate(this, e.label!, this.news(e));
    } else {
      const open = holds(e.needs, this.st.gone);
      const parts = base(e.type === 'shrine' ? 0x7fe0ff : e.type === 'raids' ? 0xc48aff : open ? 0x8fe8ff : 0xff5a4a, e.type === 'door' ? 1.25 : 1.1);
      sprite = still(e.art && e.art !== 'mouth' ? e.art : '__DEFAULT').setOrigin(0.5, 0.9);
      if (!e.art || e.art === 'mouth') sprite.setVisible(false);
      root.add([...parts, sprite]);
      hush = parts;
      if (e.type === 'shrine') { const on = this.st.gone.has(e.id); for (const q of parts) (q as Phaser.GameObjects.Image).setVisible(on); sprite.setTint(on ? 0xffffff : 0x8a93a8); }
      w = e.type === 'door' ? 210 : 150; h = e.type === 'door' ? 230 : 230; top = sprite.visible ? sprite.displayHeight * 0.92 : e.id === 'gate-out' ? 330 : e.art === 'mouth' ? 70 : 190;
      badge = new Plate(this, e.label!, false);
    }
    badge.setPosition(p.x, p.y - top - 18);
    const zone = this.add.zone(p.x, p.y - h / 2 + 14, w, h).setDepth(depth + 1).setInteractive({ useHandCursor: true });
    const v: View = { e, root, sprite, badge, zone, top, hush };
    zone.on('pointerup', (q: Phaser.Input.Pointer) => { if (this.tapped(q)) this.tap(this.closest(q, v)); });
    zone.on('pointerover', (q: Phaser.Input.Pointer) => !q.wasTouch && sprite.setTint(0x2e260a).setTintMode(Phaser.TintModes.ADD));
    zone.on('pointerout', () => this.unhover(v));
    this.views.set(e.id, v);
    return v;
  }
  /** Of everything under the pointer, the one whose middle or number is nearest, so small things behind big ones can still be tapped. */
  private closest(q: Phaser.Input.Pointer, hit: View) {
    const far = (v: View) => Math.min(Math.hypot((v.zone.x - q.worldX) / v.zone.width, (v.zone.y - q.worldY) / v.zone.height), Math.hypot((v.badge.x - q.worldX) / 160, (v.badge.y - q.worldY) / 110));
    return [...this.views.values()].filter((v) => v.zone.active && v.zone.input?.enabled && v.zone.getBounds().contains(q.worldX, q.worldY)).sort((a, b) => far(a) - far(b))[0] ?? hit;
  }
  /** Lifts number badges that would cover each other. */
  private spread() {
    const set: Phaser.GameObjects.Container[] = [];
    for (const b of [...this.views.values()].map((v) => v.badge).sort((a, c) => c.y - a.y)) {
      for (let i = 0; i < 6; i++) { const o = set.find((q) => Math.abs(q.x - b.x) < 112 && Math.abs(q.y - b.y) < 46); if (!o) break; b.y = o.y - 48; }
      set.push(b);
    }
  }
  private unhover(v: View) { v.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY); if (v.e.type === 'shrine' && !this.st.gone.has(v.e.id)) v.sprite.setTint(0x8a93a8); }
  private sway(sp: Phaser.GameObjects.Sprite, s: number) {
    this.tweens.add({ targets: sp, angle: { from: -4, to: 5 }, scaleX: { from: s * 0.97, to: s * 1.04 }, scaleY: { from: s * 1.03, to: s * 0.96 }, duration: Phaser.Math.Between(1100, 1500), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  private idleOf(e: Entity) { return variantOf(`${e.kind === 'skeleton' ? 'skel' : e.kind}-idle`, e.variant); }
  private dirOf(e: Entity) { return e.kind === 'skull' ? 1 : -1; }
  /** Whether someone has something new to say. */
  private news(e: Entity) { const t = talkFor(e.id, (c) => holds(c, this.st.gone)); return Boolean(t?.set && !this.st.gone.has(t.set)); }
  /** People and things appear, and signs change, as the story moves. */
  private refresh() {
    for (const e of level.entities) {
      const v = this.views.get(e.id);
      if (!v) { if (present(e, this.st.gone)) { const n = this.spawn(e); n.root.setAlpha(0); n.badge.setAlpha(0); this.tweens.add({ targets: [n.root, n.badge], alpha: 1, duration: 500 }); } continue; }
      if (e.type === 'npc') (v.badge as Plate).mark(this.news(e));
      if (e.type === 'door') for (const q of v.hush!) (q as Phaser.GameObjects.Image).setTint(holds(e.needs, this.st.gone) ? 0x8fe8ff : 0xff5a4a);
    }
  }

  private spawnGates() {
    for (const g of level.gates) {
      if (g.art === 'none' || gateOpen(g.guards, this.st.gone)) continue;
      const old = g.art === 'fence';
      this.gates.set(g.id, (g.look ?? []).map(([x, y, flip, scale]) => old ? this.prop('fence', x, y, { flip, scale, oy: 0.83 }) : this.place({ key: g.art, x, y, flip, scale })));
    }
  }

  private spawnHero() {
    const c = this.st.pos, p = at(c), d = depthOf(c.x, c.y) + 2;
    this.shadow = this.add.image(p.x, p.y, 'glow').setTint(0x000000).setAlpha(0).setScale(0.45, 0.2).setDepth(d - 1);
    this.hero = new Hero(this, p.x, p.y).setScale(HERO_SCALE).setDepth(d);
    for (const id of Object.values(G.save.outfit)) if (id) this.hero.wear(id);
    this.badge = new Badge(this, format(this.st.power), 'blue');
    this.badge.setDepth(5001).setData('shown', this.st.power);
    this.focus = this.add.zone(p.x, p.y, 1, 1);
    this.stand();
  }

  private say(t: string) { this.game.events.emit('say', t); }

  /** Shows the goal first, then travels back to the hero. Any tap skips it. */
  private async tour() {
    this.touring = true;
    const cam = this.cameras.main, h = this.hero, goal = at({ x: 8, y: -11.4 }), king = at({ x: -3.6, y: -11.6 });
    this.focus.setPosition(goal.x, goal.y - 130);
    cam.startFollow(this.focus, false, 1, 1);
    let skip = false, cut = () => {};
    const tapped = new Promise<void>((r) => { cut = r; });
    this.input.once('pointerdown', () => { skip = true; cut(); });
    const w = at({ x: 9.3, y: -12.4 });
    const she = this.add.sprite(w.x, w.y, 'woman_laugh', 0).setScale(0.46).setDepth(depthOf(9.3, -12.4));
    const tag = new Badge(this, '90', 'red');
    play(she, 'woman-laugh', -1);
    const follow = () => she.active && tag.active && tag.setPosition(she.x, she.y - 226).setAlpha(she.alpha);
    this.events.on('postupdate', follow);
    void this.wait(1100).then(async () => {
      play(she, 'woman-walk', -1);
      const d = at({ x: 7.7, y: -13.4 });
      await this.tween({ targets: she, x: d.x + 10, y: d.y, duration: 900 });
      await this.tween({ targets: she, alpha: 0, y: she.y - 16, duration: 350 });
      this.events.off('postupdate', follow);
      this.fx.flash(she.x, she.y - 120, she.depth + 1, 0xff6a4a, 2.2, 500);
      she.destroy(); tag.destroy();
    });
    await Promise.race([this.wait(2500), tapped]);
    if (!skip) { // a glimpse of the crowned skull on the way
      await Promise.race([this.tween({ targets: this.focus, x: king.x, y: king.y - 170, duration: 900, ease: 'Sine.easeInOut' }), tapped]);
      if (!skip) { play(this.views.get('skull999')!.sprite, 'skull-attack', 1); cam.shake(500, 0.004); audio.roar(); await Promise.race([this.wait(900), tapped]); }
      play(this.views.get('skull999')!.sprite, 'skull-idle', 1);
      this.tweens.killTweensOf(this.focus);
    }
    const to = { x: h.x + this.ahead, y: h.y - 60 };
    await new Promise<void>((done) => {
      const t = this.tweens.add({ targets: this.focus, x: to.x, y: to.y, duration: skip ? 350 : 2600, ease: 'Sine.easeInOut', onComplete: () => done() });
      this.input.once('pointerdown', () => { t.timeScale = 8; });
    });
    this.begin();
    this.say('Tap an enemy with a smaller number than yours');
  }

  // ---------- helpers ----------


  private wait(ms: number) { return new Promise<void>((r) => this.time.delayedCall(ms, () => r())); }
  private tween(cfg: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>((r) => this.tweens.add({ ...cfg, onComplete: () => r() }));
  }
  private stand() { if (this.hero.outfit.weapon) this.hero.pose('hero_attack', this.dir, 0); else this.hero.pose('hero_walk', this.dir, 1); }
  private face(tx: number) { this.dir = tx >= this.hero.x ? 1 : -1; }
  private setHeroDepth() { this.hero.setDepth(depthOf(this.st.pos.x, this.st.pos.y) + 2); this.shadow.setDepth(this.hero.depth - 1); }

  // ---------- input ----------

  private tap(v: View) {
    if (!v.zone.active || this.touring || this.modal || this.leaving) return;
    audio.tap();
    this.fx.ring(v.root.x, v.root.y, v.root.depth - 1, 0xffffff, 0.8, 420);
    this.run(() => this.interact(v));
  }
  private tapGround(p: Phaser.Input.Pointer) {
    if (this.touring || this.modal || this.leaving) return;
    if (p.wasTouch) { // a finger is less exact than a mouse: a near miss still counts
      const near = 13 * unit(this), off = (v: View) => Math.hypot(Math.max(0, Math.abs(p.worldX - v.zone.x) - v.zone.width / 2), Math.max(0, Math.abs(p.worldY - v.zone.y) - v.zone.height / 2));
      const v = [...this.views.values()].filter((q) => q.zone.active && off(q) < near).sort((a, b) => off(a) - off(b))[0];
      if (v) { this.tap(v); return; }
    }
    for (const z of [0, -64, -32]) {
      const a = p.worldX / 64, b = (p.worldY + z) / 32, c = { x: (a + b) / 2, y: (b - a) / 2 };
      const h = heightAt(c.x, c.y);
      if (h === null || Math.abs(h - z) > 32) continue;
      if (!findPath(level, this.st.gone, this.st.pos, c)) return;
      this.fx.ring(p.worldX, p.worldY, 4000, 0xbfefff, 0.45, 400);
      this.run(async () => { await this.walk(route(level, this.st.gone, this.st.pos, c, this.solids) ?? []); });
      return;
    }
  }
  /** One action at a time. A tap takes over from a walk at once, and waits for anything else to end. */
  private run(job: () => Promise<void>) {
    if (this.busy) { this.queued = () => this.run(job); this.halt?.(); return; }
    this.busy = true;
    void job().then(() => { this.busy = false; const q = this.queued; this.queued = null; if (!this.modal && !this.leaving) q?.(); });
  }

  // ---------- actions ----------

  /** False when another tap took over on the way. */
  private async walk(way: Cell[], quick = false): Promise<boolean> {
    const path = stepsOf(level, this.st.pos, way), going = this.going;
    this.going = false;
    if (!path.length) return true;
    const pts = path.map(at), haste = speedOf(G.save);
    this.dots([{ x: this.hero.x, y: this.hero.y }, ...pts]);
    let stopped = false;
    this.halt = () => { stopped = true; };
    if (!going) await this.wait(quick ? 40 : 160);
    for (let i = 0; i < path.length && !stopped; i++) {
      const p = pts[i], d = Phaser.Math.Distance.Between(this.hero.x, this.hero.y * 2, p.x, p.y * 2);
      if (Math.abs(p.x - this.hero.x) > 4) this.face(p.x);
      this.hero.play('hero-walk', this.dir);
      // Use the nearer depth while moving so the hero never slips behind the floor edge ahead.
      this.hero.setDepth(Math.max(depthOf(this.st.pos.x, this.st.pos.y), depthOf(path[i].x, path[i].y)) + 2);
      this.shadow.setDepth(this.hero.depth - 1);
      if (i % 2 === 0) audio.step();
      // Long walks pick up speed, so crossing the world never drags
      const from = this.st.pos, to = path[i], done = await this.stride({ targets: this.hero, x: p.x, y: p.y, duration: (d / ((quick ? 620 : 430) * haste * Math.min(1.9, 1 + Math.max(0, path.length - 6) * 0.06))) * 1000 });
      if (done < 1) stopped = true;
      this.st.pos = { x: from.x + (to.x - from.x) * done, y: from.y + (to.y - from.y) * done };
      this.setHeroDepth();
    }
    this.halt = null;
    this.going = stopped;
    this.stand();
    return !stopped;
  }
  /** Already on the move when the next walk starts, so it needs no wind-up. */
  private going = false;
  /** One step. Resolves with how much of it was made. */
  private stride(cfg: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<number>((r) => {
      const t = this.tweens.add({ ...cfg, onComplete: () => r(1) });
      this.halt = () => { this.halt = null; const p = t.progress; t.stop(); r(Math.min(p, 0.999)); };
    });
  }
  private dots(pts: { x: number; y: number }[]) {
    this.trail.forEach((d) => d.destroy());
    this.trail = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 20));
      for (let k = 0; k < n; k++) {
        const d = this.add.image(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, 'dot').setScale(0.4, 0.26).setAlpha(0).setDepth(-500).setTint(0xdcefff);
        this.trail.push(d);
        this.tweens.add({ targets: d, alpha: 0.9, duration: 90, delay: this.trail.length * 10 });
        this.tweens.add({ targets: d, alpha: 0, duration: 350, delay: 500 + this.trail.length * 40, onComplete: () => d.destroy() });
      }
    }
  }

  private async interact(v: View) {
    const { e } = v;
    if (this.st.gone.has(e.id)) return;
    const path = route(level, this.st.gone, this.st.pos, e, this.solids);
    if (!path) {
      this.going = false;
      this.say('Something is still guarding the way');
      await this.tween({ targets: v.badge, x: v.badge.x + 9, duration: 50, yoyo: true, repeat: 3 });
      return;
    }
    const reach = e.type === 'enemy' ? KIND[e.kind!].reach * (e.scale ?? 1) : e.type === 'item' ? 1 : 1.5;
    const outcome = judge(this.st.power, e, this.st.gone), fight = e.type === 'enemy';
    // Weak enemies die fast; close fights keep the full show.
    const quick = fight && outcome === 'win' && valueNow(e, this.st.gone) * 3 < this.st.power;
    if (!(await this.walk(stopShort(this.st.pos, path, e, reach), quick)) || this.leaving) return;
    if (fight) this.hero.setDepth(Math.max(this.hero.depth, v.root.depth + 2)); // never fight from behind big wings
    this.face(v.root.x);
    this.stand();
    if (!fight && e.type !== 'item') return this.use(v);
    if (outcome === 'lose') return this.lose(v);
    if (outcome === 'win') await this.win(v, quick);
    else await (e.epic ? this.pullSword(v) : e.art === 'prisoner' ? this.free(v) : this.take(v));
    if (outcome === 'win' && this.st.gone.has(e.id) && G.save.perks.includes('dread')) await this.dread(v);
    this.refresh();
    this.settle();
    G.commit();
    if (e.final && this.st.gone.has(e.id)) await this.finish(e);
  }

  /** Doors, people, shrines and the raid hall. */
  private async use(v: View) {
    const { e } = v;
    if (!holds(e.needs, this.st.gone)) { audio.no(); this.say(e.locked ?? 'Not yet'); return; }
    if (e.type === 'door') { audio.portal(); this.fx.flash(this.hero.x, this.hero.y - 80, this.hero.depth + 1, 0x9fe8ff, 1.6, 500); await this.tween({ targets: [this.hero, this.badge], alpha: 0, duration: 260 }); this.leave({ map: e.to!, at: e.arrive }); return; }
    if (e.type === 'raids') { this.game.events.emit('panel', 'raids'); return; }
    if (e.type === 'shrine') {
      if (this.st.gone.has(e.id)) { this.say(`This shrine is awake. All shrines together earn ${G.rate.toFixed(0)} favour a minute`); return; }
      G.collect(); // earlier shrines are counted at the old rate
      this.st.gone.add(e.id);
      audio.shrine();
      for (const q of v.hush!) (q as Phaser.GameObjects.Image).setVisible(true);
      v.sprite.clearTint();
      this.fx.aura(v.root.x, v.root.y, v.root.depth, 0x7fe0ff, 1.5); this.fx.flash(v.root.x, v.root.y - 90, v.root.depth + 2, 0x9fe8ff, 2, 700);
      G.save.favor += 20;
      this.game.events.emit('favor');
      this.say(`${e.label} is awake. The gods send favour, even while you are away`);
      this.refresh(); this.settle(); G.commit();
      return;
    }
    const t = talkFor(e.id, (c) => holds(c, this.st.gone));
    if (!t) return;
    await this.talk(t.say);
    if (t.set && !this.st.gone.has(t.set)) {
      this.st.gone.add(t.set);
      if (t.favor) { G.save.favor += t.favor; this.game.events.emit('favor'); audio.buy(); }
      if (t.gives) this.receive(t.gives);
      if (t.set === 'mill-done') this.turn();
      this.refresh(); this.settle(); G.commit();
    }
  }
  /** Shows lines one by one in the overlay. */
  talk(lines: Line[]) { this.modal = true; return new Promise<void>((done) => this.game.events.emit('talk', { lines, done: () => { this.modal = false; done(); } })); }
  private settle() { for (const q of G.run ? [] : G.settle()) this.game.events.emit('quest', q); this.game.events.emit('favor'); }
  leave(v: Visit) {
    if (this.leaving) return;
    this.leaving = true;
    G.run = null;
    this.cameras.main.fadeOut(320, 8, 12, 20);
    this.cameras.main.once('camerafadeoutcomplete', () => { this.scene.start('realm', v); });
  }
  enterRaid(id: string, tier: number, mods: string[]) {
    if (this.leaving) return;
    this.leaving = true;
    audio.portal();
    this.cameras.main.fadeOut(320, 40, 12, 60);
    this.cameras.main.once('camerafadeoutcomplete', () => { G.startRun(id, tier, mods); this.scene.start('realm', { map: G.run!.map.id }); });
  }
  /** Perk: foes far weaker than you fall together with the one you struck. */
  private async dread(v: View) {
    const near = [...this.views.values()].filter((o) => o.e.type === 'enemy' && !o.e.phases && !o.e.final && o.zone.active && !this.st.gone.has(o.e.id) && Math.hypot(o.e.x - v.e.x, o.e.y - v.e.y) < 6
      && o.e.value! * 5 < this.st.power && findPath(level, this.st.gone, this.st.pos, o.e, true));
    for (const o of near) {
      this.st.gone.has(o.e.id) || resolve(this.st, o.e);
      o.zone.disableInteractive(); o.badge.destroy();
      this.fx.flash(o.root.x, o.root.y - 80, o.root.depth + 3, 0xc48aff, 1.4, 400);
      audio.bones();
      this.tweens.add({ targets: o.root, alpha: 0, duration: 400, onComplete: () => o.root.destroy() });
      await this.absorb(o.root.x, o.root.y - 80, 200, 0xc48aff);
      if (o.e.gives) this.receive(o.e.gives);
      this.grow(1, 0xc48aff, 160);
    }
    if (near.length) await this.openGates();
  }

  private async win(v: View, quick: boolean) {
    const { e } = v, big = !['bones', 'skeleton'].includes(e.kind!), y = v.root.y - v.top * 0.45, last = stageOf(e, this.st.gone) === stages(e).length - 1;
    v.zone.disableInteractive();
    v.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.hero.play(this.hero.outfit.weapon ? 'hero-slash' : 'hero-punch', this.dir);
    audio.swing();
    void this.tween({ targets: this.hero, x: this.hero.x + this.dir * 26, duration: 90, yoyo: true, delay: 60 });
    await this.wait(quick ? 110 : 170);
    this.hit(v, y, big);
    await this.wait(quick ? 50 : 90);
    if (big) {
      for (let i = 0; i < 2; i++) { await this.wait(130); this.hit(v, y - 40 + i * 60, true); }
    }
    if (!last) return this.wound(v, y);
    this.tweens.killTweensOf(v.sprite);
    v.badge.destroy();
    audio.bones();
    this.fx.burst(v.root.x, y, v.root.depth + 3, [0xffffff, 0xff9a3a, 0xd8ecff], big ? 46 : 20, big ? 620 : 400);
    if (e.kind === 'myra') play(v.sprite, 'woman-idle', -1); // she is beaten, not dead
    else {
      if (e.kind === 'tentacle') this.tweens.add({ targets: v.sprite, y: 160, scaleY: 0.1, angle: 20, duration: 600, ease: 'Quad.easeIn' });
      else {
        const s = Math.abs(v.sprite.scaleY) * (e.kind === 'bones' ? 1 : e.kind === 'skull' ? 1.95 : big ? 1.9 : 1.15);
        pose(v.sprite, 'bones', -1, 3);
        v.sprite.setScale(s).play('bones-die');
      }
      this.tweens.add({ targets: v.root, alpha: 0, delay: 700, duration: 500, onComplete: () => v.root.destroy() });
    }
    resolve(this.st, e);
    this.stand();
    await this.wait(quick ? 60 : 220);
    await this.absorb(v.root.x, y, quick ? 220 : 430, big ? 0xff9a3a : 0x8fe4ff);
    if (e.gives) this.receive(e.gives);
    this.grow(big ? 1.35 : 1, 0xffc46a);
    this.stand();
    await this.wait(quick ? 90 : 380);
    await this.openGates();
  }
  /** A boss loses one form: it gives its number, roars and comes back stronger. */
  private async wound(v: View, y: number) {
    const { e } = v;
    resolve(this.st, e);
    this.fx.burst(v.root.x, y, v.root.depth + 3, [0xffffff, 0xff5a3a, 0xffd35a], 50, 640);
    this.fx.puffs(v.root.x, y, v.root.depth - 1, [0x6a4a5a, 0x3a3448, 0xa05a4a], 10, 1.1, 800);
    this.stand();
    await this.absorb(v.root.x, y, 380, 0xff9a3a);
    this.grow(1.35, 0xffc46a);
    await this.wait(420);
    audio.roar();
    this.cameras.main.shake(420, 0.007);
    this.strike(v);
    this.fx.shock(v.root.x, y, v.root.depth + 4, 0xff6a4a, 1.5, 600);
    (v.badge as Badge).set(format(valueNow(e, this.st.gone)));
    this.tweens.add({ targets: v.badge, scale: 1.7, duration: 160, yoyo: true, hold: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: v.root, scale: v.root.scale * 1.07, duration: 300, ease: 'Back.easeOut' });
    this.unhover(v);
    await this.wait(650);
    this.say(`${e.label ?? 'It'} rises again. Strike when your number is higher`);
    v.zone.setInteractive({ useHandCursor: true });
  }
  /** Plays the attack of an enemy, then its idle. */
  private strike(v: View, dir = this.dirOf(v.e)) {
    const { e } = v, k = e.kind!;
    if (k === 'bones' || k === 'caster') { void this.tween({ targets: v.sprite, x: dir * 40, duration: 180, yoyo: true, delay: 160 }); return; }
    if (k === 'tentacle') {
      const s = Math.abs(v.sprite.scaleY);
      this.tweens.killTweensOf(v.sprite);
      this.tweens.chain({ targets: v.sprite, tweens: [{ angle: -dir * 22, scaleY: s * 1.15, duration: 220 }, { angle: dir * 60, scaleY: s, duration: 150, ease: 'Quad.easeIn' }, { angle: 0, duration: 500, delay: 200 }], onComplete: () => this.sway(v.sprite, s) });
      return;
    }
    play(v.sprite, k === 'myra' ? 'woman-laugh' : variantOf(`${k === 'skeleton' ? 'skel' : k}-attack`, e.variant), k === 'skull' ? 1 : dir);
    this.time.delayedCall(k === 'skull' ? 1500 : 1050, () => v.sprite.active && !this.st.gone.has(e.id) && play(v.sprite, this.idleOf(e), this.dirOf(e)));
  }
  private hit(v: View, y: number, big: boolean) {
    audio.hit(big);
    this.fx.flash(v.root.x - this.dir * 20, y, v.root.depth + 4, 0xfff0c0, big ? 1.5 : 1, 200);
    this.cameras.main.shake(big ? 160 : 90, big ? 0.006 : 0.0035);
    v.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(70, () => v.sprite.active && v.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    void this.tween({ targets: v.sprite, x: this.dir * 16, duration: 60, yoyo: true });
  }

  /** Sparks leave the target and curve into the hero. */
  private async absorb(x: number, y: number, ms: number, color: number) {
    const jobs: Promise<void>[] = [];
    for (let i = 0; i < 7; i++) {
      const o = this.add.image(x, y, 'spark').setTint(i % 3 ? color : 0xffffff).setBlendMode(ADD).setScale(0.75).setAngle(i * 40).setDepth(4500);
      const curve = new Phaser.Curves.QuadraticBezier(
        new Phaser.Math.Vector2(x, y),
        new Phaser.Math.Vector2(x + Phaser.Math.Between(-130, 130), y - Phaser.Math.Between(90, 210)),
        new Phaser.Math.Vector2(this.hero.x, this.hero.y - 80));
      jobs.push(this.tween({ targets: { t: 0 }, t: 1, duration: ms, delay: i * 26, ease: 'Sine.easeIn',
        onUpdate: (tw: Phaser.Tweens.Tween) => { const p = curve.getPoint(tw.getValue() ?? 1); o.setPosition(p.x, p.y).setScale(0.75 - (tw.getValue() ?? 1) * 0.45); } }).then(() => o.destroy()));
    }
    await jobs[0];
    void Promise.all(jobs);
  }

  private grow(size: number, color: number, ms = 260) {
    const h = this.hero;
    h.tintAll(0xcfefff, Phaser.TintModes.FILL);
    this.time.delayedCall(120, () => h.clearTints());
    this.fx.aura(h.x, h.y, h.depth, color, size);
    this.fx.flash(h.x, h.y - 80, h.depth + 1, color, size, 360);
    audio.gain(size);
    const n = { v: Number(this.badge.getData('shown')) };
    this.badge.setData('shown', this.st.power);
    this.tweens.add({ targets: n, v: this.st.power, duration: ms, onUpdate: () => this.badge.set(format(Math.round(n.v))), onComplete: () => this.badge.set(format(this.st.power)) });
    this.tweens.add({ targets: this.badge, scale: 1 + 0.55 * size, duration: 130, yoyo: true, hold: ms * 0.7, ease: 'Back.easeOut' });
    this.tweens.add({ targets: h, scale: HERO_SCALE * 1.12, duration: 120, yoyo: true, ease: 'Quad.easeOut' });
  }

  /** New gear goes straight on if it is the better piece; the gear bar can swap it any time. */
  receive(all: readonly string[]) {
    const ids = all.filter((id) => !G.save.owned.includes(id)); // on a second climb most gear is already yours
    if (!ids.length) return;
    G.own(ids);
    for (const id of ids) {
      const slot = GEAR[id].slot, worn = G.save.outfit[slot];
      if (worn && GEAR[worn].power > GEAR[id].power) continue;
      G.save.outfit[slot] = id; this.hero.wear(id);
    }
    G.refresh();
    if (!this.hero.body2.anims.isPlaying) this.stand();
    this.game.events.emit('gear');
    this.say(`${ids.map((id) => GEAR[id].name).join(' and ')} found`);
  }

  private async take(v: View) {
    audio.chest();
    v.zone.disableInteractive();
    v.badge.destroy();
    this.tweens.killTweensOf(v.sprite);
    await this.tween({ targets: v.sprite, scale: v.sprite.scale * 1.22, y: v.sprite.y - 26, duration: 170, ease: 'Back.easeOut' });
    this.fx.flash(v.root.x, v.root.y - 60, v.root.depth + 3, 0xffe28a, 1.2);
    this.fx.burst(v.root.x, v.root.y - 60, v.root.depth + 3, [0xffd35a, 0xffffff], 24, 380);
    this.tweens.add({ targets: v.root, alpha: 0, duration: 200, onComplete: () => v.root.destroy() });
    resolve(this.st, v.e);
    await this.absorb(v.root.x, v.root.y - 60, 330, 0xffd35a);
    if (v.e.gives) this.receive(v.e.gives);
    this.grow(v.e.times ? 1.5 : 1.1, v.e.times ? 0xff5ad8 : 0xffd35a);
    await this.wait(260);
  }

  /** Breaks the chains. She stays, thanks him, and hints at the one way to beat the skull. */
  private async free(v: View) {
    v.zone.disableInteractive();
    v.badge.destroy();
    this.hero.play(this.hero.outfit.weapon ? 'hero-slash' : 'hero-punch', this.dir);
    audio.swing();
    await this.wait(230);
    audio.hit();
    this.cameras.main.shake(120, 0.005);
    this.fx.burst(v.root.x, v.root.y - 70, v.root.depth + 3, [0xffffff, 0xc8d8ea, 0xffd35a], 34, 420);
    v.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    play(v.sprite, 'prisoner-free', 1);
    resolve(this.st, v.e);
    this.stand();
    await this.absorb(v.root.x, v.root.y - 90, 430, 0xffe9a8);
    this.grow(1.2, 0xffe9a8);
    speak(this, v.root.x, v.root.y - 285, this.st.gone.has('blades') || this.st.gone.has('skull999')
      ? 'Thank you! She went\nthrough the red portal.' : 'Thank you! The twin blades below\ndouble all you have. Take them late,\nand even the crowned one falls.', 3400);
    // She steps out of the way
    const out = at({ x: -6.6, y: -8.8 });
    this.time.delayedCall(3500, () => { v.root.setDepth(depthOf(-6.6, -8.8)); void this.tween({ targets: v.root, x: out.x, y: out.y, duration: 1300, ease: 'Sine.easeInOut' }); });
    await this.wait(700);
  }

  /** The long pickup: strain, light, release, blast. */
  private async pullSword(v: View) {
    const h = this.hero, cam = this.cameras.main, x = v.root.x, y = v.root.y, d = v.root.depth;
    v.zone.disableInteractive();
    cam.zoomTo(1.12, 1500, 'Sine.easeInOut');
    audio.strain();
    h.pose('hero_attack', this.dir, 5);
    const ray = this.add.image(x, y, 'beam').setOrigin(0.5, 1).setBlendMode(ADD).setTint(0xdfeaff).setScale(1.4, 3.6).setAngle(-14).setAlpha(0).setDepth(d + 3);
    const glow = this.add.image(x, y - 90, 'glow').setBlendMode(ADD).setTint(0x8fc4ff).setAlpha(0).setScale(1).setDepth(d + 3);
    this.tweens.add({ targets: ray, alpha: 0.7, duration: 1300 });
    this.tweens.add({ targets: glow, alpha: 0.9, scale: 1.9, duration: 1700, ease: 'Quad.easeIn' });
    for (let i = 0; i < 4; i++) {
      this.fx.burst(x, y - 60, d + 4, [0x9fd4ff, 0xffffff], 7, 260, 500, 300, 0.45);
      cam.shake(200, 0.001 + i * 0.0009);
      await this.tween({ targets: [h, v.sprite], angle: { from: -1.5 - i, to: 1.5 + i }, duration: 75, yoyo: true, repeat: 2 });
    }
    h.setAngle(0);
    await this.wait(90);
    v.badge.destroy();
    this.tweens.killTweensOf([ray, glow]);
    this.tweens.add({ targets: [ray, glow], alpha: 0, duration: 500, onComplete: () => { ray.destroy(); glow.destroy(); } });
    this.receive(v.e.gives ?? []);
    audio.blast();
    resolve(this.st, v.e);
    const f = v.sprite.setAngle(0).clearTint().setTexture('stone_empty');
    v.root.each((c: Phaser.GameObjects.GameObject) => { if (c !== f) c.destroy(); });
    h.pose('hero_attack', this.dir, 4);
    const white = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width * 1.3, this.scale.height * 1.3, 0xc8f2ff, 0.5).setScrollFactor(0).setDepth(6400).setBlendMode(ADD);
    this.tweens.add({ targets: white, alpha: 0, duration: 260, onComplete: () => white.destroy() });
    cam.shake(420, 0.011);
    cam.zoomTo(1, 700, 'Cubic.easeOut', true);
    this.shadow.setData('lock', h.y - 2);
    const top = h.y;
    for (const [size, delay] of [[2.6, 0], [3.6, 110], [4.6, 240]]) this.fx.ring(x, y - 40, d + 4, 0x7ff0ff, size, 800, delay);
    this.fx.burst(h.x, h.y - 90, 4600, [0x58e6ff, 0xffffff, 0x9a7bff], 90, 950, 950, 220, 0.9);
    this.fx.flash(h.x, h.y - 90, 4500, 0x2fa8e0, 2.2, 700);
    this.fx.cloud(h.x, h.y - 80, h.depth - 1, [0x1f86b8, 0x4a3fb0, 0x2f9fc4], 2.1, 1000);
    this.fx.puffs(h.x, h.y - 60, h.depth - 1, [0x58d8f4, 0x2c8fc0, 0x8ff0ff, 0x3a5fb8], 16, 1.5, 1100);
    this.fx.shock(h.x, h.y - 80, 4610, 0x9ff6ff, 1.75, 850);
    this.fx.fringe(h.x, h.y - 80, 4611, 1.75, 850);
    void this.tween({ targets: h, y: top - 70, duration: 260, yoyo: true, hold: 260, ease: 'Quad.easeOut' }).then(() => this.shadow.setData('lock', undefined));
    this.grow(1.6, 0x58e6ff, 750);
    await this.wait(900);
    this.stand();
  }

  private async openGates() {
    for (const g of level.gates) {
      const imgs = this.gates.get(g.id);
      if (!imgs || !gateOpen(g.guards, this.st.gone)) continue;
      this.gates.delete(g.id);
      audio.gate();
      for (const i of imgs) {
        i.setTint(0xffd66b).setTintMode(Phaser.TintModes.ADD);
        this.fx.flash(i.x, i.y - 50, i.depth + 1, 0xffc83a, 1.7, 700);
        this.time.delayedCall(240, () => this.fx.burst(i.x, i.y - 50, i.depth + 1, [0xffd66b, 0xffffff], 26, 260, 800, -120, 0.5));
        this.tweens.add({ targets: i, alpha: 0, y: i.y - 14, delay: 240, duration: 420, onComplete: () => i.destroy() });
      }
      await this.wait(420);
    }
  }

  /** Smashed, then straight back to standing. Nothing is lost. */
  private async lose(v: View) {
    const { e } = v, h = this.hero, home = { x: h.x, y: h.y };
    this.strike(v, e.kind === 'skull' ? 1 : h.x < v.root.x ? -1 : 1);
    if (isBig(e)) audio.roar();
    await this.wait(e.kind === 'skull' ? 620 : isBig(e) ? 420 : 340);
    audio.lose();
    const away = h.x < v.root.x ? -1 : 1;
    this.cameras.main.shake(280, 0.012);
    this.fx.flash(h.x, h.y - 50, h.depth + 4, 0xffb13a, 1.7, 460);
    this.fx.burst(h.x, h.y - 30, h.depth + 4, [0xff7a1a, 0xffd35a, 0x6a4a36], 54, 620, 700, 420, 1);
    this.fx.ring(h.x, h.y, h.depth + 3, 0xff9a3a, 1.8, 520);
    this.fx.cloud(h.x, h.y - 50, h.depth + 4, [0xff8a1a, 0xffc83a, 0xff5a1a], 1.05, 720);
    this.fx.puffs(h.x, h.y - 30, h.depth - 1, [0xb0683a, 0x7a4a34, 0xffa040], 9, 0.9, 800);
    h.play('hero-hurt', -away);
    this.shadow.setData('lock', home.y - 2);
    void this.tween({ targets: h, x: home.x + away * 150, duration: 420, ease: 'Quad.easeOut' });
    await this.tween({ targets: h, y: home.y - 110, angle: away * 40, duration: 210, yoyo: true, ease: 'Quad.easeOut' });
    await this.tween({ targets: [h, this.badge], alpha: 0, duration: 160 });
    h.setPosition(home.x, home.y).setAngle(0);
    this.shadow.setData('lock', undefined);
    this.stand();
    this.fx.ring(home.x, home.y, h.depth - 1, 0x7fdcff, 0.9, 500);
    await this.tween({ targets: [h, this.badge], alpha: 1, duration: 130, repeat: 1, yoyo: false });
    this.say(`Too strong. You need more than ${format(valueNow(e, this.st.gone))}`);
  }

  private async finish(e: Entity) {
    if (G.run) return this.raidDone();
    this.hero.play('hero-cheer', this.dir);
    audio.fanfare();
    if (e.id === 'myra') return this.ending();
    this.game.events.emit('banner', `${e.label} has fallen`, e.id === 'reaper300' ? 'The red portal is open' : 'A seal of the Bone Throne is yours');
    await this.wait(1100);
    this.stand();
  }
  private async raidDone() {
    const run = G.run!, stars = this.st.power >= run.stars[2] ? 3 : this.st.power >= run.stars[1] ? 2 : 1;
    this.leaving = true; this.modal = true;
    this.hero.play('hero-cheer', this.dir);
    audio.fanfare();
    await this.wait(1200);
    const best = (G.save.raids[run.id] ??= []), first = !best[run.tier - 1], favor = raidReward(run.tier, stars, run.mods, G.save.perks.includes('echo'));
    best[run.tier - 1] = Math.max(best[run.tier - 1] ?? 0, stars);
    // The first win on each tier gives the hall's next prize
    const prize = first ? RAIDS.find((r) => r.id === run.id)!.prizes.find((p) => !G.save.owned.includes(p)) : undefined;
    G.state.gone.add('raid-won');
    this.game.events.emit('raid-over', { stars, favor, prize, power: this.st.power, goals: run.stars, text: `${RAIDS.find((r) => r.id === run.id)!.name}, tier ${run.tier}` });
  }
  /** The choice at the throne. Either way the climb can begin again. */
  private async ending() {
    await this.wait(900);
    this.stand();
    await this.talk(FINALE.before);
    this.modal = true;
    const choice = await new Promise<'revenge' | 'mercy'>((r) => this.game.events.emit('choose', r));
    G.save.ending = choice; G.commit();
    const v = this.views.get('myra')!, h = this.hero;
    if (choice === 'revenge') {
      h.play('hero-slash', this.dir); audio.swing(); await this.wait(200); audio.blast();
      this.fx.burst(v.root.x, v.root.y - 100, v.root.depth + 4, [0xff3a3a, 0xffffff, 0xffc83a], 90, 900, 950);
      this.cameras.main.flash(400, 255, 60, 40);
      this.tweens.add({ targets: v.root, alpha: 0, duration: 900 });
      await this.absorb(v.root.x, v.root.y - 100, 600, 0xff4a3a);
      this.grow(1.6, 0xff4a3a, 800);
    } else {
      play(v.sprite, 'woman-idle', h.x < v.root.x ? -1 : 1); audio.shrine();
      const crown = at({ x: 13, y: -17.6 });
      this.fx.shock(crown.x, crown.y - 200, 4700, 0xffe28a, 2.4, 1100); this.fx.burst(crown.x, crown.y - 200, 4700, [0xffe28a, 0xffffff, 0x9fe8ff], 110, 1000, 1200);
      this.cameras.main.flash(500, 255, 240, 200);
      this.grow(1.6, 0xffe9a8, 800);
    }
    await this.wait(1300);
    await this.talk(FINALE[choice]);
    this.modal = true; this.leaving = true;
    this.game.events.emit('ascend', choice);
  }
}
