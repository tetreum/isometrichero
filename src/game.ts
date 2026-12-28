import type { Entity, MapDef } from './core/types.ts';
import { GEAR } from '../content/gear.ts';
import { MAPS } from '../content/maps/index.ts';
import { makeRaid } from '../content/maps/raids.ts';
import type { Raid } from '../content/maps/raids.ts';
import { QUESTS } from '../content/story.ts';
import type { Line, Quest, Step } from '../content/story.ts';
import { bonusOf, earned, raidStart, rateOf } from './core/economy.ts';
import { holds, scaled } from './core/rules.ts';
import type { State } from './core/rules.ts';
import { ascend, decode, encode, fresh, parse } from './core/save.ts';
import type { Save } from './core/save.ts';

const KEY = 'isometric-hero';
const IDS = Object.keys(MAPS);
export interface Run extends Raid { id: string; tier: number; mods: string[]; state: State; endsAt: number | null }

/** The game in progress. Scenes read and change it here; every change that matters is saved at once. */
class Game {
  save: Save = fresh(Date.now());
  state: State = { power: 3, pos: { x: 0, y: 0 }, gone: new Set() };
  run: Run | null = null;
  /** Power and favour that arrived since the last visit, shown once. */
  away = 0;
  /** Set when the browser refuses to store the save. */
  unsaved = false;
  private store: Storage | null = null;

  open() {
    try { this.store = window.localStorage; } catch { this.unsaved = true; }
    const text = this.store?.getItem(KEY), s = text ? parse(text, Date.now(), IDS) : null;
    // A save that cannot be read is kept aside, never thrown away
    if (text && !s) try { this.store!.setItem(`${KEY}-damaged`, text); } catch { /* storage full */ }
    this.use(s ?? fresh(Date.now()));
    const before = this.save.favor;
    this.collect();
    this.away = Math.floor(this.save.favor - before);
    // Until a map has been entered there is nothing to continue, and the opening should play
    return Boolean(s && (s.seen.length || s.ascended));
  }
  private use(s: Save) {
    // Gear this version does not know is dropped
    s.owned = s.owned.filter((id) => GEAR[id]);
    for (const [slot, id] of Object.entries(s.outfit)) if (!GEAR[id!] || GEAR[id!].slot !== slot) delete s.outfit[slot as 'head'];
    this.save = s; this.run = null; this.state = { power: s.power, pos: s.pos ?? { x: 0, y: 0 }, gone: new Set(s.gone), bonus: bonusOf(s) };
  }
  /** Rebuilds the bonus after gear, blessings or perks change. */
  refresh() { const b = bonusOf(this.save); this.state.bonus = b; if (this.run) this.run.state.bonus = b; }

  /** State the current map plays on: the run's own numbers in a raid. */
  get play() { return this.run?.state ?? this.state; }
  get scale() { return 100 ** this.save.ascended; }
  map(id: string): MapDef { return this.run?.map ?? scaled(MAPS[id], this.scale); }
  has(cond?: string) { return holds(cond, this.state.gone); }

  commit() {
    this.save.power = this.state.power; this.save.gone = [...this.state.gone];
    if (!this.run) this.save.pos = { ...this.state.pos };
    if (this.unsaved && !this.store) return;
    try { this.store!.setItem(KEY, JSON.stringify(this.save)); this.unsaved = false; } catch { this.unsaved = true; }
  }
  get shrines() { return ['sh-home', 'sh-cliff', 'sh-coast'].filter((s) => this.state.gone.has(s)).length; }
  get rate() { return rateOf(this.save, this.shrines); }
  /** Adds what the shrines earned since last time. */
  collect() { const now = Date.now(); this.save.favor += earned(this.rate, this.save.at, now); this.save.at = now; }

  own(ids: readonly string[]) { for (const id of ids) if (!this.save.owned.includes(id)) this.save.owned.push(id); }

  quests(): { quest: Quest; step: Step | null; index: number }[] {
    return QUESTS.filter((q) => this.has(q.begin)).map((quest) => { const index = quest.steps.findIndex((s) => !this.has(s.done)); return { quest, index, step: index < 0 ? null : quest.steps[index] }; });
  }
  /** Quests finished since the last call; their favour is paid here. */
  settle(): Quest[] {
    const done = this.quests().filter((q) => !q.step && !this.state.gone.has(`quest:${q.quest.id}`)).map((q) => q.quest);
    for (const q of done) { this.state.gone.add(`quest:${q.id}`); this.save.favor += q.favor; }
    return done;
  }
  /** The step the arrow points at: the quest the player picked, else the main story. */
  tracked: string | null = null;
  goal() {
    const open = this.quests().filter((q) => q.step);
    return open.find((q) => q.quest.id === this.tracked) ?? open.find((q) => q.quest.main) ?? open[0] ?? null;
  }

  startRun(id: string, tier: number, mods: string[], seed = Math.floor(Math.random() * 2 ** 31)) {
    this.commit();
    const raid = makeRaid(id, seed, tier, mods);
    this.run = { ...raid, id, tier, mods, endsAt: mods.includes('glass') ? 90_000 : null, state: { power: Math.round(raid.map.startPower * raidStart(this.save)), pos: { ...raid.map.start }, gone: new Set(), bonus: bonusOf(this.save) } };
  }
  climb(perk: string, ending: 'revenge' | 'mercy') { this.use(ascend(this.save, perk, ending, Date.now())); this.commit(); }
  restart() { const volume = this.save.volume; this.use({ ...fresh(Date.now()), volume }); this.commit(); }
  code() { this.commit(); return encode(this.save); }
  load(code: string) { const s = decode(code, Date.now(), IDS); if (!s) return false; this.use(s); this.commit(); return true; }
}
export const G = new Game();

/** Messages between the map and the overlay. */
export type Ask = { lines: Line[]; done: () => void };
export const isBoss = (e: Entity) => Boolean(e.phases || e.final);
