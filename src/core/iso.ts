import type { Floor, Stairs } from './types.ts';
/** Grid cell (x right-down, y left-down) to world pixels. */
export const TW = 64, TH = 32;
export const iso = (x: number, y: number, z = 0) => ({ x: (x - y) * TW, y: (x + y) * TH - z });
/** Draw order of something standing here. */
export const depthOf = (x: number, y: number) => (x + y) * 10;
export interface Rect { x: number; y: number; w: number; h: number }
export const TILE = 1024;
/** World rectangle covered by a map's painted backdrop, in whole tiles. */
export function boundsOf(l: { floors: Floor[]; stairs: Stairs[] }, margin = { x: 640, top: 620, bottom: 520 }): Rect {
  const pts = l.floors.flatMap((f) => [iso(f.x, f.y, f.z), iso(f.x + f.w, f.y, f.z), iso(f.x, f.y + f.h, f.z), iso(f.x + f.w, f.y + f.h, f.z)]);
  const x0 = Math.min(...pts.map((p) => p.x)) - margin.x, x1 = Math.max(...pts.map((p) => p.x)) + margin.x;
  const y0 = Math.min(...pts.map((p) => p.y)) - margin.top, y1 = Math.max(...pts.map((p) => p.y)) + margin.bottom;
  const w = Math.max(2048, Math.ceil((x1 - x0) / TILE) * TILE), h = Math.max(2048, Math.ceil((y1 - y0) / TILE) * TILE);
  return { x: Math.round((x0 + x1 - w) / 2), y: Math.round((y0 + y1 - h) / 2), w, h };
}
