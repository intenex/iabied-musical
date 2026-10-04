import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { bookGrade } from '../../../heroes/gd-book.ts';
import { BOOK } from '../look.ts';
import { getEBook, type EBook } from './e-book.ts';
import { shotKeys, camAt, type Key } from './e-cam.ts';
import { singerAt } from './e-time.ts';

/**
 * FINAL · 173.55–196.28 · THE SPLIT SPREAD (builder E). Storyboard: docs/storyboard-15.md › FINAL. Brief:
 * docs/book/15-lead-into-gold.md (the parable: the race, "There is no winner of this competition except Death!").
 * Strict call and response, set as a printed dialogue: the brother's page in red ink, the sister's in black, the racers'
 * road running across the gutter into Death's grave, the PROTONS slip standing on it in the gutter (e-split.ts).
 *
 * Shots (cuts by the FRAME's time, moves on sub.t; the framings are the shot list in e-cam.ts):
 *   F0 (173.55) the leaf lands on the split spread; the brother rises as his page comes down
 *   F1 "If I don't go, then someone will!"   the brother leading; a rival alchemist springs up behind him on "someone"
 *   F2 "There is no winner but Death!"        a whip across the gutter to the sister, 'stop'; Death rises on "Death"
 *   F3 "Somebody worse, with half my skill!"   back across: the shabbiest rival springs up on "worse"; the brother points
 *   F4 "There is no winner but Death!"        wide along the road: Death dances; the rivals fall flat on "Death"
 *   F5 "With the gold we'll feed the hungry, we'll cure every ill!"  up to his vision: the cloud lifts on "feed", the sick
 *                                             man sits up on "cure"
 *   F6 "You don't know how! You only hope!"   a cut to the gutter: PROTONS 82, the sister pointing at it on "how"; the
 *                                             reader's note; on "hope" the cloud drifts back over the vision
 *   F7 "There is no winner but Death" (both)  the whole spread; Death holds up his hourglass on "Death"; the voices join
 *                                             in gold; then everything folds flat and the page turns (into the outro)
 * Words: copy.ts › E_FINAL. Word times: e-time.ts. Edit map: ../EDIT.md (E · FINAL + OUTRO).
 */

// ---------------------------------------------------------------- tweakables
/** the lyric scroll: beside the singer (16:9: x for the brother's page, the sister's, both), how high (0..1 of the frame) */
const BAND = { xB: 0.34, xS: 0.66, xC: 0.5, high: 0.15, low: 0.87, highP: 0.11, lowP: 0.88 };
/** the shutter during whips across the gutter and page turns (a fraction of the frame) */
const SHUTTER_FAST = 0.28;

interface St {
  E: EBook;
  keys: Key[];
}
const ST = new WeakMap<SectionCtx, St>();

export function eGrade(ctx: SectionCtx, E: EBook, t: number) {
  ctx.cin.scene.background = new THREE.Color(0x070504);
  bookGrade(ctx.cin.grade);
  // as the candle dies the window's cool light carries the page: open up a little
  const k = E.candle(t);
  ctx.cin.grade.exposure *= 1 + 0.55 * (1 - k);
}

/** is t inside a fast move (a whip, a turn): a shorter shutter */
export function fastAt(E: EBook, keys: Key[], t: number) {
  for (const k of keys) if (!k.cut && k.dur > 0 && k.dur < 0.6 && t > k.t - k.dur && t < k.t) return true;
  const U = E.turns;
  const turns = [U.land, U.fold, U.end];
  for (const a of turns) if (t > a && t < a + 0.95) return true;
  return false;
}

const section: CinemaSection = {
  async setup(ctx) {
    const E = await getEBook(ctx);
    E.attach(ctx);
    ST.set(ctx, { E, keys: shotKeys(E, ctx.cin.portrait) });
  },
  prepare(ctx, t) {
    ST.get(ctx)?.E.prepare(t);
  },
  update(ctx, sub) {
    const st = ST.get(ctx)!;
    st.E.attach(ctx);
    st.E.update(sub.t);
    const p = camAt(st.keys, sub.t, sub.frameT);
    ctx.cin.shot(p.pos, p.target, { fov: p.fov, aperture: p.ap, focus: p.pos.distanceTo(p.target) });
    eGrade(ctx, st.E, sub.t);
  },
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    return st && fastAt(st.E, st.keys, t) ? SHUTTER_FAST : 0.5;
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...BOOK };
    const T = st.E.T;
    const who = singerAt(T, t);
    // while the camera is up on his vision, the scroll goes low (the vision fills the top of the frame)
    const onVision = t > T.feed + 0.1 && t < T.illEnd + 0.3;
    const place = onVision ? (P ? BAND.lowP : BAND.low) : P ? BAND.highP : BAND.high;
    const x = P ? 0.5 : who === 'B' ? BAND.xB : who === 'S' ? BAND.xS : BAND.xC;
    const look: LyricLook = { ...BOOK, place, x, width: P ? 0.86 : 0.5 };
    return look;
  },
};
export default section;
