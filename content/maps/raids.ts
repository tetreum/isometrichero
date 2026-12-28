import type { Entity, EnemyKind, MapDef, Variant } from '../../src/core/types.ts';
import { reachable, resolve } from '../../src/core/rules.ts';
import type { State } from '../../src/core/rules.ts';
import { d, f, pair, row } from './kit.ts';

export interface RaidDef { id: string; map: string; name: string; text: string; needs: string; locked: string; prizes: string[] }
export const RAIDS: RaidDef[] = [
  { id: 'ash', map: 'raid-ash', name: 'The Reaper\'s Toll', text: 'He remembers you, and he has sharpened the scythe.', needs: '', locked: '', prizes: ['ember-chest', 'ember-helm', 'emberbrand'] },
  { id: 'bone', map: 'raid-bone', name: 'Crown of Bone', text: 'The crowned skull bursts from its portal to collect.', needs: 'seal1', locked: 'Win the first seal in Gargoyle Keep', prizes: ['shade-chest', 'crown-chest', 'crownsplitter'] },
  { id: 'tide', map: 'raid-tide', name: 'The Kraken\'s Maw', text: 'What you cut at the pier was only the arms.', needs: 'kraken1&kraken2&kraken3', locked: 'Beat the Kraken at the pier', prizes: ['tide-chest', 'tide-helm', 'tidecleaver'] },
];
export interface Mod { id: string; name: string; text: string; reward: number }
export const MODS: Mod[] = [
  { id: 'veil', name: 'Veiled', text: 'Enemy numbers stay hidden until you stand close', reward: 0.5 },
  { id: 'frail', name: 'Frail', text: 'You begin with less, so every step counts', reward: 0.4 },
  { id: 'glass', name: 'Hourglass', text: 'Ninety seconds, then the hall closes', reward: 0.6 },
];

const floors = [f(4, 17, 9, 7), f(6, 14, 4, 3), f(2, 7, 11, 7), f(13, 9, 2, 4), f(15, 6, 10, 9), f(6, 4, 4, 3), f(0, -9, 17, 13)];
const look = (key: string, scale: number): [number, number, boolean, number][] => [[7, 5.4, false, scale], [9, 5.4, false, scale]];
const base = (id: string, name: string, theme: MapDef['theme'], fence: string, scale: number, decor: MapDef['decor']): MapDef => ({
  id, name, theme, goal: '', startPower: 10, start: { x: 8.2, y: 22.1 }, floors, stairs: [], blocked: [], entities: [], decor,
  gates: [{ id: 'r-one', cells: row(6, 10, 14), guards: ['r-guard1'], art: 'none' }, { id: 'r-two', cells: [9, 10, 11, 12].map((y) => ({ x: 13, y })), guards: ['r-guard2'], art: 'none' }, { id: 'r-boss', cells: row(6, 10, 5), guards: ['r-guard3', 'r-guard2'], art: fence, look: look(fence, scale) }],
});
export const raidMaps: MapDef[] = [
  base('raid-ash', 'The Reaper\'s Toll', 'ash', 'fence', 0.95, [...pair('column', [1, -8], [16, -8], 1.2), ...pair('god_torch', [4, -8.2], [12.4, -8.2], 0.75), ...pair('fire_orange', [1.2, 2.6], [15.8, 2.6], 1, { glow: 0xff8a2a }), d('skull_altar', 8.4, -8, 1.2), d('fire_orange', 5, 18, 0.9, { glow: 0xff8a2a }), d('rubble', 11.8, 22.6, 0.9), d('stump', 23.8, 7, 1), d('bust', 3.2, 8, 0.7)]),
  base('raid-bone', 'Crown of Bone', 'gothic', 'g_fence_r', 0.95, [...pair('g_garg3', [1.4, -7.6], [15.6, -7.6], 0.95), ...pair('g_brazier', [4, -8], [13, -8], 1, { glow: 0xff7a2a }), ...pair('g_fountain', [2, 2], [15, 2], 0.8), d('g_skulls', 12.2, 22.4, 0.9), d('g_brazier', 5, 18, 0.9, { glow: 0xff7a2a }), d('g_cage', 3.2, 8.2, 0.95), d('g_tripod', 23.8, 7, 0.9, { glow: 0xff7a2a }), d('g_bones1', 21, 13.6, 0.9)]),
  base('raid-tide', 'The Kraken\'s Maw', 'jade', 'j_gate', 0.95, [...pair('j_falls', [2, -8], [14.6, -8], 0.95), ...pair('j_brazier', [1.2, 2.6], [15.8, 2.6], 1, { glow: 0x3ff0d0 }), d('j_demon', 8.4, -8.2, 1, { glow: 0x3f9cff }), d('j_bowl', 5, 18, 0.95, { glow: 0x3f9cff }), d('fern2', 12, 22.4, 0.8), d('j_brazier2', 23.8, 7, 0.95, { glow: 0x9fe8ff }), d('moss1', 5, 12.6, 1), d('j_skull', 3.2, 8.2, 0.85)]),
];

export const SLOTS = {
  a: [[4.5, 9.5], [6.7, 8.3], [4.3, 12.4], [11.6, 10.1], [9.3, 12.5]],
  b: [[17.4, 7.8], [21.6, 7.7], [23.4, 11], [17.9, 13.6], [21, 12.6]],
  s: [[6.3, 18.6], [11, 19.4]],
};
const LOOKS: Record<string, { variant?: Variant; boss: Partial<Entity> & { kind: EnemyKind }; items: string[] }> = {
  ash: { boss: { kind: 'reaper', label: 'The Reaper', scale: 1.15 }, items: ['chest_red', 'chest_green', 'gold1'] },
  bone: { variant: 'cursed', boss: { kind: 'skull', label: 'Crown of Bone', scale: 1 }, items: ['g_chest', 'g_chest_green', 'c_chest2'] },
  tide: { variant: 'drowned', boss: { kind: 'tentacle', art: 'tentacle2', label: 'The Kraken', scale: 1.7 }, items: ['chest_ruby', 'c_crate_gold', 'c_orb'] },
};

/** Repeatable random numbers from a seed. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export interface Raid { map: MapDef; /** End power needed for one, two and three stars. */ stars: [number, number, number] }

/**
 * Fills a raid hall for one run. Each value is set against what the player has at the very least at that point
 * (relics that multiply counted as nothing), so a run can always be finished, whatever the order.
 */
export function makeRaid(id: string, seed: number, tier: number, mods: readonly string[]): Raid {
  const r = dice(seed), def = RAIDS.find((x) => x.id === id)!, look = LOOKS[id], map = raidMaps.find((m) => m.id === def.map)!;
  const unit = 10 * 3 ** (tier - 1), start = mods.includes('frail') ? unit * 0.8 : unit;
  const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const out: Entity[] = [];
  let sure = start;
  const kind = (): EnemyKind => (r() < 0.3 ? 'caster' : 'skeleton');
  const foe = (eid: string, [x, y]: number[], part: number, k: EnemyKind = kind(), scale?: number) => {
    const value = Math.max(1, Math.min(Math.ceil(sure) - 1, Math.round(sure * part)));
    out.push({ id: eid, type: 'enemy', kind: k, variant: look.variant, x, y, value, ...(scale && { scale }) });
    sure += value;
  };
  const gift = (eid: string, [x, y]: number[], part: number) => { const value = Math.max(1, Math.round(sure * part)); out.push({ id: eid, type: 'item', art: look.items[Math.floor(r() * look.items.length)], x, y, value }); sure += value; };
  const room = (slots: number[][], n: string, extra: 'times' | null) => {
    const s = shuffle(slots);
    if (extra) out.push({ id: `r-${n}x`, type: 'item', art: id === 'tide' ? 'j_heart' : 'blades', x: s[3][0], y: s[3][1], times: 2 });
    else gift(`r-${n}4`, s[3], 0.2 + r() * 0.15);
    foe(`r-${n}1`, s[0], 0.35 + r() * 0.25); foe(`r-${n}2`, s[1], 0.45 + r() * 0.3); gift(`r-${n}3`, s[2], 0.2 + r() * 0.2);
    if (r() < 0.6) foe(`r-${n}5`, s[4], 0.55 + r() * 0.3);
  };
  const twin = r() < 0.5;
  foe('r-s1', SLOTS.s[0], 0.5 + r() * 0.3, 'skeleton');
  foe('r-guard1', [8, 14.6], 0.6 + r() * 0.25, 'brute');
  room(SLOTS.a, 'a', twin ? 'times' : null);
  foe('r-guard2', [13.5, 9.6], 0.7 + r() * 0.2, 'brute', 1.05);
  room(SLOTS.b, 'b', twin ? null : 'times');
  foe('r-guard3', [6.9, 6.4], 0.72 + r() * 0.2, 'brute', 1.15);
  const first = Math.round(sure * 0.8), second = Math.round((sure + first) * 0.8), third = Math.round((sure + first + second) * 0.85);
  out.push({ id: 'r-boss1', type: 'enemy', x: 8.4, y: -3, value: first, phases: [second, third], final: true, variant: undefined, ...look.boss });
  // Stars: what a careful order can reach, found by keeping the relic for as late as possible.
  const level = { ...map, startPower: start, entities: out, goal: `${def.name}, tier ${tier}` };
  const play = (late: boolean) => {
    const s: State = { power: start, pos: level.start, gone: new Set() };
    for (;;) {
      const near = reachable(level, s).filter((e) => e.type === 'item' || s.power > (e.phases ? [e.value!, ...e.phases][[1, 2].filter((k) => s.gone.has(`${e.id}#${k}`)).length] : e.value!));
      const rank = (e: Entity) => (e.times ? (late ? 1 : -1) : e.final ? 2 : 0);
      const e = near.sort((a, b) => rank(a) - rank(b))[0];
      if (!e) return s.power;
      resolve(s, e);
      if (e.final && s.gone.has(e.id)) return s.power;
    }
  };
  const best = play(true), worst = play(false);
  return { map: level, stars: [0, Math.round(worst + (best - worst) * 0.35), Math.round(worst + (best - worst) * 0.85)] };
}
export const raidReward = (tier: number, stars: number, mods: readonly string[], echo: boolean) =>
  Math.round(30 * 1.5 ** (tier - 1) * [0.3, 1, 1.5, 2.2][stars] * (1 + MODS.filter((m) => mods.includes(m.id)).reduce((n, m) => n + m.reward, 0)) * (echo ? 1.5 : 1));
