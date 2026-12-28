// The winged Reaper: every frame is drawn from joints, so feet stay planted while the body, wings and scythe move.
import { grid, lin, solid } from './svgkit.ts';

export const RW = 880, RH = 680, CX = 440, FEET = 612;
type P = [number, number];
const D = Math.PI / 180;
const rot = (x: number, y: number, a: number, s: string, k = 1) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)}) scale(${k})">${s}</g>`;
const BONE = { hi: '#ffffff', lo: '#5c6b8c', line: '#2b2230', k: 4, w: 2 }, RED = { hi: '#ff9d6a', lo: '#3a060a', line: '#2a0a0c', k: 5, w: 2.2 }, GOLD = { hi: '#fff6c0', lo: '#6a380c', line: '#3a1c08', k: 2.6, w: 1.8 };
const bone = (d: string, k = 4) => solid(d, 'url(#bone)', { ...BONE, k }), red = (d: string, k = 5) => solid(d, 'url(#red)', { ...RED, k }), gold = (d: string, k = 2.6) => solid(d, 'url(#gold)', { ...GOLD, k });
export const REAPER_DEFS = lin('bone', [[0, '#fffaf0'], [0.55, '#e9e2da'], [1, '#aeb4c8']], 0.4, 1) + lin('red', [[0, '#d8452a'], [0.5, '#a72619'], [1, '#5c1210']]) + lin('gold', [[0, '#ffeeb0'], [0.35, '#eeb044'], [0.7, '#b46c20'], [1, '#74400f']])
  + lin('w1', [[0, '#5c0d10'], [0.3, '#96200f'], [0.58, '#d24e12'], [0.82, '#f58a1e'], [1, '#ffb545']], 1, 0) + lin('w2', [[0, '#560b10'], [0.5, '#8a1a11'], [0.85, '#bb3a12'], [1, '#d9591a']], 1, 0) + lin('w3', [[0, '#4a090f'], [0.7, '#741511'], [1, '#962412']], 1, 0)
  + lin('blade', [[0, '#e2571a'], [0.45, '#ff9a2c'], [1, '#ffc95c']], 0.6, 1) + lin('shaft', [[0, '#e0a05a'], [0.5, '#8d5526'], [1, '#4a2812']])
  + '<radialGradient id="aura"><stop offset="0" stop-color="#ff6a1a"/><stop offset="1" stop-color="#ff4a10" stop-opacity="0"/></radialGradient><radialGradient id="eye"><stop offset="0" stop-color="#fffbd0"/><stop offset=".45" stop-color="#ffb02a"/><stop offset="1" stop-color="#e2470c"/></radialGradient>';

// ---------- wings ----------
/** One broad feather from 0,0 along +x, with a nicked, pointed tip. */
function feather(L: number, w: number, fill: string) {
  const d = `M0 ${-w * 0.34}C${L * 0.25} ${-w * 0.62} ${L * 0.68} ${-w * 0.66} ${L} ${w * 0.1}C${L * 0.95} ${w * 0.18} ${L * 0.91} ${w * 0.22} ${L * 0.87} ${w * 0.22}L${L * 0.88} ${w * 0.36}C${L * 0.8} ${w * 0.46} ${L * 0.76} ${w * 0.46} ${L * 0.72} ${w * 0.44}L${L * 0.72} ${w * 0.56}C${L * 0.5} ${w * 0.68} ${L * 0.2} ${w * 0.56} 0 ${w * 0.4}Z`;
  return `<path d="${d}" transform="translate(-2 6)" fill="#2c0306" opacity=".34" filter="url(#b2)"/><path d="${d}" fill="url(#${fill})" stroke="#7c1c0c" stroke-width="1.1" stroke-opacity=".6"/>`
    + `<path d="M0 ${-w * 0.3}C${L * 0.25} ${-w * 0.56} ${L * 0.66} ${-w * 0.58} ${L * 0.95} ${w * 0.04}" fill="none" stroke="#ffc870" stroke-width="3" opacity=".38" filter="url(#b1)"/>`
    + `<path d="M${L * 0.05} ${w * 0.04}C${L * 0.4} ${-w * 0.08} ${L * 0.7} ${-w * 0.04} ${L * 0.93} ${w * 0.1}" fill="none" stroke="#5a0f0a" stroke-width="1.5" opacity=".42"/>`
    + `<path d="M${L * 0.42} ${w * 0.48}L${L * 0.56} ${w * 0.02}M${L * 0.56} ${w * 0.46}L${L * 0.69} ${w * 0.02}M${L * 0.5} ${-w * 0.46}L${L * 0.62} ${-w * 0.1}M${L * 0.66} ${-w * 0.42}L${L * 0.76} ${-w * 0.08}" stroke="#7a1c0c" stroke-width="1.2" opacity=".28"/>`;
}
/** Right wing from the shoulder at 0,0, raised in a V. `f` -1..1 is the beat. */
function wing(f: number) {
  // Bone line: shoulder, wrist high above it, and the hand from which the long feathers fan
  const lift = f * 9, w1: P = [34, -92 - lift * 0.6], w2: P = [84, -168 - lift], on = (t: number): P => { const u = 1 - t; return [2 * u * t * w1[0] * 0.8 + t * t * w2[0], 2 * u * t * w1[1] * 1.15 + t * t * w2[1]]; };
  const row = (n: number, fill: string, w: number, a0: number, a1: number, len: (t: number) => number, t0 = 0.06) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), [x, y] = on(t0 + (1 - t0) * Math.min(1, t * 1.25)); return rot(x, y, a0 + (a1 - a0) * Math.pow(t, 0.92) - f * 5 * t, feather(len(t), w, fill)); }).join('');
  return row(11, 'w1', 50, 56, -43, (t) => 172 + 176 * Math.sin(Math.min(1, t * 1.25) * 1.5)) + row(9, 'w2', 46, 58, -45, (t) => 112 + 100 * Math.sin(t * 1.7)) + row(8, 'w3', 40, 62, -50, (t) => 62 + 52 * Math.sin(t * 1.8))
    + `<path d="M-8 14C${w1[0] * 0.2} ${w1[1] * 0.4} ${w1[0] * 0.5} ${w1[1]} ${w2[0] - 6} ${w2[1] - 8}C${w2[0] + 16} ${w2[1] - 14} ${w2[0] + 22} ${w2[1] + 8} ${w2[0] + 2} ${w2[1] + 16}C${w1[0] + 22} ${w1[1] + 20} 34 -30 20 22Z" fill="#6d1210" filter="url(#b1)"/><path d="M-6 6C${w1[0] * 0.2} ${w1[1] * 0.5} ${w1[0] * 0.5} ${w1[1]} ${w2[0] - 2} ${w2[1] - 5}" fill="none" stroke="#e0602a" stroke-width="5" opacity=".6" filter="url(#b1)" stroke-linecap="round"/>`;
}

// ---------- limbs ----------
/** Middle joint of a limb of two equal parts between a and b; `side` picks the way it bends. */
function joint(a: P, b: P, L: number, side: number): P { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), L * 1.99), h = Math.sqrt(L * L - (d * d) / 4), n = Math.hypot(dx, dy) || 1; return [(a[0] + b[0]) / 2 - (dy / n) * h * side, (a[1] + b[1]) / 2 + (dx / n) * h * side]; }
const part = (a: P, b: P, draw: (len: number) => string) => rot(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]) / D, draw(Math.hypot(b[0] - a[0], b[1] - a[1])));
const longBone = (w: number) => (L: number) => bone(`M-2 ${-w}C4 ${-w * 1.3} 10 ${-w * 0.7} 16 ${-w * 0.6}L${L - 14} ${-w * 0.55}C${L - 8} ${-w * 0.8} ${L} ${-w * 1.3} ${L + 4} ${-w * 0.7}C${L + 8} 0 ${L + 5} ${w * 0.8} ${L} ${w}C${L - 6} ${w * 1.1} ${L - 10} ${w * 0.6} ${L - 15} ${w * 0.55}L16 ${w * 0.6}C10 ${w * 0.7} 4 ${w * 1.3} -2 ${w}C-7 ${w * 0.5} -7 ${-w * 0.5} -2 ${-w}Z`, 3.4);
const bracer = (L: number) => red(`M${L * 0.34} -12L${L * 0.92} -10L${L * 0.92} 10L${L * 0.34} 12Z`, 4) + gold(`M${L * 0.28} -14H${L * 0.4}V14H${L * 0.28}Z`) + gold(`M${L * 0.88} -12H${L}V12H${L * 0.88}Z`);
const greave = (L: number) => red(`M${L * 0.12} -13C${L * 0.4} -18 ${L * 0.7} -14 ${L} -11L${L} 11C${L * 0.7} 13 ${L * 0.4} 15 ${L * 0.12} 13Z`, 5) + gold(`M${L * 0.02} -15C${L * 0.1} -19 ${L * 0.18} -19 ${L * 0.24} -15V15C${L * 0.18} 18 ${L * 0.1} 18 ${L * 0.02} 15Z`) + `<path d="M${L * 0.32} -2H${L * 0.94}" stroke="#ffb35c" stroke-width="2.4" opacity=".6"/>`;
const boot = (p: P, dir: number) => `<g transform="translate(${p[0]} ${p[1]}) scale(${dir} 1)">${red('M-13 -14C-6 -19 8 -19 13 -13C15 -4 24 0 33 5C38 9 37 14 32 15L-12 15C-17 9 -17 -4 -13 -14Z', 5)}${gold('M-15 -18C-6 -23 7 -23 15 -17L14 -9C6 -14 -6 -14 -14 -10Z')}${gold('M22 1C29 3 37 6 37 12L34 15H24C26 10 25 5 22 1Z', 2)}<path d="M-14 15H34" stroke="#2a0a0c" stroke-width="4" stroke-linecap="round"/></g>`;
/** Pauldron: a round red plate with a gold rim and a meander stud. */
const pauldron = (x: number, y: number, dir: number) => `<g transform="translate(${x} ${y}) scale(${dir} 1)">${red('M-20 -14C-14 -28 12 -30 26 -16C36 -4 36 14 28 24C14 30 -8 26 -18 16C-24 6 -24 -4 -20 -14Z', 7)}${gold('M-20 15C-8 27 14 30 29 23L33 14C18 21 -6 18 -20 5Z')}${gold('M-21 -13C-14 -29 12 -31 27 -17L24 -10C12 -22 -8 -20 -16 -8Z')}<path d="M-4 -8H16V7H0V0H9" fill="none" stroke="#f3bb52" stroke-width="3"/></g>`;

// ---------- head and body ----------
function skull(x: number, y: number, a: number, jaw: number) {
  const fire = 'M-22 -34C-30 -52 -14 -58 -18 -74C-4 -66 0 -56 2 -50C8 -60 6 -72 18 -84C18 -66 34 -62 30 -44C36 -48 38 -54 38 -60C46 -44 42 -30 34 -22Z';
  return rot(x, y, a, `<path d="${fire}" fill="#ff7a1c" opacity=".7" filter="url(#b2)"/><path d="${fire}" transform="translate(3 -9) scale(.74)" fill="#ffc64a" opacity=".85" filter="url(#b1)"/>`
    // Open jaw first, then the dark of the mouth, then the skull over both
    + bone(`M-24 ${14}C-26 ${26 + jaw * 0.5} -20 ${36 + jaw} -8 ${40 + jaw}C2 ${42 + jaw} 14 ${39 + jaw} 19 ${30 + jaw * 0.8}L24 12L15 10L12 ${24 + jaw * 0.7}C4 ${31 + jaw} -10 ${31 + jaw} -15 ${24 + jaw * 0.7}L-17 12Z`, 3.4)
    + `<path d="M-18 8L-16 ${23 + jaw * 0.7}C-10 ${31 + jaw} 5 ${31 + jaw} 13 ${24 + jaw * 0.7}L16 8Z" fill="#1a0508"/><path d="M-9 ${29 + jaw * 0.9}C-6 ${19 + jaw * 0.6} 5 ${19 + jaw * 0.6} 8 ${29 + jaw * 0.9}Z" fill="#7a1610" opacity=".8"/>`
    + `<path d="M-14 ${27 + jaw * 0.8}l1.500 -7 4.500 1 .5 7ZM-7 ${30 + jaw * 0.9}l1 -7.500 5 0 .5 7.500ZM1 ${30 + jaw * 0.9}l.5 -7.500 5 -.5 1 6.500Z" fill="#f7f0e2" stroke="#4a3a40" stroke-width="1"/>`
    + bone('M-29 -20C-32 -44 -14 -54 3 -53C24 -52 36 -38 33 -16C32 -6 28 0 24 4L22 13C14 17 4 13 -2 14C-8 15 -16 17 -20 12L-21 4C-26 0 -28 -8 -29 -20Z', 6)
    + `<path d="M-19 11l1 8 5 .5 1 -7ZM-11 12l1 9.500 5.500 0 .5 -9.500ZM-3 12l.5 9.500 5.500 0 .5 -9.500ZM5 12l1 8.500 5 -.5 .5 -8ZM13 12l1 7 5 -1.500 0 -7Z" fill="#fffaf0" stroke="#4a3a40" stroke-width="1.1"/>`
    + '<path d="M-24 -18C-22 -27 -9 -26 -5 -17C-5 -8 -10 -4 -16 -5C-22 -6 -25 -11 -24 -18ZM5 -17C9 -26 24 -27 27 -17C27 -9 21 -4 14 -5C8 -5 4 -10 5 -17Z" fill="#24060a"/><ellipse cx="-14" cy="-13" rx="10" ry="8" fill="#ff7a1a" opacity=".55" filter="url(#b1)"/><ellipse cx="15" cy="-13" rx="10" ry="8" fill="#ff7a1a" opacity=".55" filter="url(#b1)"/><ellipse cx="-14" cy="-13" rx="5" ry="4.200" fill="url(#eye)"/><ellipse cx="15" cy="-13" rx="5" ry="4.200" fill="url(#eye)"/>'
    + '<path d="M-27 -21C-20 -27 -10 -24 -3 -16M4 -16C11 -25 22 -28 30 -21" fill="none" stroke="#4a3a48" stroke-width="3.400" stroke-linecap="round"/><path d="M-3 -6C-6 0 -7 4 -4 4L0 1 4 4C7 3 5 -1 2 -6Z" fill="#2a1014"/><path d="M-6 -46L-2 -38 -7 -33M20 -38L16 -33" fill="none" stroke="#6b5a68" stroke-width="1.600" opacity=".7"/>');
}
function ribs(x: number, y: number) {
  let s = `<path d="M-37 -34C-46 -6 -34 34 -14 46H16C36 32 46 -6 37 -34Z" fill="#240a10"/>` + [40, 52, 64].map((v, i) => bone(`M${-9 + i} ${v}H${9 - i}L${11 - i} ${v + 9}H${-11 + i}Z`, 2.4)).join('');
  for (let i = 4; i >= 0; i--) for (const m of [-1, 1]) {
    const top = -30 + i * 14.5, w = [35, 41, 41, 36, 27][i];
    s += bone(`M${m * 3} ${top + 1}C${m * w * 0.6} ${top - 7} ${m * w} ${top - 3} ${m * w} ${top + 8}C${m * w * 0.98} ${top + 15} ${m * w * 0.7} ${top + 17} ${m * w * 0.52} ${top + 18}C${m * w * 0.76} ${top + 10} ${m * w * 0.7} ${top + 4} ${m * 3} ${top + 9}Z`, 2.6);
  }
  return `<g transform="translate(${x} ${y})">${s}${bone('M-6 -36H6L5 14 0 24 -5 14Z', 3)}${bone('M-44 -38C-26 -46 -12 -38 0 -36C12 -38 26 -46 44 -38L42 -30C26 -34 12 -28 0 -27C-12 -28 -26 -34 -42 -30Z', 3)}</g>`;
}
function skirt(x: number, y: number, sway: number) {
  const flap = (dx: number, a: number, w: number, L: number) => rot(x + dx, y + 6, a, red(`M${-w} 0H${w}L${w * 0.92} ${L * 0.8}L0 ${L}L${-w * 0.92} ${L * 0.8}Z`, 5) + `<path d="M${-w * 0.8} ${L * 0.77}L0 ${L * 0.93}L${w * 0.8} ${L * 0.77}" fill="none" stroke="#f0b34a" stroke-width="4"/>`);
  return flap(-36, 17 + sway, 15, 46) + flap(36, -17 + sway, 15, 46) + flap(-19, 7 + sway, 15, 52) + flap(19, -7 + sway, 15, 52) + rot(x, y + 6, sway * 0.8, red('M-15 0H15L13 66 0 82 -13 66Z', 6) + '<path d="M-10 4L-9 64 0 74 9 64 10 4" fill="none" stroke="#f0b34a" stroke-width="3.200"/><path d="M-5 22H5V36H-2V30H2M0 44V60" fill="none" stroke="#f7c868" stroke-width="2.600"/>')
    + gold(`M${x - 46} ${y - 8}C${x - 18} ${y + 2} ${x + 18} ${y + 2} ${x + 46} ${y - 8}L${x + 45} ${y + 7}C${x + 18} ${y + 17} ${x - 18} ${y + 17} ${x - 45} ${y + 7}Z`, 4) + `<circle cx="${x}" cy="${y + 6}" r="11" fill="url(#gold)" stroke="#3a1c08" stroke-width="2"/><circle cx="${x}" cy="${y + 6}" r="5" fill="#b8261a" stroke="#5c1210" stroke-width="1.500"/>`;
}
/** Held at 0,0; the shaft runs left and the barbed blade hangs from its end. */
const SCYTHE = solid('M34 -5L-122 -7 -122 7 34 5Z', 'url(#shaft)', { hi: '#ffe0a8', lo: '#3a1c0a', line: '#2a1208', k: 4 }) + gold('M30 -8L46 0 30 8Z') + [-34, -72].map((x) => gold(`M${x - 5} -9H${x + 5}V9H${x - 5}Z`)).join('')
  + '<path d="M-150 0C-150 70 -108 128 34 176C-60 176 -130 122 -164 34Z" fill="#ff7a1a" opacity=".6" filter="url(#b5)"/>'
  + solid('M-128 -16C-134 -30 -132 -46 -120 -60C-126 -40 -116 -28 -104 -20L-108 6C-112 22 -110 32 -100 40L-116 42C-108 62 -98 74 -80 82L-94 88C-78 106 -62 116 -42 122L-54 132C-26 146 4 156 38 170C-12 176 -66 160 -104 128L-114 134 -112 118C-130 100 -142 80 -148 58L-162 56 -152 42C-156 26 -156 10 -152 -2L-174 -8 -150 -20Z', 'url(#blade)', { hi: '#fff3b8', lo: '#a3330c', line: '#54180a', k: 7, w: 2.2 })
  + '<path d="M-138 8C-138 58 -100 112 14 162" fill="none" stroke="#ffeeb0" stroke-width="3" opacity=".65" stroke-linecap="round"/>' + red('M-138 -16L-104 -14 -106 14 -140 12Z', 4) + gold('M-108 -12H-98V12H-108Z');
const FINGERS = [-10, -3, 4, 11].map((x) => bone(`M${x - 3.500} -9C${x - 2} -13 ${x + 3} -13 ${x + 4} -9L${x + 3} 8C${x + 2} 11 ${x - 2} 11 ${x - 3} 8Z`, 2)).join('');
const OPEN = bone('M-8 -8H8L10 8C6 14 -6 14 -9 8Z', 3) + [[-9, 6, 24], [-3, 11, 7], [4, 11, -8], [9, 6, -24]].map(([x, y, a]) => rot(x, y, a, bone('M-3 -2H3L2.600 12 0 20 -2.600 12Z', 1.800))).join('') + rot(-10, -2, 62, bone('M-3 -2H3L2.400 10 0 15 -2.400 10Z', 1.800));

export interface Pose { f: number; /** Turn of the scythe: 0 at his side, 90 overhead. */ swing: number; hand: P; bob: number; lean: number; jaw: number }
export function reaper(i: number, q: Pose) {
  const y = q.bob, hip: P = [CX, 482 + y], chest: P = [CX - 3 + q.lean, 412 + y], head: P = [CX - 8 + q.lean * 1.7, 330 + y];
  const sl: P = [chest[0] - 49, chest[1] - 24], sr: P = [chest[0] + 49, chest[1] - 24], hl: P = [q.hand[0], q.hand[1] + y], hr: P = [CX + 104 + q.lean * 0.5, 474 + y * 1.3];
  const el = joint(sl, hl, 52, 1), er = joint(sr, hr, 50, -1), fl: P = [CX - 36, FEET - 15], fr: P = [CX + 40, FEET - 13], jl: P = [hip[0] - 20, hip[1] + 8], jr: P = [hip[0] + 20, hip[1] + 8], kl = joint(jl, fl, 57, 1), kr = joint(jr, fr, 57, -1), sw = Math.sin(i * 0.8);
  const halo = `<g transform="translate(${head[0] + 50} ${head[1] - 26}) scale(.8 1)"><circle r="36" fill="#ff8a1e" opacity=".5" filter="url(#b5)"/>${Array.from({ length: 10 }, (_, k) => rot(0, 0, k * 36, '<path d="M-5 -30L0 -47 5 -30Z" fill="url(#gold)" stroke="#5a2c0c" stroke-width="1.400"/>')).join('')}<circle r="29" fill="none" stroke="#5a2c0c" stroke-width="8"/><circle r="29" fill="none" stroke="url(#gold)" stroke-width="5"/></g>`;
  const lantern = rot(hr[0] + 2, hr[1] + 24, sw * 6, `<path d="M0 -4V20" stroke="#c98a35" stroke-width="3" stroke-dasharray="4 2"/><circle cy="44" r="30" fill="#ffa02e" opacity=".55" filter="url(#b5)"/>${solid('M-11 26H11L14 60H-14Z', '#ffd268', { hi: '#fffbd8', lo: '#c4480f', k: 4 })}<path d="M-4 27L-6 59M4 27L6 59" stroke="#4a2410" stroke-width="2.600"/>${gold('M-13 28L0 16 13 28Z')}${gold('M-16 58H16V65H-16Z')}`);
  return `<ellipse cx="${CX}" cy="330" rx="270" ry="250" fill="url(#aura)" opacity=".4"/><g transform="translate(${chest[0] + 26} ${chest[1] + 8})">${wing(q.f)}</g><g transform="translate(${chest[0] - 26} ${chest[1] + 8}) scale(-1 1)">${wing(q.f * 0.9)}</g>${halo}`
    + part(jr, kr, longBone(9)) + part(kr, fr, longBone(8)) + part(kr, fr, greave) + boot(fr, 1) + part(jl, kl, longBone(9)) + part(kl, fl, longBone(8)) + part(kl, fl, greave) + boot(fl, -1)
    + part(sr, er, longBone(7.500)) + part(er, hr, longBone(6.500)) + part(er, hr, bracer) + lantern + rot(hr[0], hr[1] + 6, 4, OPEN)
    + ribs(chest[0], chest[1]) + skirt(hip[0], hip[1], sw * 1.800 + q.lean * 0.12) + bone(`M${head[0] - 7} ${head[1] + 26}H${head[0] + 10}L${chest[0] + 9} ${chest[1] - 30}H${chest[0] - 8}Z`, 3)
    + skull(head[0], head[1], q.lean * 0.4 - 3, q.jaw) + pauldron(sr[0] + 4, sr[1] - 2, 1)
    + part(sl, el, longBone(7.500)) + part(el, hl, longBone(6.500)) + part(el, hl, bracer) + pauldron(sl[0] - 4, sl[1] - 2, -1) + rot(hl[0], hl[1], q.swing - 6, SCYTHE + FINGERS);
}
const wave = Array.from({ length: 8 }, (_, i) => Math.sin((i / 8) * Math.PI * 2));
const HIT: Pose[] = [ // wind up, overhead, down across the front, recover
  { f: 0.6, swing: 38, hand: [338, 440], bob: -2, lean: 6, jaw: 6 }, { f: 1, swing: 84, hand: [352, 372], bob: -6, lean: 14, jaw: 4 }, { f: 1.2, swing: 108, hand: [368, 338], bob: -9, lean: 18, jaw: 12 }, { f: -0.4, swing: 40, hand: [330, 410], bob: 4, lean: -10, jaw: 18 },
  { f: -1, swing: -22, hand: [326, 476], bob: 10, lean: -24, jaw: 20 }, { f: -0.8, swing: -30, hand: [336, 486], bob: 9, lean: -20, jaw: 16 }, { f: -0.3, swing: -14, hand: [336, 480], bob: 4, lean: -8, jaw: 12 }, { f: 0, swing: 0, hand: [340, 470], bob: 0, lean: 0, jaw: 12 }];
export const reaperSheet = () => grid(4, RW, RH, [...wave.map((f, i) => reaper(i, { f, swing: f * 2, hand: [340, 470], bob: f * 3, lean: 0, jaw: 17 + f * 2 })), ...HIT.map((q, i) => reaper(i, q))]);
if (process.argv[1]?.endsWith('reaper.ts') && process.argv[2]) { // node tools/reaper.ts out.png: two frames, to look at while drawing
  const { chromium } = await import('playwright-core'), { KIT, render } = await import('./svgkit.ts'), b = await chromium.launch({ channel: 'chrome' });
  await render(b, process.argv[2], RW * 2, RH, `<rect width="100%" height="100%" fill="#2c3a50"/><defs>${KIT}${REAPER_DEFS}</defs>${grid(2, RW, RH, [reaper(0, { f: 0, swing: 0, hand: [340, 470], bob: 0, lean: 0, jaw: 12 }), reaper(2, HIT[2])])}`);
  await b.close();
}
