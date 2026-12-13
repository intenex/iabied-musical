import { townShade } from './a-town.ts';
import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { AFTER_LINE, BOOK, moveAt } from '../look.ts';
import { GdBook, bookGrade } from '../../../heroes/gd-book.ts';
import { seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { chorusTimes, deathTimes, beatAt, findLine, LINES, type ChorusTimes } from './b-time.ts';
import { pageShot, mixShot, type Shot } from './b-cam.ts';
import { buildRoad, at, walkEase, ROAD, type Road } from './b-road.ts';
import { buildDance, scheduleDeath2, turnTime2, turnShot, TURN_DUR, ROAD_LEAF_CURL, DEATH2_WALKERS, type Dance } from './b-dance.ts';

/**
 * CH2 · 97.22–110.55 · the chorus again, later (builder B; docs/storyboard-15.md › CH2). The brother is on the road
 * now. One spread, a hand-coloured map (b-road.ts): THE ROADES TO THE KINGS CITIE.
 *
 *   M1 ROAD     97.22 → ≈100.3   "If I don't go, then someone will!"   the camera walks with him out of "our Towne"
 *   M2 RIVALS   ≈100.3 → ≈103.4  "Somebody worse, with half my skill!"   across the gutter: on every other town's
 *               road an alchemist walks too, nearer the city; the reader's note in the map's sky on "worse":
 *               "☞ Every town sends one. Every one says the same."
 *   M3 DREAM    ≈103.4 → ≈106.5  "With the gold we'll feed the hungry, we'll cure every ill"   back to the cloud-shaped
 *               slip pasted over the map, "his Dreame": it lifts on "feed" to show the dream's emblem in miniature
 *   M4 DIAL     ≈106.5 → 110.55  "I have to go first! I have to go still!"   in the map's corner, where a compass rose
 *               would be, his HOW GOLD IT LOOKS dial creeps on to SO CLOSE ("first") and past it ("still"); the
 *               PROTONS slip beside it still says 82; on the last downbeat the leaf turns to death2's night woodcut
 *
 * Words: copy.ts › CH2. Times: b-time.ts (chorusTimes). Spread: b-road.ts. Edit map: EDIT.md › B.
 */

// ---------------------------------------------------------------- tweakables (spread cm X, page cm y, s, rad)
/** when each walker sets out (a word), and how long its stretch takes */
/** `&roadshade=0`: the road map's candle shadows at full strength, as before */
const ROAD_SHADE_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('roadshade') === '0';
const WALK: { word: keyof ChorusTimes | 'start'; dur: number }[] = [
  { word: 'start', dur: 9.0 },
  { word: 'someone', dur: 5.5 },
  { word: 'will', dur: 6.0 },
  { word: 'somebody', dur: 5.0 },
  { word: 'worse', dur: 5.5 },
];
/** the vision slip lifts on "feed" over this long */
const VISION_OPEN = 0.8;
/** the dial: where ch1 left it, SO CLOSE on "first", a hair past on "still" */
const DIAL = { from: 3.7, first: 4.0, still: 4.32 };
/** the camera (spread X; page y; w = cm across the frame's width, wP in 9:16) */
const M2 = { X: 7.0, y: 6.4, w: 25, wP: 15, tilt: 0.7, lift: 1.4 };
/** 9:16's M2 holds the reader's note (X 0.6-12) and THE KING'S CITY (X 11.1-16.7) whole, after its creep too (sweep 7:
 * at X 7, 15 wide, the city was cut by the right edge) */
const M2P = { X: 8.65, wP: 18.2 };
/** M3 the vision slip (sweep 9: aimed 0.6 cm higher and a little wider, so the taller title cartouche above the slip,
 *  then the lifted verso that covers it, WHAT THE GOLD WOULD BUY, are whole under the frame's top) */
const M3 = { X: ROAD.vision.X, y: ROAD.vision.Y + 0.3, w: 18.6, wP: 11, tilt: 0.5, lift: 0.4 };
const M4 = { X: ROAD.dial[0] - 3.2, y: ROAD.dial[1] - 0.6, w: 21, wP: 13.5, tilt: 0.5, lift: 0.3 };
const M4P = { X: ROAD.dial[0], y: ROAD.dial[1] - 0.4 };
const FOLLOW = { w: 17, wP: 11, tilt: 0.85, lift: 2.2, ahead: 1.6 };
/** cuts (polish pass: cut between framings, never whip): to the wide spread this long before the leaf turns (s);
 *  held shots creep in by CREEP of the distance; M1 follows the walking brother smoothed over ±FOLLOW_SMOOTH s */
const CUT_WIDE = 0.22;
const CREEP = 0.04;
const FOLLOW_SMOOTH = 0.45;
/**
 * (sweep 10 round 9, critic 9 defect 1) the roads note, "Every town sends one. Every one says the same.", writes from
 * `from` s after "Somebody" to `to` s after "half", so it stands whole about 0.8 s before the cut to the vision slip
 * (it wrote from "worse" to after "skill" and was whole for one frame). `&notewhole=0`: as before
 */
const NOTE_WHOLE = { from: 0.1, to: 0.15 };
const NOTE_WHOLE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('notewhole') !== '0';
const FOV = 24;
const APERTURE = 0.03;
const EXPOSURE = 0.88;
/**
 * the map's light (sweep 7, lens B: M1-M4 read as an evenly lit pale page): the cool window fill and the room's ambient
 * drop to `fill` of the rig's, so the candle low at the left rakes across the map (a warm pool, the far page falling
 * off), and the exposure lifts by `expo` to keep the pool's paper where it was; the grade's contrast gains `contrast`
 * and the lens's falloff `vignette` (pass 10: at 0.4 fill and the book's grade alone M1 still read as a pale page
 * filling the frame; now the paper keeps its warm pool and the frame's edges fall off as in the desk shots). Eased in
 * over `in` s from the section's start and back out over the wide for the turn to death2 (continuous with the
 * neighbours' light)
 */
const MAP_LIGHT = { fill: 0.15, expo: 1.0, in: 0.8, contrast: 0.12, vignette: 0.5 };

interface St {
  T: ChorusTimes;
  book: GdBook;
  road: Road;
  dance: Dance;
  turn: number;
  m2: number;
  m3: number;
  m4: number;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = chorusTimes(ctx, 'ch2');
    const book = await GdBook.create(ctx.cin, { at: 0.6 });
    ctx.group.add(book.group);
    const road = await buildRoad(book, 'road', { portrait: ctx.cin.portrait, note: NOTE_WHOLE_ON ? [T.somebody + NOTE_WHOLE.from, T.half + NOTE_WHOLE.to] : [T.worse - 0.1, T.skill + 0.3] });
    road.dial.set(-1e9, DIAL.from);
    road.dial.creep(T.first - 0.3, T.first + 0.8, DIAL.first);
    road.dial.creep(T.still - 0.2, T.stillEnd + 0.4, DIAL.still);
    road.brother.fig.sing(T.if - 0.2, T.stillEnd);
    road.brother.fig.say((['C1', 'C2', 'C3', 'C4'] as const).flatMap((k) => findLine(ctx, 'ch2', LINES[k])?.words ?? []));
    road.brother.fig.pose(T.i - 0.15, 'boast', 0.4, 'spring');
    // and the woodcut the leaf turns to at the end (death2's, by night, with the whole town in the line)
    const dance = await buildDance(book, 'dance2', { walkers: DEATH2_WALKERS, night: true, notebook: false, start: 0, spacing: 2.6 });
    const DT = deathTimes(ctx, 'death2');
    scheduleDeath2(dance, DT, beatAt(ctx, DT.there1));
    const turn = turnTime2(ctx);
    book.schedule([{ t: -1e9, show: 'road' }, { t: turn, show: 'dance2', dur: TURN_DUR, curl: ROAD_LEAF_CURL }]);
    // the map's walkers fold down flat as the leaf turns over them
    for (const w of [road.brother, ...road.rivals]) w.fig.lower(turn - 0.2, 0.5);
    // the King's city folds flat before the leaf turns (b-road.ts › CITY_FOLD)
    road.city.foldAt(turn);
    ST.set(ctx, { T, book, road, dance, turn, m2: T.somebody - 0.45, m3: T.with - 0.4, m4: T.i - 0.45 });
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, book, road } = st;
    const t = sub.t;
    const { cin } = ctx;
    book.update(t);
    // (sweep 10 round 8, critic 8 defect 11) the road map's soft dark bars (100-103, long shadows from the desk's things by
    // the candle, nothing a viewer can name) at the town's strength (a-town TOWN_SHADE), from the section's bar to the turn
    if (!ROAD_SHADE_OFF) book.light.candle.shadow.intensity = book.shade(t, townShade(1));
    const start = ctx.clock.T(ctx.clock.section.bar);
    const mapK = minJerk(seg(t, start, start + MAP_LIGHT.in)) * (1 - minJerk(seg(t, st.turn - CUT_WIDE, st.turn)));
    const fillK = 1 - (1 - MAP_LIGHT.fill) * mapK;
    book.light.window.intensity *= fillK;
    book.light.ambient.intensity *= fillK;
    road.update(t, {
      walk: (i) => {
        const w = WALK[i] ?? WALK[0];
        const t0 = w.word === 'start' ? start : T[w.word];
        return walkEase(seg(t, t0, t0 + w.dur));
      },
      vision: minJerk(seg(t, T.feed - 0.15, T.feed - 0.15 + VISION_OPEN)) * (1 - minJerk(seg(t, st.turn - 0.3, st.turn + 0.2))),
    });
    st.dance.death.update(t);
    st.dance.proc.update(t);
    st.dance.dial?.update(t);
    st.dance.protons?.update(t);
    // ---- camera
    const P = cin.portrait;
    const aspect = cin.W / cin.H;
    const spreadShot = (s: { X: number; y: number; w: number; wP: number; tilt: number; lift?: number }) => {
      const a = at(s.X);
      return pageShot(a.side < 0 ? road.left : road.right, a.x, s.y, { w: P ? s.wP : s.w, tilt: s.tilt, fov: FOV, aspect, lift: s.lift });
    };
    // M1 walks with him: the camera's target is just ahead of him on his road, following his path smoothed over
    // ±FOLLOW_SMOOTH s (so its corners and his setting off don't jolt the frame)
    const bo = road.brother.origin, path = road.brother.path;
    const posAt = (tt: number) => {
      const f = walkEase(seg(tt, start, start + WALK[0].dur));
      const n = path.length - 1, x = f * n, j = Math.min(n - 1, Math.floor(x)), r = x - j;
      const a = path[j], b = path[Math.min(n, j + 1)];
      return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
    };
    let fx = 0, fy = 0, fw = 0;
    for (let i = -4; i <= 4; i++) {
      const w = Math.cos((i / 5) * (Math.PI / 2));
      const [px, py] = posAt(t + (i / 4) * FOLLOW_SMOOTH);
      fx += w * px;
      fy += w * py;
      fw += w;
    }
    const m1 = pageShot(road.left, bo[0] + fx / fw + FOLLOW.ahead * 0.8, bo[1] + fy / fw + FOLLOW.ahead * 0.3, { w: P ? FOLLOW.wP : FOLLOW.w, tilt: FOLLOW.tilt, fov: FOV, aspect, lift: FOLLOW.lift, yaw: -0.15 });
    const creep = (a: Shot, u: number): Shot => ({ ...a, pos: a.target.clone().add(a.pos.clone().sub(a.target).multiplyScalar(1 - CREEP * u)) });
    const m2 = spreadShot(P ? { ...M2, ...M2P } : M2), m3 = spreadShot(M3), m4 = spreadShot(P ? { ...M4, ...M4P } : M4);
    const spread = turnShot(book, P);
    const ft = sub.frameT, tWide = st.turn - CUT_WIDE;
    const k = (a: number, b: number) => minJerk(seg(t, a, b));
    // M1 with him; CUTS to M2 the rivals' roads, M3 the dream slip, M4 the dial, each held and creeping in; the wide
    // spread for the turn
    let s: Shot;
    if (ft < st.m2) s = m1;
    else if (ft < st.m3) s = creep(m2, k(st.m2, st.m3));
    else if (ft < st.m4) s = creep(m3, k(st.m3, st.m4));
    else if (ft < tWide) s = creep(m4, k(st.m4, tWide));
    else s = spread;
    cin.shot(s.pos, s.target, { fov: s.fov, focus: s.focus, aperture: APERTURE });
    cin.grade.exposure = EXPOSURE * (1 + (MAP_LIGHT.expo - 1) * mapK);
    bookGrade(cin.grade);
    cin.grade.contrast += MAP_LIGHT.contrast * mapK;
    cin.grade.vignette += MAP_LIGHT.vignette * mapK;
    cin.scene.background = new THREE.Color('#0b0806');
  },
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    return st && t > st.turn - 0.3 ? 0.25 : 0.5;
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...BOOK };
    // over the map's sky while he walks; low while the note is written in the sky over the rivals; low by the
    // dream slip and the dial (whose names are at its top)
    // (sweep 8) M1: 16:9 at the right, not over the slip printed "his Dreame"
    if (t < st.m2) return P ? { ...BOOK, place: 0.075 } : { ...BOOK, place: 'high', x: 0.77, width: 0.42 };
    // (sweep 8) 9:16's M2: in the dark over the book (low it lay over the dial's GREY at the frame's foot)
    // (the scroll moves at the cut: 0.35 s before it, it jumped down over the dial and the PROTONS slip still in frame, 102.85-103.2)
    if (P && t < st.m3) return { ...BOOK, place: 0.14 };
    // (sweep 8) 16:9: M2's scroll low on the left page in two rows (in one its tail was cut by the frame and it lay over the
    // walker's head on the road; on the right it covers THE KINGS CITIE's label); M4's over the map's roads at the top,
    // clear of the dial's title and the PROTONS slip's caption
    if (!P && t < st.m3) return { ...BOOK, place: 0.925, x: 0.2, width: 0.27 };
    // (a hair after "With the gold…"'s last word, look.ts `AFTER_LINE`: on its last instant the line jumped to the top
    // for its last frames, its top row cut by the frame, 106.67; sweep 10 round 3, critic #4)
    const mv = P ? {} : moveAt(t, st.T.illEnd + AFTER_LINE);
    if (!P && t >= st.T.illEnd + AFTER_LINE) return { ...BOOK, place: 0.09, x: 0.27, width: 0.46, ...mv };
    return { ...BOOK, place: P ? 0.86 : 'low', ...mv };
  },
};
export default section;
