// Starts the game in Chrome for the test and screenshot scripts, and presses things the way a player would.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import type { Browser, BrowserContextOptions, Page } from 'playwright-core';
import { createServer } from 'vite';

mkdirSync('shots', { recursive: true });
const server = await createServer({ server: { port: 5199, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
export const url = server.resolvedUrls!.local[0];
export const errors: string[] = [];
let browser: Browser | null = null;

export async function open(query = '', store?: string, screen: BrowserContextOptions = { viewport: { width: 1920, height: 1080 } }): Promise<Page> {
  browser ??= await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const p = await (await browser.newContext(screen)).newPage(); // a context each: separate saves
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(`${e.message}\n${e.stack?.split('\n').slice(1, 4).join('\n')}`));
  if (store) await p.addInitScript((s) => { if (!sessionStorage.getItem('put')) { localStorage.setItem('isometric-hero', s); sessionStorage.setItem('put', '1'); } }, store);
  await p.goto(url + query);
  return p;
}
export const js = <T>(p: Page, code: string) => p.evaluate(`(() => { const s = game.scene.getScene('realm'), hud = ui; return ${code}; })()`) as Promise<T>;
export const when = (p: Page, test: string, timeout = 15000) => p.waitForFunction(`(() => { const s = game.scene.getScene('realm'), hud = ui; return ${test}; })()`, null, { timeout, polling: 'raf' });
export const inMap = (p: Page, id: string) => when(p, `game.scene.isActive('realm') && s.hero?.active && !s.leaving && (G.run ? G.run.map.id : G.save.map) === '${id}' && ui.hudEl`, 25000);
export const idle = (p: Page) => when(p, `game.scene.isActive('realm') && !s.busy && !s.touring && !s.leaving`, 30000);
export const speed = (p: Page, n: number) => js(p, `(s.time.timeScale = s.tweens.timeScale = s.anims.globalTimeScale = ${n}, 0)`);
export const shot = (p: Page, n: string) => p.screenshot({ path: `shots/${n}.png` });
const touch = (p: Page) => p.evaluate(() => navigator.maxTouchPoints > 0);
export const press = async (p: Page, x: number, y: number) => ((await touch(p)) ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
/** Presses the button with this name. */
export async function push(p: Page, name: string, nth = 0) { const b = p.getByRole('button', { name, exact: true }).nth(nth); if (await touch(p)) await b.tap(); else await b.click(); }
/** Clicks an entity where it is on screen once the camera rests; far ones are reached through the scene. */
export async function tap(p: Page, id: string) {
  await when(p, `(() => { const c = s.cameras.main, d = Math.hypot(c.scrollX - (window.lx ?? 1e9), c.scrollY - (window.ly ?? 1e9)); window.lx = c.scrollX; window.ly = c.scrollY; return d < 0.5; })()`, 8000);
  const c = await js<{ x: number; y: number }>(p, `(() => { const z = s.views.get('${id}').zone, w = s.cameras.main.worldView, k = s.scale.displaySize.width / w.width; return { x: (z.x - w.x) * k, y: (z.y - w.y) * k }; })()`);
  // On screen means nothing of the interface lies over it
  const seen = await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', c);
  if (seen) await press(p, c.x, c.y); else await js(p, `(s.tap(s.views.get('${id}')), 0)`);
  await when(p, `s.busy || s.modal || s.leaving || G.play.gone.has('${id}')`, 3000);
  return seen;
}
/** Reads a dialogue to its end. */
export async function read(p: Page) { while (await js<boolean>(p, 'hud.talking')) { await p.evaluate(() => (document.querySelector('.talk') as HTMLElement | null)?.click()); await p.waitForTimeout(40); } }
/** A save as the browser would hold it, for starting anywhere. */
export const kept = (o: object) => JSON.stringify({ v: 1, power: 3, map: 'gate', pos: null, gone: [], owned: [], outfit: {}, favor: 0, bless: {}, perks: [], ascended: 0, ending: null, raids: {}, seen: [], at: Date.now(), volume: { music: 0.6, sound: 0.8 }, played: 0, ...o });
export async function resume(p: Page) { await p.waitForFunction(() => (window as any).game?.scene.isActive('title'), null, { timeout: 20000 }); await push(p, 'Continue'); }
export async function finish(runs: Record<string, () => Promise<void>>, atOnce = 3) {
  const only = process.argv.slice(2), todo = Object.entries(runs).filter(([k]) => !only.length || only.includes(k));
  await Promise.all(Array.from({ length: atOnce }, async () => {
    for (let r = todo.shift(); r; r = todo.shift()) { const t = Date.now(); try { await r[1](); console.log(`ok ${r[0]} (${((Date.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { console.log(`FAILED ${r[0]}`, String((e as Error).stack).split('\n').slice(0, 6).join('\n')); process.exitCode = 1; } }
  }));
  console.log('browser errors:', errors.length ? [...new Set(errors)].slice(0, 6).join('\n') : 'none');
  if (errors.length) process.exitCode = 1;
  await browser?.close(); await server.close(); process.exit();
}
