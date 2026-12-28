import type Phaser from 'phaser';
import { legible } from '../view.ts';

/** Speech bubble whose tail points at x, just below y. */
export function speak(s: Phaser.Scene, x: number, y: number, text: string, ms: number) {
  const t = s.add.text(0, 0, text, { fontFamily: '"Noto Sans"', fontStyle: '800', fontSize: '27px', color: '#2a1c14', align: 'center' }).setOrigin(0.5);
  const w = t.width + 48, h = t.height + 30;
  const g = s.add.graphics().fillStyle(0xfffaf0, 0.97).lineStyle(4, 0x5a3a20).fillRoundedRect(-w / 2, -h / 2, w, h, 18).strokeRoundedRect(-w / 2, -h / 2, w, h, 18)
    .fillTriangle(-14, h / 2 - 3, 14, h / 2 - 3, -4, h / 2 + 20).lineBetween(-14, h / 2, -4, h / 2 + 20).lineBetween(14, h / 2, -4, h / 2 + 20);
  // Kept inside the screen when the speaker is near its edge
  const k = legible(s, 24), v = s.cameras.main.worldView, half = (w * k) / 2 + 12;
  if (v.width > half * 2 && x > v.x && x < v.right) x = Math.max(v.x + half, Math.min(v.right - half, x));
  const c = s.add.container(x, y, [g, t]).setDepth(6000).setScale(0.6).setAlpha(0);
  s.tweens.add({ targets: c, scale: k, alpha: 1, duration: 180, ease: 'Back.easeOut' });
  s.tweens.add({ targets: c, alpha: 0, delay: ms, duration: 200, onComplete: () => c.destroy() });
}
