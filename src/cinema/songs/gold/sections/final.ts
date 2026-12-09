import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { bookGrade, SNUFF_OFF } from '../../../heroes/gd-book.ts';
import { BOOK } from '../look.ts';
import { getEBook, type EBook } from './e-book.ts';
import { shotKeys, camAt, CUT, type Key } from './e-cam.ts';
import { singerAt, lineLenAt } from './e-time.ts';
import { scrollIn } from './e-scroll.ts';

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
const BAND = { xB: 0.32, xS: 0.64, xC: 0.5, xF6: 0.31, high: 0.11, high2: 0.165, long: 38, low: 0.88, highP: 0.1, lowP: 0.88, vision: { place: 0.07, x: 0.5, width: 0.74 } };
const VISION_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('vision') === '0';
/**
 * with the candle out, how much the exposure opens up for the window's light. The grade is steep here: 16:9's mean
 * luma of 255 is 102 by the lamp; with the lamp out 0 gives 88, 0.015 about 93, 0.08 gave 118 (sweep 10 round 6: the
 * end card was brighter and paler with the lamp out than by it, a grade change, not a lamp going out; `?snuff=0` is 0.08)
 */
const MOON_EXPOSURE = SNUFF_OFF ? 0.08 : 0.015;
/** the ending's grade (after the riffle): contrast gained, vignette added */
const DUSK = { contrast: 0.08, vignette: 0.2 };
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
  ctx.cin.grade.exposure *= 1 + MOON_EXPOSURE * E.moon(t);
  // the ending deepens: more contrast and a heavier vignette as the light goes down
  const d = E.dusk(t);
  ctx.cin.grade.contrast *= 1 + DUSK.contrast * d;
  ctx.cin.grade.vignette += DUSK.vignette * d;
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
    const look = placeScroll(ctx, t);
    return 'place' in look ? scrollIn(ctx, t, look) : look;
  },
};

function placeScroll(ctx: SectionCtx, t: number): LyricLook {
  {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...BOOK };
    const T = st.E.T;
    // from the end of "…but Death!" to the cut to his vision, the scroll stays where her line was sung (its singer's
    // side), so the hand-off to his line happens in place and the scroll moves once, on the cut
    const holdForCut = t >= T.death2End && t < T.with - CUT.word;
    const who = singerAt(T, holdForCut ? T.death2End - 0.05 : t);
    // a line that wraps to two rows hangs a little lower, so its upper row stays in frame
    const high = lineLenAt(ctx, t) > BAND.long ? BAND.high2 : BAND.high;
    // while the camera is up on his vision, the scroll goes low (the vision fills the top of the frame): from the cut to
    // him on "With" (e-cam CUT.word) to the end of his line, so the line before ("…but Death!") fades where it was sung
    // instead of jumping down with the next one in a held shot, and the scroll never moves mid-line except on that cut
    const onVision = t >= T.with - CUT.word && t < T.you;
    // (sweep 8) his line is gone by the cut to the gutter, so it never shows at her scroll's high place, cut by the frame
    const gone = t >= T.with && t < T.you + 0.6 ? { goneBy: T.you } : {};
    if (P) return { ...BOOK, ...gone, place: onVision ? BAND.lowP : BAND.highP, x: 0.5, width: 0.86 };
    // her answer (F6): over the slip, left of her head (centred, its tail lay over her cap; sweep 8)
    if (t >= T.you && t < T.there3 - CUT.word) return { ...BOOK, ...gone, place: BAND.high, x: BAND.xF6, width: 0.5 };
    // the last line, both voices (the wide): centred
    if (who === 'C' || t >= T.illEnd) return { ...BOOK, place: high, x: BAND.xC, width: 0.5 };
    // (sweep 10 round 4) 16:9: one row across the dark above the cards (BAND.vision); low it lay across the brother's
    // feet, his stand and the page's red caption (186.9-190.0). `&vision=0`: low, as before
    if (onVision) return VISION_OLD ? { ...BOOK, ...gone, place: BAND.low, x: 0.4, width: 0.5 } : { ...BOOK, ...gone, ...BAND.vision };
    // the sister's close shot (F2) puts her left of centre, Death right: her scroll over the moon, clear of him
    const tf = holdForCut ? T.death2End - 0.05 : t;
    const f2 = tf >= (T.willEnd + T.there1) / 2 && tf < (T.death1End + T.somebody) / 2;
    const x = who === 'B' || f2 ? BAND.xB : BAND.xS;
    return { ...BOOK, place: high, x, width: 0.5 } as LyricLook;
  }
}
export default section;
