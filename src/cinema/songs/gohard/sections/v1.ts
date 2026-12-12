import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { setText, whenSynced, type Text3D } from '../../../kit/text3d.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, clamp01, path } from '../../../kit/anim.ts';
import { crane, kick } from './stage-anim.ts';
import { easeIO, minJerk } from '../../../kit/motion.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Pawns, hopGait, turnTo, study, pawnSeed, type PawnState } from '../../../heroes/gh-pawns.ts';
import { Vault, applyEnv } from '../../../heroes/gh-vault.ts';
import { OpenWeb } from '../../../heroes/gh-web.ts';
import { ChessLights, ChessPiece, SpotBeam, attachStudio, lookFlag } from '../../../heroes/gh-chess.ts';
import { LabSet } from './v1-lab.ts';
import { Placard, slate, chip, lyricBand, conditionsPlate as condPlate, INK, CREAM, RED, MUSTARD } from './v1-hud.ts';
import { lyricGround, GROUND_ON, GROUND_L_ON } from './hud-type.ts';
import { hudWrap } from './hud-type.ts';
import { v1Times, type V1Times } from './v1-time.ts';
import { SHARED, V1 } from '../copy.ts';

/**
 * VERSE 1 · 38.45–62.04 · "The vault" (builder C). Storyboard: docs/storyboard-04.md
 * (VERSE 1). The documented July 2026 breakout (brief "2026 update" + METR), told
 * as a Saul Bass caper. Heroes: gh-pawns.ts (the 1,200 agents), gh-vault.ts (the
 * sandbox, the pipe, the crack, the safes) and gh-web.ts (the open web: No. 01's Earth).
 *
 * Shots (each cuts CUT_LEAD before its line's first word; B ends on the slam):
 *   A  38.45–42.54  the lab at night, the title card            "Summer twenty-six, OpenAI runs an exam"      (v1-lab.ts)
 *   B  42.54–45.36  1,200 pawns march in through the arch; the counter;
 *                   THE EXAM plate on the safes; the door rolls shut  "Twelve hundred AI agents: 'hack this code if you can'"
 *   C  45.36–48.06  inside: the wheel spins, the bolts shoot             "Sealed in a sandbox, a room with no internet at all"
 *   D  48.06–50.90  the one pipe lights; a crate drops; over the wall to
 *                   the TOOLS kiosk                                      "Just one little pipe for downloading tools through the wall"
 *   E  50.90–53.74  the safes; a spotlight finds the one with no keyhole:
 *                   NO KEYHOLE plate; THE CONDITIONS receipt            "Some of the puzzles looked impossible, no way to win"
 *   F  53.74–56.56  a normal program (an ordinary cream pawn) bumps the
 *                   blank safe, shakes its head, tips over               "Normal program hits that wall, says 'can't be done,' gives in"
 *   G  56.56–59.50  all 1,200 turn to the pipe at once, lean in; the
 *                   hairline crack glows: ZERO-DAY                       "Not these. They studied that pipe, found a crack no human knew"
 *   H  59.50–62.04  they pour into the crack as light; out of the slit beside
 *                   the pipe, one jet splays into comets over the night Earth  "Squeezed out to the open web. Now watch what they do"
 * Words: copy.ts V1. Word times: v1-time.ts. Edit map: ../EDIT.md (Verse 1).
 */

// ---------------------------------------------------------------- tweakables
/** a shot cuts this long before its line's first word */
const CUT_LEAD = 0.1;
/** shot C starts this long after "Sealed" (the cut is on the slam) */
const SLAM_CUT = 0.04;
/** the agents' size (matches gh-chess pieces: a pawn 0.64 tall) */
const PS = 0.64;
/** the march: speed (units/s), deceleration time (s); the last row crosses the door on "agents" */
const MARCH_V = 6.75;
const MARCH_DECEL = 0.8;
/** the door: seconds it rolls before it slams on "Sealed" */
const DOOR_ROLL = 1.15;
/** shutter while the door rolls and slams (fraction of a frame) */
const DOOR_SHUTTER = 0.22;
/** where the door waits (x) before it rolls: just off the right of shot B's frame */
const DOOR_PARK = 36;
/** bolts shoot this long after "sandbox" starts */
const BOLT_LAG = 0.0;
/** 16:9: the REAL EVENT receipt has faded out this long after "hundred" (s), before the AI AGENTS counter rises into
 *  the top left, where the receipt covered the count's first digits ("160 / 1,200", 43.5-45.0); 9:16 keeps it to the
 *  end of shot B */
const RECEIPT_OUT_L = 0.3;
/** the counter plate: the count and "/ 1,200" sit as one centred pair this far (units) apart, under the AI AGENTS
 * label (COUNTER_LINE_GAP below its ink), all kept COUNTER_PAD (sides) / COUNTER_PAD_Y (top, bottom) inside the plate */
const COUNTER_GAP = 0.4;
const COUNTER_LINE_GAP = 0.16;
const COUNTER_PAD = 0.45;
const COUNTER_PAD_Y = 0.22;
/** placard leads (s before their word) */
const EXAM_LEAD = 0.02;
const ZERO_LEAD = 0.14;
/** the ZERO-DAY plate on the side wall in 16:9: height, along the wall (+z = frame right), size */
const ZERO_L = { y: 4.75, z: -0.53, scale: 0.74 };
/** the pour (sweep 9): departures spread over this long (nearest first), so the stream is still pouring at the cut */
const POUR_SPREAD = 1.7;
/** a pawn's inner light by the time it reaches the crack (1 = alive, as on the floor) */
const POUR_GLOW = 2.0;
/** the pour's lanes and motion (world units; the wall's inner face is x = pipeWallIn.x):
 *  v0, acc  each pawn glides off at v0 (units/s) and speeds up at acc (units/s^2): the drain starts gently
 *  merge    where the lanes meet on the floor: this far in from the wall, this far along it (+z, toward the lens) from
 *           the pipe, so the ribbon passes clear of the pipe and its tray
 *  mergeW   the ribbon's width at the merge (each pawn keeps its side of the crowd); reach: the crowd's half width
 *           that maps onto it
 *  enter    the crack entry: off the wall's face (x), up (y) and along (z) from where the pipe goes through
 *  crackW   how far the entries spread along the crack
 *  floorBend  how far back from the merge the floor curve turns into the ribbon's direction (fraction of its run)
 *  lift, into, under  the rise's shape: it leaves the floor `lift` toward the wall, and comes into the crack from
 *           `into` in front of the wall and `under` below it
 *  shrink   a pawn's size at the crack (1 = its size on the floor), over the last shrinkOver units of floor and the rise
 *  lean, tip  lean into the glide; tip forward with the climb (fraction of the slope)
 *  stretch  a little streak along the climb (1 + stretch at the crack) */
const POUR = {
  v0: 2.2,
  acc: 30,
  merge: { x: 1.3, z: 1.55 },
  mergeW: 1.6,
  reach: 12,
  enter: { x: 0.1, y: -0.05, z: 0.34 },
  crackW: 0.5,
  floorBend: 0.45,
  lift: 0.9,
  into: 0.35,
  under: 1.1,
  shrink: 0.3,
  shrinkOver: 3,
  lean: 0.12,
  tip: 0.6,
  stretch: 0.7,
};
/** the open web (heroes/gh-web.ts): No. 01's engraved Earth under the vault, radius (units) and where the vault
 *  stands (lon, lat: the night Pacific off California); world -z points to WEB_BEARING (degrees from north) */
const WEB_R = 450;
const VAULT_LL: [number, number] = [-127.0, 36.6];
const WEB_BEARING = 50;
/** the jet: the first agent leaves the slit beside the pipe this long after "Squeezed" (s); comets start at JET_V0
 *  (units/s) and accelerate at JET_ACC, one every JET_GAP s on each route (so the stream is still pouring at the cut) */
const JET_LEAD = 0.26;
const JET_V0 = 22;
const JET_ACC = 150;
const JET_GAP = 0.2;
/** the jet leaves the slit in this direction (world: out over the pipe, rising) and runs together this far (units) */
const JET_DIR = { x: 1, y: 0.95, z: 0.3 };
const JET_RUN = 13;
/** the jet's light on the outside (H2, sweep 7 pass 5): a cool point `at` units up the jet from the slit lights the
 *  hull's plates and rivets, the plinth, the kiosk and the footing (only those outside parts take it: gh-vault `jetLit`),
 *  and the surf under it (`surf`: gh-web SURF); on with the cut to H2, as the jet is already pouring */
const JET_LIGHT = { at: 4.5, color: 0xcfe0ff, power: 260, range: 40, surf: 1 };
/** the night's light on the open web (world directions): the moon over the camera's left shoulder, the sun just under
 *  the horizon ahead (the dawn line on the limb) */
const WEB_MOON = { x: -0.45, y: 0.62, z: 0.64 };
const WEB_SUN = { x: 0.25, y: -0.06, z: -1 };
/** the planet's air (1 = No. 01's): a thinner haze over the sea near the vault */
const WEB_ATMO = 0.7;
/** the moonlight on the planet: the land's bone engraving reads from orbit (No. 01 uses 0.9-1) */
const WEB_MOON_I = 1.6;
/** base grade (shots add to it) */
const GRADE = { exposure: 1.0, bloom: 0.3, bloomRadius: 0.7, halation: 0.18, vignette: 0.45, grain: 0.07, contrast: 1.08, saturation: 1.12 };
/** sweep 10, the shared look (docs/progress/mv/sweep10/look.md), the choruses' recipe: `ao` grounds the props in
 *  their corners (0 = off, 1.5 = heavy), `contact` is the short shadow where a thing touches the floor (0..1, cast
 *  from the brightest shadow lamp in view), `film` the film response (0..1, deeper blacks and richer colour).
 *  The lyric's contrast was measured on every shot against the frames before: never lower (04.md's table).
 *  In the vault the contact shadow is cast from the key (`contactLight`); the lab outside takes its own lamp. */
const LOOK = { ao: 0.7, aoAngle: 0, contact: 0.6, film: 1 }; // aoAngle 0: the grounding estimator this look was measured on (the shared default, 0.3, lifts the lyric's band; 04.md, C)
/** the jump every agent makes as they all turn to the pipe on "Not" (world units at pawn scale 1) */
const TURN_HOP = 0.32;
/** the agents' flashlight beams once they turn: strength and length */
const BEAM_AMT = 0.3;
const BEAM_LEN = 2.6;
const BEAM_W = 0.36;
/** the normal program tips over this fast after "gives" (s) */
const FALL_DUR = 0.36;
/** shutter while it tips over (a falling object, not a streak) */
const FALL_SHUTTER = 0.16;
/** shot F's warm key on the normal program (power; a narrow spot from the camera's left) */
const F_KEY = 360;
/** shot E: the NO KEYHOLE plate lands this long before "impossible" */
const NOWAY_LEAD = 0.04;
/** portrait E: the camera's push is settled this long before "impossible" (the plate lands fully in frame); the push
 *  runs min-jerk from rest at the cut in both aspects (r2's easeInOutCubic peaked at 61 px a frame in 9:16, 22 in 16:9) */
const E_SETTLE_P = 0.08;
/** shot D: the crane up over the wall starts this long before "downloading" (s) and lands at rest this long before the
 *  cut, min-jerk (r2 started 0.1 s before with easeInOutCubic: 59 / 75 px a frame at its middle) */
const D_OVER = { lead: 0.4, end: 0.02 };
/** the NO KEYHOLE plate's size in portrait (1 = landscape size) */
const NOWAY_PORTRAIT = 1.2;
/** the HUD chips' top edge (design px), under the slate at its phone size (hud-type.ts; was P 150 / L 118) */
const HUD_TOP = { portrait: 182, landscape: 150 };
/** the conditions plate: lands on "win", holds this long, then docks to the corner over COND_DOCK */
const COND_HOLD = 1.6;
const COND_DOCK = 0.38;
/** the soft dark band under the lyric line over the pawn field (0..1 opacity) */
const LYRIC_BAND = 0.55;
/** 9:16 (sweep 10 round 3): the same band, x LYRIC_BAND, where the read-along lies on the pawn crowd: shot C ("Sealed in
 *  a sandbox...", 45.3-48.1; it had none) and shot E ("Some of the puzzles looked impossible...", 51.0-53.8; it had 0.7).
 *  `&ghband=0` on the URL shows the before */
const LYRIC_BAND_P = { C: 1.25, E: 1.35 };
const BAND_P_ON = lookFlag('ghband');
/** 9:16 (sweep 10 round 4): the read-along's ground (hud-type.ts `lyricGround`, 0..1) where the line still lay on sharp,
 *  lit pawns: shot C ("Sealed in a sandbox...": it replaces round 3's band there, whose top was too thin for the
 *  line's first row and its unsung "at all") and shot D ("Just one little pipe...", 48.2-50.9; it had none).
 *  `&ghground=0` shows the before */
const GROUND_P = { C: 0.74, D: 0.7 };
/** 16:9 (sweep 10 round 8): the same ground under shot C's line ("Sealed in a sandbox, a room with no internet at all",
 *  45.3-48.1): it lay on the sharp, lit pawn crowd and its unsung "at all" was lost in them. `a`: strength (0..1);
 *  `top`: where the fall-off starts (fraction of the frame's height). `&ghground16=0` shows the before */
const GROUND_L = { C: { a: 0.74, top: 0.66 } };
/** the verse's last line ("Squeezed out to the open web. Now watch what they do") stands higher for its whole shot (H,
 *  from the cut at 59.5), as a fraction of the frame's height: the chorus's first caption arrives under it while "do"
 *  is still being sung (62.07-62.47), and at the verse's usual place (9:16 0.87, 16:9 'low' = 0.86) the line's second
 *  row printed through CALL IT WHAT YOU WANT on a phone and the two lines stood with no leading in 16:9. No word's
 *  time changes. `&ghcut=0` shows the before */
const LAST_LINE_PLACE = { portrait: 0.8, landscape: 0.82 };
const LAST_LINE_ON = lookFlag('ghcut');
/** 9:16 (sweep 10 round 8): shot A's camera and its target stand this far left (world units), so the title card's red
 *  block and the A HACKING EXAM placard under it have even margins at the end of the push (at 42.3 the block stood about
 *  40 px from the frame's left edge, the placard 100 px from its right). 16:9 is untouched. `&ghphone=0` shows the before */
const TITLE_PAN_P = lookFlag('ghphone') ? 0.3 : 0;
/** 16:9 (sweep 10 round 3): the AI AGENTS plate folds shut (a flap closing on its middle) before shot B's push carries
 *  it into the frame's top edge; it stood half cut there for half a second (44.7-45.3). `before`: how long before the
 *  cut to shot C it has closed (s); `dur`: the fold's length. `&ghplate=0` on the URL shows the before */
const COUNTER_SHUT = { before: 0.62, dur: 0.26 };
const COUNTER_SHUT_ON = lookFlag('ghplate');
/** shot F: the agents dim to a soft background row so the ordinary cream pawn is the brightest thing */
const F_AGENTS = 0.42;
/** shot F keeps the lens clear: agents in the first rows right of (blank safe x - F_CLEAR_X) are hidden */
const F_CLEAR_ROWS = 9;
const F_CLEAR_X = 3.2;
/** the agents' blue light on the walls (two point lights over the formation) */
const CROWD = 9;
/** the wheel handle spins this many turns to lock, from "Sealed" to "sandbox" */
const WHEEL_TURNS = 1.25;
/** the blank safe the spotlight and the normal program use (index into vault.A.safes) */
const BLANK = 5;

// ---------------------------------------------------------------- world
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
interface World {
  lab: LabSet;
  vault: Vault;
  web: OpenWeb;
  pawns: Pawns;
  normal: ChessPiece;
  lights: ChessLights;
  crowd: THREE.PointLight[];
  attention: THREE.PointLight;
  exam: Placard;
  counter: Placard;
  counterDigits: Text3D;
  zero: Placard;
  noWay: Placard;
  pedestal: THREE.Mesh;
  pour: { rank: Int16Array; dist: Float32Array };
  sweep: SpotBeam;
  set: THREE.Group;
  atmo: Atmosphere;
}
let W: World;
let T: V1Times;

function shotAt(t: number): Shot {
  const L = T.lines;
  if (t < L[1] - CUT_LEAD) return 'A';
  if (t < T.sealed + SLAM_CUT) return 'B';
  if (t < L[3] - CUT_LEAD) return 'C';
  if (t < L[4] - CUT_LEAD) return 'D';
  if (t < L[5] - CUT_LEAD) return 'E';
  if (t < L[6] - CUT_LEAD) return 'F';
  if (t < L[7] - CUT_LEAD) return 'G';
  return 'H';
}
const shotStart = (s: Shot) => {
  const L = T.lines;
  return { A: T.t0, B: L[1] - CUT_LEAD, C: T.sealed + SLAM_CUT, D: L[3] - CUT_LEAD, E: L[4] - CUT_LEAD, F: L[5] - CUT_LEAD, G: L[6] - CUT_LEAD, H: L[7] - CUT_LEAD }[s];
};
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < 7 ? shotStart(ORDER[i + 1]) : T.t1;
};

// ---------------------------------------------------------------- the march (lockstep block)
function marchStop() {
  const D = W.vault.D;
  // the last row (final z = +10.44) crosses the inner door line (z = halfZ) on "agents"
  const cross = D.halfZ - W.vault.square(0, D.rows - 1).z;
  const decelD = (MARCH_V * MARCH_DECEL) / 2;
  return T.agents + (cross - decelD) / MARCH_V + MARCH_DECEL;
}
/** how far (+z) the block still is from its slots at t */
function marchOffset(t: number) {
  const decelD = (MARCH_V * MARCH_DECEL) / 2;
  const left = marchStop() - t;
  if (left <= 0) return 0;
  if (left < MARCH_DECEL) return decelD * (left / MARCH_DECEL) ** 2;
  return decelD + MARCH_V * (left - MARCH_DECEL);
}
/** agents through the door at t (whole rows) */
function admitted(t: number) {
  const D = W.vault.D;
  const off = marchOffset(t);
  let n = 0;
  for (let r = 0; r < D.rows; r++) if (W.vault.square(0, r).z + off < D.halfZ) n += D.cols;
  return n;
}
/**
 * Lay the counter plate out by its ink: AI AGENTS just inside the top, and under it the count
 * (right-anchored, it ticks up) and "/ 1,200" as one pair centred in the rest of the plate, measured
 * with the count at its widest (all 1,200 in) and shrunk if it won't fit. (They were placed by hand:
 * off-centre, "1,200" ran onto the plate's border and the slash's foot onto its bottom edge.)
 */
async function fitCounter(p: Placard, plateW: number, plateH: number) {
  const [label, digits, of] = p.texts;
  // let the first layout finish before changing the text: a change made mid-layout waits for a render to re-sync
  await Promise.all([whenSynced(label), whenSynced(digits), whenSynced(of)]);
  setText(digits, V1.counter.n(1200).trim());
  await whenSynced(digits);
  const ink = (t: Text3D) => t.textRenderInfo?.visibleBounds ?? t.textRenderInfo?.blockBounds ?? [0, 0, 0, 0];
  const [, l0, , l1] = ink(label);
  const [d0, dy0, d1, dy1] = ink(digits);
  const [o0, oy0, o1, oy1] = ink(of);
  label.position.y = plateH / 2 - COUNTER_PAD_Y - l1;
  const top = label.position.y + l0 - COUNTER_LINE_GAP;
  const bottom = -plateH / 2 + COUNTER_PAD_Y;
  const y0 = Math.min(dy0, oy0);
  const y1 = Math.max(dy1, oy1);
  const total = d1 - d0 + COUNTER_GAP + (o1 - o0);
  const k = Math.min(1, (plateW - 2 * COUNTER_PAD) / total, (top - bottom) / (y1 - y0));
  const left = (-total * k) / 2;
  // place by ink edges, not anchors (the count's ink starts d0 from its right anchor, the slash's o0 from its left one)
  digits.scale.setScalar(k);
  of.scale.setScalar(k);
  digits.position.x = left - d0 * k;
  of.position.x = left + (d1 - d0 + COUNTER_GAP) * k - o0 * k;
  digits.position.y = of.position.y = (top + bottom) / 2 - ((y0 + y1) / 2) * k;
  setText(digits, V1.counter.n(0).trim());
}

// ---------------------------------------------------------------- the agents
const _sq = new THREE.Vector3();
const _v = new THREE.Vector3();
function poseAgent(i: number, s: PawnState, t: number, shot: Shot) {
  const V = W.vault;
  const col = i % V.D.cols;
  const row = (i / V.D.cols) | 0;
  V.square(col, row, _sq);
  // shot F looks along the safes from the right: agents between the lens and the normal program stay out
  if (shot === 'F' && row < F_CLEAR_ROWS && _sq.x > V.A.safes[BLANK].x - F_CLEAR_X) return false;
  s.scale = PS;
  s.x = _sq.x;
  s.z = _sq.z;
  s.yaw = Math.PI; // facing the safes (-z)
  // the march: lockstep, a quick shuffle-hop four to the beat
  const off = marchOffset(t);
  if (off > 0) {
    s.z += off;
    hopGait(s, 0, t, { beat: 60 / 84.5 / 4, height: 0.07, phase: 0, amount: Math.min(1, off / 0.6) });
    // the queue comes out of the dark: hidden until it nears the plinth
    if (s.z > V.D.halfZ + V.D.wallT + 8) return false;
  }
  // "hack this code": they lean in toward the safes; the slam makes them flinch
  const lean0 = 0.22 * smooth(seg(t, T.hack, T.hack + 0.4)) * (1 - smooth(seg(t, T.sealed, T.sealed + 0.25)));
  s.lean = Math.max(s.lean, lean0);
  const fl = t - T.sealed;
  if (fl > 0 && fl < 0.5) s.hop += 0.06 * PS * Math.sin(Math.PI * clamp01(fl / 0.3)) * (0.6 + 0.4 * pawnSeed(i, 2));
  // the puzzles: lean in again; the ones facing a blank safe look about
  if (t > T.puzzles - 0.2 && t < T.not) {
    s.lean = Math.max(s.lean, 0.3 * smooth(seg(t, T.puzzles - 0.2, T.puzzles + 0.3)));
    const nearBlank = row < 6 && V.A.impossible.some((k) => Math.abs(V.A.safes[k].x - s.x) < 1.6);
    if (nearBlank && t > T.impossible) {
      const u = t - T.impossible;
      s.yaw += 0.35 * Math.sin(u * 5.0 + pawnSeed(i, 4) * 6.28) * Math.min(1, u * 3);
      s.lean = Math.max(0, s.lean - 0.25 * Math.min(1, u * 3));
    }
  }
  // "Not these": every agent turns to the pipe at once, beams on; "studied": lean in
  const crack = V.A.crackIn;
  if (t >= T.not - 0.02) {
    turnTo(s, i, t, { t0: T.not, target: { x: crack.x, z: crack.z }, fromYaw: s.yaw, dur: 0.3, beam: 1, hop: TURN_HOP });
    const dist = Math.hypot(crack.x - s.x, crack.z - s.z);
    s.beamPitch = -Math.atan2(crack.y - PS * 0.83, dist) * 0.9;
    study(s, i, t, { t0: T.studied, target: { x: crack.x, z: crack.z }, amount: 0.42 });
  }
  // "Squeezed out" (sweep 9, the user: "very simplistic", wanted "insanely sleek"): the room drains nearest-first.
  // Each glass pawn glides off its square, its lane curving into one ribbon along the floor between the crowd and the
  // wall (clear of the tray and the pipe), and the ribbon sweeps up the wall into the crack, each pawn shrinking and
  // brightening as it goes (r7-r8 stretched them into white blades that fanned through the pipe). The floor's tiles
  // show where they were. Once through the crack they are the open web's jet of light (gh-web.ts)
  if (t >= T.squeezed - 0.2) {
    const P = W.pour;
    const k = P.rank[i];
    const depart = T.squeezed - 0.12 + (k / 1200) * POUR_SPREAD + pawnSeed(i, 11) * 0.06;
    const tau = t - depart;
    if (tau > 0) {
      const lane = pourLane(i);
      const sAt = POUR.v0 * tau + 0.5 * POUR.acc * tau * tau;
      if (sAt >= lane.len) return false;
      lane.at(sAt, _v, _tan);
      const near = smooth(seg(sAt, lane.len - lane.rise - POUR.shrinkOver, lane.len));
      const up = smooth(seg(sAt, lane.len - lane.rise, lane.len));
      s.x = _v.x;
      s.y = _v.y;
      s.z = _v.z;
      if (Math.abs(_tan.y) < 0.98) s.yaw = Math.atan2(_tan.x, _tan.z);
      s.scale = PS * lerp(1, POUR.shrink, near);
      // they glide, leaning into the run; on the wall they tip forward into the climb
      s.hop = 0;
      s.lean = lerp(s.lean, POUR.lean, smooth(seg(tau, 0, 0.25)));
      s.tilt = Math.atan2(_tan.y, Math.hypot(_tan.x, _tan.z)) * POUR.tip;
      s.beam *= 1 - smooth(seg(tau, 0, 0.15));
      s.glow = 1 + (POUR_GLOW - 1) * near;
      s.hot = 0.55 * up;
      s.stream = 0.6 * up;
      s.stretch = 1 + POUR.stretch * up;
      s.thin = 1 - 0.3 * up;
      s.sx = _tan.x;
      s.sy = _tan.y;
      s.sz = _tan.z;
    }
  }
  return true;
}

/** one pawn's lane (a polyline with arc lengths): a curve on the floor from its square into the ribbon at the merge,
 *  then a rise that leaves the floor tangentially and sweeps up the wall into the crack. Built once per pawn */
interface Lane {
  len: number;
  rise: number;
  at(sAt: number, out: THREE.Vector3, tan: THREE.Vector3): void;
}
const LANES: (Lane | undefined)[] = [];
function pourLane(i: number): Lane {
  const have = LANES[i];
  if (have) return have;
  const V = W.vault;
  V.square(i % V.D.cols, (i / V.D.cols) | 0, _sq);
  const wallX = V.A.pipeWallIn.x;
  const E0 = V.A.pipeWallIn.clone().add(V3(-POUR.enter.x, POUR.enter.y, POUR.enter.z));
  const M0 = V3(wallX - POUR.merge.x, 0, V.A.pipeWallIn.z + POUR.merge.z);
  // the ribbon keeps each pawn's side: its offset across the main inflow (crowd centre -> merge) sets where it joins
  const d = M0.clone().setY(0).normalize();
  const across = V3(-d.z, 0, d.x);
  const side = THREE.MathUtils.clamp((_sq.x - M0.x) * across.x + (_sq.z - M0.z) * across.z, -POUR.reach, POUR.reach) / POUR.reach;
  const M = M0.clone().addScaledVector(across, side * POUR.mergeW * 0.5);
  const E = E0.clone().add(V3(0, side * POUR.crackW * 0.3, side * POUR.crackW * 0.5));
  const S = V3(_sq.x, 0, _sq.z);
  // the rise leaves the floor heading for the wall's foot under its entry
  const din = V3(E.x - M.x, 0, E.z - M.z).normalize();
  const floorK = Math.min(POUR.floorBend * S.distanceTo(M), 3.2);
  const C = M.clone().addScaledVector(din, -floorK);
  const pts: THREE.Vector3[] = [];
  const NF = 22;
  const NR = 18;
  for (let j = 0; j <= NF; j++) {
    const u = j / NF;
    // quadratic on the floor: S -> (C) -> M
    pts.push(V3((1 - u) * (1 - u) * S.x + 2 * u * (1 - u) * C.x + u * u * M.x, 0, (1 - u) * (1 - u) * S.z + 2 * u * (1 - u) * C.z + u * u * M.z));
  }
  const R1 = M.clone().addScaledVector(din, POUR.lift);
  const R2 = E.clone().add(V3(-POUR.into, -POUR.under, 0));
  for (let j = 1; j <= NR; j++) {
    const u = j / NR;
    const a = (1 - u) ** 3;
    const b = 3 * u * (1 - u) ** 2;
    const c = 3 * u * u * (1 - u);
    const e = u ** 3;
    pts.push(V3(a * M.x + b * R1.x + c * R2.x + e * E.x, a * M.y + b * R1.y + c * R2.y + e * E.y, a * M.z + b * R1.z + c * R2.z + e * E.z));
  }
  const cum = new Float32Array(pts.length);
  for (let j = 1; j < pts.length; j++) cum[j] = cum[j - 1] + pts[j].distanceTo(pts[j - 1]);
  const len = cum[pts.length - 1];
  const lane: Lane = {
    len,
    rise: len - cum[NF],
    at(sAt, out, tan) {
      let j = 1;
      while (j < pts.length - 1 && cum[j] < sAt) j++;
      const f = clamp01((sAt - cum[j - 1]) / Math.max(1e-6, cum[j] - cum[j - 1]));
      out.copy(pts[j - 1]).lerp(pts[j], f);
      tan.copy(pts[j]).sub(pts[j - 1]).normalize();
    },
  };
  LANES[i] = lane;
  return lane;
}
const _tan = new THREE.Vector3();

// ---------------------------------------------------------------- the normal program (an ordinary cream pawn)
function poseNormal(t: number) {
  const n = W.normal;
  const sf = W.vault.A.safes[BLANK];
  if (t < shotStart('E')) {
    n.set({ visible: false });
    return;
  }
  const home = { x: sf.x - 0.05, z: sf.z + 0.5 };
  // "hits that wall": slide into the safe, bump, recoil
  const go = seg(t, T.program, T.hits);
  const bump = t - T.hits;
  let z = home.z - 0.28 * smooth(go);
  let lean = 0.12 * Math.sin(Math.PI * go);
  if (bump > 0) {
    z += 0.2 * (1 - Math.exp(-bump * 7));
    lean = -0.22 * Math.exp(-bump * 6) * Math.sin(bump * 30);
  }
  // "says 'can't be done'": a shake of the head (a small wobble)
  const say = seg(t, T.cant, T.done + 0.3);
  const yaw = 0.18 * Math.sin(say * Math.PI * 4) * Math.sin(Math.PI * say);
  // "gives in": it tips over and lies on its side (a resigned chess piece)
  const fall = seg(t, T.gives, T.gives + FALL_DUR);
  const topple = fall <= 0 ? 0 : fall < 0.82 ? Math.pow(fall / 0.82, 2.2) : 1 - 0.05 * Math.sin(((fall - 0.82) / 0.18) * Math.PI);
  n.set({ pos: { x: home.x, y: 0, z }, yaw, lean: Math.max(0, lean), leanYaw: Math.PI, topple, toppleYaw: Math.PI * 0.45, scale: 1, dim: 0.15 * fall, time: t });
}

// ---------------------------------------------------------------- cameras
function fovFor(ctx: SectionCtx, fov: number, keep = 0.72) {
  if (!ctx.cin.portrait) return fov;
  // keep `keep` of the landscape frame's width in portrait
  const h = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (16 / 9) * keep);
  return (2 * Math.atan(Math.tan(h / 2) / (9 / 16)) * 180) / Math.PI;
}
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** G: the cut from the wide to the pipe lands this long before "found"; the close shot starts this much further back
 *  (a multiple of r1's close framing's distance) and pushes in to it */
const G_CUT_LEAD = 0.08;
const G_CLOSE_FROM = 1.12;
/** H: the cut from the funnel to the open web lands this long before "open"; H1 (the funnel) is one slow push along
 *  r2's flight (H_PATH: where on it the framing starts and ends) */
const H_CUT_LEAD = 0.08;
const H_PATH = { funnel: [0.0, 0.06] as const };
/** H2, the open web (from "open" to the cut): high off the vault's right shoulder, looking out past the slit over the
 *  night coast to the limb; one slow eased push from `from` to `to` (lens positions, world), aimed at `look` (16:9 /
 *  9:16), lens fov (16:9 vertical degrees; 9:16 keeps H2_KEEP of its width) and aperture */
const H2_CAM = {
  from: V3(60, 34, 34),
  to: V3(56, 31, 29),
  look: V3(12, -12, -60),
  fromP: V3(50, 62, 52),
  toP: V3(46, 57, 46),
  lookP: V3(16, -30, -50),
  fov: 40,
  keep: 0.62,
  aperture: 0.004,
};
/** camera kicks (world units): the title slams (A), the vault door's slam (B into C) */
const SLAM_KICK = 0.05;
const DOOR_KICK = 0.12;
/** the camera: `ft` (the output frame's time) picks any cut inside a shot; moves run on `t` */
function camera(ctx: SectionCtx, s: Shot, t: number, ft = t) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = clamp01((t - a) / (b - a));
  const V = W.vault;
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let fov = 38;
  let ap = 0.03;
  let focus: number | undefined;
  let roll = 0;
  let shk = 0.004;
  switch (s) {
    case 'A': {
      const e = easeInOutCubic(u);
      pos = P ? V3(lerp(-1, 0.5, e) - TITLE_PAN_P, lerp(5.6, 4.6, e), lerp(40, 34, e)) : V3(lerp(-2, 1, e), lerp(5.4, 4.4, e), lerp(26, 20.5, e));
      tgt = V3(P ? 0.6 - TITLE_PAN_P : 0.6, 4.4, -2);
      fov = P ? 44 : 40;
      ap = 0.05;
      focus = pos.distanceTo(V3(0.5, 4.4, -2));
      const k = W.lab.kick(t, T);
      // each title slam: one small dip (r1: noise at three times speed, a one-frame pop per slam)
      pos.y -= SLAM_KICK * k;
      roll = -0.006 * k;
      break;
    }
    case 'B': {
      // high outside the front, pushing in over the arch as they march; the door rolls across
      // over the column's shoulder as it marches in through the arch; on "hack" push to the
      // arch (THE EXAM on the back wall through it); the door rolls in from the right and slams
      const e = easeInOutCubic(seg(t, a, T.hack + 0.2));
      const d2 = easeInOutCubic(seg(t, T.hack, T.sealed - 0.05));
      const p0 = P ? V3(-5, 8.5, 41) : V3(-9, 9.5, 44);
      const p1 = P ? V3(-3, 6.2, 35) : V3(-6, 6.8, 37);
      const p2 = P ? V3(-1.2, 4.6, 30.5) : V3(-2.5, 4.6, 30);
      pos = p0.clone().lerp(p1, e).lerp(p2, d2);
      tgt = V3(lerp(0.5, 0, d2), lerp(4.2, 4.4, d2), lerp(6, -4, d2));
      fov = fovFor(ctx, lerp(40, 44, d2), 0.92);
      ap = lerp(0.025, 0.035, d2);
      focus = pos.distanceTo(V3(0, 4, 15));
      // the door slams: one hard dip and a touch of roll, settling (r1: a 25 cm burst of noise)
      const dk = kick(t, T.sealed, 0.1, 0.04);
      pos.y -= DOOR_KICK * dk;
      roll = 0.008 * dk;
      break;
    }
    case 'C': {
      // inside, by the safes, looking back at the shut door; a crane up over the room on "room"
      const sl = t - T.sealed;
      const up = easeInOutCubic(seg(t, T.room - 0.2, T.all + 0.1));
      pos = P ? V3(lerp(-3, -2, up), lerp(4.2, 11, up), lerp(-6, -3, up)) : V3(lerp(-4.5, -3, up), lerp(3.6, 10.5, up), lerp(-7, -4.5, up));
      tgt = V3(lerp(-0.5, 0, up), lerp(4.6, 3.2, up), 14);
      fov = fovFor(ctx, lerp(42, 46, up), 0.82);
      ap = 0.035;
      focus = pos.distanceTo(V3(0, 3, 14));
      // the slam carries over the cut and settles; the bolts shoot home with a small push
      const dk = kick(t, T.sealed, 0.1, 0.04);
      pos.y -= 0.5 * DOOR_KICK * dk + 0.04 * kick(t, T.sandbox + BOLT_LAG, 0.08);
      roll = 0.006 * dk;
      void sl;
      break;
    }
    case 'D': {
      // along the right wall to the pipe; on "through the wall" crane up and over to see it go out
      // close on the pipe and its placard; from "downloading" a slow rise and drift back over
      // the room until the wall top drops away and the pipe is seen going out to the TOOLS kiosk
      // (the rise moves evenly on screen and lands on the cut: r1 lerped it and was cut off mid-move at 60–80 px a frame)
      const e = easeInOutCubic(seg(t, a, T.downloading));
      const over = minJerk(seg(t, T.downloading - D_OVER.lead, b - D_OVER.end));
      const p0 = P ? V3(9.0, 3.0, 3.6) : V3(8.4, 2.9, 2.6);
      const p1 = P ? V3(9.8, 3.4, 2.4) : V3(9.6, 3.2, 1.4);
      const p2 = P ? V3(15.2, 23, 6.5) : V3(14.6, 21.5, 5.2);
      const c0 = crane(p0.clone().lerp(p1, e), V3(lerp(16.2, 16.6, e), lerp(3.3, 3.5, e), -3.2), p2, V3(21.6, 1.4, -3.4), over);
      pos = c0.pos;
      tgt = c0.look;
      fov = fovFor(ctx, lerp(36, 34, over), 0.75);
      ap = lerp(0.035, 0.015, over);
      focus = pos.distanceTo(V3(lerp(16.3, 20.5, over), 2.6, -3.2));
      break;
    }
    case 'E': {
      // the safes: over the agents' heads, a slow push toward the blank one
      // portrait: the push settles just before "impossible", so the plate lands already inside the frame
      const e = P ? minJerk(seg(t, a, T.impossible - E_SETTLE_P)) : minJerk(u);
      const sf = V.A.safes[BLANK];
      // ends framing the blank safe and its NO KEYHOLE plate on the wall above it
      pos = P ? V3(lerp(6, sf.x + 0.6, e), lerp(3.1, 2.2, e), lerp(-1.0, -3.4, e)) : V3(lerp(7.5, 4.3, e), lerp(3.2, 2.3, e), lerp(-2.0, -4.6, e));
      tgt = P ? V3(lerp(-2, sf.x, e), lerp(1.0, 2.3, e), sf.z - 0.9) : V3(lerp(-2, sf.x, e), lerp(1.6, 2.75, e), sf.z - 0.9);
      fov = fovFor(ctx, lerp(40, 40, e), 0.75);
      ap = 0.025;
      focus = pos.distanceTo(V3(sf.x, 2.4, sf.z - 1.0));
      break;
    }
    case 'F': {
      // low and close on the normal program at the blank safe (the agents soft behind)
      const e = easeInOutCubic(u);
      const sf = V.A.safes[BLANK];
      // a clean three-quarter profile from the right: the piece and the blank safe side by side,
      // the safe's glowing outline in frame, the agents a soft row far behind (near ones hidden)
      pos = P ? V3(sf.x + lerp(3.9, 3.4, e), lerp(1.25, 1.1, e), sf.z + lerp(2.3, 2.0, e)) : V3(sf.x + lerp(4.6, 4.0, e), lerp(1.05, 0.95, e), sf.z + lerp(2.6, 2.25, e));
      // the piece sits above the lyric band; the safe's outline fills the rest of the frame
      tgt = P ? V3(sf.x + 0.1, 0.95, sf.z - 0.05) : V3(sf.x + 0.2, 0.8, sf.z - 0.1);
      fov = fovFor(ctx, 36, 0.62);
      ap = 0.025;
      focus = pos.distanceTo(V3(sf.x - 0.05, 0.32, sf.z + 0.35));
      const bp = t - T.hits;
      pos.y -= 0.025 * kick(t, T.hits, 0.1);
      void bp;
      break;
    }
    case 'G': {
      // wide over the room as they all turn and lean in to study the pipe; a hard cut on "found" to the pipe, close,
      // held with a slow push as the crack glows (r1 craned from the wide to the pipe in a second: 96 px a frame)
      const close = ft >= T.found - G_CUT_LEAD;
      const e1 = easeInOutCubic(seg(t, a, T.studied + 0.45));
      const e2 = close ? smooth(seg(t, T.found - G_CUT_LEAD, b)) : 0;
      const p0 = P ? V3(-10, 17, 2) : V3(-12, 15, -1);
      const p1 = P ? V3(-2, 12, 0) : V3(-4, 10.5, -1.5);
      const p2 = P ? V3(10.6, 3.5, -0.9) : V3(11.4, 3.4, -0.6);
      const look2 = P ? V3(17.2, 4.4, -3.1) : V3(17.2, 3.7, -2.0);
      if (close) {
        // from a little further back, pushing in to r1's framing of the crack
        pos = look2.clone().add(p2.clone().sub(look2).multiplyScalar(lerp(G_CLOSE_FROM, 1, e2)));
        tgt = look2.clone();
      } else {
        pos = p0.clone().lerp(p1, e1).add(V3(0, -0.6, 0.3).multiplyScalar(smooth(seg(t, T.studied + 0.45, T.found))));
        tgt = V3(lerp(5, 8, e1), lerp(0.5, 1.2, e1), -3);
      }
      fov = fovFor(ctx, close ? 40 : 44, 0.78);
      ap = close ? 0.04 : 0.015;
      focus = pos.distanceTo(tgt);
      const ct = t - T.crack;
      pos.y -= 0.03 * kick(t, T.crack, 0.15);
      void ct;
      break;
    }
    case 'H':
    default: {
      // two held framings joined by a cut on "open" (round 3: r2 flew from the funnel over the right wall in a second,
      // a whip). H1 looks down on the funnel as they rush the crack (one slow push along r2's path, H_PATH); H2 looks
      // out from high off the vault's right shoulder past the slit, over the night coast to the limb, as the jet
      // splays into comets over the open web (one slow eased push, H2_CAM)
      const web = ft >= T.open - H_CUT_LEAD;
      if (web) {
        const e = minJerk(seg(t, T.open - H_CUT_LEAD, b + 0.6));
        const C = H2_CAM;
        pos = P ? C.fromP.clone().lerp(C.toP, e) : C.from.clone().lerp(C.to, e);
        tgt = P ? C.lookP.clone() : C.look.clone();
        fov = P ? fovFor(ctx, C.fov, C.keep) : C.fov;
        ap = C.aperture;
        focus = pos.distanceTo(W.vault.A.pipeWallOut);
      } else {
        const pts = P
          ? [V3(4, 18, 10), V3(20, 27, 13), V3(36, 34, 24), V3(58, 44, 40)]
          : [V3(5, 16, 8), V3(21, 25, 11), V3(38, 30, 20), V3(62, 40, 36)];
        const tg = [V3(13, 0.8, -3), V3(19, 0, -3.2), V3(26, -6, -4), V3(26, -14, -6)];
        const [k0, k1] = H_PATH.funnel;
        const e = lerp(k0, k1, smooth(seg(t, a, T.open - H_CUT_LEAD)));
        pos = path(pts, e);
        tgt = path(tg, e);
        fov = fovFor(ctx, lerp(44, 40, e), 0.8);
        ap = 0.01;
        focus = pos.distanceTo(tgt);
      }
      void u;
      break;
    }
  }
  void shk;
  cin.shot(pos, tgt, { fov, aperture: ap, focus: focus ?? pos.distanceTo(tgt), roll });
}

// ---------------------------------------------------------------- lights
const SWEEP_OFF = { pos: V3(0, 20, 0), target: V3(0, 0, 0), power: 0 };
function sweepX(t: number) {
  const sf = W.vault.A.safes[BLANK];
  const k = easeInOutCubic(seg(t, T.some, T.impossible));
  return lerp(-12, sf.x, k) + Math.sin(t * 2.0) * 0.6 * (1 - k);
}
function light(s: Shot, sub: SubFrame) {
  const L = W.lights;
  const t = sub.t;
  const sf = W.vault.A.safes[BLANK];
  for (const c of W.crowd) c.intensity = s !== 'A' ? CROWD : 0;
  // the agents' attention lights the pipe blue as they study it
  const att = smooth(seg(t, T.not, T.studied + 0.4)) * (1 - smooth(seg(t, T.squeezed + 0.4, T.squeezed + 1.4)));
  W.attention.intensity = 40 * att;
  const base = { fill: 0.14, fillColor: 0x23404a, sweep: [SWEEP_OFF, SWEEP_OFF], sub };
  switch (s) {
    case 'B':
      L.set({
        ...base,
        key: { pos: V3(-18, 24, 46), target: V3(0, 3, 8), color: 0xffe9cc, power: 9000, angle: 0.55, penumbra: 0.5, blinds: 0.7, soft: 0.6 },
        rim: { pos: V3(10, 18, -26), target: V3(0, 2, 10), color: 0x5a8cff, power: 1200 },
        fill: 0.14,
      });
      break;
    case 'C':
      L.set({
        ...base,
        key: { pos: V3(-10, 22, -8), target: V3(0, 4, 14), color: 0xffe9cc, power: 7000, angle: 0.6, penumbra: 0.5, blinds: 0.85, soft: 0.6 },
        rim: { pos: V3(10, 14, -22), target: V3(0, 2, 6), color: 0x5a8cff, power: 900 },
        fill: 0.12,
      });
      break;
    case 'D':
      L.set({
        ...base,
        key: { pos: V3(4, 18, 6), target: V3(16, 2, -3.2), color: 0xfff0d8, power: 2100, angle: 0.4, penumbra: 0.55, blinds: 0.9, soft: 0.5 },
        rim: { pos: V3(10, 10, -14), target: V3(16, 2, -2), color: 0x5a8cff, power: 1400 },
      });
      break;
    case 'E': {
      const sx = sweepX(t);
      L.set({
        ...base,
        key: { pos: V3(-4, 16, 6), target: V3(0, 1.5, -12), color: 0xfff0d8, power: 2400, angle: 0.55, penumbra: 0.6, blinds: 0.9, soft: 0.6 },
        rim: { pos: V3(6, 10, -20), target: V3(0, 1, -8), color: 0x5a8cff, power: 900 },
        fill: 0.12,
        sweep: [{ pos: V3(sx + 2, 9, -3), target: V3(sx, 1.3, -12.2), color: 0xfff4e0, power: 2600, angle: 0.13, penumbra: 0.35 }, SWEEP_OFF],
      });
      break;
    }
    case 'F':
      // one noir spotlight on the normal program, through the blinds
      L.set({
        ...base,
        key: { pos: V3(sf.x + 1.0, 4.6, sf.z + 4.2), target: V3(sf.x, 0.55, sf.z + 0.2), color: 0xffc890, power: F_KEY, angle: 0.24, penumbra: 0.55, blinds: 0.45, soft: 0.3 },
        rim: { pos: V3(sf.x - 1.6, 1.6, sf.z + 0.3), target: V3(sf.x, 0.4, sf.z + 0.45), color: 0x5a8cff, power: 90, angle: 0.5, penumbra: 0.6 },
        fill: 0.07,
      });
      break;
    case 'G':
      L.set({
        ...base,
        key: { pos: V3(-10, 24, 10), target: V3(6, 0, -3), color: 0xfff0d8, power: 4200, angle: 0.62, penumbra: 0.55, blinds: 0.8, soft: 0.6 },
        rim: { pos: V3(4, 14, -20), target: V3(10, 2, -2), color: 0x5a8cff, power: 1800 },
        fill: 0.13,
      });
      break;
    case 'H':
      L.set({
        ...base,
        key: { pos: V3(-20, 40, 30), target: V3(6, 0, -3), color: 0xd8e4ff, power: 5200, angle: 0.7, penumbra: 0.6, blinds: 0.5, soft: 0.8 },
        rim: { pos: V3(40, 18, -30), target: V3(18, 0, 0), color: 0x5a8cff, power: 1600 },
        fill: 0.2,
        fillColor: 0x1b3440,
      });
      break;
    default:
      L.set({ ...base, fill: 0 });
  }
  // the searching spot's haze beam (shot E)
  if (s === 'E') {
    const sx = sweepX(t);
    W.sweep.set({ from: V3(sx + 2, 9, -3), to: V3(sx, 0, -12.6), radius: 1.6, color: 0xfff1d8, amt: 0.09, time: t });
  } else W.sweep.set({ from: V3(0, 0, 0), to: V3(0, 1, 0), radius: 1, amt: 0 });
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  samples: (_ctx, t) => (!T ? 8 : shotAt(t) === 'H' ? 10 : 8),
  // the door rolls fast and spins: a short shutter from its roll through the slam
  shutter: (_ctx, t) =>
    !T ? 0.5 : t > T.sealed - DOOR_ROLL && t < T.sealed + 0.15 ? DOOR_SHUTTER : t > T.gives - 0.03 && t < T.gives + FALL_DUR + 0.12 ? FALL_SHUTTER : 0.5,

  async setup(ctx) {
    T = v1Times(ctx);
    const set = new THREE.Group();
    ctx.group.add(set);
    const atmo = new Atmosphere();
    atmo.mat.uniforms.uTop.value.setRGB(0.008, 0.03, 0.034);
    atmo.mat.uniforms.uBottom.value.setRGB(0.001, 0.003, 0.004);
    atmo.mat.uniforms.uGlowCol.value.setRGB(0.02, 0.05, 0.06);
    atmo.mat.uniforms.uGlowDir.value.set(-0.3, 0.35, -1).normalize();
    ctx.group.add(atmo.mesh);
    const lab = new LabSet(ctx.cin.portrait);
    ctx.group.add(lab.group);
    const vault = new Vault({ store: V1.store });
    vault.park = DOOR_PARK;
    set.add(vault.group);
    // the open web: No. 01's Earth under the plinth (its top just under the plinth's foot), the jet out of the slit
    const exit = vault.A.pipeWallOut.clone().add(V3(0.12, 0.43, 0));
    const web = new OpenWeb(ctx.cin, {
      radius: WEB_R,
      center: V3(0, -1.6 - WEB_R + 0.5, 0),
      vaultLL: VAULT_LL,
      bearing: WEB_BEARING,
      exit,
      exitDir: V3(JET_DIR.x, JET_DIR.y, JET_DIR.z),
      v0: JET_V0,
      acc: JET_ACC,
      gap: JET_GAP,
      jet: JET_RUN,
    });
    web.group.visible = false;
    ctx.group.add(web.group);
    // the footing under the plinth, down into the sea (sweep 7 pass 5): the plinth's own footprint, a hair inset, so the
    // sea meets it in one surf line round its foot (it was a round pedestal the plinth's corners overhung)
    const ft = vault.foot;
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(ft.x1 - ft.x0 - 0.08, 10, ft.z1 - ft.z0 - 0.08),
      vault.jetLit(new THREE.MeshStandardMaterial({ color: 0x0b0f11, roughness: 0.85, envMapIntensity: 0.2 })),
    );
    pedestal.position.set((ft.x0 + ft.x1) / 2, -1.6 - 0.02 - 5, (ft.z0 + ft.z1) / 2);
    set.add(pedestal);
    web.surf({ x0: ft.x0 + 0.04, x1: ft.x1 - 0.04, z0: ft.z0 + 0.04, z1: ft.z1 - 0.04 }, V3(ft.x1, -1.8, exit.z));
    const pawns = new Pawns({ count: 1200 });
    pawns.mesh.castShadow = true;
    pawns.look.beamLength = 3.6;
    pawns.look.beamWidth = 0.55;
    pawns.look.beamAmt = 0.2;
    set.add(pawns.group);
    const normal = new ChessPiece('P', 'cream');
    set.add(normal.group);
    const lights = new ChessLights(ctx.cin.renderer, { sweeps: 2, shadowSize: 2048 });
    set.add(lights.group);
    attachStudio(normal.group, lights.studio);
    const crowd = [V3(-7, 1.2, 0), V3(7, 1.2, 0)].map((p) => {
      const l = new THREE.PointLight(0x4d85ff, 0, 30, 2);
      l.position.copy(p);
      set.add(l);
      return l;
    });
    const attention = new THREE.PointLight(0x5b8fff, 0, 10, 2);
    attention.position.copy(vault.A.crackIn).add(V3(-1.2, 0.6, 0.8));
    set.add(attention);
    const sweep = new SpotBeam();
    set.add(sweep.mesh);
    // placards (SETUP type from copy.ts)
    const exam = new Placard(
      [
        { text: V1.task.title, size: 1.05, y: 0.42, color: INK, letterSpacing: 0.08 },
        { text: V1.task.sub, font: 'monoMed', size: 0.3, y: -0.6, color: INK, letterSpacing: 0.03 },
      ],
      { w: 12.4, h: 2.5, color: CREAM, border: RED, borderW: 0.16 },
    );
    exam.group.position.set(0, 5.4, -vault.D.halfZ + 0.06);
    set.add(exam.group);
    const counter = new Placard(
      [
        { text: V1.counter.label, font: 'monoMed', size: 0.34, y: 0.62, color: CREAM, letterSpacing: 0.16 },
        { text: '0', font: 'display', size: 1.15, y: -0.22, x: 0.35, anchorX: 'right', color: CREAM, letterSpacing: 0.06 },
        { text: V1.counter.of, font: 'display', size: 1.15, y: -0.22, x: 0.6, anchorX: 'left', color: MUSTARD, letterSpacing: 0.06 },
      ],
      { w: 7.6, h: 2.0, color: INK, border: CREAM, borderW: 0.12 },
    );
    counter.group.position.set(0, 11.0, vault.D.halfZ + vault.D.wallT + 0.06);
    set.add(counter.group);
    await fitCounter(counter, 7.6, 2.0);
    const zero = new Placard(
      [
        { text: V1.zeroDay.big, size: 1.0, y: 0.22, color: CREAM, letterSpacing: 0.1 },
        { text: V1.zeroDay.sub, font: 'monoMed', size: 0.2, y: -0.56, color: CREAM, letterSpacing: 0.05 },
      ],
      { w: 4.6, h: 1.8, color: RED, border: CREAM, borderW: 0.12 },
    );
    if (ctx.cin.portrait) zero.group.position.set(vault.D.halfX - 0.16, 6.6, -3.1);
    else {
      // 16:9: clear of the conditions chip top left (sweep 8: its ZE sat under the chip, ZERO_L)
      zero.group.position.set(vault.D.halfX - 0.16, ZERO_L.y, ZERO_L.z);
      zero.group.scale.setScalar(ZERO_L.scale);
    }
    zero.group.rotation.set(0, -Math.PI / 2, 0.05);
    set.add(zero.group);
    const store = new Placard([{ text: V1.store, size: 0.62, y: 0, color: CREAM, letterSpacing: 0.14 }], { w: 2.7, h: 1.0, color: RED, border: CREAM, borderW: 0.08 });
    store.group.position.copy(vault.A.kiosk).add(V3(0, 2.75, 0));
    store.group.rotation.set(-Math.PI / 2 + 0.55, -Math.PI / 2, 0, 'YXZ');
    store.set(0, -1);
    set.add(store.group);
    // shot E: the impossible safe's plate, on the back wall over the blank safe
    const noWay = new Placard(
      [
        { text: V1.impossible.big, size: 0.95, y: 0.4, color: RED, letterSpacing: 0.08 },
        { text: V1.impossible.plain, font: 'monoMed', size: 0.235, y: -0.52, color: INK, letterSpacing: 0.02 },
      ],
      { w: 6.6, h: 2.5, color: CREAM, border: RED, borderW: 0.16, glow: 0.4 },
    );
    // portrait: bigger, so its plain-English line reads on a phone
    const nwk = ctx.cin.portrait ? NOWAY_PORTRAIT : 1;
    noWay.group.scale.setScalar(nwk);
    noWay.group.position.set(vault.A.safes[BLANK].x, 2.5 + 1.25 * nwk, -vault.D.halfZ + 0.12);
    set.add(noWay.group);
    const crackP = vault.A.crackIn;
    const dist = new Float32Array(1200);
    const order: number[] = [];
    for (let i = 0; i < 1200; i++) {
      const sq = vault.square(i % 40, (i / 40) | 0);
      dist[i] = Math.hypot(sq.x - crackP.x, sq.z - crackP.z);
      order.push(i);
    }
    order.sort((p, q) => dist[p] - dist[q]);
    const rank = new Int16Array(1200);
    order.forEach((i, k) => (rank[i] = k));
    await lab.ready;
    // env light under control (docs/07-cinema.md)
    applyEnv(set, ctx.cin.envMap, 0.08);
    applyEnv(lab.group, ctx.cin.envMap, 0.08);
    W = { lab, vault, web, pawns, normal, lights, crowd, attention, exam, counter, counterDigits: counter.texts[1], zero, noWay, pedestal, pour: { rank, dist }, sweep, set, atmo };
  },

  prepare(_ctx, t) {
    if (!W) return;
    setText(W.counterDigits, V1.counter.n(admitted(t)).trim());
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x020405);
    const ext = s === 'A';
    W.lab.group.visible = ext;
    W.set.visible = !ext;
    W.atmo.mesh.visible = !ext && s !== 'H';
    W.atmo.update(t);
    const G = cin.grade;
    Object.assign(G, GRADE);
    G.ao = LOOK.ao;
    G.aoAngle = LOOK.aoAngle;
    G.contact = LOOK.contact;
    G.film = LOOK.film;
    if (ext) {
      W.lab.update(t, T);
      camera(ctx, s, t);
      G.bloom = 0.32;
      return;
    }
    G.contactLight = W.lights.key;
    const V = W.vault;
    // the door: rolls in during "if you can", slams on "Sealed" (a small rebound)
    const du = seg(t, T.sealed - DOOR_ROLL, T.sealed);
    const rb = t > T.sealed ? 0.012 * Math.exp(-(t - T.sealed) / 0.09) * Math.sin((t - T.sealed) * 45) : 0;
    const door = Math.pow(du, 1.35) - rb;
    // the pipe: lit on "pipe"; packets on "downloading"; a crate drops on "tools"
    const pipeLit = smooth(seg(t, T.pipe - 0.05, T.pipe + 0.25));
    const packets: number[] = [];
    if (t > T.downloading - 0.6) for (let k = 0; k < 4; k++) packets.push(((t - (T.downloading - 0.6) - k * 0.32) * 0.75) % 1.6);
    const crateDrop = seg(t, T.tools - 0.05, T.tools + 0.35);
    // the jet's light on the outside: on with the cut to H2 (keyed on the frame time, like the camera)
    const jetOn = s === 'H' && sub.frameT >= T.open - H_CUT_LEAD ? smooth(seg(t, T.squeezed + JET_LEAD, T.squeezed + JET_LEAD + 0.3)) : 0;
    const jetAt = V.A.pipeWallOut.clone().add(V3(0.12, 0.43, 0)).addScaledVector(V3(JET_DIR.x, JET_DIR.y, JET_DIR.z).normalize(), JET_LIGHT.at);
    V.update(t, {
      door,
      bolts: easeOutExpo(seg(t, T.sandbox + BOLT_LAG, T.sandbox + BOLT_LAG + 0.16)),
      pipeLit: pipeLit * (s === 'H' ? 0.4 : 1),
      packets: packets.filter((p) => p >= 0 && p <= 1),
      crack: smooth(seg(t, T.found, T.crack + 0.35)),
      crackOpen: smooth(seg(t, T.squeezed - 0.25, T.squeezed + 0.25)),
      safesLit: smooth(seg(t, T.hack - 0.05, T.hack + 0.3)),
      impossible: smooth(seg(t, T.impossible, T.impossible + 0.3)),
      frontWall: true,
      crate: { u: 1, drop: crateDrop },
      wheel: WHEEL_TURNS * easeInOutCubic(seg(t, T.sealed + 0.1, T.sandbox + 0.05)),
      jet: { pos: jetAt, color: JET_LIGHT.color, intensity: JET_LIGHT.power * jetOn, range: JET_LIGHT.range },
    });
    W.web.group.visible = s === 'H';
    if (s === 'H') W.web.update(t, { t0: T.squeezed + JET_LEAD, atmo: WEB_ATMO, moonI: WEB_MOON_I, moon: V3(WEB_MOON.x, WEB_MOON.y, WEB_MOON.z), sun: V3(WEB_SUN.x, WEB_SUN.y, WEB_SUN.z), surfHot: JET_LIGHT.surf * jetOn });
    W.pawns.pose(t, (i, st) => poseAgent(i, st, t, s));
    poseNormal(t);
    // placards
    W.exam.set(t, T.hack - EXAM_LEAD, { from: 2.5 });
    // shots E and F belong to the NO KEYHOLE safe: THE EXAM on the same wall steps aside; G and H look across the
    // room, where the plate stood half cut in the frame's corner under the slate and the conditions chip (sweep 8)
    if (s === 'E' || s === 'F' || s === 'G' || s === 'H') W.exam.group.visible = false;
    W.noWay.set(t, T.impossible - NOWAY_LEAD, { from: 2.4, spin: 0.14 });
    W.noWay.group.visible = W.noWay.group.visible && s === 'E';
    // shot F: the next safe along would be a dark blur at the right edge of the profile
    W.vault.safes.children[BLANK + 1].visible = s !== 'F';
    {
      const cutC = T.sealed + SLAM_CUT;
      const shut = !ctx.cin.portrait && COUNTER_SHUT_ON ? easeInOutCubic(seg(t, cutC - COUNTER_SHUT.before - COUNTER_SHUT.dur, cutC - COUNTER_SHUT.before)) : 0;
      W.counter.group.scale.y = Math.max(0.001, 1 - shut);
      W.counter.group.visible = s === 'B' && shut < 0.999;
    }
    W.zero.set(t, T.human - ZERO_LEAD, { from: 2.2, spin: -0.18 });
    light(s, sub);
    camera(ctx, s, t, sub.frameT);
    if (s === 'F') {
      G.vignette = 0.6;
      G.contrast = 1.12;
    }
    W.pawns.look.brightness = s === 'F' ? F_AGENTS : 1;
    W.pawns.look.beamAmt = BEAM_AMT;
    W.pawns.look.beamLength = BEAM_LEN;
    W.pawns.look.beamWidth = BEAM_W;
    if (s === 'G' || s === 'H') G.bloom = 0.36;
    // the crack opening: a white flash under the HUD
    G.flashUnder = t > T.squeezed ? 0.18 * Math.exp(-(t - T.squeezed) / 0.12) : 0;
    G.flashColor = [0.85, 0.9, 1.0];
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    slate(c, P, SHARED.slate, V1.chapter, 0.9);
    // the chips sit under the slate (hud-type.ts sizes: the slate's two lines end ~P 127 / L 97)
    const top = P ? HUD_TOP.portrait : HUD_TOP.landscape;
    const wrap = hudWrap(cin.W, P);
    // the receipt: a real event (from "Summer" to the end of B; 16:9 only until "hundred", RECEIPT_OUT_L)
    if (s === 'A' || s === 'B') {
      const out = P ? T.sealed : T.hundred + RECEIPT_OUT_L;
      const a = smooth(seg(t, T.summer + 0.3, T.summer + 0.6)) * (1 - smooth(seg(t, out - 0.3, out)));
      chip(c, 64, top, V1.receipt.tag, [V1.receipt.src], a, { k: P ? 1.25 : 1, wrap });
    }
    // the soft dark band under the lyric line wherever the glowing pawn field fills the bottom of frame
    const bandP = P && BAND_P_ON;
    const groundP = P && GROUND_ON && (s === 'C' || s === 'D') ? GROUND_P[s] : 0;
    const bandK = groundP > 0 ? 0 : s === 'G' ? 1 : s === 'E' ? (bandP ? LYRIC_BAND_P.E : 0.7) : s === 'B' ? 0.7 : s === 'C' && bandP ? LYRIC_BAND_P.C : 0;
    if (bandK > 0) lyricBand(c, cin.W, cin.H, P, LYRIC_BAND * bandK);
    lyricGround(c, cin.W, cin.H, groundP);
    if (!P && GROUND_L_ON && s === 'C') lyricGround(c, cin.W, cin.H, GROUND_L.C.a, GROUND_L.C.top);
    // the conditions: a big plate on "win", then it docks to the corner chip for the rest of the verse
    if (t >= T.win - 0.05) {
      const dock = smooth(seg(t, T.win + COND_HOLD, T.win + COND_HOLD + COND_DOCK));
      if (dock < 1) condPlate(c, cin.W, cin.H, P, top, t - T.win, dock, { tag: V1.conditions.tag, lines: V1.conditions.plate, src: V1.conditions.plateSrc });
      chip(c, 64, top, V1.conditions.tag, V1.conditions.lines, smooth(seg(dock, 0.6, 1)), { k: P ? 1.25 : 1, src: V1.conditions.src, color: '#EFE4CC', wrap });
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    // verses: Fraunces italic, low, on the calm dark floor / ground of each shot
    // (the last line, from its shot's cut on: higher, clear of the chorus caption that arrives under it: LAST_LINE_PLACE)
    const last = LAST_LINE_ON && !!T && t >= T.lines[7] - CUT_LEAD;
    const place = last ? (P ? LAST_LINE_PLACE.portrait : LAST_LINE_PLACE.landscape) : P ? 0.87 : 'low';
    return { theme: 'night', place, scale: P ? 0.95 : 1, width: P ? 0.88 : 0.8 };
  },
};
export default section;
