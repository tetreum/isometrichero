export type Slot = 'head' | 'body' | 'weapon';
export interface Gear { id: string; slot: Slot; name: string; art: string; /** Extra power from enemies while worn. */ power: number }

/** Every wearable. `art` picks the images: <art>-helmet, <art>-chest and -pauldron, or sword-<art>. */
export const GEAR: Record<string, Gear> = Object.fromEntries(([
  ['steel-sword', 'weapon', 'Steel Sword', 'steel', 0],
  ['oathbreaker', 'weapon', 'Oathbreaker', 'violet', 0.03],
  ['emberbrand', 'weapon', 'Emberbrand', 'ember', 0.06],
  ['tidecleaver', 'weapon', 'Tidecleaver', 'tide', 0.1],
  ['crownsplitter', 'weapon', 'Crownsplitter', 'crown', 0.15],
  ['hoplite-chest', 'body', 'Hoplite Cuirass', 'hoplite', 0.01],
  ['hoplite-helm', 'head', 'Hoplite Helm', 'hoplite', 0.01],
  ['ember-chest', 'body', 'Ember Cuirass', 'ember', 0.02],
  ['ember-helm', 'head', 'Ember Helm', 'ember', 0.02],
  ['phoenix-chest', 'body', 'Phoenix Cuirass', 'phoenix', 0.02],
  ['phoenix-helm', 'head', 'Phoenix Helm', 'phoenix', 0.02],
  ['shade-chest', 'body', 'Shade Cuirass', 'shade', 0.02],
  ['shade-helm', 'head', 'Shade Helm', 'shade', 0.02],
  ['gargoyle-chest', 'body', 'Gargoyle Cuirass', 'gargoyle', 0.04],
  ['gargoyle-helm', 'head', 'Gargoyle Helm', 'gargoyle', 0.04],
  ['tide-chest', 'body', 'Tidal Cuirass', 'tide', 0.06],
  ['tide-helm', 'head', 'Tidal Helm', 'tide', 0.06],
  ['crown-chest', 'body', 'Cuirass of the Crown', 'crown', 0.1],
  ['crown-helm', 'head', 'Helm of the Crown', 'crown', 0.1],
] as [string, Slot, string, string, number][]).map(([id, slot, name, art, power]) => [id, { id, slot, name, art, power }]));

/** What wearing the helmet and chest of one set adds. */
export const SETS: Record<string, { name: string; text: string; enemy?: number; item?: number; speed?: number }> = {
  hoplite: { name: 'Hoplite', text: '+5% power from enemies', enemy: 0.05 },
  phoenix: { name: 'Phoenix', text: '+25% power from chests and relics', item: 0.25 },
  shade: { name: 'Shade', text: '20% faster', speed: 0.2 },
  ember: { name: 'Ember', text: '+8% power from enemies', enemy: 0.08 },
  gargoyle: { name: 'Gargoyle', text: '+12% power from enemies', enemy: 0.12 },
  tide: { name: 'Tidal', text: '+10% from enemies, +20% from relics', enemy: 0.1, item: 0.2 },
  crown: { name: 'Crown', text: '+20% from everything, 10% faster', enemy: 0.2, item: 0.2, speed: 0.1 },
};
export const ARMOR_ART = ['hoplite', 'phoenix', 'shade', 'ember', 'gargoyle', 'tide', 'crown'];
export const SWORD_ART = ['steel', 'violet', 'ember', 'tide', 'crown'];
