import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, clamp01, hash } from '../../../kit/anim.ts';
import { HcOffice, OFFICE, gradeOffice, drawSlate, tubeFlap } from '../../../heroes/hc-office.ts';
import { kickAt, kickDip, kickEnv } from './kick.ts';
import { PropositionCard, Envelope, LetterPile, Tally, flight, printedAt, tallyRoll, letterReady, LETTER, type LetterPose } from '../../../heroes/hc-letter.ts';
import { FLOOD, floodPlan, floodShotAt } from './patter-pile.ts';
import { flightPose, streamFlap, type Landing, type Mouth } from './paper-flight.ts';
import { tubeExitPose, exitFlaps } from './v2-letter.ts';
import { HcStamp, InkPrint, STAMP, slam, inkMotion, type SlamState } from '../../../heroes/hc-stamp.ts';
import { MindInstrument, compassReady } from '../../../heroes/cn-compass.ts';
import { Theatre } from '../../../heroes/hc-theatre.ts';
import { hatch, inkText, font } from '../../../heroes/hc-art.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { PATTER } from '../copy.ts';
import { HC } from '../palette.ts';
import { Valentine, Deed, SolidPrint, flutter, VAL, DEED } from './patter-props.ts';
import { paperTag } from './patter-hud.ts';
import { patterTimes, LINES_PATTER, type PatterTimes } from './patter-time.ts';
import { slamShutter } from './slam-shutter.ts';

/**
 * PATTER · 93.82–116.75 · "Smart is not the same as good!" (builder D).
 * Accelerating: each exchange is shorter and its cuts faster. Storyboard:
 * docs/storyboard-07.md (PATTER). Book: Ch. 5, "… AND SO ON": "Won't it get
 * more moral as it gets smarter? (Not any more than it gets more Correct
 * Nestish…)"; "Won't it choose to install love into itself…?"; "Won't it
 * respect our laws and property rights…? (Not once it has no need for our
 * civilization.)"; "The list goes on and on."
 *
 * Shots (chosen by frame time; each cuts just before its word):
 *   A1  t0 → "grows"        the tube thunks; card No. 101 (IT WILL GROW MORE MORAL) flies out and lands
 *                            on the blotter, printing the chorus's line as it's sung   "Won't it grow more moral as it"
 *   A2  → "Smart"           the brass instrument beside it: the SMART lever climbs; the GOOD needle never
 *                            moves (readouts track both)                       "grows more wise?"
 *   B   → "Won't" (2)       high over the card: the stamp's shadow, then SMART ≠ GOOD slams on "not"
 *                                                                              "Smart is not the same as good!"
 *   C   → "Smart" (2)       a lace valentine (To the Machine, with all our love) flutters down through the
 *                            lamp light onto the card                          "Won't it choose to love because it's nice?"
 *   D   → "Won't" (3)       wider, the lamp behind: SMART ≠ GOOD again, harder, on "Smart": the desk jumps,
 *                            the lamp swings and every shadow swings with it    "Smart is not the same as good!"
 *   E   → "Only"            top-down: a rolled deed shoots out of the tube, lands and unrolls: DEED OF
 *                            PROPERTY · YOUR NEIGHBOURHOOD, ribbon and wax seal "Won't it honor law and property?"
 *   F   → "neighborhood" + NEIGHBORHOOD_SUNG  close on the deed: VALID WHILE NEEDED on "needs" "Only while it needs your neighborhood!"
 *   G1–G3 (orchestra)       the flood: letters pour out of the tube faster and faster, burying the blotter;
 *                            the stamp pumps over them, a blur; the tally rolls past 250
 *   H   → PATTER_HIT − I_LEAD   the flood stops; one last letter, half out of the tube       "Won't it..."
 *   I   → + NO_HOLD          the take sings no "NO!": on the orchestra hit (PATTER_HIT, the film's one
 *                            bare-time hit) the biggest stamp yet comes down on everything: NO
 *   K   → t1                 a beat of black (the interlude fades up from it)
 * Words: copy.ts PATTER. Word times: patter-time.ts. Props: patter-props.ts (valentine, deed).
 * Heroes: builder A's office, letters and stamp (hc-office/hc-letter/hc-stamp); No. 06's brass
 * mind-instrument (cn-compass.ts, builder C of No. 06) with this film's words. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tweakables
/** cuts land this long before their word */
const CUT_LEAD = 0.1;
/** A1: the card is fired this long before the section's first frame (it's already in the air at the cut, still
 *  springing open from the roll it travelled the tube in: v2-letter tubeExitPose / EXIT_RUN) */
const A1_SHOOT = -0.15;
/** the stamp: its size (× the real 9 cm die) and the slam's hover (out of frame above) */
const STAMP_SCALE = 1.9;
const STAMP_HOVER = 0.55;
/** B: SMART ≠ GOOD lands on "not" (the ≠ is "is not the same as"); D lands on "Smart", harder */
const B_WORD: keyof PatterTimes = 'not1';
const D_WORD: keyof PatterTimes = 'smart2';
/** F: VALID WHILE NEEDED lands on "needs" */
const F_WORD: keyof PatterTimes = 'needs';
/** F, 9:16: the camera's offset from the deed, and how far right of its centre it aims, so the whole verdict is in frame */
const F_CAM_P = [-0.1, 0.375, 0.375] as const;
const F_AIM_P_X = 0.03;
/** the lamp's swing after each slam: amplitude (rad), decay (s), frequency (Hz). Its first lean is toward the
 *  theatre on the desk's left: past ~0.1 rad the green shade goes into the proscenium's gilt column (sweep 7: D at
 *  0.2 and I at 0.16 put it ~9 mm into the column for a quarter second after "Smart" and the hit), so the peaks
 *  (~0.8 × the amplitude) stay under 0.09: the shade clears the column and the shadows still swing */
const SWING = { B: 0.04, D: 0.11, I: 0.1, decay: 1.1, hz: 1.0 };
/** the camera's dip on each slam (m at its bottom, kick.ts): B "not", D "Smart", F "needs"
 *  (B's), I the orchestra hit. The camera pass (2026-10-26): these were shakes at full on the impact's frame, the
 *  probe's POPs at 107.2 and 111.2; J (from above, after the hit) holds still, the tube's thunks don't kick */
const KICK = { B: 0.0025, D: 0.0045, I: 0.008 };
/** A2: the lever climbs from SMART_FROM to SMART_TO between "grows" and the end of "wise", in steps */
const SMART_FROM = 0.06;
const SMART_TO = 0.97;
/** A2: the multipliers the SMART readout steps through as the lever climbs */
const SMART_STEPS = ['1', '10', '100', '1,000', '1,000,000'];
/** A2: the GOOD needle's fixed bearing (rad, in the dial plane) */
const GOOD_BEARING = 0.55;
/** C: the valentine falls from this high (m above the card) between "Won't" and "nice" */
const C_FROM = new THREE.Vector3(-0.05, 0.3, -0.02);
/** E: the deed is fired at "Won't" + E_SHOOT, unrolls from "law" over E_UNROLL s */
const E_SHOOT = 0.0;
const E_UNROLL = 0.9;
/** G1: the flood starts this long after "neighborhood" STARTS (s): when its sung syllables end and her held note begins.
 *  Not keyed to the word's end: round 9's timing fix (4948c2ced) held "neighborhood!" to 114.62, as she sings it, and a
 *  flood keyed to that end left the deed frozen five seconds and G1 two frames long. 0.23 keeps r17's cut at 112.16 */
const NEIGHBORHOOD_SUNG = 0.23;
/** G: the shots' cut points (s after the flood starts) */
const G2_AT = 0.85;
const G3_AT = 1.65;
/** G3: where the tally shot looks (offset from the tally's slot: its number wheels, letters landing behind) */
const G3_AIM = new THREE.Vector3(0.0, 0.0, -0.03);
/** G3: do the flood's letters cast the lamp's shadow in the tally insert? Off (round 3, the critic's row 2): letters
 *  flying between the lamp and the tally threw a shadow over the whole frame for a frame at a time, about seven
 *  blackouts in 0.7 s (a photosensitivity fault); without it the insert is one steady picture */
const G3_FLOOD_SHADOW = false;
/** G: the stamp pumps this many times a second over the pile: every other beat (the take's 143.6 bpm), one slam a shot, so
 *  letters can land under it while it's up (sweep 8; it was every beat, and they flew through it). (Round 3, a
 *  photosensitivity fix: at 7 a second its frame and the lamp's glint on it strobed the middle of the frame at
 *  4-4.5 flashes a second, over the limit of 3.) */
const PUMP_RATE = 143.6 / 60 / 2;
/** G: each pump (stamp units, s): it hovers this high, winds up, drops, holds on the paper, lifts, and glides to its
 *  next spot while it's up. Each slam takes over from the one before as its wind-up begins. (Round 3: hc-stamp's
 *  pump() switched to the next slam only on the slam's own frame, so every drop happened in one frame and showed
 *  as two see-through stamps, and the stamp jumped to its next spot mid-lift.) */
const PUMP = { hover: 0.32, windup: 0.12, drop: 0.06, hold: 0.06, lift: 0.2 };
/** G: around each drop and lift the shutter closes down to this, so the stamp reads as one crisp stamp, never see-through copies
 *  (s before the drop, after the slam) */
const PUMP_SHUTTER = { shutter: 0.14, before: 0.08, after: 0.28 };
/** H: how far the last letter gets out of the tube (fraction of its length) */
const LAST_OUT = 0.66;
/** H: the last letter comes out of the tube rolled: the roll's radius in the bore (m), how fast it opens past the mouth
 *  (radius × e^(distance/lambda)), how much tighter its inner turns are */
const LAST_ROLL = { r: 0.021, lambda: 0.45, spiral: 0.4 };
/** H: the tube's flap, pushed up by the last letter (0 shut .. 1 wide) */
const LAST_FLAP = 1;
/** H, 9:16: "WON'T IT..." in dark ink on the last letter's paper (`?wontink=0`: pale with its shade, as it was) */
const H_INK_P = typeof location === 'undefined' || new URLSearchParams(location.search).get('wontink') !== '0';
/** H: the shot before the hit begins this long before "Won't" (4) */
const I_LEAD = 0.32;
/** J: the cut from the slam (I, side on) to the NO seen from above, after the hit (s) */
const J_AT = 0.2;
/** I: the NO holds this long before the beat of black */
const NO_HOLD = 0.72;
/** I: the giant stamp sinks from this height to this one before it drops (hc-stamp units: the world height is
 *  this × NO_SCALE × 0.6, so 0.12 puts its die at the top of the wide frame) */
const NO_SINK: [number, number] = [0.13, 0.06];
/** I: the giant stamp's size (× the real die) */
const NO_SCALE = 8.5;
/** I/J: the NO print floats this far over the pile's nominal top (tilted letters poke up) */
const NO_FLOAT = 0.022;
/** I/J: the giant NO prints on the letters themselves, broken at each letter's edge, nothing on the leather between
 *  (round 3, the critic's row 15: it was one translucent layer over cards, blotter and bare desk); `?noink=0` shows the
 *  floating layer */
const NO_ON_LETTERS = typeof location === 'undefined' || new URLSearchParams(location.search).get('noink') !== '0';
/** I/J: the NO's angle on the desk (rad; 0 reads straight to the camera) */
const NO_ROT = 0.07;
/** B: after the slam the camera pushes in on the verdict (s after the word: start, end) to this offset from it */
const B_PUSH: [number, number] = [0.3, 2.2];
const B_CLOSE = { l: new THREE.Vector3(0.0, 0.13, 0.08), p: new THREE.Vector3(0.0, 0.2, 0.1) };
/** D: the close the wide pushes into (offset from the verdict on the valentine) */
/** D: the close on the verdict eases in from D_PUSH[0] of the way back; the wide creeps D_PUSH[1] of the way in */
const D_PUSH = [0.06, 0.08] as const;
const D_CUT_LEAD = 0.06;
const D_CLOSE = { l: new THREE.Vector3(-0.02, 0.14, 0.11), p: new THREE.Vector3(-0.01, 0.21, 0.13) };
/** SMART ≠ GOOD's print size (m: width, height), sized to the clean patch it lands on; its stamp's scale */
const VERDICT_SIZE: [number, number] = [0.09, 0.038];
const VERDICT_STAMP = 1.0;
/** where each verdict lands on its paper (faceAnchor metres: x right, y up the sheet; rot rad) */
const PRINT_B = { x: 0.041, y: -0.029, rot: 0.05 };
const PRINT_D = { x: 0.0, y: -0.0517, rot: -0.04 };
const PRINT_F = { x: 0.03, y: -0.018, rot: 0.15 };
/** exposure for the close shots on lamp-lit paper (the lamp's pool is hot) */
const PAPER_EXPOSURE = 0.72;
const PAPER_VEIL = { bloom: 0.14, halation: 0.1 };
/** J: the giant NO's grade */
const NO_GRADE = { exposure: 0.62, bloom: 0.12, halation: 0.08 };
/** I/J: the NO's flash (fraction of white, time constant s) and its bloom bump: a breath, not a frame-wide lift */
const NO_FLASH = { amount: 0.04, tau: 0.09, bloom: 0.12 };
/** I: a short shutter so the giant stamp's drop doesn't ghost */
const SHUTTER_HIT = 0.22;
/** B, D, F: a shorter shutter for the slams and lifts */
const SHUTTER_SLAM = 0.3;
/** G: the flood's shutter (round 3: 0.28 kept every letter crisp and the churn flickered; a normal shutter
 *  blurs the pour as a camera would, and evens out the frame-to-frame light) */
const SHUTTER_FLOOD = 0.5;
/** G: the flood's sub-frames: enough that the fast letters blur smoothly instead of as stepped copies */
const SAMPLES_FLOOD = 24;
/** grade per shot (spread over OFFICE_GRADE) */
const GRADE = { bloom: 0.34, vignette: 0.46, contrast: 1.08 };

// ---------------------------------------------------------------- the set
const SLOT = OFFICE.slots.card;
/** the instrument stands left of the card */
const INSTR_AT = new THREE.Vector3(SLOT.x - 0.25, 0, SLOT.z + 0.01);
const INSTR_H = 0.17;
const INSTR_YAW = 0.35;
/** the instrument's glass and brass reflections (cn-compass setEnv strength) */
const INSTR_ENV = 0.1;
const INSTR_GLASS = { clearcoat: 0.25, specular: 0.3 };
/** where each hope comes to rest on the blotter (they pile up) */
const REST = {
  card: { pos: new THREE.Vector3(SLOT.x, SLOT.y, SLOT.z), yaw: 0.06 },
  // the valentine lands over card No. 101's verdict (a new hope on top of the rejected one)
  val: { pos: new THREE.Vector3(SLOT.x + 0.035, SLOT.y + 0.003, SLOT.z - 0.005), yaw: -0.1 },
  deed: { pos: new THREE.Vector3(SLOT.x + 0.01, SLOT.y + 0.006, SLOT.z + 0.01), yaw: 0.04 },
};
const PILE = { centre: new THREE.Vector3(SLOT.x - 0.01, SLOT.y + 0.008, SLOT.z - 0.02), radius: 0.145 };

// ---------------------------------------------------------------- state
type Shot = 'A1' | 'A2' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G1' | 'G2' | 'G3' | 'H' | 'I' | 'J' | 'K';
const ORDER: Shot[] = ['A1', 'A2', 'B', 'C', 'D', 'E', 'F', 'G1', 'G2', 'G3', 'H', 'I', 'J', 'K'];
interface World {
  office: HcOffice;
  card: PropositionCard;
  instr: MindInstrument;
  stamp: HcStamp;
  noStamp: HcStamp;
  printB: SolidPrint;
  printD: SolidPrint;
  printF: InkPrint;
  printNo: InkPrint;
  val: Valentine;
  deed: Deed;
  pile: LetterPile;
  last: Envelope;
  tally: Tally;
  theatre: Theatre;
}
let W: World;
let T: PatterTimes;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function starts(): Record<Shot, number> {
  const g = T.neighborhood + NEIGHBORHOOD_SUNG;
  return {
    A1: T.t0,
    A2: T.grows - CUT_LEAD,
    B: T.smart1 - CUT_LEAD,
    C: T.wont2 - CUT_LEAD,
    D: T.smart2 - CUT_LEAD,
    E: T.wont3 - CUT_LEAD,
    F: T.only - CUT_LEAD,
    G1: g,
    G2: g + G2_AT,
    G3: g + G3_AT,
    H: T.wont4 - CUT_LEAD,
    I: T.hit - I_LEAD,
    J: T.hit + J_AT,
    K: T.hit + NO_HOLD,
  };
}
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'A1';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};

// ---------------------------------------------------------------- timing helpers
const slamB = (t: number) => slam(t, T[B_WORD], { hover: STAMP_HOVER });
const slamD = (t: number) => slam(t, T[D_WORD], { hover: STAMP_HOVER, drop: 0.05 });
const slamF = (t: number) => slam(t, T[F_WORD], { hover: STAMP_HOVER, drop: 0.05, hold: 0.16, lift: 0.3 });
/**
 * the giant NO: it sinks slowly into the top of frame through I (the breath before the hit), then
 * drops; it's still on the paper at the cut to J, where it has gone (the cut hides the lift)
 */
function slamI(t: number): SlamState {
  const s = slam(t, T.hit, { hover: NO_SINK[1], drop: 0.07, hold: 0.5, lift: 0.3, liftTo: 1.6 });
  if (t < T.hit - 0.07) {
    const u = seg(t, T.hit - I_LEAD - 0.05, T.hit - 0.07);
    return { ...s, height: lerp(NO_SINK[0], NO_SINK[1], u * u), show: 1, tilt: -0.04 * u };
  }
  return s;
}
const floodStart = () => T.neighborhood + NEIGHBORHOOD_SUNG + 0.05;
const floodEnd = () => T.wont4 - 0.2;
/** when flood letter i leaves the tube (patter-pile.ts: the rate climbs to one letter a frame) */
const floodShot = (i: number) => floodShotAt(i, floodStart(), floodEnd());
/** the flood's pumps: the first slam; the slam under way at t (from its wind-up), its time, the last slam's index */
const pumpT0 = () => floodStart() + 0.25;
function pumpAt(t: number) {
  const t0 = pumpT0();
  const n = Math.max(0, Math.floor((floodEnd() - t0) * PUMP_RATE));
  const k = Math.min(n, Math.max(0, Math.floor((t - t0 + PUMP.drop + PUMP.windup) * PUMP_RATE)));
  return { k, tk: t0 + k / PUMP_RATE, n };
}
/** where pump k lands on the pile (offset from its centre) and its yaw */
function pumpSpot(k: number) {
  return { x: PUMP_SPOT.x + (hash(k * 3.1) - 0.5) * PUMP_SPOT.dx, z: PUMP_SPOT.z + (hash(k * 5.7) - 0.5) * PUMP_SPOT.dz, yaw: Math.PI / 2 + (hash(k) - 0.5) * 0.6 };
}
/**
 * G: the flood's letters fly clear of the hovering stamp (sweep 7: they flew through its frame and base, 112.3-113.7):
 * a flight must miss the stamp's bounds (DODGE.margin m round them) at every DODGE.samples step (`dodgeHits`, the planner's
 * `avoid`; picked once per letter).
 */
const DODGE = { margin: 0.012, face: 0.004, samples: 18 } as const;
/** G: where the stamp pumps (offset from the pile's centre, toward the front left, away from the stream) and its spread */
const PUMP_SPOT = { x: -0.06, z: 0.06, dx: 0.1, dz: 0.07 };
/** the points of a letter tested against the stamp (its long side x, short side z, -1..1): a 5 x 3 grid */
const DODGE_PTS: [number, number][] = [];
for (const x of [-1, -0.5, 0, 0.5, 1]) for (const z of [-1, 0, 1]) DODGE_PTS.push([x, z]);
let stampBounds: THREE.Box3 | null = null;
/** the stamp's own bounds, in its group's frame (scale 1, upright, height 0) */
function stampLocalBounds(): THREE.Box3 {
  if (stampBounds) return stampBounds;
  const g = W.stamp.group;
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const b = new THREE.Box3();
  const m = new THREE.Matrix4();
  g.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box.union(b.copy(mesh.geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(inv, mesh.matrixWorld)));
  });
  stampBounds = box;
  return box;
}
const _sm = new THREE.Matrix4();
const _sq = new THREE.Quaternion();
const _se = new THREE.Euler();
const _sp = new THREE.Vector3();
const _ss = new THREE.Vector3();
/** world -> the stamp's frame at time tt (null when no stamp is up then); mirrors HcStamp.set */
function stampInverse(tt: number): { inv: THREE.Matrix4; sc: number } | null {
  const sh = shotAt(tt);
  if (sh !== 'G1' && sh !== 'G2' && sh !== 'G3') return null;
  const st = stampState(tt, sh);
  if (!st || (st.st.show ?? 1) <= 0.001) return null;
  const sc = st.scale;
  const sq = clamp01(st.st.squash ?? 0);
  _sp.set(st.pos.x, st.pos.y + (st.st.height ?? 0) * Math.max(1, sc * 0.6), st.pos.z);
  _sq.setFromEuler(_se.set(st.st.tilt ?? 0, st.yaw, 0, 'YXZ'));
  _ss.set(sc * (1 + sq * 0.05), sc * (1 - sq * 0.08), sc * (1 + sq * 0.05));
  return { inv: _sm.compose(_sp, _sq, _ss).clone().invert(), sc };
}
const _lp = new THREE.Vector3();
const _lq = new THREE.Quaternion();
/** does this flight touch the stamp? (its centre and four corners, the roll's width when rolled, at DODGE.samples steps) */
function dodgeHits(l: Landing, mouth: Mouth): number {
  const box = stampLocalBounds();
  if (box.isEmpty()) return 0;
  const t0 = l.ts - 0.03 - l.slide;
  const t1 = l.ts + l.dur;
  let hits = 0;
  for (let k = 0; k <= DODGE.samples; k++) {
    const tt = lerp(t0, t1, k / DODGE.samples);
    const S = stampInverse(tt);
    if (!S) continue;
    const p = flightPose(tt, l, mouth, LETTER.env.w);
    if ((p.show ?? 1) <= 0) continue;
    const q = p.quat ?? _lq.setFromEuler(_se.set(p.tiltX ?? 0, p.yaw ?? 0, (p.tiltZ ?? 0) + (p.flip ?? 0) * Math.PI, 'YXZ'));
    const hw = (LETTER.env.w / 2) * (p.out ?? 1);
    const hh = (LETTER.env.h / 2) * lerp(1, 1 / Math.PI, clamp01(p.curl ?? 0));
    const m = DODGE.margin / S.sc;
    const grown = box.clone().expandByScalar(m);
    // (paper flat on the pile under the die is the stamp's work, not a collision: only what's over its face counts)
    grown.min.y = Math.max(grown.min.y, DODGE.face / S.sc);
    for (const [cx, cz] of DODGE_PTS) {
      _lp.set(cx * hw, 0, cz * hh).applyQuaternion(q).add(p.pos as THREE.Vector3).applyMatrix4(S.inv);
      if (grown.containsPoint(_lp)) {
        hits++;
        break;
      }
    }
  }
  return hits;
}
/** the flood, planned once, in landing order (patter-pile.ts): each letter takes a flight that misses the hovering stamp and
 *  the letters before it, and lies on the deed and on what landed before it. `flood` fills as it plans, so the stamp's
 *  height (`pileTop`) goes by what has landed so far */
let flood: Landing[] | null = null;
function floodLandings(mouth: Mouth): Landing[] {
  if (flood) return flood;
  flood = [];
  const under = [
    { ...REST.card, w: LETTER.card.w, h: LETTER.card.h },
    { ...REST.val, w: LETTER.card.w * 1.1, h: LETTER.card.h * 1.3 },
    { ...REST.deed, w: DEED.w, h: DEED.h },
  ].map((u) => ({ x: u.pos.x, z: u.pos.z, yaw: u.yaw, w: u.w, h: u.h, y: u.pos.y + 0.001 }));
  const r = floodPlan(mouth, floodShot, {
    under,
    into: flood,
    avoid: (l) => dodgeHits(l, mouth),
  });
  // (how many moments of the plan still touch, and which seed made it, for seeking a clean seed: FLOOD.seed)
  (globalThis as { __hcFlood?: unknown }).__hcFlood = { left: r.left, seed: r.seed, mouth: mouth.pos.toArray(), dir: mouth.dir.toArray() };
  return flood;
}
/** the flood's shutter: PUMP_SHUTTER around each drop, else SHUTTER_FLOOD */
function floodShutter(t: number) {
  const { tk } = pumpAt(t);
  return t > tk - PUMP.drop - PUMP_SHUTTER.before && t < tk + PUMP_SHUTTER.after ? PUMP_SHUTTER.shutter : SHUTTER_FLOOD;
}
/** the lamp's swing (rad) after the slams */
function lampRock(t: number) {
  const osc = (t0: number, amp: number) => (t < t0 ? 0 : amp * Math.exp(-(t - t0) / SWING.decay) * Math.sin(2 * Math.PI * SWING.hz * (t - t0)));
  let r = osc(T[B_WORD], SWING.B) + osc(T[D_WORD], SWING.D) + osc(T[F_WORD], SWING.B) + osc(T.hit, SWING.I);
  // the flood rattles it
  r += 0.02 * smooth(seg(t, floodStart(), floodStart() + 0.6)) * (1 - smooth(seg(t, floodEnd(), floodEnd() + 0.3))) * Math.sin(t * 23);
  return r;
}
/** the stamp's state for the frame's shot (null = hidden) */
function stampState(t: number, s: Shot): { st: SlamState; pos: THREE.Vector3; yaw: number; scale: number } | null {
  if (s === 'B' || s === 'A2') return { st: slamB(t), ...printPose(W.printB), scale: VERDICT_STAMP };
  if (s === 'D') return { st: slamD(t), ...printPose(W.printD), scale: VERDICT_STAMP };
  if (s === 'F' || s === 'E') return { st: slamF(t), ...printPose(W.printF), scale: STAMP_SCALE };
  if (s === 'G1' || s === 'G2' || s === 'G3') {
    const { k, tk, n } = pumpAt(t);
    const st = slam(t, tk, { hover: PUMP.hover, drop: PUMP.drop, hold: PUMP.hold, lift: PUMP.lift, liftTo: PUMP.hover });
    // up after slam k, it glides to slam k+1's spot (done before that one's wind-up)
    const go = k < n ? smooth(seg(t, tk + PUMP.hold, tk + 1 / PUMP_RATE - PUMP.drop - PUMP.windup)) : 0;
    const a = pumpSpot(k);
    const b = pumpSpot(Math.min(n, k + 1));
    const p = PILE.centre.clone().add(V3(lerp(a.x, b.x, go), 0, lerp(a.z, b.z, go)));
    // (it comes down on the pile as it stands at each slam, and carries that height across the glide to the next)
    p.y = lerp(pileTop(tk, PILE.centre.x + a.x, PILE.centre.z + a.z), pileTop(tk + 1 / PUMP_RATE, PILE.centre.x + b.x, PILE.centre.z + b.z), go) + 0.001;
    return { st: t < pumpT0() - PUMP.drop - PUMP.windup ? st : { ...st, show: 1 }, pos: p, yaw: lerp(a.yaw, b.yaw, go), scale: STAMP_SCALE };
  }
  return null;
}
/** a print's world centre and the stamp yaw that lays its die along it */
function printPose(pr: { mesh: THREE.Mesh }) {
  pr.mesh.updateWorldMatrix(true, false);
  const pos = new THREE.Vector3().setFromMatrixPosition(pr.mesh.matrixWorld);
  const ax = new THREE.Vector3(1, 0, 0).transformDirection(pr.mesh.matrixWorld);
  // the die's long axis is the stamp's local z
  const yaw = Math.atan2(ax.x, ax.z);
  return { pos, yaw };
}
/** the flood pile's top at t: over (x, z) when given (the stamp's die: any letter whose middle is within `DIE_REACH` m of it can
 *  lie under it), else over all of it; `tilt`: a letter's high edge is about this much over its middle, m per rad of its tilt */
const DIE_REACH = 0.24;
const EDGE_RISE = 0.1;
function pileTop(t: number, x?: number, z?: number) {
  let top = PILE.centre.y + 0.001;
  for (const l of flood ?? []) {
    if (t < l.ts + l.dur) continue;
    if (x !== undefined && z !== undefined && Math.hypot(l.rest.pos.x - x, l.rest.pos.z - z) > DIE_REACH) continue;
    top = Math.max(top, l.rest.pos.y + 0.002 + EDGE_RISE * (Math.abs(l.rest.tiltX ?? 0) + Math.abs(l.rest.tiltZ ?? 0)));
  }
  return top;
}

// ---------------------------------------------------------------- the card's vignette: an owl (wisdom) under a halo (goodness)
function owlVignette(c: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w / 2;
  const cy = h * 0.58;
  const s = h * 0.36;
  c.save();
  c.fillStyle = HC.ink;
  c.strokeStyle = HC.ink;
  // body
  c.beginPath();
  c.ellipse(cx, cy, s * 0.62, s * 0.85, 0, 0, Math.PI * 2);
  hatch(c, [cx - s, cy - s, cx + s, cy + s], -0.6, 7, (x, y) => 0.35 + 0.45 * ((x - cx) / s + 0.6));
  c.lineWidth = 4;
  c.beginPath();
  c.ellipse(cx, cy, s * 0.62, s * 0.85, 0, 0, Math.PI * 2);
  c.stroke();
  // ear tufts
  c.beginPath();
  c.moveTo(cx - s * 0.5, cy - s * 0.62);
  c.lineTo(cx - s * 0.36, cy - s * 1.0);
  c.lineTo(cx - s * 0.16, cy - s * 0.72);
  c.moveTo(cx + s * 0.5, cy - s * 0.62);
  c.lineTo(cx + s * 0.36, cy - s * 1.0);
  c.lineTo(cx + s * 0.16, cy - s * 0.72);
  c.fill();
  // eyes
  for (const sx of [-1, 1]) {
    c.fillStyle = '#EFE6D2';
    c.beginPath();
    c.arc(cx + sx * s * 0.24, cy - s * 0.38, s * 0.2, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = HC.ink;
    c.beginPath();
    c.arc(cx + sx * s * 0.24, cy - s * 0.36, s * 0.08, 0, Math.PI * 2);
    c.fill();
  }
  // beak
  c.beginPath();
  c.moveTo(cx - s * 0.06, cy - s * 0.24);
  c.lineTo(cx + s * 0.06, cy - s * 0.24);
  c.lineTo(cx, cy - s * 0.1);
  c.fill();
  // a mortarboard, and above it the halo it hasn't got: a dotted ring
  c.beginPath();
  c.moveTo(cx - s * 0.55, cy - s * 0.98);
  c.lineTo(cx, cy - s * 1.18);
  c.lineTo(cx + s * 0.55, cy - s * 0.98);
  c.lineTo(cx, cy - s * 0.8);
  c.closePath();
  c.fill();
  c.setLineDash([6, 8]);
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(cx, cy - s * 1.42, s * 0.45, s * 0.12, 0, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  // the perch
  c.fillRect(cx - s * 0.9, cy + s * 0.86, s * 1.8, 6);
  c.restore();
  void inkText;
  void font;
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number, frameT = t): Cam {
  const P = ctx.cin.portrait;
  const u = seg(t, shotStart(s), shotEnd(s));
  const k = easeInOutCubic(u);
  const card = REST.card.pos;
  const mouth = W.office.tubeMouth().pos;
  const instr = INSTR_AT.clone().add(V3(0, INSTR_H * 0.5, 0));
  switch (s) {
    case 'A1': {
      // front-left, low: the tube fires from the back right, the card skids onto the blotter beside the
      // instrument; a slow drift right with it
      const pos = card.clone().add(P ? V3(-0.06, 0.4, 0.5) : V3(-0.1, 0.3, 0.38)).add(V3(0.03 * k, -0.02 * k, -0.03 * k));
      const tgt = card.clone().lerp(mouth, lerp(0.32, 0.1, k)).add(V3(-0.02, -0.03, 0.02));
      return { pos, tgt, fov: P ? 44 : 32, focus: pos.distanceTo(card), ap: 0.004 };
    }
    case 'A2': {
      // the instrument from the front right and above: the dial (the GOOD needle) through the dome, the SMART lever
      const pos = instr.clone().add((P ? V3(0.12, 0.24, 0.34) : V3(0.16, 0.17, 0.26)).multiplyScalar(lerp(1, 0.88, k)));
      const tgt = instr.clone().add(V3(P ? 0.01 : 0.03, 0.0, 0));
      return { pos, tgt, fov: P ? 42 : 30, focus: pos.distanceTo(instr), ap: 0.0025 };
    }
    case 'B': {
      // high over the card: the stamp's shadow, the slam; then a push in until the verdict fills the frame
      const pr = printPose(W.printB).pos;
      const a = card.clone().add(P ? V3(0.03, 0.48, 0.3) : V3(0.05, 0.33, 0.24));
      const b2 = pr.clone().add(P ? B_CLOSE.p : B_CLOSE.l);
      const push = easeInOutCubic(seg(t, T[B_WORD] + B_PUSH[0], T[B_WORD] + B_PUSH[1]));
      const pos = a.lerp(b2, push);
      const tgt = card.clone().add(V3(0, 0, -0.005)).lerp(pr, push);
      return { pos, tgt, fov: P ? 44 : 32, focus: pos.distanceTo(tgt), ap: 0.003 };
    }
    case 'C': {
      // low at the blotter's front edge, looking up into the lamp as the lace valentine flutters down
      // through its light, tilting down with it as it lands
      // the camera's aim follows the heart down (its height, not its sideways sway), settling on the card
      const land = smooth(seg(t, T.because, T.niceEnd + 0.3));
      const pos = card.clone().add(P ? V3(0.02, 0.06, 0.42) : V3(0.03, 0.05, 0.32)).add(V3(0, 0.06 * land, -0.05 * land));
      const vy = Math.max(card.y, W.val.group.position.y);
      const follow = V3(card.x - 0.03, lerp(vy, card.y, land) + 0.02 * (1 - land), lerp(W.val.group.position.z, card.z, land));
      const tgt = follow.lerp(card.clone().add(V3(0, 0.0, 0)), land);
      return { pos, tgt, fov: P ? 46 : 34, focus: pos.distanceTo(W.val.group.position), ap: 0.003 };
    }
    case 'D': {
      // wider, from the front: the whole lamp behind the blotter, so its swing (and every shadow) reads
      const wide = card.clone().add(P ? V3(-0.1, 0.3, 0.86) : V3(-0.12, 0.22, 0.62));
      const close = printPose(W.printD).pos.add(P ? D_CLOSE.p : D_CLOSE.l);
      // (the polish pass: the wide holds through the slam and the lamp's swing, then a cut on "good" to the verdict,
      // easing in; the push used to cross 0.5 m in a second at ~80 px a frame)
      const inV = frameT >= T.good2 - D_CUT_LEAD ? 1 : 0;
      const push = inV ? 1 - D_PUSH[0] * (1 - easeInOutCubic(seg(t, T.good2 - D_CUT_LEAD, shotEnd('D')))) : D_PUSH[1] * easeInOutCubic(seg(t, shotStart('D'), T.good2 - D_CUT_LEAD));
      const pos = wide.lerp(close, push);
      const tgt = card.clone().add(V3(-0.15, 0.17, -0.18)).lerp(printPose(W.printD).pos, push);
      return { pos, tgt, fov: P ? 46 : 34, focus: pos.distanceTo(tgt), ap: 0.005 };
    }
    case 'E': {
      // top-down over the blotter: the deed lands and unrolls
      const pos = card.clone().add(P ? V3(0.0, 0.62, 0.16) : V3(0.02, 0.45, 0.14)).add(V3(0, -0.04 * k, 0));
      return { pos, tgt: card.clone().add(V3(0, 0, -0.01)), fov: P ? 44 : 34, focus: pos.distanceTo(card), ap: 0.003 };
    }
    case 'F': {
      // close 3/4 on the deed: the seal, the street, the verdict
      // (sweep 8: 9:16 stood closer and aimed left of the deed: the frame cut VALID WHILE NEEDED to "WHILE NEE", 111.5-113)
      const pos = card.clone().add(P ? V3(F_CAM_P[0], F_CAM_P[1], F_CAM_P[2]) : V3(-0.1, 0.22, 0.24)).add(V3(0.03 * k, -0.01 * k, -0.02 * k));
      return { pos, tgt: card.clone().add(V3(P ? F_AIM_P_X : -0.01, 0, 0.0)), fov: P ? 44 : 32, focus: pos.distanceTo(card), ap: 0.003 };
    }
    case 'G1': {
      // wide from the front left: the tube spewing an arc of letters onto the blotter, the stamp pumping
      const mid = card.clone().lerp(mouth, 0.45);
      const pos = mid.clone().add(P ? V3(-0.36, 0.42, 1.25) : V3(-0.42, 0.32, 0.92)).add(V3(0.05 * k, 0, -0.05 * k));
      return { pos, tgt: mid.clone().add(V3(-0.04, 0.02, 0)), fov: P ? 46 : 34, focus: pos.distanceTo(mid), ap: 0.005 };
    }
    case 'G2': {
      // closer: the stamp hammering the rising pile, a blur, letters raining past
      const c = PILE.centre.clone();
      const pos = c.clone().add(P ? V3(-0.2, 0.42, 0.8) : V3(-0.24, 0.3, 0.6)).add(V3(0.03 * k, 0, 0));
      return { pos, tgt: c.clone().add(V3(0.04, 0.05, -0.04)), fov: P ? 42 : 30, focus: pos.distanceTo(c), ap: 0.004 };
    }
    case 'G3': {
      // the brass tally rolling past 250, letters landing behind it
      const ta = V3(OFFICE.slots.tally.x, OFFICE.slots.tally.y + 0.02, OFFICE.slots.tally.z);
      const pos = ta.clone().add(P ? V3(0.04, 0.3, 0.22) : V3(0.06, 0.22, 0.18)).add(V3(0, -0.02 * k, -0.01 * k));
      const aim = ta.clone().add(G3_AIM);
      return { pos, tgt: aim, fov: P ? 42 : 30, focus: pos.distanceTo(aim), ap: 0.003 };
    }
    case 'H': {
      // the tube's mouth, side on: one last letter, half out
      const d = W.office.tubeMouth().dir;
      const side = new THREE.Vector3(-d.z, 0, d.x).normalize();
      // in front of the mouth and above: the letter sticks out toward us, its address up, the dark bore behind
      const pos = mouth.clone().addScaledVector(d, P ? 0.42 : 0.36).addScaledVector(side, P ? 0.2 : 0.12).add(V3(0, P ? 0.17 : 0.15, 0)).addScaledVector(d, -0.04 * k);
      const tip = mouth.clone().addScaledVector(d, 0.05).add(V3(0, -0.01, 0)).addScaledVector(side, P ? 0.01 : 0);
      return { pos, tgt: tip, fov: P ? 44 : 30, focus: pos.distanceTo(tip), ap: 0.003 };
    }
    case 'I': {
      // side on and wide: the giant stamp comes down out of the dark onto the whole desk
      const c = PILE.centre.clone().add(V3(-0.04, 0.18, -0.02));
      const kick = kickDip(kickAt(t, T.hit), KICK.I);
      const pos = c.clone().add(P ? V3(-0.3, 0.05, 2.2) : V3(-0.35, 0.02, 1.55)).add(kick);
      return { pos, tgt: c, fov: P ? 50 : 40, focus: pos.distanceTo(c), ap: 0.004 };
    }
    default: {
      // J (and K): from above: NO, printed over everything
      const c = PILE.centre.clone().add(V3(-0.02, 0, 0));
      const pos = c.clone().add(P ? V3(0.0, 1.3, 0.32) : V3(0.0, 0.88, 0.3)).add(V3(0, 0.04 * seg(t, T.hit + J_AT, T.hit + NO_HOLD), 0));
      return { pos, tgt: c, fov: P ? 46 : 38, focus: pos.distanceTo(c), ap: 0.003 };
    }
  }
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = patterTimes(ctx);
    const cin = ctx.cin;
    await letterReady();
    await compassReady();
    const office = await HcOffice.create(cin);
    ctx.group.add(office.group);
    // no printed line on No. 101: its print band stays clean for the verdict (the read-along carries the line)
    const card = new PropositionCard(cin, { number: PATTER.moral.number, hope: PATTER.moral.hope, vignette: owlVignette });
    ctx.group.add(card.group);
    const instr = new MindInstrument({ variant: 'alien', words: { smart: PATTER.instrument.smart, wants: PATTER.instrument.good } });
    await instr.ready;
    instr.setEnv(cin.envMap, INSTR_ENV);
    // its additive glass dome catches the lamp hard in this office: soften the dome's speculars (our instance only)
    instr.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
      if (m && m.blending === THREE.AdditiveBlending && 'clearcoat' in m) {
        m.clearcoat = INSTR_GLASS.clearcoat;
        m.specularIntensity = INSTR_GLASS.specular;
      }
    });
    instr.group.position.copy(INSTR_AT);
    instr.group.scale.setScalar(INSTR_H);
    instr.group.rotation.y = INSTR_YAW;
    ctx.group.add(instr.group);
    const stamp = await HcStamp.create(cin);
    ctx.group.add(stamp.group);
    const noStamp = await HcStamp.create(cin);
    ctx.group.add(noStamp.group);
    const dw = STAMP.dieL * STAMP_SCALE;
    const dh = STAMP.dieW * STAMP_SCALE;
    // SMART ≠ GOOD is a solid print (words knocked out of a vermilion field) so it reads over the card's print
    const printB = new SolidPrint(cin, PATTER.verdictWords, { w: VERDICT_SIZE[0], h: VERDICT_SIZE[1], seed: 11 });
    printB.mesh.position.set(PRINT_B.x, PRINT_B.y, 0.0006);
    printB.mesh.rotation.z = PRINT_B.rot;
    card.faceAnchor.add(printB.mesh);
    const val = new Valentine(cin);
    ctx.group.add(val.group);
    const printD = new SolidPrint(cin, PATTER.verdictWords, { w: VERDICT_SIZE[0], h: VERDICT_SIZE[1], seed: 23 });
    printD.mesh.position.set(PRINT_D.x, PRINT_D.y, 0.0006);
    printD.mesh.rotation.z = PRINT_D.rot;
    val.faceAnchor.add(printD.mesh);
    const deed = new Deed(cin);
    ctx.group.add(deed.group);
    const printF = new InkPrint(cin, PATTER.verdictDeed, { w: dw, h: dh * 1.25, seed: 31 });
    printF.mesh.position.set(PRINT_F.x, PRINT_F.y, 0.0006);
    printF.mesh.rotation.z = PRINT_F.rot;
    deed.faceAnchor.add(printF.mesh);
    const pile = new LetterPile(cin, { count: FLOOD.n, kind: 'envelope', copes: PATTER.flood, decal: NO_ON_LETTERS });
    ctx.group.add(pile.mesh);
    const last = new Envelope(cin, { number: PATTER.last.number });
    ctx.group.add(last.group);
    const tally = new Tally(cin);
    ctx.group.add(tally.group);
    const printNo = new InkPrint(cin, PATTER.no, { w: STAMP.dieL * NO_SCALE, h: STAMP.dieW * NO_SCALE, seed: 41, color: HC.stampDeep });
    printNo.mesh.rotation.x = -Math.PI / 2;
    printNo.mesh.rotation.z = NO_ROT;
    ctx.group.add(printNo.mesh);
    // builder B's theatre stands on the left of the desk, curtain down, between the acts (continuity)
    const theatre = await Theatre.create({ env: cin.envMap, lights: 1 });
    theatre.root.position.copy(OFFICE.theatre.pos);
    theatre.root.scale.setScalar(OFFICE.theatre.scale);
    ctx.group.add(theatre.root);
    W = { office, card, instr, stamp, noStamp, printB, printD, printF, printNo, val, deed, pile, last, tally, theatre };
    void VAL;
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x000000);
    const sIdx = ORDER.indexOf(s);
    const mouth = W.office.tubeMouth();
    // ---- the tube: its shots (the card, the deed, the flood, the last letter)
    const tCard = T.t0 + A1_SHOOT;
    const tDeed = T.wont3 + E_SHOOT;
    // ---- the hopes on the blotter
    const fc0 = flight(t, tCard, mouth, REST.card, { dur: 0.42, arc: 0.1 });
    // it left the 56 mm bore rolled and springs open face up as it hands over to the flight
    const ex = tubeExitPose(t, tCard, mouth, fc0, LETTER.card.h);
    const fc = ex.pose;
    const sb = slamB(t);
    const sd = slamD(t);
    const sf = slamF(t);
    const si = slamI(t);
    W.card.set({
      ...fc,
      lift: 0,
      flex: ex.roll ? 0 : sb.flex + 0.6 * sd.flex + 0.4 * sf.flex,
      printed: printedAt(t, [T.wont1, T.wont1 + 0.25, T.grow, T.grow + 0.26, T.moral, T.moral + 0.48, T.moral + 0.62, T.grows, T.grows + 0.52, T.wise]),
      show: sIdx <= ORDER.indexOf('F') ? fc.show : 0,
    });
    W.card.curl(ex.roll);
    W.printB.set(inkMotion(t, T[B_WORD]));
    // the valentine flutters down between "Won't" and "nice"
    const vf = flutter(t, T.wont2 - 0.15, T.nice + 0.05, REST.val.pos.clone().add(C_FROM), REST.val);
    W.val.set({ ...vf, flex: sd.flex * 1.2 + 0.4 * sf.flex, show: t >= T.wont2 - 0.15 && sIdx <= ORDER.indexOf('F') ? 1 : 0 });
    W.printD.set(inkMotion(t, T[D_WORD]));
    // the deed: fired rolled, lands, unrolls from "law"
    const fd = flight(t, tDeed, mouth, REST.deed, { dur: 0.4, arc: 0.08, spin: 0 });
    const unroll = easeOutExpo(seg(t, T.law - 0.05, T.law - 0.05 + E_UNROLL));
    W.deed.set({ ...fd, unroll, flex: sf.flex, show: sIdx >= ORDER.indexOf('E') && sIdx <= ORDER.indexOf('G3') ? fd.show : 0 });
    W.printF.set(inkMotion(t, T[F_WORD]));
    // ---- the flood
    const flooding = sIdx >= ORDER.indexOf('G1') && sIdx <= ORDER.indexOf('K');
    W.pile.mesh.visible = flooding;
    W.pile.mesh.castShadow = s !== 'G3' || G3_FLOOD_SHADOW;
    if (flooding) {
      const plan = floodLandings(mouth);
      for (let i = 0; i < FLOOD.n; i++) {
        const l = plan[i];
        const ts = l.ts;
        const p = flightPose(t, l, mouth, LETTER.env.w);
        // (the polish pass: in H the camera sits in front of the tube's mouth, so the flood's last letters, still in
        // flight at the cut, flew through the lens as a full-frame smear: they're gone in H)
        if (s === 'H' && t < ts + l.dur) p.show = 0;
        W.pile.pose(i, p);
      }
      W.pile.commit();
    }
    // ---- the last letter: half out of the tube, trembling
    const lastOn = s === 'H' || s === 'I' || s === 'J';
    W.last.group.visible = lastOn;
    if (lastOn) {
      // it pushes out to halfway on "Won't", then stalls there, nudging, as the music holds its breath
      const out = smooth(seg(t, T.wont4 - 0.25, T.wont4 + 0.15)) * LAST_OUT + 0.012 * smooth(seg(t, T.it4, T.it4End + 0.1));
      const d = mouth.dir;
      // its bottom edge (local +z) comes out first, so the address reads to a camera in front of the mouth
      const yaw = Math.atan2(d.x, d.z);
      const pos = mouth.pos.clone().addScaledVector(d, -LETTER.env.h * 0.5 + out * LETTER.env.h).add(V3(0, -0.006, 0));
      W.last.set({ pos, yaw, tiltX: Math.asin(-d.y), show: 1 });
      // it travels the tube rolled (the bore is 56 mm, the envelope 235 mm wide) and springs open as it clears the mouth
      W.last.curl({ mouthZ: (0.5 - out) * LETTER.env.h, ...LAST_ROLL });
    }
    // ---- the stamp
    const st = stampState(t, s);
    if (st) W.stamp.set({ pos: st.pos, yaw: st.yaw, scale: st.scale, ...st.st });
    else W.stamp.set({ show: 0 });
    // the giant NO
    const noOn = s === 'I' || s === 'J' || s === 'K';
    const noStampOn = s === 'I';
    if (noOn) {
      const top = pileTop(t) + NO_FLOAT;
      if (noStampOn) W.noStamp.set({ pos: V3(PILE.centre.x - 0.02, top, PILE.centre.z), yaw: Math.PI / 2 - NO_ROT, scale: NO_SCALE, ...si });
      else W.noStamp.set({ show: 0 });
      W.printNo.mesh.position.set(PILE.centre.x - 0.02, top, PILE.centre.z);
      const ink = inkMotion(t, T.hit);
      if (NO_ON_LETTERS) {
        W.printNo.set({ amount: 0 });
        W.printNo.mesh.updateWorldMatrix(true, false);
        W.pile.inkDecal({ ...W.printNo.ink, matrixWorld: W.printNo.mesh.matrixWorld, ...ink });
      } else W.printNo.set(ink);
    } else {
      W.noStamp.set({ show: 0 });
      W.printNo.set({ amount: 0 });
      W.pile.inkDecal({ ...W.printNo.ink, matrixWorld: W.printNo.mesh.matrixWorld, amount: 0, spread: 0 });
    }
    // ---- the instrument: the lever climbs in steps as "grows more wise" is sung; the needle never moves
    const climb = smooth(seg(t, T.grows, T.wiseEnd));
    const stepped = Math.floor(climb * 4) / 4 + smooth(((climb * 4) % 1) * 3) / 4;
    const kick = SMART_STEPS.reduce((m, _, i) => Math.max(m, t > T.grows + (i * (T.wiseEnd - T.grows)) / 4 ? Math.exp(-(t - (T.grows + (i * (T.wiseEnd - T.grows)) / 4)) / 0.12) : 0), 0);
    W.instr.update(t, { smart: lerp(SMART_FROM, SMART_TO, clamp01(stepped)), wants: GOOD_BEARING, twitch: 0, glow: 1, kick, sway: 0 });
    W.instr.group.visible = sIdx <= ORDER.indexOf('D');
    // ---- the tally (front right): it rolls past the flood
    W.tally.set({
      pos: OFFICE.slots.tally,
      yaw: -0.35,
      received: tallyRoll(t, [
        [T.t0 - 1, PATTER.moral.number],
        [T.wont2, PATTER.moral.number + 1],
        [T.wont3, PATTER.moral.number + 2],
        ...Array.from({ length: 12 }, (_, i) => [floodShot(Math.floor((i / 11) * (FLOOD.n - 1))) + 0.3, Math.round(lerp(PATTER.tally.from + 1, PATTER.tally.to, i / 11))] as [number, number]),
      ]),
      plus: 0,
      granted: 0,
      show: 1,
    });
    W.theatre.update({ t, curtain: 0, footlights: 0.35, stageKey: 0, glow: 0.2 });
    // ---- the office: the jolts, the swing, the tube's thunks
    const jolt = Math.max(sb.jolt * 0.6, sd.jolt, sf.jolt * 0.7, si.jolt * 1.4);
    // the card's and the deed's shots blow the flap wide and hold it while the roll is in the mouth (exitFlaps), the
    // flood's thunk it (tubeFlap); the last letter holds it at LAST_FLAP
    const flapOpen = t > T.wont4 - 0.3 && t < T.hit + 0.5 ? LAST_FLAP * smooth(seg(t, T.wont4 - 0.3, T.wont4 - 0.1)) : Math.max(exitFlaps(t, [tCard, tDeed]), streamFlap(t, floodShot(0), floodShot(FLOOD.n - 1), (x) => tubeFlap(x, [floodShot(FLOOD.n - 1)])));
    W.office.set({ t, lamp: 1, lampRock: lampRock(t), jolt, flap: flapOpen, door: 1, show: { tray: false } }, sub);
    // ---- camera
    const cam = camFor(ctx, s, t, sub.frameT);
    // (round 3: no shake in the flood: the camera jolted on every pump in G2 and on the tube's thunks in G1)
    // (the camera pass: one eased dip per slam, kick.ts; no kick on the tube's thunks)
    const dip = s === 'B' ? kickEnv(sb.after) * KICK.B : s === 'D' ? kickEnv(sd.after) * KICK.D : s === 'F' ? kickEnv(sf.after) * KICK.B : 0;
    cam.pos.add(kickDip(1, dip));
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('dcam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    } else cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus ?? cam.pos.distanceTo(cam.tgt), aperture: cam.ap });
    // ---- grade
    gradeOffice(cin, GRADE);
    const G = cin.grade;
    // the NO lands as weight: a breath of warm light and a little bloom at the die, keyed on the frame's time (the
    // polish pass, review r2: a 0.55 full-frame flash lifted every black to grey for a frame and read as a glitch)
    const ft = sub.frameT;
    const flash = ft >= T.hit ? Math.exp(-(ft - T.hit) / NO_FLASH.tau) : 0;
    G.flash = NO_FLASH.amount * flash;
    G.flashColor = [1, 0.75, 0.68];
    G.bloom += NO_FLASH.bloom * flash;
    if (s === 'B' || s === 'C' || s === 'E' || s === 'F') {
      G.exposure = PAPER_EXPOSURE;
      // (sweep 8: little bloom or halation on the lamp-lit paper: their veil washed its black print to tan)
      G.bloom = PAPER_VEIL.bloom;
      G.halation = PAPER_VEIL.halation;
    }
    // (the giant NO from above: down from the lamp's hot pool, so the red reads on the paper)
    if (s === 'J') {
      G.exposure = NO_GRADE.exposure;
      G.bloom = NO_GRADE.bloom + NO_FLASH.bloom * flash;
      G.halation = NO_GRADE.halation;
    }
    if (s === 'K') {
      G.exposure = 0;
      G.fade = 1;
    }
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    if (s === 'K') return;
    // (sweep 8: no slate over the close cards: it printed across their titles, 99.5-100.5, 106.75-107)
    // (nor in 9:16's first flood shot: it printed across THE MACHINE on the door, 112.25-113)
    if (s !== 'B' && s !== 'D' && !(P && s === 'G1')) drawSlate(cin, 1);
    const k = P ? 1.55 : 1.35;
    if (s === 'A2') {
      // the readouts: SMART climbing, GOOD unchanged
      const climb = clamp01((t - T.grows) / (T.wiseEnd - T.grows));
      const idx = Math.min(SMART_STEPS.length - 1, Math.floor(climb * SMART_STEPS.length));
      const lever = cin.project(W.instr.anchor('throttle'));
      const needle = cin.project(W.instr.anchor('needleTip'));
      const a1 = smooth(seg(t, T.grows - 0.05, T.grows + 0.2));
      const a2 = smooth(seg(t, T.grows + 0.2, T.grows + 0.45));
      paperTag(c, lever.x + (P ? 60 : 260), lever.y - (P ? 220 : 120), PATTER.readout.smart, PATTER.readout.smartValue(SMART_STEPS[idx]), { a: a1, k, W: cin.W, H: cin.H, anchor: lever });
      paperTag(c, needle.x - (P ? 40 : 300), needle.y - (P ? 260 : 150), PATTER.readout.good, PATTER.readout.goodValue, { a: a2, k, W: cin.W, H: cin.H, anchor: needle });
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    // (H, 9:16, round 4: the last letter's cream paper fills the frame's foot, and the pale line stood on it in a grey
    // oval of shade; there it is inked on the paper, as on every other lit sheet. `?wontink=0` shows the before)
    if (s === 'H' && P && H_INK_P) return { ...VOICES_ON_PAPER, place: 0.8, scale: 1.1 };
    if (s === 'I' || s === 'J' || s === 'H') return { ...VOICES, place: P ? 0.8 : 'low', scale: 1.1 };
    return { ...VOICES, place: P ? 0.84 : 'low' };
  },

  samples: (_ctx, t) => {
    const s = shotAt(t);
    return s === 'G1' || s === 'G2' || s === 'G3' ? SAMPLES_FLOOD : 8;
  },

  shutter: (ctx, t) => {
    const s = shotAt(t);
    return s === 'I' ? SHUTTER_HIT : s === 'B' || s === 'D' || s === 'F' ? slamShutter(t, [T[B_WORD], T[D_WORD], T[F_WORD]], SHUTTER_SLAM) : s === 'G1' || s === 'G2' || s === 'G3' ? floodShutter(t) : s === 'J' ? 0.4 : 0.5;
  },
};
export default section;
