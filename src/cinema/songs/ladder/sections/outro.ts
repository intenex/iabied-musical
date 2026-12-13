import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { spokenLook } from '../look.ts';
import { smooth, seg, hit } from '../../../kit/anim.ts';
import { levelShot } from '../../../heroes/ld-night.ts';
import type { LadderState } from '../../../heroes/ld-ladder.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { Coda, codaCam, codaCuts, DOWN_LAND, FOOT_LAMP_P } from './e-coda.ts';
import { ease, dip, kickAt } from './cam.ts';
import { World } from './e-world.ts';
import { Verdict } from './e-verdict.ts';

/**
 * OUTRO · 178.27–207.21 · CLIMB DOWN (builder E). Storyboard: docs/storyboard-17.md › OUTRO. Brief:
 * docs/book/17-ladder-in-the-dark.md (Ch. 12: "the easy call is that at some point, if people keep climbing this
 * ladder, humanity will not survive. When is a hard call."; "we need to back off"; Ch. 13 fn vi: the book asks only
 * that AI capabilities not be escalated further, so the first rungs, the AI we already have, stay lit).
 * The narrator speaks over a stomp once a bar. Shots (frame-time windows from E's word times, e-time.ts):
 *   O1 wide    178.27 → "Easy"      the world ladder in the rain as hook 3 left it, from the set roof's right; the
 *                                   verdict board hangs dark beside the TOP RUNG? column
 *   O2 easy    → "Hard"             in on the board: EASY CALL strikes on "Easy"; IF WE KEEP CLIMBING, WE DON'T MAKE
 *                                   IT. strikes word by word as he says it (No. 01's sort, in neon)
 *   O3 hard    → the swell          HARD CALL (a dashed tube, one letter that won't hold still); WHEN? on "when."
 *                                   strikes and only sputters, beside the `??`s it rhymes with
 *   O4 swell   189.25 → "Climb"     the great hit: every tube surges; pull back to the board and the whole ladder
 *   O5 down    "Climb down."        the beat stops. One thump: every sign above the first rungs goes dark; looking
 *                                   up from the set roof's edge at the crew on rung 7; on "down." they step down a
 *                                   rung; and for the first time in the film THE CAMERA TILTS DOWN: past the
 *                                   tower's foot, its transformers and their cables going down into the building,
 *                                   over the parapet into the street
 *   O6 coda    192.45 → 207.21      the stomp and the choir return: the street below, every window in lamplight, the
 *                                   people in them (e-coda.ts, e-rooms.ts); the camera climbs down in steps to the
 *                                   front door and the end card, the NOTICE plate, held to the last frame
 * Words: copy.ts › E_OUTRO (+ SHARED.verdict, SHARED.endCard). Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** the verdict board on its outrigger (ladder-local m: right of the TOP RUNG? column, between rungs 3 and 7) */
export const BOARD_AT = { x: 12.4, y: 5.4, z: 0.5 };
/** the outro's grade before "Climb down." (still hot), in the dark after it, and in the coda (warm) */
export const GRADE = {
  signs: { exposure: 1.02, bloom: 0.55, halation: 0.36, saturation: 1.08, contrast: 1.08, vignette: 0.45 },
  dark: { exposure: 1.0, bloom: 0.4, halation: 0.25, saturation: 1.0, contrast: 1.05, vignette: 0.5 },
  coda: { exposure: 1.0, bloom: 0.34, halation: 0.2, saturation: 1.02, contrast: 1.04, vignette: 0.42 },
};
/** THE END (sweep 10 round 8, second builder; critic 8 #8: the master stopped at full level, so the ending was the
 *  player's): the picture eases to black (the grade's `fade`, over the read-along too) with the music's own tail (the last chord falls ~25 dB from about 205.9 s).
 *  It starts `lead` s before the song's end (`T.end`) and is black on the last frame; the grain fades with it, so the
 *  black is clean. `?endfade=0` = no fade */
export const END_FADE = { on: !(typeof location !== 'undefined' && location.search.includes('endfade=0')), lead: 1.3 };
/** the first rungs after "Climb down.": how many stay lit, and how softly (the ladder's gain) */
export const FIRST_RUNGS = { n: 2, gain: 0.5 };
/** the crew's rung before "down." (hook 3 leaves them on 7), and when the rung above his hands goes out after "down." (s) */
const CREW_DOWN = { rung: 7, out: 0.75 };
/** the tilt down: when it starts after "down." (s), the shutter while it sweeps, where the camera stands looking up
 *  (street coords; it moves out over the parapet as it tilts, to the coda's first key), and the zoom (fov) on the crew.
 *  Sweep 9 (critic #4): `lead` 0.2 → 0.5, so the crew (now starting down on "Climb", DOWN_STEP) are a rung lower before
 *  the lens turns (its eased start barely moves while the last of them settles); at 0.2 the tilt outran their step and
 *  they slid up out of the frame, arms high, as if climbing on. With e-coda DOWN_LAND 2.8 the turn is still 3.2 s
 *  (9:16 peak ≈ 70 px a frame, as before) */
export const TILT = { lead: 0.5, shutter: 0.4, from: { x: 1.4, y: 37.7, z: 14.2 }, fovUp: { land: 17, port: 26 } };
/** "Climb down.": the crew start their step down this long after "Climb" (the thump), so their feet reach the rung
 *  below as "down." is said and they stand a rung lower by its end (sweep 9, critic #4: they started on "down." and
 *  first moved 0.4 s after it, so no one was seen arriving a rung lower before the tilt took them away) */
const DOWN_STEP = { lead: 0.15 };
/** the rain eases off for the end card (nothing crosses its text): from → to (s after the coda's step to the door) */
export const RAIN_END = { from: 201.0, to: 202.4, level: 0.08 };
/** 16:9: "Easy to call: if we keep climbing, we don't make it." is a quiet line (the kit's smaller plate) for its whole
 *  time on screen, since the board spells the statement out as it's said: from the cut to the board ("Easy" − 0.4)
 *  to `QUIET_TO` s before "Hard" (after the line has gone, before the next comes in). It went quiet at "if" and full
 *  again at "it." + 0.6, mid-line, and the plate jumped size in one frame both times (round 3) */
const QUIET_TO = 0.8;
/** the camera kick on each stomp (m) and on the swell (0: the swell's pull back carries the hit, a kick on top read
 *  as a jolt), and the thump on "Climb" */
const KICK = { stomp: 0.02, swell: 0, thump: 0.06, tau: 0.18 };
/** the calm pass (2026-10-23)
 *  SWELL     the pull back on the great hit continues from the hard call's framing (it cut to a framing 0.5 m away:
 *            a jump) and travels `back` m out and `side` m left, from `lead` s before the hit to `land` s before
 *            "Climb" (one min-jerk move; was 10 m in 1.47 s)
 *  the tilt down (TILT.lead after "down.") lands on the coda's reveal DOWN_LAND s after the coda's downbeat
 *            (e-coda.ts): one ≈2.6 s turn of the lens's pitch instead of a 0.6 s whip, the choir entering as the lit
 *            windows come into view */
const SWELL = { lead: 0.1, land: 0.05, back: 5.2, side: 2.0, aim: 3.2, pback: 5, pside: 1.0, paim: 1.7 };

/**
 * after "Climb": the first rungs, softly, and the few the crew is on (their soles and their hands; sweep 8: they hung in
 * the dark, nothing under their feet); the rung he leaves on "down." goes out behind him
 */
function litRungsDown(ft: number, T: ETimes): number[] {
  const crewTop = ft >= T.down + CREW_DOWN.out ? CREW_DOWN.rung - 1 : CREW_DOWN.rung;
  return Array.from({ length: 14 }, (_, k) => {
    const i = k + 1;
    return i <= FIRST_RUNGS.n || (i >= crewTop - 1 && i <= crewTop + 2) ? -1e9 : Infinity;
  });
}

interface St {
  T: ETimes;
  W: World;
  coda: Coda;
  board: Verdict;
}
const ST = new WeakMap<SectionCtx, St>();

type Cam = { p: [number, number, number]; tg: [number, number, number]; fov: number; ap: number; focus?: number };

function shotId(T: ETimes, ft: number) {
  if (ft < T.easy - 0.4) return 'wide';
  if (ft < T.hard - 0.5) return 'easy';
  if (ft < T.swell) return 'hard';
  if (ft < T.climbDown) return 'swell';
  if (ft < T.coda + DOWN_LAND) return 'down';
  return 'coda';
}

/** O1 in 9:16: where the wide aims across and how far back it starts (ladder-local m): the verdict board (4.7 m wide
 *  at BOARD_AT) whole through the push, the TOP RUNG? column and most of the ring at the left (sweep 2026-10-30 #42:
 *  aimed at 8.6 from 22 m, the board was cut by the right edge, EASY CAL / IF WE KEE) */
const WIDE_P = { x: 9.3, z: 24 };
/** 9:16, the EASY CALL / HARD CALL board (round 8, critic 8 #4): it sat against the frame's right edge with a fifth
 *  of the frame empty at its left for eleven seconds. The lens and its aim stand this far (m) to the right, so the
 *  board is centred; the swell's pull back keeps the shift (its move is the same move from 0.54 m to the right; easing
 *  the shift out inside it added a fifth to its speed). `?pframe=0` = 0 */
const BOARD_CENTRE_P = typeof location !== 'undefined' && location.search.includes('pframe=0') ? 0 : 0.54;
/** the camera before the coda, in ladder-local metres (z toward the set roof) */
function camera(T: ETimes, id: string, t: number, P: boolean): Cam {
  const B = BOARD_AT;
  switch (id) {
    case 'wide': {
      // from the set roof's right side: the whole lit ladder, the dark board beside it; a slow push (9:16: the TOP
      // RUNG? column and the whole board, WIDE_P)
      const e = smooth(seg(t, T.outroStart, T.easy));
      return P
        ? { p: [9.0 - 0.6 * e, -1.2 + 0.4 * e, WIDE_P.z - 1.5 * e], tg: [WIDE_P.x, 5.2, 0], fov: 50, ap: 0.03 }
        : { p: [9.5 - 0.8 * e, -2.6 + 0.4 * e, 22.5 - 1.5 * e], tg: [3.8, 4.6, 0], fov: 36, ap: 0.03 };
    }
    case 'easy':
    case 'hard':
    case 'swell': {
      // in on the board, the TOP RUNG? column at the left edge; drifting toward row 2 for the hard call; then the
      // great hit: from that framing, one pull back until the board and the whole ladder share the frame
      const e = smooth(seg(t, T.easy - 0.4, T.easy + 1.2));
      const d = smooth(seg(t, T.hard - 0.6, T.hard + 0.6));
      const w = ease(t, T.swell - SWELL.lead, T.climbDown - SWELL.land);
      return P
        ? { p: [B.x - 1.4 + BOARD_CENTRE_P - SWELL.pside * w, B.y + 0.2 - 0.6 * d - 0.6 * w, 14.0 - 3.0 * e + SWELL.pback * w], tg: [B.x - 0.6 + BOARD_CENTRE_P - SWELL.paim * w, B.y + 0.35 - 0.6 * d, 0], fov: 52, ap: 0.035 - 0.005 * w }
        : { p: [B.x - 2.4 - SWELL.side * w, B.y - 0.7 - 0.2 * d - 1.0 * w, 13.0 - 3.2 * e + SWELL.back * w], tg: [B.x - 1.2 - SWELL.aim * w, B.y - 0.35 - 0.2 * d + 0.1 * w, 0], fov: 38, ap: 0.035 - 0.005 * w };
    }
  }
  return { p: [0, 2, 20], tg: [0, 4, 0], fov: 40, ap: 0.03 };
}

/** "Climb down." from the set roof's north parapet: looking up at the crew on rung 7, then the first tilt down (world) */
function downCam(s: St, t: number, P: boolean) {
  const { T, W } = s;
  // the camera stays where the coda's descent begins (its first key), so the tilt hands over without a cut
  const c0 = codaCam(T, T.coda + DOWN_LAND, P);
  const u = ease(t, T.down + TILT.lead, T.coda + DOWN_LAND);
  const from = new THREE.Vector3(TILT.from.x, TILT.from.y, TILT.from.z);
  const pos = from.lerp(c0.pos, u).add(W.streetAt);
  const tgEnd = c0.tgt.clone().add(W.streetAt);
  const tgUp = W.local(0, 7.9, 0);
  // sweep the look direction by pitch (not a straight line between targets, which would swing through the tower)
  const dUp = tgUp.clone().sub(pos);
  const dEnd = tgEnd.clone().sub(pos);
  const yaw = (d: THREE.Vector3) => Math.atan2(d.x, -d.z);
  const pitch = (d: THREE.Vector3) => Math.atan2(d.y, Math.hypot(d.x, d.z));
  const y = THREE.MathUtils.lerp(yaw(dUp), yaw(dEnd), u);
  const p = THREE.MathUtils.lerp(pitch(dUp), pitch(dEnd), u);
  const dir = new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
  const tg = pos.clone().addScaledVector(dir, 20);
  const fov = THREE.MathUtils.lerp(P ? TILT.fovUp.port : TILT.fovUp.land, c0.fov, u);
  return { pos, tg, fov };
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = eTimes(ctx);
    const W = await World.create(ctx, { street: false, power: true });
    // the rooms' lamps cast soft shadows (their spots are the only shadow-casting lights in the film's outro)
    ctx.cin.renderer.shadowMap.enabled = true;
    ctx.cin.renderer.shadowMap.type = THREE.PCFShadowMap;
    const coda = await Coda.create(ctx.cin);
    coda.group.position.copy(W.streetAt);
    ctx.group.add(coda.group);
    const board = new Verdict();
    board.group.position.set(BOARD_AT.x, BOARD_AT.y, BOARD_AT.z);
    W.ladder.group.add(board.group);
    ST.set(ctx, { T, W, coda, board });
  },
  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { T, W } = s;
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const id = shotId(T, ft);
    const P = cin.portrait;

    // the camera
    if (id === 'coda') {
      const c = codaCam(T, t, P, ft);
      const pos = c.pos.clone().add(W.streetAt);
      const tg = c.tgt.clone().add(W.streetAt);
      levelShot(cin, pos, tg, { fov: c.fov, focus: c.focus, aperture: 0.015, allowDown: true });
    } else if (id === 'down') {
      const c = downCam(s, t, P);
      // the one thump on "Climb" (the beat has stopped; everything above the first rungs goes dark with it)
      c.pos.add(dip(kickAt(t, T.climbDown, KICK.tau * 1.4), KICK.thump));
      levelShot(cin, c.pos, c.tg, { fov: c.fov, focus: Math.max(8, c.pos.distanceTo(W.local(0, 7.9, 0)) * (1 - ease(t, T.down + TILT.lead, T.coda + DOWN_LAND) * 0.6)), aperture: 0.02, allowDown: ft >= T.climbDown });
    } else {
      const c = camera(T, id, t, P);
      let k = 0;
      for (const st of T.stomps) k += kickAt(t, st, KICK.tau) * KICK.stomp;
      k += kickAt(t, T.swell, KICK.tau * 1.5) * KICK.swell;
      const pos = W.local(...c.p).add(dip(1, k));
      const tg = W.local(...c.tg);
      levelShot(cin, pos, tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(tg), aperture: c.ap });
    }

    // the world: hook 3's end state until "Climb down."; then only the first rungs, softly
    const off = ft >= T.climbDown;
    const full = W.ladderState(T, ft);
    const lad: LadderState = off
      ? { frameT: ft, rungs: litRungsDown(ft, T), payout: 0, top: 0, tags: 0, dollars: 0, gain: FIRST_RUNGS.gain }
      : { ...full, keep: -1 };
    const codaOn = ft >= T.coda;
    W.update(cin, t, ft, {
      lad,
      master: 1,
      T,
      cloud: W.local(0, 7 + 3.4, 0).y,
      windows: codaOn ? 0.55 : 0.12,
      flags: off ? 0 : 1,
      ring: off ? 0 : 1,
      plates: off ? { extra: 0, earns: 0 } : { extra: 1, earns: 1 },
      down: { times: [T.climbDown + DOWN_STEP.lead] },
      rain: 1 - (1 - RAIN_END.level) * smooth(seg(ft, RAIN_END.from, RAIN_END.to)),
    });
    W.power(1, 1);
    s.board.layout(P);
    s.board.update(cin, ft, { easy: T.easy, words: [T.if, T.we1, T.keep, T.climbing, T.we2, T.dont, T.make, T.it], hard: T.hard, when: T.when, swell: T.swell, off: T.climbDown });
    s.coda.group.visible = ft >= T.down;
    if (s.coda.group.visible) {
      // 9:16's 2F hold: the door's lantern dimmed at the frame's foot (e-coda.ts FOOT_LAMP_P)
      const C = codaCuts(T);
      const footLamp = P && FOOT_LAMP_P.on && ft >= C.f2 && ft < C.door;
      s.coda.update(t, footLamp ? { lit: 0.72, lantern: FOOT_LAMP_P.level } : { lit: 0.72 });
    }

    const g = cin.grade;
    const G = codaOn ? GRADE.coda : off ? GRADE.dark : GRADE.signs;
    g.exposure = G.exposure;
    g.bloom = G.bloom;
    g.halation = G.halation;
    g.saturation = G.saturation;
    g.contrast = G.contrast;
    g.vignette = G.vignette;
    if (END_FADE.on && codaOn) {
      const k = 1 - smooth(seg(ft, T.end - END_FADE.lead, T.end - 1 / 30));
      g.fade = 1 - k;
      g.grain *= k;
    }
  },
  shutter: (ctx, t) => {
    const s = ST.get(ctx);
    if (!s) return 0.5;
    const T = s.T;
    // the tilt sweeps fast: a short shutter keeps the tower's foot from smearing; the coda's steps too
    if (t > T.down + TILT.lead && t < T.coda + DOWN_LAND) return TILT.shutter;
    return 0.5;
  },
  lyrics: (ctx, t): LyricLook => {
    const s = ST.get(ctx);
    const P = ctx.cin.portrait;
    const CLIMB = spokenLook(P); // the spoken outro's enamel plate, capped in 9:16 (look.ts › ENAMEL_WIDTH_P)
    if (!s) return { ...CLIMB };
    const id = shotId(s.T, t);
    // the board shows the statement word by word as it's said: the read-along line steps back while it does
    const quiet = t >= s.T.easy - 0.4 && t < s.T.hard - QUIET_TO;
    // (in 9:16 the quiet line would be too small to read: it stays full)
    if (id === 'easy' || id === 'hard') return { ...CLIMB, place: P ? 0.86 : 0.88, mode: quiet && !P ? 'quiet' : 'full' };
    if (id === 'down') return { ...CLIMB, place: P ? 0.82 : 'low' };
    return { ...CLIMB, place: 'low' };
  },
};
export default section;
