// Screenshots: node tools/shots.ts [opening|moments|world|keep|drowned|throne|raids|panels]
import { campaign } from '../src/core/solver.ts';
import { MAPS } from '../content/maps/index.ts';
import { TALK } from '../content/story.ts';
import { holds } from '../src/core/rules.ts';
import { finish, idle, inMap, js, kept, open, push, read, resume, shot, tap, when } from './driver.ts';

const GEAR_MID = ['hoplite-helm', 'hoplite-chest'];
const flags = [...campaign(MAPS, 'gate', (n, g) => TALK[n]?.find((t) => holds(t.when, g))?.set).gone];
const opened = ['reaper300', 'gatekeeper', 'in-world', 'met-oracle', 'prisoner'];
/** Opens a map with everything visible, then photographs the given places. */
async function tour(map: string, places: Record<string, [number, number]>, o: object = {}) {
  const p = await open('', kept({ map, power: 2500, gone: opened, seen: Object.keys(MAPS), ...o }));
  await resume(p); await inMap(p, map); await idle(p);
  for (const [n, [x, y]] of Object.entries(places)) {
    await js(p, `(() => { const c = s.cameras.main, ix = (${x} - ${y}) * 64, iy = (${x} + ${y}) * 32; c.stopFollow(); c.centerOn(ix, iy - 60); return 0; })()`);
    await p.waitForTimeout(500); await shot(p, `${map}-${n}`);
  }
  await p.context().close();
}
await finish({
  async opening() {
    const p = await open('?new'); await when(p, `game.scene.isActive('meadow')`, 20000);
    for (const [ms, n] of [[1500, 'm1-laugh'], [2100, 'm2-leaves'], [2300, 'm3-rises'], [1500, 'm4-chases']] as const) { await p.waitForTimeout(ms); await shot(p, n); }
    await inMap(p, 'gate'); await p.waitForTimeout(900); await shot(p, 'm5-she-waits');
  },
  async moments() {
    const p = await open('?dungeon'); await inMap(p, 'gate');
    await p.waitForTimeout(900); await shot(p, '01-goal'); await p.waitForTimeout(2300); await shot(p, '01b-skull');
    await idle(p); await p.waitForTimeout(700); await shot(p, '02-start');
    await tap(p, 'bones2'); await p.waitForTimeout(1500); await shot(p, '03-fight'); await idle(p); await shot(p, '04-power5');
    await tap(p, 'brute10'); await when(p, `s.hero.body2.anims.currentAnim?.key?.startsWith('hero-hurt')`); await p.waitForTimeout(90); await shot(p, '05-smashed'); await idle(p);
    await tap(p, 'bones3'); await p.waitForTimeout(2700); await shot(p, '06-gate'); await idle(p);
    await tap(p, 'sword'); await when(p, 's.cameras.main.zoom > 1.07'); await shot(p, '07-pull'); await when(p, 's.st.power >= 20'); await p.waitForTimeout(200); await shot(p, '08-blast');
    await idle(p); await p.waitForTimeout(500); await shot(p, '09-power20');
  },
  world: () => tour('world', { home: [6, 18], mill: [18, 5], quarry: [24, 21], cliff: [33, 6], coast: [47, 9], beach: [50, 20], crown: [50, -5], pier: [66, 13] }),
  keep: () => tour('keep', Object.fromEntries(MAPS.keep.floors.filter((f) => f.w * f.h >= 24).map((f, i) => [`${i}`, [f.x + f.w / 2, f.y + f.h / 2]]))),
  drowned: () => tour('drowned', Object.fromEntries(MAPS.drowned.floors.filter((f) => f.w * f.h >= 24).map((f, i) => [`${i}`, [f.x + f.w / 2, f.y + f.h / 2]]))),
  throne: () => tour('throne', Object.fromEntries(MAPS.throne.floors.filter((f) => f.w * f.h >= 24).map((f, i) => [`${i}`, [f.x + f.w / 2, f.y + f.h / 2]]))),
  async raids() {
    const p = await open('', kept({ map: 'world', power: 2500, gone: [...flags], seen: Object.keys(MAPS), raids: { ash: [2] } }));
    await resume(p); await inMap(p, 'world'); await idle(p);
    await js(p, `(hud.open('raids'), 0)`); await p.waitForTimeout(400); await shot(p, 'panel-raids');
    for (const id of ['ash', 'bone', 'tide']) {
      await js(p, `(s.leaving = false, hud.panel && hud.shut(), s.enterRaid('${id}', 1, ${id === 'tide' ? "['veil', 'glass']" : '[]'}), 0)`);
      await inMap(p, `raid-${id}`); await idle(p); await p.waitForTimeout(700); await shot(p, `raid-${id}`);
      await js(p, `(() => { const c = s.cameras.main, f = G.run.map.floors.at(-1); c.stopFollow(); c.centerOn((f.x + f.w / 2 - f.y - f.h / 2) * 64, (f.x + f.w / 2 + f.y + f.h / 2) * 32 - 60); return 0; })()`);
      await p.waitForTimeout(400); await shot(p, `raid-${id}-end`);
    }
  },
  async panels() {
    const p = await open('', kept({ map: 'world', pos: { x: 5.5, y: 17.5 }, power: 2500, favor: 420, at: Date.now() - 3.6e6 * 3, gone: [...opened, 'sh-home', 'mill-asked', 'm1', 'cargo-asked'], owned: [...GEAR_MID, 'steel-sword'], bless: { might: 2 }, seen: ['gate', 'world'] }));
    await p.waitForFunction(() => (window as any).game?.scene.isActive('title'), null, { timeout: 20000 }); await p.waitForTimeout(700); await shot(p, 'title');
    await resume(p); await inMap(p, 'world'); await idle(p); await p.waitForTimeout(900); await shot(p, 'away');
    for (const n of ['Journal', 'Blessings', 'Map', 'Settings']) { await push(p, n); await p.waitForTimeout(400); await shot(p, `panel-${n.toLowerCase()}`); await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
    await js(p, `(G.state.gone.delete('met-oracle'), 0)`); await tap(p, 'oracle'); await when(p, 's.modal'); await p.waitForTimeout(1600); await shot(p, 'talk'); await read(p);
    await js(p, `(hud.raidEnd({ stars: 2, favor: 120, power: 5000, goals: [100, 3000, 9000], prize: 'steel-sword', text: 'The Ashen Hall, tier 1' }), 0)`); await p.waitForTimeout(1200); await shot(p, 'raid-end');
    await js(p, `(hud.panel.remove(), hud.panel = null, hud.ascend('mercy'), 0)`); await p.waitForTimeout(500); await shot(p, 'ascend');
  },
});
