// Paints the maps built from the tile sheets: the open world, and the gothic and jade halls. Usage: node tools/terrain.ts <map id>
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { ALL_MAPS } from '../content/maps/index.ts';
import { TH, TW, boundsOf, iso } from '../src/core/iso.ts';
import type { Cell, Floor } from '../src/core/types.ts';
import { writeTiles } from './svgkit.ts';

const map = ALL_MAPS.find((m) => m.id === process.argv[2])!, B = boundsOf(map), out = map.theme === 'world';
let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a: number, b: number) => a + rnd() * (b - a);
const pt = (x: number, y: number, z = 0) => { const p = iso(x, y, z); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; };
const ALL = `x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}"`;
const tex = (n: string) => `data:image/png;base64,${readFileSync(`assets/build/tex/${n}.png`).toString('base64')}`;
const stop = (o: number, c: string, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
const grad = (id: string, stops: string) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>`;
const blur = (id: string, sd: string) => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

const SKY = { world: ['#1f6f8c', '#2596a4', '#1b6a86'], gothic: ['#1c1820', '#33191a', '#160e12'], jade: ['#0b2a30', '#0f3d3e', '#071c22'], marble: ['', '', ''], ash: ['', '', ''] }[map.theme];
/** Side art: texture for the lit (left) and shaded (right) faces, how many cells one copy covers, its height, and the colour it fades to. */
const SIDE: Record<string, { l: string; r: string; cells: number; h: number; again?: string; fade: string }> = {
  cliff: { l: 'cliff_l', r: 'cliff_r', cells: 2, h: 96, fade: '#1c3a4a' }, sand: { l: 'sand_l', r: 'sand_r', cells: 2.4, h: 70, fade: '#1f5f70' },
  gothic: { l: 'gothicwall_l', r: 'gothicwall_r', cells: 2.6, h: 82, fade: '#1c1216' }, jade: { l: 'jade_l', r: 'jade_r', cells: 2.6, h: 78, fade: '#071c22' },
};
const SEA = -150;
const styleOf = (f: Floor) => (!out ? map.theme : f.skin === 'sand' ? 'sand' : f.skin === 'stone' && f.x > 60 ? 'jade' : 'cliff');

/** One side of a floor. dir 1 faces left-down, -1 faces right-down. */
function face(x: number, y: number, len: number, z: number, dir: 1 | -1, depth: number, kind: string) {
  const o = iso(x, y, z), w = len * TW, s = SIDE[kind], href = tex(dir === 1 ? s.l : s.r), cw = s.cells * TW;
  let g = `<g transform="matrix(1 ${dir * 0.5} 0 1 ${o.x.toFixed(1)} ${o.y.toFixed(1)})"><clipPath id="k${++n}"><rect width="${w}" height="${depth}"/></clipPath><g clip-path="url(#k${n})"><rect width="${w}" height="${depth}" fill="${s.fade}"/>`;
  for (let row = 0; row * s.h < depth; row++) for (let c = row % 2 ? -0.5 : 0; c * cw < w; c++) {
    // Only the first row has the block's top edge; lower rows start below it
    const cut = row ? 0.3 : 0, h = s.h;
    g += `<svg x="${c * cw}" y="${row * h}" width="${cw + 1}" height="${h + 1}" viewBox="0 ${cut * 100} 100 ${(1 - cut) * 100}" preserveAspectRatio="none"><image href="${href}" width="100" height="100" preserveAspectRatio="none"/></svg>`;
  }
  g += `<rect y="${s.h * 0.4}" width="${w}" height="${depth}" fill="url(#f-${kind})"/>`;
  if (dir === -1) g += `<rect width="${w}" height="${depth}" fill="#02060c" opacity=".2"/>`;
  return `${g}</g></g>`;
}
let n = 0;

function outline(rects: Floor[]) {
  const cells = new Set<string>(), next = new Map<string, string[]>(), add = (a: string, b: string) => next.set(a, [...(next.get(a) ?? []), b]);
  for (const r of rects) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) cells.add(`${x},${y}`);
  for (const c of cells) {
    const [x, y] = c.split(',').map(Number);
    if (!cells.has(`${x},${y - 1}`)) add(`${x},${y}`, `${x + 1},${y}`);
    if (!cells.has(`${x + 1},${y}`)) add(`${x + 1},${y}`, `${x + 1},${y + 1}`);
    if (!cells.has(`${x},${y + 1}`)) add(`${x + 1},${y + 1}`, `${x},${y + 1}`);
    if (!cells.has(`${x - 1},${y}`)) add(`${x},${y + 1}`, `${x},${y}`);
  }
  let d = '';
  const edges: [Cell, Cell][] = [];
  while (next.size) {
    const first = next.keys().next().value!; let cur = first; const loop: string[] = [];
    do { loop.push(cur); const o = next.get(cur)!, to = o.pop()!; if (!o.length) next.delete(cur); const [a, b] = [cur, to].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; }); edges.push([a, b]); cur = to; } while (cur !== first);
    d += `M${loop.map((p) => p.replace(',', ' ')).join('L')}Z`;
  }
  return { d, edges };
}
const flat = (z: number) => `matrix(${TW} ${TH} ${-TW} ${TH} 0 ${-z})`;

const inside = (r: Floor, m = 0) => ({ x: pick(r.x + m, r.x + r.w - m), y: pick(r.y + m, r.y + r.h - m) });
function blots(rects: Floor[], z: number, colors: string[], per: number, a: [number, number], size: [number, number]) {
  let s = '';
  for (const r of rects) for (let i = 0; i < r.w * r.h * per; i++) { const c = inside(r), p = iso(c.x, c.y, z), w = pick(...size); s += `<ellipse cx="${p.x.toFixed()}" cy="${p.y.toFixed()}" rx="${w.toFixed()}" ry="${(w * 0.42).toFixed()}" fill="${colors[Math.floor(rnd() * colors.length)]}" opacity="${pick(...a).toFixed(2)}" filter="url(#soft)"/>`; }
  return s;
}

/** Sand runs down into the sea in a rounded slope with foam at its foot, instead of ending in a wall. */
function beach(rects: Floor[], z: number) {
  if (!rects.length) return '';
  const { d } = outline(rects), N = 14, mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`;
  const ring = (h: number, w: number, color: string, o = 1) => `<g filter="url(#rough)"><path d="${d}" transform="${flat(h)}" fill="${color}" stroke="${color}" stroke-width="${w.toFixed(2)}" stroke-linejoin="round" opacity="${o}"/></g>`;
  let s = ring(SEA - 8, 3.9, '#2f9fae', 0.45) + ring(SEA - 4, 3.2, '#57c3c4', 0.6) + ring(SEA, 2.75, '#f2fffb', 0.9) + ring(SEA + 3, 2.5, '#8fd0c4', 0.9);
  for (let i = 0; i <= N; i++) { const t = i / N; s += ring(SEA + 4 + (z - SEA - 4) * t, 2.3 * (1 - t) ** 0.8, t < 0.25 ? mix([128, 96, 54], [176, 136, 80], t * 4) : mix([176, 136, 80], [220, 184, 120], (t - 0.25) / 0.75)); }
  // The Kraken's arms come up in small coves cut into the slope
  for (const e of map.entities) if (e.kind === 'tentacle') for (const [k, col] of [[1.5, '#a57f4a'], [1.36, '#f2fffb'], [1.22, '#57c3c4'], [1, '#2f9fae'], [0.7, '#24889c']] as const) s += `<g filter="url(#rough)"><ellipse transform="${flat(SEA)}" cx="${e.x + { tentacle1: -0.5, tentacle2: -1.2, tentacle3: -1.45 }[e.art!]!}" cy="${e.y + 0.1}" rx="${(k * 1.15).toFixed(2)}" ry="${(k * 1.15).toFixed(2)}" fill="${col}"/></g>`;
  return s;
}
/** A sunken basin: a broken stone rim and dark water. */
function basin(c: Cell, r: number, z: number, stone: string) {
  return ([[1.24, '#04161a', 0.6], [1.16, stone, 1], [1.02, '#062228', 1], [0.95, '#0f5a66', 1], [0.74, '#0b4350', 0.9], [0.46, '#06262f', 0.9]] as const).map(([k, col, o]) => `<g filter="url(#rough)"><ellipse transform="${flat(z)}" cx="${c.x}" cy="${c.y}" rx="${(r * k).toFixed(2)}" ry="${(r * k).toFixed(2)}" fill="${col}" opacity="${o}"/></g>`).join('')
    + `<ellipse transform="${flat(z)}" cx="${c.x}" cy="${c.y}" rx="${(r * 0.86).toFixed(2)}" ry="${(r * 0.86).toFixed(2)}" fill="none" stroke="#9ff5ea" stroke-width=".05" opacity=".6" stroke-dasharray="1.1 .5"/>`;
}
/** Floors of one height drawn as a single surface. */
function surface(rects: Floor[], id: string, z: number) {
  let s = beach(rects.filter((r) => r.skin === 'sand'), z);
  for (const r of [...rects].sort((a, b) => a.x + a.y - b.x - b.y)) {
    if (r.skin === 'wood' || styleOf(r) === 'sand') continue;
    const depth = out ? z - SEA + 18 : 340, k = styleOf(r);
    s += face(r.x, r.y + r.h, r.w, z, 1, depth, k) + face(r.x + r.w, r.y + r.h, r.h, z, -1, depth, k);
  }
  const groups = new Map<string, Floor[]>();
  for (const r of rects) if (r.skin !== 'wood') { const k = !out ? 'hall' : r.skin === 'stone' ? (r.x > 60 ? 'jade' : 'gothic') : r.skin!; groups.set(k, [...(groups.get(k) ?? []), r]); }
  for (const [skin, list] of groups) {
    const { d, edges } = outline(list), cid = `c${id}${skin}`;
    s += `<clipPath id="${cid}"><path d="${d}" transform="${flat(z)}" clip-rule="evenodd"/></clipPath>`;
    if (skin === 'grass') s += grassTop(list, z, d, edges, cid);
    else if (skin === 'sand') s += sandTop(list, z, d, cid);
    else s += tileTop(list, z, d, cid, out ? skin : map.theme);
  }
  for (const r of rects) if (r.skin === 'wood') s += planks(r, z);
  return s;
}
function grassTop(list: Floor[], z: number, d: string, edges: [Cell, Cell][], cid: string) {
  // The rim of blades hangs over the cliff on the two near sides and stands up on the far ones
  let rim = '';
  for (const [a, b] of edges) {
    const near = b.x < a.x || b.y > a.y;
    for (let i = 0; i < 9; i++) {
      const t = (i + rnd()) / 9, p = iso(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, z), h = near ? pick(8, 24) : -pick(6, 15), w = pick(5, 10);
      rim += `<path d="M${(p.x - w).toFixed(1)} ${(p.y - (near ? 3 : -3)).toFixed(1)}q${w} ${(h * 0.3).toFixed(1)} ${(w + pick(-4, 4)).toFixed(1)} ${h.toFixed(1)}q${(w * 0.3).toFixed(1)} ${(-h * 0.7).toFixed(1)} ${(w * 0.9).toFixed(1)} ${(-h).toFixed(1)}Z" fill="${near ? ['#6f9c14', '#8bb91c', '#5c8a10'][i % 3] : ['#9bc824', '#7fb018'][i % 2]}"/>`;
    }
  }
  let s = `<g clip-path="url(#${cid})"><rect ${ALL} fill="#93bf1c"/>${blots(list, z, ['#c4e034', '#5d9414', '#a9d126', '#4f8a1c'], 0.75, [0.14, 0.34], [60, 190])}`;
  // Every rim first, then every surface, so tracks melt into each other where they meet
  for (const part of [0, 1] as const) for (const p of map.paths ?? []) s += track(p, z, part);
  for (const r of list) for (let i = 0; i < r.w * r.h * 5; i++) {
    const c = inside(r), p = iso(c.x, c.y, z), h = pick(5, 12);
    if ((map.paths ?? []).some((l) => onTrack(l, c, 0.75))) continue;
    s += `<path d="M${p.x.toFixed()} ${p.y.toFixed()}q-1 ${(-h * 0.6).toFixed(1)} ${pick(-5, 0).toFixed(1)} ${-h.toFixed()}M${p.x.toFixed()} ${p.y.toFixed()}q1 ${(-h * 0.5).toFixed(1)} ${pick(1, 5).toFixed(1)} ${(-h * 0.8).toFixed(1)}" fill="none" stroke="${rnd() < 0.6 ? '#5f9414' : '#d6ec4a'}" stroke-width="2" opacity=".6" stroke-linecap="round"/>`;
    if (i % 23 === 0) s += `<circle cx="${p.x.toFixed()}" cy="${p.y.toFixed()}" r="3" fill="${['#fff', '#ffe36b', '#f7a6c8'][i % 3]}"/>`;
  }
  s += `<path d="${d}" transform="${flat(z)}" fill="none" stroke="#3f7410" stroke-width=".5" opacity=".35" filter="url(#thin)"/></g>`;
  return s + rim;
}
const onTrack = (l: Cell[], c: Cell, r: number) => l.some((b, i) => { if (!i) return false; const a = l[i - 1], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y) < r; });
/** A worn dirt track with a ragged rim. */
function track(l: Cell[], z: number, part: 0 | 1) {
  const q = l.map((c) => `${c.x} ${c.y}`), d = `M${q[0]}${l.slice(1).map((c, i) => { const a = l[i], mx = (a.x + c.x) / 2 + (i % 2 ? 0.5 : -0.5), my = (a.y + c.y) / 2 + (i % 2 ? -0.4 : 0.4); return `Q${mx} ${my} ${c.x} ${c.y}`; }).join('')}`;
  const line = (c: string, w: number, o: number, f = 'rough') => `<g filter="url(#${f})"><path d="${d}" transform="${flat(z)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/></g>`;
  if (!part) return line('#5c7f12', 1.6, 0.55) + line('#a07a42', 1.28, 1);
  let s = line('#c9a468', 0.98, 1) + line('#dcbc82', 0.5, 0.6);
  for (let i = 1; i < l.length; i++) for (let k = 0; k < 7; k++) { const t = rnd(), p = iso(l[i - 1].x + (l[i].x - l[i - 1].x) * t + pick(-0.4, 0.4), l[i - 1].y + (l[i].y - l[i - 1].y) * t + pick(-0.4, 0.4), z), r = pick(4, 11); s += `<ellipse cx="${p.x.toFixed()}" cy="${p.y.toFixed()}" rx="${r.toFixed()}" ry="${(r * 0.55).toFixed()}" fill="#8d857a" stroke="#6b5a40" stroke-width="1.6"/><ellipse cx="${(p.x - r * 0.2).toFixed()}" cy="${(p.y - r * 0.18).toFixed()}" rx="${(r * 0.6).toFixed()}" ry="${(r * 0.28).toFixed()}" fill="#bdb4a4"/>`; }
  return s;
}
function sandTop(list: Floor[], z: number, d: string, cid: string) {
  let s = `<g clip-path="url(#${cid})"><rect ${ALL} fill="#dcb878"/>${blots(list, z, ['#f2d79c', '#c09552', '#e8c788', '#b58a4c'], 0.7, [0.16, 0.38], [60, 200])}`;
  for (const r of list) {
    for (let i = 0; i < r.w * r.h * 0.45; i++) { const c = inside(r, 0.5), p = iso(c.x, c.y, z), w = pick(30, 90); s += `<path d="M${p.x.toFixed()} ${p.y.toFixed()}q${(w * 0.3).toFixed()} ${pick(-7, -2).toFixed()} ${(w * 0.5).toFixed()} 0t${(w * 0.5).toFixed()} 0" fill="none" stroke="${rnd() < 0.5 ? '#b08548' : '#f7e2b0'}" stroke-width="2.4" opacity=".5"/>`; }
    for (let i = 0; i < r.w * r.h * 0.3; i++) { const c = inside(r), p = iso(c.x, c.y, z), k = pick(3, 7); s += `<ellipse cx="${p.x.toFixed()}" cy="${p.y.toFixed()}" rx="${k.toFixed(1)}" ry="${(k * 0.6).toFixed(1)}" fill="${['#fff3dc', '#9a8468', '#e89a8a'][i % 3]}" stroke="#8a6a3c" stroke-width="1"/>`; }
  }
  for (const p of (map.paths ?? []).slice(3)) s += `<g filter="url(#rough)"><path d="M${p.map((c) => `${c.x} ${c.y}`).join('L')}" transform="${flat(z)}" fill="none" stroke="#f0d6a0" stroke-width="1" opacity=".5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  // A tide pool where the wreck lies
  const pools: [Cell, number][] = [...map.decor.filter((q) => q.key === 'c_ship').map((q): [Cell, number] => [{ x: q.x - 0.4, y: q.y - 0.4 }, 4.3])];
  for (const [c, r] of pools) for (const [k, col, o] of [[1.22, '#8f6c3c', 0.55], [1.06, '#f4fffb', 0.85], [1, '#3fb0b4', 1], [0.78, '#2590a0', 0.9], [0.5, '#1b7488', 0.7]] as const) s += `<g filter="url(#rough)"><ellipse transform="${flat(z)}" cx="${c.x}" cy="${c.y}" rx="${(r * k).toFixed(2)}" ry="${(r * k * 0.8).toFixed(2)}" fill="${col}" opacity="${o}"/></g>`;
  return `${s}</g>`;
}
function tileTop(list: Floor[], z: number, d: string, cid: string, theme: string) {
  const j = theme === 'jade', m = flat(z);
  let s = `<g clip-path="url(#${cid})"><g transform="${m}"><rect x="-60" y="-60" width="160" height="160" fill="url(#top-${theme})"/></g>`;
  s += blots(list, z, j ? ['#a8fff0', '#0c3f46', '#6fe6d6'] : ['#8a8794', '#0c0b10', '#5a4650'], 0.5, [0.08, 0.24], [60, 180]);
  for (const r of list) for (let i = 0; i < r.w * r.h * 0.22; i++) { const c = inside(r), p = iso(c.x, c.y, z); s += `<rect x="${p.x.toFixed()}" y="${(p.y - 60).toFixed()}" width="${pick(14, 40).toFixed()}" height="${pick(70, 140).toFixed()}" fill="${j ? '#b8fff2' : '#c79a8a'}" opacity="${pick(0.06, j ? 0.2 : 0.12).toFixed(2)}" filter="url(#soft2)"/>`; }
  if (!j) for (const r of list) for (let i = 0; i < r.w * r.h * 0.025; i++) { const c = inside(r, 0.8), p = iso(c.x, c.y, z); s += `<g fill="#6e0d12" opacity=".5"><ellipse cx="${p.x.toFixed()}" cy="${p.y.toFixed()}" rx="${pick(16, 42).toFixed()}" ry="${pick(7, 15).toFixed()}" filter="url(#rough)"/></g>`; }
  s += `<g transform="${m}" fill="none"><path d="${d}" stroke="#000" stroke-width="1.3" opacity=".22" filter="url(#thin)"/><path d="${d}" stroke="${j ? '#14484c' : '#1c1a20'}" stroke-width=".92"/><path d="${d}" stroke="${j ? '#4fb8a8' : '#4c4852'}" stroke-width=".74"/><path d="${d}" stroke="${j ? '#c8fff0' : '#8c8690'}" stroke-width=".07" opacity=".8"/></g>`;
  if (j) for (const q of map.decor) if (q.key === 'j_falls' && list.some((r) => q.x >= r.x && q.x < r.x + r.w && q.y >= r.y && q.y < r.y + r.h)) s += basin({ x: q.x + 0.55, y: q.y + 0.55 }, 1.35, z, '#58a99c');
  if (map.id === 'raid-tide') s += basin({ x: 7.6, y: -2.2 }, 2.6, z, '#3b7f78'); // the Kraken comes up through the floor
  return `${s}</g>`;
}
/** Plank bridge with ropes, running along its longer side away from the land it joins. */
function planks(r: Floor, z: number) {
  const land = (x: number, y: number) => map.floors.some((q) => q !== r && x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) || map.stairs.some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
  const alongX = land(r.x - 1, r.y + 1) || land(r.x + r.w, r.y + 1), long = alongX ? r.w : r.h, wide = alongX ? r.h : r.w;
  const at = (u: number, v: number, h = 0) => pt(alongX ? r.x + u : r.x + v, alongX ? r.y + v : r.y + u, z + h);
  let s = '';
  for (let u = 0.6; u < long; u += 1.6) for (const v of [0.15, wide - 0.15]) { const p = (alongX ? iso(r.x + u, r.y + v, z) : iso(r.x + v, r.y + u, z)); s += `<rect x="${(p.x - 8).toFixed()}" y="${p.y.toFixed()}" width="16" height="${out ? z - SEA + 10 : 120}" fill="#4e3018" stroke="#26170a" stroke-width="3"/>`; }
  const step = 0.34;
  for (let u = -0.05; u < long; u += step) {
    const a = u, b = Math.min(long + 0.05, u + step - 0.03), c = ['#a26a35', '#b57b42', '#93602f', '#c08a4e'][Math.floor(rnd() * 4)], e = pick(-0.06, 0.06);
    s += `<path d="M${at(a, e, -9)}L${at(b, e, -9)}L${at(b, wide + e, -9)}L${at(a, wide + e, -9)}Z" fill="#3e2611"/><path d="M${at(a, e)}L${at(b, e)}L${at(b, wide + e)}L${at(a, wide + e)}Z" fill="${c}" stroke="#4a2d14" stroke-width="2.4"/><path d="M${at(a + 0.1, 0.2)}L${at(a + 0.12, wide - 0.3)}" stroke="#6d4420" stroke-width="1.8" opacity=".6"/>`;
  }
  for (const v of [0.1, wide - 0.1]) {
    for (let u = 0; u <= long; u += long / Math.max(1, Math.round(long / 1.7))) s += `<path d="M${at(u, v)}L${at(u, v, 46)}" stroke="#2c1a0b" stroke-width="13" stroke-linecap="round"/><path d="M${at(u, v)}L${at(u, v, 46)}" stroke="#8d5b2c" stroke-width="8" stroke-linecap="round"/>`;
    s += `<path d="M${at(0, v, 40)}Q${at(long / 2, v, 22)} ${at(long, v, 40)}" fill="none" stroke="#3a2712" stroke-width="7"/><path d="M${at(0, v, 40)}Q${at(long / 2, v, 22)} ${at(long, v, 40)}" fill="none" stroke="#d2ae72" stroke-width="3.600"/>`;
  }
  return s;
}
function steps() {
  let s = '';
  for (const t of map.stairs) {
    const k = (out ? 'cliff' : map.theme) as 'cliff' | 'gothic' | 'jade', c = { cliff: ['#a59a8c', '#d6cbb8', '#5a5048'], gothic: ['#4a4650', '#7a7480', '#17151a'], jade: ['#4aa79a', '#b6f5e4', '#0f3d42'] }[k], N = 6;
    for (let i = 0; i < N; i++) {
      const x = t.x + (t.w * i) / N, w = t.w / N, z = t.fromZ + ((t.toZ - t.fromZ) * (i + 1)) / (N + 1), up = Math.abs(t.toZ - t.fromZ) / (N + 1);
      s += face(x, t.y + t.h, w, z, 1, out ? z - SEA + 18 : 260, k);
      s += `<path d="M${pt(x, t.y, z)}L${pt(x + w, t.y, z)}L${pt(x + w, t.y + t.h, z)}L${pt(x, t.y + t.h, z)}Z" fill="${c[0]}"/><path d="M${pt(x + w, t.y, z)}L${pt(x + w, t.y + t.h, z)}L${pt(x + w, t.y + t.h, z - up)}L${pt(x + w, t.y, z - up)}Z" fill="${c[2]}"/><path d="M${pt(x + w, t.y, z)}L${pt(x + w, t.y + t.h, z)}" stroke="${c[1]}" stroke-width="3"/>`;
      for (let q = 0; q < 4; q++) { const y = t.y + ((q + (i % 2) * 0.5) * t.h) / 4; if (q || i % 2) s += `<path d="M${pt(x, y, z)}L${pt(x + w, y, z)}L${pt(x + w, y, z - up)}" fill="none" stroke="${c[2]}" stroke-width="1.8" opacity=".7"/>`; }
    }
  }
  return s;
}

/** What lies around the floors: open sea outside, a dim abyss with sunken halls inside. */
function around() {
  let s = `<rect ${ALL} fill="url(#deep)"/>`;
  const haze = out ? ['#3fc0bc', '#155a78', '#7fe0cf', '#0f4c6c'] : map.theme === 'jade' ? ['#1f8f86', '#0a2c34', '#46d8c0', '#041418'] : ['#7a2a1c', '#120c12', '#b04a1c', '#2e2430'];
  for (let i = 0; i < 90; i++) s += `<ellipse cx="${pick(B.x, B.x + B.w).toFixed()}" cy="${pick(B.y, B.y + B.h).toFixed()}" rx="${pick(180, 560).toFixed()}" ry="${pick(50, 150).toFixed()}" fill="${haze[i % 4]}" opacity="${pick(0.1, 0.26).toFixed(2)}" filter="url(#fog)"/>`;
  if (out) {
    const shore = [...map.floors, ...(map.isles ?? [])].filter((r) => r.skin !== 'wood');
    for (const [w, c, o] of [[7, '#4fd0c4', 0.3], [4, '#7fe6d2', 0.36], [2, '#c8fff0', 0.4]] as const) for (const zs of [shore.filter((r) => !r.z), shore.filter((r) => r.z)]) s += `<g filter="url(#shore)"><path d="${outline(zs).d}" transform="${flat(SEA)}" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" opacity="${o}"/></g>`;
    for (let i = 0; i < B.w * B.h / 15000; i++) { const x = pick(B.x, B.x + B.w), y = pick(B.y, B.y + B.h), w = pick(24, 90); s += `<path d="M${x.toFixed()} ${y.toFixed()}q${(w / 4).toFixed()} ${pick(-9, -4).toFixed()} ${(w / 2).toFixed()} 0t${(w / 2).toFixed()} 0" fill="none" stroke="${rnd() < 0.55 ? '#bff5ec' : '#0d4e6c'}" stroke-width="${pick(1.6, 3.4).toFixed(1)}" stroke-linecap="round" opacity="${pick(0.2, 0.6).toFixed(2)}"/>`; }
    for (const zs of [shore.filter((r) => !r.z), shore.filter((r) => r.z)]) s += `<g filter="url(#rough)"><path d="${outline(zs).d}" transform="${flat(SEA)}" fill="none" stroke="#f0fffa" stroke-width=".5" stroke-linejoin="round" opacity=".85"/><path d="${outline(zs).d}" transform="${flat(SEA)}" fill="none" stroke="#eafff8" stroke-width="1.7" stroke-dasharray="1.6 .9 .5 1.2" stroke-linejoin="round" opacity=".35"/></g>`;
    return s;
  }
  // Sunken halls far below
  for (const [z, count, o] of [[-460, 12, 0.62], [-270, 8, 0.38]] as const) {
    const list: Floor[] = Array.from({ length: count }, (_, i) => { const x = pick(B.x + 150, B.x + B.w - 150), y = B.y + ((i + rnd()) / count) * B.h; return { x: Math.round((x / TW + y / TH) / 2), y: Math.round((y / TH - x / TW) / 2), w: Math.round(pick(5, 10)), h: Math.round(pick(5, 10)), z }; });
    for (const r of list) s += face(r.x, r.y + r.h, r.w, z, 1, 300, map.theme) + face(r.x + r.w, r.y + r.h, r.h, z, -1, 300, map.theme);
    const { d } = outline(list); s += `<clipPath id="sk${count}"><path d="${d}" transform="${flat(z)}"/></clipPath>${tileTop(list, z, d, `sk${count}`, map.theme)}<rect ${ALL} fill="${SKY[2]}" opacity="${o}"/>`;
    for (let i = 0; i < 22; i++) s += `<ellipse cx="${pick(B.x, B.x + B.w).toFixed()}" cy="${pick(B.y, B.y + B.h).toFixed()}" rx="${pick(160, 420).toFixed()}" ry="${pick(40, 110).toFixed()}" fill="${haze[i % 2 ? 0 : 1]}" opacity=".24" filter="url(#fog)"/>`;
  }
  return s;
}
/** Tall wall behind the last room. */
function wall() {
  if (out) return '';
  const r = map.floors.at(-1)!, H = 430;
  return face(r.x, r.y + r.h, r.h, H, -1, H + 20, map.theme) + face(r.x, r.y, r.w, H, 1, H + 20, map.theme);
}

const pattern = (t: string) => `<pattern id="top-${t}" width="3" height="3" patternUnits="userSpaceOnUse"><image href="${tex(`${t === 'gothic' ? 'gothicwall' : t}_top`)}" width="3.010" height="3.010" preserveAspectRatio="none"/></pattern>`;
const zs = [...new Set(map.floors.map((r) => r.z))].sort((a, b) => b - a);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${B.w}" height="${B.h}" viewBox="${B.x} ${B.y} ${B.w} ${B.h}"><defs>${grad('deep', stop(0, SKY[0]) + stop(0.5, SKY[1]) + stop(1, SKY[2]))}
${Object.entries(SIDE).map(([k, v]) => grad(`f-${k}`, stop(0, v.fade, 0) + stop(out ? 0.5 : 0.34, v.fade, out ? 0.5 : 0.62) + stop(1, v.fade, out ? 0.8 : 1))).join('')}${pattern('gothic')}${pattern('jade')}
${blur('soft', '18 9')}${blur('soft2', '7 16')}${blur('fog', '70 28')}${blur('shore', '34 18')}<filter id="thin" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".2"/></filter>
<filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="26" xChannelSelector="R" yChannelSelector="G"/></filter></defs>
${around()}${wall()}${zs.map((z, i) => surface((map.isles ?? []).filter((r) => r.z === z), `i${i}`, z)).join('')}${zs.map((z, i) => surface(map.floors.filter((r) => r.z === z), `z${i}`, z) + (i === 0 ? steps() : '')).join('')}</svg>`;
const browser = await chromium.launch({ channel: 'chrome' });
await writeTiles(browser, map.id, B, svg);
await browser.close();
