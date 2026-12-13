import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { BOOK } from '../look.ts';
import { GdBook, bookGrade } from '../../../heroes/gd-book.ts';
import { seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { DEATH1 } from '../copy.ts';
import { deathTimes, beatAt, type DeathTimes } from './b-time.ts';
import { pageShot, mixShot, type Shot } from './b-cam.ts';
import { buildDance, scheduleDeath1, turnTime, turnShot, TURN_DUR, NOTEBOOK, DEATH1_WALKERS, type Dance } from './b-dance.ts';
import { buildPack, schedulePack, PACK_LEAF_CURL, type Pack } from './b-pack.ts';
import { chorusTimes } from './b-time.ts';

/**
 * DEATH1 · ≈58.95–71.44 · "There is no winner but Death" (builder B; docs/storyboard-15.md › DEATH1).
 * The sister answers her brother with the period's own image: THE DAUNCE OF DEATH, a woodcut (cruder and bolder
 * than the book's engravings). The racers walk a slot cut in the page toward the King's capital; the road ends
 * at an open grave under a signpost TO THE KING'S PRIZE, where Death, crowned with the victor's laurel, dances and
 * beckons with his hourglass. On each "Death" the line moves up a place and the man at its head steps down into
 * the earth (the brother is third: he goes in on the last). Between, the brother's own notebook: RECIPES FOR GOLD.
 *
 *   W1 WOODCUT   section start → ≈65.2   "There is no winner but Death" ×2   the plate, the camera settling in on
 *                the grave; a racer goes in on each "Death"; the reader's note under the plate on the 2nd:
 *                "☞ It doesn't matter who wins the race. Whoever gets there, everyone dies."
 *   W2 NOTEBOOK  ≈65.2 → ≈68.45          "You don't know how, you only hope"   a cut across the gutter to the left
 *                page: the notebook's cover lifts on "how" (its leaves are empty), "hope" writes itself in it on
 *                "hope", and the note "☞ No recipe. Only hope." on "only"
 *   W3 DEATH     ≈68.45 → 71.44          "There is no winner but Death"   a cut back to Death at the grave, closer;
 *                the brother steps down into the earth on "Death"; Death raises the hourglass
 *
 * Words: copy.ts › DEATH1. Times: b-time.ts (deathTimes). Spread: b-dance.ts. Edit map: EDIT.md › B.
 */

// ---------------------------------------------------------------- tweakables (page cm, s, rad)
// (the leaf's turn from the brother's PACK spread to the woodcut: b-dance.ts › turnTime, TURN_DUR)
/** the notebook's cover lifts on "how" over this long */
const FLAP_OPEN = 0.75;
/** the open cover's marbled inside catches the candle's bounce off the lit page (gd paper uGdGlow), eased in as it
 * opens: lying open toward the candle it read as a dark slab (65-68) */
const COVER_GLOW = 0.22;
/**
 * the notebook's cover rides the turning leaf into this spread (58.7-59.2), its face away from the candle until the leaf is
 * nearly flat: black leather, then lit brown in a frame or two as the leaf lands (59.1). Paper and limp calf take the
 * candle's bounce off the lit page: this much glow at the leaf's upright moment, gone as it lands
 */
const COVER_TURN_GLOW = 0.55;
/** how far the notebook shot creeps in while it holds (fraction of the distance) */
const W2_CREEP = 0.05;
/** the camera: W1 opens wide on the plate and settles on the grave; W2 the notebook; W3 Death */
const W1_A = { x: -0.2, y: -0.8, w: 32, wP: 19.5, tilt: 0.3 };
const W1_B = { x: 1.2, y: -2.6, w: 23, wP: 15, tilt: 0.36 };
/** W2 (sweep 7, critic #2) is framed 0.6 cm higher in 16:9 than it was (y NOTEBOOK.y + 2.0), so the page's quill
 *  vignette above the open cover's place fills the upper left (b-dance.ts › QUILL); its top stays under the
 *  parable's last line. 9:16 (pass 15) holds the page's width (wP 18.0, xP -0.35; it was 14 cm at NOTEBOOK.x - 1.2,
 *  and the parable's letterpress, 16.8 cm wide, ran off its left edge): the chapter head and the parable whole over
 *  the quill, the inkwell and the notebook, and the cover lying open at the left whole too */
const W2 = { x: NOTEBOOK.x - NOTEBOOK.w / 2, y: NOTEBOOK.y + 2.6, w: 25, wP: 18.0, tilt: 0.3, xP: -0.35, yP: NOTEBOOK.y + 1.0 };
/** the reader's note "No recipe. Only hope." (page cm, its box's top-left): over the notebook, right of the quill */
const NOTE_HOPE = { x: NOTEBOOK.x - NOTEBOOK.w / 2 + 0.6, y: NOTEBOOK.y + NOTEBOOK.h / 2 + 1.75, w: NOTEBOOK.w + 0.4, h: 1.5 };
const W3_A = { x: 4.6, y: -1.5, w: 17, wP: 12.5, tilt: 0.36 };
const W3_B = { x: 5.4, y: -1.1, w: 14.5, wP: 10.5, tilt: 0.4 };
/** the cuts land as the next sung line arrives (it shows 0.4 s before its first word), so its scroll never moves
 *  mid-line */
const LINE_IN = 0.42;
/**
 * (sweep 10 round 10, critic 10 Y) 16:9: the second "There is no winner but Death" rides left of centre (`x`, of the
 * frame's width) from the first line's end, so Death's skull stays clear while his name is sung (centred, the banner's
 * right end lay on his face 63.8-64.9). The first line is gone `gone` s after its last word (the kit's `goneBy`) and the
 * place switches then, so the fading first line never jumps. 9:16 unchanged. `&skull=0`: as before
 */
const SKULL = { x: 0.36, gone: 0.35 };
const SKULL_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('skull') !== '0';
/**
 * the race note under the plate ("It doesn't matter who wins the race. Whoever gets there, everyone dies.") writes from
 * `from` s after the second line's "There" over `dur` s (sweep 9, critic #9: from its "Death" over 2.1 s it was still
 * writing at the cut to the notebook, "Whoever gets the", and its point never printed); it stands whole about 1.2 s
 */
const RACE_NOTE = { from: 0.15, dur: 1.6 };
/** the slow move in from the turn's wide to the woodcut (s), from the section's first frame */
const IN_MOVE = 2.0;
const FOV = 24;
const APERTURE = 0.035;
/** exposure: the woodcut, and the notebook on the brighter left page (nearer the candle) */
const EXPOSURE = 1.0;
const EXPOSURE_LEFT = 0.78;

interface St {
  T: DeathTimes;
  book: GdBook;
  d: Dance;
  p: Pack;
  turn: number;
  w2: number;
  w3: number;
  start: number;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = deathTimes(ctx, 'death1');
    const book = await GdBook.create(ctx.cin, { at: 0.55 });
    ctx.group.add(book.group);
    // the brother's spread first (the leaf turns from it), then the woodcut
    const p = await buildPack(book, 'pack');
    schedulePack(p, chorusTimes(ctx, 'ch1'));
    const d = await buildDance(book, 'dance', { walkers: DEATH1_WALKERS, start: 0 });
    scheduleDeath1(d, T, beatAt(ctx, T.there1));
    const turn = turnTime(ctx);
    book.schedule([{ t: -1e9, show: 'pack' }, { t: turn, show: 'dance', dur: TURN_DUR, curl: PACK_LEAF_CURL }]);
    // the reader's notes
    // (sweep 8) 9:16 in three lines, inside W1_B's frame: 17 cm wide it was cut by the frame on both sides ("…esn't matter who wins the race. Whoever gets", 63-65)
    d.right.note(DEATH1.noteRace, ctx.cin.portrait ? { x: -5.4, y: -13.2, w: 13.2, h: 2.2 } : { x: -8.6, y: -13.35, w: 17.2, h: 2.3 }, { t0: T.there2 + RACE_NOTE.from, t1: T.there2 + RACE_NOTE.from + RACE_NOTE.dur, size: ctx.cin.portrait ? 0.46 : 0.5, lines: ctx.cin.portrait ? 3 : 2 });
    // the brother's title, written long ago at the head of his notebook's first leaf
    d.left.note(DEATH1.bookTitleHand, { x: NOTEBOOK.x - NOTEBOOK.w / 2 + 0.9, y: NOTEBOOK.y + NOTEBOOK.h / 2 - 0.5, w: NOTEBOOK.w - 1.6, h: 1.1 }, { t0: -1e9, t1: -1e9 + 1, size: 0.72, align: 'center', ink: 'black' });
    d.left.note(DEATH1.bookHope, { x: NOTEBOOK.x - 1.5, y: NOTEBOOK.y + 1.2, w: 3.0, h: 1.1 }, { t0: T.hope, t1: T.hopeEnd + 0.2, size: 0.8, align: 'center', ink: 'black' });
    // the reader's note over the notebook, beside the page's vignette (b-dance.ts › QUILL)
    d.left.note(DEATH1.noteHope, NOTE_HOPE, { t0: T.only - 0.1, t1: T.hopeEnd + 0.5, size: 0.6, lines: 1, align: 'center' });
    ST.set(ctx, { T, book, d, p, turn, w2: T.you - LINE_IN, w3: T.there3 - LINE_IN, start: ctx.clock.T(ctx.clock.sec('death1').bar) });
  },
  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (st && t < st.turn + TURN_DUR + 0.1) st.p.rig.prepare(t);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, book, d } = st;
    const t = sub.t;
    const { cin } = ctx;
    book.update(t);
    d.death.update(t);
    d.proc.update(t);
    st.p.rig.update(t);
    st.p.brother.update(t);
    const open = minJerk(seg(t, T.how - 0.1, T.how - 0.1 + FLAP_OPEN));
    d.flap?.set(open);
    const lf = book.shown(t);
    d.flap?.glow(lf.u < 1 ? COVER_TURN_GLOW * Math.sqrt(Math.sin(Math.PI * lf.u)) : 0, COVER_GLOW * open);
    // ---- camera
    const P = cin.portrait;
    const aspect = cin.W / cin.H;
    const shot = (page: typeof d.right, s: { x: number; y: number; xP?: number; yP?: number; w: number; wP: number; tilt: number }) => pageShot(page, P ? s.xP ?? s.x : s.x, P ? s.yP ?? s.y : s.y, { w: P ? s.wP : s.w, tilt: s.tilt, fov: FOV, aspect });
    // out of the turn: from the spread (the leaf landing) down onto the woodcut
    const a0 = Math.max(st.turn + TURN_DUR * 0.5, st.start), a1 = a0 + IN_MOVE;
    const w1 = mixShot(mixShot(turnShot(book, P), shot(d.right, W1_A), minJerk(seg(t, a0, a1))), shot(d.right, W1_B), minJerk(seg(t, a1, st.w2)));
    const w2 = shot(d.left, W2);
    const w3 = mixShot(shot(d.right, W3_A), shot(d.right, W3_B), minJerk(seg(t, st.w3, T.death3End + 0.8)));
    // W1 the woodcut (in from the turn, then one slow push); a CUT to W2 the notebook on "You", held, creeping in;
    // a CUT to W3 Death at the grave (polish pass: cut, never whip)
    let s: Shot;
    let left = 0;
    const ft = sub.frameT;
    if (ft < st.w2) s = w1;
    else if (ft < st.w3) {
      left = 1;
      s = { ...w2, pos: w2.target.clone().add(w2.pos.clone().sub(w2.target).multiplyScalar(1 - W2_CREEP * minJerk(seg(t, st.w2, st.w3)))) };
    } else s = w3;
    cin.shot(s.pos, s.target, { fov: s.fov, focus: s.focus, aperture: APERTURE });
    cin.grade.exposure = EXPOSURE + (EXPOSURE_LEFT - EXPOSURE) * left;
    bookGrade(cin.grade);
    cin.scene.background = new THREE.Color('#0b0806');
  },
  // a short shutter while the leaf turns and the camera comes down onto the woodcut (no smear)
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    // short through the turn and on the close shot of the dancing Death (his snaps would smear)
    return st && (t < st.turn + TURN_DUR + 1.0 || t > st.w3) ? 0.25 : 0.5;
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...BOOK };
    // over the woodcut's sky (the procession and the grave are low); over the notebook's chapter text on the left
    // page; beside Death's skull, over the sky on the left, at the end
    const gone = !P && SKULL_ON ? { goneBy: st.T.death1End + SKULL.gone } : {};
    if (t >= st.w3) return { ...BOOK, place: P ? 0.14 : 'high', x: P ? 0.5 : 0.3, ...gone };
    if (t >= st.w2) return { ...BOOK, place: P ? 0.84 : 'low', ...gone };
    if (!P && SKULL_ON && t >= st.T.death1End + SKULL.gone) return { ...BOOK, place: 'high', x: SKULL.x, ...gone };
    return { ...BOOK, place: P ? 0.16 : 'high', ...gone };
  },
};
export default section;
