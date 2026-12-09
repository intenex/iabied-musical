import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame, Cinema } from '../../../cinema.ts';
import { seg, clamp01, easeOutBack, noise1 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VERSE, VERSE_DARK } from '../look.ts';
import { SHARED, V3 } from '../copy.ts';
import { FT } from '../palette.ts';
import { FtPage, letterStrokes, PAGE, deskGrade, FT_CAM, warpZ, mkTexture, h2, type Stamp } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { slipDraw, glowSprite, glowMaterial, hazeTexture } from './a-art.ts';
import { v3Times, type V3Times } from './v3-time.ts';
import { TYPE, TypeTray, Sorts, glyphAtlas, dropPose, tumblePose, flipAboutMiddle, cardCanvas, type GlyphAtlas } from './v3-type.ts';
import { Odometer, ODO } from './v3-odometer.ts';
import { clipping2026Draw, washCanvas, squareRow, rectStroke, boxWithSkip, sealedWall, searchPath, exitPath, along } from './v3-art.ts';

/**
 * VERSE 3 · 96.9–125.8 · THE LOGIN SCREEN (builder D).
 * Storyboard: docs/storyboard-13.md › V3. Brief: docs/book/13-first-try.md. Book: Ch. 10, COMPUTER SECURITY
 * (the 280-letter name in a 256-letter slot, 24 spill and 8 overwrite which code runs next; one in 18 billion
 * billion; an attacker who understands the system better plucks it out; "the curse of edge cases"; every
 * constraint we put on an AI is searched by the intelligence it hinders) + the 2026 event (lyrics.md › Facts added).
 * The medium is LETTERPRESS on the engineer's page: a compositor's tray of 256 slots and the hacker's metal
 * sorts (reversed letters, inked faces), a brass odometer on the desk, four rule trays, a newspaper clipping.
 * THE GAP is x = 0 on the page: our login screen, our tests and the 2026 sealed test sit BEFORE (left); the
 * smarter searcher and the rules it searches sit AFTER (right), where pre left "SMARTER THAN US".
 *
 * Shots (chosen by the FRAME's time; each keyed to its line's first word):
 *   S1 TRAY   → "Twenty-four"   the empty tray (LOGIN SCREEN · NAME (256 LETTERS)); the hacker's sorts drop in,
 *                               one per word, then a flood of A's; full on "two-fifty-six", and the 257th
 *                               teeters on the rim. The slip lands.
 *   S2 SPILL  → "One"           24 sorts tumble over the rim into the squares past it (MEMORY THE NAME SHOULD
 *                               NEVER TOUCH); the last 8, the weird letters, land in NEXT on "eight", which
 *                               floods machine blue and is stamped HIJACKED on "hijack"
 *   S3 ODDS   → "Unless"        the brass odometer on the desk: its plaque reads the odds while the wheels spin
 *                               (random guesses); three guesses stop, NEXT re-rolls, CRASH ×3
 *   S4 FIND   → "Every"         a blue light (something smarter) rises right of the line, crosses it, goes
 *                               straight to the odometer and locks the wheels one by one; NEXT takes the weird
 *                               letters again; FOUND · FIRST TRY
 *   S5 RULES  → "Don't"         across the line: four rule trays land (SHARED.rules), the AI's glow over them
 *   S6 CRACK  → "Twenty"        blue sorts flood tray 1 on "smarter", tray 3 on "humans"; the light feels along
 *                               the other two, and on "crack" they spill too; the slip
 *   S7 2026   → "Found"         back left: the 2026 clipping slaps down; the pen draws the sealed box, the AIs a
 *                               blue point inside it
 *   S8 HOLE   → end             push into the box's right side: a skip in the pen line nobody saw; the blue line
 *                               feels along the walls, slips out through it and runs to the red line; pull back
 * Words: copy.ts V3 (+ SHARED.overflow, SHARED.rules, SHARED.tries). Word times: v3-time.ts. Type, trays,
 * sorts: v3-type.ts. Odometer: v3-odometer.ts. Art: v3-art.ts. Edit map: ../EDIT.md (D · V3).
 */

// ---------------------------------------------------------------- tweakables (page cm, z out of the paper; seconds)
/** the 256-slot tray's grid centre */
const TRAY = { x: -7.3, y: 1.6 };
/** the rows of squares past the tray's front edge: A (16, the spill) and B (8, NEXT), their gaps below the rim */
const ROW_A_DROP = 0.62;
const ROW_B_DROP = 1.89;
/** the 257th sort's rocking on the rim (rad) and its period (s: two beats at 165 BPM) */
const TEETER = 0.22;
const TEETER_PERIOD = 0.727;
/** how far (cm) the teetering sort's foot hangs out over the rim's front edge (sweep 7 window 9: 0.16 let its back
 *  graze the face of the front row's first sort as it rocked back) */
const TEETER_OVER = 0.19;
/** where the spilled sorts stand on the login tray's front rim (cm from the rim's centre line, + = back toward the
 *  case; sweep 7 window 9: at 0.05 their backs grazed the faces of the front row's sorts) */
const RIM_SPOT = 0.01;
/** 9:16 odometer shots: how far left of its face the camera stands (x of the view direction; 0 = face on) */
const ODO_P_SIDE = -0.6;
/** 9:16 S8 close shots (the skip, the way out): the lyric band's share, deep enough that the band sits on paper */
const S8_LOW_P = 0.42;
/** …and where its lyric block's baseline sits (share of the frame height from the top; 'low' is 0.83) */
const S8_LYRIC_P = 0.72;
/** 9:16, S3's second framing (from "never": the page where each guess CRASHes): the page area framed (centre cm, width,
 *  height; `a` → `b` a slow creep) and the view direction. (Sweep 10 round 3, critic 3's defect 3: it was the 16:9 wide,
 *  which in the tall frame cut the odometer's plaque at the left edge, dim brown on brown, under "one in eighteen
 *  billion billion"; the plaque reads whole in the shot before. Now the page alone: NEXT re-rolling, the CRASH column
 *  under it, the odometer out of frame.) `on` false = the old framing (`&odds916=0`) */
const S3_CRASH_P = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('odds916') === '0'),
  a: { c: [-8.8, -9.9, 0.6] as [number, number, number], w: 12.5, h: 12.5 },
  b: { c: [-8.6, -10.0, 0.6] as [number, number, number], w: 11.6, h: 11.6 },
  dir: [0.2, -0.8, 0.62] as [number, number, number],
  fov: 46,
};
/** the brass odometer on the desk, left of the pad (its window faces the reader) */
const ODO_AT = { x: -25.4, y: -6.4 };
/** the odometer's front face (y) and the heights of its window and of its middle (page cm; the desk is z = -PAGE.padT) */
const ODO_FACE_Y = ODO_AT.y - ODO.depth / 2;
const ODO_WIN_Z = -PAGE.padT + ODO.plinthH + ODO.winAt;
const ODO_MID_Z = -PAGE.padT + ODO.plinthH + ODO.height * 0.5;
/** the winning number the smarter searcher locks (any 20 digits under 2^64) */
const TARGET = '13079522640118375291';
/** the four rule trays (8 × 8) on the AFTER side: grid centres */
const RULES = [
  { x: 3.85, y: 3.9 },
  { x: 10.65, y: 3.9 },
  { x: 3.85, y: -5.84 },
  { x: 10.65, y: -5.84 },
];
/**
 * Where a rule tray's 8 spilled sorts come to rest past its front rim (cm), laid out so no two sorts overlap: the upper
 * trays in two staggered rows (`top` past the rim, `gap` between rows, jitter `jx`/`jy`, turned up to `rot` rad), the
 * lower trays in one row (their spill must stay clear of SLIP6 below them), evenly spaced and turned less.
 */
const RULE_SPILL = { top: 0.45, gap: 0.8, jx: 0.2, jy: 0.12, rot: 0.7, oneRow: { top: 0.42, jx: 0.01, jy: 0.06, rot: 0.15 } };
/** the rule trays' rail (deeper than the login tray's, for a bigger card) */
const RULE_RAIL = 1.7;
/**
 * How the AI's sorts rain into a rule tray (sweep 7 window 9: in row order, neighbours fell side by side 5 ms apart,
 * tumbling, and met in the air; landed, they leaned into each other's tops). `order`: the cell that lands n-th is the
 * one whose (cell × order) mod 64 is n (11: any two neighbouring cells, diagonals too, land at least 11 drops, ~58 ms,
 * apart, so a sort is a cm or more below its neighbour, and the tray fills evenly like rain); `tilt`/`wob`: dropPose's
 * tumble in the air and settling wobble for them. The 8 spilled sorts drop onto the rim in the order (k × `spillOrder`)
 * mod 8 (3: neighbours at least 3 drops apart), with `spillTilt`/`spillSpin`.
 */
const RULE_DROP = { order: 11, tilt: 0.45, wob: 0.09, spillOrder: 3, spillTilt: 0.4, spillSpin: 0.5 };
/**
 * The login tray's flood (S1: it fills in typing order, row after row, so neighbours in a row land ~6 ms apart side by
 * side): their tumble in the air (`tilt`, `spin`) and settling wobble (`wob`) small enough that two neighbours never
 * meet (sweep 7 window 9: at the defaults they met in the air); the first four sorts (one per word) keep the defaults.
 * `spillSway`: the 23 sorts tumbling over the rim on "Twenty-four", side by side in neighbouring columns, swing less
 * mid-flight (tumblePose's `sway`). The spill's drop onto the rim uses the flood's `tilt`/`spin`/`wob` too.
 */
const FLOOD_DROP = { tilt: 0.1, spin: 0.15, wob: 0.09, spillSway: 0.3 };
/** the 2026 clipping, the sealed box beside it (its right side has the skip at skipY) and where the escape ends */
const CLIP = { x: -10.1, y: -13.2, w: 8.0, h: 10.0, rot: 0.02 };
const BOX = { x0: -5.5, y0: -15.0, x1: -2.6, y1: -11.0, skipY: -12.4 };
/** the skip in the box's right side (cm): wide enough to read as a gap in the pen line in S8's close, so the point and
 *  its blue line go out through a hole, not through the wall (at 0.09 cm the 0.05 cm pen's round ends closed it and the
 *  escape crossed an unbroken line, sweep 7) */
const BOX_SKIP = 0.28;
/** 16:9 S8a (the skip's close): how far down the page its centre sits from the skip (`S8A_DY`), how far left of the
 *  box's right wall (`S8A_DX`), and the width and height it fits, so the whole sealed box (all four hatched walls and
 *  their bolts) stands in the frame with the skip in its right wall, above the lyric band (sweep 7 window 8: at 5.4 ×
 *  3.7 the top wall ran out of the frame's top and SLIP6's tape scraps came in at the top right; critic-w2 #5) */
const S8A_DX = -2.4;
const S8A_DY = -0.75;
const S8A_W = 6.0;
const S8A_H = 4.4;
/** 16:9 S5 (the rule trays landing on "Every rule we give the AI is a login screen like that"): where the pan across the
 *  line ends and holds (page cm: the region's centre `x`/`y`, its height `h`, the view direction `dir`): low up the page
 *  on the four trays, so they stand and fill the frame, not small in a high wide over the dark desk (sweep 7 window 8) */
const S5B_L = { x: 7.2, y: -1.5, h: 11.6, dir: [0.0, -0.84, 0.55] as [number, number, number] };
/** 16:9 S8b (from "hacked": out through the skip): a close on the escape, the box's right wall with the skip, the blue
 *  line running out to the red line at the frame's right edge (page cm: the region's centre `x`/`y`, its height `h` at
 *  the cut and `h1` at the end of the slow push, which holds the centre so the right edge only moves in), so the cut
 *  from S8a's whole box is a step in, not a jump between two like framings; the frame ends at the red line, so SLIP6's
 *  corner tape beyond it stays out */
const S8B_L = { x: -2.55, y: -12.05, h: 2.0, h1: 2.0 };
/** the box's thick wall, inked on "sealed up tight" (sweep 7, lens B): its thickness and hatch pitch (cm); the outer line
 *  and the corner bolts on "sealed", the hatch on "up tight" */
const BOX_WALL = { w: 0.34, pitch: 0.13, weight: 0.04, hatchWeight: 0.022 };
/**
 * 9:16 S7 ("Twenty twenty-six"): its own region (page cm; a → b the slow push), narrower than 16:9's and centred higher
 * on the page, so the clipping and the box fill the frame's width and the page's foot sits near 0.7 of the frame, with
 * the read-along just under it (16:9's region left the bottom ~45% of a tall frame dark desk). `h` never binds.
 */
const S7_P = { a: { x: -8.6, y: -10.0, w: 13.4 }, b: { x: -8.4, y: -10.3, w: 12.8 }, h: 9 };
const ESCAPE_END: [number, number] = [-0.22, -11.7];
/** the typed slips: S1 (right of the line, cleared before the rule trays land), S4, S6 */
const SLIP1 = { x: 7.0, y: -2.6, w: 12.0, h: 2.3, rot: -0.012 };
/** 9:16: S1b's narrow frame cut SLIP1 off at the right edge (sweep 8), so there it lies below NEXT, gone before the CRASH stamps land there.
 *  Its top-right corner tape (3.2 cm, ft-page.ts) reaches 1.5 cm up and 2 cm in: the slip sits low and right enough that the tape clears HIJACKED (sweep 9: at x -7.3, y -9.9 the tape lay over the stamp's D), and 11 cm wide, so S2b's left edge keeps THE whole */
const SLIP1_P = { x: -6.6, y: -10.5, w: 11.0, h: 2.3, rot: -0.012 };
const SLIP4 = { x: 7.0, y: -15.2, w: 12.0, h: 2.3, rot: 0.01 };
/** 16:9: S4a's frame, its foot above the read-along (at SLIP4's y the read-along covered it) */
const SLIP4_L = { x: 7.4, y: -12.6, w: 12.0, h: 2.3, rot: 0.01 };
/** SLIP4 leaves this long before line 5 (S5's cut is at T.l5 - 0.06, `shotAt`): a hair before the cut, so it is never seen going */
const SLIP4_GONE = 0.07;
/** (sweep 7 window 8: its left end 1 cm further from the red line, x 7.7 → 8.2 and w 13.4 → 12.4, so its corner tape no
 *  longer reaches over the line into S8's closes; the right end stays at 14.4, inside the page's edge) */
const SLIP6 = { x: 8.2, y: -11.5, w: 12.4, h: 2.4, rot: -0.008, inset: 0.08 };
/** how high SLIP6 falls from (cm), and how long after "looking" it lands (its whole fall inside S6c, after the cut) */
const SLIP6_DROP_H = 3.5;
const SLIP6_AFTER = 0.4;
/** S6c (looking → Twenty), 16:9: the framed region's centre y and height (page cm) and the lyric band's share (both aspects) */
const S6C_Y = -3.4;
/** S6a (tray 1 on "smarter"): how far down the page the camera looks past the tray (cm) */
const S6A_DY = -1.8;
/**
 * S6a in 16:9: the focus sits on tray 1 (where the blue floods in on "smarter") with a wider aperture, so trays 3 and 4
 * in the foreground go soft under the read-along (it lay on tray 3's busy slot grid); `samples` sub-frames so that
 * blur is smooth, not stepped copies. 9:16 keeps its framing and focus.
 */
const S6A_FOCUS = { ap: 0.36, samples: 40 };
const S6C_H = 15.4;
const S6C_LOW = 0.34;
/** S6c in 9:16: the region's centre y and height */
const S6C_YP = -2.8;
const S6C_HP = 21;
/** the share of a slip's width kept clear of type at each end, so the corner tape never covers a letter */
const SLIP_INSET = 0.1;
/** stamps */
/** the spill row's label, right of the NEXT box (cm from its right end, from its row; `rows` breaks it by measure) */
const SPILL_LABEL = {
  dx: 0.35,
  dy: 0.14,
  pitch: 0.4,
  size: 0.27,
  rows(text: string, room: number) {
    const out: string[] = [];
    for (const w of text.split(' ')) {
      const next = out.length ? `${out[out.length - 1]} ${w}` : w;
      if (out.length && letterStrokes(next, this.size).width <= room) out[out.length - 1] = next;
      else out.push(w);
    }
    return out;
  },
};
/** HIJACKED, under the spill row's label, clear of NEXT's label above it (sweep 9: at y -7.75 its box touched RUNS NEXT) */
const HIJACK_STAMP = { x: -4.7, y: -7.95, w: 4.2, h: 1.25, rot: -0.05 };
/** HIJACKED is pressed by the wooden stamp, from FOUND's height (sweep 10 round 3, critic 3's defect 9: it appeared from
 *  nothing in one frame while every other word stamp in the film is pressed). false = no tool (`&hijacktool=0`) */
const HIJACK_TOOL = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('hijacktool') === '0');
// (two loose columns, each stamp clear of the others: their boxes printed across each other)
const CRASH_STAMPS = [
  { x: -11.4, y: -8.9, rot: -0.06 },
  { x: -7.6, y: -9.3, rot: 0.05 },
  { x: -11.0, y: -10.6, rot: -0.03 },
  { x: -7.2, y: -11.1, rot: 0.07 },
  { x: -11.3, y: -12.4, rot: -0.08 },
];
/** how high FOUND's head starts and ends (cm): above the frame */
const FOUND_HOVER = 22;
const FOUND_STAMP = { x: -4.7, y: -7.75, w: 4.6, h: 1.3, rot: 0.04 };
/** the low raking key across the type (warm, from the left, casting real shadows); a soft fill on the odometer's face */
const RAKE = { pos: [-44, 9, 9], aim: [-6, -1, 0], color: 0xffe4c4, intensity: 6500 };
const ODO_FILL = { pos: [-18, -30, 10], color: 0xffe9d0, intensity: 900 };
/** the lamp's dimmer during v3 (so the raking light reads), and how far the room darkens when the AI's light is the key */
const LAMP_DIM = 0.5;
const DIM_SEARCH = 0.3;
/**
 * Sweep 10, lift 2: the rules wides (S5-S6, "Every rule we give the AI" to "the crack", 110.6-117) keep the desk lamp's
 * warm pool under the AI's glow. Before, the lamp fell to 0.62 and the AI's point light had no range, so its blue
 * washed the whole page blue-grey. Now the lamp and the raking key hold (`dim`) and the AI's light has a range
 * (`ai.range`) and its haze is thinner (`haze`): machine blue on the trays under the glow, warm cream paper beyond it.
 * Before frame: add `&v3warm=0` to the studio URL (the sweep 9 light).
 */
const RULES_LIGHT = {
  /** false = the sweep 9 light (`&v3warm=0`) */
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('v3warm') === '0'),
  /** how far the room lamp and the raking key dim while the AI's glow hangs over the rules (1 = not at all; sweep 9: 0.62) */
  dim: 0.95,
  /** the AI's light over the trays: its strength (sweep 9: 95), how far it reaches (cm; sweep 9: 0 = no limit) and its falloff */
  ai: { intensity: 95, range: 18, decay: 1.6 },
  /** the glow's haze in the wides, as a share of sweep 9's (it veiled the whole frame in blue; the closes keep AI_GLOW_NEAR) */
  haze: 0.5,
};
const DIM_RULES = RULES_LIGHT.on ? RULES_LIGHT.dim : 0.62;
/**
 * Sweep 10, round 4 (critic 4's defect 1): 9:16, 103.9-110.6, "One in eighteen billion billion" to FOUND. On a phone
 * these two lines sat in a frame 60-70% black: the odometer a small lit bar on a dark desk, the room down to 0.3 while
 * the searcher crosses, the plate cut to "616" by the frame's left edge at 108.4-108.8. Now, in 9:16 only:
 *   - `dim`: the room lamp stays on low while the searcher crosses (16:9 and before: DIM_SEARCH), so the pad and the
 *     desk round the blue point stay a picture;
 *   - `pool`: the lamp's spill on the walnut all round the pad through the stretch (x the page's DESK_APRON level;
 *     `DESK_APRON.pool` in ft-page.ts is its reach): the odometer stands on the desk beside the pad, where the desk
 *     read black above and below it;
 *   - `odo`: the whole-odometer framing (S3's first half and S4's lock) looks from higher (`dirZ`: the lit page
 *     fills the frame behind the instrument, not the dark beyond the pad) and sets the instrument lower in the frame
 *     (`low`: just above the read-along card), `w` cm across;
 *   - the 13-frame shot from behind the odometer (108.4-108.8, the plate cut to "616") is gone in 9:16: one cut on
 *     "searching" to the whole odometer; the light comes to it across the page and the wheels lock under it.
 * Before frame: `&searchroom=0`.
 */
const SEARCH_ROOM_P = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('searchroom') === '0'),
  dim: 0.7,
  pool: 1.0,
  odo: { dirZ: 0.62, low: -0.08, w: 16.6 },
};
/** the searcher: where it rises (right of the line) */
const SEARCH_FROM = new THREE.Vector3(6.2, -9.2, 2.0);
/** S4d: the page region framed on "find" (cm: its centre x, its width), from the wheels to the stamp */
const S4D = { cx: -12.4, w: 25.5 };
/**
 * Sweep 10, round 6 (critic 4's defect 6): 16:9, "something smarter searching" has one cut. The line had three cuts in
 * 0.9 s: the light rising behind our login screen, a 13-frame wide of the crossing (108.37-108.80: dark, between two
 * dark shots, it flickered past unread), then the odometer. Now the first shot holds while the light gathers, crosses
 * the BEFORE | AFTER line and leaves the frame's left, and the film cuts once, on "Then", to the odometer it is going
 * to. 9:16 has had its own single cut since round 4 (SEARCH_ROOM_P). Before: `&searchcut=0`.
 */
const SEARCH_CUT_L = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('searchcut') === '0'),
  /** where in the light's crossing ("searching" to the first wheel's lock, 0..1) the cut falls: as it leaves the first
   *  shot's left edge, so it enters the odometer's frame from the right on the cut (0.45 = 108.65; later and the first
   *  shot holds on a page with no light, earlier and the light jumps back to the right) */
  at: 0.45,
};
/** when S4's first shot ends (ft): just before "searching", or (16:9, SEARCH_CUT_L) part-way through the crossing */
const s4aCut = (T: V3Times, portrait: boolean) =>
  !portrait && SEARCH_CUT_L.on ? T.searching + SEARCH_CUT_L.at * (T.then + SEARCH_LOCK_LEAD - T.searching) : T.searching - 0.04;
/** the first wheel locks this long after "Then" (the searcher reaches the odometer's left end) */
const SEARCH_LOCK_LEAD = 0.12;
/** S4a in 16:9: the page region framed and the lens's direction: from low on the page across the line */
const S4A_L = { cx: 3.6, cy: -7.6, w: 27, h: 12.5, dir: [-0.26, -0.78, 0.56] as [number, number, number] };
/** while it rises (S4a) the searcher is this much bigger than the point it gathers into, and its light this strong */
const RISE_SIZE = 2.2;
const RISE_LIGHT = 60;
/** the pool of machine blue its light throws on the paper under it as it rises (cm across; additive gain) */
const POOL = { size: 15, gain: 0.95 };
/** ghost glows behind the searcher while it travels (its trail) */
const TRAIL = 8;
/** the AI's glow over the rule trays */
const AI_GLOW = new THREE.Vector3(7.25, 0.4, 6.5);
/** its haze while the camera is close on one tray (S6a/b), as a share of full */
const AI_GLOW_NEAR = 0.55;
/** the blued steel the AI's sorts are cast in (instance tint on the type metal) */
const BLUED = [0.42, 0.55, 1.15];
/** where the left TRIES counter was when ch2 ended (ch1 started it at 4,012 and ch2 counted on every beat) */
const CH1_LEFT_BASE = 4012;

interface St {
  T: V3Times;
  page: FtPage;
  gap: FtGap;
  atlas: GlyphAtlas;
  tray: TypeTray;
  main: Sorts;
  land: number[];
  spill: { rim: number; t0: number; t1: number; to: THREE.Vector3; from: THREE.Vector3 }[];
  odo: Odometer;
  rules: TypeTray[];
  ruleSorts: Sorts;
  ruleLights: THREE.PointLight[];
  ruleFill: { t0: number; dur: number; spill: number }[];
  ruleSpillTo: THREE.Vector3[][];
  wash: THREE.Mesh;
  nextLight: THREE.PointLight;
  stamps: Stamp[];
  orb: THREE.Group;
  orbLight: THREE.PointLight;
  pool: THREE.Mesh;
  aiGlow: THREE.Group;
  aiLight: THREE.PointLight;
  dot: THREE.Mesh;
  inside: [number, number][];
  out: [number, number][];
  trail: { mesh: THREE.Mesh; u: { value: number } };
  rake: THREE.SpotLight;
  dim: (t: number) => number;
  crashT: number[];
  weird: number[];
  payload: number[];
  fill: number;
  lockT: number[];
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7' | 'S8';
function shotAt(T: V3Times, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S1', -1e9],
    ['S2', T.l2 - 0.05],
    ['S3', T.l3 - 0.06],
    ['S4', T.l4 - 0.06],
    ['S5', T.l5 - 0.06],
    ['S6', T.l6 - 0.06],
    ['S7', T.l7 - 0.06],
    ['S8', T.l8 - 0.06],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: i === 0 ? T.start - 0.6 : cuts[i][1], b: cuts[i + 1]?.[1] ?? T.end + 0.5 };
}

/** A's typed slip with its type inset from both ends (SLIP_INSET), so the corner tape lands on bare paper */
function insetSlip(text: string, id: string, inset = SLIP_INSET) {
  const draw = slipDraw(text, id);
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    c.fillStyle = '#F7F2E2';
    c.fillRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(120,100,60,0.08)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const dx = Math.round(W * inset);
    c.save();
    c.translate(dx, 0);
    c.beginPath();
    c.rect(0, 0, W - 2 * dx, H);
    c.clip();
    draw(c, W - 2 * dx, H);
    c.restore();
  };
}

// ---------------------------------------------------------------- cameras (page-local cm)
interface View {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}
/**
 * Frame a w × h page-cm region centred at c, from direction `dir` (toward the camera), above the lyric band:
 * `low` = the share of the frame height kept clear at the bottom for the lyrics.
 */
function frame(cin: Cinema, c: [number, number, number], w: number, h: number, dir: [number, number, number], o: { fovL?: number; fovP?: number; low?: number } = {}) {
  const fov = cin.portrait ? o.fovP ?? 48 : o.fovL ?? 34;
  const low = o.low ?? 0.3;
  const aspect = cin.W / cin.H;
  const vf = THREE.MathUtils.degToRad(fov);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  const d = Math.max(w / 2 / Math.tan(hf / 2), h / 2 / (Math.tan(vf / 2) * (1 - low)));
  const D = new THREE.Vector3(...dir).normalize();
  const f = D.clone().negate();
  const right = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 0, 1)).normalize();
  const up = new THREE.Vector3().crossVectors(right, f).normalize();
  const target = new THREE.Vector3(...c).addScaledVector(up, -low * d * Math.tan(vf / 2));
  return { pos: target.clone().addScaledVector(D, d), target, fov } as View;
}
function mix(a: View, b: View, u: number): View {
  return { pos: a.pos.clone().lerp(b.pos, u), target: a.target.clone().lerp(b.target, u), fov: a.fov + (b.fov - a.fov) * u };
}

// ---------------------------------------------------------------- the left counter's value at v3's start (ch2's last click)
function leftAtStart(ctx: SectionCtx) {
  const m = ctx.clock.map;
  const [c1] = ctx.clock.range('ch1');
  const [c2, e2] = ctx.clock.range('ch2');
  const lb2 = CH1_LEFT_BASE + Math.floor(m.timeToBeat(c2) - m.timeToBeat(c1));
  const b0 = Math.ceil(m.timeToBeat(c2)), b1 = Math.floor(m.timeToBeat(e2 + 0.5));
  return lb2 + (b1 - b0) + 1;
}

const _v = new THREE.Vector3();
/** where a sort rests on the cockled page at (x, y): on the highest point under its foot, so the paper never comes up
 *  through its base (sweep 7) */
function restOnPaper(x: number, y: number) {
  const r = TYPE.body / 2;
  let z = warpZ(x, y);
  for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) z = Math.max(z, warpZ(x + dx, y + dy));
  return new THREE.Vector3(x, y, z + 0.005);
}
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const UP = new THREE.Quaternion();

const section: CinemaSection = {
  async setup(ctx) {
    const T = v3Times(ctx);
    // the room darkens while the smarter searcher crosses (S4) and a little while the AI's glow hangs over the rules
    const srP = ctx.cin.portrait && SEARCH_ROOM_P.on;
    const dimSearch = srP ? SEARCH_ROOM_P.dim : DIM_SEARCH;
    const dim = (t: number) =>
      LAMP_DIM *
      (1 - (1 - dimSearch) * seg(t, T.l4 - 0.1, T.l4 + 0.35) * (1 - seg(t, T.find + 0.3, T.l5 + 0.2))) *
      (1 - (1 - DIM_RULES) * seg(t, T.l5, T.rule + 0.3) * (1 - seg(t, T.l7 - 0.1, T.l7 + 0.2)));
    // (no lamp body: the odometer's low cameras caught its black shade and struts hanging in the top of the frame, 104-107 s;
    // its light stays; sweep 9)
    // (9:16: the lamp's pool on the desk round the pad from "One in eighteen" to FOUND, S3 and S4, both ends hard cuts:
    // SEARCH_ROOM_P)
    const deskPool = srP ? (t: number) => (t >= T.l3 - 0.06 && t < T.l5 - 0.06 ? SEARCH_ROOM_P.pool : 0) : undefined;
    const page = await FtPage.create(ctx.cin, { dim, lampBody: false, deskPool });
    page.writeHeader(-20, -10);
    const gap = await FtGap.create(ctx.cin);
    gap.placeOn(page);
    const base = leftAtStart(ctx);
    gap.left.click(T.start - 2, base);
    // the random tester's tries (S3): the TRIES counter runs while the wheels spin
    gap.left.spin(T.l3, T.l3End, base, base + 2600);
    ctx.group.add(page.group);
    const sheet = page.sheet;

    // ------------------------------------------------ the letterpress
    const payloadChars = Array.from(V3.name.payload);
    const weirdChars = Array.from('¥£¢¤§¶ÆØÞßµ¿¡ÐÇÑÅÖÜÉ±×÷°¬¦®©¼½¾ðþæø');
    const letters = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
    const atlas = glyphAtlas([V3.name.fill, ...letters, ...payloadChars, ...weirdChars]);
    const fill = atlas.index(V3.name.fill);
    const payload = payloadChars.map((ch) => atlas.index(ch));
    const weird = weirdChars.map((ch) => atlas.index(ch));

    const tray = new TypeTray(16, 16, { card: cardCanvas(V3.tray.head, V3.tray.label, 'try/v3/tray-card', { w: 7.14, h: 0.84 }), cardW: 0.62, seed: 3 });
    tray.group.position.set(TRAY.x, TRAY.y, warpZ(TRAY.x, TRAY.y));
    sheet.add(tray.group);
    const N = SHARED.overflow.typed, SLOTS = SHARED.overflow.slots, HIJ = SHARED.overflow.hijack;
    const main = new Sorts(N, atlas, { seed: 2 });
    sheet.add(main.group);
    // the attacker's 8 weird letters are cast in blued steel (machine blue = the attacker, the AI)
    for (let i = N - HIJ; i < N; i++) main.tint(i, BLUED[0], BLUED[1], BLUED[2]);

    // landing times: the first four on the first four words, then a flood that fills the case by "two-fifty-six"
    const land: number[] = [T.hacker, T.types, T.types + 0.3, T.name];
    const t0 = T.twoEighty - 0.05, t1 = T.twoFiftySix;
    const rest = SLOTS - land.length;
    // gaps that shrink fast to a steady stream (the rows race down the case)
    const gaps: number[] = [];
    for (let k = 0; k < rest; k++) gaps.push(0.006 + 0.12 * Math.pow(0.82, k));
    const sum = gaps.reduce((a, b) => a + b, 0);
    let acc = t0;
    for (let k = 0; k < rest; k++) {
      land.push(acc);
      acc += (gaps[k] * (t1 - t0)) / sum;
    }
    // the spill: sort 257 teeters on the rim through "-six"; the rest follow on "Twenty-four"; the last 8 on "eight"
    const P = TYPE.pitch;
    const rimY = TRAY.y + tray.y0 + TYPE.rim / 2;
    const rowAy = TRAY.y + tray.y0 - ROW_A_DROP, rowBy = TRAY.y + tray.y0 - ROW_B_DROP;
    const colX = (c: number) => TRAY.x - tray.gridW / 2 + (c + 0.5) * P;
    const spill: St['spill'] = [];
    const SP = N - SLOTS;
    for (let k = 0; k < SP; k++) {
      const col = k < SP - HIJ ? k : k - (SP - HIJ);
      const toY = k < SP - HIJ ? rowAy : rowBy;
      let rim: number, s0: number;
      if (k === 0) {
        rim = T.twoFiftySix + 0.16;
        s0 = T.l2 + 0.02;
      } else if (k < SP - HIJ) {
        rim = T.l2 + 0.05 + (k - 1) * 0.052;
        s0 = rim + 0.06;
      } else {
        rim = T.eight - 0.16 + (k - (SP - HIJ)) * 0.042;
        s0 = rim + 0.05;
      }
      const dur = 0.3;
      spill.push({
        rim,
        t0: s0,
        t1: s0 + dur,
        from: new THREE.Vector3(colX(col), rimY + RIM_SPOT, tray.group.position.z + tray.topZ + 0.06),
        to: restOnPaper(colX(col) + (h2s(k, 1) - 0.5) * 0.04, toY),
      });
    }

    // the squares past the rim, drawn on the page, and their labels
    const pre = -20;
    page.ink(squareRow(16, TRAY.x - tray.gridW / 2, rowAy, P * 0.86, P), { t0: pre, t1: pre + 1, color: 'pencil', weight: 0.03 });
    page.ink(squareRow(HIJ, TRAY.x - tray.gridW / 2, rowBy, P * 0.86, P), { t0: pre, t1: pre + 1, weight: 0.035 });
    page.ink(rectStroke(TRAY.x - tray.gridW / 2 - 0.06, rowBy - P * 0.55, TRAY.x - tray.gridW / 2 + HIJ * P + 0.06, rowBy + P * 0.55), { t0: pre, t1: pre + 1, weight: 0.07 });
    // the spill row's label: right of the NEXT box, where the row of sorts in front of it can't stand over its words (it
    // ran under the row, and only "…VER TOUCH" showed past NEXT's sorts; sweep 8), in rows that fit the room up to the tray's edge
    SPILL_LABEL.rows(V3.spillRow, tray.gridW - HIJ * P - SPILL_LABEL.dx).forEach((row, i) => page.ink(row, { x: TRAY.x - tray.gridW / 2 + HIJ * P + SPILL_LABEL.dx, y: rowBy + SPILL_LABEL.dy - i * SPILL_LABEL.pitch, size: SPILL_LABEL.size, t0: pre, t1: pre + 1, color: 'pencil', weight: 0.03 }));
    page.ink(V3.next, { x: TRAY.x - tray.gridW / 2 + 0.05, y: rowBy - P * 0.55 - 0.42, size: 0.27, t0: pre, t1: pre + 1, weight: 0.04 });
    page.skip(4); // cut marks' slots (the spill's brace and count, the tray's dimension): the marks after them keep their layering and jitter

    // the hijacked NEXT box floods blue
    const washTex = mkTexture(washCanvas(512, 72, 4));
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(HIJ * P + 0.7, P * 1.7), new THREE.MeshBasicMaterial({ map: washTex, transparent: true, opacity: 0, depthWrite: false, color: new THREE.Color(1.2, 1.2, 1.2) }));
    wash.position.set(TRAY.x - tray.gridW / 2 + (HIJ * P) / 2, rowBy, warpZ(TRAY.x - 10, rowBy) + 0.008);
    wash.renderOrder = 2;
    sheet.add(wash);

    const stamps: Stamp[] = [];
    stamps.push(page.stamp(V3.hijacked, { ...HIJACK_STAMP, t: T.hijack, seed: 21, until: T.l3 - 0.06, ...(HIJACK_TOOL ? { tool: true, hover: FOUND_HOVER } : {}) }));
    const crashT = [T.never, T.stumble, T.on, T.it, T.blind];
    CRASH_STAMPS.forEach((c, i) => stamps.push(page.stamp(V3.crash, { x: c.x, y: c.y, w: 3.6, h: 1.25, rot: c.rot, t: crashT[i], seed: 31 + i })));
    // (the stamp pad's deep blue: the AI's light blue read 2:1 on the paper)
    stamps.push(page.stamp(V3.found, { ...FOUND_STAMP, t: T.find, tool: true, color: 'blue', seed: 41, hover: FOUND_HOVER }));

    // ------------------------------------------------ the odometer (on the desk, left of the pad)
    const odo = new Odometer({ plaque: [V3.odometer.head, `${V3.odometer.one} ${SHARED.overflow.odds}`, `(${V3.odometer.plain})`], strip: [V3.odometer.guess, V3.odometer.maker], id: 'try/v3/odo' });
    odo.group.position.set(ODO_AT.x, ODO_AT.y, -PAGE.padT);
    sheet.add(odo.group);
    // the searcher locks the wheels left to right through "Then it's the first thing it'll find"
    const lockT = Array.from({ length: ODO.n }, (_, i) => T.then + SEARCH_LOCK_LEAD + (i * (T.find - 0.08 - (T.then + SEARCH_LOCK_LEAD))) / (ODO.n - 1));

    // ------------------------------------------------ the rule trays (AFTER side) and the AI's sorts
    const rules = RULES.map((r, i) => {
      const tr = new TypeTray(8, 8, { card: cardCanvas(V3.ruleHead(i), SHARED.rules[i], `try/v3/rule${i}`, { w: 5.3, h: RULE_RAIL * 0.7 }), cardW: 0.92, rail: RULE_RAIL, seed: 10 + i });
      tr.group.position.set(r.x, r.y, warpZ(r.x, r.y));
      sheet.add(tr.group);
      return tr;
    });
    const RS = 64 + 8;
    const ruleSorts = new Sorts(4 * RS, atlas, { seed: 5 });
    sheet.add(ruleSorts.group);
    for (let i = 0; i < 4 * RS; i++) {
      const k = 0.85 + 0.3 * h2s(i, 11);
      ruleSorts.tint(i, BLUED[0] * k, BLUED[1] * k, BLUED[2] * k);
    }
    // each rule tray's own blue light while the AI floods it
    const ruleLights = RULES.map((r) => {
      const l = new THREE.PointLight(0x3d7bff, 0, 7, 2);
      l.position.set(r.x, r.y - 1.0, 2.6);
      sheet.add(l);
      return l;
    });
    // tray 1 on "smarter", tray 3 on "humans", trays 2 and 4 on "crack"
    const ruleFill = [
      { t0: T.l6 + 0.02, dur: 0.34, spill: T.smarter6 + 0.05 },
      { t0: T.crack - 0.4, dur: 0.34, spill: T.crack },
      { t0: T.wait + 0.02, dur: 0.34, spill: T.humans + 0.06 },
      { t0: T.crack - 0.36, dur: 0.34, spill: T.crack + 0.04 },
    ];
    const ruleSpillTo = rules.map((tr, j) =>
      Array.from({ length: 8 }, (_, k) => {
        const W = tr.gridW * 1.05, front = RULES[j].y + tr.y0;
        const jx = h2s(j * 9 + k, 2) - 0.5, jy = h2s(j * 9 + k, 3);
        let x: number, y: number;
        if (j < 2) {
          const col = k >> 1, row = k & 1, S = RULE_SPILL;
          x = RULES[j].x + ((col + 0.25 + 0.5 * row) / 4 - 0.5) * W + jx * 2 * S.jx;
          y = front - S.top - row * S.gap - jy * S.jy;
        } else {
          const S = RULE_SPILL.oneRow;
          x = RULES[j].x + ((k + 0.5) / 8 - 0.5) * W + jx * 2 * S.jx;
          y = front - S.top - jy * S.jy;
        }
        return restOnPaper(x, y);
      }),
    );

    // ------------------------------------------------ the AI: the searcher's light, the glow over the rules
    const orb = new THREE.Group();
    for (let k = 0; k < 4 + TRAIL; k++) {
      const sp = glowSprite(k < 4 ? [1.8, 0.9, 0.35, 0.12][k] : 0.9);
      orb.add(sp);
    }
    sheet.add(orb);
    const orbLight = new THREE.PointLight(0x3d7bff, 0, 22, 2);
    sheet.add(orbLight);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: hazeTexture(), color: new THREE.Color(0.1, 0.28, 1.45), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    pool.renderOrder = 3;
    sheet.add(pool);
    const aiGlow = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const sp = glowSprite(0.32 * (1 - k * 0.15));
      sp.scale.setScalar(12 + k * 5);
      sp.position.set((k % 2 ? 1 : -1) * k * 0.6, (k % 3) * 0.5, k * 0.8);
      aiGlow.add(sp);
    }
    aiGlow.position.copy(AI_GLOW);
    sheet.add(aiGlow);
    const aiLight = RULES_LIGHT.on ? new THREE.PointLight(0x3d7bff, 0, RULES_LIGHT.ai.range, RULES_LIGHT.ai.decay) : new THREE.PointLight(0x3d7bff, 0, 0, 1.6);
    aiLight.position.copy(AI_GLOW);
    sheet.add(aiLight);

    // ------------------------------------------------ the slips
    const port = ctx.cin.portrait;
    page.paper(insetSlip(V3.slip1, 'try/v3/slip1'), port ? { ...SLIP1_P, t: T.letters, until: T.l3 - 0.06, tape: 'corners', curl: 0.02, drop: 0.3 } : { ...SLIP1, t: T.letters, until: T.l5 - 0.1, tape: 'corners', curl: 0.02, drop: 0.3 });
    // gone with S4's last shot: S5's wide opens with the read-along where it lay (sweep 9, defect 40: the read-along lay
    // over its words for half a second, and in 9:16 the frame's edge cut it; it has been read by then)
    page.paper(insetSlip(V3.slip4, 'try/v3/slip4'), { ...(port ? SLIP4 : SLIP4_L), t: T.l4 + 0.05, until: T.l5 - SLIP4_GONE, tape: 'corners', curl: 0.02, drop: 0.3 });
    // (it drops from low: the S6c lens is close above it, and from 10 cm it swept past the lens as a smear)
    page.paper(insetSlip(V3.slip6, 'try/v3/slip6', SLIP6.inset), { ...SLIP6, t: T.looking + SLIP6_AFTER, tape: 'corners', curl: 0.02, drop: 0.3, height: SLIP6_DROP_H });

    // ------------------------------------------------ 2026: the clipping, the sealed box, the skip, the escape
    page.paper(clipping2026Draw(V3.clip), { ...CLIP, t: T.twentySix, tape: 'corners', stock: 'newsprint', px: 90, curl: 0.12, drop: 0.32 });
    const box = page.ink(boxWithSkip(BOX.x0, BOX.y0, BOX.x1, BOX.y1, BOX.skipY, BOX_SKIP), { t0: T.ais, t1: T.test + 0.3, weight: 0.05 });
    page.penFollow(box, { lead: 0.25, tail: 0.1 });
    // "sealed up tight": the wall thickens: the outer line, the tunnel through it and the bolts, then the section hatch
    const wall = sealedWall(BOX, BOX.skipY, BOX_SKIP, BOX_WALL.w, BOX_WALL.pitch);
    page.ink(wall.outline, { t0: T.sealed - 0.05, t1: T.tight, weight: BOX_WALL.weight });
    page.ink(wall.hatch, { t0: T.tight - 0.1, t1: T.tight + 0.45, weight: BOX_WALL.hatchWeight, liftCost: 0 });
    page.skip(2); // cut marks' slots (the box's label, the note at the skip and its arrow; two now the wall's)
    // the AIs: a blue point in the box from "AIs"; it feels along the walls from "sealed" and finds the skip on
    // "hole"; on "hacked" it goes out through it and a blue line runs to the red line
    const start: [number, number] = [(BOX.x0 + BOX.x1) / 2, (BOX.y0 + BOX.y1) / 2 - 0.2];
    const skip: [number, number] = [BOX.x1, BOX.skipY];
    const inside = searchPath(start, skip, BOX);
    const out = exitPath(skip, ESCAPE_END);
    page.ink([out], { t0: T.hacked, t1: T.outside + 0.45, weight: 0.045, color: FT.machine, liftCost: 0 });
    const trail = lightTrail(out, 0.3);
    trail.mesh.position.z = 0.02;
    sheet.add(trail.mesh);
    const dot = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), glowMaterial(2.6));
    dot.renderOrder = 8;
    sheet.add(dot);

    // ------------------------------------------------ the raking key (real shadows across the type)
    const rake = new THREE.SpotLight(RAKE.color, 0, 0, 0.62, 0.55, 2);
    rake.position.set(RAKE.pos[0], RAKE.pos[1], RAKE.pos[2]);
    rake.target.position.set(RAKE.aim[0], RAKE.aim[1], RAKE.aim[2]);
    rake.castShadow = true;
    rake.shadow.mapSize.set(2048, 2048);
    rake.shadow.camera.near = 5;
    rake.shadow.camera.far = 120;
    rake.shadow.bias = -0.0002;
    rake.shadow.normalBias = 0.02;
    rake.shadow.radius = 3;
    sheet.add(rake, rake.target);
    const odoFill = new THREE.SpotLight(ODO_FILL.color, ODO_FILL.intensity, 0, 0.35, 0.8, 2);
    odoFill.position.set(ODO_FILL.pos[0], ODO_FILL.pos[1], ODO_FILL.pos[2]);
    odoFill.target.position.set(ODO_AT.x, ODO_AT.y, 1);
    sheet.add(odoFill, odoFill.target);
    // the hijacked NEXT box's own blue light (it lights the sorts standing in it)
    const nextLight = new THREE.PointLight(0x3d7bff, 0, 5, 2);
    nextLight.position.set(TRAY.x - tray.gridW / 2 + (HIJ * P) / 2, rowBy - 0.9, 1.4);
    sheet.add(nextLight);
    // the page and the desk take the shadows
    page.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.receiveShadow = true;
    });
    for (const g of [odo.group]) g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o.castShadow = true), (o.receiveShadow = true)) : 0));

    ST.set(ctx, { T, page, gap, atlas, tray, main, land, spill, odo, rules, ruleSorts, ruleLights, ruleFill, ruleSpillTo, wash, nextLight, stamps, orb, orbLight, pool, aiGlow, aiLight, dot, inside, out, trail, rake, dim, crashT, weird, payload, fill, lockT });
  },

  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { cin } = ctx;
    const { page } = s;
    const t = sub.t;
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.renderer.shadowMap.enabled = true;
    cin.scene.background = new THREE.Color(0x020203);
    page.update(t);
    s.gap.update(t);
    s.rake.intensity = (RAKE.intensity * page.lamp(t) * s.dim(t)) / LAMP_DIM;

    poseMain(s, t);
    poseOdometer(s, t);
    poseRules(s, t);
    poseAI(s, t);

    // ------------------------------------------------ camera (cut on words; each sub-shot drifts slowly within itself;
    // the polish pass, 2026-10-23: no handheld shake and no kick push)
    const cam = cameraAt(s, cin, sub.frameT, t);
    const v = cam.v;
    const pos = page.sheet.localToWorld(v.pos.clone());
    const tgt = page.sheet.localToWorld(v.target.clone());
    // (a shot may focus on its own point, page-local, instead of the frame's centre)
    const focus = cam.fp ? pos.distanceTo(page.sheet.localToWorld(cam.fp.clone())) : undefined;
    cin.shot(pos, tgt, { fov: v.fov, aperture: cam.ap, focus });
    deskGrade(cin.grade, 1);
    cin.grade.contrast = 1.16;
  },

  // the falling, tumbling and spilling sorts (and the rule trays dropping in) render with more samples and a shorter
  // shutter, so they blur smoothly instead of showing as stepped copies
  samples: (ctx, t) => (s6aFocusAt(ctx, t) ? S6A_FOCUS.samples : busyAt(ctx, t) ? BUSY.samples : 8),
  shutter: (ctx, t) => (busyAt(ctx, t) ? BUSY.shutter : 0.5),
  lyrics: (ctx) => {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    const dark = st ? darkAt(st.T, ctx.clock.t, P) : false;
    // 9:16 S8 close shots: the page ends under the box, so the line sits higher, on the paper
    const high = !!st && P && shotAt(st.T, ctx.clock.t).s === 'S8' && ctx.clock.t < st.T.outsideEnd + 0.15;
    return { ...(dark ? VERSE_DARK : VERSE), place: high ? S8_LYRIC_P : 'low', scale: P ? 1.3 : 1.15 };
  },
};
export default section;

/**
 * The camera at frame time ft (sub-shot chosen from ft so a cut never straddles a frame), moving within its
 * sub-shot on the sub-frame time t. Every framing is a page-cm region above the lyric band (frame()).
 */
function cameraAt(s: St, cin: Cinema, ft: number, t: number): { v: View; ap: number; fp?: THREE.Vector3 } {
  const { T, tray } = s;
  const L = 0.3;
  const P = cin.portrait;
  const sh = shotAt(T, ft).s;
  const drift = (a: View, b: View, t0: number, t1: number) => mix(a, b, minJerk(seg(t, t0, t1)));
  const corner = (k = 0) => frame(cin, [TRAY.x - tray.gridW / 2 + 1.2, TRAY.y + tray.y0 + 0.2, 0.7], 6.4 - k, 3.4 - k * 0.5, [0.3, -0.8, 0.5], { fovL: 30, fovP: 40, low: L });
  const odoWhole = (k = 0) =>
    P
      ? // 9:16: from the front-left, so the lit notebook page fills the frame behind the instrument
        SEARCH_ROOM_P.on
        ? frame(cin, [ODO_AT.x - 0.5 + 0.3 * k, ODO_FACE_Y + 0.4, ODO_MID_Z - 0.3], SEARCH_ROOM_P.odo.w - 0.6 * k, 9, [ODO_P_SIDE + 0.04 * k, -1, SEARCH_ROOM_P.odo.dirZ], { fovP: 44, low: SEARCH_ROOM_P.odo.low })
        : frame(cin, [ODO_AT.x - 0.5 + 0.3 * k, ODO_FACE_Y + 0.4, ODO_MID_Z - 0.3], 16.6 - 0.6 * k, 9, [ODO_P_SIDE + 0.04 * k, -1, 0.55], { fovP: 44, low: 0.06 })
      : frame(cin, [ODO_AT.x + 0.4 * k, ODO_FACE_Y, ODO_MID_Z - 0.2 * k], 19.5 - 1.6 * k, 7.2 - 0.6 * k, [0.05 - 0.04 * k, -1, 0.4 - 0.05 * k], { fovL: 30, low: L });
  if (sh === 'S1') {
    if (ft < T.twoEighty - 0.04) {
      // the card and the first slots (the TRIES counter behind them): LOGIN SCREEN · NAME (256 LETTERS)
      const a = P
        ? frame(cin, [TRAY.x - 2.4, TRAY.y + tray.gridH / 2 + 0.2, 0.8], 11.4, 4.2, [0.06, -0.72, 0.69], { fovP: 44, low: L })
        : frame(cin, [TRAY.x - 1.6, TRAY.y + tray.gridH / 2 + 0.35, 0.8], 9.2, 3.7, [0.06, -0.72, 0.69], { fovL: 30, low: L });
      const b = P
        ? frame(cin, [TRAY.x - 2.6, TRAY.y + tray.gridH / 2 + 0.1, 0.8], 10.6, 3.9, [0.08, -0.72, 0.69], { fovP: 44, low: L })
        : frame(cin, [TRAY.x - 1.9, TRAY.y + tray.gridH / 2 + 0.25, 0.8], 8.4, 3.4, [0.08, -0.72, 0.69], { fovL: 30, low: L });
      return { v: drift(a, b, T.start, T.twoEighty), ap: 0.11 };
    }
    if (ft < T.twoFiftySix - 0.04) {
      // cut wide: the whole case filling, row after row; the slip lands right of the line
      const a = frame(cin, [TRAY.x + 2.4, TRAY.y - 2.0, 0.4], 20.5, 15.8, [0.05, -0.62, 0.8], { fovL: 32, fovP: 46, low: L });
      const b = frame(cin, [TRAY.x + 2.2, TRAY.y - 2.2, 0.4], 19.2, 15.0, [0.05, -0.6, 0.8], { fovL: 32, fovP: 46, low: L });
      return { v: drift(a, b, T.twoEighty, T.twoFiftySix), ap: 0.06 };
    }
    // cut: the front-left corner, where the 257th sort lands on the rim and teeters
    return { v: drift(corner(0), corner(0.5), T.twoFiftySix, T.l2 + 0.6), ap: 0.09 };
  }
  if (sh === 'S2') {
    if (ft < T.spill - 0.04) return { v: drift(corner(0), corner(0.5), T.twoFiftySix, T.l2 + 0.6), ap: 0.09 };
    if (ft < T.eight - 0.04) {
      // cut: low along the front rim; the spill tumbles toward us into the squares
      const a = frame(cin, [TRAY.x + 0.2, TRAY.y + tray.y0 - 0.9, 0.5], 13, 6.5, [0.32, -0.8, 0.42], { fovL: 32, fovP: 46, low: L });
      const b = frame(cin, [TRAY.x - 0.4, TRAY.y + tray.y0 - 1.1, 0.5], 12, 6.0, [0.3, -0.8, 0.44], { fovL: 32, fovP: 46, low: L });
      return { v: drift(a, b, T.spill, T.eight), ap: 0.08 };
    }
    // cut: over NEXT for "eight" and "hijack" (the stamp in frame)
    const a = frame(cin, [TRAY.x - 0.9, TRAY.y + tray.y0 - 2.2, 0.4], 13.4, 5.8, [0.08, -0.52, 0.85], { fovL: 32, fovP: 46, low: L });
    const b = frame(cin, [TRAY.x - 1.1, TRAY.y + tray.y0 - 2.3, 0.4], 12.4, 5.4, [0.08, -0.5, 0.86], { fovL: 32, fovP: 46, low: L });
    return { v: drift(a, b, T.eight, T.l3), ap: 0.08 };
  }
  if (sh === 'S3') {
    // the whole odometer, its plaque reading the odds as they're sung; then the page beside it, where each guess crashes
    if (ft < T.never - 0.14) return { v: drift(odoWhole(0), odoWhole(1), T.l3, T.never), ap: 0.07 };
    if (P && S3_CRASH_P.on) {
      const C = S3_CRASH_P;
      const a = frame(cin, C.a.c, C.a.w, C.a.h, C.dir, { fovP: C.fov, low: L });
      const b = frame(cin, C.b.c, C.b.w, C.b.h, C.dir, { fovP: C.fov, low: L });
      return { v: drift(a, b, T.never - 0.14, T.l4), ap: 0.07 };
    }
    const a = frame(cin, [-17.5, -7.8, 0.8], 24, 10, [0.25, -0.82, 0.62], { fovL: 32, fovP: 50, low: L });
    const b = frame(cin, [-16.5, -7.9, 0.8], 22, 9.2, [0.22, -0.82, 0.64], { fovL: 32, fovP: 50, low: L });
    return { v: drift(a, b, T.never - 0.14, T.l4), ap: 0.07 };
  }
  if (sh === 'S4') {
    if (ft < s4aCut(T, P)) {
      // from behind our login screen, across the line: the light rises on the far side (the slip lands)
      // (16:9, SEARCH_CUT_L: it holds while the light crosses the line and leaves the frame's left)
      // (from low on the page, so the line runs up the frame and the slips' type reads level; sweep 8: 16:9 looked across
      // from behind the tray, both slips running diagonally up the frame and the read-along over the CRASH stamps)
      const a = P ? frame(cin, [6.0, -11.0, 1.2], 16, 12, [-0.3, -0.8, 0.52], { fovP: 48, low: L }) : frame(cin, [S4A_L.cx, S4A_L.cy, 1.4], S4A_L.w, S4A_L.h, S4A_L.dir, { fovL: 32, low: L });
      const b = P ? frame(cin, [6.0, -10.8, 1.3], 15.4, 11.4, [-0.28, -0.8, 0.53], { fovP: 48, low: L }) : frame(cin, [S4A_L.cx, S4A_L.cy + 0.2, 1.5], S4A_L.w - 1.4, S4A_L.h - 0.7, S4A_L.dir, { fovL: 32, low: L });
      return { v: drift(a, b, T.l4, !P && SEARCH_CUT_L.on ? s4aCut(T, P) : T.searching), ap: 0.07 };
    }
    // (16:9, SEARCH_CUT_L: straight to the whole odometer, the light coming in from its right; one move from the cut)
    if (!P && SEARCH_CUT_L.on && ft < T.find - 0.04) return { v: drift(odoWhole(0.2), odoWhole(1), s4aCut(T, P), T.find), ap: 0.07 };
    // (9:16, SEARCH_ROOM_P: one cut, to the whole odometer with the lit page behind it: the light comes to it across
    // the page and the wheels lock under it. The 13-frame shot from behind the odometer cut its plate to "616")
    if (P && SEARCH_ROOM_P.on && ft < T.find - 0.04) return { v: drift(odoWhole(0), odoWhole(1), T.searching, T.find), ap: 0.07 };
    if (ft < T.then - 0.04) {
      // cut wide and high: it goes straight across the line, over the page, to the odometer
      // (9:16: from behind the odometer, low along its path: the light comes at it from beyond the line)
      if (P) return { v: frame(cin, [-10, -7.6, 1.4], 14, 12, [-0.82, -0.42, 0.4], { fovP: 50, low: L }), ap: 0.05 };
      return { v: frame(cin, [-12.5, -6.5, 0.5], 46, 15, [0.0, -0.55, 0.84], { fovL: 34, low: L }), ap: 0.05 };
    }
    // cut: the whole odometer; the wheels lock left to right under the light
    if (ft < T.find - 0.04) return { v: drift(odoWhole(0.2), odoWhole(1), T.then, T.find), ap: 0.07 };
    // FOUND: the locked number, NEXT blue again, the stamp
    // (its right edge past the stamp: FOUND · FIRST TRY ran off the frame)
    const a = frame(cin, [S4D.cx, -7.0, 0.8], S4D.w, 9.5, [0.16, -0.84, 0.6], { fovL: 32, fovP: 50, low: L });
    const b = frame(cin, [S4D.cx + 0.4, -7.0, 0.8], S4D.w - 1.4, 9, [0.14, -0.84, 0.62], { fovL: 32, fovP: 50, low: L });
    return { v: drift(a, b, T.find - 0.04, T.l5), ap: 0.07 };
  }
  if (sh === 'S5') {
    // across the line: from the hijacked login screen to the right half, the four rule trays landing
    const a = frame(cin, [-2.5, 0.5, 0.5], 22, 16, [0.05, -0.7, 0.72], { fovL: 32, fovP: 50, low: L });
    // (16:9 ends low up the page on the four trays, `S5B_L`, so they stand as the subject; 9:16 keeps its framing)
    const b = P ? frame(cin, [7.2, 0.4, 0.5], 15.5, 19, [0.0, -0.62, 0.8], { fovP: 50, low: L }) : frame(cin, [S5B_L.x, S5B_L.y, 0.5], 15, S5B_L.h, S5B_L.dir, { fovL: 32, low: L });
    return { v: drift(a, b, T.l5 - 0.06, T.login), ap: 0.07 };
  }
  if (sh === 'S6') {
    const close = (r: { x: number; y: number }, k: number, dy = 0) => frame(cin, [r.x - (P ? 0 : 0.2), r.y + 0.3 + dy, 0.6], 9.4 - k, 10 - k, [P ? 0 : 0.1, -0.7, 0.72], { fovL: 32, fovP: 48, low: L });
    // S6a looks a little lower on the page, so the lyric lies over tray 3's empty slots, not its card
    if (ft < T.wait - 0.04) {
      const v = drift(close(RULES[0], 0, S6A_DY), close(RULES[0], 0.6, S6A_DY), T.l6, T.wait);
      return P ? { v, ap: 0.09 } : { v, ap: S6A_FOCUS.ap, fp: new THREE.Vector3(RULES[0].x, RULES[0].y, 0.6) };
    }
    if (ft < T.looking - 0.04) return { v: drift(close(RULES[2], 0), close(RULES[2], 0.6), T.wait, T.looking), ap: 0.09 };
    // (16:9: the slip is inside the framed region and the band is deeper, for the two-line lyric and the next line's preview)
    const a = P ? frame(cin, [7.0, S6C_YP, 0.5], 15.6, S6C_HP, [0.0, -0.6, 0.8], { fovP: 50, low: S6C_LOW }) : frame(cin, [7.2, S6C_Y, 0.5], 15.8, S6C_H, [0.0, -0.74, 0.67], { fovL: 32, low: S6C_LOW });
    const b = P ? frame(cin, [7.0, S6C_YP - 0.1, 0.5], 15.2, S6C_HP - 0.6, [0.0, -0.6, 0.8], { fovP: 50, low: S6C_LOW }) : frame(cin, [7.2, S6C_Y - 0.1, 0.5], 15, S6C_H - 0.6, [0.0, -0.74, 0.67], { fovL: 32, low: S6C_LOW });
    return { v: drift(a, b, T.looking, T.l7), ap: 0.07 };
  }
  if (sh === 'S7') {
    // back left: the clipping slaps down; the pen draws the sealed box beside it
    if (P) {
      const pa = frame(cin, [S7_P.a.x, S7_P.a.y, 0.3], S7_P.a.w, S7_P.h, [0.08, -0.65, 0.76], { fovP: 50, low: L });
      const pb = frame(cin, [S7_P.b.x, S7_P.b.y, 0.3], S7_P.b.w, S7_P.h, [0.04, -0.6, 0.8], { fovP: 50, low: L });
      return { v: drift(pa, pb, T.l7, T.l8), ap: 0.08 };
    }
    const a = frame(cin, [-7.8, -12.6, 0.3], 15.5, 11, [0.08, -0.65, 0.76], { fovL: 32, fovP: 50, low: L });
    const b = frame(cin, [-6.6, -12.6, 0.3], 13.6, 9.7, [0.04, -0.6, 0.8], { fovL: 32, fovP: 50, low: L });
    return { v: drift(a, b, T.l7, T.l8), ap: 0.08 };
  }
  if (ft < T.hacked - 0.04) {
    // cut close: the right side of the box, the skip in the pen line, the point of light at it, the note
    // (16:9 frames the whole box, `S8A_DX`/`S8A_DY`/`S8A_W`/`S8A_H`, its hatched bottom wall above the lyric band)
    const k = (q: number) => frame(cin, [BOX.x1 + (P ? 0.95 : S8A_DX), BOX.skipY - 0.35 + (P ? 0 : S8A_DY), 0.1], (P ? 6.6 : S8A_W) - q, (P ? 3.3 : S8A_H) - q * 0.4, [0.14, -0.6, 0.79], { fovL: 30, fovP: 40, low: P ? S8_LOW_P : L });
    return { v: drift(k(0), k(0.6), T.l8, T.hacked), ap: 0.1 };
  }
  if (ft < T.outsideEnd + 0.15) {
    // cut: out through the skip, the blue line running to the red line
    // (16:9: a close on the escape, `S8B_L`; 9:16 keeps its framing)
    const a = P ? frame(cin, [-2.4, -12.5, 0.2], 9.2, 5.4, [0.06, -0.6, 0.8], { fovP: 44, low: S8_LOW_P }) : frame(cin, [S8B_L.x, S8B_L.y, 0.2], 1, S8B_L.h, [0.06, -0.6, 0.8], { fovL: 30, low: L });
    const b = P ? frame(cin, [-2.2, -12.4, 0.2], 8.4, 5.0, [0.05, -0.6, 0.8], { fovP: 44, low: S8_LOW_P }) : frame(cin, [S8B_L.x, S8B_L.y, 0.2], 1, S8B_L.h1, [0.05, -0.6, 0.8], { fovL: 30, low: L });
    return { v: drift(a, b, T.hacked, T.outsideEnd), ap: 0.1 };
  }
  // cut wide for the tail: everything on the page, the line down the middle; a slow pull back
  // (9:16: steeper, the line up the middle of the frame, the BEFORE half's story left of it and the rules right)
  if (P) {
    const pa = frame(cin, [-0.8, -2.6, 0.5], 24, 30, [0.02, -0.5, 0.87], { fovP: 52, low: 0.12 });
    const pb = frame(cin, [-1.0, -2.4, 0.5], 26.5, 33, [0.02, -0.5, 0.87], { fovP: 52, low: 0.12 });
    return { v: drift(pa, pb, T.outsideEnd + 0.15, T.end), ap: 0.05 };
  }
  // (no lyric is sung here, so the page takes the whole frame: the line near the middle, the odometer at the left edge)
  const a = frame(cin, [-2.5, -3.0, 0.5], 36, 26, [0.04, -0.55, 0.84], { fovL: 34, low: 0.1 });
  const b = frame(cin, [-2.8, -2.8, 0.5], 40, 28.5, [0.04, -0.55, 0.84], { fovL: 34, low: 0.1 });
  return { v: drift(a, b, T.outsideEnd + 0.15, T.end), ap: 0.05 };
}

/** the shots whose lyric band lies on the dark desk (the odometer, the wide crossing, the clipping; in 9:16 all of S4) take light lyrics; the page shots take ink */
function darkAt(T: V3Times, ft: number, portrait = false) {
  const sh = shotAt(T, ft).s;
  if (sh === 'S3' || sh === 'S7') return true; // (S7: the clipping sits at the page's foot, so its line lies on the desk)
  if (sh === 'S4') return portrait || ft >= s4aCut(T, portrait);
  return false;
}

/**
 * A line of the AI's light along a polyline on the page (page cm): a flat additive ribbon revealed from its start
 * as u.value goes 0 → 1, a hot core with a soft edge.
 */
function lightTrail(pts: [number, number][], width: number) {
  const L: number[] = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = L[L.length - 1];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const n = Math.hypot(nx, ny) || 1;
    nx /= n;
    ny /= n;
    for (const sd of [-1, 1]) {
      pos.push(p[0] + nx * sd * width / 2, p[1] + ny * sd * width / 2, warpZ(p[0], p[1]));
      uv.push(L[i] / tot, sd < 0 ? 0 : 1);
    }
    if (i > 0) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const u = { value: 0 };
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 1.6, 5.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uReveal = u;
    sh.vertexShader = 'varying vec2 vTrailUv;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvTrailUv = uv;');
    sh.fragmentShader = 'uniform float uReveal;\nvarying vec2 vTrailUv;\n' + sh.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      if (vTrailUv.x > uReveal) discard;
      float e = 1.0 - abs(vTrailUv.y * 2.0 - 1.0);
      float head = smoothstep(uReveal - 0.08, uReveal, vTrailUv.x);
      diffuseColor.a *= pow(e, 1.6) * (0.55 + 1.2 * head);`,
    );
  };
  m.customProgramCacheKey = () => 'v3-light-trail';
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 7;
  mesh.frustumCulled = false;
  return { mesh, u };
}

// ---------------------------------------------------------------- posing
function h2s(a: number, b: number) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** the hacker's 280 sorts: dropped into the case, the 257th teetering, 24 tumbling over the rim, NEXT re-rolled */
function poseMain(s: St, t: number) {
  const { T, tray, main, land, spill, payload, fill, weird, crashT } = s;
  const SLOTS = SHARED.overflow.slots;
  const HIJ = SHARED.overflow.hijack;
  const N = SHARED.overflow.typed;
  for (let i = 0; i < SLOTS; i++) {
    const rest = tray.slot(i, _v).add(tray.group.position).clone();
    const p = dropPose(t, land[i], rest, i < 4 ? { seed: i, h: 4.5, fall: 0.2 } : { seed: i, h: 2.8, fall: 0.13, tilt: FLOOD_DROP.tilt, spin: FLOOD_DROP.spin, wob: FLOOD_DROP.wob });
    if (!p) main.hide(i);
    else main.set(i, p.pos, p.q, fill, 0);
  }
  for (let k = 0; k < spill.length; k++) {
    const i = SLOTS + k;
    const sp = spill[k];
    const isNext = k >= spill.length - HIJ;
    let glyph = i >= N - HIJ ? payload[i - (N - HIJ)] : fill;
    let ink = isNext ? 1 : 0;
    // onto the rim (it drops there first), then over
    let pose: { pos: THREE.Vector3; q: THREE.Quaternion } | null;
    if (t < sp.t0) {
      pose = dropPose(t, sp.rim, sp.from, { seed: i, h: 2.6, fall: 0.13, tilt: FLOOD_DROP.tilt, spin: FLOOD_DROP.spin, wob: FLOOD_DROP.wob });
      if (pose && k === 0 && t > sp.rim + 0.15) {
        // the 257th teeters: rocking on the rim's edge, over the drop
        // it rocks over the drop on every other beat, nowhere to go
        const a = t - sp.rim - 0.15;
        _e.set(-0.2 - TEETER * Math.sin((a * Math.PI * 2) / TEETER_PERIOD) * Math.min(1, a * 4), 0, 0.04);
        pose.q = new THREE.Quaternion().setFromEuler(_e);
        pose.pos.y -= TEETER_OVER;
        pose.pos.z += 0.06 * Math.abs(Math.sin((a * Math.PI * 2) / TEETER_PERIOD));
      }
    } else pose = tumblePose(t, sp.t0, sp.t1, sp.from, sp.to, { seed: i, arc: 0.9, sway: FLOOD_DROP.spillSway });
    if (!pose) {
      main.hide(i);
      continue;
    }
    // S3: the random tester re-rolls the 8 in NEXT (each guess a flip to random letters, in black: CRASH); S4: the
    // smarter searcher sets them to the one that works (blue again)
    if (isNext && t > T.l3 - 0.06) {
      const j = k - (spill.length - HIJ);
      const rollStart = T.l3 + 0.1;
      if (t < s.lockT[s.lockT.length - 1] + 0.08) {
        // which guess is showing
        const guesses = [rollStart, ...crashT];
        let g = 0;
        for (let q = 0; q < guesses.length; q++) if (t >= guesses[q] - 0.1) g = q;
        const flip = guesses.map((gt) => seg(t, gt - 0.1, gt)).reduce((m, u) => (u > 0 && u < 1 ? u : m), 0);
        glyph = weird[Math.floor(h2s(j * 7 + g * 13, 5) * weird.length)];
        ink = 0;
        if (flip > 0) flipAboutMiddle(pose, flip * Math.PI * 2, 0.5 * Math.sin(flip * Math.PI));
        // between the guesses after "blind", they keep rolling until the searcher locks them
        if (t > T.l3End) {
          const r = (t * 9 + j * 0.37) % 1;
          glyph = weird[Math.floor(h2s(j * 3 + Math.floor(t * 9), 6) * weird.length)];
          flipAboutMiddle(pose, r * Math.PI * 2, 0.35 * Math.sin(r * Math.PI));
        }
      } else {
        const lk = s.lockT[s.lockT.length - 1] + 0.08;
        const u = seg(t, lk, lk + 0.12);
        glyph = payload[j];
        ink = 1;
        if (u < 1) flipAboutMiddle(pose, (1 - u) * Math.PI, 0.35 * Math.sin((1 - u) * Math.PI));
      }
    }
    main.set(i, pose.pos, pose.q, glyph, ink);
  }
  main.commit();
  // the blue: on "hijack" (until the random guesses), then again from FOUND
  const hij = seg(t, T.hijack - 0.06, T.hijack + 0.12) * (1 - seg(t, T.l3 + 0.05, T.l3 + 0.25));
  const fnd = seg(t, T.find - 0.05, T.find + 0.15);
  const blue = Math.max(hij, fnd);
  (s.wash.material as THREE.MeshBasicMaterial).opacity = 0.75 * blue;
  s.nextLight.intensity = 14 * blue;
  main.uBlueGlow.value = 0.15 + 0.55 * blue;
}

/** the odometer: still until "One"; random guesses that stop on "never", "stumble", "blind" (CRASH); then locked */
function poseOdometer(s: St, t: number) {
  const { T, odo, crashT, lockT } = s;
  for (let i = 0; i < ODO.n; i++) {
    let val = 0;
    if (t > T.l3 - 0.2) {
      // the guess segments: from a random number at each stop to the next, with whole turns between (the right
      // wheels turn more)
      const stops = [T.l3 - 0.2, ...crashT, lockT[i]];
      const digit = (g: number) => Math.floor(h2s(i * 31 + g * 17, 9) * 10);
      let k = 0;
      while (k + 1 < stops.length && t >= stops[k + 1]) k++;
      if (k >= stops.length - 1) val = Number(TARGET[i]);
      else {
        const a = stops[k], b = stops[k + 1];
        const from = k === 0 ? 0 : digit(k);
        const isLock = k === stops.length - 2;
        const to = isLock ? Number(TARGET[i]) : digit(k + 1);
        const turns = (isLock ? 3 : 1) + Math.floor(1 + (i / ODO.n) * 4 + h2s(i, k) * 2);
        const span = turns * 10 + ((to - from + 10) % 10);
        const dur = b - a;
        const hold = isLock ? 0 : Math.min(0.1, dur * 0.25);
        const u = seg(t, a + hold, b);
        // accelerate out of a stop and decelerate into the next; the lock lands with a little overshoot
        const e = isLock ? easeOutBack(Math.min(1, seg(t, b - 0.18, b)) ) * 0.18 + 0.82 * Math.min(1, u / 0.82) : u * u * (3 - 2 * u);
        val = from + span * Math.min(e, 1.05);
      }
    }
    odo.set(i, val);
  }
}

/** the rule trays land on "rule / give / AI / login"; the AI's blue sorts flood them and spill */
function poseRules(s: St, t: number) {
  const { T, rules, ruleSorts, ruleFill, ruleSpillTo, atlas, weird } = s;
  const landT = [T.rule, T.give, T.ai, T.login];
  rules.forEach((tr, j) => {
    const r = RULES[j];
    const u = seg(t, landT[j] - 0.3, landT[j]);
    tr.group.visible = t >= landT[j] - 0.3;
    const fall = 1 - u * u;
    const settle = t > landT[j] ? Math.exp(-(t - landT[j]) / 0.06) * Math.sin((t - landT[j]) * 45) * 0.12 : 0;
    tr.group.position.set(r.x, r.y + fall * 3, warpZ(r.x, r.y) + fall * 12 + Math.abs(settle));
    tr.group.rotation.set(fall * 0.3, -fall * 0.2, fall * 0.25);
  });
  const RS = 72;
  const glyphFor = (n: number) => {
    // the AI's sorts: letters and odd glyphs in blue ink
    const all = atlas.chars.length;
    const pick = Math.floor(h2s(n, 4) * all);
    return h2s(n, 8) < 0.35 ? weird[pick % weird.length] : pick;
  };
  rules.forEach((tr, j) => {
    const f = ruleFill[j];
    for (let i = 0; i < 64; i++) {
      const n = j * RS + i;
      const tl = f.t0 + (((i * RULE_DROP.order) % 64) / 63) * f.dur;
      if (!tr.group.visible) {
        ruleSorts.hide(n);
        continue;
      }
      const rest = tr.slot(i, _v).add(tr.group.position).clone();
      const p = dropPose(t, tl, rest, { seed: n, h: 4.5, fall: 0.12, tilt: RULE_DROP.tilt, wob: RULE_DROP.wob });
      if (!p) ruleSorts.hide(n);
      else ruleSorts.set(n, p.pos, p.q, glyphFor(n), 1);
    }
    for (let k = 0; k < 8; k++) {
      const n = j * RS + 64 + k;
      const t0 = f.spill + ((k * RULE_DROP.spillOrder) % 8) * 0.035;
      const from = new THREE.Vector3(r0(tr, k), tr.group.position.y + tr.y0 + TYPE.rim / 2, tr.group.position.z + tr.topZ + 0.06);
      // (its turn on the paper is the tumble's own landing twist, so it never snaps round as it lands)
      const rot = j < 2 ? RULE_SPILL.rot : RULE_SPILL.oneRow.rot;
      const twist = (h2(n, 3) - 0.5) * 0.18 + (h2s(n, 3) - 0.5) * 2 * rot;
      const p = t < t0 - 0.12 ? null : t < t0 ? dropPose(t, t0, from, { seed: n, h: 2.5, fall: 0.12, tilt: RULE_DROP.spillTilt, spin: RULE_DROP.spillSpin, wob: RULE_DROP.wob }) : tumblePose(t, t0, t0 + 0.32, from, ruleSpillTo[j][k], { seed: n, arc: 0.8, twist });
      if (!p) ruleSorts.hide(n);
      else ruleSorts.set(n, p.pos, p.q, glyphFor(n), 1);
    }
  });
  ruleSorts.commit();
  ruleSorts.uBlueGlow.value = 0.7;
  s.ruleLights.forEach((l, j) => {
    const f = ruleFill[j];
    l.intensity = 9 * seg(t, f.t0, f.t0 + f.dur) * (1 - 0.4 * seg(t, f.spill + 0.4, f.spill + 1.2));
  });
}
function r0(tr: TypeTray, k: number) {
  return tr.group.position.x - tr.gridW / 2 + (k + 0.5) * TYPE.pitch;
}

/** the AI: the searcher's light (S4), the glow over the rules (S5–S6), the edge search, the point in the box (S7–S8) */
/** the searcher's position and strength at t (S4: rise, cross, sweep; S6: along the rule trays' edges) */
function orbAt(s: St, t: number): { p: THREE.Vector3 | null; k: number; size: number } {
  const { T, odo } = s;
  const odoL = new THREE.Vector3(ODO_AT.x + odo.wheelX(0), ODO_FACE_Y - 0.7, ODO_WIN_Z + 0.1);
  const odoR = new THREE.Vector3(ODO_AT.x + odo.wheelX(ODO.n - 1), odoL.y, odoL.z);
  if (t > T.l4 - 0.2 && t < T.l5 + 0.4) {
    // rise right of the line as a wide glow, gather to a point, go straight to the odometer's first wheel, sweep
    const rise = seg(t, T.l4 - 0.2, T.smarter);
    const k = rise * (1 - seg(t, T.l5, T.l5 + 0.4));
    const size = 1 + RISE_SIZE * (1 - seg(t, T.searching - 0.3, T.searching));
    const hover = SEARCH_FROM.clone().add(new THREE.Vector3(0.4 * Math.sin(t * 3.1), 0.3 * Math.sin(t * 2.3), 0.6 * (1 - rise)));
    let p: THREE.Vector3;
    if (t < T.searching) p = hover;
    else if (t < s.lockT[0]) p = hover.lerp(odoL, minJerk(seg(t, T.searching, s.lockT[0])));
    else if (t < s.lockT[ODO.n - 1]) p = odoL.clone().lerp(odoR, seg(t, s.lockT[0], s.lockT[ODO.n - 1]));
    else p = odoR.clone().add(new THREE.Vector3(0, -0.4, 0.8 * seg(t, T.find, T.l5)));
    return { p, k, size };
  }
  if (t >= T.looking - 0.1 && t < T.crack + 0.3) {
    // feeling along the edges of trays 2 and 4 for the crack
    const u = seg(t, T.looking - 0.1, T.crack);
    const r2 = RULES[1], r4 = RULES[3];
    const pts = [
      new THREE.Vector3(r2.x - 3.3, r2.y + 4.4, 1.0),
      new THREE.Vector3(r2.x + 3.3, r2.y + 4.4, 1.0),
      new THREE.Vector3(r2.x + 3.3, r2.y - 3.2, 1.0),
      new THREE.Vector3(r4.x + 3.3, r4.y + 4.4, 1.0),
      new THREE.Vector3(r4.x + 3.3, r4.y - 3.2, 1.0),
      new THREE.Vector3(r4.x - 3.3, r4.y - 3.2, 1.0),
    ];
    const f = u * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    return { p: pts[i].clone().lerp(pts[i + 1], f - i), k: 0.8 * seg(t, T.looking - 0.1, T.looking + 0.1) * (1 - seg(t, T.crack + 0.1, T.crack + 0.3)), size: 1 };
  }
  return { p: null, k: 0, size: 1 };
}

/** the AI: the searcher's light and its trail, the glow over the rules, the point in the sealed box */
function poseAI(s: St, t: number) {
  const { T, orb, orbLight, aiGlow, aiLight, dot } = s;
  const { p, k, size } = orbAt(s, t);
  orb.visible = !!p && k > 0.001;
  if (p) {
    orb.position.copy(p);
    orbLight.position.copy(p);
  }
  const SIZES = [0.9, 2.4, 5.6, 12];
  const rising = t < T.searching ? 1 - seg(t, T.searching - 0.3, T.searching) : 0;
  orb.children.forEach((c, i) => {
    const sp = c as THREE.Sprite;
    if (i < 4) {
      sp.scale.setScalar(SIZES[i] * (i === 0 ? 0.6 + 0.4 * size + 0.5 * rising * size : size));
      (sp.material as THREE.SpriteMaterial).opacity = k * (0.9 + 0.1 * Math.sin(t * 17));
    } else if (p) {
      // the trail: where it was a moment ago (only while it travels)
      const back = orbAt(s, t - (i - 3) * 0.035);
      const show = back.p && t > T.searching && t < s.lockT[ODO.n - 1] ? 1 : 0;
      if (back.p) sp.position.copy(back.p.clone().sub(p));
      sp.scale.setScalar(1.3 * (1 - (i - 4) / TRAIL));
      (sp.material as THREE.SpriteMaterial).opacity = show * k * 0.7 * (1 - (i - 4) / TRAIL);
    }
  });
  orbLight.intensity = (22 + (RISE_LIGHT - 22) * rising) * k;
  // the pool of blue on the paper under it while it rises (it gathers to the point as "searching" is sung)
  const pk = t > T.l4 - 0.3 && t < T.searching + 0.2 ? k * (1 - seg(t, T.searching - 0.2, T.searching + 0.2)) : 0;
  s.pool.visible = !!p && pk > 0.001;
  if (p && pk > 0.001) {
    s.pool.position.set(p.x, p.y, warpZ(p.x, p.y) + 0.012);
    s.pool.scale.setScalar(POOL.size * (0.55 + 0.45 * seg(t, T.l4 - 0.3, T.smarter)));
    (s.pool.material as THREE.MeshBasicMaterial).opacity = POOL.gain * pk;
  }
  // the glow over the rules
  const g = seg(t, T.l5 - 0.2, T.rule + 0.2) * (1 - seg(t, T.l7 - 0.1, T.l7 + 0.2));
  aiGlow.visible = g > 0.001;
  // (thinner while the camera is close on the trays, so the haze doesn't fog the type)
  const near = t > T.l6 - 0.1 && t < T.looking - 0.05 ? AI_GLOW_NEAR : RULES_LIGHT.on ? RULES_LIGHT.haze : 1;
  aiGlow.children.forEach((c, i) => (((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = near * g * (0.8 + 0.2 * Math.sin(t * 2.7 + i))));
  aiLight.intensity = (RULES_LIGHT.on ? RULES_LIGHT.ai.intensity : 95) * g;
  // the AIs in the sealed box: a blue point; the search along the walls; the skip; the way out
  const shown = t > T.ais - 0.1;
  dot.visible = shown;
  let dp: [number, number] = s.inside[0];
  if (t >= T.sealed && t < T.hacked) dp = along(s.inside, minJerk(seg(t, T.sealed, T.hole)));
  else if (t >= T.hacked) dp = along(s.out, seg(t, T.hacked, T.outside + 0.45));
  s.trail.u.value = seg(t, T.hacked, T.outside + 0.45);
  if (shown) {
    dot.position.set(dp[0], dp[1], warpZ(dp[0], dp[1]) + 0.03);
    const a = seg(t, T.ais - 0.1, T.ais + 0.15);
    // it pulses at the skip while "nobody knew about" is sung
    const atSkip = t > T.hole && t < T.hacked ? 0.18 * (0.5 + 0.5 * Math.sin((t - T.hole) * 14)) : 0;
    const small = t > T.hole - 0.1 && t < T.hacked ? 0.35 : 0;
    dot.scale.setScalar((0.55 + 0.45 * a + atSkip - small) * (1 + 0.06 * Math.sin(t * 9)));
    (dot.material as THREE.MeshBasicMaterial).opacity = a;
  }
  return p;
}
void UP;
void clamp01;

/** the windows where sorts fall, tumble and spill, or rule trays drop in: the 280 sorts landing, the spill and the
 *  hijack, the rule trays, and the spill through the rules (word-keyed) */
const BUSY = { samples: 16, shutter: 0.3 };
/** 16:9 S6a (S6A_FOCUS: the wide aperture on tray 1) */
function s6aFocusAt(ctx: SectionCtx, t: number) {
  const s = ST.get(ctx);
  if (!s || ctx.cin.portrait) return false;
  return shotAt(s.T, t).s === 'S6' && t < s.T.wait - 0.04;
}
function busyAt(ctx: SectionCtx, t: number) {
  const s = ST.get(ctx);
  if (!s) return false;
  const T = s.T;
  return (t >= T.l1 - 0.2 && t < T.l3) || (t >= T.l5 - 0.2 && t < T.l7);
}

