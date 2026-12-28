import type { Cell, Entity, Level } from './types.ts';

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

/** Shortest walk between cells, or null when a gate or the void is in the way. Ends beside `to` when `beside` is set. */
export function findPath(l: Level, gone: ReadonlySet<string>, from: Cell, to: Cell, beside = false): Cell[] | null {
  const ok = walkable(l, gone);
  const goal = key(to.x, to.y), start = key(from.x, from.y);
  // A guard standing on its own closed cell can still be reached from next to it.
  const near = (k: string) => {
    if (!beside) return k === goal;
    const [x, y] = k.split(',').map(Number);
    return Math.abs(x - Math.floor(to.x)) + Math.abs(y - Math.floor(to.y)) <= 1;
  };
  const cost = new Map([[start, 0]]), prev = new Map<string, string>(), open = new Set([start]);
  while (open.size) {
    let cur = '', best = Infinity;
    for (const k of open) if (cost.get(k)! < best) { best = cost.get(k)!; cur = k; }
    open.delete(cur);
    if (near(cur)) {
      const out: Cell[] = [];
      for (let k: string | undefined = cur; k && k !== start; k = prev.get(k)) {
        const [x, y] = k.split(',').map(Number);
        out.unshift({ x: x + 0.5, y: y + 0.5 });
      }
      return out;
    }
    const [x, y] = cur.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = `${x + dx},${y + dy}`;
      if (!ok.has(n)) continue;
      if (dx && dy && (!ok.has(`${x + dx},${y}`) || !ok.has(`${x},${y + dy}`))) continue;
      const c = best + (dx && dy ? 1.41 : 1);
      if (c < (cost.get(n) ?? Infinity)) { cost.set(n, c); prev.set(n, cur); open.add(n); }
    }
  }
  return null;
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
