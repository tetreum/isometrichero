// Draws the characters the sheets do not have: the winged reaper (reaper.ts) and the prisoner's cloak and chains.
// Run tools/people.py first.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { REAPER_DEFS, RH, RW, reaperSheet } from './reaper.ts';
import { KIT, grid, lin, render, solid } from './svgkit.ts';

const png = (p: string) => `data:image/png;base64,${readFileSync(p).toString('base64')}`;
const rot = (x: number, y: number, a: number, s: string) => `<g transform="translate(${x} ${y}) rotate(${a})">${s}</g>`;

const along = (a: number[], b: number[], c: number[], k: number): [number, number][] => Array.from({ length: k }, (_, i) => { const t = i / (k - 1), u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; });
// ---------- prisoner ----------
const chain = (pts: [number, number][]) => pts.map(([x, y], i) => rot(x, y, (i % 2 ? 90 : 0) + 60, '<ellipse rx="6.500" ry="4.300" fill="none" stroke="#1d2027" stroke-width="5"/><ellipse rx="6.500" ry="4.300" fill="none" stroke="#9aa6b8" stroke-width="2.6"/>')).join('');
function prisoner(i: number, bound: boolean) {
  const cloak = 'M150 172C162 164 178 168 190 178 202 174 212 178 220 188 230 200 236 214 238 232L226 228 220 246 206 236 192 254 178 240 160 248 154 232 138 234C134 212 138 188 150 172Z', y = Math.sin((i / 8) * Math.PI * 2) * 1.2;
  let s = `<image href="${png('assets/sheets2x/prisoner_body.png')}" x="${-336 * i}" y="0" width="${336 * 8}" height="516"/>`;
  s += `<g transform="translate(0 ${y})">${solid(cloak, 'url(#wool)', { hi: '#fff6df', lo: '#6b5a48', line: '#2b2320', k: 4 })}<path d="M156 178C164 200 166 222 160 240M182 176C186 200 188 224 184 246M210 180C214 200 214 222 208 244" fill="none" stroke="#7d6a55" stroke-width="3" opacity=".65"/>${solid('M178 168C186 162 200 164 204 172 200 182 186 184 178 178Z', '#8a5a34', { k: 3 })}</g>`;
  // An anxious mouth in place of the smirk
  s += `<ellipse cx="196" cy="149" rx="17" ry="10" fill="#f3b795" filter="url(#b1)"/><ellipse cx="196" cy="149" rx="14" ry="8" fill="#f3b795"/><path d="M189 152C194 147 200 147 204 151" fill="none" stroke="#8e3b34" stroke-width="3" stroke-linecap="round"/><path d="M193 157C197 156 200 156 202 157" fill="none" stroke="#c98468" stroke-width="2" stroke-linecap="round"/>`;
  if (bound) {
    const cuff = (x: number, yy: number, a: number) => rot(x, yy, a, solid('M-15 -9H15V9H-15Z', '#7d8798', { hi: '#fff', lo: '#1c2028', line: '#14161c', k: 4 }) + '<circle r="3" fill="#20242c"/>');
    s += chain(along([140, 268], [150, 420], [66, 462], 17)) + chain(along([234, 284], [262, 400], [290, 462], 13)) + cuff(140, 256, 35) + cuff(233, 274, 60);
    for (const [x, yy] of [[60, 468], [292, 468]]) s += solid(`M${x - 17} ${yy + 12}L${x - 11} ${yy - 10}H${x + 11}L${x + 17} ${yy + 12}Z`, '#5a6474', { hi: '#c8d4e4', k: 5 });
  }
  return s;
}

const defs = `<defs>${KIT}${REAPER_DEFS}<radialGradient id="cold"><stop offset="0" stop-color="#8ff0ff"/><stop offset=".5" stop-color="#5fe0ff" stop-opacity=".7"/><stop offset="1" stop-color="#3fb8e8" stop-opacity="0"/></radialGradient>${lin('wool', [[0, '#e9dcc0'], [0.6, '#c2ad8a'], [1, '#8c775a']])}</defs>`;
const b = await chromium.launch({ channel: 'chrome' });
const out = 'assets/build/chars';
await Promise.all([
  render(b, `${out}/reaper.png`, RW * 4, RH * 4, defs + reaperSheet()),
  ...[true, false].map((bound) => render(b, `${out}/prisoner_${bound ? 'bound' : 'free'}.png`, 336 * 8, 516, defs + grid(8, 336, 516, Array.from({ length: 8 }, (_, i) => prisoner(i, bound))))),
]);
await b.close();
