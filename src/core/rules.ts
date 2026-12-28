import { KIND } from './sizes.ts';
import type { Cell, Entity, Level, Solid } from './types.ts';

/** `gone` holds everything that has happened: beaten enemies, taken items, story flags. */
export interface State { power: number; pos: Cell; gone: Set<string>; bonus?: Bonus }
/** Multipliers on what enemies and items give; 1 means none. */
export interface Bonus { enemy: number; item: number }
export type Outcome = 'win' | 'lose' | 'take';
export const NO_BONUS: Bonus = { enemy: 1, item: 1 };

export const newState = (l: Level): State => ({ power: l.startPower, pos: { ...l.start }, gone: new Set() });
const key = (x: number, y: number) => `${Math.floor(x)},${Math.floor(y)}`;

/** Conditions are flags joined by & (all) or | (any); ! negates. '' always holds. */
export function holds(cond: string | undefined, gone: ReadonlySet<string>): boolean {
  if (!cond) return true;
  return cond.split('|').some((part) => part.split('&').every((f) => { const t = f.trim(); return t.startsWith('!') ? !gone.has(t.slice(1)) : gone.has(t); }));
}
export const present = (e: Entity, gone: ReadonlySet<string>) => (e.type === 'shrine' || !gone.has(e.id)) && holds(e.when, gone);

export function walkable(l: Level, gone: ReadonlySet<string>): Set<string> {
  const s = new Set<string>();
  for (const r of [...l.floors, ...l.stairs])
    for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) s.add(key(x, y));
  for (const c of l.blocked) s.delete(key(c.x, c.y));
  for (const g of l.gates) if (!gateOpen(g.guards, gone)) for (const c of g.cells) s.delete(key(c.x, c.y));
  return s;
}
export const gateOpen = (guards: string[], gone: ReadonlySet<string>) => guards.every((g) => gone.has(g));

/** How far the hero's feet stay from an edge, in cells. Under a half, so every gap of one cell can be passed. */
const ROOM = 0.4;
/** Shortest walk as straight lines that only turn at corners, or null when a gate or the void is in the way. Starts after `from`.
 * With `beside` it leads to `to`, or next to it when that stands on ground that cannot be walked on. */
export function findPath(l: Level, gone: ReadonlySet<string>, from: Cell, to: Cell, beside = false, round: Solid[] = []): Cell[] | null {
  const cells = [...walkable(l, gone), key(from.x, from.y)].map((k) => k.split(',').map(Number));
  const x0 = Math.min(...cells.map((c) => c[0])) - 1, y0 = Math.min(...cells.map((c) => c[1])) - 1;
  const w = Math.max(...cells.map((c) => c[0])) - x0 + 2, h = Math.max(...cells.map((c) => c[1])) - y0 + 2, grid = new Uint8Array(w * h);
  for (const [x, y] of cells) grid[(y - y0) * w + x - x0] = 1;
  const ok = (x: number, y: number) => x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && grid[(y - y0) * w + x - x0] === 1;
  /** The nearest spot in the same cell that keeps clear of the edges. */
  const clear = (c: Cell): Cell => {
    const i = Math.floor(c.x), j = Math.floor(c.y);
    let x = c.x - i, y = c.y - j;
    if (!ok(i - 1, j)) x = Math.max(x, ROOM);
    if (!ok(i + 1, j)) x = Math.min(x, 1 - ROOM);
    if (!ok(i, j - 1)) y = Math.max(y, ROOM);
    if (!ok(i, j + 1)) y = Math.min(y, 1 - ROOM);
    const sx = x < ROOM ? -1 : x > 1 - ROOM ? 1 : 0, sy = y < ROOM ? -1 : y > 1 - ROOM ? 1 : 0;
    if (sx && sy && !ok(i + sx, j + sy)) {
      const ax = sx < 0 ? ROOM : 1 - ROOM, ay = sy < 0 ? ROOM : 1 - ROOM;
      if (Math.abs(ax - x) < Math.abs(ay - y)) x = ax; else y = ay;
    }
    return { x: i + x, y: j + y };
  };
  const solid = spare(round, from, beside ? to : null), hits = (a: Cell, b: Cell) => solid.some((s) => gap(a, b, s) < s.r - 1e-6);
  /** Whether the straight line stays clear of every edge. */
  const sees = (a: Cell, b: Cell) => {
    if (hits(a, b)) return false;
    if (a.x > b.x) [a, b] = [b, a];
    const e = 1e-6, dx = b.x - a.x, y = (x: number) => a.y + ((b.y - a.y) * (Math.min(b.x, Math.max(a.x, x)) - a.x)) / dx;
    for (let i = Math.floor(a.x - ROOM + e); i <= Math.floor(b.x + ROOM - e); i++) {
      const p = dx < e ? a.y : y(i - ROOM), q = dx < e ? b.y : y(i + 1 + ROOM);
      for (let j = Math.floor(Math.min(p, q) - ROOM + e); j <= Math.floor(Math.max(p, q) + ROOM - e); j++) if (!ok(i, j)) return false;
    }
    return true;
  };
  const i = Math.floor(to.x), j = Math.floor(to.y);
  const ends = ok(i, j) ? [clear(to)] : beside ? [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => ok(i + a, j + b)).map(([a, b]) => clear({ x: i + a + 0.5, y: j + b + 0.5 })) : [];
  // A tap on something solid means the nearest spot beside it
  const under = beside ? undefined : solid.find((s) => ends.some((e) => Math.hypot(e.x - s.x, e.y - s.y) < s.r));
  if (under) ends.splice(0, 9, ...ring(under).filter((q) => ok(Math.floor(q.x), Math.floor(q.y))).map(clear).filter((q) => !hits(q, q)).sort((a, b) => Math.hypot(a.x - to.x, a.y - to.y) - Math.hypot(b.x - to.x, b.y - to.y)).slice(0, 1));
  if (!ends.length) return null;
  // The only places worth turning at are the corners that stick out into the floor
  const nodes = [clear(from), ...ends];
  for (let x = x0 + 1; x < x0 + w; x++) for (let y = y0 + 1; y < y0 + h; y++) {
    const shut = [[-1, -1], [0, -1], [-1, 0], [0, 0]].filter(([a, b]) => !ok(x + a, y + b));
    if (shut.length === 1) nodes.push({ x: x + (shut[0][0] ? ROOM : -ROOM), y: y + (shut[0][1] ? ROOM : -ROOM) });
  }
  for (const s of solid) for (const q of ring(s)) if (ok(Math.floor(q.x), Math.floor(q.y)) && !hits(q, q) && sees(q, q)) nodes.push(q);
  // Best first: the way so far plus the straight line that is left
  const left = nodes.map((n) => Math.min(...ends.map((e) => Math.hypot(e.x - n.x, e.y - n.y))));
  const cost = nodes.map((_, n) => (n ? Infinity : 0)), prev = nodes.map(() => 0), done = nodes.map(() => false);
  for (;;) {
    let cur = -1;
    for (let n = 0; n < nodes.length; n++) if (!done[n] && cost[n] + left[n] < (cur < 0 ? Infinity : cost[cur] + left[cur])) cur = n;
    if (cur < 0) return null;
    if (cur >= 1 && cur <= ends.length) {
      const out: Cell[] = [];
      for (let n = cur; n; n = prev[n]) out.unshift(nodes[n]);
      return out;
    }
    done[cur] = true;
    for (let n = 1; n < nodes.length; n++) {
      if (done[n]) continue;
      const c = cost[cur] + Math.hypot(nodes[n].x - nodes[cur].x, nodes[n].y - nodes[cur].y);
      if (c < cost[n] - 1e-9 && sees(nodes[cur], nodes[n])) { cost[n] = c; prev[n] = cur; }
    }
  }
}
/** Distance from a point to the line between two others. */
const gap = (a: Cell, b: Cell, p: Cell) => { const dx = b.x - a.x, dy = b.y - a.y, d = dx * dx + dy * dy, t = d ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / d)) : 0; return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y); };
/** Whoever already stands close to something, or wants to get close to it, may: those things shrink to fit. */
const spare = (round: Solid[], from: Cell, to: Cell | null) => round.map((s) => ({ ...s, r: Math.min(s.r, Math.hypot(s.x - from.x, s.y - from.y) - 0.01, to ? Math.hypot(s.x - to.x, s.y - to.y) - 0.01 : Infinity) })).filter((s) => s.r > 0.05);
/** Turning points around something round; the lines between them just touch it. */
const ring = (s: Solid) => Array.from({ length: 12 }, (_, k) => { const a = (k * Math.PI) / 6, r = s.r / Math.cos(Math.PI / 12) + 1e-3; return { x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r }; });
/** Half the hero's width. */
const BODY = 0.25;
/** Everything standing on the map that is walked around, the hero's own width included. */
export function inTheWay(l: Level, gone: ReadonlySet<string>, props: Solid[], but?: Entity) {
  const people = l.entities.filter((e) => e !== but && e.id !== but?.id && e.type !== 'door' && e.type !== 'raids' && present(e, gone)).map((e) => ({ x: e.x, y: e.y, r: (e.type === 'enemy' ? KIND[e.kind!].base * (e.scale ?? 1) : 0.4) + BODY }));
  return { props: props.map((s) => ({ ...s, r: s.r + BODY })), people };
}
/** The walk a player expects: around pillars, statues and everybody but the one it leads to.
 * Where they stand too close together to pass, it squeezes by, because only gates may ever stop the hero. */
export function route(l: Level, gone: ReadonlySet<string>, from: Cell, to: Cell | Entity, props: Solid[]): Cell[] | null {
  const who = 'id' in to ? to : undefined, direct = findPath(l, gone, from, to, !!who);
  if (!direct) return null;
  const { props: p, people } = inTheWay(l, gone, props, who), thin = (s: Solid[], k: number) => s.map((o) => ({ ...o, r: o.r * k }));
  for (const all of [[...p, ...people], [...thin(p, 0.7), ...thin(people, 0.7)], [...thin(p, 0.4), ...thin(people, 0.4)]]) {
    // Only what the walk runs into is looked at, until it runs into nothing more
    let left = spare(all, from, who ?? null), way: Cell[] | null = direct;
    for (const met: Solid[] = []; way; way = findPath(l, gone, from, to, !!who, met)) {
      const line = [from, ...way], hit = left.filter((s) => way!.some((q, i) => gap(line[i], q, s) < s.r - 1e-6));
      if (!hit.length) return way;
      met.push(...hit); left = left.filter((s) => !hit.includes(s));
    }
  }
  return direct;
}
/** Ends a walk `reach` short of `to`, on its last straight line. */
export function stopShort(from: Cell, path: Cell[], to: Cell, reach: number): Cell[] {
  const a = path.at(-2) ?? from, b = path.at(-1);
  if (!b) return path;
  const far = (t: number) => Math.hypot(a.x + (b.x - a.x) * t - to.x, a.y + (b.y - a.y) * t - to.y);
  if (far(1) >= reach) return path;
  if (far(0) <= reach) return path.slice(0, -1);
  let lo = 0, hi = 1;
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (far(m) > reach) lo = m; else hi = m; }
  return [...path.slice(0, -1), { x: a.x + (b.x - a.x) * hi, y: a.y + (b.y - a.y) * hi }];
}
/** Cuts a walk into steps of at most one cell, with a step ending where stairs begin and end. */
export function stepsOf(l: Level, from: Cell, path: Cell[]): Cell[] {
  const out: Cell[] = [];
  let a = from;
  for (const b of path) {
    const cuts = l.stairs.flatMap((s) => [s.x, s.x + s.w].map((x) => ({ t: (x - a.x) / (b.x - a.x), s }))).filter(({ t, s }) => { const y = a.y + (b.y - a.y) * t; return t > 0.001 && t < 0.999 && y >= s.y && y <= s.y + s.h; }).map((c) => c.t).sort((p, q) => p - q);
    let t0 = 0;
    for (const t1 of [...cuts, 1]) {
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * (t1 - t0) - 0.01));
      for (let k = 1; k <= n; k++) { const t = t0 + ((t1 - t0) * k) / n; out.push(t === 1 ? { ...b } : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
      t0 = t1;
    }
    a = b;
  }
  return out;
}

/** Every value a boss goes through; one entry for everything else. */
export const stages = (e: Entity) => [e.value ?? 0, ...(e.phases ?? [])];
export function stageOf(e: Entity, gone: ReadonlySet<string>) {
  let i = 0;
  while (gone.has(`${e.id}#${i + 1}`)) i++;
  return i;
}
export const valueNow = (e: Entity, gone: ReadonlySet<string> = new Set()) => stages(e)[stageOf(e, gone)];

/** You need strictly more power than an enemy to win. */
export const judge = (power: number, e: Entity, gone?: ReadonlySet<string>): Outcome =>
  e.type === 'item' ? 'take' : power > valueNow(e, gone) ? 'win' : 'lose';

export const powerAfter = (power: number, e: Entity, gone?: ReadonlySet<string>, b: Bonus = NO_BONUS) =>
  e.times ? power * e.times : power + Math.round(valueNow(e, gone) * (e.type === 'enemy' ? b.enemy : b.item));

/** Applies an interaction. Losing changes nothing at all. A boss with forms left stays, one form weaker in number. */
export function resolve(s: State, e: Entity): Outcome {
  const o = judge(s.power, e, s.gone);
  if (o === 'lose') return o;
  s.power = powerAfter(s.power, e, s.gone, s.bonus);
  const k = stageOf(e, s.gone);
  s.gone.add(k < stages(e).length - 1 ? `${e.id}#${k + 1}` : e.id);
  return o;
}

/** Everything that can be walked to right now. Fills outwards once instead of searching a path to each target. */
export function reachable(l: Level, s: State): Entity[] {
  const ok = walkable(l, s.gone), start = key(s.pos.x, s.pos.y), seen = new Set([start]), todo = [start];
  while (todo.length) {
    const [x, y] = todo.pop()!.split(',').map(Number);
    for (const n of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (ok.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); }
  }
  return l.entities.filter((e) => {
    if (!present(e, s.gone)) return false;
    const x = Math.floor(e.x), y = Math.floor(e.y);
    return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => seen.has(`${x + a},${y + b}`));
  });
}
export const fights = (e: Entity) => e.type === 'enemy' || e.type === 'item';

/** The same map with every number multiplied, for later climbs. */
export const scaled = <T extends Level>(l: T, f: number): T => f === 1 ? l
  : { ...l, startPower: l.startPower * f, entities: l.entities.map((e) => ({ ...e, value: e.value && e.value * f, phases: e.phases?.map((v) => v * f) })) };

export function format(n: number): string {
  if (n < 10000) return String(Math.floor(n));
  const units = ['', 'K', 'M', 'B', 'T'];
  let i = 0;
  while (n >= 999.5) { n /= 1000; i++; }
  const u = units[i] ?? String.fromCharCode(97 + Math.floor((i - 5) / 26)) + String.fromCharCode(97 + ((i - 5) % 26));
  return (n >= 99.95 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, '')) + u;
}
