// Extra props: standing gods built around the painted marble busts, and a gold relief panel.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { KIT, lin, render, solid } from './svgkit.ts';

const png = (n: string) => `data:image/png;base64,${readFileSync(`assets/build/props/${n}.png`).toString('base64')}`;
const STONE = { hi: '#eef2f4', lo: '#27324c', line: '#1f2636', k: 8, w: 2.4 };
const defs = `<defs>${KIT}${lin('s', [[0, '#c3c8cb'], [0.45, '#8b94a4'], [1, '#46526e']], 1, 0.3)}${lin('p', [[0, '#3a475c'], [0.5, '#253044'], [1, '#121927']], 1, 0)}${lin('g', [[0, '#e8b358'], [0.5, '#a66a2c'], [1, '#5a3517']], 0.6, 1)}
<clipPath id="bust"><path d="M0 0H190L236 60 250 130 150 146 120 126 60 124 0 100Z"/></clipPath></defs>`;
const st = (d: string, k = 8, inner = '') => solid(d, 'url(#s)', { ...STONE, k, inner });
const plinth = '<g stroke="#1b2330" stroke-width="2.6" stroke-linejoin="round"><path d="M50 545 140 500 230 545 230 575 140 618 50 575Z" fill="url(#p)"/><path d="M50 545 140 590 230 545M140 590V618" fill="none"/><path d="M64 520 140 482 216 520 216 540 140 578 64 540Z" fill="#46546b"/></g><path d="M66 533 140 570 214 533" stroke="#c08a45" stroke-width="5" fill="none"/>';
/** Soft light or shade inside a shape. */
const soft = (d: string, c: string, o: number, f = 'b2') => `<path d="${d}" fill="${c}" opacity="${o}" filter="url(#${f})"/>`;
/** A fold of cloth: narrow at the top, wider at the hem, lit on the left and dark in the groove on its right. */
const drape = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, bend = 0) => {
  const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2, side = (o: number) => `${x0 + w0 * o} ${y0}Q${mx + ((w0 + w1) / 2) * o} ${my} ${x1 + w1 * o} ${y1}`, back = (o: number) => `${x1 + w1 * o} ${y1}Q${mx + ((w0 + w1) / 2) * o} ${my} ${x0 + w0 * o} ${y0}`;
  return soft(`M${side(0.1)}L${back(0.85)}Z`, '#18223c', 0.75, 'b1') + soft(`M${side(-0.75)}L${back(-0.05)}Z`, '#f2f5f6', 0.6, 'b1');
};
// Weight on one leg: the other knee pushes forward, so the cloth is pulled round it on one side and hangs straight on the other
const robe = `${st('M96 508C84 512 76 522 84 528L122 531C128 522 122 510 114 506ZM160 510C156 520 162 530 172 530L204 526C206 516 194 508 182 506Z', 4)}`
  + st('M94 196C86 236 78 262 80 300 80 344 66 380 68 418 70 452 74 482 70 512C78 520 88 516 96 511 102 520 114 522 124 513 132 522 144 522 154 512 162 522 176 520 184 511 192 518 200 518 204 514 200 480 212 440 208 396 204 350 214 312 206 276 202 244 196 220 188 196Z', 11,
    drape(176, 288, 190, 514, 7, 13, 4) + drape(158, 292, 166, 516, 7, 13, 2) + drape(196, 300, 202, 508, 5, 9, 6) + drape(144, 300, 144, 518, 5, 11, 10)
    + soft('M84 330C70 368 74 408 96 424 122 426 134 398 128 356 120 324 98 312 84 330Z', '#eef1f3', 0.55, 'b5') + soft('M100 428C92 456 92 490 98 512L116 512C108 482 112 452 124 420Z', '#1c2742', 0.6)
    + drape(84, 430, 80, 512, 5, 9, -4) + drape(126, 418, 126, 516, 5, 9, 5) + `<path d="M170 296C146 330 134 372 126 410M182 292C152 350 142 400 132 440M100 316C88 340 82 362 80 392" fill="none" stroke="#1f2a48" stroke-width="6" opacity=".5" filter="url(#b1)"/>`);
const sash = st('M86 252C118 268 164 268 200 246 210 262 208 280 198 292 164 312 116 314 84 296 76 282 78 264 86 252Z', 7, '<path d="M84 266C120 284 166 282 204 260M82 280C118 298 166 296 204 274M92 292C122 306 160 306 190 294" fill="none" stroke="#1f2a48" stroke-width="5" opacity=".55" filter="url(#b1)"/>')
  + st('M186 280C198 312 192 346 206 372 200 392 210 410 202 434 190 426 182 430 174 420 182 396 170 372 176 346 178 322 172 304 174 288Z', 6, drape(184, 290, 190, 424, 5, 9, 4));
type V = [number, number];
/** A bare arm in one piece: full shoulder, soft elbow, narrow wrist, and a hand closed round what it holds. */
const arm = (s: V, e: V, w: V, open = false) => {
  const dir = (a: V, b: V): V => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, u = dir(s, e), v = dir(e, w), m = dir([0, 0], [u[0] + v[0], u[1] + v[1]]);
  const at = (p: V, d: V, r: number, f = 0): string => `${(p[0] - d[1] * r + d[0] * f).toFixed(1)} ${(p[1] + d[0] * r + d[1] * f).toFixed(1)}`, mid = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], up = mid(s, e, 0.45), low = mid(e, w, 0.35);
  const d = `M${at(s, u, 15, -8)}C${at(s, u, 19, 6)} ${at(up, u, 17)} ${at(e, m, 11.5, -5)}C${at(e, m, 12, 4)} ${at(low, v, 13)} ${at(w, v, 7)}L${at(w, v, -7)}C${at(low, v, -12)} ${at(e, m, -12, 4)} ${at(e, m, -11.5, -5)}C${at(up, u, -16)} ${at(s, u, -19, 6)} ${at(s, u, -15, -8)}C${at(s, u, -9, -17)} ${at(s, u, 9, -17)} ${at(s, u, 15, -8)}Z`;
  const a = (Math.atan2(v[1], v[0]) * 180) / Math.PI, hand = open ? 'M-3 -8C8 -10 18 -8 25 -3 30 1 28 5 22 5 20 10 10 11 -3 8Z' : 'M-4 -8C4 -13 15 -12 19 -6 22 0 20 8 14 11 6 13 -2 11 -4 8Z';
  return st(d, 7) + `<g transform="translate(${w[0]} ${w[1]}) rotate(${a})">${st(hand, 4)}<path d="${open ? 'M10 -4L25 -1M10 2L24 3' : 'M7 -9C10 -4 10 4 8 10M13 -9C16 -4 16 3 13 9'}" fill="none" stroke="#2a3550" stroke-width="1.8" opacity=".7"/></g>`;
};
const bust = (dx = 0) => `<g transform="translate(${104 + dx} 118) rotate(52) translate(-78 -62)"><image href="${png('bust')}" width="260" height="150" clip-path="url(#bust)"/></g>`;
const face = `<g transform="translate(142 128) rotate(-42) scale(.8) translate(-82 -74)"><image href="${png('head')}"/></g>`;
const gods: Record<string, string> = {
  god_spear: `<path d="M226 60V530" stroke="#161d2b" stroke-width="13"/><path d="M225 60V530" stroke="#98a2b0" stroke-width="7"/>${solid('M226 4 243 52 226 78 209 52Z', '#c9d0d6', { ...STONE, k: 5 })}${robe}${sash}${bust()}${arm([184, 208], [206, 262], [221, 214])}${solid('M44 330C80 306 112 330 116 376 116 430 88 470 62 470 34 452 26 370 44 330Z', 'url(#s)', { ...STONE, k: 10 })}${solid('M58 352C80 340 98 356 100 384 98 414 82 436 66 436 48 424 44 376 58 352Z', 'url(#g)', { hi: '#fff0b8', lo: '#4a2a10', line: '#241608', k: 6 })}`,
  god_torch: `${robe}${sash}<path d="M214 150 226 300" stroke="#161d2b" stroke-width="16"/><path d="M214 150 226 300" stroke="#a7b0bc" stroke-width="9"/>${solid('M196 118 232 114 224 156 206 158Z', 'url(#g)', { hi: '#fff0b8', lo: '#4a2a10', line: '#241608', k: 5 })}${solid('M200 116C190 88 214 78 210 48 232 66 244 92 230 114Z', '#b9c1ca', { ...STONE, k: 6 })}${bust()}${arm([184, 208], [212, 250], [217, 198])}${arm([100, 210], [82, 266], [94, 318], true)}`,
  god_bolt: `${robe}${sash}${face}${st('M100 186C116 176 128 178 142 184 158 176 176 176 190 188 202 204 200 226 192 246 184 262 166 270 142 270 118 270 102 262 94 246 84 224 88 200 100 186Z', 9, '<path d="M142 190V262M98 216C112 230 132 230 141 220 152 230 176 230 192 214M118 242C128 246 134 246 141 244 150 246 160 246 170 242" fill="none" stroke="#1f2a48" stroke-width="7" opacity=".6" filter="url(#b1)"/><ellipse cx="120" cy="206" rx="15" ry="9" fill="#fff" opacity=".45" filter="url(#b2)"/><ellipse cx="164" cy="206" rx="15" ry="9" fill="#fff" opacity=".35" filter="url(#b2)"/>')}${solid('M238 60 214 122 230 122 206 190 246 108 230 110 252 62Z', 'url(#g)', { hi: '#fff6cc', lo: '#6d3c10', line: '#2a1808', k: 5 })}${arm([188, 208], [226, 192], [228, 138])}${arm([100, 210], [82, 266], [94, 318], true)}`,
};
const G = { hi: '#fff0b4', lo: '#4a270c', line: '#33190a', k: 4, w: 2 };
const man = (x: number, k: number, extra: string) => `<g transform="translate(${x} 0) scale(${k} 1)">${extra}${solid('M-14 150C-18 128 -14 112 -10 96 -20 88 -20 70 -8 64 2 60 12 64 16 74 18 86 12 94 10 100 20 116 20 134 16 150L6 150C8 132 4 120 0 114 -4 126 -4 138 -4 150Z', 'url(#g)', G)}${solid('M-8 50C-10 38 0 32 8 36 16 42 12 58 2 60 -4 60 -8 56 -8 50Z', 'url(#g)', G)}${solid('M10 72C24 74 34 66 42 54L48 60C40 76 26 88 10 86Z', 'url(#g)', G)}</g>`;
const relief = `<rect width="260" height="170" fill="#17120f"/>${solid('M5 5H255V165H5Z', 'url(#g)', { ...G, k: 6 })}<rect x="18" y="18" width="224" height="134" fill="#5d3817" stroke="#2c1a0c" stroke-width="4"/><path d="M20 20H240V42H20Z" fill="#2c1a0c" opacity=".5" filter="url(#b2)"/>`
  + man(56, 1, '<path d="M46 40V150" stroke="#33190a" stroke-width="7"/><path d="M46 40V150" stroke="#d99f4c" stroke-width="3.5"/>') + man(128, -1, solid('M26 74C44 74 46 104 30 118 14 110 12 82 26 74Z', 'url(#g)', G)) + man(166, 1, '<path d="M34 34 56 66" stroke="#33190a" stroke-width="7"/><path d="M34 34 56 66" stroke="#f0c070" stroke-width="4"/>') + man(222, -0.9, '');

const b = await chromium.launch({ channel: 'chrome' });
await Promise.all([...Object.entries(gods).map(([n, svg]) => render(b, `assets/build/props/${n}.png`, 280, 620, defs + plinth + svg)), render(b, 'assets/build/props/relief.png', 260, 170, defs + relief)]);
await b.close();
