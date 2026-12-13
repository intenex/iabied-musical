import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import type { TimedLine } from '../../../../score/timemap.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { verdict } from '../../../kit/verdict.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { LETTERS, Style, TIMES, di } from '../../../heroes/flapboard.ts';
import type { ChorusShot, ShotSpan } from '../shots.ts';
import { buildFallShot } from './ch-fall.ts';
import { buildPlanetShot } from './ch-planet.ts';
import { SandStream } from './ch-sand.ts';
import { chipAt } from './ch-chip.ts';
import { glide } from './glide.ts';
import { COLS, MONO_C, MONO_R, Sched, cellPos, colX, field, fieldPos, getWorld, monoPos, poseHall, rowY, setStatus, setStrike, type World } from './ch-world.ts';
import { CHORUS, SHARED } from '../copy.ts';
import { solidScript } from '../../../kit/i18n.ts';
import { WHITEOUT } from './pre.ts';

/**
 * CHORUS (ch1 / ch2 / ch3): THE BOARD. One module, three variants by ctx.id.
 *
 * Book (Introduction): the core warning: if ANY company or group, anywhere,
 * builds superintelligence with anything like today's methods, then
 * EVERYONE, everywhere, dies. Not hyperbole. The authors don't know WHEN and
 * say so; they know the destination. And nobody has built it yet.
 *
 * The departures board for THE FUTURE sorts the claims: DEPARTS (the when)
 * riffles forever, DESTINATION (the endpoint) slams; STATUS says HARD CALL or
 * EASY CALL. Every hit keys off aligned word times, lines matched by text.
 * The shots between are delegated to builder E's sub-shots (ch-fall,
 * ch-planet) through the ChorusShot contract (shots.ts).
 *
 * ch1: the examples (ice, ticket, flight, their hard twins) and the
 *      SUPERINTELLIGENCE row, which lands EVERYONE on "all".
 * ch2: the rows are the builders (any lab, any country, any company, a garage,
 *      open weights, an AI that builds AI): every origin, one destination.
 * ch3: everything at full power, then the turn: the row's STATUS flips to
 *      NOT BUILT, a new row slams DECISION: STILL OURS, its DEPARTS (the only
 *      one that ever lands) says NOW, and its STATUS lands EASY CALL last.
 *
 * Words on screen: copy.ts (CHORUS, SHARED.board). Edit map: ../EDIT.md.
 * wt(line, word, fallback): the fallback is only a safety net for a word the
 * aligner lost; hits key to the aligned word.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** the chorus opens this long before its first "It's"; every later shot cuts this long before its line's first word */
const OPEN_LEAD = 0.12;
const CUT_LEAD = 0.08;
/** span fallbacks (only if a line is missing): seconds after the chorus opens */
const SPAN_FB = { echo1: 2.1, fall: 4.2, call2: 8.1, echo2: 10.4, when: 12.1, mono: 16.4, builders: 18.5, lightsOut: 20.5, not: 24.1, call3: 27.9, know: 31.3 };
const SPAN_FB_CH3 = { lightsOut: 18.6, notYet: 20.4, decide: 22.4, call3: 27.8, collapse: 33.1 };
/**
 * Word fallbacks (seconds), used only if the aligner loses a word; every hit keys to the
 * aligned word itself. Each is measured from: the chorus opening (FB_START), the start of
 * the word's own line or span (FB_LINE), or the word before it (FB_NEXT).
 */
/** after the chorus opens (T.start) */
const FB_START = { easy1: 0.6, call1: 1.2, all: 15.6, but: 14, when: 13.6, echo1: 2.2, easy2: 8.7, call2: 9.3, echo2: 10.5, if: 16.5, anyone: 16.7, builds: 17.2, it: 17.5, everyone: 17.8, dies: 18.1, we: 22.5, still: 23 };
/** after the start of the word's line (or its span) */
const FB_LINE = { metaphor: 0.5, not2: 1, scare: 1.4, not3: 2, maybeso: 3, easy: 0.66, you: 0.5, know: 1, but: 1.9, all: 3.6, monoFirst: 0.1, monoStep: 0.3, call: 2.1, we: 0.1, when: 1.5 };
/** after the previous word */
const FB_NEXT = { echoEasy: 1.0, echoCall: 0.4, echo2Easy: 0.7, echo2Call: 0.45, dies: 2.4, its3: 0.3, its3AfterLiteral: 0.5, call3: 1.4, should: 0.2, know: 0.3, still: 0.66, decide: 0.58, decideEcho: 1.03, its3Ch3: 4.2, call3Ch3: 2.0 };
/** LITERAL lands this long after the midpoint between "maybe-so" and the next "It's" */
const LITERAL_AFTER_MID = 0.05;
/** the monumental board starts riffling this long after "all" (then each word lands on its sung start) */
const MONO_RIFFLE_AFTER_ALL = 0.05;
/**
 * the monument's last word, DIES: its riffle lands this many seconds ahead of the sung "dies", so its last leaf has
 * settled (and the leaves' blue rim glint has passed) as the word is sung. Keyed on "dies" like the rest, it landed
 * on the word's start and read DHDQ on "dies", settling ~0.15 s late, just before the cut (critic3 #3, sweep 10 round 3).
 * 0 = before; `&diesearly=0` on the studio URL shows it
 */
const MONO_DIES_EARLY = typeof location !== 'undefined' && new URLSearchParams(location.search).get('diesearly') === '0' ? 0 : 0.2;
/** blank cells of the monumental board [row, cells, lands this long before the word it follows]; must match CHORUS.monoWords */
const MONO_BLANKS: [number, number[], number, number][] = [
  [0, [2], 1, 0.12],
  [1, [6], 3, 0.12],
  [2, [8], 4, 0.15],
  [3, [4, 5, 6, 7, 8], 5, 0.25],
];
/**
 * 9:16, ch3's fall and the call after it: a line that arrives while the one before is still up waits the kit's
 * CLEAR_FIRST (0.2 s) before it draws, so it no longer pre-rolls straight under the current line (three rows of caps
 * over the shatter at 189.3-189.6, a blurred "Easy, easy call" under IT'S AN EASY CALL at 191.4-191.8; critic3 #13).
 * `&clearfirst=0` on the studio URL shows it as before
 */
/**
 * 9:16, the 'when' shot after the whip on "but": the camera's distance (z) and a sideways nudge (dx) for the frame that
 * holds DESTINATION and STATUS together (centred between DESTINATION's left edge and STATUS's right edge).
 * `&whenp=0` on the studio URL shows it as before (DESTINATION alone, z 8.8)
 */
/**
 * 9:16, the 'when' shot before the whip (DEPARTS riffling under "I can't tell you when"): the frame's right edge fell two
 * letters into FROM, so every row ended in a cut word, "HE / TH / SU / BU" (critic4 #12, sweep 10 round 4). The lens now
 * aims `dx` from the middle of DEPARTS at distance `z`, so the right edge lies in the gap between DEPARTS and FROM for
 * the whole of its drift. `&whenp1=0` on the studio URL shows it as before
 */
const WHEN_P_DEPARTS =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('whenp1') === '0' ? { dx: 0.1, z: 8.6 } : { dx: -0.56, z: 8.0 };
const WHEN_P_VERDICT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('whenp') === '0'),
  z: 15.6,
  dx: 0,
};
const CLEAR_FIRST_P = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('clearfirst') === '0');
const CLEAR_FIRST_SHOTS: readonly string[] = ['call2', 'echo2'];
/**
 * ch3's "(not yet)" is the echo of "But nobody's built it yet", sung over the start of "We can still decide"
 * (203.28-204.33; "We" is at 203.98). Under the newest lead it sat, tiny, under the big dim next line before that line
 * had started: the eye read the wrong line (both aspects, 203.6-204.0; critic8 defect 4). With this on the echo stays
 * under the line it echoes, which holds dimmed until "yet" ends, and the two rise together as the next line takes the
 * anchor (the kit's `echoWithLead`): on the planet's notYet shot, and on the decide shot until `after` seconds past
 * "yet" (so the "(decide)" echo later in that shot is as it was). `&notyet=0` on the studio URL = before
 */
const NOTYET_WITH_LEAD = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('notyet') === '0'), after: 0.6 };
/**
 * the pre-chorus's whiteout carries over the cut into call1, then decays: peak, decay time per chorus (ch1, ch2, ch3),
 * ch2's lower level, and ch3's: ch3 comes out of the break's dark melt, not a whiteout, so at full peak its first frame
 * was a milky veil over the board (mean level 23 -> 145 in one frame, 181.5; critic3 #11, sweep 10 round 3); at a third
 * it reads as haze clearing. ch3: 1 = before; `&ch3veil=1` on the studio URL shows it
 */
/**
 * ch2's open (105.93): pre2's whiteout cut to the dark board under a veil that was gone in four frames (0.6 of the peak,
 * decay 0.1 s), the film's hardest jump (critic8 film craft; ch1's twin at 41.93 clears over about half a second). With
 * this ch2 keeps `ch2` of the peak and decays over `tau` s, so the white clears from the board as ch1's does.
 * `&ch2white=0` on the studio URL = before (0.6, 0.1)
 */
const CH2_WHITE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('ch2white') === '0' ? { ch2: 0.6, tau: 0.1 } : { ch2: 0.8, tau: 0.2 };
const WHITE = {
  peak: 0.75,
  tau: [0.26, CH2_WHITE.tau, 0.12],
  ch2: CH2_WHITE.ch2,
  ch3: typeof location !== 'undefined' && new URLSearchParams(location.search).get('ch3veil') === '1' ? 1 : 0.33,
};
/**
 * the echo shots' backing line ("Easy, easy call") reads this much larger than a normal echo. It pre-rolls under
 * the call shot before the cut, so the call shots size the backing voice the same; lead lines keep their normal
 * size through the echo (mv-01, 2026-10-23: the whole look used to scale, so "It's an easy call" grew 1.75x at
 * the cut into the echo and the next lead line pre-rolled huge, then shrank at the cut out of it)
 */
const ECHO_LYRIC_SCALE = 1.75;
/** where the monumental board's lyric sits (0..1 from the top), both aspects */
const MONO_LYRIC_PLACE = 0.9;
/**
 * the mono shot: as the monument's floods slam on (on "IF"), the departure board under it gives up its light (the
 * pendants 0-2 and the row hoods fall by these fractions, the painted column labels fade, the board's flaps, glyphs
 * included, dim by `board`; intro.ts resets the board to 1), so the read-along under
 * the monument sits on dark flaps instead of the EASY CALL header and the lit departure rows (mv7-01, 2026-11-04)
 */
const MONO_HALL_DIM = { pend: 0.8, hood: 0.85, labels: 0.75, board: 0.45 };
/**
 * 16:9 only: the mono shot's frame ends inside the departure board, so the read-along lies across its EASY CALL
 * placard, its column labels and its rows (9:16 has the dark sill under the board for it). The labels and the flaps
 * give up more of their light there (these replace MONO_HALL_DIM's `labels` and `board` in 16:9), so the line sits on
 * near-dark rows (58.5-60.4, 122.4-124.2, 198.0-199.9; critic8 defect 6). `&monodiml=0` on the studio URL = before
 */
const MONO_HALL_DIM_L =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('monodiml') === '0' ? { labels: MONO_HALL_DIM.labels, board: MONO_HALL_DIM.board } : { labels: 0.95, board: 0.72 };
/**
 * chorus 3's crane onto the monument starts at full speed on the cut (easeOutExpo). The cut frame's motion-blur
 * samples that fall before the cut stood still at the start pose (the shot's progress is clamped at 0), so that one
 * frame was sharp and the two after it blurred: a flicker on "If" (9:16 197.87-197.97, fainter in 16:9; critic8
 * defect 3). With this on, those samples carry the move back along its first slope, so the cut frame blurs like the
 * frames after it. `&monolead=0` on the studio URL = before
 */
const MONO3_LEAD_IN = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('monolead') === '0');
/** easeOutExpo's slope at 0 (10 ln 2) */
const EXPO_SLOPE0 = 10 * Math.LN2;
/**
 * the stone wall under the board carries the read-along in these shots, and white words (the unsung grey ones most of
 * all) read poorly on it while it's lit: the power of its washers and uplight in the shot, 1 = as lit (mv8-01, 2026-11-06).
 * L / P: 16:9 and 9:16 (in 9:16 the "not" line sits on the dark floor below the wall, so it keeps its washers).
 */
const WALL_UNDER_LYRIC: Partial<Record<Shot, { L: number; P: number }>> = {
  not: { L: 0.2, P: 1 },
  when: { L: 1, P: 0.2 },
  decide: { L: 1, P: 0.2 },
};
/**
 * echo2's macro on the header flaps: the read-along would sit on the sub row under them and on the ROUTE / DESTINATION
 * labels, whichever way the camera looks (three choruses, both aspects). The labels go off for the shot and the frame's
 * foot falls to dark: `from` (share of the height) to `full`, at `dark` (mv8-01, 2026-11-06).
 */
const ECHO2_FOOT = { from: 0.7, full: 0.82, dark: 0.92 };
/** call3, LITERAL's close: ch1, how far above the row the lens aims, 16:9 / 9:16 (world m); ch2 16:9, the height its aim starts at (9:16 4.2). 16:9 aims lower, so the row rides above the "Not a metaphor..." line as it leaves (it cut LITERAL's feet) */
const LITERAL_AIM = { L: 0.08, P: 0.35, ch2L: 3.95 };
/** ch2's when, 16:9: how far left of DEPARTS the lens stands and aims, so row 8's BUILT stays right of the line's last word (it ran into its B) */
const WHEN_CH2_L = { pos: 1.8, aim: 1.7 };
/**
 * 9:16, ch1's and ch3's mono shots: the lens aims this much lower (world m), so the departure rows under the monument,
 * BUILT BY ANYONE the last, ride above the read-along at MONO_LYRIC_PLACE instead of under its words (mv7-01, 2026-11-04)
 */
const MONO_P_DROP = 1.0;
/**
 * the know shot's read-along sits on this board row, the empty one right above YOU SHOULD KNOW, where the shot's
 * camera sees it on the line's first word, so no flap letters show through the words (review-c, 2026-10-26: it sat on
 * the BUILT BY ANYONE / SUPERINTELLIGENCE rows); the baseline sits KNOW_LYRIC_DROP type sizes below the row's centre
 */
const KNOW_LYRIC_ROW = 8;
const KNOW_LYRIC_DROP = 0.3;
const KNOW_LYRIC_SCALE = { L: 1.15, P: 1.1 };
/**
 * ch2's last line, "And I thought you should know", is still being sung ("know" to 138.54) when the bridge cuts to the
 * closed book (ch2's end, 138.28). From that cut it leaves the know shot's mid-frame place, which sat on the cover's
 * ONCE UPON title. 16:9: the cover's own lyric place (bridge.ts lyrics(): the quiet look under the title), where the
 * bridge's "Once upon a time..." arrives and the kit lifts the held line above it, on the dark table under the cover
 * (bridge.ts COVER_LIFT_L); 9:16: the dark above the book (the line rises a little as "Once upon..." arrives under the
 * book) (mv7-01, 2026-11-04). Same font and size as in the know shot.
 */
const COVER_HANDOFF_PLACE = { L: 0.9, P: 0.24 };
/**
 * ch2's dip to black before the bridge's cover (the last 0.5 s of "know"): the picture goes dark under the HUD, so the
 * sung line "And I thought you should know" stays at full strength through it (it went down with the frame and came
 * back on the cover, 137.8-138.3; critic9 defect 6, sweep 10 round 9). The know shot's own HUD has faded out by then.
 * `&dipunder=0` on the studio URL = before (the whole frame, words too, dipped)
 */
const DIP_UNDER_LYRIC = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('dipunder') === '0');
/** the dip's last frame (s, one frame at 30 fps): words and all go to black on it */
const DIP_LAST_FRAME = 1 / 30;
/** the lyric kit's base type size in design px (kit/lyrics.ts: 56 in 16:9, 50 in 9:16), to centre the words on a row */
const LYRIC_BASE = { L: 56, P: 50 };
/**
 * ch2's call2 in 9:16: the lens sits this far (world m) off the 16:9 path. It keeps on the board's side of the hall's
 * first column (x 15.5, z 5): the old offset (2, 0, 1.5) trucked the lens beside it and the column filled the frame
 * for 1.5 s (review-c, 2026-10-26: 114.6-116.1 lost the board)
 */
const CALL2_CH2_P_OFFSET: [number, number, number] = [2, 0, -0.8];
/**
 * ch2's call3: the pull-back from the raking board to the front starts CALL3_CH2_LEAD s after the cut and runs to the
 * shot's end. Its distance from the board grows on a glide (glide.ts, ramps CALL3_CH2_EASE), the share
 * CALL3_CH2_RATIO of it in equal ratios and the rest in equal metres; its lens turns (a slerp of its direction, not
 * an eased aim point) from the raking row to the board's centre on its own glide, CALL3_CH2_TURN_EASE (a short
 * ease-in, a long settle). Tuned with the camera probe: it was a smoothstep in metres, 23 px/frame in 16:9 and 40 in
 * 9:16 (before that an ease-in-out cubic from 0.35 s, twice as fast in the middle, review-c 2026-10-26); now 19 and
 * 31 (mv-01s, 2026-10-26)
 */
const CALL3_CH2_LEAD = 0.15;
const CALL3_CH2_EASE = 0.2;
const CALL3_CH2_RATIO = 0.5;
const CALL3_CH2_TURN_EASE: [number, number] = [0.2, 0.5];
/**
 * a line whose shot is one of these planet modes pre-rolls in that shot's own look from this long before its cut
 * (s), so it never shows in the board's look first (review-c, 2026-10-26: ch3's last "And I thought you should
 * know" showed as the board's dim caps on the hall floor, then switched to the Earth's serif at the cut)
 */
const LOOK_AHEAD: Record<string, number> = { collapse: 1.0 };
/**
 * ch3's cut to the Earth for its last line ("And I thought you should know") comes this long before "And": longer
 * than the kit's 0.4 s pre-roll, so the line arrives on the Earth. At CUT_LEAD it pre-rolled dim over the hall's
 * floor for 0.3 s before the cut (mv-01s, 2026-10-26)
 */
const COLLAPSE_CUT_LEAD = 0.45;
/**
 * echo1's macro on the SI row's STATUS: its flaps riffle in this style between the echo words, the style they land
 * in, so the bone flaps that fill the frame stay bone while their letters riffle (photosensitivity, 2026-10-26: they
 * riffled through the dark night flaps between "Easy", "easy" and "call", white-dark-white on every word, 3.5
 * flashes a second in the frame's centre)
 */
const ECHO1_RIFFLE_STYLE = Style.Easy;
/**
 * ch3's echo1 macro (one flap fills a quarter of the frame) riffles at the frame rate, so every frame catches each
 * flap at the same point of its fall (photosensitivity, 2026-10-26: at 16-18 flips a second against 30 fps, every
 * other frame caught a flap mid-fall, and the bottom-right quarter flashed 4 times a second in 16:9 and 5 in 9:16,
 * 183.8-184.9; at 30 it is 1.5 and 2.5). Keep it at the film's fps
 */
const ECHO1_CH3_RATE = 30;
/**
 * 9:16 framings of ch3's decision (mv-sweep-3): every word on the board whole (they read "ES", "DE…", "VERYONE DIES",
 * "TILL OURS" and "EASY CAL" at 204-212).
 *   STATUS_P   the close as the SI row's STATUS flips to NOT BUILT holds the whole row, EVERYONE DIES | NOT BUILT: the
 *              frame's centre `x`, the lens `z` off the board pushing in to `push` of it, `off` to the right looking
 *              across (it held only STATUS and "ES": the gap between the two words is too narrow to frame on)
 *   NOW_P      the echo's whip lands on NOW | DECISION: (the frame's centre x, the lens's distance d)
 *   CALL3_P    call3's near framing before its pull-back, DESTINATION and STATUS whole (the lens's distance x `scale`,
 *              moved `dx`)
 */
const STATUS_P = { x: 6.7, z: 16.4, push: 0.92, off: 1.0 };
/** 9:16 'not' (ch1 and ch2: METAPHOR, SCARE and SOMEDAY, MAYBE-SO struck through): the FROM column whole, its left
 *  edge in the gap after DEPARTS and its right in the gap before ROUTE (the frame's centre x, aim y, the lens's
 *  distance z pushing in to `push` of it); at 13.5 m every row lost its first letter or two ("MEDAY, MAYBE-SO",
 *  "UPERINTELLIGENCE", 66-70, 130-134; mv-sweep-3), and aimed lower the header stays above the frame */
const NOT_P = { x: -3.65, y: 3.5, z: 16.2, push: 0.985 };
const NOW_P = { x: -7.6, d: 12.5 };
const CALL3_P = { scale: 1.18, dx: 0.05 };
/**
 * 9:16, ch3's "It's an easy call" (the push from the nave, 181.5-183.9): where the push ends. The lens sat at x 8.6
 * looking at 8.4 from 13.2 m, so the frame's left edge fell four cells into DESTINATION: MELTED / LOSES / BUILT read
 * "TED / ES / T" beside EASY CALL, with spare wall right of STATUS (critic4 #2, sweep 10 round 4). Now it ends square on
 * the middle of DESTINATION + STATUS (x 2.81-10.48), far enough back to hold both whole. `posX` / `tgtX`: the lens's
 * and the aim's x at the end; `z`: the lens's distance from the board. `&call1p=0` on the studio URL shows it as before
 */
const CALL1_CH3_P =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('call1p') === '0'
    ? { posX: 8.6, tgtX: 8.4, z: 13.2 }
    : { posX: 6.65, tgtX: 6.65, z: 14.0 };
/** the board's base grade (shots tweak bloom, flash, vignette on top) */
const GRADE = { exposure: 1.0, bloom: 0.38, halation: 0.25, vignette: 0.45, grain: 0.06, lift: [0.002, 0.003, 0.006] as [number, number, number], contrast: 1.08 };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();

type Owner = 'C' | 'fall' | 'planet';
type Shot = 'call1' | 'echo1' | 'call2' | 'echo2' | 'when' | 'mono' | 'not' | 'call3' | 'know' | 'decide' | 'deleg';

interface Span extends ShotSpan {
  owner: Owner;
  shot: Shot;
}

interface CT {
  v: 0 | 1 | 2;
  start: number;
  end: number;
  calls: TimedLine[];
  echoes: TimedLine[];
  fall: TimedLine;
  when: TimedLine;
  iab: TimedLine[];
  not?: TimedLine;
  know: TimedLine;
  nobody?: TimedLine;
  notyet?: TimedLine;
  decide?: TimedLine;
  decideEcho?: TimedLine;
  spans: Span[];
}

const w0 = (l: TimedLine | undefined, fb: number) => l?.words[0]?.t0 ?? l?.t0 ?? fb;
/** t0 of the first word of line l whose text starts with `word` (optionally the k-th match) */
function wt(l: TimedLine | undefined, word: string, fb: number, k = 0) {
  if (!l) return fb;
  const m = l.words.filter((w) => norm(w.text).startsWith(word));
  return m[k]?.t0 ?? fb;
}

function timesFor(ctx: SectionCtx): CT {
  const c = ctx.clock;
  const id = ctx.id;
  const v = (id === 'ch1' ? 0 : id === 'ch2' ? 1 : 2) as 0 | 1 | 2;
  const lines = c.linesIn(id).slice().sort((a, b) => w0(a, a.t0) - w0(b, b.t0));
  const all = (txt: string) => lines.filter((l) => norm(l.text).startsWith(txt));
  const one = (txt: string) => all(txt)[0];
  const [, end] = c.range(id);
  const calls = all('its an easy call');
  const echoes = all('easy easy call');
  const fall = one('dont have to see')!;
  const when = one('i cant tell you when')!;
  const iab = all('if anyone builds it');
  const not = one('not a metaphor');
  const know = one('and i thought you should know')!;
  const nobody = one('but nobodys built it');
  const notyet = one('not yet');
  const decide = one('we can still decide');
  const decideEcho = lines.find((l) => norm(l.text) === 'decide');
  const start = w0(calls[0], c.T(c.sec(id).bar)) - OPEN_LEAD;
  const T: CT = { v, start, end, calls, echoes, fall, when, iab, not, know, nobody, notyet, decide, decideEcho, spans: [] };
  // ---- the span table (owner, shot) in time order
  const S: { t0: number; owner: Owner; shot: Shot; mode: string; words: TimedLine['words'] }[] = [];
  const push = (t0: number, owner: Owner, shot: Shot, mode: string, words: TimedLine['words'] = []) => S.push({ t0, owner, shot, mode, words });
  push(start, 'C', 'call1', 'call1', calls[0]?.words);
  const F = SPAN_FB;
  const F3 = SPAN_FB_CH3;
  push(w0(echoes[0], start + F.echo1) - CUT_LEAD, 'C', 'echo1', 'echo1', echoes[0]?.words);
  push(w0(fall, start + F.fall) - CUT_LEAD, 'fall', 'deleg', 'fall', fall?.words);
  push(w0(calls[1], start + F.call2) - CUT_LEAD, 'C', 'call2', 'call2', calls[1]?.words);
  push(w0(echoes[1], start + F.echo2) - CUT_LEAD, 'C', 'echo2', 'echo2', echoes[1]?.words);
  push(w0(when, start + F.when) - CUT_LEAD, 'C', 'when', 'when', when?.words);
  push(w0(iab[0], start + F.mono) - CUT_LEAD, 'C', 'mono', 'mono', iab[0]?.words);
  if (v < 2) {
    push(w0(iab[1], start + F.builders) - CUT_LEAD, 'planet', 'deleg', 'builders', iab[1]?.words);
    push(w0(iab[2], start + F.lightsOut) - CUT_LEAD, 'planet', 'deleg', 'lightsOut', iab[2]?.words);
    push(w0(not, start + F.not) - CUT_LEAD, 'C', 'not', 'not', not?.words);
    push(w0(calls[2], start + F.call3) - CUT_LEAD, 'C', 'call3', 'call3', calls[2]?.words);
    push(w0(know, start + F.know) - CUT_LEAD, 'C', 'know', 'know', know?.words);
  } else {
    push(w0(iab[1], start + F3.lightsOut) - CUT_LEAD, 'planet', 'deleg', 'lightsOut', iab[1]?.words);
    push(w0(nobody, start + F3.notYet) - CUT_LEAD, 'planet', 'deleg', 'notYet', [...(nobody?.words ?? []), ...(notyet?.words ?? [])]);
    push(w0(decide, start + F3.decide) - CUT_LEAD, 'C', 'decide', 'decide', [...(decide?.words ?? []), ...(decideEcho?.words ?? [])]);
    push(w0(calls[2], start + F3.call3) - CUT_LEAD, 'C', 'call3', 'call3', calls[2]?.words);
    push(w0(know, start + F3.collapse) - COLLAPSE_CUT_LEAD, 'planet', 'deleg', 'collapse', know?.words);
  }
  T.spans = S.map((s, i) => ({ id: id as ShotSpan['id'], t0: s.t0, t1: S[i + 1]?.t0 ?? end, mode: s.mode, words: s.words, owner: s.owner, shot: s.shot }));
  return T;
}

/** how white the frame is at the chorus open (pre1's whiteout carries over the cut, then decays) */
function whiteAt(T: CT, t: number) {
  if (t < T.start) return T.v === 0 ? 1 : 0;
  const v = T.v;
  return WHITE.peak * Math.exp(-Math.max(0, t - T.start) / WHITE.tau[v]) * (v === 1 ? WHITE.ch2 : v === 2 ? WHITE.ch3 : 1);
}

function spanAt(T: CT, t: number): Span {
  let s = T.spans[0];
  for (const x of T.spans) if (t >= x.t0) s = x;
  return s;
}

// ---------------------------------------------------------------- board content
const SI = 6;
const ROW_EX: readonly string[] = SHARED.board.rows;
/** ch2: the builders replace rows 1-6; the SUPERINTELLIGENCE row and its tail stay */
const ROW_BUILD: readonly string[] = [...CHORUS.builders, ...SHARED.board.rows.slice(6)];
const EX_DEST = SHARED.board.dest;
const ST = SHARED.board.status;
const EASY_EX = [0, 2, 4];
const HARD_EX = [1, 3, 5];

interface Progs {
  board: Sched;
  mono: Sched;
}

/** the ambient life of the board over [t0, t1]: DEPARTS riffle, ROUTE shimmer, hard destinations */
function ambient(S: Sched, W: World, rows: number[], t0: number, t1: number, depChars = TIMES) {
  const L = W.L;
  for (const r of rows) {
    S.riffle(field(L, r, 'departs'), t0, { rate: 15, charset: depChars, jitter: 0.07 });
    field(L, r, 'route').forEach((ci, i) => {
      for (let k = 0; ; k++) {
        const tk = t0 + 0.2 + k * 0.95 + 0.9 * Math.abs(Math.sin(ci * 3.1 + k * 1.7));
        if (tk > t1) break;
        const ch = (i + k + r) % 3 === 0 ? SHARED.board.routeFog : String.fromCharCode(65 + ((ci * 7 + k * 5) % 26));
        S.progs[ci].land(tk, di(ch) + 64 * Style.Hard, { from: tk - 0.35, rate: 10, soft: true, styleR: Style.Hard });
      }
    });
  }
}

function buildProgs(W: World, T: CT): Progs {
  const L = W.L;
  const S = new Sched(L.n, 10 + T.v);
  const M = new Sched(W.mono.cells.length, 20 + T.v);
  const t0 = T.start - 2;
  const v = T.v;
  const rowsText = v === 1 ? ROW_BUILD : ROW_EX;
  const call = (k: number, word: string, fb: number) => wt(T.calls[k], word, fb);
  const easy1 = call(0, 'easy', T.start + FB_START.easy1);
  const call1 = call(0, 'call', T.start + FB_START.call1);
  // ---- resting state at the start of the chorus
  for (let r = 0; r < 8; r++) S.set(field(L, r, 'from'), rowsText[r], t0, r === 7 ? Style.Dim : Style.Night);
  S.set(L.header, SHARED.board.header, t0);
  const subTxt = v === 1 ? CHORUS.subCh2 : SHARED.board.subOverture;
  S.set(L.sub, subTxt, t0, Style.Dim);
  if (v !== 1) {
    EASY_EX.forEach((r) => {
      S.set(field(L, r, 'dest'), EX_DEST[r], t0);
      S.set(field(L, r, 'status'), ST.easy, t0, Style.Easy);
    });
    HARD_EX.forEach((r, k) => {
      S.set(field(L, r, 'status'), ST.hard, t0, Style.Hard);
      S.riffle(field(L, r, 'dest'), t0 + k * 0.1, { rate: 9, styleR: Style.Hard });
    });
  }
  // the SUPERINTELLIGENCE row's destination: withheld (riffling) until "all"
  const allT = wt(T.when, 'all', T.start + FB_START.all);
  const butT = wt(T.when, 'but', T.start + FB_START.but);
  const whenT = wt(T.when, 'when', T.start + FB_START.when);
  const destRows = v === 1 ? [0, 1, 2, 3, 4, 5, SI] : [SI];
  destRows.forEach((r) => S.riffle(field(L, r, 'dest'), t0, { rate: 16, jitter: 0.1 }));
  ambient(S, W, v === 1 ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6], t0, T.end, v === 1 ? [...CHORUS.departsCh2].map(di) : TIMES);

  // ---- call1: STATUS cascades to EASY CALL row by row, the last on "call"
  if (v === 1) {
    // the board refreshes: every FROM riffles in the builders while the status cascades
    for (let r = 0; r < 6; r++) S.set(field(L, r, 'from'), ROW_EX[r], t0);
    for (let r = 0; r < 6; r++) S.text(field(L, r, 'from'), ROW_BUILD[r], T.start + 0.25 + r * 0.09, { stagger: 0.012, lead: 0.4, rate: 22 });
  }
  if (v === 2) {
    // everything at full power: the whole face riffles and re-lands
    for (let r = 0; r < 8; r++) S.text(field(L, r, 'from'), rowsText[r], T.start + 0.2 + r * 0.06, { style: r === 7 ? Style.Dim : Style.Night, stagger: 0.01, lead: 0.5, rate: 24 });
    EASY_EX.forEach((r, k) => S.text(field(L, r, 'dest'), EX_DEST[r], T.start + 0.5 + k * 0.08, { stagger: 0.015, lead: 0.5, rate: 24 }));
  }
  const cascadeRows = v === 1 ? [0, 1, 2, 3, 4, 5, SI] : [...EASY_EX, SI];
  cascadeRows.forEach((r, k) => {
    const last = k === cascadeRows.length - 1;
    const Tr = last ? call1 : lerp(easy1 - 0.05, call1 - 0.12, k / Math.max(1, cascadeRows.length - 2));
    S.text(field(L, r, 'status'), ST.easy, Tr, { style: Style.Easy, stagger: 0.022, lead: 0.42, rate: 20, punch: last ? 1.6 : 1 });
  });
  if (v === 2) HARD_EX.forEach((r, k) => S.text(field(L, r, 'status'), ST.hard, easy1 + 0.1 * k, { style: Style.Hard, styleR: Style.Hard, stagger: 0.02, lead: 0.4 }));

  // ---- echo1: the SI row's STATUS riffles E-A-S-Y on the echo words, then CALL
  const e1 = T.echoes[0];
  const eA = wt(e1, 'easy', T.start + FB_START.echo1);
  const eB = wt(e1, 'easy', eA + FB_NEXT.echoEasy, 1);
  const eC = wt(e1, 'call', eB + FB_NEXT.echoCall);
  const st = field(L, SI, 'status');
  const er = (r: number) => (v === 2 ? ECHO1_CH3_RATE : r);
  S.text(st.slice(0, 4), CHORUS.echo.easy, eA, { style: Style.Easy, styleR: ECHO1_RIFFLE_STYLE, stagger: 0.075, lead: 0.32, rate: er(16), punch: 1.2 });
  S.text(st.slice(0, 4), CHORUS.echo.easy, eB, { style: Style.Easy, styleR: ECHO1_RIFFLE_STYLE, stagger: 0.045, lead: 0.3, rate: er(18), punch: 1.2 });
  S.text(st.slice(5), CHORUS.echo.call, eC, { style: Style.Easy, styleR: ECHO1_RIFFLE_STYLE, stagger: 0.04, lead: 0.35, rate: er(18), punch: 1.3 });

  // ---- call2: every STATUS slams again, row by row, the SI row on "call"
  const easy2 = call(1, 'easy', T.start + FB_START.easy2);
  const call2 = call(1, 'call', T.start + FB_START.call2);
  cascadeRows.forEach((r, k) => {
    const last = k === cascadeRows.length - 1;
    const Tr = last ? call2 : lerp(easy2 - 0.2, call2 - 0.1, k / Math.max(1, cascadeRows.length - 2));
    S.text(field(L, r, 'status'), ST.easy, Tr, { style: Style.Easy, stagger: 0.02, lead: 0.32, rate: 22, punch: last ? 1.5 : 1.1 });
  });

  // ---- echo2: the header's big flaps: E-A-S-Y, E-A-S-Y, C-A-L-L
  const e2 = T.echoes[1];
  const fA = wt(e2, 'easy', T.start + FB_START.echo2);
  const fB = wt(e2, 'easy', fA + FB_NEXT.echo2Easy, 1);
  const fC = wt(e2, 'call', fB + FB_NEXT.echo2Call);
  const H = L.header;
  S.text(H.slice(7, 11), CHORUS.echo.easy, fA, { stagger: 0.07, lead: 0.3, rate: 16, punch: 1.3 });
  S.text(H.slice(7, 11), CHORUS.echo.easy, fB, { stagger: 0.05, lead: 0.28, rate: 18, punch: 1.3 });
  S.text(H.slice(12, 16), CHORUS.echo.call, fC, { stagger: 0.045, lead: 0.32, rate: 18, punch: 1.4 });

  // ---- when: DEPARTS riffles on; on "all" the destination lands EVERYONE (red: the thesis)
  const dieT = wt(T.iab[0], 'dies', allT + FB_NEXT.dies);
  destRows.forEach((r, k) => {
    const d = field(L, r, 'dest');
    S.text(d.slice(0, 9), CHORUS.everyone, allT + (v === 1 ? k * 0.03 : 0), { style: Style.Red, stagger: 0.022, from: butT + 0.05 * k, rate: 18, punch: 1.6 });
    S.text(d.slice(9), CHORUS.dies, dieT + k * 0.02, { style: Style.Red, stagger: 0.03, lead: 0.4, rate: 18, punch: 1.2 });
  });
  // DEPARTS of the SI row riffles harder on "when"
  S.riffle(field(L, SI, 'departs'), whenT - 0.05, { rate: 24, charset: TIMES });

  // ---- the monumental board spells the thesis, each word on its sung start
  const iab0 = T.iab[0];
  // each word keys to its sung word (in order: if · anyone · builds · it · everyone · dies); its text and cells are in copy.ts
  const keys: [string, number][] = [
    ['if', FB_START.if],
    ['anyone', FB_START.anyone],
    ['builds', FB_START.builds],
    ['it', FB_START.it],
    ['everyone', FB_START.everyone],
    ['dies', FB_START.dies],
  ];
  const words = CHORUS.monoWords.map(([txt, r, c0], i) => ({ r, c0, txt, t: wt(iab0, keys[i][0], T.start + keys[i][1]) - (keys[i][0] === 'dies' ? MONO_DIES_EARLY : 0) }));
  // ja / zh-Hans: a word never stands further than one blank flap from the word before it on its row (zh 造出 is 2 cells,
  // so IT's English column 7 left five blank flaps before 它). Only moves a word left; English and ja keep copy.ts's columns
  if (solidScript()) words.forEach((w, i) => {
    const prev = words[i - 1];
    if (prev && prev.r === w.r) w.c0 = Math.min(w.c0, prev.c0 + prev.txt.length + 1);
  });
  const mg = W.L.mono;
  for (let r = 0; r < MONO_R; r++) M.set(mg[r], '', t0);
  const monoStart = allT + MONO_RIFFLE_AFTER_ALL;
  words.forEach((w) => {
    const cells = mg[w.r].slice(w.c0, w.c0 + w.txt.length);
    M.text(cells, w.txt, w.t, { stagger: 0.024, from: monoStart, rate: 17, punch: 1.8 });
  });
  // blanks land quietly with their row's last word
  // (a blank never lands on a cell a moved ja / zh-Hans word now holds; in English and ja none does)
  const held = (r: number, c: number) => solidScript() && words.some((w) => w.r === r && c >= w.c0 && c < w.c0 + w.txt.length);
  const blanks: [number, number[], number][] = MONO_BLANKS.map(([r, cs, wi, lead]) => [r, cs.filter((c) => !held(r, c)), words[wi].t - lead]);
  blanks.forEach(([r, cs, tt]) => M.text(cs.map((c) => mg[r][c]), '', tt, { from: monoStart, rate: 17, soft: true, stagger: 0.012 }));

  if (v < 2 && T.not) {
    // ---- not a metaphor / not a scare / not a someday maybe-so: CANCELLED, each on its word
    const n = T.not;
    const nots = n.words.filter((x) => norm(x.text) === 'not').map((x) => x.t0);
    const clauses = [
      { r: 8, txt: CHORUS.nots[0], on: nots[0] ?? n.t0, hit: wt(n, 'metaphor', n.t0 + FB_LINE.metaphor) },
      { r: 9, txt: CHORUS.nots[1], on: nots[1] ?? n.t0 + FB_LINE.not2, hit: wt(n, 'scare', n.t0 + FB_LINE.scare) },
      { r: 10, txt: CHORUS.nots[2], on: nots[2] ?? n.t0 + FB_LINE.not3, hit: wt(n, 'maybeso', n.t0 + FB_LINE.maybeso) },
    ];
    clauses.forEach((c) => {
      S.text(field(L, c.r, 'from'), c.txt, c.on, { stagger: 0.016, lead: 0.4, rate: 22 });
      S.text(field(L, c.r, 'dest'), CHORUS.cancelled, c.hit, { style: Style.Red, styleR: Style.Night, stagger: 0.018, lead: 0.3, rate: 22, punch: 1.6 });
      S.text(field(L, c.r, 'status'), CHORUS.no, c.hit + 0.04, { style: Style.Red, stagger: 0.03, lead: 0.3, rate: 20, punch: 1.4 });
    });
    const c3 = T.calls[2];
    const litT = (w0(c3, n.t1 + FB_NEXT.its3) + clauses[2].hit) / 2 + LITERAL_AFTER_MID;
    S.text(field(L, 11, 'from'), CHORUS.literal, litT, { stagger: 0.03, lead: 0.4, rate: 20, punch: 1.3 });
    const easy3 = wt(c3, 'easy', w0(c3, litT + FB_NEXT.its3AfterLiteral) + FB_LINE.easy);
    S.text(field(L, 11, 'status'), ST.easy, easy3, { style: Style.Easy, stagger: 0.03, lead: 0.4, rate: 18, punch: 1.6 });
    // the cancelled rows are cleared from the board during the pull-back
    const clr = easy3 + 0.55;
    [8, 9, 10].forEach((r, k) => {
      S.text(field(L, r, 'from'), '', clr + k * 0.1, { stagger: 0.008, lead: 0.3, rate: 22, soft: true });
      S.text(field(L, r, 'dest'), '', clr + k * 0.1 + 0.05, { stagger: 0.008, lead: 0.3, rate: 22, soft: true });
      S.text(field(L, r, 'status'), '', clr + k * 0.1 + 0.08, { stagger: 0.01, lead: 0.3, rate: 22, soft: true });
    });
    // the header slams again on "call"
    const call3 = wt(c3, 'call', easy3 + FB_NEXT.call3);
    S.text(L.header, SHARED.board.header, call3, { stagger: 0.012, lead: 0.4, rate: 22, punch: 1.2 });
    // ---- and I thought you should know: one row turns, softly
    const k = T.know;
    const youT = wt(k, 'you', k.t0 + FB_LINE.you);
    const shouldT = wt(k, 'should', youT + FB_NEXT.should);
    const knowT = wt(k, 'know', shouldT + FB_NEXT.know);
    const yr = field(L, 9, 'from');
    // the three parts fill the row's cells in order (you · should · know)
    const [pY, pS, pK] = CHORUS.knowParts;
    const c1 = pY.length;
    const c2 = c1 + pS.length;
    S.text(yr.slice(0, c1), pY, youT, { stagger: 0.05, lead: 0.5, rate: 9, soft: true });
    S.text(yr.slice(c1, c2), pS, shouldT, { stagger: 0.04, lead: 0.5, rate: 9, soft: true });
    S.text(yr.slice(c2, c2 + pK.length), pK, knowT, { stagger: 0.05, lead: 0.5, rate: 9, soft: true });
  }
  if (v === 2) {
    // ---- the turn: NOT BUILT, DECISION: STILL OURS, DEPARTS: NOW, then EASY CALL
    const d = T.decide;
    const weT = w0(d, T.start + FB_START.we);
    const stillT = wt(d, 'still', weT + FB_NEXT.still);
    const decideT = wt(d, 'decide', stillT + FB_NEXT.decide);
    const echoT = w0(T.decideEcho, decideT + FB_NEXT.decideEcho);
    S.text(field(L, SI, 'status'), CHORUS.notBuilt, stillT, { style: Style.Blue, stagger: 0.03, lead: 0.45, rate: 18, punch: 1.6 });
    S.text(field(L, 8, 'from'), CHORUS.decision, weT + 0.05, { stagger: 0.03, lead: 0.4, rate: 20, punch: 1.2 });
    S.text(field(L, 8, 'dest'), CHORUS.stillOurs, decideT, { stagger: 0.026, lead: 0.5, rate: 20, punch: 2.0 });
    S.riffle(field(L, 8, 'status'), decideT + 0.2, { rate: 10, styleR: Style.Hard });
    S.riffle(field(L, 8, 'departs'), weT + 0.1, { rate: 15, charset: TIMES });
    S.text(field(L, 8, 'departs'), CHORUS.now, echoT, { style: Style.Blue, stagger: 0.05, lead: 0.3, rate: 15, punch: 2.0 });
    S.text(L.sub, CHORUS.subCh3, stillT + 0.2, { style: Style.Dim, stagger: 0.012, lead: 0.4, rate: 24, soft: true });
    M.text(mg[0].slice(0, CHORUS.monoIf.length), CHORUS.monoIf, stillT, { style: Style.Blue, stagger: 0.04, lead: 0.4, rate: 16, punch: 1.6 });
    // ---- the widest shot: every cell riffles and lands; the decision's STATUS lands last, on "call"
    const c3 = T.calls[2];
    const itsT = w0(c3, decideT + FB_NEXT.its3Ch3);
    const callT = wt(c3, 'call', itsT + FB_NEXT.call3Ch3);
    for (let r = 0; r < 9; r++) {
      const Tr = itsT + 0.4 + r * 0.13;
      const fromTxt = r === 8 ? CHORUS.decision : rowsText[r];
      S.text(field(L, r, 'from'), fromTxt, Tr, { style: r === 7 ? Style.Dim : Style.Night, stagger: 0.008, from: itsT, rate: 24 });
      if (r !== 8 && r !== SI && r !== 7 && !HARD_EX.includes(r)) S.text(field(L, r, 'dest'), EX_DEST[r] ?? '', Tr + 0.06, { stagger: 0.01, from: itsT, rate: 24 });
      if (EASY_EX.includes(r)) S.text(field(L, r, 'status'), ST.easy, Tr + 0.1, { style: Style.Easy, stagger: 0.012, from: itsT, rate: 24 });
      if (HARD_EX.includes(r)) S.text(field(L, r, 'status'), ST.hard, Tr + 0.1, { style: Style.Hard, styleR: Style.Hard, stagger: 0.012, from: itsT, rate: 24 });
    }
    const sid = field(L, SI, 'dest');
    S.text(sid, CHORUS.everyoneDies, itsT + 0.4 + SI * 0.13 + 0.06, { style: Style.Red, stagger: 0.01, from: itsT, rate: 24 });
    S.text(field(L, SI, 'status'), CHORUS.notBuilt, itsT + 0.4 + SI * 0.13 + 0.1, { style: Style.Blue, stagger: 0.012, from: itsT, rate: 24 });
    S.text(field(L, 8, 'dest'), CHORUS.stillOurs, itsT + 0.4 + 8 * 0.13 + 0.06, { stagger: 0.012, from: itsT, rate: 24 });
    S.text(field(L, 8, 'status'), ST.easy, callT, { style: Style.Easy, stagger: 0.03, from: itsT + 0.3, rate: 20, punch: 2.2 });
    S.text(L.header, SHARED.board.header, callT - 0.3, { stagger: 0.012, from: itsT, rate: 24, punch: 1.2 });
    for (let r = 0; r < MONO_R; r++) {
      const txt = CHORUS.monoRows[r];
      M.text(mg[r], txt, itsT + 0.6 + r * 0.15, { style: Style.Night, stagger: 0.02, from: itsT + 0.05, rate: 20 });
    }
    M.text(mg[0].slice(0, CHORUS.monoIf.length), CHORUS.monoIf, itsT + 0.62, { style: Style.Blue, stagger: 0.02, from: itsT + 0.05, rate: 20 });
  }
  return { board: S.compile(), mono: M.compile() };
}

// ---------------------------------------------------------------- per-id state
interface State {
  T: CT;
  P: Progs;
}
const states = new Map<string, State>();
let world: World | null = null;
let sand: SandStream | null = null;
let shotsP: Promise<{ fall: ChorusShot; planet: ChorusShot }> | null = null;
let shots: { fall: ChorusShot; planet: ChorusShot } | null = null;

// ---------------------------------------------------------------- lamps per shot
/** the monument's floods: 0 until just before "IF", 1 on it */
function monoOnAt(T: CT, t: number): number {
  const tIf = wt(T.iab[0], 'if', T.start + FB_START.if);
  return t < tIf - 0.15 ? 0 : clamp01((t - tIf + 0.15) / 0.12);
}

function lampPowers(T: CT, sp: Span, t: number): number[] {
  const v = T.v;
  const kick = (x: number, tau = 0.2) => hit(t, x, tau);
  const base = 1.25;
  let p = [base * 2.2, base, base, 0, 0, 1.2, 1.1, 0];
  const monoOn = monoOnAt(T, t);
  const iabW = T.iab[0] ? T.iab[0].words.map((w) => w.t0) : [];
  const wordKick = iabW.reduce((a, x) => a + hit(t, x, 0.18), 0);
  p[3] = p[4] = 4.2 * monoOn * (1 + 0.45 * Math.min(1.5, wordKick));
  if (sp.shot === 'call1') p = p.map((x, i) => (i < 3 ? x * (1 + 0.5 * kick(wt(T.calls[0], 'call', T.start + FB_START.call1), 0.3)) : x));
  if (sp.shot === 'mono') p = p.map((x, i) => (i < 3 ? x * (1 - MONO_HALL_DIM.pend * monoOn) : x));
  if (sp.shot === 'know') {
    // the hall darkens to a single lamp
    const k = T.know;
    const dark = smooth(seg(t, sp.t0, sp.t0 + 0.6));
    const tag = v === 0 ? seg(t, wt(k, 'know', k.t0 + FB_LINE.know) + 0.6, T.end - 0.4) : seg(t, wt(k, 'know', k.t0 + FB_LINE.know), T.end);
    p = p.map((x, i) => (i === 7 ? 2.4 * dark * (1 - 0.85 * smooth(tag)) : x * (1 - 0.92 * dark) * (1 - tag)));
  }
  if (sp.shot === 'decide' || (sp.shot === 'call3' && v === 2)) {
    const lift = sp.shot === 'call3' ? 1 + 0.6 * smooth(seg(t, sp.t0 + 1.8, sp.t0 + 3.2)) : 1;
    p = p.map((x) => x * lift);
  }
  return p;
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
  roll?: number;
}
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

/** the camera at sub-frame time t; in-shot cuts (decide's cut to the new row) switch on the output frame's time ft */
function camFor(ctx: SectionCtx, T: CT, sp: Span, t: number, ft: number): Cam {
  const P = ctx.cin.portrait;
  const v = T.v;
  const u = clamp01((t - sp.t0) / Math.max(0.1, sp.t1 - sp.t0));
  const e = easeInOutCubic(u);
  const st0 = colX(COLS.status[0]);
  const st1 = colX(COLS.status[0] + 8);
  switch (sp.shot) {
    case 'call1': {
      if (v === 0) {
        const c: Cam = { pos: mix3(V3(14.0, 0.95, 10.0), V3(12.9, 1.1, 9.1), e), tgt: mix3(V3(3.9, 7.6, 0), V3(4.6, 7.45, 0), e), fov: 42, ap: 0.03 };
        if (P) {
          c.pos = mix3(V3(10.9, 1.7, 7.6), V3(10.3, 2.1, 6.8), e);
          c.tgt = mix3(V3(8.6, 7.6, 0), V3(8.9, 7.2, 0), e);
          c.fov = 62;
        }
        c.focus = c.pos.distanceTo(fieldPos(SI, 'status'));
        return c;
      }
      if (v === 1) {
        const c: Cam = { pos: mix3(V3(11.8, 13.2, 9.1), V3(10.9, 12.3, 8.6), e), tgt: mix3(V3(5.3, 6.6, 0), V3(5.6, 6.8, 0), e), fov: 40, ap: 0.03 };
        if (P) {
          c.pos = mix3(V3(11.8, 13.0, 8.2), V3(10.6, 11.4, 7.4), e);
          c.tgt = mix3(V3(8.6, 6.4, 0), V3(8.9, 6.9, 0), e);
          c.fov = 58;
        }
        c.focus = c.pos.distanceTo(fieldPos(SI, 'status'));
        return c;
      }
      // ch3: a fast push from deep in the nave, between the columns
      const k = easeOutExpo(u);
      const c: Cam = { pos: mix3(V3(-1.5, 3.2, 40), V3(6.4, 5.6, 9.2), k), tgt: mix3(V3(0, 9, 0), V3(6.8, 7.4, 0), k), fov: lerp(30, 40, k), ap: 0.03, roll: 0.06 * (1 - k) };
      if (P) {
        // (CALL1_CH3_P: the push ends on DESTINATION + STATUS, both whole)
        c.pos.add(V3((CALL1_CH3_P.posX - 6.4) * k, 0, (CALL1_CH3_P.z - 9.2) * k));
        c.tgt.add(V3((CALL1_CH3_P.tgtX - 6.8) * k, 0, 0));
        c.fov += 18;
      }
      c.focus = c.pos.distanceTo(fieldPos(SI, 'status'));
      return c;
    }
    case 'echo1': {
      const y = rowY(SI);
      if (v === 0) {
        const x = lerp(st0 + 0.45, st0 + 0.75, e);
        const c: Cam = { pos: V3(x - 0.35 + 0.25 * e, y + 0.16 - 0.06 * e, 1.05 - 0.1 * e), tgt: V3(x + 0.25, y - 0.02, 0), fov: 30, ap: 0.014 };
        if (P) {
          c.pos.z = 1.25;
          c.fov = 44;
        }
        c.focus = Math.hypot(0.5, 1.0);
        return c;
      }
      if (v === 1) {
        // from below: the leaves fall toward the lens
        const x = lerp(colX(COLS.status[0] + 1.5), colX(COLS.status[0] + 2.5), e);
        const c: Cam = { pos: V3(x - 0.2, y - 0.78 + 0.1 * e, 0.8), tgt: V3(x + 0.3, y + 0.05, 0), fov: 34, ap: 0.012 };
        if (P) c.fov = 48;
        c.focus = 1.05;
        return c;
      }
      const x = lerp(st0 + 0.5, st0 + 1.1, e);
      const c: Cam = { pos: V3(x + 0.6, y + 0.35, 0.66), tgt: V3(x - 0.05, y, 0), fov: 28, ap: 0.01, roll: -0.08 };
      if (P) c.fov = 42;
      c.focus = 0.62 + 0.1 * Math.sin(u * 3);
      return c;
    }
    case 'call2': {
      if (v === 0) {
        // overhead: looking straight down the face of the STATUS column
        const c: Cam = { pos: mix3(V3(st0 + 1.2, 15.5, 5.2), V3(st0 + 1.4, 14.2, 4.4), e), tgt: V3(st0 + 1.4, 6.2, 0), fov: 36, ap: 0.03 };
        if (P) {
          c.pos.add(V3(0, 1.5, 1.4));
          c.fov = 46;
        }
        c.focus = c.pos.distanceTo(fieldPos(3, 'status'));
        return c;
      }
      if (v === 1) {
        const c: Cam = { pos: mix3(V3(15.5, 6.2, 3.4), V3(14, 6.8, 4.4), e), tgt: V3(5.5, 7.4, 0), fov: 34, ap: 0.03 };
        if (P) {
          c.pos.add(V3(...CALL2_CH2_P_OFFSET));
          c.fov = 50;
        }
        c.focus = c.pos.distanceTo(fieldPos(3, 'status'));
        return c;
      }
      const a = lerp(-0.7, 0.45, e);
      const ctr = V3((st0 + st1) / 2, 7.5, 0);
      const c: Cam = { pos: ctr.clone().add(V3(Math.sin(a) * 7, 0.5 - 1.5 * Math.cos(a * 2), Math.cos(a) * 7)), tgt: ctr.clone().add(V3(-1, 0, 0)), fov: 38, ap: 0.03, roll: 0.04 * Math.sin(a * 3) };
      if (P) {
        c.pos = ctr.clone().add(ctr.clone().sub(c.pos).multiplyScalar(-1.4)).sub(ctr).add(ctr);
        c.fov = 52;
      }
      c.focus = c.pos.distanceTo(ctr);
      return c;
    }
    case 'echo2': {
      const H = 12.05;
      if (v === 0) {
        const c: Cam = { pos: mix3(V3(-1.2, 11.4, 3.6), V3(0.4, 11.7, 2.7), e), tgt: mix3(V3(0.0, 12.05, 0), V3(1.2, 12.05, 0), e), fov: 32, ap: 0.02 };
        if (P) {
          c.pos.z += 1.2;
          c.fov = 46;
        }
        c.focus = c.pos.distanceTo(V3(0.6, H, 0));
        return c;
      }
      if (v === 1) {
        const c: Cam = { pos: mix3(V3(-4.6, 10.2, 2.4), V3(-3.4, 10.4, 2.9), e), tgt: mix3(V3(0, 12.1, 0), V3(1.5, 12.1, 0), e), fov: 32, ap: 0.018 };
        if (P) c.fov = 46;
        c.focus = c.pos.distanceTo(V3(0.8, H, 0));
        return c;
      }
      const c: Cam = { pos: mix3(V3(3.2, 12.8, 2.2), V3(1.6, 12.4, 1.9), e).add(shake(t, 0.03, 7)), tgt: mix3(V3(1.0, 12.0, 0), V3(-0.2, 12.05, 0), e), fov: 30, ap: 0.016, roll: 0.06 };
      if (P) c.fov = 44;
      c.focus = c.pos.distanceTo(V3(0.6, H, 0));
      return c;
    }
    case 'when': {
      // DEPARTS against the board's left edge (the dark wall beside it holds WHEN: UNKNOWABLE), then on "but" a whip
      // to DESTINATION against the right edge (the wall there holds the verdict on "all"). Portrait: the chips sit in
      // the open space beneath the board, so the row rides high in the frame.
      const butT = wt(T.when, 'but', sp.t0 + FB_LINE.but);
      const allT = wt(T.when, 'all', sp.t0 + FB_LINE.all);
      const row = v === 1 ? 3 : SI;
      const y = rowY(row);
      const dep = fieldPos(row, 'departs');
      const dst = fieldPos(row, 'dest', 0.42);
      const w = smooth(seg(t, butT - 0.04, butT + 0.45));
      const pre = seg(t, sp.t0, butT);
      const settle = seg(t, butT + 0.45, sp.t1);
      let a: THREE.Vector3, b: THREE.Vector3, ta: THREE.Vector3, tb: THREE.Vector3;
      let fov = 34;
      if (P) {
        // after the whip: DESTINATION and STATUS side by side, so the row's verdict (EASY CALL) is in the frame
        // (WHEN_P_VERDICT; it aimed at DESTINATION alone and STATUS was out of frame: critic3 #6, sweep 10 round 3)
        const vx = WHEN_P_VERDICT.on ? lerp(fieldPos(row, 'dest', 0).x, fieldPos(row, 'status', 1).x, 0.5) + WHEN_P_VERDICT.dx : dst.x + 0.3;
        const vz = WHEN_P_VERDICT.on ? WHEN_P_VERDICT.z : 8.8;
        a = V3(dep.x + WHEN_P_DEPARTS.dx + 0.2 * pre, 4.1, WHEN_P_DEPARTS.z - 0.4 * pre);
        b = V3(vx + 0.2 * settle, 4.1, vz - 0.4 * settle);
        ta = V3(dep.x + WHEN_P_DEPARTS.dx, 4.4, 0);
        tb = V3(vx, 4.4, 0);
        fov = 50;
      } else if (v === 1) {
        // ch2: frontal on the whole columns (every builder's row at once)
        a = V3(dep.x - WHEN_CH2_L.pos, 7.4, 8.6 - 0.5 * pre);
        b = V3(dst.x + 3.9, 7.2, 11.0 - 0.5 * settle);
        ta = V3(dep.x - WHEN_CH2_L.aim, 7.7, 0);
        tb = V3(dst.x + 4.1, 7.6, 0);
        fov = 36;
      } else if (v === 0) {
        a = V3(dep.x - 3.1 + 0.3 * pre, y - 0.45, 6.6 - 0.4 * pre);
        b = V3(dst.x + 3.0 + 0.2 * settle, y - 0.6, 11.8 - 0.4 * settle);
        ta = V3(dep.x - 1.3, y + 0.1, 0);
        tb = V3(dst.x + 3.9, y + 0.15, 0);
      } else {
        // ch3: low and canted, more energy
        a = V3(dep.x - 2.6 + 0.3 * pre, y - 1.5, 6.2 - 0.4 * pre);
        b = V3(dst.x + 3.2 + 0.2 * settle, y - 1.6, 11.4 - 0.4 * settle);
        ta = V3(dep.x - 1.2, y + 0.3, 0);
        tb = V3(dst.x + 3.9, y + 0.3, 0);
      }
      const c: Cam = { pos: mix3(a, b, w), tgt: mix3(ta, tb, w), fov, ap: 0.026, roll: v === 2 ? 0.04 * Math.sin(t * 1.3) : 0 };
      if (v === 2) c.pos.add(shake(t, 0.02, 9));
      c.focus = c.pos.distanceTo(mix3(dep, dst, w));
      return c;
    }
    case 'mono': {
      const iab = T.iab[0];
      if (v === 0) {
        const c: Cam = { pos: mix3(V3(-2.0, 8.2, 12.6), V3(-1.1, 8.9, 14.2), e), tgt: mix3(V3(0, 17.6, 0), V3(0, 17.3, 0), e), fov: 52, ap: 0.022 };
        if (P) {
          c.pos = mix3(V3(-1.2, 5.0, 21), V3(-0.8, 6.0, 23), e);
          c.tgt.y -= MONO_P_DROP;
          c.fov = 70;
        }
        c.focus = c.pos.distanceTo(monoPos(1.5, 4));
        return c;
      }
      if (v === 1) {
        const c: Cam = { pos: mix3(V3(0, 10.5, 30), V3(0, 11.5, 25), e), tgt: V3(0, 16.2, 0), fov: 36, ap: 0.022 };
        if (P) {
          c.pos.z += 14;
          c.fov = 52;
        }
        c.focus = c.pos.distanceTo(monoPos(1.5, 4));
        return c;
      }
      // (the cut frame's samples before the cut: MONO3_LEAD_IN)
      const w3 = MONO3_LEAD_IN && t < sp.t0 ? (EXPO_SLOPE0 * (t - sp.t0)) / Math.max(0.1, sp.t1 - sp.t0) : easeOutExpo(u);
      const c: Cam = { pos: mix3(V3(5.5, 6.5, 18), V3(3.2, 13.5, 19.5), w3), tgt: mix3(V3(1.5, 10.5, 0), V3(0, 17.8, 0), w3), fov: 46, ap: 0.025, roll: lerp(0.08, 0.02, e) };
      if (P) {
        c.pos.z += 8;
        c.pos.x *= 0.4;
        c.tgt.x = 0;
        c.tgt.y -= MONO_P_DROP;
        c.fov = 62;
      }
      c.focus = c.pos.distanceTo(monoPos(1.5, 4));
      return c;
    }
    case 'not': {
      if (P) {
        // 9:16: the FROM column whole, struck rows and all (NOT_P)
        const { x, y, z, push } = NOT_P;
        const c: Cam = { pos: mix3(V3(x - 0.3, y + 0.15, z), V3(x - 0.1, y + 0.05, z * push), e), tgt: V3(x, y, 0), fov: 50, ap: 0.03 };
        c.focus = c.pos.distanceTo(V3(x, 4.6, 0));
        return c;
      }
      const c: Cam = v === 0
        ? { pos: mix3(V3(-1.0, 4.4, 13.2), V3(-0.4, 4.6, 12.2), e), tgt: mix3(V3(-0.4, 4.85, 0), V3(-0.1, 4.75, 0), e), fov: 38, ap: 0.03 }
        : { pos: mix3(V3(1.2, 2.6, 12.6), V3(0.4, 3.0, 11.8), e), tgt: mix3(V3(0.0, 4.9, 0), V3(-0.3, 4.8, 0), e), fov: 38, ap: 0.03, roll: -0.015 };
      c.focus = c.pos.distanceTo(V3(-0.5, 4.6, 0));
      return c;
    }
    case 'call3': {
      if (v === 2) {
        // every cell riffles and lands (readable: the decision's EASY CALL lands on "call"), then the widest: the whole hall
        const callT = wt(T.calls[2], 'call', sp.t0 + FB_LINE.call);
        // (it runs on past the cut to the Earth, which comes COLLAPSE_CUT_LEAD before "And": timed from CUT_LEAD's cut, as before)
        const k = easeInOutCubic(seg(t, callT + 0.25, sp.t1 + COLLAPSE_CUT_LEAD - CUT_LEAD + 0.4));
        const a0 = easeInOutCubic(seg(t, sp.t0, callT));
        const near = mix3(V3(0.0, 5.6, 20.5), V3(0.0, 5.6, 18.6), a0);
        const c: Cam = { pos: mix3(near, V3(0, 1.7, 47), k), tgt: mix3(V3(0.0, 7.3, 0), V3(0, 10.0, 0), k), fov: lerp(38, 46, k), ap: 0.02 };
        c.pos.add(V3(0.6 * Math.sin(t * 0.3), 0.2 * Math.sin(t * 0.4), 0));
        if (P) {
          const nearP = mix3(V3(6.4 + CALL3_P.dx, 5.6, 14.5 * CALL3_P.scale), V3(6.6 + CALL3_P.dx, 5.8, 13.4 * CALL3_P.scale), a0);
          c.pos = mix3(nearP, V3(0, 2.2, 46), k);
          c.tgt = mix3(V3(6.6 + CALL3_P.dx, 6.2, 0), V3(0, 11.6, 0), k);
          c.fov = lerp(50, 66, k);
        }
        c.focus = c.pos.distanceTo(V3(0, 7, 0));
        return c;
      }
      const lit = fieldPos(11, 'status', 0.3);
      if (v === 0) {
        // LITERAL, then a whip-pan along the row to its STATUS, which slams EASY CALL on "easy"; then the pull-back
        const easyT = wt(T.calls[2], 'easy', sp.t0 + FB_LINE.easy);
        const k = smooth(seg(t, easyT + 0.55, sp.t1));
        const whip = easeInOutCubic(seg(t, easyT - 0.2, easyT + 0.02));
        const xL = fieldPos(11, 'from', 0.22).x;
        const xS = fieldPos(11, 'status', 0.5).x;
        const xc = lerp(xL, xS, whip) + 0.25 * seg(t, sp.t0, easyT - 0.2) + 0.2 * seg(t, easyT, easyT + 0.9);
        const y = lit.y;
        const D = P ? 6.2 : 4.4;
        const near = V3(xc - 0.6, y - 0.35, D);
        const c: Cam = { pos: mix3(near, P ? V3(1.5, 5.0, 44) : V3(2.2, 6.4, 27), k), tgt: mix3(V3(xc + 0.4, y + (P ? LITERAL_AIM.P : LITERAL_AIM.L), 0), V3(P ? 0.5 : 0.8, P ? 11.8 : 11.6, 0), k), fov: P ? lerp(46, 58, k) : lerp(34, 46, k), ap: lerp(0.025, 0.02, k) };
        c.focus = c.pos.distanceTo(mix3(V3(xc, y, 0), V3(0, 9, 0), k));
        return c;
      }
      // ch2: the pull-back from the raking board to the front (see CALL3_CH2_LEAD)
      const p0 = V3(-8.5, 3.0, 5.0);
      const p1 = V3(-5.5, 3.4, P ? 49 : 35);
      const a0 = V3(-4, P ? 4.2 : LITERAL_AIM.ch2L, 0);
      const a1 = V3(0, 10.8, 0);
      const r = glide(seg(t, sp.t0 + CALL3_CH2_LEAD, sp.t1), CALL3_CH2_EASE);
      const zk = lerp(lerp(p0.z, p1.z, r), Math.exp(lerp(Math.log(p0.z), Math.log(p1.z), r)), CALL3_CH2_RATIO);
      const k = (zk - p0.z) / (p1.z - p0.z);
      const pos = mix3(p0, p1, k);
      const turn = glide(seg(t, sp.t0 + CALL3_CH2_LEAD, sp.t1), ...CALL3_CH2_TURN_EASE);
      const d0 = a0.clone().sub(p0).normalize();
      const q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(d0, a1.clone().sub(p1).normalize()), turn);
      const tgt = pos.clone().addScaledVector(d0.applyQuaternion(q), lerp(a0.distanceTo(p0), a1.distanceTo(p1), turn));
      const c: Cam = { pos, tgt, fov: lerp(34, 44, k) + (P ? 16 : 0), ap: lerp(0.03, 0.02, k) };
      c.focus = c.pos.distanceTo(mix3(lit, V3(0, 9, 0), k));
      return c;
    }
    case 'know': {
      const row = fieldPos(9, 'from', 0.32);
      const k = T.know;
      const knowT = wt(k, 'know', k.t0 + FB_LINE.know);
      const back = easeInOutCubic(seg(t, knowT + 0.4, T.end));
      // ch1: pull back and down to the floor, where the sand is coming in under the raking sun
      const endP = v === 0 ? V3(row.x + 1.0, 1.55, 13.8) : V3(row.x + 1.5, row.y + 1.0, 14.5);
      const endT = v === 0 ? V3(row.x + 0.8, 2.75, 0) : row.clone().add(V3(1.0, 0.9, 0));
      const c: Cam = { pos: mix3(V3(row.x - 0.25, row.y - 0.3, 5.3), endP, v === 0 ? back : 0.3 * back), tgt: mix3(row.clone().add(V3(0.05, 0.05, 0)), endT, v === 0 ? back : 0.3 * back), fov: lerp(34, v === 0 ? 38 : 34, back), ap: lerp(0.025, 0.03, back) };
      c.pos.x += 0.3 * seg(t, sp.t0, knowT);
      if (P) {
        c.pos = mix3(V3(row.x - 0.35, row.y - 0.2, 9.8), v === 0 ? V3(row.x + 0.3, 2.1, 15.5) : V3(row.x + 0.1, row.y + 1.4, 16), v === 0 ? back : 0.3 * back);
        c.tgt = mix3(row.clone().add(V3(-0.35, 0.0, 0)), v === 0 ? V3(row.x + 0.2, 3.6, 0) : row.clone().add(V3(0.1, 1.0, 0)), v === 0 ? back : 0.3 * back);
        c.fov = 50;
      }
      c.focus = c.pos.distanceTo(row);
      return c;
    }
    case 'decide': {
      // 1) close on the row's STATUS as it flips to NOT BUILT; 2) on "decide" the new row slams below,
      //    DEPARTS at the left lands NOW on the echo (the only departure that ever lands)
      const d = T.decide;
      const weT = w0(d, sp.t0 + FB_LINE.we);
      const stillT = wt(d, 'still', weT + FB_NEXT.still);
      const decideT = wt(d, 'decide', stillT + FB_NEXT.decide);
      const echoT = w0(T.decideEcho, decideT + FB_NEXT.decideEcho);
      // (the cut from the STATUS close-up to the new row is picked from the frame's time: no double-exposed cut frame)
      if (ft < decideT - 0.1) {
        const k = easeInOutCubic(seg(t, sp.t0, decideT - 0.1));
        const sp0 = fieldPos(SI, 'status', 0.5);
        // EVERYONE DIES | NOT BUILT, against the right edge: the wall there carries the verdict
        const c: Cam = { pos: mix3(V3(sp0.x - 0.9, sp0.y - 0.55, 7.4), V3(sp0.x - 0.6, sp0.y - 0.45, 6.9), k), tgt: mix3(V3(sp0.x + 0.3, sp0.y + 0.05, 0), V3(sp0.x + 0.45, sp0.y, 0), k), fov: 34, ap: 0.026 };
        if (P) {
          // 9:16: the whole row, EVERYONE DIES | NOT BUILT (STATUS_P)
          const { x, z, push, off } = STATUS_P;
          c.pos = mix3(V3(x + off, sp0.y - 0.6, z), V3(x + off * 0.85, sp0.y - 0.45, z * push), k);
          c.tgt = V3(x, sp0.y + 0.1, 0);
          c.fov = 52;
        }
        c.focus = c.pos.distanceTo(sp0);
        return c;
      }
      // 2) "decide": DECISION: … STILL OURS slams; 3) the echo: whip left, NOW lands in DEPARTS (the only departure that
      //    ever lands); 4) pull back to the whole board (call3 continues the move)
      const y8 = rowY(8);
      const whip = easeInOutCubic(seg(t, echoT - 0.22, echoT + 0.02));
      const back = smooth(seg(t, echoT + 0.6, sp.t1));
      const xMid = P ? fieldPos(8, "dest", 0.4).x : -0.4;
      const xDep = P ? NOW_P.x : -7.2;
      const dMid = P ? 9.5 : 13.4;
      const dDep = P ? NOW_P.d : 7.0;
      const xc = lerp(xMid, xDep, whip) + 0.3 * seg(t, decideT, echoT - 0.22);
      const dd = lerp(dMid, dDep, whip);
      const near = V3(xc - 0.3, y8 - 0.45, dd);
      const far = P ? V3(0, 4.6, 40) : V3(0, 5.6, 20.5);
      const c: Cam = { pos: mix3(near, far, back), tgt: mix3(V3(xc, y8 + 0.55, 0), V3(0, 7.3, 0), back), fov: P ? 52 : lerp(34, 38, back), ap: 0.022 };
      c.focus = c.pos.distanceTo(mix3(V3(xc, y8, 0), V3(0, 7.3, 0), back));
      return c;
    }
    default:
      return { pos: V3(0, 6, 20), tgt: V3(0, 7, 0), fov: 40, ap: 0.02 };
  }
}

// ---------------------------------------------------------------- section
/** the know line's baseline (frame fraction): on KNOW_LYRIC_ROW as the know camera sees it on the line's first word */
const knowPlaceCache = new Map<string, number>();
function knowLyricPlace(ctx: SectionCtx, T: CT, sp: Span, scale: number) {
  const P = ctx.cin.portrait;
  const key = `${ctx.id}:${P ? 'P' : 'L'}`;
  const hit0 = knowPlaceCache.get(key);
  if (hit0 !== undefined) return hit0;
  const at = w0(T.know, sp.t0 + CUT_LEAD);
  const c = camFor(ctx, T, sp, at, at);
  const cam = new THREE.PerspectiveCamera(c.fov, ctx.cin.W / ctx.cin.H, 0.1, 500);
  cam.position.copy(c.pos);
  cam.lookAt(c.tgt);
  if (c.roll) cam.rotateZ(c.roll);
  cam.updateMatrixWorld(true);
  const v = fieldPos(KNOW_LYRIC_ROW, 'from', 0.5).project(cam);
  const size = (P ? LYRIC_BASE.P : LYRIC_BASE.L) * scale;
  const place = (1 - v.y) / 2 + (KNOW_LYRIC_DROP * size) / ctx.cin.H;
  knowPlaceCache.set(key, place);
  return place;
}

/** the chorus's lyric look at t (the board's, or the fall's / planet's delegated look); `lyrics()` adds repeatInPlace */
function chorusLook(ctx: SectionCtx, t: number): LyricLook | undefined {
  const S = states.get(ctx.id);
  if (!S || !shots) return undefined;
  const T = S.T;
  const sp = spanAt(T, t);
  if (sp.owner === 'fall') return shots.fall.lyrics?.(ctx, t, sp) ?? undefined;
  if (sp.owner === 'planet') return shots.planet.lyrics?.(ctx, t, sp) ?? undefined;
  const next = T.spans[T.spans.indexOf(sp) + 1];
  const ahead = next?.owner === 'planet' ? LOOK_AHEAD[next.mode] : undefined;
  if (next && ahead !== undefined && t > next.t0 - ahead) return shots.planet.lyrics?.(ctx, t, next) ?? undefined;
  const P = ctx.cin.portrait;
  const pulse = clamp01(ctx.clock.audio.kickP(t) * 0.8);
  // ch1's pickup pre-rolls over pre1's whiteout, then my whiteout flash decays: dark ink on the white,
  // switching to the night theme as the board emerges (at the flash's mid-grey crossing, so neither pops).
  // ch2's pickup pre-rolls over pre2's whiteout too: dark ink until the cut (its flash is brief and lower), where
  // it used to arrive as white type on a grey ground over the white (mv7-01, 2026-11-02)
  const paperPickup = sp.shot === 'call1' && (T.v === 0 ? whiteAt(T, t) > 0.32 : T.v === 1 && t < T.start);
  if (paperPickup) return { place: P ? 0.86 : 'low', theme: 'paper', pulse };
  switch (sp.shot) {
    case 'mono':
      // full size and ground, like the shots either side (it pre-rolls under 'when' and lingers into the planet):
      // the quiet look's thin ground let the board's EASY CALL header read through the words (mv-01, 2026-10-23)
      return { place: MONO_LYRIC_PLACE, theme: 'night', pulse };
    case 'not':
      return { place: P ? 0.82 : 'low', theme: 'night', pulse };
    case 'know': {
      const scale = P ? KNOW_LYRIC_SCALE.P : KNOW_LYRIC_SCALE.L;
      // (ch2's held line after the cut to the bridge's cover: COVER_HANDOFF_PLACE)
      if (T.v === 1 && t >= T.end) return { font: 'serif', place: P ? COVER_HANDOFF_PLACE.P : COVER_HANDOFF_PLACE.L, scale, theme: 'night' };
      return { font: 'serif', place: knowLyricPlace(ctx, T, sp, scale), scale, theme: 'night' };
    }
    case 'echo1':
    case 'echo2':
      return { place: P ? 0.86 : 0.88, theme: 'night', pulse, voices: { backing: { scale: ECHO_LYRIC_SCALE } } };
    case 'call1':
    case 'call2':
      return { place: P ? 0.86 : 'low', theme: 'night', pulse, voices: { backing: { scale: ECHO_LYRIC_SCALE } } };
    case 'when':
      // (the echo before it may still be leaving as this shot opens: it keeps its echo size)
      return { place: P ? 0.9 : 'low', theme: 'night', pulse, voices: { backing: { scale: ECHO_LYRIC_SCALE } } };
    default:
      return { place: P ? 0.86 : 'low', theme: 'night', pulse };
  }
}

const section: CinemaSection = {
  async setup(ctx) {
    world = await getWorld(ctx);
    if (!sand) {
      sand = new SandStream(ctx.cin.lensUniforms);
      world.root.add(sand.mesh);
    }
    if (!shotsP)
      shotsP = Promise.all([buildFallShot(ctx), buildPlanetShot(ctx)]).then(([fall, planet]) => {
        fall.group.visible = false;
        planet.group.visible = false;
        return { fall, planet };
      });
    shots = await shotsP;
    const T = timesFor(ctx);
    states.set(ctx.id, { T, P: buildProgs(world, T) });
  },
  samples: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 10;
    const sp = spanAt(S.T, t);
    if (sp.owner !== 'C') return 12;
    if (sp.shot === 'echo1' || sp.shot === 'echo2' || sp.shot === 'when' || sp.shot === 'call3') return 20;
    return 16;
  },
  async prepare(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !shots) return;
    const sp = spanAt(S.T, t);
    if (sp.owner === 'fall') await shots.fall.prepare?.(ctx, t, sp);
    if (sp.owner === 'planet') await shots.planet.prepare?.(ctx, t, sp);
  },
  update(ctx, sub: SubFrame) {
    const W = world;
    const S = states.get(ctx.id);
    if (!W || !S || !shots) return;
    const t = sub.t;
    const T = S.T;
    // the span (which shot, who owns it, and every light, set and grade that switches with it) from the output
    // frame's time, so a cut frame never double-exposes two shots; all motion runs on t (07-cinema.md)
    const sp = spanAt(T, sub.frameT);
    for (const sh of [shots.fall, shots.planet]) if (sh.group.parent !== ctx.group) ctx.group.add(sh.group);
    if (W.root.parent !== ctx.group) ctx.group.add(W.root);
    if (sp.owner !== 'C') {
      // delegated: builder E poses the whole frame
      W.root.visible = false;
      const sh = sp.owner === 'fall' ? shots.fall : shots.planet;
      (sp.owner === 'fall' ? shots.planet : shots.fall).group.visible = false;
      sh.group.visible = true;
      sh.update(ctx, sub, sp);
      return;
    }
    shots.fall.group.visible = false;
    shots.planet.group.visible = false;
    W.root.visible = true;
    const v = T.v;
    ctx.cin.scene.background = new THREE.Color(0x010203);
    // ---- light
    const lp = lampPowers(T, sp, t);
    const L7 = W.lamps[7];
    let hood = 1;
    const beams = [1, 1, 1, 1, 1, 1, 1, 0];
    if (sp.shot === 'echo1' || sp.shot === 'echo2') {
      // a close raking key: falloff across the flaps, a sheen on the enamel
      const subj = sp.shot === 'echo1' ? fieldPos(SI, 'status', 0.4) : V3(0.6, 12.05, 0);
      L7.pos.copy(subj).add(V3(-1.9, 2.3, 1.8));
      L7.target.copy(subj).add(V3(0.9, -0.35, 0));
      L7.outer = 0.66;
      L7.inner = 0.06;
      L7.range = 3.2;
      lp[7] = 2.2;
      lp[0] *= 0.35;
      hood = 0.3;
    } else if (sp.shot === 'know' && v === 0) {
      L7.pos.set(-3.8, 8.2, 3.4);
      L7.target.copy(fieldPos(9, 'from', 0.32));
      L7.outer = 0.34;
      L7.inner = 0.1;
      L7.range = 7;
      beams[7] = 1;
      // dusk arrives from the right: a low amber sun rakes across the marble (Kitty Hawk is next)
      const knowT = wt(T.know, 'know', T.know.t0 + FB_LINE.know);
      const dusk = smooth(seg(t, knowT + 0.6, T.end - 0.4));
      const L6 = W.lamps[6];
      L6.pos.set(42, 1.7, 12);
      L6.target.set(-12, 3.2, 1);
      L6.outer = 0.5;
      L6.inner = 0.22;
      L6.range = 80;
      L6.color.setRGB(1.0, 0.56, 0.26);
      lp[6] = 5.2 * dusk;
      beams[6] = 0.22;
    } else {
      W.lamps[6].pos.set(0, 21, 37);
      W.lamps[6].target.set(0, 0, 39);
      W.lamps[6].outer = 0.3;
      W.lamps[6].inner = 0.12;
      W.lamps[6].range = 22;
      W.lamps[6].color.setRGB(1.0, 0.86, 0.68);
      L7.pos.set(-3.8, 8.2, 3.4);
      L7.target.copy(fieldPos(9, 'from', 0.32));
      L7.outer = 0.34;
      L7.inner = 0.1;
      L7.range = 7;
      beams[7] = 1;
    }
    // the monument takes the light: the departure board's row hoods fall with its floods (MONO_HALL_DIM)
    if (sp.shot === 'mono') hood = 1 - MONO_HALL_DIM.hood * monoOnAt(T, t);
    const knowDark = sp.shot === 'know' ? smooth(seg(t, sp.t0, sp.t0 + 0.6)) : 0;
    const tagT = sp.shot === 'know' && v === 0 ? seg(t, wt(T.know, 'know', T.know.t0 + FB_LINE.know) + 0.5, T.end) : sp.shot === 'know' ? seg(t, wt(T.know, 'know', T.know.t0 + FB_LINE.know), T.end) : 0;
    // set dressing per shot: riffles recede in the wides, moonlight through the clerestory in the big ones
    const kWide = sp.shot === 'call3' ? smooth(seg(t, sp.t0 + 0.6, sp.t1)) : 0;
    const rifDim = { call1: 0.35, call2: 0.4, call3: 0.55, mono: 0.5, not: 0.45, know: 0.3, decide: 0.35 }[sp.shot as string] ?? 0;
    const shafts = sp.shot === 'call3' ? 0.25 + 0.75 * kWide : sp.shot === 'mono' ? (v === 1 ? 0.9 : 0.5) : sp.shot === 'call1' ? (v === 2 ? 0.8 : 0.5) : sp.shot === 'know' ? 0 : 0.3;
    const knowT0 = wt(T.know, 'know', T.know.t0 + FB_LINE.know);
    const sandOn = v === 0 && sp.shot === 'know' ? smooth(seg(t, knowT0 + 0.5, T.end - 0.1)) : 0;
    const wallUnder = WALL_UNDER_LYRIC[sp.shot]?.[ctx.cin.portrait ? 'P' : 'L'] ?? 1;
    poseHall(W, {
      t,
      power: lp,
      haze: 1 + 0.25 * kWide,
      decor: 1 - knowDark,
      shafts: shafts * (1 - knowDark),
      wallWash: [(1 - 0.85 * knowDark) * wallUnder, 1 - 0.7 * knowDark, 1],
      wallUp: wallUnder,
      rifDim,
      silt: sandOn,
      sand: sandOn,
      hood: hood * (1 - 0.85 * knowDark) * (1 - tagT),
      beams,
      hideFixture: [7],
      split: 1 - 0.7 * tagT,
      setDim: 1 - 0.5 * knowDark - 0.5 * tagT,
      reflect: 0.8,
      dust: 1 - 0.6 * knowDark,
      labels: (1 - knowDark) * (sp.shot === 'mono' ? 1 - (ctx.cin.portrait ? MONO_HALL_DIM.labels : MONO_HALL_DIM_L.labels) * monoOnAt(T, t) : sp.shot === 'echo2' ? 0 : 1),
      ink: 0.06 * (1 - knowDark),
    });
    W.board.update(t, S.P.board.progs, (_i, cs) => (cs.cur % 64 === 0 && cs.next % 64 === 0 ? 0.035 : 0.14));
    W.mono.update(t, S.P.mono.progs, () => 0.22);
    W.mono.dim = 1 - 0.85 * knowDark;
    W.board.dim = sp.shot === 'mono' ? 1 - (ctx.cin.portrait ? MONO_HALL_DIM.board : MONO_HALL_DIM_L.board) * monoOnAt(T, t) : 1;
    // monumental status lamps: red as each row's word lands (blue for IF once we can still decide)
    const iab = T.iab[0];
    const rowT = [wt(iab, 'if', T.start + FB_START.if), wt(iab, 'builds', T.start + FB_START.builds), wt(iab, 'everyone', T.start + FB_START.everyone), wt(iab, 'dies', T.start + FB_START.dies)];
    const stillT = v === 2 ? wt(T.decide, 'still', T.start + FB_START.still) : Infinity;
    for (let r = 0; r < MONO_R; r++) {
      const on = t >= rowT[r] ? 1 + 2.5 * hit(t, rowT[r], 0.12) : 0;
      const blue = r === 0 && t >= stillT ? 1 : 0;
      const g = on * (1 - 0.8 * knowDark);
      if (blue) setStatus(W, r, 0.4 * g, 0.9 * g, 2.4 * g);
      else setStatus(W, r, 2.8 * g, 0.35 * g, 0.22 * g);
    }
    // strikes through the cancelled rows
    for (let r = 0; r < 12; r++) setStrike(W, r, 0);
    if (v < 2 && T.not && (sp.shot === 'not' || sp.shot === 'call3')) {
      const n = T.not;
      const hits = [wt(n, 'metaphor', n.t0 + FB_LINE.metaphor), wt(n, 'scare', n.t0 + FB_LINE.scare), wt(n, 'maybeso', n.t0 + FB_LINE.maybeso)];
      const easy3 = wt(T.calls[2], 'easy', w0(T.calls[2], n.t1) + FB_LINE.easy);
      hits.forEach((h, k) => {
        const amt = easeOutExpo(seg(t, h, h + 0.16)) * (1 - seg(t, easy3 + 0.5 + k * 0.1, easy3 + 0.75 + k * 0.1));
        setStrike(W, 8 + k, amt, 1 + 2 * hit(t, h, 0.15));
      });
    }
    // sand: the hall gives way to the dunes (ch1's instrumental tag)
    const sandAmt = v === 0 && sp.shot === "know" ? smooth(seg(t, knowT0 + 0.6, T.end - 0.8)) * 1.0 : 0;
    sand?.update(t, sandAmt, 0.6 + 0.6 * sandAmt);
    // ---- camera
    const c = camFor(ctx, T, sp, t, sub.frameT);
    ctx.cin.shot(c.pos, c.tgt, { fov: c.fov, focus: c.focus, aperture: c.ap, roll: c.roll ?? 0 });
    // ---- grade
    const G = ctx.cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.lift = GRADE.lift;
    G.contrast = GRADE.contrast;
    if (sp.shot === 'call1') {
      // out of the pre-chorus whiteout
      // (on the pre's paper tone, so the board emerges from the same paper: pre.ts WHITEOUT)
      G.flash = whiteAt(T, t);
      G.flashColor = T.v === 1 ? WHITEOUT.tone.night : WHITEOUT.tone.dawn;
    }
    if (sp.shot === 'echo1' || sp.shot === 'echo2') {
      const ws = sp.words.map((w) => w.t0);
      G.bloom = 0.42 + ws.reduce((a, x) => a + 0.25 * hit(t, x, 0.12), 0);
    }
    if (sp.shot === 'mono') G.bloom = 0.42;
    if (sp.shot === 'know') {
      G.vignette = 0.55;
      if (v === 0) {
        G.lift = [0.002 + 0.006 * tagT, 0.003 + 0.003 * tagT, 0.006 - 0.003 * tagT];
        G.fade = 0.0;
      } else if (DIP_UNDER_LYRIC) {
        // (the dip to black into the bridge darkens the picture under the read-along, not the words: DIP_UNDER_LYRIC)
        // (the words go only on the last frame before the cut, where the kit already lifts the held line toward the
        // cover's place: it showed at mid-frame for that one frame)
        G.fade = t > T.end - DIP_LAST_FRAME ? 1 : 0;
        G.flashUnder = smooth(seg(t, T.end - 0.5, T.end));
        G.flashColor = [0, 0, 0];
      } else G.fade = smooth(seg(t, T.end - 0.5, T.end));
    }
  },
  hud(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !shots || !world) return;
    const T = S.T;
    const sp = spanAt(T, t);
    if (sp.owner === 'fall') return shots.fall.hud?.(ctx, t, sp);
    if (sp.owner === 'planet') return shots.planet.hud?.(ctx, t, sp);
    const cin = ctx.cin;
    const c = cin.hud;
    const v = T.v;
    const fade = sp.shot === 'know' ? 1 - seg(t, sp.t0, sp.t0 + 0.6) : 1;
    if (sp.shot === 'echo2') {
      const g = c.createLinearGradient(0, cin.H * ECHO2_FOOT.from, 0, cin.H * ECHO2_FOOT.full);
      g.addColorStop(0, 'rgba(2,3,5,0)');
      g.addColorStop(1, `rgba(2,3,5,${ECHO2_FOOT.dark})`);
      c.fillStyle = g;
      c.fillRect(0, cin.H * ECHO2_FOOT.from, cin.W, cin.H * (1 - ECHO2_FOOT.from));
    }
    frameMarks(c, cin.W, cin.H, 0.55 * fade);
    c.save();
    c.globalAlpha = fade;
    mono(c, 11, 500);
    c.fillStyle = HUD.faint;
    c.fillText(CHORUS.slate(ctx.id.toUpperCase()), 56, 62);
    c.restore();
    const P = cin.portrait;
    const chip = (p: THREE.Vector3, kind: 'hard' | 'easy' | 'no', t0: number, sub: string, o: { dy?: number; out?: number; seed?: number; scale?: number } = {}) => {
      const q = cin.project(p);
      if (!q.visible) return;
      const x = Math.min(Math.max(q.x, 190), cin.W - 190);
      const y = Math.min(Math.max(q.y + (o.dy ?? -60), 130), cin.H - 220);
      verdict(cin, x, y, kind, t, t0, { sub, label: SHARED.chip[kind], align: 'center', out: o.out, seed: o.seed ?? 1, scale: (o.scale ?? 1.45) * (P ? 1.1 : 1) });
    };
    if (sp.shot === 'when') {
      const whenT = wt(T.when, 'when', sp.t0 + FB_LINE.when);
      const butT = wt(T.when, 'but', sp.t0 + FB_LINE.but);
      const allT = wt(T.when, 'all', sp.t0 + FB_LINE.all);
      const row = v === 1 ? 3 : SI;
      const ck = P ? 1.2 : 1.3;
      chipAt(cin, 'hard', t, whenT, fieldPos(row, 'departs', 0.05).add(V3(-0.1, 0, 0)), P ? ['under'] : ['left', 'under'], { sub: CHORUS.whenChip, out: butT + 0.1, seed: 4, scale: ck });
      chipAt(cin, 'easy', t, allT + 0.05, fieldPos(row, 'dest', v === 1 ? 0.75 : 0.62).add(V3(0.1, 0, 0)), P ? ['under'] : ['right', 'under'], { sub: CHORUS.allChip[T.v === 0 ? 'ch1' : T.v === 1 ? 'ch2' : 'ch3'], seed: 6, scale: ck });
    }
    if (sp.shot === 'not' && T.not) {
      const n = T.not;
      const hits = [wt(n, 'metaphor', n.t0 + FB_LINE.metaphor), wt(n, 'scare', n.t0 + FB_LINE.scare), wt(n, 'maybeso', n.t0 + FB_LINE.maybeso)];
      void hits; // (no chips here: the board's CANCELLED / NO rows carry these)
    }
    if (sp.shot === 'decide' && T.decide) {
      const d = T.decide;
      const stillT = wt(d, 'still', w0(d, sp.t0) + FB_NEXT.still);
      const decideT = wt(d, 'decide', stillT + FB_NEXT.decide);
      if (!P) chipAt(cin, 'easy', t, stillT + 0.15, fieldPos(SI, 'status', 0.98).add(V3(0.1, 0, 0)), ['right'], { label: CHORUS.decideChip.label, sub: CHORUS.decideChip.sub, seed: 12, out: decideT - 0.1, scale: 1.3 });
    }
  },
  // every look this section gives (the board's, the fall's and the planet's) carries repeatInPlace: the chorus's
  // back-to-back identical lines ("If anyone builds it, everyone dies" x2/x3) cross-fade in place instead of stacking
  // a copy under the new one (kit/lyrics.ts; mv7-01, 2026-11-02). Set on every look, so it never flips mid-repeat.
  lyrics(ctx, t) {
    const look = chorusLook(ctx, t);
    if (!look) return look;
    // (9:16, ch3's fall and the call after it: CLEAR_FIRST_P)
    const S = states.get(ctx.id);
    const sp = S ? spanAt(S.T, t) : undefined;
    const clear = CLEAR_FIRST_P && ctx.cin.portrait && S?.T.v === 2 && !!sp && (sp.owner === 'fall' || CLEAR_FIRST_SHOTS.includes(sp.shot));
    // (ch3's "(not yet)" stays under the line it echoes: NOTYET_WITH_LEAD)
    let withLead = false;
    if (NOTYET_WITH_LEAD.on && S?.T.v === 2 && sp) {
      const ny = S.T.spans.find((x) => x.mode === 'notYet');
      const yetEnd = ny?.words?.length ? ny.words[ny.words.length - 1].t1 : ny?.t1 ?? 0;
      withLead = sp.mode === 'notYet' || (sp.shot === 'decide' && t < yetEnd + NOTYET_WITH_LEAD.after);
    }
    const out: LyricLook = clear ? { ...look, repeatInPlace: true, clearFirst: true } : { ...look, repeatInPlace: true };
    return withLead ? { ...out, echoWithLead: true } : out;
  },
};
export default section;
