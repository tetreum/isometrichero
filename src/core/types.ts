export interface Cell { x: number; y: number }

export type Skin = 'grass' | 'sand' | 'wood' | 'stone';
/** Floor rectangle in grid cells, at height `z` in pixels. `skin` only matters outdoors. */
export interface Floor { x: number; y: number; w: number; h: number; z: number; skin?: Skin }
export interface Stairs { x: number; y: number; w: number; h: number; fromZ: number; toZ: number }

export type EnemyKind = 'bones' | 'skeleton' | 'brute' | 'caster' | 'rival' | 'reaper' | 'skull' | 'tentacle' | 'myra';
/** Painted recolours of the undead: teal fire or violet fire. */
export type Variant = 'drowned' | 'cursed';

export interface Entity {
  id: string;
  /** Enemies and items change your power. The rest are places and people you can use. */
  type: 'enemy' | 'item' | 'door' | 'npc' | 'shrine' | 'raids';
  x: number;
  y: number;
  /** Enemies: power to beat and absorb. Items: amount added. */
  value?: number;
  /** Bosses: values of the forms that follow the first. */
  phases?: number[];
  /** Items only: multiplies power instead of adding. */
  times?: number;
  kind?: EnemyKind;
  variant?: Variant;
  art?: string;
  label?: string;
  /** Shown on the badge instead of the number. */
  tag?: string;
  scale?: number;
  /** Gear handed over, see content/gear.ts. */
  gives?: string[];
  /** Beating it completes the map. */
  final?: boolean;
  /** Item with the long, special pickup. */
  epic?: boolean;
  /** Only there while this condition holds, see `holds`. */
  when?: string;
  /** Doors and shrines: condition to use it, and what to say otherwise. */
  needs?: string;
  locked?: string;
  /** Doors: map they lead to, and where the hero arrives. */
  to?: string;
  arrive?: Cell;
  /** Nothing on the main path depends on it. */
  optional?: boolean;
}

/** Something round that the hero walks around, in cells. */
export interface Solid extends Cell { r: number }

/** Blocks `cells` until every guard in `guards` is gone. `art: 'none'` means the guards themselves block the way. */
export interface Gate { id: string; cells: Cell[]; guards: string[]; art: string; look?: [x: number, y: number, flip: boolean, scale: number][] }

export interface Level {
  name: string;
  startPower: number;
  start: Cell;
  floors: Floor[];
  stairs: Stairs[];
  gates: Gate[];
  entities: Entity[];
  blocked: Cell[];
}

export type Theme = 'marble' | 'ash' | 'gothic' | 'jade' | 'world';
export interface Decor { key: string; x: number; y: number; scale?: number; flip?: boolean; oy?: number; z?: number; glow?: number; spin?: boolean }
export interface MapDef extends Level {
  id: string;
  theme: Theme;
  goal: string;
  decor: Decor[];
  /** Land that is only scenery. */
  isles?: Floor[];
  /** Dirt tracks, drawn on the ground only. */
  paths?: Cell[][];
  /** Shown once, on the first visit: the camera visits these cells. */
  tour?: { x: number; y: number; say?: string }[];
}
