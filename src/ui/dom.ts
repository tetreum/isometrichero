import { audio } from '../audio.ts';

type Kid = Node | string | null | undefined | false;
/** Makes an element: h('div.card.on', { title: 'x' }, 'text', child). */
export function h<T extends HTMLElement = HTMLElement>(sel: string, props: Record<string, unknown> = {}, ...kids: Kid[]): T {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div') as T;
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'style') Object.assign(e.style, v); else e.setAttribute(k, v === true ? '' : String(v)); }
  e.append(...kids.filter((k): k is Node | string => k !== null && k !== undefined && k !== false));
  return e;
}
/** Gold button; `quiet` is the darker second choice. */
export function button(label: Kid | Kid[], run: () => void, o: { quiet?: boolean; off?: boolean; small?: boolean; name?: string; cls?: string } = {}) {
  const b = h<HTMLButtonElement>(`button.btn${o.quiet ? '.quiet' : ''}${o.small ? '.small' : ''}${o.cls ? `.${o.cls}` : ''}`, { type: 'button', 'aria-label': o.name, 'aria-disabled': o.off ? 'true' : undefined }, ...(Array.isArray(label) ? label : [label]));
  b.addEventListener('click', () => { if (o.off) audio.no(); else { audio.tap(); run(); } });
  return b;
}
const PATHS: Record<string, string> = {
  journal: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6',
  blessings: 'M12 3l2.6 5.6 6 .7-4.500 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.7z',
  map: 'M9 5 3.500 7v12L9 17l6 2 5.500-2V5L15 7zM9 5v12M15 7v12',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  close: 'M6 6l12 12M18 6 6 18',
};
export function icon(name: string) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[name]); s.append(p);
  return s;
}
/** Part of a character strip as a picture. `size` is the width in em; `crop` is x, y, w, h inside the frame. */
export function face(strip: string, crop: [number, number, number, number], size: number, sheet: [number, number], frame = 0, frameW = 336) {
  const [x, y, w, hh] = crop, k = size / w;
  return h('i.face', { style: { width: `${size}em`, height: `${hh * k}em`, backgroundImage: `url(assets/chars/${strip}.webp)`, backgroundSize: `${sheet[0] * k}em ${sheet[1] * k}em`, backgroundPosition: `${-(frame * frameW + x) * k}em ${-y * k}em` } });
}
