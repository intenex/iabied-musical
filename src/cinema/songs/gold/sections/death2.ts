import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { BOOK } from '../look.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { GdBook, bookGrade } from '../../../heroes/gd-book.ts';
import { seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { DEATH2 } from '../copy.ts';
import { chorusTimes, deathTimes, beatAt, type DeathTimes } from './b-time.ts';
import { pageShot, mixShot, type Shot } from './b-cam.ts';
import { buildRoad, type Road } from './b-road.ts';
import { buildDance, scheduleDeath2, turnTime2, turnShot, TURN_DUR, ROAD_LEAF_CURL, DEATH2_WALKERS, DANCE2_LEFT, WOOD, type Dance } from './b-dance.ts';

/**
 * DEATH2 · 110.55–123.10 · "There is no winner but Death" again (builder B; docs/storyboard-15.md › DEATH2).
 * The leaf turns from ch2's map to the same woodcut BY NIGHT (a black sky cut with stars, a thin moon): the line
 * walking into the grave is the whole town now, hand in hand in Death's chain dance (the washing-woman with her
 * baby, the neighbours, a child, an elder, the sister herself), behind the last of the racers. The King's rule:
 * one fails, the whole town dies.
 *
 *   N1 NIGHT    section start → ≈116.8   "There is no winner but Death" ×2   out of the turn onto the plate; the
 *               camera walks back along the line (the town), then forward to the grave; the line moves up a place
 *               on each "Death"; the reader's note under the plate on the 2nd: "☞ The King's rule: one fails, the
 *               whole town dies."
 *   N2 DIAL     ≈116.8 → ≈119.9          "You don't know how, you only hope"   across to the facing page: his HOW
 *               GOLD IT LOOKS dial at SO CLOSE (a hair further on "hope") beside the PROTONS slip still at 82; the
 *               note on "only": "☞ Hope moved the dial. Nothing moved the 82."
 *   N3 GRAVE    ≈119.9 → 123.10          "There is no winner but Death"   back to Death at the grave, the last of the
 *               town going down; Death holds up the hourglass, its sand run out
 *
 * Words: copy.ts › DEATH2. Times: b-time.ts (deathTimes). Spreads: b-road.ts (the map the leaf turns from),
 * b-dance.ts (the night woodcut). Edit map: EDIT.md › B.
 */

// ---------------------------------------------------------------- tweakables (page cm, s, rad)
/** N1: out of the turn onto the plate, back along the line to the town, forward to the grave */
const N1_A = { x: -0.4, y: -0.8, w: 32, wP: 19.5, tilt: 0.3 };
/** (sweep 9, critic #6) N1_B holds Death whole at the line's head, right of the town: at x -5.6 he stood past 9:16's
 *  right edge for both "There is no winner but Death" (110.7-115.3) and half cut by 16:9's; 9:16 `N1_BP` */
const N1_B = { x: -3.0, y: -3.0, w: 19, wP: 12.5, tilt: 0.52, lift: 2.0 };
const N1_BP = { ...N1_B, x: 0.6, wP: 14.5 };
const N1_C = { x: 1.0, y: -2.6, w: 22, wP: 14, tilt: 0.42, lift: 1.2 };
const N1_CP_OLD = { ...N1_C, y: -3.8 };
/**
 * (sweep 10 round 10, critic 10 X) 9:16 THE KING'S RULE note, "The King's rule: one fails, the whole town dies.", the
 * song's premise, stands whole and uncovered before the cut to the dial: the second line's banner rides over the
 * woodcut's hatched ground above PLATE XIX (`bandP`, of the frame's height; it lay at the frame's foot, 0.95, on the
 * note's second row, "town dies.", until the cut); the pen writes from `from` to `to` s around the 2nd "Death" (it
 * wrote from -0.2 to +1.4 and finished at the cut); the shot aims `cpY` (page cm) so both rows sit higher in the frame.
 * The first line is gone `gone` s after its last word (the kit's `goneBy`), and the banner's place switches then, so
 * the fading first line never jumps to the new place. 16:9 unchanged. `&kingrule=0`: as before
 */
const KING_RULE = { bandP: 0.77, from: -1.3, to: -0.5, cpY: -4.6, gone: 0.35 };
const KING_RULE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('kingrule') !== '0';
const N1_CP = KING_RULE_ON ? { ...N1_C, y: KING_RULE.cpY } : N1_CP_OLD;
/** N2: the dial and the slip on the left page */
const N2 = { x: (DANCE2_LEFT.dial[0] + DANCE2_LEFT.protons[0]) / 2 - 0.6, y: DANCE2_LEFT.dial[1] - 1.2, w: 27, wP: 17.5, tilt: 0.4 };
const N2P = { x: 2.2, y: DANCE2_LEFT.dial[1] - 3.0 };
/** N3: Death at the grave */
const N3_A = { x: 4.6, y: -1.5, w: 17, wP: 12.5, tilt: 0.36 };
const N3_B = { x: 5.6, y: -0.6, w: 13.5, wP: 10, tilt: 0.42 };
/** how far the dial-page shot creeps in while it holds (fraction of the distance) */
const N2_CREEP = 0.05;
/** the cuts land as the next sung line arrives (it shows 0.4 s before its first word), so its scroll never moves
 *  mid-line */
const LINE_IN = 0.42;
/** the slow move in from the turn's wide to the line (at least this long, s), from the section's first frame */
const IN_MOVE = 2.0;
/** 9:16: the first line's scroll, of the frame's height: on the desk under the book's foot, clear of the plate's title
 *  and its caption through the whole move in (above the page it was clear at 111.7 and over the title again by 112.6) */
const LINE1_P = 0.95;
const LINE1_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('line1') === '0';
/**
 * (sweep 10 round 9, critic 9 B2) THE HOPE NOTE, "Hope moved the dial. Nothing moved the 82.", the film's point in nine
 * words, is read whole before the cut to the grave: the pen writes from just after "You" (`from` s) to just before
 * "only" (`to` s before it), so it stands whole about a second (it wrote from "only" to after "hope" and was cut at
 * "moved t" / "the 8."). 16:9 sets it in two rows at the page's left (`L`, page cm), clear of the banner low at the
 * right (in one row across the page it ran under the banner). `&hopenote=0`: as before
 */
const HOPE_NOTE = { from: 0.1, to: 0.1, L: { x: -9.2, w: 8.6, h: 2.6, size: 0.62 } };
const HOPE_NOTE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('hopenote') !== '0';
const FOV = 24;
const APERTURE = 0.035;
/** by night the woodcut is darker: a touch more exposure; the facing page is lit as before */
const EXPOSURE = 1.04;
const EXPOSURE_LEFT = 0.8;

interface St {
  T: DeathTimes;
  book: GdBook;
  road: Road;
  d: Dance;
  turn: number;
  n2: number;
  n3: number;
  start: number;
  line2: number;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = deathTimes(ctx, 'death2');
    const book = await GdBook.create(ctx.cin, { at: 0.6 });
    ctx.group.add(book.group);
    // the map first (the leaf turns from it), then the night woodcut
    const road = await buildRoad(book, 'road', { portrait: ctx.cin.portrait });
    const CT = chorusTimes(ctx, 'ch2');
    road.dial.set(-1e9, 4.32);
    void CT;
    const d = await buildDance(book, 'dance2', { walkers: DEATH2_WALKERS, night: true, notebook: false, start: 0, spacing: 2.6 });
    scheduleDeath2(d, T, beatAt(ctx, T.there1));
    const turn = turnTime2(ctx);
    book.schedule([{ t: -1e9, show: 'road' }, { t: turn, show: 'dance2', dur: TURN_DUR, curl: ROAD_LEAF_CURL }]);
    for (const w of [road.brother, ...road.rivals]) w.fig.lower(turn - 0.2, 0.5);
    road.city.foldAt(turn);
    // (sweep 8) 9:16 in two lines inside the frame: in one it was cut by the frame on both sides ("King's rule: one fails, the whole tow", 115-117); N1_CP aims lower so both lines show
    d.right.note(DEATH2.noteTown, ctx.cin.portrait ? { x: -5.5, y: -13.2, w: 13.0, h: 1.7 } : { x: -8.6, y: -13.35, w: 17.2, h: 1.6 }, ctx.cin.portrait && KING_RULE_ON ? { t0: T.death2 + KING_RULE.from, t1: T.death2 + KING_RULE.to, size: 0.54, lines: 2, align: 'center' } : { t0: T.death2 - 0.2, t1: T.death2 + 1.4, size: ctx.cin.portrait ? 0.54 : 0.6, lines: ctx.cin.portrait ? 2 : 1, align: 'center' });
    // (sweep 8) 9:16 in two lines, inside N2P's frame (one line was cut on both sides, "e moved the dial. Nothing move", 119-120)
    if (!HOPE_NOTE_ON) d.left.note(DEATH2.noteHope, ctx.cin.portrait ? { x: -5.6, y: DANCE2_LEFT.dial[1] - 5.6, w: 15.0, h: 2.4 } : { x: -8.6, y: DANCE2_LEFT.dial[1] - 5.6, w: 17.2, h: 1.6 }, { t0: T.only - 0.1, t1: T.hopeEnd + 0.4, size: 0.66, lines: ctx.cin.portrait ? 2 : 1, align: 'center', ink: 'black' });
    else {
      const HL = HOPE_NOTE.L;
      d.left.note(DEATH2.noteHope, ctx.cin.portrait ? { x: -5.6, y: DANCE2_LEFT.dial[1] - 5.6, w: 15.0, h: 2.4 } : { x: HL.x, y: DANCE2_LEFT.dial[1] - 5.6, w: HL.w, h: HL.h }, { t0: T.you + HOPE_NOTE.from, t1: T.only - HOPE_NOTE.to, size: ctx.cin.portrait ? 0.66 : HL.size, lines: 2, align: ctx.cin.portrait ? 'center' : 'left', ink: 'black' });
    }
    ST.set(ctx, { T, book, road, d, turn, n2: T.you - LINE_IN, n3: T.there3 - LINE_IN, line2: T.death1End + KING_RULE.gone, start: ctx.clock.T(ctx.clock.sec('death2').bar) });
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, book, d } = st;
    const t = sub.t;
    const { cin } = ctx;
    book.update(t);
    st.road.update(t, { walk: () => 1, vision: 1 - minJerk(seg(t, st.turn - 0.3, st.turn + 0.2)) });
    d.death.update(t);
    d.proc.update(t);
    d.dial?.update(t);
    d.protons?.update(t);
    // ---- camera
    const P = cin.portrait;
    const aspect = cin.W / cin.H;
    const shot = (page: typeof d.right, s: { x: number; y: number; w: number; wP: number; tilt: number; lift?: number }) => pageShot(page, s.x, s.y, { w: P ? s.wP : s.w, tilt: s.tilt, fov: FOV, aspect, lift: s.lift });
    const land = st.turn + TURN_DUR;
    // one slow move in from the turn's wide (from the section's first frame) down the line to the grave, then a slow
    // truck along it
    const a0 = Math.max(st.turn + TURN_DUR * 0.5, st.start);
    void land;
    const n1 = mixShot(
      mixShot(turnShot(book, P), shot(d.right, P ? N1_BP : N1_B), minJerk(seg(t, a0, Math.max(a0 + IN_MOVE, T.death1 + 0.6)))),
      shot(d.right, P ? N1_CP : N1_C),
      minJerk(seg(t, T.there2 - 0.2, st.n2 - 0.2)),
    );
    const n2 = P ? shot(d.left, { ...N2, ...N2P }) : shot(d.left, N2);
    const n3 = mixShot(shot(d.right, N3_A), shot(d.right, N3_B), minJerk(seg(t, st.n3, T.death3End + 0.8)));
    // N1 the night woodcut; a CUT to N2 the dial page, held, creeping in; a CUT to N3 Death at the grave (polish
    // pass: cut, never whip)
    let s: Shot;
    let left = 0;
    const ft = sub.frameT;
    if (ft < st.n2) s = n1;
    else if (ft < st.n3) {
      left = 1;
      s = { ...n2, pos: n2.target.clone().add(n2.pos.clone().sub(n2.target).multiplyScalar(1 - N2_CREEP * minJerk(seg(t, st.n2, st.n3)))) };
    } else s = n3;
    cin.shot(s.pos, s.target, { fov: s.fov, focus: s.focus, aperture: APERTURE });
    cin.grade.exposure = EXPOSURE + (EXPOSURE_LEFT - EXPOSURE) * left;
    bookGrade(cin.grade);
    cin.scene.background = new THREE.Color('#0b0806');
    void WOOD;
  },
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    return st && (t < st.turn + TURN_DUR + 0.9 || t > st.n3) ? 0.25 : 0.5;
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...BOOK };
    if (P && KING_RULE_ON) return { ...lyricsAt(st, P, t), goneBy: st.line2 };
    return lyricsAt(st, P, t);
  },
};
function lyricsAt(st: St, P: boolean, t: number): LyricLook {
  {
    // over the night sky; over the facing page's chapter text by the dial (its names are at its top: lyric low
    // under it); beside Death's skull at the end
    if (t >= st.n3) return { ...BOOK, place: P ? 0.14 : 'high', x: P ? 0.5 : 0.3 };
    // (16:9: over the chapter's text, so the note under the dial stays clear)
    // (sweep 8) 16:9: low at the right, under the PROTONS slip: high it was printed over the dial's names
    if (t >= st.n2) return P ? { ...BOOK, place: 0.86 } : { ...BOOK, place: 0.9, x: 0.72, width: 0.44 };
    // (sweep 8) 16:9: over the wide's page heads, above the book (high it was printed over CAP. VII and the plate's title)
    // (sweep 10 round 4) 9:16: at the frame's foot, under the plate (LINE1_P); at 0.16 it lay across the plate's title,
    // THE DAUNCE OF DEATH (110.7-112.7). `&line1=0`: as before
    if (P && KING_RULE_ON && t >= st.line2) return { ...BOOK, place: KING_RULE.bandP };
    return { ...BOOK, place: P ? (LINE1_OLD ? 0.16 : LINE1_P) : 0.068 };
  }
}
export default section;
