import type { Cell, Decor, MapDef } from '../core/types.ts';
import { dice } from '../../content/maps/raids.ts';

type Pool = [key: string, scale: number, glow?: number][];
/** What stands along the far edges, hangs from the near edges and lies on the floor, per kind of ground. */
const SETS: Record<string, { back: Pool; step: number; hang: Pool; litter: Pool; per: number }> = {
  gothic: { step: 2.15, back: [], hang: [['g_spike_r', 0.8], ['g_cage', 0.9]], litter: [['g_bones1', 0.7], ['g_bones2', 0.7], ['g_skel2', 0.7], ['g_candle', 0.8, 0xff8a4a], ['g_axe', 0.8], ['g_skulls', 0.65], ['g_skel1', 0.7]], per: 0.035 },
  jade: { step: 3.3, back: [], hang: [['j_fall1', 0.9], ['w_ivy2', 0.8], ['rockivy2', 1], ['j_fall2', 0.9], ['w_ivy1', 0.8], ['rockivy1', 1]], litter: [['moss1', 0.9], ['moss2', 0.9], ['fern2', 0.65], ['j_block2', 0.9], ['j_block', 0.8], ['w_stump', 0.9]], per: 0.04 },
  ash: { step: 3.6, back: [['column', 1.15], ['fire_orange', 0.85, 0xff8a2a], ['column', 1.15], ['god_torch', 0.68], ['stump', 1.05], ['column', 1.15], ['bust', 0.8]], hang: [['ivy', 1], ['ivy2', 1], ['ivy3', 1], ['vine', 0.9]], litter: [['rubble', 0.7], ['rubble2', 0.8], ['ruin', 0.8], ['pot', 0.9], ['head', 0.6], ['stump2', 0.8]], per: 0.03 },
  grass: { step: 1.35, back: [['pine1', 1.15], ['pine2', 1.1], ['v_rock4', 0.85], ['pine3', 1.1], ['tree1', 1.25], ['pine1', 0.95], ['v_bush', 0.9], ['pine4', 1.1], ['v_rock6', 0.95], ['pine2', 1.25], ['v_rock2', 0.8]], hang: [['w_ivy5', 0.01], ['v_flowers', 0.75], ['v_bush', 0.7], ['rockivy3', 1], ['c_shrub', 0.8], ['rockivy1', 1]],
    litter: [['v_grass1', 0.75], ['v_flowers', 0.65], ['v_grass2', 0.75], ['v_bush', 0.65], ['c_bloom3', 0.8], ['v_plant', 0.75], ['c_grass1', 0.8], ['sapling', 0.9], ['c_bloom1', 0.8], ['c_leaf', 0.7], ['c_stones', 0.6]], per: 0.16 },
  sand: { step: 2.1, back: [['palm', 1.3], ['c_rock2', 0.7], ['c_fern', 1], ['c_rock1', 0.65], ['palm', 1.1], ['c_shrub', 0.95], ['c_stones', 1]], hang: [['c_logs', 0.6], ['c_leaf', 0.8]], litter: [['c_grass2', 0.8], ['c_bones', 0.6], ['c_grass3', 0.8], ['c_stone', 0.8], ['c_bloom2', 0.8], ['c_fern', 0.7], ['c_rope', 0.55], ['c_grass1', 0.8], ['c_planks', 0.6]], per: 0.09 },
  stone: { step: 3, back: [['g_pillar3', 1], ['g_wallspike', 0.01], ['g_pillar1', 1]], hang: [], litter: [['g_bones1', 0.6], ['c_stones', 0.7]], per: 0.05 },
};

/** Fills a map with props that never stand on a path, a person or a doorway. The same map always gets the same dressing. */
export function dress(map: MapDef): Decor[] {
  const r = dice([...map.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7)), out: Decor[] = [];
  const cells = new Map<string, { z: number; skin: string }>();
  for (const f of map.floors) for (let x = f.x; x < f.x + f.w; x++) for (let y = f.y; y < f.y + f.h; y++) cells.set(`${x},${y}`, { z: f.z, skin: f.skin ?? map.theme });
  const step = new Set<string>();
  for (const s of map.stairs) for (let x = s.x; x < s.x + s.w; x++) for (let y = s.y; y < s.y + s.h; y++) step.add(`${x},${y}`);
  const at = (x: number, y: number) => cells.get(`${x},${y}`), ground = (x: number, y: number) => at(x, y) || step.has(`${x},${y}`);
  const keep: [Cell, number][] = [[map.start, 1.6], ...map.entities.map((e): [Cell, number] => [e, e.type === 'door' ? 2.4 : e.phases ? 2.6 : 1.4]), ...map.decor.map((d): [Cell, number] => [d, 1.5]),
    // Nothing tall right in front of an enemy
    ...map.entities.filter((e) => e.type === 'enemy').flatMap((e): [Cell, number][] => [[{ x: e.x + 1.3, y: e.y + 1.3 }, 1.5], [{ x: e.x + 2.4, y: e.y + 2.4 }, 2]]),
    ...map.gates.flatMap((g) => g.cells.map((c): [Cell, number] => [{ x: c.x + 0.5, y: c.y + 0.5 }, 1])), ...[...step].map((s): [Cell, number] => { const [x, y] = s.split(',').map(Number); return [{ x: x + 0.5, y: y + 0.5 }, 1.6]; }),
    ...map.floors.filter((f) => f.skin === 'wood').flatMap((f) => [0, 1, 2].flatMap((i) => [0, 1].map((j): [Cell, number] => [{ x: f.x + (f.w * i) / 2, y: f.y + f.h * j }, 1.9])))];
  const track = (c: Cell, m: number) => (map.paths ?? []).some((l) => l.some((b, i) => { if (!i) return false; const a = l[i - 1], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y) < m; }));
  const free = (x: number, y: number, m = 0) => !keep.some(([c, d]) => Math.hypot(c.x - x, c.y - y) < d + m) && !track({ x, y }, 0.95 + m);
  const put = (p: Pool[number], x: number, y: number, z: number, o: Partial<Decor> = {}) => { if (p[1] < 0.1) return; out.push({ key: p[0], x, y, scale: p[1] * (0.9 + r() * 0.2), flip: r() < 0.5, z, ...(p[2] && { glow: p[2] }), ...o }); };
  let nb = 0, nh = 0, nl = 0;
  const boss = map.theme === 'world' ? null : map.floors.at(-1)!;

  // Edges, walked as straight runs
  for (const [key, c] of cells) {
    const [x, y] = key.split(',').map(Number), set = SETS[c.skin === 'marble' ? 'ash' : c.skin];
    if (!set) continue;
    const pace = Math.max(1, Math.round(set.step));
    for (const side of ['north', 'west'] as const) {
      const n = side === 'north';
      if (ground(n ? x : x - 1, n ? y - 1 : y)) continue;
      const along = n ? x : y, wall = c.skin === 'gothic' || c.skin === 'jade', inBoss = boss && x >= boss.x && x < boss.x + boss.w && y >= boss.y && y < boss.y + boss.h;
      if (((along % pace) + pace) % pace) continue;
      const px = n ? x + 0.5 + (wall ? 0.4 : (r() - 0.5) * 0.7) : x + 0.15, py = n ? y + 0.15 : y + 0.5 + (wall ? 0.4 : (r() - 0.5) * 0.7);
      if (wall) {
        // A run of wall pieces needs ground under both of its ends
        const span = c.skin === 'gothic' ? 1 : 2, whole = [-1, 0, 1].every((k) => { const q = Math.min(span, 1) * k; return n ? at(x + q, y) && !ground(x + q, y - 1) : at(x, y + q) && !ground(x - 1, y + q); });
        if (inBoss || !whole || !free(px, py, -0.4)) continue;
        if (c.skin === 'gothic') out.push({ key: n ? (nb % 4 === 2 ? 'g_arch' : 'g_wall2') : 'g_wall', x: px, y: py - (n ? 0.2 : 0), z: c.z, scale: 0.98 });
        else out.push({ key: 'j_wall', x: px, y: py, z: c.z, scale: 0.78, flip: n });
        nb++;
        continue;
      }
      if (free(px, py, -0.5)) put(set.back[nb++ % set.back.length], px, py, c.z);
    }
    for (const side of ['south', 'east'] as const) {
      const s = side === 'south';
      if (ground(s ? x : x + 1, s ? y + 1 : y) || !set.hang.length || r() > (c.skin === 'grass' ? 0.5 : 0.3)) continue;
      const px = s ? x + 0.5 : x + 1.05, py = s ? y + 1.05 : y + 0.5, p = set.hang[nh++ % set.hang.length];
      if (!free(px, py, -0.6)) continue;
      const hangs = /ivy|fall|vine|cage/.test(p[0]);
      put(p, px, py, c.z, { ...(hangs && { oy: p[0].startsWith('w_ivy') ? 0.2 : p[0].startsWith('j_fall') ? 0.26 : 0.08 }), ...(p[0] === 'g_spike_r' && { flip: !s }), ...(p[0].startsWith('j_fall') && { flip: p[0] === 'j_fall1' ? s : !s }) });
    }
    const x2 = x + r(), y2 = y + r();
    if (r() < set.per && free(x2, y2, -0.1) && ground(x - 1, y) && ground(x, y - 1) && ground(x + 1, y) && ground(x, y + 1)) put(set.litter[nl++ % set.litter.length], x2, y2, c.z);
  }
  for (const i of map.isles ?? []) {
    const set = SETS[i.skin!];
    for (let k = 0; k < i.w * i.h * 0.45; k++) put(set.back[nb++ % set.back.length], i.x + 0.3 + r() * (i.w - 0.7), i.y + 0.3 + r() * (i.h - 0.7), i.z);
  }
  return out;
}
