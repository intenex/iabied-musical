import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, hit, path } from '../../../kit/anim.ts';
import { LatticeShip } from '../../../heroes/ps-ship.ts';
import { CodexFigure, FIGURE_POSES, codexReady, sheetCard, type FigurePose } from '../../../heroes/ps-codex.ts';
import { PsShore, gradeShore } from '../../../heroes/ps-shore.ts';
import { CodexStrip, STRIP, GLYPH } from './pre-diagram.ts';
import { VOICES, layFilmLook, r3On, r8On, r9On, LENS, lensPlanes } from '../look.ts';
import { PS } from '../palette.ts';
import { preTimes, findLine, type PreTimes } from './pre-time.ts';
import { PLACES, SHIP_AT, SHIP_HEADING, SHIP_GLOW, SHIP_LIGHT, turnTo, MOCK_CAM } from './pre-set.ts';
import { voiceWords } from './talk.ts';
import { laughAt } from './laugh.ts';
import { minJerk, move } from '../../../kit/motion.ts';
import { dip, type Dip } from './kick.ts';
import { accent } from '../../../heroes/ps-talk.ts';

/**
 * PRE-CHORUS (builder B) · 44.1–66.2 · "Spell it out!".
 * Book: Ch. 6's opening parable. The good guesser: "what if they have greatly
 * improved versions of bows and arrows the same way they have improved boats?
 * What if they've gone beyond bows and arrows, to weapons we can't dodge…" The
 * skeptic: "Tell me exactly how they could win against us; spell out all the
 * details." The guess: "Maybe they simply point a long stick at us, and we
 * fall over dead." It sounds like cheating in a children's game of pretend.
 *
 * Shots (each cuts at its first word, minus CUT_LEAD):
 *   P1 STRIP   "But if their boats are bigger, then their weapons could be too" / "What if they have
 *              weapons we can't picture?": the lookout's codex strip unfolded on the sand (pre-diagram.ts).
 *              She speaks (her turquoise scroll); CANOE draws on "boats", → SHIP on "bigger", BOW on
 *              "weapons"; on "could be too" the BOW arrow runs the length of the strip and the camera tracks
 *              it out to the edge of the light, where the last panel is an EMPTY picture cell; on "picture"
 *              its border is ruled in lattice light (the only ruled lines on her page)
 *   P3 DUO     "Tell me then, what will you do?": the two across the fire, the circle tightening on them
 *   P4 SLAM    THE SKEPTIC "Then spell it out!": he slams a blank amate sheet down on "out"
 *   P5 DETAIL  "Every detail!": over the blank sheet, his finger jabbing at it, nothing on it
 *   P6 SHOW    "Show me how they'd win!": arms out, daring her
 *   P7 DRAW    THE LOOKOUT "Maybe they point a stick at you": she draws, in codex ink, a figure pointing a stick
 *   P8 FALL    "And you fall over dead" (whispered): a second figure, lying down; the fire lower, quiet
 *   P9 LAUGH   THE SKEPTIC "A stick!": he laughs (a jagged laugh-scroll) and waggles a driftwood stick at her
 *              (ch1 opens on the same set-up, MOCK_CAM, and cuts on "stick")
 *
 * Words: copy.ts PRE. Times: pre-time.ts. Places: pre-set.ts. Edit map: ../EDIT.md (B block).
 */

// ---------------------------------------------------------------- tuning
/** each shot cuts this long before its first word */
const CUT_LEAD = 0.1;
/** the codex strip on the sand (its centre, world; it runs 6.6 m along x, its far end out in the dark);
 *  the lookout kneels behind its first panels, facing us; the empty frame stands in the dark past its end */
const STRIP_AT = new THREE.Vector3(1.3, 0.004, 1.45);
const STRIP_LOOKOUT = new THREE.Vector3(-1.95, 0, 0.66);
/** (9:16: she kneels further along, so the tall frame keeps her and the first panels together) */
const STRIP_LOOKOUT_P = new THREE.Vector3(-1.25, 0, 0.6);
const FRAME_AT = new THREE.Vector3(5.3, 0, 1.4);
/** P1: the "?" draws on "can't", the frame's faint self-light in the dark */
const MARK_DUR = 0.4;
const FRAME_LIFT = 0.05;
/** P1, the empty frame (sweep 7, lens B: it stood flat-lit in a black void, balanced on its bottom edge on nothing):
 *  it hangs on two posts planted in the sand behind its side borders (`FRAME_POSTS`: thickness, how far they rise
 *  past its top and go into the sand, m; `hang` lifts its bottom edge off the sand), and a cold moon key from up and
 *  right of the lens lays a pool of light round it on the sand (`CELL_KEY`: offset from the frame's foot (world m),
 *  power, cone (rad), softness, shadow bias; it casts the frame's and the posts' shadows), on with the cut on "What"
 *  (a new shot: no fade in) and off again at the cut to P3 */
const FRAME_POSTS = { w: 0.032, over: 0.09, under: 0.25, hang: 0.035 };
const CELL_KEY = { off: new THREE.Vector3(1.4, 3.0, 1.8), power: 14, angle: 0.5, penumbra: 0.9, bias: -0.0006 };
/** P1: when each ink layer draws (lead before its word, duration s) */
const INK = { canoe: [0.05, 0.7], ship: [0.1, 0.9], bow: [0.05, 0.55], arrow: [0.0, 1.55] } as const;
/** P1: the glyphs her brush draws (the two by her knee; the ship and the arrow ink themselves while she points along
 *  the strip), and how long before a glyph inks her hand eases onto it and how long after it eases off (s) (handReach) */
const HAND_DRAWS: Record<keyof typeof INK, boolean> = { canoe: true, ship: false, bow: true, arrow: false };
const REACH_IN = 0.3;
const REACH_OUT = 0.35;
/** P1: the cut from the strip to the empty frame comes this long before "What"; until then the strip framing pans
 *  this far (m, its look point) after the arrow running off the strip's end, starting P1_PAN_LEAD s before "could"
 *  (sweep 7: 1.1 m from "could" alone was the film's fastest move, a 0.97 s swing peaking 32 px/frame in 16:9 and 39
 *  in 9:16 with a kink at each end, right before the cut; now a slow drift along the strip from "weapons").
 *  16:9 holds still on the panels instead (land 0, sweep 7's thirteenth pass): the drift carried the skeptic's shield
 *  into the read-along's top band ("could be too") and her off the left edge; the arrow now runs out of the frame's
 *  right edge toward the cell, and the cut on "What" picks it up there */
const P1_CUT_LEAD = 0.1;
const P1_PAN = { land: 0, port: 0.8 };
const P1_PAN_LEAD = 0.5;
/** P1: the part of that pan the camera itself travels (1 = a truck alongside the strip, no turn). 9:16 looks steeply
 *  down on the strip, so a turn there spins the strip in the frame (round 3, mv-08g: 0.35 rolled it 26 px/frame at
 *  48.8, 51 px/frame in all) */
const P1_PAN_TRUCK = { land: 0.35, port: 1.0 };
/** P1: the camera stays on her until this long before "boats", then moves to the first panels (0.8: the rise starts
 *  with the cut, the shot opens at 44.1; 16:9 was 0.75 until sweep 7's twelfth pass) */
const OPEN_HOLD_LEAD = { land: 0.8, port: 0.8 };
/** P1: …and lands on the panels this long after "boats" (one unhurried move, about 2.75 s, landing before "then": the
 *  landscape open tilts down from her face to the sheet, so a shorter move peaks near a whip; round 3, mv-08g:
 *  1.3 -> 2.0, the 9:16 move peaked 52 px/frame at 45.2; sweep 7: 2.0 -> 2.4, landing on "then" (47.3) still
 *  before the bow inks, 39 -> ~34 px/frame in 9:16). 9:16 (tenth pass): the rise starts with the cut (the shot opens
 *  at 44.1) and settles into the pan along the strip after "weapons" (P1_PAN), so it has 4.4 s; 16:9 the same since the
 *  twelfth pass (it was 2.4) */
const P1_SETTLE = { land: 3.6, port: 3.6 };
/** P1: the rise is an orbit about a look point gliding from her to the strip (1) or a straight lerp of the camera and
 *  look points (0). The orbit turns the view at an even rate and grows the distance geometrically (the picture shrinks
 *  by the same factor each frame), so the move isn't bunched in its middle (the lerp pulled back hardest mid-rise).
 *  9:16 (tenth pass): 34.3 -> 21.6 px/frame with P1_SETTLE.port 3.6. 16:9 (twelfth pass): with the wider panels
 *  framing (P1_CAM.land.panels) and the 4.4 s clock, 24.4 -> 18.3 px/frame, her head in the frame all the way */
const P1_ORBIT = { land: 1, port: 1 };
/** P1: the lattice rule round the empty cell starts this long before "picture" and takes RULE_DUR */
const RULE_LEAD = 0.05;
const RULE_DUR = 0.75;
/** P1 camera keys: [time key, camera pos, look-at] (world); landscape and portrait.
 *  (landscape: the open leaves headroom over her and the panels keep her at the left edge, so the read-along's
 *  top band runs over the sea and sand, never her face; the cell sits low enough for its line above the frame.
 *  Sweep 7, twelfth pass: land.panels 18% farther back, aimed 0.13 m higher and 0.25 m right ((-0.4, 1.95, 4.05) ->
 *  (-0.4, 0.42, 1.25) before): her headdress was cut by the top of the frame from ~47 s and the read-along ran
 *  across her arm; now she is whole with headroom, the sea is the top band and the strip's rows stay in) */
const P1_CAM = {
  land: {
    open: [new THREE.Vector3(-1.15, 1.1, 2.9), new THREE.Vector3(-1.8, 1.15, 0.66)],
    panels: [new THREE.Vector3(-0.15, 2.25, 4.61), new THREE.Vector3(-0.15, 0.55, 1.25)],
    cell: [new THREE.Vector3(4.25, 1.1, 3.55), new THREE.Vector3(5.0, 0.76, 1.4)],
    push: [new THREE.Vector3(4.65, 0.92, 3.0), new THREE.Vector3(5.25, 0.82, 1.4)],
    fov: 40,
  },
  port: {
    open: [new THREE.Vector3(-0.85, 1.05, 2.9), new THREE.Vector3(-1.2, 0.72, 0.6)],
    panels: [new THREE.Vector3(-0.6, 5.2, 2.8), new THREE.Vector3(-0.6, 0.0, 1.25)],
    cell: [new THREE.Vector3(4.55, 1.3, 4.3), new THREE.Vector3(5.15, 0.6, 1.4)],
    push: [new THREE.Vector3(4.85, 1.05, 3.55), new THREE.Vector3(5.3, 0.62, 1.4)],
    fov: 52,
  },
};
/** the lit circle tightens on the two speakers (radius at the start, by "Tell me", and in the whisper) */
const RADIUS = { open: 6.5, tight: 4.15, whisper: 3.7 };
/** P8: the firelight drops for the whisper */
const WHISPER_FIRE = 0.72;
/** P3 duo camera [pos, look] */
/** (portrait: over his shoulder, across the fire to her) */
const P3_CAM = { land: [new THREE.Vector3(0.25, 1.3, 4.9), new THREE.Vector3(-0.1, 1.15, -1.3)], port: [new THREE.Vector3(3.6, 1.5, 1.3), new THREE.Vector3(-1.6, 1.25, -1.25)] };
/** round 9 `stub` (9:16, P3): the camera steps this far to its left (m), still aimed at the same point, so the tip
 *  of the skeptic's sword, near the lens, slides out past the right edge (it poked in at mid-height, a stub that
 *  belonged to nothing) while the lookout and the fire, further off, barely move (`&r9stub=0`: P3_CAM.port as it was) */
const P3_STUB_V = new THREE.Vector3(-0.18, 0, 0.37);
/** and the 9:16 lens a touch longer (deg; was 50), so neither the sword's tip at the right nor the near shield's rim at
 *  the bottom-left corner (which the step brings in) reaches the frame */
const P3_STUB_FOV = 47;
const R9_STUB = r9On('stub');
/** round 9 `moon` (16:9, P3): the moon's disc, half out of the frame's top edge for the whole shot, is out
 *  (its glow and light stay; `moonDisc` in heroes/ps-shore.ts); `&r9moon=0` shows it */
const R9_MOON = r9On('moon');
/** P4: the blank sheet: held at his chest, slammed onto the sand at PLACES.sheet on "out" */
const SHEET_SCALE = 1.75;
const SLAM_FALL = 0.16;
/** P4 (sweep 7): where his near fist grips the sheet's top edge (drawing cm: feet at (0, 0), facing her): held low as
 *  the shot opens, raised at her on "spell", driven down to the sand on "out" (with his lean); the sheet hangs from the
 *  fist (its top edge GRIP_DROP m under the fist's centre, a hair behind it, so the fist reads in front of the edge).
 *  It used to float in front of his face with his arms raised behind it, no hand on it. */
const P4_GRIP = { low: [36, 108] as [number, number], high: [48, 140] as [number, number], slam: [50, 95] as [number, number] };
/** P4: where along the sheet's top edge he grips it (0 = its end nearest him, 0.5 = the middle): it hangs out toward her, clear of his face and chest */
const GRIP_ALONG = 0.25;
const GRIP_DROP = 0.035;
/** P3-P8 (sweep 7): he drives his shield into the sand at his back on "do" (the plant lands on the word, over
 *  SHIELD_DOWN.dur), freeing his near hand for the sheet; it stands there (world offset from PLACES.skeptic) until the
 *  laugh (P9), which keeps his old framing with it on his arm. The shield rides on the near forearm and hid any fist
 *  that held the sheet. */
const SHIELD_DOWN = { at: new THREE.Vector3(0.5, 0, -0.3), dur: 0.35 };
/** P5: he drops to one knee at the sheet's edge and jabs his near hand down at it (the hand stops this far over the
 *  paper, m: a codex arm can't reach the sand from a knee) under the moon over the sea at the camera's back, lifted
 *  to key his front (× the shore's moonlight; the fire behind him left him a near-black shape) */
const P5_KNEEL = 1;
/** P5: he knelt this much nearer the sheet (m, toward it) after the cut */
const P5_STEP = 0.15;
const P5_MOON = 3.2;
/** P4: the sheet's size in his hand (x SHEET_SCALE; it's laid out at the full size from P5 on, after the cut) */
const HELD_SCALE = 0.8;
const P4_CAM = { land: [new THREE.Vector3(1.3, 0.62, 2.05), new THREE.Vector3(1.45, 0.86, -1.55)], port: [new THREE.Vector3(0.75, 0.65, 2.3), new THREE.Vector3(1.25, 0.9, -1.55)] };
/** P5 over the sheet; P6 medium on him */
/** (from the sea side: the fire glows beyond the blank sheet, he leans in over it) */
const P5_CAM = { land: [new THREE.Vector3(1.05, 1.8, -4.5), new THREE.Vector3(1.4, 0.8, -1.55)], port: [new THREE.Vector3(1.1, 2.3, -4.5), new THREE.Vector3(1.35, 0.8, -1.55)] };
const P6_CAM = { land: [new THREE.Vector3(0.05, 1.42, 1.35), new THREE.Vector3(1.75, 1.35, -1.5)], port: [new THREE.Vector3(0.2, 1.5, 2.0), new THREE.Vector3(1.6, 1.3, -1.5)] };
/** P7/P8: she kneels at the sheet's left; the camera over the sheet */
const DRAW_LOOKOUT = new THREE.Vector3(0.38, 0, -1.74);
/** P7: where she kneels to paint (the sheet's near-left corner, so the figure she paints is within reach as the
 *  camera sees it), how deep she bows over it (rad), the brush's tilt from straight down (rad, + leans its point
 *  forward), the stroke's share of the draw before the flick along the stick, how far the flick runs (sheet cm),
 *  how high the brush lifts off after it and how much it hops between strokes (m) */
const DRAW_AT = new THREE.Vector3(0.18, 0, -1.22);
const BRUSH_LEAN = 0.62;
const BRUSH_TILT = 0.45;
const BRUSH_FIGURE_END = 0.9;
const BRUSH_FLICK_X = -6;
const BRUSH_LIFT = 0.06;
const BRUSH_HOP = 0.006;
/** P7/P8: the skeptic stands back a little, watching her draw */
const SKEPTIC_WATCH = new THREE.Vector3(2.35, 0, -1.4);
const P7_CAM = { land: [new THREE.Vector3(1.5, 2.05, 0.85), new THREE.Vector3(0.85, 0.3, -1.7)], port: [new THREE.Vector3(0.8, 2.05, 0.15), new THREE.Vector3(0.74, 0.5, -1.5)] };
const P8_CAM = { land: [new THREE.Vector3(1.25, 0.95, -0.55), new THREE.Vector3(1.07, 0.05, -1.66)], port: [new THREE.Vector3(1.3, 1.78, -0.42), new THREE.Vector3(1.28, 0.04, -1.72)] };
/** P1's read-along in landscape (fraction of the frame height): the strip's line in the top band over the sea, in two
 *  balanced rows ("But if their boats are bigger, / then their weapons could be too") in the gap between her
 *  headdress (left) and the skeptic's shield (right), clear of both through the whole rise; the cell's line above the
 *  empty frame. Both use the same width, x and scale, so the line sung across the cut on "What" ("too" ends after it)
 *  and the one arriving before it don't move or reflow at the cut (sweep 7's thirteenth pass: the strip's line was one
 *  row, 0.84 wide at 0.21, x 0.58, and crossed the top of her head ~45.8-47.8). Portrait keeps LYRIC.P1 */
const P1_LYRIC = { strip: 0.18, cell: 0.21 };
const P1_LYRIC_W = 0.6;
/** …its centre (fraction of the frame width; 0.505 splits the room: ~20 px from her feathers at 46.8, ~25 px from
 *  his shield at 48.9, at 1920x1080) and a touch smaller, so the rows fit that gap */
const P1_LYRIC_X = 0.505;
const P1_LYRIC_SCALE = 0.9;
/** read-along placement per shot: [landscape, portrait] (fraction of the frame height) */
const LYRIC: Record<Shot, [number, number]> = { P1: [0.25, 0.13], P3: [0.86, 0.84], P4: [0.17, 0.15], P5: [0.13, 0.12], P6: [0.86, 0.84], P7: [0.13, 0.12], P8: [0.13, 0.12], P9: [0.84, 0.8] };
/** round 8, 9:16 P1 on the strip, before the cut on "What" (`&r8bloom=0` shows the before: LYRIC.P1's 0.13, centred):
 *  the block one row higher and a little left (`x`: its centre, fraction of the width), so "weapons could be too" clears
 *  the flame's tip and the fire's bloom as the pan brings the bowl in under it (46.5-49.3; pale words lay on the bright
 *  halo). The cell after the cut keeps LYRIC.P1, so the next line ("What if they have weapons...") now arrives with the
 *  cut, on the night sky, instead of fading in over the bloom from 49.0; `wholeByFirst` has it whole as "What" is sung */
const P1_STRIP_V = { place: 0.105, x: 0.41 };
const R8_BLOOM = r8On('bloom');
/** round 8, P3 (`&r8foot=0` shows the before, LYRIC.P3 at the foot): "What if they have weapons we can't picture? / Tell
 *  me then, what will you do?" stays in the night sky, where the line already stands before the cut on "Tell", instead
 *  of dropping across the fire bowl's foot and its stones (52.3-54.6). 16:9: P1's cell block as it is (P1_LYRIC.cell and
 *  its width, x and scale); 9:16: `P3_SKY_V` (keep it more than 0.03 from LYRIC.P4's 0.15, so "Then spell it out!"
 *  still arrives with its own shot) */
const P3_SKY_V = 0.105;
const R8_FOOT = r8On('foot');
/** P9 in 16:9: the read-along's place in the free sky left of his head (fractions of the frame) */
export const P9_SKY = { place: 0.2, x: 0.3 };
const P9_SKY_ON = r3On('laugh');
/** P9 in 9:16: the read-along in the empty sky above the ship and his head, off his thigh (fraction of the height) */
export const P9_SKY_V = 0.2;
const P9_SKY_V_ON = r3On('laughv');
/** exposure per shot */
const EXPOSURE: Record<Shot, number> = { P1: 1.05, P3: 1.05, P4: 1.05, P5: 1.05, P6: 1.05, P7: 1.05, P8: 1.0, P9: 1.05 };
/** P4: the camera's one soft dip as he slams the sheet down (m, lead and rise s; kick.ts dip(), was a shake()) */
const SLAM_DIP: Dip = { amt: 0.01, lead: 0.02, rise: 0.12 };
/** P5: his finger taps the sheet on "Ev-", "de-" and "-tail" (`tail` s after "detail"): it comes down over `rise` s to touch
 *  on the word and lifts `lift` m off again (accent(); it was a hit() that dropped the hand 16 cm in one frame on each word) */
const P5_JAB = { rise: 0.09, lift: 0.16, tail: 0.32 };
const SAMPLES = 9;

type Shot = 'P1' | 'P3' | 'P4' | 'P5' | 'P6' | 'P7' | 'P8' | 'P9';
interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
interface State {
  T: PreTimes;
  spans: Span[];
  W: PsShore;
  ship: LatticeShip;
  strip: CodexStrip;
  sheet: ReturnType<typeof sheetCard>;
  skeptic: CodexFigure;
  lookout: CodexFigure;
  /** P1's cold key on the empty frame (CELL_KEY) */
  key: THREE.SpotLight;
}
let S: State;

/** P1's rise (P1_ORBIT): from the key [camera, look] a to b at u, the look point gliding straight from a's to b's, the
 *  camera's offset from it turning at an even rate (slerp) while its length grows geometrically */
function orbitRise(a: THREE.Vector3[], b: THREE.Vector3[], u: number): [THREE.Vector3, THREE.Vector3] {
  const look = a[1].clone().lerp(b[1], u);
  const oa = a[0].clone().sub(a[1]);
  const ob = b[0].clone().sub(b[1]);
  const da = oa.length();
  const db = ob.length();
  const qa = new THREE.Quaternion();
  const q = new THREE.Quaternion().setFromUnitVectors(oa.clone().normalize(), ob.clone().normalize());
  const dir = oa.clone().normalize().applyQuaternion(qa.slerp(q, u));
  return [look.clone().add(dir.multiplyScalar(da * Math.pow(db / da, u))), look];
}

/** the two posts the empty frame hangs on (FRAME_POSTS): behind its side borders, leaning with it, planted in the sand */
function framePosts(cin: { envMap: THREE.Texture }, strip: CodexStrip): THREE.Group {
  const g = new THREE.Group();
  const F = STRIP.frame;
  const fr = strip.frame;
  fr.root.updateMatrixWorld(true);
  const nrm = new THREE.Vector3(0, 0, 1).applyQuaternion(fr.root.getWorldQuaternion(new THREE.Quaternion()));
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#6B4A2A'), roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.02 });
  for (const side of [-1, 1]) {
    const x = side * (F.w / 2 - 4);
    const foot = fr.world(x, 0);
    const top = fr.world(x, F.h);
    const dir = top.clone().sub(foot).normalize();
    // from FRAME_POSTS.under below the sand to FRAME_POSTS.over past the frame's top, just behind the card
    const a = foot.clone().addScaledVector(dir, -(foot.y + FRAME_POSTS.under) / Math.max(dir.y, 0.5));
    const b = top.clone().addScaledVector(dir, FRAME_POSTS.over);
    const len = a.distanceTo(b);
    const post = new THREE.Mesh(new THREE.BoxGeometry(FRAME_POSTS.w, len, FRAME_POSTS.w), mat);
    post.position.copy(a).add(b).multiplyScalar(0.5).addScaledVector(nrm, -(FRAME_POSTS.w / 2 + 0.006));
    post.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    post.castShadow = true;
    post.receiveShadow = true;
    g.add(post);
  }
  return g;
}

function spans(T: PreTimes): Span[] {
  const cut = (x: number) => x - CUT_LEAD;
  const list: [Shot, number][] = [
    ['P1', T.t0],
    ['P3', cut(T.tell)],
    ['P4', cut(T.then3)],
    ['P5', cut(T.every)],
    ['P6', cut(T.show)],
    ['P7', cut(T.maybe)],
    ['P8', cut(T.and)],
    ['P9', cut(T.a)],
  ];
  return list.map(([shot, t0], i) => ({ shot, t0, t1: i + 1 < list.length ? list[i + 1][1] : T.t1 }));
}
const shotAt = (t: number) => S.spans.find((s) => t >= s.t0 && t < s.t1) ?? S.spans[S.spans.length - 1];

/** where the lookout's brush is on her strip right now (world), or null when nothing is drawing */
/** the strip's glyphs in drawing order, each with the word it inks on (INK: [lead before the word, duration]) */
const GLYPHS: [keyof typeof INK, (T: PreTimes) => number][] = [
  ['canoe', (T) => T.boats],
  ['ship', (T) => T.bigger],
  ['bow', (T) => T.weapons],
  ['arrow', (T) => T.could],
];
/** the pen on glyph k at its progress u (0..1) */
function penAt(k: keyof typeof INK, u: number) {
  const st = STRIP;
  if (k === 'canoe') return S.strip.at(GLYPH.canoe[0] - 34 + 68 * u, GLYPH.canoe[1] + 7 * Math.sin(u * 20), 0.02);
  if (k === 'ship') return S.strip.at(-232 + 250 * u, st.row1 + 10 * Math.sin(u * 16), 0.02);
  if (k === 'bow') return S.strip.at(GLYPH.bow[0] - 20 + 44 * u, GLYPH.bow[1] + 12 * Math.sin(u * 14), 0.02);
  return S.strip.at(st.arrow2.x0 + (st.arrow2.x1 - st.arrow2.x0) * u, st.row2, 0.02);
}
/**
 * Her brush hand at t: a world point on the strip and how far her arm is on it (mix 0..1; 0 = pointing along the
 * arrow). It reaches REACH_IN s ahead of each glyph her brush draws (HAND_DRAWS), follows the pen, and leaves over
 * REACH_OUT s after it (two close glyphs blend, so the brush travels from one to the next). Before, the arm switched
 * between the pen and pointing in one frame at each glyph's start and end, and flickered on the bow, whose wiggling
 * pen crossed the old 1 m reach test (45.73, 47.73-48.27; mv-sweep 2026-10-30). Null when no glyph is near in time.
 */
function handReach(t: number, T: PreTimes) {
  const p = new THREE.Vector3();
  let sum = 0,
    mix = 0;
  for (const [k, word] of GLYPHS) {
    const t0 = word(T) - INK[k][0],
      t1 = t0 + INK[k][1];
    const q = penAt(k, Math.min(1, Math.max(0, (t - t0) / INK[k][1])));
    if (!HAND_DRAWS[k]) continue;
    const w = smooth(seg(t, t0 - REACH_IN, t0)) * (1 - smooth(seg(t, t1, t1 + REACH_OUT)));
    if (w <= 0) continue;
    p.addScaledVector(q, w);
    sum += w;
    mix = Math.max(mix, w);
  }
  return sum > 0 ? { point: p.divideScalar(sum), mix } : null;
}

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    await codexReady();
    const cin = ctx.cin;
    const T = preTimes(ctx);
    const W = new PsShore(cin);
    const ship = new LatticeShip(cin);
    const strip = new CodexStrip(cin);
    strip.place(STRIP_AT, FRAME_AT.clone().add(new THREE.Vector3(0, FRAME_POSTS.hang, 0)), -0.32);
    const posts = framePosts(cin, strip);
    const key = new THREE.SpotLight(new THREE.Color(PS.moon), 0, 0, CELL_KEY.angle, CELL_KEY.penumbra, 2);
    key.position.copy(FRAME_AT).add(CELL_KEY.off);
    key.target.position.copy(FRAME_AT).add(new THREE.Vector3(0, 0.45, 0));
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 9;
    key.shadow.bias = CELL_KEY.bias;
    const sheet = sheetCard(cin, ['pointer', 'fallen']);
    const skeptic = new CodexFigure(cin, 'skeptic').listen(voiceWords(ctx.clock, 'skeptic'));
    const lookout = new CodexFigure(cin, 'lookout').listen(voiceWords(ctx.clock, 'lookout'));
    // the speech scrolls: who is singing
    const words = (text: string) => findLine(ctx, 'pre', text)?.words.map((w) => w.t0);
    lookout.speak(T.but, T.tooEnd, { words: words('But if their boats are bigger, then their weapons could be too') });
    lookout.speak(T.what, T.doEnd, { words: words("What if they have weapons we can't picture? Tell me then, what will you do?") });
    skeptic.speak(T.then3, T.winEnd, { words: words("Then spell it out! Every detail! Show me how they'd win!") });
    lookout.speak(T.maybe, T.you2End, { words: words('Maybe they point a stick at you') });
    lookout.speak(T.and, T.deadEnd, { kind: 'whisper', words: words('And you fall over dead') });
    skeptic.speak(T.a, T.stick2End + 1.2, { kind: 'laugh' });
    ctx.group.add(W.group, ship.group, strip.card.root, strip.frame.root, sheet.root, skeptic.root, lookout.root, posts, key, key.target);
    strip.ruleOnFrame(ctx.group);
    S = { T, spans: spans(T), W, ship, strip, sheet, skeptic, lookout, key };
  },

  update(ctx, sub) {
    lensPlanes(ctx.cin, LENS.shoreFar); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const { cin } = ctx;
    const t = sub.t;
    const T = S.T;
    // the shot (and everything that switches with it) from the output frame's time, so a cut frame never
    // double-exposes two shots; all motion runs on the sub-frame time t (07-cinema.md "Rules of the house")
    const sp = shotAt(sub.frameT);
    const P = cin.portrait;
    gradeShore(cin, { exposure: EXPOSURE[sp.shot] });
    S.ship.update(t, { draw: 1, pos: SHIP_AT, heading: SHIP_HEADING, light: SHIP_LIGHT, construction: 0.18, glow: SHIP_GLOW });

    // the strip's ink (keyed to her words) and the rule round the empty cell
    const ink = (word: number, k: keyof typeof INK) => seg(t, word - INK[k][0], word - INK[k][0] + INK[k][1]);
    S.strip.set({
      layers: [ink(T.boats, 'canoe'), ink(T.bigger, 'ship'), ink(T.weapons, 'bow'), ink(T.could, 'arrow')],
      mark: seg(t, T.cant - 0.05, T.cant - 0.05 + MARK_DUR),
      rule: seg(t, T.picture - RULE_LEAD, T.picture - RULE_LEAD + RULE_DUR),
      // the ruled border belongs to this shot only (no lattice lines near the speakers before the chorus)
      ruleVis: sp.shot === 'P1' ? 1 : 0,
      frameLift: FRAME_LIFT,
    });

    // the blank sheet: held up by the skeptic, slammed down on "out", then drawn on
    const slamT = T.out;
    const sheetDown = t >= slamT;
    S.sheet.layer(0).set({ draw: seg(t, T.point - 0.05, T.you2End) });
    S.sheet.layer(1).set({ draw: seg(t, T.fall - 0.05, T.deadEnd + 0.1) });

    // the lit circle tightens
    let radius = lerp(RADIUS.open, RADIUS.tight, smooth(seg(t, T.t0 + 0.5, T.could)));
    radius = lerp(radius, RADIUS.whisper, smooth(seg(t, T.and - 0.4, T.and + 0.4)) * (1 - smooth(seg(t, T.a - 0.2, T.a + 0.1))));
    const fireI = lerp(1, WHISPER_FIRE, smooth(seg(t, T.and - 0.4, T.and + 0.3)) * (1 - smooth(seg(t, T.a - 0.2, T.a + 0.1))));

    const fig = (f: CodexFigure, pos: THREE.Vector3, cam: THREE.Vector3, look: THREE.Vector3, extra: Partial<FigurePose> = {}) =>
      f.pose({ ...FIGURE_POSES.idle, t, pos, ...turnTo(pos, cam, look), lift2: 0.04, ...extra });
    // the skeptic's shield, driven into the sand at his back on "do" (SHIELD_DOWN)
    const shieldDown = (tt: number): Partial<FigurePose> => ({ shieldPlant: smooth(seg(tt, T.do - SHIELD_DOWN.dur, T.do)), shieldAt: PLACES.skeptic.clone().add(SHIELD_DOWN.at) });
    let cam = new THREE.Vector3();
    let look = new THREE.Vector3();
    let fov = 38;
    let aperture = 0.015;
    let focus: number | undefined;

    if (sp.shot === 'P1') {
      const C = P ? P1_CAM.port : P1_CAM.land;
      // keys: open on her → frame the first panels → track the arrow to the empty cell → push in on it
      const k0 = T.t0;
      const k1 = T.boats - 0.15;
      const k2 = T.could;
      const k3 = T.could + INK.arrow[1] + 0.05;
      const asp = P ? 'port' : 'land';
      const u1 = minJerk(seg(t, k1 - OPEN_HOLD_LEAD[asp], k1 + P1_SETTLE[asp]));
      const u3 = easeInOutCubic(seg(t, k3, sp.t1 + 0.4));
      // "could be too": the panels framing pans slowly after the arrow as it runs off the strip; on "What" a cut
      // (picked on the frame's time) to the empty frame in the dark, the arrow arriving at it; then the push in
      if (sub.frameT < T.what - P1_CUT_LEAD) {
        const pan = minJerk(seg(t, k2 - P1_PAN_LEAD, T.what - P1_CUT_LEAD)) * P1_PAN[asp];
        [cam, look] = P1_ORBIT[asp] ? orbitRise(C.open, C.panels, u1) : [C.open[0].clone().lerp(C.panels[0], u1), C.open[1].clone().lerp(C.panels[1], u1)];
        cam.add(new THREE.Vector3(pan * P1_PAN_TRUCK[asp], 0, 0));
        look.add(new THREE.Vector3(pan, 0, 0));
      } else {
        cam = C.cell[0].clone().lerp(C.push[0], u3);
        look = C.cell[1].clone().lerp(C.push[1], u3);
      }
      // while tracking, the camera leads with the arrow's head
      fov = C.fov;
      aperture = 0.004;
      // her brush follows the ink being drawn while it's in reach; after that she points along the arrow (handReach
      // eases the hand onto and off each glyph)
      const at = P ? STRIP_LOOKOUT_P : STRIP_LOOKOUT;
      const hand = handReach(t, T);
      fig(S.lookout, at, cam, STRIP_AT.clone().add(new THREE.Vector3(3, 0, 0)), {
        kneel: 1,
        hold: 'brush',
        lean: 0.28,
        head: 0.25,
        arm: [1.25, 0.15] as [number, number],
        ...(hand ? { armToWorld: hand.point, armMix: hand.mix, bend: 1 as const } : {}),
      });
      fig(S.skeptic, PLACES.skeptic, cam, PLACES.lookout, { arm: [0.3, 1.6], backArm: [0.4, 1.8] });
      S.sheet.set({ show: 0 });
    } else if (sp.shot === 'P3') {
      const C = P ? P3_CAM.port : P3_CAM.land;
      const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
      cam = C[0].clone().add(new THREE.Vector3(0, -0.05, -0.6).multiplyScalar(u));
      if (P && R9_STUB) cam.add(P3_STUB_V);
      look = C[1];
      fov = P ? (R9_STUB ? P3_STUB_FOV : 50) : 36;
      aperture = 0.014;
      fig(S.lookout, PLACES.lookout, cam, PLACES.skeptic, { ...FIGURE_POSES.point, arm: [1.15, 0.25] });
      fig(S.skeptic, PLACES.skeptic, cam, PLACES.lookout, { arm: [0.3, 1.6], backArm: [0.4, 1.8], head: -0.05, ...shieldDown(t) });
      S.sheet.set({ show: 0 });
    } else if (sp.shot === 'P4') {
      // he slams the blank sheet down
      const C = P ? P4_CAM.port : P4_CAM.land;
      cam = C[0].clone().add(dip(t, slamT, SLAM_DIP));
      look = C[1];
      fov = P ? 52 : 40;
      aperture = 0.014;
      const raise = smooth(seg(t, sp.t0, T.spell));
      const down = smooth(seg(t, slamT - SLAM_FALL, slamT));
      // his near fist on the sheet's top edge: low, raised at her on "spell", driven down on "out", then it lets go
      // and the arm comes back up a little
      const f = seg(t, slamT - SLAM_FALL, slamT);
      const held = P4_GRIP.low.map((v, i) => lerp(v, P4_GRIP.high[i], raise)) as [number, number];
      const grip = held.map((v, i) => lerp(v, P4_GRIP.slam[i], f * f)) as [number, number];
      const after = smooth(seg(t, slamT, slamT + 0.5));
      fig(S.skeptic, PLACES.skeptic, cam, PLACES.lookout, {
        ...(t < slamT ? { armTo: grip, hold: 'fist' as const } : { arm: [lerp(0.75, 0.45, after), lerp(0.5, 0.35, after)] as [number, number] }),
        backArm: [lerp(0.3, 0.8, raise) * (1 - down) + 0.4 * down, 0.55],
        lean: 0.32 * down * (1 - 0.4 * after),
        head: 0.15 * down,
        ...shieldDown(t),
      });
      fig(S.lookout, PLACES.lookout, cam, PLACES.skeptic, {});
      placeSheet(t, slamT, cam);
    } else if (sp.shot === 'P5') {
      const C = P ? P5_CAM.port : P5_CAM.land;
      const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
      cam = C[0].clone().add(new THREE.Vector3(0, -0.12, -0.15).multiplyScalar(u));
      look = C[1];
      fov = P ? 50 : 38;
      aperture = 0.012;
      // jabs on "Ev-", "de-" and "-tail" (P5_JAB): his near hand (the shield is in the sand now) drives down at the
      // sheet's near edge on the word, then up; he's down on one knee at the edge
      const jab = Math.max(...[T.every, T.detail, T.detail + P5_JAB.tail].map((w) => accent(t - (w - P5_JAB.rise), P5_JAB.rise)));
      const k = Math.min(1, Math.max(0, (t - T.every) / 1.2));
      const tap = S.sheet.world(8 - 6 * k, 4 - 8 * k).add(new THREE.Vector3(0, 0.05 + P5_JAB.lift * (1 - jab), 0));
      const kneelAt = PLACES.skeptic.clone().lerp(PLACES.sheet, P5_STEP / PLACES.skeptic.distanceTo(PLACES.sheet));
      fig(S.skeptic, kneelAt, cam, PLACES.lookout, { kneel: P5_KNEEL, armToWorld: tap, hold: 'fist', bend: -1, backArm: [0.3, 0.6], lean: 0.62 + 0.08 * jab, head: 0.3, ...shieldDown(t) });
      fig(S.lookout, PLACES.lookout, cam, PLACES.skeptic, {});
      placeSheet(t, slamT, cam);
    } else if (sp.shot === 'P6') {
      const C = P ? P6_CAM.port : P6_CAM.land;
      const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
      cam = C[0].clone().add(new THREE.Vector3(0.1, 0, -0.25).multiplyScalar(u));
      look = C[1];
      fov = P ? 48 : 34;
      aperture = 0.012;
      const open = easeOutExpo(seg(t, T.show - 0.1, T.how + 0.2));
      fig(S.skeptic, PLACES.skeptic, cam, PLACES.lookout, { arm: [lerp(0.5, 1.75, open), 0.25], backArm: [lerp(0.4, 1.95, open), 0.35], lean: -0.06 * open, head: -0.08 * open, ...shieldDown(t) });
      fig(S.lookout, PLACES.lookout, cam, PLACES.skeptic, {});
      placeSheet(t, slamT, cam);
    } else if (sp.shot === 'P7' || sp.shot === 'P8') {
      const C = sp.shot === 'P7' ? (P ? P7_CAM.port : P7_CAM.land) : P ? P8_CAM.port : P8_CAM.land;
      const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
      cam = C[0].clone().add(new THREE.Vector3(0, -0.06, -0.12).multiplyScalar(u));
      look = C[1];
      fov = P ? 50 : 38;
      aperture = sp.shot === 'P8' ? 0.01 : 0.012;
      // P7: she kneels at the sheet's near corner and paints the pointing figure with her brush: its point travels
      // over the figure as it inks (head to feet), then flicks out along the stick, and the ruled line runs on by
      // itself across the sheet. P8 (whispered): the fallen figure inks itself; she sits back, the brush raised.
      const at = DRAW_AT;
      let tip: THREE.Vector3 | undefined;
      if (sp.shot === 'P7') {
        const u = seg(t, T.point - 0.05, T.you2End);
        // sheet cm: the figure spans x −25…−18, y −18 (feet) … 15 (head); the stick leaves its hand at y 6.3
        const fig1 = seg(u, 0, BRUSH_FIGURE_END);
        const flick = seg(u, BRUSH_FIGURE_END, 1);
        const bx = flick > 0 ? lerp(-18, BRUSH_FLICK_X, minJerk(flick)) : -21.5 + 3 * Math.sin(fig1 * Math.PI * 9);
        const by = flick > 0 ? 6.3 : lerp(14, -16, fig1);
        // the brush lifts off the paper as the flick ends (the line runs on alone)
        const lift = 0.004 + BRUSH_LIFT * minJerk(seg(flick, 0.6, 1)) + BRUSH_HOP * Math.abs(Math.sin(fig1 * Math.PI * 9)) * (flick > 0 ? 0 : 1);
        const P0 = S.sheet.world(bx, by).add(new THREE.Vector3(0, lift, 0));
        // seen from this camera: where the paper point lies on HER card's plane (she is a paper cut-out standing
        // nearer the camera than the drawing, so the touch is true on screen)
        const { yaw } = turnTo(at, cam, PLACES.sheet);
        const n = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        const d = P0.clone().sub(cam);
        const k = at.clone().sub(cam).dot(n) / d.dot(n);
        tip = cam.clone().addScaledVector(d, k);
      }
      fig(S.lookout, at, cam, PLACES.sheet, {
        kneel: 1,
        hold: 'brush',
        lean: sp.shot === 'P7' ? BRUSH_LEAN : 0.15,
        head: sp.shot === 'P7' ? 0.38 : 0.22,
        ...(tip ? { propTipToWorld: tip, propAngle: Math.PI + BRUSH_TILT } : { arm: [0.55, 1.25] as [number, number], propGrip: Math.PI - 0.4 }),
        bend: 1,
      });
      fig(S.skeptic, SKEPTIC_WATCH, cam, PLACES.sheet, { arm: [0.3, 1.6], backArm: [0.4, 1.8], lean: 0.1, head: 0.15, ...shieldDown(t) });
      placeSheet(t, slamT, cam);
    } else {
      // P9: he laughs: "A stick!"
      const C = P ? MOCK_CAM.port : MOCK_CAM.land;
      cam = C.pos.clone();
      look = C.tgt;
      fov = C.fov;
      aperture = 0.016;
      // he raises the stick on "A", and laughs from "stick" (laugh.ts: ha-ha bursts dying away, the stick waggling)
      const L = laughAt(t, T.stick2);
      const up = move(t, T.a - 0.25, T.stick2 + 0.05, { antic: 0.08, over: 0.06, settle: 0.3 });
      fig(S.skeptic, PLACES.skeptic, cam, PLACES.lookout, { hold: 'stick', arm: [lerp(0.3, 1.25, up) + L.arm, 0.15], backArm: [-0.1, 0.4], head: -0.18 * up + L.head, lean: -0.04 * up + L.lean });
      fig(S.lookout, PLACES.lookout, cam, PLACES.skeptic, { head: 0.1 });
      placeSheet(t, slamT, cam);
    }
    void sheetDown;
    cin.shot(cam, look, { fov, aperture, focus });
    S.W.update(cin, { t, radius, intensity: fireI, ship: S.ship.lightInfo(), moon: sp.shot === 'P5' ? P5_MOON : 1, moonDisc: sp.shot === 'P3' && !P && R9_MOON ? 0 : 1 });
    // P1's cold key on the empty frame: from the cut on "What" to the cut to P3
    const cellOn = sp.shot === 'P1' && sub.frameT >= T.what - P1_CUT_LEAD;
    S.key.intensity = cellOn ? CELL_KEY.power : 0;
    S.key.visible = cellOn;

    function placeSheet(tt: number, slam: number, camPos: THREE.Vector3) {
      void camPos;
      const tr = turnTo(PLACES.skeptic, cam, PLACES.lookout);
      const sc = SHEET_SCALE * HELD_SCALE;
      // in his fist: hanging from its top edge, upright, turned to the camera, a hair behind the fist
      const n = new THREE.Vector3(Math.sin(tr.yaw), 0, Math.cos(tr.yaw));
      const fwd = new THREE.Vector3(Math.cos(tr.yaw), 0, -Math.sin(tr.yaw)).multiplyScalar(tr.face);
      const heldPos = () =>
        S.skeptic
          .handWorld('front')
          .add(new THREE.Vector3(0, -(0.22 * sc - GRIP_DROP), 0))
          .addScaledVector(fwd, (0.5 - GRIP_ALONG) * 0.64 * sc)
          .addScaledVector(n, -0.012);
      if (sp.shot !== 'P4' && tt < slam) {
        S.sheet.set({ show: 0 });
        return;
      }
      if (tt < slam - SLAM_FALL) {
        S.sheet.set({ pos: heldPos(), yaw: tr.yaw, tilt: 0, scale: sc });
        return;
      }
      // driven down in his fist, tipping flat as it goes; it slaps the sand on "out" with a small bounce
      const f = seg(tt, slam - SLAM_FALL, slam);
      const bounce = tt > slam ? Math.exp(-(tt - slam) / 0.08) * Math.sin((tt - slam) * 40) * 0.04 : 0;
      const landed = PLACES.sheet.clone().setY(0.006);
      const pos = tt < slam ? heldPos().lerp(landed, f * f) : landed;
      pos.y += Math.abs(bounce) * 0.5;
      // (P4 keeps the size he held; the shots after the cut have it laid out at the full size)
      S.sheet.set({ pos, yaw: lerp(tr.yaw, 0, f), tilt: lerp(0, -Math.PI / 2, f) + bounce, scale: sp.shot === 'P4' ? sc : SHEET_SCALE });
    }
    void path;
    void STRIP;
  },

  hud(ctx) {
    S.ship.drawGlow(ctx.cin, 0.3);
    S.strip.rule.drawGlow(ctx.cin, 0.6);
  },

  lyrics(ctx, t) {
    const sp = shotAt(t);
    const [l, p] = LYRIC[sp.shot];
    // the strip's line is gone by the cut on "What" (sweep 8: it rose out of the frame's top over the cell's line)
    const goneBy = S.T.what - P1_CUT_LEAD;
    if (sp.shot === 'P1' && !ctx.cin.portrait) {
      const strip = t < S.T.what - P1_CUT_LEAD;
      return { ...VOICES, place: strip ? P1_LYRIC.strip : P1_LYRIC.cell, width: P1_LYRIC_W, x: P1_LYRIC_X, scale: P1_LYRIC_SCALE, goneBy };
    }
    // 9:16 P1 on the strip: one row higher and left, off the fire's bloom (round 8)
    if (sp.shot === 'P1' && ctx.cin.portrait && R8_BLOOM) {
      return t < goneBy ? { ...VOICES, ...P1_STRIP_V, goneBy } : { ...VOICES, place: p, goneBy, wholeByFirst: true };
    }
    // P3: the line stays in the sky across the cut on "Tell", off the bowl's foot (round 8)
    if (sp.shot === 'P3' && R8_FOOT) {
      if (ctx.cin.portrait) return { ...VOICES, place: P3_SKY_V, goneBy };
      return { ...VOICES, place: P1_LYRIC.cell, width: P1_LYRIC_W, x: P1_LYRIC_X, scale: P1_LYRIC_SCALE, goneBy };
    }
    // 16:9 P9: "A stick!" in the sky left of his head, off his hip and shield (round 3, `&r3laugh=0` shows the before)
    if (sp.shot === 'P9' && !ctx.cin.portrait && P9_SKY_ON) return { ...VOICES, place: P9_SKY.place, x: P9_SKY.x, goneBy };
    // 9:16 P9: the same, in the sky over his head (round 3, `&r3laughv=0` shows the before)
    if (sp.shot === 'P9' && ctx.cin.portrait && P9_SKY_V_ON) return { ...VOICES, place: P9_SKY_V, goneBy };
    return { ...VOICES, place: ctx.cin.portrait ? p : l, goneBy };
  },
  samples: SAMPLES,
};
export default section;
