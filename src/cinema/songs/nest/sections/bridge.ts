import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, smooth, lerp, clamp01, shake } from '../../../kit/anim.ts';
import { easeIO } from '../../../kit/motion.ts';
import { compassReady, MindInstrument, moonEnv } from '../../../heroes/cn-compass.ts';
import { CityConstellation, MindPattern } from './bridge-city.ts';
import { Flight } from './bridge-flight.ts';
import { Hill, HILL, SKY, NIGHT_GRADE } from './bridge-hill.ts';
import { groundY } from '../../../heroes/cn-world.ts';
import { Datacenter, DC_LEDS } from './bridge-dc.ts';
import { Lattice } from './bridge-lattice.ts';
import { Town, TOWN, TOWN_KEY } from './bridge-town.ts';
import { bridgeTimes, type BridgeTimes } from './bridge-time.ts';
import { note, ring, leader, emptyBox, nestSketch, tag, grouped, neq, EDGE, NOTE, BLUE, WARM } from './bridge-hud.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { BRIDGE } from '../copy.ts';
import { CN } from '../palette.ts';
import { lockToShot } from './cutlock.ts';

/**
 * BRIDGE · 166.39–204.54 · "See that little yellow star?" (builder E).
 * Storyboard: docs/storyboard-06.md (BRIDGE). Book: Ch. 5 (the three paragraphs
 * after the parable; the end: a machine could care if carefully crafted to),
 * Ch. 2 (grown from numbers). Words: copy.ts BRIDGE. Word times: bridge-time.ts.
 * Edit map: ../EDIT.md (Bridge).
 *
 * Shots (each cuts just before its word):
 *   A  t0 → "star?"       the hill at night: the boy-bird stands and points a wing at the little
 *                          yellow star; the camera tilts up the wing to it; a ring on the star
 *                                                         "See that little yellow"
 *   B  → "growing"        the flight across the sky: stars stream past, the yellow star becomes a
 *                          real Sun (granulation, prominences); past planets 1 and 2 (counted in the
 *                          margin) to the blue world, number three; down toward one blue pinpoint
 *                          on its dusk side (the datacenter)    "star? The blue world, number three?"
 *   C  → "And"            a datacenter's cold aisle: a mind grows from numbers (No. 03's lattice of
 *                          weights, Cherenkov blue: numbered glass cells on growing branches); its
 *                          blue instrument's SMART throttle rises to the top
 *                                                         "They're growing minds from numbers there, as smart as minds can be"
 *   D  → "Oh,"            (town at dusk; wishes rise toward the datacenter)   "And they're hoping ... love them too"
 *   E1 → "That's"         her face: "Oh, love."
 *   E2 → "Their"          the blue instrument: the WANTS needle swings away, unlabelled;
 *                          HOPING IT'LL CARE ≈ HOPING IT'LL COUNT STONES
 *   F  → "Can't"          back on the hill: the stars re-form into the warm constellation of a
 *                          city of people; the blue mind's pattern overlays it and doesn't match
 *   G  → "If"             his face, hopeful: "Can't they teach it?"
 *   H  → t1               the little blue world alone in the dark;
 *                          IT COULD BE BUILT TO CARE · NOBODY KNOWS HOW
 */

// ---------------------------------------------------------------- tweakables
/** cuts land this long before their word */
const CUT_LEAD = 0.06;
/** A: the camera behind and below the birds (offset from him), how far its look leans from the birds toward the star, fov */
const A_CAM = {
  /** the camera on his right, low (offset from him; height above the ground) */
  off: new THREE.Vector3(0.95, 0, -0.12),
  height: 0.13,
  /** a slow dolly in (m over the shot) */
  dolly: 0.1,
  /** what the profile frames: a point this high above his feet, this far ahead of him (-z), so the wing has room */
  ref: 0.22,
  lead: -0.2,
  /** 9:16: the camera stands this much farther off (× off), so he fills about a third of the narrow frame, not
   *  half: at half the frame the bullfinch model's facets showed (round 3) */
  distP: 1.45,
  /** 9:16: frame him nearer the centre (less lead room) and a little higher */
  leadP: -0.02,
  refP: 0.2,
  fov: 34,
  fovP: 50,
  aperture: 0.01,
  /** the push onto the star (fov multiplier at "star?") */
  pushFov: 0.45,
  grass: 0.32,
};
/** A2: the cut from his wing to the star comes this long before "little" ([1] unused since the whip-pan became a cut) */
const A_PAN: [number, number] = [0.02, 0.1];
/**
 * ONE_CUT (sweep 10 round 4): from his pointing wing ONE cut, on "little", straight to the little yellow star in space,
 * and one eased approach from there until it is the Sun on "The". It was two cuts 0.7 s apart (the wing -> the star in
 * the hill's sky -> the star in space on "star?"), in the fastest-cut stretch of the film. `line`: the first line
 * ("See that little yellow star? The blue world, number three?") keeps A's place high in the sky through the approach
 * and the wide of the system, until the cut to the blue world; it used to jump from the top of the frame to the foot
 * between "yellow" and "star?". `?cnonecut=0` = before (both).
 */
const ONE_CUT = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('cnonecut') !== '0',
  line: true,
};
/** A: the sight-line starts this far (m) out from his chest along the aim (about the wingtip) */
const A_TIP = 0.2;
/** A2's shutter (fraction of a frame): the whip-pan is fast */
const A_PAN_SHUTTER = 0.1;
/** D: the datacenter's callout ink over the blue-hour sky */
const D_DC_INK = '#E4EDFF';
/** A: 16:9, the sight-line's top (fraction of the frame), just under the read-along */
const A_LINE_TOP = 0.27;
/** A: the read-along sits in the calm sky between the birds and the star */
const A_LYRIC_PLACE = 0.2;
/** A: the wing starts rising this long before "See", fully up this long after */
const A_WING: [number, number] = [0.5, 0.3];
/** A: the raise's ease: a quick lift and a long soft arrival (in, out powers; motion.ts easeIO) */
const A_WING_EASE: [number, number] = [1.6, 3.2];
/** B/flight shutter (fraction of a frame): short, so the fast flight doesn't smear */
const FLIGHT_SHUTTER = 0.22;
/** C: the datacenter. The seed of the mind on the floor, the growth box, the instrument at its heart */
/** the mind grows out of the servers: its roots start on the rack fronts either side of the aisle */
const DC_SEEDS = [
  new THREE.Vector3(-0.63, 1.05, -4.3),
  new THREE.Vector3(0.63, 0.7, -4.6),
  new THREE.Vector3(-0.63, 1.6, -5.4),
  new THREE.Vector3(0.63, 1.45, -5.9),
  new THREE.Vector3(-0.63, 0.55, -6.6),
  new THREE.Vector3(0.63, 1.85, -7.4),
  new THREE.Vector3(-0.63, 1.2, -8.3),
  new THREE.Vector3(0.63, 0.9, -9.2),
];
const DC_BOX = new THREE.Box3(new THREE.Vector3(-0.6, 0.2, -10.5), new THREE.Vector3(0.6, 3.0, -3.95));
const DC_HEART = new THREE.Vector3(0, 1.12, -4.25);
/** the instrument's size in the datacenter (m tall) */
const INST_S = 0.42;
/** C: the datacenter camera's handheld shake (m): 0, it holds still (the user's 2026-10-22 verdict: no handheld wobble) */
const DC_HANDHELD = 0;
/**
 * C3 (sweep 9, directive 3: the film never said AI): BRIDGE.ai's two lines under the NUMBERS read-out, line 1 written
 * on "as" over `write` s, line 2 `second` s after "as" over `write2` s; sizes (px × k), `y` (px × k under `top`), `gap`
 * between them, and a leader to the instrument's dial. `?cnainote=0` hides it (before).
 */
const AI_NOTE = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('cnainote') !== '0',
  y: 96,
  gap: 38,
  size: 26,
  // the second row (its wants are grown too...): 20 until sweep 10 round 8 (the critic: too small to read at 16:9 for
  // the sentence that ties the bridge to the fable). `?cnainote2=0` = 20, before
  size2: typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnainote2') === '0' ? 20 : 24,
  write: 0.45,
  second: 0.7,
  write2: 0.6,
};
/**
 * C_ROWS (sweep 10 round 4, critic #3: "as smart as minds can be" ran across the cells' numerals, grey on pale blue):
 * a clean place for the read-along in the aisle's close and wide (C2, C3). `box` (l / p): the rows' place on screen
 * ([x0, y0, x1, y1], fractions of the frame, y from the top); the lattice draws no numerals there (`blank` 0..1), so a
 * cell behind the words is plain dark glass. `foot`: the frame's foot burned down under the rows like a print, as the
 * chorus's dial rows have (a smooth full-width falloff from `from` to `full` of the height, `foot` of the night's deep
 * at the bottom edge). `?cncrows=blank=0;foot=0` = before.
 */
const C_ROWS: Record<string, number> = { blank: 1, foot: 0.5, x0: 0.1, x1: 0.9, y0L: 0.735, y1L: 0.9, y0P: 0.7, y1P: 0.89, fromL: 0.6, fullL: 0.82, fromP: 0.58, fullP: 0.8 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cncrows') : null;
  if (q) for (const kv of q.split(';')) { const [kk, vv] = kv.split('='); if (kk in C_ROWS) C_ROWS[kk] = Number(vv); }
}
/**
 * C_ROOM (sweep 10 round 4, the critic's AAA gap 2: once the cells arrived the aisle turned pale milky blue, and the
 * cells floated in front of nothing): the racks, walls and floor take only `room` of the grown mind's diffuse light, so
 * the room stays the dark aisle of its first second (black racks, green status lights, a wet floor) and the cells and
 * their reflection carry the blue; and the ceiling's strip lights go down to `lights` over the aisle's first shot, from
 * "growing" to the cut to the cells, as the mind's own light comes up (seen head-on from a metre, the lit rack doors
 * were the pale wall behind the cells). `?cnaisle=room=1;lights=1` = before.
 */
const C_ROOM: Record<string, number> = { room: 0.3, lights: 0.4 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnaisle') : null;
  if (q) for (const kv of q.split(';')) { const [kk, vv] = kv.split('='); if (kk in C_ROOM) C_ROOM[kk] = Number(vv); }
}
/**
 * C2 IS THE AISLE (sweep 10 round 9, critic 3: the cut at 175.43 went from a black aisle with green status lights to a
 * hazy blue room, one room in two lights). In C2 (the cells, a metre from the rack wall) the wall keeps the aisle's
 * dark and its green: the racks take `room` of the mind's diffuse light (C_ROOM.room in C1 and C3); the mind's broad
 * glint on the rack doors, the milky blue patch behind the cells, goes down to `sheen`; and the status lights are drawn
 * `ledR` m wide at `leds` x their strength (close up they were dots under a millimetre that the lens blurred away), so
 * they stand behind the cells as soft green discs. C1 and C3 are untouched. `?cnc2room=0` = before (the rack shader
 * without these lines: bridge-dc.ts DC_LEDS).
 */
const C2_ROOM = { room: 0.1, sheen: 0.15, leds: 3, ledR: 0.004 };
/** C2 / C3: the foot of the frame burned down under the read-along (C_ROWS.foot) */
function cFoot(c: CanvasRenderingContext2D, w: number, h: number, P: boolean) {
  if (C_ROWS.foot <= 0) return;
  const y0 = h * (P ? C_ROWS.fromP : C_ROWS.fromL);
  const y1 = h * (P ? C_ROWS.fullP : C_ROWS.fullL);
  const g = c.createLinearGradient(0, y0, 0, y1);
  // a smooth (ease-in-out) ramp, sampled, so the falloff has no visible start or end line
  for (let i = 0; i <= 8; i++) { const u = i / 8; g.addColorStop(u, `rgba(3,5,10,${C_ROWS.foot * u * u * (3 - 2 * u)})`); }
  c.save();
  c.fillStyle = g;
  c.fillRect(0, y0, w, h - y0);
  c.restore();
}
/** C3: after the push lands on "be" the camera settles back to C_CAM.inst.pos2, eased, at rest by the cut to D (the
 *  camera pass, 2026-10-26: it was a linear creep from "be" to "and": a corner at "be" and still moving at the cut) */
const C3_SETTLE_EASE = smooth;
/** C: the growth's front (0..1) at each keyed word */
const C_FRONT = { growing: 0.02, numbers: 0.3, as: 0.55, be: 1.0 };
/** C: camera keys (pos, target) */
const C_CAM = {
  start: { pos: new THREE.Vector3(0.22, 0.6, -0.9), pos2: new THREE.Vector3(0.18, 0.7, -1.7), tgt: new THREE.Vector3(-0.1, 1.0, -5.6) },
  /** set in setup from the cells revealed by "numbers": the camera sits NUM_OFF from their centre */
  numbers: { pos: new THREE.Vector3(), pos2: new THREE.Vector3(), tgt: new THREE.Vector3(), tgt2: new THREE.Vector3() },
  wide: { pos: new THREE.Vector3(0.06, 1.3, -1.5), tgt: new THREE.Vector3(0, 1.5, -6.0) },
  inst: { pos: new THREE.Vector3(0.3, 1.42, -3.22), pos2: new THREE.Vector3(0.32, 1.44, -3.12), tgt: new THREE.Vector3(0, 1.34, -4.25) },
};
/** C2's aperture: small, so the thin branches behind defocus softly instead of ghosting */
const C_NUM_AP = 0.008;
/** sub-frames for the datacenter (thin glowing branches need more than the default 8 to blur cleanly) */
const C_SAMPLES = 12;
/** C2's lens views (sweep 10 round 8): the far cells' blur is n copies melted by the lens fill, but the fill's radius is
 *  capped (cinema.ts: 4% of the frame height), so at 12 views a far cell still showed faint square edges and the 9:16
 *  ribbon steps; more views close the gaps the cap leaves. Costs C2's 2.2 s about n/12 the seconds per frame.
 *  `?cnc2views=0` = C_SAMPLES, before */
const C2_SAMPLES = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnc2views') === '0' ? C_SAMPLES : 24;
/** C2's lens fill (sweep 10 round 8, critic #1: in the close shot of the numbered cells, the cells far behind the focal
 *  plane, white-hot as they pop in, were drawn as one hard square per lens view, twelve stacked squares: a mosaic, like
 *  a video that has not loaded; the status lights behind them were small crosses). The renderer's lens fill
 *  (`grade.dofFill`) melts the copies into one soft blur; what is in focus, the notes and the read-along are untouched.
 *  1 still left the farthest cell as a cross of squares; 1.5 rounds it. C2 only (C1 and C3 are as they were).
 *  `?cncfill=0` = before */
const C_NUM_FILL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cncfill') !== null ? Number(new URLSearchParams(location.search).get('cncfill')) : 1.5;
/** C2 (the numbers close-up) cuts in this long before "numbers" */
const C_NUM_LEAD = 0.35;
/** C2: where the close-up looks (near the first root) and the camera's offset from the cells it finds there */
const NUM_NEAR = new THREE.Vector3(-0.42, 1.08, -4.35);
const NUM_OFF = new THREE.Vector3(0.72, 0.05, 0.5);
/** D: the town at dusk. Camera (start -> end), and the wishes' timing relative to their words */
const D_CAM = {
  from: { pos: new THREE.Vector3(-26, 13, 30), tgt: new THREE.Vector3(26, 2.5, -36) },
  to: { pos: new THREE.Vector3(-15, 16, 10), tgt: new THREE.Vector3(32, 8, -40) },
};
/** wishes leave their windows from "hoping" - D_WISH[0] to "enough" + D_WISH[1]; they turn toward the hall on "it's" and form a heart over it on "love" */
const D_WISH: [number, number] = [0.25, 0.2];
/** the heart of wishes: width (m); its centre is set in setup from the E2 framing (E2_HEART_SIDE / UP; 9:16 stacks it above the dial) */
const HEART_C = new THREE.Vector3();
const HEART_C_P = new THREE.Vector3();
const HEART_W = 11;
/** E2: the mind's instrument, built of light, stands on the hall's roof; the heart of wishes floats beside it */
const E2_INST = { pos: new THREE.Vector3(38, 9.2, -42), size: 13 };
/** E2 camera: looking down at the dial from this elevation (rad) and distance (m), from this compass bearing; a slow push */
const E2_CAM = { el: 0.6, dist: [24, 19] as [number, number], dir: new THREE.Vector3(-0.6, 0, 0.8).normalize() };
/** the heart sits this far to the dial's left (m, as the E2 camera sees it) and this much higher */
const E2_HEART_SIDE = 12;
const E2_HEART_UP = -2.5;
/** 9:16: the heart floats above the dial instead of beside it; the camera stands further back */
const E2_HEART_SIDE_P = -1.5;
const E2_HEART_UP_P = 8;
/** 9:16: how far behind the dial (away from the camera) the heart floats */
const E2_HEART_BACK_P = 14;
const E2_DIST_P: [number, number] = [31, 26];
/** E2: the needle's heading while it hesitates, and after it swings away (rad, dial plane: 0 = toward the camera, -PI/2 = toward the heart) */
const E2_WANTS: [number, number] = [-0.9, 1.95];
/**
 * E2: where "That's just like hoping it would count the stones like you" stands. Centred low ('low', x 0.5) it lay over
 * the light-built instrument's lower dish (16:9 its lower left, 9:16 its bottom). `lx`: 16:9's centre x (0.5 = centred);
 * `pplace`: 9:16's height (0 = 'low'); `paim`: 9:16's camera aims this far (m) below its point, so the heart and the
 * instrument rise into the empty sky band under the label. ?cne2lyric=lx=0.5;pplace=0;paim=0 = before
 */
const E2_LYRIC: Record<string, number> = { lx: 0.28, pplace: 0.88, paim: 3 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cne2lyric') : null;
  if (q) for (const kv of q.split(';')) { const [k, v] = kv.split('='); if (k in E2_LYRIC) E2_LYRIC[k] = Number(v); }
}
/** E2: the hall's blue evening haze (the camera is inside it here: keep it thin) */
const E2_HAZE = 0.3;
const D_GRADE = { exposure: 1.08, bloom: 0.45, bloomRadius: 0.85, halation: 0.25, vignette: 0.5, aberration: 0.3, grain: 0.045, contrast: 1.12, saturation: 1.02 };
/** the cold light grade of the datacenter */
const DC_GRADE = { exposure: 1.05, bloom: 0.42, bloomRadius: 0.8, halation: 0.18, vignette: 0.42, aberration: 0.35, grain: 0.04, contrast: 1.08, saturation: 0.95 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E1' | 'E2' | 'F' | 'G' | 'H';
let T: BridgeTimes;
let city: CityConstellation;
let mind: MindPattern;
let flight: Flight;
let hill: Hill;
let dc: Datacenter;
let lattice: Lattice;
let inst: MindInstrument;
let town: Town;
let inst2: MindInstrument;
const sets: Record<string, THREE.Group> = {};

function starts(): Record<Shot, number> {
  return {
    A: T.t0,
    B: ONE_CUT.on ? T.little - A_PAN[0] : T.star - CUT_LEAD,
    C: T.growing - CUT_LEAD - 0.04,
    D: T.and - CUT_LEAD - 0.1,
    E1: T.oh - CUT_LEAD - 0.1,
    E2: T.thats - CUT_LEAD - 0.1,
    F: T.their - CUT_LEAD - 0.15,
    G: T.cant - CUT_LEAD - 0.12,
    H: T.if2 - CUT_LEAD - 0.06,
  };
}
function shotAt(t: number): Shot {
  const s = starts();
  let cur: Shot = 'A';
  for (const k of Object.keys(s) as Shot[]) if (t >= s[k]) cur = k;
  return cur;
}
/** C's three shots: C1 the aisle, C2 (cut `C_NUM_LEAD` before "numbers") the numbered cells, C3 (cut on "as") the whole mind */
function cShotAt(t: number): 1 | 2 | 3 {
  return t < T.numbers - C_NUM_LEAD ? 1 : t < T.as - CUT_LEAD ? 2 : 3;
}
/**
 * Every hard cut in the bridge (the shots A-H and C's three). update() holds each sub-frame on its output frame's side
 * of these (cutlock.ts), so a cut inside the shutter shows one shot, not a one-frame dissolve of two (round 3: the
 * cuts before "numbers", "Oh," "Their", "Can't" and "If" blended). B's own three shots pick on the frame's time inside
 * bridge-flight.ts.
 */
function cutKey(t: number): string {
  const s = shotAt(t);
  return s === 'C' ? `C${cShotAt(t)}` : s;
}
function show(name: string) {
  for (const [k, g] of Object.entries(sets)) g.visible = k === name;
}

// ---------------------------------------------------------------- shots
function shotA(ctx: SectionCtx, t: number, sub: SubFrame) {
  const cin = ctx.cin;
  show('hill');
  // A1: a low profile of him against the night sky (camera on his right; he faces screen right), his near
  // wing rising up and forward toward the little yellow star, just off the top of frame; A2: the camera
  // follows the line of his wing, a whip-pan up to the star, and the lens pushes in on it
  const u = seg(t, T.t0, T.star);
  // A2 is a CUT on "little" (picked on the frame's time) from his pointing wing to the little yellow star, then a
  // slow push in on it (it was a whip-pan up the wing's line at up to 351 px/frame and a 0.5 s snap zoom)
  const pan = sub.frameT >= T.little - A_PAN[0] ? 1 : 0;
  const push = smooth(seg(t, T.little - A_PAN[0], T.star - 0.02));
  const pos = HILL.him.clone().add(A_CAM.off.clone().multiplyScalar(cin.portrait ? A_CAM.distP : 1)).add(new THREE.Vector3(-A_CAM.dolly * u, 0, 0));
  pos.y = groundY(pos.x, pos.z) + A_CAM.height;
  const body = HILL.him.clone().add(new THREE.Vector3(0, cin.portrait ? A_CAM.refP : A_CAM.ref, cin.portrait ? A_CAM.leadP : A_CAM.lead));
  const look0 = body.clone().sub(pos).normalize();
  const look = look0.clone().lerp(SKY.sol, pan).normalize();
  const fov0 = cin.portrait ? A_CAM.fovP : A_CAM.fov;
  const fov = fov0 * lerp(1, A_CAM.pushFov, push);
  cin.shot(pos, pos.clone().addScaledVector(look, 20), { fov, aperture: A_CAM.aperture * (1 - pan), focus: lerp(pos.distanceTo(HILL.him), 300, pan) });
  hill.pose(cin, sub, { shot: 'A', t, wing: easeIO(seg(t, T.see - A_WING[0], T.see + A_WING[1]), A_WING_EASE[0], A_WING_EASE[1]), solGlow: 0.5 + 0.5 * seg(t, T.yellow - 0.3, T.yellow + 0.2), grassHeight: A_CAM.grass, camAt: pos });
  Object.assign(cin.grade, NIGHT_GRADE);
  cin.grade.saturation = 0.8;
  cin.grade.exposure = 1.08;
  // the nest's glow beside the pair, a quarter of the inserts' (A_EMBER); only while the birds are in frame
  if (A_EMBER.k > 0 && pan === 0) {
    const c = hill.him.headWorld().lerp(hill.her.headWorld(), 0.5);
    const dir = new THREE.Vector3(pos.x - c.x, 0, pos.z - c.z).normalize();
    const left = new THREE.Vector3(-dir.z, 0, dir.x);
    pairWarm.position.copy(c).addScaledVector(left, PAIR_LIGHT.side).addScaledVector(dir, PAIR_LIGHT.front).add(new THREE.Vector3(0, -PAIR_LIGHT.low, 0));
    pairWarm.intensity = PAIR_LIGHT.warm * A_EMBER.k;
  }
}

function shotB(ctx: SectionCtx, t: number, frameT = t) {
  const cin = ctx.cin;
  show('space');
  flight.pose(t, T, cin, frameT, ONE_CUT.on ? T.little - A_PAN[0] : undefined);
  cin.grade.exposure = 1.0;
  cin.grade.bloom = 0.4;
  cin.grade.saturation = 1.2;
}

/** the growth front (0..1) keyed to the words */
function frontC(t: number) {
  const k: [number, number][] = [
    [T.growing - 0.05, 0],
    [T.growing + 0.1, C_FRONT.growing],
    [T.numbers, C_FRONT.numbers],
    [T.as, C_FRONT.as],
    [T.be, C_FRONT.be],
  ];
  if (t <= k[0][0]) return 0;
  for (let i = 1; i < k.length; i++) {
    if (t < k[i][0]) {
      const x = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      return lerp(k[i - 1][1], k[i][1], smooth(x) * 0.5 + x * 0.5);
    }
  }
  return C_FRONT.be + (t - T.be) * 0.01;
}

function shotC(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  show('dc');
  const P = cin.portrait;
  const front = frontC(t);
  // camera: C1 a low wide push as the first light leaves the racks; C2 (cut before "numbers") close on
  // the numbered cells popping into being; C3 (cut on "as") the whole mind in the aisle, pushing in to
  // its instrument as the throttle climbs
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let ap = 0.02;
  const cs = cShotAt(t);
  if (cs === 1) {
    const u = seg(t, T.growing - 0.1, T.numbers - C_NUM_LEAD);
    pos = C_CAM.start.pos.clone().lerp(C_CAM.start.pos2, smooth(u));
    tgt = C_CAM.start.tgt.clone();
  } else if (cs === 2) {
    const u = seg(t, T.numbers - C_NUM_LEAD, T.as - CUT_LEAD);
    pos = C_CAM.numbers.pos.clone().lerp(C_CAM.numbers.pos2, smooth(u));
    tgt = C_CAM.numbers.tgt.clone().lerp(C_CAM.numbers.tgt2, smooth(u));
    ap = C_NUM_AP;
  } else {
    const u = seg(t, T.as - CUT_LEAD, T.be);
    const e = u * u * (3 - 2 * u);
    pos = C_CAM.wide.pos.clone().lerp(C_CAM.inst.pos, e);
    tgt = C_CAM.wide.tgt.clone().lerp(C_CAM.inst.tgt, e);
    pos.lerp(C_CAM.inst.pos2, C3_SETTLE_EASE(seg(t, T.be, starts().D)));
  }
  pos.add(shake(t, DC_HANDHELD, 3));
  const inC3 = cs === 3;
  const focus = inC3 ? pos.distanceTo(inst.anchor('dial')) * seg(t, T.as, T.smart) + pos.distanceTo(tgt) * (1 - seg(t, T.as, T.smart)) : pos.distanceTo(tgt);
  cin.shot(pos, tgt, { fov: P ? 58 : inC3 ? 44 : 38, aperture: ap, focus });
  // C_ROWS: no numerals behind the read-along's rows (C2 and C3)
  const rows = cs >= 2 && C_ROWS.blank > 0 ? { box: [C_ROWS.x0, P ? C_ROWS.y0P : C_ROWS.y0L, C_ROWS.x1, P ? C_ROWS.y1P : C_ROWS.y1L] as [number, number, number, number], k: C_ROWS.blank, pxW: cin.pxW, pxH: cin.pxH } : undefined;
  lattice.update({ t, front, glow: 0.7 + 0.3 * seg(t, T.as, T.be), signal: 0.6 + 0.6 * seg(t, T.as, T.be), rows });
  const instOn = smooth(seg(t, T.as - 0.4, T.smart));
  inst.group.visible = instOn > 0.01;
  inst.group.position.copy(DC_HEART);
  inst.group.scale.setScalar(INST_S * (0.85 + 0.15 * instOn));
  // face the camera: the dial's front toward it, the SMART throttle on its right
  inst.group.rotation.y = Math.atan2(pos.x - DC_HEART.x, pos.z - DC_HEART.z) - 0.35;
  inst.update(t, { smart: smooth(seg(t, T.smart, T.be + 0.1)), wants: 0.4, glow: instOn, sway: 0.2, kick: t > T.be ? Math.exp(-(t - T.be) / 0.15) : 0 });
  // C2: the wall behind the cells stays the aisle (C2_ROOM)
  const c2 = cs === 2 && DC_LEDS;
  dc.update({ t, glow: lattice.heart, glowI: 0.15 + 2.6 * clamp01(front * 1.2), room: c2 ? C2_ROOM.room : C_ROOM.room, lights: lerp(1, C_ROOM.lights, smooth(seg(t, T.growing + 0.15, T.numbers - C_NUM_LEAD))), ...(c2 ? { leds: C2_ROOM.leds, ledR: C2_ROOM.ledR, sheen: C2_ROOM.sheen } : {}) });
  Object.assign(cin.grade, DC_GRADE);
  // C2: the far cells' blur as one soft disc, not a stack of squares (C_NUM_FILL)
  if (cs === 2 && C_NUM_FILL > 0) cin.grade.dofFill = C_NUM_FILL;
}

function wishParams(cam: THREE.Vector3, portrait: boolean) {
  // the heart turns to face whoever is looking (it's the town's hope, held up to be seen)
  const c = portrait ? HEART_C_P : HEART_C;
  return { t0: T.hoping - D_WISH[0], t1: T.enough + D_WISH[1], turn: T.its - 0.3, gather: T.love, heart: { c, w: HEART_W, facing: cam.clone().sub(c).setY(0) } };
}

function shotD(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  show('town');
  const u = smooth(seg(t, starts().D, starts().E1));
  const pos = D_CAM.from.pos.clone().lerp(D_CAM.to.pos, u);
  const tgt = D_CAM.from.tgt.clone().lerp(D_CAM.to.tgt, u);
  cin.shot(pos, tgt, { fov: cin.portrait ? 62 : 42, aperture: 0.0, focus: pos.distanceTo(TOWN.dc) });
  town.update({ t, cam: pos, wishes: wishParams(pos, cin.portrait), glow: 1 });
  inst2.group.visible = false;
  Object.assign(cin.grade, D_GRADE);
}

function e2Dial() {
  return E2_INST.pos.clone().add(new THREE.Vector3(0, E2_INST.size * 0.5, 0));
}
function e2Cam(u: number, portrait = false) {
  const dial = e2Dial();
  const dist = portrait ? E2_DIST_P : E2_CAM.dist;
  const d = lerp(dist[0], dist[1], u);
  const pos = dial.clone().addScaledVector(E2_CAM.dir, d * Math.cos(E2_CAM.el)).add(new THREE.Vector3(0, d * Math.sin(E2_CAM.el), 0));
  // aim between the dial and the heart so they share the frame
  const right = new THREE.Vector3().subVectors(dial, pos).normalize().cross(new THREE.Vector3(0, 1, 0)).normalize();
  const side = portrait ? E2_HEART_SIDE_P : E2_HEART_SIDE;
  const up = portrait ? E2_HEART_UP_P : E2_HEART_UP;
  const tgt = portrait ? dial.clone().lerp(HEART_C_P, 0.45).add(new THREE.Vector3(0, -E2_LYRIC.paim, 0)) : dial.clone().addScaledVector(right, -side * 0.42).add(new THREE.Vector3(0, up * 0.5, 0));
  return { pos, tgt, right };
}

function shotE2(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  show('town');
  const u = smooth(seg(t, starts().E2, starts().F));
  const { pos, tgt } = e2Cam(u, cin.portrait);
  cin.shot(pos, tgt, { fov: cin.portrait ? 64 : 42, aperture: 0.0, focus: pos.distanceTo(E2_INST.pos) });
  town.update({ t, cam: pos, wishes: wishParams(pos, cin.portrait), glow: 1, haze: E2_HAZE });
  inst2.group.visible = true;
  inst2.group.position.copy(E2_INST.pos);
  inst2.group.scale.setScalar(E2_INST.size);
  inst2.group.rotation.y = Math.atan2(E2_CAM.dir.x, E2_CAM.dir.z) + 0.2;
  // the needle hesitates while the wishes arrive, then swings away and holds dead still
  const sw = smooth(seg(t, T.hoping2 - 0.1, T.hoping2 + 0.7));
  const over = Math.sin(seg(t, T.hoping2 + 0.4, T.hoping2 + 1.2) * Math.PI) * 0.12;
  inst2.update(t, { smart: 1, wants: lerp(E2_WANTS[0], E2_WANTS[1], sw) + over, twitch: (1 - sw) * 0.5, glow: 1, sway: 0.15 });
  Object.assign(cin.grade, D_GRADE);
}

/**
 * E1 and G are medium two-shots (each bird under a third of the frame height), from the birds' front
 * right, a little below their eyes, so the moon (front left) rims their heads, beaks and breasts and
 * the two sit side by side: him nearer and screen left, her further and screen right. Shallow focus picks
 * the one who's speaking. `az` is the bearing round from straight ahead (-z) toward +x; `dist` in m.
 */
const E1_CAM = { az: 1.0, dist: 1.4, distP: 1.6, up: 0.07, upP: 0.09, height: -0.01, fov: 26, fovP: 40, aperture: 0.014, push: 0.06 };
/** G's sky (sweep 10 r3 critic #3, as the outro's C_SKY): facing the pair the camera looks into the horizon glow and
 *  haze, a teal sky on which the lyric's soft dark ground read as an oval smudge behind "Can't they teach it?"
 *  (198.4-199.9). G's sky is the deeper night: the horizon `glow` and the sky's `exposure` (1, 1 = before).
 *  Look-dev `?cngsky=glow=1;exposure=1` = before */
const G_SKY: Record<string, number> = { glow: 0.35, exposure: 0.7 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cngsky') : null;
  if (q) for (const kv of q.split(';')) { const [k, v] = kv.split('='); if (k in G_SKY) G_SKY[k] = Number(v); }
}
/** E1 / G, the pair's two inserts (sweep 10 round 8, critic AAA 2: murky, both birds soft): the nest's warm glow as a
 *  low fill from screen left (`warm`, a small ember point light `side` m to the left of the pair, `front` m toward the
 *  camera, `low` m under their heads, reach `reach` m) and the hill's cool camera-side fill (`cool`, Hill's `fill`), so
 *  breasts and heads separate from the grass. `?cnpairlight=warm=0;cool=0` = before */
const PAIR_LIGHT: Record<string, number> = { warm: 0.26, cool: 0.6, side: 0.5, front: 0.3, low: 0.06, reach: 2 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnpairlight') : null;
  if (q) for (const kv of q.split(';')) { const [k, v] = kv.split('='); if (k in PAIR_LIGHT) PAIR_LIGHT[k] = Number(v); }
}
let pairWarm: THREE.PointLight;
/**
 * A (166.4-169.0, the low profile of him pointing at the star): a share of the pair's ember side light (PAIR_LIGHT.warm
 * x `k`), from the same place beside them, so the hill of "See that little yellow star?" is the hill of "Oh, love."
 * and "Can't they teach it?" (sweep 10 round 9, the critic's film-craft note: the two inserts had a warm side light,
 * this shot of the same two birds none). `?cnaember=0` = before
 */
const A_EMBER = { k: typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnaember') !== null ? Number(new URLSearchParams(location.search).get('cnaember')) : 0.25 };
const G_CAM = { az: 0.82, dist: 1.35, distP: 1.55, up: 0.035, upP: 0.08, height: -0.035, fov: 26, fovP: 40, aperture: 0.014, push: 0.06 };
/** where between the two birds the frame centres (0 = him, 1 = her); each shot's `up` / `upP` is how far above their heads it aims (fraction of dist) */
const TWO_MIX = 0.5;
const TWO_MIX_P = 0.4;
/** 9:16: the camera a touch higher (over the nearest blades) */
const TWO_HEIGHT_P = 0.035;
/** E1 / G: the read-along sits high, in the sky over the birds */
const TWO_LYRIC_PLACE = 0.2;
/** F: the sky shot. Camera low behind the birds' heads; the constellation hangs in the sky ahead */
const F_CAM = { pos: new THREE.Vector3(0.0, 0.2, 0.62), tgt: new THREE.Vector3(-0.05, 1.05, -1.5) };
/** F in 9:16: the aim raised this far (m) so the two birds' heads leave the bottom edge instead of being cut by it
 *  (sweep 10 r3 critic #7). `?cnfaim=0` = before */
const F_AIM_P = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnfaim') === '0' ? 0 : 0.38;
/** the constellation: its direction from the hill (up toward the -z sky), distance, and width (fraction of the frame) */
const CITY_DIR = new THREE.Vector3(0.12, 0.42, -0.9).normalize();
const CITY_DIR_P = new THREE.Vector3(0.0, 0.42, -0.91).normalize();
/** F: each part of the constellation starts flying in this long before its word */
const F_LEAD = 0.35;
const CITY_DIST = 160;

/** the close-ups' grade (E1, G): a touch brighter than the wides so the faces read */
const FACE_EXPOSURE = 1.12;
function hillGrade(ctx: SectionCtx) {
  Object.assign(ctx.cin.grade, NIGHT_GRADE);
  ctx.cin.grade.saturation = 0.85;
  ctx.cin.grade.exposure = FACE_EXPOSURE;
}

/** a medium two-shot of the birds on the hill, from bearing `az`, pushing in by `push` over the shot */
function twoShot(ctx: SectionCtx, C: typeof E1_CAM, u: number, focusOn: 'him' | 'her') {
  const cin = ctx.cin;
  const hHead = hill.him.headWorld();
  const sHead = hill.her.headWorld();
  const c = hHead.clone().lerp(sHead, cin.portrait ? TWO_MIX_P : TWO_MIX);
  const dir = new THREE.Vector3(Math.sin(C.az), 0, -Math.cos(C.az));
  const d = (cin.portrait ? C.distP : C.dist) - C.push * u;
  const pos = c.clone().addScaledVector(dir, d);
  pos.y = c.y + (cin.portrait ? TWO_HEIGHT_P : C.height);
  const tgt = c.clone().add(new THREE.Vector3(0, d * (cin.portrait ? C.upP : C.up), 0));
  const eye = focusOn === 'him' ? hill.him.eyeWorld() : hill.her.eyeWorld();
  cin.shot(pos, tgt, { fov: cin.portrait ? C.fovP : C.fov, aperture: C.aperture, focus: pos.distanceTo(eye) });
  // the nest's warm glow, low from screen left (PAIR_LIGHT)
  const left = new THREE.Vector3(Math.cos(C.az), 0, Math.sin(C.az));
  pairWarm.position.copy(c).addScaledVector(left, PAIR_LIGHT.side).addScaledVector(dir, PAIR_LIGHT.front).add(new THREE.Vector3(0, -PAIR_LIGHT.low, 0));
  pairWarm.intensity = PAIR_LIGHT.warm;
  // part the grass along the line of sight (the nearest blades stay as soft foreground)
  const clears = [0.25, 0.45, 0.65, 0.85].map((f) => ({ x: c.x + (pos.x - c.x) * f, z: c.z + (pos.z - c.z) * f, r: 0.08 + 0.1 * f, press: 0.9 }));
  return { pos, clears };
}

function shotE1(ctx: SectionCtx, t: number, sub: SubFrame) {
  const cin = ctx.cin;
  show('hill');
  // she turns from the star to him on "Oh, love."; focus on her, him soft in front
  const turn = smooth(seg(t, T.oh - 0.15, T.love2 + 0.2));
  hill.pose(cin, sub, { shot: 'E1', t, turn });
  const { pos, clears } = twoShot(ctx, E1_CAM, seg(t, starts().E1, starts().E2), 'her');
  hill.pose(cin, sub, { shot: 'E1', t, turn, camAt: pos, clears, fill: PAIR_LIGHT.cool });
  hillGrade(ctx);
}

function shotG(ctx: SectionCtx, t: number, sub: SubFrame) {
  const cin = ctx.cin;
  show('hill');
  // his upturned, hopeful look; focus on him
  const hope = smooth(seg(t, T.cant - 0.1, T.teach + 0.2));
  const sky = { glow: G_SKY.glow, exposure: G_SKY.exposure };
  hill.pose(cin, sub, { shot: 'G', t, hope, sky });
  const { pos, clears } = twoShot(ctx, G_CAM, seg(t, starts().G, starts().H), 'him');
  hill.pose(cin, sub, { shot: 'G', t, hope, camAt: pos, clears, sky, fill: PAIR_LIGHT.cool });
  hillGrade(ctx);
}

function shotF(ctx: SectionCtx, t: number, sub: SubFrame) {
  const cin = ctx.cin;
  show('hill');
  sets.sky.visible = true;
  const u = seg(t, starts().F, starts().G);
  const pos = F_CAM.pos.clone().add(new THREE.Vector3(0, 0.03 * u, -0.05 * u));
  pos.y += HILL.him.y;
  const tgt = F_CAM.tgt.clone();
  if (cin.portrait) tgt.y += F_AIM_P;
  tgt.y += HILL.him.y;
  const fov = cin.portrait ? 72 : 50;
  cin.shot(pos, tgt, { fov, aperture: 0.004, focus: 200 });
  hill.pose(cin, sub, { shot: 'F', t, camAt: pos, sky: { milky: 0.8, stars: 0.85 } });
  // the constellation, on the sky ahead: sized to fit the frame's width (and the height in 9:16)
  const dir = cin.portrait ? CITY_DIR_P : CITY_DIR;
  const c = pos.clone().addScaledVector(dir, CITY_DIST);
  const vh = 2 * CITY_DIST * Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const w = Math.min(vh * cin.camera.aspect * (cin.portrait ? 0.92 : 0.7), vh * 1.25);
  city.place(c, dir.clone().negate(), w);
  mind.place(c.clone().addScaledVector(dir, -0.5), dir.clone().negate(), w);
  hillGrade(ctx);
  city.update({
    t,
    reveal: { ground: seg(t, T.nest - F_LEAD, T.nest + 0.5), family: seg(t, T.happy - F_LEAD, T.people + 0.25), kite: seg(t, T.free - F_LEAD, T.free + 0.6), heart: seg(t, T.loved - F_LEAD, T.loved + 0.55), home: seg(t, T.safe - F_LEAD, T.home + 0.15) },
    hop: seg(t, T.happy, T.happy + 0.45),
  });
  mind.update({ t, reveal: seg(t, T.home - 0.3, T.home + 0.7), offset: new THREE.Vector2(0.05, 0.03) });
}

function shotH(ctx: SectionCtx, t: number) {
  show('space');
  flight.poseAlone(t, T.if2 - 0.1, T.t1, ctx.cin);
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    T = bridgeTimes(ctx);
    const cin = ctx.cin;
    city = new CityConstellation(cin.lensUniforms);
    mind = new MindPattern(cin.lensUniforms);
    sets.sky = new THREE.Group();
    sets.sky.add(city.group, mind.group);
    flight = new Flight(cin.lensUniforms);
    sets.space = flight.group;
    hill = new Hill(cin);
    await compassReady();
    dc = new Datacenter();
    lattice = await Lattice.build({ box: DC_BOX, seeds: DC_SEEDS, hollow: { c: DC_HEART.clone().add(new THREE.Vector3(0, INST_S * 0.5, 0)), r: INST_S * 0.85 } });
    inst = new MindInstrument({ variant: 'grown' });
    await inst.ready;
    inst.setEnv(moonEnv(cin.renderer), 0.4);
    // C2's close-up: the centre of the cells already grown near the first root by "numbers"
    const fN = frontC(T.numbers + 0.4);
    const near = lattice.nearCells(NUM_NEAR, 10, fN);
    const cc = near.reduce((a, c) => a.add(c.p), new THREE.Vector3()).divideScalar(Math.max(1, near.length));
    C_CAM.numbers.tgt.copy(cc);
    C_CAM.numbers.tgt2.copy(cc).add(new THREE.Vector3(0.02, 0.03, 0));
    C_CAM.numbers.pos.copy(cc).add(NUM_OFF);
    C_CAM.numbers.pos2.copy(cc).add(NUM_OFF.clone().multiplyScalar(0.8));
    sets.dc = new THREE.Group();
    sets.dc.add(dc.group, lattice.group, inst.group);
    town = new Town(cin.lensUniforms);
    town.pickWishSources(D_CAM.from.pos.clone().lerp(D_CAM.to.pos, 0.5), D_CAM.from.tgt.clone().lerp(D_CAM.to.tgt, 0.5));
    inst2 = new MindInstrument({ variant: 'grown' });
    await inst2.ready;
    inst2.setEnv(moonEnv(cin.renderer), 0.4);
    town.group.add(inst2.group);
    {
      const { right } = e2Cam(0.5);
      HEART_C.copy(e2Dial()).addScaledVector(right, -E2_HEART_SIDE).add(new THREE.Vector3(0, E2_HEART_UP, 0));
      HEART_C_P.copy(e2Dial()).addScaledVector(right, -E2_HEART_SIDE_P).add(new THREE.Vector3(0, E2_HEART_UP_P, 0)).addScaledVector(E2_CAM.dir, -E2_HEART_BACK_P);
    }
    sets.town = town.group;
    await hill.ready;
    sets.hill = hill.group;
    pairWarm = new THREE.PointLight(new THREE.Color(CN.ember), 0, PAIR_LIGHT.reach, 2);
    hill.group.add(pairWarm);
    for (const g of Object.values(sets)) ctx.group.add(g);
  },
  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const W = cin.W;
    const H = cin.H;
    const P = cin.portrait;
    const sh = shotAt(t);
    const k = P ? 1.15 : 1;
    const top = EDGE + 30;
    const proj = (v: THREE.Vector3) => cin.project(v);
    if (sh === 'A') {
      // while his wing points, a dashed sight-line runs on from the wingtip along its aim to the frame
      // edge (the mathematician's pencil line): the camera then follows it up to the star
      // (gone at the cut to the star: it ran on across the star for 0.2 s, flat through it)
      const al = t >= T.little - A_PAN[0] ? 0 : seg(t, T.see - 0.05, T.see + 0.2);
      if (al > 0) {
        const tipW = hill.him.chestWorld().addScaledVector(SKY.sol, A_TIP);
        const a0 = proj(tipW);
        const a1 = proj(tipW.clone().addScaledVector(SKY.sol, 3));
        if (a0.visible) {
          const dx = a1.x - a0.x;
          const dy = a1.y - a0.y;
          const L = Math.hypot(dx, dy) || 1;
          const ux = dx / L;
          const uy = dy / L;
          const tx = ux > 0 ? (W - EDGE - a0.x) / ux : (EDGE - a0.x) / ux;
          // (16:9: it stops under the read-along, which it ran through on "world")
          const ty = uy > 0 ? (H - EDGE - a0.y) / uy : ((P ? EDGE + 40 : H * A_LINE_TOP) - a0.y) / uy;
          const run = Math.max(0, Math.min(Math.abs(tx), Math.abs(ty)));
          leader(c, a0.x + ux * 14, a0.y + uy * 14, a0.x + ux * run, a0.y + uy * run, al, WARM, 2, [10, 9]);
        }
      }
      // the ring on the little yellow star, on "yellow" (it picks the star out of the sky)
      const sp = proj(hill.solPoint(cin));
      const a = seg(t, T.yellow - 0.15, T.yellow + 0.35);
      if (sp.visible) ring(c, sp.x, sp.y, 26 * k, a, WARM);
    }
    if (sh === 'B') {
      // the planets counted as the camera passes them; the ring on number three
      const keys = [T.world, T.number, T.three];
      const bodies = [flight.planetPos[0], flight.planetPos[1], flight.earthC];
      bodies.forEach((b, i) => {
        const a = seg(t, keys[i] - 0.1, keys[i] + 0.2) * (1 - seg(t, T.threeEnd, T.threeEnd + 0.25));
        const p = proj(b);
        if (!p.visible || a <= 0) return;
        const r = Math.max(30 * k, flight.screenRadius(i, cin) + 18 * k);
        ring(c, p.x, p.y, r, a, i === 2 ? '#9CC0FF' : NOTE, i === 2 ? 2 : 1.5);
        note(c, p.x + r * 0.78 + 12, p.y - r * 0.78 - 6, BRIDGE.count[i], a, { size: (i === 2 ? 48 : 38) * k, color: i === 2 ? '#9CC0FF' : NOTE, weight: 500 });
      });
      // the datacenter's pinpoint, just before the cut inside
      const a = seg(t, T.threeEnd + 0.05, T.threeEnd + 0.35);
      const p = proj(flight.dcW);
      if (a > 0 && p.visible) {
        ring(c, p.x, p.y, 22 * k, a, BLUE, 1.8);
        const lx = Math.min(W - EDGE - 300 * k, p.x + (P ? -40 : 80) * k);
        const ly = Math.max(top + 80, p.y - 110 * k);
        leader(c, p.x + 16 * k, p.y - 16 * k, lx, ly, a, BLUE);
        note(c, lx + 10, ly - 10, BRIDGE.dc, a, { size: 26 * k, color: BLUE, weight: 500, write: seg(t, T.threeEnd + 0.05, T.threeEnd + 0.45) });
        note(c, lx + 10, ly + 24 * k, BRIDGE.dcSub, a, { size: 18 * k, color: NOTE, write: seg(t, T.threeEnd + 0.25, T.threeEnd + 0.7) });
      }
    }
    // D: with the town's moon key (TOWN_KEY) the near roofs are lit: the foot burned down under the read-along, as in C
    if (sh === 'D' && TOWN_KEY.on > 0) cFoot(c, W, H, P);
    if (sh === 'C') {
      // the foot burned down under the read-along (C_ROWS; drawn first, under the notes)
      if (cShotAt(t) >= 2) cFoot(c, W, H, P);
      // the count of numbers the mind is made of, rolling up as it grows
      const an = seg(t, T.numbers - 0.1, T.numbers + 0.2);
      const roll = BRIDGE.numbers * Math.pow(seg(t, T.numbers, T.be), 2.2);
      const w = note(c, EDGE, top + 40 * k, BRIDGE.numbersLabel + '  ', an, { size: 20 * k, color: NOTE }).w;
      note(c, EDGE + w, top + 40 * k, grouped(roll), an, { size: 20 * k, color: '#DCE6FF', weight: 500 });
      // C3: what the numbers have formed, said plainly (directive 3: the film never said AI): AN AI, and its wants grow
      // in as the birds' taste did (INTRO.taste); a leader to the instrument
      if (cShotAt(t) === 3 && AI_NOTE.on) {
        const a1 = seg(t, T.as - 0.05, T.as + 0.25);
        const a2 = seg(t, T.as + AI_NOTE.second - 0.05, T.as + AI_NOTE.second + 0.25);
        const y1 = top + AI_NOTE.y * k;
        const r1 = note(c, EDGE, y1, BRIDGE.ai[0], a1, { size: AI_NOTE.size * k, color: '#DCE6FF', weight: 500, write: seg(t, T.as, T.as + AI_NOTE.write) });
        note(c, EDGE, y1 + AI_NOTE.gap * k, BRIDGE.ai[1], a2, { size: AI_NOTE.size2 * k, color: NOTE, write: seg(t, T.as + AI_NOTE.second, T.as + AI_NOTE.second + AI_NOTE.write2) });
        const d = proj(inst.anchor('dial'));
        if (d.visible && r1.w > 0) leader(c, EDGE + r1.w + 14 * k, y1 - AI_NOTE.size * k * 0.35, d.x - 30 * k, d.y - 30 * k, seg(t, T.as + 0.2, T.as + 0.6), '#9CC0FF');
      }
    }
    if (sh === 'D') {
      // the hall is the datacenter from the last shot (its callout again, briefly)
      const a = seg(t, starts().D + 0.15, starts().D + 0.5) * (1 - seg(t, T.its - 0.2, T.its + 0.2));
      const p = proj(TOWN.dc.clone().setY(TOWN.dcSize.y));
      if (a > 0 && p.visible) {
        // (a paler ink than the film's blue: on the blue-hour sky it measured 2.3:1)
        ring(c, p.x, p.y, 26 * k, a, D_DC_INK, 1.8);
        const lx = Math.min(W - EDGE - 260 * k, p.x + 70 * k);
        const ly = Math.max(top + 60, p.y - 120 * k);
        leader(c, p.x + 18 * k, p.y - 18 * k, lx, ly, a, D_DC_INK);
        note(c, lx + 10, ly - 10, BRIDGE.dc, a, { size: 24 * k, color: D_DC_INK, weight: 500, write: seg(t, starts().D + 0.15, starts().D + 0.6) });
      }
    }
    if (sh === 'E2') {
      // the needle's heading, out to the frame edge, ending in a box that holds only "?" (BRIDGE.heading: unknown)
      const a = seg(t, T.hoping2 + 0.6, T.hoping2 + 1.2);
      if (a > 0) {
        const piv = proj(inst2.anchor('needle'));
        const tip = proj(inst2.anchor('needleTip'));
        const dx = tip.x - piv.x;
        const dy = tip.y - piv.y;
        const L = Math.hypot(dx, dy) || 1;
        const ux = dx / L;
        const uy = dy / L;
        // run to the frame edge (inset)
        const tx = ux > 0 ? (W - EDGE - 60 - tip.x) / ux : (EDGE + 60 - tip.x) / ux;
        const ty = uy > 0 ? (H - EDGE - 200 - tip.y) / uy : (EDGE + 200 - tip.y) / uy;
        const run = Math.max(0, Math.min(Math.abs(tx), Math.abs(ty)));
        const ex = tip.x + ux * run;
        const ey = tip.y + uy * run;
        leader(c, tip.x, tip.y, ex, ey, a, '#A9C3FF', 2.2, [10, 8]);
        const ba = seg(t, T.hoping2 + 1.0, T.hoping2 + 1.4);
        emptyBox(c, ex, ey, 130 * k, 44 * k, ba, '#A9C3FF');
        note(c, ex, ey + 11 * k, BRIDGE.heading, seg(t, T.hoping2 + 1.2, T.hoping2 + 1.6), { size: 30 * k, color: '#A9C3FF', align: 'center', weight: 500 });
      }
      // the tag, top: HOPING IT'LL CARE / ≈ HOPING IT'LL COUNT STONES (and the nest the birds would count)
      const x = P ? W / 2 : EDGE;
      const align: CanvasTextAlign = P ? 'center' : 'left';
      const r = tag(c, x, top + 20, [BRIDGE.tag[0], BRIDGE.tag[1]], [seg(t, T.hoping2 - 0.05, T.hoping2 + 0.4), seg(t, T.count - 0.1, T.stones + 0.3)], { size: (P ? 30 : 34) * k, align, colors: ['#DCE6FF', WARM] });
      const ns = seg(t, T.stones - 0.05, T.stones + 0.5);
      const nx = P ? W / 2 : EDGE + r.w + 70;
      const ny = P ? top + 20 + r.h + 40 : top + 20 + (34 * 1.5) - 10;
      nestSketch(c, nx, ny, P ? 0.9 : 0.85, ns);
    }
    if (sh === 'F') {
      const a = seg(t, T.nest - 0.1, T.nest + 0.4) * (1 - seg(t, T.home, T.home + 0.3));
      const h = proj(city.anchor('family'));
      if (h.visible) {
        const lx = h.x - 60 * k;
        const ly = h.y - 120 * k;
        leader(c, h.x, h.y - 10, lx, ly, a, WARM);
        note(c, lx, ly - 10, BRIDGE.theirNest, a, { size: 24 * k, color: WARM, align: 'right', weight: 500, write: seg(t, T.nest, T.nest + 0.5) });
      }
      const am = seg(t, T.home - 0.2, T.home + 0.15);
      const k2 = proj(city.anchor('kite'));
      if (k2.visible && am > 0) {
        note(c, Math.min(W - EDGE, k2.x + 40), Math.max(top + 40, k2.y - 70 * k), BRIDGE.mindPattern, am, { size: 24 * k, color: BLUE, align: 'right', weight: 500, write: seg(t, T.home - 0.15, T.home + 0.3) });
        const f = proj(city.anchor('heart'));
        // the ≠ between the two patterns (BRIDGE.noMatch, drawn as pen strokes: the font has no glyph)
        if (BRIDGE.noMatch) neq(c, f.x, f.y - 80 * k, 56 * k, seg(t, T.home + 0.2, T.homeEnd + 0.3), NOTE);
      }
    }
    if (sh === 'H') {
      const x = P ? W / 2 : EDGE;
      const align: CanvasTextAlign = P ? 'center' : 'left';
      tag(c, x, top + 20, [BRIDGE.close[0], BRIDGE.close[1]], [seg(t, T.knew - 0.1, T.how + 0.2), seg(t, T.but - 0.05, T.dont + 0.2)], { size: (P ? 30 : 34) * k, align, colors: ['#DCE6FF', NOTE] });
    }
  },
  lyrics(ctx, t): LyricLook {
    const cin = ctx.cin;
    const sh = shotAt(t);
    // ONE_CUT.line: the first line stays where A put it until the cut to the blue world (it ends on "three?")
    const firstLine = ONE_CUT.on && ONE_CUT.line && sh === 'B' && t < flight.earthCut(T);
    if (sh === 'A' || firstLine) return { place: cin.portrait ? A_LYRIC_PLACE + 0.08 : A_LYRIC_PLACE, theme: 'night' };
    if (sh === 'F') return { place: 'low', theme: 'night' };
    if (sh === 'E2') {
      if (cin.portrait) return { place: E2_LYRIC.pplace || 'low', theme: 'night' };
      return { place: 'low', x: E2_LYRIC.lx === 0.5 ? undefined : E2_LYRIC.lx, theme: 'night' };
    }
    if (sh === 'E1' || sh === 'G') return { place: cin.portrait ? TWO_LYRIC_PLACE + 0.06 : TWO_LYRIC_PLACE, theme: 'night', scale: 1.05 };
    return { place: 'low', theme: 'night' };
  },
  samples(_ctx, t) {
    return shotAt(t) === 'C' ? (cShotAt(t) === 2 ? C2_SAMPLES : C_SAMPLES) : 8;
  },
  shutter(_ctx, t) {
    // the whip-pan up to the star (A2) and the flight (B) are fast: short shutters so stars don't streak
    if (!ONE_CUT.on && t > T.little - A_PAN[0] - 0.05 && t < T.yellow + A_PAN[1] + 0.05) return A_PAN_SHUTTER;
    return t > T.little - 0.1 && t < T.growing ? FLIGHT_SHUTTER : 0.5;
  },
  update(ctx, sub0) {
    // pick the shot on the frame's time, move on the sub-frame's: a sub-frame across a cut is posed at the cut's edge
    const t = lockToShot(sub0.t, sub0.frameT, cutKey);
    const sub: SubFrame = t === sub0.t ? sub0 : { ...sub0, t };
    ctx.cin.scene.background = new THREE.Color(0x000000);
    const s = shotAt(t);
    pairWarm.intensity = 0;
    if (s === 'A') return shotA(ctx, t, sub);
    if (s === 'B') return shotB(ctx, t, sub.frameT);
    if (s === 'D') return shotD(ctx, t);
    if (s === 'E2') return shotE2(ctx, t);
    if (s === 'C') return shotC(ctx, t);
    if (s === 'E1') return shotE1(ctx, t, sub);
    if (s === 'F') return shotF(ctx, t, sub);
    if (s === 'G') return shotG(ctx, t, sub);
    return shotH(ctx, t);
  },
};
export default section;
