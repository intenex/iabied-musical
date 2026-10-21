/**
 * THE KITCHEN'S LAYOUT: pure data and tiny helpers (no three.js scene, no DOM),
 * shared by the Designer Toy set (set.ts), the toy characters (look-toy) and
 * Lumen (the lamp-off look, which redraws this same room in lines of light).
 *
 * ── UNITS AND AXES ──────────────────────────────────────────────────────
 *   Life-size metres. Floor y = 0, +y up. The table is centred on the origin.
 *   The master wide looks from +z toward -z: +x is screen right, -z is the
 *   back (the window wall, the only outside wall: the city is out there).
 *   yaw = the direction a person faces, atan2(dx, dz): 0 = +z (toward the
 *   camera side), +π/2 = +x, -π/2 = -x, π = -z (toward the window wall).
 *   Furniture is sized for the toy characters (seat 0.40, table 0.63); the
 *   architecture is life-size (counters 0.90, doors 2.05).
 *
 * ── THE PLAN (seen from above, the master camera at the bottom) ─────────
 *
 *          z = -2.30  back wall: WINDOW (centre x -0.75) │ counter·sink │ stove │ FRIDGE
 *      ┌──────────────[======window======]───[cntr][stove][fridge]┐
 *      │                 window mark         counter stove freezer │
 *  hall│DOORWAY                 table mark (behind the table)       DOOR│porch → landing
 *  ←───┤ (left wall,      June ▣ [  TABLE  ] ▣ Felix          (right wall,├── outside
 *      │  x = -2.10)                                         x = +2.30)  │
 *      │                                                                 │
 *      └───────────────── z = +3.00 camera-side wall ────────────────────┘
 *
 *   Everything Felix does while talking to June (counter, stove, freezer,
 *   door) is on his side (+x), so June, who faces +x, faces him and both faces
 *   read from the master. The window (the show's clock) is behind June; the
 *   kitchen is behind Felix; the hall to Ada's room opens behind June, the
 *   front door behind Felix. Singles on June see the window and the hall;
 *   singles on Felix see the kitchen and the door.
 *
 * ── WHAT'S HERE ─────────────────────────────────────────────────────────
 *   ROOM, TABLE, SEAT_Y, CHAIR, SEATS        architecture and furniture
 *   MARK_POS, MARK_SLOTS                      every blocking mark (x, z, yaw)
 *   WINDOW, DOOR, DOORWAY, HALL, PORCH        openings
 *   KITCHEN (counter, sink, stove, fridge)    footprints
 *   PENDANT, LAMP_SWITCH, LAMP_WALL_SWITCH    the lamp, its (decorative) pull cord's bead, its wall switch
 *   PROP_REST, PROP_DROP, dropSpot()          where props sit
 *   LOOK_AT                                   eye targets for marks and fixed things
 *   OBSTACLES, walkPath(), pathAt()           walking around the furniture
 *   CAMERAS                                   the master wide and area wides (16:9 and 9:16)
 *   CLOCK                                     the night's light schedule (hours after midnight)
 */

export type XZ = [number, number];
export type XYZ = [number, number, number];
export interface MarkPos {
  x: number;
  z: number;
  /** the direction someone standing there faces (atan2(dx, dz)) */
  yaw: number;
}

const PI = Math.PI;

// ─────────────────────────────────────────────────────────────── the room
export const ROOM = {
  /** interior faces of the walls */
  left: -2.1,
  right: 2.3,
  back: -2.3,
  front: 3.0,
  ceiling: 2.6,
  /** the back (outside) wall is thick: the window sits in a deep reveal */
  backThick: 0.3,
  wallThick: 0.12,
  skirting: 0.09,
} as const;

// ─────────────────────────────────────────────────────────────── table and chairs
export const SEAT_Y = 0.4;
export const TABLE = {
  cx: 0,
  cz: 0,
  /** the top surface (props sit on it, forearms rest on it) */
  top: 0.63,
  thick: 0.038,
  /** size along x (June ↔ Felix) and z */
  w: 1.1,
  d: 0.78,
  radius: 0.06,
  /** [x0, z0, x1, z1] of the top */
  rect: [-0.55, -0.39, 0.55, 0.39] as [number, number, number, number],
  /** legs inset from the corners */
  legInset: 0.045,
} as const;

/** chair proportions (look-toy's numbers) */
export const CHAIR = {
  seatW: 0.44,
  seatD: 0.42,
  seatThick: 0.035,
  backTop: 0.82,
  /** the footrest rung's height */
  rung: 0.16,
} as const;

/** how far each chair is turned from facing the other toward the camera side (rad): the two-shot is cheated open */
export const CHEAT = 0.35;

export interface Seat {
  /** the pelvis point on the seat (the figure origin when seated) */
  hip: XYZ;
  /** the direction the seated character faces (the cheat is baked in) */
  yaw: number;
  /** where they stand before sitting / after standing (between the chair and the table edge) */
  front: XZ;
  /** the chair itself: centre of the seat on the floor plan, and its yaw (same as the sitter's) */
  chair: { x: number; z: number; yaw: number };
}

const seat = (x: number, z: number, yaw: number): Seat => ({
  hip: [x, SEAT_Y, z],
  yaw,
  front: [x + Math.sin(yaw) * 0.1, z + Math.cos(yaw) * 0.1],
  // the seat's centre sits a little behind the hip point (the pelvis is toward the seat's front half)
  chair: { x: x - Math.sin(yaw) * 0.02, z: z - Math.cos(yaw) * 0.02, yaw },
});

export const SEATS: Record<'chair-june' | 'chair-felix', Seat> = {
  'chair-june': seat(-0.72, 0.06, PI / 2 - CHEAT),
  'chair-felix': seat(0.72, 0.06, -PI / 2 + CHEAT),
};

// ─────────────────────────────────────────────────────────────── openings
/** the window in the back wall (the show's clock): steel frame, 3 columns × 2 rows, the lower middle casement opens outward */
export const WINDOW = {
  wallZ: ROOM.back,
  /** the glass plane (in the reveal) */
  glassZ: ROOM.back - 0.2,
  x0: -1.65,
  x1: 0.15,
  /** sill and head heights */
  y0: 0.9,
  y1: 2.3,
  cx: -0.75,
  /** mullion x positions and the transom height */
  mullions: [-1.05, -0.45],
  transom: 1.86,
  frame: 0.045,
  /** the casement that opens: lower middle pane, hinged on its left edge, swings outward */
  sash: { x0: -1.05, x1: -0.45, y0: 0.9, y1: 1.86, hinge: 'left' as const, openAngle: 1.05 },
  sillDepth: 0.26,
} as const;

/** the front door in the right wall, opening inward; hinged on its back edge so the open leaf never blocks the master's view of the landing */
export const DOOR = {
  wallX: ROOM.right,
  z0: -1.15,
  z1: -0.25,
  height: 2.05,
  /** hinge axis (x, z) and which way it swings: the leaf turns from along the wall to pointing -x */
  hinge: [ROOM.right - 0.02, -1.15] as XZ,
  leafW: 0.88,
  leafThick: 0.045,
  /** fully open angle (rad); the leaf's closed direction is +z from the hinge, open rotates it toward -x */
  openAngle: 1.75,
  /** door opening/closing time (s) */
  swing: 0.9,
} as const;

/** the building's landing beyond the front door (the "porch" mark): a corridor running along z */
export const PORCH = { x0: ROOM.right + ROOM.wallThick, x1: 4.3, z0: -2.2, z1: 1.8, ceiling: 2.5 } as const;

/** the doorway to the hall (no door: a cased opening) in the left wall */
export const DOORWAY = { wallX: ROOM.left, z0: -1.2, z1: -0.3, height: 2.05 } as const;

/** the hall behind the doorway, running -x to Ada's door at its end */
export const HALL = {
  x0: -4.7,
  x1: ROOM.left - ROOM.wallThick,
  z0: DOORWAY.z0,
  z1: DOORWAY.z1,
  ceiling: 2.5,
  /** Ada's door at the end of the hall (facing +x, ajar, a nightlight behind it) */
  adaDoor: { x: -4.7, zc: (DOORWAY.z0 + DOORWAY.z1) / 2, w: 0.8, h: 2.0 },
} as const;

// ─────────────────────────────────────────────────────────────── the kitchen run (back wall, Felix's side)
export const KITCHEN = {
  counterTop: 0.9,
  depth: 0.62,
  /** the run along the back wall: x0..x1, from the wall to its front face at zFront */
  x0: 0.25,
  x1: ROOM.right,
  zFront: ROOM.back + 0.62,
  /** the counter (where Felix makes a sandwich), with the sink at its left end */
  counter: { x0: 0.25, x1: 0.95 },
  sink: { x0: 0.3, x1: 0.68 },
  board: [0.8, 0.9, -1.95] as XYZ,
  /**
   * the gas hob with the kettle: the front burners 17 cm in from the counter's front, as a real hob's (at 27 cm the kettle
   * on the front-left one was out of June's reach from the stove mark: 14's put-down at 1.20 s stopped 26 cm short; toy-cast,
   * the director), the back ones 16 cm off the wall
   */
  stove: { x0: 0.95, x1: 1.6, burner: [1.27, 0.9, -1.85] as XYZ },
  /** the tall fridge in the corner (top freezer), door facing +z, hinged on the right */
  fridge: { x0: 1.62, x1: ROOM.right - 0.02, z0: ROOM.back, z1: ROOM.back + 0.68, h: 1.86, freezerY: 1.3, hinge: 'right' as const },
  /** Ada's homework sheet on the fridge door ("PRIME NUMBERS"), centre */
  homework: [1.9, 1.12, ROOM.back + 0.69] as XYZ,
  /** the open shelf above the counter and the hood over the stove */
  shelfY: 1.55,
} as const;

// ─────────────────────────────────────────────────────────────── dressing (visible furniture beyond the kitchen run)
/** things the toy set builds that Lumen may redraw: centres / extents in world metres */
export const DRESSING = {
  /** the wall clock (live hands: the show's time) on the left wall's back section, facing +x */
  clock: { pos: [ROOM.left + 0.03, 1.9, -1.78] as XYZ, r: 0.17, facing: PI / 2 },
  /** the round rug under the table */
  rug: { cx: 0, cz: 0.05, rx: 1.35, rz: 1.05 },
  /** the open oak shelf over the counter, and the hood over the stove */
  shelf: { x0: 0.28, x1: 0.95, y: KITCHEN.shelfY, z0: ROOM.back, z1: ROOM.back + 0.26 },
  // (its underside 73 cm over the hob, y0 1.63: at 1.58 June's head went 3.7 cm into its front edge as she bent to the
  // front burner, 14 at 0.9-1.4 s; the director, 2026-10-11)
  hood: { x0: 0.98, x1: 1.58, y0: 1.63, y1: 1.78, z0: ROOM.back, z1: ROOM.back + 0.48 },
  /** a second, higher shelf over the counter (cookbooks, a plant) and a basket on the fridge */
  shelf2: { x0: 0.28, x1: 0.92, y: 2.0, z0: ROOM.back, z1: ROOM.back + 0.24 },
  fridgeTop: { x: 1.95, y: KITCHEN.fridge.h, z: ROOM.back + 0.34 },
  /** the tall corner plant (left of the window) */
  plant: { x: -1.9, z: -2.1, h: 1.7 },
  /** the radiator under the window */
  radiator: { x0: WINDOW.x0 + 0.15, x1: WINDOW.x1 - 0.15, y0: 0.12, y1: 0.7, z: ROOM.back + 0.06 },
  /** coat hooks by the front door (right wall, camera side of the door) and the shoe bench under them */
  hooks: { x: ROOM.right - 0.02, z0: 0.05, z1: 1.0, y: 1.62 },
  bench: { x0: ROOM.right - 0.36, x1: ROOM.right, z0: 0.05, z1: 1.0, h: 0.45 },
  /** open oak shelves on the left wall (June's side, behind her in her singles): plants, books, a radio */
  leftShelf: { x: ROOM.left, z0: 0.12, z1: 1.3, ys: [1.22, 1.64], depth: 0.22 },
  /** a warm wall sconce on the right wall, between the front door and the coat hooks */
  sconce: { x: ROOM.right, y: 1.9, z: 0.0 },
  /** light switches beside the hall doorway and the front door */
  switches: [
    [ROOM.left + 0.005, 1.1, -0.12],
    [ROOM.right - 0.005, 1.1, -0.08],
  ] as XYZ[],
  /** the low sideboard on the camera-side wall, with art above it, and a bookcase */
  sideboard: { x0: -1.6, x1: 0.6, z0: ROOM.front - 0.45, z1: ROOM.front, h: 0.78 },
  bookcase: { x0: 0.95, x1: 1.85, z0: ROOM.front - 0.34, z1: ROOM.front, h: 1.95 },
  art: [
    { x: -0.95, y: 1.55, z: ROOM.front - 0.01, w: 0.6, h: 0.8 },
    { x: -0.15, y: 1.45, z: ROOM.front - 0.01, w: 0.45, h: 0.6 },
  ],
} as const;

// ─────────────────────────────────────────────────────────────── the marks
export const MARK_POS: Record<string, MarkPos> = {
  'chair-june': { x: SEATS['chair-june'].hip[0], z: SEATS['chair-june'].hip[2], yaw: SEATS['chair-june'].yaw },
  'chair-felix': { x: SEATS['chair-felix'].hip[0], z: SEATS['chair-felix'].hip[2], yaw: SEATS['chair-felix'].yaw },
  /** standing at the table: on its window side, facing the camera (never between the master and the table); 0.31 m
   *  off its back edge, so a kettle set down on the trivet (kettle@table) is a bent-arm reach, not a stretch */
  table: { x: -0.1, z: -0.62, yaw: 0 },
  /** just inside the front door, facing into the room */
  door: { x: 1.82, z: -0.7, yaw: -PI / 2 },
  /** on the landing outside the open door, facing in */
  porch: { x: 2.85, z: -0.7, yaw: -PI / 2 },
  /** in the hall doorway, facing into the room */
  doorway: { x: -2.02, z: -0.75, yaw: PI / 2 },
  /** at the window: the same spot as its first slot (MARK_SLOTS), so nobody slides over when a second person joins */
  window: { x: -1.2, z: -1.88, yaw: PI },
  counter: { x: 0.62, z: -1.36, yaw: PI },
  /** at the hob (14, 15): 0.18 m off the counter's front, so a hand reaches the front burner (at z -1.36 it fell 26 cm short) */
  stove: { x: 1.27, z: -1.5, yaw: PI },
  /** at the freezer = where you work its door from (its swing passes in front of the fridge, so nobody stands there) */
  freezer: { x: 1.47, z: -1.32, yaw: 2.52 },
  fridge: { x: 1.92, z: -1.22, yaw: PI },
  // where someone stands to work an opening by its handle, clear of the leaf's swing (set-openings.ts)
  /**
   * the front door's latch side, inside: the room-side lever within reach, the swing passing in front; 0.4 m in from
   * the right wall, so a head turned to the porch through the ajar gap (10) clears the leaf's edge and the feet clear
   * the entry bench (at x 1.96 the head was 1.3-2.4 cm into the leaf)
   */
  'door-handle': { x: 1.86, z: -0.06, yaw: 2.35 },
  /** holding the fully open front door by its free edge (0.26 m away), the body just beyond the leaf's swing, 0.42 m
   *  from the lane out between the table and the door (at z -1.08 his arm met Ada's head as she passed in 20); the
   *  closing leaf first sweeps toward this spot, so whoever lets go steps back from it */
  'door-hold': { x: 1.2, z: -1.16, yaw: 2.3 },
  /** in front of the radiator, right of the window's middle: the casement's handle (its right edge) ahead and to the
   *  left, room beside you for someone at the `window` mark */
  'window-handle': { x: -0.42, z: -2.02, yaw: PI },
  /** left of the fridge, in front of the stove's end: the freezer's bar within reach, its swing beside */
  'freezer-handle': { x: 1.47, z: -1.32, yaw: 2.52 },
  /** facing the lamp's wall switch beside the hall doorway (DRESSING.switches[0]), a bent arm's reach from it (0.41 m
   *  from the shoulder): clear of the doorway's lane, June's box on the floor and the left shelf */
  'lamp-switch': { x: -1.72, z: -0.04, yaw: -PI / 2 },
  // offstage
  outside: { x: 3.4, z: 1.3, yaw: 0 },
  hall: { x: -3.2, z: -0.75, yaw: PI / 2 },
};

/**
 * marks two people can share: the second person stands at slot 1 (e.g. Felix beside June at the window).
 * At the window the two slots are 1.0 m apart, a talking distance when they turn to each other (06): at 0.68 m every
 * landscape three-quarter single had the other's head in a quarter to two-fifths of the frame; at 1.0 m it is out of
 * the 16:9 frame. Slot 0 stands in front of the left pane (0.48 m from the corner plant), slot 1 in front of the right
 * pane's right half (0.45 m from the counter's end), both 0.28 m and more in front of the radiator. The casement's
 * handle is reached from `window-handle` only (0.46 m; the engine walks there to open or close it; 0.23 m from slot 1).
 */
export const MARK_SLOTS: Record<string, XZ[]> = {
  window: [
    [-1.2, -1.88],
    [-0.2, -1.96],
  ],
  // (slot 0 is the `table` mark: 23 cm back from the table's back edge, where a hand reaches the back of the table top;
  // at 31 cm June's put-down of the box in 01 fell 9 cm short; at 19 cm 06's opening master stood by the left shelf;
  // centred on box@table, so the box lands square in front of her, not to her right)
  table: [
    [-0.1, -0.62],
    [-0.45, -0.85],
  ],
};

/**
 * a mark's first spot for one actor, where it differs from MARK_SLOTS[mark][0]. The table: June's is centred on box@table
 * (01's box put-down) with the trivet to her left (16's kettle); Felix stands where he stood when 03-07 were released
 * (0.05, -0.70): at June's spot his back and the sandwich (03, 25.6-37.6 and 48.4-50.5 s) or the carton (05, 47.6-52.9 s)
 * filled a third of June's singles (QA other-in-single 29-37%; bisected to d526b904), and 8 cm nearer the table his own
 * single in 03 (37.7-48.4 s) tightened to a close with the cord's bead on his forehead (bisected to d1f8ba2c)
 */
export const MARK_ACTOR: Record<string, Record<string, XZ>> = {
  // (June 4 cm nearer the table than the slot, z -0.58: from -0.62 the box's side grips were ~0.70 m from her shoulders at
  // 01's put-down and her standing arms reach ~0.55 m, so the reach leant its last few cm in one frame, 28.2 s; at -0.54
  // her thighs met the table's edge as she stood there)
  table: { FELIX: [0.05, -0.7], JUNE: [-0.1, -0.58] },
  // Felix at the hob (15: he goes to it to turn the shrieking kettle off) stands where the mark was, 0.32 m off the
  // counter: at the mark's 0.18 (for June's reach to the burner in 14) his arm rested 8 cm into the counter's top
  stove: { FELIX: [1.27, -1.36] },
};

/** a mark's position for the n-th person there (`who`: the actor, for their own first spot, MARK_ACTOR) */
export function markSpot(mark: string, n = 0, who?: string): MarkPos {
  const m = MARK_POS[mark] ?? MARK_POS.table;
  const a = n === 0 && who ? MARK_ACTOR[mark]?.[who] : undefined;
  if (a) return { x: a[0], z: a[1], yaw: m.yaw };
  const s = MARK_SLOTS[mark]?.[n];
  return s ? { x: s[0], z: s[1], yaw: m.yaw } : m;
}

// ─────────────────────────────────────────────────────────────── the lamp
export const PENDANT = {
  x: 0,
  z: 0,
  /** the shade's rim (bottom) and the bulb */
  rimY: 1.82,
  bulbY: 1.86,
  shadeR: 0.27,
  shadeH: 0.2,
  cordTop: ROOM.ceiling,
} as const;
/**
 * the bead of the lamp's pull cord: decoration (the lamp is switched at the wall beside the hall doorway, the
 * `lamp-switch` mark): inside the shade's rim on June's side, 5 cm under the rim. It hung at 1.6 m (out of the table
 * singles), at the height of a standing head: in 14's OTS on June walking to the table (12.79-14.67) it sat on her bun
 * and hairline like a bobble in both aspects, and no framing of that shot clears it short of a new camera (a lower or
 * a sideways lens moved it only to the bun's edge). Up under the rim it reads as the pull chain's end and stays above
 * standing heads
 */
export const LAMP_SWITCH: XYZ = [-0.24, 1.77, -0.08];
/** the lamp's wall switch beside the hall doorway: the rocker plate's centre on the wall (the hand's target from the
 *  `lamp-switch` mark) */
export const LAMP_WALL_SWITCH: XYZ = [ROOM.left + 0.005, 1.1, -0.12];

// ─────────────────────────────────────────────────────────────── props
export type PropName = 'letter' | 'box' | 'glass' | 'phone' | 'sandwich' | 'carton' | 'spoon' | 'kettle' | 'mug' | 'mug2' | 'laptop' | 'plate';

export interface PropSpot {
  pos: XYZ;
  yaw: number;
}

const T = TABLE.top;
/** where each prop rests when nobody holds it (the set adjusts some by the clock: see set-props.ts) */
export const PROP_REST: Record<PropName, PropSpot> = {
  /** June's laptop in front of her, the screen facing her (-x), angled a touch to the camera */
  laptop: { pos: [-0.3, T, 0.05], yaw: -PI / 2 + 0.2 },
  /** June's desk box: on the floor beside her chair once the night is under way (set down on the table in 01: see PROP_DROP) */
  box: { pos: [-1.42, 0, -0.5], yaw: 0.4 },
  /**
   * Felix's glass of water: on the camera side (always in the master), within his seated leaning reach (at (0.22, 0.31)
   * it was 8 cm beyond it), clear of where his left hand rests (at (0.30, 0.30) the hand met it), its base 1 cm inside
   * the table's front edge
   */
  glass: { pos: [0.29, T, 0.345], yaw: 0 },
  /** the offer letter, flat in front of Felix, its foot toward him (it reads right for him; his grip corner is near his left) */
  letter: { pos: [0.26, T, -0.03], yaw: PI / 2 + 0.3 },
  /**
   * Felix's phone, face down by his right hand (within his reach, clear of his mug): 4 cm back from the letter's corner
   * (it sat right under the corner he pinches to set the letter down in 01, 28.43 s: the hand was held off it and stopped
   * short), 0.5 cm clear of the plate's rim and 1 cm in from the table's right edge (at x 0.50 it hung 3 cm off it)
   */
  phone: { pos: [0.46, T, -0.21], yaw: -PI / 2 + 0.1 },
  /**
   * Felix's mug (terracotta) back on his right, June's (white) back on her left: both clear of where their forearms rest
   * (Felix's at the back beyond his plate: anywhere by his right elbow it sits under his arm as he reaches to the plate;
   * 0.16 m from the trivet's kettle, 16 on)
   */
  mug: { pos: [0.13, T, -0.33], yaw: 2.2 },
  mug2: { pos: [-0.42, T, -0.22], yaw: 0.6 },
  /**
   * the sandwich on its plate (from 12:33): back on Felix's right, in reach from his chair so his put-down (04) lands on
   * it, and clear of where his hands rest on the table (between them it sat under his fingers all night); 0.11 m past
   * the letter's far edge, clear of his phone
   */
  sandwich: { pos: [0.3, T + 0.012, -0.27], yaw: 0.4 },
  plate: { pos: [0.3, T, -0.27], yaw: 0.4 },
  /**
   * the ice-cream carton (from 12:58) and its spoon: the spoon just past June's right fingertips, in her reach from her
   * chair (09 picks it up for the game show; at (-0.25, 0.32) it was 0.54 m from her hip and leapt 8.5 cm to her hand)
   */
  carton: { pos: [-0.08, T, 0.31], yaw: 0.3 },
  spoon: { pos: [-0.3, T, 0.35], yaw: 1.35 },
  /** the kettle on the hob */
  kettle: { pos: [KITCHEN.stove.burner[0], KITCHEN.counterTop + 0.056, KITCHEN.stove.burner[2]], yaw: 0.4 },
};

// look-dev: &toyrest=plate:x,z;mug:x,z[,yaw] moves rest spots for an A/B (the plate carries its sandwich), and
// &toymark=door-handle:x,z[,yaw] moves a mark (the look's placement only; the engine's walk timings stay); with
// `render/toy-qa.ts --q '&toyrest=…'` it tries a layout against the whole scene before it is committed
if (typeof location !== 'undefined') {
  for (const kv of (new URLSearchParams(location.search).get('toymark') ?? '').split(';').filter(Boolean)) {
    const [k, v] = kv.split(':');
    const [x, z, yaw] = v.split(',').map(Number);
    // (table@JUNE:x,z sets one actor's own first spot, MARK_ACTOR)
    if (k.includes('@')) {
      const [mk, who] = k.split('@');
      (MARK_ACTOR[mk] ??= {})[who] = [x, z];
      continue;
    }
    const m = MARK_POS[k];
    if (m) MARK_POS[k] = { x, z, yaw: yaw !== undefined && !Number.isNaN(yaw) ? yaw : m.yaw };
  }
  for (const kv of (new URLSearchParams(location.search).get('toyrest') ?? '').split(';').filter(Boolean)) {
    const [k, v] = kv.split(':');
    const [x, z, yaw] = v.split(',').map(Number);
    const r = PROP_REST[k as PropName];
    r.pos = [x, r.pos[1], z];
    if (yaw !== undefined && !Number.isNaN(yaw)) r.yaw = yaw;
    if (k === 'plate') PROP_REST.sandwich.pos = [x, PROP_REST.sandwich.pos[1], z];
  }
}
/** where a prop lands when an actor drops it at a mark (else at PROP_REST) */
export const PROP_DROP: Record<string, PropSpot> = {
  // the kettle set down at the table (scene 16, after pouring): on a trivet at the back middle, a little to the left of
  // the `table` mark, within a bent-arm reach (the trivet's edge just inside the table's back edge; to her right her
  // arm crossed into her chest)
  'kettle@table': { pos: [-0.17, T + 0.012, -0.27], yaw: 2.4 },
  'kettle@stove': PROP_REST.kettle,
  // the box set down by June as she arrives (scene 01): her end of the table, back corner, the plant toward the back
  // (a two-handed prop's drop yaw = the carrier's facing at that mark + π: the box's front faces June as she sets it down)
  // back middle of the table (01 only; the director's call), square to June at the `table` mark (its front toward her),
  // its back wall 1 cm inside the back edge, as near in front of her as Felix's mug (0.13, -0.33) allows (0.41 m)
  'box@table': { pos: [-0.1, T, -0.24], yaw: PI },
  // a sandwich put down at the counter
  'sandwich@counter': { pos: [0.75, KITCHEN.counterTop + 0.012, -1.98], yaw: 0.2 },
  'carton@freezer': { pos: [0.55, KITCHEN.counterTop, -2.0], yaw: 0.3 },
};

// look-dev: &toydrop=kettle@table:x,z[,yaw] moves a drop spot (an A/B before it is committed)
if (typeof location !== 'undefined')
  for (const kv of (new URLSearchParams(location.search).get('toydrop') ?? '').split(';').filter(Boolean)) {
    const [k, v] = kv.split(':');
    const [x, z, yaw] = v.split(',').map(Number);
    const d = PROP_DROP[k];
    if (d) PROP_DROP[k] = { pos: [x, d.pos[1], z], yaw: yaw !== undefined && !Number.isNaN(yaw) ? yaw : d.yaw };
  }

/** the spot a dropped prop lands on: the actor's mark decides (the table, the counter, the hob), else its resting spot */
export function dropSpot(prop: string, mark?: string): PropSpot {
  const key = `${prop}@${mark === 'chair-june' || mark === 'chair-felix' ? 'table' : mark}`;
  return PROP_DROP[key] ?? PROP_REST[prop as PropName] ?? { pos: [0, T, 0], yaw: 0 };
}

// ─────────────────────────────────────────────────────────────── eye targets
/** world points to look at for marks and fixed things (props that move: ask the set, set.targetWorld(name)) */
export const LOOK_AT: Record<string, XYZ> = {
  window: [-0.75, 1.55, -3.4],
  door: [ROOM.right, 1.55, -0.7],
  porch: [2.85, 1.6, -0.7],
  doorway: [ROOM.left, 1.3, -0.75],
  hall: [-4.6, 1.0, -0.75],
  homework: KITCHEN.homework,
  fridge: [1.95, 1.2, ROOM.back + 0.68],
  freezer: [1.95, 1.55, ROOM.back + 0.68],
  stove: [1.27, 1.02, -1.85],
  counter: [0.7, 0.95, -1.95],
  table: [0, T, 0],
  lamp: [PENDANT.x, PENDANT.rimY, PENDANT.z],
  outside: [3.4, 1.6, 1.3],
};

// ─────────────────────────────────────────────────────────────── walking
/** obstacles on the floor plan, as rects [x0, z0, x1, z1] (the walker keeps a body radius away) */
export const OBSTACLES: { name: string; rect: [number, number, number, number] }[] = [
  { name: 'table', rect: [...TABLE.rect] },
  { name: 'kitchen', rect: [KITCHEN.x0, ROOM.back, KITCHEN.x1, KITCHEN.zFront] },
  { name: 'fridge', rect: [KITCHEN.fridge.x0, ROOM.back, KITCHEN.fridge.x1, KITCHEN.fridge.z1] },
  { name: 'radiator', rect: [WINDOW.x0 + 0.1, ROOM.back, WINDOW.x1 - 0.1, ROOM.back + 0.1] },
  { name: 'sideboard', rect: [DRESSING.sideboard.x0, DRESSING.sideboard.z0, DRESSING.sideboard.x1, DRESSING.sideboard.z1] },
  { name: 'bookcase', rect: [DRESSING.bookcase.x0, DRESSING.bookcase.z0, DRESSING.bookcase.x1, DRESSING.bookcase.z1] },
  { name: 'bench', rect: [DRESSING.bench.x0, DRESSING.bench.z0, DRESSING.bench.x1, DRESSING.bench.z1] },
  { name: 'plant', rect: [-2.1, -2.3, -1.68, -1.9] },
  { name: 'box', rect: [-1.62, -0.7, -1.22, -0.3] },
];
/** the body radius a walker keeps from obstacles and walls */
export const BODY_R = 0.26;

/** portals a walk to an offstage mark passes through: [inside, outside] */
const PORTALS: Record<string, XZ[]> = {
  porch: [
    [1.85, -0.7],
    [2.5, -0.7],
  ],
  outside: [
    [1.85, -0.7],
    [2.6, -0.7],
    [3.0, 0.2],
  ],
  // (in through the hall doorway on its back half: the lane along z -0.75 skimmed June's box on the floor by 5 cm, and Ada
  // crossing to the front door in 20 caught it with her shin)
  hall: [
    [-1.85, -0.92],
    [-2.4, -0.75],
  ],
  doorway: [[-1.75, -0.92]],
};

/** which opening a portal mark lies beyond: the hall doorway (left wall) or the front door (right wall) */
const PORTAL_SIDE: Record<string, string> = { hall: 'hall', doorway: 'hall', porch: 'landing', outside: 'landing' };

const inside = (p: XZ) => p[0] > ROOM.left + BODY_R - 0.05 && p[0] < ROOM.right - BODY_R + 0.05 && p[1] > ROOM.back && p[1] < ROOM.front;

function segHitsRect(a: XZ, b: XZ, r: [number, number, number, number], pad: number): boolean {
  const x0 = r[0] - pad, z0 = r[1] - pad, x1 = r[2] + pad, z1 = r[3] + pad;
  // Liang–Barsky clip
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const p = [-dx, dx, -dz, dz];
  const q = [a[0] - x0, x1 - a[0], a[1] - z0, z1 - a[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
  }
  return t1 - t0 > 1e-4;
}
/** distance from a point to a rect (0 inside) */
const rectDist = (p: XZ, r: [number, number, number, number]) => Math.hypot(Math.max(r[0] - p[0], 0, p[0] - r[2]), Math.max(r[1] - p[1], 0, p[1] - r[3]));
const ptInRect = (p: XZ, r: [number, number, number, number], pad: number) => p[0] > r[0] - pad && p[0] < r[2] + pad && p[1] > r[1] - pad && p[1] < r[3] + pad;

/** chairs are obstacles too, except the walker's own (sitting in / standing up from it) */
function chairRect(id: 'chair-june' | 'chair-felix'): [number, number, number, number] {
  const c = SEATS[id].chair;
  const h = 0.24;
  return [c.x - h, c.z - h, c.x + h, c.z + h];
}

// ─────────────────────────────────────────────────────────────── solids (for the camera)
/** a solid in the room: its footprint on the floor plan and its height range */
export interface Solid {
  name: string;
  /** [x0, z0, x1, z1] */
  rect: [number, number, number, number];
  y0: number;
  y1: number;
}

/** a chair's footprint at rest, stretched along its facing by the slide-out (perform's CHAIR_OUT, up to ~0.35 m) */
function chairSolid(id: 'chair-june' | 'chair-felix'): Solid {
  const r = chairRect(id);
  const c = SEATS[id].chair;
  const dx = -Math.sin(c.yaw) * 0.35, dz = -Math.cos(c.yaw) * 0.35;
  return { name: id, rect: [Math.min(r[0], r[0] + dx), Math.min(r[1], r[1] + dz), Math.max(r[2], r[2] + dx), Math.max(r[3], r[3] + dz)], y0: 0, y1: CHAIR.backTop };
}

/**
 * EVERY SOLID IN THE ROOM with its height, for cameras: a shot plan must never put the camera inside one of these
 * (an OTS behind Felix at the counter once stood inside the kitchen units and rendered black). Each is a floor
 * rect with a y range; `insideSolid()` tests a point. The furniture, the kitchen run and what stands on it, the
 * wall units, the pendant and the box on the floor are here; the walls themselves are the room box (ROOM), and the
 * props on the table are not (they're small and move).
 */
export const SOLIDS: Solid[] = [
  { name: 'table', rect: [...TABLE.rect], y0: 0, y1: TABLE.top },
  chairSolid('chair-june'),
  chairSolid('chair-felix'),
  // the counter and hob run (the stone top, the grates and the kettle stand a little proud of it)
  { name: 'counter', rect: [KITCHEN.x0, ROOM.back, KITCHEN.fridge.x0, KITCHEN.zFront + 0.03], y0: 0, y1: KITCHEN.counterTop + 0.3 },
  { name: 'fridge', rect: [KITCHEN.fridge.x0, ROOM.back, KITCHEN.fridge.x1, KITCHEN.fridge.z1 + 0.03], y0: 0, y1: KITCHEN.fridge.h + 0.22 },
  // the open freezer door stands out to KITCHEN.fridge.z1 + 0.45 at head height while it's open (OPENINGS.freezer, 45°)
  { name: 'freezer-swing', rect: [KITCHEN.fridge.x0, KITCHEN.fridge.z1, KITCHEN.fridge.x1, KITCHEN.fridge.z1 + 0.48], y0: KITCHEN.fridge.freezerY, y1: KITCHEN.fridge.h },
  // the wall units: the oak shelves with the jars and plants on them, the hood and its chimney
  { name: 'shelf', rect: [DRESSING.shelf.x0, DRESSING.shelf.z0, DRESSING.shelf.x1, DRESSING.shelf.z1 + 0.04], y0: DRESSING.shelf.y - 0.07, y1: DRESSING.shelf.y + 0.32 },
  { name: 'shelf2', rect: [DRESSING.shelf2.x0, DRESSING.shelf2.z0, DRESSING.shelf2.x1, DRESSING.shelf2.z1 + 0.04], y0: DRESSING.shelf2.y - 0.07, y1: DRESSING.shelf2.y + 0.32 },
  { name: 'hood', rect: [DRESSING.hood.x0, DRESSING.hood.z0, DRESSING.hood.x1, DRESSING.hood.z1], y0: DRESSING.hood.y0 - 0.02, y1: DRESSING.hood.y1 },
  { name: 'chimney', rect: [DRESSING.hood.x0 + 0.16, ROOM.back, DRESSING.hood.x1 - 0.16, ROOM.back + 0.26], y0: DRESSING.hood.y1, y1: ROOM.ceiling },
  { name: 'radiator', rect: [DRESSING.radiator.x0, ROOM.back, DRESSING.radiator.x1, DRESSING.radiator.z + 0.08], y0: DRESSING.radiator.y0, y1: DRESSING.radiator.y1 },
  { name: 'plant', rect: [-2.1, -2.3, -1.68, -1.9], y0: 0, y1: DRESSING.plant.h },
  { name: 'sideboard', rect: [DRESSING.sideboard.x0, DRESSING.sideboard.z0, DRESSING.sideboard.x1, DRESSING.sideboard.z1], y0: 0, y1: DRESSING.sideboard.h },
  { name: 'bookcase', rect: [DRESSING.bookcase.x0, DRESSING.bookcase.z0, DRESSING.bookcase.x1, DRESSING.bookcase.z1], y0: 0, y1: DRESSING.bookcase.h },
  { name: 'bench', rect: [DRESSING.bench.x0, DRESSING.bench.z0, DRESSING.bench.x1, DRESSING.bench.z1], y0: 0, y1: DRESSING.bench.h },
  // the coats on their hooks by the front door (set-room hangs them about a metre long)
  { name: 'coats', rect: [ROOM.right - 0.24, DRESSING.hooks.z0, ROOM.right, DRESSING.hooks.z1], y0: DRESSING.hooks.y - 1.0, y1: DRESSING.hooks.y + 0.06 },
  { name: 'left-shelf', rect: [ROOM.left, DRESSING.leftShelf.z0, ROOM.left + DRESSING.leftShelf.depth + 0.04, DRESSING.leftShelf.z1], y0: DRESSING.leftShelf.ys[0] - 0.05, y1: DRESSING.leftShelf.ys[1] + 0.32 },
  { name: 'pendant', rect: [PENDANT.x - PENDANT.shadeR, PENDANT.z - PENDANT.shadeR, PENDANT.x + PENDANT.shadeR, PENDANT.z + PENDANT.shadeR], y0: PENDANT.rimY - 0.02, y1: PENDANT.rimY + PENDANT.shadeH + 0.04 },
  // June's box on the floor by her chair (02 on), with the snake plant standing out of it
  { name: 'box', rect: [-1.62, -0.7, -1.22, -0.3], y0: 0, y1: 0.55 },
];

/** the solid a point (padded by `pad` m on every side) is inside, or null */
export function insideSolid(x: number, y: number, z: number, pad = 0): string | null {
  for (const s of SOLIDS) if (x > s.rect[0] - pad && x < s.rect[2] + pad && z > s.rect[1] - pad && z < s.rect[3] + pad && y > s.y0 - pad && y < s.y1 + pad) return s.name;
  return null;
}

const pathCache = new Map<string, XZ[]>();

/**
 * a walk from one mark (or point) to another: waypoints on the floor that keep
 * BODY_R clear of the table, chairs and counters, through the front door for
 * porch/outside and the doorway for the hall. The first point is the start,
 * the last the end. Seats resolve to their `front` stand point.
 */
export function walkPath(from: string | XZ, to: string | XZ): XZ[] {
  const key = `${typeof from === 'string' ? from : from.join(',')}>${typeof to === 'string' ? to : to.join(',')}`;
  const hit = pathCache.get(key);
  if (hit) return hit;
  const pt = (m: string | XZ): XZ => {
    if (typeof m !== 'string') return m;
    if (m === 'chair-june' || m === 'chair-felix') return SEATS[m].front;
    const p = MARK_POS[m] ?? MARK_POS.table;
    return [p.x, p.z];
  };
  const a = pt(from);
  const b = pt(to);
  // walks through a portal: inside the room to the portal's inner point, then out along it (and the reverse)
  const portal = (m: string | XZ) => (typeof m === 'string' ? PORTALS[m] : undefined);
  const pa = portal(from);
  const pb = portal(to);
  let path: XZ[];
  if (pb && !pa) path = [...roomPath(a, pb[0], from, to), ...pb.slice(1), b];
  else if (pa && !pb) path = [a, ...[...pa].reverse().slice(0, -1), ...roomPath(pa[0], b, from, to)];
  else if (pa && pb) {
    // both ends beyond an opening: on the same side (the hall and its doorway; the landing and the street) the walk
    // stays out there; across the flat it comes in through one opening and out through the other
    const side = (m: string | XZ) => (typeof m === 'string' && PORTAL_SIDE[m]) || '';
    if (side(from) && side(from) === side(to)) path = pb.length > 1 && to === 'outside' ? [a, pb[pb.length - 1], b] : pa.length > 1 && from === 'outside' ? [a, pa[pa.length - 1], b] : [a, b];
    else path = [a, ...[...pa].reverse().slice(0, -1), ...roomPath(pa[0], pb[0], from, to), ...pb.slice(1), b];
  } else path = roomPath(a, b, from, to);
  // drop duplicate consecutive points
  const out: XZ[] = [];
  for (const p of path) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 0.02) out.push(p);
  pathCache.set(key, out);
  return out;
}

/** shortest path inside the room around the obstacles (a visibility graph over padded corners) */
function roomPath(a: XZ, b: XZ, from: string | XZ, to: string | XZ): XZ[] {
  const rects = OBSTACLES.map((o) => o.rect);
  for (const id of ['chair-june', 'chair-felix'] as const) if (from !== id && to !== id) rects.push(chairRect(id));
  const pad = BODY_R;
  // an endpoint closer to an obstacle than the body radius (a chair's stand point by the table edge)
  // shrinks that obstacle's padding to its own clearance, so walks to it still go round the obstacle
  const blocked = (p: XZ, q: XZ) =>
    rects.some((r) => {
      const k = Math.min(pad, rectDist(p, r), rectDist(q, r)) - 0.02;
      return k > -0.01 && segHitsRect(p, q, r, Math.max(0, k));
    });
  if (!blocked(a, b)) return [a, b];
  const nodes: XZ[] = [a, b];
  const m = pad + 0.04;
  for (const r of rects)
    for (const c of [
      [r[0] - m, r[1] - m],
      [r[2] + m, r[1] - m],
      [r[0] - m, r[3] + m],
      [r[2] + m, r[3] + m],
    ] as XZ[])
      if (inside(c) && !rects.some((rr) => ptInRect(c, rr, pad - 0.01))) nodes.push(c);
  // Dijkstra
  const n = nodes.length;
  const dist = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(-1);
  const done = new Array(n).fill(false);
  dist[0] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity || u === 1) break;
    done[u] = true;
    for (let v = 0; v < n; v++) {
      if (done[v] || v === u) continue;
      if (blocked(nodes[u], nodes[v])) continue;
      const d = dist[u] + Math.hypot(nodes[u][0] - nodes[v][0], nodes[u][1] - nodes[v][1]);
      if (d < dist[v]) {
        dist[v] = d;
        prev[v] = u;
      }
    }
  }
  if (prev[1] < 0) return [a, b];
  const out: XZ[] = [];
  for (let i = 1; i >= 0; i = prev[i]) out.unshift(nodes[i]);
  return out;
}

/** total length of a path (m) */
export function pathLength(path: XZ[]): number {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return L;
}

/** the point u = 0..1 along a path by arc length, and the walking direction there (yaw) */
export function pathAt(path: XZ[], u: number): { x: number; z: number; yaw: number } {
  if (path.length < 2) return { x: path[0]?.[0] ?? 0, z: path[0]?.[1] ?? 0, yaw: 0 };
  const L = pathLength(path);
  let d = Math.max(0, Math.min(1, u)) * L;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const s = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= s || i === path.length - 1) {
      const k = s > 0 ? Math.min(1, d / s) : 1;
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    d -= s;
  }
  const b = path[path.length - 1];
  return { x: b[0], z: b[1], yaw: 0 };
}

/** yaw from one floor point to another */
export const yawTo = (from: XZ, to: XZ) => Math.atan2(to[0] - from[0], to[1] - from[1]);

// ─────────────────────────────────────────────────────────────── cameras
export interface CamSpec {
  pos: XYZ;
  target: XYZ;
  /** vertical field of view (degrees), as cin.shot takes it */
  fov: number;
  focus: number;
}
const cam = (pos: XYZ, target: XYZ, fov: number): CamSpec => ({ pos, target, fov, focus: Math.hypot(pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]) });

/**
 * the master wide (it fixes the coverage side: the 180° rule) and area wides,
 * for 16:9 (`land`) and 9:16 (`port`). Lumen copies these exactly.
 *   wide     the master: 16:9 frontal, both at the table, the window behind June, the kitchen behind Felix;
 *            9:16 frontal too, from further back: the pendant and the window over the table, both chairs in
 *   window   the window corner (scenes 06, 18)
 *   kitchen  the counter, stove and fridge (03, 05, 08, 14, 15)
 *   door     the front door and the landing, from the window side (01, 10)
 *   hall     toward the hall doorway (19: Ada in the doorway)
 *   reverse  from the window looking back into the room (the camera-side wall)
 */
export const CAMERAS: Record<'wide' | 'window' | 'kitchen' | 'door' | 'hall' | 'reverse', { land: CamSpec; port: CamSpec }> = {
  wide: { land: cam([0.1, 1.5, 2.75], [0.0, 0.98, -0.9], 38), port: cam([-0.15, 1.36, 3.0], [-0.1, 1.1, -0.6], 60) },
  window: { land: cam([0.9, 1.45, 1.1], [-0.8, 1.3, -1.9], 40), port: cam([0.6, 1.4, 1.2], [-0.75, 1.3, -1.9], 64) },
  kitchen: { land: cam([-0.9, 1.5, 1.3], [1.1, 1.05, -1.6], 40), port: cam([-0.6, 1.45, 1.4], [1.15, 1.1, -1.5], 64) },
  door: { land: cam([-1.2, 1.5, -1.5], [1.8, 1.15, -0.4], 42), port: cam([-1.0, 1.45, -1.6], [1.9, 1.2, -0.6], 64) },
  hall: { land: cam([1.3, 1.38, -0.45], [-4.0, 1.0, -0.78], 36), port: cam([1.1, 1.38, -0.4], [-4.0, 1.05, -0.78], 60) },
  reverse: { land: cam([-0.4, 1.5, -1.9], [0.1, 0.95, 1.4], 42), port: cam([-0.3, 1.45, -2.0], [0.1, 1.0, 1.2], 64) },
};

// ─────────────────────────────────────────────────────────────── the night (hours after midnight)
/**
 * the window is the show's clock: deep night blue with a moon and lit city
 * windows until NIGHT_END, the grey-blue hour from GREY0 to GREY1, warm dawn
 * from DAWN (the show's first warm light, Dawn #FFB35C, belongs to scene 19 at
 * 6:38 a.m.). Fewer city windows stay lit as the night goes on; a few come
 * back on before dawn.
 */
export const CLOCK = {
  NIGHT_END: 5.62,
  GREY0: 5.8,
  GREY1: 6.4,
  DAWN: 6.5,
  /** the dawn colour */
  DAWN_HEX: 0xffb35c,
} as const;
