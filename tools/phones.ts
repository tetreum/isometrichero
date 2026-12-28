// Phones and tablets: node tools/phones.ts [screen names]. Plays with touch and measures every window on each screen.
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { MAPS } from '../content/maps/index.ts';
import { finish, idle, inMap, js, kept, open, press, push, read, shot, speed, tap, when } from './driver.ts';

const SCREENS: Record<string, [number, number, number]> = { small: [320, 568, 2], tall: [390, 844, 3], wide: [844, 390, 3], low: [667, 375, 2], tablet: [820, 1180, 2], tabletwide: [1180, 820, 2] };
const save = kept({ map: 'world', pos: { x: 5.5, y: 17.5 }, power: 2500, favor: 4200, gone: ['reaper300', 'gatekeeper', 'in-world', 'met-oracle', 'prisoner', 'sh-home', 'mill-asked', 'm1', 'cargo-asked'], owned: ['hoplite-helm', 'phoenix-chest', 'hoplite-chest', 'steel-sword'], outfit: { head: 'hoplite-helm', body: 'phoenix-chest', weapon: 'steel-sword' }, bless: { might: 2 }, seen: Object.keys(MAPS), raids: { ash: [2] } });

/** Everything pressable is at least 44 px (40 across), inside the screen or its scroll area, and not under something else; no text is cut off. */
const faults: string[] = [];
async function check(p: Page, where: string) {
  const bad = await p.evaluate(() => {
    const out: string[] = [], W = innerWidth, H = innerHeight, top = document.querySelector('.veil, .talk') ?? document.querySelector('#ui')!;
    if (document.documentElement.scrollWidth > W || document.documentElement.scrollHeight > H) out.push('the page scrolls');
    for (const b of top.querySelectorAll('button, input')) {
      if (!(b as HTMLElement).offsetParent) continue;
      b.scrollIntoView({ block: 'nearest' });
      const r = b.getBoundingClientRect(), name = b.getAttribute('aria-label') ?? b.textContent;
      if (r.height < 43.5 || r.width < 40) out.push(`${name}: ${r.width.toFixed()}x${r.height.toFixed()}`);
      if (r.left < -0.5 || r.top < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) out.push(`${name} is outside: ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!hit || !b.contains(hit)) out.push(`${name} is covered by ${hit?.className}`);
    }
    for (const e of top.querySelectorAll('button, b, span, p, h1, h2, small')) {
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      if (r.left < -1 || r.right > W + 1) out.push(`text outside: ${e.textContent!.slice(0, 30)}`);
      if (e.textContent && !e.classList.contains('slot') && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.push(`text cut: ${e.textContent!.slice(0, 30)}`);
      if (parseFloat(getComputedStyle(e).fontSize) < 11) out.push(`tiny text: ${e.textContent!.slice(0, 30)}`);
    }
    for (const b of top.querySelectorAll('.body')) { if (b.clientHeight < 90 && b.scrollHeight > b.clientHeight + 2) out.push(`window body only ${b.clientHeight} high`); b.scrollTop = 0; }
    return out;
  });
  faults.push(...bad.map((b) => `${where}: ${b}`));
}
const run = async (name: string, [width, height, deviceScaleFactor]: [number, number, number]) => {
  const p = await open('', save, { viewport: { width, height }, deviceScaleFactor, hasTouch: true, isMobile: true });
  const look = async (n: string) => { await p.waitForTimeout(250); await check(p, `${name} ${n}`); await shot(p, `phone-${name}-${n}`); };
  await p.getByRole('button', { name: 'Continue' }).waitFor({ timeout: 25000 }); await p.waitForTimeout(500); await look('title');
  await push(p, 'New game'); await look('startover'); await push(p, 'Keep my game'); await push(p, 'Continue');
  await inMap(p, 'world'); await idle(p); await p.waitForTimeout(600); await look('world');
  const box = await js<number[]>(p, '[s.scale.displaySize.width, s.scale.displaySize.height]');
  assert.ok(Math.abs(box[0] - width) < 2 && Math.abs(box[1] - height) < 2, `the picture fills the screen: ${box}`);
  for (const n of ['Journal', 'Blessings', 'Map', 'Settings']) { await push(p, n); await look(n.toLowerCase()); await push(p, 'Close'); await when(p, '!hud.panel'); }
  // The changed piece shows and the hero stays
  const at = await js<string>(p, 's.hero.x + "," + s.hero.y'); if (await p.locator('.bag').isVisible()) await push(p, 'Gear'); await p.locator('.slot.body').tap(); if (await p.locator('.bag').isVisible()) await push(p, 'Gear'); assert.equal(await js(p, 'G.save.outfit.body'), 'hoplite-chest'); assert.equal(await js(p, 's.hero.x + "," + s.hero.y'), at);
  // A drag looks around and does not walk; a tap on the ground walks and brings the view back
  const cdp = await p.context().newCDPSession(p), touch = (type: string, x?: number, y?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: y! }] } as never);
  const cam = () => js<number>(p, 's.cameras.main.scrollX'), x0 = await cam(), mx = width / 2, my = height * 0.62;
  await touch('touchStart', mx, my); for (let i = 1; i <= 8; i++) { await touch('touchMove', mx - i * width * 0.04, my); await p.waitForTimeout(16); } await p.waitForTimeout(300); await touch('touchEnd'); await p.waitForTimeout(200);
  assert.ok((await cam()) > x0 + 60, `a drag moves the view: ${x0} to ${await cam()}`); assert.equal(await js(p, 's.hero.x + "," + s.hero.y'), at, 'a drag does not walk');
  const spot = await js<{ x: number; y: number }>(p, `(() => { const w = s.cameras.main.worldView, k = s.scale.displaySize.width / w.width; return { x: (s.hero.x + 64 - w.x) * k, y: (s.hero.y + 32 - w.y) * k }; })()`);
  await press(p, spot.x, spot.y); await p.waitForTimeout(400); await idle(p); assert.notEqual(await js(p, 's.hero.x + "," + s.hero.y'), at, 'a tap walks');
  // Talk and the hall of raids, by touching the world
  await js(p, `(G.state.gone.delete('met-oracle'), 0)`); await tap(p, 'oracle'); await when(p, 'hud.talking'); await p.waitForTimeout(1300); await look('talk'); await read(p); await idle(p);
  await tap(p, 'raid-gate'); await when(p, 'hud.panel'); await look('raids'); await push(p, 'Enter'); await inMap(p, 'raid-ash'); await idle(p); await p.waitForTimeout(700); await look('raid');
  // Turning the phone keeps the picture full and the hero in view
  await p.setViewportSize({ width: height, height: width }); await p.waitForTimeout(700); await look('turned');
  const [sw, hx, hy] = await js<number[]>(p, '(() => { const w = s.cameras.main.worldView; return [s.scale.displaySize.width, (s.hero.x - w.x) / w.width, (s.hero.y - w.y) / w.height]; })()');
  assert.ok(Math.abs(sw - height) < 2 && hx > 0.05 && hx < 0.95 && hy > 0.1 && hy < 0.95, `after turning: ${[sw, hx, hy]}`);
  await p.setViewportSize({ width, height }); await p.waitForTimeout(500);
  await js(p, `(hud.raidEnd({ stars: 2, favor: 120, power: 5000, goals: [100, 3000, 9000], prize: 'steel-sword', text: 'The Ashen Hall, tier 1' }), 0)`); await p.waitForTimeout(900); await look('raidend');
  await js(p, `(hud.panel.remove(), hud.panel = null, hud.ascend('mercy'), 0)`); await look('ascend');
  await js(p, `(hud.panel.remove(), hud.panel = null, hud.choose(() => {}), 0)`); await look('choice');
  await js(p, `(hud.panel.remove(), hud.panel = null, 0)`);
  const mb = await js<number>(p, `Math.round(s.textures.getTextureKeys().reduce((n, k) => n + s.textures.get(k).source.reduce((m, t) => m + t.width * t.height * 4, 0), 0) / 1e6)`);
  console.log(`${name}: ${mb} MB of textures`);
  await p.context().close();
  assert.deepEqual(faults.filter((f) => f.startsWith(`${name} `)), []);
};
await finish({
  ...Object.fromEntries(Object.entries(SCREENS).map(([n, s]) => [n, () => run(n, s)])),
  /** The opening and the first fights on an upright phone. */
  async opening() {
    const p = await open('?new', undefined, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); await when(p, `game.scene.isActive('meadow')`, 20000);
    for (const [ms, n] of [[1500, 'm1'], [2300, 'm2'], [2100, 'm3'], [1500, 'm4']] as const) { await p.waitForTimeout(ms); await shot(p, `phone-open-${n}`); }
    await inMap(p, 'gate'); await p.waitForTimeout(900); await shot(p, 'phone-open-goal'); await idle(p); await p.waitForTimeout(700); await shot(p, 'phone-open-start');
    await speed(p, 4); for (const id of ['bones2', 'brute10', 'bones3', 'sword']) { await tap(p, id); await idle(p); } await speed(p, 1); await p.waitForTimeout(700); await shot(p, 'phone-open-sword'); assert.ok((await js<number>(p, 'G.state.power')) >= 5);
  },
}, 4);
