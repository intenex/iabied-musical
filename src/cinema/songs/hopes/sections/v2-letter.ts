import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { tubeFlap, type HcOffice } from '../../../heroes/hc-office.ts';
import { PropositionCard, Envelope, Tally, flight, slideOut, printedAt, tallyRoll, LETTER, type TubeRoll } from '../../../heroes/hc-letter.ts';
import { HcStamp, InkPrint, slam, inkMotion, STAMP, type SlamOpts } from '../../../heroes/hc-stamp.ts';
import { SET } from './v2-set.ts';

/**
 * The letter run for builder B's propositions (v2 No. 2, v3 No. 3), on
 * builder A's heroes: the envelope shoots out of the tube, lands behind the
 * card spot and the card slides out onto the blotter, printing the chorus's
 * line word by word as it's sung; later the stamp comes down on it with the
 * verdict and the tally rolls on.
 *
 *   const L = new LetterRun(cin, group, stamp, { number, hope, line, words, vignette, verdict, printAt, printYaw, seed })
 *   L.update(t, { shoot, slamAt, showCard, showEnv, tally: [[t, n], ...] }) → { slam, flight, landAt }
 *   L.cameraA(t, ...) / L.cameraG(t, ...)   the arrival and verdict framings
 */

export interface LetterSpec {
  number: number;
  hope: string;
  line: string;
  /** the sung words' t0s (for printing) */
  words: number[];
  vignette: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  verdict: string[];
  /** where the stamp lands on the card (card-face metres from its centre) and its yaw */
  printAt: THREE.Vector3;
  printYaw: number;
  /** the die's size relative to the stamp's real die (STAMP.dieL × dieW); the print and the stamp both scale */
  printScale?: number;
  seed: number;
}

/**
 * The clear field on A's card where the verdict lands: the vignette box (its engraving
 * is light; the printed line and the hope stay clear). Card-face metres from the centre.
 */
export const VERDICT_FIELD = new THREE.Vector3(-0.047, -0.036, 0);

/** shrink a card vignette to a small engraving at the top of its box, leaving the box's lower part clear for the verdict */
export function smallVignette(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, k = VIGNETTE_K) {
  return (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.save();
    c.translate((w * (1 - k)) / 2, 0);
    c.scale(k, k);
    draw(c, w, h);
    c.restore();
  };
}
/** the vignette's size in its box (the rest of the box is the verdict's clear field) */
export const VIGNETTE_K = 0.32;

/** the card slides out this long after the envelope lands */
export const SLIDE_AFTER = 0.3;
/** A: the arrival is two framings joined by a cut on the action, this long after the letter leaves the tube:
 *  on the tube's mouth as it fires, then on the blotter as the letter flies in and lands (the polish pass: the
 *  camera used to pan after the flying letter and whipped at ~150 px a frame) */
export const ACTION_CUT = 0.1;
/** A: on the tube's mouth (until ACTION_CUT) the letter leaves the 56 mm bore rolled and springs open as it clears the
 *  mouth, as the patter's last letter does (sweep 7: a flat 235 mm envelope came out across the whole tube for 2-3
 *  frames): `out` (its height's fraction past the mouth by the cut, ~ the flight's speed), the roll (Envelope.curl) */
export const EXIT = { out: 0.9, r: 0.021, lambda: 0.3, spiral: 0.4 };
/** A: the tube's flap blows wide as the letter leaves and stays wide while the roll is in the mouth (EXIT_HOLD after the
 *  shot, past the cut), then bounces shut (tubeFlap's bounce); v3 A's flap never opened, the letter went through it */
export const EXIT_HOLD = 0.16;
export function exitFlap(t: number, tShoot: number) {
  const a = t - tShoot;
  if (a < EXIT_HOLD) return smooth(seg(a, -0.05, -0.01));
  return tubeFlap(t - EXIT_HOLD, [tShoot]);
}
/** every other tube shot (intro C's letters; no cut on the action): the flap blows wide on each shot and holds while
 *  the roll is in the mouth, then bounces shut, as exitFlap */
export function exitFlaps(t: number, shots: number[]) {
  let f = 0;
  for (const s of shots) {
    const a = t - s;
    f = Math.max(f, a < EXIT_HOLD ? smooth(seg(a, -0.05, -0.01)) : tubeFlap(t - EXIT_HOLD, [s]));
  }
  return f;
}
/** the rolled exit without a cut (intro C): the letter slides out along the bore rolled at A's speed (EXIT.out by
 *  ACTION_CUT) for `dur` s, until it is clear of the mouth, then over `blend` s hands over to its flight while the roll
 *  springs open, flat by `dur + open` (the roll stays tight while any of it is in the 56 mm bore) */
export const EXIT_RUN = { dur: 0.12, blend: 0.08, open: 0.14 };
type FlightPose = ReturnType<typeof flight>;
const wrapPi = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
/**
 * The rolled exit for any sheet `h` long (the envelope's or the card's): its pose on the flight `f` (from `flight`)
 * and its roll (TubeRoll for Envelope.curl / PropositionCard.curl; null = flat). `w` is the hand-over to the flight
 * (0 in the bore, 1 on the flight): blend anything else of the flight's (a card's flip) by it.
 */
export function tubeExitPose(t: number, tShoot: number, mouth: { pos: THREE.Vector3; dir: THREE.Vector3 }, f: FlightPose, h: number = LETTER.env.h, run = EXIT_RUN): { pose: FlightPose; roll: TubeRoll | null; w: number } {
  const a = t - tShoot;
  if (f.show <= 0.001 || a >= run.dur + run.open) return { pose: f, roll: null, w: 1 };
  const d = mouth.dir;
  const out = ((a + 0.02) / (ACTION_CUT + 0.02)) * EXIT.out;
  const along = mouth.pos.clone().addScaledVector(d, (out - 0.5) * h).add(new THREE.Vector3(0, -0.006, 0));
  const w = smooth(seg(a, run.dur, run.dur + run.blend));
  const yaw0 = Math.atan2(d.x, d.z);
  const pose = {
    ...f,
    pos: along.lerp(f.pos, w),
    yaw: yaw0 + wrapPi(f.yaw - yaw0) * w,
    tiltX: lerp(Math.asin(-d.y), f.tiltX, w),
    tiltZ: f.tiltZ * w,
    show: 1,
  };
  // the roll springs open as it clears: its radius grows ~100x over `open` (a sheet of 235 mm at 2 m is flat)
  const sp = smooth(seg(a, run.dur, run.dur + run.open));
  return { pose, roll: { mouthZ: (0.5 - out) * h, r: EXIT.r * Math.exp(sp * 4.6), lambda: EXIT.lambda, spiral: EXIT.spiral }, w };
}
/** pose an envelope on its flight `f` (from `flight`), leaving the tube rolled; returns the pose it was set to */
export function tubeExit(env: Envelope, t: number, tShoot: number, mouth: { pos: THREE.Vector3; dir: THREE.Vector3 }, f: FlightPose, run = EXIT_RUN) {
  const e = tubeExitPose(t, tShoot, mouth, f, LETTER.env.h, run);
  env.set({ ...e.pose, open: 0 });
  env.curl(e.roll);
  return e.pose;
}
/** A: after the cut the aim sits this far from the envelope's landing toward the card's rest (0..1) */
export const LAND_AIM = 0.55;
/** where the envelope comes to rest: this far behind the card spot, this far above the blotter (the card hides under it) */
export const ENV_BACK = 0.15;
export const ENV_LIFT = 0.0025;
/** the slam: a short hold on the paper, then a fast lift out of frame, so the print holds clean before the cut */
export const SLAM: SlamOpts = { hold: 0.12, lift: 0.18, liftTo: 0.6 };

export class LetterRun {
  readonly card: PropositionCard;
  readonly env: Envelope;
  readonly tally: Tally;
  readonly print: InkPrint;
  private stamp: HcStamp;
  private envAt: THREE.Vector3;
  constructor(
    cin: Cinema,
    group: THREE.Group,
    stamp: HcStamp,
    readonly spec: LetterSpec,
  ) {
    this.stamp = stamp;
    this.card = new PropositionCard(cin, { number: spec.number, hope: spec.hope, line: spec.line, vignette: spec.vignette, seed: spec.seed });
    this.env = new Envelope(cin, { number: spec.number, seed: spec.seed });
    this.tally = new Tally(cin);
    const k = spec.printScale ?? 1;
    this.print = new InkPrint(cin, spec.verdict, { w: STAMP.dieL * k, h: STAMP.dieW * k * 1.12, seed: spec.seed });
    this.card.faceAnchor.add(this.print.mesh);
    this.print.mesh.position.copy(spec.printAt);
    this.print.mesh.rotation.z = spec.printYaw;
    group.add(this.card.group, this.env.group, this.tally.group);
    // the envelope lands just behind the card spot, address up and readable, lying a hair above the card
    this.envAt = new THREE.Vector3(SET.cardAt.x + 0.008, SET.cardAt.y + ENV_LIFT, SET.cardAt.z - ENV_BACK);
  }

  update(
    t: number,
    office: HcOffice,
    o: { shoot: number; slamAt: number; showCard: boolean; showEnv: boolean; showTally: boolean; tally: [number, number][]; showStamp: boolean; slam?: SlamOpts },
  ) {
    const f = flight(t, o.shoot, office.tubeMouth(), { pos: this.envAt, yaw: SET.cardYaw });
    const landAt = o.shoot + 0.42;
    const so = slideOut(t, landAt + SLIDE_AFTER, { dur: 0.6 });
    const a = t - o.shoot;
    if (f.show > 0.001 && a < ACTION_CUT) {
      // on the tube's mouth: it comes out rolled, its bottom edge (local +z) first, and springs open past the mouth
      const m = office.tubeMouth();
      const d = m.dir;
      const out = seg(a, -0.02, ACTION_CUT) * EXIT.out;
      const pos = m.pos.clone().addScaledVector(d, (out - 0.5) * LETTER.env.h).add(new THREE.Vector3(0, -0.006, 0));
      this.env.set({ pos, yaw: Math.atan2(d.x, d.z), tiltX: Math.asin(-d.y), show: 1, open: 0 });
      this.env.curl({ mouthZ: (0.5 - out) * LETTER.env.h, r: EXIT.r, lambda: EXIT.lambda, spiral: EXIT.spiral });
    } else {
      this.env.curl(null);
      this.env.set({ ...f, open: 0 });
    }
    this.env.group.visible = o.showEnv && f.show > 0.001;
    // the card slides out from under the envelope's near edge, toward the reader, onto its spot
    const under = this.envAt.clone().add(new THREE.Vector3(0, -0.0012, 0));
    const pos = under.lerp(SET.cardAt, so.out);
    pos.y += Math.sin(so.out * Math.PI) * 0.003;
    const sl = slam(t, o.slamAt, o.slam ?? SLAM);
    this.card.set({ pos, yaw: SET.cardYaw, printed: printedAt(t, this.spec.words), beats: this.spec.words.length, show: o.showCard ? so.show : 0, flex: sl.flex });
    this.print.set(inkMotion(t, o.slamAt));
    // the stamp's die runs along its local z: turn it a quarter so it lies along the print
    this.stamp.set({ pos: this.card.faceAnchor.localToWorld(this.spec.printAt.clone()), yaw: SET.cardYaw - this.spec.printYaw + Math.PI / 2, scale: this.spec.printScale ?? 1, ...sl, show: o.showStamp ? sl.show : 0 });
    this.tally.set({ pos: SET.tallyAt, received: tallyRoll(t, o.tally), granted: 0, show: o.showTally ? 1 : 0 });
    return { slam: sl, flight: f, landAt };
  }

  /** A: close on the tube's mouth; the camera follows the letter down onto the blotter and settles over the card */
  cameraA(cin: Cinema, t: number, office: HcOffice, f: { pos: THREE.Vector3 }, shoot: number, tEnd: number, cam: [THREE.Vector3, THREE.Vector3], fov: number, shk: THREE.Vector3, frameT = t, mouthShot = true) {
    // 16:9: settle a little in front of the card, so it sits high in frame above the read-along
    const ahead = cin.portrait ? -0.01 : 0.035;
    const cutAt = shoot + ACTION_CUT;
    const card = SET.cardAt.clone().add(new THREE.Vector3(0, 0, ahead));
    if (mouthShot && frameT < cutAt) {
      // on the tube's mouth: the flap kicks open and the letter shoots out
      const mouth = office.tubeMouth().pos;
      const p = cam[0].clone().add(shk);
      const aim = mouth;
      cin.shot(p, aim, { fov, focus: p.distanceTo(mouth), aperture: 0.0022 });
      void f;
      return;
    }
    // on the blotter: the letter flies into a still frame (aimed between where the envelope lands and where the
    // card slides out to) and lands; then the aim settles onto the card as it slides out, and a slow drift in
    const landAt = shoot + 0.42;
    const settle = easeInOutCubic(seg(t, landAt + SLIDE_AFTER, landAt + SLIDE_AFTER + 1.0));
    const aim = this.envAt.clone().lerp(card, LAND_AIM + (1 - LAND_AIM) * settle);
    const u = easeInOutCubic(seg(t, cutAt, tEnd));
    const p = cam[0].clone().lerp(cam[1], u).add(shk);
    cin.shot(p, aim, { fov, focus: p.distanceTo(aim), aperture: 0.0022 });
  }

  /**
   * G: the verdict: looking down on the print from `d` at `elev` (rad), swung `az`, the print raised `raise`
   * (card-face metres) above the frame's centre so the read-along sits below it
   */
  cameraG(cin: Cinema, d: number, elev: number, az: number, fov: number, raise: number, shk: THREE.Vector3) {
    const aim = this.card.faceAnchor.localToWorld(this.spec.printAt.clone().add(new THREE.Vector3(0.006, -raise, 0)));
    const p = aim.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(elev) * d, Math.sin(elev) * d, Math.cos(az) * Math.cos(elev) * d)).add(shk);
    cin.shot(p, aim, { fov, focus: p.distanceTo(aim), aperture: 0.0014 });
  }
}
