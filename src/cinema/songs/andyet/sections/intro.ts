import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { clamp01, easeInOutCubic, easeOutBack, hit, lerp, path, seg, shake, smooth, spring } from '../../../kit/anim.ts';
import {
  GODS,
  GOD_HEX,
  GT,
  SEAT_ANGLE,
  TRACK,
  attachGodTable,
  getGodTable,
  homePos,
  lerpCam,
  seatSurface,
  shoot,
  squarePos,
  squareTangent,
  type CamPose,
  type GodId,
  type GodTable,
  type MaskPose,
} from '../../../heroes/godtable.ts';
import { Piece } from '../../../heroes/pieces.ts';
import { CARDS_LIGHT, HAND_POSES, Hand, cardsReady, mixPose } from '../../../heroes/cards.ts';
import { INTRO, TABLE } from '../copy.ts';

/**
 * INTRO (0–35.60) · "The gods' table". The ape-god speaks over the organ.
 * Book: Ch. 1's opening parable (which the book flags as never having
 * happened): life on Earth as a game between gods, each sponsoring a
 * species; an obscure ape-god says "It's going to take me a few more moves,
 * but I think I've got this game in the bag", and there is "a confused
 * silence, as many gods looked over the gameboard trying to see what they had
 * missed".
 *
 * Shots (all hits keyed to the aligned words, by text; fallbacks in FB):
 *  1 spark   0–~2     black; one small candle catches (the ape-god's: his voice opens the film)
 *  2 crane   ~1.4–12  the camera pulls back and rises over the rim; the engraved planisphere
 *                     glows up from the centre; the table's candles catch round the ring
 *                     ("Imagine, just a fable, a game between gods."); slate A FABLE; on
 *                     "gods" the six masks light one by one, tagged; on "Every god backs a
 *                     creature" a pan from the table's centre across the seats: each god's piece
 *                     lands under its mask, tagged with its creature (TIGERS …)
 *  3a me     "Me?"    low beside the ape-god's seat: a small plain stool between towering
 *                     thrones, its one candle, the APES plate
 *  3b apes   "I backed the apes."  over the ape-god's shoulder: his gold-ringed hand sets a tiny
 *                     ape piece on the rim square 2,000,000 YEARS AGO (contact on "apes")
 *  4 move    "It's going to take me a few more moves."  the hand slides it one square along the
 *                     spiral (lands on "moves"); readout MOVE 1
 *  5 bag     "But I think I've got this game in the bag."  the index taps the table on "bag"; silence
 *  6 peer    21.5–31.6  the confused silence: the masks lean in one after another and peer;
 *                     the camera orbits low round the tiny piece, under their gaze; the board's
 *                     light rakes their faces
 *  7 rise    31.6–35.6  the camera rises to a top-down of the whole board, the ape piece small
 *                     at the rim (the outro mirrors this frame); title No. 02 · AND YET
 *
 * Words on screen: copy.ts INTRO (+ TABLE for the board). Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks, used only if a word is missing from the timing (the aligned take's own values) */
const FB = {
  imagine: 3.58,
  just: 5.48,
  fable: 5.9,
  game: 7.46,
  gods: 8.32,
  every: 10.58,
  creature: 11.62,
  me: 12.08,
  I: 13.66,
  apes: 14.26,
  its: 15.74,
  take: 16.08,
  moves: 17.24,
  but: 19.24,
  bag: 20.92,
  end: 35.6,
};
/** the ape-god's candle catches */
const SPARK_AT = 0.55;
/** the crane starts pulling back from the flame */
const CRANE_START = 1.5;
/** the board lights from the centre outward over [REVEAL_FROM, "fable" + REVEAL_AFTER_FABLE] */
const REVEAL_FROM = 1.9;
const REVEAL_AFTER_FABLE = 0.7;
/** the table candles catch round the ring from the ape's seat, from "just" to "game" */
const RING_LEAD = 0.15;
/** on "gods" the masks light in this order, this far apart */
const MASK_ORDER: GodId[] = ['tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox'];
const MASK_STEP = 0.16;
/** "Every god backs a creature": the pieces land at their seats from "Every" to "creature" */
const PIECE_DROP = 0.32;
/** "Every god backs a creature": from across the table the camera pans over the seats (look direction θ,
 *  radians, landscape / portrait), each mask framed above its piece; a piece lands as its seat comes in
 *  from the right, LAND_AHEAD before it centres (the two or three it never reaches land off frame) */
const PAN_FROM = { L: (283 / 180) * Math.PI, P: (257 / 180) * Math.PI };
const PAN_TO = { L: (180 / 180) * Math.PI, P: (154 / 180) * Math.PI };
const LAND_AHEAD = 0.26;
/** the pan camera: this far behind the table centre (opposite the seats it looks at), this high, looking at radius PAN_AIM */
const PAN_BACK = 2.7;
const PAN_Y = 1.4;
const PAN_AIM = 4.0;
const PAN_FOV = 62;
/** the pan's tilt (degrees; negative looks down) */
const PAN_TILT = -2.5;
/** "Me?": the camera on the line from the smallpox-god's throne through the ape-god's little chair, behind the
 *  chair, pushing from ME_D[0] to ME_D[1] (metres from the chair) and tilting from ME_TILT[0] to [1] (degrees) */
const ME_D = [3.8, 2.6] as const;
const ME_TILT = [1, -7] as const;
/** "Me?": how far left of the chair the camera looks (radians) */
const ME_YAW = 0.2;
/** "Me?": the camera height (start, end) */
const ME_Y = [0.85, 0.7] as const;
/** "Me?": the warm pool of light over the little chair (HDR power) */
const ME_POOL = 7.5;
/** the pan's shutter (fraction of a frame) */
const PAN_SHUTTER = 0.28;
/** cuts lead the word by */
const CUT_LEAD = 0.12;
/** the hand: enters this long before "I", lands the piece on "apes", lets go, regrips before "take", slides to "moves" */
const HAND_IN = 0.6;
const RELEASE = [0.18, 0.55] as const;
/** the hand hovers over the rim square, then sets the piece down over this long, landing on "apes" */
const APE_DROP = 0.38;
const REGRIP_LEAD = 0.32;
/** the tap: the finger lifts this long before "bag", the hand withdraws over [bag + a, bag + b] */
const TAP_LIFT = 0.32;
const WITHDRAW = [0.7, 2.2] as const;
/** the confused silence: masks lean in from LEAN_FROM (after "bag"), one every LEAN_STEP; all peer from PEER_AT */
const LEAN_FROM = 22.85;
const LEAN_STEP = 1.27;
const LEAN_ORDER: GodId[] = ['bacteria', 'whale', 'scorpion', 'redwood', 'tiger', 'smallpox'];
const PEER_AT = 30.5;
/** the orbit runs to RISE_AT, then the camera rises to the top-down by the section's end */
const ORBIT_FROM = 21.75;
const RISE_AT = 31.6;
/** where the drawn fingertips sit relative to the rig's fingertip joints (world): lowers the hand onto the piece */
const PINCH_ADJ = new THREE.Vector3(0, -0.06, 0);
/** sizes (the pieces hero is ~1 unit tall; the hand ~1.7 units long) */
const APE_S = 0.38;
const GOD_S = 0.5;
const HAND_S = 0.3;
/** title: from the last downbeat */
const TITLE_AT = 33.05;
/** the grade */
const GRADE = {
  exposure: 1.25,
  bloom: 0.42,
  halation: 0.3,
  vignette: 0.5,
  grain: 0.06,
  contrast: 1.08,
  lift: [0.002, 0.0025, 0.004] as [number, number, number],
};

// ---------------------------------------------------------------- word times
const norm = (s: string) => s.toLowerCase().replace(/[^a-z']/g, '');
type T = typeof FB;
function timesFor(ctx: SectionCtx): T {
  const lines = ctx.clock.linesIn('intro');
  const line = (start: string) => lines.find((l) => norm(l.words[0]?.text ?? '') === start);
  const w = (l: ReturnType<typeof line>, word: string, fb: number, nth = 0) => {
    let k = 0;
    for (const x of l?.words ?? []) if (norm(x.text) === word && k++ === nth) return x.t0;
    return fb;
  };
  const l1 = line('imagine');
  const l2 = line('every');
  const l3 = line("it's");
  const l4 = line('but');
  return {
    imagine: w(l1, 'imagine', FB.imagine),
    just: w(l1, 'just', FB.just),
    fable: w(l1, 'fable', FB.fable),
    game: w(l1, 'game', FB.game),
    gods: w(l1, 'gods', FB.gods),
    every: w(l2, 'every', FB.every),
    creature: w(l2, 'creature', FB.creature),
    me: w(l2, 'me', FB.me),
    I: w(l2, 'i', FB.I),
    apes: w(l2, 'apes', FB.apes),
    its: w(l3, "it's", FB.its),
    take: w(l3, 'take', FB.take),
    moves: w(l3, 'moves', FB.moves),
    but: w(l4, 'but', FB.but),
    bag: w(l4, 'bag', FB.bag),
    end: ctx.clock.range('intro')[1] ?? FB.end,
  };
}

// ---------------------------------------------------------------- state (built once)
let gt: GodTable | null = null;
let TT: T | null = null;
let ape: Piece | null = null;
const gods = new Map<GodId, Piece>();
let hand: Hand | null = null;
/** the pinch point and the tapping fingertip, in hand-local units */
const PINCH = new THREE.Vector3();
const TAPTIP = new THREE.Vector3();

type Shot = 'crane' | 'creatures' | 'me' | 'apes' | 'bag' | 'peer' | 'rise';
function shotAt(T: T, t: number): Shot {
  if (t < T.every - CUT_LEAD) return 'crane';
  if (t < T.me - CUT_LEAD) return 'creatures';
  if (t < T.I - 0.3) return 'me';
  if (t < T.but - 0.2) return 'apes';
  if (t < ORBIT_FROM) return 'bag';
  if (t < RISE_AT) return 'peer';
  return 'rise';
}

// ---------------------------------------------------------------- the hand and the ape piece
/** where the ape piece is (fractional square, or null while it rides in the hand) and the hand's state */
function apeTrack(T: T, t: number) {
  // the piece rides in the hand until it lands on "apes"
  if (t < T.apes) return { onBoard: false, sq: 0 };
  const slide = easeInOutCubic(seg(t, T.take, T.moves));
  return { onBoard: true, sq: slide };
}

/** the hand pose: world pinch point, approach direction, pose mix, visibility */
function handAt(T: T, t: number, P: boolean) {
  const start = TRACK[0].p.clone().setY(GT.tileY);
  const head = APE_S * 0.62;
  const seat = seatSurface('ape').pos.clone().add(new THREE.Vector3(0.75, 1.2, 0.35));
  const vis = smooth(seg(t, T.I - HAND_IN - 0.2, T.I - HAND_IN + 0.15)) * (1 - smooth(seg(t, T.bag + WITHDRAW[0] + 0.8, T.bag + WITHDRAW[1])));
  let pinch = new THREE.Vector3();
  let pose = HAND_POSES.pinch as typeof HAND_POSES.rest;
  let lift = 0;
  if (t < T.apes) {
    // carry the piece in from the seat side (high, from off frame), hover over the rim square, set it down on "apes"
    const from = seat.clone().add(new THREE.Vector3(0.35, 0.75, -0.1));
    const hover = start.clone().add(new THREE.Vector3(0.1, head + 0.3, 0.12));
    const land = start.clone().add(new THREE.Vector3(0, head, 0));
    const tHover = T.apes - APE_DROP;
    if (t < tHover) {
      const mid = from.clone().lerp(hover, 0.55).add(new THREE.Vector3(0, 0.12, 0));
      pinch = path([from, mid, hover], easeInOutCubic(seg(t, T.I - HAND_IN, tHover)));
    } else {
      const k = seg(t, tHover, T.apes);
      pinch = hover.clone().lerp(land, k * k * (3 - 2 * k));
    }
  } else if (t < T.its) {
    // let go, lift a little, wait, come back to pinch it again
    const rel = smooth(seg(t, T.apes + RELEASE[0], T.apes + RELEASE[1]));
    const back = smooth(seg(t, T.its - REGRIP_LEAD - 0.4, T.its - REGRIP_LEAD));
    lift = 0.1 * rel * (1 - back);
    pinch = start.clone().add(new THREE.Vector3(0, head + lift, 0.06 * rel * (1 - back)));
    pose = mixPose(HAND_POSES.pinch, HAND_POSES.rest, rel * (1 - back)) as typeof pose;
  } else if (t < T.but) {
    // slide it one square, land on "moves", let go
    const a = apeTrack(T, t);
    const p = squarePos(a.sq);
    const rel = smooth(seg(t, T.moves + 0.15, T.moves + 0.6));
    pinch = p.add(new THREE.Vector3(0, head + 0.1 * rel, 0)).addScaledVector(squareTangent(a.sq), -0.05 * rel);
    pose = mixPose(HAND_POSES.pinch, HAND_POSES.rest, rel) as typeof pose;
  } else {
    // "...in the bag": the finger lifts and taps the table beside the piece, then the hand withdraws
    const p = squarePos(1);
    // on the next square (where it will go next), so the hand never hides the piece
    const tapAt = squarePos(2).addScaledVector(TRACK[2].out, 0.04).setY(GT.tileY);
    const up = smooth(seg(t, T.bag - TAP_LIFT - 0.25, T.bag - TAP_LIFT));
    const down = seg(t, T.bag - 0.12, T.bag);
    const reb = t > T.bag ? 0.035 * Math.exp(-(t - T.bag) / 0.08) * Math.sin((t - T.bag) * 40) : 0;
    const hgt = t < T.bag ? lerp(0.1, 0.14, up) * (1 - down * down) : Math.max(0, reb);
    pinch = tapAt.clone().add(new THREE.Vector3(0, hgt, 0));
    const out = smooth(seg(t, T.bag + WITHDRAW[0], T.bag + WITHDRAW[1]));
    pinch.add(new THREE.Vector3(0.15, 0.35, 0.9).multiplyScalar(out));
    pose = mixPose(HAND_POSES.rest, HAND_POSES.tap, smooth(seg(t, T.but, T.but + 0.4)) * (1 - out)) as typeof pose;
    return { pinch, pose, vis, tap: true };
  }
  return { pinch, pose, vis, tap: false };
}

/** orient the hand so its pinch point (or tapping fingertip) lands on `target`, reaching from the ape's seat */
function placeHand(h: Hand, target: THREE.Vector3, tap: boolean) {
  const seat = seatSurface('ape').pos;
  const F = target.clone().sub(seat.clone().add(new THREE.Vector3(0.75, 0.9, 0.2))).normalize();
  F.y = Math.min(F.y, -0.45);
  F.normalize();
  const U = new THREE.Vector3(0, 1, 0).addScaledVector(F, -F.y).normalize();
  const X = new THREE.Vector3().crossVectors(U, F).normalize();
  const m = new THREE.Matrix4().makeBasis(X, U, F);
  h.group.quaternion.setFromRotationMatrix(m);
  h.group.scale.setScalar(HAND_S);
  const local = (tap ? TAPTIP : PINCH).clone().multiplyScalar(HAND_S).applyQuaternion(h.group.quaternion);
  h.group.position.copy(target).sub(local).add(PINCH_ADJ);
}

// ---------------------------------------------------------------- the masks and the table
function maskPoses(T: T, t: number): Partial<Record<GodId, MaskPose>> {
  const out: Partial<Record<GodId, MaskPose>> = {};
  for (const g of GODS) {
    const k = MASK_ORDER.indexOf(g);
    const on = T.gods + k * MASK_STEP;
    // the light catches with a small flare overshoot, then settles
    const light = smooth(seg(t, on - 0.04, on + 0.22)) + 0.35 * hit(t, on, 0.25);
    const li = LEAN_ORDER.indexOf(g);
    const lean = easeInOutCubic(seg(t, LEAN_FROM + li * LEAN_STEP, LEAN_FROM + li * LEAN_STEP + 1.6));
    const peer = smooth(seg(t, PEER_AT + li * 0.12, PEER_AT + li * 0.12 + 1.4));
    // they relax a little at the very end (verse 1 takes over)
    const rel = smooth(seg(t, T.end - 1.0, T.end));
    // in the silence the board's light comes up under their faces
    const rake = 1 + 0.4 * smooth(seg(t, LEAN_FROM + li * LEAN_STEP, LEAN_FROM + li * LEAN_STEP + 1.6));
    out[g] = { light: light * rake, lean: lean * (1 - 0.3 * rel), peer: peer * (1 - 0.5 * rel), turnTo: squarePos(1), turn: 0.6 * lean };
  }
  return out;
}

function candleLevel(T: T, t: number) {
  return (c: { kind: string; pos: THREE.Vector3 }) => {
    if (c.kind !== 'table') return 1;
    // round the ring from the ape-god's seat (θ = 0) both ways
    const th = Math.abs(Math.atan2(c.pos.x, c.pos.z));
    const at = T.just - RING_LEAD + (th / Math.PI) * (T.game - T.just);
    return smooth(seg(t, at, at + 0.35)) + 0.25 * hit(t, at, 0.2);
  };
}

// ---------------------------------------------------------------- camera
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const pose = (pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture: number, focus?: number): CamPose => ({ pos, tgt, fov, aperture, focus: focus ?? pos.distanceTo(tgt) });

/** the high wide over the ape-god's seat: every mask in view (16:9), the board an ellipse below */
function wideHigh(P: boolean, u = 0): CamPose {
  return P
    ? pose(V(0.0, 6.0 - 0.3 * u, 11.6 - 0.6 * u), V(0, 1.4, -0.8), 56, 0.03)
    : pose(V(0.0, 5.0 - 0.2 * u, 11.2 - 0.45 * u), V(0, 1.45, -0.6), 46, 0.04);
}

/** the creatures pan's look direction θ at t */
function panAz(T: T, t: number, P: boolean) {
  const k = P ? 'P' : 'L';
  const u = easeInOutCubic(seg(t, T.every - CUT_LEAD, T.me - CUT_LEAD));
  return lerp(PAN_FROM[k], PAN_TO[k], u);
}
/** when god g's piece lands: as its seat comes in from the right of the pan, or off frame before "Me?" */
const landCache = new Map<string, number>();
function landAt(T: T, g: GodId, P: boolean) {
  const key = `${g}${P ? 'P' : 'L'}`;
  const hit0 = landCache.get(key);
  if (hit0 !== undefined) return hit0;
  const a = SEAT_ANGLE[g];
  const t0 = T.every - CUT_LEAD;
  const t1 = T.me - CUT_LEAD;
  let land = t1 - 0.12;
  if (panAz(T, t0, P) <= a + LAND_AHEAD) land = t0 + PIECE_DROP + 0.05;
  else
    for (let x = t0; x <= t1; x += 1 / 240)
      if (panAz(T, x, P) <= a + LAND_AHEAD) {
        land = Math.max(x, t0 + PIECE_DROP + 0.05);
        break;
      }
  landCache.set(key, land);
  return land;
}
/** "Me?": the camera behind the little chair, on the line from the smallpox throne through it */
function meCam(T: T, t: number) {
  const u = easeInOutCubic(seg(t, T.me - CUT_LEAD, T.I - 0.3));
  const chair = seatSurface('ape').pos;
  const throne = V(Math.sin(SEAT_ANGLE.smallpox) * GT.seatR, 0, Math.cos(SEAT_ANGLE.smallpox) * GT.seatR);
  const dir = V(chair.x - throne.x, 0, chair.z - throne.z).normalize();
  const d = lerp(ME_D[0], ME_D[1], u);
  const y = lerp(ME_Y[0], ME_Y[1], u);
  const pos = V(chair.x + dir.x * d, y, chair.z + dir.z * d);
  const tilt = (lerp(ME_TILT[0], ME_TILT[1], u) / 180) * Math.PI;
  // look a little left of the chair (toward the table), so the chair sits on the right third
  const look = Math.atan2(-dir.x, -dir.z) + ME_YAW;
  const tgt = pos.clone().add(V(Math.sin(look) * 5, 5 * Math.tan(tilt), Math.cos(look) * 5));
  return { pos, tgt, u };
}

function camera(T: T, t: number, P: boolean): CamPose {
  const sh = shotAt(T, t);
  const candle = V(Math.sin(-0.2) * 2.86, 0.16, Math.cos(-0.2) * 2.86);
  if (sh === 'crane') {
    // the flame macro, then a crane back and up over the rim (the board glowing up below), settling into the high wide
    const u = smooth(seg(t, CRANE_START, T.gods - 0.2));
    const pts = P
      ? [candle.clone().add(V(0.02, 0.0, 0.42)), V(-0.5, 0.45, 3.8), V(-0.25, 1.9, 5.9), V(-0.1, 3.9, 8.6), wideHigh(P).pos]
      : [candle.clone().add(V(0.03, 0.0, 0.34)), V(-0.5, 0.38, 3.5), V(-0.25, 1.55, 5.4), V(-0.1, 3.1, 7.6), wideHigh(P).pos];
    const tg = [candle.clone().add(V(0, 0.04, 0)), V(-0.35, 0.12, 1.9), V(-0.1, 0.1, 0.3), V(0, 0.8, -0.4), wideHigh(P).tgt];
    const pos = path(pts, u);
    const tgt = path(tg, u);
    const drift = new THREE.Vector3(Math.sin(t * 0.6) * 0.006, Math.sin(t * 0.8 + 1) * 0.004, 0);
    const fov = lerp(P ? 52 : 34, wideHigh(P).fov, smooth(u));
    // shallow on the flame, opening up as the room appears
    const ap = lerp(0.012, 0.035, smooth(seg(u, 0.0, 0.5)));
    const c = pose(pos.add(drift), tgt, fov, ap);
    // after the crane lands: a slow push while the masks light and the pieces land
    if (t > T.gods - 0.2) {
      const w = wideHigh(P, smooth(seg(t, T.gods - 0.2, T.me)));
      return w;
    }
    return c;
  }
  if (sh === 'creatures') {
    // from across the table, panning over the seats: each god's mask above its piece, landing on its spot
    const th = panAz(T, t, P);
    const dir = V(Math.sin(th), 0, Math.cos(th));
    const pos = dir.clone().multiplyScalar(-PAN_BACK).setY(PAN_Y);
    const aimD = PAN_AIM + PAN_BACK;
    const tgt = dir.clone().multiplyScalar(PAN_AIM).setY(PAN_Y + aimD * Math.tan((PAN_TILT / 180) * Math.PI));
    return pose(pos, tgt, PAN_FOV, 0.008, PAN_BACK + 2.8);
  }
  if (sh === 'me') {
    // behind the ape-god's little chair, the smallpox-god's throne towering beyond it under its lit mask;
    // a push in to the chair, its candle and the APES place card standing up to face us
    const m = meCam(T, t);
    return pose(m.pos, m.tgt, P ? lerp(66, 58, m.u) : lerp(60, 52, m.u), 0.012, m.pos.distanceTo(seatSurface('ape').pos) + 0.1);
  }
  if (sh === 'apes' || sh === 'bag') {
    // over the ape-god's shoulder onto the rim squares; a slow push across the move
    const s = TRACK[0].p;
    const u = smooth(seg(t, T.I - 0.3, T.bag + 1.0));
    const pos = P ? V(s.x - 0.25 + 0.25 * u, 1.05 - 0.2 * u, s.z + 1.5 - 0.3 * u) : V(s.x - 0.5 + 0.3 * u, 0.82 - 0.14 * u, s.z + 1.28 - 0.25 * u);
    const tgt = V(s.x + 0.18 + 0.15 * u, 0.05, s.z - 0.3);
    const kick = shake(t, 0.006 * hit(t, T.bag, 0.12), 7);
    return pose(pos.add(kick), tgt, P ? 54 : 36, 0.018, pos.distanceTo(squarePos(lerp(0, 1, u))));
  }
  // the confused silence: a low orbit round the tiny piece, the masks leaning in behind it
  const p = squarePos(1);
  const orbit = (tt: number) => {
    const u = smooth(seg(tt, ORBIT_FROM, RISE_AT));
    const az = lerp(-0.62, 0.72, u);
    const R = P ? 1.25 : 1.0;
    const y = lerp(0.24, 0.34, u);
    const pos = p.clone().add(V(Math.sin(az) * R, y, Math.cos(az) * R));
    // look past the piece, up at the faces
    const tgt = p.clone().add(V(-Math.sin(az) * 3.5, lerp(0.62, 0.8, u), -Math.cos(az) * 3.5));
    // focus racks from the piece to the masks and back
    const toMask = smooth(seg(tt, ORBIT_FROM + 1.0, ORBIT_FROM + 3.0)) * (1 - smooth(seg(tt, PEER_AT - 0.5, PEER_AT + 0.8)));
    const focus = lerp(R, 5.6, toMask);
    return pose(pos, tgt, P ? 58 : 40, 0.014, focus);
  };
  if (sh === 'peer') return orbit(t);
  // rise to the top-down: the whole board, the ape piece small at the rim
  const u = easeInOutCubic(seg(t, RISE_AT, T.end - 0.25));
  const top = P ? pose(V(0, 13.5, 0.01), V(0, 0, 0), 44, 0.006) : pose(V(0, 10.0, 0.01), V(0, 0, 0), 44, 0.008);
  const a = orbit(RISE_AT);
  // through a midpoint above the piece so the camera swings up rather than through the masks
  const mid = pose(p.clone().add(V(0, 4.5, 1.2)), V(0, 0, 0.6), lerp(a.fov, top.fov, 0.5), 0.015);
  const c = u < 0.5 ? lerpCam(a, mid, smooth(u * 2)) : lerpCam(mid, top, smooth(u * 2 - 1));
  return c;
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    TT = timesFor(ctx);
    const [g] = await Promise.all([getGodTable(ctx), cardsReady()]);
    gt = g;
    ape = new Piece('ape');
    ape.group.scale.setScalar(APE_S);
    ctx.group.add(ape.group);
    for (const id of GODS) {
      const p = new Piece(id);
      const h = homePos(id);
      p.group.position.copy(h.pos);
      p.group.rotation.y = h.yaw;
      p.group.scale.setScalar(GOD_S);
      ctx.group.add(p.group);
      gods.set(id, p);
    }
    hand = new Hand('ape');
    hand.set({ pose: HAND_POSES.pinch });
    PINCH.copy(hand.tip(0)).add(hand.tip(4)).multiplyScalar(0.5);
    hand.set({ pose: HAND_POSES.tap });
    TAPTIP.copy(hand.tip(0));
    ctx.group.add(hand.group);
  },

  samples: (ctx, t) => (t < 3 ? 16 : 12),
  // the pan across the seats is quick: a shorter shutter keeps the masks legible
  shutter: (ctx, t) => (TT && t > TT.every - CUT_LEAD && t < TT.me - CUT_LEAD ? PAN_SHUTTER : 0.5),

  update(ctx, sub) {
    const T = TT;
    if (!gt || !T || !ape || !hand) return;
    attachGodTable(gt, ctx);
    const cin = ctx.cin;
    const t = sub.t;
    const P = cin.portrait;
    const sh = shotAt(T, t);
    // ---- table
    const reveal = smooth(seg(t, REVEAL_FROM, T.fable + REVEAL_AFTER_FABLE));
    const hall = smooth(seg(t, 2.4, 7.5));
    const masks = maskPoses(T, t);
    const H = handAt(T, t, P);
    const apeCandle = smooth(seg(t, SPARK_AT, SPARK_AT + 0.5)) + 0.6 * hit(t, SPARK_AT + 0.05, 0.15);
    const silence = smooth(seg(t, LEAN_FROM - 0.5, LEAN_FROM + 3));
    const plates: Partial<Record<string, number>> = { ape: 0.8 * smooth(seg(t, T.me - 0.1, T.me + 0.3)) * (1 - smooth(seg(t, T.I + 1, T.its))) };
    GODS.forEach((g2, k) => {
      const at = T.every + (k / 5) * (T.creature - T.every);
      plates[g2] = 0.7 * smooth(seg(t, at, at + 0.2)) * (1 - smooth(seg(t, at + 1.4, at + 2.4)));
    });
    gt.update({
      t,
      hall,
      moonShaft: 0.8 * hall,
      candles: 1,
      candle: candleLevel(T, t),
      apeSeat: apeCandle,
      board: 1 + 0.45 * silence,
      boardReveal: reveal,
      track: 1,
      masks,
      plates,
      // "Me?": a warm pool of light snaps on over the ape-god's small chair
      lights: [{ pos: new THREE.Vector3(0.0, 0.3, 3.9), color: new THREE.Color(1.0, 0.62, 0.3), power: ME_POOL * smooth(seg(t, T.me - 0.06, T.me + 0.12)) * (1 - smooth(seg(t, T.its, T.its + 1.0))), range: 1.0 }],
      // "Me?": the APES plate flips up into a place card, turned to the camera (only in this shot)
      plateStand: { ape: sh === 'me' ? smooth(seg(t, T.me - 0.05, T.me + 0.28)) : 0 },
      plateFace: { ape: meCam(T, t).pos },
      shadows: H.vis > 0.01 ? [{ x: H.pinch.x + 0.02, z: H.pinch.z - 0.04, r: 0.09 + 0.25 * Math.max(0, H.pinch.y - 0.1), k: 0.55 * H.vis * Math.exp(-Math.max(0, H.pinch.y - 0.1) * 6) }] : [],
    });
    // ---- the god pieces land at their seats on "Every god backs a creature"
    GODS.forEach((g2) => {
      const p = gods.get(g2)!;
      const at = landAt(T, g2, cin.portrait);
      const land = seg(t, at - PIECE_DROP, at);
      const h = homePos(g2);
      p.group.visible = t > at - PIECE_DROP;
      p.group.position.copy(h.pos).setY(GT.topY + 0.35 * (1 - easeOutBack(land, 1.2)) * (land < 1 ? 1 : 0) + 0.012 * Math.max(0, 1 - spring(t, at, 4, 0.4)) * 0);
      p.update({ time: t, glow: 0.9 * hit(t, at, 0.5) + 0.25 * (masks[g2]?.light ?? 0) * 0.4 });
    });
    // ---- the ape piece: in the hand, then on the board
    const a = apeTrack(T, t);
    if (a.onBoard) {
      ape.group.position.copy(squarePos(a.sq));
      const tan = squareTangent(a.sq);
      // walking along the track, its show side to the ape-god at the rim
      ape.group.rotation.y = Math.atan2(-tan.z, tan.x);
    } else {
      ape.group.position.copy(H.pinch).add(new THREE.Vector3(0, -APE_S * 0.62, 0));
      ape.group.rotation.y = 0;
    }
    ape.group.visible = t > T.I - HAND_IN - 0.2;
    ape.update({ time: t, evolve: 0, glow: 0.6 * hit(t, T.apes, 0.4) + 0.4 * hit(t, T.moves, 0.4) });
    // ---- the hand
    // (the hand only enters in the over-the-shoulder shot)
    hand.group.visible = H.vis > 0.01 && sh !== 'me';
    placeHand(hand, H.pinch, H.tap);
    hand.set({ pose: H.pose, time: t, opacity: H.vis });
    const k = gt.keyAt(H.pinch);
    CARDS_LIGHT.set({
      keyDir: k.dir,
      keyCol: [k.col.r * 9, k.col.g * 9, k.col.b * 9],
      rimDir: new THREE.Vector3(0.2, 0.6, -0.8),
      rimCol: [0.05, 0.09, 0.2],
      candleAmt: 0.5,
      flare: 0,
      time: t,
    });
    // ---- camera
    const c = camera(T, t, P);
    shoot(cin, c);
    cin.scene.background = new THREE.Color(0x010203);
    // ---- grade
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom + 0.15 * hit(t, T.gods, 0.6);
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette + 0.25 * (1 - smooth(seg(t, 0.4, 4.0)));
    G.grain = GRADE.grain;
    G.contrast = GRADE.contrast;
    G.lift = GRADE.lift;
    // black before the spark
    G.fade = 1 - smooth(seg(t, 0.15, SPARK_AT + 0.05));
    void sh;
  },

  hud(ctx, t) {
    const T = TT;
    if (!T || !gt) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const sh = shotAt(T, t);
    const pad = 64;
    frameMarks(c, cin.W, cin.H, 0.5 * smooth(seg(t, 2.2, 3.4)));
    // the slate: A FABLE · nothing like this ever happened
    const aS = smooth(seg(t, 2.3, 3.0)) * (1 - smooth(seg(t, T.every - 0.6, T.every)));
    if (aS > 0.01) {
      c.save();
      c.globalAlpha = aS;
      mono(c, P ? 20 : 18, 500);
      c.fillStyle = HUD.bone;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '4px';
      c.fillText(INTRO.slate.top, pad, pad + 14);
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
      c.font = `italic 400 ${P ? 26 : 24}px "Fraunces"`;
      c.fillStyle = HUD.dim;
      c.fillText(INTRO.slate.sub, pad, pad + 50);
      c.restore();
    }
    // "Every god backs a creature": each piece's creature, tagged as it lands
    if (sh === 'creatures') {
      GODS.forEach((g) => {
        const at = landAt(T, g, P);
        const a = smooth(seg(t, at, at + 0.25));
        if (a <= 0.01) return;
        const b = cin.project(homePos(g).pos.clone().add(new THREE.Vector3(0, -0.04, 0)));
        if (!b.visible || b.x < pad + 40 || b.x > cin.W - pad - 40) return;
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        const fs = P ? 24 : 19;
        mono(c, fs, 500);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '3px';
        const txt = TABLE.plates[g];
        const tw = c.measureText(txt).width + 18;
        c.fillStyle = 'rgba(3,5,10,0.62)';
        c.fillRect(b.x - tw / 2, b.y + 8, tw, fs + 12);
        c.fillStyle = GOD_HEX[g];
        c.fillText(txt, b.x, b.y + 8 + fs + 3);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
        c.restore();
      });
    }
    // a tag under each mask as it lights (the high wide)
    if (sh === 'crane' && t > T.gods - 0.1) {
      for (const g of GODS) {
        const k = MASK_ORDER.indexOf(g);
        const on = T.gods + k * MASK_STEP;
        const a = smooth(seg(t, on, on + 0.3)) * (1 - smooth(seg(t, T.every - 0.45, T.every - CUT_LEAD)));
        if (a <= 0.01) continue;
        const m = gt.mask(g);
        const base = cin.project(m.pos.clone().add(new THREE.Vector3(0, -1.05, 0)));
        if (!base.visible || base.x < pad || base.x > cin.W - pad) continue;
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        mono(c, P ? 15 : 13, 500);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '2px';
        const txt = INTRO.gods[g];
        const tw = c.measureText(txt).width + 14;
        c.fillStyle = 'rgba(3,5,10,0.55)';
        c.fillRect(base.x - tw / 2, base.y - 15, tw, 22);
        c.fillStyle = GOD_HEX[g];
        c.fillText(txt, base.x, base.y + 1);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
        c.restore();
      }
    }
    // the ape-god: a callout on his hand as it sets the piece down
    if (sh === 'apes') {
      const a = smooth(seg(t, T.I, T.I + 0.3)) * (1 - smooth(seg(t, T.its - 0.4, T.its)));
      if (a > 0.01 && hand) {
        const p = cin.project(hand.group.position.clone().add(new THREE.Vector3(0, 0.03, 0)));
        const lx = P ? cin.W * 0.62 : p.x + 220;
        const ly = P ? cin.H * 0.3 : p.y - 120;
        callout(c, p.x, p.y, 26, Math.min(lx, cin.W - 330), Math.max(ly, 120), INTRO.apeGod.label, INTRO.apeGod.sub, a, '#E8B860', 1.5);
      }
    }
    // one move: the years it covered
    if (sh === 'apes' && t > T.take) {
      const a = smooth(seg(t, T.moves, T.moves + 0.3)) * (1 - smooth(seg(t, T.but - 0.6, T.but - 0.2)));
      if (a > 0.01) {
        c.save();
        c.globalAlpha = a;
        mono(c, P ? 15 : 13, 500);
        c.fillStyle = '#E8B860';
        c.fillText(INTRO.move.label, pad, pad + 14);
        mono(c, P ? 13 : 12, 400);
        c.fillStyle = HUD.dim;
        c.fillText(INTRO.move.sub(TRACK[0].label.replace(/ YEARS AGO$/, ''), TRACK[1].label), pad, pad + 38);
        c.restore();
      }
    }
    // the confused silence
    if (sh === 'peer' || sh === 'rise') {
      const a = smooth(seg(t, LEAN_FROM + 0.5, LEAN_FROM + 1.4)) * (1 - smooth(seg(t, RISE_AT + 0.5, RISE_AT + 1.4)));
      if (a > 0.01) {
        c.save();
        c.globalAlpha = a;
        mono(c, P ? 15 : 13, 500);
        c.fillStyle = HUD.bone;
        c.fillText(INTRO.silence.label, pad, pad + 14);
        mono(c, P ? 13 : 12, 400);
        c.fillStyle = HUD.dim;
        c.fillText(INTRO.silence.sub, pad, pad + 38);
        c.restore();
      }
      const aT = smooth(seg(t, TITLE_AT, TITLE_AT + 0.8));
      if (aT > 0.01) {
        c.save();
        c.globalAlpha = aT;
        mono(c, P ? 15 : 13, 500);
        c.fillStyle = HUD.bone;
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '3px';
        c.fillText(INTRO.title, pad, pad + 14);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
        c.restore();
      }
    }
  },

  lyrics(ctx, t) {
    const T = TT;
    const P = ctx.cin.portrait;
    if (!T) return { font: 'serif', theme: 'night' };
    const sh = shotAt(T, t);
    // the ape-god speaks: night serif, low under the wide; high over the shoulder shots (the hand works below)
    if (sh === 'apes' || sh === 'bag') return { font: 'serif', theme: 'night', place: P ? 0.84 : 0.88, scale: 1.1 };
    // "Me?": the line sits left, over the floor, so the little chair on the right third stays clear
    if (sh === 'me') return P ? { font: 'serif', theme: 'night', place: 0.86, scale: 1.1 } : { font: 'serif', theme: 'night', place: 0.88, x: 0.06, align: 'left', width: 0.5, scale: 1.1 };
    // the pan across the seats: mid-frame, over the dark throne backs, between the pieces and the masks
    // between the masks and the pieces, over the dark throne backs
    if (sh === 'creatures') return { font: 'serif', theme: 'night', place: P ? 0.55 : 0.56, scale: 1.05 };
    return { font: 'serif', theme: 'night', place: P ? 0.82 : 0.86, scale: 1.12 };
  },
};
export default section;
