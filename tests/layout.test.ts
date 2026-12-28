import { describe, expect, it } from 'vitest';
import { MAPS } from '../content/maps/index.ts';
import { RAIDS, makeRaid } from '../content/maps/raids.ts';
import { sizeFor } from '../src/view.ts';
import { clashes } from '../tools/crowd.ts';

describe('layout', () => {
  it('no number lies over somebody else on any map', () => { for (const m of Object.values(MAPS)) expect([m.id, clashes(m)]).toEqual([m.id, []]); });
  it('nor in any raid', () => { for (const r of RAIDS) for (let seed = 1; seed < 40; seed++) expect(clashes(makeRaid(r.id, seed, 1, []).map)).toEqual([]); });
  it('the world view has the shape of the window and keeps figures large on small ones', () => {
    for (const [w, h] of [[320, 568], [390, 844], [844, 390], [667, 375], [820, 1180], [1366, 768], [1920, 1080], [2560, 1080]]) {
      const v = sizeFor(w, h);
      expect(Math.abs(v.width / v.height - w / h)).toBeLessThan(0.01);
      expect(Math.min(v.width, v.height)).toBeGreaterThanOrEqual(700);
      expect(Math.min(v.width, v.height)).toBeLessThanOrEqual(1080);
      if (Math.min(w, h) < 500) expect(v.width / w).toBeLessThanOrEqual(2.51); // a 120 unit figure is at least 48 px wide
    }
  });
});
