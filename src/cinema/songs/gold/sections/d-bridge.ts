import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { GdBook } from '../../../heroes/gd-book.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg, clamp01, noise1 } from '../../../kit/anim.ts';
import { D_ALCH } from '../copy.ts';
import { bridgeTimes, findLine, ALCH_LINES, ROCKET_LINES, type BridgeTimes } from './d-time.ts';
import { drawEndLeft, drawEndRight, drawOpening } from './alch-pages.ts';
import { drawLab } from './alch-lab.ts';
import { buildStage, type Stage } from './alch-stage.ts';
import { buildWishes } from './alch-wishes.ts';
import { CURB_H } from './alch-well.ts';
import { buildRocket, type RocketSpread } from './rocket-spread.ts';
import type { LightKey } from './d-light.ts';

/**
 * THE BRIDGE'S BOOK (builder D): one gd-book shared by alch and rocket (built once, kept in ctx.shared, re-parented
 * into whichever section is on screen), so the page turns run straight across the alch → rocket cut. Everything is
 * a pure function of song time: the turn plan, the morning light, the movable parts.
 *
 * Spreads (in book order; each turn lifts the right page over to the left):
 *   d-end     the last spread of chapter one (its closing line and tail-piece)            → turned on the bar at 123.10
 *   d-ch2     L: PLATE XVI, the lab of the new alchemists (the GOLD flap) · R: CHAP. II opens
 *   d-stage   L: the EMBLEM (THE AI SHALL FIX THE AI) · R: PLATE XVII, THE KEYNOTE (a pop-up theatre)
 *   d-wishes  L: A BLUEPRINT · R: THE WISHING WELL (the slips fall in)
 *   d-rocket  L: the mother and the table of rocket numbers · R: PLATE XVIII, rocket four
 *
 *   const B = await getBridge(ctx);  B.attach(ctx);  B.prepare(t) (once a frame);  B.update(sub.t)
 */

// ---------------------------------------------------------------- tweakables (s, cm)
/** how far through the book the second chapter lies (0..1): the left block is thicker late in a book */
export const BOOK_AT = 0.68;
/** the turn to chapter two starts on the section's first bar line and takes this long */
export const TURN_CH2_DUR = 1.1;
/** the turn to the keynote stage: this long after "minds" ends, and its length */
export const TURN_STAGE_AFTER = 0.22;
export const TURN_STAGE_DUR = 0.9;
/** the turn to the wishes spread: after "you!" ends (the stop-time), and its length */
export const TURN_WISHES_AFTER = 0.04;
export const TURN_WISHES_DUR = 1.0;
/** the curl of the leaves that carry pop-up folds (the keynote stage's leaf on the turn to the wishes, the well's on the
 * turn to the rocket): stiff card, so a fold glued across the page stays on the paper as it turns (1 = the book's usual
 * leaf, whose curl bent the leaf through the standing theatre and the theatre through both pages, 143.4-144.1) */
export const POPUP_LEAF_CURL = 0;
/** the turn to rocket four: after "wishes" ends, and its length */
export const TURN_ROCKET_AFTER = 0.06;
export const TURN_ROCKET_DUR = 0.85;
/** the morning grows (gd-book's window light) from "Five" to "minds" */
export const MORNING_FROM = 'five';
export const MORNING_TO = 'minds';
/** the candle stays lit in the morning (a little dimmer), and how far the morning grows (gd-book's morning 0..1:
 * a shaft of daylight through a leaded window falling across the book) */
export const CANDLE_MORNING = 0.9;
export const MORNING_MAX = 1.0;
/** the GOLD flap swings open: starts this long before "minds", takes this long, and opens this far (0..1: ~0.6 = upright;
 *  1 = laid open on the page, back up).
 *  (sweep 10 round 8, critic 8 defect 6) one swing right over, 0.9 s, to lie open on the left rack by 128.2: it stopped
 *  upright (0.6 in 0.55 s) and stood there as a blank white sheet beside A MIND for the rest of the shot and in the wide
 *  after it. A MIND shows as the flap passes upright, on "minds", as before. `&labflap=0`: upright, as before */
export const FLAP_LEAD = 0.42;
const LABFLAP_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('labflap') === '0';
export const FLAP_DUR = LABFLAP_OLD ? 0.55 : 0.9;
export const FLAP_OPEN = LABFLAP_OLD ? 0.6 : 1;
/** the lab flap shuts as the stage's turn lifts the leaf (from/to, of TURN_STAGE_DUR), so the leaf lands on a closed flap
 * (before, it stood open and the landing leaf cut through it at 129.4) */
export const FLAP_SHUT = [0.05, 0.5] as const;
/** page canvas resolution (px per cm) for the plate pages */
export const PLATE_PX = 100;
/** the HOW SAFE IT LOOKS dial: where it starts (1 = POLITE) and where each slogan leaves it (4 = SO CLOSE) */
export const DIAL_START = 1;
export const DIAL_STEPS = [2, 2.7, 3.25, 4];
/** the slips: when they let go as the stage's leaf lifts (after the turn starts), and when each drops into the well:
 * the first on "Those" (the second "Those are wishes"), then this far apart */
export const SLIP_LETGO = 0.48;
/** the slips let go once the backdrop lies folded flat on the near-upright leaf, where they lie past the leaf's head
 * (SLIP_LETGO of the turn), and are blown up and back from there (book cm, eased over `dur` s; fades out by the middle of
 * the flight): the leaf never sweeps through one (letting go earlier, at 0.3, the turning leaf caught them, 143.7-143.9) */
export const SLIP_POP = { y: 1.2, z: -2.6, dur: 0.3 };
export const SLIP_IN_GAP = 0.24;
/** the slips drop side by side this far apart (cm): all four inside the well's stone curb (alch-well.ts › CURB.rIn;
 *  at 0.9 the outer two reached 4.3 cm off the shaft's centre, pass 10) */
export const SLIP_SPREAD = 0.7;
/** the lowest slip settles this high over the well's mouth (cm), above the curb's coping (CURB_H 3.3), so none brushes the
 *  rim on its way over; they then sink straight down inside the curb, SLIP_SINK cm (pass 10: at 2 cm the drifting slips
 *  grazed the coping, 145.5-145.7) */
export const SLIP_SETTLE = CURB_H + 0.5;
export const SLIP_SINK = 10;
/** how high the slips float over the wishes spread (cm above the page) before they sink */
export const SLIP_FLOAT = 7.5;
/** the first leg of a slip's flight off the lifting leaf (book cm: x toward the fore-edge, y up, z toward the reader):
 * up and back, beyond the leaf's head, clear of its sweep until it has passed */
export const SLIP_RISE = { x: 0.8, y: 3.2, z: -2.0 };
/** the slips settle over the well's mouth one above another (cm apart: the next to drop lowest) and rock less as they
 * settle (the rock's share left at rest), so a waiting slip never cuts through the one below it (sweep 7: at 145.5-146.8
 * all four converged on one height, rocking, and sliced through each other) */
export const SLIP_STACK = 1.3;
export const SLIP_ROCK_REST = 0.35;
/** each later slip floats this share of SLIP_FLOAT higher on its way over */
export const SLIP_HOVER_STEP = 0.12;

export interface Turns {
  ch2: number;
  stage: number;
  wishes: number;
  rocket: number;
}

interface Flight {
  p0: THREE.Vector3;
  q0: THREE.Quaternion;
  mouth: THREE.Vector3;
  tIn: number;
}

export class Bridge {
  readonly T: BridgeTimes;
  readonly turns: Turns;
  private labFlap!: { set(open: number): void };
  stage!: Stage;
  wishes!: ReturnType<typeof buildWishes>;
  rocket!: RocketSpread;
  /** this bridge's light keys (d-light.ts), built once */
  lightKeys?: LightKey[];
  private flights: Flight[] = [];
  private words: Record<string, { t0: number; t1: number }[]> = {};

  private constructor(
    readonly book: GdBook,
    ctx: SectionCtx,
  ) {
    this.T = bridgeTimes(ctx);
    const T = this.T;
    this.turns = {
      ch2: T.alchStart,
      stage: T.mindsEnd + TURN_STAGE_AFTER,
      wishes: T.youEnd + TURN_WISHES_AFTER,
      rocket: T.wishesEnd + TURN_ROCKET_AFTER,
    };
    for (const k of ['A4', 'A5', 'A6', 'A7'] as const) this.words[k] = findLine(ctx, 'alch', ALCH_LINES[k])?.words.map((w) => ({ t0: w.t0, t1: w.t1 })) ?? [];
    for (const k of ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'] as const) this.words[k] = findLine(ctx, 'rocket', ROCKET_LINES[k])?.words.map((w) => ({ t0: w.t0, t1: w.t1 })) ?? [];
  }

  static async create(ctx: SectionCtx) {
    const book = await GdBook.create(ctx.cin, { at: BOOK_AT });
    const B = new Bridge(book, ctx);
    await B.build();
    return B;
  }

  private async build() {
    const b = this.book;
    const T = this.T;
    const U = this.turns;
    const end = b.spread('d-end');
    drawEndLeft(end.left);
    drawEndRight(end.right);
    const ch2 = b.spread('d-ch2', { px: PLATE_PX });
    this.labFlap = drawLab(b, ch2.left).flap;
    drawOpening(ch2.right);
    const st = b.spread('d-stage', { px: PLATE_PX });
    this.stage = await buildStage(b, st.right, st.left);
    const wi = b.spread('d-wishes', { px: PLATE_PX });
    this.wishes = buildWishes(b, wi.left, wi.right);
    wi.right.note(D_ALCH.wishes.note, { x: -6.8, y: -8.4, w: 13.6, h: 2.4 }, { t0: T.blueprintsEnd + 0.1, t1: T.wishes + 0.2, size: 0.58, lines: 2, align: 'left', id: 'gold/alch/well-note' });
    const rk = b.spread('d-rocket', { px: PLATE_PX });
    this.rocket = buildRocket(b, rk.left, rk.right);
    b.schedule([
      { t: -1e9, show: 'd-end' },
      { t: U.ch2, show: 'd-ch2', dur: TURN_CH2_DUR },
      { t: U.stage, show: 'd-stage', dur: TURN_STAGE_DUR },
      { t: U.wishes, show: 'd-wishes', dur: TURN_WISHES_DUR, curl: POPUP_LEAF_CURL },
      { t: U.rocket, show: 'd-rocket', dur: TURN_ROCKET_DUR, curl: POPUP_LEAF_CURL },
    ]);
    const W = this.words;
    this.stage.schedule({
      rise0: U.stage + TURN_STAGE_DUR * 0.45,
      rise1: U.stage + TURN_STAGE_DUR + 0.35,
      fold0: U.wishes,
      fold1: U.wishes + TURN_WISHES_DUR * 0.45,
      start: DIAL_START,
      slogans: [
        { t0: T.s1, t1: T.tooEnd, key: T.love2, to: DIAL_STEPS[0], who: 0, words: W.A4 },
        { t0: T.s2, t1: T.wishEnd, key: T.wish, to: DIAL_STEPS[1], who: 1, words: W.A5 },
        { t0: T.s3, t1: T.obeyEnd, key: T.obey, to: DIAL_STEPS[2], who: 2, words: W.A6 },
        { t0: T.s4, t1: T.ai + 0.75, key: T.ai, to: DIAL_STEPS[3], who: 1, words: W.A7 },
      ],
      fix: T.fix,
      youEnd: T.youEnd,
      detach: U.wishes + SLIP_LETGO,
      lampsIn: [U.stage + 0.85, U.stage + 0.85 + 1.7],
      lampsOff: U.wishes - 0.22,
    });
    this.rocket.schedule({
      rise0: U.rocket + TURN_ROCKET_DUR * 0.4,
      rise1: U.rocket + TURN_ROCKET_DUR + 0.35,
      my: T.my,
      children: T.children,
      tell: T.tell,
      explodeEnd: T.explodeEnd,
      relax: T.relax,
      wont: T.wont,
      design: T.design2,
      toEnd: T.toEnd,
      rockets: T.rockets,
      blow: T.blow,
      time: T.time,
      wants: T.wants,
      show: T.show,
      knowEnd: T.knowEnd,
      cant: T.cant,
      launch: T.launch,
      experts: T.experts,
      ten: T.ten,
      twenty: T.twenty,
      percentEnd: T.percentEnd,
      ten2: T.ten2,
      percent2End: T.percent2End,
      crazy: T.crazy,
      moreEnd: T.moreEnd,
      talk: T.talk2,
      rocket2: T.rocket2,
      all: T.all,
      usEnd: T.usEnd,
      words: this.words,
    });
    // the slips' flights: where each is (on the lifting leaf) as it lets go, and where the well's mouth lies
    const td = U.wishes + SLIP_LETGO;
    b.group.updateMatrixWorld(true);
    b.update(td - 0.001);
    this.stage.update(td - 0.001);
    b.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(b.group.matrixWorld).invert();
    const mouth = wi.right.point(this.wishes.mouth.x, this.wishes.mouth.y, 0).applyMatrix4(inv);
    this.flights = this.stage.slips.map((s, k) => {
      const m = new THREE.Matrix4().multiplyMatrices(inv, s.pinned.children[0].matrixWorld);
      const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), sc = new THREE.Vector3();
      m.decompose(p0, q0, sc);
      return { p0, q0, mouth: mouth.clone().add(new THREE.Vector3((k - 1.5) * SLIP_SPREAD, 0, (k % 2 ? 0.5 : -0.5))), tIn: T.those2 + k * SLIP_IN_GAP };
    });
    b.update(0);
  }

  /** put the book into the section on screen */
  attach(ctx: SectionCtx) {
    if (this.book.group.parent !== ctx.group) ctx.group.add(this.book.group);
  }

  /** the morning (0 night … 1 full morning) at t */
  morning(t: number) {
    const T = this.T as unknown as Record<string, number>;
    return MORNING_MAX * minJerk(seg(t, T[MORNING_FROM], T[MORNING_TO]));
  }

  update(t: number) {
    const T = this.T;
    const U = this.turns;
    const mo = this.morning(t);
    this.book.update(t, { morning: mo, candle: 1 - (1 - CANDLE_MORNING) * (mo / MORNING_MAX) });
    const shut = minJerk(seg(t, U.stage + TURN_STAGE_DUR * FLAP_SHUT[0], U.stage + TURN_STAGE_DUR * FLAP_SHUT[1]));
    this.labFlap.set(FLAP_OPEN * minJerk(seg(t, T.minds - FLAP_LEAD, T.minds - FLAP_LEAD + FLAP_DUR)) * (1 - shut));
    this.stage.update(t);
    // the well rises as its spread opens, folds as it turns away
    const wr = minJerk(seg(t, U.wishes + TURN_WISHES_DUR * 0.5, U.wishes + TURN_WISHES_DUR + 0.3)) * (1 - minJerk(seg(t, U.rocket, U.rocket + TURN_ROCKET_DUR * 0.45)));
    this.wishes.set(wr);
    this.flySlips(t);
    this.rocket.update(t);
  }

  /** once per output frame (redraws that change a page's ink: the stamp's impression) */
  prepare(t: number) {
    this.rocket.prepare(t);
  }

  /** the loose slips float from the lifting leaf down into the well (a slow paper fall: drift, rock, sink) */
  private flySlips(t: number) {
    const td = this.turns.wishes + SLIP_LETGO;
    this.stage.slips.forEach((s, k) => {
      const F = this.flights[k];
      const on = t >= td && t < F.tIn + 0.8;
      s.free.visible = on && !!F;
      if (!on || !F) return;
      const u = clamp01((t - td) / (F.tIn - td));
      // a path: up and over with the leaf's draft, drifting over the well, then down into it
      const hover = F.mouth.clone().add(new THREE.Vector3(0, SLIP_FLOAT * (0.55 + SLIP_HOVER_STEP * k), 0));
      // up off the leaf's face first (SLIP_RISE: the turning leaf's face points up and toward the gutter, so a draft
      // toward the fore-edge took them back through the leaf, 143.7-143.9), then over to the well
      const lift = F.p0.clone().add(new THREE.Vector3(SLIP_RISE.x - 0.4 * k, SLIP_RISE.y, SLIP_RISE.z));
      const e = minJerk(u);
      const a = F.p0.clone().lerp(lift, e), b = lift.clone().lerp(hover, e), c2 = hover.clone().lerp(F.mouth.clone().add(new THREE.Vector3(0, SLIP_SETTLE + k * SLIP_STACK, 0)), e);
      const ab = a.lerp(b, e), bc = b.lerp(c2, e);
      const p = ab.lerp(bc, e);
      // flutter: a sway that dies out as it settles toward the mouth
      const sw = Math.sin(1 - u) * 1.0;
      p.x += sw * 1.6 * Math.sin(t * 3.1 + k * 1.3);
      p.z += sw * 0.9 * Math.cos(t * 2.3 + k);
      const pop = minJerk(clamp01((t - td) / SLIP_POP.dur)) * (1 - minJerk(clamp01((u - 0.3) / 0.4)));
      p.y += SLIP_POP.y * pop;
      p.z += SLIP_POP.z * pop;
      // after tIn it sinks straight into the shaft (below the page: hidden by it)
      const sink = clamp01((t - F.tIn) / 0.45);
      p.y -= SLIP_SINK * sink * sink;
      s.free.position.copy(p);
      // turning from its pinned pose to lying nearly flat, rocking like a falling leaf
      const rock = 1 - (1 - SLIP_ROCK_REST) * e;
      const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.35 * rock * Math.sin(t * 2.7 + k), 0.6 * rock * Math.sin(t * 1.9 + k * 2), 0.5 * rock * Math.sin(t * 1.3 + k)));
      s.free.quaternion.copy(F.q0).slerp(flat, minJerk(clamp01(u * 1.6)));
      void noise1;
    });
  }
}

/** the bridge's grade over gd-book's book grade: deeper ink, a firmer paper (GRADE_* at the top) */
export const GRADE_CONTRAST = 1.16;
export const GRADE_EXPOSURE = 1.0;
export const GRADE_BLOOM = 0.12;
export const GRADE_HALATION = 0.09;
export function gradeBridge(g: { contrast: number; exposure: number; bloom: number; halation: number; lift: [number, number, number] }) {
  g.contrast = GRADE_CONTRAST;
  g.exposure *= GRADE_EXPOSURE;
  g.bloom = GRADE_BLOOM;
  g.halation = GRADE_HALATION;
  g.lift = [g.lift[0] * 0.4, g.lift[1] * 0.4, g.lift[2] * 0.4];
}

/** the one bridge (built by whichever section sets up first) */
export function getBridge(ctx: SectionCtx): Promise<Bridge> {
  const sh = ctx.shared as { gdBridge?: Promise<Bridge> };
  sh.gdBridge ??= Bridge.create(ctx);
  return sh.gdBridge;
}
