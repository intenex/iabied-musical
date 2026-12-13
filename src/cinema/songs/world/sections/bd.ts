import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { seg, smooth, easeInOutCubic } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { NIGHT } from '../look.ts';
import { E_BD } from '../copy.ts';
import { printGrade, slip } from '../../../heroes/wd-print.ts';
import { bdTimes, type BdTimes } from './bd-time.ts';
import { Atlas, AT } from './bd-atlas.ts';

/**
 * BD · 228.14–259.03 · HER alone, piano and strings (builder E). The aliens' sky: an antique celestial atlas,
 * open on a desk under one lamp (bd-atlas.ts). Storyboard: docs/storyboard-12.md › BD. Brief:
 * docs/book/12-the-world-doesnt-end-when-you-die.md (the breakdown's rows). Book: Ch. 9 (aliens who solved
 * their alignment problem meet the wall of stars eaten by "the thing that ate Earth"; the two minds make peace
 * and check it by reading each other; the aliens would know we meant no harm, and still wish we had never been;
 * the young species whose stars were eaten before they could grow up).
 *
 * One continuous camera that holds still between eased moves (camPlan below, each move keyed to a sung word):
 *   B1  "Somewhere far, some aliens who got their AI right"  close on their sky (it fills the frame, a match on
 *       br's night), pulling up off the page to the plate: their constellations, the cartouche COELUM ALTERUM.
 *       On "AI right" the Keeper, CUSTOS (a lantern on a crook: their AI), floods with gold; the camera settles
 *       low beside it. Slip: ALIENS WHO SOLVED THE PROBLEM WE DIDN'T.
 *   B2  "Will find a wall of eaten stars across their night"  across the gutter to the right page: from "wall"
 *       blue-black ink spreads from the plate's edge, each star flaring machine blue as it's reached and going
 *       out; on "stars" HIC FUERUNT STELLAE is engraved in the ink; on "night" the treaty line is
 *       drawn along the ink's edge and the two seals are stamped. Slips: THE WALL…, then THEIR AI AND OURS….
 *   B3  "They'll know we didn't mean to"  one slow move to the whole treaty (TREATY_HOLD): both seals on the
 *       line (the slip THEIR AI AND OURS… is about them), TERRA ⊕ at the wall's far end (Earth, where it began)
 *       printing on, and the ink where the young worlds will surface. Held through B4.
 *   B4  "That we never meant to waste it all"  the same held frame: the young worlds surface in the ink.
 *       Slip: ALSO LOST…. (r2 pushed in to TERRA here and lost the seals while their slip was up.)
 *   B5  "But they'll wish we'd never been at all"  pull back to the whole book; on "been" it closes; the lamp
 *       goes down to black before the outro.
 * Words: E_BD (copy.ts). Word times: bd-time.ts. Edit map: ../EDIT.md (E · BD + OUTRO).
 */

// ---------------------------------------------------------------- tweakables (seconds relative to words)
/** CUSTOS's gold wash: from "ai" + a over b s */
const CUSTOS = [-0.1, 1.0] as const;
/** the ink spreads from "wall" + a to "night" + b (s); its front overshoots to FRONT_END (> 1 = filled to the line) */
const INK = [0.0, 0.2] as const;
const FRONT_END = 1.18;
/** HIC FUERUNT STELLAE engraves over this long from "stars" */
const LETTER = 1.6;
/** the treaty line draws over this long from "night"; the seals stamp at "night" + these */
const TREATY = 1.3;
const SEALS = [1.05, 1.45] as const;
const SEAL_DUR = 0.22;
/** TERRA prints on from "know" over this long; the young worlds from "never" */
const TERRA = 0.8;
const YOUNG = 1.6;
/** the book closes from "been" + a to the last "all"'s end + b; the lamp goes out from that end + c to the section end − d */
const CLOSE = [0.0, 0.7] as const;
const LAMP = [0.9, 0.25] as const;
/** the slips: [from, to] as word keys + offsets (see slips()). Each is LAID ON, not faded (sweep 10, round 4): it is
 * uncovered left to right over SLIP_IN, whole and opaque where it shows, and leaves the same way over SLIP_OUT. A cream
 * slip fading up over the dark atlas showed as an empty grey bar for a frame or two before its dark words could be
 * seen (232.8, 237.9, 245.1, 246.2): it read as a blink. Where one slip takes over another's box (THE WALL -> THEIR
 * AI AND OURS) the new one is laid over the old, which stays whole until it is covered and is then gone. */
const SLIP_IN = 0.3;
const SLIP_OUT = 0.26;
/** THE WALL -> THEIR AI AND OURS (sweep 10, round 8): the old slip is taken off with its own wipe, ending at the new
 * slip's old start, and the new one is laid on SLIP_SWAP_GAP later. Laid over the old in place (the round 4 way), the
 * two slips' words met at the wipe's edge with nothing between them, and for about six frames (241.4-241.6) the card
 * read as one garbled caption. `?wdslip=0` shows the old way. */
const SLIP_SWAP_GAP = 0.13;
const SLIP_SWAP = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdslip') === '0');
/**
 * The camera's moves (camPlan), in seconds relative to their words: the rise to the Keeper lands `rise` after "AI";
 * the move across the gutter starts `wallFrom` after "right" ends and lands `wall` after "wall"; the move to the
 * whole treaty starts `terraFrom` after "night" (after both seals have stamped on the held wide) and lands `terra`
 * after "mean". Longer moves are calmer: keep each one's peak under ~25 px a frame (tools/mvqa/camana.py).
 */
const MOVE_IN = { rise: 0.0, wallFrom: -0.6, wall: 1.7, terraFrom: 1.75, terra: 0.9 };
/**
 * 9:16's read-along row (the block's foot, as a share of the frame's height; the kit's 'low' is 0.83). In the tall frame
 * the book's lower border and cream margin lie across 0.78-0.86 for the first two lines, and the white line sat on
 * them (sweep 10's critic: grey words on cream, the chequer through "stars"); at 0.915 every line is on the dark
 * table under the book for the whole section.
 */
const LYRIC_PLACE_PORT = 0.925;
/** 9:16, the last line ("But they'll wish we'd never been at all"): the row just under the book's edge in B5's pose
 * (WIDE.p), from this long after the line before it ends (the row changes while no line is up) */
const LYRIC_PLACE_PORT_WIDE = 0.795;
const LYRIC_WIDE_FROM = 0.9;
/** 16:9, "Will find a wall of eaten stars across their night" (round 10): the pan across the gutter carries CUSTOS and
 *  its line through the frame's bottom-left corner, 234.9-236.5, where the read-along's 'low' row (0.86) lay over them.
 *  This line's row is lifted to `place` (its foot; x unchanged: moved right, its end lay on the page's cream margin at
 *  239-241), from `from` s before "Will" to `to` s before "They'll": both inside the gaps, after the line before has gone
 *  (~234.7) and after this one has (~241.8; the kit drops a line at its look's first change after its last word, so an
 *  earlier switch cuts the fades short). `?wdcustos=0` keeps the 'low' row */
const LYRIC_WALL_L = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdcustos') === '0'), place: 0.78, from: 0.3, to: 0.2 };
/** 9:16's B2 pose looks this far up the page (0 = its foot, 1 = its head; it was 0.42): lower lifts the book in the
 * tall frame, so the page's foot and its MERIDIES margin clear the read-along's row */
const B2_PORT_Y = 0.335;
/** 9:16's B2 pose stands this much further back from its target (a scale on its offset). Round 10: at 1 the wall's
 *  legend HIC FUERUNT STELLAE engraved out to the frame's right edge (its last E on the edge, 239.0-242.2); moving the
 *  pose right instead cut "theirs" seal at the left edge as it stamped (242.1). 1.1 holds both whole with a margin.
 *  `?wdhic=0` is the old pose */
const B2_PORT_BACK = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdhic') === '0') ? 1.1 : 1;
/**
 * 9:16's B1 pose, the plate and the Keeper: the page point it looks at and the offset from it (the landing; the opening
 * is B1_PORT_BACK further back). Sweep 10, round 4: 8% further back and looking lower down the page (it was
 * [0.325, 0.35] and [-0.21, 7.95, 4.94]), so the page's head stays under the slip and its foot ends above the
 * read-along: the first row ("Somewhere far,") lay on the page's lit fore-edge, the second on the table.
 */
const B1_PORT = { tgt: [0.325, 0.312], off: [-0.227, 8.59, 5.34] } as const;
/** 9:16's opening pose: this much further back than B1's landing (sweep 9) */
const B1_PORT_BACK = 1.07;
/**
 * B5's move down onto the closed cover starts `from` after its word and lands `land` before the section's end.
 * 16:9 waits for the last "all" to end (the closed book is whole in its wide). 9:16 starts just after "been", as the
 * right half begins to swing over, and follows it to where it lands: the open spread is wider than a tall frame, so
 * the closed book (the left half) sat with its left edge off the frame and the right half of the frame empty for
 * ~1.5 s while the camera waited (sweep 7); it lands a little earlier so the book is clear of the frame's edge as it
 * lands (its lower left corner ~40 px in at 1080); one longer move is calmer too.
 */
const COVER_MOVE = { l: { word: 'all2End', from: 0.6, land: 0.3 }, p: { word: 'been', from: 0.1, land: 0.8 } } as const;
/**
 * B3-B4's held frame, the whole treaty: both seals (lower left), TERRA (right) and the young worlds (below it) in frame,
 * clear of the slip and the lyric, from "They'll know" to the pull back. Target (page coords, atlas.at) and the
 * offset from it (world); 9:16 stands back further and a little to the left (the seals and TERRA are wider apart
 * than a tall frame), so the treaty line runs gently up to Earth.
 */
const TREATY_HOLD = { l: { tgt: [1.235, 0.29], off: [-0.9, 6.9, 5.4] }, p: { tgt: [1.21, 0.3], off: [-1.9, 11.6, 7.0] } } as const;
/**
 * B5's pose for the last line, "But they'll wish we'd never been at all": target (world) and the offset from it.
 * 16:9 (sweep 10, round 4): the whole book, stood back and framed high, so the book's foot ends above the read-along's
 * row and the line lies on the dark table (it lay on the page's chequered border and the grey fore-edge: "at all" was
 * grey on grey). 9:16: not the whole spread (a landscape book in a tall frame was a band across the middle third with
 * dark wood over 60% of the frame): the Keeper, the wall and TERRA, the spread wider than the frame, with the line
 * just under the book's edge (LYRIC_PLACE_PORT_WIDE).
 */
const WIDE = { l: { tgt: [0, 0.6, 1.6], off: [0, 18.45, 11.9] }, p: { tgt: [1.25, 0.6, 0.4], off: [0, 22.0, 8.9] } } as const;
/**
 * B5's pull back: it starts `from` (a word key + s) and lands `land`. It used to land on "been" (253.5), two seconds into
 * the line, so the page's border travelled up through the words as they were sung; now it has all but landed when "But"
 * starts and holds until the book closes on "been". Keep its peak under ~25 px a frame (camana).
 */
const WIDE_MOVE = { l: { from: ['allEnd', 0.5], land: ['but', 0.5] }, p: { from: ['allEnd', 0.5], land: ['but', 0.5] } } as const;
/** 16:9: the ALIENS slip sits right of the Keeper, on open sky (top left it covered the plate's title cartouche
 * COELUM ALTERUM while the camera holds on the Keeper); fractions of the frame */
const SLIP_ALIENS_L = { x: 0.66, y: 0.44, w: 0.3, h: 0.15 };
/** 9:16: every slip's box, high and slim, so it ends above the plate's title cartouche at the Keeper hold */
const SLIP_P = { x: 0.06, y: 0.035, w: 0.88, h: 0.085 };
/** lens */
const APERTURE = 0.05;
/** fov (16:9, 9:16) */
const FOV = { l: 36, p: 54 };
/** bloom for the machine-blue flares (the print itself never blooms: its colours stay under 1) */
const GLOW = 0.6;

let atlas: Atlas;
let T: BdTimes;
let built: Promise<void> | null = null;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * The camera's plan: a held pose per shot and one eased move into it, keyed to words. The camera holds still
 * between the moves (r1 drifted through 13 spline keys for all 31 s and never rested, peaking at 60 px a frame);
 * each move starts and lands at rest. [move start, move end] in seconds; target (world), offset from the target
 * (world), fov scale. The first entry is the opening pose (no move).
 */
function camPlan(portrait: boolean): { t0: number; t1: number; tgt: THREE.Vector3; off: THREE.Vector3; f: number }[] {
  const a = (px: number, py: number) => atlas.at(px, py);
  const P = portrait;
  const H = P ? TREATY_HOLD.p : TREATY_HOLD.l;
  const CM = P ? COVER_MOVE.p : COVER_MOVE.l;
  const WD5 = P ? WIDE.p : WIDE.l;
  const WM = P ? WIDE_MOVE.p : WIDE_MOVE.l;
  return [
    // B1: close on their sky (a match on br's night) ... (9:16, sweep 9: the rise off the sky carried the MAGNITUDINES legend and the
    // Keeper's caption up through the lyric's row while "some aliens" was sung; 9:16 opens on the plate instead, a little further back
    // than where it lands (`B1_PORT_BACK`), so the slow push keeps every word of the plate above the lyric from the first frame)
    P ? { t0: T.start, t1: T.start, tgt: a(B1_PORT.tgt[0], B1_PORT.tgt[1]), off: v(B1_PORT.off[0], B1_PORT.off[1], B1_PORT.off[2]).multiplyScalar(B1_PORT_BACK), f: 1 } : { t0: T.start, t1: T.start, tgt: a(0.25, 0.44), off: v(0, 3.9, 0.7), f: 1 },
    // ... one slow rise off the page to the plate and the Keeper, landing as CUSTOS floods gold on "AI" (9:16, sweep 8: far enough
    // back and left that the MAGNITUDINES legend is whole and clear of the lyric)
    { t0: T.start + 0.15, t1: T.ai + MOVE_IN.rise, tgt: P ? a(B1_PORT.tgt[0], B1_PORT.tgt[1]) : a(0.38, 0.55), off: P ? v(B1_PORT.off[0], B1_PORT.off[1], B1_PORT.off[2]) : v(-0.5, 7.4, 4.6), f: 1 },
    // B2: across the gutter to the right page, landing on "wall"; held while the ink spreads, the letters
    // engrave, the treaty draws and the seals stamp
    { t0: T.rightEnd + MOVE_IN.wallFrom, t1: T.wall + MOVE_IN.wall, tgt: P ? a(1.16, B2_PORT_Y) : a(1.18, 0.42), off: P ? v(-0.3, 8.6, 6.4).multiplyScalar(B2_PORT_BACK) : v(-0.9, 9.6, 7.1), f: 1 },
    // B3: to the whole treaty (both seals, TERRA, the young worlds' ink), landing on "mean"; held through B4 as
    // the young worlds surface
    { t0: T.night + MOVE_IN.terraFrom, t1: T.mean + MOVE_IN.terra, tgt: a(H.tgt[0], H.tgt[1]), off: v(H.off[0], H.off[1], H.off[2]), f: 1 },
    // B5: back to the whole book, landing on "been" (it closes there; 16:9 holds it) ...
    { t0: T[WM.from[0]] + WM.from[1], t1: T[WM.land[0]] + WM.land[1], tgt: v(WD5.tgt[0], WD5.tgt[1], WD5.tgt[2]), off: v(WD5.off[0], WD5.off[1], WD5.off[2]), f: 1 },
    // ... then down onto its closed cover as the lamp goes out (9:16: following the cover as it swings over, COVER_MOVE)
    { t0: T[CM.word] + CM.from, t1: T.end - CM.land, tgt: P ? v(-4.5, 1.2, 1.0) : v(-4.1, 1.2, 0.3), off: v(0, P ? 17 : 11, P ? 8 : 6.5), f: 1 },
  ];
}

/** the camera at t: hold the last pose reached, or ease (min-jerk) from it into the next one */
function camAt(portrait: boolean, t: number) {
  const plan = camPlan(portrait);
  let tgt = plan[0].tgt.clone();
  let off = plan[0].off.clone();
  let f = plan[0].f;
  for (let i = 1; i < plan.length; i++) {
    const m = plan[i];
    if (t <= m.t0) break;
    const k = minJerk(seg(t, m.t0, m.t1));
    tgt = tgt.lerp(m.tgt, k);
    off = off.lerp(m.off, k);
    f += (m.f - f) * k;
  }
  return { tgt, off, f };
}

const section: CinemaSection = {
  setup(ctx) {
    atlas = new Atlas();
    ctx.group.add(atlas.group);
    T = bdTimes(ctx);
  },
  async prepare() {
    built ??= loadFonts().then(() => atlas.build());
    await built;
  },
  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    cin.camera.far = 400;
    const ink = easeInOutCubic(seg(t, T.wall + INK[0], T.night + INK[1]));
    const close = smooth(seg(t, T.been + CLOSE[0], T.all2End + CLOSE[1]));
    atlas.update({
      t,
      custos: smooth(seg(t, T.ai + CUSTOS[0], T.ai + CUSTOS[0] + CUSTOS[1])),
      front: ink * FRONT_END,
      letter: seg(t, T.stars, T.stars + LETTER),
      treaty: easeInOutCubic(seg(t, T.night, T.night + TREATY)),
      seals: [seg(t, T.night + SEALS[0], T.night + SEALS[0] + SEAL_DUR), seg(t, T.night + SEALS[1], T.night + SEALS[1] + SEAL_DUR)],
      terra: smooth(seg(t, T.know, T.know + TERRA)),
      young: smooth(seg(t, T.never, T.never + YOUNG)),
      close,
      lamp: 1 - smooth(seg(t, T.all2End + LAMP[0], T.end - LAMP[1])),
      glow: 1,
    });
    // ---- the camera: held poses and one eased move into each (camPlan)
    const { tgt, off, f } = camAt(cin.portrait, t);
    const pos = tgt.clone().add(off);
    const fov = (cin.portrait ? FOV.p : FOV.l) * f;
    cin.shot(pos, tgt, { fov, aperture: APERTURE, focus: off.length() });
    printGrade(cin, { night: true, glow: GLOW });
    cin.scene.background = new THREE.Color(0, 0, 0);
  },
  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const box0 = P ? { x: cin.W * SLIP_P.x, y: cin.H * SLIP_P.y, w: cin.W * SLIP_P.w, h: cin.H * SLIP_P.h } : { x: cin.W * 0.04, y: cin.H * 0.06, w: cin.W * 0.34, h: cin.H * 0.15 };
    for (const s of slips()) {
      const B = !P && s.id === 'slip-aliens' ? SLIP_ALIENS_L : null;
      const box = B ? { x: cin.W * B.x, y: cin.H * B.y, w: cin.W * B.w, h: cin.H * B.h } : box0;
      // laid on from the left, taken off from the left (a slip that is covered by the next just stops: `covered`)
      const kin = minJerk(seg(t, s.from, s.from + SLIP_IN));
      const kout = s.covered ? (t >= s.to ? 1 : 0) : minJerk(seg(t, s.to - SLIP_OUT, s.to));
      if (kin <= 0 || kout >= 1) continue;
      c.save();
      c.beginPath();
      c.rect(box.x + box.w * kout - 1, box.y - 2, box.w * (kin - kout) + 2, box.h + 4);
      c.clip();
      slip(c, box, s.text, { id: `world/bd/${s.id}`, voice: 'caption', sub: s.sub, size: P ? 50 : 56, maxLines: 2 });
      c.restore();
    }
  },
  // 9:16: the last line sits just under the book's edge in B5's pose (the place changes in the gap before it: PLACE_HOLD)
  lyrics: (ctx, t) => ({
    ...NIGHT,
    place: !ctx.cin.portrait
      ? LYRIC_WALL_L.on && t >= T.will - LYRIC_WALL_L.from && t < T.theyll - LYRIC_WALL_L.to ? LYRIC_WALL_L.place : 'low'
      : t >= T.allEnd + LYRIC_WIDE_FROM ? LYRIC_PLACE_PORT_WIDE : LYRIC_PLACE_PORT,
  }),
};
export default section;

/** the caption slips, each keyed to the words it explains */
function slips(): { id: string; text: string; sub: string; from: number; to: number; covered?: boolean }[] {
  return [
    { id: 'slip-aliens', text: E_BD.slipAliens, sub: E_BD.slipAliensSub, from: T.ai, to: T.will + 0.2 },
    // THE WALL and THEIR AI AND OURS share the box: the wall is wiped off, then the next is laid on (SLIP_SWAP)
    SLIP_SWAP
      ? { id: 'slip-wall', text: E_BD.slipWall, sub: E_BD.slipWallSub, from: T.eaten, to: T.night + 0.9 }
      : { id: 'slip-wall', text: E_BD.slipWall, sub: E_BD.slipWallSub, from: T.eaten, to: T.night + 0.9 + SLIP_IN, covered: true },
    { id: 'slip-peace', text: E_BD.slipPeace, sub: E_BD.slipPeaceSub, from: T.night + 0.9 + (SLIP_SWAP ? SLIP_SWAP_GAP : 0), to: T.that - 0.1 },
    { id: 'slip-young', text: E_BD.slipYoung, sub: E_BD.slipYoungSub, from: T.never + 0.4, to: T.but - 0.2 },
  ];
}

void AT;
