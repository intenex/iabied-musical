import * as THREE from 'three';
import { curve, curveV3, type KeyV3, type Key } from '../../../kit/motion.ts';
import { HOUSE } from '../../../heroes/al-house.ts';
import { CURTAIN } from './e-curtain-art.ts';
import { CROONER, ROW, CURTAIN_Z, HEM_GAP, END_PASTE, type EStage } from './e-stage.ts';
import { END } from './e-bill.ts';
import type { ETimes } from './e-time.ts';

/**
 * THE CAMERA for the final and the outro (builder E): one shot list for both sections (so the seam is one move).
 * A shot starts at `from` (a cut, chosen by the FRAME's time) and moves through its keys on sub.t (cubic, easing from
 * and to rest at its ends). Every key time is a word time (e-time.ts) plus a named lead; every framing is built from
 * fixed world points (the stage's anchors, the curtain's painted rects), never the live camera.
 *
 *   shotsFor(st, portrait) → Shot[]          camAt(shots, t, frameT) → { pos, tgt, fov, ap, focus, id }
 */

export interface CamKey {
  t: number;
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  /** aperture (default the shot's) */
  ap?: number;
  /** what's in focus (default the target) */
  focus?: THREE.Vector3;
  /** true: the camera flows through this key (a waypoint); default: it arrives and stops here */
  flow?: boolean;
  /** the beams' haze at this key (default the shot's): eased between keys, so a pull back out of the beam can thicken */
  haze?: number;
  /** bloom and halation at this key (default the shot's), eased between keys like the haze */
  glow?: number;
}
export interface Shot {
  id: string;
  from: number;
  keys: CamKey[];
  ap: number;
  /** a fast move inside this shot (the section uses a short shutter): [t0, t1] */
  fast?: [number, number];
  /** handheld shake amplitude (m) */
  shake?: number;
  /** the beams' haze in this shot (× the stage's HAZE curve): low when the camera stands in the follow-spot's beam */
  haze?: number;
  /** exposure multiplier for this shot (the showcards stand in the firelight: a touch under so their ink holds) */
  exposure?: number;
  /** bloom and halation multiplier for this shot (a card in front of flames: the flames' glow would veil the ink) */
  glow?: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Y0 = HOUSE.stageY;

/** a point on the landed curtain's painting, (xm, ym) metres from its top-left (CURTAIN's rects) */
export function curtainPt(xm: number, ym: number, z = 0) {
  return V(xm - CURTAIN.W / 2, Y0 + HEM_GAP + CURTAIN.H - ym, CURTAIN_Z + z);
}
/** the centre of a painted rect */
export function rectCentre(r: { x: number; y: number; w: number; h: number }) {
  return curtainPt(r.x + r.w / 2, r.y + r.h / 2);
}
/** the camera distance at which a span of `size` m fills `fill` of the frame's height at vertical fov `fov` */
export const distFor = (size: number, fov: number, fill = 1) => size / fill / 2 / Math.tan(((fov * Math.PI) / 180) / 2);
/** the same for a width (needs the aspect) */
export const distForW = (width: number, fov: number, aspect: number, fill = 1) => distFor(width / aspect, fov, fill);

// ---------------------------------------------------------------- shot constants (seconds relative to words; m; degrees)
/** the beams' haze in shots that stand inside the follow-spot's beam (most of them); wide shots set their own */
export const HAZE_CLOSE = 0.12;
/** F2, the knob in the burning house: the lens's aperture, where focus sits between the dial (0) and his face (1),
 *  the haze */
export const F2_KNOB = { ap: 0.014, focus: 0.45, haze: 0.06 };
/**
 * (sweep 8) THE LENS in the fire's shots. The flames behind him were thrown so far out of focus (apertures 0.03-0.06) that
 * they read as blurred, blocky blobs (the eight samples' copies stair-stepped) and the fire, the film's climax, had no
 * form. Now the lens is stopped down: the tongues keep their shape, soft but legible, behind the sharp subject.
 */
/** (sweep 8) F0's haze and bloom: at 0.2 and full glow the fire behind him bleached him to a ghost */
export const F0_LOOK = { haze: 0.07, glow: () => (AL_LIT ? LIT.glow : 0.3) };
export const LENS = { spot: 0.012, box: 0.012, boxLow: 0.014, easel: 0.016, numbers: 0.014, row: 0.014, parlour: 0.02, pull: 0.012, tiny: 0.014 };
/** F7, "So I'll whisper that the house is on fire": its close start on his face (to "house") stands in the spot's
 *  beam with the burning screen behind him; r3's one haze for the whole pull back (0.35, set for the wide) and the
 *  flames' full bloom veiled his face milky. The close keys keep this haze and glow; the pull back thickens to the
 *  wide's (`wide`) by "fire", as the smoke comes between the lens and him. */
/** (r3c) bloom and halation (× the section's GRADE) in the final's shots that hold his face in front of the burning
 *  stage: F2 (the knob) and F6c (the parlour's rack to his smile). At the full glow the flames filling the frame
 *  behind him spread a milky orange veil over his face and suit (the same fault as F7's close start, F7_PULL) */
/**
 * (sweep 10, round 4: the critic's AAA 1, "a white veil sits over the whole frame") THE CROONER LIT, NOT FOGGED. In the
 * final's shots that hold him in front of the burning stage the veil was the lens's wide bloom and halation: every flame
 * in the frame spread over the whole picture, so his black jacket went grey-brown, his face flat and the megaphone white.
 * (Probed one at a time: with bloom and halation off the veil is gone; the smoke, the follow-spot and footlights, the
 * screen's tone and the fire's room lights each leave it.) Those shots (F0, F2, F6a's second half, F6c, F7's close start)
 * now take `glow` of the section's bloom and halation (it was 0.3; 0.2 at F7's start) and, in its place, the film's
 * tight halation (`halo`, `haloRadius`: a warm edge that hugs the flame cores, the spot on his shirt and the brass; the
 * shared look's recipe for film stock is 0.4, and at 0.4 his boater in the spot wore a peach aura), which final.ts fades out as a shot's glow rises to `until` (the pull back, F7,
 * and the wides keep their full bloom; the showcards, at 0.25, are untouched).
 * `?alveil=0` (or `--q '&alveil=0'`) = the film before.
 */
export const AL_LIT = typeof location === 'undefined' || !/[?&]alveil=0(&|$)/.test(location.search);
export const LIT = { glow: 0.05, halo: 0.25, haloRadius: 0.6, until: 0.2 };
export const FACE_GLOW = AL_LIT ? LIT.glow : 0.3;
export const F7_PULL = { close: { haze: 0.08, glow: AL_LIT ? LIT.glow : 0.2, ap: 0.012 }, wide: { haze: 0.35, glow: 1 } };
/** the easel's showcards are exposed this much under the rest (the cream board in firelight otherwise blooms) */
export const CARD_EXPOSURE = 0.92;
/** …and their bloom and halation (× the section's GRADE): the flames behind would veil the ink */
export const CARD_GLOW = 0.25;
/** leads: a cut lands this long before the word it serves */
/** O3 exit (9:16): the frame's width (m) at the icebox: the pasted BANNED WORLDWIDE notice whole beside the wink and
 *  the boater tip (3.0 cut the notice's left side) */
const O3_WIDTH_P = 3.7;
export const CUT = { quartet: 0.12, knob: 0.1, easel: 0.15, row: 0.15, pull: 0.15, tiny: 0.12, wide: 0.1 };
/** F4 -> F5 is ONE camera: F5 starts exactly where F4 rests (no cut) and pushes in to the numbers card over
 *  F5_PUSH s as the card flips. Round 3 (review-c 184.93): F5 cut to the same A TEENY CHANCE card ~1.3x closer from
 *  nearly the same angle half a second before it flipped, a punch-in that read as a skipped frame */
export const F5_PUSH = 1.4;
/** F6a: the cut from the first pair of gauges (lead, ship) to the second (dose, radio) comes this long before "be" */
export const ROW_CUT_LEAD = 0.04;
/**
 * (sweep 10, round 8: critic 8's defect 1) F6a IN 16:9, THE GAUGES ALONE. The second pair (dose, radio) stands in front
 * of the crooner, and the 16:9 frame, fitted to the two gauges, cut him off at the neck while he sang: a megaphone, a
 * jacket and, under the gauges, two shoes. A 16:9 frame that holds his hat makes the gauges a third of their size (9:16
 * has the height and keeps him). So in 16:9 he is not drawn in that shot (`alone`), and both pairs sit a little
 * smaller (`fill` of the frame's width, was 0.94) and higher (`drop` m: the camera and its target come down), so the
 * read-along lies on the boards under the two cases and not across their feet. 9:16 is untouched.
 * `?alrow=0` (or `--q '&alrow=0'`) = the film before.
 */
export const AL_ROW = typeof location === 'undefined' || !/[?&]alrow=0(&|$)/.test(location.search);
export const ROW_FRAME = { fill: 0.86, drop: 0.11, alone: true };
/**
 * (sweep 10, round 9: critic 9's defect 2) F6a's SECOND PAIR IN 9:16, THE GAUGES ALONE TOO. The tall frame, fitted to
 * dose and radio, held him at its right edge behind the radio, cut down the middle and drifting further out as the
 * shot pushed in: half a man singing "I don't wanna be alarmin'". A frame that holds him whole pushes the dose gauge
 * off the left edge. So 9:16 does what 16:9 does (`alone`): he is not drawn in that shot, the two gauges settle over
 * the fire, and he is back in the next (the megaphone shot). The frame itself does not move.
 * `?alrowp=0` (or `--q '&alrowp=0'`) = the 9:16 shot before, with him at the edge.
 */
export const AL_ROWP = typeof location === 'undefined' || !/[?&]alrowp=0(&|$)/.test(location.search);
export const ROW_TALL = { alone: true };
/**
 * (sweep 10, round 10: critic 10's row 2) F6c IN 9:16 ("Wouldn't wanna sound absurd", the megaphone shot, 192.13-195.67)
 * WITHOUT THE TODAY GAUGE. The tall frame, tilted up to his face, kept only the top of the footlights' today gauge in
 * the frame's foot, a dark case and half a dial cut by the edge under the read-along. Fitting it whole would make him
 * and his barometer small; so in 9:16 that shot does not draw it (`today: false`): him, the barometer that slams FIRE!
 * and the fire. It is back on the cut to the pull back (F7). 16:9 is untouched. `?altodayp=0` (or `--q '&altodayp=0'`)
 * = the 9:16 shot before, the gauge's top at the foot.
 */
export const AL_TODAYP = typeof location === 'undefined' || !/[?&]altodayp=0(&|$)/.test(location.search);
export const PARLOUR_TALL = { today: false };
/** the glide across the curtain's ads: arrive at each on a downbeat of the band's button (order and times) */
/** O5: the end card's framing starts this much wider (fraction of the distance) and eases in as the playbill pastes */
export const END_PULL = 0.06;
export const GLIDE = {
  order: ['ethyl', 'steamer', 'doily', 'news', 'kettle'] as const,
  /** arrivals: seconds after "that!" ends (the button's downbeats: ≈219.50, 221.33, 223.15, 224.98, 226.80) */
  arrive: [1.72, 3.55, 5.37, 7.2, 9.02],
  /** each move between ads takes this long (s) */
  move: 0.75,
  /** each cut (his exit → the first ad, ad → ad) comes this long before its downbeat (s) */
  cutLead: 0.04,
  /** the slow push while an ad is read (fraction of the way in), and how long the last ad holds before the end card */
  push: 0.04,
  lastHold: 0.6,
  /** how much of the frame's width an ad fills (16:9) / (9:16) */
  fill: 0.86,
  fillP: 0.92,
  /** how much higher than the doily the camera stands (m), to see it over the row of gauges */
  doilyLift: 1.25,
  /** the steamer sits above the annunciator easel: look a little down at it so the easel stays below the frame */
  steamerLift: 0.7,
};

export function shotsFor(st: EStage, P: boolean): Shot[] {
  const T: ETimes = st.T;
  const aspect = P ? 9 / 16 : 16 / 9;
  const C = V(...CROONER.pos);
  const head = C.clone().add(V(0, 1.82, 0.02));
  const chest = C.clone().add(V(0, 1.32, 0.05));
  // the row (world x of each gauge's centre; the gauges' centres at stand + height/2)
  const rowY = Y0 + ROW.stand + ROW.height / 2;
  st.root.updateMatrixWorld(true);
  const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  const gx = (f: keyof typeof st.row.x) => wp(st.row.gauges[f].group).x;
  const xLead = gx('lead'), xShip = gx('ship'), xDose = gx('dose'), xRadio = gx('radio'), xToday = gx('today');
  const par = wp(st.parlour.group);
  const xPar = par.x;
  const rowZ = ROW.z + 0.08;
  // the easel's card (at rest) and its facing
  const card = st.easel.cardCentre(0, new THREE.Vector3());
  const yawE = st.easel.group.rotation.y;
  const nE = V(Math.sin(yawE), 0, Math.cos(yawE));
  const sideE = V(Math.cos(yawE), 0, -Math.sin(yawE));
  // the box
  const box = st.quartetPos.clone().add(V(0, 1.55, 0));
  const shots: Shot[] = [];
  const S = (s: Shot) => shots.push(s);

  // ---------------- FINAL
  // F0 the follow-spot snaps on: him on the apron before the burned screen, the tabs and proscenium ablaze; a slow push
  {
    const t0 = T.finalStart - 0.3, t1 = T.no1 - CUT.quartet;
    // low, from the front stalls: the burned screen's hole frames his head like a halo, the fire beyond it
    const a = P ? { pos: V(0.75, 2.05, 4.6), tgt: V(0.8, 3.2, -1.0), fov: 44 } : { pos: V(0.62, 2.04, 5.1), tgt: V(0.78, 2.95, -1.0), fov: 31 };
    const b = P ? { pos: V(0.78, 2.15, 3.6), tgt: V(0.8, 3.15, -1.0), fov: 43 } : { pos: V(0.7, 2.12, 4.0), tgt: V(0.78, 2.98, -1.0), fov: 30 };
    S({ id: 'F0 spot', from: T.finalStart - 0.3, ap: LENS.spot, haze: F0_LOOK.haze, glow: F0_LOOK.glow(), keys: [{ t: t0, ...a, focus: head }, { t: t1, ...b, focus: head }] });
  }
  // F1 "(no, no)": the quartet pops up in the box
  {
    // (sweep 8) tighter on the men: at fov 24 they were four small figures under a big blank wall
    const tgt = box.clone().add(V(-0.2, P ? 0.25 : 0.1, 0));
    const pos = P ? V(7.6, 4.3, 7.4) : V(6.4, 4.2, 7.6);
    const fovF1 = P ? 27 : 15.5;
    S({ id: 'F1 box', from: T.no1 - CUT.quartet, ap: LENS.box, keys: [{ t: T.no1 - CUT.quartet, pos, tgt, fov: fovF1 }, { t: T.wouldnt1, pos: pos.clone().lerp(tgt, 0.06), tgt, fov: fovF1 }] });
  }
  // F2 "Wouldn't wanna make a scene": low by the footlights; his hand to the parlour gauge's ALARM knob; TEENY on "scene"
  {
    const g = par.clone().add(V(0, -0.17, 0.08));
    const tgt = g.clone().lerp(head, 0.45);
    const pos = P ? tgt.clone().add(V(0.75, 0.15, 1.9)) : tgt.clone().add(V(1.05, 0.12, 1.75));
    // (r2: r1's aperture 0.045 focused on the dial left his face a ghost in the haze; now his face, his hand and the
    // dial all read)
    const fp = g.clone().lerp(head, F2_KNOB.focus);
    S({ id: 'F2 knob', from: T.wouldnt1 - CUT.knob, ap: F2_KNOB.ap, haze: F2_KNOB.haze, glow: FACE_GLOW, keys: [{ t: T.wouldnt1 - CUT.knob, pos, tgt, fov: P ? 46 : 32, focus: fp }, { t: T.no2, pos: pos.clone().lerp(tgt, 0.1), tgt, fov: P ? 46 : 32, focus: fp }] });
  }
  // F3 "(no, no)": the quartet again, from below the box
  {
    const tgt = box.clone().add(V(-0.2, -0.1, 0));
    const pos = P ? V(8.0, 4.5, 6.4) : V(7.9, 4.55, 6.5);
    S({ id: 'F3 box low', from: T.no2 - CUT.quartet, ap: LENS.boxLow, keys: [{ t: T.no2 - CUT.quartet, pos, tgt, fov: P ? 42 : 30 }, { t: T.just, pos: pos.clone().lerp(tgt, 0.05), tgt, fov: P ? 42 : 30 }] });
  }
  // F4 "Just a teeny chance...": the easel flips to A TEENY CHANCE; the burning stage beyond it
  let f4End!: { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
  {
    const fov = P ? 50 : 30;
    const d = P ? distForW(0.84 / 0.62, fov, aspect) : distFor(1.08 / 0.58, fov);
    const tgt = P ? card.clone().add(V(0, -0.12, 0)) : card.clone().addScaledVector(sideE, 0.55).add(V(0, -0.06, 0));
    const pos = card.clone().addScaledVector(nE, d).addScaledVector(sideE, P ? 0.1 : 0.35).add(V(0, 0.08, 0));
    S({ id: 'F4 easel teeny', exposure: CARD_EXPOSURE, glow: CARD_GLOW, from: T.just - CUT.easel, ap: LENS.easel, keys: [{ t: T.just - CUT.easel, pos, tgt, fov, focus: card }, { t: T.say - CUT.easel, pos: pos.clone().lerp(card, 0.08), tgt, fov, focus: card }] });
    f4End = { pos: pos.clone().lerp(card, 0.08), tgt: tgt.clone(), fov };
  }
  // F5 "Say ten percent...": the numbers card, close and held still so every speaker can be read
  {
    const fov = P ? 50 : 30;
    const d = P ? distForW(0.84 / 0.9, fov, aspect) : distFor(1.08 / 0.74, fov);
    const tgt = card.clone().add(V(0, P ? -0.18 : -0.17, 0));
    const pos = card.clone().addScaledVector(nE, d).add(V(0, -0.05, 0));
    // (no cut: it opens on F4's resting frame and pushes in, F5_PUSH)
    const t5 = T.say - CUT.easel;
    S({ id: 'F5 easel numbers', exposure: CARD_EXPOSURE, glow: CARD_GLOW, from: t5, ap: LENS.numbers, keys: [{ t: t5, pos: f4End.pos, tgt: f4End.tgt, fov: f4End.fov, ap: LENS.easel, focus: card }, { t: t5 + F5_PUSH, pos, tgt, fov, focus: card }, { t: T.i2, pos: pos.clone().lerp(card, 0.03), tgt, fov, focus: card }] });
  }
  // F6a "I don't wanna be alarmin'": the row settles, gauge by gauge: hold on lead + ship, slide to dose + radio
  {
    const fov = P ? 44 : 30;
    const pair = (xa: number, xb: number) => {
      const w = Math.abs(xb - xa) + 0.75;
      const wide = !P && AL_ROW;
      const d = distForW(w, fov, aspect, P ? 0.98 : wide ? ROW_FRAME.fill : 0.94);
      const tgt = V((xa + xb) / 2, rowY + 0.02 - (wide ? ROW_FRAME.drop : 0), rowZ);
      return { pos: tgt.clone().add(V(0, 0.08, d)), tgt };
    };
    const A = pair(xLead, xShip), B = pair(xDose, xRadio);
    // (r2: r1 whipped from the first pair to the second in 0.45 s, up to 207 px a frame; now a cut on "be", just
    // before the dose gauge settles, and each pair holds with a slow push)
    const tA = T.i2 - CUT.row, tB = T.be2 - ROW_CUT_LEAD;
    S({ id: 'F6a row', from: tA, ap: LENS.row, keys: [{ t: tA, ...A, fov }, { t: tB, pos: A.pos.clone().lerp(A.tgt, 0.025), tgt: A.tgt, fov }] });
    // (sweep 9) at FACE_GLOW: behind dose and radio in 9:16 his face bloomed into a white egg against the flames
    S({ id: 'F6a row 2', from: tB, ap: LENS.row, glow: FACE_GLOW, keys: [{ t: tB, ...B, fov }, { t: T.no3, pos: B.pos.clone().lerp(B.tgt, 0.03), tgt: B.tgt, fov }] });
  }
  // F6b "(no, no)": the quartet, wide, the burning proscenium's edge beside them
  {
    const pos = P ? V(7.0, 4.2, 7.4) : V(5.4, 3.5, 8.4);
    const tgt = P ? V(10.6, 5.5, 2.0) : box.clone().add(V(-0.9, -0.2, -0.3));
    S({ id: 'F6b box wide', from: T.no3 - CUT.quartet, ap: LENS.box, haze: 0.4, keys: [{ t: T.no3 - CUT.quartet, pos, tgt, fov: P ? 52 : 36 }, { t: T.wouldnt2, pos: pos.clone().lerp(tgt, 0.04), tgt, fov: P ? 52 : 36 }] });
  }
  // F6c "Wouldn't wanna sound absurd": today and the parlour, him behind; the parlour's red slams FIRE! on "absurd";
  // then focus pulls back to his smile
  {
    const fov = P ? 44 : 32;
    const g = par.clone().add(V(0, 0.02, 0.05));
    const mid = V((xToday + xPar) / 2, (rowY + g.y) / 2 + 0.1, (rowZ + g.z) / 2);
    const w = Math.abs(xPar - xToday) + 0.9;
    const d = P ? distForW(w, fov, aspect, 0.98) : distForW(w, fov, aspect, 0.62);
    const pos = mid.clone().add(P ? V(0.1, 0.55, d * 0.8) : V(0.25, 0.05, d));
    const tgt = mid.clone().lerp(head, P ? 0.45 : 0.3);
    S({
      id: 'F6c parlour',
      from: T.wouldnt2 - CUT.row,
      ap: LENS.parlour,
      glow: FACE_GLOW,
      keys: [
        { t: T.wouldnt2 - CUT.row, pos, tgt, fov, focus: g },
        { t: T.absurd + 0.6, pos: pos.clone().lerp(tgt, 0.06), tgt, fov, focus: g },
        { t: T.absurd + 1.2, pos: pos.clone().lerp(tgt, 0.09), tgt, fov, focus: head },
        { t: T.so, pos: pos.clone().lerp(tgt, 0.12), tgt, fov, focus: head },
      ],
    });
  }
  // F7 "So I'll whisper that the house is on fire": the long pull back, from his face (the megaphone the wrong way
  // round on "whisper") up the aisle to the back of the house, the whole room burning around a tiny, smiling man
  {
    const t0 = T.so - CUT.pull;
    const k: CamKey[] = P
      ? [
          { t: t0, pos: head.clone().add(V(0.05, 0.06, 2.0)), tgt: head.clone().add(V(0, -0.12, 0)), fov: 40 },
          { t: T.house, pos: V(0.6, 3.3, 5.6), tgt: head.clone().add(V(0, -0.4, 0)), fov: 46, flow: true },
          { t: T.fire, pos: V(0.3, 5.0, 13.5), tgt: V(0.4, 4.4, -1.2), fov: 58, flow: true },
          { t: T.in - 0.4, pos: V(0.0, 8.4, 22.6), tgt: V(0.1, 5.4, -1.5), fov: 66 },
        ]
      : [
          { t: t0, pos: head.clone().add(V(0.05, 0.05, 1.7)), tgt: head.clone().add(V(0, -0.08, 0)), fov: 30 },
          { t: T.house, pos: V(0.6, 3.25, 4.8), tgt: head.clone().add(V(0, -0.3, 0)), fov: 34, flow: true },
          { t: T.fire, pos: V(0.3, 4.9, 12.5), tgt: V(0.4, 3.9, -1.2), fov: 44, flow: true },
          { t: T.in - 0.4, pos: V(0.0, 8.5, 22.4), tgt: V(0.1, 4.7, -1.5), fov: 50 },
        ];
    k[0].focus = head;
    k[1].focus = head;
    Object.assign(k[0], F7_PULL.close);
    Object.assign(k[1], F7_PULL.close);
    // (r3: no handheld shake on the pull back: r2 wobbled it 4 mm; the crane is one smooth, motivated move)
    S({ id: 'F7 pull back', from: t0, ap: LENS.pull, keys: k, haze: F7_PULL.wide.haze, glow: F7_PULL.wide.glow });
  }
  // F8a "In the calmest...": the easel flips to the tiny card; push in until the tiniest type can be read
  {
    const fov = P ? 50 : 30;
    const d0 = P ? distForW(0.84 / 0.75, fov, aspect) : distFor(1.08 / 0.62, fov);
    const d1 = P ? distForW(0.84 / 1.5, fov, aspect) : distFor(1.08 / 1.25, fov);
    const tgt = card.clone().add(V(0, -0.02, 0));
    S({
      id: 'F8a tiny card',
      exposure: CARD_EXPOSURE, glow: CARD_GLOW,
      from: T.in - CUT.tiny,
      ap: 0.03,
      keys: [
        { t: T.in - CUT.tiny, pos: card.clone().addScaledVector(nE, d0), tgt, fov, focus: card },
        { t: T.little - 0.4, pos: card.clone().addScaledVector(nE, d1), tgt, fov, focus: card },
        { t: T.little, pos: card.clone().addScaledVector(nE, d1 * 0.97), tgt, fov, focus: card },
      ],
    });
  }
  // F8b "...little words": the widest frame, from the back of the house; he bows on "words"; embers past the lens
  {
    const a = P ? { pos: V(0.0, 9.0, 23.4), tgt: V(0.2, 5.6, -1.5), fov: 70 } : { pos: V(0.0, 9.1, 23.6), tgt: V(0.2, 4.9, -1.5), fov: 52 };
    const b = P ? { pos: V(0.0, 8.8, 22.6), tgt: V(0.2, 5.5, -1.5), fov: 69 } : { pos: V(0.0, 8.9, 22.8), tgt: V(0.2, 4.85, -1.5), fov: 51 };
    // (r3: the drift lands on b at the outro's start, where O0 takes over from b; r2 landed it at "Oh," + 0.6, so the
    // outro's first frame jumped ahead to b: the probe's one-frame POP at 207.53 in 9:16)
    S({ id: 'F8b widest', from: T.little - CUT.wide, ap: 0.02, haze: 0.6, keys: [{ t: T.little - CUT.wide, ...a }, { t: T.outroStart, ...b }] });
  }

  // ---------------- OUTRO
  // O0 "Oh, and Midgley?": from the widest frame the fire curtain drops over the burning stage; push in toward him.
  // (r3) The push runs from the outro's start (r2 held the wide to "Oh," + 1.0 and pushed 13 m in 0.9 s: 53 px a frame
  // in 9:16, 32 in 16:9, still moving at the cut)
  {
    const t1 = T.freon - 0.25;
    const end = P ? { pos: V(0.4, 2.7, 8.4), tgt: V(0.3, 4.6, -1.2), fov: 62 } : { pos: V(0.4, 2.85, 9.2), tgt: V(0.3, 4.35, -1.2), fov: 42 };
    const st0 = shots[shots.length - 1].keys[1];
    S({ id: 'O0 curtain drop', from: T.outroStart, ap: 0.025, haze: 0.4, keys: [{ t: T.outroStart, pos: st0.pos.clone(), tgt: st0.tgt.clone(), fov: st0.fov }, { t: t1, ...end }] });
  }
  // O1 "He invented Freon, too! / ...a hole in the ozone": the cartouche lit by its own spot, him beneath; in on "hole"
  {
    const ct = CURTAIN.cartouche;
    const cc = rectCentre(ct);
    const fov = P ? 56 : 40;
    const fullH = P ? 0 : 7.0;
    const dFull = P ? distForW(ct.w * 1.25, fov, aspect) : distFor(fullH, fov);
    const tgtFull = cc.clone().add(V(0.25, -0.75, 0));
    // the globe and the icebox (the cartouche's lower half)
    const low = curtainPt(ct.x + ct.w * 0.5, ct.y + ct.h * 0.66);
    const dLow = P ? distForW(ct.w * 1.0, fov, aspect) : distFor(ct.h * 0.62, fov);
    S({
      id: 'O1 freon',
      from: T.freon - 0.25,
      ap: 0.02,
      keys: [
        { t: T.freon - 0.25, pos: tgtFull.clone().add(V(0, -0.9, dFull)), tgt: tgtFull, fov },
        { t: T.hole - 0.5, pos: tgtFull.clone().add(V(0, -0.8, dFull * 0.94)), tgt: tgtFull, fov },
        { t: T.hole + 0.5, pos: low.clone().add(V(0, -0.2, dLow)), tgt: low, fov },
        { t: T.took - 0.2, pos: low.clone().add(V(0, -0.18, dLow * 0.97)), tgt: low, fov },
      ],
    });
  }
  // O2 "Took the whole world banning it...": the notice pastes over the icebox; the hole starts to close; the snipe
  {
    const ct = CURTAIN.cartouche;
    const c2 = curtainPt(ct.x + ct.w * 0.48, ct.y + ct.h * 0.71);
    const fov = P ? 56 : 34;
    const d = P ? distForW(ct.w * 0.98, fov, aspect) : distFor(ct.h * 0.6, fov);
    // (r2: r1 cut here between two near-identical framings, a 133 px jump; now the same shot eases on from O1's
    // last framing to the notice)
    const o1 = shots[shots.length - 1].keys;
    const e1 = o1[o1.length - 1];
    S({ id: 'O2 ban', from: T.took - 0.2, ap: 0.02, keys: [{ t: T.took - 0.2, pos: e1.pos.clone(), tgt: e1.tgt.clone(), fov: e1.fov }, { t: T.banning + 0.2, pos: c2.clone().add(V(0.1, -0.4, d * 1.02)), tgt: c2, fov }, { t: T.imagine - 0.3, pos: c2.clone().add(V(0.1, -0.4, d)), tgt: c2, fov }] });
  }
  // O3 "Imagine that!": the icebox winks; he tips his boater and walks off
  {
    // the icebox (its face) and him below it: the wink and the boater tip in one frame
    const ct = CURTAIN.cartouche;
    const ice = curtainPt(ct.x + ct.w * 0.31, ct.y + ct.h * 0.55);
    const fov = P ? 52 : 36;
    const tgt = V((ice.x + CROONER.pos[0]) / 2, (ice.y + head.y) / 2 - 0.25, CURTAIN_Z + 0.4);
    // 9:16: wide enough for the pasted notice (at 3.0 m its left side was cut: "ANNED WORLDWIDE", "MONTREA", 216.5-219)
    const d = P ? distForW(O3_WIDTH_P, fov, aspect) : distFor(3.9, fov);
    S({ id: 'O3 exit', from: T.imagine - 0.3, ap: 0.025, keys: [{ t: T.imagine - 0.3, pos: tgt.clone().add(V(0, -0.8, d)), tgt, fov }, { t: T.thatEnd + 1.2, pos: tgt.clone().add(V(0.15, -0.8, d * 0.98)), tgt, fov }] });
  }
  // O4 the band's button: a glide across the curtain's other ads, arriving on each downbeat, holding while it's read
  {
    const fov = P ? 56 : 30;
    const frameOf = (id: (typeof GLIDE.order)[number]) => {
      const r = CURTAIN.ads[id];
      const c = rectCentre(r);
      const d = P ? Math.max(distForW(r.w, fov, aspect, GLIDE.fillP), distFor(r.h, fov, 0.9)) : Math.max(distForW(r.w, fov, aspect, GLIDE.fill), distFor(r.h, fov, 0.8));
      // the doily sits on the bottom rail behind the row of gauges: look down at it over their heads
      const lift = id === 'doily' ? GLIDE.doilyLift : id === 'steamer' ? GLIDE.steamerLift : -0.35;
      return { pos: c.clone().add(V(0, lift, d)), tgt: c.clone().add(V(0, -0.05, 0)) };
    };
    // (r2: r1 GLIDED between the ads in 0.75 s each, up to 100 px a frame: whip pans. Now each ad is its own shot,
    // cut on the button's downbeat, with a slow push while it's read)
    GLIDE.order.forEach((id, i) => {
      const f = frameOf(id);
      const ta = T.thatEnd + GLIDE.arrive[i] - GLIDE.cutLead;
      const next = GLIDE.arrive[i + 1];
      const tb = next ? T.thatEnd + next - GLIDE.cutLead : ta + GLIDE.lastHold;
      S({ id: `O4 ad ${id}`, from: ta, ap: 0.018, keys: [{ t: ta, ...f, fov }, { t: tb, pos: f.pos.clone().lerp(f.tgt, GLIDE.push), tgt: f.tgt, fov }] });
    });
  }
  // O5 the end card: back to the centre; the playbill unrolls on the button's last phrase and holds to the last frame
  {
    const fov = P ? 50 : 30;
    const ct = CURTAIN.cartouche;
    const ec = curtainPt(END.cx, END.cy);
    const d = P ? distForW(END.w, fov, aspect, 0.86) : distFor(END.h, fov, 0.84);
    // (r2: a cut to the curtain's centre after the last ad, then a slow push as the playbill pastes; r1 swung across
    // from the last ad in 0.8 s, up to 66 px a frame)
    const t0 = T.thatEnd + GLIDE.arrive[GLIDE.arrive.length - 1] - GLIDE.cutLead + GLIDE.lastHold;
    const at = END_PASTE.at(T);
    const endPos = ec.clone().add(V(0, -0.15, d));
    S({
      id: 'O5 end card',
      from: t0,
      ap: 0.012,
      keys: [
        { t: t0, pos: endPos.clone().lerp(ec, -END_PULL), tgt: ec, fov },
        { t: at + 0.6, pos: endPos, tgt: ec, fov },
        { t: T.end, pos: endPos, tgt: ec, fov },
      ],
    });
  }
  return shots;
}

/** the camera at sub-frame t of the output frame at frameT */
export function camAt(shots: Shot[], t: number, frameT: number) {
  let s = shots[0];
  for (const x of shots) if (frameT >= x.from) s = x;
  const ks = s.keys;
  const Z = { x: 0, y: 0, z: 0 };
  const dv = (k: CamKey) => (k.flow ? undefined : Z);
  const ds = (k: CamKey) => (k.flow ? undefined : 0);
  const pk: KeyV3[] = ks.map((k) => ({ t: k.t, p: k.pos, d: dv(k) }));
  const tk: KeyV3[] = ks.map((k) => ({ t: k.t, p: k.tgt, d: dv(k) }));
  const fk: Key[] = ks.map((k) => ({ t: k.t, v: k.fov, d: ds(k) }));
  const ak: Key[] = ks.map((k) => ({ t: k.t, v: k.ap ?? s.ap, d: ds(k) }));
  const pos = curveV3(t, pk);
  const tgt = curveV3(t, tk);
  // focus: blend between keys' focus points (or their targets)
  const fpk: KeyV3[] = ks.map((k) => ({ t: k.t, p: k.focus ?? k.tgt, d: dv(k) }));
  const fp = curveV3(t, fpk);
  if (s.shake) {
    const n = (k: number) => Math.sin(t * (1.3 + k) * 2.1 + k * 4.7) * 0.6 + Math.sin(t * (3.1 + k) * 1.7 + k) * 0.4;
    pos.x += n(0) * s.shake;
    pos.y += n(1) * s.shake;
  }
  // haze and glow: the shot's, or eased through its keys when any key sets its own
  const sh = s.haze ?? HAZE_CLOSE;
  const sg = s.glow ?? 1;
  const haze = ks.some((k) => k.haze !== undefined) ? curve(t, ks.map((k) => ({ t: k.t, v: k.haze ?? sh, d: 0 }))) : sh;
  const glow = ks.some((k) => k.glow !== undefined) ? curve(t, ks.map((k) => ({ t: k.t, v: k.glow ?? sg, d: 0 }))) : sg;
  return { id: s.id, pos, tgt, fov: curve(t, fk), ap: curve(t, ak), focus: pos.distanceTo(fp), fast: s.fast, haze, exposure: s.exposure ?? 1, glow };
}
