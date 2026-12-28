import type { MapDef } from '../../src/core/types.ts';
import { drowned, keep, throne } from './dungeons.ts';
import { gateOfBones } from './gate.ts';
import { raidMaps } from './raids.ts';
import { world } from './world.ts';

/** The story maps. Raid halls are listed apart because their contents are made for each run. */
export const MAPS: Record<string, MapDef> = Object.fromEntries([gateOfBones, world, keep, drowned, throne].map((m) => [m.id, m]));
export const ALL_MAPS: MapDef[] = [...Object.values(MAPS), ...raidMaps];
