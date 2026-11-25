import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { Professor, applyEnv, type ProfessorPose } from '../../../heroes/gh-professor.ts';
import { ChessArrow } from '../../../heroes/gh-chess.ts';
import { carryMod } from '../../../heroes/gh-machine.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hit, lerp, seg, smooth } from '../../../kit/anim.ts';
import { SET, mountSet, stageSet, type StageSet } from './stage-set.ts';
import { UnveilCloth } from './intro-cloth.ts';
import { tag, slate } from './stage-hud.ts';
import { kick, mixPose as mix, norm } from './stage-anim.ts';
import { VoiceTrack } from '../../../heroes/gh-voice.ts';
import { INTRO, SHARED } from '../copy.ts';

/**
 * INTRO · 0–15.79 · "Behold!" (builder A). Ch. 3's opening parable.
 *
 *   S1  0.0–4.6   THE CURTAIN. From the back of the house over a cut-paper
 *                 audience: the title (cut-paper letters on the closed red
 *                 curtain) slams in on the opening stab; the curtains part on
 *                 the downbeat, splitting the title; the follow spot finds the
 *                 Professor beside a draped shape. "Behold!" (3.55): she whips
 *                 the cloth off; a flashbulb pops in the house; lightning
 *                 flickers in the glass.
 *   S2  4.6–5.86  THE MACHINE. Close on the cabinet: COPPER (wires), SAND
 *                 (silicon, computer chips), LIGHTNING (electricity): the
 *                 book's "copper and sand, animated by tiny flickers of
 *                 lightning" = a computer.
 *   S3  5.86–12.3 THE LECTURE. "A machine that solves problems, without
 *                 wanting anything at all." The machine makes a move on
 *                 "solves problems"; she taps her placard WANTS: NOTHING on
 *                 "wanting" and "all". The dial on the cabinet reads WANTING 0.
 *   S4  12.3–15.79 THE THREAT. "Nah. Watch it." The Student leans in and
 *                 moves his knight to attack the queen (red arrow, QUEEN
 *                 THREATENED); on "Watch" the machine's arm snaps the queen to
 *                 safety, instantly (QUEEN SAVED); the Professor startles.
 *
 * Lyric lines: "Behold! A machine that solves problems, without wanting
 * anything at all." · "Nah. Watch it."
 * Words on screen: copy.ts INTRO (stage, dial, who, parts, threat), SHARED.slate.
 * Edit map: ../EDIT.md (Intro / Break / Outro).
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks, used only if a word is missing from the timing (the aligned take's values) */
const FB = { behold: 3.55, machine: 5.96, solves: 6.92, problems: 7.38, without: 9.6, wanting: 9.96, all: 11.08, allEnd: 11.38, nah: 12.52, watch: 13.2, it: 13.5, itEnd: 13.68, end: 15.795 };
/** the opening stab: title row 1 slams, row 2 follows */
const TITLE_SLAM = [0.06, 0.55];
/** curtains start to part on this downbeat and are open after OPEN_DUR */
const OPEN_AT = 1.63;
const OPEN_DUR = 1.5;
/** landscape S1: the camera looks this high (the parable plaque reads) and tilts down to the stage over [a, b] */
const PLAQUE_LOOK_Y = 3.15;
/** landscape S1 lens (a touch wider than the rest, so plaque, title and the front row all fit) */
const S1_FOV = 37;
const TILT_DOWN: [number, number] = [2.05, 3.35];
/** the follow spot leaves the curtain for the Professor */
const SPOT_PAN: [number, number] = [2.0, 2.8];
/** the whip: she reaches for the cloth this long before "Behold!", flings it on the word */
const REACH_LEAD = 0.7;
const WHIP_DUR = 0.42;
/** cuts (relative to words) */
const S2_AFTER_BEHOLD = 1.05;
const S3_BEFORE_MACHINE = 0.1;
const S4_BEFORE_NAH = 0.25;
const S4B_BEFORE_WATCH = 0.14;
/** the read-along moves up to S4a's curtain spot in the gap between the lines: once "all." has left (the lyric kit
 *  drops a line KIT_VANISH_AFTER after its last word, or KIT_VANISH_BEFORE before the next line's first) and before
 *  "Nah." fades in (KIT_APPEAR_LEAD before its word). It switched 0.3 s before the cut, so the fading "Behold!" line
 *  jumped up the lecture shot for its last frames (round 3) */
const KIT_VANISH_AFTER = 0.7;
const KIT_VANISH_BEFORE = 0.3;
const KIT_APPEAR_LEAD = 0.4;
const S4A_LOOK_GAP = 0.02;
/** sweep 10 round 4, 16:9: "Nah. Watch it." keeps S4a's place and white type, up in the dark at the top left, through
 *  the cut to the board (S4b). It used to drop onto the chequered board in dark ink: "Nah." on a white square, "Watch"
 *  navy on a navy one. 9:16 keeps its line on the dark table edge under the board. `&ghnah=0` shows the before */
const NAH_STAYS_UP_L = !(typeof location !== 'undefined' && /[?&]ghnah=0(&|$)/.test(location.search));
/** ...and where it stands across the frame there (0..1; it was 0.3): a touch left, so the lamp's brass arm, which swings
 *  past at 13.6-13.9, stays clear of the line's last word */
const NAH_X_L = NAH_STAYS_UP_L ? 0.23 : 0.3;
/** the machine's move on "solves problems": lands this long after "problems" */
const MOVE1_AFTER = 0.3;
/** the Student's knight lands this long after "Nah." (pushed by his finger over KNIGHT_DUR) */
const KNIGHT_AFTER = 0.32;
const KNIGHT_DUR = 0.4;
/** where the pointer's tip touches the placard (card-local metres: just under NOTHING's first letters; on the word,
 *  its tip and shadow crossed it, sweep 8) */
const TAP_AT = new THREE.Vector3(-0.14, 0.222, 0.012);
/** camera kicks (m): the dip on the title slams and "Behold!", the push on the queen snap's landing */
const CAM_KICK = 0.022;
/** the follow spot's level through the lecture (S3 on; 1 = the unveil's) */
const LECTURE_SPOT = 0.78;
/** S3 in 9:16: the stage wide, then the push in to her and the placard */
const S3_PORTRAIT = {
  wide: { pos: [-0.45, 1.2, 7.0] as [number, number, number], tgt: [-0.35, 1.05, 0] as [number, number, number] },
  close: { pos: [-1.2, 1.18, 4.3] as [number, number, number], tgt: [-1.2, 1.08, 0] as [number, number, number] },
};
const SNAP_KICK = 0.008;
/** the talkers (heroes/gh-voice.ts drives the jaw, nods, chin lifts and breath from the aligned words): how much
 *  the pointer's tip lifts off the card on her stressed words (m), how much her back arm beats (rad), and how far the
 *  Student's chin goes up on his dismissive "Nah." (rad) */
const POINTER_BEAT = 0.018;
const BACK_ARM_BEAT = 0.1;
const NAH_CHIN = 0.07;
/** S4b: the Professor startles at the arm's snap on "Watch": `after` s after the word her head and body jerk back
 *  over `attack` s (eased from rest) and settle over `tau` s; `head`, `lean` in rad. (r2 multiplied the ramp by a
 *  hit() that was 0 until the ramp's end, so she jerked 0.18 rad in one frame: mv-talk, 2026-10-26) */
const STARTLE = { after: 0.3, attack: 0.12, tau: 0.5, head: 0.18, lean: 0.12 };
/** how far the Student bends at the waist to put his fingertip on the knight (rad; r1 bent too little, so his finger
 *  hovered 6 cm short of the knight while it slid) */
const STU_REACH_LEAN = 0.28;
/** ...and how far he steps in for it (m: his legs stay just clear of the cabinet's side) */
const STU_REACH_IN = 0.045;
/** his arm card's depth in front of his body plane (m): the plane sits this far behind the knight */
const STU_ARM_Z = 0.013;
/** her glide between marks while we're on the close-up: she leans into it and settles (rad per m/s) */
const GLIDE_LEAN = 0.05;
/** S4a "Nah.": the camera frames his head (shades, jaw) and his finger on the knight in one still shot */
const S4A_CAM = { pos: [1.13, 1.4, 1.8], tgt: [1.22, 1.27, -0.1], fov: 40, posP: [1.1, 1.36, 2.55], tgtP: [1.15, 1.22, -0.1], fovP: 54 };
/** the queen snap: the arm plunges at "Watch" + SNAP_AT, carries for SNAP_CARRY */
const SNAP_AT = -0.02;
const SNAP_CARRY = 0.3;
/** where the queen is snapped to (back down its file, out of the knight's reach; a sideways sweep in this view) and the square it passes over */
const SAFE_SQ = 'd1';
const SAFE_MID = 'd2';
/** the arm's folded rest pose (machine-local fingertips) */
const ARM_REST = { x: 0.33, y: 0.9, z: -0.02 };
/** grade */
/**
 * "Behold!": the press flashbulb in the house is the accent, a local glint (gh-professor's flash mesh). Round 3 dropped
 * the full-frame flash that came with it (0.35 of white in one frame: review-c's minor 8) for this small eased lift
 * of the exposure (rises over `attack` s, settles over `tau` s).
 */
const BEHOLD_LIFT = { exposure: 0.06, tau: 0.35, attack: 0.08 };
const GRADE = { exposure: 1.0, bloom: 0.32, bloomRadius: 0.75, halation: 0.22, vignette: 0.42, grain: 0.07, contrast: 1.12, saturation: 1.18 };
/** sweep 10, the shared look (docs/progress/mv/sweep10/look.md), the choruses' recipe: `ao` grounds the props in
 *  their corners (0 = off, 1.5 = heavy), `contact` is the short shadow where a thing touches the floor (0..1, cast
 *  from the brightest shadow lamp in view), `film` the film response (0..1, deeper blacks and richer colour).
 *  The lyric's contrast was measured on every shot against the frames before: never lower (04.md's table). */
const LOOK = { ao: 0.7, aoAngle: 0, contact: 0.6, film: 1 }; // aoAngle 0: the grounding estimator this look was measured on (the shared default, 0.3, lifts the lyric's band; 04.md, C)

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** look-dev only: &ghdebug=1 in the render URL flattens the light and the lens */
const DEBUG = typeof location !== 'undefined' && location.search.includes('ghdebug=1');
const DEBUG_CAM = typeof location !== 'undefined' && /ghcam=([-\d.,]+)/.test(location.search) ? location.search.match(/ghcam=([-\d.,]+)/)![1].split(',').map(Number) : null;

interface Times {
  behold: number;
  machine: number;
  solves: number;
  problems: number;
  wanting: number;
  all: number;
  allEnd: number;
  nah: number;
  watch: number;
  it: number;
  itEnd: number;
  s2: number;
  s3: number;
  s4: number;
  s4b: number;
  end: number;
  prof: VoiceTrack;
  stu: VoiceTrack;
}
let T: Times;
let W: StageSet | null = null;
let cloth: UnveilCloth;
let arrow: ChessArrow;
let arrowRoot: THREE.Group;
let lead: { t: number; p: THREE.Vector3 }[] = [];

function times(ctx: SectionCtx): Times {
  const L = ctx.clock.linesIn('intro');
  const l0 = L.find((l) => norm(l.text).startsWith('behold'));
  const l1 = L.find((l) => norm(l.text).startsWith('nah'));
  const w = (line: typeof l0, word: string, fb: number, end = false) => {
    const x = line?.words.find((q) => norm(q.text) === norm(word));
    return (end ? x?.t1 : x?.t0) ?? fb;
  };
  const behold = w(l0, 'behold', FB.behold);
  const machine = w(l0, 'machine', FB.machine);
  const nah = w(l1, 'nah', FB.nah);
  const ch1 = ctx.clock.range('ch1')[0];
  return {
    behold,
    machine,
    solves: w(l0, 'solves', FB.solves),
    problems: w(l0, 'problems', FB.problems),
    wanting: w(l0, 'wanting', FB.wanting),
    all: w(l0, 'all', FB.all),
    allEnd: w(l0, 'all', FB.allEnd, true),
    nah,
    watch: w(l1, 'watch', FB.watch),
    it: w(l1, 'it', FB.it),
    itEnd: w(l1, 'it', FB.itEnd, true),
    s2: behold + S2_AFTER_BEHOLD,
    s3: machine - S3_BEFORE_MACHINE,
    s4: nah - S4_BEFORE_NAH,
    s4b: w(l1, 'watch', FB.watch) - S4B_BEFORE_WATCH,
    end: ch1 || FB.end,
    prof: new VoiceTrack(l0?.words ?? [], 3),
    stu: new VoiceTrack(l1?.words ?? [], 7),
  };
}

/** the Professor at time t (pure): marks, gestures, mouth */
function profPose(t: number): Partial<ProfessorPose> & { aim?: { k: number; lift: number } } {
  const G = Professor.gesture;
  let aim: { k: number; lift: number } | undefined;
  const reach0 = T.behold - REACH_LEAD;
  let p: Partial<ProfessorPose>;
  if (t < reach0) p = mix(G('rest'), { ...G('rest'), arm: [0.25, 0.6, 0.2], head: -0.12 }, smooth(seg(t, reach0 - 1.2, reach0)));
  else if (t < T.behold) p = G('whip', 0.3 * easeInOutCubic(seg(t, reach0, T.behold - 0.05)));
  else if (t < T.behold + WHIP_DUR) p = G('whip', 0.3 + 0.7 * easeOutExpo(seg(t, T.behold - 0.05, T.behold + WHIP_DUR)));
  else if (t < T.s2 + 0.2) p = mix(G('whip', 1), G('present'), smooth(seg(t, T.behold + WHIP_DUR, T.behold + WHIP_DUR + 0.5)));
  else if (t < T.s3 + 0.4) p = mix(G('present'), { ...G('point'), arm: [0.4, 0.5, 0.1] }, smooth(seg(t, T.s2 + 0.2, T.s3)));
  else {
    // lecturing at the placard: point, tap on "wanting" and on "all"
    const tap1 = seg(t, T.wanting - 0.05, T.wanting + 0.3);
    const tap2 = seg(t, T.all - 0.05, T.all + 0.3);
    const tapU = tap2 > 0 && tap2 < 1 ? tap2 : tap1 > 0 && tap1 < 1 ? tap1 : 0;
    p = mix({ ...G('point'), arm: [0.4, 0.5, 0.1] }, G('tap', 0), smooth(seg(t, T.s3 + 0.1, T.s3 + 0.7)));
    // the pointer's tip goes to the word on the placard; each tap lifts it and brings it down on the word
    const lift = Math.sin(Math.PI * tapU);
    aim = { k: smooth(seg(t, T.s3, T.s3 + 0.7)) * (1 - 0.8 * smooth(seg(t, T.allEnd + 0.2, T.allEnd + 0.8))), lift: 0.06 * (1 - Math.cos(2 * Math.PI * tapU)) * 0.5 + 0.0 * lift };
    // pleased with herself after "all"; startled by the snap
    const smug = smooth(seg(t, T.allEnd + 0.2, T.allEnd + 0.8));
    p = mix(p, { ...G('rest'), hold: 'pointer', head: -0.16, arm: [0.35, 0.9, 0.3] }, smug * 0.8);
    const jolt = kick(t, T.watch + STARTLE.after, STARTLE.tau, STARTLE.attack);
    p.lean = (p.lean ?? 0) - STARTLE.lean * jolt;
    p.head = (p.head ?? 0) - STARTLE.head * jolt;
    p.fluster = Math.max(p.fluster ?? 0, 0.5 * smooth(seg(t, T.watch + 0.3, T.watch + 0.6)));
    p.specs = 0.6 * smooth(seg(t, T.watch + 0.3, T.watch + 0.5));
  }
  // marks: beside the machine for the unveil, then a glide to the placard while we're on the close-up
  const ga = T.s2 + 0.05;
  const gb = T.s3 - 0.1;
  const g = easeInOutCubic(seg(t, ga, gb));
  const pos = SET.profUnveil.clone().lerp(SET.profLecture, g);
  // she leans into the glide and settles at the far mark (her speed along it; she glides toward -x, facing +x)
  const h = 1 / 240;
  const v = (easeInOutCubic(seg(t + h, ga, gb)) - easeInOutCubic(seg(t - h, ga, gb))) / (2 * h) * SET.profUnveil.distanceTo(SET.profLecture);
  p.lean = (p.lean ?? 0) - GLIDE_LEAN * v;
  // speaking: the jaw on her syllables, a nod on each stressed word, the chin up through each phrase, a breath before it
  const V = T.prof;
  p.head = (p.head ?? 0) + V.head(t);
  const beat = V.beat(t);
  const ba = p.backArm ?? [0, 0];
  p.backArm = [ba[0] + BACK_ARM_BEAT * beat, ba[1] + 0.6 * BACK_ARM_BEAT * beat];
  if (aim) aim.lift += POINTER_BEAT * beat;
  return { ...p, pos, t, talk: V.mouth(t), breath: V.breath(t), aim };
}

/** the grabbed edge's path: her hand through the whip, then thrown up and off to the left */
function leadAt(tau: number) {
  if (!lead.length) return V3(0, 1, 0);
  if (tau <= lead[0].t) return lead[0].p.clone();
  const last = lead[lead.length - 1];
  if (tau >= last.t) {
    // ballistic after release, with drag
    const prev = lead[lead.length - 2];
    const v = last.p.clone().sub(prev.p).divideScalar(last.t - prev.t);
    const k = tau - last.t;
    const drag = (1 - Math.exp(-k * 2.2)) / 2.2;
    // thrown up and away into the stage-left wing
    return last.p.clone().add(v.multiplyScalar(drag * 1.4)).add(V3(-3.2 * k, 1.6 * k - 2.0 * k * k, 0.2 * k));
  }
  const i = Math.min(lead.length - 2, Math.floor(((tau - lead[0].t) / (last.t - lead[0].t)) * (lead.length - 1)));
  const a = lead[i];
  const b = lead[i + 1];
  return a.p.clone().lerp(b.p, clamp01((tau - a.t) / (b.t - a.t)));
}

/** the machine's arm: a hover pose plus keyed reaches (machine-local) */
function armAt(t: number) {
  const m = W!.machine;
  // at rest the arm stands folded at its bracket, poised; it hovers over the board before a move
  const rest = V3(ARM_REST.x + 0.006 * Math.sin(t * 0.9), ARM_REST.y + 0.004 * Math.sin(t * 1.3), ARM_REST.z);
  const think = smooth(seg(t, T.problems - 1.4, T.problems - 1.0)) * (1 - smooth(seg(t, T.problems + 0.9, T.problems + 1.3))) + smooth(seg(t, T.nah + 0.1, T.nah + 0.5)) * (1 - smooth(seg(t, T.watch + 0.9, T.watch + 1.3)));
  const hover = rest.clone().lerp(m.boardLocal('e5', 0.16).add(V3(0.015 * Math.sin(t * 2.1), 0.01 * Math.sin(t * 2.9), 0.015 * Math.cos(t * 1.7))), clamp01(think));
  // move 1: the h2 pawn to h3 on "solves problems"
  const m1 = T.problems + MOVE1_AFTER;
  const keys1: [number, THREE.Vector3, number][] = [
    [m1 - 0.95, hover, 0],
    [m1 - 0.6, m.boardLocal('h2', 0.035), 0],
    [m1 - 0.45, m.boardLocal('h2', 0.035), 1],
    [m1 - 0.2, m.boardLocal('h3', 0.07), 1],
    [m1 - 0.02, m.boardLocal('h3', 0.035), 1],
    [m1 + 0.12, m.boardLocal('h3', 0.035), 0],
    [m1 + 0.6, hover, 0],
  ];
  // move 2: the queen snap on "Watch"
  const s0 = T.watch + SNAP_AT;
  const keys2: [number, THREE.Vector3, number][] = [
    [s0 - 0.12, hover, 0],
    [s0 + 0.05, m.boardLocal('d4', 0.05), 0],
    [s0 + 0.09, m.boardLocal('d4', 0.05), 1],
    [s0 + 0.09 + SNAP_CARRY * 0.6, m.boardLocal(SAFE_MID, 0.09), 1],
    [s0 + 0.09 + SNAP_CARRY, m.boardLocal(SAFE_SQ, 0.05), 1],
    [s0 + 0.2 + SNAP_CARRY, m.boardLocal(SAFE_SQ, 0.05), 0],
    [s0 + 0.85 + SNAP_CARRY, hover, 0],
  ];
  for (const keys of [keys1, keys2]) {
    if (t < keys[0][0] || t > keys[keys.length - 1][0]) continue;
    for (let i = 0; i < keys.length - 1; i++) {
      const [ta, pa, ga] = keys[i];
      const [tb, pb, gb] = keys[i + 1];
      if (t >= ta && t <= tb) {
        const u = easeInOutCubic(seg(t, ta, tb));
        const hp = pa.clone().lerp(pb, u);
        return { hand: hp, grip: lerp(ga, gb, smooth(seg(t, ta, tb))), carried: ga > 0.5 && gb > 0.5 };
      }
    }
  }
  return { hand: hover, grip: 0, carried: false };
}

// ---------------------------------------------------------------- shots
/** the camera: the shot is picked by the output frame's time `ft` (so a cut never splits a frame's sub-frames into a
 *  one-frame dissolve), the move inside it runs on the sub-frame's time `t` */
function camAt(ctx: SectionCtx, t: number, ft = t) {
  const P = ctx.cin.portrait;
  const mx = SET.machine;
  if (ft < T.s2) {
    // S1: back of the house, a slow push in; a kick on the slam and the whip
    const u = easeInOutCubic(seg(t, 0, T.s2));
    const pos = V3(lerp(0.0, 0.35, u), lerp(0.95, 1.25, u), lerp(P ? 11.5 : 10.2, P ? 6.3 : 6.6, u));
    // landscape holds the frame high (the A PARABLE… plaque over the arch and the title both read) until the
    // curtains are open, then tilts down to the Professor; portrait is tall enough to show both from the start
    const tilt = easeInOutCubic(seg(t, TILT_DOWN[0], TILT_DOWN[1]));
    const tgt = P ? V3(lerp(0.0, 0.3, u), lerp(2.1, 1.3, u), 0.4) : V3(lerp(0.0, 0.3, u), lerp(PLAQUE_LOOK_Y, 1.3, tilt), 0.4);
    // one small dip on each title slam and on "Behold!" (no handheld noise)
    pos.y -= CAM_KICK * (kick(t, TITLE_SLAM[0], 0.18) + 0.6 * kick(t, TITLE_SLAM[1], 0.18) + 1.2 * kick(t, T.behold, 0.22));
    return { pos, tgt, fov: P ? 52 : S1_FOV, focus: pos.distanceTo(V3(0.2, 1.2, 0.2)), aperture: 0.02 };
  }
  if (ft < T.s3) {
    // S2: close on the machine, an arc across the glass
    const u = easeInOutCubic(seg(t, T.s2, T.s3));
    const c = mx.clone().add(V3(0, 1.11, -0.1));
    const a = lerp(-0.35, 0.05, u);
    const R = P ? 1.55 : 1.25;
    const pos = c.clone().add(V3(Math.sin(a) * R, lerp(0.1, 0.02, u), Math.cos(a) * R));
    return { pos, tgt: c, fov: P ? 46 : 30, focus: pos.distanceTo(c) - 0.05, aperture: 0.012 };
  }
  if (ft < T.s4) {
    // S3: the lecture, from the stalls: eye level, heads soft in the foreground, a slow drift right
    const u = easeInOutCubic(seg(t, T.s3, T.s4));
    // a slow dolly in and across: she is the subject, then her claim and the machine share the frame
    let pos = V3(lerp(-1.3, -0.45, u), lerp(1.18, 1.08, u), lerp(5.6, 4.3, u));
    let tgt = V3(lerp(-1.0, -0.2, u), lerp(1.04, 0.98, u), 0.0);
    if (P) {
      // 9:16 is narrow: the whole stage for "A machine that solves problems" (the machine's move), then one slow push
      // in to her and her placard for "without wanting anything at all", so her face and her taps read
      const k = easeInOutCubic(seg(t, T.problems + 0.4, T.wanting + 0.3));
      pos = V3(...S3_PORTRAIT.wide.pos).lerp(V3(...S3_PORTRAIT.close.pos), k);
      tgt = V3(...S3_PORTRAIT.wide.tgt).lerp(V3(...S3_PORTRAIT.close.tgt), k);
    }
    return { pos, tgt, fov: P ? 52 : 34, focus: pos.distanceTo(V3(-1.1, 1.0, 0.2)), aperture: 0.035 };
  }
  if (ft < T.s4b) {
    // S4a "Nah.": the Student leans in from the right and pushes his knight; a still frame holds his head (the
    // shades, the jaw on "Nah.") and his fingertip on the knight together, a slow drift in
    const u = easeInOutCubic(seg(t, T.s4, T.s4b));
    const C = S4A_CAM;
    const pos = V3(...((P ? C.posP : C.pos) as [number, number, number])).lerp(V3(...((P ? C.tgtP : C.tgt) as [number, number, number])), 0.04 * u);
    const tgt = V3(...((P ? C.tgtP : C.tgt) as [number, number, number]));
    const board = mx.clone().add(V3(0, 0.8, 0.07));
    return { pos, tgt, fov: P ? C.fovP : C.fov, focus: pos.distanceTo(board.clone().add(V3(0.3, 0.3, -0.08))), aperture: 0.01 };
  }
  // S4b "Watch it.": the board from above the front edge; the arm reaches in from the top and snaps the queen away
  const u = easeInOutCubic(seg(t, T.s4b, T.end));
  const board = mx.clone().add(V3(0, 0.8, 0.07));
  const pos = board.clone().add(V3(lerp(0.12, 0.06, u), lerp(0.46, 0.4, u), lerp(0.52, 0.46, u)));
  if (P) pos.add(V3(0.0, 0.2, 0.2));
  const tgt = board.clone().add(V3(0.0, 0.06, -0.02));
  // the snap lands: one small push down toward the board, settling
  pos.y -= SNAP_KICK * kick(t, T.watch + SNAP_AT + 0.09 + SNAP_CARRY, 0.2);
  const focusOn = board.clone().add(V3(0.0, 0.03, 0.0));
  return { pos, tgt, fov: P ? 54 : 40, focus: pos.distanceTo(focusOn), aperture: 0.008 };
}

const section: CinemaSection = {
  samples: (ctx, t) => (T && t > T.watch - 0.2 && t < T.watch + 0.6 ? 12 : 10),
  shutter: (ctx, t) => (T && t > T.watch - 0.1 && t < T.watch + 0.5 ? 0.35 : 0.5),

  async setup(ctx) {
    T = times(ctx);
    W = await stageSet(ctx);
    mountSet(ctx, W);
    // the game: the machine's quiet move on "solves problems", the Student's knight on "Nah.", the queen saved on "Watch"
    const m1 = T.problems + MOVE1_AFTER;
    const s0 = T.watch + SNAP_AT;
    W.game.setMoves([
      { from: 'h2', to: 'h3', t: m1, dur: 0.45, style: 'hop' },
      { from: 'e7', to: 'c6', t: T.nah + KNIGHT_AFTER, dur: KNIGHT_DUR, style: 'slide' },
      { from: 'd4', to: SAFE_SQ, t: s0 + 0.09 + SNAP_CARRY, dur: SNAP_CARRY, style: 'slide' },
    ]);
    // the arrow lives in the intro's own group (the board is shared with the outro), riding the board's transform
    arrow = new ChessArrow(new THREE.Color(0xd8241b), { width: 0.16, glow: 1.4 });
    arrowRoot = new THREE.Group();
    arrowRoot.matrixAutoUpdate = false;
    arrowRoot.add(arrow.group);
    ctx.group.add(arrowRoot);
    cloth = new UnveilCloth(SET.machine);
    ctx.group.add(cloth.mesh);
    applyEnv(cloth.mesh, ctx.cin.envMap);
    applyEnv(arrow.group, ctx.cin.envMap);
    // the whip's lead path = her hand, sampled (her pose is a pure function of time)
    lead = [];
    const t0 = T.behold - REACH_LEAD;
    const t1 = T.behold + WHIP_DUR * 0.8;
    const grab = cloth.grabRest();
    for (let i = 0; i <= 60; i++) {
      const tt = t0 + ((t1 - t0) * i) / 60;
      W.prof.pose(profPose(tt));
      const hpos = W.prof.handWorld();
      // until her hand gets there, the edge waits on the cabinet
      const reach = smooth(seg(tt, t0, T.behold - 0.08));
      lead.push({ t: tt, p: grab.clone().lerp(hpos, reach) });
    }
  },

  update(ctx, sub) {
    if (!W) return;
    mountSet(ctx, W);
    const t = sub.t;
    const cin = ctx.cin;
    const S = W;
    // ---- stage
    const open = easeInOutCubic(seg(t, OPEN_AT, OPEN_AT + OPEN_DUR));
    const spotPan = smooth(seg(t, SPOT_PAN[0], SPOT_PAN[1]));
    const curtainSpot = V3(0, 2.15, 1.5);
    const profP = profPose(t);
    const profAim = (profP.pos as THREE.Vector3).clone().add(V3(0.35, 0.95, 0));
    const lectureAim = SET.profLecture.clone().lerp(SET.placard, 0.45).add(V3(0, 0.9, 0));
    const ft = sub.frameT;
    const followAt = ft < T.s2 ? curtainSpot.clone().lerp(profAim, spotPan) : ft < T.s3 ? profAim : lectureAim;
    const reveal = seg(t, T.behold, T.behold + 0.25);
    S.stage.pose({
      t,
      open,
      drop: 0,
      house: 1 - smooth(seg(t, 0.3, 1.6)),
      wash: 1 - smooth(seg(t, OPEN_AT, OPEN_AT + OPEN_DUR + 0.6)),
      // (the lecture's follow spot a touch lower than the unveil's, so her face keeps its peach and its features)
      spot: ft < T.s2 ? 0.75 + 0.25 * spotPan : ft < T.s3 ? 1 : LECTURE_SPOT,
      mspot: 0.35 + 0.65 * reveal,
      back: ft < T.s4b ? 1 : 0.25,
      foot: 0.7 + 0.3 * smooth(seg(t, 0, 1.6)),
      followAt,
      machineAt: SET.machine.clone().add(V3(0, 0.95, 0)),
      // the footlight key steers the big shadows on the backdrop; in S4a it stays stage left, so the Student's own
      // shadow falls away to the right and his black profile reads against the lit wall
      footFrom: ft < T.s2 ? V3(0.0, 0.14, 1.94) : ft < T.s4b ? V3(-1.2, 0.14, 1.94) : V3(1.6, 0.14, 1.94),
      flash: hit(t, T.behold + 0.1, 0.06),
      titleAt: TITLE_SLAM,
      // (no titleFallAt: the letters ride their half of the curtain off behind the wings; sweep 8: they tumbled through
      // each other and into the boards)
      laugh: 0,
      k: sub.k,
      n: sub.n,
    });
    S.stage.setPlacard({ tilt: 0.02 * Math.sin(Math.PI * clamp01((t - T.wanting) / 0.4)) * (t > T.wanting && t < T.wanting + 0.4 ? 1 : 0) + 0.02 * (t > T.all && t < T.all + 0.4 ? Math.sin(Math.PI * (t - T.all) / 0.4) : 0) });
    // ---- the Professor (her pointer finds the placard by IK)
    S.prof.pose(profP);
    if (profP.aim && profP.aim.k > 0.001) {
      S.stage.group.updateWorldMatrix(true, true);
      const tgt = TAP_AT.clone().add(V3(0, profP.aim.lift, 0)).applyMatrix4(S.stage.placardCard.matrixWorld);
      const ik = S.prof.reach(tgt, 'tip', 0.05, -1);
      const a = profP.arm ?? [0, 0, 0];
      const k = profP.aim.k;
      S.prof.pose({ ...profP, arm: [lerp(a[0], ik[0], k), lerp(a[1], ik[1], k), lerp(a[2], ik[2], k)] });
    }
    // ---- the cloth
    const tLift = T.behold - 0.06;
    cloth.mesh.visible = t < T.behold + 1.6;
    if (cloth.mesh.visible) cloth.pose(t, tLift, leadAt);
    // ---- the machine
    const storm = seg(t, T.behold, T.behold + 0.1) * (1 - seg(t, T.behold + 0.5, T.behold + 1.2));
    const think = Math.max(smooth(seg(t, T.problems - 1.2, T.problems - 0.3)) * (1 - seg(t, T.problems + 0.5, T.problems + 1)), smooth(seg(t, T.nah + 0.3, T.watch - 0.05)) * (1 - seg(t, T.watch + 0.4, T.watch + 0.9)));
    const arm = armAt(t);
    S.machine.pose({
      t,
      hand: arm.hand,
      grip: arm.grip,
      spark: t < T.behold ? 0.18 : 0.32 + 0.68 * storm + 0.4 * think,
      think,
      door: 0,
      inside: 'mind',
      dial: 'want',
      needle: 0.004 * (1 + Math.sin(t * 13)),
      crosses: [0, 0],
      chat: 0,
      glow: 1,
      cam: cin.camera.position,
    });
    S.game.pose(t, carryMod(S.machine, 'd4', arm.carried && t > T.watch - 0.2, arm.hand));
    S.game.board?.set({ time: t });
    // the threat arrow: grows when the knight lands, gone when the queen is safe
    const aIn = smooth(seg(t, T.nah + KNIGHT_AFTER, T.nah + KNIGHT_AFTER + 0.25));
    const aOut = 1 - smooth(seg(t, T.watch + 0.2, T.watch + 0.45));
    S.machine.boardRoot.updateWorldMatrix(true, false);
    arrowRoot.matrix.copy(S.machine.boardRoot.matrixWorld);
    arrowRoot.matrixWorldNeedsUpdate = true;
    arrow.group.visible = aIn * aOut > 0.01;
    arrow.set({ from: 'c6', to: 'd4', grow: aIn, alpha: aOut, lift: 0.05, glow: 1.2 });
    // ---- the Student: slides in and leans over the board for S4
    const lean = smooth(seg(t, T.s4 - 0.2, T.nah + 0.1));
    const stuOn = t > T.s4 - 0.3;
    S.student.group.visible = stuOn;
    if (stuOn) {
      const reachK = smooth(seg(t, T.nah - 0.45, T.nah - 0.05)) * (1 - smooth(seg(t, T.nah + KNIGHT_AFTER + 0.05, T.nah + KNIGHT_AFTER + 0.4)));
      const present = smooth(seg(t, T.watch - 0.1, T.watch + 0.15)) * (1 - smooth(seg(t, T.itEnd + 0.6, T.end)));
      // he leans in to the knight's own plane (a card figure slides in depth), so his fingertip meets the knight in
      // every view instead of hovering in front of it
      const knightW = S.machine.boardToLocal(S.game.posOf('e7', t)).applyMatrix4(S.machine.group.matrixWorld);
      const body = {
        pos: SET.student.clone().add(V3(0.5 * (1 - lean) - STU_REACH_IN * smooth(seg(t, T.nah - 0.6, T.nah - 0.1)), 0, (knightW.z - STU_ARM_Z - SET.student.z) * lean)),
        lean: 0.12 + lean * (0.1 + STU_REACH_LEAN * reachK) - 0.06 * present,
        // "Nah.": the jaw on the word, the chin up (dismissive), settling
        head: 0.12 * lean + 0.1 * reachK + T.stu.head(t) - NAH_CHIN * T.stu.lift(t),
        jaw: T.stu.mouth(t),
        laugh: 0,
        t,
      };
      let arm: [number, number, number] = [0.25 + 1.2 * present, 0.25 - 0.15 * present, 0.1];
      S.student.pose({ ...body, arm });
      if (reachK > 0.001) {
        // his fingertip on the knight's head, pushing it along as it slides
        const kp = S.machine.boardToLocal(S.game.posOf('e7', t)).add(V3(0, 0.052, 0)).applyMatrix4(S.machine.group.matrixWorld);
        const ik = S.student.reach(kp, -0.2, 1);
        arm = [lerp(arm[0], ik[0], reachK), lerp(arm[1], ik[1], reachK), lerp(arm[2], ik[2], reachK)];
        S.student.pose({ ...body, arm });
        if (DEBUG && sub.k === 0) console.warn(`[gh intro] t=${t.toFixed(2)} reach=${reachK.toFixed(2)} lean=${body.lean.toFixed(2)} knight=${kp.toArray().map((x) => x.toFixed(3))} finger=${S.student.fingerWorld().toArray().map((x) => x.toFixed(3))}`);
      }
    }
    // ---- dust in the follow spot
    S.dust.update(t);
    S.dust.mat.uniforms.uAmt.value = 0.35;
    S.dust.mat.uniforms.uScale.value = 0.6;
    // ---- camera + grade
    const c = camAt(ctx, t, ft);
    if (DEBUG_CAM) {
      c.pos.set(DEBUG_CAM[0], DEBUG_CAM[1], DEBUG_CAM[2]);
      c.tgt.set(DEBUG_CAM[3], DEBUG_CAM[4], DEBUG_CAM[5]);
      c.fov = DEBUG_CAM[6] ?? c.fov;
    }
    cin.shot(c.pos, c.tgt, { fov: c.fov, focus: c.focus, aperture: DEBUG ? 0 : c.aperture });
    if (DEBUG) S.stage.lights.hemi.intensity = 0.6;
    cin.scene.background = new THREE.Color(0x040303);
    const g = cin.grade;
    g.exposure = GRADE.exposure;
    g.bloom = GRADE.bloom;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = GRADE.halation;
    g.vignette = GRADE.vignette;
    g.grain = GRADE.grain;
    g.contrast = GRADE.contrast;
    g.saturation = GRADE.saturation;
    g.ao = LOOK.ao;
    g.aoAngle = LOOK.aoAngle;
    g.contact = LOOK.contact;
    g.film = LOOK.film;
    g.flash = 0;
    g.exposure = GRADE.exposure + BEHOLD_LIFT.exposure * kick(t, T.behold + 0.1, BEHOLD_LIFT.tau, BEHOLD_LIFT.attack);
    g.fade = 1 - smooth(seg(t, 0, 0.12));
  },

  hud(ctx, t) {
    if (!W) return;
    const cin = ctx.cin;
    const P = cin.portrait;
    if (DEBUG) {
      const mark = (p: THREE.Vector3, col: string) => {
        const q = cin.project(p);
        cin.hud.strokeStyle = col;
        cin.hud.lineWidth = 2;
        cin.hud.strokeRect(q.x - 8, q.y - 8, 16, 16);
      };
      W.stage.group.updateWorldMatrix(true, true);
      mark(TAP_AT.clone().applyMatrix4(W.stage.placardCard.matrixWorld), '#0f0');
      mark(W.prof.tipWorld(), '#f0f');
      mark(W.prof.handWorld(), '#ff0');
      mark(W.student.fingerWorld(), '#0ff');
    }
    // (9:16: it stands aside while the crane brings the plaque up through its row, sweep 8)
    const slateDip = cin.portrait ? 1 - smooth(seg(t, 1.85, 2.0)) * (1 - smooth(seg(t, 2.6, 2.8))) : 1;
    slate(cin, SHARED.slate, smooth(seg(t, 0.4, 1.2)) * (1 - smooth(seg(t, T.s2 - 0.3, T.s2))) * slateDip);
    // who's who, once the stage is lit
    if (t > SPOT_PAN[1] && t < T.s2) {
      const a = smooth(seg(t, SPOT_PAN[1], SPOT_PAN[1] + 0.4)) * (1 - smooth(seg(t, T.s2 - 0.25, T.s2)));
      const h = cin.project(W.prof.headWorld());
      if (h.visible) tag(cin, h.x, h.y - 30, h.x - (P ? 90 : 170), h.y - (P ? 150 : 110), INTRO.who.professor.label, INTRO.who.professor.sub, a, 'cream', P ? 1.1 : 1);
    }
    // the reveal: what the machine is made of
    if (t >= T.s2 && t < T.s3) {
      const an = W.machine.anchors();
      const k = P ? 1.15 : 1.05;
      const items: [THREE.Vector3, { label: string; sub: string }, number, number, number][] = [
        [an.copper, INTRO.parts.copper, P ? -260 : -330, -60, 0.0],
        [an.sand, INTRO.parts.sand, P ? 150 : 260, 90, 0.18],
        [an.lightning, INTRO.parts.lightning, P ? 120 : 330, P ? -150 : 40, 0.36],
      ];
      for (const [p, it, dx, dy, d] of items) {
        const s = cin.project(p);
        if (!s.visible) continue;
        const a = smooth(seg(t, T.s2 + 0.05 + d, T.s2 + 0.4 + d)) * (1 - smooth(seg(t, T.s3 - 0.15, T.s3)));
        tag(cin, s.x, s.y, s.x + dx, s.y + dy, it.label, it.sub, a, 'cream', k);
      }
    }
    // the threat, the save
    if (t >= T.s4) {
      const q = W.machine.boardWorld(W.game.squareOf('d4', t), 0.052);
      const s = cin.project(q);
      const thr = smooth(seg(t, T.nah + KNIGHT_AFTER + 0.05, T.nah + KNIGHT_AFTER + 0.35)) * (1 - smooth(seg(t, T.watch, T.watch + 0.12)));
      if (thr > 0.01) tag(cin, s.x, s.y - 20, s.x - (P ? 120 : 200), s.y - (P ? 210 : 170), INTRO.threat.label, '', thr, 'red', P ? 1.1 : 1);
      const sv = smooth(seg(t, T.watch + SNAP_AT + 0.09 + SNAP_CARRY + 0.05, T.watch + SNAP_AT + 0.09 + SNAP_CARRY + 0.35)) * (1 - smooth(seg(t, T.end - 0.3, T.end)));
      if (sv > 0.01) tag(cin, s.x, s.y - 20, s.x - (P ? 60 : 120), s.y - (P ? 260 : 220), INTRO.threat.save, '', sv, 'blue', P ? 1.1 : 1);
      const hd = cin.project(W.student.headWorld());
      const sa = smooth(seg(t, T.nah - 0.1, T.nah + 0.3)) * (1 - smooth(seg(t, T.watch - 0.15, T.watch + 0.1)));
      if (hd.visible && sa > 0.01) tag(cin, hd.x, hd.y, hd.x + (P ? 60 : 150), hd.y + (P ? -120 : -40), INTRO.who.student.label, INTRO.who.student.sub, sa, 'cream', P ? 1.1 : 1);
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    if (T && t >= T.s4b && (P || !NAH_STAYS_UP_L)) return { font: 'sans', place: P ? 0.86 : 0.88, theme: 'paper', scale: 1.15 };
    // S4a (and, in 16:9, S4b: NAH_STAYS_UP_L): up in the dark curtain at the top left, clear of the board, the knight and the Student
    const up = T ? Math.min(Math.min(T.allEnd + KIT_VANISH_AFTER, T.nah - KIT_VANISH_BEFORE) + S4A_LOOK_GAP, T.nah - KIT_APPEAR_LEAD) : 0;
    if (T && t >= up) return { font: 'sans', place: P ? 0.2 : 'high', x: P ? 0.5 : NAH_X_L, theme: 'night', scale: 1.15 };
    return { font: 'serif', place: P ? 0.84 : 0.86, theme: 'night', scale: 1.08 };
  },
};
export default section;
