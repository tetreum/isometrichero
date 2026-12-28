import { describe, expect, it } from 'vitest';
import { GEAR, SETS, SWORD_ART } from '../content/gear.ts';
import { ALL_MAPS, MAPS } from '../content/maps/index.ts';
import { RAIDS, makeRaid, raidReward } from '../content/maps/raids.ts';
import { QUESTS, TALK, talkFor } from '../content/story.ts';
import { AWAY_CAP, bonusOf, earned } from '../src/core/economy.ts';
import { format, fights, holds, newState, reachable, resolve, scaled, stages } from '../src/core/rules.ts';
import { ascend, decode, encode, fresh, parse } from '../src/core/save.ts';
import { campaign, solve } from '../src/core/solver.ts';

const talk = (npc: string, gone: ReadonlySet<string>) => talkFor(npc, (c) => holds(c, gone))?.set;
const ids = Object.values(MAPS).flatMap((m) => m.entities.map((e) => e.id));

describe('campaign', () => {
  const run = campaign(MAPS, 'gate', talk);
  it('finishes the whole story even when every multiplier is wasted', () => {
    expect(run.gone.has('myra')).toBe(true);
    expect(run.left).toEqual([]); // even the crowned skull, on a later visit
  });
  it('every quest can be started and finished', () => {
    for (const q of QUESTS) {
      if (q.id === 'echoes') continue; // needs a raid
      const gone = new Set([...run.gone, 'in-world']);
      expect(holds(q.begin, gone), q.id).toBe(true);
      for (const s of q.steps) expect(holds(s.done, gone), `${q.id}: ${s.text}`).toBe(true);
    }
  });
  it('each new map is a real step up: nobody can walk past its boss on arrival', () => {
    for (const [map, boss] of [['keep', 'seal1'], ['drowned', 'seal2'], ['throne', 'myra']]) {
      const first = run.deeds.find((x) => x.map === map)!, e = MAPS[map].entities.find((x) => x.id === boss)!;
      expect(first.power, map).toBeLessThan(Math.max(...stages(e)));
    }
  });
  it('later climbs are the same shape with larger numbers', () => {
    const big = Object.fromEntries(Object.entries(MAPS).map(([k, m]) => [k, scaled(m, 100)]));
    const r = campaign(big, 'gate', talk);
    expect(r.power).toBe(run.power * 100);
  });
});

describe('content', () => {
  it('ids are unique across the whole game', () => expect(new Set(ids).size).toBe(ids.length));
  it('every reference points at something that exists', () => {
    const flags = new Set([...ids, ...Object.values(TALK).flat().map((t) => t.set), 'in-world', 'raid-won']);
    const conds = [...QUESTS.flatMap((q) => [q.begin, ...q.steps.map((s) => s.done)]), ...Object.values(TALK).flat().map((t) => t.when), ...RAIDS.map((r) => r.needs), ...ALL_MAPS.flatMap((m) => m.entities.flatMap((e) => [e.when, e.needs]))];
    for (const c of conds) for (const f of (c ?? '').split(/[&|]/).filter(Boolean)) expect(flags, `"${f}" in "${c}"`).toContain(f.replace('!', ''));
    for (const m of Object.values(MAPS)) {
      for (const g of m.gates) for (const x of g.guards) expect(ids).toContain(x);
      for (const e of m.entities) { for (const g of e.gives ?? []) expect(GEAR, g).toHaveProperty(g); if (e.to) expect(MAPS).toHaveProperty(e.to); if (e.type === 'npc') expect(TALK).toHaveProperty(e.id); }
    }
    for (const q of QUESTS) for (const s of q.steps) if (s.at) expect(MAPS[s.at[0]].entities.map((e) => e.id)).toContain(s.at[1]);
    for (const g of [...RAIDS.flatMap((r) => r.prizes), ...Object.values(TALK).flat().flatMap((t) => t.gives ?? [])]) expect(GEAR, g).toHaveProperty(g);
    for (const g of Object.values(GEAR)) expect(g.slot === 'weapon' ? SWORD_ART : Object.keys(SETS)).toContain(g.art);
  });
  it('doors put the hero on solid ground', () => {
    for (const m of Object.values(MAPS)) for (const e of m.entities) if (e.arrive) {
      const t = MAPS[e.to!], { x, y } = e.arrive;
      expect([...t.floors, ...t.stairs].some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h), `${e.id} -> ${e.to}`).toBe(true);
    }
  });
});

describe('raids', () => {
  it('300 random runs can never get stuck, and star goals are in reach', () => {
    for (let i = 0; i < 300; i++) {
      const raid = RAIDS[i % 3], mods = i % 4 === 0 ? ['frail'] : [], r = makeRaid(raid.id, i * 7919, 1 + (i % 6), mods);
      const sure = campaign({ x: r.map }, 'x', () => null);
      expect(sure.left, `${raid.id} seed ${i}`).toEqual([]);
      expect(r.stars[2]).toBeGreaterThan(r.stars[1]);
    }
  });
  it('trying every order of a few runs agrees', () => {
    for (let i = 0; i < 6; i++) {
      const r = makeRaid(RAIDS[i % 3].id, 1000 + i, 2, []), s = solve(r.map, 400_000);
      expect(s.stuck).toBe(false);
      expect(s.max).toBeGreaterThanOrEqual(r.stars[2]);
      expect(s.min).toBeLessThan(r.stars[2]);
    }
  });
  it('harder runs pay more', () => {
    expect(raidReward(2, 3, [], false)).toBeGreaterThan(raidReward(1, 3, [], false));
    expect(raidReward(1, 3, ['veil'], false)).toBeGreaterThan(raidReward(1, 3, [], false));
    expect(raidReward(1, 3, [], false)).toBeGreaterThan(raidReward(1, 1, [], false));
  });
});

describe('bosses', () => {
  it('a boss with three forms takes three wins and a loss keeps the form reached', () => {
    const m = MAPS.keep, e = m.entities.find((x) => x.id === 'seal1')!, s = { ...newState(m), power: 100_000 };
    expect(resolve(s, e)).toBe('win'); expect(s.gone.has('seal1')).toBe(false);
    expect(resolve(s, e)).toBe('win'); expect(s.power).toBe(320_000);
    s.power = 10; expect(resolve(s, e)).toBe('lose'); expect(s.gone.has('seal1#2')).toBe(true);
    s.power = 320_000; resolve(s, e); expect(s.gone.has('seal1')).toBe(true);
  });
});

describe('saves', () => {
  const maps = Object.keys(MAPS);
  it('round trips through a code, with text that is not plain ASCII', () => {
    const s = { ...fresh(1000), power: 1234, gone: ['a', 'ñ×2'] };
    expect(decode(encode(s), 2000, maps)).toEqual(s);
  });
  it('refuses damaged codes and unknown maps', () => {
    for (const bad of ['', 'hello', btoa('{}'), btoa(encodeURIComponent('{"v":1}')), encode({ ...fresh(0), map: 'nowhere' }), encode({ ...fresh(0), power: null as unknown as number })]) expect(decode(bad, 5, maps)).toBeNull();
    expect(parse('[1]', 0, maps)).toBeNull();
  });
  it('a clock set back does not freeze offerings, and time away is capped', () => {
    expect(parse(JSON.stringify(fresh(9_000)), 5_000, maps)!.at).toBe(5_000);
    expect(earned(10, 0, 60_000)).toBe(10);
    expect(earned(10, 0, AWAY_CAP * 9)).toBe((10 * AWAY_CAP) / 60_000);
    expect(earned(10, 500, 0)).toBe(0);
  });
  it('ascending keeps gear and blessings and starts the climb again', () => {
    const s = ascend({ ...fresh(0), power: 1e9, gone: ['myra'], owned: ['steel-sword'], favor: 9, bless: { might: 2 } }, 'twin', 'mercy', 7);
    expect([s.power, s.gone.length, s.owned.length, s.favor, s.bless.might, s.map]).toEqual([900, 0, 1, 9, 2, 'gate']);
  });
});

describe('numbers', () => {
  it('formats without ever showing 1000 of a unit', () => {
    expect([999_499, 999_600, 1e6, 1.5e9, 2e12, 1e15, 1e18, 1e93].map(format)).toEqual(['999K', '1M', '1M', '1.5B', '2T', '1aa', '1ab', '1ba']);
  });
  it('a full set counts, a mixed one does not', () => {
    const s = { ...fresh(0), outfit: { head: 'tide-helm', body: 'tide-chest' } };
    expect(bonusOf(s).item).toBeCloseTo(1.2);
    expect(bonusOf({ ...s, outfit: { head: 'tide-helm', body: 'crown-chest' } }).item).toBe(1);
  });
  it('the opening still plays 3, 5, 8, 20 with gear bonuses on', () => {
    const m = MAPS.gate, s = { ...newState(m), bonus: bonusOf(fresh(0)) };
    const seen = ['bones2', 'bones3', 'sword'].map((id) => { resolve(s, m.entities.find((e) => e.id === id)!); return s.power; });
    expect(seen).toEqual([5, 8, 20]);
    expect(reachable(m, s).filter(fights).length).toBeGreaterThan(0);
  });
});
