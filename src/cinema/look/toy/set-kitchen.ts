import * as THREE from 'three';
import { KITCHEN, ROOM, DRESSING } from './set-layout.ts';
import { glowMat, type SetKit } from './set-kit.ts';
import { glazedTiles, tileGlint, stickyNote, brushed, crayon, homework, oak, rng, spines } from './set-tex.ts';
import { PAL } from './set-room.ts';
import { OPENINGS } from './set-openings.ts';

/**
 * THE KITCHEN RUN (back wall, Felix's side): sage cabinets with brass pulls, a
 * warm-white stone top, the sink with an arched tap, the gas hob (four burners,
 * the front-left one under the kettle with a ring of blue flames), the oven, a
 * tiled backsplash, an oak shelf with jars and a trailing plant, a hood with a
 * warm work light, and the tall fridge in the corner: its freezer door opens
 * (a cold light inside), Ada's PRIME NUMBERS homework and magnets on the door.
 */

/** the leaves of the trailing plant on the counter shelf, of 9 (each 4.5 cm lower): its tip came down onto a seated
 *  Felix's crown in the front cameras (19 at 60.5-61.4 s, critic r6: the plant sprouted from his head) */
const SHELF_TRAIL = 4;

export interface KitchenParts {
  root: THREE.Group;
  /** freezer door pivot (rotation.y = -angle opens it: the right-hinged door swings toward +z, its free edge toward the room) */
  freezerPivot: THREE.Group;
  /** the freezer's lit interior (emitter, on when open) */
  freezerGlow: THREE.MeshBasicMaterial;
  /** the burner's flames under the kettle (a group to show/scale) and their emitter */
  flames: THREE.Group;
  flameMat: THREE.MeshBasicMaterial;
  /** the under-shelf LED and the hood's work light (emitters) */
  led: THREE.MeshBasicMaterial;
  hoodLed: THREE.MeshBasicMaterial;
  /** world points for the lights */
  ledPos: THREE.Vector3;
  hoodPos: THREE.Vector3;
  freezerOpening: THREE.Vector3;
}

/**
 * r3:set2: the tiled wall behind the counter. `rough` is the grout's (the data map brings the glaze down to about a
 * fifth of it), `coat` the glaze's clear coat, `bump` the relief's strength (0: flat), `glint` the under-shelf strip's
 * reflection in the tiles below it (a share of the strip's own light; 0: none). `&toytiles=flat`: the colour map alone.
 */
export const TILE_WALL = { rough: 0.9, coat: 0.7, bump: 0.02, glint: 0.07 };
const TILE_FLAT = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toytiles') : null;
/** r3:set2: the utensil rail over the hob: its height, its ends in from the stove's edges, its stand-off from the tiles (m) */
export const UTENSIL_RAIL = { y: 1.42, inset: 0.09, off: 0.04 };
/** r3:set2: the fridge's enamel: a satin, faintly brushed white (roughness under the streaks' map, clear coat) */
export const FRIDGE_LOOK = { rough: 0.5, coat: 0.5 };

export function buildKitchen(kit: SetKit): KitchenParts {
  const root = new THREE.Group();
  root.name = 'kitchen';
  const V = kit.V.bind(kit);
  const K = KITCHEN;
  const back = ROOM.back;
  const zF = K.zFront;
  const top = K.counterTop;
  const cab = V({ color: 0x7f9b86, rough: 0.6, sheen: 0.25, coat: 0.25, coatRough: 0.35, wrap: 0.2, envI: 0.3 });
  const cabDark = V({ color: 0x5d7864, rough: 0.7, coat: 0.1 });
  const stone = V({ color: 0xeee9e1, rough: 0.35, sheen: 0, coat: 0.45, coatRough: 0.2, speckle: 0.12, envI: 0.4 });
  const brass = V({ color: PAL.brass, rough: 0.3, metal: 0.85, sheen: 0, coat: 0.3, envI: 0.6 });
  const steel = V({ color: PAL.steel, rough: 0.42, sheen: 0.1, coat: 0.45, coatRough: 0.25 });
  const inox = V({ color: 0xb8bdc5, rough: 0.3, metal: 0.6, sheen: 0, coat: 0.3, coatRough: 0.2, envI: 0.7 });

  // ---------------------------------------------------------------- base cabinets (counter + stove sections)
  const x0 = K.x0, x1 = K.fridge.x0 - 0.01;
  const plinth = 0.1;
  kit.span(cabDark, root, x0, x1, 0, plinth, back, zF - 0.06, 0.004);
  kit.span(cab, root, x0, x1, plinth, top - 0.03, back, zF - 0.02, 0.006);
  // fronts: the counter section has a sink cupboard (two doors) and a drawer stack; the stove section is the oven
  const front = (a: number, b: number, y0: number, y1: number) => {
    kit.span(cab, root, a + 0.004, b - 0.004, y0 + 0.004, y1 - 0.004, zF - 0.02, zF, 0.008);
  };
  const pull = (x: number, y: number, w = 0.12) => {
    kit.add(new THREE.CylinderGeometry(0.006, 0.006, w, 12), brass, root, [x, y, zF + 0.022], [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 8), brass, root, [x + (s * w) / 2 - s * 0.006, y, zF + 0.011], [Math.PI / 2, 0, 0]);
  };
  const cx = K.counter;
  const mid = (cx.x0 + cx.x1) / 2;
  front(cx.x0, mid, plinth, top - 0.04);
  front(mid, cx.x1, plinth, top - 0.04);
  pull(mid - 0.06, top - 0.12, 0.08);
  pull(mid + 0.06, top - 0.12, 0.08);
  // the oven under the hob
  const st = K.stove;
  front(st.x0, st.x1, top - 0.16, top - 0.04);
  pull((st.x0 + st.x1) / 2, top - 0.1, 0.3);
  kit.span(inox, root, st.x0 + 0.01, st.x1 - 0.01, plinth + 0.01, top - 0.17, zF - 0.02, zF + 0.004, 0.01);
  kit.span(V({ color: 0x15171c, rough: 0.15, coat: 1, coatRough: 0.05, envI: 0.8 }), root, st.x0 + 0.08, st.x1 - 0.08, plinth + 0.12, top - 0.3, zF + 0.004, zF + 0.008, 0.01, { cast: false });
  kit.add(new THREE.CylinderGeometry(0.009, 0.009, st.x1 - st.x0 - 0.12, 14), inox, root, [(st.x0 + st.x1) / 2, top - 0.22, zF + 0.04], [0, 0, Math.PI / 2]);
  // the knobs along the hob's front edge
  for (let i = 0; i < 4; i++) kit.add(new THREE.CylinderGeometry(0.018, 0.02, 0.025, 20), steel, root, [st.x0 + 0.1 + i * 0.15, top - 0.075, zF + 0.012], [Math.PI / 2, 0, 0]);

  // ---------------------------------------------------------------- the counter top, the sink, the hob
  // stone over the counter section, the hob a black glass plate with cast-iron grates
  kit.span(stone, root, x0 - 0.005, st.x0, top - 0.03, top, back, zF + 0.02, 0.01);
  kit.span(stone, root, st.x1, x1 + 0.0, top - 0.03, top, back, zF + 0.02, 0.01);
  const hobM = V({ color: 0x1d1f24, rough: 0.2, coat: 0.9, coatRough: 0.08, envI: 0.6 });
  kit.span(hobM, root, st.x0, st.x1, top - 0.03, top, back, zF + 0.02, 0.008);
  const burners: [number, number][] = [
    [K.stove.burner[0], K.stove.burner[2]],
    [st.x1 - 0.17, K.stove.burner[2]],
    [K.stove.burner[0], back + 0.16],
    [st.x1 - 0.17, back + 0.16],
  ];
  const iron = V({ color: 0x23252a, rough: 0.6, coat: 0.2 });
  for (const [bx, bz] of burners) {
    kit.add(new THREE.CylinderGeometry(0.045, 0.05, 0.016, 32), iron, root, [bx, top + 0.008, bz]);
    kit.add(new THREE.CylinderGeometry(0.032, 0.034, 0.012, 24), V({ color: 0x3a3c40, rough: 0.5, metal: 0.4 }), root, [bx, top + 0.022, bz]);
    // a raised cast-iron grate: four arms on short legs (the pan sits above the flames)
    for (let a = 0; a < 4; a++) {
      const g = kit.add(kit.RB(0.17, 0.012, 0.016, 0.005), iron, root, [bx, top + 0.05, bz]);
      g.rotation.y = (a * Math.PI) / 4;
    }
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2 + Math.PI / 4;
      kit.add(new THREE.CylinderGeometry(0.006, 0.007, 0.05, 8), iron, root, [bx + Math.cos(ang) * 0.08, top + 0.025, bz + Math.sin(ang) * 0.08]);
    }
  }
  // the flames under the kettle: a ring of small blue tongues
  const flames = new THREE.Group();
  flames.position.set(K.stove.burner[0], top + 0.026, K.stove.burner[2]);
  root.add(flames);
  const flameMat = glowMat(new THREE.Color(0.12, 0.3, 1.0), 1.2, { transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending });
  flameMat.depthWrite = false;
  const tongue = new THREE.ConeGeometry(0.0075, 0.026, 8, 1, true);
  tongue.translate(0, 0.013, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    // tongues lean outward from the burner's crown, licking up into the gap under the kettle
    const f = kit.add(tongue, flameMat, flames, [Math.cos(a) * 0.036, 0, Math.sin(a) * 0.036], [0, 0, 0], { cast: false, receive: false });
    f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * 0.75, 1, Math.sin(a) * 0.75).normalize());
  }
  // the sink: a recessed basin, an arched tap, soap and a sponge
  const sk = K.sink;
  const sinkZ0 = back + 0.12, sinkZ1 = zF - 0.07;
  const basin = V({ color: 0xdedad3, rough: 0.25, coat: 0.6, coatRough: 0.15, envI: 0.5 });
  kit.span(basin, root, sk.x0, sk.x1, top - 0.005, top + 0.002, sinkZ0, sinkZ1, 0.01, { cast: false });
  kit.span(V({ color: 0x8a8f96, rough: 0.35, metal: 0.4 }), root, sk.x0 + 0.02, sk.x1 - 0.02, top - 0.0, top + 0.003, sinkZ0 + 0.02, sinkZ1 - 0.02, 0.02, { cast: false });
  {
    const tx = (sk.x0 + sk.x1) / 2, tz = back + 0.07;
    kit.add(new THREE.CylinderGeometry(0.018, 0.022, 0.05, 20), steel, root, [tx, top + 0.025, tz]);
    const arc = new THREE.TorusGeometry(0.11, 0.011, 12, 32, Math.PI);
    kit.add(arc, steel, root, [tx, top + 0.18, tz + 0.11], [0, Math.PI / 2, 0]);
    kit.add(new THREE.CylinderGeometry(0.011, 0.011, 0.13, 14), steel, root, [tx, top + 0.115, tz]);
    kit.add(new THREE.CylinderGeometry(0.012, 0.014, 0.04, 14), steel, root, [tx, top + 0.165, tz + 0.22]);
    kit.add(kit.RB(0.012, 0.05, 0.012, 0.005), steel, root, [tx + 0.04, top + 0.06, tz], [0, 0, -0.4]);
    // soap bottle and a sponge
    kit.add(new THREE.CylinderGeometry(0.025, 0.028, 0.14, 24), V({ color: 0x9fd0b0, rough: 0.2, coat: 0.8, transparent: true, opacity: 0.85 }), root, [sk.x1 + 0.06, top + 0.07, back + 0.09]);
    kit.add(new THREE.CylinderGeometry(0.01, 0.01, 0.03, 12), steel, root, [sk.x1 + 0.06, top + 0.155, back + 0.09]);
    kit.add(kit.RB(0.09, 0.03, 0.06, 0.01), V({ color: 0xf2c230, rough: 0.9, sheen: 0.3, speckle: 0.3 }), root, [sk.x1 + 0.12, top + 0.015, zF - 0.12], [0, 0.3, 0]);
  }
  // the cutting board where Felix makes his sandwich, and a knife
  {
    const b = K.board;
    const boardM = V({ color: 0xffffff, map: oak(55, '#d4b08a', '#8a6444', 3, 512, 256), rough: 0.6, coat: 0.15 });
    kit.add(kit.RB(0.36, 0.022, 0.25, 0.008), boardM, root, [b[0], top + 0.011, b[2] + 0.02], [0, -0.1, 0]);
    kit.add(kit.RB(0.18, 0.004, 0.025, 0.002), inox, root, [b[0] + 0.02, top + 0.024, b[2] + 0.1], [0, 0.3, 0]);
    kit.add(kit.RB(0.09, 0.016, 0.022, 0.007), V({ color: PAL.ink, rough: 0.5 }), root, [b[0] - 0.105, top + 0.03, b[2] + 0.07], [0, 0.3, 0]);
    // a bread loaf and a jar
    const loaf = kit.add(kit.RB(0.24, 0.11, 0.12, 0.05, 4), V({ color: 0xc98a4a, rough: 0.7, sheen: 0.4, speckle: 0.15 }), root, [x0 + 0.14 + 0.5, top + 0.055, back + 0.13], [0, 0.4, 0]);
    void loaf;
  }

  // ---------------------------------------------------------------- the backsplash and the shelf
  // (r3:set2, TILE_WALL: square glazed tiles, 75 mm, with grout; the data map tilts and pillows each tile and keeps the
  // grout matte; &toytiles=flat is the colour map alone)
  const tileH = K.shelfY + 0.1 - top;
  const tile = glazedTiles();
  for (const t of [tile.map, tile.data]) t.repeat.set((x1 - x0) / 0.6, tileH / 0.3);
  const tileM = V({ color: 0xffffff, map: tile.map, rough: TILE_WALL.rough, sheen: 0, coat: TILE_WALL.coat, coatRough: 0.15, speckle: 0, envI: 0.5 });
  if (TILE_FLAT !== 'flat') {
    tileM.roughnessMap = tile.data;
    tileM.bumpMap = tile.data;
    tileM.bumpScale = TILE_WALL.bump;
  }
  kit.add(new THREE.PlaneGeometry(x1 - x0, tileH), tileM, root, [(x0 + x1) / 2, top + tileH / 2, back + 0.003], [0, 0, 0], { cast: false });
  const Sh = DRESSING.shelf;
  const shelfM = V({ color: 0xffffff, map: oak(23, '#c9a27a', '#7a5434', 2, 512, 128), rough: 0.5, coat: 0.3 });
  kit.span(shelfM, root, Sh.x0, Sh.x1, Sh.y, Sh.y + 0.035, back, Sh.z1, 0.008);
  for (const bx of [Sh.x0 + 0.05, Sh.x1 - 0.05]) kit.span(steel, root, bx - 0.008, bx + 0.008, Sh.y - 0.06, Sh.y, back, back + 0.2, 0.003);
  // jars, a bowl stack, a trailing plant
  const jarM = V({ color: 0xf0e6d4, rough: 0.4, coat: 0.4 });
  const lidM = V({ color: 0xb98d63, rough: 0.5, coat: 0.3 });
  for (let i = 0; i < 3; i++) {
    const h = 0.12 + i * 0.03;
    kit.add(new THREE.CylinderGeometry(0.045, 0.045, h, 28), jarM, root, [Sh.x0 + 0.1 + i * 0.1, Sh.y + 0.035 + h / 2, back + 0.13]);
    kit.add(new THREE.CylinderGeometry(0.047, 0.047, 0.02, 28), lidM, root, [Sh.x0 + 0.1 + i * 0.1, Sh.y + 0.045 + h, back + 0.13]);
  }
  const bowlM = V({ color: 0x2f5a6e, rough: 0.45, coat: 0.35 });
  for (let i = 0; i < 3; i++) kit.add(new THREE.CylinderGeometry(0.09 - i * 0.005, 0.06 - i * 0.005, 0.03, 32), bowlM, root, [Sh.x1 - 0.2, Sh.y + 0.05 + i * 0.03, back + 0.13]);
  {
    const px = Sh.x1 - 0.07;
    kit.add(new THREE.CylinderGeometry(0.045, 0.038, 0.08, 24), V({ color: PAL.terra, rough: 0.75 }), root, [px, Sh.y + 0.075, back + 0.13]);
    const leafM = V({ color: 0x4f8a4c, rough: 0.55, sheen: 0.3, coat: 0.15, wrap: 0.35, sss: [0.5, 0.85, 0.35] });
    const r = rng(8);
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 9; i++) {
        // (the trail's lower leaves left off, SHELF_TRAIL: their rotations still drawn, so the rest keep theirs)
        if (i >= SHELF_TRAIL) {
          r();
          r();
          continue;
        }
        const l = kit.add(new THREE.SphereGeometry(0.026, 16, 12), leafM, root, [px + 0.02 + Math.sin(i * 1.7 + k) * 0.03 + k * 0.02, Sh.y + 0.1 - i * 0.045 - k * 0.02, back + 0.2 + Math.cos(i * 2.1 + k) * 0.03]);
        l.scale.set(1, 0.4, 0.7);
        l.rotation.set(r() * 3, r() * 3, 0);
      }
  }
  // the higher shelf: cookbooks, a teapot, a trailing plant
  {
    const S2 = DRESSING.shelf2;
    kit.span(shelfM, root, S2.x0, S2.x1, S2.y, S2.y + 0.035, back, S2.z1, 0.008);
    for (const bx of [S2.x0 + 0.05, S2.x1 - 0.05]) kit.span(steel, root, bx - 0.008, bx + 0.008, S2.y - 0.06, S2.y, back, back + 0.18, 0.003);
    kit.span(V({ color: 0xffffff, map: spines(77), rough: 0.7, coat: 0.1 }), root, S2.x0 + 0.04, S2.x0 + 0.3, S2.y + 0.035, S2.y + 0.27, back + 0.03, back + 0.21, 0.004);
    const tp = V({ color: 0xe0a43a, rough: 0.35, coat: 0.6 });
    const pot = kit.add(new THREE.SphereGeometry(0.075, 28, 20), tp, root, [S2.x0 + 0.42, S2.y + 0.1, back + 0.12]);
    pot.scale.set(1, 0.85, 1);
    kit.add(new THREE.CylinderGeometry(0.02, 0.025, 0.02, 16), tp, root, [S2.x0 + 0.42, S2.y + 0.17, back + 0.12]);
    kit.rod(tp, root, new THREE.Vector3(S2.x0 + 0.48, S2.y + 0.1, back + 0.12), new THREE.Vector3(S2.x0 + 0.54, S2.y + 0.16, back + 0.12), 0.012, 0.007, 10);
    const px = S2.x1 - 0.08;
    kit.add(new THREE.CylinderGeometry(0.05, 0.04, 0.09, 24), V({ color: 0xece6dc, rough: 0.5, coat: 0.3 }), root, [px, S2.y + 0.08, back + 0.12]);
    const ivy = V({ color: 0x4f8a4c, rough: 0.55, sheen: 0.3, coat: 0.15, wrap: 0.35, sss: [0.5, 0.85, 0.35] });
    const r = rng(12);
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 11; i++) {
        const l = kit.add(new THREE.SphereGeometry(0.024, 14, 10), ivy, root, [px - 0.02 + Math.sin(i * 1.3 + k) * 0.035 + k * 0.03, S2.y + 0.11 - i * 0.05, back + 0.17 + Math.cos(i * 2.1 + k) * 0.03]);
        l.scale.set(1, 0.4, 0.75);
        l.rotation.set(r() * 3, r() * 3, 0);
      }
  }
  // on top of the fridge: a woven basket and a sleeping cat-shaped cookie jar (Ada's)
  {
    const Ft = DRESSING.fridgeTop;
    const basket = V({ color: 0xb08a5e, rough: 0.85, sheen: 0.3, speckle: 0.25 });
    kit.add(new THREE.CylinderGeometry(0.15, 0.12, 0.14, 32), basket, root, [Ft.x - 0.05, Ft.y + 0.07, Ft.z]);
    for (let i = 0; i < 3; i++) kit.add(new THREE.TorusGeometry(0.14 - i * 0.012, 0.006, 6, 32), basket, root, [Ft.x - 0.05, Ft.y + 0.03 + i * 0.045, Ft.z], [Math.PI / 2, 0, 0]);
    const jar = V({ color: 0xece6dc, rough: 0.35, coat: 0.6 });
    const body = kit.add(new THREE.SphereGeometry(0.08, 28, 18), jar, root, [Ft.x + 0.18, Ft.y + 0.06, Ft.z + 0.02]);
    body.scale.set(1.25, 0.75, 1);
    kit.add(new THREE.SphereGeometry(0.05, 24, 16), jar, root, [Ft.x + 0.27, Ft.y + 0.1, Ft.z + 0.04]);
    for (const s of [-1, 1]) kit.add(new THREE.ConeGeometry(0.018, 0.035, 12), jar, root, [Ft.x + 0.27 + s * 0.025, Ft.y + 0.15, Ft.z + 0.04]);
    kit.add(new THREE.TorusGeometry(0.06, 0.012, 8, 20, Math.PI * 1.2), jar, root, [Ft.x + 0.1, Ft.y + 0.03, Ft.z + 0.05], [Math.PI / 2, 0, 2.2]);
  }
  // the warm LED under the shelf
  const led = glowMat(0xffc27a, 3.2);
  kit.span(led, root, Sh.x0 + 0.03, Sh.x1 - 0.03, Sh.y - 0.006, Sh.y, Sh.z1 - 0.05, Sh.z1 - 0.035, 0.002, { cast: false, receive: false });
  const ledPos = new THREE.Vector3((Sh.x0 + Sh.x1) / 2, Sh.y - 0.01, Sh.z1 - 0.06);
  // (r3:set2: the strip's glint in the glazed wall under the shelf, tile by tile; it shares the strip's colour, so it
  // dims and goes out with it)
  if (TILE_FLAT !== 'flat' && TILE_WALL.glint > 0) {
    const tw = 0.075, gx0 = x0 + Math.ceil((Sh.x0 - x0) / tw) * tw, cols = Math.floor((Math.min(Sh.x1, x1) - gx0) / tw), rows = 3;
    const gy1 = top + Math.floor((Sh.y - top) / tw) * tw;
    const glintM = new THREE.MeshBasicMaterial({ map: tileGlint(cols, rows), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: TILE_WALL.glint });
    glintM.color = led.color;
    kit.add(new THREE.PlaneGeometry(cols * tw, rows * tw), glintM, root, [gx0 + (cols * tw) / 2, gy1 - (rows * tw) / 2, back + 0.0045], [0, 0, 0], { cast: false, receive: false });
  }

  // ---------------------------------------------------------------- the hood over the stove
  const Hd = DRESSING.hood;
  const hoodM = V({ color: 0xe9e2d6, rough: 0.45, sheen: 0.1, coat: 0.4, coatRough: 0.25, wrap: 0.2, envI: 0.35 });
  kit.span(hoodM, root, Hd.x0, Hd.x1, Hd.y0, Hd.y1, back, Hd.z1, 0.04);
  kit.span(hoodM, root, Hd.x0 + 0.16, Hd.x1 - 0.16, Hd.y1, ROOM.ceiling, back, back + 0.26, 0.012);
  kit.span(brass, root, Hd.x0, Hd.x1, Hd.y0 + 0.02, Hd.y0 + 0.035, Hd.z1 - 0.01, Hd.z1 + 0.004, 0.004);
  const hoodLed = glowMat(0xffd9a8, 2.6);
  kit.span(hoodLed, root, Hd.x0 + 0.12, Hd.x1 - 0.12, Hd.y0 - 0.004, Hd.y0, back + 0.2, back + 0.3, 0.004, { cast: false, receive: false });
  const hoodPos = new THREE.Vector3((Hd.x0 + Hd.x1) / 2, Hd.y0 - 0.02, back + 0.25);
  // (r3:set2, UTENSIL_RAIL: a steel rail on the tiles over the hob, under the hood, with four utensils on wire hooks: a
  // ladle, a turner, a whisk, a wooden spoon; all within 6 cm of the wall, behind the kettle)
  {
    const U = UTENSIL_RAIL;
    const ux0 = st.x0 + U.inset, ux1 = st.x1 - U.inset, rz = back + U.off;
    kit.rod(steel, root, new THREE.Vector3(ux0, U.y, rz), new THREE.Vector3(ux1, U.y, rz), 0.006, 0.006, 12);
    for (const bx of [ux0 + 0.02, ux1 - 0.02]) kit.rod(steel, root, new THREE.Vector3(bx, U.y, back), new THREE.Vector3(bx, U.y, rz), 0.005, 0.005, 8);
    for (const ex of [ux0, ux1]) kit.add(new THREE.SphereGeometry(0.009, 12, 10), steel, root, [ex, U.y, rz]);
    const inoxD = V({ color: 0xb8bdc5, rough: 0.3, metal: 0.6, sheen: 0, coat: 0.3, coatRough: 0.2, envI: 0.7, side: THREE.DoubleSide });
    const woodM = V({ color: 0xb98d63, rough: 0.6, sheen: 0.1, coat: 0.15 });
    const darkM = V({ color: 0x2c2f36, rough: 0.5, coat: 0.3 });
    const hang = (i: number, len: number, handleM: THREE.Material, lean: number, head: (g: THREE.Group, y: number) => void) => {
      const g = new THREE.Group();
      g.position.set(ux0 + ((i + 0.5) * (ux1 - ux0)) / 4, U.y, rz + 0.01);
      g.rotation.z = lean;
      root.add(g);
      kit.add(new THREE.TorusGeometry(0.011, 0.0022, 6, 16, Math.PI * 1.4), steel, g, [0, -0.005, -0.008], [0, Math.PI / 2, 0.4], { cast: false });
      kit.add(kit.RB(0.013, len, 0.007, 0.003), handleM, g, [0, -0.018 - len / 2, 0]);
      head(g, -0.018 - len);
    };
    hang(0, 0.19, inox, 0.02, (g, y) => {
      kit.add(new THREE.SphereGeometry(0.034, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), inoxD, g, [0, y - 0.026, 0.004], [Math.PI / 2, 0, 0]);
    });
    hang(1, 0.15, darkM, -0.03, (g, y) => {
      kit.add(kit.RB(0.058, 0.074, 0.004, 0.002), darkM, g, [0, y - 0.035, 0]);
    });
    hang(2, 0.12, inox, 0.015, (g, y) => {
      for (let k = 0; k < 3; k++) {
        const loop = kit.add(new THREE.TorusGeometry(0.02, 0.0016, 6, 24), inox, g, [0, y - 0.036, 0], [0, (k * Math.PI) / 3, 0], { cast: false });
        loop.scale.set(1, 1.9, 1);
      }
    });
    hang(3, 0.17, woodM, -0.02, (g, y) => {
      const bowl = kit.add(new THREE.SphereGeometry(1, 20, 14), woodM, g, [0, y - 0.026, 0]);
      bowl.scale.set(0.023, 0.034, 0.007);
    });
  }
  // salt and pepper, a tin of tea on the side of the hob
  kit.add(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 24), V({ color: 0xd0674c, rough: 0.4, coat: 0.5 }), root, [st.x1 + 0.08, top + 0.065, back + 0.12]);
  kit.add(new THREE.CylinderGeometry(0.016, 0.018, 0.08, 16), V({ color: 0xf4f0e8, rough: 0.4, coat: 0.5 }), root, [x0 + 0.06, top + 0.04, zF - 0.1]);

  // ---------------------------------------------------------------- the fridge (top freezer), Ada's homework on the door
  const F = K.fridge;
  const fridgeM = V({ color: 0xece5d8, rough: FRIDGE_LOOK.rough, sheen: 0.1, coat: FRIDGE_LOOK.coat, coatRough: 0.28, wrap: 0.2, envI: 0.45 });
  // (r3:set2: a soft brushed sheen: fine vertical streaks in the roughness)
  {
    const b = brushed();
    b.repeat.set(3, 1);
    fridgeM.roughnessMap = b;
  }
  const fz1 = F.z1;
  const doorT = 0.05;
  // the cabinet body: solid behind the fridge door, a hollow compartment behind the freezer door
  kit.span(fridgeM, root, F.x0, F.x1, 0.02, F.freezerY + 0.03, back, fz1 - doorT, 0.03);
  kit.span(fridgeM, root, F.x0, F.x0 + 0.03, F.freezerY, F.h, back, fz1 - doorT, 0.012);
  kit.span(fridgeM, root, F.x1 - 0.03, F.x1, F.freezerY, F.h, back, fz1 - doorT, 0.012);
  kit.span(fridgeM, root, F.x0, F.x1, F.h - 0.04, F.h, back, fz1 - doorT, 0.03);
  kit.span(fridgeM, root, F.x0, F.x1, F.freezerY, F.h, back, back + 0.04, 0.012);
  kit.span(V({ color: 0x55565a, rough: 0.6 }), root, F.x0 + 0.02, F.x1 - 0.02, F.freezerY - 0.012, F.freezerY + 0.004, fz1 - doorT - 0.01, fz1 - doorT + 0.002, 0.002, { cast: false });
  // the fridge door (fixed shut)
  const fW = F.x1 - F.x0;
  kit.span(fridgeM, root, F.x0, F.x1, 0.03, F.freezerY - 0.012, fz1 - doorT, fz1, 0.025);
  kit.span(brass, root, F.x0 + 0.04, F.x0 + 0.06, F.freezerY - 0.5, F.freezerY - 0.08, fz1 + 0.012, fz1 + 0.03, 0.009);
  for (const y of [F.freezerY - 0.5, F.freezerY - 0.08]) kit.add(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 10), brass, root, [F.x0 + 0.05, y, fz1 + 0.006], [Math.PI / 2, 0, 0]);
  // the homework and magnets
  {
    const hw = K.homework;
    const sheet = kit.add(new THREE.PlaneGeometry(0.21, 0.275, 6, 8), V({ color: 0xffffff, map: homework(), rough: 0.85, sheen: 0.1, coat: 0, wrap: 0.5, sss: [0.9, 0.85, 0.75], speckle: 0, side: THREE.DoubleSide, envI: 0.2 }), root, [hw[0], hw[1], fz1 + 0.003], [0, 0, 0.04], { cast: false });
    // a gentle curl at the bottom corner
    const gp = sheet.geometry.getAttribute('position');
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), y = gp.getY(i);
      gp.setZ(i, Math.max(0, -y - 0.06) * Math.max(0, x + 0.02) * 0.8);
    }
    sheet.geometry.computeVertexNormals();
    const mag = (x: number, y: number, col: number, shape: 'disc' | 'star' | 'heart') => {
      const m = V({ color: col, rough: 0.35, coat: 0.6 });
      if (shape === 'disc') kit.add(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 24), m, root, [x, y, fz1 + 0.009], [Math.PI / 2, 0, 0]);
      else kit.add(new THREE.CylinderGeometry(0.02, 0.02, 0.012, shape === 'star' ? 5 : 3), m, root, [x, y, fz1 + 0.009], [Math.PI / 2, 0, shape === 'heart' ? Math.PI : 0]);
    };
    mag(hw[0] - 0.098, hw[1] + 0.13, 0xe04a3a, 'disc');
    mag(hw[0] + 0.1, hw[1] + 0.128, 0x2f6fd8, 'star');
    // a takeaway menu low on the fridge door (the beach photo rides the freezer door: below)
    kit.add(new THREE.PlaneGeometry(0.11, 0.19), V({ color: 0xf6f0e2, rough: 0.9, coat: 0, map: menuTex() }), root, [F.x1 - 0.12, 0.62, fz1 + 0.003], [0, 0, 0.03], { cast: false });
    mag(F.x1 - 0.12, 0.71, 0x3a8f5a, 'disc');
    // (r3:set2: Ada's crayon drawing under two magnets, and two sticky notes)
    const paperM = (map: THREE.Texture) => V({ color: 0xffffff, map, rough: 0.9, sheen: 0.1, coat: 0, wrap: 0.5, speckle: 0, envI: 0.2 });
    kit.add(new THREE.PlaneGeometry(0.2, 0.15), paperM(crayon()), root, [F.x0 + 0.24, 0.8, fz1 + 0.003], [0, 0, -0.05], { cast: false });
    mag(F.x0 + 0.155, 0.868, 0xf2c230, 'disc');
    mag(F.x0 + 0.325, 0.858, 0xe04a3a, 'heart');
    kit.add(new THREE.PlaneGeometry(0.072, 0.072), paperM(stickyNote(3, '#f5e27a')), root, [F.x0 + 0.17, 0.6, fz1 + 0.003], [0, 0, 0.07], { cast: false });
    kit.add(new THREE.PlaneGeometry(0.072, 0.072), paperM(stickyNote(8, '#f3b3c4')), root, [F.x1 - 0.11, 0.88, fz1 + 0.003], [0, 0, -0.06], { cast: false });
  }
  // the freezer door on its pivot (hinged on the right edge)
  const freezerPivot = new THREE.Group();
  freezerPivot.position.set(...OPENINGS.freezer.pivot);
  root.add(freezerPivot);
  {
    const h0 = F.freezerY + 0.004, h1 = F.h - 0.005;
    // in pivot space the door spans x from -fW to 0, z from 0 to doorT
    kit.span(fridgeM, freezerPivot, -fW + 0.005, 0, h0, h1, 0, doorT, 0.025);
    // the brass bar low on the door (a top freezer's handle sits where a hand reaches up to it): its grip is
    // OPENINGS.freezer.handles.in, so the two never drift apart
    const bar = OPENINGS.freezer.handles.in!.pos;
    kit.span(brass, freezerPivot, bar[0] - 0.01, bar[0] + 0.01, bar[1] - 0.09, bar[1] + 0.09, doorT + 0.012, doorT + 0.03, 0.009);
    // a photo (Felix and Ada at a beach) under a heart magnet, on the freezer door: it swings with the door
    const px = F.x0 + 0.2 - OPENINGS.freezer.pivot[0];
    kit.add(new THREE.PlaneGeometry(0.1, 0.075), V({ color: 0xffffff, map: photoTex(), rough: 0.3, coat: 0.6 }), freezerPivot, [px, F.h - 0.45, doorT + 0.004], [0, 0, -0.08], { cast: false });
    kit.add(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 3), V({ color: 0xf2c230, rough: 0.35, coat: 0.6 }), freezerPivot, [px, F.h - 0.41, doorT + 0.009], [Math.PI / 2, 0, Math.PI]);
    // the door's inside: a liner and a shelf
    kit.span(V({ color: 0xd9dee3, rough: 0.5, coat: 0.2 }), freezerPivot, -fW + 0.04, -0.04, h0 + 0.04, h1 - 0.04, -0.012, 0.0, 0.01, { cast: false });
    // a door shelf with an ice-pop box and a bag of frozen berries
    kit.span(V({ color: 0xc9d6df, rough: 0.35, coat: 0.4 }), freezerPivot, -fW + 0.05, -0.05, h0 + 0.1, h0 + 0.17, -0.075, -0.012, 0.008, { cast: false });
    kit.span(V({ color: 0xe0563a, rough: 0.5, coat: 0.3 }), freezerPivot, -fW + 0.08, -fW + 0.26, h0 + 0.12, h0 + 0.3, -0.07, -0.02, 0.012, { cast: false });
    kit.span(V({ color: 0x7a4a9a, rough: 0.5, sheen: 0.3, coat: 0.3 }), freezerPivot, -fW + 0.3, -0.1, h0 + 0.12, h0 + 0.24, -0.07, -0.02, 0.025, { cast: false });
  }
  // the freezer's inside: lit white, frost, cartons, a bag of peas, an ice tray
  const freezerGlow = glowMat(0xeaf6ff, 0.0);
  {
    const iy0 = F.freezerY + 0.03, iy1 = F.h - 0.04;
    const iz0 = back + 0.04, iz1 = fz1 - doorT - 0.005;
    kit.span(freezerGlow, root, F.x0 + 0.04, F.x1 - 0.04, iy0, iy1, iz0, iz0 + 0.01, 0.005, { cast: false, receive: false });
    const liner = V({ color: 0xf4f6f8, rough: 0.35, coat: 0.4, envI: 0.4 });
    kit.span(liner, root, F.x0 + 0.03, F.x0 + 0.04, iy0, iy1, iz0, iz1, 0.002, { cast: false });
    kit.span(liner, root, F.x1 - 0.04, F.x1 - 0.03, iy0, iy1, iz0, iz1, 0.002, { cast: false });
    kit.span(liner, root, F.x0 + 0.03, F.x1 - 0.03, iy0 - 0.01, iy0, iz0, iz1, 0.002, { cast: false });
    kit.span(liner, root, F.x0 + 0.03, F.x1 - 0.03, iy1, iy1 + 0.01, iz0, iz1, 0.002, { cast: false });
    kit.span(V({ color: 0xdfe8ef, rough: 0.3, coat: 0.5, transparent: true, opacity: 0.7 }), root, F.x0 + 0.04, F.x1 - 0.04, (iy0 + iy1) / 2, (iy0 + iy1) / 2 + 0.008, iz0, iz1 - 0.02, 0.003, { cast: false });
    // a second carton (the one Felix eats from is the prop), peas, an ice tray
    kit.add(new THREE.CylinderGeometry(0.06, 0.055, 0.12, 28), V({ color: 0xd99a8a, rough: 0.5, coat: 0.3 }), root, [F.x0 + 0.16, iy0 + 0.06, iz0 + 0.2]);
    kit.add(kit.RB(0.16, 0.05, 0.12, 0.022), V({ color: 0x5fae5a, rough: 0.5, sheen: 0.3, coat: 0.3 }), root, [F.x1 - 0.17, iy0 + 0.025, iz0 + 0.25], [0, 0.3, 0.1]);
    kit.add(kit.RB(0.24, 0.035, 0.1, 0.01), V({ color: 0xbfe0f0, rough: 0.2, coat: 0.6, transparent: true, opacity: 0.85 }), root, [(F.x0 + F.x1) / 2, (iy0 + iy1) / 2 + 0.03, iz0 + 0.22]);
  }
  const freezerOpening = new THREE.Vector3((F.x0 + F.x1) / 2, (F.freezerY + F.h) / 2, fz1 - doorT + 0.01);

  return { root, freezerPivot, freezerGlow, flames, flameMat, led, hoodLed, ledPos, hoodPos, freezerOpening };
}

function photoTex() {
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = 150;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 200, 150);
  const gr = g.createLinearGradient(0, 8, 0, 142);
  gr.addColorStop(0, '#8fc3e8');
  gr.addColorStop(0.55, '#d8ecf6');
  gr.addColorStop(0.56, '#3f8fb8');
  gr.addColorStop(0.75, '#e8d4a8');
  g.fillStyle = gr;
  g.fillRect(8, 8, 184, 134);
  g.fillStyle = '#5a3a2a';
  g.beginPath();
  g.arc(80, 78, 12, 0, Math.PI * 2);
  g.arc(112, 92, 8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2f6fd8';
  g.fillRect(70, 90, 20, 34);
  g.fillStyle = '#f2c230';
  g.fillRect(105, 100, 14, 22);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function menuTex() {
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 380;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f6f0e2';
  g.fillRect(0, 0, 220, 380);
  g.fillStyle = '#d0674c';
  g.fillRect(0, 0, 220, 70);
  g.fillStyle = '#ffffff';
  g.font = '800 34px "Inter Tight", Arial, sans-serif';
  g.fillText('NOODLES', 22, 48);
  g.fillStyle = 'rgba(40,40,50,0.4)';
  for (let i = 0; i < 9; i++) g.fillRect(20, 100 + i * 28, 150 - ((i * 31) % 60), 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
