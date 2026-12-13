import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { GdBook, candleOut, mkCanvas, mkTexture, SNUFF_OFF } from '../../../heroes/gd-book.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { eTimes, findLine, FINAL_LINES, type ETimes } from './e-time.ts';
import { buildSplit, LAND, type Split } from './e-split.ts';
import { buildFold, type Fold } from './e-fold.ts';
import { buildRiffle, RIFFLE, type Riffle } from './e-riffle.ts';
import { buildDials, type Dials } from './e-dials.ts';

/**
 * BUILDER E'S BOOK: one gd-book shared by the final and the outro (built once, kept in ctx.shared, re-parented into
 * whichever section is on screen), so the page turn from the split spread to the fold-out runs straight across the
 * final → outro cut. Everything is a pure function of song time.
 *
 * Spreads, in book order (each turn lifts the right page over to the left):
 *   e-pre     the dialogue's title (glimpsed as the leaf lands at the final's first bar)
 *   e-split   THE SPLIT SPREAD (e-split.ts): the brother's page in red, the sister's in black, the slip in the gutter
 *   e-fold    THE FOLD-OUT (e-fold.ts): the book's closing text · the GREAT RING, a plate three pages wide
 *   e-r1…e-r5 THE RIFFLE (e-riffle.ts): trial after trial, a flip-book of the dial creeping and the 82 that never moves
 *   e-dials   THE TWO DIALS (e-dials.ts): the brother's HOW GOLD IT LOOKS · the new alchemists' HOW SAFE IT LOOKS
 *   e-end     THE END (e-dials.ts): the ERRATA page (the slip pasted in on "they") · the colophon = the end card
 *
 *   const E = await getEBook(ctx);  E.attach(ctx);  E.prepare(t) (once a frame);  E.update(sub.t)
 */

// ---------------------------------------------------------------- tweakables (s)
/** how far through the book these spreads lie (0..1): near the middle keeps the gutter even under the slip */
export const BOOK_AT = 0.56;
/** the turn from the split spread to the fold-out: this long after the last "Death" ends, and its length; curl: the
 * split's right leaf carries the churchyard backdrop and the mound folded flat, so it turns as stiff card (sweep 7: with
 * the book's usual curl, 1, the bending leaf crossed the flat folds, 195.7-196.5, up to 0.7 cm) */
export const TURN_FOLD = { after: 1.5, dur: 0.9, curl: 0 };
/** the turn to the last spread: this long after the twin dial has turned over (so its back is read), and its length */
/** the turn to the end spread; curl: the dials' leaf (the safe dial lying face down on it) turns as stiff card, so the
 * flat disc stays on the paper (the book's usual curl, 1, bent the leaf through the disc, 220.8-221.1) */
export const TURN_END = { after: 0.9, dur: 0.9, curl: 0 };
// (the riffle's last leaf, which lands as the dials' left page with the gold dial on its back, turns stiff the same way:
// it bent through the disc at 209.9-210.1)
/** the candle is snuffed this long after "they" ends (the end card then reads by the window's cool light). Used only
 * with `?candleword=0` (main before sweep 10 round 10): see CANDLE_OUT_AFTER_THEY */
export const CANDLE_OUT_AFTER = 1.7;
/**
 * THE SNUFF IS KEYED TO "they"'s START (sweep 10 round 10, the critic10 sync audit's blocker 2). Round 9's word-time
 * correction held "they." to 225.85, as the stem sings it (it ended 222.26), so `theyEnd + CANDLE_OUT_AFTER` moved the
 * snuff from 223.96 to 227.55, 0.05 s before the film ends: the candle never went out. The held note's end is not a
 * picture cue; its start (221.04, which did not move) is. 221.04 + 2.92 = 223.96, the released film's snuff. Everything
 * that hangs off `turns.candleOut` follows: the flame's fall (gd-book `SNUFF`), the window's light (`moon`, MOON_RISE)
 * and the end page's grade (final.ts `MOON_EXPOSURE`). `?candleword=0`: keyed to the word's end, as main had it.
 */
export const CANDLE_OUT_AFTER_THEY = 2.92;
const CANDLE_WORD_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('candleword') === '0';
/**
 * THE LAMP GOES OUT (sweep 10 round 6, critic 4 #8). With the candle out the window's light carries the last page
 * (gd-book's `morning`, 0..1): MOON is its level. It comes up over MOON_RISE s from the click, fast at first (the eye
 * opening to the dark), under the candle's one clean fall (gd-book `SNUFF`): the page dips, then settles a little
 * under its lamp-lit level (final.ts `MOON_EXPOSURE` sets how far under). `?snuff=0`: the gutter and the level as before.
 */
export const MOON = 0.2;
export const MOON_RISE = 1.2;
/** the end's window shaft: shifted this far (cm, +x toward the fore-edge) from gd-book's aim, and how soft its panes are */
export const SHAFT_SHIFT = 9;
export const SHAFT_BLUR = 22;
/** the candle's level: over the split spread, for the fold-out, and burnt down by the dials */
export const CANDLE = { final: 0.72, plate: 1.0, late: 0.72 };
/** the riffle's leaves are thin paper: while they flick (from the first leaf to the dials leaf landing, eased in and
 *  out over `ramp` s) the candle shines through each leaf's far face (gd-book update's `through`) and the shadows lift
 *  to `shadow` of full, so leaf after leaf no longer strobes dark against the lit spread (mv-flash: 3.5 flashes a
 *  second in the 16:9 top-left on "You didn't fail"). `land`: the glow (not the lifted shadows) fades out over the dials
 *  leaf's last `land` s, so it is gone as that stiff leaf lands (it held full glow to the landing and popped dark there, 210.07-210.13: a fourth
 *  flash a second in the 16:9 top-left) */
export const RIFFLE_THIN = { through: 0.8, shadow: 0.45, ramp: 0.3, land: 0.3 };
/**
 * THE PLATE'S LAMP (sweep 10 round 3): the Great Ring folds out over the desk, 45 to 90 cm beyond the candle's reach,
 * so the map that explains the line lay in the muddiest band of the frame while the page beside it was lit. While the
 * plate lies open the lamp's pool lies on it (a second warm flame held over the map, out of frame): the ring is the
 * brightest thing in the shot, the pool falls off to the plate's corners and onto the oak round it. `?lamp=0` on the
 * studio URL shows the shot without it.
 *  - intensity: the lamp's strength (0 = off; the candle's is 7200 from 70 cm at a low angle);
 *  - from: where it hangs from the ring's centre (world cm: x toward the fore-edge, y up, z toward the reader);
 *  - aim: where its pool is centred, from the ring's centre (x, z);
 *  - angle, penumbra: the pool's half-angle (rad) and how much of it is soft edge (1 = soft from its centre out);
 *  - p2: the share of the lamp that comes up with the first panel (the rest with the second): it rises as the plate
 *    opens (197.2-199.4) and falls as it folds back (205.3-206.0), never a step.
 */
export const PLATE_LAMP = { intensity: 1250, color: 0xffcf9a, from: [4, 50, -24] as [number, number, number], aim: [6, 0] as [number, number], angle: 0.56, penumbra: 0.85, decay: 1.6, p2: 0.35 };
const LAMP_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lamp') === '0';

export interface Turns {
  land: number;
  fold: number;
  riffle: number;
  dials: number;
  end: number;
  candleOut: number;
}

export class EBook {
  readonly T: ETimes;
  readonly turns: Turns;
  split!: Split;
  fold!: Fold;
  riffle!: Riffle;
  dials!: Dials;
  private lamp: THREE.SpotLight | null = null;

  private constructor(
    readonly book: GdBook,
    ctx: SectionCtx,
  ) {
    const T = (this.T = eTimes(ctx));
    const riffle = T.didnt - RIFFLE.lead;
    const n = RIFFLE.leaves;
    this.turns = {
      land: T.finalStart - LAND.before,
      fold: T.death3End + TURN_FOLD.after,
      riffle,
      dials: riffle + (n - 1) * RIFFLE.step,
      end: 0,
      candleOut: CANDLE_WORD_OFF ? T.theyEnd + CANDLE_OUT_AFTER : T.they + CANDLE_OUT_AFTER_THEY,
    };
  }

  static async create(ctx: SectionCtx) {
    const book = await GdBook.create(ctx.cin, { at: BOOK_AT });
    const E = new EBook(book, ctx);
    await E.build();
    // lip-sync: the brother on his lines, the sister on hers, both on the last (the three Death lines share one text)
    const W = (k: keyof typeof FINAL_LINES, nth = 0) => findLine(ctx, 'final', FINAL_LINES[k], nth)?.words ?? [];
    E.split.brother.say([...W('F1'), ...W('F3'), ...W('F5'), ...W('F7', 2)]);
    E.split.sister.say([...W('F2', 0), ...W('F4', 1), ...W('F6'), ...W('F7', 2)]);
    return E;
  }

  private async build() {
    const { book, T, turns: U } = this;
    this.split = await buildSplit(book, T, U.fold);
    this.fold = await buildFold(book, T, U.fold + TURN_FOLD.dur);
    this.riffle = buildRiffle(book);
    this.dials = await buildDials(book, T);
    U.end = this.dials.flipped + TURN_END.after;
    this.dials.schedule(U.end, TURN_END.dur);
    const steps = [
      { t: -1e9, show: 'e-pre' },
      { t: U.land, show: 'e-split', dur: LAND.dur, curl: LAND.curl },
      { t: U.fold, show: 'e-fold', dur: TURN_FOLD.dur, curl: TURN_FOLD.curl },
      ...this.riffle.names.map((name, i) => ({ t: U.riffle + i * RIFFLE.step, show: name, dur: RIFFLE.dur })),
      { t: U.dials, show: 'e-dials', dur: RIFFLE.dur, curl: TURN_END.curl },
      { t: U.end, show: 'e-end', dur: TURN_END.dur, curl: TURN_END.curl },
    ];
    book.schedule(steps);
    // the end card reads by the window's light: this book's shaft gets a soft window (the panes' glow, the leads and
    // mullions blurred to gentle bars, so no hard lattice cuts the colophon's type) aimed a little toward the fore-edge
    const sh = book.light.shaft;
    sh.map = softWindow();
    sh.target.position.x += SHAFT_SHIFT;
    // the plate's lamp (always in the scene, at 0 outside the fold-out, so no shader is rebuilt when it comes up)
    if (!LAMP_OFF && PLATE_LAMP.intensity > 0) {
      const L = PLATE_LAMP;
      const lamp = (this.lamp = new THREE.SpotLight(L.color, 0, 0, L.angle, L.penumbra, L.decay));
      book.group.updateMatrixWorld(true);
      const ring = book.group.worldToLocal(this.fold.at('ring'));
      lamp.position.copy(ring).add(new THREE.Vector3(...L.from));
      lamp.target.position.copy(ring).add(new THREE.Vector3(L.aim[0], 0, L.aim[1]));
      lamp.castShadow = false;
      book.group.add(lamp, lamp.target);
    }
    book.update(0);
  }

  /** put the book into the section on screen */
  attach(ctx: SectionCtx) {
    if (this.book.group.parent !== ctx.group) ctx.group.add(this.book.group);
  }

  /** the candle's level (1 lit … 0 out) */
  candle(t: number) {
    return this.burn(t) * candleOut(t, this.turns.candleOut);
  }

  /** the window's light after the snuff, 0 → 1 over MOON_RISE (fast at first) */
  moon(t: number) {
    const t0 = this.turns.candleOut;
    if (SNUFF_OFF) return 1 - candleOut(t, t0);
    const v = Math.min(1, Math.max(0, (t - t0) / MOON_RISE));
    return 1 - (1 - v) * (1 - v);
  }

  /** the candle's level before it is snuffed: a little low over the split spread (it rakes the red page), full for the
   *  fold-out, burning down through the dials (the story's light going out) */
  burn(t: number) {
    const U = this.turns;
    const a = seg(t, U.fold, U.fold + 1.2), b = seg(t, U.dials, U.dials + 2.5);
    return CANDLE.final + (CANDLE.plate - CANDLE.final) * a + (CANDLE.late - CANDLE.plate) * b;
  }

  /** 0 → 1 as the story's light goes down (after the riffle): the grade deepens */
  dusk(t: number) {
    return seg(t, this.turns.dials, this.turns.dials + 3);
  }

  update(t: number) {
    const k = this.candle(t);
    const r0 = this.turns.riffle, r1 = this.turns.dials + RIFFLE.dur, R = RIFFLE_THIN.ramp;
    const thinIn = smooth(seg(t, r0 - R, r0));
    const glow = thinIn * (1 - smooth(seg(t, r1 - RIFFLE_THIN.land, r1)));
    const thin = thinIn * (1 - smooth(seg(t, r1, r1 + R)));
    this.book.update(t, { candle: k, morning: MOON * this.moon(t), through: RIFFLE_THIN.through * glow });
    // the riffle holds one steady level (a leaf every 0.55 s: the book's per-turn shade would pulse); the other turns
    // take the book's own (gd-book TURN_SHADE)
    {
      const own = this.book.shade(t, 1);
      this.book.light.candle.shadow.intensity = own + (RIFFLE_THIN.shadow - own) * thin;
    }
    if (this.lamp) {
      const o = this.fold.open(t);
      this.lamp.intensity = PLATE_LAMP.intensity * (PLATE_LAMP.p2 * o.p2 + (1 - PLATE_LAMP.p2) * o.p3);
    }
    this.split.update(t);
    this.fold.update(t);
    this.dials.update(t);
  }

  /** once per output frame */
  prepare(t: number) {
    this.fold.prepare(t);
  }
}

/** a leaded window as the end's soft light sees it: four panes in a soft glow, the quarries barely there */
function softWindow() {
  const N = 512;
  const [cv, c] = mkCanvas(N, N);
  c.fillStyle = '#000';
  c.fillRect(0, 0, N, N);
  c.save();
  c.filter = `blur(${SHAFT_BLUR * 2}px)`;
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fillRect(0.16 * N, 0.1 * N, 0.68 * N, 0.8 * N);
  c.restore();
  c.save();
  c.filter = `blur(${SHAFT_BLUR}px)`;
  c.fillStyle = '#fff';
  for (const [x, y, w, h] of [[0.2, 0.14, 0.27, 0.34], [0.53, 0.14, 0.27, 0.34], [0.2, 0.53, 0.27, 0.34], [0.53, 0.53, 0.27, 0.34]]) c.fillRect(x * N, y * N, w * N, h * N);
  c.restore();
  c.save();
  c.filter = `blur(${Math.round(SHAFT_BLUR / 2)}px)`;
  c.strokeStyle = 'rgba(0,0,0,0.12)';
  c.lineWidth = 3;
  for (let k = -12; k <= 12; k++) {
    c.beginPath();
    c.moveTo((0.5 + k * 0.06) * N - N, 0);
    c.lineTo((0.5 + k * 0.06) * N + N, 2 * N);
    c.moveTo((0.5 + k * 0.06) * N + N, 0);
    c.lineTo((0.5 + k * 0.06) * N - N, 2 * N);
    c.stroke();
  }
  c.restore();
  return mkTexture(cv, true);
}

/** the one book (built by whichever of the two sections sets up first) */
export function getEBook(ctx: SectionCtx): Promise<EBook> {
  const sh = ctx.shared as { gdE?: Promise<EBook> };
  sh.gdE ??= EBook.create(ctx);
  return sh.gdE;
}
