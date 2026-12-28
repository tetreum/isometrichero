// Opens a published copy of the game, starts it and reports missing files and errors: node tools/live.ts <address>
import { chromium } from 'playwright-core';
const url = process.argv[2], bad: string[] = []; let files = 0;
const b = await chromium.launch({ channel: 'chrome' });
for (const [name, o] of [['desktop', { viewport: { width: 1280, height: 720 } }], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]] as const) {
  const p = await (await b.newContext(o)).newPage();
  p.on('response', r => { files++; if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  p.on('requestfailed', r => bad.push(`failed ${r.url()}`)); p.on('pageerror', e => bad.push(String(e))); p.on('console', m => m.type() === 'error' && bad.push(m.text()));
  const t = Date.now(); await p.goto(url); const go = p.locator('#ui button').first(); await go.waitFor({ timeout: 40000 });
  console.log(`${name}: title after ${((Date.now() - t) / 1000).toFixed(1)} s, buttons:`, await p.locator('#ui button').allInnerTexts());
  await go.click(); await p.waitForTimeout(6000); await p.screenshot({ path: `shots/live-${name}.png` });
}
await b.close(); console.log(`${files} files loaded, problems:`, bad.length ? bad : 'none'); process.exit(bad.length ? 1 : 0);
