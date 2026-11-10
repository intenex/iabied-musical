import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, C_V2 } from '../copy.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { BOARD } from '../../../heroes/sd-board.ts';
import { Searchlights, type SearchlightOpts } from '../../../heroes/sd-searchlights.ts';
import { SECTIONS, VIEWS } from '../../../heroes/sd-stadium.ts';
import { INK, DOWN, CARD_GRADE, cardsEye, type Layer, type Picture } from '../../../heroes/sd-cards.ts';
import { countTimes, unwatchedAt, type CountTimes } from '../../../heroes/sd-map.ts';
import { v2Times, type V2Times } from './c-time.ts';
import { CWorld } from './c-world.ts';
import { NORTH, NORTH_U, planesPic, planesInk, onePercentPic, onePercentInk } from './c-pics.ts';

/**
 * V2 · ≈72.20–79.94 · WORLD WAR II; LESS THAN 1% (builder C). Storyboard: docs/storyboard-18.md › V2. Brief:
 * docs/book/18-shut-it-down.md (Ch. 13: the Allies mobilized about 60–80 million personnel and deployed 600,000
 * aircraft; Ch. 14: stopping wouldn't cost even 1 percent of fighting and winning World War II). The stadium
 * arithmetic (a card per plane: six stadiums of them; the whole bowl = the war, one section = 1%) is ours on the
 * book's figures, labelled so on the board's NEXT panel.
 * Shots (chosen on the frame time, moving on sub.t):
 *   V1 poster   start → "sixty" − 0.05   the south stand's platform on the north end and the board over it: the
 *                                       north end flips into a home-front poster (white aircraft in formation on a
 *                                       sea-blue sky) on "World"; the board's head tips in WORLD WAR II on "Two"
 *   V2 numbers  → "planes" − 0.06        (V1's camera, one push from "World") in to the board as the planes fly below it a step a beat:
 *                                       60–80 MILLION MOBILIZED on "million", 600,000 AIRCRAFT on "thousand"
 *   V3 bowl     → "war." + 0.03          high over the south rim, the whole bowl: on "planes" the formation spreads
 *                                       round every stand, a card a plane: the stadium full of them
 *   V4 whole    → "one" + ONE.cut        the platform again, wide: the board's caption 600,000 PLANES = THIS STADIUM
 *                                       FULL, SIX TIMES OVER, the NEXT panel OUR ARITHMETIC ON THE BOOK'S FIGURES;
 *                                       THE WHOLE STADIUM = WORLD WAR II tips in over the full bowl
 *   V5 close    → end                    a cut in to board and section on the beat before "one" (sweep 9: the wide
 *                                       held to "percent" and the close had 1.1 s): on "one" every section round it
 *                                       goes dark but the one under the board, which holds the shutdown's little
 *                                       picture with seats to spare; ONE SECTION = 1% under THE WHOLE STADIUM =
 *                                       WORLD WAR II, then STOPPING THE RACE: LESS THAN 1% on "same"
 * Words: copy.ts › C_V2 (all SHARED.ww2). Times: c-time.ts › v2Times. Edit map: ../EDIT.md › C.
 */

// ---------------------------------------------------------------- tweakables
/** V1–V2: the platform's lens (deg) on the north end and the board, and ONE min-jerk push to the board from "World"
 *  to `settle` s after "million" (V1 and V2 are one camera: it was a 2× zoom in 0.85 s, a snap zoom, the polish pass;
 *  then a push from "Two" to "million" + 0.5 that peaked at 29 / 41 px a frame; round 3: 2.4 s, from "World") */
const POSTER = { fov: 23, pfov: 40, tgtY: 34, boardFov: 10.5, pboardFov: 19, boardY: 9.2, pboardY: 8, settle: 0.9 };
/** V1: the poster ripples in from the centre on "World" (s) */
const POSTER_RIPPLE = 0.5;
/** V3: high over the south rim, looking north over the bowl (VIEWS.aerial: height m, tilt deg), the slow rise */
const AERIAL = { height: 150, tilt: 34, pheight: 190, ptilt: 44, rise: 18 };
/** V3: the formation spreads round the bowl from the north end on "planes" (s for the lap) */
const SPREAD = 0.7;
/** V4: the wide from the platform (deg) and its aim */
const WIDE = { fov: 30, pfov: 50, tgtY: 28 };
/** V5: the one section (north end, upper tier, under board): a hard cut `cut` s after "one" (on the beat) to board and
 *  section close (`fov` deg), creeping in by `creep` (a fraction of the fov), where the bowl round the section goes dark
 *  on "one". It was a 3.7× zoom in 0.9 s (a snap zoom, the polish pass); sweep 9: the cut came 0.3 s after "percent"
 *  and the board's four rows (THE WHOLE STADIUM = WORLD WAR II, the idea's first statement) had 1.1 s to be read;
 *  from "one" they have 1.6 s */
const ONE = { sec: 62, fov: 7.5, pfov: 14, cut: -0.04, creep: 0.03 };
/** the searchlights (sweep 7: V1-V2 was the plainest board in the film, a small board in a flat empty sky): a battery
 *  in the city beyond the north end, on with the cut into the verse, their beams standing up into the haze behind the
 *  board while the crowd plays the war; the inner pair lean in to cross over the clock, the outer pair lean out. Each
 *  beam: the lamp on the ground (m), lean across (deg, + = toward +x), tilt toward the field (deg), a slow sweep
 *  (amplitude deg, period s, phase). Brighter / dimmer: `power`; thinner: `width` */
const SEARCHLIGHTS: SearchlightOpts = {
  beams: [
    // the inner pair: up either side of the board, leaning a touch apart (in the push's end both aspects see them)
    { at: [-22, 0, -246], lean: -4, tilt: 4, sweep: 1.5, period: 11, phase: 0.1 },
    { at: [24, 0, -242], lean: 5, tilt: 3, sweep: 1.5, period: 13, phase: 0.6 },
    // the outer pair: leaning in, crossing high over the board (the wides)
    { at: [-88, 0, -236], lean: 19, tilt: 9, sweep: 3, period: 15, phase: 0.35 },
    { at: [92, 0, -250], lean: -17, tilt: 8, sweep: 3, period: 12, phase: 0.85 },
  ],
  width: 1.0,
  spread: 0.0025,
  length: 900,
  fall: 300,
  color: [0.78, 0.86, 1.0],
  power: 0.013,
};
/** board cues: after their words (s) */
const CUE = { title: 0.08, mobilized: 0.1, planes: 0.1, stadiums: 0.25, arithmetic: 0.55, whole: 0.35, one: 0.12, stop: 0.04 };

// ---------------------------------------------------------------- state
let T: V2Times;
let CT: CountTimes;
let W: CWorld;
let ONE_PIC: Picture;
let LIGHTS: Searchlights;
const posterCache = new Map<number, Picture>();

type Shot = 'poster' | 'numbers' | 'bowl' | 'whole' | 'close';
function shotAt(ft: number): Shot {
  if (ft < T.sixty - 0.05) return 'poster';
  if (ft < T.planes - 0.06) return 'numbers';
  if (ft < T.war2 + 0.03) return 'bowl';
  if (ft < T.one + ONE.cut) return 'whole';
  return 'close';
}

/** the flip frame (one per beat from "World") */
function frameAt(t: number) {
  let n = 0;
  for (const b of T.beats) if (b > T.world + 1e-3 && b <= t + 1e-3) n++;
  return n;
}
function poster(t: number) {
  const k = frameAt(t);
  let p = posterCache.get(k);
  if (!p) {
    p = planesPic(W.cards, NORTH, k);
    posterCache.set(k, p);
  }
  return p;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Cam = { p: THREE.Vector3; tg: THREE.Vector3; fov: number; ap: number; near?: number };

function camera(id: Shot, t: number, P: boolean): Cam {
  const south = cardsEye(NORTH_U.uc);
  const northZ = W.board.world(0, 0, 0).z + 12;
  switch (id) {
    case 'poster':
    case 'numbers': {
      // from "World" one slow push in to the board as the poster flips in (the numbers land on it as it arrives)
      const u = minJerk(seg(t, T.world, T.million + POSTER.settle));
      const f0 = P ? POSTER.pfov : POSTER.fov;
      const f1 = P ? POSTER.pboardFov : POSTER.boardFov;
      const fov = Math.exp(Math.log(f0) + (Math.log(f1) - Math.log(f0)) * u);
      const tg = V(0, POSTER.tgtY, northZ).lerp(W.board.world(0, P ? POSTER.pboardY : POSTER.boardY, 0), u);
      return { p: south, tg, fov, ap: 0, near: 0.5 };
    }
    case 'bowl': {
      const u = smooth(seg(t, T.planes - 0.06, T.war2 + 0.03));
      const v = VIEWS.aerial({ height: (P ? AERIAL.pheight : AERIAL.height) + AERIAL.rise * u, tilt: P ? AERIAL.ptilt : AERIAL.tilt, yaw: 0, target: V(0, 6, -20), portrait: P });
      // yaw 0 faces north: the camera is south of the target
      return { p: v.pos, tg: v.target, fov: v.fov, ap: 0, near: 1 };
    }
    case 'whole': {
      const u = smooth(seg(t, T.war2, T.one));
      return { p: south, tg: V(0, WIDE.tgtY + 1 * u, northZ), fov: (P ? WIDE.pfov : WIDE.fov) - 2 * u, ap: 0, near: 0.5 };
    }
    case 'close': {
      // the cut in: the board and the one section together, a slow creep
      const u = smooth(seg(t, T.one + ONE.cut, T.end));
      const sec = SECTIONS[ONE.sec].centre;
      const board = W.board.world(0, BOARD.h * 0.45, 0);
      const both = board.clone().lerp(sec, 0.45);
      return { p: south, tg: both, fov: (P ? ONE.pfov : ONE.fov) * (1 + ONE.creep * (1 - u)), ap: 0, near: 0.5 };
    }
  }
}

/** every card in the bowl at frame time ft */
function cardFrame(ft: number) {
  const layers: Layer[] = [
    // V1–V2: the north end's poster, the planes a step a beat
    { t0: T.world, region: NORTH, picture: (t) => poster(t), flip: { kind: 'ripple', at: [0.5, 0.5], dur: POSTER_RIPPLE }, clean: true },
    // V3: the formation spreads round the whole bowl from the north end on "planes", flying on a step a beat
    { t0: T.planes, fn: (i) => planesInk(i, frameAt(ft)), flip: { kind: 'round', from: 0, dur: SPREAD, both: true } },
    // V5: every section dark but one; the shutdown's little picture inside it
    { t0: T.one, fn: (i) => onePercentInk(i, ONE.sec, ONE_PIC), flip: { kind: 'round', from: 0.5, dur: 0.35, both: true } },
  ];
  return { base: DOWN, layers, lights: { level: 1 } };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = v2Times(ctx);
    CT = countTimes(ctx.clock);
    W = await CWorld.create(ctx, 'v2');
    ONE_PIC = onePercentPic(ONE.sec);
    LIGHTS = new Searchlights(SEARCHLIGHTS);
    ctx.group.add(LIGHTS.group);
    // the board: chorus 1's count up (WATCHED 12 · UNWATCHED 12); the war's numbers, then the stadium arithmetic
    const B = W.board;
    B.set('head', SHARED.it.tonight, { tone: 'yellow' }).set('line1', null).set('line2', null).set('cap', null).set('next', null);
    B.set('nameL', SHARED.count.watched).set('nameR', SHARED.count.unwatched);
    B.count((t) => unwatchedAt(t, CT), T.start, T.end, 'numR');
    B.count((t) => SHARED.count.steps[0] - unwatchedAt(t, CT), T.start, T.end, 'numL');
    B.drop('head', C_V2.title, T.two + CUE.title, { tone: 'yellow' });
    B.drop('line1', C_V2.mobilized, T.million + CUE.mobilized);
    B.drop('line2', C_V2.planes, T.thousand + CUE.planes);
    B.slide('cap', C_V2.stadiums, T.planes + CUE.stadiums);
    B.drop('next', C_V2.arithmetic, T.planes + CUE.arithmetic);
    B.drop('line1', C_V2.whole, T.war2 + CUE.whole);
    B.drop('line2', C_V2.onePercent, T.percent + CUE.one);
    B.drop('cap', C_V2.stop, T.same + CUE.stop, { ink: 'red' });
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const P = cin.portrait;
    const id = shotAt(ft);
    const c = camera(id, t, P);
    // (no handheld shake on "one": the bowl going dark carries it)
    const pos = c.p.clone();
    cin.shot(pos, c.tg, { fov: c.fov, focus: pos.distanceTo(c.tg), aperture: c.ap });
    W.update(cin, ctx, sub, {
      stadium: { near: c.near ?? 0.2 },
      cards: cardFrame(ft),
      board: { level: 1 },
    });
    LIGHTS.pose(t, 1);
    Object.assign(cin.grade, CARD_GRADE);
  },
  hud(ctx, t) {
    if (!location.search.includes('cdebug')) return;
    const c = ctx.cin.hud;
    c.fillStyle = '#ffcc00';
    c.font = '600 28px monospace';
    c.fillText(`C v2 · ${shotAt(t)} · ${t.toFixed(2)}`, 64, 64);
  },
  lyrics: (ctx, t): LyricLook => {
    const id = T ? shotAt(t) : 'poster';
    const P = ctx.cin.portrait;
    if (id === 'bowl') return { ...RALLY, place: P ? 0.5 : 0.56 };
    // the close on the board and the one section: the line in the dark sky beside the board, off the picture
    if (id === 'close') return P ? { ...RALLY, place: 0.15 } : { ...RALLY, place: 0.36, x: 0.835, align: 'center', width: 0.28 };
    // 9:16: the sky over the board is the calm dark; 16:9: low over the field
    return { ...RALLY, place: P ? 0.15 : 0.9 };
  },
};
export default section;
