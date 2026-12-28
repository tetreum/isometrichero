import { GEAR, SETS } from '../../content/gear.ts';
import type { Bonus } from './rules.ts';
import type { Save } from './save.ts';

/** Favour of the gods: earned from shrines, quests and raids, spent on lasting blessings. */
export interface Blessing { id: string; name: string; text: (n: number) => string; base: number; growth: number; max: number }
const pc = (n: number) => `${Math.round(n * 100)}%`;
export const BLESSINGS: Blessing[] = [
  { id: 'might', name: 'Might of Ares', text: (n) => `Enemies give ${pc(n * 0.08)} more power`, base: 40, growth: 1.45, max: 50 },
  { id: 'bounty', name: 'Bounty of Demeter', text: (n) => `Chests and relics give ${pc(n * 0.1)} more power`, base: 30, growth: 1.45, max: 50 },
  { id: 'swift', name: 'Sandals of Hermes', text: (n) => `Walk and strike ${pc(n * 0.08)} faster`, base: 25, growth: 1.7, max: 8 },
  { id: 'devotion', name: 'Voice of Apollo', text: (n) => `Shrines earn ${pc(n * 0.25)} more favour`, base: 35, growth: 1.5, max: 40 },
  { id: 'valor', name: 'Shield of Athena', text: (n) => `Begin raids with ${pc(n * 0.1)} more power`, base: 45, growth: 1.5, max: 30 },
];
export const level = (s: Save, id: string) => s.bless[id] ?? 0;
export const cost = (b: Blessing, n: number) => Math.round(b.base * b.growth ** n);
/** Ambrosia: turns favour into power on the spot. */
export const ambrosiaCost = (s: Save) => Math.round(25 * 1.35 ** (s.bless.ambrosia ?? 0));
export const AMBROSIA = 0.1;

export interface Perk { id: string; name: string; text: string; needs?: 'revenge' | 'mercy' }
export const PERKS: Perk[] = [
  { id: 'dread', name: 'Dread', text: 'Weak foes near your target fall together with it' },
  { id: 'hoard', name: 'Midas Hand', text: 'Chests and relics give twice as much' },
  { id: 'twin', name: 'Second Heart', text: 'Begin each climb with three times the power' },
  { id: 'echo', name: 'Echo of War', text: 'Raids give 50% more favour' },
  { id: 'wrath', name: 'Wrath', text: 'Enemies give 30% more power', needs: 'revenge' },
  { id: 'grace', name: 'Grace', text: 'Shrines earn twice the favour', needs: 'mercy' },
];

/** Full set worn: head and body from the same set. */
export function setWorn(s: Save): string | null {
  const h = s.outfit.head && GEAR[s.outfit.head].art, b = s.outfit.body && GEAR[s.outfit.body].art;
  return h && h === b ? h : null;
}
export function bonusOf(s: Save): Bonus {
  const set = setWorn(s), g = set ? SETS[set] : null;
  const gear = Object.values(s.outfit).reduce((n, id) => n + (id ? GEAR[id].power : 0), 0);
  return {
    enemy: (1 + gear + (g?.enemy ?? 0)) * (1 + 0.08 * level(s, 'might')) * (s.perks.includes('wrath') ? 1.3 : 1),
    item: (1 + (g?.item ?? 0)) * (1 + 0.1 * level(s, 'bounty')) * (s.perks.includes('hoard') ? 2 : 1),
  };
}
export const speedOf = (s: Save) => 1 + 0.08 * level(s, 'swift') + (setWorn(s) ? SETS[setWorn(s)!].speed ?? 0 : 0);
export const raidStart = (s: Save) => 1 + 0.1 * level(s, 'valor') + s.owned.length * 0.02;

export const SHRINE_RATE = 5; // favour per minute and shrine
export const AWAY_CAP = 8 * 3600_000;
export const rateOf = (s: Save, shrines: number) => shrines * SHRINE_RATE * (1 + 0.25 * level(s, 'devotion')) * (s.perks.includes('grace') ? 2 : 1) * (s.gone.includes('ione-home') ? 1.2 : 1);
/** Favour earned since the last visit, at most eight hours' worth. */
export const earned = (perMinute: number, since: number, now: number) => (perMinute * Math.min(AWAY_CAP, Math.max(0, now - since))) / 60_000;
/** Numbers in each later climb are this many times larger. */
export const climbScale = (ascended: number) => 100 ** ascended;
