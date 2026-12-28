// Finds numbers that lie over somebody else and things hidden behind each other: node tools/crowd.ts [map] lists them and proposes places.
import { MAPS } from '../content/maps/index.ts';
import { SLOTS, raidMaps } from '../content/maps/raids.ts';
import { KIND } from '../src/core/sizes.ts';
import type { Entity, MapDef } from '../src/core/types.ts';

interface Box { l: number; r: number; t: number; b: number }
const zAt = (m: MapDef, x: number, y: number) => { for (const t of m.stairs) if (x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) return t.fromZ + ((t.toZ - t.fromZ) * (x - t.x)) / t.w; return m.floors.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.z ?? null; };
/** Screen boxes of a fighter or thing (its solid middle) and of its number. */
export function boxes(m: MapDef, e: Entity) {
  const k = e.type === 'enemy' ? KIND[e.kind!] : e.art === 'prisoner' ? { w: 150, h: 230 } : { w: 120, h: 110 }, s = e.type === 'enemy' ? e.scale ?? 1 : 1, x = (e.x - e.y) * 64, y = (e.x + e.y) * 32 + (zAt(m, e.x, e.y) ?? 0), w = Math.min(k.w, 330) * s, h = k.h * s;
  return { body: { l: x - w * 0.36, r: x + w * 0.36, t: y - h * 0.92, b: y } as Box, label: { l: x - 46, r: x + 46, t: y - h - 38, b: y - h + 2 } as Box };
}
const over = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
const area = (a: Box) => (a.r - a.l) * (a.b - a.t);
/** How badly two things get in each other's way: 0 is fine, 1 is a whole number or body covered. */
export function clash(m: MapDef, a: Entity, b: Entity) { const p = boxes(m, a), q = boxes(m, b); return Math.max(over(p.label, q.body) / area(p.label), over(q.label, p.body) / area(q.label), over(p.label, q.label) / area(p.label), (over(p.body, q.body) / Math.min(area(p.body), area(q.body))) * 0.6); }
export const marked = (m: MapDef) => m.entities.filter((e) => e.type === 'enemy' || e.type === 'item');
export function clashes(m: MapDef, limit = 0.25) { const all = marked(m), out: [string, string, number][] = []; all.forEach((a, i) => all.slice(i + 1).forEach((b) => { const c = clash(m, a, b); if (c > limit) out.push([a.id, b.id, Number(c.toFixed(2))]); })); return out; }
/** The raid hall with a fighter on every spot and the hero at the door: if this is clear, every run is. */
function raidHall(): MapDef {
  const foe = (id: string, [x, y]: number[], kind: Entity['kind'] = 'skeleton', scale = 1): Entity => ({ id, type: 'enemy', kind, x, y, scale });
  return { ...raidMaps[0], id: 'raid-slots', entities: [foe('hero', [8.2, 22.1]), foe('g1', [8, 14.6], 'brute'), foe('g2', [13.5, 9.6], 'brute', 1.05), foe('g3', [6.9, 6.4], 'brute', 1.15), ...Object.entries(SLOTS).flatMap(([k, v]) => v.map((p, i) => foe(`${k}${i}`, p, 'caster')))] };
}
if (process.argv[1]?.endsWith('crowd.ts')) for (const m of [...Object.values(MAPS), raidHall()]) {
  if (process.argv[2] && m.id !== process.argv[2]) continue;
  const bad = clashes(m); console.log(m.id, bad.length ? '' : 'clear');
  const work = { ...m, entities: m.entities.map((e) => ({ ...e })) }, total = () => marked(work).reduce((n, a, i, all) => n + all.slice(i + 1).reduce((k, b) => k + Math.max(0, clash(work, a, b) - 0.12), 0), 0), first = new Map(m.entities.map((e) => [e.id, e]));
  // Smallest moves first: each round takes the one move that clears the most for its distance
  for (let round = 0; round < 14 && total() > 0.05; round++) {
    let best: [number, Entity, number, number] | null = null; const now = total();
    for (const id of new Set(clashes(work, 0.12).flatMap(([a, b]) => [a, b]))) {
      if (/^(hero|g\d)$/.test(id)) continue; // guards stand in their doorways
      const e = work.entities.find((q) => q.id === id)!, [x, y] = [e.x, e.y], o = first.get(id)!;
      for (let dx = -3; dx <= 3; dx += 0.3) for (let dy = -3; dy <= 3; dy += 0.3) {
        const nx = Math.round((o.x + dx) * 10) / 10, ny = Math.round((o.y + dy) * 10) / 10, z = zAt(m, o.x, o.y);
        if ([[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].some(([a, b]) => zAt(m, nx + a, ny + b) !== z) || m.blocked.some((c) => Math.abs(c.x + 0.5 - nx) < 1 && Math.abs(c.y + 0.5 - ny) < 1)) continue;
        if (work.entities.some((q) => q !== e && Math.hypot(q.x - nx, q.y - ny) < 1.5) || m.gates.some((g) => g.cells.some((c) => Math.hypot(c.x + 0.5 - nx, c.y + 0.5 - ny) < 1) && Math.hypot(dx, dy) > 0.1)) continue;
        e.x = nx; e.y = ny; const gain = now - total() - 0.06 * Math.hypot(dx, dy); if (gain > 0.02 && (!best || gain > best[0])) best = [gain, e, nx, ny];
      }
      e.x = x; e.y = y;
    }
    if (!best) break;
    best[1].x = best[2]; best[1].y = best[3];
  }
  if (bad.length) console.log('  now ', bad.map((b) => b.join(' ')).join(', '), '\n  move', work.entities.filter((e) => e.x !== first.get(e.id)!.x || e.y !== first.get(e.id)!.y).map((e) => `${e.id} ${e.x},${e.y}`).join('; '), '\n  left', clashes(work).map((b) => b.join(' ')).join(', ') || 'none');
}
