import type { Cell } from './types.ts';

export interface Save {
  v: 1;
  power: number;
  map: string;
  pos: Cell | null;
  gone: string[];
  owned: string[];
  outfit: Partial<Record<'head' | 'body' | 'weapon', string>>;
  favor: number;
  bless: Record<string, number>;
  perks: string[];
  ascended: number;
  ending: 'revenge' | 'mercy' | null;
  /** Best stars per raid and tier: raids[id][tier - 1]. */
  raids: Record<string, number[]>;
  seen: string[];
  /** Last time offerings were counted. */
  at: number;
  volume: { music: number; sound: number };
  /** Milliseconds played. */
  played: number;
}
export const fresh = (now: number): Save => ({
  v: 1, power: 3, map: 'gate', pos: null, gone: [], owned: [], outfit: {}, favor: 0, bless: {}, perks: [], ascended: 0, ending: null, raids: {}, seen: [], at: now, volume: { music: 0.6, sound: 0.8 }, played: 0,
});

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const strings = (x: unknown) => Array.isArray(x) && x.every((s) => typeof s === 'string');
const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
/** Reads a save; returns null when it is not one, so that a damaged code never replaces a good game. */
export function parse(text: string, now: number, maps: readonly string[]): Save | null {
  let d: unknown;
  try { d = JSON.parse(text); } catch { return null; }
  if (!isObj(d) || d.v !== 1 || !num(d.power) || (d.power as number) < 1 || !strings(d.gone) || !strings(d.owned) || !strings(d.perks) || !strings(d.seen)) return null;
  if (!num(d.favor) || !num(d.ascended) || !num(d.at) || !isObj(d.bless) || !isObj(d.raids) || !isObj(d.outfit) || !isObj(d.volume) || !maps.includes(d.map as string)) return null;
  if (!Object.values(d.bless).every(num) || !Object.values(d.raids).every((r) => Array.isArray(r) && r.every(num))) return null;
  const s = { ...fresh(now), ...d } as Save;
  // A clock that moved backwards must not freeze the offerings.
  if (s.at > now) s.at = now;
  if (s.pos && !(num(s.pos.x) && num(s.pos.y))) s.pos = null;
  return s;
}
// Codes for moving a game to another browser
export const encode = (s: Save) => btoa(encodeURIComponent(JSON.stringify(s)));
export function decode(code: string, now: number, maps: readonly string[]) {
  try { return parse(decodeURIComponent(atob(code.trim())), now, maps); } catch { return null; }
}

/** Starts the climb again. Gear, blessings, favour, raids and perks stay. */
export function ascend(s: Save, perk: string, ending: 'revenge' | 'mercy', now: number): Save {
  const perks = [...s.perks, perk], n = s.ascended + 1;
  return { ...s, perks, ending, ascended: n, power: 3 * 100 ** n * (perks.includes('twin') ? 3 : 1), map: 'gate', pos: null, gone: [], seen: [], at: now };
}
