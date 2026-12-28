import type { MapDef } from '../../src/core/types.ts';
import { col, d, f, pair, row } from './kit.ts';

const K = 1e3, M = 1e6, C = -64;
/** The open world: home meadow, mill hill, quarry, east cliff, the wrecked coast and the crown's promontory, all one walk. */
export const world: MapDef = {
  id: 'world', name: 'The Vale of Ashes', theme: 'world', goal: '', startPower: 654, start: { x: 5.5, y: 17.5 },
  floors: [
    f(0, 12, 14, 16, 0, 'grass'), f(10, 0, 17, 11, 0, 'grass'), f(10, 11, 3, 1, 0, 'grass'), f(17, 15, 15, 14, 0, 'grass'), f(29, 0, 8, 13, 0, 'grass'),
    // Uneven shores
    f(-1, 16, 1, 6, 0, 'grass'), f(3, 28, 7, 1, 0, 'grass'), f(5, 29, 3, 1, 0, 'grass'), f(14, 24, 1, 3, 0, 'grass'), f(-2, 18, 1, 3, 0, 'grass'), f(2, 11, 6, 1, 0, 'grass'), f(12, -1, 7, 1, 0, 'grass'), f(9, 2, 1, 6, 0, 'grass'), f(14, -2, 3, 1, 0, 'grass'), f(15, 11, 4, 1, 0, 'grass'),
    f(16, 23, 1, 4, 0, 'grass'), f(20, 29, 8, 1, 0, 'grass'), f(22, 30, 4, 1, 0, 'grass'), f(32, 18, 1, 6, 0, 'grass'), f(24, 14, 6, 1, 0, 'grass'), f(31, -1, 4, 1, 0, 'grass'), f(30, 13, 5, 1, 0, 'grass'),
    f(39, 10, 1, 9, C, 'sand'), f(43, 25, 11, 1, C, 'sand'), f(46, 26, 5, 1, C, 'sand'), f(58, 3, 1, 6, C, 'sand'), f(58, 18, 1, 5, C, 'sand'), f(52, 0, 4, 1, C, 'sand'),
    f(14, 19, 3, 3, 0, 'wood'), f(20, 11, 3, 4, 0, 'wood'), f(27, 4, 2, 3, 0, 'wood'),
    f(40, 1, 18, 24, C, 'sand'), f(45, -10, 10, 8, C, 'stone'), f(48, -2, 3, 3, C, 'wood'), f(58, 12, 6, 3, C, 'wood'), f(64, 8, 9, 11, C, 'stone'),
  ],
  isles: [f(-9, 24, 5, 4, 0, 'grass'), f(-7, 27, 4, 3, 0, 'grass'), f(-8, 8, 4, 4, 0, 'grass'), f(-6, 11, 4, 2, 0, 'grass'), f(16, -8, 6, 4, 0, 'grass'), f(20, -6, 4, 4, 0, 'grass'), f(4, 34, 5, 4, 0, 'grass'), f(34, 18, 3, 4, 0, 'grass'), f(31, -7, 5, 4, 0, 'grass'), f(20, 34, 7, 4, 0, 'grass'), f(24, 37, 4, 4, 0, 'grass'), f(62, -4, 5, 4, C, 'sand'), f(34, 31, 6, 4, C, 'sand'), f(56, 29, 6, 3, C, 'sand'), f(77, 14, 4, 5, C, 'sand')],
  stairs: [{ x: 37, y: 5, w: 3, h: 4, fromZ: 0, toZ: C }],
  paths: [
    [{ x: 4, y: 15 }, { x: 5.5, y: 18 }, { x: 9, y: 20.5 }, { x: 18, y: 20.5 }, { x: 24, y: 21 }, { x: 25, y: 18.5 }],
    [{ x: 7, y: 19 }, { x: 11.5, y: 14 }, { x: 11.5, y: 9 }, { x: 15, y: 6 }, { x: 28, y: 5.5 }, { x: 32, y: 7 }, { x: 37, y: 7 }],
    [{ x: 21.5, y: 6 }, { x: 21.5, y: 20 }], [{ x: 40, y: 7 }, { x: 46, y: 9 }, { x: 50, y: 12.5 }, { x: 58, y: 13.5 }], [{ x: 46, y: 9 }, { x: 49.5, y: 1 }],
  ],
  gates: [
    { id: 'east-bridge', cells: col(28, 4, 7), guards: ['m-brute'], art: 'none' },
    { id: 'mill-yard', cells: [...row(23, 27, 3), ...col(22, 0, 4)], guards: ['m3'], art: 'v_fence', look: [[24, 3.4, false, 1.1], [26, 3.4, false, 1.1], [22.4, 2, true, 1.15]] },
    { id: 'coast-stairs', cells: col(37, 5, 9), guards: ['e-warden'], art: 'none' },
    { id: 'pier', cells: col(60, 12, 15), guards: ['kraken1', 'kraken2', 'kraken3'], art: 'none' },
    { id: 'crown-bridge', cells: row(48, 51, 0), guards: ['c-brute'], art: 'none' },
  ],
  blocked: [...row(17, 20, 1), ...row(17, 20, 2), ...row(5, 7, 13)],
  entities: [
    // Home meadow
    { id: 'to-gate', type: 'door', x: 2.8, y: 15.4, to: 'gate', arrive: { x: 9.5, y: -10.5 }, label: 'The Gate of Bones' },
    { id: 'oracle', type: 'npc', art: 'oracle', x: 8.6, y: 21.6, label: 'Thea the Oracle' },
    { id: 'ione', type: 'npc', art: 'prisoner_free', x: 10.6, y: 17.6, label: 'Ione', when: 'prisoner' },
    { id: 'sh-home', type: 'shrine', art: 'v_shrine', x: 4.5, y: 24.5, label: 'Meadow Shrine' },
    { id: 'raid-gate', type: 'raids', art: 'crystal', x: 11.8, y: 25.2, label: 'Hall of Echoes', when: 'met-oracle' },
    { id: 'w1', type: 'enemy', kind: 'skeleton', x: 2.6, y: 21, value: 120 },
    { id: 'w2', type: 'enemy', kind: 'skeleton', x: 8.2, y: 26, value: 180 },
    { id: 'w-chest', type: 'item', art: 'c_chest', x: 1.8, y: 26.4, value: 80 },
    // Mill hill
    { id: 'miller', type: 'npc', art: 'miller', x: 13.2, y: 4.4, label: 'Doros the Miller' },
    { id: 'm1', type: 'enemy', kind: 'skeleton', x: 16.6, y: 6.8, value: 240 },
    { id: 'm2', type: 'enemy', kind: 'skeleton', x: 19.6, y: 8.2, value: 320 },
    { id: 'm3', type: 'enemy', kind: 'skeleton', x: 21.4, y: 4.6, value: 410, scale: 1.15 },
    { id: 'm-chest', type: 'item', art: 'chest_green', x: 24.8, y: 1.6, value: 300 },
    { id: 'm-brute', type: 'enemy', kind: 'brute', x: 27.5, y: 5.5, value: 1700 },
    // Quarry
    { id: 'q1', type: 'enemy', kind: 'caster', x: 18.8, y: 17, value: 520 },
    { id: 'q2', type: 'enemy', kind: 'skeleton', x: 19.6, y: 24.6, value: 450 },
    { id: 'q3', type: 'enemy', kind: 'skeleton', x: 27.6, y: 25.2, value: 480 },
    { id: 'q-gold', type: 'item', art: 'gold1', x: 30.2, y: 27, value: 400 },
    { id: 'q-heart', type: 'item', art: 'j_heart', x: 18.8, y: 27.4, value: 350 },
    { id: 'q-brute', type: 'enemy', kind: 'brute', x: 26, y: 20.4, value: 2600, scale: 1.2, label: 'The Foreman' },
    { id: 'to-keep', type: 'door', x: 26.4, y: 17.6, to: 'keep', arrive: { x: 13.5, y: 26.5 }, needs: 'q-brute', locked: 'The Foreman guards the mine', label: 'Gargoyle Keep' },
    // East cliff
    { id: 'e1', type: 'enemy', kind: 'caster', x: 30.6, y: 4.8, value: 4200 },
    { id: 'e2', type: 'enemy', kind: 'caster', x: 35.4, y: 3.6, value: 5200 },
    { id: 'sh-cliff', type: 'shrine', art: 'v_shrine', x: 33.6, y: 1.8, label: 'Cliff Shrine', needs: 'e1&e2', locked: 'The priests still hold this shrine' },
    { id: 'e-gold', type: 'item', art: 'gold2', x: 31.4, y: 11.4, value: 1500 },
    { id: 'e-warden', type: 'enemy', kind: 'brute', variant: 'cursed', x: 36.4, y: 7, value: 300 * K, scale: 1.3, label: 'The Toll Keeper' },
    // Wrecked coast
    { id: 'captain', type: 'npc', art: 'captain', x: 43.4, y: 10.6, label: 'Captain Nestor' },
    { id: 'c1', type: 'enemy', kind: 'skeleton', variant: 'drowned', x: 47.6, y: 5.6, value: 400 * K },
    { id: 'c2', type: 'enemy', kind: 'skeleton', variant: 'drowned', x: 46.6, y: 14.2, value: 450 * K },
    { id: 'c3', type: 'enemy', kind: 'caster', variant: 'drowned', x: 44.6, y: 18.4, value: 600 * K },
    { id: 'cargo1', type: 'item', art: 'c_crate_gold', x: 56.3, y: 6.1, value: 300 * K },
    { id: 'cargo2', type: 'item', art: 'c_crate_gold', x: 41.8, y: 22.6, value: 350 * K },
    { id: 'cargo3', type: 'item', art: 'c_crate_gold', x: 55.8, y: 22.4, value: 400 * K },
    { id: 'c-brute', type: 'enemy', kind: 'brute', variant: 'drowned', x: 49.5, y: 2.6, value: 1.4 * M, scale: 1.15 },
    { id: 'sh-coast', type: 'shrine', art: 'v_shrine', x: 43.4, y: 3.2, label: 'Coast Shrine', needs: 'c1', locked: 'The drowned still hold this shrine' },
    { id: 'kraken1', type: 'enemy', kind: 'tentacle', art: 'tentacle1', x: 58.4, y: 9.4, value: 2 * M, label: 'The Kraken' },
    { id: 'kraken2', type: 'enemy', kind: 'tentacle', art: 'tentacle3', x: 58.4, y: 17.4, value: 2.6 * M, label: 'The Kraken' },
    { id: 'kraken3', type: 'enemy', kind: 'tentacle', art: 'tentacle2', x: 59.5, y: 15.6, value: 3.2 * M, label: 'The Kraken' },
    { id: 'c-hoard', type: 'item', art: 'c_chest_open', x: 49.4, y: 22, value: 3 * M, gives: ['tide-chest'], when: 'kraken1&kraken2&kraken3' },
    { id: 'to-drowned', type: 'door', x: 68.2, y: 9.8, to: 'drowned', arrive: { x: 12, y: 26.6 }, label: 'The Drowned Temple' },
    // The crown's promontory
    { id: 't1', type: 'enemy', kind: 'caster', variant: 'cursed', x: 47, y: -4.6, value: 60 * M, when: 'seal2' },
    { id: 't2', type: 'enemy', kind: 'caster', variant: 'cursed', x: 52.6, y: -4.6, value: 70 * M, when: 'seal2' },
    { id: 'to-throne', type: 'door', x: 49.6, y: -7, to: 'throne', arrive: { x: 13, y: 25.6 }, needs: 'seal1&seal2&t1&t2', locked: 'Two seals and two guards keep this shut', label: 'The Bone Throne' },
  ],
  tour: [{ x: 33, y: 7, say: 'She passed this way. Find her trail.' }, { x: 21, y: 6 }],
  decor: [
    d('temple', 2.6, 13.9, 1.1, { oy: 0.86 }), d('tent', 10.6, 21.8, 0.9), d('v_campfire', 8.8, 23.6, 0.95, { glow: 0xff8a2a }), d('v_crates', 12.6, 20, 0.6), d('v_sign', 7, 19.2, 0.8), d('v_lamp', 12.8, 18.4, 0.85, { glow: 0xffc85a }),
    d('mill', 18.4, 2.8, 1.45), d('sails', 18.4, 2.95, 1.35, { spin: true }), d('v_barrels', 15.2, 3.4, 0.75), d('v_cart', 12.4, 7.6, 0.85), d('v_cart2', 25.8, 7.6, 0.8), d('v_lamp', 14.2, 8.6, 0.85, { glow: 0xffc85a }),
    d('mine', 26.2, 16.4, 1.15), d('v_tools', 23.4, 18.2, 0.8), d('v_warn', 24, 20.4, 0.9), d('v_rope', 29.4, 19, 0.75), d('v_fire', 28.8, 21.2, 0.9, { glow: 0xff8a2a }), d('v_rock3', 30.6, 16.4, 1.1), d('v_rock1', 19, 16, 0.9),
    d('w_temple', 35.6, 1.2, 1), d('w_col2', 30, 1.2, 0.9), d('w_col3', 31, 0.8, 0.9), d('w_ruin', 35.6, 10.8, 0.9), d('w_stump', 30.2, 8.6, 1), d('w_brazier', 36.3, 4.4, 0.9, { glow: 0xff8a2a }), d('w_brazier', 36.3, 9.6, 0.9, { glow: 0xff8a2a }),
    d('c_ship', 52.6, 19.6, 1.3), d('c_wreck', 45.8, 26.8, 1.1, { z: -150 }), d('c_hull', 60.6, 5, 1.2, { z: -150 }), d('c_gold', 60.8, 21.8, 0.9, { z: -150 }), d('c_rock1', 62.6, 2, 1.2, { z: -150 }), d('c_rock2', 41, 28, 1.2, { z: -150 }), d('c_rock1', 66, 24, 1.1, { z: -150 }),
    d('c_cannon', 41.6, 13.2, 0.8), d('c_anchor2', 46.4, 13.6, 0.8), d('c_barrels', 42, 9, 0.8), d('c_rope', 54.6, 9.4, 0.8), d('c_logs', 47.6, 21.6, 0.9), d('c_planks', 57, 19, 0.9), d('c_ribs', 53.6, 12.4, 1), d('c_sign', 56.6, 11.2, 0.9), d('c_chest2', 44.6, 10.2, 0.7),
    ...pair('j_brazier', [65.6, 12], [65.6, 15.4], 0.95, { glow: 0x3ff0d0 }), d('j_arches', 68, 8.6, 1.15), d('j_falls', 71.6, 11, 0.9), d('j_pillar', 65, 9, 1), d('j_pillar', 72, 17.6, 1), d('j_demon', 71.6, 14.4, 0.9, { glow: 0x3f9cff }), d('j_skull', 66.6, 9, 0.8),
    d('obelisk', 49.6, -8.4, 1.5, { glow: 0xff3a5a }), ...pair('g_brazier', [47, -7.4], [52.4, -7.4], 0.9, { glow: 0xff7a2a }), d('g_skulls', 46, -5.6, 0.8), d('g_garg1', 45.9, -9, 0.9), d('g_garg4', 54, -9, 0.9), d('g_bones1', 53.6, -3.4, 0.8),
  ],
};
