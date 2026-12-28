import type { MapDef, Solid } from '../core/types.ts';
import { dress } from './dress.ts';
import { dressGate } from './gate-decor.ts';

/** Props the hero walks around: radius of the base in cells at scale 1. Flat things and plants are left out. */
const BASE: Record<string, number> = {
  column: 0.42, post: 0.42, stump: 0.45, stump2: 0.45, bust: 0.75, god_spear: 0.8, god_bolt: 0.8, god_torch: 0.8, head: 0.75, skull_altar: 0.6, planter: 0.6, pot: 0.38, ruin: 0.55, rubble: 0.75, rubble2: 0.6,
  fire_blue: 0.42, fire_orange: 0.42, temple: 1.8,
  g_altar: 0.7, g_bowl: 0.42, g_brazier: 0.45, g_cage: 0.45, g_cage2: 0.45, g_fountain: 0.85, g_garg1: 0.55, g_garg2: 0.55, g_garg3: 0.65, g_garg4: 0.6, g_tripod: 0.45, g_skulls: 0.75, g_pillar1: 0.45, g_pillar3: 0.45, g_candle: 0.25,
  j_block: 0.42, j_block2: 0.4, j_bowl: 0.45, j_brazier: 0.45, j_brazier2: 0.45, j_demon: 0.6, j_falls: 1.3, j_firebox: 0.55, j_pillar: 0.5, j_skull: 0.55, j_arches: 1.2,
  w_brazier: 0.4, w_col2: 0.55, w_col3: 0.55, w_ruin: 0.55, w_stump: 0.35, w_temple: 0.6,
  pine1: 0.35, pine2: 0.35, pine3: 0.3, pine4: 0.3, tree1: 0.35, palm: 0.3, v_rock1: 0.85, v_rock2: 0.85, v_rock3: 0.85, v_rock4: 0.85, v_rock6: 0.85, c_rock1: 0.95, c_rock2: 0.85,
  v_barrels: 0.6, v_campfire: 0.6, v_cart: 0.7, v_cart2: 0.75, v_crates: 0.75, v_fire: 0.45, v_lamp: 0.25, v_sign: 0.22, v_warn: 0.22, tent: 1.2, mill: 0.9, mine: 1.9, obelisk: 1,
  c_sign: 0.25, c_barrels: 0.65, c_cannon: 0.55, c_chest2: 0.5, c_gold: 1.7, c_hull: 1.2, c_ship: 1.9, c_wreck: 1.6, c_logs: 0.55, c_anchor2: 0.4,
};

/** The solid props of a map, read from the same lists that draw them. */
export function solidsOf(map: MapDef): Solid[] {
  const out: Solid[] = [];
  const add = (key: string, x: number, y: number, o: { scale?: number; oy?: number; z?: number } = {}) => {
    // Hanging from an edge, or far below in the dark
    if (!BASE[key] || (o.oy ?? 1) < 0.5 || (o.z ?? 0) < -100) return;
    out.push({ x, y, r: BASE[key] * (o.scale ?? 1) });
  };
  if (map.id === 'gate') dressGate({ prop: add, fire: (x, y, blue = true, scale = 1, z) => add(blue ? 'fire_blue' : 'fire_orange', x, y, { scale, z }), portal: () => {} });
  for (const d of [...map.decor, ...(map.id === 'gate' ? [] : dress(map))]) add(d.key, d.x, d.y, d);
  return out;
}
