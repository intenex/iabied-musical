import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { bookGrade } from '../../../heroes/gd-book.ts';
import { BOOK, AFTER_LINE } from '../look.ts';
import { getBridge, gradeBridge, type Bridge } from './d-bridge.ts';
import { aim, key, cut, camAt, bandClear, type CamKey } from './d-cam.ts';
import { alchKeys } from './alch.ts';
import { RK } from './rocket-art.ts';
import { RS, stampContact } from './rocket-spread.ts';
import { applyShotLight } from './d-light.ts';

/**
 * ROCKET · 147.5–173.6 · ROCKET FOUR (builder D). Storyboard: docs/storyboard-15.md › ROCKET. Brief:
 * docs/book/15-lead-into-gold.md (Ch. 11's rocket-four dialogue; notes 9–12: real rocket failure rates, and how the
 * "10 to 20 percent" was made). The same book, the bridge's last spread (rocket-spread.ts): the mother (an engineer
 * herself) on the left page with the table of real rocket numbers; ROCKET FOUR standing on the right page, the
 * breezy engineer at its foot.
 *
 * Shots (cuts by the FRAME's time, moves on sub.t; the camera continues alch's move across the cut):
 *   R1 CHILDREN "My children are on that rocket!"  the spread opens, low; the porthole opens on "children": her two
 *               children at the glass. "Tell me why it won't explode!"  on the mother, pointing
 *   R2 RELAX    "Relax! It won't! We didn't design it to!"  the engineer waves, hands on hips
 *   R3 NUMBERS  "Rockets blow up all the time when no one wants them to!"  down the table, row by row (30 in 100, 6 to
 *               8, about 1 for rockets that carry people); "Show me how you know!" the mother's flat palm
 *   R4 STAMP    "Can't know until we launch it!" the shrug, the pull-tab twitches on "launch"; "But the experts say…"
 *               the reader writes that one of them thinks it's more than half; on "twenty" the stamp prints
 *               10–20 IN 100 under "about 1 in 100"
 *   R5 TEN      "Ten or twenty percent?!"  the two rows, close: 1 burst in 100 above 10 to 20
 *   R6 CRAZY    "Only crazy people say it's more!"  a fool's cap drops onto the note about the expert
 *   R7 TALK     "That's how they talk about the AI."  the engineer and the AI maker back to back swivel round; the engineer slides away behind him
 *   R8 ALL      "And the rocket is all of us."  the whole rocket, low; its hull door swings open on everyone aboard
 * Words: copy.ts › D_ROCKET, SHARED.rocket, SHARED.town. Word times: d-time.ts. Edit map: ../EDIT.md (D · ALCH + ROCKET).
 */

// ---------------------------------------------------------------- tweakables (cm across the short side; deg; s)
const APERTURE = 0.14;
/** R1: the porthole's framing (cm across the short side), cut to on "rocket" */
const PORT_SIZE = 8.5;
/**
 * THE CUTS (polish pass: cut between framings, never whip): each lands this long before its word (s): the porthole
 * on "rocket", the engineer on "Relax", the table on "Rockets", the mother on "Show", the shrug on "Can't", the note
 * on "experts", the cap on "crazy", the AI maker on "That's", the whole rocket on "And"; the stamp's row this long
 * before the stamp touches
 */
const RCUT = { word: 0.1, stamp: 0.75, crazy: 0.3 };
/** a singer's scroll is placed from the singer's pose this long into the line (s) */
const BAND_AT = 0.4;
/** the mother's "Tell me why…" and the engineer's "Relax!…" scrolls: fixed places in their shots (16:9 l, 9:16 p) */
const BAND_TELL = { l: { place: 0.2, x: 0.56, align: 'center' as const, width: 0.36 }, p: { place: 0.1, x: 0.5, align: 'center' as const, width: 0.86 } };
const BAND_RELAX = { l: { place: 0.12, x: 0.3, align: 'center' as const, width: 0.42 }, p: { place: 0.1, x: 0.5, align: 'center' as const, width: 0.86 } };
/** the slow push in through the open door starts this long after "And" (s) */
const DOOR_PUSH_FROM = 0.35;
/** figures: framing size and elevation, how high the target rides above the page */
const FIG_SIZE = 14;
const FIG_ELEV = 22;
const FIG_LIFT = 4.2;
/** the table: elevation and size; the stamp row's close-up */
/** (sweep 7) R3 comes in lower and closer (was 58 deg, 13.5 cm), so the bursts that flip up on each row's word
 *  (rocket-spread.ts › FLIP) stand off the page with their shadows, and the rows beyond fall soft; 9:16 keeps the
 *  table's width across the frame (ROW_P) and comes down to TABLE_ELEV_P */
const TABLE_ELEV = 42;
const TABLE_SIZE = 11.2;
/** R3's lens (x APERTURE): stopped down so the row's words stay sharp across the frame (at 0.8 the near rows' words were soft) */
const TABLE_AP = 0.4;
/** R3: the slow move down to each row arrives this long after its word, over this long (s; was 0.6: a lurch) */
const TABLE_MOVE = { lag: 0.45, dur: 0.95 };
/** 16:9: R3 holds the whole table above the low scroll, aimed on its second row, and creeps this far down the page (cm)
 *  on each row's word, while that row's bursts flip (it moved a whole row each time, with the row below half under the scroll) */
const TABLE_CREEP = 0.45;
/** 16:9: R3's aim across the table (cm): a hair left of centre, so each row's figure (ABOUT 30 IN 100…) is whole */
const TABLE_X = -0.8;
const TABLE_ELEV_P = 42;
/** 9:16: R3 aims this far up the page (cm) above each row, so the mother and her questions' board stand whole above
 *  the table and the rows sit over the low scroll (not the desk) */
const TABLE_UP_P = 2.6;
const STAMP_SIZE = 11;
/** 9:16: the table's framing (its full width across the frame) */
const TABLE_P = 19.5;
/** 16:9: the expert's note shots lean this far left (cm) so the fool's cap in the margin is in frame (9:16: NOTE_P),
 *  and the launch field's sky backdrop, standing across the gutter on the right page, stays out of the frame's right
 *  edge (sweep 7, pass 13: at 1.6 its end stood in the right fifth as a pale slab sliced by the frame, 161-167.4) */
const NOTE_SHIFT = 6.4;
/** (r3, mv-cam-d) R5: the move from the stamp's row to the two rows takes this long (s), landing just after the
 *  repeated "Ten" (T.ten2 + 0.15). r2's 0.45 s reframe was a lurch on the word (17 px a frame, 16:9); over 0.75 s it
 *  starts on "percent" and drifts down as the line repeats */
const R5_MOVE = 0.75;
/** "Show me how you know!": aimed this far down the page (y, cm), so her table's rows stand above the low scroll, not half under it (was 1.5) */
const SHOW_Y = -2.0;
/** R8 the whole rocket */
const ALL_SIZE = 25;
const ALL_ELEV = 17;
/** R8 the push in through the open door to everyone aboard (cm across the short side; 16:9 leaves room at the right
 * of the hull for the spoken slip) */
const CROWD_SIZE = 9.6;
const CROWD_SIZE_P = 6.4;
const CROWD_SHIFT = 2.2;
/** "Tell me why…": the mother from her left, low, her questions behind her and the rocket across the gutter. 9:16
 *  (sweep 7, critic #5: at 17 cm across she was a small figure in a bare frame, the top half the dark room) holds her
 *  and her questions' board across the frame (`atP`, `sizeP`), aimed lower on her (`liftP`) so she stands larger */
const TELL = { at: [5.0, 4.6] as [number, number], atP: [-1.2, 5.4] as [number, number], size: 27, sizeP: 13.6, elev: 17, lift: 3.6, liftP: 3.0, az: -26 };
/** 9:16: a row of the table close (its x centre, cm across): the row's words and numbers large, most of its strip of
 *  100, and the table's heading (HOW OFTEN ROCKETS BLOW UP) and her questions above it whole (at x -2.7, 13.5 both
 *  were cut at the right edge, 155-158 and 162-165); the stamp's row and the two rows (R5) aim `up` cm higher, so
 *  the mother stands whole at the top of the frame (she sings "Ten or twenty percent?!"), not cut at the waist */
const ROW_P = { x: -0.9, size: 17.2, up: 3.0 };
/** 9:16: the expert's note shots (on "experts" and the fool's cap on "crazy"): the frame's x centre and width (cm),
 *  from the cap in the margin to the note's right end (at 12.5 cm the note read "…thinks it's mor"), and how far up
 *  the page they aim (cm), so the low scroll sits on the margin and the table's heading stays under the frame (it
 *  showed cut at the bottom, "N ROCKETS BLOW UP") */
const NOTE_P = { x: 0.0, size: 23.5, up: -1.0, elev: 66, band: 0.17 };
/** 16:9: the expert's note shots aim `up` cm up the page and hold `size` cm across, so her questions' board standing
 *  behind the note (rocket-art.ts › QB) is whole above it (sweep 7: the board's heading was cut at the frame's top) */
const NOTE_L = { up: 0.9, size: 13.6 };
/** R4 the engineer's shrug: framed high, so the low scroll sits on the grass under his feet */
const SHRUG = { at: [3.6, -11.2] as [number, number], size: 18, sizeP: 13.5, elev: 26, lift: 2.2 };

interface St {
  B: Bridge;
  keys: CamKey[];
}
const ST = new WeakMap<SectionCtx, St>();

function buildKeys(B: Bridge, P: boolean): CamKey[] {
  const { book, T } = B;
  const k: CamKey[] = alchKeys(B, P).filter((x) => x.t > T.those2 - 1);
  const rocketH = RK.rocket;
  const porthole = { x: rocketH.x + RK.hull.x + RK.port.x, lift: RK.hull.y + rocketH.h / 2 + RK.port.y };
  const tb = RK.table.y1 - 0.35 - 1.55;
  const rowY = (i: number) => tb - i * RK.rowH - 1.0;
  // R1 the wide spread (alch's last key) holds while the leaf lands and the mother and the rocket stand up; then a
  // cut in to the porthole on "rocket"
  k.push(cut(T.rocket - RCUT.word, aim(book, 1, porthole.x, rocketH.y, P ? PORT_SIZE * 0.85 : PORT_SIZE, P, { elev: 12, lift: porthole.lift, ap: APERTURE * 0.6 }), 0.01));
  // "Tell me why it won't explode!": a cut to the mother from her left, low: her questions printed behind her, the
  // rocket she points at across the gutter
  k.push(key(T.tell, 0, aim(book, -1, (P ? TELL.atP : TELL.at)[0], (P ? TELL.atP : TELL.at)[1], P ? TELL.sizeP : TELL.size, P, { elev: TELL.elev, lift: P ? TELL.liftP : TELL.lift, az: TELL.az, ap: APERTURE * 0.8 }), 0.015));
  // R2 the engineer at the rocket's foot
  k.push(cut(T.relax - RCUT.word, aim(book, 1, RS.engineer.x - 1.5, RS.engineer.y + 0.5, P ? 12 : FIG_SIZE + 1, P, { elev: FIG_ELEV, lift: FIG_LIFT + 0.5, az: -10, ap: APERTURE }), 0.012));
  // R3 the table, row by row
  // (9:16: the table's full width is the frame's width, so one framing holds every row)
  // (9:16: each row close, its number large and the first half of its strip of 100)
  if (P) {
    k.push(cut(T.rockets - RCUT.word, aim(book, -1, ROW_P.x, rowY(0) + TABLE_UP_P, ROW_P.size, P, { elev: TABLE_ELEV_P, ap: APERTURE * 0.8 })));
    k.push(key(T.time + 0.35, 0.6, aim(book, -1, ROW_P.x, rowY(1) + TABLE_UP_P, ROW_P.size, P, { elev: TABLE_ELEV_P, ap: APERTURE * 0.8 })));
    k.push(key(T.wants + 0.3, 0.6, aim(book, -1, ROW_P.x, rowY(2) + TABLE_UP_P, ROW_P.size, P, { elev: TABLE_ELEV_P, ap: APERTURE * 0.8 })));
  } else {
    k.push(cut(T.rockets - RCUT.word, aim(book, -1, TABLE_X, rowY(1) - TABLE_CREEP * 0, TABLE_SIZE, P, { elev: TABLE_ELEV, ap: APERTURE * TABLE_AP })));
    k.push(key(T.time + TABLE_MOVE.lag, TABLE_MOVE.dur, aim(book, -1, TABLE_X, rowY(1) - TABLE_CREEP * 1, TABLE_SIZE, P, { elev: TABLE_ELEV, ap: APERTURE * TABLE_AP })));
    k.push(key(T.wants + TABLE_MOVE.lag, TABLE_MOVE.dur, aim(book, -1, TABLE_X, rowY(1) - TABLE_CREEP * 2, TABLE_SIZE, P, { elev: TABLE_ELEV, ap: APERTURE * TABLE_AP })));
  }
  // "Show me how you know!": back to see her with the table
  k.push(cut(T.show - RCUT.word, aim(book, -1, -1.5, SHOW_Y, P ? 18 : 23, P, { elev: 38, lift: 2, ap: APERTURE * 0.7 })));
  // R4 the shrug and the pull-tab; then the reader's note; then the stamp's row
  k.push(cut(T.cant - RCUT.word, aim(book, 1, SHRUG.at[0], SHRUG.at[1], P ? SHRUG.sizeP : SHRUG.size, P, { elev: SHRUG.elev, lift: SHRUG.lift, az: -6, ap: APERTURE })));
  const noteX = P ? NOTE_P.x : RS.expertsNote.x + RS.expertsNote.w / 2 - NOTE_SHIFT;
  k.push(cut(T.experts - RCUT.word, aim(book, -1, noteX, RS.expertsNote.y - 1.3 + (P ? NOTE_P.up : NOTE_L.up), P ? NOTE_P.size : NOTE_L.size, P, { elev: P ? NOTE_P.elev : 55, ap: APERTURE * 0.8 })));
  k.push(cut(stampContact(B.rocket.times!) - RCUT.stamp, aim(book, -1, P ? ROW_P.x : 0, rowY(3) + 0.3 + (P ? ROW_P.up : 0), P ? ROW_P.size : STAMP_SIZE + 2, P, { elev: 60, ap: APERTURE * 0.8 })));
  // R5 the two rows close
  k.push(key(T.ten2 + 0.15, R5_MOVE, aim(book, -1, P ? ROW_P.x : 0, (rowY(2) + rowY(3)) / 2 + (P ? ROW_P.up : 0), P ? ROW_P.size : STAMP_SIZE, P, { elev: 62, ap: APERTURE * 0.8 }), 0.03));
  // R6 the note, as the fool's cap drops in the margin beside it
  k.push(cut(T.crazy - RCUT.crazy, aim(book, -1, noteX, RS.expertsNote.y - 1.2 + (P ? NOTE_P.up : NOTE_L.up), P ? NOTE_P.size : NOTE_L.size + 0.5, P, { elev: P ? NOTE_P.elev : 52, ap: APERTURE * 0.8 }), 0.01));
  // R7 the engineer swivels away and slides out of sight: the AI maker faces us
  k.push(cut(T.thats - RCUT.word, aim(book, 1, RS.boss.x - 1.2, RS.boss.y, P ? 12.5 : 14, P, { elev: 20, lift: FIG_LIFT + 0.4, az: -8, ap: APERTURE }), 0.01));
  // R8 the whole rocket, low; the door opens on everyone
  k.push(cut(T.and - RCUT.word, aim(book, 1, rocketH.x - 0.5, rocketH.y, P ? 26 : ALL_SIZE, P, { elev: ALL_ELEV, lift: 11, ap: APERTURE * 0.6 })));
  // then in through the open door to the people aboard, from "all" to the section's end
  const door = { x: rocketH.x + RK.hull.x, lift: RK.hull.y + rocketH.h / 2 };
  k.push(key(T.usEnd + 0.4, T.usEnd + 0.4 - (T.and + DOOR_PUSH_FROM), aim(book, 1, door.x + (P ? 0 : CROWD_SHIFT), rocketH.y, P ? CROWD_SIZE_P : CROWD_SIZE, P, { elev: 10, az: -4, lift: door.lift - (P ? 0.9 : 0), ap: APERTURE * 0.5 }), 0.012));
  return k;
}

const section: CinemaSection = {
  async setup(ctx) {
    const B = await getBridge(ctx);
    B.attach(ctx);
    ST.set(ctx, { B, keys: buildKeys(B, ctx.cin.portrait) });
  },
  prepare(ctx, t) {
    ST.get(ctx)?.B.prepare(t);
  },
  update(ctx, sub) {
    const st = ST.get(ctx)!;
    const { B } = st;
    B.attach(ctx);
    B.update(sub.t);
    const p = camAt(st.keys, sub.t, sub.frameT);
    ctx.cin.shot(p.pos, p.target, { fov: p.fov, aperture: p.ap });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
    gradeBridge(ctx.cin.grade);
    applyShotLight(B, ctx.cin.grade, sub.frameT);
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    const low: LyricLook = { ...BOOK, place: P ? 0.86 : 0.87 };
    if (!st) return low;
    const { T, rocket } = st.B;
    // each line's scroll sits beside its singer when the singer is in the shot (never over the figure: bandClear),
    // low on clear paper when the shot is the table, the porthole, a note or the rocket
    // (a singer's scroll is placed once per line, from the singer's pose a moment into it, so it never jumps
    // across the frame mid-line when an arm goes up)
    const fixed = (f: typeof rocket.mother, at: number, o: Parameters<typeof bandClear>[2]) => {
      f.update(at);
      const b = bandClear(ctx.cin, f, o);
      f.update(t);
      return b;
    };
    if (t < T.rocket - RCUT.word) return P ? low : { ...BOOK, place: 0.86, x: 0.36, align: 'center', width: 0.5 };
    // (on the camera's own cut frame, the dur-0 key at T.tell: 0.05 s before it the scroll jumped to the mother's
    // place a frame ahead of the cut, 149.80; sweep 10 round 3, critic #4)
    if (t < T.tell) return low;
    void fixed;
    if (t < T.relax - RCUT.word) return { ...BOOK, ...(P ? BAND_TELL.p : BAND_TELL.l) };
    if (t < T.rockets - RCUT.word) return { ...BOOK, ...(P ? BAND_RELAX.p : BAND_RELAX.l) };
    if (t >= T.and - 0.45 && !P) return { ...BOOK, place: 0.5, x: 0.8, align: 'center', width: 0.3 };
    // 9:16's note shots: the scroll in the dark over the book, so the page and the whole table are clear of it (low it lay
    // half over the table's rows). It moves on the cuts in and out
    // (the fool's-cap cut falls 0.03 s before "...twenty percent?!" has been sung: the scroll moves once that line is
    // over, the film's rule (look.ts, AFTER_LINE), so the line ends at the foot where it was sung. Moved on the cut, its
    // last four frames jumped to the top, 165.20-165.30; sweep 10 round 7)
    if (P && ((t >= T.experts - RCUT.word && t < stampContact(rocket.times!) - RCUT.stamp) || (t >= Math.max(T.crazy - RCUT.crazy, T.percent2End + AFTER_LINE) && t < T.thats - RCUT.word))) return { ...BOOK, place: NOTE_P.band };
    // 16:9's table rows: the scroll low on the frame's foot, under the third row (it lay half over its label)
    if (!P && t >= T.rockets - RCUT.word && t < T.show - RCUT.word) return { ...BOOK, place: 0.915 };
    return low;
  },
};
export default section;
