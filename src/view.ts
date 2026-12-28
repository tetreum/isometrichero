import type Phaser from 'phaser';

/** How much of the world shows for a window of this size. The canvas always has the window's shape: wide screens show 1080 units of height, phones less so that figures stay big enough to tap. */
export function sizeFor(w: number, h: number) {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  if (w >= h) { const H = clamp(h * 1.9, 720, 1080); return { width: Math.round((H * w) / h), height: Math.round(H) }; }
  const W = clamp(w * 2.2, 800, 1080);
  return { width: Math.round(W), height: Math.round((W * h) / w) };
}
/** World units per screen pixel. */
export const unit = (s: Phaser.Scene) => s.scale.width / Math.max(1, s.scale.displaySize.width);
/** Text drawn in the world is enlarged on small screens until it is about 13 px tall. */
export const legible = (s: Phaser.Scene, px: number) => Math.max(1, Math.min(1.6, (13 * unit(s)) / px));

export function fit(game: Phaser.Game, box: HTMLElement) {
  let last = '';
  const go = () => { const { width, height } = sizeFor(box.clientWidth || 1, box.clientHeight || 1), key = `${width}x${height}`; if (key !== last) { last = key; game.scale.setGameSize(width, height); } };
  new ResizeObserver(go).observe(box);
  go();
}
