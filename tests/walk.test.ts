import { describe, expect, it } from 'vitest';
import { ALL_MAPS } from '../content/maps/index.ts';
import { RAIDS, dice, makeRaid } from '../content/maps/raids.ts';
import { QUESTS } from '../content/story.ts';
import { findPath, holds, inTheWay, present, route, stepsOf, stopShort, walkable } from '../src/core/rules.ts';
import type { Cell, Level } from '../src/core/types.ts';
import { solidsOf } from '../src/scenes/solids.ts';

const length = (a: Cell, p: Cell[]) => p.reduce((s, c, i) => s + Math.hypot(c.x - (p[i - 1] ?? a).x, c.y - (p[i - 1] ?? a).y), 0);
const free = (l: Level, ok: Set<string>, a: Cell, b: Cell, m = 0.39) => { for (let t = 0; t <= 1; t += 0.002) for (const [i, j] of [[-m, -m], [m, -m], [-m, m], [m, m]]) if (!ok.has(`${Math.floor(a.x + (b.x - a.x) * t + i)},${Math.floor(a.y + (b.y - a.y) * t + j)}`)) return false; return true; };
const height = (l: Level, c: Cell) => { const s = l.stairs.find((r) => c.x >= r.x && c.x < r.x + r.w && c.y >= r.y && c.y < r.y + r.h); return s ? s.fromZ + ((s.toZ - s.fromZ) * (c.x - s.x)) / s.w : l.floors.find((r) => c.x >= r.x && c.x < r.x + r.w && c.y >= r.y && c.y < r.y + r.h)!.z; };

describe('walking', () => {
  for (const l of ALL_MAPS) it(`${l.id}: straight when nothing is in the way, never off the floor, never longer than a detour`, () => {
    const rnd = dice(7), gone = new Set(l.gates.flatMap((g) => g.guards)), ok = walkable(l, gone), cells = [...ok].map((k) => k.split(',').map(Number));
    const spot = () => { const [x, y] = cells[Math.floor(rnd() * cells.length)]; return { x: x + 0.41 + rnd() * 0.18, y: y + 0.41 + rnd() * 0.18 }; };
    for (let n = 0; n < 60; n++) {
      const a = spot(), b = spot(), c = spot(), p = findPath(l, gone, a, b)!;
      expect(p).not.toBeNull();
      expect(p.at(-1)).toEqual(b);
      if (free(l, ok, a, b, 0.4)) expect(p).toHaveLength(1);
      [a, ...p].slice(0, -1).forEach((q, i) => expect(free(l, ok, q, p[i])).toBe(true));
      for (let i = 0; i < p.length - 1; i++) expect(free(l, ok, i ? p[i - 1] : a, p[i + 1], 0.4)).toBe(false); // every turn is needed
      expect(length(a, p)).toBeLessThanOrEqual(length(a, findPath(l, gone, a, c)!) + length(c, findPath(l, gone, c, b)!) + 1e-6);
      const s = stepsOf(l, a, p);
      expect(length(a, s)).toBeCloseTo(length(a, p), 5);
      s.forEach((q, i) => { const o = i ? s[i - 1] : a, m = { x: (o.x + q.x) / 2, y: (o.y + q.y) / 2 }; expect(Math.abs(height(l, m) - (height(l, o) + height(l, q)) / 2)).toBeLessThan(1); });
    }
  });
  for (const l of [...ALL_MAPS.filter((m) => m.entities.length), ...RAIDS.map((r) => makeRaid(r.id, 3, 1, []).map)]) it(`${l.id}: goes around pillars, statues and everybody else`, () => {
    const rnd = dice(11), props = solidsOf(l);
    let walks = 0, tight = 0;
    expect(props.length).toBeGreaterThan(5);
    for (let n = 0; n < 60; n++) {
      const gone = new Set(n % 2 ? l.gates.flatMap((g) => g.guards) : []), cells = [...walkable(l, gone)].map((k) => k.split(',').map(Number)), [x, y] = cells[Math.floor(rnd() * cells.length)], a = { x: x + 0.5, y: y + 0.5 };
      const here = l.entities.filter((e) => present(e, gone)), e = here[Math.floor(rnd() * here.length)], way = route(l, gone, a, e, props);
      expect(way === null).toBe(findPath(l, gone, a, e, true) === null); // only gates stop the hero
      if (!way) continue;
      const w = inTheWay(l, gone, props, e), clear = (k: number) => [...w.props, ...w.people].every((s) => {
        const room = Math.min(s.r * k, Math.hypot(s.x - a.x, s.y - a.y) - 0.02, Math.hypot(s.x - e.x, s.y - e.y) - 0.02) - 0.01;
        return [a, ...way].slice(0, -1).every((q, i) => { for (let t = 0; t <= 1; t += 0.02) if (Math.hypot(q.x + (way[i].x - q.x) * t - s.x, q.y + (way[i].y - q.y) * t - s.y) < room) return false; return true; });
      });
      walks++; if (!clear(1)) tight++;
      expect(clear(0.4)).toBe(true);
    }
    expect(tight / walks).toBeLessThan(0.1); // squeezing by is the exception
  });
  it('stops at arm\'s length on the same line', () => {
    expect(stopShort({ x: 0, y: 0 }, [{ x: 10, y: 0 }], { x: 10, y: 0 }, 2)[0].x).toBeCloseTo(8);
    expect(stopShort({ x: 9, y: 0 }, [{ x: 10, y: 0 }], { x: 10, y: 0 }, 2)).toEqual([]);
  });
});
it('a side quest done before it was asked for still counts', () => {
  for (const id of ['mill', 'cargo']) { const q = QUESTS.find((o) => o.id === id)!, gone = new Set(q.steps.flatMap((s) => s.done.split('&'))); expect(holds(q.begin, gone)).toBe(true); expect(holds(q.begin, new Set())).toBe(false); }
});
