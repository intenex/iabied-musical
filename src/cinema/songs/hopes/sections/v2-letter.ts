import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, easeInOutCubic } from '../../../kit/anim.ts';
import type { HcOffice } from '../../../heroes/hc-office.ts';
import { PropositionCard, Envelope, Tally, flight, slideOut, printedAt, tallyRoll } from '../../../heroes/hc-letter.ts';
import { HcStamp, InkPrint, slam, inkMotion } from '../../../heroes/hc-stamp.ts';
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
  seed: number;
}

/** the card slides out this long after the envelope lands */
export const SLIDE_AFTER = 0.3;
/** the slam: a short hold so the print shows before the cut */
export const SLAM = { hold: 0.16, lift: 0.3 };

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
    this.print = new InkPrint(cin, spec.verdict, { seed: spec.seed });
    this.card.faceAnchor.add(this.print.mesh);
    this.print.mesh.position.copy(spec.printAt);
    this.print.mesh.rotation.z = spec.printYaw;
    group.add(this.card.group, this.env.group, this.tally.group);
    // the envelope lands behind the card spot, its top edge toward the camera
    this.envAt = new THREE.Vector3(SET.cardAt.x + 0.01, 0.0, SET.cardAt.z - 0.135);
  }

  update(
    t: number,
    office: HcOffice,
    o: { shoot: number; slamAt: number; showCard: boolean; showEnv: boolean; showTally: boolean; tally: [number, number][]; showStamp: boolean },
  ) {
    const f = flight(t, o.shoot, office.tubeMouth(), { pos: this.envAt, yaw: Math.PI + SET.cardYaw });
    const landAt = o.shoot + 0.42;
    const so = slideOut(t, landAt + SLIDE_AFTER, { dur: 0.5 });
    this.env.set({ ...f, open: 0 });
    this.env.group.visible = o.showEnv && f.show > 0.001;
    const slot = this.env.cardSlot(so.out);
    this.env.group.updateWorldMatrix(true, false);
    const fromEnv = slot.pos.clone().applyMatrix4(this.env.group.matrixWorld);
    const settle = smooth(seg(t, landAt + SLIDE_AFTER + 0.45, landAt + SLIDE_AFTER + 0.75));
    const pos = fromEnv.lerp(SET.cardAt, settle);
    const sl = slam(t, o.slamAt, SLAM);
    this.card.set({ pos, yaw: SET.cardYaw, lift: slot.lift * (1 - settle), printed: printedAt(t, this.spec.words), show: o.showCard ? so.show : 0, flex: sl.flex });
    this.print.set(inkMotion(t, o.slamAt));
    this.stamp.set({ pos: this.card.faceAnchor.localToWorld(this.spec.printAt.clone()), yaw: SET.cardYaw - this.spec.printYaw, ...sl, show: o.showStamp ? sl.show : 0 });
    this.tally.set({ pos: SET.tallyAt, received: tallyRoll(t, o.tally), granted: 0, show: o.showTally ? 1 : 0 });
    return { slam: sl, flight: f, landAt };
  }

  /** A: close on the tube's mouth; the camera follows the letter down onto the blotter and settles over the card */
  cameraA(cin: Cinema, t: number, office: HcOffice, f: { pos: THREE.Vector3 }, shoot: number, tEnd: number, cam: [THREE.Vector3, THREE.Vector3], fov: number, shk: THREE.Vector3) {
    const landAt = shoot + 0.42;
    const u = easeInOutCubic(seg(t, shoot - 0.1, tEnd));
    const mouth = office.tubeMouth().pos;
    const follow = smooth(seg(t, shoot + 0.05, landAt + 0.2));
    const settle = smooth(seg(t, landAt + SLIDE_AFTER, landAt + SLIDE_AFTER + 0.9));
    const aim = mouth.clone().lerp(f.pos, follow).lerp(SET.cardAt.clone().add(new THREE.Vector3(0, 0, -0.01)), settle);
    const p = cam[0].clone().lerp(cam[1], u).add(shk);
    cin.shot(p, aim, { fov, focus: p.distanceTo(aim), aperture: 0.0022 });
  }

  /** G: the verdict, a low look across the card at the print */
  cameraG(cin: Cinema, t: number, d: number, elev: number, az: number, fov: number, shk: THREE.Vector3, impact: number) {
    const aim = this.card.faceAnchor.localToWorld(new THREE.Vector3(-0.01, -0.005, 0));
    const p = aim.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(elev) * d, Math.sin(elev) * d, Math.cos(az) * Math.cos(elev) * d)).add(shk).add(new THREE.Vector3(0, 0.006 * impact, 0));
    cin.shot(p, aim, { fov, focus: p.distanceTo(aim), aperture: 0.002 });
    void t;
  }
}
