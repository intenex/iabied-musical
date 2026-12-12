import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { BOOK } from '../look.ts';
import { getEBook, type EBook } from './e-book.ts';
import { shotKeys, camAt, CUT, cutawayAt, type Key } from './e-cam.ts';
import { eGrade, fastAt } from './final.ts';
import { RIFFLE } from './e-riffle.ts';
import { scrollIn } from './e-scroll.ts';

/**
 * OUTRO · 196.28–227.6 · NEVER CLOSE (builder E). Storyboard: docs/storyboard-15.md › OUTRO. Brief:
 * docs/book/15-lead-into-gold.md (the closing: transmutation is possible with nuclear physics at more cost than it's
 * worth; not one mistake: they were never near). The same book as the final (e-book.ts): the page turns across the cut.
 *
 * Shots (the framings are the shot list in e-cam.ts):
 *   O0 (196.3) the fold-out spread lands: the closing text; a plate folded into the book (e-fold.ts)
 *   O1 "Lead can turn to gold"            the plate unfolds over the desk, three pages wide: THE GREAT RING, a 27-km tunnel
 *                                          under the fields, a whole town inside it for scale, the tunnel cut open
 *   O2 "with atom smashers"               over the ring toward the cutaway (its blue magnets, one after another)
 *   O3 (≈202) the PROTONS slip clicks 82 → 79 beside the diagram (lead → three protons knocked out → gold); the reader's
 *                                          note: SHARED.protons.fact
 *   O4 "at a cost far more than it's worth"  THE BILL; the reader writes the total in red on "worth"; the plate folds away
 *   O5 "You didn't fail from one mistake"  the leaves riffle: trial after trial, the dial creeping, PROTONS 82, NOT GOLD
 *                                          (e-riffle.ts)
 *   O6 "You were never close"             the brother's dial turned over and laid down: THIS DIAL MEASURES COLOUR, NOT
 *                                          GOLD; its thread tied to nothing (e-dials.ts)
 *   O7 "You only thought you were"        in on the back and the loose thread
 *   O8 "And neither are they."            across the gutter: today's dial turned over too (MANNERS, NOT MINDS); the page
 *                                          turns to the last spread; the errata slip is pasted in on "they"
 *   O9 (≈222.3–227.6) the candle is snuffed; the colophon is the end card, held still in the window's light to the end
 * Words: copy.ts › E_OUTRO, E_TRIALS, E_DIALS, E_END, SHARED. Word times: e-time.ts. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tweakables
/** the lyric scroll: low on the page in most shots; high while the bill and the slip fill the lower frame */
const BAND = { low: 0.87, high: 0.165, foot: 0.925, bill: 0.925, billP: 0.9, thought: 0.95, thoughtP: 0.93, thoughtTopP: 0.045, lowP: 0.88, highP: 0.11, cutawayP: 0.93 };
const THOUGHT_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('thought') === '0';
/** a sung line shows this long before its first word (s) */
const LINE_IN = 0.45;
/** (sweep 10 round 8, critic 8 defect 2) 9:16's cutaway (200.5-201.67): the scroll on the desk under the plate's foot
 *  (`BAND.cutawayP`), as 16:9's since round 4; high, it lay over the ring map's title and "field". It changes place on
 *  the camera's two cuts (to the cutaway, to the slip), never inside a shot. `&cutawayp=0`: high, as before */
const CUTAWAY_P_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cutawayp') === '0';
const CUTAWAY_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cutaway') === '0';
/** the riffle's shutter (the leaves are fast) */
const SHUTTER_RIFFLE = 0.3;

interface St {
  E: EBook;
  keys: Key[];
}
const ST = new WeakMap<SectionCtx, St>();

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
    if (!st) return 0.5;
    const U = st.E.turns;
    if (t > U.riffle && t < U.dials + RIFFLE.dur) return SHUTTER_RIFFLE;
    return fastAt(st.E, st.keys, t) ? 0.3 : 0.5;
  },
  lyrics: (ctx, t) => scrollIn(ctx, t, placeScroll(ctx, t)),
};

function placeScroll(ctx: SectionCtx, t: number): LyricLook {
  {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    const low: LyricLook = { ...BOOK, place: P ? BAND.lowP : BAND.low };
    if (!st) return low;
    const T = st.E.T;
    // the wide plate, the cutaway and the bill fill the lower frame: the scroll goes high there (low again over the
    // slip, whose diagram sits at the top of its shot). It changes place only on the camera's cuts (e-cam CUT), and
    // is high from the moment the long line arrives (never mid-shot)
    const F = st.E.fold.times;
    const onSlip = t >= F.click0 - CUT.click && t < F.noteEnd - CUT.bill;
    // (sweep 8) 16:9's wide plate: under the book's foot, on the desk (high it was printed over THE GREAT RING's title and
    // the running head, 197-200.8)
    // (sweep 10 round 4) and it stays at the foot through the cutaway, on the blank margin under THE TUNNEL, CUT OPEN
    // (high, its top edge ran through the map's "a whole towne, for scale", 200.5-201.7). `&cutaway=0`: high, as before
    if (!P && t > T.lead - LINE_IN && t < (CUTAWAY_OLD ? cutawayAt(T) : F.click0 - CUT.click)) return { ...BOOK, place: BAND.foot };
    // (sweep 8) the bill: the scroll under the red total, on the blank foot of the page (e-cam aims the bill high); it lay
    // over the PROTONS slip and the plate's title
    if (P && !CUTAWAY_P_OLD && t >= cutawayAt(T) && t < F.click0 - CUT.click) return { ...BOOK, place: BAND.cutawayP };
    if (t >= F.noteEnd - CUT.bill && t < T.worthEnd + 0.4) return { ...BOOK, place: P ? BAND.billP : BAND.bill };
    // (sweep 8) 9:16 stays high over the slip too, in the dark above the page: low it covered the bill's last lines, the
    // gold it made (201.25-203); 16:9's slip shot has the blank page's foot under it
    if (t > T.lead - LINE_IN && t < T.worthEnd + 0.4 && (P || !onSlip)) return { ...BOOK, place: P ? BAND.highP : BAND.high };
    // "You only thought you were": on the frame's foot, under the dial's title as the camera moves in
    // (sweep 10 round 4) 9:16: in the dark above the page's head (BAND.thoughtTopP): at the foot the big 82 of the PROTONS
    // slip passed under it as the camera moved in (213.9-215.4). `&thought=0`: at the foot, as before
    if (t >= T.thought - 0.6 && t < T.thought + 3) return { ...BOOK, place: P ? (THOUGHT_OLD ? BAND.thoughtP : BAND.thoughtTopP) : BAND.thought };
    return low;
  }
}
export default section;
