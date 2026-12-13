import * as THREE from 'three';
import { minJerk } from '../../../kit/motion.ts';
import { TURN_END, TURN_FOLD, type EBook } from './e-book.ts';
import { RIFFLE } from './e-riffle.ts';
import { CLICK_CUT } from './e-fold.ts';

/**
 * Builder E's camera (final + outro): a reader's macro rig over the book. A KEY is a framing (`view`: a fixed world
 * point, `size` cm across the frame's SHORT side, elevation and azimuth); it arrives at time t after a move of `dur`
 * seconds (minJerk), then holds with an optional slow push. A key with `cut` is a hard cut at t, chosen by the FRAME's
 * time (docs/07-cinema.md: choose shots from sub.frameT, move within them on sub.t). Look-at points are fixed world
 * points from the parts' spots, never live poses or the live camera.
 *
 * The SHOT LIST is shotKeys() below: one list across both sections (the final's last move runs into the outro).
 */

export interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  ap: number;
}
export interface Key extends Pose {
  t: number;
  dur: number;
  push?: number;
  cut?: boolean;
}

/** a framing of world point `at` with `size` cm across the short side: o.elev (deg above the desk), o.az (deg round from
 *  the reader, + = from the right), o.lift (cm: raise the target), o.fov, o.ap (aperture) */
export function view(at: THREE.Vector3, size: number, portrait: boolean, o: { elev?: number; az?: number; lift?: number; fov?: number; ap?: number } = {}): Pose {
  const target = at.clone();
  if (o.lift) target.y += o.lift;
  const fov = o.fov ?? (portrait ? 40 : 30);
  const aspect = portrait ? 9 / 16 : 16 / 9;
  const tv = Math.tan((fov * Math.PI) / 360);
  const half = portrait ? tv * aspect : tv;
  const dist = size / 2 / half;
  const el = ((o.elev ?? 55) * Math.PI) / 180, az = ((o.az ?? 0) * Math.PI) / 180;
  const pos = target.clone().addScaledVector(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), dist);
  return { pos, target, fov, ap: o.ap ?? 0.1 };
}

export function key(t: number, dur: number, p: Pose, o: { push?: number; cut?: boolean } = {}): Key {
  return { ...p, pos: p.pos.clone(), target: p.target.clone(), t, dur: o.cut ? 0 : dur, push: o.push, cut: o.cut };
}

function pushed(k: Key, t: number): Pose {
  if (!k.push) return k;
  const f = Math.max(0.55, 1 - k.push * Math.max(0, t - k.t));
  return { pos: k.target.clone().add(k.pos.clone().sub(k.target).multiplyScalar(f)), target: k.target, fov: k.fov, ap: k.ap };
}

/** where the camera is at sub-time t of the frame at frameT (keys sorted by t) */
export function camAt(keys: Key[], t: number, frameT: number): Pose {
  let i = 0;
  while (i + 1 < keys.length) {
    const n = keys[i + 1];
    if (n.cut ? n.t <= frameT : n.t - n.dur <= t) i++;
    else break;
  }
  const k = keys[i];
  let p: Pose;
  if (i > 0 && !k.cut && t < k.t && k.dur > 0) {
    const a = pushed(keys[i - 1], k.t - k.dur);
    const u = minJerk(Math.min(1, Math.max(0, (t - (k.t - k.dur)) / k.dur)));
    p = { pos: a.pos.clone().lerp(k.pos, u), target: a.target.clone().lerp(k.target, u), fov: a.fov + (k.fov - a.fov) * u, ap: a.ap + (k.ap - a.ap) * u };
  } else p = pushed(k, Math.max(t, k.t));
  // (no handheld drift: the camera holds still between its keys; polish pass)
  return { pos: p.pos.clone(), target: p.target, fov: p.fov, ap: p.ap };
}

// ---------------------------------------------------------------- the shot list (tweak framings here)
/** apertures: figures (shallow), plates (deeper, so a page reads edge to edge) */
const AP_FIG = 0.16;
const AP_PLATE = 0.06;
/** how high above the page the figures' chests sit (cm) */
const CHEST = 3.9;
/** (the end: a cut to the end card once the errata slip is pasted; in 9:16 the card must read ≥ 4.5 s to the last frame) */
/**
 * THE CUTS (polish pass: cut between framings, never whip; only slow moves remain): each cut lands this long before
 * its word (s); the tilt up to the brother's vision takes VISION_TILT s; the wide for the last turn starts this long
 * before the leaf lifts
 */
export const CUT = { word: 0.1, click: CLICK_CUT, bill: 0.05, wide: 0.2 };
/**
 * (sweep 9, critic #11) O2, the tunnel cut open, is cut to on the outro's "with" (`CUT.word` before it), not "atom": with
 * the clicks later (e-fold `CLICK.after`) it holds about 1.2 s, so its caption can be read. The scroll's place switches
 * with it (outro.ts)
 */
export const cutawayAt = (T: { withO: number }) => T.withO - CUT.word;
const VISION_TILT = 1.8;
/** F8 the slow rise over the book as everything folds flat starts this long after the last "Death" ends (s) */
const F8_FROM = 0.1;
/** O9 the slow move in on the dial's back and its loose thread (s) */
const O9_MOVE = 2.2;
const F6_P = -0.9;
const F6_L = { dx: 2.0, size: 13.5, lift: 5.8 };
// (sweep 9, critic #16) 9:16's F2 aims a little further right: Death's sign read "THE WI" until he rose (177.7-180.6)
const FP = { f1: { dx: 1.75, size: 17.5 }, f2: { dx: 1.9, size: 16.5 }, f3: { dx: 2.5, size: 21 }, f5: { dx: 2.0, size: 15 } };
const O9_P = 1.5;
/** O3 in 9:16: the frame's centre this far left of the slip-and-note point (cm), on the page's middle, so THE BILL below
 *  the slip is whole (sweep 9, critic #2: centred on the note it was cut by the frame's left edge, "unnel, 27 km round") */
const O3_P_X = 1.6;
/** O2 in 9:16: the frame's centre this far up the plate from the cutaway (cm), so the ring fills the tall frame's upper
 *  half and the desk under the plate's foot is a fifth of it, not a third (sweep 10 round 3, critic #7) */
const O2_P_UP = 4;
const O13_L = -2.6;
/** O4: how far down (+) or up (-) the page the bill's shot aims from the bill (world cm) */
const O4_AIM = { l: 2.1, p: -1.5 };

/**
 * 9:16's two "There is no winner but Death" wides (sweep 10 round 8, critic 8 defect 3): the whole road across the tall
 * frame was a band in its middle 45%, dark wall above, bare desk below, between closes that fill the phone. In 9:16
 * they frame like F1-F3: near and low on the figures that carry the line. F4 (184.2-186.8): between the PROTONS card
 * and Death, as the rivals fall; F7 (192.3-196.4): her page, the sister and Death. `u`: how far from the first point to
 * the second; `size`, `elev`, `lift` as `view`. (F4 at u 0.1, size 20 cut Death at the right edge; at 0.3, size 19 the
 * brother's arm.) `&widesp=0`: the whole spread, as before
 */
const WIDES_P_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('widesp') === '0';
// (round 8, second run) F7 at u 0.22, 23.5 cm: the PROTONS card and the note beside it ("Whoever goes first, is still
// 82.") whole at the left; at 0.58, 18 cm a sliver of the card's edge and half the note stood at the frame's left edge,
// and at 0.72 (the card out) the note was still cut
const WIDES_P = { f4: { u: 0.4, size: 18, elev: 20, lift: 4.5 }, f7: { u: 0.22, size: 23.5, elev: 22, lift: 4.5 } };

/**
 * (sweep 10 round 9, critic 9 film craft) 9:16's cut back to the wide as the last "Death" ends (`F8_FROM` after it): the
 * wide aims `u` of the way from the spread's centre toward Death, so he stands whole at the frame's right (at the
 * spread's centre he was cut by the frame's edge for the 0.4 s before the rise); the rise to F8 eases back to the centre.
 * `&f8p=0`: the spread's centre, as before
 */
const F8_WIDE_P = { u: 0.3, size: 28 };
const F8_WIDE_P_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('f8p') !== '0';
/**
 * (sweep 10 round 10, critic 10 row 3) 9:16: that wide is a real change of shot: higher (`elev`) and wider (`size`),
 * looking down on the spread from over Death's side (`u` from the spread's centre toward him), so THE WINNER's board,
 * the sister and Death are whole and the book fills the tall frame (at elev 32, size 28 it was a small hop from F7 that
 * cut the board to "THE WIN", with dark above and bare desk below); it also sits nearer F8, so the rise is gentler.
 * `&winner=0`: as before
 */
const WINNER_P = { u: 0.35, size: 31, elev: 46, lift: 2.0 };
const WINNER_P_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('winner') !== '0';

export function shotKeys(E: EBook, P: boolean): Key[] {
  const { T, turns: U, split: S, fold: F, dials: D } = E;
  const k: Key[] = [];
  const mid = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().lerp(b, u);
  // ---------- FINAL
  // F0 the leaf lands on the split spread (a cut on the section's first bar)
  k.push(key(T.finalStart, 0, view(S.at('spread'), P ? 30 : 33, P, { elev: 52, lift: 2, ap: AP_PLATE }), { cut: true, push: 0.01 }));
  // F1 "If I don't go": the brother leading, his rivals rising behind him
  // (sweep 8) 9:16's F1, F3, F5 stand back and aim right (`FP`): the PROTONS card whole beside him, not cut by the frame ("P", "LEA")
  k.push(key(T.if - CUT.word, 0, view(mid(S.at('brother'), S.at('rivals'), 0.3).add(new THREE.Vector3(P ? FP.f1.dx : 0, 0, 0)), P ? FP.f1.size : 16, P, { elev: 20, az: -16, lift: CHEST, ap: AP_FIG }), { cut: true, push: 0.012 }));
  // F2 the sister's answer (a cut across the gutter); Death rises behind her
  k.push(key(T.there1 - CUT.word, 0, view(mid(S.at('sister'), S.at('death'), 0.42).add(new THREE.Vector3(P ? FP.f2.dx : 0, 0, 0)), P ? FP.f2.size : 17, P, { elev: 20, az: 16, lift: CHEST, ap: AP_FIG }), { cut: true, push: 0.012 }));
  // F3 "Somebody worse": back across, the shabbier rival springs up
  k.push(key(T.somebody - CUT.word, 0, view(mid(S.at('brother'), S.at('rivals'), 0.55).add(new THREE.Vector3(P ? FP.f3.dx : 0, 0, 0)), P ? FP.f3.size : 18, P, { elev: 21, az: -12, lift: CHEST, ap: AP_FIG }), { cut: true, push: 0.012 }));
  // F4 "There is no winner but Death!": wide along the road: the rivals fall flat as Death dances
  if (P && !WIDES_P_OFF) k.push(key(T.there2 - CUT.word, 0, view(mid(S.at('card'), S.at('death'), WIDES_P.f4.u), WIDES_P.f4.size, P, { elev: WIDES_P.f4.elev, lift: WIDES_P.f4.lift, ap: AP_FIG }), { cut: true, push: 0.01 }));
  else k.push(key(T.there2 - CUT.word, 0, view(S.at('card'), P ? 24 : 31, P, { elev: 26, lift: 3.2, ap: AP_PLATE }), { cut: true, push: 0.01 }));
  // F5 "With the gold we'll feed the hungry": the brother, then up to his vision as the cloud lifts
  k.push(key(T.with - CUT.word, 0, view(S.at('brother').add(new THREE.Vector3(P ? FP.f5.dx : 0, 0, 0)), P ? FP.f5.size : 17, P, { elev: 16, az: -8, lift: 5, ap: AP_FIG }), { cut: true }));
  k.push(key(T.feed - 0.2 + VISION_TILT, VISION_TILT, view(S.at('cloud'), P ? 13 : 13.5, P, { elev: 9, az: -22, lift: 7.4, ap: AP_PLATE }), { push: 0.01 }));
  // F6 "You don't know how!": a cut to the gutter: the slip, 82, the sister pointing at it
  // (sweep 8) 9:16 `F6_P` cm toward the brother's side: the slip whole in the frame (its PROTONS cut by the frame's edge), the sister still inside it
  // (sweep 9, critic #17b) 16:9 `F6_L`: aimed toward the sister and a little wider and higher, so the brother at the left edge is out
  // of the frame (his head was under the scroll, cut off, 190-191.6)
  k.push(key(T.you, 0, view(P ? S.at('note').add(new THREE.Vector3(F6_P, 0, 0)) : S.at('note').add(new THREE.Vector3(F6_L.dx, 0, 0)), P ? 11 : F6_L.size, P, { elev: 30, az: 6, lift: P ? 3.6 : F6_L.lift, ap: AP_FIG }), { cut: true, push: 0.04 }));
  // F7 "There is no winner but Death" (both): a cut back to the whole spread
  if (P && !WIDES_P_OFF) k.push(key(T.there3 - CUT.word, 0, view(mid(S.at('sister'), S.at('death'), WIDES_P.f7.u), WIDES_P.f7.size, P, { elev: WIDES_P.f7.elev, lift: WIDES_P.f7.lift, ap: AP_FIG }), { cut: true, push: 0.012 }));
  else k.push(key(T.there3 - CUT.word, 0, view(S.at('spread'), P ? 28 : 33, P, { elev: 32, lift: 2.5, ap: AP_PLATE }), { cut: true, push: 0.012 }));
  // (9:16, round 8) F7 is near her page: as the last "Death" ends it cuts back to the old wide, and the rise starts from
  // there (from F7 itself the rise ran at 41 px a frame)
  if (P && !WIDES_P_OFF && F8_WIDE_P_ON && WINNER_P_ON) k.push(key(T.death3End + F8_FROM, 0, view(mid(S.at('spread'), S.at('death'), WINNER_P.u), WINNER_P.size, P, { elev: WINNER_P.elev, lift: WINNER_P.lift, ap: AP_PLATE }), { cut: true }));
  else if (P && !WIDES_P_OFF) k.push(key(T.death3End + F8_FROM, 0, view(F8_WIDE_P_ON ? mid(S.at('spread'), S.at('death'), F8_WIDE_P.u) : S.at('spread'), F8_WIDE_P_ON ? F8_WIDE_P.size : 28, P, { elev: 32, lift: 2.5, ap: AP_PLATE }), { cut: true }));
  // F8 everything folds flat; up over the book for the turn
  k.push(key(U.fold + 0.1, U.fold + 0.1 - (T.death3End + F8_FROM), view(S.at('spread'), P ? 32 : 36, P, { elev: 58, lift: 0.5, ap: AP_PLATE })));
  // ---------- OUTRO
  // O1 "Lead can turn to gold": once the leaf has landed, one slow move up and back as the plate unfolds over the
  // desk, the great ring
  k.push(key(F.times.open1 + 0.05, F.times.open1 + 0.05 - (U.fold + TURN_FOLD.dur), view(P ? F.at('ring') : F.at('plateHigh'), P ? 39 : 40, P, { elev: 70, ap: AP_PLATE * 0.6 }), { push: 0.01 }));
  // O2 "with atom smashers": down to the tunnel cut open, its blue magnets one after another
  k.push(key(cutawayAt(T), 0, view(P ? F.at('cutaway').add(new THREE.Vector3(0, 0, -O2_P_UP)) : F.at('cutaway'), P ? 15 : 12.5, P, { elev: 58, ap: AP_PLATE }), { cut: true, push: 0.012 }));
  // O3 the slip clicks 82 → 79 beside the diagram; the reader's note
  k.push(key(F.times.click0 - CUT.click, 0, P ? view(F.at('slipNote').add(new THREE.Vector3(-O3_P_X, 0, 0)), 20, P, { elev: 64, ap: AP_PLATE }) : view(mid(F.at('slip'), F.at('diagram'), 0.3), 13.5, P, { elev: 64, ap: AP_PLATE }), { cut: true, push: 0.008 }));
  // O4 "at a cost far more than it's worth": the bill, the red total
  // (held still: the reader writes the total here)
  // (sweep 8) aimed so the slip above the bill is out of the frame and the page's blank foot holds the scroll (9:16: so the
  // plate's title is whole at the top, the scroll under the total)
  k.push(key(F.times.noteEnd - CUT.bill, 0, view(F.at(P ? 'bill' : 'billAll').add(new THREE.Vector3(0, 0, P ? O4_AIM.p : O4_AIM.l)), P ? 19 : 16.5, P, { elev: 68, ap: AP_PLATE }), { cut: true }));
  // O5 the plate folds back into the book
  k.push(key(F.times.refold0 - CUT.word, 0, view(F.at('page'), P ? 28 : 30, P, { elev: 52, az: 10, ap: AP_PLATE }), { cut: true }));
  // O6 "You didn't fail from one mistake": low over the riffling leaves, the stamp in view
  k.push(key(U.riffle + 1.0, 1.1, view(F.at('riffle'), P ? 26 : 25, P, { elev: 40, az: 14, ap: AP_PLATE }), { push: 0.02 }));
  // O7 the dials spread lands: the brother's dial
  k.push(key(U.dials + RIFFLE.dur + 0.05, 0, view(D.at(P ? 'goldLow' : 'gold'), 17, P, { elev: 56, az: 8, ap: AP_PLATE }), { cut: true }));
  // O8 "You were never close": closer as it is turned over and laid down (the candle rakes across it)
  k.push(key(T.never + 0.5, 1.2, view(D.at(P ? 'goldLow' : 'goldBack'), P ? 15 : 12.5, P, { elev: 50, az: 16, ap: AP_PLATE }), { push: 0.008 }));
  // O9 "You only thought you were": in on the back and its loose thread
  // (sweep 8) 9:16 aims `O9_P` cm up the page: the box below the dial, its PROTONS cut by the frame and half under the scroll, is out of the frame
  k.push(key(T.thought + 0.4 + (O9_MOVE - 1.6), O9_MOVE, view(P ? D.at('goldBack').add(new THREE.Vector3(0, 0, -O9_P)) : D.at('goldBack'), P ? 9 : 9.5, P, { elev: 44, az: 22, ap: AP_PLATE * 1.4 })));
  // O10 across the gutter to today's dial
  k.push(key(T.and - CUT.word, 0, view(D.at(P ? 'safeLow' : 'safe'), 17, P, { elev: 56, az: 8, ap: AP_PLATE }), { cut: true }));
  // O11 "And neither are they.": closer as it too is turned over
  k.push(key(T.neither + 0.7, 1.2, view(D.at(P ? 'safeLow' : 'safeBack'), P ? 15 : 12.5, P, { elev: 50, az: 16, ap: AP_PLATE }), { push: 0.006 }));
  // O12 the last spread: the errata slip pasted in, the colophon
  k.push(key(U.end - CUT.wide, 0, view(P ? D.at('errata') : D.at('end'), P ? 23 : 31, P, { elev: 68, ap: AP_PLATE }), { cut: true }));
  // O13 the end card, held still to the last frame
  // (sweep 8) 16:9 `O13_L` cm toward the left page: the errata's head and slip whole (they ran off the frame's left edge, "aults escaped")
  k.push(key(D.pasted() + 0.05, 0, view(P ? D.at('endcard') : D.at('endcard').add(new THREE.Vector3(O13_L, 0, 0)), P ? 24.5 : 31, P, { elev: 72, ap: AP_PLATE * 0.7 }), { cut: true }));
  return k;
}
