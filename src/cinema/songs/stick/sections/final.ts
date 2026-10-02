import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, hash, hit, shake, clamp01 } from '../../../kit/anim.ts';
import { callout } from '../../../hud.ts';
import { VOICES } from '../look.ts';
import { FINAL } from '../copy.ts';
import { PS } from '../palette.ts';
import { finalTimes } from './final-time.ts';
import type { ChorusTimes } from './ch2-time.ts';
import { NightBoard } from './final-board.ts';
import { LatticeShip, SHIP } from '../../../heroes/ps-ship.ts';
import { StickSet, AllowedCards, arriveAt, type StickSpec } from '../../../heroes/ps-stick.ts';
// STAND-INS until builder A's ps-shore/ps-codex land (see final-standin.ts)
import { StandinShore, StandinFigure, WATERLINE } from './final-standin.ts';

/**
 * FINAL CHORUS · 205.0–229.3 · the whole world is the board (builder D).
 * Storyboard: docs/storyboard-08.md (FINAL CHORUS). Book: Ch. 6, "the less you
 * know the rules … the more an intelligent opponent can attack you in ways
 * that would leave you saying 'how was that allowed?'", and the chapter's last
 * page (the big boat on the horizon carried the guns anyway).
 *
 * Shots (chosen by frame time, keyed to the sung words in final-time.ts):
 *   A  205.0 → "Point"²-B_LEAD   back on the beach at night: warriors at the lit circle's edge facing the
 *                                dark sea, the mind glowing on the horizon; on "stick" a ruled line from the
 *                                dark sea strikes one; on "fall" his ink un-draws and he tips
 *                                                      "Point a stick (and you fall)"
 *   B  → "You"-C_LEAD            a closer, higher angle: two lines from two dark angles strike two more at once
 *                                                      "Point a stick (and you're gone)"
 *   C  → "How"¹-D_LEAD           THE PULL-BACK: from the skeptic sharpening by the fire, up and up, until the
 *                                lit circle is one square of firelight on a vast dark board ruled in lattice
 *                                light (it draws itself outward; it flares on "game": the game was on)
 *                                                      "You didn't know it was allowed / … the game was on"
 *   D  → "You"³-E_LEAD           the camera tilts to the horizon: HOW WAS THAT ALLOWED? lies huge across the
 *                                board, the mind behind it; each word struck by a line from the mind
 *                                                      "How was that allowed?" ×2
 *   E  → "allowed"³ + BLACK_LAG  holding high: tiny ruled lines rule themselves toward the circle from every
 *                                side and arrive on the last "allowed"
 *                                                      "You can't dodge what you don't understand / How was that allowed?"
 *   X  → end                     cut to black (the outro fades up out of it)
 * Words: copy.ts FINAL. Word times: final-time.ts (ch2-time.ts helpers). Edit map: ../EDIT.md (D block).
 */

// ---------------------------------------------------------------- tweakables
/** shot starts: this long before their word (s) */
const B_LEAD = 0.12;
const C_LEAD = 0.12;
const D_LEAD = 0.1;
const E_LEAD = 0.25;
/** the cut to black lands this long after the last "allowed" starts */
const BLACK_LAG = 0.0;
/** a stick takes this long to rule itself from the dark to its target (it starts this long before "stick") */
const STICK_RULE = 0.38;
/** unInk runs from "and" to this long after "fall"/"gone" (the tip lands on the word) */
const UNINK_TAIL = 0.45;
/** the lit circle (stand-in world: fire bowl at the origin, sea toward -z) */
const CIRCLE_R = 5.2;
/** the warriors at the circle's edge (x, z), facing the sea; who's struck in A and B */
const WARRIORS: [number, number][] = [
  [-3.6, -3.4],
  [-1.3, -4.6],
  [1.2, -4.8],
  [3.4, -3.6],
  [4.6, -1.6],
];
const A_VICTIM = 1;
const B_VICTIMS = [2, 3];
/** where the A/B sticks come from (out over the dark sea) */
const STICK_FROM = [new THREE.Vector3(9, 5, -95), new THREE.Vector3(-30, 3, -80), new THREE.Vector3(40, 6, -90)];
/** the skeptic by the fire (the same place as the outro) */
const SKEPTIC_AT = new THREE.Vector3(1.05, 0, 0.15);
/** the mind on the horizon (builder B's ship at toMind = 1, where the ship was): the brain's centre and its
 *  half-length (m); it brightens through the final */
const MIND_AT = new THREE.Vector3(14, 26, -230);
const MIND_HALF = 24;
const MIND_SCALE = MIND_HALF / SHIP.brainScale;
/** the board: one square's side (m) (the circle fits in one square) and how far the ruling reaches */
const SQUARE = 12;
const BOARD_R = 1600;
/** C: the ruling starts drawing itself this long after "You"¹, reaching REVEAL_AT_GAME of the board by "game", all of it by "on" */
const REVEAL_LAG = 0.7;
const REVEAL_AT_GAME = 0.18;
/** C: the camera's rise (m) and how long after "on" it settles */
const RISE_H = 165;
/** D: the words on the board: letter height (m), where they lie (centre), and the line that strikes each */
const HOW_SIZE = 24;
const HOW_SIZE_P = 30;
const HOW_AT = new THREE.Vector3(0, 0.3, -95);
const HOW_AT_P = new THREE.Vector3(0, 0.3, -80);
/** E: the converging lines: how many, the ring they start from (m), and their core width (px at 1080) */
const CONVERGE_N = 30;
const CONVERGE_R: [number, number] = [260, 900];
const CONVERGE_W = 1.6;
/** A/B: the sticks' travel time (s) and core width (px at 1080) */
const STICK_W = 2.4;
/** cameras (16:9 / 9:16) */
const CAM = {
  a: { pos: new THREE.Vector3(-0.6, 1.05, 8.2), tgt: new THREE.Vector3(0.4, 1.5, -12), fov: 40 },
  aP: { pos: new THREE.Vector3(-0.4, 1.2, 9.5), tgt: new THREE.Vector3(0.6, 2.2, -12), fov: 56 },
  b: { pos: new THREE.Vector3(4.2, 2.6, 2.4), tgt: new THREE.Vector3(2.2, 1.1, -4.4), fov: 38 },
  bP: { pos: new THREE.Vector3(4.0, 2.8, 3.4), tgt: new THREE.Vector3(2.3, 1.2, -4.4), fov: 52 },
  c0: { pos: new THREE.Vector3(2.4, 1.6, 2.9), tgt: new THREE.Vector3(0.9, 0.6, 0.0), fov: 38 },
  c0P: { pos: new THREE.Vector3(2.4, 1.9, 3.6), tgt: new THREE.Vector3(0.9, 0.7, 0.0), fov: 50 },
  /** the top of the rise: almost straight down on the lit square */
  c1: { pos: new THREE.Vector3(0, RISE_H, 26), tgt: new THREE.Vector3(0, 0, -6), fov: 40 },
  c1P: { pos: new THREE.Vector3(0, RISE_H * 1.15, 30), tgt: new THREE.Vector3(0, 0, -10), fov: 52 },
  /** D/E: tilted to the horizon over the words */
  d: { pos: new THREE.Vector3(0, 150, 84), tgt: new THREE.Vector3(0, 0, -150), fov: 42 },
  dP: { pos: new THREE.Vector3(0, 175, 110), tgt: new THREE.Vector3(0, 0, -120), fov: 58 },
};
/** grade */
const GRADE = { exposure: 1.0, vignette: 0.5, bloom: 0.42, grain: 0.065 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'X';
interface World {
  shore: StandinShore;
  skeptic: StandinFigure;
  warriors: StandinFigure[];
  mind: LatticeShip;
  sticks: StickSet;
  board: NightBoard;
  how: AllowedCards;
  converge: StickSet;
  conv: { from: THREE.Vector3; to: THREE.Vector3; start: number }[];
}
let W: World;
let T: ChorusTimes;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function shotAt(t: number): Shot {
  if (t < T.point2 - B_LEAD) return 'A';
  if (t < T.you1 - C_LEAD) return 'B';
  if (t < T.how1 - D_LEAD) return 'C';
  if (t < T.you3 - E_LEAD) return 'D';
  if (t < T.allowedQ3 + BLACK_LAG) return 'E';
  return 'X';
}
const warriorAt = (i: number) => V(WARRIORS[i][0], 0, WARRIORS[i][1]);
const chestOf = (i: number) => warriorAt(i).add(V(0, 1.15, 0));
/** the A/B sticks: [from, to, start, arrive] */
function sticks(): { from: THREE.Vector3; to: THREE.Vector3; t0: number; t1: number; victim: number; inkFrom: number; inkTo: number }[] {
  return [
    { from: STICK_FROM[0], to: chestOf(A_VICTIM), t0: T.stick1 - STICK_RULE, t1: T.stick1, victim: A_VICTIM, inkFrom: T.and1, inkTo: T.fall + UNINK_TAIL },
    { from: STICK_FROM[1], to: chestOf(B_VICTIMS[0]), t0: T.stick2 - STICK_RULE, t1: T.stick2, victim: B_VICTIMS[0], inkFrom: T.and2, inkTo: T.gone + UNINK_TAIL },
    { from: STICK_FROM[2], to: chestOf(B_VICTIMS[1]), t0: T.stick2 - STICK_RULE + 0.06, t1: T.stick2 + 0.06, victim: B_VICTIMS[1], inkFrom: T.and2 + 0.06, inkTo: T.gone + UNINK_TAIL + 0.06 },
  ];
}
/** the A/B sticks as builder B's specs: each ARRIVES on its "stick" */
const abSpecs = (): StickSpec[] =>
  sticks().map((st) => arriveAt({ from: st.from, to: st.to, at: st.t1, dur: STICK_RULE, hold: 0.9, fade: 0.5, width: STICK_W }));
/** E: the converging lines, all arriving on the last "allowed" */
const convSpecs = (): StickSpec[] =>
  W.conv.map((c) => {
    const st = lerp(T.you3 - 0.2, T.dont, c.start);
    return { from: c.from, to: c.to, t0: st, dur: T.allowedQ3 - st, hold: 2, fade: 0.3, width: CONVERGE_W, flash: 0.8 };
  });
const unInkOf = (t: number, i: number) => {
  for (const s of sticks()) if (s.victim === i) return smooth(seg(t, s.inkFrom, s.inkTo));
  return 0;
};
/** C: the rise 0..1 (from "You"¹ to just after "on") */
const riseK = (t: number) => easeInOutCubic(seg(t, T.you1 - C_LEAD, T.onEnd + 0.1));
/** D: the tilt to the horizon 0..1 */
const tiltK = (t: number) => easeInOutCubic(seg(t, T.how1 - D_LEAD, T.how2 + 0.3));
const revealK = (t: number) => {
  const a = smooth(seg(t, T.you1 + REVEAL_LAG, T.game)) * REVEAL_AT_GAME;
  const b = smooth(seg(t, T.game, T.on + 0.6));
  return a + (1 - REVEAL_AT_GAME) * b;
};

function howState(P: boolean) {
  return {
    hits: [T.how2, T.was2, T.that2, T.allowedQ2],
    show: T.how1 - 0.1,
    hide: T.what,
    layout: { centre: P ? HOW_AT_P : HOW_AT, size: P ? HOW_SIZE_P : HOW_SIZE, pose: 'lie' as const, stack: P, gap: 0.1 },
    from: [MIND_AT, MIND_AT, MIND_AT, MIND_AT],
    travel: 0.24,
    surface: 'none' as const,
    glow: 1.2,
  };
}

// ---------------------------------------------------------------- cameras
function camFor(ctx: SectionCtx, s: Shot, t: number) {
  const P = ctx.cin.portrait;
  if (s === 'A') {
    const c = P ? CAM.aP : CAM.a;
    const push = smooth(seg(t, T.t0, T.point2 - B_LEAD));
    const tgtV = chestOf(A_VICTIM);
    const pos = c.pos.clone().lerp(tgtV, push * 0.22);
    const tgt = c.tgt.clone().lerp(tgtV, push * 0.25);
    const kick = hit(t, T.stick1, 0.18);
    return { pos: pos.add(shake(t, 0.03 * kick, 3)), tgt, fov: c.fov, focus: pos.distanceTo(chestOf(A_VICTIM)), ap: 0.03 };
  }
  if (s === 'B') {
    const c = P ? CAM.bP : CAM.b;
    const u = smooth(seg(t, T.point2 - B_LEAD, T.you1));
    const pos = c.pos.clone().add(V(-0.4, 0.2, 0.3).multiplyScalar(u));
    const kick = hit(t, T.stick2, 0.18);
    const mid = chestOf(B_VICTIMS[0]).lerp(chestOf(B_VICTIMS[1]), 0.5);
    return { pos: pos.add(shake(t, 0.03 * kick, 5)), tgt: c.tgt, fov: c.fov, focus: pos.distanceTo(mid), ap: 0.03 };
  }
  // C, D, E: one continuous crane: up off the skeptic, up and up, then tilted to the horizon
  const c0 = P ? CAM.c0P : CAM.c0;
  const c1 = P ? CAM.c1P : CAM.c1;
  const d = P ? CAM.dP : CAM.d;
  const r = riseK(t);
  // a rise that accelerates (an exponential climb reads as "up and up")
  const h = Math.pow(r, 2.2);
  const pos = c0.pos.clone().lerp(c1.pos, h);
  pos.x = lerp(c0.pos.x, c1.pos.x, smooth(r));
  pos.z = lerp(c0.pos.z, c1.pos.z, smooth(r));
  const tgt = c0.tgt.clone().lerp(c1.tgt, smooth(r));
  let fov = lerp(c0.fov, c1.fov, r);
  const k = tiltK(t);
  pos.lerp(d.pos, k);
  tgt.lerp(d.tgt, k);
  fov = lerp(fov, d.fov, k);
  // E: a slow descent toward the circle as the lines close in
  const e = smooth(seg(t, T.you3 - E_LEAD, T.allowedQ3));
  pos.lerp(V(0, 95, 46), e * 0.55);
  tgt.lerp(V(0, 0, -40), e * 0.5);
  const focus = s === 'C' && r < 0.4 ? pos.distanceTo(SKEPTIC_AT) : pos.distanceTo(tgt.clone().lerp(V(0, 0, 0), 0.6));
  return { pos, tgt, fov, focus, ap: r < 0.3 && s === 'C' ? 0.02 : 0.0 };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = finalTimes(ctx);
    const env = ctx.cin.envMap;
    const shore = new StandinShore(env);
    ctx.group.add(shore.group);
    const skeptic = new StandinFigure('skeptic', env, 0, 1.75);
    skeptic.group.position.copy(SKEPTIC_AT);
    ctx.group.add(skeptic.group);
    const warriors = WARRIORS.map((_, i) => {
      const f = new StandinFigure('warrior', env, i, 1.7 + 0.08 * hash(i * 3.3));
      f.group.position.copy(warriorAt(i));
      ctx.group.add(f.group);
      return f;
    });
    const mind = new LatticeShip(ctx.cin);
    ctx.group.add(mind.group);
    const sticksM = new StickSet(ctx.cin, 3);
    ctx.group.add(sticksM.group);
    const board = new NightBoard({ square: SQUARE, centre: V(0, 0, 0), radius: BOARD_R, y: 0.06 });
    ctx.group.add(board.mesh);
    const how = new AllowedCards(ctx.cin, { words: FINAL.how });
    await how.ready;
    ctx.group.add(how.group);
    const converge = new StickSet(ctx.cin, CONVERGE_N);
    ctx.group.add(converge.group);
    const conv = Array.from({ length: CONVERGE_N }, (_, i) => {
      const a = (i / CONVERGE_N) * Math.PI * 2 + 0.3 * hash(i * 1.7);
      const R = lerp(CONVERGE_R[0], CONVERGE_R[1], hash(i * 4.1));
      const from = V(Math.cos(a) * R, 2 + 10 * hash(i * 2.9), Math.sin(a) * R);
      const to = V(Math.cos(a) * CIRCLE_R * 0.9, 1.0, Math.sin(a) * CIRCLE_R * 0.9);
      return { from, to, start: hash(i * 6.3) };
    });
    W = { shore, skeptic, warriors, mind, sticks: sticksM, board, how, converge, conv };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const P = cin.portrait;
    const s = shotAt(sub.frameT);
    W.shore.update(t, { fire: 1, moon: 1 });
    W.skeptic.update(t, { sit: true, facing: Math.PI });
    W.warriors.forEach((w, i) => w.update(t, { unInk: unInkOf(t, i) }));
    W.mind.update(t, { toMind: 1, glow: 0.7 + 0.5 * smooth(seg(t, T.you1, T.how2)), pos: MIND_AT.clone().addScaledVector(SHIP.brainCentre, -MIND_SCALE), scale: MIND_SCALE, heading: -0.35, light: 0 });
    // the A/B sticks
    W.sticks.update(t, s === 'A' || s === 'B' ? abSpecs() : []);
    // the board
    const flare = hit(t, T.game, 0.35);
    W.board.update({ reveal: s === 'A' || s === 'B' ? 0 : revealK(t), glow: 1 + 1.6 * flare, dark: smooth(seg(t, T.you1 + 0.5, T.on)), fire: smooth(seg(t, T.know1, T.game)) });
    // the words: the quick line drops the cards onto the board, the held line strikes each on its word
    W.how.group.visible = s === 'D' || s === 'E';
    if (W.how.group.visible) W.how.update(t, howState(P));
    // E: the converging lines (all arrive on the last "allowed")
    W.converge.update(t, s === 'E' ? convSpecs() : []);
    const cam = camFor(ctx, s, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    cin.grade.exposure = GRADE.exposure;
    cin.grade.vignette = GRADE.vignette;
    cin.grade.bloom = GRADE.bloom;
    cin.grade.grain = GRADE.grain;
    cin.grade.flash = 0.25 * flare * (s === 'C' ? 1 : 0);
    cin.grade.flashColor = [0.6, 0.75, 1.0];
    if (s === 'X') cin.grade.fade = 1;
    cin.scene.background = new THREE.Color(PS.night).multiplyScalar(0.05);
    void clamp01;
    void WATERLINE;
  },

  shutter: (ctx, t) => (shotAt(t) === 'C' ? 0.3 : 0.5),

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.7 : 1.45;
    // the lattice halos (builder B's heroes)
    W.mind.drawGlow(cin, 0.9);
    if (s === 'A' || s === 'B') W.sticks.drawGlow(cin, t, abSpecs());
    if (s === 'D' || s === 'E') W.how.drawGlow(cin, t);
    if (s === 'E') W.converge.drawGlow(cin, t, convSpecs(), 0.7);
    if (s === 'C' || s === 'D') {
      // the lit square and the board, named once the rise has made them readable
      const a = smooth(seg(t, T.game - 0.2, T.game + 0.4)) * (1 - smooth(seg(t, T.how2 - 0.3, T.how2 + 0.2)));
      if (a > 0.01) {
        const p = cin.project(V(0, 0, 0));
        const ring = Math.max(20, Math.abs(cin.project(V(SQUARE / 2, 0, 0)).x - p.x));
        callout(c, p.x, p.y, ring, p.x + (P ? 140 : 260), p.y + (P ? -220 : -150), FINAL.circle.label, FINAL.circle.sub, a, PS.fire, k);
        const q = cin.project(W.board.squareAt(-3, -3));
        callout(c, q.x, q.y, 12, q.x - (P ? 60 : 200), q.y - (P ? 160 : 90), FINAL.board.label, FINAL.board.sub, a, PS.lattice, k);
      }
    }
    if (s === 'D') {
      const a = smooth(seg(t, T.how2 + 0.4, T.was2 + 0.2)) * (1 - smooth(seg(t, T.you3 - 0.6, T.you3)));
      const m = cin.project(MIND_AT);
      if (a > 0.01 && m.visible) callout(c, m.x, m.y, 60, m.x + (P ? -40 : 220), m.y - (P ? -170 : 60), FINAL.mind.label, FINAL.mind.sub, a, PS.lattice, k);
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    if (s === 'A' || s === 'B') return { ...VOICES, place: P ? 0.82 : 'low', pulse: 0.8 };
    if (s === 'C') return { ...VOICES, place: P ? 0.84 : 'low', pulse: 0.7 };
    if (s === 'D') return { ...VOICES, place: P ? 0.86 : 'low', mode: 'quiet', pulse: 0.6 };
    if (s === 'E') return { ...VOICES, place: P ? 0.84 : 'low', pulse: 0.8 };
    return { ...VOICES, place: 'mid', pulse: 0.5 };
  },
};
export default section;
