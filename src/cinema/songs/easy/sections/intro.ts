import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { verdict } from '../../../kit/verdict.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { Style, TIMES, fc, di } from '../../../heroes/flapboard.ts';
import { BOARD_BOT, BOARD_W, COLS, HEADER_N, HPX, Sched, cellPos, colX, field, fieldPos, getWorld, poseHall, rowY, type World } from './ch-world.ts';
import { chipAt } from './ch-chip.ts';
import { glide } from './glide.ts';
import { INTRO, SHARED } from '../copy.ts';

/**
 * INTRO (0.18-16.30): THE BOARD OF THE FUTURE.
 *
 * Book: "Prediction is very difficult, especially about the future"; some
 * questions are hard calls (which path, and when), some are easy calls (where
 * the paths end up), and competent futurism is knowing which is which.
 *
 *  0.2   black; one flap's split line glows (the Cherenkov point). The clock
 *        ticks are the flap: every tick it clicks over, a hairline flash.
 *  ~2    more split lines wake on the ticks: a constellation that is a grid;
 *        the rows riffle in; the pendants thunk on: a departures board for
 *        THE FUTURE in a vast dark hall.
 *  3.56  "Some things about the future, you can't know": DEPARTS riffles and
 *        never lands; one row nearly settles on 1000 YRS (Wilbur's forecast)
 *        and throws it away on "can't"; HARD CALL · WHEN: UNKNOWABLE on "know".
 *  7.1   the breath: drift along the rows; ROUTE shimmers in fog; the rows
 *        whose destination can't be known are stamped HARD CALL.
 *  9.96  "Some things..": every destination riffles, the lamps swell.
 * 11.94  "...you can.": MELTED / LOSES / BUILT slam top to bottom, EASY CALL
 *        row by row; SUPERINTELLIGENCE keeps riffling (withheld).
 * 12.5   header flips to EASY CALL · No. 01 · OVERTURE; push into row 1 until
 *        its bone flap fills the frame and turns (the white of the ice, 16.30).
 *
 * Words on screen: copy.ts (INTRO, SHARED.board). Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks, used only if a word is missing from the timing (the aligned take's own values) */
const FB = { some1: 3.56, future: 4.36, cant: 6.52, know: 6.8, some2: 9.96, you: 11.94, can: 12.08 };
/** 1000 YRS starts landing this long after "future"; its 7th letter lands this long before "can't" */
const FORECAST_START = 0.55;
const FORECAST_STOP = 0.12;
/** the hard rows' STATUS stamps HARD CALL in the breath (no word to key to): the first row at, then one more row every */
const HARD_STAMP_AT = 8.55;
const HARD_STAMP_STEP = 0.32;
/** "...you can.": MELTED slams on "you", LOSES on "can", BUILT this long after "can"; each STATUS lands this long after its slam */
const SLAM3_AFTER_CAN = 0.16;
const STATUS_AFTER_SLAM = 0.14;
/** the header flips to EASY CALL, then the sub-header lands (the music after "can.") */
const HEADER_EASY_AT = 12.35;
const SUB_AT = 12.9;
/** shots: point until this long before "Some"; when until WHEN_END; drift until "Some" (2nd); slam until the push (PUSH_AFTER_CAN); then the push-in */
const POINT_LEAD = 0.3;
const WHEN_END = 7.2;
/**
 * the push starts PUSH_AFTER_CAN s after "can", as BUILT's STATUS lands (SLAM3_AFTER_CAN + STATUS_AFTER_SLAM): its
 * line-up truck leads, and the distance starts closing PUSH_ZOOM_LAG s later (as the sub-header lands). It started on
 * the 3rd beat of the next bar (13.28, before that 13.7) with the truck and the push together: 9:16 peaked at 59 px a
 * frame for a second, 16:9 at 40 (now ~42 and ~27; mv-cam-e, 2026-10-26). Its first half-second is a slow ease, so
 * the three verdicts still read as it starts.
 */
const PUSH_AFTER_CAN = 0.3;
const PUSH_ZOOM_LAG = 0.5;
/**
 * the push ends PUSH_END_Z m from row 1's first STATUS flap, closing the distance in equal ratios (on the log of the
 * distance), so the flap grows at an even rate. Its speed eases up over the share PUSH_EASE[0] of the push and down
 * over PUSH_EASE[1] (glide.ts). The lens lines up on the flap (a truck: its view stays square to the board) in the
 * first PUSH_LINEUP s, on PUSH_LINEUP_EASE, while it is still far and the push is still slow, so the flap comes to
 * the centre early and the rest is a straight push into it. It used to close the distance in equal metres on an
 * ease-in-out cubic (the last second as fast as a cut; review-c, 2026-10-26), then in equal ratios on a smoothstep
 * with the truck in step with the distance closed: the truck ran on to the end, when the lens was close, and the
 * push peaked at 84 px/frame in 16:9, 124 in 9:16 (now 40 and 59; mv-01s, 2026-10-26)
 */
const PUSH_END_Z = 0.42;
const PUSH_EASE: [number, number] = [0.35, 0.1];
const PUSH_LINEUP = 1.4;
const PUSH_LINEUP_EASE: [number, number] = [0.2, 0.5];
/** the HARD CALL chip right of STATUS in the drift: drawn from DETAILS_SHOW, lands at DETAILS_CHIP_AT */
const DETAILS_SHOW = 8.7;
const DETAILS_CHIP_AT = 8.75;
/**
 * 16:9: the first line ("Some things about the future, you can't know") sits in rows on the clear black left of the
 * board (x, max width and baseline as frame fractions), not over its flipping letters; it keeps this place from its
 * pre-roll until `until` s after "know", when it has left and the next line hasn't come (review-c, 2026-10-26: the
 * line ran over the DEPARTS digits and its unsung words were grey on grey)
 */
const LINE1_LEFT = { x: 0.25, width: 0.42, place: 0.86, until: 1.5 };
/**
 * every line the intro draws that arrived before the cut to the drift shot (WHEN_END) has gone by that cut (the kit's
 * LyricLook.goneBy, 7d846aa5): the first line ("...you can't know") used to fade over the drift's board 7.2-7.7, under
 * the kit's 0.7 s linger after its last word (mv-cam-e, 2026-10-26)
 */
const LINE1_GONE_BY = WHEN_END;
/**
 * the opening, 0 to the cut on "Some" (3.26): the lit header wakes first (sweep 10 round 8, critic8's lift). The film
 * opened on one flap's glowing split line in black, then dim rows struck through by their split lines; the premise,
 * DEPARTURES · THE FUTURE, was not on screen until 9.9, and on a phone the first three seconds were near-black.
 * Now the opening is a slow wide that holds the whole header (in 9:16 too): the row hoods come on first
 * (`hoodFrom`-`hoodTo`, at `hood` for this shot and at their usual 1 from the cut on; only the header has letters yet,
 * so it is what the light shows: a lamp on the board would also show its blank cells; the static set stays dark to
 * the cut, or the hoods' strips over the big blank cells come up in the shot's last frames), DEPARTURES lands
 * on the first tick at or after `depAfter` (fallback `depFb`) and · THE FUTURE on the next tick (fallback `gap`
 * later), so the header reads by about 1.7 s; the rows wake under it on the same ticks as before, and the pendants and
 * the hall come on at 3.18 as before. Nothing is added: the same flaps and ticks, lit sooner. The header used to land
 * on "Some" and "future", out of frame. `camL` / `camP`: the wide's start and end (position, target, fov) in 16:9 /
 * 9:16. `&introhead=0` on the studio URL = before (the close hold on the point cell)
 */
const HEAD_FIRST = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('introhead') === '0'),
  depAfter: 0.55,
  depFb: 0.7,
  gap: 0.5,
  hoodFrom: 0.25,
  hoodTo: 1.1,
  hood: 3.2,
  camL: { from: [0.0, 8.9, 17.6], to: [0.2, 8.6, 16.6], tgtFrom: [0.0, 9.6, 0], tgtTo: [0.2, 9.3, 0], fov: 34 },
  camP: { from: [0, 8.8, 25.6], to: [0, 8.4, 24.7], tgtFrom: [0, 9.7, 0], tgtTo: [0, 9.3, 0], fov: 62 },
};
/**
 * HEAD_FIRST's wide in a language whose header is shorter than the 23 cells (ja 出発案内・未来行き, zh-Hans 出发 · 未来):
 * the header sits left-aligned on the board, so the English wide framed it small at the left of a row of blank cells.
 * The wide aims at the lit cells' middle and comes in toward it by the lit share of the row, never closer than `minK`
 * of its English distance. English fills all 23 cells: its wide is unchanged. `&headfit=0` on the studio URL = before
 */
const HEAD_FIT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('headfit') === '0'),
  minK: 0.6,
};
/**
 * With HEAD_FIRST, both aspects: the first line's read-ahead waits for the cut on "Some" (3.26) instead of pre-rolling over
 * the opening wide, where its blurred words lay on the waking rows for the shot's last frames (sweep 10 round 8).
 * The 'point' shot wears a look of its own (mode 'quiet'), so the kit's PLACE_HOLD holds the line until the look it is
 * sung in; it arrives on the cut, 0.3 s before its first word. `&leadcut=0` on the studio URL = before
 */
const LEAD_AT_CUT = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('leadcut') === '0');
/**
 * The opening wide's light (sweep 10 round 8, the director's note on HEAD_FIRST: the header read by 2 s, but the picture was
 * a flat, dim grey grid: the hoods at 3.2 lit the pinstripe of every blank cell on the board, and nothing glowed).
 * The wide keeps its framing, its ticks and its pace and gets the old close-up's light. It starts from black.
 * - `hood`: the row hoods stay low in this shot, so the rows below are black until their letters and split lines wake.
 * - `ink`: the printed letters carry their own light (the board's ink luminance), so the header is the brightest thing in
 *   the frame, and the rows' letters light as they land.
 * - `bloom`, `bloomThr`, `bloomKnee`, `bloomFalloff`: the shot's bloom takes light from `bloomThr` up (the renderer's
 *   own passes start at 0.8), so the lit letters and the hinge lines glow: the soft pool around the header, falling off
 *   into black. A higher `bloomFalloff` (to 1) widens the veil; a lower one hugs the letters.
 * - `flare`, `flareUp`, `flareDown`, `flareHold`: each header flap's split line flares as the flap turns (up over
 *   `flareUp` s before its letter lands, dying over `flareDown` s after, to `flareHold`): the hot hinge and blue bloom of
 *   the old first image, run once along the header, no pulse; the hinge stays lit blue through the letters after it.
 * - the pool lamps (`poolLamps`: the monument's two floods, dark in the intro, posed on the header for this shot only and
 *   put back in the same call; no beam): they rake the lit cells from both ends, so the header's tiles (the bone
 *   pinstripes, the bevels) stand in a long soft pool, brightest in the middle, gone a row below. `poolPower`, up over
 *   `poolFrom`-`poolTo`; each lamp sits `poolSide` m beyond its end of the lit header, at `poolY`, `poolZ` m in front,
 *   and aims `poolAim` of the header's half width past its middle at height `poolAimY`; cone `poolCone` rad, half
 *   falloff `poolRange` m. A shorter header (ja, zh-Hans) takes the pool with it (`headSpan`).
 * `&introlight=0` on the studio URL = HEAD_FIRST's flat wide; `&introhead=0` = the old close-up (this is off with it)
 */
const INTRO_LIGHT = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const C = {
    on: HEAD_FIRST.on && q?.get('introlight') !== '0',
    hood: 0.7,
    ink: 0.6,
    poolLamps: [3, 4],
    poolPower: 2,
    poolFrom: 0.15,
    poolTo: 1.3,
    poolSide: 5.6,
    poolY: 12.3,
    poolAimY: 12.25,
    poolZ: 5,
    poolAim: 0.27,
    poolCone: 0.08,
    poolRange: 16,
    poolColor: [0.95, 0.9, 0.82] as [number, number, number],
    flare: 4,
    flareUp: 0.4,
    flareDown: 0.5,
    flareHold: 0.8,
    bloom: 0.9,
    bloomThr: 0.3,
    bloomKnee: 0.3,
    bloomFalloff: 0.8,
  };
  return C;
})();
/**
 * 9:16, the 'when' shot (3.26-7.2, "Some things about the future, you can't know"): the frame's right edge falls in the
 * gap between DEPARTS and FROM (`gap`: 0 at DEPARTS's last cell edge, 1 at FROM's first), so DEPARTS stands whole at the
 * right and no cut FROM letters show. The camera keeps its height, distance, lens and move; it only slides left, so the
 * board's own left end and the dark wall fill the left (the station board reads from its edge). It used to cut the FROM
 * column to three letters at the right edge (ONE / YOU / NEX / HEA / THE / SUP / BUI; critic10 row 4, sweep 10 round 10).
 * 16:9 is untouched. `&whenedge=0` on the studio URL = before
 */
const WHEN_EDGE_P = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('whenedge') === '0'),
  gap: 0.5,
};
const _edgeCam = new THREE.PerspectiveCamera();
const _edgeV = new THREE.Vector3();
/** x where the frame's right edge (at mid height) meets the board's plane (z = 0), for a camera at pos looking at tgt */
function rightEdgeX(pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aspect: number) {
  _edgeCam.fov = fov;
  _edgeCam.aspect = aspect;
  _edgeCam.near = 0.05;
  _edgeCam.far = 400;
  _edgeCam.updateProjectionMatrix();
  _edgeCam.position.copy(pos);
  _edgeCam.up.set(0, 1, 0);
  _edgeCam.lookAt(tgt);
  _edgeCam.updateMatrixWorld(true);
  _edgeV.set(1, 0, 0.5).unproject(_edgeCam).sub(pos);
  return pos.x + _edgeV.x * (-pos.z / _edgeV.z);
}
/** the grade (bloom kicks and the flash hit on "you") */
const GRADE = {
  exposure: 1.0,
  bloom: 0.38,
  bloomKick: 0.25,
  halation: 0.25,
  vignette: 0.45,
  grain: 0.06,
  lift: [0.002, 0.003, 0.006] as [number, number, number],
  contrast: 1.08,
  flash: 0.12,
  flashColor: [0.8, 0.88, 1.0] as [number, number, number],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').trim();

interface T {
  some1: number;
  future: number;
  cant: number;
  know: number;
  some2: number;
  you: number;
  can: number;
  end: number;
  ticks: number[];
}

function timesFor(ctx: SectionCtx): T {
  const c = ctx.clock;
  const lines = c.linesIn('intro');
  const find = (txt: string) => lines.find((l) => norm(l.text).startsWith(txt));
  const wAt = (l: (typeof lines)[number] | undefined, word: string, fb: number) => l?.words.find((w) => norm(w.text).startsWith(word))?.t0 ?? fb;
  const a = find('some things about');
  const b = find('some things');
  const b2 = lines.find((l) => norm(l.text) === 'some things');
  const y = find('you can');
  const [, end] = c.range('intro');
  const ticks = c.audio.snare.filter((x) => x >= 0.05 && x < 8.2);
  return {
    some1: wAt(a, 'some', FB.some1),
    future: wAt(a, 'future', FB.future),
    cant: wAt(a, 'cant', FB.cant),
    know: wAt(a, 'know', FB.know),
    some2: (b2 ?? b)?.words[0]?.t0 ?? FB.some2,
    you: wAt(y, 'you', FB.you),
    can: wAt(y, 'can', FB.can),
    end,
    ticks,
  };
}

// rows of the board (intro and ch1 share them)
export const ROWS = {
  ice: 0,
  molecule: 1,
  ticket: 2,
  numbers: 3,
  flight: 4,
  year: 5,
  asi: 6,
  asi2: 7,
};
export const FROM_TEXT = SHARED.board.rows;
const EASY_ROWS = [0, 2, 4];
const HARD_ROWS = [1, 3, 5];
const DEST_TEXT = SHARED.board.dest;

/** the point cell: row 0, DEPARTS column 3 */
const P_ROW = 0;
const P_COL = COLS.departs[0] + 3;

let world: World | null = null;
let TT: T | null = null;
let sched: Sched | null = null;
let monoSched: Sched | null = null;

function build(W: World, T: T) {
  const L = W.L;
  const S = new Sched(L.n, 1);
  const pc = L.grid[P_ROW][P_COL];
  // ---- the point cell clicks over on every tick
  T.ticks.forEach((tk, k) => {
    const ch = TIMES[Math.floor(Math.abs(Math.sin(k * 12.9898) * 43758.5) % TIMES.length)];
    S.progs[pc].land(tk, ch, { from: tk - 0.075, rate: 14, punch: 0.8 });
  });
  // ---- DEPARTS: ticks early, then riffles forever (row 0 nearly lands 1000 YRS)
  for (let r = 0; r < 8; r++) {
    const cells = field(L, r, 'departs');
    cells.forEach((ci, i) => {
      if (ci === pc) return;
      const wake = 1.9 + 0.12 * r + 0.05 * i;
      T.ticks.filter((x) => x > wake && x < T.some1).forEach((tk, k) => {
        if ((k + i + r) % 2) return;
        S.progs[ci].land(tk, TIMES[(k * 7 + i * 3 + r) % TIMES.length], { from: tk - 0.075, rate: 14, punch: 0.4 });
      });
    });
    S.riffle(cells, T.some1, { rate: 15, charset: TIMES, jitter: 0.08 });
  }
  S.riffle([pc], T.some1, { rate: 15, charset: TIMES });
  // the forecast that almost holds (Wilbur's, on the FLIGHT row): 1000 YRS lands letter by letter, the last never does
  const dep0 = field(L, ROWS.flight, 'departs');
  const f = INTRO.almostForecast;
  const tA = T.future + FORECAST_START;
  const slot = (T.cant - FORECAST_STOP - tA) / 8;
  dep0.forEach((ci, i) => {
    if (i < 7) S.progs[ci].land(tA + i * slot, fc(f[i]), { from: tA + i * slot - 0.9, rate: 7, charset: TIMES });
  });
  S.riffle(dep0, T.cant, { rate: 17, charset: TIMES, jitter: 0.05 });
  // ---- FROM rows riffle in on the ticks as the board wakes
  const wakeTicks = T.ticks.filter((x) => x > 2.4);
  for (let r = 0; r < 8; r++) {
    const T0 = wakeTicks[Math.min(wakeTicks.length - 1, Math.floor(r / 2))] ?? 2.7 + r * 0.25;
    S.text(field(L, r, 'from'), FROM_TEXT[r], T0 + (r % 2) * 0.12, { style: r === 7 ? Style.Dim : Style.Night, stagger: 0.02, lead: 0.55, rate: 20 });
  }
  // ---- ROUTE: fogged, re-flipping slowly (the path is unknowable)
  for (let r = 0; r < 8; r++) {
    const cells = field(L, r, 'route');
    cells.forEach((ci, i) => {
      for (let k = 0; k < 14; k++) {
        const tk = 3.0 + k * 0.95 + 0.9 * Math.abs(Math.sin(ci * 3.1 + k * 1.7));
        S.progs[ci].land(tk, fc((i + k + r) % 3 === 0 ? SHARED.board.routeFog : String.fromCharCode(65 + ((ci * 7 + k * 5) % 26)), Style.Hard), { from: tk - 0.35, rate: 10, soft: true, styleR: Style.Hard });
      }
    });
  }
  // ---- HARD rows: destination riffles forever, STATUS stamped HARD CALL in the breath
  HARD_ROWS.forEach((r, k) => {
    S.riffle(field(L, r, 'dest'), T.know - 0.2 + k * 0.1, { rate: 9, styleR: Style.Hard });
    S.text(field(L, r, 'status'), SHARED.board.status.hard, HARD_STAMP_AT + k * HARD_STAMP_STEP, { style: Style.Hard, styleR: Style.Hard, stagger: 0.03, lead: 0.5 });
  });
  // ---- "Some things..": destinations riffle; "...you can.": they slam
  const slam = [T.you, T.can, T.can + SLAM3_AFTER_CAN];
  EASY_ROWS.forEach((r, k) => {
    S.text(field(L, r, 'dest'), DEST_TEXT[r], slam[k], { stagger: 0.022, from: T.some2 + 0.05 * k, rate: 16, punch: 1.4 });
    S.text(field(L, r, 'status'), SHARED.board.status.easy, slam[k] + STATUS_AFTER_SLAM, { style: Style.Easy, stagger: 0.026, lead: 0.35, punch: 1.2 });
  });
  // SUPERINTELLIGENCE: withheld, riffling into the chorus
  S.riffle(field(L, ROWS.asi, 'dest'), T.some2 + 0.2, { rate: 16, jitter: 0.1 });
  // ---- header
  const H = L.header;
  const nDep = INTRO.header.departures.length;
  if (HEAD_FIRST.on) {
    // the header wakes first, on the opening's ticks (HEAD_FIRST)
    const { tDep, tFut } = headTimes(T);
    S.text(H.slice(0, nDep), INTRO.header.departures, tDep, { stagger: HEAD_STAGGER[0], lead: 0.5 });
    S.text(H.slice(nDep), INTRO.header.theFuture, tFut, { stagger: HEAD_STAGGER[1], lead: 0.5 });
  } else {
    S.text(H.slice(0, nDep), INTRO.header.departures, T.some1, { stagger: 0.035, lead: 0.6 });
    S.text(H.slice(nDep), INTRO.header.theFuture, T.future, { stagger: 0.03, lead: 0.5 });
  }
  S.text(H, SHARED.board.header, HEADER_EASY_AT, { style: Style.Night, stagger: 0.02, lead: 0.45, rate: 22 });
  S.text(L.sub, SHARED.board.subOverture, SUB_AT, { style: Style.Dim, stagger: 0.015, lead: 0.4, rate: 24, soft: true });
  // the push-in's last beat: row 1's first STATUS flap turns over to blank bone: the white of the ice (v1 opens on it)
  const e0 = field(L, 0, 'status')[0];
  S.progs[e0].land(T.end - 0.03, fc(' ', Style.Easy), { from: T.end - 0.13, rate: 8, styleR: Style.Easy, soft: true });
  sched = S.compile();
  monoSched = new Sched(W.mono.cells.length, 2).compile();
}

/** HEAD_FIRST: when the header's two halves land (the first cell of each), and the step from cell to cell */
const HEAD_STAGGER = [0.035, 0.03];
function headTimes(T: T) {
  const tDep = T.ticks.find((x) => x >= HEAD_FIRST.depAfter && x < HEAD_FIRST.depAfter + 0.8) ?? HEAD_FIRST.depFb;
  const tFut = T.ticks.find((x) => x > tDep + 0.2 && x < tDep + 0.9) ?? tDep + HEAD_FIRST.gap;
  return { tDep, tFut };
}
/** the opening header as it is spelled in this language: its text, its lit cells' count, their middle (x) and half width */
function headSpan() {
  const text = INTRO.header.departures + INTRO.header.theFuture;
  const n = Math.min(HEADER_N, text.trimEnd().length);
  return { text, n, cx: ((n - 1) / 2 - (HEADER_N - 1) / 2) * HPX, hw: (n * HPX) / 2 };
}
/** INTRO_LIGHT: a header flap's flare at t (0 for a blank cell): up as it turns, dying after it lands to its hold (the opening wide only) */
function headFlare(T: T, t: number, k: number) {
  const { text } = headSpan();
  const ch = text[k];
  if (!ch || ch === ' ') return 0;
  const nDep = INTRO.header.departures.length;
  const { tDep, tFut } = headTimes(T);
  const land = k < nDep ? tDep + HEAD_STAGGER[0] * k : tFut + HEAD_STAGGER[1] * (k - nDep);
  const down = t <= land ? 1 : Math.exp(-(t - land) / INTRO_LIGHT.flareDown);
  return smooth(seg(t, land - INTRO_LIGHT.flareUp, land)) * (INTRO_LIGHT.flareHold + (INTRO_LIGHT.flare - INTRO_LIGHT.flareHold) * down);
}
/** INTRO_LIGHT: the two pool lamps' poses for the opening wide (the header's lit cells, raked from both ends) */
function poolPose(sx: number) {
  const { cx, hw } = headSpan();
  const C = INTRO_LIGHT;
  return {
    pos: new THREE.Vector3(cx + sx * (hw + C.poolSide), C.poolY, C.poolZ),
    target: new THREE.Vector3(cx - sx * hw * C.poolAim, C.poolAimY, 0),
    color: new THREE.Color(...C.poolColor),
    outer: C.poolCone,
    inner: 0,
    range: C.poolRange,
  };
}

/** split-line glow per cell: the point, then the constellation waking on the ticks, then the lit board */
function glowFn(W: World, T: T, t: number, flare = false) {
  const L = W.L;
  const pc = L.grid[P_ROW][P_COL];
  const pp = cellPos(P_ROW, P_COL);
  const wake = seg(t, 1.6, 3.4);
  const R = 30 * easeInOutCubic(wake);
  const tickP = T.ticks.reduce((a, x) => (t >= x ? Math.max(a, Math.exp(-(t - x) / 0.08)) : a), 0);
  const lit = seg(t, 3.2, 4.2);
  const headAt = new Map(L.header.map((ci, k) => [ci, k] as [number, number]));
  const nData = L.grid.length * L.grid[0].length;
  return (i: number, cs: { cur: number; next: number }) => {
    const settled = cs.cur % 64 === 0 && cs.next % 64 === 0 ? 0.035 : 0.14;
    if (i === pc) return lerp(0.55 + 0.9 * tickP, settled, lit);
    // (the lit header's split lines keep to a hairline: HEAD_FIRST)
    if (i >= nData) {
      if (!HEAD_FIRST.on) return lerp(0.35 * wake, settled, lit);
      const base = settled * seg(t, HEAD_FIRST.hoodFrom, HEAD_FIRST.hoodTo);
      // (each header flap's split line flares as it turns: INTRO_LIGHT)
      const k = flare ? headAt.get(i) : undefined;
      return k === undefined ? base : base + headFlare(T, t, k);
    }
    const c = W.board.cells[i];
    const d = Math.hypot(c.x - pp.x, (c.y - pp.y) * 1.5);
    const on = clamp01((R - d) * 0.8);
    return lerp(on * (0.22 + 0.2 * tickP), settled, lit);
  };
}

function lampsAt(T: T, t: number) {
  // pendants warm up with a flicker on the downbeat, swell for "Some things..", kick on "you can"
  const on = t < 3.18 ? 0 : clamp01((t - 3.18) / 0.5) * (1 - 0.5 * Math.exp(-(t - 3.18) * 6) * Math.abs(Math.sin((t - 3.18) * 53)));
  const swell = 1 + 0.6 * smooth(seg(t, T.some2, T.you)) - 0.25 * smooth(seg(t, T.you + 0.6, T.end));
  const kick = 1 + 0.7 * hit(t, T.you, 0.25);
  const p = 1.25 * on * swell * kick;
  const hall = 1.2 * clamp01((t - 3.3) / 1.2);
  return [p, p * 0.85, p * 0.85, 0, 0, hall, hall * 0.9, 0];
}

// ---------------------------------------------------------------- camera
type Shot = 'point' | 'when' | 'drift' | 'slam' | 'push';
/** the push's start: PUSH_AFTER_CAN after "can" */
const pushAt = (T: T) => T.can + PUSH_AFTER_CAN;
function shotAt(T: T, t: number): Shot {
  if (t < T.some1 - POINT_LEAD) return 'point';
  if (t < WHEN_END) return 'when';
  if (t < T.some2 - 0.05) return 'drift';
  if (t < pushAt(T)) return 'slam';
  return 'push';
}

/** the slam framing: landscape a wide frontal with a gentle lateral drift; portrait reads FROM first, then pans
 *  along the rows (they keep their screen heights, so each row reads on) to DESTINATION as the slams land */
function slamPose(T: T, t: number, P: boolean) {
  if (!P) {
    const u = easeInOutCubic(seg(t, T.some2 - 0.05, pushAt(T)));
    const pos = new THREE.Vector3(lerp(0.2, 1.4, u), lerp(5.6, 5.8, u), lerp(18.9, 18.1, u));
    const tgt = new THREE.Vector3(lerp(1.2, 1.8, u), 7.95, 0);
    return { pos, tgt, fov: 34 };
  }
  // portrait can't hold FROM and DESTINATION at once: it reads FROM, then travels so that as the slams land the
  // frame holds each row's tail (HOT WATER / TICKET / FLIGHT) | ROUTE | DESTINATION (MELTED / LOSES / BUILT)
  const xF = fieldPos(2, 'from').x + 0.1;
  const xR = fieldPos(2, 'route').x - 0.1;
  const w = smooth(seg(t, T.some2 + 0.35, T.you - 0.06));
  const x = lerp(lerp(xF - 0.3, xF + 0.2, seg(t, T.some2, T.some2 + 0.35)), xR, w) + 0.3 * smooth(seg(t, T.you, pushAt(T)));
  const pos = new THREE.Vector3(x, 7.1, 14.6);
  const tgt = new THREE.Vector3(x, 8.25, 0);
  return { pos, tgt, fov: 50 };
}

/** the camera at sub-frame time t, in shot sh (chosen from the output frame's time: see update) */
function camera(ctx: SectionCtx, T: T, t: number, sh: Shot) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const pp = cellPos(P_ROW, P_COL);
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let fov = P ? 50 : 32;
  let ap = 0.04;
  let focus: number | undefined;
  if (sh === 'point' && HEAD_FIRST.on) {
    // the opening wide: the whole header in frame, one slow even push (HEAD_FIRST)
    const C = P ? HEAD_FIRST.camP : HEAD_FIRST.camL;
    const u = seg(t, 0, T.some1 - POINT_LEAD);
    pos = new THREE.Vector3(lerp(C.from[0], C.to[0], u), lerp(C.from[1], C.to[1], u), lerp(C.from[2], C.to[2], u));
    tgt = new THREE.Vector3(lerp(C.tgtFrom[0], C.tgtTo[0], u), lerp(C.tgtFrom[1], C.tgtTo[1], u), lerp(C.tgtFrom[2], C.tgtTo[2], u));
    fov = C.fov;
    ap = 0.03;
    let fx = 0;
    if (HEAD_FIT.on) {
      // a short header: aim at its lit cells and come in toward them (HEAD_FIT)
      const n = Math.min(HEADER_N, (INTRO.header.departures + INTRO.header.theFuture).trimEnd().length);
      if (n < HEADER_N) {
        const k = Math.max(HEAD_FIT.minK, n / HEADER_N);
        fx = ((n - 1) / 2 - (HEADER_N - 1) / 2) * HPX;
        // (scaled about the header's row, so the header keeps its place in the frame and only grows)
        const d = pos.clone().sub(tgt).multiplyScalar(k);
        tgt.set(tgt.x + fx, 12.05 - (12.05 - tgt.y) * k, tgt.z);
        pos.copy(tgt).add(d);
      }
    }
    focus = pos.distanceTo(new THREE.Vector3(fx, 12.05, 0));
  } else if (sh === 'point') {
    // hold on the point, then pull back and rise as the grid wakes
    const u = easeInOutCubic(seg(t, 1.2, T.some1 - POINT_LEAD));
    const d = lerp(1.55, 9.5, u);
    const sx = P ? 1.2 : 2.6;
    pos = new THREE.Vector3(pp.x + sx * u, pp.y - 1.4 * u, d);
    tgt = new THREE.Vector3(pp.x + (sx - 0.4) * u, pp.y - 1.8 * u, 0);
    fov = P ? 62 : 34;
    ap = lerp(0.05, 0.03, u);
    focus = pos.distanceTo(pp) * lerp(0.82, 1, smooth(seg(t, 0.2, 1.4)));
  } else if (sh === 'when') {
    const u = easeInOutCubic(seg(t, T.some1 - POINT_LEAD, WHEN_END));
    const x0 = colX(COLS.departs[0]);
    // DEPARTS against the left edge of the board: the dark wall beside it holds the forecast and the verdict
    pos = new THREE.Vector3(x0 - 4.4 + 1.0 * u, 7.2 - 0.3 * u, 7.0 - 0.5 * u);
    tgt = new THREE.Vector3(x0 - 0.6 + 0.4 * u, 8.15 - 0.1 * u, 0);
    if (P) {
      // portrait: DEPARTS over the open space beneath the board (the verdict sits there)
      pos.set(x0 + 0.2 + 0.3 * u, 4.4, 11.2 - 0.6 * u);
      tgt.set(x0 + 0.9 + 0.2 * u, 4.6, 0);
      if (WHEN_EDGE_P.on) {
        // slide left until the right edge sits in the DEPARTS / FROM gap (WHEN_EDGE_P)
        const px = colX(1) - colX(0);
        const a = colX(COLS.departs[0] + COLS.departs[1] - 1) + px / 2;
        const b = colX(COLS.from[0]) - px / 2;
        const dx = lerp(a, b, WHEN_EDGE_P.gap) - rightEdgeX(pos, tgt, fov, cin.W / cin.H);
        pos.x += dx;
        tgt.x += dx;
      }
    }
    ap = 0.05;
    focus = pos.distanceTo(fieldPos(1, 'departs'));
  } else if (sh === 'drift') {
    // a slow track along ROUTE (fogged, unknowable) toward DESTINATION
    // a slow track: ROUTE (fog) -> DESTINATION (riffling, unknowable for these rows) -> STATUS, where HARD CALL lands
    const u = easeInOutCubic(seg(t, 7.0, 9.3));
    const xr = fieldPos(2, 'route').x;
    const xs = fieldPos(2, 'status').x;
    const x = lerp(xr - 1.2, xs + (P ? 1.3 : 0.6), u);
    pos = new THREE.Vector3(x - 1.2, 6.8, 7.6);
    tgt = new THREE.Vector3(x + 0.9, 8.3, 0);
    if (P) {
      pos.set(x - 0.5, 6.4, 8.6);
      tgt.set(x + 0.2, 7.9, 0);
    }
    ap = 0.035;
    focus = pos.distanceTo(new THREE.Vector3(x + 0.6, 8.2, 0));
  } else if (sh === 'slam') {
    // every easy row reads as a sentence: ICE CUBE, HOT WATER -> MELTED; YOUR LOTTERY TICKET -> LOSES;
    // HEAVIER-THAN-AIR FLIGHT -> BUILT; and SUPERINTELLIGENCE, still riffling, withheld, in the same frame
    const sp = slamPose(T, t, P);
    pos = sp.pos;
    tgt = sp.tgt;
    fov = sp.fov;
    ap = 0.022;
    focus = pos.distanceTo(new THREE.Vector3(tgt.x, 8.4, 0));
  } else {
    // push into row 1's STATUS: its first flap fills the frame
    const e = cellPos(0, COLS.status[0]);
    const t0 = pushAt(T);
    const u = seg(t, t0 + PUSH_ZOOM_LAG, T.end);
    const k = glide(u, ...PUSH_EASE);
    const s0 = slamPose(T, t0, P);
    const z = Math.exp(lerp(Math.log(s0.pos.z), Math.log(PUSH_END_Z), k));
    // the lens lines up on the flap early (PUSH_LINEUP), and never later than the distance it has closed
    const kd = (s0.pos.z - z) / (s0.pos.z - PUSH_END_Z);
    const kl = 1 - (1 - glide(seg(t, t0, t0 + PUSH_LINEUP), ...PUSH_LINEUP_EASE)) * (1 - kd);
    pos = new THREE.Vector3(lerp(s0.pos.x, e.x, kl), lerp(s0.pos.y, e.y, kl), z);
    tgt = new THREE.Vector3(lerp(s0.tgt.x, e.x, kl), lerp(s0.tgt.y, e.y, kl), 0);
    fov = lerp(s0.fov, P ? 50 : 32, k);
    ap = lerp(0.022, 0.012, k);
    focus = pos.z;
  }
  cin.shot(pos, tgt, { fov, focus, aperture: ap });
}

const section: CinemaSection = {
  async setup(ctx) {
    world = await getWorld(ctx);
    TT = timesFor(ctx);
    build(world, TT);
  },
  samples: (_ctx, t) => (t < 3.0 ? 16 : t > 15.4 ? 20 : 16),
  update(ctx, sub) {
    const W = world;
    const T = TT;
    if (!W || !T || !sched || !monoSched) return;
    if (W.root.parent !== ctx.group) ctx.group.add(W.root);
    const t = sub.t;
    ctx.cin.scene.background = new THREE.Color(0x010203);
    const lp = lampsAt(T, t);
    // the shot (and everything that switches with it) from the output frame's time, so a cut frame never
    // double-exposes two shots; all motion runs on the sub-frame time t (07-cinema.md "Rules of the house")
    const sh = shotAt(T, sub.frameT);
    // the opening wide's pool: the two flood lamps posed on the header for this call only (INTRO_LIGHT)
    const pool = INTRO_LIGHT.on && sh === 'point';
    const wakeK = smooth(seg(t, HEAD_FIRST.hoodFrom, HEAD_FIRST.hoodTo));
    const kept = pool ? INTRO_LIGHT.poolLamps.map((li) => ({ ...W.lamps[li] })) : null;
    if (pool) {
      INTRO_LIGHT.poolLamps.forEach((li, k) => {
        Object.assign(W.lamps[li], poolPose(k ? 1 : -1));
        lp[li] = INTRO_LIGHT.poolPower * smooth(seg(t, INTRO_LIGHT.poolFrom, INTRO_LIGHT.poolTo));
      });
    }
    const inkOld = 0.06 * clamp01((t - 1.8) / 1.6);
    poseHall(W, {
      t,
      power: lp,
      haze: 1,
      // (the hoods come on first, over the header: HEAD_FIRST)
      hood: Math.max(HEAD_FIRST.on ? (sh === 'point' ? (pool ? INTRO_LIGHT.hood : HEAD_FIRST.hood) : 1) * wakeK : 0, t < 3.18 ? 0 : clamp01((t - 3.18) / 0.4) * (1 + 0.3 * smooth(seg(t, T.some2, T.you)))),
      split: 1,
      setDim: HEAD_FIRST.on && sh === 'point' ? 0 : clamp01((t - 3.0) / 1.0),
      reflect: 0.8,
      dust: clamp01((t - 3.2) / 1.5),
      labels: clamp01((t - 3.2) / 0.6),
      ink: pool ? Math.max(inkOld, INTRO_LIGHT.ink * wakeK) : inkOld,
      decor: clamp01((t - 3.3) / 0.8),
      hideFixture: [7],
      ...(pool ? { beams: W.lamps.map((_l, li) => (INTRO_LIGHT.poolLamps.includes(li) ? 0 : 1)) } : {}),
      shafts: 0.3 * clamp01((t - 3.3) / 1.5),
      rifDim: sh === 'slam' || sh === 'push' ? 0.5 : sh === 'drift' ? 0.2 : 0,
    });
    if (kept) INTRO_LIGHT.poolLamps.forEach((li, k) => Object.assign(W.lamps[li], kept[k]));
    // the withheld SUPERINTELLIGENCE row keeps its riffle at full contrast (the hook)
    const g0 = glowFn(W, T, t, pool);
    const siDest = new Set(field(W.L, ROWS.asi, 'dest'));
    W.board.update(t, sched.progs, (i, cs) => {
      if (siDest.has(i)) cs.rif = 0;
      return g0(i, cs);
    });
    W.mono.update(t, monoSched.progs);
    W.mono.dim = 0.5;
    W.board.dim = 1;
    camera(ctx, T, t, sh);
    const G = ctx.cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = (pool ? INTRO_LIGHT.bloom : GRADE.bloom) + GRADE.bloomKick * hit(t, T.you, 0.3);
    // (the opening wide's lit letters and hinge lines glow: INTRO_LIGHT; undefined = the renderer's own bloom passes)
    G.bloomThreshold = pool ? INTRO_LIGHT.bloomThr : undefined;
    G.bloomKnee = pool ? INTRO_LIGHT.bloomKnee : undefined;
    G.bloomFalloff = pool ? INTRO_LIGHT.bloomFalloff : undefined;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.lift = GRADE.lift;
    G.contrast = GRADE.contrast;
    G.flash = GRADE.flash * hit(t, T.you, 0.12);
    G.flashColor = GRADE.flashColor;
    // the last frames: the bone flap fills the frame
    G.fade = 0;
  },
  hud(ctx, t) {
    const T = TT;
    if (!T) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const sh = shotAt(T, t);
    const intro = seg(t, 2.6, 3.6);
    frameMarks(c, cin.W, cin.H, 0.55 * intro);
    c.save();
    c.globalAlpha = intro * (1 - seg(t, 15.2, 15.9));
    mono(c, 11, 500);
    c.fillStyle = HUD.faint;
    c.fillText(INTRO.slate, 56, 62);
    c.textAlign = 'right';
    c.fillText(INTRO.timecode(String(Math.floor(t)).padStart(2, '0'), String(Math.floor((t % 1) * 30)).padStart(2, '0')), cin.W - 56, cin.H - 44);
    c.restore();
    // the forecast that almost holds: Wilbur's (verse 2 pays it off); its label sits on the dark wall beside the board
    if (sh === 'when') {
      const a0 = smooth(seg(t, T.future + 1.2, T.future + 1.5)) * (1 - smooth(seg(t, T.cant, T.cant + 0.25)));
      if (a0 > 0.01) {
        const p = cin.project(fieldPos(ROWS.flight, 'departs', 0.95).add(new THREE.Vector3(0.25, 0.1, 0)));
        const e = cin.project(new THREE.Vector3(-BOARD_W / 2 - 0.95, rowY(ROWS.flight) + 1.4, 0));
        mono(c, Math.round(13 * 1.6), 500);
        const fc0 = INTRO.forecastCallout;
        const tw = c.measureText(fc0.label).width + 8 * 1.6 * 2;
        const lx = e.x - 20;
        if (!cin.portrait && lx - 28 - tw >= 64) callout(c, p.x, p.y, 22, lx, e.y, fc0.label, fc0.sub, a0, HUD.bone, 1.6);
        // portrait: the open space beneath the board
        else {
          const u = cin.project(new THREE.Vector3(p.x, BOARD_BOT - 0.6, 0));
          const ly = Math.min(u.y + 60, cin.H - 330);
          callout(c, p.x, p.y, 22, Math.min(p.x + 40, cin.W - 64 - tw - 28), ly, fc0.label, fc0.sub, a0, HUD.bone, 1.6);
        }
      }
    }
    // HARD CALL · WHEN: on the wall beside DEPARTS (landscape) or beneath the board (portrait)
    if (sh === 'when' && t > T.know - 0.2) {
      const anchor = fieldPos(ROWS.flight, 'departs', 0.1).add(new THREE.Vector3(-0.1, 0, 0));
      chipAt(cin, 'hard', t, T.know, anchor, cin.portrait ? ['under'] : ['left', 'under'], { sub: INTRO.whenChip, seed: 3, scale: cin.portrait ? 1.25 : 1.45 });
    }
    // the hard rows' verdict: on the wall right of STATUS where HARD CALL lands
    if (sh === 'drift' && t > DETAILS_SHOW) {
      const anchor = fieldPos(3, 'status', 0.98).add(new THREE.Vector3(0.1, 0, 0));
      chipAt(cin, 'hard', t, DETAILS_CHIP_AT, anchor, ['right'], { sub: INTRO.detailsChip, seed: 5, scale: cin.portrait ? 1.05 : 1.4 });
    }
  },
  lyrics(ctx, t) {
    const T = TT;
    if (!T) return undefined;
    const sh = shotAt(T, t);
    const P = ctx.cin.portrait;
    // the last beat is a bone flap filling the frame: verse 1's first line arrives in ink on it
    const bone = t > T.end - 0.45;
    const hold = HEAD_FIRST.on && LEAD_AT_CUT && sh === 'point';
    if (!P && t < T.know + LINE1_LEFT.until) {
      return { font: 'serif', theme: 'night', place: LINE1_LEFT.place, x: LINE1_LEFT.x, width: LINE1_LEFT.width, scale: 1.05, goneBy: LINE1_GONE_BY, ...(hold ? { mode: 'quiet' as const } : {}) };
    }
    return {
      font: 'serif',
      theme: bone ? 'paper' : 'night',
      place: sh === 'slam' ? (P ? 0.88 : 0.94) : P ? 0.8 : 0.84,
      scale: sh === 'slam' ? (P ? 1.2 : 1.25) : P ? 1.05 : 1.05,
      goneBy: LINE1_GONE_BY,
      ...(hold ? { mode: 'quiet' as const } : {}),
    };
  },
};
export default section;
