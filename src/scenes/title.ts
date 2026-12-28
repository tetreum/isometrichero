import Phaser from 'phaser';
import { MAPS } from '../../content/maps/index.ts';
import { audio } from '../audio.ts';
import { TILE, boundsOf, iso } from '../core/iso.ts';
import { format } from '../core/rules.ts';
import { G } from '../game.ts';
import { ui } from '../ui/hud.ts';
import { CORE, loadStrips, makeAnims, play } from './anims.ts';
import { makeFxTextures } from './fx.ts';

/** Title screen: continue a kept game or begin a new one. The words and buttons are in ui/hud.ts. */
export class Title extends Phaser.Scene {
  private kept = false;
  private quick: string | null = null;
  constructor() { super('title'); }
  init({ kept }: { kept: boolean }) {
    this.kept = kept;
    // Shortcuts for tests and screenshots, used once per page load
    const q = new URLSearchParams(location.search);
    this.quick = this.registry.get('quick') ? null : q.has('new') ? 'meadow' : q.has('dungeon') ? 'realm' : null;
    this.registry.set('quick', true);
  }
  /** The painted world is the backdrop: which tiles show, and where the map's corner lies on screen. */
  private view() {
    const { width: W, height: H } = this.scale, tall = H > W, b = boundsOf(MAPS.world), mid = iso(8, 19), x = mid.x - b.x - W * 0.4, y = mid.y - b.y - H * (tall ? 0.66 : 0.74), tiles: [number, number][] = [];
    for (let i = Math.max(0, Math.floor(x / TILE)); i * TILE < Math.min(b.w, x + W); i++) for (let j = Math.max(0, Math.floor(y / TILE)); j * TILE < Math.min(b.h, y + H); j++) tiles.push([i, j]);
    return { W, H, tall, x, y, tiles };
  }
  preload() {
    if (this.quick) return;
    loadStrips(this, ['woman_idle', 'skullking', ...CORE]);
    for (const [x, y] of this.view().tiles) if (!this.textures.exists(`title:${x}_${y}`)) this.load.image(`title:${x}_${y}`, `assets/maps/world/${x}_${y}.webp`);
  }
  create() {
    if (!this.textures.exists('glow')) makeFxTextures(this);
    if (this.quick) { G.restart(); this.scene.start(this.quick, { map: 'gate' }); return; }
    makeAnims(this);
    const { W, H, tall, x, y, tiles } = this.view(), k = tall ? Math.min(1, W / 900) : H / 1080;
    for (const [i, j] of tiles) if (this.textures.exists(`title:${i}_${j}`)) this.add.image(i * TILE - x, j * TILE - y, `title:${i}_${j}`).setOrigin(0);
    const put = (key: string, px: number, py: number, s: number) => this.add.image(W * px, H * py, key).setOrigin(0.5, 0.9).setScale(s * k);
    put('temple', tall ? 0.66 : 0.77, tall ? 0.63 : 0.84, 1.3);
    put('v_bush', tall ? 0.45 : 0.41, tall ? 0.72 : 0.87, 1); put('v_flowers', tall ? 0.14 : 0.2, tall ? 0.74 : 0.9, 1);
    if (!tall) put('v_rock4', 0.53, 0.92, 0.8);
    const she = this.add.sprite(W * (tall ? 0.26 : 0.29), H * (tall ? 0.71 : 0.83), 'woman_idle', 0).setScale(0.95 * k), sy = H * (tall ? 0.49 : 0.65);
    const skull = this.add.sprite(W * (tall ? 0.68 : 0.81), sy, 'skullking', 0).setScale(1.07 * k);
    play(she, 'woman-idle', 1); play(skull, 'skull-idle', -1);
    this.tweens.add({ targets: skull, y: sy - 28 * k, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    audio.play('meadow');
    const go = (scene: string, data?: object) => { audio.start(); ui.clear(); this.scale.off('resize', again); this.cameras.main.fadeOut(300, 8, 12, 20); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene, data)); };
    const s = G.save;
    ui.title(this.kept ? `${MAPS[s.map].name}, power ${format(s.power)}${s.ascended ? `, climb ${s.ascended + 1}` : ''}` : null, { resume: () => go('realm', { map: s.map, at: s.pos }), fresh: () => { G.restart(); go('meadow'); } });
    // Turning the phone lays the picture out again
    const again = () => this.scene.restart({ kept: this.kept });
    this.scale.once('resize', again);
    this.events.once('shutdown', () => { this.scale.off('resize', again); });
  }
}
