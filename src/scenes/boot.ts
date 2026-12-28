/// <reference types="vite/client" />
import Phaser from 'phaser';
import { audio } from '../audio.ts';
import { G } from '../game.ts';
import { CORE, loadStrips } from './anims.ts';
import { loadGear } from './hero.ts';

const props = import.meta.glob('/public/assets/props/*.webp', { query: '?url' });

/** Loads what every map shares, then opens the title. */
export class Boot extends Phaser.Scene {
  constructor() { super('boot'); }
  preload() {
    const x = this.scale.width / 2, y = this.scale.height / 2, w = Math.min(600, this.scale.width * 0.7);
    const bar = this.add.rectangle(x - w / 2, y, 1, 10, 0xf0c274).setOrigin(0, 0.5);
    this.add.rectangle(x, y, w + 4, 16).setStrokeStyle(2, 0x51617a);
    this.load.on('progress', (v: number) => { bar.width = w * v; });
    this.load.maxParallelDownloads = 24;
    for (const path of Object.keys(props)) { const n = path.split('/').pop()!.replace('.webp', ''); this.load.image(n, `assets/props/${n}.webp`); }
    this.load.image('meadow', 'assets/meadow.webp');
    loadStrips(this, CORE);
    for (const k of ['miller', 'captain']) this.load.image(k, `assets/chars/${k}.webp`);
    loadGear(this);
  }
  create() {
    const kept = G.open();
    audio.level(G.save.volume);
    const start = () => audio.start();
    // Phones only accept the end of a touch as permission to play sound
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, start);
    const keep = () => { G.collect(); G.commit(); };
    window.addEventListener('pagehide', keep);
    document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); }); // phones may never send pagehide
    this.scene.start('title', { kept });
  }
}
