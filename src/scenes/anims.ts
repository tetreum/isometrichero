import type Phaser from 'phaser';
import type { MapDef, Variant } from '../core/types.ts';

interface Meta { w?: number; h: number; feet: number; cx: number; face: 1 | -1 }
/** Strip height, feet line and body centre (source pixels, frames are 336 wide unless `w` says otherwise), and which way the art faces. */
export const STRIPS = {
  hero_walk: { h: 310, feet: 266, cx: 164, face: 1 },
  hero_attack: { h: 314, feet: 254, cx: 164, face: 1 },
  hero_react: { h: 272, feet: 243, cx: 168, face: 1 },
  brute_walk: { h: 334, feet: 286, cx: 172, face: 1 },
  brute_idle: { h: 340, feet: 312, cx: 172, face: -1 },
  brute_attack: { h: 338, feet: 304, cx: 172, face: -1 },
  skel_walk: { h: 282, feet: 234, cx: 158, face: 1 },
  skel_idle: { h: 198, feet: 180, cx: 182, face: -1 },
  skel_attack: { h: 212, feet: 194, cx: 176, face: -1 },
  caster_idle: { h: 232, feet: 186, cx: 168, face: -1 },
  hero_fall: { h: 400, feet: 356, cx: 168, face: 1 },
  hero_rise: { h: 400, feet: 356, cx: 168, face: 1 },
  woman_idle: { h: 516, feet: 470, cx: 172, face: 1 },
  woman_walk: { h: 500, feet: 456, cx: 172, face: 1 },
  woman_laugh: { h: 496, feet: 462, cx: 172, face: 1 },
  rival_idle: { h: 272, feet: 243, cx: 168, face: 1 },
  rival_attack: { h: 314, feet: 254, cx: 164, face: 1 },
  prisoner_bound: { h: 516, feet: 470, cx: 176, face: 1 },
  prisoner_free: { h: 516, feet: 470, cx: 176, face: 1 },
  reaper: { w: 880, h: 680, feet: 618, cx: 440, face: -1 },
  skullking: { w: 504, h: 585, feet: 548, cx: 248, face: 1 },
  oracle: { h: 516, feet: 470, cx: 172, face: 1 },
  bones: { h: 192, feet: 160, cx: 168, face: -1 },
} as const satisfies Record<string, Meta>;
export type Strip = keyof typeof STRIPS;

const DEFS: Record<string, [Strip, number[], number, number]> = {
  'hero-walk': ['hero_walk', [0, 1, 2, 3, 4, 5, 6, 7], 14, -1],
  'hero-punch': ['hero_attack', [5, 5, 5, 5], 10, 0],
  'hero-slash': ['hero_attack', [1, 2, 4, 3, 6, 7], 13, 0],
  'hero-hurt': ['hero_react', [0, 1, 2], 10, 0],
  'hero-cheer': ['hero_react', [3, 4, 5, 6, 7], 9, 3],
  'brute-idle': ['brute_idle', [0, 1, 2, 3, 4, 5, 6, 7], 8, -1],
  'brute-attack': ['brute_attack', [0, 1, 2, 3, 4, 5, 6, 7], 10, 0],
  'skel-idle': ['skel_idle', [0, 1, 2, 3, 4, 5, 6, 7], 8, -1],
  'skel-attack': ['skel_attack', [0, 1, 2, 3, 4, 5, 6, 7], 12, 0],
  'caster-idle': ['caster_idle', [0, 1, 2, 3, 4, 5, 6, 7], 9, -1],
  'hero-rise': ['hero_rise', [0, 1, 2, 3, 4, 5, 6, 7], 7, 0],
  'woman-idle': ['woman_idle', [0, 1, 2, 3, 4, 5, 6, 7], 8, -1],
  'woman-walk': ['woman_walk', [0, 1, 2, 3, 4, 5, 6, 7], 14, -1],
  'woman-laugh': ['woman_laugh', [0, 1, 2, 3, 4, 5, 6], 9, -1],
  'rival-idle': ['rival_idle', [0, 1, 2, 3, 4, 5, 6, 7], 8, -1],
  'rival-attack': ['rival_attack', [1, 2, 3, 4, 5, 6], 13, 0],
  'reaper-idle': ['reaper', [0, 1, 2, 3, 4, 5, 6, 7], 7, -1],
  'reaper-attack': ['reaper', [8, 9, 10, 11, 12, 13, 14, 15], 11, 0],
  'skull-idle': ['skullking', [0, 1, 2, 3, 4, 5, 6, 7], 8, -1],
  'skull-attack': ['skullking', [8, 9, 10, 11, 12, 13, 14, 15], 9, 0],
  'skull-fire': ['skullking', [16, 17, 18, 19, 20, 21, 22, 23], 8, 0],
  'myra-idle': ['woman_idle', [0, 1, 2, 3, 4, 5, 6, 7], 8, -1],
  'oracle-idle': ['oracle', [0, 1, 2, 3, 4, 5, 6, 7], 8, -1],
  'prisoner-bound': ['prisoner_bound', [0, 1, 2, 3, 4, 5, 6, 7], 6, -1],
  'prisoner-free': ['prisoner_free', [0, 1, 2, 3, 4, 5, 6, 7], 8, -1],
  'bones-die': ['bones', [3, 4], 8, 0],
};

/** Strips that also come in teal (drowned) and violet (cursed). */
const DYED: Strip[] = ['skel_idle', 'skel_attack', 'caster_idle', 'brute_idle', 'brute_attack', 'reaper'];
export const variantOf = (key: string, variant?: Variant) => (variant && DYED.includes(DEFS[key]?.[0]) ? `${key}_${variant}` : key);

/** Always in memory: the hero and the bones everyone turns into. */
export const CORE = ['hero_walk', 'hero_attack', 'hero_react', 'hero_walk_front', 'hero_attack_front', 'hero_react_front', 'bones'];
const OF: Record<string, Strip[]> = {
  skeleton: ['skel_idle', 'skel_attack'], caster: ['caster_idle'], brute: ['brute_idle', 'brute_attack'], reaper: ['reaper'], skull: ['skullking'],
  myra: ['woman_idle', 'woman_laugh', 'woman_walk'], rival: ['rival_idle', 'rival_attack'], prisoner: ['prisoner_bound', 'prisoner_free'], prisoner_free: ['prisoner_free'], oracle: ['oracle'],
};
/** The strips a map can show. */
export function stripsFor(map: MapDef): string[] {
  const out = new Set(CORE);
  for (const e of map.entities) for (const k of OF[e.kind ?? e.art ?? ''] ?? []) out.add(e.variant && DYED.includes(k) ? `${k}_${e.variant}` : k);
  if (map.id === 'gate' || map.id === 'world') for (const k of OF.myra) out.add(k); // she walks through both
  return [...out];
}
/** Loads what is missing and frees what is not in the list: all strips together would take 280 MB of graphics memory. */
export function loadStrips(s: Phaser.Scene, need: string[]) {
  const base = (k: string) => k.replace(/_(front|drowned|cursed)$/, '') as Strip;
  for (const strip of Object.keys(STRIPS)) for (const k of [strip, `${strip}_drowned`, `${strip}_cursed`]) {
    if (need.includes(k) || CORE.includes(k) || !s.textures.exists(k)) continue;
    for (const [key, d] of Object.entries(DEFS)) if (d[0] === strip) s.anims.remove(key + k.slice(strip.length));
    s.textures.remove(k);
  }
  for (const k of need) if (!s.textures.exists(k)) { const m: Meta = STRIPS[base(k)]; s.load.spritesheet(k, `assets/chars/${k}.webp`, { frameWidth: m.w ?? 336, frameHeight: m.h }); }
}
export function makeAnims(s: Phaser.Scene) {
  for (const [key, [strip, frames, frameRate, repeat]] of Object.entries(DEFS))
    for (const v of DYED.includes(strip) ? ['', '_drowned', '_cursed'] : [''])
      if (s.textures.exists(strip + v) && !s.anims.exists(key + v)) s.anims.create({ key: key + v, frames: frames.map((frame) => ({ key: strip + v, frame })), frameRate, repeat });
}
/** The strip an animation is drawn from. */
export const animKey = (key: string): Strip => DEFS[key.replace(/_(drowned|cursed)$/, '')][0];

/** Pins the feet to the sprite position and turns it to face `dir` (1 right, -1 left). */
export function pose(sp: Phaser.GameObjects.Sprite, strip: Strip, dir: number, frame?: number) {
  const m: Meta = STRIPS[strip], w = m.w ?? 336, flip = m.face !== dir;
  if (frame !== undefined) { sp.anims.stop(); sp.setTexture(strip, frame); }
  sp.setFlipX(flip).setOrigin((flip ? w - m.cx : m.cx) / w, m.feet / m.h);
}
export function play(sp: Phaser.GameObjects.Sprite, key: string, dir: number) {
  sp.play(key, true);
  pose(sp, animKey(key), dir);
}
