// Plays the whole game in Chrome with real taps, sped up: every fight, person, shrine and door, a raid, the ending, and the start of the second climb.
// The story is cut into stages that run side by side; each starts from the save the one before it must leave.
import assert from 'node:assert/strict';
import { MAPS } from '../content/maps/index.ts';
import { TALK } from '../content/story.ts';
import { holds } from '../src/core/rules.ts';
import { campaign } from '../src/core/solver.ts';
import { finish, idle, inMap, js, kept, open, push, read, resume, shot, speed, tap, when } from './driver.ts';

const FAST = 8;
/** What is worth doing on each map now: people with news, cold shrines, fights that can be won. The last fight waits until nothing else is left. */
const TODO = (goals: string[]) => `(async () => {
  const { reachable, judge, holds, fights } = await import('/src/core/rules.ts'), { MAPS } = await import('/content/maps/index.ts'), { talkFor } = await import('/content/story.ts');
  const out = [], goals = new Set(${JSON.stringify(goals)});
  for (const id of Object.keys(MAPS)) {
    if (!G.save.seen.includes(id)) continue;
    const m = G.map(id), here = id === G.save.map, st = { ...G.state, pos: here ? G.state.pos : m.start };
    for (const e of reachable(m, st)) {
      const d = Math.hypot(e.x - st.pos.x, e.y - st.pos.y) + (here ? 0 : 1000);
      if (e.type === 'npc') { const t = talkFor(e.id, (c) => holds(c, st.gone)); if (t?.set && goals.has(t.set) && !st.gone.has(t.set)) out.push({ map: id, id: e.id, d: d - 500, k: 'npc' }); }
      else if (e.type === 'shrine') { if (goals.has(e.id) && holds(e.needs, st.gone) && !st.gone.has(e.id)) out.push({ map: id, id: e.id, d, k: 'shrine' }); }
      else if (e.type === 'door') { if (!G.save.seen.includes(e.to) && holds(e.needs, st.gone)) out.push({ map: id, id: e.id, to: e.to, d: d + 500, k: 'door' }); }
      else if (fights(e) && goals.has(e.id) && judge(st.power, e, st.gone) !== 'lose') out.push({ map: id, id: e.id, d: e.id === 'myra' ? 1e6 : e.times ? d + 3000 : d, k: 'fight' });
    }
  }
  return out.sort((a, b) => a.d - b.d)[0] ?? null;
})()`;
const { deeds } = campaign(MAPS, 'gate', (n, g) => TALK[n]?.find((t) => holds(t.when, g))?.set), STAGES = 7;
// Myra ends the game, so she is always the last deed
deeds.push(...deeds.splice(deeds.findIndex((d) => d.id === 'myra')).sort((a, b) => Number(a.id === 'myra') - Number(b.id === 'myra')));
async function stage(i: number) {
  const size = Math.ceil(deeds.length / STAGES), from = i * size, mine = deeds.slice(from, from + size), before = deeds.slice(0, from), goals = [...new Set(mine.map((d) => d.id))];
  const seen = [...new Set(['gate', ...before.map((d) => d.map)])], map = before.at(-1)?.map ?? 'gate';
  const p = await open('', kept({ map, power: before.at(-1)?.power ?? 3, gone: [...before.map((d) => d.id), ...(seen.includes('world') ? ['in-world'] : [])], seen }));
  await resume(p); await inMap(p, map); await speed(p, FAST);
  let last = '', same = 0, taps = 0;
  for (;;) {
    await idle(p);
    const t = (await p.evaluate(TODO(goals))) as { map: string; id: string; to?: string; k: string } | null;
    const missing = await js<string[]>(p, `${JSON.stringify(goals)}.filter((g) => !G.state.gone.has(g))`);
    if (!missing.length) break;
    if (!t) throw new Error(`nothing left to do at ${await js(p, 'G.state.power')}, missing ${missing}`);
    same = last === t.id ? same + 1 : 0; last = t.id;
    if (same > 6) throw new Error(`stuck on ${t.map}/${t.id}`);
    if (t.map !== (await js(p, 'G.save.map'))) { await js(p, `(hud.travel('${t.map}'), 0)`); await when(p, 's.leaving', 3000); await inMap(p, t.map); await speed(p, FAST); continue; }
    await tap(p, t.id); taps++;
    if (t.k === 'door') { await when(p, `G.save.map === '${t.to}'`); await inMap(p, t.to!); await speed(p, FAST); }
    if (t.k === 'npc') { await when(p, 's.modal'); await read(p); }
    if (t.id === 'myra') { await when(p, '!s.busy || s.modal', 20000); if (await js<boolean>(p, `G.state.gone.has('myra')`)) { await ending(p); break; } }
  }
  console.log(`stage ${i + 1}: ${taps} taps, power ${await js(p, 'G.state.power')}, favour ${await js(p, 'Math.round(G.save.favor)')}, wearing ${await js(p, "Object.values(G.save.outfit).join(' ')")}`);
  await p.context().close();
}
async function ending(p: Awaited<ReturnType<typeof open>>) {
  await when(p, 'hud.talking'); await read(p);
  await when(p, 'hud.panel'); await p.waitForTimeout(300); await shot(p, 'choice');
  await push(p, 'Mercy');
  await when(p, 'hud.talking'); await read(p);
  await when(p, 's.leaving && hud.panel'); await p.waitForTimeout(400); await shot(p, 'ascend');
  console.log('quests still open:', (await js<string[]>(p, 'G.quests().filter((q) => q.step).map((q) => q.quest.id)')).join(', ') || 'none');
  await push(p, 'Choose');
  await when(p, `game.scene.isActive('meadow')`); assert.equal(await js(p, 'G.save.ascended'), 1); assert.equal(await js(p, 'G.save.perks.length'), 1);
  await p.waitForTimeout(500); await p.mouse.click(400, 400); await inMap(p, 'gate'); await idle(p);
  const [power, foe] = await js<number[]>(p, `[G.state.power, G.map('gate').entities.find((e) => e.id === 'bones2').value]`);
  assert.ok(power > foe, `second climb starts at ${power} against ${foe}`);
  await speed(p, FAST); await tap(p, 'bones2'); await idle(p); await shot(p, 'climb2'); assert.ok((await js<number>(p, 'G.state.power')) > power);
}
await finish({
  ...Object.fromEntries(Array.from({ length: STAGES }, (_, i) => [`stage${i + 1}`, () => stage(i)])),
  async raid() {
    const p = await open('', kept({ map: 'world', pos: { x: 5.5, y: 17.5 }, power: 2500, gone: ['reaper300', 'gatekeeper', 'in-world', 'met-oracle'], seen: ['gate', 'world'] }));
    await resume(p); await inMap(p, 'world'); await idle(p); await tap(p, 'raid-gate'); await when(p, 's.modal'); await p.waitForTimeout(300); await push(p, 'Enter');
    await inMap(p, 'raid-ash'); await speed(p, FAST);
    for (;;) {
      await idle(p);
      const id = await p.evaluate(`(async () => { const { reachable, judge, fights } = await import('/src/core/rules.ts'), st = G.run.state; return reachable(G.run.map, st).filter((e) => fights(e) && judge(st.power, e, st.gone) !== 'lose').sort((a, b) => (a.final ? 1e6 : a.times ? 1e5 : a.value) - (b.final ? 1e6 : b.times ? 1e5 : b.value))[0]?.id; })()`) as string;
      assert.ok(id, 'raid got stuck');
      await tap(p, id);
      if (await js<boolean>(p, `G.run.map.entities.find((e) => e.id === '${id}').final === true`)) { await when(p, '!s.busy || s.leaving', 20000); if (await js<boolean>(p, 's.leaving')) break; }
    }
    await when(p, 'hud.panel'); await p.waitForTimeout(1100); await shot(p, 'raid-end');
    assert.equal(await js(p, 'G.state.power'), 2500, 'story power is untouched by a raid'); assert.ok(await js(p, 'G.save.raids.ash[0] > 0 && G.save.owned.length === 1 && G.save.favor > 0'));
    await push(p, 'Back to the Vale'); await inMap(p, 'world'); await idle(p); await p.waitForTimeout(600);
    assert.ok(await js(p, `G.state.gone.has('raid-won')`));
  },
  async saves() {
    // Leaving the title without playing must not count as a game: the next visit still starts with the opening
    const f = await open(''); const title = () => f.waitForFunction(() => (window as any).game?.scene.isActive('title')); await title(); await f.reload(); await title(); await push(f, 'New game'); await when(f, `game.scene.isActive('meadow')`);
    const p = await open('?dungeon'); await inMap(p, 'gate'); await speed(p, FAST); await idle(p); await tap(p, 'bones2'); await idle(p);
    const before = await js<number>(p, 'G.state.power'), code = await js<string>(p, 'G.code()');
    await p.goto(p.url().replace('?dungeon', '')); await resume(p); await inMap(p, 'gate'); await idle(p);
    assert.equal(await js(p, 'G.state.power'), before); assert.ok(await js(p, `!s.views.has('bones2')`), 'beaten foes stay beaten after a reload');
    assert.equal(await js(p, `G.load('nonsense')`), false); assert.equal(await js(p, 'G.state.power'), before, 'a bad code changes nothing');
    await js(p, `(G.restart(), 0)`); assert.equal(await js(p, 'G.state.power'), 3); assert.equal(await js(p, `G.load('${code}')`), true); assert.equal(await js(p, 'G.state.power'), before);
    // A save that cannot be read is kept aside
    await p.evaluate(() => { (window as any).G.commit = () => {}; localStorage.setItem('isometric-hero', '{broken'); });
    await p.reload(); await p.waitForFunction(() => (window as any).game?.scene.isActive('title')); assert.equal(await p.evaluate(() => localStorage.getItem('isometric-hero-damaged')), '{broken');
    // An away visit pays shrine offerings
    const q = await open('', kept({ map: 'world', gone: ['reaper300', 'in-world', 'sh-home'], seen: ['gate', 'world'], power: 700, at: Date.now() - 3.6e6 })); await resume(q); await inMap(q, 'world'); assert.ok((await js<number>(q, 'G.save.favor')) > 100);
    // Gear bar clicks change one piece and never walk the hero
    await idle(q); await js(q, `(s.receive(['hoplite-chest', 'phoenix-chest', 'shade-chest']), 0)`); await q.waitForTimeout(300);
    const at = await js<string>(q, 's.hero.x + "," + s.hero.y'), worn = new Set<string>();
    for (let i = 0; i < 3; i++) { await q.locator('.slot.body').click(); await q.waitForTimeout(200); worn.add(await js<string>(q, 'G.save.outfit.body')); }
    assert.equal(worn.size, 3); assert.equal(await js(q, 's.hero.x + "," + s.hero.y'), at);
  },
  /** Renders every tune and effect to memory: none may be silent, clipped or broken. */
  async sound() {
    const p = await open('?dungeon');
    const r = await p.evaluate(`(async () => {
      const { Audio } = await import('/src/audio.ts'), out = {};
      const run = async (name, secs, play) => { const c = new OfflineAudioContext(2, 44100 * secs, 44100), a = new Audio(); a.wire(c); play(a); const d = (await c.startRendering()).getChannelData(0); let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; } out[name] = [peak, Math.sqrt(sum / d.length)]; };
      for (const t of ['meadow', 'world', 'marble', 'gothic', 'jade', 'ash']) await run(t, 12, (a) => { a.play(t); a.schedule(12); });
      for (const f of ['tap', 'step', 'swing', 'hit', 'bones', 'gain', 'chest', 'gate', 'lose', 'roar', 'strain', 'blast', 'portal', 'shrine', 'fanfare', 'buy', 'no', 'talk']) await run(f, 2, (a) => a[f]());
      return out;
    })()`) as Record<string, [number, number]>;
    console.log(Object.entries(r).map(([k, [a, b]]) => `${k} ${a.toFixed(2)}/${b.toFixed(3)}`).join('  '));
    for (const [k, [peak, rms]] of Object.entries(r)) { assert.ok(peak > 0.02 && peak <= 1.05 && Number.isFinite(rms), `${k} peaks at ${peak}`); }
  },
  /** Frame times in the largest map at normal speed while walking. */
  /** Taps while walking: a new place takes over at once, also when the hero was on the way to a fight. */
  async walks() {
    const foe = MAPS.keep.entities.filter((e) => e.type === 'enemy' && e.y > 20).sort((a, b) => b.x - a.x)[0];
    const p = await open('', kept({ map: 'keep', pos: { x: 10.5, y: 21.5 }, power: 1e9, gone: ['reaper300', 'in-world', 'met-oracle', ...MAPS.keep.entities.filter((e) => e !== foe && (e.type === 'enemy' || e.type === 'item')).map((e) => e.id)], seen: ['gate', 'world', 'keep'] }));
    await resume(p); await inMap(p, 'keep'); await idle(p); await p.waitForTimeout(900);
    const go = async (x: number, y: number) => { const c = await js<{ x: number; y: number }>(p, `(() => { const w = s.cameras.main.worldView, k = s.scale.displaySize.width / w.width; return { x: ((${x} - ${y}) * 64 - w.x) * k, y: ((${x} + ${y}) * 32 - w.y) * k }; })()`); await p.mouse.click(c.x, c.y); };
    const pos = () => js<{ x: number; y: number }>(p, '({ ...G.state.pos })');
    await go(17.4, 22); await p.waitForTimeout(150);
    // The motes hang in the world: while the camera moves they hardly do, and the view never runs out of them
    const air = () => js<{ cam: number; seen: number; at: number[] }>(p, `(() => { const c = s.cameras.main, v = c.worldView, at = []; let seen = 0; window.ids ??= new Map(); s.motes.forEachAlive((q) => { if (!ids.has(q)) ids.set(q, ids.size); at[ids.get(q)] = q.x; if (v.contains(q.x, q.y)) seen++; }, s); return { cam: c.scrollX, seen, at }; })()`);
    const u = await air(); await p.waitForTimeout(350); const v = await air(), moved = u.at.flatMap((x, i) => (x != null && v.at[i] != null ? [Math.abs(v.at[i] - x)] : [])).sort((a, b) => a - b), cam = Math.abs(v.cam - u.cam);
    console.log(`camera moved ${cam.toFixed(0)}, motes ${moved[moved.length >> 1].toFixed(0)}, in view ${u.seen} then ${v.seen}`);
    assert.ok(cam > 25 && moved[moved.length >> 1] < cam / 3, 'motes move with the camera'); assert.ok(v.seen > 8, 'the air ran empty'); await go(11.5, 22.5);
    const t = Date.now(); await idle(p); const a = await pos();
    assert.ok(Math.hypot(a.x - 11.5, a.y - 22.5) < 0.1, `ended at ${JSON.stringify(a)}`); assert.ok(Date.now() - t < 2500, 'finished the old walk first');
    await js(p, `(s.tap(s.views.get('${foe.id}')), 0)`); await p.waitForTimeout(450); await go(12.5, 21); await idle(p); const b = await pos();
    assert.ok(Math.hypot(b.x - 12.5, b.y - 21) < 0.1, `ended at ${JSON.stringify(b)}`); assert.equal(await js(p, `G.state.gone.has('${foe.id}')`), false, 'fought although called away');
    await js(p, `(s.tap(s.views.get('${foe.id}')), 0)`); await p.waitForTimeout(200); await js(p, `(s.tap(s.views.get('${foe.id}')), 0)`); await idle(p); assert.equal(await js(p, `G.state.gone.has('${foe.id}')`), true, 'a double tap lost the fight');
    await p.context().close();
  },
  async frames() {
    const p = await open('', kept({ map: 'world', power: 5e6, gone: ['reaper300', 'in-world'], seen: ['gate', 'world'] })); await resume(p); await inMap(p, 'world'); await idle(p);
    await p.evaluate(`(() => { window.f = []; let t = performance.now(); const k = (n) => { f.push(n - t); t = n; requestAnimationFrame(k); }; requestAnimationFrame(k); })()`);
    for (const id of ['h1', 'raid-gate', 'miller']) if (await js<boolean>(p, `s.views.has('${id}')`)) { await tap(p, id); await p.waitForTimeout(2500); if (await js<boolean>(p, 's.modal')) { await p.keyboard.press('Escape'); await read(p); } }
    const f = (await p.evaluate('f.slice(10).sort((a, b) => a - b)')) as number[]; console.log(`${f.length} frames, median ${f[f.length >> 1].toFixed(1)} ms, 99th ${f[Math.floor(f.length * 0.99)].toFixed(1)} ms`);
  },
}, 5);
