// Draws the dungeon architecture as SVG and rasterises it with the installed Chrome.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { ALL_MAPS } from '../content/maps/index.ts';
import { TH, TW, boundsOf, iso } from '../src/core/iso.ts';
import type { Floor } from '../src/core/types.ts';
import { writeTiles } from './svgkit.ts';

// Marble maps, one per process: node tools/backdrop.ts <map id>
const level = ALL_MAPS.find((m) => m.id === process.argv[2])!, gate = level.id === 'gate';
const B = boundsOf(level);

const relief = `data:image/png;base64,${readFileSync('assets/build/props/relief.png').toString('base64')}`;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a: number, b: number) => a + rnd() * (b - a);
const pt = (x: number, y: number, z = 0) => { const p = iso(x, y, z); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; };

/** Closed outline(s) of the union of rectangles, in grid space. */
function outline(rects: Floor[]): string {
  const cells = new Set<string>();
  for (const r of rects) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) cells.add(`${x},${y}`);
  const next = new Map<string, string[]>();
  const add = (a: string, b: string) => next.set(a, [...(next.get(a) ?? []), b]);
  for (const c of cells) {
    const [x, y] = c.split(',').map(Number);
    if (!cells.has(`${x},${y - 1}`)) add(`${x},${y}`, `${x + 1},${y}`);
    if (!cells.has(`${x + 1},${y}`)) add(`${x + 1},${y}`, `${x + 1},${y + 1}`);
    if (!cells.has(`${x},${y + 1}`)) add(`${x + 1},${y + 1}`, `${x},${y + 1}`);
    if (!cells.has(`${x - 1},${y}`)) add(`${x},${y + 1}`, `${x},${y}`);
  }
  let d = '';
  while (next.size) {
    const first = next.keys().next().value!;
    let cur = first;
    const loop: string[] = [];
    do {
      loop.push(cur);
      const outs = next.get(cur)!;
      const n = outs.pop()!;
      if (!outs.length) next.delete(cur);
      cur = n;
    } while (cur !== first);
    d += `M${loop.map((p) => p.replace(',', ' ')).join('L')}Z`;
  }
  return d;
}

const DEPTH = 330;
/** Wall below a floor edge. `dir` 1: faces left-down, -1: faces right-down. */
function face(x: number, y: number, len: number, z: number, dir: 1 | -1, depth = DEPTH): string {
  const o = iso(x, y, z), w = len * TW;
  let s = `<g transform="matrix(1 ${dir * 0.5} 0 1 ${o.x} ${o.y})">`;
  s += `<rect width="${w}" height="${depth}" fill="url(#${dir === 1 ? 'wallL' : 'wallR'})"/>`;
  for (let r = 0; r < 6; r++) for (let c = -(r % 2) * 0.5; c < len / 1.5; c++) {
    const bx = Math.max(0, c * 96), bw = Math.min(w, (c + 1) * 96) - bx;
    if (bw > 4) s += `<rect x="${bx + 1}" y="${44 + r * 46}" width="${bw - 2}" height="44" fill="#8fb4d8" opacity="${(pick(0.01, 0.07) * (1 - r / 7)).toFixed(3)}"/><path d="M${bx} ${44 + r * 46}h${bw}" stroke="#05080e" stroke-width="2" opacity=".55"/>`;
  }
  s += `<rect width="${w}" height="9" fill="#55657f"/><rect y="9" width="${w}" height="4" fill="#0a0f18"/>`;
  s += `<rect y="13" width="${w}" height="26" fill="#241a14"/><rect y="13" width="${w}" height="26" fill="url(#key)"/>`;
  s += `<rect y="13" width="${w}" height="2.5" fill="#c08a45"/><rect y="37" width="${w}" height="2.5" fill="#8a5c2c"/><rect y="39.500" width="${w}" height="9" fill="#04070c" opacity=".5"/>`;
  if (len >= 3) for (let c = 0; c <= len; c += len >= 6 ? 3 : len) { // pilasters and gold reliefs
    const px = Math.min(w - 24, Math.max(0, c * TW - 12));
    s += `<rect x="${px}" y="40" width="24" height="${depth - 40}" fill="#2c3a52"/><rect x="${px}" y="40" width="4" height="${depth - 40}" fill="#53678a" opacity=".6"/><rect x="${px + 20}" y="40" width="4" height="${depth - 40}" fill="#080d16" opacity=".7"/><rect x="${px - 4}" y="40" width="32" height="13" fill="#a87436"/>`;
    if (c + 3 <= len) s += `<image href="${relief}" x="${c * TW + 44}" y="64" width="${3 * TW - 88}" height="72" preserveAspectRatio="none" opacity=".62"/>`;
  }
  s += `<rect width="${w}" height="1.8" fill="#9fb6d2"/></g>`;
  return s;
}

function platform(rects: Floor[], id: string): string {
  if (!rects.length) return '';
  const z = rects[0].z;
  let s = '';
  for (const r of [...rects].sort((a, b) => a.x + a.y - b.x - b.y)) {
    s += `<g mask="url(#sink)">${face(r.x, r.y + r.h, r.w, z, 1)}${face(r.x + r.w, r.y + r.h, r.h, z, -1)}</g>`;
    s += `<path d="M${pt(r.x, r.y, z)}L${pt(r.x + r.w, r.y, z)}L${pt(r.x + r.w, r.y + r.h, z)}L${pt(r.x, r.y + r.h, z)}Z" fill="#33415a"/>`;
  }
  const d = outline(rects), m = `matrix(${TW} ${TH} ${-TW} ${TH} 0 ${-z})`;
  const big = `x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}"`;
  s += `<clipPath id="c${id}"><path d="${d}" transform="${m}" clip-rule="evenodd"/></clipPath>
  <mask id="i${id}" maskUnits="userSpaceOnUse" ${big}><g transform="${m}" fill="none" stroke-linejoin="miter"><path d="${d}" stroke="#fff" stroke-width=".92"/><path d="${d}" stroke="#000" stroke-width=".62"/></g></mask>
  <g clip-path="url(#c${id})"><rect ${big} fill="url(#marble)"/>`;
  for (const r of rects) {
    for (let i = 0; i < r.w * r.h * 0.5; i++) { // soft tonal patches
      const p = iso(pick(r.x, r.x + r.w), pick(r.y, r.y + r.h), z);
      s += `<ellipse cx="${p.x}" cy="${p.y}" rx="${pick(40, 130)}" ry="${pick(18, 55)}" fill="${rnd() < 0.5 ? '#6d86a8' : '#121a2a'}" opacity="${pick(0.08, 0.2).toFixed(2)}" filter="url(#soft)"/>`;
    }
    for (let i = 0; i < r.w * r.h * 0.26; i++) { // polished reflections
      const p = iso(pick(r.x, r.x + r.w), pick(r.y, r.y + r.h), z);
      s += `<rect x="${p.x}" y="${p.y - 60}" width="${pick(14, 44)}" height="${pick(70, 150)}" fill="#9cc4e6" opacity="${pick(0.12, 0.26).toFixed(2)}" filter="url(#soft2)"/>`;
    }
    for (let x = r.x + 3; x < r.x + r.w; x += 3) s += `<path d="M${pt(x, r.y, z)}L${pt(x, r.y + r.h, z)}" stroke="#0d1420" stroke-width="2.2" opacity=".5"/>`;
    for (let y = r.y + 3; y < r.y + r.h; y += 3) s += `<path d="M${pt(r.x, y, z)}L${pt(r.x + r.w, y, z)}" stroke="#0d1420" stroke-width="2.2" opacity=".5"/>`;
    for (let i = 0; i < r.w * r.h * 0.2; i++) { // veins
      let x = pick(r.x, r.x + r.w), y = pick(r.y, r.y + r.h), v = `M${pt(x, y, z)}`;
      const a = pick(0, 6.28); // a wandering line with one side branch
      for (let k = 0; k < 6; k++) {
        x += Math.cos(a) * 0.32 + pick(-0.16, 0.16); y += Math.sin(a) * 0.32 + pick(-0.16, 0.16); v += `L${pt(x, y, z)}`;
        if (k === 2) v += `L${pt(x + Math.cos(a + 0.9) * 0.6, y + Math.sin(a + 0.9) * 0.6, z)}M${pt(x, y, z)}`;
      }
      s += `<path d="${v}" fill="none" stroke="${rnd() < 0.55 ? '#a9c3de' : '#0c1220'}" stroke-width="${pick(0.7, 1.6).toFixed(1)}" stroke-linejoin="round" opacity=".26"/>`;
    }
  }
  s += `<rect ${big} fill="#8d7357" mask="url(#i${id})"/><g transform="${m}" fill="none"><path d="${d}" stroke="#0a0e16" stroke-width=".96" opacity="0"/></g>`;
  s += `<g transform="${m}"><path d="${d}" fill="none" stroke="#a9bfda" stroke-width=".07" opacity=".8"/></g>`;
  s += `<rect ${big} filter="url(#grain)" opacity=".22" style="mix-blend-mode:soft-light"/></g>`;
  return s;
}

function stairs(): string {
  let s = '';
  for (const t of level.stairs) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x = t.x + (t.w * i) / n, w = t.w / n, z = t.fromZ + ((t.toZ - t.fromZ) * (i + 1)) / (n + 1);
      const step = Math.abs(t.toZ - t.fromZ) / (n + 1);
      s += `<g mask="url(#sink)">${face(x, t.y + t.h, w, z, 1, 200)}</g>`;
      s += `<path d="M${pt(x, t.y, z)}L${pt(x + w, t.y, z)}L${pt(x + w, t.y + t.h, z)}L${pt(x, t.y + t.h, z)}Z" fill="#40516c"/>`;
      for (let k = 0; k < 5; k++) { const q = iso(x + w * rnd(), t.y + t.h * rnd(), z); s += `<ellipse cx="${q.x}" cy="${q.y}" rx="16" ry="4" fill="${k % 2 ? '#9cc4e6' : '#0f1828'}" opacity=".22"/>`; }
      s += `<path d="M${pt(x + w, t.y, z)}L${pt(x + w, t.y + t.h, z)}L${pt(x + w, t.y + t.h, z - step)}L${pt(x + w, t.y, z - step)}Z" fill="#161f2f"/>`;
      s += `<path d="M${pt(x + w, t.y, z)}L${pt(x + w, t.y + t.h, z)}" stroke="#b7cbe3" stroke-width="2"/>`;
    }
  }
  return s;
}

function abyss(): string {
  let s = `<rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="url(#deep)"/>`;
  for (let i = 0; i < 46; i++) { // distant colonnades
    const x = pick(B.x, B.x + B.w), y = pick(B.y + 100, B.y + B.h), h = pick(260, 560), w = pick(34, 62), o = pick(0.25, 0.6).toFixed(2);
    s += `<g opacity="${o}"><rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="url(#pillar)"/><rect x="${x - 10}" y="${y - h - 16}" width="${w + 20}" height="18" fill="#26364f"/><rect x="${x - 4}" y="${y - h * 0.18}" width="${w + 8}" height="7" fill="#7b5a30"/></g>`;
  }
  for (let i = 0; i < 70; i++) s += `<ellipse cx="${pick(B.x, B.x + B.w)}" cy="${pick(B.y, B.y + B.h)}" rx="${pick(160, 480)}" ry="${pick(50, 150)}" fill="${['#1c7f95', '#27506f', '#0b1322', '#2fb8c4'][i % 4]}" opacity="${pick(0.1, 0.26).toFixed(2)}" filter="url(#fog)"/>`;
  return s;
}

/** Tall wall behind the boss room, fading into the dark at its far end. */
function backWall(): string {
  const H = 520, r = gate ? { x: -9, y: -14, w: 22, h: 6 } : level.floors.at(-1)!, end = iso(r.x + r.w, r.y).x;
  return `<defs><linearGradient id="ends" gradientUnits="userSpaceOnUse" x1="${end - 1820}" y1="0" x2="${end}" y2="0">${stop(0, '#fff')}${stop(0.86, '#fff')}${stop(1, '#000')}</linearGradient><mask id="mend" maskUnits="userSpaceOnUse" x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}"><rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="url(#ends)"/></mask></defs><g mask="url(#mend)">${face(r.x, r.y + r.h, r.h, H, -1, H + 40)}${face(r.x, r.y, r.w, H, 1, H + 40)}</g>`;
}

// Scenery below the playable level: sunken courts and terraces, never walkable.
const sunk = (z: number, r: number[][]): Floor[] => r.map(([x, y, w, h]) => ({ x, y, w, h, z }));
const veil = (c: string, o: number) => `<rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="${c}" opacity="${o}"/>`;
const mist = (n: number, o: number) => Array.from({ length: n }, (_, i) => `<ellipse cx="${pick(B.x, B.x + B.w).toFixed()}" cy="${pick(B.y, B.y + B.h).toFixed()}" rx="${pick(120, 380).toFixed()}" ry="${pick(40, 110).toFixed()}" fill="${['#1f9db0', '#0b1626', '#2b6f93'][i % 3]}" opacity="${o}" filter="url(#fog)"/>`).join('');
/** Sunken terraces around a map that has no hand-placed ones. */
const around = (z: number, n: number) => sunk(z, Array.from({ length: n }, (_, i) => { const p = { x: pick(B.x + 200, B.x + B.w - 200), y: ((i + rnd()) / n) * B.h + B.y }; return [Math.round((p.x / TW + p.y / TH) / 2), Math.round((p.y / TH - p.x / TW) / 2), Math.round(pick(5, 9)), Math.round(pick(5, 9))]; }));
const court = () => !gate ? platform(around(-420, 14), 'x') + veil('#0c1b2c', 0.5) + mist(40, 0.22) + platform(around(-250, 9), 'y') + veil('#12263c', 0.3) + mist(30, 0.2) : platform(sunk(-420, [[-14, -8, 14, 12], [-10, 8, 11, 14], [4, 22, 13, 9], [22, 6, 12, 12], [16, -8, 12, 11], [-6, -22, 12, 10], [24, 20, 10, 12], [10, 32, 12, 8], [16, -22, 12, 10]]), 'x') + veil('#0c1b2c', 0.5) + mist(40, 0.22)
  + platform(sunk(-230, [[-8, 1, 7, 7], [-4, 13, 6, 9], [22, 12, 7, 5], [22, 0, 6, 8], [14, -6, 6, 8], [-3, -8, 4, 6], [12, 22, 8, 5], [4, 26, 5, 6], [24, 22, 6, 6], [16, -16, 7, 6]]), 'y') + veil('#12263c', 0.26) + mist(30, 0.2);

const all = level.floors;
const upper = all.filter((f) => f.z === 0), lower = all.filter((f) => f.z !== 0);
const grad = (id: string, stops: string, extra = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${extra}>${stops}</linearGradient>`;
const stop = (o: number, c: string, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
const blur = (id: string, sd: string) => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${B.w}" height="${B.h}" viewBox="${B.x} ${B.y} ${B.w} ${B.h}"><defs>
${grad('deep', stop(0, '#16263c') + stop(0.55, '#0f2234') + stop(1, '#0a1522'))}
${grad('pillar', stop(0, '#22334c') + stop(1, '#0d1a2a'))}
${grad('marble', stop(0, '#465873') + stop(0.5, '#4a5e7b') + stop(1, '#40526d'))}
${grad('wallL', stop(0, '#263247') + stop(0.5, '#182133') + stop(1, '#0c1524'))}
${grad('wallR', stop(0, '#1a2436') + stop(0.5, '#111a29') + stop(1, '#0a121f'))}
${grad('fade', stop(0, '#fff') + stop(1, '#fff'))}
<mask id="sink" maskUnits="userSpaceOnUse" x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}"><rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="#fff"/></mask>
<pattern id="key" width="26" height="26" patternUnits="userSpaceOnUse" y="13"><path d="M0 21H21V6H7V15H14V11" fill="none" stroke="#c98f47" stroke-width="2.6"/></pattern>
${blur('soft', '16 9')}${blur('soft2', '7 16')}${blur('fog', '60 26')}
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .024" numOctaves="4" seed="3"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="0" intercept="1"/><feFuncR type="linear" slope="1.7" intercept="-.35"/><feFuncG type="linear" slope="1.7" intercept="-.35"/><feFuncB type="linear" slope="1.7" intercept="-.35"/></feComponentTransfer></filter>
</defs>${abyss()}${court()}${backWall()}${platform(upper, 'a')}${stairs()}${platform(lower, 'b')}</svg>`;

/** The ash halls are the same marble with its blues turned to dried-blood red; gold stays gold. */
const ash = (text: string) => text.replace(/#([0-9a-f]{6})\b/g, (all, h: string) => {
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx === mn || b <= r || b < g * 0.9) return all;
  const lum = mx * 0.9, low = mn * 0.62;
  return `#${[lum, low, low * 1.16].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
});
const browser = await chromium.launch({ channel: 'chrome' });
await writeTiles(browser, level.id, B, level.theme === 'ash' ? ash(svg) : svg);
await browser.close();
