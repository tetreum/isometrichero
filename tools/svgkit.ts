// Shared SVG helpers: painted-looking volume, and rendering frames to PNG with the installed Chrome.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Browser } from 'playwright-core';

export const KIT = `<filter id="b1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.3"/></filter><filter id="b2" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3"/></filter><filter id="b5" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7"/></filter><filter id="b9" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="16"/></filter>`;
export const lin = (id: string, stops: [number, string][], x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
export const rad = (id: string, stops: [number, string][], cx = 0.5, cy = 0.5, r = 0.6) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient>`;
let n = 0;
/** A shape with soft shade on its lower right, light on its upper left, and an outline. `k` is the size of the shading. */
export function solid(d: string, fill: string, o: { hi?: string; lo?: string; line?: string; k?: number; w?: number; inner?: string } = {}) {
  const { hi = '#ffffff', lo = '#1a1420', line = '#241a20', k = 6, w = 2.4, inner = '' } = o, id = `k${n++}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><g clip-path="url(#${id})" fill="none">${inner}`
    + `<path d="${d}" stroke="${lo}" stroke-width="${k * 2}" opacity=".6" filter="url(#b2)" transform="translate(${k * 0.45} ${k * 0.55})" style="mix-blend-mode:multiply"/>`
    + `<path d="${d}" stroke="${hi}" stroke-width="${k * 0.7}" opacity=".75" filter="url(#b1)" transform="translate(${k * 0.35} ${k * 0.4})" stroke-dasharray="none" style="mix-blend-mode:screen" clip-path="url(#${id})"/></g>`
    + `<path d="${d}" fill="none" stroke="${line}" stroke-width="${w}" stroke-linejoin="round"/>`;
}
export async function render(b: Browser, path: string, w: number, h: number, body: string) {
  mkdirSync(dirname(path), { recursive: true });
  const p = await b.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h) } });
  await p.setContent(`<style>body{margin:0;background:transparent}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`, { waitUntil: 'load' });
  await p.screenshot({ path, omitBackground: true });
  await p.close();
}
/** Frames laid out on a grid; each is clipped to its cell. */
export const grid = (cols: number, w: number, h: number, frames: string[]) =>
  frames.map((f, i) => `<svg x="${(i % cols) * w}" y="${Math.floor(i / cols) * h}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${f}</svg>`).join('');

import { rmSync, writeFileSync } from 'node:fs';
import { TILE } from '../src/core/iso.ts';
import type { Rect } from '../src/core/iso.ts';
/** Draws a whole map as JPG tiles. Chrome drops masks and filters on very large SVGs, so each tile is its own page. */
export async function writeTiles(b: Browser, id: string, B: Rect, svg: string) {
  const dir = `assets/build/maps/${id}`;
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  // Masks and filters over the whole map are too big for Chrome, which then silently leaves parts out. Each tile gets its own size.
  const all = `x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}"`;
  const near = (s: string, x: number, y: number) => { const own = `x="${x - 64}" y="${y - 64}" width="${TILE + 128}" height="${TILE + 128}"`; return s.replace(/<mask [^>]*>|<rect [^>]*(?:filter|mask)=[^>]*>|<filter [^>]*>/g, (t) => t.replace(all, own)); };
  const jobs = Array.from({ length: (B.w / TILE) * (B.h / TILE) }, (_, i) => [i % (B.w / TILE), Math.floor(i / (B.w / TILE))]);
  await Promise.all(Array.from({ length: 3 }, async () => {
    const p = await b.newPage({ viewport: { width: TILE, height: TILE } });
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const part = near(svg, B.x + j[0] * TILE, B.y + j[1] * TILE).replace(/width="\d+" height="\d+" viewBox="[^"]+"/, `width="${TILE}" height="${TILE}" viewBox="${B.x + j[0] * TILE} ${B.y + j[1] * TILE} ${TILE} ${TILE}"`);
      await p.setContent(`<style>body{margin:0}svg{display:block}</style>${part}`, { waitUntil: 'load' });
      // Accept a tile only when two captures in a row are the same
      let was: Uint8Array = new Uint8Array();
      for (let n = 0; n < 6; n++) { const now = await p.screenshot({ type: 'jpeg', quality: 93 }); if (now.equals(was)) break;  was = now; }
      writeFileSync(`${dir}/${j[0]}_${j[1]}.jpg`, was);
    }
    await p.close();
  }));
  console.log(id, B.w, 'x', B.h);
}
