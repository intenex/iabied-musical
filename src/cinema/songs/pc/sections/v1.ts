import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { ROOM as LOOK } from '../look.ts';
import { PcRoom, ROOM, flickerOn, type RoomState } from '../../../heroes/pc-room.ts';
import { FtHand } from '../../../heroes/ft-gap.ts';
import { minJerk } from '../../../kit/motion.ts';
import { shake } from '../../../kit/anim.ts';
import { v1Times, type V1Times } from './a-time.ts';
import { drawV1Crt } from './a-crt.ts';
import { fitDist, mountDarkGauge, rodsBefore } from './a-cam.ts';

/**
 * V1 · 35.7–79.1 s · builder A (docs/storyboard-14.md › V1): curse one, speed; the sparks, counted.
 *
 *   S1 SPEED    start → "Split"        from both curse panels to the REACTOR's SPEED lamp; it strikes on "Speed."
 *   S2 CHAIN    "Split" → "So"         the CRT: one atom splits, each spark splits another, STEP n · n MILLIONTHS
 *                                      OF A SECOND, faster and faster (a-crt.ts › chain)
 *   S3 STEER    "So" → "Out"           the operator's hand over a brake-rod lever, hesitating
 *   S4 LEDGER   "Out" → "They"         the CRT: 10,000 sparks; 65 turn blue on "sixty-five" (65 IN 10,000 ARE SLOW)
 *   S5 BURST    "They" → "Ten"         fast ones fly at once, slow ones hang for seconds (twice); THAT WAIT IS OUR
 *                                      TIME TO STEER
 *   S6 ROUNDS   "Ten" → "Now"          THIS ROUND → NEXT ROUND: 10,000 (steady) · 10,006 (9,941 without the slow:
 *                                      it dies) · 10,065 (still 10,000 without the slow: the fast ones alone)
 *   S7 BLINK    "Now" → end            the chain again, doubling until the CRT whites out on "blink"
 * Lyrics: the engineer sings (look.ts ROOM: engraved-label sans). Words: SHARED.sparks, PC_V1 (the CRT's text).
 * Edit map: ../EDIT.md › A.
 */

// ---------------------------------------------------------------- tweakables
/** S1: the SPEED lamp strikes this long after "Speed." starts (s) */
const SPEED_LAG = 0.02;
/** S3: the lever the hand hovers over (0–7, left to right) and how far above its knob the fingertips stop (m) */
const STEER_LEVER = 3;
const STEER_HOVER = 0.035;
/** S3: the hand arrives over the lever this long after "So" (s); then it hesitates (HESITATE m back and forth) */
const HAND_ARRIVE = 0.5;
const HESITATE = 0.028;
/** S7: the room's flash as the CRT whites out on "blink" */
const BLINK_FLASH = 0.55;
/** CRT shots: how much of the frame height the CRT (with its bezel) fills, and how far below its centre the camera
 *  aims (m) so the lyric sits under it */
const CRT_FILL = 0.74;
const CRT_DROP = 0.085;
/** cut leads before each shot's first word (s) */
const CUT_LEAD = 0.3;

interface Shot {
  id: 'speed' | 'chain' | 'steer' | 'ledger' | 'burst' | 'rounds' | 'blink';
  t0: number;
  t1: number;
}

let room: PcRoom;
let rodOut: (i: number) => number = () => 0;
let gauge: Awaited<ReturnType<typeof mountDarkGauge>>;
let hand: FtHand;
let V: V1Times;
let shots: Shot[] = [];
let handDir = new THREE.Vector3();

function shotAt(t: number): Shot {
  for (const s of shots) if (t < s.t1) return s;
  return shots[shots.length - 1];
}

function state(t: number): RoomState {
  const speed = t < V.speed + SPEED_LAG ? 0 : flickerOn(t, V.speed + SPEED_LAG, 7) * 1.25;
  const blink = Math.max(0, Math.min(1, (t - V.blink) / 0.1));
  return {
    reactor: { lamps: [speed, 0, 0, 0] },
    ai: { slide: 1, stamp: 1 },
    crt: { power: 1, gain: 1.7 + 3 * blink },
    rods: { out: rodOut },
  };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    V = v1Times(ctx);
    room = await PcRoom.create(ctx.cin);
    ctx.group.add(room.group);
    gauge = await mountDarkGauge(ctx.cin, room);
    rodOut = rodsBefore(room);
    hand = await FtHand.create(ctx.cin, { scale: 1 });
    ctx.group.add(hand.group);
    room.adopt(hand.group, { env: 0.25 });
    const start = ctx.clock.range('v1')[0];
    shots = [
      { id: 'speed', t0: start - 1, t1: V.split - CUT_LEAD - 0.1 },
      { id: 'chain', t0: V.split - CUT_LEAD - 0.1, t1: V.so - CUT_LEAD },
      { id: 'steer', t0: V.so - CUT_LEAD, t1: V.out - 0.25 },
      { id: 'ledger', t0: V.out - 0.25, t1: V.they - 0.15 },
      { id: 'burst', t0: V.they - 0.15, t1: V.tenK - 0.15 },
      { id: 'rounds', t0: V.tenK - 0.15, t1: V.now - 0.15 },
      { id: 'blink', t0: V.now - 0.15, t1: Infinity },
    ];
    // the hand: comes in from the operator's side, stops just above the lever's knob, hangs there
    room.update(V.so, state(V.so));
    const knob = room.anchor(`leverTip${STEER_LEVER}`);
    const n = room.deskNormal();
    const hover = knob.clone().addScaledVector(n, 0.016 + STEER_HOVER);
    handDir = new THREE.Vector3(-0.15, -0.45, -1).normalize();
    const to = hover.clone().addScaledVector(handDir, -0.185);
    const from = to.clone().addScaledVector(handDir, -0.55);
    hand.plan({ from, to, t0: V.so - 0.4, t1: V.so + HAND_ARRIVE, t2: V.out + 0.5, t3: V.out + 1.2 });
  },
  prepare(_ctx, t) {
    room.crt.draw((c, w, h) => drawV1Crt(c, w, h, t, V));
  },
  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const shot = shotAt(sub.frameT);
    room.update(t, state(t));
    gauge.update(t);
    hand.update(t);
    // hesitation: the hand eases back a couple of centimetres and creeps forward again while it hovers
    const ta = V.so + HAND_ARRIVE;
    if (t > ta && t < V.out + 0.5) {
      // eases back, creeps in again, eases back: not sure
      const u = t - ta;
      const h = (1 - Math.cos(u * 3.4)) * 0.5 * HESITATE * Math.min(1, u * 3);
      hand.group.position.copy(handDir).multiplyScalar(-h);
      hand.group.position.y += h * 0.4;
    } else hand.group.position.set(0, 0, 0);
    hand.group.visible = hand.group.visible && shot.id === 'steer';
    const aspect = cin.camera.aspect;
    const portrait = aspect < 1;
    const u = (t - shot.t0) / Math.max(0.01, Math.min(shot.t1, V.blinkEnd + 0.4) - shot.t0);
    const g = cin.grade;
    g.vignette = 0.55;
    g.grain = 0.07;
    g.lift = [0.004, 0.008, 0.008];
    g.gain = [0.97, 1.02, 1.0];
    g.saturation = 0.9;
    g.contrast = 1.16;
    g.exposure = 0.92;
    let pos: THREE.Vector3, target: THREE.Vector3, fov = 32, aperture = 0.02, focus: number | undefined;
    const crt = room.anchor('crt');
    // the CRT sits high in frame so the lyric has the bezel and panel below it (its own captions stay inside it)
    const crtAim = crt.clone().add(new THREE.Vector3(0, portrait ? -0.07 : -CRT_DROP, 0));
    const crtShot = (dist: number, side: number, up: number, fv = 32) => {
      const d = portrait ? Math.max(dist, fitDist(ROOM.crt.w + 0.12, ROOM.crt.h, fv, aspect)) : Math.max(dist, fitDist(0.7, (ROOM.crt.h + 0.16) / CRT_FILL, fv, aspect));
      const p = crtAim.clone().add(new THREE.Vector3(side, up, d));
      return { p, d };
    };
    switch (shot.id) {
      case 'speed': {
        // both panels → the REACTOR panel → its SPEED lamp, macro, as he names the curse
        const fBoth = room.framing('cursesBoth', aspect);
        const lamp = room.anchor('curseLamp0');
        // 16:9: the lamp and its label right of centre, the lyric on the blank enamel to the left;
        // 9:16: the whole panel high in frame, the lyric under it
        const tgtL = lamp.clone().add(portrait ? new THREE.Vector3(0.3, -0.425, 0) : new THREE.Vector3(0.1, -0.02, 0));
        const dL = portrait ? fitDist(0.75, 0.3, 40, aspect) : 0.72;
        const posL = tgtL.clone().add(new THREE.Vector3(-0.06, 0.03, dL));
        const k = minJerk(Math.min(1, Math.max(0, (t - (V.curse - 1.6)) / (V.speed - V.curse + 1.6))));
        const drift = minJerk(Math.min(1, Math.max(0, (t - shot.t0) / (V.curse - 1.6 - shot.t0))));
        const p0 = fBoth.pos.clone().lerp(room.framing('curses', aspect).pos, drift * 0.5);
        const t0 = fBoth.target.clone().lerp(room.framing('curses', aspect).target, drift * 0.5);
        pos = p0.lerp(posL, k);
        target = t0.lerp(tgtL, k);
        fov = portrait ? 32 + 8 * k : 32;
        aperture = 0.02 + 0.02 * k;
        focus = pos.distanceTo(lamp);
        break;
      }
      case 'chain': {
        // a slow push from over an operator's chair into the CRT
        const k = minJerk(Math.min(1, u));
        const { p } = crtShot(0.95 - 0.12 * k, 0.1 - 0.1 * k, 0.02, 34);
        pos = p.add(new THREE.Vector3(0.18 * (1 - k), -0.05 * (1 - k), 0.35 * (1 - k)));
        target = crtAim.clone();
        fov = 34;
        aperture = 0.03;
        focus = pos.distanceTo(crt);
        break;
      }
      case 'steer': {
        const knob = room.anchor(`leverTip${STEER_LEVER}`);
        const k = minJerk(Math.min(1, u));
        target = knob.clone().add(new THREE.Vector3(0.0, 0.04, 0.04));
        pos = target.clone().add(new THREE.Vector3(0.36 - 0.05 * k, 0.16, (portrait ? 0.55 : 0.42) - 0.05 * k));
        fov = portrait ? 46 : 34;
        aperture = 0.01;
        focus = pos.distanceTo(knob);
        break;
      }
      case 'ledger': {
        const k = minJerk(Math.min(1, u));
        const { p } = crtShot(0.86 - 0.08 * k, 0, 0.02);
        pos = p;
        target = crtAim.clone();
        aperture = 0.025;
        focus = pos.distanceTo(crt);
        break;
      }
      case 'burst': {
        const k = minJerk(Math.min(1, u));
        const { p } = crtShot(0.9 - 0.06 * k, -0.32 + 0.12 * k, 0.04);
        pos = p;
        target = crtAim.clone();
        aperture = 0.03;
        focus = pos.distanceTo(crt);
        break;
      }
      case 'rounds': {
        const k = minJerk(Math.min(1, u));
        const { p } = crtShot(0.9 - 0.05 * k, 0.04 - 0.04 * k, 0.02);
        pos = p;
        target = crtAim.clone();
        aperture = 0.025;
        focus = pos.distanceTo(crt);
        break;
      }
      case 'blink':
      default: {
        // pushing in as it doubles; the white blooms into the room on "blink"
        const k = minJerk(Math.min(1, Math.max(0, (t - shot.t0) / (V.blink - shot.t0 + 0.1))));
        const { p } = crtShot(0.95 - 0.3 * k, 0, 0.02);
        pos = p;
        target = crtAim.clone();
        aperture = 0.03;
        focus = pos.distanceTo(crt);
        const fl = t < V.blink ? 0 : Math.exp(-(t - V.blink) * 2.2) * Math.min(1, (t - V.blink) / 0.06);
        g.flash = BLINK_FLASH * fl;
        g.exposure = 0.92 + 0.5 * fl;
        if (t > V.blink) pos.add(shake(t * 10, 0.006 * fl, 5));
        break;
      }
    }
    cin.shot(pos, target, { fov, aperture, focus });
  },
  lyrics(ctx, t) {
    const s = shotAt(t);
    const portrait = ctx.cin.camera.aspect < 1;
    switch (s.id) {
      case 'speed': {
        const v = V && t > V.curse - 1.2;
        return portrait ? { ...LOOK, place: 0.86 } : v ? { ...LOOK, place: 0.5, x: 0.2, width: 0.3 } : { ...LOOK, place: 0.86 };
      }
      case 'steer':
        return { ...LOOK, place: portrait ? 0.86 : 'low' };
      default:
        return { ...LOOK, place: portrait ? 0.76 : 'low' };
    }
  },
};
export default section;
