import type Phaser from 'phaser';
import { GEAR, SETS } from '../../content/gear.ts';
import type { Slot } from '../../content/gear.ts';
import { MAPS } from '../../content/maps/index.ts';
import { MODS, RAIDS, raidReward } from '../../content/maps/raids.ts';
import type { Line, Quest } from '../../content/story.ts';
import { audio } from '../audio.ts';
import { AMBROSIA, BLESSINGS, PERKS, ambrosiaCost, bonusOf, cost, level as rank, setWorn } from '../core/economy.ts';
import { format } from '../core/rules.ts';
import type { MapDef } from '../core/types.ts';
import { G } from '../game.ts';
import type { Ask } from '../game.ts';
import type { Realm } from '../scenes/realm.ts';
import { button, face, h, icon } from './dom.ts';

const SLOTS: Slot[] = ['head', 'body', 'weapon'];
type Box = [number, number, number, number];
/** Portraits: strip, its size, the frame, and the part of the frame to show. */
const FACES: Record<string, { name: string; strip: string; sheet: [number, number]; frame: number; crop: Box; pitch: number }> = {
  hero: { name: 'You', strip: 'hero_walk', sheet: [2688, 310], frame: 1, crop: [96, 8, 150, 150], pitch: 0.8 }, myra: { name: 'Myra', strip: 'woman_idle', sheet: [2688, 516], frame: 0, crop: [92, 40, 170, 170], pitch: 1.6 },
  ione: { name: 'Ione', strip: 'prisoner_free', sheet: [2688, 516], frame: 0, crop: [92, 40, 170, 170], pitch: 1.75 }, oracle: { name: 'Thea', strip: 'oracle', sheet: [2688, 516], frame: 0, crop: [92, 40, 170, 170], pitch: 1.4 },
  miller: { name: 'Doros', strip: 'miller', sheet: [336, 310], frame: 0, crop: [96, 8, 150, 150], pitch: 0.9 }, captain: { name: 'Nestor', strip: 'captain', sheet: [336, 310], frame: 0, crop: [96, 8, 150, 150], pitch: 0.7 },
  kastor: { name: 'Kastor', strip: 'rival_idle', sheet: [2688, 272], frame: 0, crop: [96, 8, 150, 150], pitch: 0.75 },
};
const PLACES: Record<string, string> = { gate: 'temple', world: 'windmill', keep: 'g_garg3', drowned: 'j_demon', throne: 'skull_altar' };
const RAID_ART: Record<string, () => HTMLElement> = {
  ash: () => face('reaper', [0, 10, 880, 640], 9.5, [3520, 2720], 0, 880), bone: () => face('skullking', [40, 20, 440, 540], 6, [4032, 2340], 0, 504), tide: () => h('img', { src: 'assets/props/tentacle2.webp', alt: '' }),
};
const prop = (key: string, off = false) => h(`img${off ? '.unknown' : ''}`, { src: `assets/props/${key}.webp`, alt: '' });
interface RaidEnd { stars: number; favor: number; prize?: string; power?: number; goals?: [number, number, number]; text: string }

/** Everything that is not the world: status, menus, dialogue, title. HTML over the canvas, so text stays sharp and lists scroll on any screen. */
class Ui {
  /** The open window, if any. */
  panel: HTMLElement | null = null;
  talking = false;
  /** Height in screen pixels that the status bar and the bottom bar cover. */
  head = 60; foot = 60;
  /** Width of the menu column on sideways phones. */
  side = 0;
  get bannerOn() { return this.showing; }
  private root = document.getElementById('ui')!;
  private game!: Phaser.Game;
  private realm: Realm | null = null;
  private map!: MapDef;
  private hudEl: HTMLElement | null = null;
  private free = false;
  private el: Record<'where' | 'favor' | 'hint' | 'gear' | 'clock' | 'banner', HTMLElement> = {} as never;
  private banners: [string, string][] = [];
  private showing = false;
  private hintTimer = 0;

  attach(game: Phaser.Game) {
    this.game = game;
    const on: Record<string, (...a: never[]) => void> = {
      say: (t: string) => this.say(t), gear: () => { this.gearBar(); this.status(); }, favor: () => this.status(), quest: (q: Quest) => { audio.fanfare(); this.banner(q.name, `Quest complete, +${q.favor} favour`); },
      banner: (a: string, b: string) => this.banner(a, b), talk: (a: Ask) => this.talk(a), panel: (n: string) => this.open(n),
      clock: (ms: number) => { this.el.clock.textContent = (ms / 1000).toFixed(1); this.el.clock.classList.toggle('late', ms < 15000); },
      'raid-over': (r: RaidEnd) => this.raidEnd(r), choose: (r: (c: 'revenge' | 'mercy') => void) => this.choose(r), ascend: (c: 'revenge' | 'mercy') => this.ascend(c),
    };
    for (const [k, f] of Object.entries(on)) game.events.on(k, f);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.free) this.shut(); });
    new ResizeObserver(() => this.measure()).observe(this.root);
  }
  private emit(k: string, ...a: unknown[]) { this.game.events.emit(k, ...a); }
  private measure() {
    const top = this.hudEl?.querySelector('.top'), nav = this.hudEl?.querySelector('.menu');
    if (!top || !nav) return;
    const all = this.root.getBoundingClientRect(), n = nav.getBoundingClientRect(), low = n.top > all.height / 2;
    this.side = getComputedStyle(nav).flexDirection === 'column' ? n.right - all.left : 0;
    this.head = top.getBoundingClientRect().bottom - all.top; const g = this.el.gear.getBoundingClientRect(); this.foot = all.bottom - Math.min(low ? n.top : all.bottom - 30, g.height ? g.top : all.bottom);
  }

  mount(realm: Realm, map: MapDef) {
    this.unmount();
    this.realm = realm; this.map = map; this.banners = []; this.showing = false;
    const e = this.el = { where: h('div.where'), favor: h('div.favor'), hint: h('div.hint', { role: 'status' }), gear: h('div.gear'), clock: h('div.clock'), banner: h('div.banner') };
    const menu = h('nav.menu', {}, ...(G.run ? [button('Leave the hall', () => this.travel('world'), { quiet: true })] : ['Journal', 'Blessings', 'Map', 'Settings'].map((n) => button([icon(n.toLowerCase()), h('span', {}, n)], () => this.open(n.toLowerCase()), { quiet: true, name: n }))));
    this.hudEl = h(`div.hud${map.theme === 'world' ? '.day' : ''}${G.run ? '.raid' : ''}`, {}, h('div.top', {}, e.where, menu, e.favor), e.clock, e.banner, h('div.low', {}, e.hint, e.gear));
    this.root.append(this.hudEl);
    this.gearBar(); this.status(); this.measure();
    if (G.away > 0) { this.banner('While you were away', `Your shrines earned ${G.away} favour`); G.away = 0; }
    if (G.unsaved) this.say('This browser is not storing your progress. Copy a save code in Settings');
  }
  unmount() { clearTimeout(this.hintTimer); this.root.replaceChildren(); this.hudEl = this.panel = null; this.realm = null; this.talking = this.free = false; }

  private say(t: string) {
    const e = this.el.hint;
    if (!e) return;
    clearTimeout(this.hintTimer); e.textContent = t; e.classList.add('on');
    this.hintTimer = window.setTimeout(() => e.classList.remove('on'), 2800 + t.length * 18);
  }
  /** Place, current goal and favour. */
  private status() {
    if (!this.hudEl) return;
    this.el.favor.textContent = `${format(G.save.favor)}${G.shrines ? `  +${G.rate.toFixed(0)}/min` : ''}`;
    const r = G.run, g = r ? null : G.goal(), rows: HTMLElement[] = [h('b', {}, this.map.name)];
    if (r) rows.push(h('span', {}, `Tier ${r.tier}${r.mods.length ? `, ${r.mods.map((m) => MODS.find((x) => x.id === m)!.name).join(', ')}` : ''}`), h('span.gold', {}, `Two stars at ${format(r.stars[1])}, three at ${format(r.stars[2])}`));
    else if (g?.step) rows.push(h(g.quest.main ? 'span.gold' : 'span.blue', {}, g.quest.name), h('span', {}, g.step.text));
    const now = rows.map((x) => x.textContent).join('|');
    if (this.el.where.dataset.now !== now) { this.el.where.dataset.now = now; this.el.where.replaceChildren(...rows); }
  }
  private banner(a: string, b: string) {
    this.banners.push([a, b]);
    if (this.showing) return;
    this.showing = true;
    const box = this.el.banner, next = () => {
      const n = this.banners.shift();
      if (!n || !box.isConnected) { this.showing = false; box.replaceChildren(); return; }
      box.replaceChildren(h('div', {}, h('b', {}, n[0]), h('span', {}, n[1])));
      setTimeout(next, 2900);
    };
    next();
  }

  // ---------- windows ----------
  /** A window over the game. `close` adds a cross and closes on a tap outside. */
  private box(title: string, cls: string, body: (HTMLElement | null)[], foot: (HTMLElement | null)[] = [], close?: () => void) {
    const has = foot.some(Boolean), win = h(`section.win.${cls}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header', {}, h('h2', {}, title), close ? button(icon('close'), close, { quiet: true, name: 'Close', cls: 'x' }) : null), h('div.body', {}, ...body), has ? h('footer', {}, ...foot) : null);
    const veil = h('div.veil', {}, win);
    veil.addEventListener('click', (e) => { if (e.target === veil) close?.(); });
    this.root.append(veil);
    return veil;
  }
  open(name: string) {
    const r = this.realm;
    if (!r || this.panel || r.touring || (r.modal && name !== 'raids')) return;
    this.emit('modal', true); this.free = true;
    this.panel = this.make(name);
  }
  private make(name: string) { return ({ journal: () => this.journal(), blessings: () => this.blessings(), map: () => this.travelMap(), settings: () => this.settings(), raids: () => this.raids() } as Record<string, () => HTMLElement>)[name](); }
  shut() { this.panel?.remove(); this.panel = null; this.free = false; this.emit('modal', false); }
  /** Draws the open window again after a change, keeping its scroll position. */
  private again(name: string) {
    const old = this.panel, y = old?.querySelector('.body')?.scrollTop ?? 0;
    this.panel = this.make(name); this.panel.classList.add('still'); this.panel.querySelector('.body')!.scrollTop = y;
    old?.remove();
  }
  travel(map: string) { this.shut(); G.run = null; this.emit('travel', { map, at: map === 'world' && G.save.map === 'world' ? G.save.pos : MAPS[map].start }); }

  private journal() {
    const all = G.quests(), open = all.filter((q) => q.step), done = all.filter((q) => !q.step), now = G.goal();
    return this.box('Journal', 'mid', [
      ...open.map((q) => { const mine = q.quest === now?.quest; return h(`div.row${mine ? '.on' : ''}`, {}, h('div.txt', {}, h(q.quest.main ? 'b.gold' : 'b.blue', {}, q.quest.name), h('span', {}, `${q.step!.text} (${q.index + 1} of ${q.quest.steps.length})`)), button(mine ? 'Following' : 'Follow', () => { G.tracked = q.quest.id; this.status(); this.again('journal'); }, { quiet: !mine, small: true })); }),
      open.length ? null : h('p', {}, 'Nothing left to do on this climb. Face Myra, or enjoy the Vale.'),
      done.length ? h('p.dim', {}, `Finished: ${done.map((q) => q.quest.name).join(', ')}`) : null,
    ], [], () => this.shut());
  }

  private blessings() {
    const s = G.save, b = bonusOf(s), set = setWorn(s);
    const pay = (id: string, price: number) => { if (s.favor < price) return; s.favor -= price; s.bless[id] = (s.bless[id] ?? 0) + 1; audio.buy(); G.refresh(); if (id === 'ambrosia') { G.play.power = Math.round(G.play.power * (1 + AMBROSIA)) + 1; this.emit('grown'); } G.commit(); this.status(); this.again('blessings'); };
    const line = (name: string, about: string, note: string, label: string, able: boolean, run: () => void) => h('div.row', {}, h('div.txt', {}, h('b.gold', {}, name, h('small', {}, note)), h('span', {}, about)), button(label, run, { small: true, off: !able }));
    return this.box('Blessings', 'mid', [
      h('p.blue', {}, `${format(s.favor)} favour. Shrines, quests and raids earn more.`),
      ...BLESSINGS.map((x) => { const n = rank(s, x.id), full = n >= x.max, c = cost(x, n); return line(x.name, full ? x.text(n) : n ? `${x.text(n)}, next ${x.text(n + 1).match(/\d+%/)![0]}` : x.text(1), `Rank ${n}`, full ? 'Complete' : `${format(c)} favour`, !full && s.favor >= c, () => pay(x.id, c)); }),
      line('Ambrosia', 'Your power grows by 10% on the spot', `Taken ${s.bless.ambrosia ?? 0} times`, `${format(ambrosiaCost(s))} favour`, s.favor >= ambrosiaCost(s), () => pay('ambrosia', ambrosiaCost(s))),
      h('p.dim', {}, `Enemies give ×${b.enemy.toFixed(2)}, relics ×${b.item.toFixed(2)}.${set ? ` ${SETS[set].name} set: ${SETS[set].text}.` : ' Wear a matching helmet and chest for a set bonus.'}`),
    ], [], () => this.shut());
  }

  private travelMap() {
    return this.box('Travel', 'wide', [h('div.cards.five', {}, ...Object.values(MAPS).map((m) => {
      const seen = G.save.seen.includes(m.id), here = m.id === this.map.id, left = m.entities.filter((e) => e.type === 'enemy' && !G.state.gone.has(e.id)).length;
      return h(`div.card${here ? '.on' : ''}`, {}, h('div.pic', {}, prop(PLACES[m.id], !seen)), h('div.txt', {}, h('b', {}, seen ? m.name : 'Unknown'), seen && h(left ? 'span.red' : 'span.green', {}, left ? `${left} foes left` : 'Cleared')),
        seen && button(here ? 'You are here' : 'Travel', () => this.travel(m.id), { small: true, off: here || (m.id === 'world' && !G.state.gone.has('reaper300')) }));
    }))], [], () => this.shut());
  }

  private settings() {
    const v = G.save.volume, note = h('p', {}, 'A save code moves your game to another browser.'), m = Math.floor(G.save.played / 60_000), area = h<HTMLTextAreaElement>('textarea', { rows: 3, 'aria-label': 'Save code', spellcheck: 'false', autocapitalize: 'off', hidden: true });
    const vol = (name: string, k: 'music' | 'sound') => { const i = h<HTMLInputElement>('input', { type: 'range', min: 0, max: 100, value: Math.round(v[k] * 100) }); i.addEventListener('input', () => { v[k] = Number(i.value) / 100; audio.level(v); }); i.addEventListener('change', () => { audio.tap(); G.commit(); }); return h('label.vol', {}, name, i); };
    let entering = false;
    const load = button('Enter save code', () => {
      if (!entering) { entering = true; area.hidden = false; area.value = ''; area.placeholder = 'Paste a save code here'; area.focus(); load.textContent = 'Load this code'; note.textContent = 'It replaces the game in this browser.'; return; }
      if (area.value.trim() && G.load(area.value.trim())) { audio.level(G.save.volume); this.shut(); this.emit('travel', { map: G.save.map, at: G.save.pos }); } else { audio.no(); note.textContent = 'That code could not be read. Nothing was changed.'; }
    }, { quiet: true });
    const copy = button('Copy save code', () => { const code = G.code(), show = () => { area.hidden = false; area.value = code; area.select(); note.textContent = 'Select all of the code above and copy it.'; }; if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => { note.textContent = 'Copied. Keep it somewhere safe.'; }, show); else show(); });
    const full = document.fullscreenEnabled ? button(document.fullscreenElement ? 'Leave full screen' : 'Full screen', () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); this.shut(); }, { quiet: true }) : null;
    return this.box('Settings', 'small', [vol('Music', 'music'), vol('Effects', 'sound'), h('div.pair', {}, copy, load), area, note,
      h('p.dim', {}, `Played ${Math.floor(m / 60)} h ${m % 60} min${G.save.ascended ? `, climb ${G.save.ascended + 1}` : ''}`), G.save.perks.length ? h('p.dim', {}, `Perks: ${G.save.perks.map((k) => PERKS.find((x) => x.id === k)?.name).join(', ')}`) : null,
      h('div.pair', {}, full, button('Back to the title', () => { const r = this.realm!; this.shut(); G.commit(); r.scene.start('title', { kept: true }); }, { quiet: true }))], [], () => this.shut());
  }

  private pick = { raid: 'ash', tier: 1, mods: [] as string[] };
  /** One past the highest tier won. */
  private topTier(id: string) { return (G.save.raids[id] ?? []).length + 1; }
  private raids() {
    const k = this.pick, top = this.topTier(k.raid), best = G.save.raids[k.raid]?.[k.tier - 1] ?? 0, pay = raidReward(k.tier, 3, k.mods, G.save.perks.includes('echo'));
    const cards = RAIDS.map((r) => {
      const open = G.has(r.needs), c = h(`button.card.pickable${k.raid === r.id ? '.on' : ''}${open ? '' : '.shut'}`, { type: 'button', 'aria-pressed': k.raid === r.id ? 'true' : 'false' }, h('div.pic', {}, RAID_ART[r.id]()), h('div.txt', {}, h('b.gold', {}, r.name), h('span', {}, open ? r.text : r.locked)));
      c.addEventListener('click', () => { if (!open) { audio.no(); return; } audio.tap(); k.raid = r.id; k.tier = this.topTier(r.id); this.again('raids'); });
      return c;
    });
    return this.box('Hall of Echoes', 'wide', [h('div.cards.three', {}, ...cards),
      h('div.tier', {}, h('span', {}, 'Tier'), button('−', () => { k.tier--; this.again('raids'); }, { quiet: true, small: true, off: k.tier <= 1, name: 'Lower tier' }), h('b', {}, String(k.tier)), button('+', () => { k.tier++; this.again('raids'); }, { quiet: true, small: true, off: k.tier >= top, name: 'Higher tier' }), h('span.gold', {}, best ? `Best: ${'★'.repeat(best)}${'☆'.repeat(3 - best)}` : 'Not beaten yet: the first win gives a prize')),
      ...MODS.map((m) => { const on = k.mods.includes(m.id); return h('div.mod', {}, button(m.name, () => { k.mods = on ? k.mods.filter((x) => x !== m.id) : [...k.mods, m.id]; this.again('raids'); }, { quiet: !on, small: true }), h(on ? 'span.gold' : 'span', {}, `${m.text} (+${m.reward * 100}% favour)`)); }),
    ], [h('p.blue', {}, `Three stars pay ${format(pay)} favour. You start fresh inside; your own power waits here.`), button('Enter', () => { const r = this.realm!, { raid, tier, mods } = k; this.shut(); r.enterRaid(raid, tier, [...mods]); })], () => this.shut());
  }

  private raidEnd(r: RaidEnd) {
    this.panel?.remove(); this.free = false;
    G.save.favor += r.favor;
    if (r.prize) G.own([r.prize]);
    G.commit();
    const run = G.run, realm = this.realm!;
    for (let i = 0; i < r.stars; i++) setTimeout(() => audio.gain(1), 250 + i * 220);
    this.panel = this.box(r.stars ? 'The hall falls silent' : 'Time is up', 'small', [h('p', {}, r.text),
      h('div.stars', { 'aria-label': `${r.stars} of 3 stars` }, ...[0, 1, 2].map((i) => h(i < r.stars ? 'b.won' : 'b', { style: { animationDelay: `${0.25 + i * 0.22}s` } }, i < r.stars ? '★' : '☆'))),
      r.goals ? h('p.dim', {}, `You left with ${format(r.power!)}. Three stars need ${format(r.goals[2])}`) : null, h('p.blue.big', {}, `+${format(r.favor)} favour${r.prize ? `, and the ${GEAR[r.prize].name}` : ''}`)],
    [button('Run it again', () => { const { id, tier, mods } = run!; G.run = null; G.startRun(id, tier, mods); realm.scene.start('realm', { map: G.run!['map'].id }); }, { quiet: true }), button('Back to the Vale', () => { G.run = null; realm.scene.start('realm', { map: 'world', at: G.save.map === 'world' ? G.save.pos : null }); })]);
  }

  // ---------- story ----------
  private talk({ lines, done }: Ask) {
    this.talking = true;
    const pic = h('div.pic'), name = h('b.gold'), words = h('p'), full = h('p.ghost', { 'aria-hidden': 'true' }), veil = h('div.talk', {}, h('div.say', { role: 'dialog', 'aria-live': 'polite' }, pic, h('div.txt', {}, name, h('div.words', {}, full, words)), h('i.more', {}, '▼')));
    let i = -1, timer = 0;
    const next = () => {
      if (timer) { clearInterval(timer); timer = 0; words.textContent = lines[i][1]; return; }
      if (++i >= lines.length) { veil.remove(); this.talking = false; done(); return; }
      const [who, text]: Line = lines[i], f = FACES[who];
      veil.classList.toggle('plain', !f); name.textContent = f?.name ?? '';
      pic.replaceChildren(...(f ? [face(f.strip, f.crop, 7.500, f.sheet, f.frame)] : []));
      if (f) audio.talk(f.pitch);
      full.textContent = text; words.textContent = ''; // the hidden copy keeps the box from growing while it types
      let n = 0;
      timer = window.setInterval(() => { words.textContent = text.slice(0, (n += 1)); if (n >= text.length) { clearInterval(timer); timer = 0; } }, 16);
    };
    veil.addEventListener('click', next);
    this.root.append(veil);
    next();
  }
  private choose(done: (c: 'revenge' | 'mercy') => void) {
    const end = (c: 'revenge' | 'mercy') => { this.panel?.remove(); this.panel = null; done(c); };
    this.panel = this.box('What is it worth to you?', 'small', [h('p', {}, 'Take back everything she took, or break the crown that took it from you both.')], [button('Revenge', () => end('revenge'), { quiet: true }), button('Mercy', () => end('mercy'), { quiet: true })]);
  }
  private ascend(ending: 'revenge' | 'mercy') {
    const m = Math.floor(G.save.played / 60_000), realm = this.realm!, climb = (perk: string) => { G.climb(perk, ending); realm.scene.start('meadow'); };
    const offers = PERKS.filter((k) => !G.save.perks.includes(k.id) && (!k.needs || k.needs === ending));
    this.panel = this.box(ending === 'mercy' ? 'The crown is broken' : 'The crown is yours', 'wide', [
      h('p', {}, `You finished with ${format(G.state.power)} after ${m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${m % 60} min`}. Choose one perk and climb again.`),
      h('p.dim', {}, 'Gear, blessings, favour and raids stay with you. Foes return a hundred times stronger, and so do you.'),
      h('div.perks', {}, ...offers.map((k) => h(`div.row${k.needs ? '.on' : ''}`, {}, h('div.txt', {}, h('b.gold', {}, k.name, k.needs ? h('small', {}, `Only for ${ending}`) : null), h('span', {}, k.text)), button('Choose', () => climb(k.id), { small: true })))),
      offers.length ? null : button('Climb again', () => climb('')),
    ], [button('Stay in the Vale for now', () => { realm.scene.start('realm', { map: 'world' }); }, { quiet: true })]);
  }

  /** One button per slot; tapping puts on the next piece you own for that slot. */
  private gearBar() {
    const { owned, outfit: worn } = G.save;
    if (!this.hudEl) return;
    // Upright phones show one button that opens the row
    const lead = worn.weapon ?? worn.body ?? worn.head, art = lead && (GEAR[lead].slot === 'weapon' ? `sword-${GEAR[lead].art}` : `${GEAR[lead].art}-${GEAR[lead].slot === 'head' ? 'helmet' : 'chest'}`);
    const bag = lead ? h<HTMLButtonElement>('button.slot.full.bag', { type: 'button', 'aria-label': 'Gear' }, h('img', { src: `assets/gear/${art}.webp`, alt: '' })) : null;
    bag?.addEventListener('click', () => { audio.tap(); this.el.gear.classList.toggle('open'); this.measure(); });
    this.el.gear.replaceChildren(...(bag ? [bag] : []), ...SLOTS.filter((x) => owned.some((o) => GEAR[o].slot === x)).map((slot) => {
      const id = worn[slot], mine = owned.filter((o) => GEAR[o].slot === slot), pic = id && (slot === 'weapon' ? `sword-${GEAR[id].art}` : `${GEAR[id].art}-${slot === 'head' ? 'helmet' : 'chest'}`);
      const b = h<HTMLButtonElement>(`button.slot.${slot}${id ? '.full' : ''}`, { type: 'button', 'aria-label': id ? `${GEAR[id].name}, change ${slot}` : `No ${slot} gear` }, pic && h('img', { src: `assets/gear/${pic}.webp`, alt: '' }), mine.length > 1 && h('small', {}, String(mine.length)));
      b.addEventListener('click', () => { if (!id || mine.length < 2 || this.realm?.modal) return; const n = mine[(mine.indexOf(id) + 1) % mine.length]; audio.tap(); this.emit('wear', n); this.say(`${GEAR[n].name}${GEAR[n].power ? `, +${Math.round(GEAR[n].power * 100)}% power from enemies` : ''}`); });
      return b;
    }));
    this.measure();
  }

  // ---------- before the game ----------
  title(kept: string | null, go: { resume(): void; fresh(): void }) {
    this.unmount();
    const ask = () => { const veil = this.box('Start over?', 'small', [h('p', {}, 'Your kept game will be replaced.')], [button('Keep my game', () => veil.remove()), button('Start over', go.fresh, { quiet: true })], () => veil.remove()); };
    this.root.append(h('div.title', {}, h('div.name', {}, h('h1', {}, 'Isometric Hero'), h('p', {}, 'You were only ever a stepping stone')),
      h('div.start', {}, ...(kept ? [button('Continue', go.resume), h('p', {}, kept), button('New game', ask, { quiet: true })] : [button('New game', go.fresh)]))));
  }
  /** Small reminder during the opening scene. */
  skip(on: boolean) { this.root.querySelector('.skip')?.remove(); if (on) { this.unmount(); this.root.append(h('div.skip', {}, 'Tap to skip')); } }
  clear() { this.unmount(); }
}
export const ui = new Ui();
