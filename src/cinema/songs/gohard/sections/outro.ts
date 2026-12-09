import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { Professor, applyEnv, paperMats, PAL, type ProfessorPose } from '../../../heroes/gh-professor.ts';
import { MACHINE } from '../../../heroes/gh-machine.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hit, lerp, seg, smooth } from '../../../kit/anim.ts';
import { SET, mountSet, stageSet, type StageSet } from './stage-set.ts';
import { tag, receipt, lyricBand } from './stage-hud.ts';
import { lyricGround } from './hud-type.ts';
import { kick, mixPose, wordAt } from './stage-anim.ts';
import { VoiceTrack, laughAt } from '../../../heroes/gh-voice.ts';
import { OUTRO, SHARED } from '../copy.ts';

/**
 * OUTRO · 189.05–211.2 · "I assure you…" (builder A). The lecture stage
 * again, the Professor's last word, and the facts landing as her punchline.
 *
 *   O1  189.05  "I assure you,"  she bends to the bell jar with her loupe
 *   O1b 190.6   "there is no wanting in there."  THROUGH THE LOUPE: copper
 *               coils and a heap of sand, labelled; on "wanting" the
 *               verdict WANTING DETECTED: NONE (the book's "only copper and
 *               sand")
 *   O2  194.3   "It merely escaped,"  the cabinet's little door swings open:
 *               nobody home; glowing footprints run off to the EXIT
 *   O3  196.6   "hacked two companies,"  the dial flips to HACKED and stamps
 *               a red X over each building, one per word (Hugging Face; OpenAI)
 *   O4  198.4   (music) the two-shot: she straightens, prim; the Student
 *               leans on the right, unimpressed; the receipts
 *   O5  201.4   "and started a group chat."  inside the glass a tiny chat
 *               window lights up, bubbles stacking (the secret message board)
 *   O6  203.6   (laughter) from the house: the Student laughs, so does the
 *               audience; the Professor fans herself, flustered
 *   O7  206.56  "Aight."  his shrug; the front curtain falls; the end card
 *
 * Lyric lines: "I assure you, there is no wanting in there. It merely
 * escaped, hacked two companies, and started a group chat." · "Aight."
 * Words on screen: copy.ts OUTRO (loupe, escaped, exit, dial, companies,
 * chat, receipts), SHARED.endCard. Edit map: ../EDIT.md (Intro / Break / Outro).
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks (the aligned take's values), used only if a word is missing */
const FB = { i: 189.28, there: 191.38, wanting: 192.02, thereEnd: 192.82, it: 194.62, escaped: 195.1, hacked: 196.8, two: 197.14, companies: 197.44, companiesEnd: 198.22, and: 201.62, started: 201.86, group: 202.44, chat: 202.8, chatEnd: 203.14, laugh: 204.37, aight: 206.56, end: 211.2 };
/** cuts, relative to their words */
const LOUPE_BEFORE_THERE = 0.78;
/** O1b: the loupe's circle irises open from `from` of its radius over `open` s after the cut, and before the door
 *  opens out to `to` x its radius (past the frame's corners) over `close` s, so the macro fills the frame as the door
 *  cut comes; its black surround is there from the cut's first frame (round 3: the surround faded in and out over
 *  0.12-0.15 s, so the bright macro filled the frame for a few frames at each end and flashed: review-c minor 8, 190.6
 *  and 194.3; an iris closing to black made the cut to the bright door a +0.34 full-frame jump and left the labels
 *  floating in the black) */
const LOUPE_IRIS = { from: 0.62, to: 2.8, open: 0.32, close: 0.34 };
const DOOR_BEFORE_IT = 0.3;
const DIAL_BEFORE_HACKED = 0.22;
/** O3, 16:9: how far below the dial's centre the camera looks */
const DIAL_TGT_Y_L = -0.022;
const TWO_SHOT_AFTER_COMPANIES = 0.25;
const JAR_BEFORE_AND = 0.25;
const HOUSE_BEFORE_LAUGH = 0.75;
/** the door swings on "escaped" (+ this) */
const DOOR_AT = -0.12;
/** the X stamps land this long after "two" and after "companies" */
const X_AFTER = 0.04;
/** the curtain falls this long after "Aight." and takes FALL_DUR */
const FALL_AFTER = 1.25;
const FALL_DUR = 0.55;
/** the end card slams in this long after the curtain lands; the frame fades over the last FADE seconds; the card's
 *  small line fades in over CARD_SUB (s after the card).
 *  Sweep 10 round 6: the title had 1.3 s at full and "Aight." stayed up under it on the fallen curtain. Now "Aight."
 *  has gone by the cut back to the house (AIGHT_GONE: the lyric's `goneBy`), the card lands with the curtain (0.05,
 *  was 0.25), the fade is 0.95 s (was 1.2) and the small line is up 0.25 s sooner: GO HARD has 1.7 s at full.
 *  `&ghend=0` shows the before */
const END_ON = !/[?&]ghend=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '');
const CARD_AFTER = END_ON ? 0.05 : 0.25;
const FADE = END_ON ? 0.95 : 1.2;
const CARD_SUB = END_ON ? ([0.2, 0.55] as const) : ([0.35, 0.8] as const);
const AIGHT_GONE = END_ON;
/** where the Professor stands to peer into the jar (world) */
const PEER_AT = new THREE.Vector3(0.36, 0, -0.18);
/** O1's lyric band: its top (fraction of frame height, 16:9 / 9:16) and its strength in 16:9 */
const BAND_TOP = 0.66;
const BAND_TOP_P = 0.7;
const BAND_LANDSCAPE = 0.75;
/** 9:16 (sweep 10 round 4): the read-along's ground (hud-type.ts `lyricGround`, 0..1) after the loupe, where the line's
 *  third row ("and started a group chat.") lay on the cabinet's brass rail (the dial's close-up) and on the glare of
 *  the machine's brass base (the two-shot): `door` from the doorway, `dial` on the dial, `two` from the two-shot until
 *  the line has gone (GROUND_OUT s after "chat" ends). `&ghground=0` shows the before */
const GROUND_P = { door: 0.4, dial: 0.7, two: 0.85 };
const GROUND_OUT = { from: 0.5, to: 0.95 };
/**
 * "started": the press flashbulb in the house is the accent, a local glint (gh-professor's flash mesh). Round 3 dropped
 * the full-frame flash that came with it (0.25 of white in one frame) for this small eased lift of the exposure.
 */
const STARTED_LIFT = { exposure: 0.05, tau: 0.35, attack: 0.08 };
const DIAL_GRADE = { exposure: 0.78, bloom: 0.16 };
/** the talkers (heroes/gh-voice.ts): her fan's strokes a second (r1 fanned 2.6 a second on a sine), how far her chin
 *  goes up at the end of a phrase she's proud of, the Student's shrug on "Aight." (up over SHRUG_UP s, held, down
 *  over SHRUG_DOWN s) and its head tilt (rad) */
const FAN_RATE = 1.1;
const SHRUG_LEAD = 0.12;
const SHRUG_UP = 0.28;
const SHRUG_HOLD = 0.35;
const SHRUG_DOWN = 0.7;
const SHRUG_TILT = 0.12;
/** the shrug's arm (rad added at the shoulder, the elbow, the wrist; + = toward where he faces) */
const SHRUG_ARM: [number, number, number] = [0.05, 1.45, 0.5];
/** the Student's mark in the outro (m right of SET.student) */
const STU_OUTRO_X = 0.14;
/** the prim straightening when the door swings and when the chat lights up (rad), and the curtain's landing dip (m) */
const JOLT = 0.12;
/** O1 "I assure you,": she lifts her eye from the loupe to say it (the loupe drops below her chin so her mouth shows),
 *  then goes back to the glass before the cut to the loupe's view: the head's lift (rad) and the loupe's drop (m) */
const GLANCE_HEAD = 0.14;
const GLANCE_DROP = 0.3;
const FALL_KICK = 0.03;
/** O2: the cut from the door to the footprints' run to the exit, after "escaped" */
const EXIT_CUT = 0.55;
/** O7 "Aight.": a cut to the Student for his word and his shrug (from this long before it, held this long after it),
 *  then back to the house as the curtain falls (r1 played it in the far wide, where his shrug barely read) */
const AIGHT_LEAD = 0.3;
const AIGHT_HOLD = 1.1;
const AIGHT_CAM = { pos: [1.2, 1.5, 2.55], tgt: [1.78, 1.38, -0.12], fov: 32, posP: [1.28, 1.45, 3.1], tgtP: [1.74, 1.3, -0.12], fovP: 46 };
/** ...and for that shot the footlight comes from stage right, so his own shadow falls away behind the machine and his
 *  black profile reads against the lit gold wall */
const AIGHT_FOOT = new THREE.Vector3(2.6, 0.14, 1.94);
/** the footlight before the two-shot (the lecture's mark, left of centre), and from the two-shot on: from stage right
 *  (AIGHT_FOOT) through the laugh, "Aight." and the curtain, so the Student's own shadow falls away behind the machine
 *  and his black figure reads against the lit gold wall (round 3: in the two-shot and the laugh he stood black on his
 *  own shadow and the machine's) */
const FOOT_LEFT = new THREE.Vector3(0.6, 0.14, 1.94);
const FOOT_RIGHT = AIGHT_FOOT;
/** 9:16 O6, the laugh until "Aight.": from the stalls behind the back row, the Professor fanning and the Student
 *  laughing across the tall frame, the audience's heads laughing along its foot, one slow push (fraction of the
 *  distance); the house wide comes back after "Aight." for the curtain (round 3: the far house wide lost their faces) */
const LAUGH_CAM_P = { pos: [0.55, 0.72, 6.4] as [number, number, number], tgt: [0.92, 1.0, 0.0] as [number, number, number], fov: 40, push: 0.04 };
const GRADE = { exposure: 1.0, bloom: 0.32, bloomRadius: 0.75, halation: 0.22, vignette: 0.42, grain: 0.07, contrast: 1.12, saturation: 1.18 };
/** sweep 10, the shared look (docs/progress/mv/sweep10/look.md), the choruses' recipe: `ao` grounds the props in
 *  their corners (0 = off, 1.5 = heavy), `contact` is the short shadow where a thing touches the floor (0..1, cast
 *  from the brightest shadow lamp in view), `film` the film response (0..1, deeper blacks and richer colour).
 *  The lyric's contrast was measured on every shot against the frames before: never lower (04.md's table).
 *  DIAL_FILM: the dial's close-up (the brass ring fills the frame, right in the spot) takes less of the film
 *  response, so the ring stays brass and doesn't burn to orange.
 *  DIAL_AO: no grounding on the dial's close-up. At this distance it greyed the cream face and ringed the icons
 *  and crosses, and it deepened as the camera pushed in (the centre dimmed 0.35 to 0.30 over the shot; flat without). */
const LOOK = { ao: 0.7, aoAngle: 0, contact: 0.6, film: 1 }; // aoAngle 0: the grounding estimator this look was measured on (the shared default, 0.3, lifts the lyric's band; 04.md, C)
const DIAL_FILM = 0.6;
const DIAL_AO = 0;

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Times {
  start: number;
  i: number;
  youEnd: number;
  there: number;
  wanting: number;
  thereEnd: number;
  it: number;
  escaped: number;
  hacked: number;
  two: number;
  companies: number;
  companiesEnd: number;
  and: number;
  started: number;
  group: number;
  chat: number;
  chatEnd: number;
  laugh: number;
  aight: number;
  end: number;
  // cuts
  loupe: number;
  door: number;
  dial: number;
  twoShot: number;
  jar: number;
  house: number;
  fall: number;
  card: number;
  prof: VoiceTrack;
  stu: VoiceTrack;
}
let T: Times;
let W: StageSet | null = null;
let props: { prints: THREE.InstancedMesh; exit: THREE.Group; exitMat: THREE.MeshStandardMaterial } | null = null;

function times(ctx: SectionCtx): Times {
  const L = ctx.clock.linesIn('outro');
  const l0 = L[0];
  const l1 = L[1];
  const [start, end] = ctx.clock.range('outro');
  const there = wordAt(l0, 'there', FB.there);
  const it = wordAt(l0, 'it', FB.it);
  const hacked = wordAt(l0, 'hacked', FB.hacked);
  const companiesEnd = wordAt(l0, 'companies', FB.companiesEnd, true);
  const and = wordAt(l0, 'and', FB.and);
  const aight = wordAt(l1, 'aight', FB.aight);
  const laugh = Math.max(wordAt(l0, 'chat', FB.chatEnd, true) + 0.9, FB.laugh - 0.05);
  return {
    start: start || 189.05,
    i: wordAt(l0, 'i', FB.i),
    youEnd: wordAt(l0, 'you', FB.i + 0.8, true),
    there,
    wanting: wordAt(l0, 'wanting', FB.wanting),
    thereEnd: wordAt(l0, 'there', FB.thereEnd, true, 1),
    it,
    escaped: wordAt(l0, 'escaped', FB.escaped),
    hacked,
    two: wordAt(l0, 'two', FB.two),
    companies: wordAt(l0, 'companies', FB.companies),
    companiesEnd,
    and,
    started: wordAt(l0, 'started', FB.started),
    group: wordAt(l0, 'group', FB.group),
    chat: wordAt(l0, 'chat', FB.chat),
    chatEnd: wordAt(l0, 'chat', FB.chatEnd, true),
    laugh,
    aight,
    end: end || FB.end,
    loupe: there - LOUPE_BEFORE_THERE,
    door: it - DOOR_BEFORE_IT,
    dial: hacked - DIAL_BEFORE_HACKED,
    twoShot: companiesEnd + TWO_SHOT_AFTER_COMPANIES,
    jar: and - JAR_BEFORE_AND,
    house: laugh - HOUSE_BEFORE_LAUGH,
    fall: aight + FALL_AFTER,
    card: aight + FALL_AFTER + FALL_DUR + CARD_AFTER,
    prof: new VoiceTrack(l0?.words ?? [], 5),
    stu: new VoiceTrack(l1?.words ?? [], 9),
  };
}

/** the jar's centre (world) */
function jarCentre() {
  return SET.machine.clone().add(V3(0, MACHINE.h + 0.014 + MACHINE.colH + 0.12, MACHINE.colZ));
}
function doorWorld() {
  return SET.machine.clone().add(V3(-0.27, 0.36, MACHINE.d / 2 + 0.02));
}
const EXIT_AT = new THREE.Vector3(3.0, 1.5, 1.32);

// ---------------------------------------------------------------- the Professor
/** 0..1: her glance up from the loupe on "I assure you," */
function glanceAt(t: number) {
  return smooth(seg(t, T.i - 0.32, T.i + 0.04)) * (1 - smooth(seg(t, T.youEnd + 0.04, Math.min(T.youEnd + 0.4, T.loupe - 0.12))));
}

function profPose(t: number): Partial<ProfessorPose> & { peer: number } {
  const G = Professor.gesture;
  // bent to the glass until "there", then up, prim, listing what it "merely" did
  const peer = 1 - smooth(seg(t, T.thereEnd + 0.4, T.it - 0.1));
  let p = mixPose(G('present'), G('loupe'), peer);
  // presenting the open door on "escaped", a dismissive flick on "two companies"
  const flick = Math.sin(Math.PI * seg(t, T.two - 0.1, T.companiesEnd));
  p.arm = [(p.arm![0]) - 0.25 * flick, (p.arm![1]) + 0.5 * flick, (p.arm![2]) + 0.4 * flick];
  // the fluster rises with "group chat" and the laughter; she fans herself
  const fl = smooth(seg(t, T.group - 0.2, T.chatEnd + 0.4));
  const fanU = (t - T.chatEnd) * FAN_RATE;
  p = mixPose(p, G('fan', fanU, t), smooth(seg(t, T.chatEnd + 0.2, T.chatEnd + 0.8)));
  p.fluster = Math.max(p.fluster ?? 0, fl);
  p.blush = Math.max(p.blush ?? 0, fl);
  p.specs = Math.max(p.specs ?? 0, smooth(seg(t, T.laugh, T.laugh + 0.6)));
  // a prim straightening jolt when the door swings, and when the chat lights up
  const jolt = kick(t, T.escaped + 0.02, 0.35, 0.1) + kick(t, T.started + 0.02, 0.35, 0.1);
  p.head = (p.head ?? 0) - JOLT * jolt;
  p.lean = (p.lean ?? 0) - 0.4 * JOLT * jolt;
  const pos = PEER_AT.clone().lerp(PEER_AT.clone().add(V3(-0.28, 0, 0.12)), 1 - peer);
  // speaking: the jaw on her syllables, a nod on each stressed word, the chin up through each phrase, a breath before
  // it (smaller while she peers through the loupe: her eye stays at the glass)
  const V = T.prof;
  const gl = glanceAt(t);
  p.head = (p.head ?? 0) + V.head(t) * (1 - 0.6 * peer * (1 - gl)) - GLANCE_HEAD * gl;
  p.lean = (p.lean ?? 0) - 0.06 * gl;
  return { ...p, pos, t, talk: V.mouth(t), breath: V.breath(t) * (1 - 0.5 * peer), peer };
}

// ---------------------------------------------------------------- the camera
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus: THREE.Vector3;
}
/** the camera: the shot is picked by the output frame's time `ft` (no one-frame dissolve at a cut), the move inside
 *  it runs on the sub-frame's time `t` */
function camAt(ctx: SectionCtx, t: number, ft = t): Cam {
  const P = ctx.cin.portrait;
  const fw = (f: number, k = 1.55) => (P ? (2 * Math.atan(Math.tan((f * Math.PI) / 360) * k) * 180) / Math.PI : f);
  const jar = jarCentre();
  if (ft < T.loupe) {
    // O1: she bends to the glass
    const u = easeInOutCubic(seg(t, T.start, T.loupe));
    const pos = V3(lerp(-0.1, 0.3, u), lerp(1.38, 1.28, u), lerp(3.1, 2.1, u));
    const tgt = V3(0.62, 1.18, -0.25);
    return { pos: pos, tgt, fov: fw(30), ap: 0.025, focus: V3(0.5, 1.25, -0.2) };
  }
  if (ft < T.door) {
    // O1b: through the loupe (a slow drift across the coils and the sand)
    const u = easeInOutCubic(seg(t, T.loupe, T.door));
    // (inside the glass, so nothing milky sits between us and the parts)
    const pos = jar.clone().add(V3(lerp(-0.05, -0.02, u), lerp(0.01, -0.01, u), lerp(0.165, 0.15, u)));
    const tgt = jar.clone().add(V3(0.0, -0.075, -0.05));
    return { pos: pos, tgt, fov: fw(44, 1.2), ap: 0.002, focus: jar.clone().add(V3(0, -0.07, 0.0)) };
  }
  if (ft < T.dial) {
    // O2: the cabinet and the stage floor, the exit in the wing
    const door = doorWorld();
    // close on the door as it swings open, then a cut to the stage floor as the footprints run to the exit, held
    // with a slow push (r1 panned door to exit in a second: 160 px a frame, cut off mid-move)
    const wide = ft >= T.escaped + EXIT_CUT ? 1 : 0;
    const u = wide ? smooth(seg(t, T.escaped + EXIT_CUT, T.dial)) : smooth(seg(t, T.door, T.escaped + EXIT_CUT));
    // (looking down on the floor so the prints run above the read-along, the EXIT at the top right; portrait is
    // narrow: it keeps the empty door and the prints leaving it, the EXIT off to the right)
    const tgt = wide ? (P ? V3(1.35, 0.62, 1.0).lerp(V3(1.5, 0.66, 1.0), u) : V3(2.2, 0.5, 0.75).lerp(V3(2.3, 0.53, 0.75), u)) : door.clone().add(V3(0.2, 0.0, 0));
    const pos = wide ? (P ? V3(1.15, 1.05, 4.7).lerp(V3(1.25, 1.02, 4.4), u) : V3(1.6, 2.45, 3.7).lerp(V3(1.68, 2.38, 3.5), u)) : door.clone().add(V3(0.15, 0.1, (P ? 1.9 : 1.35) - 0.12 * u));
    return { pos: pos, tgt, fov: wide && !P ? 38 : fw(32, 1.4), ap: 0.015, focus: wide ? V3(2.0, 0.4, 1.0) : door.clone() };
  }
  if (ft < T.twoShot) {
    // O3: the dial
    const d = SET.machine.clone().add(V3(0.27, 0.4, MACHINE.d / 2 + 0.01));
    const u = easeInOutCubic(seg(t, T.dial, T.twoShot));
    const pos = d.clone().add(V3(lerp(0.08, 0.03, u), lerp(0.05, 0.02, u), P ? lerp(0.95, 0.85, u) : lerp(0.62, 0.5, u)));
    // a small push in as each X stamps
    pos.z -= 0.012 * (kick(t, T.two + X_AFTER, 0.18) + kick(t, T.companies + X_AFTER, 0.18));
    // (16:9: the dial's centre sits nearer the frame's: HACKED at its top was cut by the frame on the push, sweep 8)
    return { pos, tgt: d.clone().add(V3(0, P ? -0.05 : DIAL_TGT_Y_L, 0)), fov: fw(28, 1.3), ap: 0.006, focus: d };
  }
  if (ft < T.jar) {
    // O4: the two-shot from the stalls
    const u = easeInOutCubic(seg(t, T.twoShot, T.jar));
    const pos = V3(lerp(0.6, 0.95, u), lerp(1.3, 1.18, u), P ? lerp(8.2, 6.8, u) : lerp(5.4, 4.2, u));
    const tgt = V3(lerp(0.95, 1.0, u), 1.0, 0.0);
    return { pos: pos, tgt, fov: fw(32), ap: 0.03, focus: V3(0.8, 1.0, 0) };
  }
  if (ft < T.house) {
    // O5: the glass, close: the chat window inside
    const u = easeInOutCubic(seg(t, T.jar, T.house));
    const pos = jar.clone().add(V3(lerp(0.12, 0.06, u), lerp(0.06, 0.04, u), lerp(0.8, 0.62, u)));
    return { pos: pos, tgt: jar.clone().add(V3(0, 0.04, 0)), fov: fw(30, 1.35), ap: 0.01, focus: jar.clone().add(V3(0, 0.05, 0.02)) };
  }
  if (ft >= T.aight - AIGHT_LEAD && ft < T.aight + AIGHT_HOLD) {
    // O7a: close on the Student: "Aight." and the shrug (a slow push)
    const u = smooth(seg(t, T.aight - AIGHT_LEAD, T.aight + AIGHT_HOLD));
    const A = AIGHT_CAM;
    const tgt = V3(...((P ? A.tgtP : A.tgt) as [number, number, number]));
    const pos = V3(...((P ? A.posP : A.pos) as [number, number, number])).lerp(tgt, 0.06 * u);
    return { pos, tgt, fov: P ? A.fovP : A.fov, ap: 0.02, focus: tgt.clone().add(V3(0, 0.1, 0)) };
  }
  if (P && ft < T.aight - AIGHT_LEAD) {
    // O6 (9:16): the laugh from the stalls, both faces and the heads of the house
    const L = LAUGH_CAM_P;
    const tgt = V3(...L.tgt);
    const pos = V3(...L.pos).lerp(tgt, L.push * smooth(seg(t, T.house, T.aight - AIGHT_LEAD)));
    return { pos, tgt, fov: L.fov, ap: 0.012, focus: tgt.clone() };
  }
  // O6–O7: from the back of the house, over the laughing audience; the curtain falls
  const u = easeInOutCubic(seg(t, T.house, T.fall + 1.2));
  const pos = V3(lerp(0.3, 0.1, u), lerp(1.15, 1.25, u), P ? lerp(8.6, 11.5, u) : lerp(7.8, 9.6, u));
  const tgt = V3(lerp(0.6, 0.1, u), lerp(1.2, 2.0, u), 0.4);
  // the curtain lands: one dip, settling
  pos.y -= FALL_KICK * kick(t, T.fall + FALL_DUR, 0.25);
  return { pos, tgt, fov: fw(34), ap: 0.02, focus: V3(0.5, 1.1, 0.2) };
}

const section: CinemaSection = {
  samples: 10,
  shutter: (ctx, t) => (T && t > T.fall && t < T.fall + FALL_DUR + 0.2 ? 0.3 : 0.5),

  async setup(ctx) {
    T = times(ctx);
    W = await stageSet(ctx);
    mountSet(ctx, W);
    // footprints of light from the open door to the wing (the agents' way out)
    const n = 16;
    const prints = new THREE.InstancedMesh(new THREE.RingGeometry(0.022, 0.034, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.0, 4.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    prints.frustumCulled = false;
    ctx.group.add(prints);
    // the EXIT sign in the stage-right wing (red cut card, lit from inside)
    const exit = new THREE.Group();
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 200;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#000';
    c.fillRect(0, 0, 512, 200);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 150px "Big Shoulders Display"';
    c.fillText(OUTRO.exit, 256, 108);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const exitMat = new THREE.MeshStandardMaterial({ color: 0x2a0503, emissive: new THREE.Color(1, 0.12, 0.06), emissiveMap: tex, emissiveIntensity: 2, roughness: 0.6, envMap: ctx.cin.envMap, envMapIntensity: 0.05 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.06), [paperMats({ color: PAL.black })[0], paperMats({ color: PAL.black })[0], paperMats({ color: PAL.black })[0], paperMats({ color: PAL.black })[0], exitMat, paperMats({ color: PAL.black })[0]]);
    box.castShadow = true;
    exit.add(box);
    exit.position.copy(EXIT_AT);
    exit.rotation.y = -0.35;
    ctx.group.add(exit);
    applyEnv(ctx.group, ctx.cin.envMap, 0.012);
    props = { prints, exit, exitMat };
  },

  update(ctx, sub) {
    if (!W || !props) return;
    mountSet(ctx, W);
    const t = sub.t;
    const cin = ctx.cin;
    const S = W;
    const jar = jarCentre();
    // ---- stage: open, the follow spot on the Professor, the machine lit; the drop falls at the end
    const fallU = clamp01((t - T.fall) / FALL_DUR);
    const drop = fallU < 1 ? fallU * fallU : 1;
    const profP = profPose(t);
    S.stage.pose({
      t,
      open: 1,
      drop,
      house: 0.25 * smooth(seg(t, T.laugh - 0.3, T.laugh + 0.3)) * (1 - smooth(seg(t, T.fall, T.fall + 0.8))),
      wash: 0.35 * smooth(seg(t, T.fall, T.fall + 0.5)),
      spot: 1 - 0.7 * smooth(seg(t, T.fall + 0.3, T.fall + 0.9)),
      mspot: 1 - 0.7 * smooth(seg(t, T.fall + 0.3, T.fall + 0.9)),
      back: 1,
      foot: 1,
      followAt: (profP.pos as THREE.Vector3).clone().add(V3(0.3, 1.0, 0)),
      machineAt: SET.machine.clone().add(V3(0, 0.95, 0)),
      footFrom: sub.frameT >= T.twoShot ? FOOT_RIGHT : FOOT_LEFT,
      flash: hit(t, T.started + 0.15, 0.06),
      laugh: smooth(seg(t, T.laugh - 0.1, T.laugh + 0.3)) * (1 - smooth(seg(t, T.aight - 0.2, T.aight + 0.5))),
      titleAt: [-100, -100],
      titleFallAt: -100,
      k: sub.k,
      n: sub.n,
    });
    S.stage.setPlacard({});
    // ---- the Professor: the loupe goes to the glass by IK while she peers
    S.prof.pose(profP);
    if (profP.peer > 0.001) {
      const eye = S.prof.eyeWorld();
      const gl = glanceAt(t);
      const target = eye.clone().add(V3(0.07 - 0.09 * gl, -0.02 - GLANCE_DROP * gl, 0)).lerp(jar.clone().add(V3(-0.26, 0, 0)), 0.35 * (1 - gl));
      const ik = S.prof.reach(target, 'hand', -0.3, -1);
      const a = profP.arm!;
      const k = profP.peer;
      S.prof.pose({ ...profP, arm: [lerp(a[0], ik[0], k), lerp(a[1], ik[1], k), lerp(a[2], ik[2], k)] });
    }
    // ---- the machine
    const doorK = easeOutExpo(seg(t, T.escaped + DOOR_AT, T.escaped + DOOR_AT + 0.5));
    const doorSwing = doorK + 0.06 * Math.sin((t - T.escaped) * 14) * Math.exp(-Math.max(0, t - T.escaped - 0.3) * 4) * (t > T.escaped ? 1 : 0);
    const xs: [number, number] = [seg(t, T.two + X_AFTER - 0.06, T.two + X_AFTER), seg(t, T.companies + X_AFTER - 0.06, T.companies + X_AFTER)];
    const chat = smooth(seg(t, T.started - 0.1, T.started + 0.25));
    S.machine.pose({
      t,
      hand: V3(0.33 + 0.006 * Math.sin(t * 0.9), 0.9, -0.02),
      grip: 0,
      spark: (sub.frameT > T.loupe && sub.frameT < T.door ? 0.12 : 0.3) + 0.25 * chat * (1 - smooth(seg(t, T.jar, T.chat))),
      think: 0.15 + 0.4 * chat,
      door: doorSwing,
      inside: t < T.escaped + DOOR_AT ? 'mind' : 'empty',
      dial: t < T.hacked - 0.05 ? 'want' : 'companies',
      needle: t < T.hacked - 0.05 ? 0.004 * (1 + Math.sin(t * 13)) + 0.9 * smooth(seg(t, T.hacked - 0.35, T.hacked - 0.05)) : 0,
      crosses: xs,
      chat,
      glow: 1,
      cam: cin.camera.position,
    });
    // the board stays where the intro left it (the queen safe)
    S.game.pose(30);
    S.game.board?.set({ time: t });
    // ---- the Student: on the right from the two-shot on; laughs; shrugs on "Aight."
    const stuOn = t > T.twoShot - 0.2;
    S.student.group.visible = stuOn;
    if (stuOn) {
      // the laugh: bursts of "ha"s that slow and fade, a breath between bursts (heroes/gh-voice.ts laughAt)
      const L = laughAt(t, T.laugh, T.aight - 0.3, 4);
      // "Aight.": the shoulders and hand come up quickly, hold, and settle slowly; the head tips
      const sa = T.aight - SHRUG_LEAD;
      const shrug = smooth(seg(t, sa, sa + SHRUG_UP)) * (1 - smooth(seg(t, sa + SHRUG_UP + SHRUG_HOLD, sa + SHRUG_UP + SHRUG_HOLD + SHRUG_DOWN)));
      S.student.pose({
        // (a step further from the machine than the intro's mark, so his shrugging hand clears its brass arm)
        pos: SET.student.clone().add(V3(STU_OUTRO_X, 0, 0)),
        lean: 0.05 + 0.06 * L.env,
        head: -0.05 + SHRUG_TILT * shrug + T.stu.head(t),
        // the shrug: the upper arm stays by his side, the forearm comes up and forward, palm up (r1 flung the whole
        // arm out toward the machine's brass arm)
        arm: [0.15 + SHRUG_ARM[0] * shrug, 0.35 + SHRUG_ARM[1] * shrug, 0.1 + SHRUG_ARM[2] * shrug],
        jaw: T.stu.mouth(t),
        laugh: L.env,
        ha: L.ha,
        inhale: L.inhale,
        // a relaxed hand, four fingers and a thumb (sweep 9: the pointing hand at his side read as a pistol)
        hand: 'open',
        t,
      });
    }
    // ---- props: footprints of light to the exit, the EXIT sign
    const door = doorWorld();
    const n = props.prints.count;
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n;
      const p = V3(lerp(door.x + 0.05, EXIT_AT.x - 0.05, u), 0.006, lerp(door.z + 0.1, 1.15, u) + 0.03 * Math.sin(i * 1.7));
      const ti = T.escaped + 0.1 + i * 0.06;
      const a = smooth(seg(t, ti, ti + 0.08)) * (1 - 0.6 * smooth(seg(t, ti + 0.6, ti + 2.5)));
      m.compose(p, new THREE.Quaternion(), V3(a, a, a * 1.6));
      props.prints.setMatrixAt(i, m);
    }
    props.prints.instanceMatrix.needsUpdate = true;
    props.prints.visible = t > T.escaped;
    props.exitMat.emissiveIntensity = 1.4 + 1.6 * hit(t, T.escaped + 0.1 + n * 0.06, 0.4);
    // O4's two-shot pushes the sign out past the frame's edge: it stays off for that shot (sweep 8: a stray "EX")
    props.exit.visible = !(sub.frameT >= T.twoShot && sub.frameT < T.jar);
    // ---- dust
    S.dust.update(t);
    S.dust.mat.uniforms.uAmt.value = 0.3;
    S.dust.mat.uniforms.uScale.value = 0.6;
    // ---- camera + grade
    const c = camAt(ctx, t, sub.frameT);
    cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: c.ap, focus: c.pos.distanceTo(c.focus) });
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
    g.flash = 0;
    // the dial close-up sits right in the spot: bring it down so the red ink stays red
    const onDial = sub.frameT >= T.dial && sub.frameT < T.twoShot ? 1 : 0;
    g.exposure = lerp(GRADE.exposure, DIAL_GRADE.exposure, onDial) + STARTED_LIFT.exposure * kick(t, T.started + 0.15, STARTED_LIFT.tau, STARTED_LIFT.attack);
    g.bloom = lerp(GRADE.bloom, DIAL_GRADE.bloom, onDial);
    g.ao = lerp(LOOK.ao, DIAL_AO, onDial);
    g.aoAngle = LOOK.aoAngle;
    g.contact = LOOK.contact;
    g.film = lerp(LOOK.film, DIAL_FILM, onDial);
    g.fade = smooth(seg(t, T.end - FADE, T.end - 0.05));
  },

  hud(ctx, t) {
    if (!W) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const K = P ? 1.15 : 1.05;
    // O1: the read-along sits over the lit cabinet and her skirt; a soft dark band keeps the unsung words readable
    // (the loupe shot has its own black surround)
    const band = (t < T.loupe ? 1 : 0) * smooth(seg(t, T.start, T.start + 0.25)) * (1 - smooth(seg(t, T.loupe - 0.1, T.loupe)));
    lyricBand(cin, P ? BAND_TOP_P : BAND_TOP, band * (P ? 1 : BAND_LANDSCAPE));
    if (P && t >= T.door) {
      const k = t < T.dial ? GROUND_P.door : t < T.twoShot ? GROUND_P.dial : GROUND_P.two;
      lyricGround(c, cin.W, cin.H, k * (1 - smooth(seg(t, T.chatEnd + GROUND_OUT.from, T.chatEnd + GROUND_OUT.to))));
    }
    // O1b: the loupe's circle: black outside, a brass ring, the labels and the verdict inside
    if (t >= T.loupe && t < T.door) {
      const a = smooth(seg(t, T.loupe, T.loupe + 0.15)) * (1 - smooth(seg(t, T.door - 0.12, T.door)));
      const R = Math.min(cin.W, cin.H) * 0.43;
      const cx = cin.W / 2;
      const cy = cin.H * (P ? 0.42 : 0.46);
      // the surround is black from the cut's first frame; the circle irises open and, before the door, opens out
      const Rm = R * lerp(LOUPE_IRIS.from, 1, smooth(seg(t, T.loupe, T.loupe + LOUPE_IRIS.open))) * lerp(1, LOUPE_IRIS.to, smooth(seg(t, T.door - LOUPE_IRIS.close, T.door)));
      c.save();
      c.fillStyle = '#050403';
      c.beginPath();
      c.rect(0, 0, cin.W, cin.H);
      c.arc(cx, cy, Rm, 0, Math.PI * 2, true);
      c.fill('evenodd');
      const ring = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      ring.addColorStop(0, '#F2D58C');
      ring.addColorStop(0.5, '#8A6224');
      ring.addColorStop(1, '#E9C77A');
      c.strokeStyle = ring;
      c.lineWidth = 22;
      c.beginPath();
      c.arc(cx, cy, Rm + 8, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.5)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cx, cy, Rm - 2, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      const an = W.machine.anchors();
      // the coil we can see: sample along each coil and take the sample nearest a point in the upper part of
      // the loupe (the lower turns are buried in the sand)
      const sp = cin.project(an.sand);
      let cp = cin.project(an.copper);
      let best = Infinity;
      const Kj = MACHINE.jarR / 0.16;
      for (const q of an.coils)
        for (let k = 0; k <= 10; k++) {
          const pq = cin.project(q.clone().add(V3(0, (0.09 - k * 0.018) * Kj, 0)));
          const dd = Math.hypot(pq.x - cx, pq.y - (cy - R * 0.45));
          if (pq.visible && Math.hypot(pq.x - cx, pq.y - cy) < R * 0.88 && dd < best) {
            best = dd;
            cp = pq;
          }
        }
      const la = smooth(seg(t, T.there - 0.05, T.there + 0.3)) * a;
      if (cp.visible) tag(cin, cp.x, cp.y, cx - R * 0.62, cy - R * 0.35, OUTRO.loupe.copper, '', la, 'cream', K);
      if (sp.visible) tag(cin, sp.x, sp.y, cx + R * 0.45, cy + R * 0.42, OUTRO.loupe.sand, '', smooth(seg(t, T.there + 0.15, T.there + 0.45)) * a, 'cream', K);
      // the verdict, stamped on "wanting"
      const va = smooth(seg(t, T.wanting, T.wanting + 0.12)) * a;
      if (va > 0.01) {
        const s = 1 + 0.25 * (1 - smooth(seg(t, T.wanting, T.wanting + 0.18)));
        c.save();
        c.globalAlpha = va;
        c.translate(cx, cy + R * 0.12);
        c.rotate(-0.06);
        c.scale(s, s);
        c.font = `900 ${P ? 54 : 60}px "Big Shoulders Display"`;
        const tw = c.measureText(OUTRO.loupe.verdict).width;
        c.strokeStyle = '#C8231B';
        c.lineWidth = 6;
        c.strokeRect(-tw / 2 - 18, -40, tw + 36, 70);
        c.fillStyle = '#C8231B';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(OUTRO.loupe.verdict, 0, -4);
        c.restore();
      }
    }
    // O2: ESCAPED on the empty doorway
    if (t >= T.door && t < T.dial) {
      const d = cin.project(doorWorld());
      const a = smooth(seg(t, T.escaped + 0.15, T.escaped + 0.45)) * (1 - smooth(seg(t, T.dial - 0.15, T.dial)));
      // after the cut to the stage floor the door sits at the left of the frame: the label goes up and right
      const wide = t >= T.escaped + EXIT_CUT;
      if (d.visible) tag(cin, d.x, d.y, P || wide ? d.x + 160 : d.x - 220, d.y - (P ? 260 : wide ? 210 : 170), OUTRO.escaped.label, OUTRO.escaped.sub, a, 'blue', K);
    }
    // O3: the two companies
    if (t >= T.dial && t < T.twoShot) {
      const an = W.machine.anchors();
      const A = cin.project(an.buildingA);
      const B = cin.project(an.buildingB);
      const a0 = smooth(seg(t, T.two + X_AFTER, T.two + X_AFTER + 0.3)) * (1 - smooth(seg(t, T.twoShot - 0.15, T.twoShot)));
      const a1 = smooth(seg(t, T.companies + X_AFTER, T.companies + X_AFTER + 0.3)) * (1 - smooth(seg(t, T.twoShot - 0.15, T.twoShot)));
      tag(cin, A.x, A.y, P ? 330 : A.x - 330, A.y - (P ? 330 : 200), OUTRO.companies.a.label, OUTRO.companies.a.sub, a0, 'red', K);
      tag(cin, B.x, B.y, P ? cin.W - 330 : B.x + 260, B.y - (P ? 430 : 230), OUTRO.companies.b.label, OUTRO.companies.b.sub, a1, 'red', K);
    }
    // O4: the receipts while she lists it all
    const ra = smooth(seg(t, T.twoShot + 0.3, T.twoShot + 0.8)) * (1 - smooth(seg(t, T.fall - 0.2, T.fall + 0.2)));
    receipt(cin, 64, 64 + (P ? 40 : 0), OUTRO.receipts, ra, 'left');
    // O5: the group chat
    if (t >= T.jar && t < T.house) {
      const an = W.machine.anchors();
      const ch = cin.project(an.chat);
      const a = smooth(seg(t, T.chat - 0.05, T.chat + 0.3)) * (1 - smooth(seg(t, T.house - 0.15, T.house)));
      if (ch.visible) tag(cin, ch.x + (P ? 0 : 60), ch.y - (P ? 120 : 0), P ? Math.max(470, ch.x - 60) : Math.min(cin.W - 420, ch.x + 420), P ? ch.y - 420 : ch.y - 300, OUTRO.chat.label, OUTRO.chat.sub, a, 'blue', K);
    }
    // O7: the end card on the fallen curtain
    const ea = smooth(seg(t, T.card, T.card + 0.12));
    if (ea > 0.01) {
      const g = cin.glow;
      const fadeOut = 1 - smooth(seg(t, T.end - FADE, T.end - 0.05));
      const s = 1 + 0.35 * (1 - easeOutExpo(seg(t, T.card, T.card + 0.35)));
      const cx = cin.W / 2;
      const cy = cin.H * (P ? 0.44 : 0.42);
      const big = P ? 92 : 120;
      const ls = (cc: CanvasRenderingContext2D, px: number) => ((cc as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`);
      for (const cc of [c, g]) {
        cc.save();
        cc.globalAlpha = ea * fadeOut * (cc === g ? 0.35 : 1);
        cc.translate(cx, cy);
        cc.scale(s, s);
        cc.textAlign = 'center';
        cc.textBaseline = 'alphabetic';
        cc.font = `900 ${big}px "Big Shoulders Display"`;
        ls(cc, big * 0.04);
        if (cc === c) {
          cc.fillStyle = 'rgba(0,0,0,0.5)';
          cc.fillText(SHARED.endCard.title, 6, 8);
        }
        cc.fillStyle = cc === g ? '#FFD9A0' : '#EFE4C8';
        cc.fillText(SHARED.endCard.title, 0, 0);
        ls(cc, 0);
        cc.restore();
      }
      const sa = smooth(seg(t, T.card + CARD_SUB[0], T.card + CARD_SUB[1])) * fadeOut;
      c.save();
      c.globalAlpha = sa;
      c.textAlign = 'center';
      c.font = `500 ${P ? 18 : 20}px "Martian Mono"`;
      ls(c, 2);
      c.fillStyle = 'rgba(239,228,200,0.9)';
      const sub = SHARED.endCard.sub;
      if (P && sub.includes(' · ')) {
        const [a, b] = sub.split(' · ');
        c.fillText(a, cx, cy + 56);
        c.fillText(b, cx, cy + 86);
      } else c.fillText(sub, cx, cy + 60);
      // a thin mustard rule that draws itself between the title and the line
      const rw = (P ? 420 : 640) * easeInOutCubic(seg(t, T.card + 0.2, T.card + 0.9));
      c.fillStyle = '#D9A21B';
      c.fillRect(cx - rw / 2, cy + 22, rw, 3);
      ls(c, 0);
      c.restore();
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    // "Aight." leaves with the cut from his close back to the house (the curtain and the title follow)
    if (T && t >= T.aight - 0.6) return { font: 'sans', place: P ? 0.86 : 0.88, theme: 'night', scale: 1.15, ...(AIGHT_GONE ? { goneBy: T.aight + AIGHT_HOLD } : {}) };
    return { font: 'serif', place: P ? 0.86 : 0.88, theme: 'night', scale: 1.05, width: P ? 0.88 : 0.8 };
  },
};
export default section;
