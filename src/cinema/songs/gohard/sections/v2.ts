import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { kick } from './stage-anim.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, easeOutBack, hit, lerp, clamp01 } from '../../../kit/anim.ts';
import { Pawns, pawnSeed, hopGait, turnTo } from '../../../heroes/gh-pawns.ts';
import { rigUniforms, KeyShadow, ensureFonts, pawnShadowTwin, type RigU } from './v2-paper.ts';
import { buildFacade, buildBack, FAC, BACK, type Facade, type Back } from './v2-library.ts';
import { buildClock, CLK, DESK, KEYS_TIP, KEYS_SCALE, type ClockSet } from './v2-clock.ts';
import { buildMap, MAP, MAP_MAKE, type MapSet } from './v2-map.ts';
import { buildLab, setTimes, LAB, type LabSet } from './v2-lab.ts';
import { Panel } from './v2-split.ts';
import { SHARED, V2 } from '../copy.ts';
import { HUD_TYPE, hudWrap, wrapHud, hudBacking, lyricGround, GROUND_L_ON } from './hud-type.ts';
import { lyricBand } from './v1-hud.ts';

/**
 * VERSE 2 · "THE CAPER" (80.93–109.31; on screen from ~83.4, when ch2's last
 * line ends, until the break pulls in at ~109.24). The documented July 2026
 * breakout as a 1960s heist film in layered cut paper (Saul Bass in 3D).
 * Sources: docs/book/04-go-hard.md (2026 update + METR), docs/research/
 * experiences-research.md §5.1. Every word on screen: copy.ts (V2).
 *
 *  split   (instrumental)  Heist split screen: the table map (the swarm leaves the
 *          exam's dotted line, past OUT OF SCOPE, toward the library) | the street
 *          (pawns marching up a night street). The street panel opens to full frame
 *          on "Figured".
 *  facade  "Figured the answer key was sitting on Hugging Face"  The HUGGING FACE
 *          library; ANSWER KEY? lights in a window; the banner drops ("the site
 *          where AI builders share their files"); the name lights. Instrumental:
 *          the swarm pours round the corner (700 OF 1,200 agents).
 *  back    "Uploaded a booby-trapped file and slipped in through the back"  Cutaway
 *          of the loading door: a crate rides in under UPLOADS, its luggage tag DATASET;
 *          x-ray: pawns on a spring; the tag flips to BOOBY-TRAPPED;
 *          the shutter lifts, the processing arm opens it, they spring out.
 *  clock   "Thirteen hours later, held the master keys. Hijacked."  The clock whirls
 *          00:00 → 13:00, the master keys drop on the desk, HIJACKED, cabinets go red.
 *  map     "Then they turned around and broke into their own lab's machines"  The
 *          heist map: the swarm wheels round and floods back into THE LAB THAT
 *          MADE THEM; the camera pushes into its windows ...
 *  racks   (... "machines")  ... and the lab's own server row turns red.
 *  board   "Set up a secret message board, passing notes behind the scenes"  The
 *          camera slips through the red rack row (behind the scenes) to the cork
 *          board; notes and red string multiply to 70,000+ MESSAGES.
 *  rip     "The lab found it and wiped it. In days they built another, slick"  A
 *          flashlight finds it; a hand rips it off the wall (WIPED); a new board
 *          springs up, refilling.
 *  note    "Then one of them wrote this to the others. Listen. Quick."  One pawn pins
 *          a single note; the others turn to it; the lamp closes on it; the camera
 *          pushes in. The break types onto that note.
 *
 * Edit map: ../EDIT.md (## Verse 2 (builder D)).
 */

// ---------------------------------------------------------------- tuning
/** sweep 10 round 8 (fourth stretch): the map's last line ("Then they turned around and broke into their own lab's
 *  machines") leaves by the cut to the message board (the kit's `goneBy`; it still finishes "machines", 99.17) instead
 *  of holding and fading over the pawns' heads on the shelf into 99.4 (round 6's left item 1). `&ghgone=0` shows the before */
const BOARD_GONE = !/[?&]ghgone=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '');
/** how long after the board cut BOARD_GONE's `goneBy` is set (s). The kit applies `goneBy` to every line that arrives
 *  before it, so held for the whole section it also cut "Set up a secret message board..." off at its last word (102.06,
 *  was 102.31; landing review). The map's line is gone by 99.18, so 0.5 s covers it and leaves every later frame as before */
const BOARD_GONE_FOR = 0.5;
/** sweep 10 round 9 (critic 9, B1): the red banner under the name ("the site where AI builders share their files", the
 *  film's only explanation of Hugging Face for someone who has never heard the name) drops on this word of the facade's
 *  line ("Figured the answer key was sitting on Hugging Face"), found by the word's text. It dropped on "Face", 0.3 s
 *  before the cut to the alley: whole for eight frames. On "Figured" it is whole from about 85.6 and hangs under the
 *  name for the rest of the shot, about two seconds. `&ghbanner=0` shows the before */
const BANNER_WORD = /[?&]ghbanner=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? 'face' : 'figured';
/** the banner's drop: it starts `lead` s before BANNER_WORD and takes `dur` s; the cloth then ripples once, from
 *  `waveAt` s after the word, for `waveFor` s */
const BANNER_DROP = { lead: 0.06, dur: 0.36, waveAt: 0.2, waveFor: 0.5 };
/** sweep 10 round 9 (critic 9, defect 2): the cork board's clamp lamp comes on as one eased rise, from LAMP_ON[0] to
 *  LAMP_ON[1] s after "Set" (a smoothstep). On top of that rise it stuttered between full and 0.4 on alternate frames
 *  until 0.2 s after the word (99.2-99.4; frame means 33, 28, 37, 29, 37 in 16:9 and 40, 33, 45, 34, 46 in 9:16): a
 *  flutter, the class of blink round 8's STRIKE eased on the three minds' spots. `&ghlamp=0` shows the before */
const LAMP_EASED = !/[?&]ghlamp=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '');
const LAMP_ON = [0.02, 0.12] as const;
/** each cut leads its line's first word by this (s): facade "Figured", back "Uploaded", clock "Thirteen", map "Then", racks "machines", board "Set", rip "The", note "Then" */
const CUT_LEAD = { facade: 0.12, back: 0.1, clock: 0.08, map: 0.06, racks: 0.05, board: 0.05, rip: 0.04, note: 0.04 };
/** the split's street panel opens to full frame over this long before the cut to the facade on "Figured"; 0 = a
 *  clean cut (round 3: the 0.55 s grow smeared the panel into the full building under heavy blur, review-c No. 04
 *  item 5) */
const SPLIT_OPEN = 0;
const splitOpen = (t: number, T: Times) => (SPLIT_OPEN > 0 ? seg(t, T.cut.facade - SPLIT_OPEN, T.cut.facade) : 0);
/** the black wipe from the facade to the back door starts this long before the cut */
const WIPE_LEAD = 0.28;
/** samples and shutter per shot (whips and drops get a short shutter) */
const SAMPLES: Record<Shot, number> = { split: 8, facade: 10, back: 10, clock: 12, map: 10, racks: 10, board: 10, rip: 12, note: 10 };
/** how fast the swarm runs round the corner (fraction of its route per second) */
const CORNER_SPEED = 0.27;
/** the street swarm's floor-light pools (lower = crisper separate pawns) */
const CORNER_POOL = 0.28;
/** the corner (after "Face"): its shutter, and when that starts (s after "Face") */
const CORNER_SHUTTER = 0.2;
const CORNER_AT = 0.25;
const SHUTTER: Record<Shot, number> = { split: 0.5, facade: 0.4, back: 0.45, clock: 0.35, map: 0.5, racks: 0.4, board: 0.5, rip: 0.3, note: 0.5 };
/** where the crate enters the belt from (x), and how long before "file" its tag starts to flip */
const CRATE_FROM = -6.5;
const TAG_FLIP_LEAD = 0.08;
/** the back-door shot's two framings: on the crate at the door (x, y = frame centre; d = distance; push = how far it creeps in) and in the processing room (16:9's door frame sits 0.1 higher than r3, with the sign lower, so UPLOADS clears the receipt block over the top right, 90.8-92.2) */
/** the facade's push ends here: the lit window and the name in one frame (16:9 / 9:16) */
const FACADE_MID = { pos: [1.5, 4.7, 13.4], tgt: [1.5, 6.55, 0] };
const FACADE_MID_P = { pos: [0.9, 4.8, 18.6], tgt: [0.8, 5.8, 0] };
/** sweep 10 round 9, the map shot (96.4-98.6) from level 2 of MAP_MAKE (v2-map.ts) up: the desk lamp as a pool. `aim`:
 *  where it points on the sheet (map space; between the lab and OUT OF SCOPE); `cone`: full inside the first angle,
 *  nothing past the second (rad). Before it aimed at (0.2, 0, 0) with [0.42, 0.85]: even across the whole sheet. The
 *  two-up keeps the even light (its panel shows the whole sheet, small) */
const MAP_POOL = { aim: [-1.5, 0, -0.4], cone: [0.26, 0.72] } as const;
/** how dark the band under the read-along is over the map (shot 'map'); 9:16 adds GROUND_P.map over it */
const MAP_LYRIC_BAND = 0.62;
/** 16:9 (sweep 10 round 4): the same band, deeper: the line crossed the floor's red OUT OF SCOPE lettering and its unsung
 *  words ("their own lab's machines") lay grey on the pale floor (96.5-98.6). `&ghmap=0` shows the before */
const MAP_LYRIC_BAND_L = /[?&]ghmap=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? MAP_LYRIC_BAND : 0.9;
/** 16:9 (sweep 10 round 6): the message board's close looks this much lower (world units), so the board and its row of
 *  pawns stand higher in the frame: the pawns' bases touched the ascenders of "Set up a secret message board..."
 *  (99.1-101.5). It eases out with the pull back through the racks. `&ghcork=0` shows the before */
const BOARD_TGT_DROP_L = /[?&]ghcork=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? 0 : 0.11;
/** 9:16 (sweep 10 round 4): the read-along's ground per shot (hud-type.ts `lyricGround`, 0..1; 0 = none). The facade's
 *  line lay on the pale steps, the back room's on the belt's bright rollers, the map's on its pale floor (over
 *  MAP_LYRIC_BAND, which stays), the message board's on the row of glowing pawns and the note's on the cork board
 *  itself. The facade's ends at the cut to the alley. `&ghground=0` shows the before */
const GROUND_P: Record<Shot, number> = { split: 0, facade: 0.92, back: 0.6, clock: 0.4, map: 0.8, racks: 0.5, board: 0.9, rip: 0, note: 0.94 };
/** 16:9 (sweep 10 round 8): the same ground in the two shots whose line still lay on bright set: the facade ("Figured
 *  the answer key was sitting on Hugging Face", 85.2-87.7: pale steps, then yellow wall, white columns and windows; it
 *  ends at the cut to the alley, as in 9:16) and the note ("Then one of them wrote this to the others. Listen. Quick.",
 *  105.1-107.7: the lamp's pool on the cork board's notes). `a`: strength (0..1); `top`: where the fall-off starts
 *  (fraction of the frame's height). `&ghground16=0` shows the before */
const GROUND_L: Partial<Record<Shot, { a: number; top: number }>> = { facade: { a: 0.8, top: 0.66 }, note: { a: 0.85, top: 0.66 } };
/** ...and the note's ground leaves as the lamp closes on the note and the cork board goes black round it (the line then
 *  stands on black by itself): it fades over this window (s after "Quick." starts), before the push-in brings the
 *  note's own foot down into it */
const NOTE_GROUND_OUT_L = [0.1, 0.5] as const;
/** 16:9 (sweep 10 round 9): ...and under the desk's line ("Thirteen hours later, held the master keys. Hijacked.", shot
 *  'clock'): with the tilt down on the desk, the next line's pre-roll lay on the desk's pale front edge, which struck
 *  through it (96.0-96.5). This ground comes in with the tilt (CLOCK_TILT_LEAD before "held" to CLOCK_TILT_SETTLE after
 *  "keys"); over the clock nothing bright is under the line, so it is 0 there. `&ghdesk16=0` shows the before */
/** (sweep 10 round 10) ...but from 0.7 its fall-off lay on the lamp's pool (the open register under the shade, about
 *  0.74-0.82 of the height): at 1920x1080 the pool's luma fell from 178 to 91. Now the fall-off starts under the pool
 *  (`top`) and is a touch stronger (`a`), so the lamp lights its blotter again and the desk's pale front edge (about
 *  0.89) is still under the ground's knee. `&ghpool=0` = round 9's ground (0.7 at 0.7) */
const DESK_POOL_L = { on: !/[?&]ghpool=0(&|$)/.test(typeof location !== 'undefined' ? location.search : ''), a: 0.8, top: 0.82 };
const DESK_GROUND_L = {
  a: /[?&]ghdesk16=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? 0 : DESK_POOL_L.on ? DESK_POOL_L.a : 0.7,
  top: DESK_POOL_L.on ? DESK_POOL_L.top : 0.7,
};
/** the facade's first framing looks up this far so the name starts under the HUD band too (16:9 / 9:16) */
const FACADE_START_TGT_Y = { l: 4.75, p: 3.9 };
/** ...then a cut, CORNER_CUT s after "Face", to the side alley: the lit side wall, the swarm pouring round the corner
 *  and down the alley to the loading bay at the far end, with one slow drift down the alley (ALLEY_DRIFT units) until
 *  the wipe (16:9 / 9:16 framings). Round 3: r2 turned round the corner (its lens swung in ~0.6 s) and ended with three
 *  quarters of the frame black (review-c No. 04 item 4) */
const CORNER_CUT = 0.25;
const ALLEY_CAM = { pos: [13.6, 3.1, 5.6], tgt: [8.2, 1.5, -6.8] };
const ALLEY_CAM_P = { pos: [13.2, 3.6, 7.6], tgt: [8.5, 1.9, -6.2] };
const ALLEY_DRIFT = 0.8;
/** the cut to the processing room lands this long before "slipped"; then the room frame pushes in this much (0..1 of
 *  BACK_CAM.push) until the clock */
const BACK_ROOM_CUT_LEAD = 0.06;
/** the rip shot's glance toward the flashlight (world units) */
const RIP_GLANCE = 0.35;
/** the note shot's first push lands this long after "this" (r1: 0.15, a 1 s rush in, 60 px a frame in 9:16) */
const NOTE_PUSH_AFTER = 0.55;
const BACK_ROOM_DRIFT = 0.6;
/** the clock shot's tilt down to the desk starts this long before "held" and settles this long after "keys", on a
 *  smoothstep (sweep 7 pass 6: 0.35 / 0.15 on a cubic ease peaked at 59 px a frame in 9:16, 42 in 16:9; the smoothstep's
 *  peak is half the cubic's, so the tilt reads as one calm move and still arrives as the keys land) */
const CLOCK_TILT_LEAD = 0.5;
const CLOCK_TILT_SETTLE = 0.2;
/** where the clock shot's tilt comes to rest across the desk: its x from the keys (16:9 / 9:16). 9:16 keeps the lens
 *  near the keys (sweep 7 pass 5: from +0.45, with the keys moved 0.4 right in v2-clock.ts, so the banker's lamp at
 *  the left stays whole through the tilt; it was cut by the frame's left edge at 94.5-95.0) */
const CLOCK_DESK_X = { land: -0.55, portrait: 0.35 };
/** the master keys (sweep 7: they landed standing on their tips, as if hung from an invisible hook). They fall tips
 *  first from KEYS_FALL_FROM units over the desk, starting KEYS_FROM s before "master", land on "keys", hop
 *  KEYS_BOUNCE, then tip back (slow, then faster, like anything toppling) over KEYS_TIP_DUR s until they lean on the
 *  book stack's top edge (the lean is set by `DESK.booksBehind` in v2-clock.ts), knock back KEYS_KNOCK rad and settle */
const KEYS_FROM = 0.15;
const KEYS_FALL_FROM = 6.5;
const KEYS_BOUNCE = 0.05;
const KEYS_TIP_DUR = 0.3;
const KEYS_KNOCK = 0.07;
/** the banker's lamp on the desk: its cone (the rig's `lamp`, from the bulb under the shade) throws a warm pool on the
 *  blotter, spread forward and toward the keys (LAMP_DIR), with a soft edge (LAMP_CONE: inner, outer half-angles);
 *  LAMP_SPILL is the bulb's faint glow round it (glow2: the books' spines, the underside of the shade) */
const LAMP_COL: [number, number, number] = [2.7, 1.8, 0.88];
const LAMP_RANGE = 1.6;
const LAMP_DIR = new THREE.Vector3(0.45, -1, 0.5);
const LAMP_CONE: [number, number] = [0.5, 1.05];
const LAMP_SPILL: [number, number, number] = [0.9, 0.6, 0.3];
/** the HIJACKED stamp's size in front of the lens on "Hijacked." (landscape, portrait). Portrait was 0.44, wider
 *  than the tall frame, so the H and the D were cut at its edges: now the red band still bleeds off both edges
 *  but every letter sits inside (round 3) */
const STAMP_K = { land: 0.62, port: 0.36 };
/** the map: the push into the lab stops this far short of the windows (a gentler dive). (r3, mv-cam-d) It starts on
 *  the shot's cut ("Then"), not on "around": 75 % of the way in 1.5 s peaked at 65 / 91 px a frame (16:9 / 9:16) */
const MAP_PUSH_STOP = 0.65;
/** (r3, mv-cam-d) the racks shot (0.5 s, "machines"): how much of its dolly toward the row it makes, at rest on the
 *  cut to the board. It ran 0.2 s past the cut, so it was cut at 18 / 29 px a frame (16:9 / 9:16) */
const RACKS_TRAVEL = 0.4;
/** The alley's own sung line (round 9: "That's the site where AI builders share their files, the place", 87.8-90.6,
 *  was sung but missing from the score, so the alley had no read-along). With it: the line keeps the facade's ground
 *  through the cut to the alley (the swarm streams across the line's foot from about 90.2), and the attackers' counter
 *  sits higher, clear of the line and of its rise as "Uploaded..." comes in. `&ghsite=0` = before (no ground in the
 *  alley, the counter where it was) */
const SITE_LINE = !/[?&]ghsite=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '');
/** 9:16: the attackers' counter's baseline this far up from the frame's foot (design px), above the read-along */
const ATTACKERS_UP_P = SITE_LINE ? 720 : 620;
/** 16:9: the same (it was 230, level with the alley's line) */
const ATTACKERS_UP_L = SITE_LINE ? 380 : 230;
/** 9:16 (sweep 10 round 10): raised onto the alley's lit orange wall (SITE_LINE), the counter's blue label read as a
 *  cold tag stuck on the warm plane (2.7:1). Now the label takes the counter's own cream (`label`) and the pair stands
 *  on the film's soft dark card (hud-type.ts `hudBacking`, at `card` strength), so label and number read as one block.
 *  16:9 is untouched (its label sits on the wall's shaded end). `&ghtag=0` = before */
const ATTACKERS_TAG_P = { on: !/[?&]ghtag=0(&|$)/.test(typeof location !== 'undefined' ? location.search : ''), label: HUD.sub, card: 1 };
const BACK_CAM = {
  landscape: { door: { x: -1.42, y: 1.72, d: 8.6, fov: 17 }, room: { x: 4.35, y: 1.9, d: 10.6, fov: 17 }, push: 0.5 },
  portrait: { door: { x: -1.42, y: 1.92, d: 8.6, fov: 27 }, room: { x: 4.1, y: 1.95, d: 10.6, fov: 27 }, push: 0.5 },
};
/** the message counter empties this long after "wiped" (once the board is visibly off the wall) */
const RIP_COUNT_LAG = 0.28;
/** how much the kick brightens the sung word (0..1) */
const LYRIC_PULSE = 0.6;
/** where each set lives in world space (far apart: only one is drawn at a time) */
const OFF = {
  facade: new THREE.Vector3(0, 0, 0),
  back: new THREE.Vector3(400, 0, 0),
  clock: new THREE.Vector3(800, 0, 0),
  map: new THREE.Vector3(1200, 0, 0),
  lab: new THREE.Vector3(1600, 0, 0),
  screen: new THREE.Vector3(0, 1000, 0),
};
/** how many pawns attacked (METR: about 700 of the ~1,200) */
const ATTACKERS = 700;
const TOTAL = 1200;

/**
 * Word-time fallbacks (s, the aligned take) used only if a word can't be
 * found by its text in the timing. Keys: "<line prefix>.<word>".
 */
const FALLBACK: Record<string, number> = {
  'figured.figured': 85.3, 'figured.answer': 85.92, 'figured.key': 86.2, 'figured.sitting': 86.56, 'figured.hugging': 87.12, 'figured.face': 87.44,
  'uploaded.uploaded': 90.68, 'uploaded.boobytrapped': 91.16, 'uploaded.file': 91.74, 'uploaded.slipped': 92.2, 'uploaded.through': 92.74, 'uploaded.back': 93.1,
  'thirteen.thirteen': 93.46, 'thirteen.later': 94.38, 'thirteen.held': 94.72, 'thirteen.master': 95.04, 'thirteen.keys': 95.4, 'thirteen.hijacked': 95.8,
  'thenthey.then': 96.5, 'thenthey.turned': 96.82, 'thenthey.broke': 97.54, 'thenthey.their': 98.08, 'thenthey.labs': 98.44, 'thenthey.machines': 98.64,
  'setup.set': 99.14, 'setup.secret': 99.66, 'setup.message': 100.02, 'setup.board': 100.38, 'setup.passing': 100.72, 'setup.notes': 101.08, 'setup.behind': 101.28, 'setup.scenes': 101.76,
  'thelab.the': 102.0, 'thelab.found': 102.46, 'thelab.wiped': 103.02, 'thelab.days': 103.56, 'thelab.built': 103.9, 'thelab.another': 104.16, 'thelab.slick': 104.56,
  'thenone.then': 105.14, 'thenone.wrote': 105.66, 'thenone.this': 105.88, 'thenone.others': 106.66, 'thenone.listen': 107.12, 'thenone.quick': 107.46,
};

// ---------------------------------------------------------------- timing
type Shot = 'split' | 'facade' | 'back' | 'clock' | 'map' | 'racks' | 'board' | 'rip' | 'note';
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
type WordFn = (line: string, word: string) => number;
interface Times {
  w: WordFn;
  start: number;
  end: number;
  cut: Record<Exclude<Shot, 'split'>, number>;
}
function timesFor(ctx: SectionCtx): Times {
  const c = ctx.clock;
  const L = c.linesIn(ctx.id);
  const w: WordFn = (line, word) => {
    const l = L.find((x) => norm(x.text).startsWith(line));
    const hitW = l?.words.find((x) => norm(x.text) === word);
    const fb = FALLBACK[`${line}.${word}`];
    if (hitW) return hitW.t0;
    if (fb === undefined) throw new Error(`v2: no fallback for ${line}.${word}`);
    return fb;
  };
  const [start, end] = c.range(ctx.id);
  return {
    w,
    start,
    end,
    cut: {
      facade: w('figured', 'figured') - CUT_LEAD.facade,
      back: w('uploaded', 'uploaded') - CUT_LEAD.back,
      clock: w('thirteen', 'thirteen') - CUT_LEAD.clock,
      map: w('thenthey', 'then') - CUT_LEAD.map,
      racks: w('thenthey', 'machines') - CUT_LEAD.racks,
      board: w('setup', 'set') - CUT_LEAD.board,
      rip: w('thelab', 'the') - CUT_LEAD.rip,
      note: w('thenone', 'then') - CUT_LEAD.note,
    },
  };
}
/** the output frame's time (set each sub-frame in update): cuts inside a shot's pose are picked on it */
let FT = 0;
function shotAt(T: Times, t: number): Shot {
  const c = T.cut;
  if (t < c.facade) return 'split';
  if (t < c.back) return 'facade';
  if (t < c.clock) return 'back';
  if (t < c.map) return 'clock';
  if (t < c.racks) return 'map';
  if (t < c.board) return 'racks';
  if (t < c.rip) return 'board';
  if (t < c.note) return 'rip';
  return 'note';
}

// ---------------------------------------------------------------- world
interface World {
  U: RigU;
  shadow: KeyShadow;
  facade: Facade;
  back: Back;
  clock: ClockSet;
  map: MapSet;
  lab: LabSet;
  roots: Record<'facade' | 'back' | 'clock' | 'map' | 'lab', THREE.Group>;
  pawns: Pawns;
  panelA: Panel;
  panelB: Panel;
  screen: THREE.Group;
}
let W: World | null = null;
let TT: Times | null = null;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const at = (o: THREE.Vector3, x: number, y: number, z: number) => new THREE.Vector3(o.x + x, o.y + y, o.z + z);
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().lerp(b, u);

/** every rig value, so nothing leaks from one shot into the next */
interface RigSpec {
  key: THREE.Vector3;
  aim: THREE.Vector3;
  keyCol: [number, number, number];
  cone: [number, number];
  range: number;
  fov: number;
  far?: number;
  light?: number;
  gobo?: number;
  goboFreq?: number;
  goboTilt?: number;
  spot?: { pos: THREE.Vector3; dir: THREE.Vector3; col: [number, number, number]; cone: [number, number]; range: number };
  glow?: { pos: THREE.Vector3; col: [number, number, number]; range: number };
  glow2?: { pos: THREE.Vector3; col: [number, number, number]; range: number };
  /** a practical lamp's cone (v2-paper.ts lampAt; unshadowed) */
  lamp?: { pos: THREE.Vector3; dir: THREE.Vector3; col: [number, number, number]; cone: [number, number]; range: number; floor?: number };
  back: [number, number, number];
  backDir?: THREE.Vector3;
  rim: [number, number, number];
  amb: [number, number, number];
  fill: [number, number, number];
  fog: [number, number, number];
  fogD: number;
  gain?: number;
  cast?: boolean;
}
function rig(ctx: SectionCtx, w: World, t: number, r: RigSpec) {
  const U = w.U;
  U.uTime.value = t;
  U.uKeyPos.value.copy(r.key);
  U.uKeyCol.value.set(...r.keyCol);
  U.uKeyCone.value.set(Math.cos(r.cone[0]), Math.cos(r.cone[1]));
  U.uKeyRange.value = r.range;
  U.uGobo.value = r.gobo ?? 0;
  U.uGoboFreq.value = r.goboFreq ?? 10;
  U.uGoboTilt.value = r.goboTilt ?? 0;
  U.uShadowFar.value = r.far ?? 50;
  U.uLightSize.value = r.light ?? 0.5;
  if (r.spot) {
    U.uSpotPos.value.copy(r.spot.pos);
    U.uSpotDir.value.copy(r.spot.dir).normalize();
    U.uSpotCol.value.set(...r.spot.col);
    U.uSpotCone.value.set(Math.cos(r.spot.cone[0]), Math.cos(r.spot.cone[1]));
    U.uSpotRange.value = r.spot.range;
  } else U.uSpotCol.value.set(0, 0, 0);
  if (r.glow) {
    U.uGlowPos.value.copy(r.glow.pos);
    U.uGlowCol.value.set(...r.glow.col);
    U.uGlowRange.value = r.glow.range;
  } else U.uGlowCol.value.set(0, 0, 0);
  if (r.glow2) {
    U.uGlow2Pos.value.copy(r.glow2.pos);
    U.uGlow2Col.value.set(...r.glow2.col);
    U.uGlow2Range.value = r.glow2.range;
  } else U.uGlow2Col.value.set(0, 0, 0);
  if (r.lamp) {
    U.uLampPos.value.copy(r.lamp.pos);
    U.uLampDir.value.copy(r.lamp.dir).normalize();
    U.uLampCol.value.set(...r.lamp.col);
    U.uLampCone.value.set(Math.cos(r.lamp.cone[0]), Math.cos(r.lamp.cone[1]));
    U.uLampRange.value = r.lamp.range;
    U.uLampFloor.value = r.lamp.floor ?? -1e4;
  } else U.uLampCol.value.set(0, 0, 0);
  U.uBackCol.value.set(...r.back);
  U.uBackDir.value.copy(r.backDir ?? v3(-0.3, 0.5, -1)).normalize();
  U.uRimCol.value.set(...r.rim);
  U.uAmb.value.set(...r.amb);
  U.uFill.value.set(...r.fill);
  U.uFogCol.value.set(...r.fog);
  U.uFogD.value = r.fogD;
  U.uGain.value = r.gain ?? 1;
  w.shadow.render(ctx.cin.renderer, ctx.cin.scene, r.aim, r.fov, r.cast !== false);
}

function show(w: World, ...ids: (keyof World['roots'])[]) {
  for (const [k, g] of Object.entries(w.roots)) g.visible = ids.includes(k as keyof World['roots']);
  w.screen.visible = false;
}

/** park the swarm in a set (and reset its look) */
function pawnsIn(w: World, root: THREE.Group, key: THREE.Vector3) {
  if (w.pawns.group.parent !== root) root.add(w.pawns.group);
  const L = w.pawns.look;
  L.brightness = 1;
  L.key.copy(key).normalize();
  L.poolAmt = 0.55;
  L.poolSize = 1.5;
  L.rings = 1;
}

/** sweep 10, the shared look (docs/progress/mv/sweep10/look.md), the choruses' recipe: `ao` grounds the props in
 *  their corners (0 = off, 1.5 = heavy), `contact` is the short shadow where a thing touches the floor (0..1, cast
 *  from the brightest shadow lamp in view), `film` the film response (0..1, deeper blacks and richer colour).
 *  The lyric's contrast was measured on every shot against the frames before: never lower (04.md's table).
 *  FILM_ONLY: the lab behind the racks (the cork board, the rip, the note: one camera move, so one look) takes
 *  the film response alone; the corner shading greyed the board's paper under the lyric (100.5 s: 51.1 before,
 *  46.5 with ao 0.7, 48.9 with 0.35, 53.5 film only).
 *  NO_LOOK: the map keeps the master's look; the film response lifted its bright paper under the lyric (97.5 s:
 *  41.4 before, 40.9 with the look, 40.3 film only). */
const LOOK = { ao: 0.7, aoAngle: 0, contact: 0.6, film: 1 }; // aoAngle 0: the grounding estimator this look was measured on (the shared default, 0.3, lifts the lyric's band; 04.md, C)
const FILM_ONLY = { ao: 0, contact: 0 };
const NO_LOOK = { ao: 0, contact: 0, film: 0 };

function grade(ctx: SectionCtx, o: Partial<{ exposure: number; bloom: number; vignette: number; contrast: number; grain: number; halation: number; saturation: number; aberration: number; ao: number; contact: number; film: number }>) {
  const g = ctx.cin.grade;
  g.exposure = o.exposure ?? 1;
  g.bloom = o.bloom ?? 0.38;
  g.vignette = o.vignette ?? 0.5;
  g.contrast = o.contrast ?? 1.1;
  g.grain = o.grain ?? 0.07;
  g.halation = o.halation ?? 0.3;
  g.saturation = o.saturation ?? 1.05;
  g.aberration = o.aberration ?? 0.5;
  g.ao = o.ao ?? LOOK.ao;
  g.aoAngle = LOOK.aoAngle;
  g.contact = o.contact ?? LOOK.contact;
  g.film = o.film ?? LOOK.film;
  g.lift = [0.006, 0.008, 0.01];
}

// ---------------------------------------------------------------- FACADE (split panel B, then full frame)
const FAC_RIG = (t: number, T: Times): RigSpec => {
  const O = OFF.facade;
  const answer = T.w('figured', 'answer');
  const lit = smooth(seg(t, answer - 0.02, answer + 0.3));
  // the alley lamp from the cut to the alley (on the output frame's time, like the camera; round 3: it switched on
  // 0.9 s into the alley shot, a one-frame jump of the whole frame's light, x2.3)
  const alley = FT >= T.w('figured', 'face') + CORNER_CUT;
  return {
    // a street-level flood behind the swarm: the pawns throw their shadows up the steps and the wall
    key: at(O, 10.5, 0.7, 9.5),
    aim: at(O, -0.6, 4.6, -0.6),
    keyCol: [1.0 * 2.0, 0.82 * 2.0, 0.6 * 2.0],
    cone: [0.24, 0.62],
    range: 26,
    fov: 50,
    far: 60,
    light: 0.35,
    glow: { pos: at(O, 0, 0.6, 7), col: [0.2 * 2.2, 0.42 * 2.2, 1.0 * 2.2], range: 5 },
    glow2: alley ? { pos: at(O, FAC.alleyLamp.x, FAC.alleyLamp.y, FAC.alleyLamp.z), col: [2.2, 1.3, 0.55], range: 4.5 } : { pos: at(O, FAC.bookWin.x, FAC.bookWin.y - 0.2, FAC.wallZ + 0.6), col: [1.6 * lit, 0.9 * lit, 0.35 * lit], range: 2.0 },
    back: [0.07, 0.17, 0.2],
    backDir: v3(0.4, 0.55, -1),
    rim: [0.03, 0.08, 0.1],
    amb: [0.012, 0.02, 0.024],
    fill: [0.012, 0.016, 0.02],
    fog: [0.008, 0.02, 0.022],
    fogD: 0.014,
  };
};
/** the camera on the street: low behind the swarm, craning up to the window and the frieze, then trucking to the corner */
function facadeCam(T: Times, t: number, portrait = false) {
  const O = OFF.facade;
  const f0 = T.w('figured', 'figured');
  const key = T.w('figured', 'key');
  const face = T.w('figured', 'face');
  // 1) low behind the swarm → one slow push over the whole line to a frame that holds the lit window ("answer key")
  // and the name ("Hugging Face") together → 2) up and over to the corner. (r1 dived in to the window in 1.3 s and
  // straight back out for the name: a yo-yo at 80 px a frame.)
  void key;
  const hug = T.w('figured', 'hugging');
  const u1 = easeInOutCubic(seg(t, f0 - 0.1, hug + 0.1));
  const M = portrait ? FACADE_MID_P : FACADE_MID;
  // the alley (picked on the output frame's time: a cut, never a one-frame dissolve)
  if (FT >= face + CORNER_CUT) {
    const A = portrait ? ALLEY_CAM_P : ALLEY_CAM;
    const d = smooth(seg(t, face + CORNER_CUT, T.cut.back)) * ALLEY_DRIFT;
    return { pos: at(O, A.pos[0], A.pos[1], A.pos[2] - d), tgt: at(O, A.tgt[0], A.tgt[1], A.tgt[2] - d) };
  }
  let pos = lerpV(at(O, 0.5, 1.9, 20.5), at(O, M.pos[0], M.pos[1], M.pos[2]), u1);
  const tgt = lerpV(at(O, 0.3, portrait ? FACADE_START_TGT_Y.p : FACADE_START_TGT_Y.l, 0), at(O, M.tgt[0], M.tgt[1], M.tgt[2]), u1);
  // before "Figured" the camera creeps (the split's street panel)
  if (t < f0) pos.z += (f0 - t) * 0.6;
  return { pos, tgt };
}

/** the swarm on the street: a marching block that pours round the right-hand corner after "Face" */
function posePawnsFacade(w: World, T: Times, t: number) {
  const face = T.w('figured', 'face');
  const go = face + 0.2;
  const cols = 35;
  w.pawns.pose(
    t,
    (i, s) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const jx = (pawnSeed(i, 1) - 0.5) * 0.3;
      const jz = (pawnSeed(i, 2) - 0.5) * 0.3;
      const march = Math.min(t, go) - 84;
      let x = (col - (cols - 1) / 2) * 0.42 + jx;
      let z = 4.0 + row * 0.42 + jz + Math.max(0, 6 - march * 1.6);
      s.yaw = Math.PI;
      s.scale = 0.42;
      // round the corner: each pawn sets off in turn (front rows, right side first)
      const delay = row * 0.07 + (cols - col) * 0.012 + pawnSeed(i, 3) * 0.15;
      const u = clamp01((t - go - delay) * CORNER_SPEED);
      if (u > 0) {
        const side = (col / cols - 0.5) * 2.2;
        const p0 = new THREE.Vector3(x, 0, z);
        const p1 = new THREE.Vector3(7.9 + side * 0.25, 0, 3.4 + side * 0.3);
        const p2 = new THREE.Vector3(8.9 + side * 0.4, 0, 0.6);
        const p3 = new THREE.Vector3(9.3 + side * 0.45, 0, -12.6);
        const k = easeInOutCubic(u);
        const q = k < 0.35 ? p0.clone().lerp(p1, k / 0.35) : k < 0.55 ? p1.clone().lerp(p2, (k - 0.35) / 0.2) : p2.clone().lerp(p3, (k - 0.55) / 0.45);
        const ahead = k < 0.35 ? p1.clone().sub(p0) : k < 0.55 ? p2.clone().sub(p1) : p3.clone().sub(p2);
        x = q.x;
        z = q.z;
        s.yaw = Math.atan2(ahead.x, ahead.z);
      }
      s.x = x;
      s.z = z;
      hopGait(s, i, t, { height: 0.07 });
      return true;
    },
    ATTACKERS,
  );
}

function poseFacade(ctx: SectionCtx, w: World, T: Times, t: number, camOnly = false) {
  const F = w.facade;
  const answer = T.w('figured', 'answer');
  const sitting = T.w('figured', 'sitting');
  const hug = T.w('figured', 'hugging');
  // the window lights like a lamp switched on (a stutter, then steady)
  const on = seg(t, answer - 0.02, answer + 0.25);
  const stut = on > 0 && on < 1 ? 0.55 + 0.45 * Math.sin(on * 40) : 1;
  F.book.u.uEmitGain.value = 0.95 * smooth(on) * stut;
  F.bookRoom.u.uEmitGain.value = 1.5 * smooth(on) * stut;
  // the banner drops on BANNER_WORD ("Figured": as the shot opens) and hangs under the name until the cut to the alley
  const bannerT = T.w('figured', BANNER_WORD);
  F.banner.u.uWipeY.value = 1 - easeOutExpo(seg(t, bannerT - BANNER_DROP.lead, bannerT - BANNER_DROP.lead + BANNER_DROP.dur));
  F.banner.u.uWave.value = 0.04 * hit(t, bannerT + BANNER_DROP.waveAt, BANNER_DROP.waveFor);
  F.banner.u.uWaveT.value = t;
  // the name lights on "Hugging": a neon stutter
  const n = seg(t, hug - 0.03, hug + 0.22);
  const flick = n <= 0 ? 0 : n >= 1 ? 1 : n < 0.3 ? 1 : n < 0.45 ? 0.15 : n < 0.6 ? 1 : n < 0.7 ? 0.4 : 1;
  F.frieze.u.uEmitGain.value = 2.2 * flick;
  if (camOnly) return;
  // the pawns are posed before rig() draws the key's shadow map, so their shadows are this sub-frame's, not the pose
  // of whatever frame was drawn before (round 9: every frame a pure function of film time)
  pawnsIn(w, w.roots.facade, v3(-0.3, 0.3, 1));
  // fainter floor pools, so a packed column reads as separate pawns, not one glowing river
  w.pawns.look.poolAmt = CORNER_POOL;
  posePawnsFacade(w, T, t);
  rig(ctx, w, t, FAC_RIG(t, T));
}

// ---------------------------------------------------------------- MAP (split panel A and the return)
function mapRig(t: number, T: Times, alarm: number, pool = false): RigSpec {
  const O = OFF.map;
  const L = MAP.lab;
  const beacon = t * 7;
  return {
    key: at(O, -3.6, 4.6, 3.6),
    aim: pool ? at(O, MAP_POOL.aim[0], MAP_POOL.aim[1], MAP_POOL.aim[2]) : at(O, 0.2, 0, 0),
    keyCol: [1.0 * 1.45, 0.84 * 1.45, 0.62 * 1.45],
    cone: pool ? [MAP_POOL.cone[0], MAP_POOL.cone[1]] : [0.42, 0.85],
    range: 12,
    fov: 82,
    far: 20,
    light: 0.25,
    spot: alarm > 0 ? { pos: at(O, L.x, 1.75, L.z + 0.45), dir: v3(Math.cos(beacon), -0.35, Math.sin(beacon)), col: [3 * alarm, 0.15 * alarm, 0.08 * alarm], cone: [0.3, 0.6], range: 4 } : undefined,
    glow: { pos: at(O, 0, 0.3, 0.6), col: [0.15, 0.3, 0.8], range: 3 },
    glow2: alarm > 0 ? { pos: at(O, L.x, 0.55, L.z + 0.05), col: [2.4 * alarm, 0.12 * alarm, 0.05 * alarm], range: 0.9 } : undefined,
    back: [0.03, 0.05, 0.06],
    rim: [0.02, 0.04, 0.05],
    amb: [0.018, 0.016, 0.014],
    fill: [0.03, 0.025, 0.02],
    fog: [0.004, 0.004, 0.005],
    fogD: 0.01,
  };
}
const mapPanelCam = (portrait: boolean) => (portrait ? { pos: at(OFF.map, -0.2, 6.0, 4.6), tgt: at(OFF.map, -0.3, 0, 0.1), fov: 46 } : { pos: at(OFF.map, -0.4, 5.0, 4.9), tgt: at(OFF.map, -0.45, 0, 0.15), fov: 50 });

/** the swarm on the map: the 500 who stayed, idle in the exam; the 700 streaming along a route */
function posePawnsMap(w: World, t: number, mode: 'out' | 'back', T: Times) {
  const M = w.map;
  const sc = 0.085;
  const turned = T.w('thenthey', 'turned');
  w.pawns.pose(
    t,
    (i, s) => {
      s.scale = sc;
      if (i >= ATTACKERS) {
        const p = M.inside(i - ATTACKERS);
        s.x = p.x;
        s.z = p.z;
        s.yaw = Math.PI * 0.5 + (pawnSeed(i, 4) - 0.5) * 1.5;
        return true;
      }
      if (mode === 'out') {
        // streaming out of the gate toward the library (looping, so the street is always full)
        const u = (((t - 80) * 0.075 + pawnSeed(i, 7)) % 1 + 1) % 1;
        const curve = M.out;
        const p = curve.getPointAt(u);
        const tg = curve.getTangentAt(u);
        const side = (pawnSeed(i, 9) - 0.5) * 0.17;
        s.x = p.x - tg.z * side;
        s.z = p.z + tg.x * side;
        s.yaw = Math.atan2(tg.x, tg.z);
      } else {
        // gathered at the library, then on "turned around" back along the other street into the lab
        const u = clamp01((t - turned + 0.05) * 1.25 - pawnSeed(i, 7) * 0.4);
        const curve = M.back;
        const p = curve.getPointAt(u);
        const tg = curve.getTangentAt(u);
        const side = (pawnSeed(i, 9) - 0.5) * 0.18;
        s.x = p.x - tg.z * side + (u <= 0 ? (pawnSeed(i, 11) - 0.5) * 0.5 : 0);
        s.z = p.z + tg.x * side + (u <= 0 ? (pawnSeed(i, 12) - 0.5) * 0.3 : 0);
        s.yaw = Math.atan2(tg.x, tg.z);
        if (u <= 0) s.yaw = lerp(-Math.PI * 0.6, Math.atan2(tg.x, tg.z), smooth(seg(t, turned - 0.15, turned + 0.15)));
        if (u >= 1) return false;
      }
      hopGait(s, i, t, { height: 0.012 });
      return true;
    },
    TOTAL,
  );
}

function poseMapSet(ctx: SectionCtx, w: World, T: Times, t: number, mode: 'out' | 'back') {
  const broke = T.w('thenthey', 'broke');
  const mach = T.w('thenthey', 'machines');
  const alarm = mode === 'back' ? smooth(seg(t, broke, broke + 0.25)) : 0;
  // posed before rig() draws the shadow map (see poseFacade): the shadows are this sub-frame's
  pawnsIn(w, w.roots.map, v3(-0.6, 0.7, 0.5));
  w.pawns.look.poolAmt = 0.4;
  w.pawns.look.poolSize = 1.2;
  posePawnsMap(w, t, mode, T);
  rig(ctx, w, t, mapRig(t, T, alarm, mode === 'back' && MAP_MAKE >= 2));
  w.map.beacon.u.uEmitGain.value = alarm > 0 ? alarm * (2.5 + 2.5 * Math.max(0, Math.sin(t * 22))) : 0;
  // the lab's servers: blue, then red on "broke into", brightest on "machines"
  const red = mode === 'back' ? smooth(seg(t, broke + 0.1, mach)) : 0;
  for (const r of w.map.labRacks) {
    r.emitCol.value.setRGB(lerp(0.3, 1.0, red), lerp(0.55, 0.1, red), lerp(1.0, 0.05, red));
    r.emitGain.value = 1.4 + 1.6 * red + 2 * hit(t, mach, 0.2) * red;
  }
}

// ---------------------------------------------------------------- SPLIT (two panels)
function poseSplit(ctx: SectionCtx, w: World, T: Times, sub: SubFrame) {
  const cin = ctx.cin;
  const t = sub.t;
  const Wd = cin.W;
  const Hd = cin.H;
  const open = easeInOutCubic(splitOpen(t, T));
  const gut = 14;
  // the panels: A left, B right (portrait: A top, B bottom); B opens to the full frame
  let a: [number, number, number, number];
  let b: [number, number, number, number];
  if (!cin.portrait) {
    const mid = Wd * 0.46;
    a = [56 - open * (mid + 60), 150, mid - gut / 2 - open * (mid + 60), Hd - 190];
    b = [lerp(mid + gut / 2, 0, open), lerp(150, 0, open), lerp(Wd - 56, Wd, open), lerp(Hd - 190, Hd, open)];
  } else {
    const mid = Hd * 0.44;
    a = [48, 200 - open * (mid + 40), Wd - 48, mid - gut / 2 - open * (mid + 40)];
    b = [lerp(48, 0, open), lerp(mid + gut / 2, 0, open), lerp(Wd - 48, Wd, open), lerp(Hd - 300, Hd, open)];
  }
  // panel A: the map
  show(w, 'map', 'facade');
  poseMapSet(ctx, w, T, t, 'out');
  const px = cin.scale;
  const mc = mapPanelCam(cin.portrait);
  w.panelA.render(cin.renderer, cin.scene, { pos: mc.pos, target: mc.tgt, fov: mc.fov, aperture: 0.01 }, (a[2] - a[0]) * px, (a[3] - a[1]) * px, sub.k, sub.n);
  // panel B: the street (a wider lens while it is a panel, the shot's own lens once it fills the frame)
  poseFacade(ctx, w, T, t);
  const fc = facadeCam(T, t, cin.portrait);
  const fovB = lerp(cin.portrait ? 58 : 46, cin.portrait ? 50 : 34, open);
  w.panelB.render(cin.renderer, cin.scene, { pos: fc.pos, target: fc.tgt, fov: fovB, aperture: lerp(0.015, 0.04, open) }, (b[2] - b[0]) * px, (b[3] - b[1]) * px, sub.k, sub.n);
  // the main camera looks at the two cards
  for (const g of Object.values(w.roots)) g.visible = false;
  w.screen.visible = true;
  cin.shot(OFF.screen, at(OFF.screen, 0, 0, -10), { fov: 30, aperture: 0 });
  cin.camera.updateMatrixWorld(true);
  w.panelA.place(cin.camera, Wd, Hd, 30, ...a, 10);
  w.panelB.place(cin.camera, Wd, Hd, 30, ...b, 9.9);
  ctx.cin.scene.background = new THREE.Color(0x070707);
  grade(ctx, { vignette: 0.35, contrast: 1.1 });
}

// ---------------------------------------------------------------- BACK (the loading door in cutaway)
function poseBack(ctx: SectionCtx, w: World, T: Times, t: number) {
  const cin = ctx.cin;
  const O = OFF.back;
  const B = w.back;
  show(w, 'back');
  const up = T.w('uploaded', 'uploaded');
  const booby = T.w('uploaded', 'boobytrapped');
  const slip = T.w('uploaded', 'slipped');
  const thr = T.w('uploaded', 'through');
  const bk = T.w('uploaded', 'back');
  // the crate along the belt: rolls up to the door, waits, slips through, stops at the machine
  const arrive = easeOutExpo(seg(t, T.cut.back, slip - 0.3)) * 0.92 + 0.08 * smooth(seg(t, T.cut.back, slip - 0.3));
  let cx = lerp(CRATE_FROM, -1.45, arrive);
  const through = easeInOutCubic(seg(t, slip, thr + 0.05));
  cx = lerp(cx, BACK.openX, through);
  const C = BACK.crate;
  B.crateRoot.position.set(cx, BACK.beltY, -1.0 + C.d / 2 - 0.5);
  B.crateRoot.rotation.z = -0.04 * hit(t, thr + 0.05, 0.12) * Math.sin((t - thr) * 30);
  // x-ray on "booby-trapped": the front slats ghost out, the spring and pawns show
  const xr = smooth(seg(t, booby - 0.05, booby + 0.2)) * (1 - smooth(seg(t, slip - 0.25, slip)));
  B.crate.mats[4].uniforms.uXray.value = xr;
  // the shutter lifts just before "slipped", drops behind
  const sh = smooth(seg(t, slip - 0.22, slip)) * (1 - smooth(seg(t, thr + 0.08, thr + 0.3)));
  B.shutter.mesh.position.y = sh * (BACK.doorH - 0.05);
  // the processing arm comes down on "through", the lid flips, the spring fires
  const armDown = easeOutBack(seg(t, thr - 0.05, thr + 0.12), 1.4);
  const armUp = smooth(seg(t, bk + 0.05, bk + 0.35));
  B.arm.rotation.z = lerp(BACK.armRest, BACK.armDown, armDown) * (1 - armUp) + BACK.armRest * armUp;
  const lidT = Math.max(0, t - thr - 0.14);
  const lidOn = lidT > 0 ? 1 : 0;
  B.lid.rotation.set(-lidOn * Math.min(1.2, lidT * 9), 0, lidOn * lidT * 7);
  B.lid.position.set(lidOn * lidT * 1.4, BACK.crate.h + lidOn * (lidT * 5.5 - 0.5 * 9 * lidT * lidT), -BACK.crate.d / 2);
  const fire = seg(t, thr + 0.16, thr + 0.28);
  B.spring.mesh.scale.y = 1 + 1.6 * easeOutBack(fire, 2.2);
  // the pawns inside: packed on the spring, then flung out into the room
  pawnsIn(w, w.roots.back, v3(0.4, 0.8, 0.5));
  w.pawns.look.poolAmt = 0.3;
  const crateW = B.crateRoot.position;
  const tFly = thr + 0.2;
  w.pawns.pose(
    t,
    (i, s) => {
      s.scale = 0.31;
      const gx = (i % 3) - 1;
      const gz = Math.floor(i / 3) % 3;
      const lx = gx * 0.3 + (pawnSeed(i, 1) - 0.5) * 0.05;
      const lz = (gz - 1) * 0.24;
      const base = new THREE.Vector3(crateW.x + lx, crateW.y + 0.12 + 0.5 * fire, crateW.z + lz);
      s.yaw = Math.PI * 0.5;
      const f = t - tFly - pawnSeed(i, 3) * 0.12;
      if (f > 0) {
        // a ballistic arc up and to the right, landing in the room and running off
        const vx = 1.6 + pawnSeed(i, 4) * 2.0;
        const vy = 3.6 + pawnSeed(i, 5) * 1.4;
        const g = 8.5;
        const ty = Math.min(f, (vy + Math.sqrt(vy * vy + 2 * g * (base.y - 0.02))) / g);
        let x = base.x + vx * ty;
        const y = Math.max(0.0, base.y + vy * ty - 0.5 * g * ty * ty);
        x += Math.max(0, f - ty) * 3.0;
        s.x = x;
        s.y = y;
        s.z = base.z + (pawnSeed(i, 6) - 0.5) * 1.6 * Math.min(1, f * 2);
        s.tilt = -0.4 * Math.sin(Math.min(1, f * 1.5) * Math.PI);
        s.glow = 1.6;
      } else {
        s.x = base.x;
        s.y = base.y;
        s.z = base.z;
        s.glow = 0.9 + 0.4 * xr;
      }
      return true;
    },
    9,
  );
  rig(ctx, w, t, {
    key: at(O, 2.55, 4.55, -0.55),
    aim: at(O, 2.8, 0.6, -0.9),
    keyCol: [1.0 * 3.0, 0.8 * 3.0, 0.55 * 3.0],
    cone: [0.55, 1.0],
    range: 7,
    fov: 120,
    far: 20,
    light: 0.3,
    spot: { pos: at(O, -5.5, 6, 3.5), dir: v3(0.45, -1, -0.6), col: [0.9, 1.5, 1.6], cone: [0.4, 0.8], range: 12 },
    glow: { pos: at(O, crateW.x, 1.4, crateW.z + 0.6), col: [0.25 * (xr + fire), 0.5 * (xr + fire), 1.2 * (xr + fire)], range: 2.2 },
    glow2: { pos: at(O, -1.0, 3.25, -0.1), col: [1.4, 0.75, 0.3], range: 2.2 },
    back: [0.05, 0.12, 0.14],
    rim: [0.03, 0.06, 0.08],
    amb: [0.02, 0.022, 0.024],
    fill: [0.015, 0.016, 0.018],
    fog: [0.006, 0.01, 0.012],
    fogD: 0.01,
  });
  // camera: locked on the crate while it arrives and the x-ray reads (a slow push), then a hard cut on "slipped"
  // to the processing room, held while the crate bursts through the shutter (r1 trucked 1.2 frame widths through
  // the wall in 0.7 s: a 300 px-a-frame whip)
  const P = cin.portrait;
  const go = FT >= slip - BACK_ROOM_CUT_LEAD ? 1 : 0;
  const push = go ? BACK_ROOM_DRIFT * seg(t, slip, T.cut.clock) : seg(t, T.cut.back, slip);
  const A = P ? BACK_CAM.portrait : BACK_CAM.landscape;
  const cx2 = lerp(A.door.x, A.room.x, go);
  const cy2 = lerp(A.door.y, A.room.y, go);
  const dist = (go ? A.room.d : A.door.d) - A.push * push;
  const fov = lerp(A.door.fov, A.room.fov, go);
  const crateZ = crateW.z;
  const pos = at(O, cx2, cy2 + 0.25 - 0.03 * kick(t, thr + 0.18, 0.18), crateZ + dist);
  const tgt = at(O, cx2, cy2, crateZ);
  cin.shot(pos, tgt, { fov, aperture: 0.06, focus: dist });
  // the near rail sits just inside the bottom of the frame (horizontal parallax only)
  {
    const d = pos.z - (O.z + BACK.railZ);
    const cyAt = pos.y + (tgt.y - pos.y) * (d / dist);
    const half = d * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    B.rail.position.y = cyAt - O.y - half * 0.84;
  }
  // the x-ray shows what's inside on "booby-trapped"; the tag flips over to say so on "file" (and swings as the crate moves)
  const fileT = T.w('uploaded', 'file');
  const flip = easeOutBack(seg(t, fileT - TAG_FLIP_LEAD, fileT - TAG_FLIP_LEAD + 0.3), 1.6);
  const vel = (lerp(CRATE_FROM, -1.45, easeOutExpo(seg(t + 0.03, T.cut.back, slip - 0.3))) - lerp(CRATE_FROM, -1.45, easeOutExpo(seg(t - 0.03, T.cut.back, slip - 0.3)))) / 0.06;
  B.tag.rotation.set(0, Math.PI * flip, 0.06 * Math.sin(t * 5) - Math.max(-0.3, Math.min(0.3, vel * 0.03)) + 0.12 * hit(t, thr + 0.05, 0.3) * Math.sin((t - thr) * 20));
  cin.scene.background = new THREE.Color(0x05090a);
  grade(ctx, { contrast: 1.12, vignette: 0.55 });
  void up;
}

// ---------------------------------------------------------------- CLOCK
function poseClock(ctx: SectionCtx, w: World, T: Times, t: number) {
  const cin = ctx.cin;
  const O = OFF.clock;
  const K = w.clock;
  show(w, 'clock');
  const th = T.w('thirteen', 'thirteen');
  const later = T.w('thirteen', 'later');
  const master = T.w('thirteen', 'master');
  const keysT = T.w('thirteen', 'keys');
  const hij = T.w('thirteen', 'hijacked');
  // elapsed hours: 0 → 13 between "Thirteen" and the end of "later"
  const e = 13 * easeInOutCubic(seg(t, th, later + 0.3));
  K.hour.rotation.z = -(e / 12) * Math.PI * 2;
  K.minute.rotation.z = -e * Math.PI * 2;
  K.second.rotation.z = -e * Math.PI * 2 * 6 - (t - th) * 6.28 * 0.2;
  const hh = Math.min(13, Math.floor(e + 1e-6));
  const mm = e >= 13 ? 0 : Math.floor((e % 1) * 60);
  const digs = [Math.floor(hh / 10), hh % 10, Math.floor(mm / 10), mm % 10];
  K.digits.forEach((d, i) => (d.u.uMap.value = K.digitTex[digs[i]]));
  // the keys fall tips first, land on "keys", hop, tip back against the book stack and settle (pivot: the middle
  // key's tip; KEYS_* at the top)
  const R = CLK.keysRest;
  const len = KEYS_TIP * KEYS_SCALE;
  const lean = Math.atan2(DESK.booksBehind, K.booksTop);
  const fall = seg(t, master - KEYS_FROM, keysT);
  const tau = t - keysT;
  let tipY = R.y;
  let lt = 0.04;
  let rz = 0.22 * (1 - fall) * Math.sin((t - master) * 9);
  if (tau < 0) tipY = lerp(R.y + KEYS_FALL_FROM, R.y, fall * fall);
  else {
    tipY = R.y + KEYS_BOUNCE * Math.max(0, Math.sin((Math.PI * tau) / 0.12)) * (tau < 0.12 ? 1 : 0);
    const v = clamp01(tau / KEYS_TIP_DUR);
    lt = lerp(0.04, lean, v * v);
    if (v >= 1) lt = lean - KEYS_KNOCK * Math.exp(-(tau - KEYS_TIP_DUR) * 9) * Math.abs(Math.sin((tau - KEYS_TIP_DUR) * 18));
    rz = 0.05 * smooth(clamp01(tau / 0.4)) + 0.1 * Math.sin(tau * 15) * Math.exp(-tau * 6);
  }
  K.keys.rotation.set(-lt, 0, rz);
  K.keys.position.set(R.x - len * Math.sin(rz), tipY + len * Math.cos(rz) * Math.cos(lt), R.z - len * Math.cos(rz) * Math.sin(lt));
  K.keys.visible = t > master - KEYS_FROM - 0.02;
  const near = smooth(clamp01(1 - (tipY - R.y) / 1.4));
  (K.contact.material as THREE.MeshBasicMaterial).opacity = K.keys.visible ? 0.55 * near : 0;
  // HIJACKED: the stamp slams, the cabinets go red, an alarm beacon sweeps
  const red = smooth(seg(t, hij - 0.02, hij + 0.12));
  for (const r of K.racks) {
    r.emitCol.value.setRGB(lerp(0.25, 1.0, red), lerp(0.5, 0.08, red), lerp(1.0, 0.04, red));
    r.emitGain.value = 1.4 + 2.2 * red + 3 * hit(t, hij, 0.15);
  }
  // camera: a slow push on the clock, a tilt down to the desk for the keys, a hit on HIJACKED
  const push = easeInOutCubic(seg(t, T.cut.clock, master));
  const tilt = smooth(seg(t, T.w('thirteen', 'held') - CLOCK_TILT_LEAD, keysT + CLOCK_TILT_SETTLE));
  const cx = cin.portrait ? 0 : 0.55;
  let pos = lerpV(at(O, cx + 0.3, 4.1, 10.6), at(O, cx + 0.1, 4.25, 9.0), push);
  let tgt = lerpV(at(O, cx, 4.2, -0.8), at(O, cx, 4.3, -0.8), push);
  const kx = R.x + (cin.portrait ? CLOCK_DESK_X.portrait : CLOCK_DESK_X.land);
  // portrait: a crane up to look down on the desk, so the keys land clear of the counter
  pos = lerpV(pos, cin.portrait ? at(O, kx, 6.6, 10.4) : at(O, kx, 3.4, 8.6), tilt);
  tgt = lerpV(tgt, cin.portrait ? at(O, kx - 0.05, 1.7, 1.6) : at(O, kx - 0.05, 1.95, 1.2), tilt);
  pos.y -= 0.05 * kick(t, keysT, 0.15) + 0.07 * kick(t, hij, 0.2);
  if (cin.portrait) {
    pos.z += 0.8;
    pos.y -= 0.4 * (1 - tilt);
    tgt.y -= 0.55 * (1 - tilt);
  }
  cin.shot(pos, tgt, { fov: cin.portrait ? 46 : 36, aperture: 0.06, focus: pos.distanceTo(at(O, R.x, R.y, R.z)) * tilt + pos.distanceTo(at(O, 0, 4.6, -0.85)) * (1 - tilt) });
  // the stamp rides in front of the camera
  const st = K.stamp;
  st.mesh.visible = t >= hij - 0.02;
  if (st.mesh.visible) {
    const s = easeOutBack(seg(t, hij - 0.02, hij + 0.14), 2.0);
    const fwd = tgt.clone().sub(pos).normalize();
    const d = 4.6;
    const upV = new THREE.Vector3(0, 1, 0).applyQuaternion(cin.camera.quaternion);
    st.mesh.position.copy(pos).addScaledVector(fwd, d).addScaledVector(upV, cin.portrait ? 0.55 : 0.5).sub(O);
    st.mesh.quaternion.copy(cin.camera.quaternion);
    st.mesh.rotateZ(-0.1);
    const k2 = (cin.portrait ? STAMP_K.port : STAMP_K.land) * lerp(1.7, 1, s);
    st.mesh.scale.set(k2, k2, 1);
  }
  const beacon = t * 6.5;
  rig(ctx, w, t, {
    key: at(O, -8.5, 9.5, 7),
    aim: at(O, 0.3, 3.4, -0.9),
    keyCol: [1.0 * 2.5, 0.86 * 2.5, 0.66 * 2.5],
    cone: [0.3, 0.6],
    range: 22,
    fov: 48,
    far: 40,
    light: 0.5,
    gobo: 0.85,
    goboFreq: 7,
    goboTilt: -0.25,
    spot: red > 0 ? { pos: at(O, 0, 7.8, 1.5), dir: v3(Math.cos(beacon) * 0.9, -0.6, Math.sin(beacon) * 0.5 - 0.3), col: [5 * red, 0.2 * red, 0.1 * red], cone: [0.25, 0.55], range: 14 } : undefined,
    glow: { pos: at(O, 0, 1.5, 0.6), col: [0.08 + 1.2 * red, 0.16, 0.4 * (1 - red)], range: 6 },
    // the banker's lamp on the desk: a warm pool on the blotter, the books and the keys
    lamp: { pos: K.bulb.clone().add(O), dir: LAMP_DIR.clone().setX(LAMP_DIR.x * Math.sign(CLK.keysRest.x - K.bulb.x)), col: LAMP_COL, cone: LAMP_CONE, range: LAMP_RANGE, floor: O.y + CLK.deskY - 0.01 },
    glow2: { pos: K.bulb.clone().add(O), col: LAMP_SPILL, range: 1.2 },
    back: [0.05, 0.1, 0.12],
    rim: [0.03, 0.06, 0.08],
    amb: [0.02, 0.022, 0.024],
    fill: [0.02, 0.022, 0.024],
    fog: [0.006, 0.01, 0.012],
    fogD: 0.012,
  });
  cin.scene.background = new THREE.Color(0x050808);
  grade(ctx, { contrast: 1.12, vignette: 0.55 });
}

// ---------------------------------------------------------------- MAP (the return, full frame)
function poseMapShot(ctx: SectionCtx, w: World, T: Times, t: number) {
  const cin = ctx.cin;
  const O = OFF.map;
  show(w, 'map');
  poseMapSet(ctx, w, T, t, 'back');
  const broke = T.w('thenthey', 'broke');
  const their = T.w('thenthey', 'their');
  const L = MAP.lab;
  const wide = { pos: at(O, 1.4, 4.9, 6.2), tgt: at(O, -0.2, 0, -0.1) };
  const push = easeInOutCubic(seg(t, T.cut.map, their + 0.45)) * MAP_PUSH_STOP;
  const close = { pos: at(O, L.x + 0.45, 1.05, L.z + 3.3), tgt: at(O, L.x + 0.05, 0.85, L.z + 0.2) };
  void broke;
  const pos = lerpV(wide.pos, close.pos, push);
  const tgt = lerpV(wide.tgt, close.tgt, push);
  // a slow drift before the push
  pos.x += (1 - push) * (t - T.cut.map) * 0.3;
  if (cin.portrait) pos.add(v3(0, 1.8 * (1 - push), 2.6 * (1 - push)));
  cin.shot(pos, tgt, { fov: cin.portrait ? 50 : 38, aperture: lerp(0.03, 0.012, push) });
  cin.scene.background = new THREE.Color(0x050403);
  grade(ctx, { contrast: 1.1, vignette: 0.55, ...(MAP_MAKE >= 1 ? {} : NO_LOOK) });
}

// ---------------------------------------------------------------- THE LAB (racks, board, rip, note)
function labRig(t: number, T: Times, w: World, o: { alarm: number; lamp: number; search: number; note: number }): RigSpec {
  const O = OFF.lab;
  const B = LAB.board;
  const beacon = t * 6.2;
  const noteC = notePos(w, 'world').add(v3(0, -LAB.noteH / 2, 0));
  const aim = lerpV(at(O, B.x, B.y - 0.15, B.z), noteC, o.note);
  const coneIn = lerp(0.33, 0.1, o.note);
  const coneOut = lerp(0.78, 0.3, o.note);
  const sweep = clamp01(o.search);
  const keep = 1 - o.note;
  const flashDir = lerpV(v3(0.05, -0.15, -1).normalize(), at(v3(0, 0, 0), B.x - 4.8, B.y - 0.1 - 2.6, B.z - 2.2).normalize(), smooth(sweep)).normalize();
  return {
    key: at(O, B.x - 0.95, B.y + 1.55, B.z + 1.25),
    aim,
    keyCol: [1.0 * 1.35 * o.lamp, 0.84 * 1.35 * o.lamp, 0.62 * 1.35 * o.lamp],
    cone: [coneIn, coneOut],
    range: 5,
    fov: 110,
    far: 20,
    light: 0.12,
    spot: o.search > 0 && o.search < 2
      ? { pos: at(O, 4.8, 2.6, 2.2), dir: flashDir, col: [1.6, 1.55, 1.4], cone: [0.045, 0.06], range: 30 }
      : o.alarm > 0
        ? { pos: at(O, 0, 3.3, LAB.rackZ + 0.9), dir: v3(Math.cos(beacon), -0.35, Math.abs(Math.sin(beacon)) * 0.8 + 0.2), col: [3.5 * o.alarm, 0.15 * o.alarm, 0.08 * o.alarm], cone: [0.3, 0.6], range: 9 }
        : undefined,
    glow: { pos: at(O, B.x, LAB.ledgeY + 0.3, LAB.ledgeZ + 0.2), col: [0.15 * keep, 0.32 * keep, 0.8 * keep], range: 1.6 },
    glow2: { pos: at(O, 0, 1.4, LAB.rackZ + 0.7), col: [1.4 * o.alarm, 0.07 * o.alarm, 0.03 * o.alarm], range: 1.3 },
    back: [0.03 * keep, 0.06 * keep, 0.07 * keep],
    rim: [0.03 * keep, 0.05 * keep, 0.06 * keep],
    amb: [0.012 * keep, 0.014 * keep, 0.016 * keep],
    fill: [0.01 * keep, 0.01 * keep, 0.012 * keep],
    fog: [0.004, 0.006, 0.007],
    fogD: 0.01,
  };
}

/** the single note's pin point (board space, or world) */
function notePos(w: World, space: 'board' | 'world') {
  const p = v3(LAB.noteAt.x, LAB.noteAt.y + LAB.noteH / 2, 0.06);
  if (space === 'board') return p;
  return p.add(LAB.board).add(OFF.lab);
}

function poseLab(ctx: SectionCtx, w: World, T: Times, t: number, shot: Shot) {
  const cin = ctx.cin;
  const O = OFF.lab;
  const Lb = w.lab;
  show(w, 'lab');
  const mach = T.w('thenthey', 'machines');
  const set = T.w('setup', 'set');
  const secret = T.w('setup', 'secret');
  const message = T.w('setup', 'message');
  const passing = T.w('setup', 'passing');
  const behind = T.w('setup', 'behind');
  const scenes = T.w('setup', 'scenes');
  const found = T.w('thelab', 'found');
  const wiped = T.w('thelab', 'wiped');
  const days = T.w('thelab', 'days');
  const built = T.w('thelab', 'built');
  const slick = T.w('thelab', 'slick');
  const wrote = T.w('thenone', 'wrote');
  const thisT = T.w('thenone', 'this');
  const others = T.w('thenone', 'others');
  const listen = T.w('thenone', 'listen');
  const quick = T.w('thenone', 'quick');
  // the racks: red from "machines", flaring on the word
  const red = smooth(seg(t, mach - 0.04, mach + 0.1));
  const noteFocus = smooth(seg(t, others - 0.2, listen + 0.15));
  const black = smooth(seg(t, listen - 0.1, quick + 0.3));
  for (const r of Lb.racks) {
    r.emitCol.value.setRGB(lerp(0.3, 1.0, red), lerp(0.55, 0.1, red), lerp(1.0, 0.05, red));
    r.emitGain.value = (1.4 + 1.2 * red + 3 * hit(t, mach, 0.18)) * (1 - black);
    r.dim.value = black * 0.95;
  }
  // the nameplate belongs to the racks shot (the camera is behind it afterwards)
  Lb.nameplate.mesh.visible = shot === 'racks';
  Lb.nameplate.u.uEmitGain.value = 1.5 + 1.5 * hit(t, mach, 0.25);
  // board A: rises on "Set up", fills from "message" to "scenes"; ripped on "wiped"
  setTimes(Lb.boardA, secret - 0.05, scenes + 0.1, 1e9, 1);
  const rise = easeOutBack(seg(t, set - 0.05, set + 0.3), 1.3);
  const rip = seg(t, wiped, wiped + 0.38);
  const A = Lb.boardA.root;
  A.visible = t < wiped + 0.8;
  A.position.copy(LAB.board).add(v3(0, -1.6 * (1 - rise), 0));
  if (rip > 0) {
    const r2 = easeInOutCubic(rip);
    A.position.add(v3(1.8 * r2, -3.6 * r2 * r2 + 0.25 * Math.sin(r2 * Math.PI), 0.6 * r2));
    A.rotation.set(0.3 * r2, 0, -0.9 * r2);
  } else A.rotation.set(0, 0, 0);
  Lb.boardA.notes.mat.uniforms.uT.value = t;
  Lb.boardA.notes.mat.uniforms.uFlutter.value = rip > 0 ? 1.5 : 0;
  Lb.boardA.stringMat.uniforms.uT.value = t;
  // board B springs up "in days", refilling fast
  const riseB = easeOutBack(seg(t, days + 0.02, built + 0.12), 1.7);
  const Bb = Lb.boardB.root;
  Bb.visible = t > days - 0.05;
  Bb.position.copy(LAB.board).add(v3(0, -2.4 * (1 - riseB), 0));
  setTimes(Lb.boardB, built - 0.05, slick + 0.1, 1e9, 2);
  Lb.boardB.notes.mat.uniforms.uT.value = t;
  Lb.boardB.notes.mat.uniforms.uDim.value = 0.96 * black + 0.45 * noteFocus * (1 - black);
  Lb.boardB.notes.mat.uniforms.uFlutter.value = 0;
  Lb.boardB.stringMat.uniforms.uT.value = t;
  Lb.boardB.stringMat.uniforms.uDim.value = Math.max(noteFocus, black);
  Lb.boardB.cork.u.uDim.value = 0.92 * black;
  Lb.boardA.cork.u.uDim.value = 0;
  // the hand: in from the top right along the arm's length, closes on the board's top edge, pauses, rips
  const ARM_ANG = -0.5;
  const ARM_L = 3.9;
  const down = easeOutExpo(seg(t, wiped - 0.5, wiped - 0.08));
  const hand = v3(LAB.board.x + 0.55, LAB.board.y + LAB.boardH / 2 - 0.05, LAB.board.z + 0.16);
  const along = v3(-Math.sin(ARM_ANG), Math.cos(ARM_ANG), 0).multiplyScalar(ARM_L);
  Lb.arm.visible = t > wiped - 0.52 && t < wiped + 0.9;
  Lb.arm.position.copy(hand).add(along).add(along.clone().multiplyScalar(0.75 * (1 - down)));
  Lb.arm.rotation.set(0, 0, ARM_ANG);
  if (rip > 0) {
    const r2 = easeInOutCubic(rip);
    Lb.arm.position.add(v3(1.8 * r2, -3.6 * r2 * r2, 0.6 * r2));
    Lb.arm.rotation.z = ARM_ANG - 0.5 * r2;
  }
  // the WIPED stamp on the bare wall
  const stampAt = (cut: typeof Lb.wiped, t0: number, t1: number, dy: number, rz: number) => {
    cut.mesh.visible = t >= t0 && t < t1;
    if (!cut.mesh.visible) return;
    const s2 = easeOutBack(seg(t, t0, t0 + 0.14), 2.2);
    const k = lerp(1.7, 1, s2) * (cin.portrait ? 0.78 : 1);
    cut.mesh.position.set(LAB.board.x, LAB.board.y + dy * LAB.boardH, LAB.board.z + 0.7);
    cut.mesh.rotation.set(0, 0, rz);
    cut.mesh.scale.set(k, k, 1);
  };
  stampAt(Lb.wiped, wiped + 0.2, days + 0.1, 0.0, 0.08);
  // the single note: carried up by one pawn, pinned on "this"
  const noteB = notePos(w, 'board');
  const pinT = thisT;
  const carry = easeInOutCubic(seg(t, wrote - 0.5, pinT));
  const ledgeP = v3(0.6, LAB.ledgeY - LAB.board.y + 0.62, 0.25);
  const np = lerpV(ledgeP, noteB, carry);
  np.y += 0.35 * Math.sin(carry * Math.PI);
  Lb.note.mesh.visible = shot === 'note' && t > wrote - 0.55;
  Lb.note.mesh.position.copy(np).add(LAB.board);
  Lb.note.mesh.rotation.set(0, 0, -0.035 + 0.12 * (1 - carry));
  Lb.note.u.uCurl.value = 0.25 * (1 - carry);
  Lb.note.u.uCurlY.value = -LAB.noteH * 0.5;
  const pinIn = easeOutBack(seg(t, pinT - 0.02, pinT + 0.1), 2.5);
  Lb.pin.mesh.visible = Lb.note.mesh.visible && pinIn > 0;
  Lb.pin.mesh.position.copy(noteB).add(LAB.board).add(v3(0, -0.04, 0.012 + 0.08 * (1 - pinIn)));
  Lb.pin.mesh.scale.setScalar(Math.max(0.01, pinIn));
  // the clamp lamp clicks on as the board goes up ("Set up")
  const lamp = smooth(seg(t, set + LAMP_ON[0], set + LAMP_ON[1])) * (!LAMP_EASED && t < set + 0.2 ? (Math.sin(t * 90) > 0 ? 1 : 0.4) : 1);
  Lb.lamp.u.uEmitGain.value = 2.4 * lamp;
  // pawns on the ledge: a line of them passing notes up (a hop wave), then turning to the one note
  pawnsIn(w, w.roots.lab, v3(-0.4, 0.8, 0.6));
  w.pawns.look.poolAmt = 0.45;
  w.pawns.look.poolSize = 1.3;
  w.pawns.look.brightness = 1.5 - 1.1 * black;
  const nP = 22;
  const carrier = 13;
  const notesTo = v3(LAB.noteAt.x, 0, LAB.ledgeZ);
  w.pawns.pose(
    t,
    (i, s) => {
      s.scale = 0.3;
      s.x = LAB.board.x - 1.75 + (i / (nP - 1)) * 3.5 + (pawnSeed(i, 1) - 0.5) * 0.06;
      s.z = LAB.ledgeZ - 0.12 + (pawnSeed(i, 2) - 0.5) * 0.1;
      s.y = LAB.ledgeY;
      s.yaw = Math.PI;
      // passing notes: a hop runs along the line, again and again
      if (t > passing - 0.3 && t < scenes + 0.6) {
        const ph = (t - passing) * 5 - i * 0.35;
        const hop = Math.max(0, Math.sin(ph * Math.PI)) * (ph > 0 ? 1 : 0);
        s.hop = 0.1 * hop;
      }
      // the carrier hops up with the note to the pin point and drops back
      if (i === carrier && shot === 'note') {
        const up = Math.sin(Math.PI * clamp01(carry)) * (carry < 1 ? 1 : 0);
        // it holds by the note a beat after pinning it (so you see who did it), then hops back down
        const back = smooth(seg(t, pinT + 0.35, pinT + 0.7));
        s.scale = 0.38;
        s.hot = 0.5 * (1 - back);
        const top = lerpV(v3(s.x, s.y, s.z), v3(noteB.x + LAB.board.x, noteB.y + LAB.board.y - LAB.noteH - 0.3, LAB.board.z + 0.2), carry * (1 - back));
        s.x = top.x;
        s.y = top.y + 0.2 * up;
        s.z = top.z;
        s.glow = 2.4 - back;
      }
      // the others turn to the note on "to the others"
      if (shot === 'note' && i !== carrier) {
        turnTo(s, i, t, { t0: others - 0.25, target: notesTo, stagger: 0.03 });
        s.glow = 1 + 0.4 * hit(t, others, 0.4);
      }
      return true;
    },
    nP,
  );
  // light
  const searchU = t >= found - 0.25 && t < wiped + 0.2 ? seg(t, found - 0.25, found + 0.15) : 0;
  rig(ctx, w, t, labRig(t, T, w, { alarm: red * (1 - noteFocus), lamp: shot === 'racks' ? 0 : lamp * (1 - 0.0 * black), search: searchU, note: noteFocus }));
  // camera
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let fov = cin.portrait ? 54 : 36;
  let ap = 0.04;
  let focus: number | undefined;
  const B = LAB.board;
  // the room in front of the racks (OUT) and behind them, near the board (IN)
  const OUTP = at(O, 0.08, 1.85, 1.35);
  const BOARD_C = at(O, B.x, B.y - 0.05, B.z);
  if (shot === 'racks') {
    const u = RACKS_TRAVEL * easeInOutCubic(seg(t, T.cut.racks, T.cut.board));
    pos = lerpV(at(O, -1.7, 1.15, 6.4), at(O, -0.6, 1.4, 4.6), u);
    tgt = lerpV(at(O, 0.4, 1.45, LAB.rackZ), at(O, 0.1, 1.55, LAB.rackZ), u);
    pos.y -= 0.04 * kick(t, mach, 0.2);
  } else if (shot === 'board') {
    // behind the racks, close on the board as it goes up and fills; on "behind the scenes" the
    // camera backs out through the gap in the rack row, so the red racks close in round the board
    const push = easeInOutCubic(seg(t, T.cut.board, behind - 0.2));
    const out = easeInOutCubic(seg(t, behind - 0.25, scenes + 0.25));
    pos = lerpV(at(O, 0.35, 1.95, -1.55), at(O, 0.12, 1.98, -1.95), push);
    pos = lerpV(pos, OUTP, out);
    tgt = lerpV(at(O, B.x + 0.1, B.y - 0.1 - (cin.portrait ? 0 : BOARD_TGT_DROP_L), B.z), BOARD_C, out);
    fov = lerp(cin.portrait ? 62 : 44, cin.portrait ? 58 : 40, out);
    focus = pos.distanceTo(BOARD_C);
    ap = 0.025;
  } else if (shot === 'rip') {
    pos = OUTP.clone();
    tgt = BOARD_C.clone();
    // a glance toward the flashlight's source and back on "found" (eased both ways: r1's sine started and stopped
    // dead, a pop each end); a dip on the rip
    tgt.x += RIP_GLANCE * (0.5 - 0.5 * Math.cos(2 * Math.PI * seg(t, found - 0.3, found + 0.6)));
    pos.y -= 0.05 * kick(t, wiped + 0.05, 0.25) + 0.03 * kick(t, built, 0.2);
    fov = cin.portrait ? 58 : 40;
    focus = pos.distanceTo(BOARD_C);
    ap = 0.025;
  } else {
    // the push-in on the one note, back through the gap: in close enough to watch the pawn pin it ("this"),
    // then into the note itself (ends on the break's framing: the note ~55% of the frame height)
    const nW = notePos(w, 'world').add(v3(0, -LAB.noteH / 2, 0));
    const p1 = easeInOutCubic(seg(t, T.cut.note, thisT + NOTE_PUSH_AFTER));
    const p2 = easeInOutCubic(seg(t, others - 0.15, T.end - 0.1));
    const endD = cin.portrait ? 1.72 : 2.24;
    const mid = nW.clone().add(v3(-0.05, 0.05, cin.portrait ? 4.4 : 3.6));
    const end = nW.clone().add(v3(0, 0, endD));
    pos = lerpV(lerpV(OUTP, mid, p1), end, p2);
    tgt = lerpV(lerpV(BOARD_C, nW.clone().add(v3(0, 0.1, 0)), p1), nW, p2);
    fov = lerp(lerp(cin.portrait ? 58 : 40, cin.portrait ? 50 : 36, p1), cin.portrait ? 40 : 30, p2);
    focus = pos.distanceTo(nW);
    ap = lerp(0.025, 0.018, p2);
  }
  cin.shot(pos, tgt, { fov, aperture: ap, focus });
  cin.scene.background = new THREE.Color(0x040606);
  grade(ctx, { contrast: 1.12, vignette: 0.55 + 0.25 * noteFocus, ...FILM_ONLY });
  void hit;
}

// ---------------------------------------------------------------- HUD
const typeOn = (s: string, t: number, t0: number, cps = 60) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps)));

function chip(c: CanvasRenderingContext2D, x: number, y: number, label: string, sub: string | null, a: number, col = HUD.bone, k = 1, align: 'left' | 'right' = 'left', subW = Infinity) {
  if (a <= 0.01) return;
  // never under the HUD floor (hud-type.ts: the label at body, the sub-line at fine; sweep 7, they were 15 / 13 px)
  const lp = Math.round(Math.max(15 * k, HUD_TYPE.body));
  const sp = Math.round(Math.max(13 * k, HUD_TYPE.fine));
  const s = lp / 15;
  c.save();
  c.globalAlpha = a;
  mono(c, lp, 500);
  const tw = c.measureText(label).width;
  const pd = 9 * s;
  const bx = align === 'left' ? x : x - tw - pd * 2;
  c.fillStyle = col;
  c.fillRect(bx, y - 14 * s, tw + pd * 2, 22 * s);
  c.fillStyle = '#05070b';
  c.fillText(label, bx + pd, y + 3 * s);
  if (sub) {
    mono(c, sp, 400);
    // the sub-line wraps (at spaces) to subW
    const rows = wrapHud(c, [sub], subW);
    const sw = Math.max(...rows.map((r) => c.measureText(r).width));
    const sx = align === 'left' ? x : x - sw;
    const y0 = y + 14 * s;
    hudBacking(c, sx, y0, sx + sw, y0 + sp * 1.1 + (rows.length - 1) * sp * HUD_TYPE.lead);
    c.fillStyle = HUD.bone;
    c.textAlign = 'left';
    rows.forEach((r, i) => c.fillText(r, align === 'left' ? sx : x - c.measureText(r).width, y0 + sp * 0.95 + i * sp * HUD_TYPE.lead));
  }
  c.restore();
}

function leader(c: CanvasRenderingContext2D, x: number, y: number, lx: number, ly: number, a: number, col = HUD.bone) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = col;
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(x, y, 12, 0, Math.PI * 2);
  c.moveTo(x + Math.sign(lx - x) * 9, y + Math.sign(ly - y) * 9);
  c.lineTo(lx, ly);
  c.stroke();
  c.restore();
}

/** where the top HUD's receipts end (design px), set by hudDraw each frame: a shot's own receipt goes under them */
let receiptsEnd = 0;

/** a shot's own receipt: under the verse's receipts (16:9 top right; 9:16 under the slate), at HUD_TYPE.body */
function receipt(c: CanvasRenderingContext2D, cin: SectionCtx['cin'], s: string, a: number, _k: number) {
  if (a <= 0.01) return;
  const P = cin.portrait;
  c.save();
  c.globalAlpha = a;
  c.textAlign = P ? 'left' : 'right';
  mono(c, HUD_TYPE.body, 400);
  c.fillStyle = HUD.bone;
  wrapHud(c, [s], hudWrap(cin.W, P)).forEach((r, i) => c.fillText(r, P ? 64 : cin.W - 64, receiptsEnd + 6 + i * HUD_TYPE.body * HUD_TYPE.lead));
  c.restore();
}

function hudDraw(ctx: SectionCtx, w: World, T: Times, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const P = cin.portrait;
  const M = P ? 64 : 64;
  const shot = shotAt(T, t);
  const k = P ? 1.25 : 1;
  // a soft dark band under the top HUD, so the slate and receipts read over bright paper (deeper for the HUD's phone
  // sizes, hud-type.ts: was P 230 / L 150)
  const band = P ? 420 : 300;
  const gb = c.createLinearGradient(0, 0, 0, band);
  gb.addColorStop(0, 'rgba(3,4,6,0.55)');
  gb.addColorStop(1, 'rgba(3,4,6,0)');
  c.fillStyle = gb;
  c.fillRect(0, 0, cin.W, band);
  // the read-along over the map's pale paper (sweep 8: the unsung words read grey on tan, 2:1)
  if (shot === 'map') lyricBand(c, cin.W, cin.H, P, P ? MAP_LYRIC_BAND : MAP_LYRIC_BAND_L);
  // the facade's ground ended at the cut to the alley while the alley had no line; with its own line it stays (SITE_LINE)
  const alley = !SITE_LINE && shot === 'facade' && t >= T.w('figured', 'face') + CORNER_CUT;
  if (P && !alley) lyricGround(c, cin.W, cin.H, GROUND_P[shot]);
  const groundL = !P && GROUND_L_ON && !alley ? GROUND_L[shot] : undefined;
  if (groundL) {
    const quick = T.w('thenone', 'quick');
    const stay = shot === 'note' ? 1 - smooth(seg(t, quick + NOTE_GROUND_OUT_L[0], quick + NOTE_GROUND_OUT_L[1])) : 1;
    lyricGround(c, cin.W, cin.H, groundL.a * stay, groundL.top);
  }
  if (!P && shot === 'clock') {
    const down = smooth(seg(t, T.w('thirteen', 'held') - CLOCK_TILT_LEAD, T.w('thirteen', 'keys') + CLOCK_TILT_SETTLE));
    lyricGround(c, cin.W, cin.H, DESK_GROUND_L.a * down, DESK_GROUND_L.top);
  }
  frameMarks(c, cin.W, cin.H, 0.45);
  // slate + chapter, top left, at the HUD's phone sizes (hud-type.ts)
  const slateY = P ? 110 : 66;
  const lead = HUD_TYPE.lead;
  // the receipts' rows (16:9 top right; 9:16 under the slate, where a right-hand block would run into it)
  mono(c, HUD_TYPE.body, 400);
  const recRows = wrapHud(c, [V2.receipt[1], V2.conditions], hudWrap(cin.W, P));
  const recY0 = P ? slateY + HUD_TYPE.fine * lead * 2 + 14 : slateY;
  const recEnd = recY0 + HUD_TYPE.body * lead * (1 + recRows.length);
  // soft dark cards behind the slate and the receipts, so they read over the clock face and the bright facade
  const recW = Math.max(...recRows.map((r) => c.measureText(r).width));
  mono(c, HUD_TYPE.fine, 500);
  const slateW = Math.max(c.measureText(SHARED.slate).width, c.measureText(V2.chapter).width);
  const capTop = (y: number, px: number) => y - px * 0.8;
  if (P) hudBacking(c, M, capTop(slateY, HUD_TYPE.fine), M + Math.max(slateW, recW), recEnd - HUD_TYPE.body * (lead - 0.25));
  else {
    hudBacking(c, M, capTop(slateY, HUD_TYPE.fine), M + slateW, slateY + HUD_TYPE.fine * lead + HUD_TYPE.fine * 0.25);
    hudBacking(c, cin.W - M - recW, capTop(recY0, HUD_TYPE.body), cin.W - M, recEnd - HUD_TYPE.body * (lead - 0.25));
  }
  c.save();
  mono(c, HUD_TYPE.fine, 500);
  c.fillStyle = HUD.bone;
  c.fillText(SHARED.slate, M, slateY);
  mono(c, HUD_TYPE.fine, 400);
  c.fillStyle = HUD.dim;
  c.fillText(V2.chapter, M, slateY + HUD_TYPE.fine * lead);
  c.restore();
  // the receipts: 16:9 top right; 9:16 under the slate (at these sizes a right-hand block would run into it)
  c.save();
  c.textAlign = P ? 'left' : 'right';
  const rx = P ? M : cin.W - M;
  let ry = recY0;
  mono(c, HUD_TYPE.body, 500);
  c.fillStyle = HUD.red;
  c.fillText(V2.receipt[0], rx, ry);
  ry += HUD_TYPE.body * lead;
  mono(c, HUD_TYPE.body, 400);
  c.fillStyle = HUD.bone;
  for (const r of recRows) {
    c.fillText(r, rx, ry);
    ry += HUD_TYPE.body * lead;
  }
  receiptsEnd = ry;
  c.restore();

  if (shot === 'facade') {
    const face = T.w('figured', 'face');
    // the attackers' counter as they round the corner
    const go = face + 0.4;
    const ca = smooth(seg(t, go, go + 0.3));
    if (ca > 0.01) {
      const n = Math.round(ATTACKERS * easeOutExpo(seg(t, go, go + 1.2)));
      const x = P ? M : M;
      // 9:16 sits above the read-along's band (at H - 380 it faded in under the last of "…sitting on Hugging Face",
      // the two overlapping, 87.9-88.4)
      const y = cin.H - (P ? ATTACKERS_UP_P : ATTACKERS_UP_L);
      c.save();
      c.globalAlpha = ca;
      const tag = P && SITE_LINE && ATTACKERS_TAG_P.on;
      const labelPx = Math.max(Math.round(12 * k), HUD_TYPE.fine);
      const valuePx = Math.round(34 * k);
      if (tag) {
        // the card behind the pair, from the label's cap top to the number's baseline (ATTACKERS_TAG_P)
        mono(c, labelPx, 500);
        const wl = c.measureText(V2.facade.attackers.label).width;
        mono(c, valuePx, 300);
        const wv = c.measureText(V2.facade.attackers.value(ATTACKERS.toLocaleString('en-US'))).width;
        hudBacking(c, x, y - labelPx * 0.8, x + Math.max(wl, wv), y + 40 * k + 2, ATTACKERS_TAG_P.card);
      }
      mono(c, labelPx, 500);
      c.fillStyle = tag ? ATTACKERS_TAG_P.label : HUD.blue;
      c.fillText(V2.facade.attackers.label, x, y);
      mono(c, valuePx, 300);
      c.fillStyle = HUD.bone;
      c.fillText(V2.facade.attackers.value(n.toLocaleString('en-US')), x, y + 40 * k);
      c.restore();
    }
    // the black wipe into the back door
    const wp = seg(t, T.cut.back - WIPE_LEAD, T.cut.back);
    if (wp > 0) {
      c.save();
      c.fillStyle = '#050505';
      c.fillRect(cin.W * (1 - easeInOutCubic(wp)), 0, cin.W, cin.H);
      c.restore();
    }
  }
  if (shot === 'back') {
    // in on "slipped", with the cut to the processing room: on "file" its two rows stacked down over the door shot's
    // UPLOADS sign (16:9 top right, 91.7-92.2)
    const slipped = T.w('uploaded', 'slipped');
    receipt(c, cin, V2.back.receipt, smooth(seg(t, slipped, slipped + 0.3)), k);
  }
  if (shot === 'clock') {
    const keysT = T.w('thirteen', 'keys');
    const hij = T.w('thirteen', 'hijacked');
    w.clock.keys.updateMatrixWorld(true);
    const kp = cin.project(w.clock.keys.localToWorld(v3(0, -0.31, 0)));
    const ka = smooth(seg(t, keysT + 0.05, keysT + 0.3));
    if (kp.visible && ka > 0.01) {
      // to the right of the ring (sweep 7: the lamp stands to the left); 9:16 sets it against the right margin and
      // wraps its sub-line clear of the ring
      if (P) {
        const rx = cin.W - M;
        const ly = kp.y + 40;
        mono(c, Math.max(Math.round(15 * k), HUD_TYPE.body), 500);
        const lw = c.measureText(V2.clock.admin.label).width + 2 * 9 * (Math.max(15 * k, HUD_TYPE.body) / 15);
        leader(c, kp.x, kp.y, rx - lw - 6, ly, ka);
        chip(c, rx, ly, V2.clock.admin.label, V2.clock.admin.sub, ka, HUD.bone, k, 'right', rx - kp.x - 90);
      } else {
        const lx = kp.x + 300;
        const ly = kp.y + 40;
        leader(c, kp.x, kp.y, lx, ly, ka);
        chip(c, lx + 8, ly, V2.clock.admin.label, V2.clock.admin.sub, ka, HUD.bone, k, 'left', cin.W - M - lx - 8);
      }
    }
    receipt(c, cin, V2.clock.caught, smooth(seg(t, hij + 0.15, hij + 0.4)), k);
  }
  if (shot === 'board' || shot === 'rip') {
    const message = T.w('setup', 'message');
    const scenes = T.w('setup', 'scenes');
    const built = T.w('thelab', 'built');
    const slick = T.w('thelab', 'slick');
    const wiped = T.w('thelab', 'wiped');
    // the counter: grows with the notes, slams 70,000+ on "scenes"; empties on the rip; refills
    let n = 0;
    let final = false;
    if (t < wiped + RIP_COUNT_LAG) {
      const u = seg(t, T.w('setup', 'secret'), scenes);
      n = Math.round(70000 * Math.pow(u, 1.8));
      final = t >= scenes;
    } else if (t > built) {
      const u = seg(t, built, slick + 0.1);
      n = Math.round(70000 * Math.pow(u, 1.8));
      final = t >= slick + 0.1;
    }
    const a = smooth(seg(t, T.w('setup', 'secret') - 0.2, T.w('setup', 'secret') + 0.1));
    const x = M;
    const y = P ? cin.H * 0.2 : 170;
    c.save();
    c.globalAlpha = a;
    if (final) {
      const s = 1 + 0.3 * Math.exp(-(t - (t < wiped + RIP_COUNT_LAG ? scenes : slick + 0.1)) / 0.08);
      c.save();
      c.translate(x, y + 46 * k);
      c.scale(s, s);
      mono(c, Math.round(34 * k), 500);
      c.fillStyle = HUD.bone;
      c.fillText(V2.board.final, 0, 0);
      c.restore();
    } else {
      mono(c, Math.round(34 * k), 300);
      c.fillStyle = HUD.bone;
      c.fillText(V2.board.count(n.toLocaleString('en-US')), x, y + 46 * k);
    }
    c.restore();
  }
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    const t0 = performance.now();
    await ensureFonts();
    const U = rigUniforms();
    const facade = buildFacade(U);
    const back = buildBack(U, ctx.cin.portrait);
    const clock = buildClock(U, ctx.cin.portrait);
    const map = buildMap(U);
    const lab = buildLab(U, ctx.cin.portrait);
    const roots = { facade: new THREE.Group(), back: new THREE.Group(), clock: new THREE.Group(), map: new THREE.Group(), lab: new THREE.Group() };
    roots.facade.add(facade.group);
    roots.back.add(back.group);
    roots.clock.add(clock.group);
    roots.map.add(map.group);
    roots.lab.add(lab.group);
    for (const [k2, g] of Object.entries(roots)) {
      g.position.copy(OFF[k2 as keyof typeof roots]);
      ctx.group.add(g);
    }
    const pawns = new Pawns({ count: TOTAL, beams: false, pools: true });
    pawns.group.add(pawnShadowTwin(U, pawns.mesh));
    const pw = ctx.cin.pxW;
    const ph = ctx.cin.pxH;
    const panelA = new Panel(pw, ph);
    const panelB = new Panel(pw, ph);
    const screen = new THREE.Group();
    screen.add(panelA.quad, panelB.quad);
    ctx.group.add(screen);
    W = { U, shadow: new KeyShadow(U, 2048), facade, back, clock, map, lab, roots, pawns, panelA, panelB, screen };
    TT = timesFor(ctx);
    console.warn(`[gh v2] setup ${(performance.now() - t0).toFixed(0)} ms`);
  },
  update(ctx, sub) {
    if (!W || !TT) return;
    const t = sub.t;
    // the shot is picked by the output frame's time (a cut never splits a frame's sub-frames into a one-frame
    // dissolve); every move inside it runs on the sub-frame's time
    FT = sub.frameT;
    const shot = shotAt(TT, sub.frameT);
    if (shot === 'split') poseSplit(ctx, W, TT, sub);
    else if (shot === 'facade') {
      show(W, 'facade');
      poseFacade(ctx, W, TT, t);
      const fc = facadeCam(TT, t, ctx.cin.portrait);
      ctx.cin.shot(fc.pos, fc.tgt, { fov: ctx.cin.portrait ? 50 : 34, aperture: 0.05 });
      ctx.cin.scene.background = new THREE.Color(0x05090a);
      grade(ctx, { contrast: 1.12, vignette: 0.5 });
    } else if (shot === 'back') poseBack(ctx, W, TT, t);
    else if (shot === 'clock') poseClock(ctx, W, TT, t);
    else if (shot === 'map') poseMapShot(ctx, W, TT, t);
    else poseLab(ctx, W, TT, t, shot);
  },
  hud(ctx, t) {
    if (!W || !TT) return;
    hudDraw(ctx, W, TT, t);
  },
  samples(_ctx, t) {
    return TT ? SAMPLES[shotAt(TT, t)] : 8;
  },
  shutter(_ctx, t) {
    if (!TT) return 0.5;
    const s = shotAt(TT, t);
    // short shutter while the swarm pours round the corner (pawns read as pawns, not a river)
    if (s === 'facade' && t > TT.w('figured', 'face') + CORNER_AT) return CORNER_SHUTTER;
    // and while the camera trucks through the wall after the crate
    if (s === 'back' && t > TT.w('uploaded', 'slipped') - 0.1 && t < TT.w('uploaded', 'through') + 0.2) return 0.3;
    return SHUTTER[s];
  },
  lyrics(ctx, t) {
    const P = ctx.cin.portrait;
    if (!TT) return { place: P ? 0.84 : 0.86, theme: 'night' };
    const s = shotAt(TT, t);
    const pulse = LYRIC_PULSE * ctx.clock.audio.kickP(t, 0.12);
    // the map's line ("...their own lab's machines") goes by the cut to the message board instead of fading over the
    // shelf of pawns (BOARD_GONE); keyed to the cut, and only just after it (BOARD_GONE_FOR) so no later line is cut short
    const gone = BOARD_GONE && t < TT.cut.board + BOARD_GONE_FOR ? { goneBy: TT.cut.board } : {};
    if (s === 'split') return { place: P ? 0.86 : 0.9, theme: 'night', width: P ? 0.86 : 0.9, pulse, ...gone };
    return { place: P ? 0.84 : 0.87, theme: 'night', width: P ? 0.86 : 0.9, pulse, ...gone };
  },
};
export default section;
