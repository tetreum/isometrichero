import type { Entity, Level, MapDef } from './types.ts';
import { fights, holds, judge, newState, powerAfter, reachable, resolve } from './rules.ts';
import type { State } from './rules.ts';

export interface Solution { stuck: boolean; min: number; max: number; states: number }

/** Explores every order of play. `stuck` is true if any order leaves the player unable to finish. For small maps. */
export function solve(l: Level, limit = 200_000): Solution {
  const seen = new Set<string>();
  const memoReach = new Map<string, Entity[]>();
  const out: Solution = { stuck: false, min: Infinity, max: 0, states: 0 };
  const walk = (power: number, gone: Set<string>) => {
    const g = [...gone].sort().join();
    const id = `${power}|${g}`;
    if (seen.has(id)) return;
    seen.add(id);
    if (++out.states > limit) throw new Error('Level too large to solve exhaustively');
    let near = memoReach.get(g);
    if (!near) memoReach.set(g, (near = reachable(l, { ...newState(l), gone }).filter(fights)));
    const moves = near.filter((e) => judge(power, e, gone) !== 'lose');
    if (!moves.length) { out.stuck = true; return; }
    for (const e of moves) {
      const p = powerAfter(power, e, gone), s: State = { power, pos: l.start, gone: new Set(gone) };
      resolve(s, e);
      if (e.final && s.gone.has(e.id)) { out.min = Math.min(out.min, p); out.max = Math.max(out.max, p); } else walk(p, s.gone);
    }
  };
  walk(l.startPower, new Set());
  return out;
}

/** Plays like a sensible beginner: nearest beatable target first. */
export function autoplay(l: Level): { power: number; order: string[] } {
  const s = newState(l), order: string[] = [];
  for (;;) {
    const e = reachable(l, s).filter((t) => fights(t) && judge(s.power, t, s.gone) !== 'lose')
      .sort((a, b) => Math.hypot(a.x - s.pos.x, a.y - s.pos.y) - Math.hypot(b.x - s.pos.x, b.y - s.pos.y))[0];
    if (!e) return { power: s.power, order };
    resolve(s, e); s.pos = { x: e.x, y: e.y };
    if (!s.gone.has(e.id)) continue;
    order.push(e.id);
    if (e.final) return { power: s.power, order };
  }
}

/** One thing the campaign check did, in order. */
export interface Deed { map: string; id: string; power: number }
/**
 * Plays the whole game with the worst luck possible: multipliers are taken but count for nothing.
 * Without multipliers the order of play cannot matter (gains only add up, and nothing ever closes),
 * and a real multiplier only adds power, so if this finishes then no order of play can get stuck.
 */
export function campaign(maps: Record<string, MapDef>, start: string, talk: (npc: string, gone: ReadonlySet<string>) => string | null | undefined): { power: number; gone: Set<string>; deeds: Deed[]; left: string[] } {
  const gone = new Set<string>(), open = new Set([start]), deeds: Deed[] = [];
  let power = maps[start].startPower;
  for (let moved = true; moved;) {
    moved = false;
    for (const id of open) {
      const m = maps[id];
      for (const e of reachable(m, { power, pos: m.start, gone })) {
        if (e.type === 'door') { if (holds(e.needs, gone) && !open.has(e.to!)) { open.add(e.to!); moved = true; } continue; }
        if (e.type === 'npc') { const f = talk(e.id, gone); if (f && !gone.has(f)) { gone.add(f); deeds.push({ map: id, id: f, power }); moved = true; } continue; }
        if (e.type === 'shrine') { if (holds(e.needs, gone) && !gone.has(e.id)) { gone.add(e.id); deeds.push({ map: id, id: e.id, power }); moved = true; } continue; }
        if (!fights(e)) continue;
        const s: State = { power, pos: m.start, gone };
        if (e.times) gone.add(e.id); else if (resolve(s, e) === 'lose') continue; else power = s.power;
        deeds.push({ map: id, id: e.id, power }); moved = true;
        break; // the map changed, look again
      }
    }
  }
  const left = Object.values(maps).flatMap((m) => m.entities.filter((e) => fights(e) && !gone.has(e.id)).map((e) => `${m.id}/${e.id}`));
  return { power, gone, deeds, left };
}
