import { depthOf } from '../core/iso.ts';

/** What placing a prop needs: the scene that draws it, or the list of solid things. */
export interface Stage {
  prop(key: string, x: number, y: number, o?: { z?: number; scale?: number; flip?: boolean; oy?: number; depth?: number; tint?: number }): unknown;
  fire(x: number, y: number, blue?: boolean, scale?: number, z?: number): unknown;
  portal(x: number, y: number, key: string, color: number): unknown;
}

/** Hand-placed props of the first dungeon, matching demo.mp4. The other maps use lists in content/maps plus src/scenes/dress.ts. */
export function dressGate(s: Stage) {
  s.prop('temple', 10.6, 20.4, { scale: 1.16, oy: 0.86, depth: depthOf(10.5, 19) });
  s.fire(7.6, 19.6, true, 1.25, -40);
  // Junction, sword alcove and terraces
  s.prop('post', 8.35, 8.35, { scale: 0.7 });
  s.prop('post', 2.95, 8.4, { scale: 0.7 });
  s.fire(3.5, 12.4, true, 0.95);
  s.prop('ivy', 6.6, 13.1, { scale: 0.95, oy: 0.1, depth: depthOf(6.6, 13.1) });
  s.prop('ivy', 4.3, 13.1, { scale: 1.05, oy: 0.1, flip: true });
  s.prop('god_spear', 1.9, 5.7, { scale: 0.62 }); s.prop('column', 3.6, 5.2); s.prop('column', 5.5, 5.2);
  s.prop('column', 9.6, 5.2); s.prop('stump', 11.7, 5.3);
  s.prop('post', 12.9, 8.1, { scale: 0.95 }); s.prop('post', 12.9, 4.9, { scale: 0.95 });
  s.fire(19.3, 5.5, true, 0.8);
  s.prop('bush', 10.6, 4.7, { scale: 1.05, z: -30, depth: depthOf(10, 4) }); s.prop('ivy', 13.8, 8.1, { scale: 1, oy: 0.1 });
  s.prop('ivy', 16.6, 8.1, { scale: 0.9, oy: 0.1, flip: true });
  // Lower court
  s.prop('head', 20.3, 13.2, { scale: 0.7, flip: true });
  s.prop('ivy', 21.1, 12.4, { scale: 1.15, oy: 0.1 }); s.prop('ivy', 21.1, 10.4, { scale: 0.95, oy: 0.1 });
  s.prop('ivy', 14.6, 19.1, { scale: 1.2, oy: 0.12 }); s.prop('ivy', 16.6, 19.1, { scale: 1.2, oy: 0.1, flip: true }); s.prop('ivy', 21.1, 17.6, { scale: 1.1, oy: 0.1 });
  s.prop('planter', 20.4, 18.4, { scale: 0.7 });
  // Causeway and plaza
  s.prop('stump2', 6.3, -0.6); s.prop('vine', 9.1, 3.2, { scale: 0.9, oy: 0.05 }); s.prop('ivy', 9.1, -1.4, { oy: 0.1 });
  s.fire(4.3, -12.7, false, 1);
  s.prop('column', 2.5, -13.6, { scale: 1.25 }); s.prop('column', 5, -13.7, { scale: 1.25 }); s.prop('column', 10.6, -13.7, { scale: 1.25 });
  s.prop('god_torch', 3.7, -13.4, { scale: 0.74 }); s.prop('column', 12.6, -13.7, { scale: 1.25 });
  s.prop('skull_altar', 12.3, -6, { scale: 0.95 }); s.prop('ruin', 3.3, -5.9); s.prop('rubble', 9.9, -5.6, { scale: 0.75 });
  // Prison terrace
  s.prop('column', -8.4, -13.6, { scale: 1.25 }); s.prop('column', -0.9, -13.7, { scale: 1.25 }); s.prop('god_bolt', 0.6, -13.4, { scale: 0.74 });
  s.prop('god_spear', -7.4, -13.2, { scale: 0.74 }); s.fire(-8.3, -8.7, true, 0.9);
  s.prop('ivy', -6.6, -7.9, { scale: 1.1, oy: 0.1 }); s.prop('ivy', -1.2, -7.9, { scale: 1.1, oy: 0.1, flip: true });
  s.portal(7.6, -13.8, 'portal', 0xff4a2a); s.portal(-4.6, -13.8, 'portal-blue', 0x4fd8ff);
  const far = (key: string, x: number, y: number, scale = 1, flip = false, oy = 0.92, z = -230) =>
    s.prop(key, x, y, { scale, flip, oy, z, depth: -900 + (x + y) * 0.5, tint: 0x9fb4cc });
  far('bust', -4.6, 3.4, 1); far('column', -7.2, 2, 1.2); far('column', -7.2, 6, 1.2); far('rubble', -3.5, 6.6, 1);
  far('arch_wall', -2, 15.2, 1.1); far('column', -3.4, 14, 1.2); far('column', -3.4, 20, 1.2); far('head', 0.6, 19, 1.3); far('ivy', 2.1, 17, 1.4, false, 0.1); far('ivy', 2.1, 20, 1.4, true, 0.1);
  far('column', -2.6, -3, 1.1); far('ruin', -0.6, -3.2, 1.2);
  far('torch_blue', 16.4, -3.6, 1, true); far('column', 19.4, -5.2, 1.2); far('column', 19.4, 1, 1.2); far('rubble', 17.4, -0.6, 1.1);
  far('ruin3', 24, 2, 1, true); far('god_torch', 26.4, 3.6, 0.8, true); far('column', 27.4, 0.6, 1.2); far('head', 25.4, 6, 1.3); far('column', 28.4, 12.6, 1.2); far('planter', 24, 16, 1.1);
  far('rubble2', 18.6, 25.6, 1.2); far('ivy', 14, 27.1, 1.4, false, 0.1); far('ivy', 17.4, 27.1, 1.4, true, 0.1);
  far('bush', 6, 30.6, 1.3); far('crystal', 27, 24, 1); far('arch_wall2', 18, -14, 1, true); far('column', 22, -15, 1.2);
  // Urns, ruins and ivy that fill the edges without blocking a path
  s.prop('pot', 20.3, 9.6, { scale: 0.95 }); s.prop('pot', 19.7, 9.4, { scale: 0.7 }); s.prop('rubble2', 20.2, 18.2, { scale: 0.62 }); s.prop('pot', 14.5, 18.5, { scale: 0.8 });
  s.prop('ivy2', 18.6, 19.1, { scale: 1.1, oy: 0.1 }); s.prop('ivy3', 21.1, 15.4, { scale: 1, oy: 0.1 });
  s.prop('bust', 3.4, -10.2, { scale: 0.62 }); s.prop('pot', 12.5, -8.8, { scale: 1 }); s.prop('pot', 12.4, -8, { scale: 0.75 }); s.prop('ivy', 4.6, -4.9, { scale: 1.1, oy: 0.1 }); s.prop('ivy2', 13.1, -6.6, { scale: 1.1, oy: 0.1 }); s.prop('ivy', 13.1, -10.4, { scale: 1.1, oy: 0.1 });

}
