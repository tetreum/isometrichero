import Phaser from 'phaser';

/** Small generated textures for light and particles, so no extra image files are needed. */
export function makeFxTextures(s: Phaser.Scene) {
  const canvas = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
    const t = s.textures.createCanvas(key, w, h)!;
    draw(t.context);
    t.refresh();
  };
  const radial = (c: CanvasRenderingContext2D, r: number, stops: [number, string][]) => {
    const g = c.createRadialGradient(r, r, 0, r, r, r);
    for (const [o, col] of stops) g.addColorStop(o, col);
    c.fillStyle = g;
    c.fillRect(0, 0, r * 2, r * 2);
  };
  canvas('glow', 256, 256, (c) => radial(c, 128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]));
  canvas('dot', 32, 32, (c) => radial(c, 16, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]));
  canvas('ring', 256, 128, (c) => {
    c.scale(1, 0.5);
    for (const [w, a] of [[22, 0.18], [12, 0.35], [4, 1]] as const) {
      c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w;
      c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke();
    }
  });
  const badge = (key: string, core: string, edge: string) => canvas(key, 200, 80, (c) => {
    c.scale(1, 0.4);
    radial(c, 100, [[0, core], [0.38, core], [1, edge]]);
  });
  badge('badge-red', 'rgba(226,10,22,1)', 'rgba(190,0,20,0)');
  badge('badge-blue', 'rgba(18,72,226,1)', 'rgba(10,40,200,0)');
  canvas('beam', 128, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 256);
    c.globalCompositeOperation = 'destination-in';
    const v = c.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.8, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = v; c.fillRect(0, 0, 128, 256);
  });
  canvas('smoke', 256, 256, (c) => {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.28, d = Math.random() * 62, r = 26 + Math.random() * 34, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    }
  });
  canvas('circle', 512, 512, (c) => {
    for (const [w, a] of [[34, 0.14], [20, 0.4], [10, 1]] as const) { c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w; c.beginPath(); c.arc(256, 256, 238, 0, 7); c.stroke(); }
  });
  canvas('vignette', 480, 270, (c) => {
    const g = c.createRadialGradient(240, 135, 120, 240, 135, 290);
    g.addColorStop(0, 'rgba(4,8,16,0)'); g.addColorStop(1, 'rgba(4,8,16,.62)');
    c.fillStyle = g; c.fillRect(0, 0, 480, 270);
  });
  // Same frame as the arch art, so the light fills its opening exactly.
  const gate = (key: string, [core, mid, edge, streak]: string[], swirl: boolean) => canvas(key, 198, 334, (c) => {
    const g = c.createRadialGradient(97, 170, 10, 97, 170, 170);
    g.addColorStop(0, core); g.addColorStop(0.35, mid); g.addColorStop(1, edge);
    c.fillStyle = g;
    c.beginPath(); c.moveTo(56, 304); c.lineTo(56, 100); c.quadraticCurveTo(62, 50, 104, 42); c.quadraticCurveTo(138, 46, 140, 94); c.lineTo(140, 254); c.fill();
    c.globalCompositeOperation = 'source-atop';
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      c.strokeStyle = `rgba(${streak},${(swirl ? 0.25 : 0.08) + (i % 3) * 0.06})`; c.lineWidth = swirl ? 4 + (i % 3) * 3 : 5; c.beginPath();
      if (swirl) c.ellipse(98, 172, 12 + i * 9, 20 + i * 14, -0.35, i * 1.3, i * 1.3 + 2.6); else { c.moveTo(56, 120 + i * 22); c.lineTo(140, 74 + i * 22); }
      c.stroke();
    }
  });
  gate('portal', ['#ffb59c', '#ff5a3c', '#c4120c', '255,235,220'], false);
  gate('portal-blue', ['#e6fdff', '#5fd3ff', '#1669b8', '235,252,255'], true);
  // Four-pointed glint: reads as a spark where a round dot reads as a ball
  canvas('spark', 64, 64, (c) => {
    c.fillStyle = 'rgba(255,255,255,1)'; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 4.5 : i % 4 ? 15 : 31; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    c.fill();
  });
  // Quest arrow, pointing down
  canvas('arrow', 72, 72, (c) => {
    c.beginPath(); c.moveTo(36, 66); c.lineTo(66, 30); c.lineTo(48, 30); c.lineTo(48, 8); c.lineTo(24, 8); c.lineTo(24, 30); c.lineTo(6, 30); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = '#3a2208'; c.stroke();
    const g = c.createLinearGradient(0, 8, 0, 66); g.addColorStop(0, '#fff2b0'); g.addColorStop(1, '#ffb52a'); c.fillStyle = g; c.fill();
  });
  // Torn smoke with a hard edge, painted rather than blurred
  canvas('puff', 256, 256, (c) => {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, d = 14 + (i % 5) * 13, r = 22 + ((i * 7) % 5) * 7, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.7, 'rgba(190,205,220,.8)'); g.addColorStop(0.92, 'rgba(120,135,155,.55)'); g.addColorStop(1, 'rgba(110,125,150,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  });
}

const ADD = Phaser.BlendModes.ADD;

export class Fx {
  constructor(private s: Phaser.Scene) {}

  private once(key: string, x: number, y: number, depth: number, color: number, from: object, to: object, ms: number, delay = 0) {
    const i = this.s.add.image(x, y, key).setDepth(depth).setTint(color).setBlendMode(ADD);
    Object.assign(i, from);
    this.s.tweens.add({ targets: i, ...to, duration: ms, delay, ease: 'Cubic.easeOut', onComplete: () => i.destroy() });
    return i;
  }
  flash(x: number, y: number, depth: number, color: number, size = 1, ms = 320) {
    this.once('glow', x, y, depth, color, { scale: size * 0.4, alpha: 1 }, { scale: size * 1.6, alpha: 0 }, ms);
  }
  ring(x: number, y: number, depth: number, color: number, size = 1, ms = 600, delay = 0) {
    this.once('ring', x, y, depth, color, { scale: size * 0.25, alpha: 1 }, { scale: size, alpha: 0 }, ms, delay);
  }
  burst(x: number, y: number, depth: number, colors: number[], count: number, speed: number, life = 600, gravity = 500, size = 0.6) {
    const e = this.s.add.particles(x, y, 'spark', {
      speed: { min: speed * 0.25, max: speed }, angle: { min: 0, max: 360 }, rotate: { min: 0, max: 360 }, lifespan: { min: life * 0.5, max: life },
      gravityY: gravity, scale: { start: size, end: 0 }, tint: colors, blendMode: 'ADD', emitting: false,
    }).setDepth(depth);
    e.explode(count);
    this.s.time.delayedCall(life + 60, () => e.destroy());
  }
  /** Upright shockwave circle. */
  shock(x: number, y: number, depth: number, color: number, size: number, ms: number) {
    this.once('circle', x, y, depth, color, { scale: 0.1, alpha: 1 }, { scale: size, alpha: 0 }, ms);
  }
  /** Ragged, spinning cloud. */
  cloud(x: number, y: number, depth: number, colors: number[], size: number, ms: number) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, d = 55 * size;
      this.once('smoke', x + Math.cos(a) * d * 0.3, y + Math.sin(a) * d * 0.3, depth, colors[i % colors.length], { scale: 0.35 * size, alpha: 0.85, angle: i * 40 },
        { scale: 1.15 * size, alpha: 0, angle: i * 40 + 70, x: x + Math.cos(a) * d * 1.9, y: y + Math.sin(a) * d * 1.4 }, ms * (0.8 + (i % 3) * 0.2));
    }
  }
  /** Solid smoke thrown outward, drawn over the scene instead of adding light to it. */
  puffs(x: number, y: number, depth: number, colors: number[], count: number, size: number, ms: number) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (i % 3) * 0.25, d = (120 + (i % 4) * 42) * size;
      this.once('puff', x + Math.cos(a) * d * 0.3, y + Math.sin(a) * d * 0.22, depth, colors[i % colors.length], { scale: 0.3 * size, alpha: 0.95, angle: i * 47 },
        { scale: (0.6 + (i % 3) * 0.16) * size, alpha: 0, angle: i * 47 + (i % 2 ? 60 : -60), x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.72 - 20 }, ms * (0.75 + (i % 4) * 0.12)).setBlendMode(Phaser.BlendModes.NORMAL);
    }
  }
  /** Shockwave split into red and cyan edges for a moment, like a camera overloading. */
  fringe(x: number, y: number, depth: number, size: number, ms: number) {
    for (const [dx, color] of [[-13, 0xff2a4a], [13, 0x20e8ff]]) this.once('circle', x + dx, y, depth, color, { scale: 0.12, alpha: 0.95 }, { scale: size, alpha: 0 }, ms);
  }
  /** Gold ring and rising sparks around the hero after growing. */
  aura(x: number, y: number, depth: number, color: number, size = 1) {
    this.ring(x, y, depth - 1, color, 1.1 * size, 900);
    this.ring(x, y, depth - 1, 0xffffff, 0.8 * size, 700, 120);
    this.once('beam', x, y + 14, depth + 1, color, { scaleX: 1.3 * size, scaleY: 0.3, alpha: 0.85, originY: 1 }, { scaleX: 0.5 * size, scaleY: 1.1 * size, alpha: 0 }, 750);
    const e = this.s.add.particles(x, y, 'dot', {
      x: { min: -70 * size, max: 70 * size }, y: { min: -20, max: 20 }, speedY: { min: -260, max: -70 }, speedX: { min: -30, max: 30 },
      lifespan: { min: 400, max: 950 }, scale: { start: 0.45, end: 0 }, tint: [color, 0xffffff], blendMode: 'ADD', quantity: 3, frequency: 22,
    }).setDepth(depth + 1);
    this.s.time.delayedCall(420, () => e.stop());
    this.s.time.delayedCall(1500, () => e.destroy());
  }
}
