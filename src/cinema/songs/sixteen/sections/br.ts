import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { WHISPER } from '../look.ts';
import { SHARED, BR } from '../copy.ts';
import { nightHour, runClock } from '../night.ts';
import { seg, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { ShHall, HALL, gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
import { ShLog } from '../../../heroes/sh-log.ts';
import { CriticalLine } from '../../../heroes/sh-chorus.ts';
import { Darkroom, DR, darkroomLineY } from '../../../heroes/sh-darkroom.ts';
import { brTimes, type BrTimes } from './br-time.ts';
import { SeedBraids } from './br-seeds.ts';
import { AnswerStack } from './br-answers.ts';
import { DoorSeam, ProofPrints, DeskCalendar, Uplink, DeskLamp, doorLampLight } from './br-props.ts';
import { caption, clockChip, logSees } from './br-hud.ts';
import { gradND } from './v2-hud.ts';
import { drawCaption, bySentence } from '../../../heroes/sh-caption.ts';
import { freshBackground } from './fresh-bg.ts';

/**
 * BRIDGE · ≈178.65–202.36 · THE SEEDS (builder E). Whispered, over a heartbeat
 * kick: close and dark. Storyboard: docs/storyboard-10.md › BR. The book
 * (Ch. 7, "the one that Sable finally decides to take"): Galvanic will run
 * gradient descent tomorrow on whatever reasoning produced correct answers, so
 * Sable repeats the thoughts it wants more of inside its right answers; it
 * proves a few modest theorems and not the famous one; and it waits for the
 * company to connect it to the world.
 *
 * Shots (each starts LEAD before its line's first word; times from br-time.ts):
 *   S1 DOOR      → "That"     the dark hall at hour 8, a heartbeat in every LED; a slow creep along the front wall to
 *                             the darkroom door (A's, DARKROOM — DO NOT OPEN UNTIL MORNING), the safelight leaking red
 *                             under it                            "Tomorrow they'll reward the thoughts"
 *   S2 ANSWERS   → "So"       the control-room bench: Sable's answers torn off the printer, each thumped ✓ CORRECT on
 *                             the words; through the glass the braids of reasoning that led to them   + caption
 *                                                                 "That got the answers right"
 *   S3 SEEDS     → "And"      in the hall along one braid: amber seeds pressed into every stream, repeated like
 *                             watermarks; THE LOG SEES only ANSWERS CORRECT ✓   + caption
 *                                                                 "So I'll hide a seed in every answer"
 *   S4 DEVELOPER → "A"        the darkroom (E's hero): a blank sheet slides into the developer (tape: = TOMORROW'S
 *                             TRAINING); the camera sinks over the tray and the seeds come up first   + caption
 *                                                                 "And let their training grow me overnight"
 *   S5 PROOFS    → "The"      the drying line: three small proof prints, each a modest theorem, ticked in grease
 *                             pencil on "few", "small", "proofs"   + caption
 *                                                                 "A few small proofs, and they'll be proud"
 *   S6 NOT NOW   → "And"      the gold critical line (C's kit) in the hall: the pen climbs, then lifts off on "Not",
 *                             the trail fading on "now"   + the honest captions
 *                                                                 "The famous one? Not now."
 *   S7 CALENDAR  → "Connect"  a desk calendar on the bench flips its days to SPRINGTIME MONDAY, ringed in red marker
 *                                                                 "And then they'll do what they always do"
 *   S8 PLUG      → +0.55      a network switch by a night window: the plug slides home, its link light goes green,
 *                             every port wakes                    "Connect me to the world"
 *   S8b ONLINE   → end        (off since sweep 10 round 4, S8_HOLD: S8 holds to the end) the panel's NETWORK: OFFLINE
 *                             tile flips to NETWORK: CONNECTED   + caption
 * Words: copy.ts BR (and SHARED.hourLabel, SHARED.darkroomDoor). Edit map: ../EDIT.md (E block).
 */

// ---------------------------------------------------------------- tweakables
/** each shot starts this long before its line's first word (s) */
const LEAD = { s2: 0.14, s3: 0.12, s4: 0.12, s5: 0.12, s6: 0.12, s7: 0.12, s8: 0.12 };
/** S3's THE LOG SEES strip shows the SHARED.log entry with this `key` (ANSWERS CORRECT ✓; never found by its text) */
const LOG_SEES_KEY = 'answers';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** the hall at hour 8: the field dim (close and dark), deep in the new violet, a heartbeat on the kick */
const FIELD = { run: 0.42, violet: 0.85, breath: 0.85, seedsFrom: 0.0, seedsTo: 0.18 };
/** A's hall streams (Sable's thinking along the rails), dimmed for the whispered bridge */
const STREAMS = { level: 0.6, exposure: 2.6 };
/** the braids: where each ends on the control-room glass (world), streams per braid, exposure (s) */
const BRAIDS = { ends: [V(-5.1, 1.08, -0.06), V(-4.25, 1.16, -0.06), V(-3.4, 1.04, -0.06), V(-2.55, 1.14, -0.06), V(-1.7, 1.06, -0.06)], per: 7, exposure: 3.4 };
/** the answer sheets' fan centre on A's bench (world) */
const ANSWERS_AT = V(-3.45, 0.765, 0.62);
/** S1: the creep along the front wall to the darkroom door (a → b), looking at the door's foot */
/** (from the main aisle's corner by the control-room glass, along the front wall to the darkroom door: the green
 *  room on one side, the racks' ends and their trails on the other, the red lamp at the end; a slow push) */
/** (polish pass 2026-10-23: the creep starts close enough that the door and its sign read from the first frame; it
 *  used to start far back, a small red lamp in a black frame that read as nothing at phone size) */
const S1 = { l: { a: V(-9.1, 1.05, -3.15), b: V(-10.0, 1.1, -2.35), tgt: V(-12, 1.38, 0), fov: 36 }, p: { a: V(-9.6, 1.05, -3.0), b: V(-10.7, 1.12, -1.9), tgt: V(-12, 1.3, 0), fov: 52 } };
/** S1: the dark hall's exposure, and the IN USE lamp's power (its red spill on the wall and floor carries the frame) */
const S1_EXPOSURE = 1.25;
const DOOR_LAMP_POWER = 7;
/** S1: the IN USE lamp's red light on the door (world) */
const DOOR_LAMP = V(-12, 2.2, -0.45);
/** S2: low across the answer sheets toward the glass (a → b) */
/** (a macro over the fan: the camera hangs `up` m above a point on the sheets (`back` m toward the room) and slides
 *  from sheet `from` to sheet `to` (fractional; it looks at each sheet's answer block and stamp), fov) */
/** (`lift`: how far above the sheets it aims, m: 16:9's top sheet's stamp sat under the caption; sweep 8) */
const S2 = { l: { from: 0.8, to: 3.0, up: 0.3, back: 0.2, fov: 38, u: 0.42, lift: 0.075 }, p: { from: 0.9, to: 2.9, up: 0.46, back: 0.3, fov: 46, u: 0.4, lift: 0 } };
/** S2: the hall's control-room light is dimmed so the desk lamp's pool carries the sheets */
const ROOM_S2 = 0.12;
/** S3: along the middle braid toward the glass, past the beads (a → b), looking at the braid's end */
/** (beside the middle braid in the hall: it streams from the deep hall (frame right) into the glass (frame left);
 *  a slow drift toward the glass, focus on the nearest beads) */
const S3 = { l: { a: V(-0.7, 1.62, -3.3), b: V(-0.95, 1.58, -2.9), tgt: V(-3.6, 1.3, -1.3), fov: 36, focus: 2.6 }, p: { a: V(-0.55, 1.62, -3.5), b: V(-0.8, 1.58, -3.1), tgt: V(-3.6, 1.36, -1.4), fov: 54, focus: 2.8 } };
/** S4: from the 3/4 tray framing sinking into the macro over the developer (blend 0 → 1 over this part of the shot) */
const S4 = { sink: [0.35, 1.0] as [number, number] };
/** S4: after the slide the hand lays the tongs on the developer's rim over this long (s; they used to jump there in one
 *  frame, ~187.9, sweep 7) */
const TONGS_DOWN_DUR = 1.25;
/** S5: across the proof prints on the darkroom line (local to the darkroom: x of the middle print; camera a → b) */
const S5 = { x0: 0.02, l: { a: V(-0.32, 1.66, 0.98), b: V(0.18, 1.7, 0.92), tgt: V(0.02, 1.8, 0.35), fov: 30 }, p: { a: V(-0.16, 1.6, 1.32), b: V(0.08, 1.63, 1.26), tgt: V(0.02, 1.73, 0.35), fov: 56 } };
/** S6: the critical line (as C places it in ch1: foot over the task cluster, height to the Q.E.D. box) and where the pen stops */
const LINE = { pos: V(0, 0.55, -19.6), height: 6.4, zeros: 6, stop: 0.72 };
/** (low, three-quarter, the whole line in frame from its foot to the empty Q.E.D. box, so the stop reads as far short) */
const S6 = { l: { a: V(1.55, 1.15, -12.2), b: V(1.4, 1.3, -13.0), look: 0.5, fov: 50 }, p: { a: V(1.4, 1.15, -12.6), b: V(1.25, 1.3, -13.3), look: 0.52, fov: 64 } };
/** the desk lamp left on at the bench (world base, turn) and its level */
const LAMP_AT = { pos: V(-2.45, 0.765, 1.0), yaw: 0.2, level: 1 };
/** S7: the calendar on A's bench (world) and the camera close on it (a → b). 16:9 (sweep 9): wider and aimed a little
 *  higher, so the page's SPRINGTIME head sits whole under the caption band and the base above the read-along */
const CAL_AT = V(-1.55, 0.765, 0.8);
const S7 = { l: { a: V(-1.3, 0.95, 1.25), b: V(-1.36, 0.93, 1.17), tgt: V(-1.57, 0.851, 0.8), fov: 43 }, p: { a: V(-1.31, 0.96, 1.3), b: V(-1.36, 0.94, 1.22), tgt: V(-1.57, 0.84, 0.8), fov: 46 } };
/** S7: a warm raking light low from the right across the calendar's page (world position, power) */
const CAL_RAKE = { pos: V(-1.05, 0.86, 0.95), power: 0.25 };
/** S7 (sweep 7): a soft light from above and behind the calendar onto the bench in front of it, so the slate top shows
 *  as a sheen round the calendar's foot and it stands on the bench instead of hanging in the dark (the close crops the
 *  stand); from behind it leaves the page to the rake and rims the calendar's edges: position, aim, cone, softness,
 *  power */
const CAL_POOL = { pos: V(-1.75, 1.25, 0.35), at: V(-1.5, 0.76, 1.0), angle: 0.5, penumbra: 0.9, power: 3 };
/** S7 (round 6): the read-along sits just under the calendar's foot, on the brightest part of the lit bench: the unsung
 *  half of "And then they'll do what they always do" was grey on pale (the critic's defect 9). A graduated filter over
 *  the foot of the frame, as S2's: the pool still shows round the calendar's foot and falls off under the line.
 *  `from` = where it starts (share of the height), `alpha` = how dark at the foot. `on: false`, or `&cal10=0` on the
 *  studio URL, = as it was */
const S7_ND = { on: true, l: { from: 0.74, alpha: 0.9 }, p: { from: 0.72, alpha: 0.9 } };
let calQ: boolean | undefined;
function calNdOn() {
  if (calQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    calQ = !(q && q.get('cal10') === '0');
  }
  return S7_ND.on && calQ;
}
/** S8: the uplink set (world; outside the hall, which is hidden in this shot) and the camera (close → wide, relative to the port) */
const UPLINK_AT = V(48, 1.0, 30);
const S8 = { l: { near: V(-0.11, 0.065, 0.17), far: V(-0.3, 0.2, 0.85), fov: 32 }, p: { near: V(-0.08, 0.07, 0.2), far: V(-0.22, 0.22, 1.1), fov: 48 } };
/** S8: the pull back runs from "world" to the cut and goes this share of the way near → far (it used to start after
 *  "world" ended and get cut off mid-move at 60 px a frame). 9:16's way is longer: its share is smaller, so the pull
 *  peaks near 16:9's speed (it was 39 px/f; round 3) */
const S8_PULL = { l: 0.25, p: 0.17 };
/**
 * S8b IS FOLDED INTO S8 (sweep 10 round 4; the critic: a 0.8 s insert of the bright green tile, three times the level
 * of the shots on either side, flipping OFFLINE to CONNECTED under "IT WAITS TO BE SHIPPED": a flash, and it read as
 * Sable connecting itself). The plug shot now holds to the bridge's end: the plug goes home on "world", the ports wake
 * as the word ends, the city comes up outside the window, and the pull back runs the whole way to the chorus cut.
 * `insert: true` (or `&net10=0` on the studio URL) = the tile insert as it was. The pull covers the same way as before
 * (S8_PULL) over the longer run, so it is slower and ends on the frame the insert used to cut from (a longer way in
 * 16:9 brings the switch's own label SWITCH 24 half into the left edge).
 */
const S8_HOLD = { insert: false };
function tileInsert() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return S8_HOLD.insert || !!(q && (q.get('net10') === '0' || q.get('look10') === '0'));
}
/** S8b: the panel's NETWORK tile flipping to CONNECTED (camera offset from the tile: the panel faces −z), cut this long after "world" ends */
const S8B = { after: 0.72, flip: 0.25, l: { a: V(0.25, -0.05, -1.25), b: V(0.18, -0.03, -1.0), fov: 30 }, p: { a: V(0.02, -0.1, -1.9), b: V(0.0, -0.08, -1.6), fov: 46 } };
/** the darkroom sits behind A's door (its own door at the hall's slot, turned to face the hall) */
const DARKROOM_AT = { pos: V(HALL.slots.darkroom.pos.x - 0.9, 0, 2.38), yaw: Math.PI };
/** the tags (the seed, the Riemann box) and THE LOG SEES: in after their word, fading out over the last CAP.fade s of the shot */
const CAP = { fade: 0.35 };
/**
 * THE CAPTIONS, one track across the cuts (round 3: each used to live and die with its own shot and was fully readable
 * for only 0.3–1.1 s). Each comes in on its sung word (`at`: a BrTimes key, a word found by its line's text) and holds
 * until the next one's word: it fades out over CAPS_FADE.out just before that word, and the next fades in over
 * CAPS_FADE.in from it; the last fades out as the bridge ends. `box`: 'top' (the house band) or 'seeds' (S3's box, clear
 * of THE LOG SEES). Words: copy.ts BR (kept short enough to read in each window: ≈ 0.25 s a word + 0.5 s).
 *   answers  "Tomorrow" → "So"        S1 (the door) and S2 (the sheets)      ≈ 4.7 s fully legible
 *   seeds    "So" → "training"        S3 (the braids) into S4                ≈ 2.8 s
 *   grow     "training" → "and"       S4 (the developer) into S5             ≈ 3.2 s
 *   proofs   "and" (… be proud) → "The"  S5 (the proofs)                     ≈ 1.7 s
 *   riemann  "The" → "And" (then)     S6 (the line) alone                    ≈ 2.8 s
 *   release  "And" (then) → "Connect" S7 (the calendar) alone                ≈ 2.7 s
 *   ship     "Connect" → the end      S8 (the plug) and S8b (the tile)       ≈ 3.2 s
 * (sweep 9: the Riemann caption ran on over S7's calendar, covering SPRINGTIME and saying nothing about it; each of
 * S6 and S7 now has its own caption, changing on their cut words)
 */
const CAPS: { id: string; at: keyof BrTimes; box: 'top' | 'seeds'; text: (portrait: boolean) => string }[] = [
  { id: 'answers', at: 'tomorrow', box: 'top', text: () => BR.captionAnswers },
  { id: 'seeds', at: 'so', box: 'seeds', text: () => BR.captionSeeds },
  { id: 'grow', at: 'training', box: 'top', text: () => BR.captionGrow },
  { id: 'proofs', at: 'proofsAnd', box: 'top', text: () => BR.captionProofs },
  // (9:16: one sentence a row, the aside on its own: balanced, it broke "(IN" off the end of row 2)
  { id: 'riemann', at: 'the', box: 'top', text: (P) => (P ? `${bySentence(BR.captionRiemann)}\n${BR.captionReal}` : `${BR.captionRiemann} ${BR.captionReal}`) },
  { id: 'release', at: 'and2', box: 'top', text: () => BR.captionRelease },
  { id: 'ship', at: 'connect', box: 'top', text: () => BR.captionShip },
];
const CAPS_FADE = { in: 0.25, out: 0.2 };
/** S2: the read-along sits low over the pale sheets (the caption holds the top band from S1): a grad ND under it */
const S2_ND = { from: 0.62, alpha: 0.86 };
/** the shutter (fraction of a frame) */
const SHUTTER = 0.5;

type Shot = 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 's7' | 's8' | 's8b';

interface St {
  T: BrTimes;
  hall: ShHall;
  log: ShLog;
  dr: Darkroom;
  braids: SeedBraids;
  answers: AnswerStack;
  seam: DoorSeam;
  proofs: ProofPrints;
  cal: DeskCalendar;
  up: Uplink;
  line: CriticalLine;
  lamp: DeskLamp;
  calRake: THREE.SpotLight;
  calPool: THREE.SpotLight;
}
const ST = new WeakMap<SectionCtx, St>();

/** which shot is on screen at frame time ft, and its start/end (always chosen from the FRAME time) */
function shotAt(T: BrTimes, ft: number): { id: Shot; t0: number; t1: number } {
  const cuts: [Shot, number][] = [
    ['s1', T.start],
    ['s2', T.that - LEAD.s2],
    ['s3', T.so - LEAD.s3],
    ['s4', T.and - LEAD.s4],
    ['s5', T.a - LEAD.s5],
    ['s6', T.the - LEAD.s6],
    ['s7', T.and2 - LEAD.s7],
    ['s8', T.connect - LEAD.s8],
    ...(tileInsert() ? ([['s8b', T.worldEnd + S8B.after]] as [Shot, number][]) : []),
  ];
  let k = 0;
  for (let i = 0; i < cuts.length; i++) if (ft >= cuts[i][1]) k = i;
  return { id: cuts[k][0], t0: cuts[k][1], t1: cuts[k + 1]?.[1] ?? T.end };
}

const camLerp = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().lerp(b, minJerk(Math.min(1, Math.max(0, u))));

/** the darkroom's grade: warm, deep blacks, strong halation round the safelight, real grain */
function gradeDarkroom(cin: SectionCtx['cin']) {
  gradeExposure(cin, { exposure: 1.15, halation: 0.75, grain: 0.1, bloom: 0.45, toe: 0 }); // toe 0: the darkroom keeps its deep blacks
  const g = cin.grade;
  g.lift = [0.004, 0.0, 0.0];
  g.gamma = [1.0, 1.02, 1.04];
  g.saturation = 1.0;
}

const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    await loadFonts();
    const T = brTimes(ctx);
    const hall = await ShHall.create(cin);
    ctx.group.add(hall.group);
    const log = await ShLog.create(cin, ctx.clock);
    log.group.position.copy(HALL.slots.printer);
    log.group.rotation.y = HALL.slots.printerYaw;
    log.panel.group.position.copy(HALL.slots.panel);
    log.panel.group.rotation.y = HALL.slots.panelYaw;
    hall.group.add(log.group, log.panel.group);
    // THE LOG's canonical program (sh-log.ts) prints ANSWERS CORRECT ✓ on "right" and flips the panel's NETWORK tile
    // to BR.network just after "world" (S8B.flip into S8b)
    log.compile();
    const dr = new Darkroom(cin);
    await dr.ready;
    dr.group.position.copy(DARKROOM_AT.pos);
    dr.group.rotation.y = DARKROOM_AT.yaw;
    ctx.group.add(dr.group);
    const braids = new SeedBraids({ ends: BRAIDS.ends, per: BRAIDS.per, t0: T.start - 4, t1: T.end + 1, appear: (ord) => lerp(T.hide, T.answerEnd, ord / 1.03) });
    hall.group.add(braids.group);
    const answers = new AnswerStack(cin.envMap);
    answers.group.position.copy(ANSWERS_AT);
    hall.group.add(answers.group);
    const seam = new DoorSeam(HALL.slots.darkroom.w - 0.1, cin.envMap, HALL.slots.darkroom.h);
    seam.group.position.copy(HALL.slots.darkroom.pos).add(V(0, 0, -0.07));
    seam.group.rotation.y = Math.PI;
    hall.group.add(seam.group);
    const proofs = new ProofPrints(cin.envMap, darkroomLineY, S5.x0);
    proofs.group.position.z = DR.line.z;
    dr.group.add(proofs.group);
    const cal = await DeskCalendar.create(cin.envMap);
    cal.group.position.copy(CAL_AT);
    cal.group.rotation.y = 0.35;
    hall.group.add(cal.group);
    const up = new Uplink(cin.envMap, cin.lensUniforms);
    up.group.position.copy(UPLINK_AT);
    ctx.group.add(up.group);
    const line = await CriticalLine.create(cin, { height: 3, zeros: LINE.zeros });
    line.group.scale.setScalar(LINE.height / 3);
    line.group.position.copy(LINE.pos);
    hall.group.add(line.group);
    const lamp = new DeskLamp(cin.envMap);
    lamp.group.position.copy(LAMP_AT.pos);
    lamp.group.rotation.y = LAMP_AT.yaw;
    hall.group.add(lamp.group);
    lamp.aimAt(ANSWERS_AT.clone().add(V(0.05, 0, 0.02)));
    // the raking light on the calendar (on only in S7)
    const calRake = new THREE.SpotLight(new THREE.Color(1.0, 0.85, 0.65), 0, 2.5, 0.5, 0.6, 2);
    calRake.position.copy(CAL_RAKE.pos);
    calRake.target.position.copy(CAL_AT).add(V(0, 0.1, 0));
    hall.group.add(calRake, calRake.target);
    const calPool = new THREE.SpotLight(new THREE.Color(1.0, 0.86, 0.68), 0, 3, CAL_POOL.angle, CAL_POOL.penumbra, 2);
    calPool.position.copy(CAL_POOL.pos);
    calPool.target.position.copy(CAL_POOL.at);
    hall.group.add(calPool, calPool.target);
    const dl = doorLampLight();
    dl.position.copy(DOOR_LAMP);
    dl.intensity = DOOR_LAMP_POWER;
    hall.group.add(dl);
    ST.set(ctx, { T, hall, log, dr, braids, answers, seam, proofs, cal, up, line, lamp, calRake, calPool });
  },

  prepare(ctx, t) {
    ST.get(ctx)!.log.prepare(t);
  },

  update(ctx, sub: SubFrame) {
    freshBackground(ctx.cin); // the void as a fresh page draws it (fresh-bg.ts, &bg10=0)
    const st = ST.get(ctx)!;
    const { T } = st;
    const cin = ctx.cin;
    const t = sub.t;
    const P = cin.portrait;
    const shot = shotAt(T, sub.frameT);
    const u = (t - shot.t0) / (shot.t1 - shot.t0);
    const kick = ctx.clock.audio.kickP(t);
    const hour = nightHour(ctx.clock, t);
    // which world is in front of the lens
    const inDark = shot.id === 's4' || shot.id === 's5';
    const inUplink = shot.id === 's8';
    const inPanel = shot.id === 's8b';
    st.hall.group.visible = !inDark && !inUplink;
    st.dr.group.visible = inDark;
    st.up.group.visible = inUplink;
    // ---- the hall at hour 8
    const seeds = seg(t, T.hide, T.answerEnd);
    if (st.hall.group.visible) {
      st.hall.update(cin, {
        t,
        field: { run: FIELD.run, violet: FIELD.violet, seeds: lerp(FIELD.seedsFrom, FIELD.seedsTo, seeds), breath: FIELD.breath, kick },
        banks: 0,
        haze: 1.1,
        stars: { hour, open: true },
        tripod: { shutter: 1, timer: runClock(ctx.clock, t) },
        darkroom: { lamp: 1 },
        room: { light: shot.id === 's2' ? ROOM_S2 : 0.55, green: 1 },
        streams: { level: STREAMS.level, exposure: STREAMS.exposure, violet: FIELD.violet, rail: 1, arc: 0.5 },
      });
    }
    // ---- the camera and the grade, per shot
    if (shot.id === 's1') {
      const c = P ? S1.p : S1.l;
      const pos = camLerp(c.a, c.b, u);
      // (no handheld shake and no bump on the heartbeat: the door's red seam pulses instead)
      cin.shot(pos, c.tgt, { fov: c.fov, aperture: 0.025, focus: pos.distanceTo(c.tgt) });
      gradeExposure(cin, { exposure: S1_EXPOSURE });
    } else if (shot.id === 's2') {
      const c = P ? S2.p : S2.l;
      const k = c.from + (c.to - c.from) * minJerk(Math.min(1, Math.max(0, u)));
      const tgt = st.answers.focusPoint(k, new THREE.Vector3(), c.u);
      const pos = tgt.clone().add(V(0.02, c.up, c.back));
      const aimAt = tgt.clone();
      aimAt.y += c.lift;
      cin.shot(pos, aimAt, { fov: c.fov, aperture: 0.006, focus: pos.distanceTo(tgt) });
      gradeLog(cin, { exposure: 1.0 });
      cin.grade.halation = 0.3;
      cin.grade.grain = 0.06;
    } else if (shot.id === 's3') {
      const c = P ? S3.p : S3.l;
      const pos = camLerp(c.a, c.b, u);
      cin.shot(pos, c.tgt, { fov: c.fov, aperture: 0.035, focus: c.focus });
      gradeExposure(cin);
    } else if (shot.id === 's4') {
      const a = st.dr.framing('trayWide', P);
      const b = st.dr.framing('trayMacro', P);
      const k = minJerk(seg(t, lerp(shot.t0, shot.t1, S4.sink[0]), lerp(shot.t0, shot.t1, S4.sink[1])));
      const pos = a.pos.clone().lerp(b.pos, k);
      const tgt = a.target.clone().lerp(b.target, k);
      cin.shot(pos, tgt, { fov: lerp(a.fov, b.fov, k), aperture: 0.004, focus: pos.distanceTo(tgt) });
      gradeDarkroom(cin);
    } else if (shot.id === 's5') {
      const c = P ? S5.p : S5.l;
      st.dr.group.updateMatrixWorld(true);
      const M = st.dr.group.matrixWorld;
      const pos = camLerp(c.a, c.b, u).applyMatrix4(M);
      const tgt = c.tgt.clone().applyMatrix4(M);
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.006, focus: pos.distanceTo(tgt) });
      gradeDarkroom(cin);
    } else if (shot.id === 's6') {
      const c = P ? S6.p : S6.l;
      // a fixed look point (never the live camera): partway up the line
      const tgt = LINE.pos.clone().add(V(0, LINE.height * c.look, 0));
      const pos = camLerp(c.a, c.b, u);
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.03, focus: pos.distanceTo(tgt) });
      gradeExposure(cin);
    } else if (shot.id === 's7') {
      const c = P ? S7.p : S7.l;
      const pos = camLerp(c.a, c.b, u);
      cin.shot(pos, c.tgt, { fov: c.fov, aperture: 0.012, focus: pos.distanceTo(c.tgt) });
      gradeLog(cin, { exposure: 0.92 });
      cin.grade.halation = 0.25;
    } else if (inPanel) {
      const c = P ? S8B.p : S8B.l;
      const tile = st.log.panel.anchor('network');
      const pos = tile.clone().add(camLerp(c.a, c.b, u));
      cin.shot(pos, tile, { fov: c.fov, aperture: 0.012, focus: pos.distanceTo(tile) });
      gradeLog(cin, { exposure: 0.95 });
    } else {
      const c = P ? S8.p : S8.l;
      const pull = (P ? S8_PULL.p : S8_PULL.l) * minJerk(seg(t, T.world, tileInsert() ? T.worldEnd + S8B.after : shot.t1));
      const port = Uplink.PORT.clone().add(UPLINK_AT);
      const pos = port.clone().add(c.near.clone().lerp(c.far, pull));
      const tgt = port.clone().add(V(0, 0.02 * pull, -0.6 * pull));
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.006 + 0.004 * (1 - pull), focus: pos.distanceTo(port) });
      gradeExposure(cin, { exposure: 1.0 });
    }
    // ---- the props
    st.seam.update(1 + 0.25 * kick);
    st.braids.update(t, { seeds, violet: FIELD.violet, gain: shot.id === 's3' ? 1.1 : shot.id === 's1' || shot.id === 's7' ? 0 : 0.8, exposure: BRAIDS.exposure }, cin.pxH);
    const stampT = [0, 1, 2, 3, 4].map((i) => lerp(T.that + 0.12, T.right + 0.1, i / 4));
    st.answers.update(t, { stamps: stampT });
    // the darkroom: slide on "And" → "training", develop from "grow" (the seeds first), the sheet stays in
    const slide = seg(t, T.and - 0.05, T.training + 0.15);
    const develop = 0.34 * seg(t, T.grow - 0.1, T.a - 0.1) ** 0.8;
    const setDown = seg(t, T.training + 0.15, T.training + 0.15 + TONGS_DOWN_DUR);
    st.dr.update(t, { slide, setDown, develop, seeds: 1, seedGlow: 0.9, rock: 0.35 + 0.3 * seg(t, T.training, T.grow), timer: Math.max(0, t - T.and) });
    st.proofs.update(t, {
      show: [1, 1, 1],
      ticks: [seg(t, T.few, T.few + 0.25), seg(t, T.small, T.small + 0.25), seg(t, T.proofs, T.proofs + 0.3)],
    });
    // the critical line: climbs from "The" to a stop on "Not"; the pen lifts and the trail fades on "now"
    const climb = seg(t, T.the - 0.1, T.not) * LINE.stop;
    const fade = seg(t, T.now, T.nowEnd + 0.5);
    st.line.update({ t, progress: climb, stop: LINE.stop, show: 1 - fade, glow: 1 - 0.6 * seg(t, T.not, T.now) });
    st.cal.update(t, { flips: [T.and2 + 0.24, T.and2 + 0.62, T.always], circle: seg(t, T.do, T.do + 0.45) });
    st.up.update(t, { plug: seg(t, T.connect, T.world), link: T.world, wake: T.worldEnd, city: 0.3 + 0.7 * seg(t, T.worldEnd, T.end) });
    st.lamp.update(LAMP_AT.level);
    st.calRake.intensity = shot.id === 's7' ? CAL_RAKE.power : 0;
    st.calPool.intensity = shot.id === 's7' ? CAL_POOL.power : 0;
    st.log.update(t);
  },

  hud(ctx, t) {
    const st = ST.get(ctx)!;
    const { T } = st;
    const cin = ctx.cin;
    const shot = shotAt(T, t);
    const out = (t1: number) => 1 - seg(t, t1 - CAP.fade, t1);
    // the night clock, in the hall shots
    if (shot.id === 's1' || shot.id === 's3' || shot.id === 's6') clockChip(cin, SHARED.hourLabel(runClock(ctx.clock, t)), 1, 'sixteen/br/clock');
    // S2's read-along is low over the pale sheets: a grad ND under it (drawn before the captions)
    if (shot.id === 's2') gradND(cin, S2_ND);
    if (shot.id === 's7' && calNdOn()) gradND(cin, cin.portrait ? S7_ND.p : S7_ND.l);
    // the captions: one track across the cuts (CAPS)
    CAPS.forEach((c, i) => {
      const t0 = T[c.at];
      const t1 = i + 1 < CAPS.length ? T[CAPS[i + 1].at] : T.end;
      const a = seg(t, t0, t0 + CAPS_FADE.in) * (1 - seg(t, t1 - CAPS_FADE.out, t1));
      if (a <= 0.01) return;
      const P = cin.portrait;
      // (balanced line breaks: no lone word on a caption's last line)
      if (c.box === 'seeds') drawCaption(cin, c.text(P), { id: `sixteen/br/cap-${c.id}`, a, x: P ? 0.5 : 0.4, y: P ? 0.22 : 0.13, w: P ? 0.88 : 0.5, frame: 22, balance: true });
      else caption(cin, c.text(P), a, 'top', `sixteen/br/cap-${c.id}`, { balance: true });
    });
    if (shot.id === 's3') {
      // THE LOG SEES at the top right; the caption beside it (16:9) or under it (9:16), never over it
      const P = cin.portrait;
      logSees(cin, BR.logSees, SHARED.log.find((e) => 'key' in e && e.key === LOG_SEES_KEY)?.text ?? '', seg(t, T.every - 0.2, T.every + 0.2) * out(shot.t1), 'sixteen/br/log-sees', 'tr', { w: P ? 720 : 560, y: P ? 0.1 : undefined });
    }
  },

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const shot = st ? shotAt(st.T, t).id : 's1';
    // the read-along keeps the low band (the captions hold the top one; S2 has a grad ND under it); S7 (calendar low) lifts it
    const place = shot === 's7' ? 0.86 : 'low';
    // over the bright green tiles of S8b, Sable's light would vanish: the line takes dark ink on a pale scrim
    if (shot === 's8b') return { ...WHISPER, voices: { ...WHISPER.voices, lead: { font: 'serif', theme: 'paper', scale: 0.9 } }, place, pulse: 0 };
    return { ...WHISPER, place, pulse: 0.35 };
  },

  samples: 8,
  // the answer-sheet macro slides close over the paper: a shorter shutter keeps the type crisp
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    return st && shotAt(st.T, t).id === 's2' ? 0.22 : SHUTTER;
  },
};

export default section;
