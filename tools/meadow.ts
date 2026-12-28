// Sky, lawn and cliff of the opening scene, drawn as SVG.
import { chromium } from 'playwright-core';

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a: number, b: number) => a + rnd() * (b - a);
const W = 2400, H = 1500;
// Lawn corners in image pixels: apex, right, bottom, left.
const A = [1130, 470], R = [1980, 895], Bt = [1000, 1305], L = [-260, 1165];
const lerp = (p: number[], q: number[], t: number) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
/** Grassy edge: a line of small uneven blades. */
function blades(p: number[], q: number[], size: number, down = false) {
  const n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5);
  let d = '';
  for (let i = 0; i <= n; i++) { const [x, y] = lerp(p, q, i / n), h = (0.25 + 0.75 * Math.abs(Math.sin(i * 0.21) * Math.sin(i * 0.083))) * pick(0.4, 1.1) * size * (down ? 1 : -1); d += `L${(x + pick(-3, 3)).toFixed(1)} ${(y + (i % 2 ? h : 0)).toFixed(1)}`; }
  return d;
}
let s = `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
for (let i = 0; i < 40; i++) s += `<ellipse cx="${pick(0, W)}" cy="${pick(0, 1100)}" rx="${pick(160, 460)}" ry="${pick(30, 95)}" fill="${['#f3fbd0', '#a9e3dc', '#d9f5cf'][i % 3]}" opacity="${pick(0.12, 0.34).toFixed(2)}" filter="url(#cloud)"/>`;
// Cliff under the right edge
s += `<path d="M${R[0]} ${R[1]}L${Bt[0]} ${Bt[1]}V${H + 200}H${W}V${R[1]}Z" fill="url(#cliff)"/>`;
for (let i = 0; i < 60; i++) { const [x, y] = lerp(R, Bt, rnd()), dy = pick(30, 460), w = pick(50, 150); s += `<path d="M${x} ${y + dy}l${w * 0.4} ${-w * 0.3} ${w * 0.6} ${w * 0.25} ${-w * 0.15} ${w * 0.8} ${-w * 0.7} ${w * 0.1}Z" fill="${['#7a7274', '#4f4a55', '#8d847c'][i % 3]}" opacity="${pick(0.2, 0.5).toFixed(2)}" filter="url(#rock)"/>`; }
for (let i = 0; i < 26; i++) { const [x, y] = lerp(R, Bt, rnd()); s += `<ellipse cx="${x + pick(0, 200)}" cy="${y + pick(120, 480)}" rx="${pick(100, 260)}" ry="${pick(30, 80)}" fill="#8fb9c4" opacity="${pick(0.12, 0.3).toFixed(2)}" filter="url(#cloud)"/>`; }
const lawn = `M${L[0]} ${L[1]}${blades(L, A, 13)}${blades(A, R, 9)}${blades(R, Bt, 30, true)}${blades(Bt, L, 30, true)}Z`;
s += `<path d="${lawn}" transform="translate(0 16)" fill="#3e5a10"/><path d="${lawn}" fill="url(#grass)"/><clipPath id="g"><path d="${lawn}"/></clipPath><g clip-path="url(#g)">`;
for (let i = 0; i < 130; i++) s += `<ellipse cx="${pick(-100, W)}" cy="${pick(480, H)}" rx="${pick(60, 210)}" ry="${pick(20, 70)}" fill="${rnd() < 0.55 ? '#d6ee3a' : '#5d9410'}" opacity="${pick(0.08, 0.24).toFixed(2)}" filter="url(#soft)"/>`;
for (let i = 0; i < 1500; i++) { const x = pick(-50, W), y = pick(480, H), h = pick(5, 12); s += `<path d="M${x} ${y}q-1 ${-h * 0.6} ${pick(-4, 1)} ${-h}M${x} ${y}q1 ${-h * 0.5} ${pick(1, 5)} ${-h * 0.8}" fill="none" stroke="${rnd() < 0.6 ? '#6fa614' : '#e3f45c'}" stroke-width="1.8" opacity="${pick(0.25, 0.6).toFixed(2)}"/>`; }
// Mud: ragged edge, no outline, with grass growing over its rim
const rim: number[][] = [];
for (let i = 0; i < 44; i++) { const t = (i / 44) * Math.PI * 2, k = pick(0.86, 1.1); rim.push([930 + Math.cos(t) * 175 * k + Math.sin(t) * -30, 918 + Math.sin(t) * 58 * k - Math.cos(t) * 26]); }
const ragged = `M${rim.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
s += `<path d="${ragged}" fill="#6f8f12" stroke="#6f8f12" stroke-width="16" stroke-linejoin="round" opacity=".55" filter="url(#edge)"/><path d="${ragged}" fill="url(#mud)" stroke="#8a6428" stroke-width="5" stroke-linejoin="round"/>`;
for (let i = 0; i < 26; i++) s += `<ellipse cx="${pick(810, 1050)}" cy="${pick(885, 950)}" rx="${pick(14, 50)}" ry="${pick(4, 11)}" fill="${rnd() < 0.5 ? '#6b4a22' : '#b58a50'}" opacity="${pick(0.15, 0.35).toFixed(2)}" filter="url(#edge)"/>`;
for (const [x, y] of rim) for (let j = 0; j < 3; j++) s += `<path d="M${x + pick(-8, 8)} ${y + 4}q0 -7 ${pick(-5, 5)} ${pick(-15, -8)}" fill="none" stroke="${rnd() < 0.5 ? '#7fb512' : '#a5d422'}" stroke-width="2.6" stroke-linecap="round"/>`;
s += `<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".2" style="mix-blend-mode:soft-light"/></g>`;
const st = (o: number, c: string) => `<stop offset="${o}" stop-color="${c}"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<linearGradient id="sky" x1="0" y1="0" x2=".3" y2="1">${st(0, '#b4e6dd')}${st(0.35, '#d9f3cf')}${st(0.6, '#a5dfe0')}${st(1, '#7fbfcf')}</linearGradient>
<linearGradient id="grass" x1="0" y1="0" x2=".25" y2="1">${st(0, '#93c70c')}${st(0.45, '#aeda12')}${st(1, '#86ba0a')}</linearGradient>
<linearGradient id="cliff" x1="0" y1="0" x2="0" y2="1">${st(0, '#5b545a')}${st(1, '#2f3a48')}</linearGradient>
<linearGradient id="mud" x1="0" y1="0" x2="0" y2="1">${st(0, '#86602f')}${st(1, '#a57c45')}</linearGradient>
<filter id="cloud" x="-60%" y="-90%" width="220%" height="280%"><feGaussianBlur stdDeviation="50 18"/></filter><filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="24 10"/></filter>
<filter id="edge" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter><filter id="rock"><feGaussianBlur stdDeviation="3.500"/></filter><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".02 .035" numOctaves="4"/><feColorMatrix type="saturate" values="0"/></filter></defs>${s}</svg>`;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
await p.screenshot({ path: 'assets/build/meadow.jpg', type: 'jpeg', quality: 92 });
await b.close();
