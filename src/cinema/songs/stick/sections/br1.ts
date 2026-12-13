import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, clamp01, hit, easeInOutCubic, easeOutBack } from '../../../kit/anim.ts';
import { dip, type Dip } from './kick.ts';
import { PaperPiece, signalsReady, type Pulse } from '../../../heroes/ps-signals.ts';
import { codexReady, CodexFigure, CodexCard, CODEX, reedCard, rrect, FIGURE_POSES } from '../../../heroes/ps-codex.ts';
import { PsShore, gradeShore } from '../../../heroes/ps-shore.ts';
import { LatticeShip } from '../../../heroes/ps-ship.ts';
import { VOICES, layFilmLook, r3On, r9On, r10Opt, LENS, lensPlanes } from '../look.ts';
import { BR1 } from '../copy.ts';
import { br1Times, findLine, BR1_LINES, norm, type Br1Times } from './br1-time.ts';
import { DiagramStage, STAGE, sandY } from './br1-stage.ts';
import { MIND_AT, MindBox, LatticeLabel, BOX_PAD, BOX_LABEL } from './br1-mind.ts';
import { endCam, SCREEN_LIGHT } from './br1-shots.ts';
import { tagCard } from './br2-cards.ts';
import { voiceWords } from './talk.ts';
import { minJerk, move, springKick } from '../../../kit/motion.ts';

/**
 * BRIDGE 1 · 157.0–181.3 · builder E. Storyboard: docs/storyboard-08.md (BRIDGE 1).
 * Book: Ch. 6, "not stuck in a computer any more than you're stuck in a brain"
 * (signals down the spine), the "no hands" objection; the song's own mapping:
 * the new ship is a mind.
 *
 * Shots (frame time; every hit keyed to a sung word, br1-time.ts):
 *   A  → there's    the same night beach: the codex year card in the sand turns over on
 *                   "later", 1519 → TODAY; the fire dies to embers and a phone stands in the
 *                   brazier, the cool glow of a screen        "Five hundred years later"
 *   S  → a          the lattice ship on the horizon again; on "Not made of wood, but made
 *                   of thought" it folds into a lattice brain (builder B's toMind)
 *                                                              "there's a new ship … thought"
 *   M  → Oh         the mind hangs over the paper sea: A MIND SMARTER THAN US
 *                                                              "a mind smarter than you and me"
 *   K  → Are        THE SKEPTIC (builder A's codex figure, still in his cotton armour: the
 *                   same man, five hundred years on) scoffs at it in the screen's glow, his
 *                   speech scroll unfurling; on "box" a lattice cube rules itself round the
 *                   mind, COMPUTER; on "hands" he waves his own (HANDS: 0)
 *                                                              "Oh please … even have hands!"
 *   C  → end        THE LOOKOUT presents her drawing on the beach: a cut-paper anatomy
 *                   figure in a pool of light, the skull with the brain inside; on "skull" a
 *                   codex frame closes round the head (the skull is a box too); pulses run
 *                   down the spine; on "stand" he stands       "Are you trapped … you stand"
 * Words: copy.ts BR1 (+ SIGNALS). Edit map: ../EDIT.md (E · BR1 + BR2).
 */

// ---------------------------------------------------------------- tweakables
/** K: the camera's one small dip as the box closes on "box" (m, lead and rise s; kick.ts dip(), was a shake()) */
const K_BOX_DIP: Dip = { amt: 0.004, lead: 0.02, rise: 0.12 };
/** A: the year card turns over across "later" (centred on its t0, FLIP_DUR long) */
const FLIP_DUR = 0.6;
/** A: the fire dies to FIRE_AFTER over FIRE_FADE s from "later"; the phone rises out of the brazier meanwhile */
const FIRE_AFTER = 0.12;
const FIRE_FADE = 1.1;
/** where the year card stands (x, z) and its size */
const CARD_AT = { x: -1.05, z: 1.75, scale: 0.72 };
/** S: the fold into the mind runs from "wood" - FOLD_LEAD to "mind" */
const FOLD_LEAD = 0.15;
/** S: mid-fold the ship's construction swells to FOLD_CONS.flare (sin of the fold), only the hull's own dimension lines,
 *  lofting arcs and mast crosses: the far construction (its sea grid and 180 m perspective rays) stays at FOLD_CONS.far
 *  of it, since folding it swept long streaks across the sky (sweep 7: far 1 → 0) */
const FOLD_CONS = { flare: 0.25, far: 0 };
/** C: the 16:9 read-along's anchor (block bottom as a fraction of the height, centre x): lower and right of his
 *  reaching hand (sweep 7: at 'low' (0.86) and x 0.68 "Are" touched his fingertips) */
/** K's read-along in 16:9: the top band of night sky (fraction of the height) */
const SCOFF_SKY = 0.15;
/** K's read-along's centre in 16:9: right of the moon, over his head's clear sky */
const SCOFF_X = 0.52;
const C_LYRIC = { place: 0.94, x: 0.7 };
/** round 9 `toe` (16:9, C): the block's centre a letter further right, so "Are" clears the standing mannequin's toe
 *  (`&r9toe=0`: C_LYRIC.x) */
const C_TOE_X = 0.72;
const R9_TOE = r9On('toe');
/** C in 9:16: the skull line sits in the sky over the mind's box, clear of him (round 3: at 0.86 it was printed across
 *  his neck, chest and x-ray spine, the drawing the line is about); `&r3skull=0` shows the before */
const C_LYRIC_P = 0.075;
const C_LYRIC_P_ON = r3On('skull');
const C_LYRIC_P_GONE = 0.3;
/** round 10 `sky` (9:16, C): the skull block one row lower, its top as far from the frame's top as the film's other
 *  sky lines (PORTRAIT_SKY; at C_LYRIC_P its first row's top was 2.5% from the edge, under a phone's status bar), still
 *  in the open sky above COMPUTER. OFF by default (`&r10sky=1` turns it on): it shares K's anchor and pushes the scoff block off the top; see out/review/mv10/critic10/08-review.md */
const C_LYRIC_P_R10 = 0.11;
const R10_SKY = r10Opt('sky');
/** C: the figure stands from "stand" - STAND_LEAD over STAND_DUR */
const STAND_LEAD = 0.3;
const STAND_DUR = 0.75;
/** C: after the skull, ONE pull-back from the close on the skull to the standing figure (endCam, which br2 opens on),
 *  on one min-jerk from this long after "skull" ends to this long after "stand" ends: the whole body comes into
 *  frame as the signals run down the spine to the legs, and he stands into the wide (sweep 7: it was two moves, down
 *  the spine "Signals" -> "spine" and then up and back onto the stand, overlapping, so the camera dropped and bounced
 *  back up: 9:16 35.4 px/frame with kinks at 178.6-180.1, 16:9 21.5 with a kink at 179.8). It must land before br1
 *  hands over to br2 (~181.35, br2 opens on endCam exactly), or the move stops dead on that frame */
const C_PULL: [number, number] = [0.3, 0.2];
/** C: mid-pull the aim dips this far (m) below the line from the head to endCam's aim, so the legs the signals run
 *  down are in frame (a sine over the pull: no corner) */
const C_AIM_DIP = 0.12;
/** C: the push in on the skull ("Are" -> "skull") eases on a min-jerk (round 3, mv-08g: on an in-out cubic, whose
 *  speed peaks at 3x its mean on a corner) */
const C_EASE = minJerk;
/** C: signals: pulses leave the brain on "Signals", "down" (each + a second PULSE_GAP later) and before "stand" */
const PULSE_GAP = 0.32;
/** the skeptic's place (feet); his shield stands planted in the sand beside him (offset), his near hand free */
const SKEPTIC_AT = new THREE.Vector3(1.9, 0, -1.5);
const SHIELD_AT = new THREE.Vector3(0.55, 0, 0.25);
/** the mind's brightness by shot (crisp lines, never a glow-ball): ship glow param and halo amount */
const MIND_GLOW = { A: 0.35, S: 0.8, M: 0.55, K: 0.5, C: 0.45 };
const MIND_HALO = { A: 0.4, S: 0.6, M: 0.4, K: 0.35, C: 0.3 };
/** S → M is one continuous shot: the mind's glow and halo ease from S's to M's over this long after the S/M
 *  boundary (no step), and M's aim settles M_AIM_DROP m below the mind's centre */
const SM_EASE = 0.6;
const M_AIM_DROP = 7;
/** the mind's glow / halo at t in shot s (eased across S → M) */
const smEase = (t: number) => smooth(seg(t, T.a - 0.25, T.a - 0.25 + SM_EASE));
const mindGlowAt = (s: Shot, t: number) => (s === 'M' ? lerp(MIND_GLOW.S, MIND_GLOW.M, smEase(t)) : MIND_GLOW[s]);
const mindHaloAt = (s: Shot, t: number) => (s === 'M' ? lerp(MIND_HALO.S, MIND_HALO.M, smEase(t)) : MIND_HALO[s]);
/** 9:16: where the read-along sits in the beach shots (A–K): the dark sky band */
const PORTRAIT_SKY = 0.11;
/** the moon's glade on the paper waves (lower: the read-along keeps its contrast over the sea) */
const GLADE = 0.45;
/** the moon and the ship's light on the paper sea in the shots over the water (S, M, K) */
const SEA_MOON = 0.7;
const SEA_SHIPLIGHT = 0.4;
/** K: the push onto the mind starts this long before "trapped"; the shutter during it (a short one: no streaks) */
/** K: the cuts (no whip, no snap zoom): B1 on him → on "trapped" (minus K_CUT_LEAD) B2 over his shoulder to the
 *  mind as the box rules itself round it → on "It" ("It doesn't even have hands!") B3 closer on him */
const K_CUT_LEAD = 0.12;
/** K: inside each cut one slow, eased move: B1 pushes this fraction of the way in, B2's lens narrows from/to
 *  these fovs (16:9, 9:16), B3 settles in from this much further out */
const K_PUSH = 0.07;
const K_B2_FOV = { land: [15, 13], port: [24, 21] };
const K_B3_SETTLE = 0.06;
/** K: his gestures, eased with anticipation and a settle (kit/motion move): the "oh please" flick, the point at
 *  the boxed mind, his own hands raised; on "It", "even", "hands" a shake of the raised hand (rad: shoulder,
 *  elbow), dying away */
const K_SHAKE: [number, number] = [0.07, 0.16];
/** K: the near arm's angles [shoulder, elbow] (rad) for the point at the boxed mind and for showing his own hand on
 *  "It doesn't even have hands!": the upper arm forward at chest height and the forearm up, so the hand stands in
 *  front of his face at brow height and his mouth stays clear while he sings (round 2 raised the upper arm to 2.35,
 *  across his mouth and chin, and the speech scroll sat on his elbow: 173.6-175.6, both aspects) */
const K_POINT: [number, number] = [1.4, 0.05];
/* (sweep 8: at [1.42, 1.5] the hand stood where his jagged speech scroll unfurls, the two on top of each other: the
   forearm now leans out, the hand past the scroll's end) */
const K_SHOW: [number, number] = [1.3, 1.02];
/** grade (A's night grade) */
const GRADE = { exposure: 1.05, vignette: 0.5, bloom: 0.42 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'S' | 'M' | 'K' | 'C';
let T: Br1Times;
interface World {
  shore: PsShore;
  st: DiagramStage;
  ship: LatticeShip;
  box: MindBox;
  boxLabel: LatticeLabel;
  card: THREE.Group;
  front: CodexCard;
  frontTag: CodexCard;
  back: CodexCard;
  phone: PaperPiece;
  screen: THREE.PointLight;
  skeptic: CodexFigure;
  lookout: CodexFigure;
  cardY: number;
}
let W: World;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const shotAt = (t: number): Shot => (t < T.theres - 0.35 ? 'A' : t < T.a - 0.25 ? 'S' : t < T.oh - 0.3 ? 'M' : t < T.are - 0.12 ? 'K' : 'C');
const flipK = (t: number) => easeInOutCubic(seg(t, T.later - FLIP_DUR * 0.45, T.later + FLIP_DUR * 0.55));
const fireK = (t: number) => lerp(1, FIRE_AFTER, smooth(seg(t, T.later - 0.1, T.later - 0.1 + FIRE_FADE)));
const phoneK = (t: number) => easeOutBack(clamp01((t - (T.later + 0.15)) / 0.7), 1.1);
const foldK = (t: number) => smooth(seg(t, T.wood - FOLD_LEAD, T.mind));
const boxK = (t: number) => seg(t, T.trapped, T.box + 0.25);
const standK = (t: number) => smooth(seg(t, T.stand - STAND_LEAD, T.stand - STAND_LEAD + STAND_DUR));
const pulses = (): Pulse[] => [
  { t0: T.signals, branches: 'legs' },
  { t0: T.signals + PULSE_GAP, branches: 'legs' },
  { t0: T.down, branches: 'all' },
  { t0: T.down + PULSE_GAP, branches: 'legs' },
  { t0: T.stand - 0.55, branches: 'legs' },
];
/** the mind's brain centre (it rises off the water as it folds: k = toMind) */
const mindCentre = (k: number) => MIND_AT.shipPos(k).add(new THREE.Vector3(0, 12.5 * MIND_AT.scale, 0));

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number, ft = t): Cam {
  const P = ctx.cin.portrait;
  if (s === 'A') {
    // low on the year card in the sand, the brazier behind it, the sea beyond; a slow push
    const u = smooth(seg(t, T.t0, T.theres));
    const card = V(CARD_AT.x, W.cardY + 0.32, CARD_AT.z);
    const pos = (P ? V(-0.55, 0.62, 4.6) : V(-0.35, 0.58, 3.7)).lerp(P ? V(-0.6, 0.6, 4.1) : V(-0.45, 0.56, 3.25), u);
    const tgt = card.clone().add(V(P ? 0.25 : 0.55, 0.06, -0.6));
    return { pos, tgt, fov: P ? 50 : 36, ap: 0.014, focus: pos.distanceTo(card) };
  }
  if (s === 'S') {
    // from the waterline to the horizon: the ship, then the push as it folds into the mind
    const k = foldK(t);
    const u = smooth(seg(t, T.theres - 0.35, T.a));
    const pos = V(0.6, 1.45, -2.4).lerp(V(0.4, 1.5, -3.6), u);
    const tgt = MIND_AT.shipPos(0).add(V(0, 24, 0)).lerp(mindCentre(1), smooth(k));
    return { pos, tgt, fov: lerp(P ? 40 : 28, P ? 30 : 17, u), ap: 0.0 };
  }
  if (s === 'M') {
    const u = smooth(seg(t, T.a - 0.25, T.oh));
    const pos = V(0.4, 1.5, -3.6).lerp(V(0.3, 1.55, -4.2), u);
    // one continuous move out of S (same lens, same aim at the cut): the aim settles a little below the mind
    const tgt = mindCentre(1).add(V(0, -M_AIM_DROP * u, 0));
    return { pos, tgt, fov: lerp(P ? 30 : 17, P ? 27 : 15, u), ap: 0.0 };
  }
  if (s === 'K') {
    const sk = SKEPTIC_AT.clone().setY(sandY(W.shore, SKEPTIC_AT.x, SKEPTIC_AT.z));
    // B1 the skeptic (right) and the mind (left, high) in the screen's glow
    // (9:16: on the line from the mind through him, so it hangs above his head)
    const head = sk.clone().add(V(-0.1, 1.45, 0));
    const line = head.clone().sub(MIND_AT.centre).setY(0).normalize();
    const pp = head.clone().addScaledVector(line, 3.8).setY(head.y + 0.42);
    const b1 = { pos: P ? pp : V(0.2, 1.15, 2.8), tgt: P ? aim(pp, head, 5) : aimYaw(V(0.2, 1.15, 2.8), 8, 3) };
    // B2 over his shoulder to the mind as the box rules itself round it
    const b2 = { pos: P ? V(0.2, 1.55, -2.9) : V(0.3, 1.5, -3.0), tgt: mindCentre(1).add(V(0, 3, 0)) };
    // B3 back on him, closer, as he shows his own hands
    const b3 = { pos: P ? pp.clone().add(V(0, 0.1, -0.4)) : sk.clone().add(V(-0.75, 1.3, 2.9)), tgt: P ? aim(pp.clone().add(V(0, 0.1, -0.4)), head, 4) : sk.clone().add(V(-0.75, 1.45, -1.2)) };
    // the cut is picked on the frame's time; the move inside it on the sub-frame's
    if (ft < T.trapped - K_CUT_LEAD) {
      const u = minJerk(seg(t, T.oh - 0.6, T.trapped)) * K_PUSH;
      const pos = b1.pos.clone().lerp(head, u);
      return { pos, tgt: b1.tgt, fov: P ? 50 : 40, ap: 0.008, focus: pos.distanceTo(sk) + 0.2 };
    }
    if (ft < T.it3 - K_CUT_LEAD) {
      const u = minJerk(seg(t, T.trapped - K_CUT_LEAD, T.boxEnd + 0.4));
      const f = P ? K_B2_FOV.port : K_B2_FOV.land;
      return { pos: b2.pos, tgt: b2.tgt, fov: lerp(f[0], f[1], u), ap: 0.0, focus: 360 };
    }
    const u = minJerk(seg(t, T.it3 - K_CUT_LEAD, T.handsEnd));
    const pos = b3.pos.clone().lerp(sk.clone().add(V(0, 1.3, 0)), -K_B3_SETTLE * (1 - u));
    return { pos, tgt: b3.tgt, fov: P ? 48 : 38, ap: 0.008, focus: pos.distanceTo(sk) + 0.1 };
  }
  // C: the lookout and her figure on the beach, the boxed mind over the sea behind (16:9: the head left, the
  // mind upper right; 9:16: the mind above the head); push in on the skull, down the spine, settle as he stands
  const st = W.st;
  const u = C_EASE(seg(t, T.are - 0.12, T.skull + 0.5));
  const w = minJerk(seg(t, T.skullEnd + C_PULL[0], T.standEnd + C_PULL[1]));
  const head = st.at(0.05, 1.3, 0);
  // 9:16: stand on the line from the mind through the head, so the mind hangs above it
  const onLine = (d: number, up: number) => {
    const dir = head.clone().sub(MIND_AT.centre).setY(0).normalize();
    return head.clone().addScaledVector(dir, d).setY(head.y - 1.3 + up);
  };
  const c0 = P ? { pos: onLine(4.6, 1.75), tgt: aim(onLine(4.6, 1.75), head, 3) } : { pos: st.at(1.4, 0.85, 3.4), tgt: aimYaw(st.at(1.4, 0.85, 3.4), -22, 4) };
  const c1 = P ? { pos: onLine(2.6, 1.78), tgt: aim(onLine(2.6, 1.78), head, 5) } : { pos: st.at(1.15, 1.0, 1.95), tgt: aimYaw(st.at(1.15, 1.0, 1.95), -19, 3) };
  const c3 = endCam(st, P);
  // the pull-back's distance from the head grows geometrically (each frame the picture shrinks by the same factor,
  // so the move isn't all at its start, where the lens is close), its direction turning on the same clock
  const o1 = c0.pos.clone().lerp(c1.pos, u).sub(head);
  const o3 = c3.pos.clone().sub(head);
  const r = o1.length() * Math.pow(o3.length() / o1.length(), w);
  const pos = o1.clone().normalize().lerp(o3.clone().normalize(), w).normalize().multiplyScalar(r).add(head);
  const tgt = c0.tgt.clone().lerp(c1.tgt, u).lerp(c3.tgt, w);
  tgt.y -= Math.sin(Math.PI * w) * C_AIM_DIP;
  const fov = lerp(lerp(P ? 46 : 34, P ? 44 : 32, u), c3.fov, w);
  return { pos, tgt, fov, ap: 0.008, focus: pos.distanceTo(head) };
}
/** a look target from `pos` at a compass yaw (deg; 0 = toward -z, - = to the left) and pitch (deg) */
function aimYaw(pos: THREE.Vector3, yaw: number, pitch: number) {
  const y = (yaw * Math.PI) / 180;
  const p = (pitch * Math.PI) / 180;
  return pos.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)).multiplyScalar(3));
}
/** a look target from `pos` toward `at`, tipped up by `pitch` degrees */
function aim(pos: THREE.Vector3, at: THREE.Vector3, pitch: number) {
  const d = at.clone().sub(pos);
  return pos.clone().add(d).add(new THREE.Vector3(0, Math.tan((pitch * Math.PI) / 180) * d.length(), 0));
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    T = br1Times(ctx);
    const cin = ctx.cin;
    await Promise.all([signalsReady(), codexReady()]);
    const shore = new PsShore(cin, {});
    ctx.group.add(shore.group);
    const st = new DiagramStage(cin, shore);
    ctx.group.add(st.group);
    W = { shore, st } as World;
    // ---- the ship, and the mind it folds into (builder B), its box and labels
    W.ship = new LatticeShip(cin);
    ctx.group.add(W.ship.group);
    W.box = new MindBox(cin, mindCentre(1), BOX_PAD.clone().multiplyScalar(MIND_AT.half));
    ctx.group.add(W.box.group);
    W.boxLabel = new LatticeLabel(cin, BR1.box, BOX_LABEL.size);
    ctx.group.add(W.boxLabel.group);
    // ---- the year card: 1 Reed (builder A's glyph) + 1519 on the front, TODAY on the back
    W.cardY = sandY(shore, CARD_AT.x, CARD_AT.z);
    W.card = new THREE.Group();
    W.card.position.set(CARD_AT.x, W.cardY, CARD_AT.z);
    W.card.scale.setScalar(CARD_AT.scale);
    ctx.group.add(W.card);
    W.front = reedCard(cin);
    W.card.add(W.front.root);
    W.frontTag = tagCard(cin, BR1.yearCard.front, { band: CODEX.white, size: 9, seed: 301 });
    W.card.add(W.frontTag.root);
    W.back = new CodexCard(cin, {
      box: [-31, 0, 31, 88],
      res: 9,
      seed: 302,
      paint(pen) {
        const frame = rrect(-29, 2, 29, 86, 3);
        pen.fill(frame, CODEX.turquoise);
        pen.fill(rrect(-24, 7, 24, 81, 2), CODEX.white);
        pen.ink(frame, 1.5, true);
        pen.ink(rrect(-24, 7, 24, 81, 2), 0.7, true);
        pen.text(BR1.yearCard.back, 0, 46, 15, { font: '800 {S}px "Big Shoulders Display"' });
      },
    });
    W.card.add(W.back.root);
    // ---- the phone in the brazier: the fire becomes the cool glow of a screen
    const phoneOutline = (() => {
      const o: THREE.Vector2[] = [];
      const w = 0.16;
      const h = 0.3;
      const r = 0.022;
      const corner = (cx: number, cy: number, a0: number) => {
        for (let i = 0; i <= 6; i++) o.push(new THREE.Vector2(cx + Math.cos(a0 + (i / 6) * (Math.PI / 2)) * r, cy + Math.sin(a0 + (i / 6) * (Math.PI / 2)) * r));
      };
      corner(w / 2 - r, h - r, 0);
      corner(-w / 2 + r, h - r, Math.PI / 2);
      corner(-w / 2 + r, r, Math.PI);
      corner(w / 2 - r, r, (3 * Math.PI) / 2);
      return o;
    })();
    W.phone = new PaperPiece(cin, {
      outline: phoneOutline,
      thick: 0.008,
      px: 3200,
      seed: 311,
      draw: (c, u) => {
        c.fillStyle = CODEX.obs;
        c.fillRect(0, 0, u.w, u.h);
        c.fillStyle = '#2B3442';
        c.fillRect(u.x(-0.068), u.y(0.282), u.s(0.136), u.s(0.262));
      },
      glow: (c, u) => {
        // the screen: a cool page of light with a feed's grey lines
        const g = c.createLinearGradient(0, u.y(0.282), 0, u.y(0.02));
        g.addColorStop(0, '#E6EEF8');
        g.addColorStop(1, '#AFC2D8');
        c.fillStyle = g;
        c.fillRect(u.x(-0.068), u.y(0.282), u.s(0.136), u.s(0.262));
        c.fillStyle = 'rgba(40,50,64,0.55)';
        for (let i = 0; i < 6; i++) {
          c.fillRect(u.x(-0.055), u.y(0.255 - i * 0.04), u.s(0.03), u.s(0.03));
          c.fillRect(u.x(-0.018), u.y(0.252 - i * 0.04), u.s(0.07 - (i % 2) * 0.02), u.s(0.007));
          c.fillRect(u.x(-0.018), u.y(0.238 - i * 0.04), u.s(0.05), u.s(0.006));
        }
      },
      contour: 0.003,
    });
    ctx.group.add(W.phone.root);
    W.screen = new THREE.PointLight(SCREEN_LIGHT.color, 0, 14, 1.4);
    W.screen.position.set(0, 1.2, 0.1);
    ctx.group.add(W.screen);
    // ---- the skeptic (builder A) with his three scrolls; the lookout (C) with hers
    W.skeptic = new CodexFigure(cin, 'skeptic').listen(voiceWords(ctx.clock, 'skeptic'));
    ctx.group.add(W.skeptic.root);
    const sk = findLine(ctx, 'br1', BR1_LINES.program);
    const wt = (from: number, to: number) => (sk ? sk.words.filter((w) => w.t0 >= from - 0.01 && w.t0 <= to + 0.01).map((w) => w.t0) : []);
    W.skeptic.speak(T.oh, T.programEnd + 0.15, { words: wt(T.oh, T.program) });
    W.skeptic.speak(T.trapped - 0.22, T.boxEnd + 0.15, { words: wt(T.trapped - 0.3, T.box) });
    W.skeptic.speak(T.it3, T.handsEnd + 0.1, { kind: 'laugh', words: wt(T.it3, T.hands) });
    W.lookout = new CodexFigure(cin, 'lookout').listen(voiceWords(ctx.clock, 'lookout'));
    ctx.group.add(W.lookout.root);
    const lk = findLine(ctx, 'br1', BR1_LINES.skull);
    W.lookout.speak(T.are, T.skullEnd + 0.1, { words: lk?.words.slice(0, 6).map((w) => w.t0) });
    W.lookout.speak(T.signals, T.standEnd + 0.1, { words: lk?.words.slice(6).map((w) => w.t0) });
    void norm;
  },

  update(ctx, sub: SubFrame) {
    lensPlanes(ctx.cin, LENS.shoreFar); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    const beach = s !== 'C';
    // ---- the year card turns over; the fire dies; the phone rises in the brazier
    const fk = flipK(t);
    W.card.rotation.y = fk * Math.PI;
    W.card.position.y = W.cardY + Math.sin(Math.PI * fk) * 0.05;
    W.front.set({ pos: V(0, 0.2, 0), lift2: 0.1 });
    W.frontTag.set({ pos: V(0, 0, 0.004), scale: 1, lift2: 0.1 });
    W.back.set({ pos: V(0, 0, -0.008), yaw: Math.PI, lift2: 0.12 });
    W.card.visible = s === 'A';
    const pk = phoneK(t);
    W.phone.root.position.set(0.02, lerp(0.3, 0.6, Math.min(1, pk)), 0.05);
    W.phone.root.rotation.set(-0.12, 0.25, 0.04);
    W.phone.root.visible = pk > 0.001 && beach;
    W.phone.setGlow(1.6 * smooth(seg(t, T.later, T.later + 0.5)));
    const screenK = smooth(seg(t, T.later, T.later + 0.8));
    W.screen.intensity = SCREEN_LIGHT.intensity * screenK;
    // ---- the ship on the horizon; the fold into the mind; the box and the labels
    const k = foldK(t);
    W.ship.update(t, { draw: 1, glow: mindGlowAt(s, t) + 0.25 * Math.sin(Math.PI * k), toMind: k, pos: MIND_AT.shipPos(k), scale: MIND_AT.scale, heading: MIND_AT.heading, light: s === 'S' || s === 'M' || s === 'K' ? SEA_SHIPLIGHT : 0.8, construction: FOLD_CONS.flare * Math.sin(Math.PI * k), farConstruction: FOLD_CONS.far });
    const bk = boxK(t);
    W.box.lines.set({ draw: bk, glow: (s === 'C' ? 0.7 : 0.9) + 0.6 * hit(t, T.box, 0.3) });
    W.box.group.visible = bk > 0 && (s === 'K' || s === 'C');
    const camPos = camFor(ctx, s, t, sub.frameT).pos;
    const mc = mindCentre(1);
    // the box's label sits on its top edge (the read-along is below)
    const boxTop = mc.clone().add(V(0, MIND_AT.half * BOX_PAD.y * 1.12, MIND_AT.half * BOX_PAD.z));
    W.boxLabel.set({ pos: boxTop, show: smooth(seg(t, T.box, T.box + 0.4)) * (s === 'K' || s === 'C' ? 1 : 0), face: camPos });
    // ---- the skeptic: scoffing, pointing at it, then waving his own hands
    const skY = sandY(W.shore, SKEPTIC_AT.x, SKEPTIC_AT.z);
    // each gesture is a performed move (anticipation, travel, a small overshoot and settle), keyed to its word
    const wave = move(t, T.it3 - 0.2, T.it3 + 0.22, { antic: 0.08, over: 0.06 }) * (1 - move(t, T.handsEnd + 0.15, T.handsEnd + 0.65));
    const pointing = move(t, T.trapped - 0.35, T.trapped + 0.08, { antic: 0.08, over: 0.05 }) * (1 - wave);
    const scoff = move(t, T.oh - 0.3, T.please + 0.05, { antic: 0.1, over: 0.08 }) * (1 - pointing) * (1 - wave);
    // "It doesn't even have hands!": a shake of the raised hand on each stressed word, dying away
    const wig = ([T.it3, T.even, T.hands] as number[]).reduce((a, w, i) => a + (i % 2 ? -1 : 1) * springKick(t, w - 0.04, 5, 0.45), 0) * wave;
    const base = FIGURE_POSES.idle;
    const lift = Math.max(pointing, wave);
    W.skeptic.pose({
      t,
      pos: V(SKEPTIC_AT.x, skY, SKEPTIC_AT.z),
      face: -1,
      lean: -0.06 * scoff + 0.03 * pointing,
      head: -0.1 * scoff,
      arm: [lerp(lerp(base.arm![0], 0.6, scoff), lerp(K_POINT[0], K_SHOW[0] + wig * K_SHAKE[0], wave / Math.max(lift, 1e-4)), lift), lerp(lerp(base.arm![1], 1.7, scoff), lerp(K_POINT[1], K_SHOW[1] - wig * K_SHAKE[1], wave / Math.max(lift, 1e-4)), lift)],
      backArm: [base.backArm![0], base.backArm![1]],
      stride: 0.16,
      hold: 'none',
      shieldPlant: 1,
      shieldAt: V(SKEPTIC_AT.x + SHIELD_AT.x, sandY(W.shore, SKEPTIC_AT.x + SHIELD_AT.x, SKEPTIC_AT.z + SHIELD_AT.z), SKEPTIC_AT.z + SHIELD_AT.z),
      lift2: 0.12,
    });
    W.skeptic.root.visible = s === 'K';
    // ---- C: the anatomy figure on the beach, and the lookout presenting it
    W.st.fig.update({
      t,
      stand: standK(t),
      pulses: pulses(),
      brain: smooth(seg(t, T.are, T.skull)),
      nerves: smooth(seg(t, T.signals - 0.3, T.signals + 0.3)) * 0.6,
      skullBox: seg(t, T.skull - 0.1, T.skull + 0.55),
      seat: true,
    });
    W.st.group.visible = s === 'C';
    const L = STAGE.lookout;
    const present = smooth(seg(t, T.are - 0.3, T.are + 0.2));
    W.lookout.pose({ ...FIGURE_POSES.point, t, pos: V(L.x, sandY(W.shore, L.x, L.z), L.z), face: 1, arm: [lerp(0.2, 1.05, present), lerp(0.4, 0.15, present)], head: 0.05, lift2: 0.1 });
    W.lookout.root.visible = s === 'C';
    // ---- lights: her pool of warm light on the drawing (C); otherwise the fire and the screen
    if (s === 'C') W.st.aimKey(W.st.at(1.0, 2.6, 2.6), W.st.at(-0.4, 0.75, 0), 26, 0.42, 0.7);
    else W.st.key.intensity = 0;
    // ---- camera, then the world (A's shore updates after the shot)
    const cam = camFor(ctx, s, t, sub.frameT);
    const kick = s === 'K' ? dip(t, T.box, K_BOX_DIP) : V(0, 0, 0);
    cin.shot(cam.pos.clone().add(kick), cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
    // over the sea shots the moon and the ship's light on the foam stay low, so the read-along keeps its contrast
    const sea = s === 'S' || s === 'M' || s === 'K';
    W.shore.update(cin, { t, fire: fireK(t), moon: sea ? SEA_MOON : 1, glade: GLADE, sparks: fireK(t), smoke: 0.5, ship: W.ship.lightInfo() });
    gradeShore(cin, { exposure: GRADE.exposure, vignette: GRADE.vignette, bloom: GRADE.bloom, warm: lerp(1, 0.4, screenK) });
  },

  shutter: 0.5,

  hud(ctx, t) {
    const cin = ctx.cin;
    const s = shotAt(t);
    W.ship.drawGlow(cin, mindHaloAt(s, t));
    if (s === 'K' || s === 'C') W.box.lines.drawGlow(cin, s === 'C' ? 0.35 : 0.5);
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    // 9:16: the scoff has gone before the skull line takes the sky (it rose off the top of the frame as it left)
    const gone = P && C_LYRIC_P_ON ? { goneBy: T.are - C_LYRIC_P_GONE } : {};
    return { ...lyricLook(P, shotAt(t)), ...gone };
  },
};
function lyricLook(P: boolean, s: ReturnType<typeof shotAt>): LyricLook {
  if (s === 'C') return { ...VOICES, place: P ? (C_LYRIC_P_ON ? (R10_SKY ? C_LYRIC_P_R10 : C_LYRIC_P) : 0.86) : C_LYRIC.place, x: P ? 0.5 : R9_TOE ? C_TOE_X : C_LYRIC.x, width: P ? undefined : 0.5 };
  // his whole scoff in the sky band (16:9 too: low, it ran over the brazier's phone and across his own legs);
  // 9:16: the tall frame's lower half is the bright paper sea; the words sit in the dark sky band instead
  if (s === 'K') return { ...VOICES, place: P ? PORTRAIT_SKY : SCOFF_SKY, x: P ? 0.5 : SCOFF_X };
  return { ...VOICES, place: P ? PORTRAIT_SKY : 'low' };
}
export default section;
