import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { ROOM as ROOM_LOOK, MANUAL as MANUAL_LOOK, phonePrintout, layFilmLook, sceneBg, SCENE_BG } from '../look.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { softStrike, type RoomState } from '../../../heroes/pc-room.ts';
import { CURSE_CARD, CurseSpill, curseCardCam, curseCardLook } from './a-cam.ts';
import { buildSet, DOOR_GLASS, type PcSet } from './hook-set.ts';

/**
 * DEF · ≈80.1–92.8 (builder B; docs/storyboard-14.md › DEF). The engineer, spoken
 * (typewritten slips), defines the term on the OPERATING MANUAL lying open on
 * the desk under the gauges (sections/def-manual.ts), lights curse two on A's
 * REACTOR panel, and walks up to THE GAUGE while its tubes strike.
 *
 *   PAGE-IN  (section start → "That's")       out of v1's whiteout onto the open manual
 *   TERM     "That's called prompt critical."  push down onto § 4.2 PROMPT CRITICAL
 *   PROMPT   "Prompt, as in right now."        across to row 1, PROMPT = RIGHT NOW; red china marker under
 *                                               RIGHT NOW on "right now"
 *   CRIT     "Critical, as in it won't stop."  down to row 2, CRITICAL = IT WON'T STOP; marker under it on "won't stop"
 *   LAMP     "Curse two." / "Narrow margins."  A's REACTOR panel: SPEED already lit, NARROW MARGINS strikes on "Narrow"
 *   GAUGE    "How close is safe to gone?"      a slow push onto THE GAUGE, dark; its nixies strike (hook-set.ts
 *                                               POWER_LEAD) and read 10,000 by the hook
 *
 * Words: the manual's are copy.ts › MANUAL, the definitions SHARED.define, the lamps SHARED.curses. Times:
 * hook-time.ts › defTimes. Set: hook-set.ts. Edit map: EDIT.md › B.
 */

// ---------------------------------------------------------------- tweakables
/** the fade out of v1's whiteout at the section's first frame (s) */
export const WHITE_IN = 0.45;
/** how far above the page the camera reads it (m, along the page normal), 16:9 and 9:16 */
export const READ_DIST = { land: 0.26, port: 0.46 };
/** 16:9: the page sits left of centre by this much (m, across the page) so the typed slip has the dark desk to itself,
 *  right of the page (sweep 8: on the page's top margin it printed over OPERATING MANUAL and, from "Critical", over the
 *  heading PROMPT CRITICAL) */
export const READ_SHIFT_L = 0.045;
/** over the manual, the camera looks this far up the page from the line being read (m), 16:9 and 9:16 */
export const READ_UP = { land: 0.024, port: 0.03 };
/** NARROW MARGINS strikes this long after "Narrow" begins */
export const LAMP_LAG = 0.05;
/** the room's even fill on the GAUGE shot (the room at night, as v1 before it and the hook after it) */
export const GAUGE_FILL = 0.45;
/** the cut from the curse's card to THE GAUGE leads "How close" by this much (s) */
export const CARD_CUT_LEAD = 0.42;
/** the reading camera (one path over PAGE-IN … CRIT): it lands on the § 4.2 heading PAGE_IN_END s after "That's called
 *  prompt critical." starts; it leaves for each next row MOVE_LEAD s before that row's line and reaches it MOVE_DUR s
 *  after; after "stop" it lifts LIFT_OFF m off the page, still by the cut to the lamp */
export const PAGE_IN_END = 1.65;
export const MOVE_LEAD = 0.4;
export const MOVE_DUR = 1.0;
export const LIFT_OFF = 0.04;
/** pc-room's light knobs, as v1 and the intro use them: reflections from a probe of this hall (no studio light boxes
 *  in the chrome) and the ceiling lit round each fixture */
export const ROOM_ENV = true;
export const CEILING_GLOW = 1;
/** while the manual is in shot: the warm desk lamp on its page (lux arriving there; hook-set.ts DESK_LAMP) takes over
 *  from the hall's cool tubes, dimmed to MANUAL_HALL (so the page is lamp-lit and its ink stays black) */
export const DESK_LAMP_LUX = 1.0;
export const MANUAL_HALL = 0.55;
/** 16:9 over the manual: the typed slip's anchor (fraction of the frame's height, its last row's foot), up in the
 *  page's top margin over the running head, so the § 4.2 heading PROMPT CRITICAL reads whole while its two words are
 *  defined. Round 3 (review-c 80.3-87.0): 'high' (0.17) laid the slip across the heading's top half. 9:16 keeps
 *  'high' (the slip sits on the plain wall above the page) */
export const MANUAL_PLACE_L = 0.5;
/** …and across the frame, and how wide it may run */
export const MANUAL_SLIP_L = { x: 0.84, width: 0.25, scale: 0.92 };

let set: PcSet;
let spill: CurseSpill;
type Cam = { pos: THREE.Vector3; target: THREE.Vector3; fov: number; aperture: number };
interface Shot {
  id: string;
  t0: number;
  t1: number;
  cam(t: number, o: Cam): void;
  look: 'room' | 'manual';
}
let shots: Shot[] = [];
const cam: Cam = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30, aperture: 0 };

function build(ctx: SectionCtx) {
  const D = set.D;
  const M = set.manual;
  const room = set.room;
  const [start] = ctx.clock.range('def');
  const p = () => ctx.cin.portrait;
  const n = M.normal();
  const towardOp = new THREE.Vector3(0, 0, 1).applyQuaternion(M.group.quaternion); // page normal
  const downPage = new THREE.Vector3(0, -1, 0).applyQuaternion(M.group.quaternion); // toward the operator
  void towardOp;
  /** a reading position over a page point: above it along the normal, pulled a little toward the operator */
  const over = (pt: THREE.Vector3, d: number, out: THREE.Vector3) => out.copy(pt).addScaledVector(n, d).addScaledVector(downPage, d * 0.35);
  const heading = M.boxAt('R', 'heading');
  const row1 = M.boxAt('R', 'promptRow');
  const row2 = M.boxAt('R', 'criticalRow');
  const spread = M.at('R', 0.0, 0.5);
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const rd = () => (p() ? READ_DIST.port : READ_DIST.land);
  const G = set.at('center');
  const NIX = set.at('nixies');

  /**
   * the reading camera, ONE continuous path over the four manual shots (they only differ in what the lyric does): out
   * of the whiteout down onto the § 4.2 heading by the end of "That's called prompt critical.", then across to each
   * definition row as its line starts, then a lift off the page after "stop". Each leg starts where the last one rests
   * (mv-14: each shot used to restart its own ease part-way in, so the camera jumped at every line)
   */
  const readCam = (t: number, o: Cam) => {
    const k1 = minJerk(seg(t, start, D.d1 + PAGE_IN_END));
    const k2 = minJerk(seg(t, D.d2 - MOVE_LEAD, D.d2 + MOVE_DUR));
    const k3 = minJerk(seg(t, D.d3 - MOVE_LEAD, D.d3 + MOVE_DUR));
    over(spread, rd() * 2.4, o.pos).lerp(over(heading, rd() * 1.05, tmpA), k1).lerp(over(row1, rd(), tmpA), k2).lerp(over(row2, rd(), tmpA), k3);
    o.target.copy(spread).lerp(heading, k1).lerp(row1, k2).lerp(row2, k3);
    o.pos.addScaledVector(n, LIFT_OFF * minJerk(seg(t, D.d3Stop, D.d4)));
    o.fov = p() ? 38 : 32;
    o.aperture = 0.0025;
  };
  void tmpB;

  shots = [
    { id: 'PAGE-IN', t0: -Infinity, t1: D.d1, look: 'manual', cam: readCam },
    { id: 'TERM', t0: D.d1, t1: D.d2, look: 'manual', cam: readCam },
    { id: 'PROMPT', t0: D.d2, t1: D.d3, look: 'manual', cam: readCam },
    { id: 'CRIT', t0: D.d3, t1: D.d4, look: 'manual', cam: readCam },
    {
      id: 'LAMP',
      t0: D.d4,
      // the cut out leads the next line by CARD_CUT_LEAD: the kit's read-ahead would print "How close is safe to gone?" in the
      // card's big type for 0.4 s before the cut
      t1: D.d6 - CARD_CUT_LEAD,
      look: 'room',
      cam(t, o) {
        // the curse's card (a-cam.ts CURSE_CARD): NARROW MARGINS' lamp, sharp in the dim room, SPEED's glowing in from above
        const c = curseCardCam(room, 1, ctx.cin.camera.aspect, minJerk(seg(t, D.d4, D.d6 - CARD_CUT_LEAD)));
        o.pos.copy(c.pos);
        o.target.copy(c.target);
        o.fov = c.fov;
        o.aperture = c.aperture;
      },
    },
    {
      id: 'GAUGE',
      t0: D.d6 - CARD_CUT_LEAD,
      t1: Infinity,
      look: 'room',
      cam(t, o) {
        // one eased move that comes to rest on "gone", before the cut to the hook's tubes
        const k = minJerk(seg(t, D.d6 - CARD_CUT_LEAD, D.d6Gone));
        const fov = p() ? 34 : 30;
        const asp = ctx.cin.camera.aspect;
        if (p()) {
          // 9:16: the whole instrument high in frame, a gentle close-in; the lyric keeps the panel under it
          const h = lerp(0.66 / asp, 1.08, k);
          const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
          o.target.set(G.x, G.y + 0.405 - h * 0.44, G.z);
          o.pos.set(G.x - 0.1 + 0.06 * k, o.target.y + 0.03, G.z + dist);
        } else {
          // 16:9: a slow truck from the CRT's side onto the gauge at the same scale (no push: the lyric keeps the
          // panel under it); the hook cuts in close on the tubes
          const h = 1.1;
          const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
          const tx = Math.min(G.x, 0.1 - (h / 2) * asp);
          o.target.set(lerp(tx - 0.25, tx, k), G.y + 0.405 - h * 0.44, G.z);
          o.pos.set(o.target.x - lerp(0.25, 0.12, k), o.target.y + 0.04, G.z + dist * (1.04 - 0.04 * k));
        }
        o.fov = fov;
        o.aperture = lerp(0.004, 0.0032, k);
      },
    },
  ];
}

const shotAt = (t: number) => shots.find((s) => t >= s.t0 && t < s.t1) ?? shots[shots.length - 1];

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    set = await buildSet(ctx);
    spill = new CurseSpill(ctx.group);
    build(ctx);
  },
  prepare(_ctx, t) {
    set.manual.prepare(t);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    sceneBg(ctx.cin, SCENE_BG.early);
    const { cin } = ctx;
    const D = set.D;
    const onPage = shotAt(sub.frameT).look === 'manual';
    const card = shotAt(sub.frameT).id === 'LAMP';
    const state: RoomState = {
      reactor: { lamps: [1, softStrike(sub.t, D.d5 + LAMP_LAG, CURSE_CARD.strike) * 1.25, 0, 0] },
      ai: { slide: 1 },
      gaugeLight: card ? CURSE_CARD.gaugeLight : 0.5,
      lights: onPage ? MANUAL_HALL : card ? CURSE_CARD.lights : 0.8,
      ...(card ? { fill: CURSE_CARD.fill } : onPage ? {} : { fill: GAUGE_FILL }),
      roomEnv: ROOM_ENV,
      ceilingGlow: CEILING_GLOW,
      // the dead tube beside the gauge mirrors the hall's tubes (hook-set DOOR_GLASS)
      ...(DOOR_GLASS.on ? { crt: { glass: DOOR_GLASS.glass } } : {}),
    };
    set.update(sub.t, state);
    const s = shotAt(sub.frameT);
    set.deskLamp(onPage ? DESK_LAMP_LUX : 0);
    if (card) spill.set(set.room, 1, softStrike(sub.t, D.d5 + LAMP_LAG, CURSE_CARD.strike));
    else spill.off();
    s.cam(sub.t, cam);
    if (s.look === 'manual') {
      // look a little up the page: the line being read sits below centre, and the spoken slip (placed high) trails
      // over what has already been read, never over the next definition (director r1 note 1)
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(set.manual.group.quaternion).multiplyScalar(cin.portrait ? READ_UP.port : READ_UP.land);
      cam.pos.add(up);
      cam.target.add(up);
      if (!cin.portrait) {
        const across = new THREE.Vector3(1, 0, 0).applyQuaternion(set.manual.group.quaternion).multiplyScalar(READ_SHIFT_L);
        cam.pos.add(across);
        cam.target.add(across);
      }
    }
    cin.shot(cam.pos, cam.target, { fov: cam.fov, aperture: cam.aperture });
    const [start] = ctx.clock.range('def');
    const startOnScreen = Math.max(start, 80.0);
    void startOnScreen;
    // out of v1's whiteout
    const firstFrame = shots[0];
    void firstFrame;
    const w = 1 - smooth(seg(sub.frameT - sectionStart(ctx), 0, WHITE_IN));
    if (w > 0) {
      cin.grade.flash = w;
      cin.grade.flashColor = [1, 0.97, 0.92];
    }
    cin.grade.contrast = 1.14;
    cin.grade.exposure = 0.94;
    cin.grade.lift = [0.0, 0.002, 0.004];
    cin.grade.bloom = 0.3;
  },
  lyrics: (_ctx, t) => {
    const s = shotAt(t);
    // over the manual's printed page the paper look's ink would sit in the print: the spoken line goes on its
    // own typed strip (the printout ground) instead
    if (s.look === 'manual') return { ...MANUAL_LOOK, voices: { ...MANUAL_LOOK.voices, spoken: { font: 'mono', theme: 'printout' } }, ...(_ctx.cin.portrait ? { place: 'high' as const } : { place: MANUAL_PLACE_L, ...MANUAL_SLIP_L }) };
    // the curse's card (a-cam.ts): "Curse two." / "Narrow margins." big beside the lamp
    if (s.id === 'LAMP') return curseCardLook(ROOM_LOOK, 'spoken', _ctx.cin.portrait);
    const place = s.id === 'GAUGE' ? 0.92 : 'low';
    return { ...ROOM_LOOK, place };
  },
  shutter: 0.5,
};

/** when def actually takes the screen (v1's last line holds it until it ends: video.ts › sectionAt) */
function sectionStart(ctx: SectionCtx) {
  const v1 = ctx.clock.linesIn('v1');
  const last = v1[v1.length - 1];
  const first = ctx.clock.linesIn('def')[0];
  const bar = ctx.clock.range('def')[0];
  return Math.max(bar, Math.min(last ? last.t1 + 0.25 : bar, first ? first.t0 - 0.12 : bar));
}
// 9:16: the printout strip at its phone size (look.ts PHONE_PRINTOUT)
// one line at a time on the strip (kit clearFirst: the next line swaps in place, the two never print over each other)
const shotLyrics = section.lyrics!;
section.lyrics = (ctx, t) => phonePrintout({ ...shotLyrics(ctx, t), clearFirst: true }, ctx.cin.portrait);
export default section;
export { minJerk };
