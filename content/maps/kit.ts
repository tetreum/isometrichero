import type { Cell, Decor, Floor } from '../../src/core/types.ts';

export const row = (x0: number, x1: number, y: number): Cell[] => Array.from({ length: x1 - x0 }, (_, i) => ({ x: x0 + i, y }));
export const col = (x: number, y0: number, y1: number): Cell[] => Array.from({ length: y1 - y0 }, (_, i) => ({ x, y: y0 + i }));
export const f = (x: number, y: number, w: number, h: number, z = 0, skin?: Floor['skin']): Floor => ({ x, y, w, h, z, ...(skin && { skin }) });
export const d = (key: string, x: number, y: number, scale = 1, o: Omit<Decor, 'key' | 'x' | 'y' | 'scale'> = {}): Decor => ({ key, x, y, scale, ...o });
/** The same prop on both sides of something, the second one mirrored. */
export const pair = (key: string, a: [number, number], b: [number, number], scale = 1, o: Omit<Decor, 'key' | 'x' | 'y' | 'scale'> = {}): Decor[] => [d(key, a[0], a[1], scale, o), d(key, b[0], b[1], scale, { ...o, flip: true })];
