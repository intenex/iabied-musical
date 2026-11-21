import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, hit } from '../../../kit/anim.ts';
import { slamDip } from './cam-kick.ts';
import { move, springKick, minJerk } from '../../../kit/motion.ts';
import { contactCheck } from '../../../kit/contact.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { V1 } from '../copy.ts';
import { QzStudio, STUDIO, studioBeat, gradeStudio, type StudioState } from '../../../heroes/qz-studio.ts';
import { FloorRow, plaqueTimes } from '../../../heroes/qz-plaques.ts';
import { Puppet, armsAt, type ArmPose, type PuppetPose } from '../../../heroes/qz-puppets.ts';
import { Podium, Lectern, verdict, drawVerdict, applyVerdictGrade, buzzLamp } from '../../../heroes/qz-podium.ts';
import { v1Times, v1Lines, type V1Times } from './v1-time.ts';
import { Exhibit, ledSignal } from './v1-exhibit.ts';
import { LedMacro, MACRO_AT } from './v1-led.ts';
import { Scope, SCOPE } from './v1-scope.ts';
import { superCard } from './v1-hud.ts';
import { canvas, tex } from './v1-props.ts';
import { QZDEV, devSetup, devUpdate } from './v1-dev.ts';

/**
 * VERSE 1 · 31.9–54.9 · question one: the power light (builder B).
 * Storyboard: docs/storyboard-09.md › V1. Brief: docs/book/09-could-a-superintelligence-do-that.md (Q1).
 * Book: Ch. 6, the quiz show's first question: a secret key stolen using only a video camera pointed at a
 * power light, done by "merely human computer security researchers" to "a phone connected to a USB hub
 * connected to a computer speaker that had a power light" (footnote i; note 6: Nassi et al. 2023). The
 * camera films the SPEAKER's light, never the phone: the phone's work shows up in the light because they
 * share the cable.
 *
 * Shots (chosen by the FRAME's time, so a cut never blends two shots inside one frame's shutter):
 *   S1  "Question one!"                    the hostess at her lectern takes card 1 and holds it up on "one";
 *                                          the tote board lands QUESTION 1 behind her; the plinth rises
 *   S2  "A phone is plugged into a speaker with a tiny…"   the exhibit under the bell jar: the phone on its
 *                                          easel, the cable, the hub, the desk speaker; on "tiny" the lens
 *                                          pushes at the light
 *   S3  "…power light"                      MACRO: the 3 mm LED in its bezel (lens, cup, glowing chip, bond
 *                                          wire)
 *   S4  "Film that light and nothing else:"  the show's camera 2 rolls in on its pedestal, its turret turns
 *                                          on "light"; over its shoulder its green viewfinder shows only the
 *                                          light (the focus racks to it on "nothing else")
 *   S5a "can you steal the phone's secret…"  the phone's lock screen: padlock, SECRET CODE ••••••••
 *   S5b "…code tonight?"                    the hostess turns the question to the skeptic, card face-out
 *   S6  SKEPTIC "Pfft! Obviously not! A little light can't spill a code!"  at his podium: the scoff, the
 *                                          raised brow, chin up; his NO lamp lights on "not"
 *   S7  "Buzz!"                             the verdict flash (red ✕, camera kick), his buzzer lamp; he flinches
 *   S8  "It flickers with the secret,"      the oscilloscope fills the frame: the light's brightness dips with
 *                                          the phone's work (the medium switch); the caption says what it means
 *   S9a "and some humans…"                  the researchers' phone pops up on its tripod and films the light
 *   S9b "…read it with a phone!"            the scope again: the bits read off the dips (CH 2) and the readout
 *                                          spelling the code; REAL RESEARCHERS DID THIS · 2023
 *   S10 SKEPTIC "I thought this show stuck to the facts!"   the protest finger, closer and lower
 *   S11 "That's the fact!"                  the hostess's delighted reveal
 *   S12 "It's already known!"               low on the apron: plaque 1 (builder E's FLOOR row) slams in on
 *                                          "known"; SO A SUPERINTELLIGENCE COULD DO IT TOO
 * Words: copy.ts V1. Word times: v1-time.ts. Exhibit: v1-exhibit.ts. Macro: v1-led.ts. Scope: v1-scope.ts.
 * Supers and labels: v1-hud.ts. Edit map: ../EDIT.md (B · V1).
 */

// ---------------------------------------------------------------- tweakables (stage-local metres; l = 16:9, p = 9:16)
/** where the puppets stand: behind their lectern / podium (0.42 m behind the prop's footprint centre) */
const BEHIND = 0.42;
/** the plinth's top (risen) and the time it takes to rise (it starts on "Question") */
const PLINTH_TOP = new THREE.Vector3(0, STUDIO.plinthTopY, STUDIO.slots.plinth.z);
const PLINTH_RISE = 1.2;
/** the bell jar flies off from "Film" over this long (so the camera sees the light itself) */
const DOME_OFF = 0.7;
/** S1: on the hostess at her lectern, the tote board behind her */
const S1_CAM = { l: { pos: new THREE.Vector3(-2.55, 1.52, 3.35), tgt: new THREE.Vector3(-3.78, 1.84, 0.7), fov: 34 }, p: { pos: new THREE.Vector3(-2.6, 1.55, 3.95), tgt: new THREE.Vector3(-3.72, 1.9, 0.75), fov: 52 } };
const S1_PUSH = 0.35;
/** S1 starts this far lower (m) on her lectern and tilts up with the card, from "Question" to `S1_TILT_END` s after "one"
 *  (polish pass: 0.55 m over 0.4 s read as a whip, 62 px/frame) */
const S1_TILT = 0.4;
const S1_TILT_END = 0.2;
/** S2: the exhibit; one slow push toward the light over the whole shot (S2_PUSH of the way), the aim drifting S2_AIM of
 *  the way to the light; the cut to the macro on "power" lands the "tiny" (polish pass: a 62% push in 0.4 s on "tiny"
 *  read as a snap zoom, 70 px/frame) */
const S2_CAM = { l: { pos: new THREE.Vector3(0.42, 1.4, 2.0), fov: 30 }, p: { pos: new THREE.Vector3(0.3, 1.95, 3.25), fov: 40 } };
const S2_PUSH = 0.3;
const S2_AIM = 0.6;
/** S3: the macro camera, relative to the LED (start → end), its lens */
/** (a third off the axis: looking into the lens, the cup, the chip and the wire show through the clear dome) */
const S3_CAM = { l: { a: new THREE.Vector3(0.12, 0.075, 0.24), b: new THREE.Vector3(0.085, 0.055, 0.2), fov: 30 }, p: { a: new THREE.Vector3(0.1, 0.08, 0.3), b: new THREE.Vector3(0.07, 0.06, 0.25), fov: 40 } };
const S3_APERTURE = 0.0022;
/** S4: camera 2's roll-in (house floor), and our camera over its right shoulder */
// (it rolls in from the house's left into our still over-the-shoulder frame: from behind our lens, riding its roll, our
// camera ran at 70 px/frame, polish pass)
const CAM2_FROM = new THREE.Vector3(-1.4, -1.0, 4.55);
const CAM2_TO = new THREE.Vector3(0.18, -1.0, 4.25);
/** our camera behind camera 2's viewfinder: back along its normal, to the right, up (metres), and the lens */
const S4_OVER = { l: { back: 1.25, right: 0.62, up: 0.2, fov: 26, end: 1.05 }, p: { back: 1.45, right: 0.36, up: 0.22, fov: 40, end: 1.3 } };
/** S4: from camera 2's turn on "light" to the cut, a slow push S4_PUSH of the way toward the speaker's light (polish pass:
 *  the whole push in 0.6 s on "nothing else" read as a snap zoom, 113 px/frame) */
const S4_PUSH = 0.1;
/** S4: lens samples once the focus has racked off camera 2's viewfinder to the light (its deep defocus steps under 16) */
const S4_RACK_SAMPLES = 28;
/** S4: camera 2's turret has turned this long after "light" (s): our camera frames from that turret angle */
const S4_SETTLED = 0.6;
/** S5a: on the phone's lock screen (distance from the screen) */
const S5A_DIST = { l: 0.36, p: 0.44 };
const S5A_FOV = { l: 30, p: 40 };
/** S5b, S11: the hostess (camera, aim) */
const S5B_CAM = { l: { pos: new THREE.Vector3(-2.3, 1.48, 3.1), fov: 32 }, p: { pos: new THREE.Vector3(-2.45, 1.52, 3.75), fov: 50 } };
const S11_CAM = { l: { pos: new THREE.Vector3(-2.75, 1.42, 2.75), fov: 30 }, p: { pos: new THREE.Vector3(-2.85, 1.45, 3.3), fov: 48 } };
/** S6, S7, S10: the skeptic at his podium */
const S6_CAM = { l: { pos: new THREE.Vector3(2.15, 1.42, 3.3), fov: 30 }, p: { pos: new THREE.Vector3(2.15, 1.5, 3.95), fov: 48 } };
const S7_CAM = { l: { pos: new THREE.Vector3(1.75, 1.3, 4.1), fov: 36 }, p: { pos: new THREE.Vector3(1.8, 1.4, 4.9), fov: 54 } };
const S10_CAM = { l: { pos: new THREE.Vector3(2.95, 1.3, 2.75), fov: 28 }, p: { pos: new THREE.Vector3(2.95, 1.35, 3.2), fov: 38 } };
/** S8 / S9b: on the scope's screen (distance from the screen: start → end), its lens. S8's push runs min-jerk in log
 *  distance from rest at the cut (r2 eased the distance with pIn 1.4 and started at 7 / 12 px a frame on the cut; the
 *  start sits 6-7 % closer so the even push peaks no faster than r2's: l 0.95, p 1.2) */
const S8_DIST = { l: [0.88, 0.27], p: [1.13, 0.36] };
const S9B_DIST = { l: 0.46, p: 0.6 };
const SCOPE_FOV = { l: 30, p: 44 };
/** S9a: the researchers' phone and the light */
const S9A_CAM = { l: { pos: new THREE.Vector3(-0.42, 1.3, 2.05), fov: 30 }, p: { pos: new THREE.Vector3(-0.4, 1.36, 2.35), fov: 44 } };
/** S12: low on the apron, plaque 1 (offset from its face: right, up, out) */
const S12_OFF = { l: new THREE.Vector3(0.32, -0.06, 2.15), p: new THREE.Vector3(0.22, -0.02, 2.95) };
const S12_FOV = { l: 30, p: 46 };
/** S12's caption chip (V1.ai), the band's centre x, y and width (fractions of the frame). 16:9 sets it top right, over the
 *  curtain: centred at the top it lay across the hostess's face as she sang "already known!" (sweep 10 r3 critic item 1).
 *  9:16 keeps the centred top band, which clears her. */
/** S12's follow spot: aimed this far from plaque 1 toward the hostess's chest behind it, with this pool radius (m), so it
 *  lights both. On the plaque alone (0, 1.0) she had no key and read as a dark bronze doll (sweep 10 r3 critic item 2). */
const S12_KEY = { toHer: 0.5, radius: 1.35 };
const S12_CAPTION = { l: { x: 0.755, y: 0.1, w: 0.44 }, p: { x: 0.5, y: 0.12, w: 0.9 } };
/** S9b: the proof chip REAL RESEARCHERS DID THIS (copy.ts V1.researchers), in from the shot's start (`in` s after it,
 *  fading in over `fade` s) and held to the cut, where the music allows a whole read (sweep 7: it faded in 0.4 s
 *  before the cut, over CH 1's trace). 16:9: in the screen's empty lower grid, under the bits trace and over the
 *  readout it explains; 9:16: on the scope's front under the readout. Both clear of every trace and the read-along */
const RESEARCHERS_CHIP = { in: 0.04, fade: 0.16, l: { y: 0.455, x: 0.47, w: 0.48, size: 38 }, p: { y: 0.665, x: 0.5, w: 0.82, size: 42 } };
/** how far ahead of the next line a cut lands (s), and the decode's pace (bytes over the phrase) */
const CUT = 0.12;
/** the exhibit's lighting (the other banks down, the cool spot on the plinth) */
const EXHIBIT_LIGHTS = { foh: 0.55, down: 0.45, mid: 0.45, up: 0.55, back: 1, exhibit: 1.35, spill: 0.6 };
const SCOPE_LIGHTS = { foh: 0.35, down: 0.3, mid: 0.35, up: 0.45, back: 0.9, exhibit: 0.9, spill: 0.4 };

/** each shot's read-along band: on its calmest, darkest area and clear of any other text (x, y = 0..1 of the
 *  frame, w = width fraction); l = 16:9, p = 9:16 */
const LYRIC_PLACE: Record<string, { l: { y: number; x?: number; w?: number }; p: { y: number; x?: number; w?: number } }> = {
  // 9:16 S1: in the dark right of her and the lectern, under her raised arm; wide enough (w 0.34) that the next line,
  // which arrives 0.4 s before the cut to S2, sets in four rows clear of her card (w 0.2 stacked it a word a line over it)
  S1: { l: { y: 0.9, x: 0.18, w: 0.3 }, p: { y: 0.82, x: 0.82, w: 0.34 } },
  // 16:9 S2: on the dark platter between the props and the rim (sweep 7: at 0.9 the line sat on the brass rim, gold
  // italic on gold, and its unlit words washed out; 0.75 hangs the row clear of the rim's lip and the speaker's foot
  // all through the push)
  S2: { l: { y: 0.75 }, p: { y: 0.92 } },
  S3: { l: { y: 0.88 }, p: { y: 0.88 } },
  // 9:16 S4: four rows over the plinth's drum, then camera 2's dark body as it rolls in (sweep 7: at 0.9 the line lay
  // on the soft foreground THE FLOOR sign's lit letters, and "can you" washed out on the bright DO)
  S4: { l: { y: 0.9 }, p: { y: 0.7, x: 0.3, w: 0.5 } },
  S5a: { l: { y: 0.9 }, p: { y: 0.9 } },
  S5b: { l: { y: 0.86, x: 0.79, w: 0.36 }, p: { y: 0.94 } },
  S6: { l: { y: 0.5, x: 0.78, w: 0.36 }, p: { y: 0.14 } },
  S7: { l: { y: 0.25 }, p: { y: 0.88 } }, // (0.09 clipped its rows at the frame top, review round 2)
  S8: { l: { y: 0.9 }, p: { y: 0.9 } },
  S9a: { l: { y: 0.9 }, p: { y: 0.92 } },
  S9b: { l: { y: 0.93, w: 0.62 }, p: { y: 0.93 } },
  S10: { l: { y: 0.88, x: 0.4, w: 0.56 }, p: { y: 0.14 } },
  S11: { l: { y: 0.93, w: 0.62 }, p: { y: 0.94 } },
  S12: { l: { y: 0.9 }, p: { y: 0.9 } },
};

type Shot = 'S1' | 'S2' | 'S3' | 'S4' | 'S5a' | 'S5b' | 'S6' | 'S7' | 'S8' | 'S9a' | 'S9b' | 'S10' | 'S11' | 'S12';

function shots(T: V1Times): [Shot, number][] {
  return [
    ['S1', -Infinity],
    ['S2', T.a - CUT],
    ['S3', T.power - 0.08],
    ['S4', T.film - CUT],
    ['S5a', T.can - CUT],
    ['S5b', T.code - 0.1],
    ['S6', T.pfft - 0.2],
    ['S7', T.buzz - 0.1],
    ['S8', T.flickers - 0.15],
    ['S9a', T.and - 0.1],
    ['S9b', T.read - 0.1],
    ['S10', T.thought - 0.18],
    ['S11', T.thats - 0.1],
    ['S12', T.already - 0.1],
  ];
}
function shotAt(T: V1Times, ft: number): { s: Shot; a: number; b: number } {
  const L = shots(T);
  let i = 0;
  while (i < L.length - 1 && ft >= L[i + 1][1]) i++;
  return { s: L[i][0], a: L[i][1], b: L[i + 1]?.[1] ?? T.t1 };
}

// ---------------------------------------------------------------- state
interface State {
  T: V1Times;
  S: QzStudio;
  row: FloorRow;
  plaque1: number;
  hostess: Puppet;
  skeptic: Puppet;
  podium: Podium;
  lectern: Lectern;
  ex: Exhibit;
  macro: LedMacro;
  scope: Scope;
  hPos: THREE.Vector3;
  sPos: THREE.Vector3;
  /** exhibit and scope points (world; the plinth risen, the turntable still) */
  P: Record<string, THREE.Vector3>;
  scopeN: THREE.Vector3;
  vfTex: THREE.Texture;
}
const ST = new WeakMap<SectionCtx, State>();

const behind = (slot: THREE.Vector3, yaw: number) => slot.clone().add(new THREE.Vector3(-Math.sin(yaw) * BEHIND, 0, -Math.cos(yaw) * BEHIND));

/** camera 2's viewfinder: a green phosphor picture of nothing but the light (CAM 2, LIGHT ONLY) */
function viewfinderTexture() {
  const W = 640;
  const H = 480;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#020a05';
  c.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 3) {
    c.fillStyle = 'rgba(93,255,154,0.035)';
    c.fillRect(0, y, W, 1);
  }
  const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 90);
  g.addColorStop(0, 'rgba(220,255,230,1)');
  g.addColorStop(0.15, 'rgba(93,255,154,0.95)');
  g.addColorStop(0.5, 'rgba(40,140,80,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(93,255,154,0.75)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(W / 2 - 60, H / 2);
  c.lineTo(W / 2 - 22, H / 2);
  c.moveTo(W / 2 + 22, H / 2);
  c.lineTo(W / 2 + 60, H / 2);
  c.moveTo(W / 2, H / 2 - 60);
  c.lineTo(W / 2, H / 2 - 22);
  c.moveTo(W / 2, H / 2 + 22);
  c.lineTo(W / 2, H / 2 + 60);
  c.stroke();
  c.fillStyle = 'rgba(93,255,154,0.9)';
  c.font = '500 30px "Martian Mono", monospace';
  c.fillText(V1.viewfinder.cam, 28, 50);
  c.textAlign = 'right';
  c.fillText(V1.viewfinder.mark, W - 28, H - 30);
  return tex(cv);
}

/** camera 2's pose at t: it rolls in from its mark on "Film", turns its turret on "light", tally lit */
function cam2At(T: V1Times, t: number, led: THREE.Vector3) {
  const pos = CAM2_FROM.clone().lerp(CAM2_TO, move(t, T.film - 0.2, T.light2 + 0.1, { pIn: 2, pOut: 2.6, over: 0.02, settle: 0.4 }));
  const aim = led.clone().sub(pos.clone().add(new THREE.Vector3(0, 1.38, 0)));
  return {
    pos,
    yaw: Math.atan2(-aim.x, -aim.z),
    tilt: Math.atan2(aim.y, Math.hypot(aim.x, aim.z)),
    tally: t > T.film - 0.3 ? 1 : 0,
    turret: (Math.PI / 2) * move(t, T.light2 - 0.25, T.light2 + 0.05, { over: 0.06, settle: 0.3 }),
    screen: smooth(seg(t, T.film - 0.3, T.film + 0.2)),
  };
}

// ---------------------------------------------------------------- the puppets' performance (pure functions of t)
function hostessPose(T: V1Times, t: number, ft: number, lookKeys: [number, THREE.Vector3][]): PuppetPose {
  const grab = T.question + 0.22;
  const keys: [number, ArmPose][] = [
    [T.t0, 'rest'],
    [grab, 'take'],
    [T.one, 'cardUp'],
    [T.one + 0.9, 'mic'],
    [T.code + 0.05, 'mic'],
    [T.tonight, 'present'],
    [T.tonightEnd + 0.6, 'mic'],
    [T.thats + 0.05, 'mic'],
    [T.fact, 'present'],
    [T.knownEnd + 0.4, 'cardUp'],
  ];
  return {
    arms: (u) => armsAt(u, keys, { lead: 0.34 }),
    lookKeys,
    lookAmt: 0.8,
    card: ft >= grab ? 1 : 0,
    smile: 0.75 + 0.25 * smooth(seg(t, T.thats - 0.2, T.fact)),
    // the delighted reveal: a lean in, a little tilt, a wink on "known" (her singing's head moves are the puppet's
    // own performance, heroes/qz-perform.ts; the old constant sine bob read as a metronome)
    lean: 0.06 * smooth(seg(t, T.fact - 0.3, T.fact + 0.2)),
    tilt: 0.08 * smooth(seg(t, T.thats, T.fact)),
    wink: Math.max(0, Math.sin(Math.PI * seg(t, T.known - 0.05, T.known + 0.4))),
    brow: 0.25 + 0.35 * smooth(seg(t, T.tonight - 0.3, T.tonight)) - 0.35 * smooth(seg(t, T.tonightEnd, T.tonightEnd + 0.4)) + 0.4 * smooth(seg(t, T.thats - 0.2, T.fact)),
    nod: -0.04 * springKick(t, T.one, 3, 0.4) + 0.05 * springKick(t, T.fact, 2.6, 0.4),
  };
}

/** the skeptic's poses whose LEFT hand rests on the podium top */
const L_ON_PODIUM = ['scoff', 'point', 'protest', 'slam', 'mic', 'podium', 'take'];
/** where his left palm rests on the podium top (podium-local: his left of centre, toward him, on the top) */
const PALM_ON_PODIUM = new THREE.Vector3(0.17, 1.035, -0.12);

/** the skeptic's arms folding back across his chest take this long (s): a big change of pose, eased (0.3 s snapped
 *  in 3 frames, review round 2) */
const CROSS_LEAD = 0.55;

function skepticPose(T: V1Times, t: number, lookKeys: [number, THREE.Vector3][], palmL?: THREE.Vector3): PuppetPose {
  const keys: ([number, ArmPose] | [number, ArmPose, number])[] = [
    [T.t0, 'crossArms'],
    [T.pfft + 0.08, 'scoff'],
    [T.obviously + 0.25 + CROSS_LEAD * 0.5, 'crossArms', CROSS_LEAD],
    [T.little, 'point'],
    [T.spill + 0.05, 'scoff'],
    [T.code2End + 0.3 + CROSS_LEAD * 0.5, 'crossArms', CROSS_LEAD],
    [T.thought, 'protest'],
    [T.factsEnd + 0.45 + CROSS_LEAD * 0.5, 'crossArms', CROSS_LEAD],
  ];
  const armsF = (u: number) => armsAt(u, keys, { lead: 0.3 });
  const arms = armsF(t);
  // the comedy is in the pose and the brow: chin up and a raised brow on "Obviously not!", a flinch at the buzz,
  // a lean in to protest
  const pompous = smooth(seg(t, T.obviously - 0.2, T.obviously + 0.2)) * (1 - smooth(seg(t, T.code2End, T.code2End + 0.5)));
  const flinch = Math.max(0, springKick(t, T.buzz, 2.2, 0.35));
  const protest = smooth(seg(t, T.thought - 0.2, T.thought + 0.15)) * (1 - smooth(seg(t, T.factsEnd + 0.1, T.factsEnd + 0.6)));
  // the left hand resting on the podium stays planted there (in the world) while he leans and nods
  let wL = 0;
  let tot = 0;
  for (const [k, w] of Object.entries(arms)) {
    tot += Math.max(0, w ?? 0);
    if (L_ON_PODIUM.includes(k)) wL += Math.max(0, w ?? 0);
  }
  return {
    arms: armsF,
    ...(palmL && tot > 0 ? { ik: { L: palmL, wL: Math.min(1, wL / tot) } } : {}),
    lookKeys,
    lookAmt: 0.75,
    lean: -0.07 * pompous - 0.12 * flinch + 0.1 * protest,
    nod: -0.13 * pompous + 0.08 * protest,
    tilt: 0.05 * pompous,
    browL: 0.9 * smooth(seg(t, T.pfft - 0.15, T.pfft + 0.05)) * (1 - smooth(seg(t, T.code2End, T.code2End + 0.4))),
    brow: 0.35 * pompous + 0.55 * protest - 0.4 * flinch,
    eyesOpen: 1 - 0.25 * pompous + 0.2 * flinch,
  };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    if (QZDEV) return devSetup(ctx);
    const cin = ctx.cin;
    const T = v1Times(ctx);
    const S = await QzStudio.create(cin);
    ctx.group.add(S.group);
    const env = S.env;
    // the tote board: the headline on "one", the question's two conditions as it's sung
    S.board.land(0, T.one - 0.3, V1.question, { from: T.question - 0.15, stagger: 0.022 }).land(1, T.nothing, V1.board[0]).land(2, T.code, V1.board[1]).compile();
    // THE FLOOR row (builder E) on the apron; plaque 1 lands on "known" by itself
    const row = await FloorRow.create(cin, ctx.clock, { env });
    row.place({ pos: STUDIO.slots.floor.pos, yaw: STUDIO.slots.floor.yaw });
    S.stage.add(row.group);
    // the puppets, the podium, the lectern
    const hostess = new Puppet('hostess', { env });
    const skeptic = new Puppet('skeptic', { env });
    const [podium, lectern, ex, scope] = await Promise.all([Podium.create(cin), Lectern.create(cin), Exhibit.create(env), Scope.create(env), hostess.ready, skeptic.ready]);
    S.stage.add(hostess.group, skeptic.group, podium.group, lectern.group);
    const L = v1Lines(ctx);
    hostess.speak(L.hostess);
    skeptic.speak(L.skeptic);
    podium.place({ pos: STUDIO.slots.podium, yaw: STUDIO.slots.podiumYaw });
    lectern.place({ pos: STUDIO.slots.lectern, yaw: STUDIO.slots.lecternYaw });
    // the exhibit on the turntable; the scope on its cart beside the plinth; the macro set below the deck
    S.plinthTop.add(ex.group);
    scope.group.position.copy(SCOPE.at);
    scope.group.rotation.y = SCOPE.yaw;
    S.stage.add(scope.group);
    await LedMacro.fonts();
    const macro = new LedMacro(env);
    macro.group.position.copy(MACRO_AT);
    ctx.group.add(macro.group);
    // camera 2's viewfinder shows only the light
    const vfTex = viewfinderTexture();
    const vf = S.cams[1].viewfinder.material as THREE.MeshStandardMaterial;
    vf.emissiveMap = vfTex;
    vf.emissive.set(0xffffff);
    vf.needsUpdate = true;
    // WORKAROUND (reported to the director): the TvCam's hood is a solid box that encloses its viewfinder
    // screen, so the screen can't be seen from behind; hang our own viewfinder face on the hood's back
    const vfFace = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.21), new THREE.MeshBasicMaterial({ map: vfTex, toneMapped: false }));
    vfFace.rotation.y = Math.PI;
    vfFace.position.set(0, 0.63, -0.5015);
    S.cams[1].tiltPivot.add(vfFace);
    // exhibit and scope points with the plinth risen and still
    cin.shot(S1_CAM.l.pos, S1_CAM.l.tgt, { fov: 36 });
    S.update(cin, { t: T.film, plinth: { rise: 1, turn: 0, dome: 1 } });
    const P: Record<string, THREE.Vector3> = {};
    for (const k of ['led', 'phone', 'phoneScreen', 'speaker', 'hub', 'rig', 'rigScreen', 'rigLens']) P[k] = ex.anchor(k);
    for (const k of ['screen', 'readout', 'plate']) P[`scope_${k}`] = scope.anchor(k);
    const scopeN = new THREE.Vector3(Math.sin(SCOPE.yaw), 0, Math.cos(SCOPE.yaw));
    ST.set(ctx, {
      T,
      S,
      row,
      plaque1: plaqueTimes(ctx.clock)[0],
      hostess,
      skeptic,
      podium,
      lectern,
      ex,
      macro,
      scope,
      hPos: behind(STUDIO.slots.lectern, STUDIO.slots.lecternYaw),
      sPos: behind(STUDIO.slots.podium, STUDIO.slots.podiumYaw),
      P,
      scopeN,
      vfTex,
    });
  },

  prepare(ctx, t) {
    if (QZDEV) return;
    const S = ST.get(ctx);
    if (!S) return;
    const T = S.T;
    // the scope: the beam on; CH 2 builds once it's read; the readout spells a byte at a time
    const decoded = 8 * seg(t, T.read, T.phone2End);
    const ch2 = seg(t, T.humans + 0.3, T.read + 0.5);
    S.scope.draw(t, { decoded, ch2, trace: 1, readout: t >= T.humans });
  },

  update(ctx, sub: SubFrame) {
    if (QZDEV) return devUpdate(ctx, sub);
    const st = ST.get(ctx)!;
    const { T, S, P } = st;
    const cin = ctx.cin;
    const t = sub.t;
    const ft = sub.frameT;
    const k = cin.portrait ? 'p' : 'l';
    const { s, a, b } = shotAt(T, ft);
    const u = seg(t, a === -Infinity ? T.t0 : a, b);
    const hHead = st.hPos.clone().add(new THREE.Vector3(0, 1.64, 0.02));
    const sHead = st.sPos.clone().add(new THREE.Vector3(0, 1.52, 0.03));

    // ---- the camera for the shot (computed first: the puppets look at it, never at cin.camera)
    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 32;
    let aperture = 0.008;
    let focus: number | undefined;
    const v = verdict(t, T.buzz, 'buzz');
    // camera 2 rolls in on its pedestal (posed here too, so our camera can frame its viewfinder)
    const cam2Pose = cam2At(T, t, P.led);
    if (s === 'S1') {
      const c = S1_CAM[k];
      pos = c.pos.clone().addScaledVector(c.tgt.clone().sub(c.pos).normalize(), S1_PUSH * move(t, T.t0, T.oneEnd + 0.3, { pIn: 1.6, pOut: 2.4 }));
      // tilt up from her lectern (she takes the card) with the card as it rises on "one"
      tgt = c.tgt.clone().add(new THREE.Vector3(0, -S1_TILT * (1 - move(t, T.question, T.one + S1_TILT_END, { pIn: 1.8, pOut: 2.4 })), 0.15 * (1 - smooth(seg(t, T.question, T.one + S1_TILT_END)))));
      fov = c.fov;
      aperture = 0.01;
      focus = pos.distanceTo(hHead);
    } else if (s === 'S2') {
      const c = S2_CAM[k];
      const center = PLINTH_TOP.clone().add(new THREE.Vector3(0.0, cin.portrait ? 0.05 : 0.08, 0.0));
      const push = move(t, a, b, { pIn: 1.6, pOut: 2.2 }) * S2_PUSH;
      tgt = center.clone().lerp(P.led, S2_AIM * move(t, a, b, { pIn: 1.6, pOut: 2.2 }));
      pos = c.pos.clone().lerp(P.led, push);
      fov = c.fov;
      aperture = 0.004;
      focus = pos.distanceTo(tgt);
    } else if (s === 'S3') {
      const c = S3_CAM[k];
      const m = smooth(u);
      pos = MACRO_AT.clone().add(c.a.clone().lerp(c.b, m));
      tgt = st.macro.anchor('chip').lerp(st.macro.anchor('tip'), 0.3);
      fov = c.fov;
      aperture = S3_APERTURE;
      focus = pos.distanceTo(st.macro.anchor('chip'));
    } else if (s === 'S4') {
      const c = S4_OVER[k];
      const tv = S.cams[1];
      // our camera stands over camera 2's shoulder where it ends up (rolled in, turned): camera 2 rolls into the still
      // frame and its turret turns on "light" (polish pass: riding its roll and turret swung our lens, 70 px/frame)
      const fin = cam2At(T, T.light2 + S4_SETTLED, P.led);
      tv.pose(fin);
      tv.root.updateMatrixWorld(true);
      const vf = tv.tiltPivot.localToWorld(new THREE.Vector3(0, 0.63, -0.502));
      const n = tv.tiltPivot.localToWorld(new THREE.Vector3(0, 0.63, -1.502)).sub(vf).normalize();
      tv.pose(cam2Pose);
      tv.root.updateMatrixWorld(true);
      const right = new THREE.Vector3().crossVectors(n.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
      const start = vf.clone().addScaledVector(n, c.back).addScaledVector(right, c.right).add(new THREE.Vector3(0, c.up, 0));
      // from camera 2's turn on "light": a slow push past camera 2 toward the speaker's light
      const push = move(t, T.light2, b, { pIn: 1.8, pOut: 2.4 }) * S4_PUSH;
      const end = P.led.clone().add(new THREE.Vector3(0.18, 0.12, c.end));
      pos = start.clone().lerp(end, push);
      tgt = P.led.clone().lerp(vf, 0.3 * (1 - push)).add(new THREE.Vector3(0, 0.02 * push, 0));
      fov = c.fov;
      aperture = 0.007;
      // focus: the viewfinder while camera 2 frames up, then racked to the light on "nothing else"
      const rack = smooth(seg(t, T.light2 - 0.1, T.light2 + 0.3)) * (1 - smooth(seg(t, T.nothing - 0.15, T.nothing + 0.35)));
      focus = lerp(pos.distanceTo(P.led), pos.distanceTo(vf), rack);
    } else if (s === 'S5a') {
      const n = P.phoneScreen.clone().sub(P.phone).normalize();
      const scr = P.phoneScreen.clone().add(new THREE.Vector3(0, -0.006, 0));
      pos = scr.clone().addScaledVector(n, S5A_DIST[k] * (1 - 0.18 * move(t, T.steal - 0.2, T.secret + 0.2))).add(new THREE.Vector3(0.02, 0.03, 0));
      tgt = scr;
      fov = S5A_FOV[k];
      aperture = 0.003;
      focus = pos.distanceTo(scr);
    } else if (s === 'S5b' || s === 'S11') {
      const c = s === 'S5b' ? S5B_CAM[k] : S11_CAM[k];
      pos = c.pos.clone().add(new THREE.Vector3(0, 0, -0.25 * smooth(u)));
      tgt = hHead.clone().add(new THREE.Vector3(0.12, -0.12, 0));
      fov = c.fov;
      aperture = 0.008;
      focus = pos.distanceTo(hHead);
    } else if (s === 'S6' || s === 'S10') {
      const c = s === 'S6' ? S6_CAM[k] : S10_CAM[k];
      pos = c.pos.clone().add(new THREE.Vector3(0.1 * smooth(u), 0, -0.3 * smooth(u)));
      // (portrait S10 sits a little higher: the podium's nameplate stays out of the frame, not cut at its edge)
      tgt = sHead.clone().add(new THREE.Vector3(-0.1, s === 'S10' && cin.portrait ? -0.02 : -0.16, 0));
      fov = c.fov;
      aperture = 0.008;
      focus = pos.distanceTo(sHead);
    } else if (s === 'S7') {
      const c = S7_CAM[k];
      pos = c.pos.clone();
      tgt = st.sPos.clone().add(new THREE.Vector3(-0.2, 1.2, 0.3));
      fov = c.fov;
      aperture = 0.006;
    } else if (s === 'S8') {
      const d = S8_DIST[k];
      const dist = d[0] * Math.pow(d[1] / d[0], minJerk(seg(t, a, T.secret2End + 0.2)));
      tgt = P.scope_screen.clone().add(new THREE.Vector3(0, -0.006, 0));
      pos = tgt.clone().addScaledVector(st.scopeN, dist).add(new THREE.Vector3(0, 0.012, 0));
      fov = SCOPE_FOV[k];
      aperture = 0.003;
      focus = dist;
    } else if (s === 'S9a') {
      const c = S9A_CAM[k];
      pos = c.pos.clone().add(new THREE.Vector3(0.05 * u, 0, -0.08 * u));
      tgt = P.rigScreen.clone().lerp(P.led, 0.45);
      fov = c.fov;
      aperture = 0.004;
      focus = pos.distanceTo(P.rigScreen);
    } else if (s === 'S9b') {
      tgt = P.scope_screen.clone().lerp(P.scope_readout, 0.62);
      pos = tgt.clone().addScaledVector(st.scopeN, S9B_DIST[k] * (1 - 0.1 * u)).add(new THREE.Vector3(0, 0.02, 0));
      fov = SCOPE_FOV[k];
      aperture = 0.003;
      focus = pos.distanceTo(tgt);
    } else {
      // S12: low on the apron, plaque 1 slams in on "known"
      const face = st.row.anchor(0);
      const o = S12_OFF[k];
      pos = face.clone().add(new THREE.Vector3(o.x - 0.15 * u, o.y, o.z - 0.25 * u));
      tgt = face.clone().add(new THREE.Vector3(0, 0.1, 0));
      fov = S12_FOV[k];
      aperture = 0.008;
      focus = pos.distanceTo(face);
    }

    // ---- the set: the plinth rises on "Question", the jar flies off on "Film"
    const rise = smooth(seg(t, T.question, T.question + PLINTH_RISE));
    const dome = 1 - smooth(seg(t, T.film, T.film + DOME_OFF));
    // ---- the puppets
    // (keyed looks: the eyes lead and the head follows eased, heroes/qz-puppets.ts LOOK_EASE; a switched look snapped the head)
    const hLook: [number, THREE.Vector3][] = s === 'S5b' ? [[0, pos], [T.tonight - 0.25, sHead]] : [[0, pos]];
    st.hostess.update(t, { pos: st.hPos, yaw: STUDIO.slots.lecternYaw, frameT: ft, ...hostessPose(T, t, ft, hLook) });
    const sLook: [number, THREE.Vector3][] = [[0, hHead], [T.obviously - 0.1, pos], [T.little - 0.1, P.led], [T.code2End, hHead]];
    st.podium.group.updateMatrixWorld(true);
    const palmL = st.skeptic.wristForPalm('L', st.podium.group.localToWorld(PALM_ON_PODIUM.clone()), new THREE.Vector3(0, 1, 0));
    st.skeptic.update(t, { pos: st.sPos, yaw: STUDIO.slots.podiumYaw, frameT: ft, ...skepticPose(T, t, sLook, palmL) });
    st.podium.update(t, { score: 0, answer: smooth(seg(t, T.not, T.not + 0.06)) * (1 - smooth(seg(t, T.buzz + 0.6, T.buzz + 1.0))), buzz: buzzLamp(t, T.buzz) });
    st.lectern.update(t, { taken: ft >= T.question + 0.22 ? 1 : 0 });
    // contact QA (only with ?qacontact=1): her glove never passes through the card she holds or the lectern
    // she takes it from; his hands never through his podium (the thumb and index may pinch the card)
    contactCheck('v1 hostess', t, () => st.hostess.spheres(), () => [st.lectern.topBox(), ...(st.hostess.cardBox() ? [st.hostess.cardBox()!] : [])], { allow: [{ box: 'card', parts: ['L.thumb.', 'L.index.'], depth: 0.004 }, { box: 'lectern-top', parts: ['L.index.2', 'L.thumb.2'], depth: 0.003 }], tol: 0.002 });
    contactCheck('v1 skeptic', t, () => st.skeptic.spheres(), () => [st.podium.topBox()], { tol: 0.002 });
    // ---- the exhibit, the macro, the scope
    const led = ledSignal(t);
    st.ex.update(t, { led, screen: 1, rigAt: T.humans - 0.12, rigScreen: 1 });
    st.macro.update({ show: s === 'S3', glow: led });
    st.scope.group.visible = true;
    // ---- THE FLOOR row (plaque 1 lands by itself on "known")
    const r = st.row.update(t, {});

    // ---- shoot: the verdict's kick and the plaque's slam shake the camera
    const kick = v.kick.clone();
    if (s === 'S12') kick.add(slamDip(r.kick)); // (round 3: no shake(), cam-kick.ts)
    cin.shot(pos.clone().add(kick), tgt.clone().add(kick), { fov, aperture, focus, roll: v.roll });

    // ---- light the studio for the shot
    const exhibitShot = s === 'S2' || s === 'S4' || s === 'S5a' || s === 'S9a';
    const scopeShot = s === 'S8' || s === 'S9b';
    const lights = exhibitShot ? EXHIBIT_LIGHTS : scopeShot ? SCOPE_LIGHTS : { exhibit: 0.6 };
    const herShot = s === 'S1' || s === 'S5b' || s === 'S11';
    const hisShot = s === 'S6' || s === 'S7' || s === 'S10';
    const state: StudioState = {
      t,
      ...studioBeat(ctx.clock, t),
      lights: { ...lights, follow: herShot || hisShot || s === 'S12' ? 0.9 : 0 },
      follow: { target: s === 'S12' ? st.row.anchor(0).lerp(hHead.clone().add(new THREE.Vector3(0, -0.18, 0)), S12_KEY.toHer) : herShot ? hHead.clone().add(new THREE.Vector3(0, -0.18, 0)) : sHead.clone().add(new THREE.Vector3(0, -0.3, 0)), radius: s === 'S12' ? S12_KEY.radius : herShot ? 0.6 : 0.8 },
      plinth: { rise, turn: 0, dome, glow: 0.4 },
      // the WOULD IT? panel shows its front again in v1 (one answer on the board at a time)
      board: { would: 0 },
      cams: [undefined, cam2Pose, undefined],
      chase: scopeShot || s === 'S3' ? 0.3 : 0.8,
    };
    S.update(cin, state);
    gradeStudio(cin);
    if (s === 'S3') {
      // the macro: a black void round the light, the chip blooming
      cin.scene.background = new THREE.Color(0x020203);
      cin.grade.bloom = 0.34;
      cin.grade.vignette = 0.55;
    }
    if (scopeShot) cin.grade.bloom = 0.32;
    applyVerdictGrade(cin, v);
  },

  hud(ctx, t) {
    if (QZDEV) return;
    const st = ST.get(ctx);
    if (!st) return;
    const { T, P } = st;
    const cin = ctx.cin;
    const P9 = cin.portrait;
    const { s } = shotAt(T, t);
    const fade = (t0: number, t1?: number) => smooth(seg(t, t0, t0 + 0.22)) * (t1 === undefined ? 1 : 1 - smooth(seg(t, t1 - 0.2, t1)));
    if (s === 'S8') superCard(cin, V1.flicker, { id: 'quiz/v1/flicker', y: 0.13, a: fade(T.flickers + 0.12), w: P9 ? 0.9 : 0.74, size: P9 ? 40 : 38 });
    if (s === 'S9b') {
      const rc = RESEARCHERS_CHIP;
      const pl = P9 ? rc.p : rc.l;
      const a0 = shotAt(T, t).a + rc.in;
      superCard(cin, V1.researchers, { id: 'quiz/v1/researchers', y: pl.y, x: pl.x, w: pl.w, size: pl.size, a: smooth(seg(t, a0, a0 + rc.fade)) });
    }
    if (s === 'S12') { const sc = P9 ? S12_CAPTION.p : S12_CAPTION.l; superCard(cin, V1.ai, { id: 'quiz/v1/ai', x: sc.x, y: sc.y, a: fade(st.plaque1 + 0.12), w: sc.w }); }
    drawVerdict(cin, t, T.buzz, 'buzz');
  },

  samples: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return 8;
    const s = shotAt(st.T, t).s;
    // (S4 after the rack to the light: the near viewfinder deep out of focus showed 2-3 stepped copies at 10, review round 2)
    if (s === 'S4' && t > st.T.nothing - 0.2) return S4_RACK_SAMPLES;
    return s === 'S3' ? 14 : s === 'S12' || s === 'S4' ? 10 : 8;
  },
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return 0.5;
    const s = shotAt(st.T, t).s;
    return s === 'S7' || s === 'S12' ? 0.3 : 0.5;
  },

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P9 = ctx.cin.portrait;
    if (!st) return { ...VOICES };
    const shot = shotAt(st.T, t).s;
    const lp = LYRIC_PLACE[shot];
    const pl = P9 ? lp.p : lp.l;
    // 9:16, the skeptic's lines sit above his head on the scrim's bright panel: dark ink (sweep 8: cream on cream, under 2:1)
    const look = P9 && (shot === 'S6' || shot === 'S10') ? VOICES_ON_PAPER : VOICES;
    return { ...look, place: pl.y, ...(pl.x !== undefined ? { x: pl.x } : {}), ...(pl.w !== undefined ? { width: pl.w } : {}) };
  },
};
export default section;
void hit;
