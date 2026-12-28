// Draws the wearable armour pieces as SVG. Each set needs three images: chest, pauldron and helmet.
// Coordinates are hero strip pixels: chest origin is mid-shoulders (belt at y 45), helmet origin is the skull centre.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { KIT, solid } from './svgkit.ts';

interface Look { hi: string; mid: string; lo: string; line: string; trim: string; trimLo: string; cloth: string; clothLo: string; crest: string; crestLo: string; style: 'plain' | 'wings' | 'spikes' }
const LOOKS: Record<string, Look> = {
  hoplite: { hi: '#ffffff', mid: '#e3e3e6', lo: '#7d86a0', line: '#2c3348', trim: '#f0b83e', trimLo: '#9c6418', cloth: '#f4ead0', clothLo: '#b99f6c', crest: '#3f7be0', crestLo: '#1b3a86', style: 'plain' },
  ember: { hi: '#ffc48a', mid: '#cf3420', lo: '#5e100c', line: '#260806', trim: '#ffc648', trimLo: '#8a4a12', cloth: '#a8281a', clothLo: '#4a0e0a', crest: '#f08a24', crestLo: '#7d2a0c', style: 'spikes' },
  phoenix: { hi: '#fff3b0', mid: '#f7bb35', lo: '#b3661a', line: '#4a2208', trim: '#e8431f', trimLo: '#8a1a0c', cloth: '#d8321f', clothLo: '#7d140e', crest: '#ff5a24', crestLo: '#a01c0e', style: 'wings' },
  tide: { hi: '#e2fff4', mid: '#3fb8a4', lo: '#12505c', line: '#06262e', trim: '#ffd98a', trimLo: '#a8722c', cloth: '#1f7f8c', clothLo: '#0c3c4c', crest: '#ff8f7a', crestLo: '#9c3448', style: 'plain' },
  gargoyle: { hi: '#c4c8d2', mid: '#5b5f6c', lo: '#22242e', line: '#0d0e14', trim: '#d02a2a', trimLo: '#5e0d12', cloth: '#6e1418', clothLo: '#2e080c', crest: '#8a8f9c', crestLo: '#30333e', style: 'spikes' },
  crown: { hi: '#ffffff', mid: '#fff0c4', lo: '#c08a3c', line: '#4a2c0c', trim: '#ffd23c', trimLo: '#b06a10', cloth: '#8c2ad0', clothLo: '#401064', crest: '#c45cff', crestLo: '#5a1a94', style: 'wings' },
  shade: { hi: '#a99be0', mid: '#54478c', lo: '#241d47', line: '#0f0b22', trim: '#59e3ff', trimLo: '#1c7fa6', cloth: '#2c2548', clothLo: '#151028', crest: '#8d4dff', crestLo: '#3d1b87', style: 'spikes' },
};
const defs = (l: Look) => `<defs>${KIT}<linearGradient id="m" x1="0" y1="0" x2="1" y2=".9"><stop offset="0" stop-color="${l.hi}"/><stop offset=".28" stop-color="${l.mid}"/><stop offset=".52" stop-color="${l.lo}"/><stop offset=".66" stop-color="${l.mid}"/><stop offset="1" stop-color="${l.lo}"/></linearGradient>
<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.trim}"/><stop offset="1" stop-color="${l.trimLo}"/></linearGradient>
<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.cloth}"/><stop offset="1" stop-color="${l.clothLo}"/></linearGradient>
<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.crest}"/><stop offset="1" stop-color="${l.crestLo}"/></linearGradient></defs>`;
const wrap = (l: Look, x: number, y: number, w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="${x} ${y} ${w} ${h}">${defs(l)}<g stroke="${l.line}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;

/** Metal plate with volume; gold parts use the same shading. */
const plate = (l: Look, d: string, k = 5) => solid(d, 'url(#m)', { hi: l.hi, lo: l.line, line: l.line, k, w: 2 });
const gilt = (l: Look, d: string, k = 2.4) => solid(d, 'url(#t)', { hi: '#fff6cf', lo: l.trimLo, line: l.line, k, w: 1.5 });
/** Three overlapping feathers sweeping up and back from 0,0. */
function plume(l: Look, x: number, y: number, size: number, tilt: number) {
  let s = '';
  for (let i = 0; i < 4; i++) s += `<g transform="translate(${x} ${y}) rotate(${tilt + i * 19}) scale(${size * (1 - i * 0.12)})">${solid('M0 0C-9 -12 -10 -30 0 -44 9 -31 9 -13 5 0Z', 'url(#p)', { hi: l.hi, lo: l.crestLo, line: l.line, k: 3.4, w: 1.6 })}<path d="M1 -4C-1 -16 -1 -28 0 -38" fill="none" stroke="${l.crestLo}" stroke-width="1.4"/></g>`;
  return s;
}

function chest(l: Look) {
  let s = '';
  for (let i = 0; i < 6; i++) { // hanging strips below the belt
    const a = -23 + i * 7.8, b = -29 + i * 9.8;
    s += solid(`M${a} 47L${a + 7.6} 47L${b + 9.4} 72L${b + 4.6} 77L${b} 72Z`, 'url(#c)', { hi: l.cloth, lo: l.clothLo, line: l.line, k: 2.4, w: 1.5 }) + `<path d="M${b + 1.4} 67L${b + 8.6} 67L${b + 9} 71L${b + 4.6} 75L${b + 0.6} 71Z" fill="url(#t)" stroke="none"/>`;
  }
  const muscle = `<g stroke="none"><ellipse cx="-11" cy="12" rx="12" ry="8.500" fill="${l.hi}" opacity=".85" filter="url(#b2)"/><ellipse cx="13" cy="10" rx="10" ry="7.500" fill="${l.hi}" opacity=".7" filter="url(#b2)"/><path d="M-26 22C-14 31 -4 29 2 21 9 29 18 29 28 19L27 27C14 36 -10 38 -25 30Z" fill="${l.lo}" opacity=".85" filter="url(#b1)"/><path d="M0 24H4V46H0ZM-14 34H18V36.500H-14Z" fill="${l.lo}" opacity=".8" filter="url(#b1)"/><ellipse cx="-7" cy="31" rx="5" ry="3" fill="${l.hi}" opacity=".6" filter="url(#b1)"/><ellipse cx="10" cy="30" rx="5" ry="3" fill="${l.hi}" opacity=".5" filter="url(#b1)"/></g>`;
  s += solid('M-27 -4C-20 -9 -14 -9 -11 -5 -4 6 8 6 15 -6 19 -9 25 -8 29 -3 31 8 27 20 24 28L23 48C8 54 -8 54 -23 48L-22 28C-27 18 -30 8 -27 -4Z', 'url(#m)', { hi: l.hi, lo: l.line, line: l.line, k: 5, w: 2, inner: muscle });
  s += gilt(l, 'M-15 -8C-6 4 10 4 18 -9L21 -6C13 10 -8 11 -18 -5Z') + gilt(l, 'M-24 42C-8 48 8 48 24 42L24 50C8 56 -8 56 -24 50Z') + gilt(l, 'M-4 45C-1 43 5 43 8 45L9 53C5 57 -1 57 -5 53Z', 3);
  if (l.style === 'wings' || l.style === 'plain') s += gilt(l, 'M2 20C-5 13 -14 12 -21 14 -18 17 -14 18 -11 18 -13 20 -10 22 -5 22L2 28 9 22C14 21 16 19 14 18 18 17 21 15 23 12 16 11 8 13 2 20Z', 2);
  if (l.style === 'spikes') s += gilt(l, 'M2 10 8 20 2 32 -4 20Z');
  return wrap(l, -36, -14, 72, 94, s);
}
function pauldron(l: Look) {
  let s = '';
  if (l.style === 'wings') s += plume(l, -4, -8, 0.95, -62);
  if (l.style === 'plain') s += plume({ ...l, crest: '#ffffff', crestLo: '#8b97b3' }, -5, -7, 0.78, -66);
  if (l.style === 'spikes') s += solid('M-14 -6 -25 -26 -5 -13 -5 -33 8 -12Z', 'url(#p)', { hi: l.hi, lo: l.crestLo, line: l.line, k: 3, w: 1.8 });
  s += plate(l, 'M-19 13C-21 2 -14 -4 -4 -4 10 -4 18 2 18 12 10 20 -10 21 -19 13Z') + gilt(l, 'M-20 12C-9 19 9 18 18 11L18 16C9 23 -9 24 -19 18Z');
  s += plate(l, 'M-16 5C-19 -7 -8 -16 3 -14 13 -12 17 -4 15 4 8 9 -8 11 -16 5Z', 4.5) + gilt(l, 'M-17 4C-8 10 7 9 15 3L15 6.500C7 12 -8 13 -16 8Z', 1.8) + gilt(l, 'M-2 -6C1 -9 6 -8 7 -4 6 0 0 1 -2 -2Z', 1.6);
  return wrap(l, -36, -50, 60, 74, s);
}
function helmet(l: Look) {
  let s = '';
  const crest = { hi: l.hi, lo: l.crestLo, line: l.line, k: 6, w: 2 };
  const hairs = (list: string[]) => `<g fill="none" stroke="${l.crestLo}" stroke-width="1.7" opacity=".85">${list.map((d) => `<path d="${d}"/>`).join('')}</g>`;
  if (l.style === 'plain') s += solid('M24 -46C6 -66 -36 -62 -52 -32 -60 -14 -56 8 -50 22 -46 14 -44 8 -42 0 -40 -18 -24 -36 2 -38 12 -38 20 -38 24 -46Z', 'url(#p)', crest) + hairs(['M12 -50C-6 -60 -32 -52 -46 -26', 'M16 -44C-10 -54 -36 -42 -50 -12', 'M4 -42C-16 -46 -36 -36 -47 -6', 'M-20 -56C-36 -48 -50 -30 -53 -8']);
  if (l.style === 'wings') s += solid('M22 -48C16 -76 -18 -84 -38 -66 -30 -66 -26 -62 -24 -58 -42 -62 -58 -46 -60 -28 -52 -34 -46 -34 -42 -32 -54 -22 -56 -4 -50 10 -44 -14 -26 -36 4 -38Z', 'url(#p)', crest) + `<path d="M12 -48C-2 -62 -20 -66 -32 -64M2 -44C-18 -54 -40 -48 -54 -34" fill="none" stroke="#ffd25a" stroke-width="2.2"/>` + hairs(['M16 -52C6 -66 -12 -74 -28 -70', 'M-6 -42C-26 -46 -40 -34 -48 -14']);
  if (l.style === 'spikes') s += solid('M-26 -24C-44 -34 -50 -52 -44 -68 -36 -50 -24 -42 -10 -36Z', 'url(#p)', crest) + solid('M18 -34C26 -44 28 -56 24 -68 38 -56 40 -36 30 -22Z', 'url(#p)', crest);
  const dome = `<g stroke="none"><ellipse cx="-14" cy="-26" rx="17" ry="9" fill="${l.hi}" opacity=".95" transform="rotate(-28 -14 -26)" filter="url(#b2)"/><path d="M-42 6C-36 20 -28 36 -8 48L-30 50 -50 20Z" fill="${l.lo}" opacity=".8" filter="url(#b2)"/><path d="M30 -30C38 -20 40 -8 38 2L26 -6Z" fill="${l.lo}" opacity=".8" filter="url(#b2)"/></g>`;
  s += solid('M-40 10C-44 -22 -24 -43 2 -42 28 -41 41 -22 39 2 30 -5 22 -7 14 -4 6 -9 -6 -8 -12 0 -16 6 -15 16 -14 26 -13 36 -9 42 -6 46 -16 46 -30 38 -36 24Z', 'url(#m)', { hi: l.hi, lo: l.line, line: l.line, k: 6, w: 2, inner: dome });
  s += gilt(l, 'M41 3C31 -4 22 -5 15 -1 7 -6 -4 -5 -9 2 -13 8 -12 16 -11 26 -10 35 -6 41 -3 45L-9 48C-13 42 -17 36 -18 26 -19 16 -20 5 -15 -2 -8 -11 6 -12 14 -7 22 -11 32 -8 41 -2Z', 2);
  s += gilt(l, 'M8 -43 19 -41.500 18 -7 12 -4Z', 2.6) + gilt(l, 'M-34 2C-34 -3 -28 -5 -24 -2 -20 1 -20 8 -24 11 -29 13 -34 8 -34 2Z', 2);
  return wrap(l, -66, -84, 112, 134, s);
}

mkdirSync('assets/build/gear', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
await Promise.all(Object.entries(LOOKS).flatMap(([id, l]) => Object.entries({ chest: chest(l), pauldron: pauldron(l), helmet: helmet(l) }).map(async ([part, svg]) => {
  const p = await b.newPage({ viewport: { width: 300, height: 300 } });
  await p.setContent(`<style>body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
  await p.locator('svg').screenshot({ path: `assets/build/gear/${id}-${part}.png`, omitBackground: true });
}))); 
await b.close();
