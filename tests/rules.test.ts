import { describe, expect, it } from 'vitest';
import { gateOfBones as level } from '../content/maps/gate.ts';
import { findPath, format, newState, reachable, resolve } from '../src/core/rules.ts';
import { autoplay, solve } from '../src/core/solver.ts';

const get = (id: string) => level.entities.find((e) => e.id === id)!;

describe('rules', () => {
  it('replays the video: 3, 5, 8, 20', () => {
    const s = newState(level);
    const seen = ['bones2', 'bones3', 'sword'].map((id) => { resolve(s, get(id)); return s.power; });
    expect(seen).toEqual([5, 8, 20]);
  });
  it('losing changes nothing', () => {
    const s = newState(level);
    expect(resolve(s, get('brute10'))).toBe('lose');
    expect(s.power).toBe(3);
    expect(s.gone.size).toBe(0);
  });
  it('a tie is a loss', () => {
    expect(resolve({ ...newState(level), power: 10 }, get('brute10'))).toBe('lose');
  });
  it('gates hide the sword until the guard falls', () => {
    const s = newState(level);
    const ids = () => reachable(level, s).map((e) => e.id);
    expect(ids()).not.toContain('sword');
    s.gone.add('bones3');
    expect(ids()).toContain('sword');
  });
  it('the brute can be attacked but blocks the way past him', () => {
    const s = newState(level);
    expect(findPath(level, s.gone, s.pos, get('brute10'), true)).not.toBeNull();
    expect(findPath(level, s.gone, s.pos, get('skel4'), true)).toBeNull();
  });
  it('both priests must fall before the prisoner can be reached, even standing where one stood', () => {
    const s = newState(level);
    for (const e of level.entities) if (!['priest50b', 'prisoner', 'skull999', 'reaper300'].includes(e.id)) s.gone.add(e.id);
    s.pos = { x: get('priest50a').x, y: get('priest50a').y };
    expect(findPath(level, s.gone, s.pos, get('prisoner'), true)).toBeNull();
    s.gone.add('priest50b');
    expect(findPath(level, s.gone, s.pos, get('prisoner'), true)).not.toBeNull();
  });
  it('formats big numbers', () => {
    expect([999, 9999, 12500, 3_400_000].map(format)).toEqual(['999', '9999', '12.5K', '3.4M']);
  });
});

describe('level', () => {
  it('can never be made unwinnable, whatever the order', () => {
    const r = solve(level);
    expect(r.stuck).toBe(false);
    expect(r.max).toBeGreaterThan(r.min);
  });
  it('the crowned skull falls only if the ×2 blades are kept for late', () => {
    const all = level.entities.filter((e) => !['blades', 'skull999', 'reaper300'].includes(e.id));
    const rest = all.reduce((n, e) => n + (e.value ?? 0), level.startPower);
    expect(rest).toBeLessThan(999);
    expect(rest * 2).toBeGreaterThan(999);
    expect(autoplay(level).power - get('reaper300').value!).toBeLessThan(999);
  });
  it('a beginner playing nearest-first finishes', () => {
    expect(autoplay(level).order.at(-1)).toBe('reaper300');
  });
});
