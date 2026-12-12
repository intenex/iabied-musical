import './people-gen.ts';
import { calDesk } from './v1-desk.ts';
import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { REEL } from '../look.ts';
import { SHARED, A_V1 } from '../copy.ts';
import { FilmStock, Intertitle, loadFilmFonts, filmT, silverMat, silver } from '../../../heroes/al-film.ts';
import { AlPerson, armsAt, type IkTargets } from '../../../heroes/al-people.ts';
import { AlGauge } from '../../../heroes/al-gauge.ts';
import { QuartetInset } from '../../../heroes/al-people-inset.ts';
import { LanternSlide, Newspaper, PrintedCard, SLIDE, PAPER } from '../../../heroes/al-press.ts';
import { seg, clamp01, hash, softHit } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { contactCheck, boxOf } from '../../../kit/contact.ts';
import { v1Times, type V1Times } from './a-time.ts';
import { Lab, LAB, Smoke } from './v1-lab.ts';
import { pressCamera, posePressCamera, checkPressCamera } from './press-cam.ts';
import { ethylInk, ethylDye, stuntPhoto } from './v1-art.ts';
import { lanternCloth, AL_HUNG } from './b-chorus.ts';

/**
 * V1 (19.95 → 41.69; builder A): TEENY-TONE NEWS · REEL 1 · 1921 · A LITTLE LEAD IN GASOLINE. Sepia toning
 * (daylight history); the newsreel's subjects move undercranked (filmT). The crooner sings (the sing-along card).
 *   S1  19.95 → "Thomas"        the REEL 1 card (SHARED.newsreel.reels[0])
 *   S2  "Thomas" → "Put"        the lab door, its gilt lettering (A_V1.door: his name, CHEMIST, GENERAL MOTORS);
 *                                it swings open on "Midgley"; he looks up from his bench and holds up the bottle of
 *                                TETRAETHYL LEAD on "notion"; we push through the doorway to him
 *   S3  "Put" → SLIDE           the pipette: a drop of lead falls into the engine's fuel cup on "lead"; the
 *                                knocking engine (juddering, coughing) settles into a purr (v1-lab.ts › engine)
 *   S4  SLIDE → "poison"−      the ETHYL lantern slide (D's press): THE KNOCK-OUT FUEL!, and its honest small print
 *                                (cars ran fine without it; the other fixes just cost a little more)
 *   S5  → TOLL                  THE GAUGE, lead face (B's), on the lab wall: the red needle swings to POISON on
 *                                "poison" (the black hand rises with it), a gloved hand turns ALARM and the black
 *                                hand settles on NOT PROVEN on "proven"
 *   S5b TOLL → BASIN            the toll card (A_V1.toll: what lead in the air cost), over "see? So he washed his hands"
 *   S6  BASIN → SAFE            the stunt: he rubs his hands in the basin of TETRAETHYL LEAD, all smiles; the press
 *                                photographers' flash pans fire on "press" (white flash, a curl of smoke)
 *   S6b SAFE → PAGE             the gauge again: the black hand swings to SAFE AS CAN BE on "safe"; red stays on POISON
 *   S7  PAGE → CAL              THE EVENING UNDERSTATEMENT spins in (D's press): INVENTOR WASHES HANDS IN IT
 *   S8  CAL → SMILE             "(Then he got lead poisoning…": the desk calendar's 1923 leaf stamped LEAD POISONING
 *                                (VACATION); it tears off to LATER and AGAIN slams down on "second"
 *   S9  SMILE → 41.69           his sincere smile; the iris closes on it (ch1 starts on black)
 * Words: SHARED (newsreel, facts), A_V1 (copy.ts). Times: a-time.ts › v1Times. Set: v1-lab.ts. Art: v1-art.ts.
 */

// ---------------------------------------------------------------- tweakables
/** S2: the door opens over [Midgley + DOOR.t0, + DOOR.t1] (s); the push through the doorway [PUSH.t0, PUSH.t1] */
const DOOR = { t0: -0.1, t1: 0.75 };
const PUSH = { t0: 0.7, t1: 3.0 };
/** S3 starts this long before "Put"; the drop forms over DROP.form s and falls DROP.fall s before "lead" lands */
const PIPETTE_LEAD = 0.1;
const DROP = { form: 0.45, fall: 0.12 };
/** the engine purrs this long after the drop lands */
const PURR_AFTER = 0.25;
/** S4: the slide comes in this long before "motor" */
const SLIDE_LEAD = 0.68;
/** S4: the slide's height as a fraction of the 16:9 frame, and how far above centre it sits (fraction of frame height) */
const SLIDE_FILL = 0.7;
const SLIDE_UP = 0.1;
/**
 * S4 in 9:16 (sweep 10, round 7): the ETHYL slide and its read-along as one block on the hung sheet. `fill` = the
 * slide's width against the frame's, `y` = the camera's height against the slide's centre (m; higher = the picture
 * lower in the frame, toward the read-along, which keeps its place: the line is already up when the slide cuts in).
 * `before` is the camera until round 7 (`?alhung=0`).
 */
const SLIDE_TALL = { fill: 0.94, y: -0.04, before: { fill: 0.92, y: -0.12 } };
/**
 * where this slide's sheet hangs (m from the slide's centre; b-chorus.ts HUNG): its pole, the picture rail and its hem
 * all lie outside the 16:9 frame, which sees 0.57 over the slide's centre and 0.86 under it. `wall`, `foot`: the room's
 * light on the wall over the sheet and on the wainscot (this shot's grade is softer than the chorus's, so less of it)
 */
const SLIDE_SHEET = { pole: 0.68, rail: 1.01, hem: -0.94, wall: 0.045, foot: 0.03 };
/** S5: the gauge shot starts this long before "poison"; the knob turns over [proven − KNOB.lead, proven] */
const GAUGE_LEAD = 0.3;
/** (sweep 9) S5: the red needle's swing to POISON starts `lead` s before "poison" and lands `land` s after its onset */
const RED_HIT = { lead: 0.26, land: 0.07 };
const KNOB = { lead: 0.7 };
/** (mv7 w7) his hand on ALARM: a radio knob's grip from the front, his palm to the face, the thumb's pad on the knob's
 *  knurled side and the index's on the opposite edge of its face, the middle beside the index (al-people-parts
 *  HAND_SHAPES.knob). Solved on the rig's real fingertips (sweep 7 record, window 7): in the knob's own frame (its base
 *  on the case face; x right, y up, z out of the face) with the knob at `midDeg` (deg; where it ends on "proven", held
 *  longest and his reach is shortest), the hand's palm point (al-people HAND_PTS.palm) sits at `palmAt` (m), its
 *  fingers along `fing`, its palm facing `palm`. The hand turns with the knob (`follow` 1: the fingertips don't slide
 *  on it) and comes and goes `backOff` m straight out from the face. Window 6's pinch hung 4-8 cm in front of the
 *  knob: he stood out of reach (the arm fell 84 mm short) and the pinch shape's thumb and index don't meet across a
 *  44 mm knob */
const V1_GRIP = { palmAt: new THREE.Vector3(-0.0114, -0.0371, 0.066), fing: new THREE.Vector3(-0.797, 0.6, -0.077), palm: new THREE.Vector3(0.17, 0.099, -0.98), midDeg: -40, follow: 1, backOff: 0.14 };
/** S5: where the official stands beside the gauge (m, lab axes; facing along the wall) to reach its knob, just out
 *  of frame so only his sleeve and gloved hand come in */
// (mv7) lean 0.24 -> 0.12, his eyes on the knob: at 0.24, looking to the lens, his nose and mouth came into the top
// right corner of the 16:9 gauge shot
// (mv7 w7) turned 33 deg toward the wall (yaw -pi/2 -> -2.15) and 4 cm further out (z 0.2 -> 0.24): square to the wall
// at 0.68 m his left arm fell 84 mm short of the knob, so the hand floated beside it; his face stays out of frame
const OFFICIAL = { x: 0.68, z: 0.24, yaw: -2.15, lean: 0.12 };
/** S5 / S6b: the gauge framing (16:9: the gauge left of centre, the lyric card to its right) */
/** (sweep 8) a long lens: the same size of gauge from twice as far (d 0.74, fov 34 before), so his sleeve, which comes
 *  toward the camera, is a sleeve and not a tube across a third of the frame */
/** (sweep 10, round 6, second builder) the GAUGE shot's read-along in 16:9 ("Well, they knew that lead was poison"):
 *  low and right of centre, under his sleeve and beside his hand (`x` its centre, 0..1 of the frame's width; `place`
 *  its height, 0..1 of the frame's: 0.86 is where the other shots hold it, 0.9 clears the sleeve when the knob has
 *  turned). It sat to the right of the gauge at mid height (place 0.6, x 0.775, three short lines), across his forearm:
 *  the sleeve came out from under the card. `?algcard=0` on the studio URL (or `--q '&algcard=0'` on a render) is the
 *  card before. 9:16 never moved it; the SAFE shot keeps the old place (a longer line: at x 0.7 it ran off the frame) */
const GAUGE_CARD = { x: 0.7, place: 0.9 };
const AL_GCARD = typeof location === 'undefined' || !/[?&]algcard=0(&|$)/.test(location.search);
/** (sweep 10, round 7) the SAFE shot's read-along in 16:9 ("So he washed his hands in gasoline for all the press,
 *  "It's safe as can be!"", up for the shot's first second): low and right of centre like the GAUGE shot's, under his
 *  sleeve and clear of his fist on the knob. `width` (of the frame's width) keeps it to two lines that end inside the
 *  frame: at the kit's own width the first line ran off the right edge. It sat at mid height (place 0.6, x 0.775, three
 *  short lines) across his forearm. `?alscard=0` (or `--q '&alscard=0'`) is the card before. 9:16 never moved it */
const SAFE_CARD = { x: 0.69, place: 0.9, width: 0.5 };
const AL_SCARD = typeof location === 'undefined' || !/[?&]alscard=0(&|$)/.test(location.search);
const GAUGE_CAM = { d: 1.5, dP: 1.6, x: 0.155, y: -0.04, fov: 17, fovP: 23.4, push: 0.09, side: [-0.16, 0.08] as [number, number] };
/**
 * (sweep 10, round 9: critic 9's defect 1) THE GAUGE INSERT ON A PHONE (9:16, 30.1-32.1). Midgley stands at his bench
 * a metre in front of the gauge's wall, and the tall frame's long lens looked past his shoulder: his white coat, far
 * out of focus, lay over the frame's lower half as a pale mass with a hard edge, veiled the knob and the official's
 * glove (the hand read as two lumps the colour of the wall) and threw his shadow across the plaster. 16:9's frame
 * passes beside him, and the SAFE insert six seconds later is clean because he has gone to the basin. So in 9:16 he
 * is not drawn in the GAUGE shot (`alone`; an undrawn figure throws no shadow): the gauge, plain wall, the official's
 * dark sleeve and white glove on ALARM, as in the SAFE insert. The reach, its landing and the knob's turn are as they
 * were; 16:9 is untouched. `?algaugep=0` (or `--q '&algaugep=0'`) = the 9:16 insert before.
 */
const AL_GAUGEP = typeof location === 'undefined' || !/[?&]algaugep=0(&|$)/.test(location.search);
const GAUGE_TALL = { alone: true };
/** S5b: the toll card comes in this long after "proven" starts (it holds over "see? So he washed his hands"). (sweep 9)
 *  0.45 -> 0.25 and BASIN_AFTER 0.22 -> 0.5: the film's one hard fact about the harm had 2.0 s for 12 words; now 2.55 s */
const TOLL_AFTER = 0.25;
/** S3 the pipette insert: the camera's distance (16:9 / 9:16), how far above the cup it aims (m), the lens (16:9) */
/** (sweep 8) tighter and lower (d 1.32 → 0.98, up 0.17 → 0.1): the insert is the hand, the pipette and the cup; at r1's width his head
 *  stood in the top of the frame with his raised hand in front of his eye */
/** (sweep 8) he stands to the side of the engine, turned to it, reaching the pipette out in front of him: from behind it his raised
 *  hand was in front of his eye */
const PIPETTE_STAND = { x: -0.46, z: -0.42, yaw: 0.62 };
const PIPETTE_CAM = { d: 0.98, dP: 1.2, up: 0.1, upP: 0.07, fov: 38 };
/** the toll card keeps this fraction of the frame's height clear at the bottom for the read-along: the line change
 *  under it ("…proven, see?" → "So he washed his hands…") briefly stacks four lyric lines (r1's 0.22 let them
 *  cover the card's last line for a third of a second) */
const TOLL_RESERVE = 0.36;
/** S6: the basin shot starts this long after the second "gasoline" (the flash pans fire on "press") */
const BASIN_AFTER = 0.5;
/** S6b: the cut to the gauge, this long before "safe" (negative = after it). (sweep 10, critic round 3 #2: "four
 *  pictures in six seconds ... the hand-wash itself, the picture the line is about, is on screen for 1.0 s") it was
 *  0.28: the stunt had 1.16 s and the gauge 0.78 s. Now the stunt holds through "It's safe" (1.54 s, Midgley says it in
 *  the picture) and the gauge takes "as can be!": the knob turns the SAID ALOUD needle onto SAFE AS CAN BE, landing on
 *  the word in SAFE_KNOB.on (it had already landed before the cut), and holds to the calendar */
const SAFE_LEAD = -0.1;
const SAFE_KNOB = { on: 'be' as const, turn: 0.45, reach: 0.8, rest: 0.3 };
/**
 * (sweep 10, round 8: critic 8's defect 2) HIS REACH FOR THE KNOB, both gauge shots, both aspects. He stands out of
 * frame and the insert is tight (the frame is 0.8 m wide), so only the last third of the reach is seen: at 0.4 s for
 * the whole reach that third crossed the frame in four or five frames, a swat. The hand lands when it did (GAUGE:
 * 0.05 s before the knob starts to turn; SAFE: 0.4 s before the word in SAFE_KNOB.on); the reach now starts earlier
 * and takes `in` s, fastest early (`early` < 1 moves the peak of its speed toward the start, while he is still out of
 * frame) and slow onto the knob, so the part in frame takes about 16 frames in 16:9 (the hand comes into the GAUGE shot as the red needle lands on POISON). The fingers close into the grip over the
 * reach's last stretch (`close`: from, to, of the reach). He lets go the same way round, over `out` s. In the SAFE shot
 * the reach starts before the cut: the shot opens on the hand already coming in.
 * `?alreach=0` (or `--q '&alreach=0'`) = the reach before (0.4 s in, 0.45 s out, the fingers shaped early).
 */
/** (sweep 10 round 8, critic 8's defect 7) the quartet's punchline over the calendar on a phone ("Then he got lead
 *  poisoning... for the second time!") was about 21 px tall on a 1080-wide frame: in 9:16 the backing echo's size
 *  times `echo` in the CAL shot (it takes two lines). 16:9 as before. `?altype=0` = as before */
const AL_TYPE = typeof location === 'undefined' || !/[?&]altype=0(&|$)/.test(location.search);
const CAL_TALL = { echo: 1.5 };
const AL_REACH = typeof location === 'undefined' || !/[?&]alreach=0(&|$)/.test(location.search);
const REACH = { in: 1.0, out: 0.85, early: 0.85, close: [0.6, 1] as [number, number] };
/**
 * (sweep 10, round 9: critic 9's defect 3) THE REACH'S WAY IN, the GAUGE shot in 16:9 (30.4-31.1). The arm comes up
 * from below the frame, behind the read-along's plate, and round 8's curve still had most of its speed when the hand
 * came over the plate: from the frame's edge to beside the knob in three frames (a blur), then ten frames of creeping.
 * Now the part of the reach that is in frame is one glide at an even, falling speed: the sleeve is at the frame's edge
 * `glide` s before the hand lands (when the reach is `edge` of the way, 0..1) and slows steadily onto the knob, about
 * six frames from the edge to beside the knob and fifteen more to settle. The hand lands when it did (0.05 s before
 * the knob starts to turn). The reach starts `in` s before the landing (before the cut; he is out of frame) so the
 * unseen part is unhurried too. 9:16 (its entry is at the knob's height, already slow) and the SAFE shot (cut on the
 * action) keep round 8's curve. `?alentry=0` (or `--q '&alentry=0'`) = round 8's curve here too.
 */
const AL_ENTRY = typeof location === 'undefined' || !/[?&]alentry=0(&|$)/.test(location.search);
const ENTRY = { edge: 0.7, glide: 0.72, in: 1.3 };
/** how far the reach has come (0..1), `tau` s before the hand lands (ENTRY) */
function entryReach(tau: number): number {
  if (tau <= 0) return 1;
  if (tau >= ENTRY.in) return 0;
  // in frame: the speed falls evenly to nothing at the landing
  if (tau <= ENTRY.glide) return 1 - (1 - ENTRY.edge) * (tau / ENTRY.glide) ** 2;
  // out of frame: from rest up to the glide's first speed (a cubic through both ends, both speeds)
  const d = ENTRY.in - ENTRY.glide;
  const u = 1 - (tau - ENTRY.glide) / d;
  const m1 = ((2 * (1 - ENTRY.edge)) / ENTRY.glide) * d;
  return ENTRY.edge * (3 * u * u - 2 * u * u * u) + m1 * (u * u * u - u * u);
}
/** S7 the page (the newspaper whose headline repeats the stunt): `show` false = left out (the same critic row: it was
 *  the fourth picture in six seconds; the stunt and the gauge share its 1.5 s). true: cut in `after` s after "be"
 *  starts; spin duration */
const PAGE = { show: false, after: -0.24, spin: 0.5 };
/** S8 the calendar: from "(Then" + CAL_AT (s) */
const CAL_AT = -0.05;
/** S8: the 1923 leaf tears off TEAR s before "second"; AGAIN lands STAMP s after it */
const TEAR = 0.42;
const STAMP = 0.0;
/** (r3) AGAIN's slam dips the desk camera this far (m) once and it settles (r2 shook it: an 11 Hz decaying sine) */
const SLAM_DIP = 0.0025;
/** S8: the quartet's iris inset over the calendar: opens over INSET.open s from "(Then", closes before the cut */
const INSET = { size: 0.34, open: 0.32, close: 0.22 };
/**
 * (sweep 10, round 9: critic 9's defect 5) S8 in 9:16: the circle stood 0.05 of the frame's width from its top right
 * corner (the hero's default margin), the tightest thing to a corner in the film once v3's circle had moved in. Now it
 * stands `margin` in from both edges at `size` (both fractions of the frame's width), which keeps its lower left where
 * it was: clear of the calendar leaf's top edge, as before. 16:9 as before. `?alcalcorner=0` = the 9:16 circle before.
 */
const AL_CALCORNER = typeof location === 'undefined' || !/[?&]alcalcorner=0(&|$)/.test(location.search);
const CAL_CORNER = { size: 0.3, margin: 0.09 };
/** S10: the smile shot starts this long after "time" ends; the iris closes over IRIS (s after that) */
const SMILE_AFTER = 0.08;
const IRIS = { t0: 0.35, t1: 1.05 };
/** the newsreel's look */
const NEWS = { tint: 'sepia' as const, wear: 1.05, hotspot: 1.1 };

// ---------------------------------------------------------------- state
let T: V1Times;
let film: FilmStock;
let reel: Intertitle;
let toll: Intertitle;
let lab: Lab;
let midgley: AlPerson;
let official: AlPerson;
let photogs: AlPerson[] = [];
let pcams: THREE.Group[] = [];
let basinRings: THREE.Mesh[] = [];
/**
 * (mv7 w11) S5b THE HAND-WASH at the basin (the critic: his hands sat still for the whole line): the rub's rate (Hz,
 * on the undercranked film clock), its stroke (m, one hand forward as the other comes back), the pair's sway (m), how
 * far a hand lifts as it comes forward (m); `show` = [s before "press", s after] over which he lifts his hands out of
 * the basin, palms up (arms 'wash' → 'shrug'); `ring` = the rings on the gasoline (life s, radius m, opacity)
 */
const WASH = { rate: 1.2, stroke: 0.04, sway: 0.018, lift: 0.015, show: [0.15, 0.4] as [number, number], ring: { life: 0.7, r: 0.1, alpha: 0.45 } };
let smokes: Smoke[] = [];
let gauge: AlGauge;
let slide: LanternSlide;
let slideCloth: THREE.Group | null = null;
let page: Newspaper;
let leaf1: PrintedCard;
let leaf2: PrintedCard;
let inset: QuartetInset;
let stampVac = 0;
let calLights: THREE.Group;
let stampAgain = 0;
const LAB_AT = new THREE.Vector3(0, 0, -200);
const SLIDE_AT = new THREE.Vector3(0, 0, -260);
const PAGE_AT = new THREE.Vector3(0, 0, -300);
const CAL_AT_POS = new THREE.Vector3(0, 0, -340);

type Shot = 'reel' | 'door' | 'pipette' | 'slide' | 'gauge' | 'basin' | 'safe' | 'page' | 'toll' | 'cal' | 'smile';
function cuts() {
  return {
    door: T.thomas - 0.06,
    pipette: T.put - PIPETTE_LEAD,
    slide: T.motor - SLIDE_LEAD,
    gauge: T.poison - GAUGE_LEAD,
    toll: T.proven + TOLL_AFTER,
    basin: T.gasoline2 + BASIN_AFTER,
    safe: T.safe - SAFE_LEAD,
    page: PAGE.show ? T.be + PAGE.after : Infinity,
    cal: T.then + CAL_AT,
    smile: T.timeEnd + SMILE_AFTER,
  };
}
function shotAt(ft: number): { id: Shot; t0: number } {
  const C = cuts();
  const order: [Shot, number][] = [['smile', C.smile], ['cal', C.cal], ['page', C.page], ['safe', C.safe], ['basin', C.basin], ['toll', C.toll], ['gauge', C.gauge], ['slide', C.slide], ['pipette', C.pipette], ['door', C.door]];
  for (const [id, t0] of order) if (ft >= t0) return { id, t0 };
  return { id: 'reel', t0: T.reel1 };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    await loadFilmFonts();
    const cin = ctx.cin;
    T = v1Times(ctx);
    film = new FilmStock(ctx.group, { seed: 7 });
    reel = new Intertitle(ctx.group);
    toll = new Intertitle(ctx.group);
    lab = new Lab(cin);
    lab.group.position.copy(LAB_AT);
    ctx.group.add(lab.group);
    // the people
    midgley = new AlPerson('midgley', { mode: 'film', env: cin.envMap, detail: 'hero' });
    official = new AlPerson('official', { mode: 'film', env: cin.envMap });
    photogs = [0, 1].map((v) => new AlPerson('photographer', { mode: 'film', variant: v, env: cin.envMap }));
    for (const p of [midgley, official, ...photogs]) lab.group.add(p.group);
    // (mv7 w11) the photographers' press cameras under their left palms ('flash' gripped nothing)
    pcams = photogs.map(() => pressCamera(cin));
    for (const c of pcams) lab.group.add(c);
    // (mv7 w11) the rings his rubbing hands spread on the basin's gasoline
    basinRings = [0, 1].map(() => {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 40), new THREE.MeshBasicMaterial({ color: silver(1), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      r.rotation.x = -Math.PI / 2;
      r.visible = false;
      lab.group.add(r);
      return r;
    });
    smokes = [new Smoke(), new Smoke()];
    for (const sm of smokes) lab.group.add(sm.group);
    // the gauge (B's), hung on the lab wall
    gauge = await AlGauge.create(cin, { face: 'lead', mode: 'film' });
    gauge.group.position.copy(LAB.gauge);
    lab.group.add(gauge.group);
    const G = SHARED.gauge.faces.lead;
    gauge.set('red', -1, 0).set('black', -1, 0);
    // (sweep 9) the red lands on POISON two frames after the word's onset (it landed 0.3 s late): RED_HIT
    gauge.ease('red', T.poison - RED_HIT.lead, T.poison + RED_HIT.land, G.reading, { over: 0.06 });
    gauge.ease('black', T.poison - RED_HIT.lead + 0.1, T.poison + RED_HIT.land + 0.12, G.reading, { over: 0.03 });
    gauge.knob(T.proven - KNOB.lead, T.proven, G.polite);
    gauge.knob(T[SAFE_KNOB.on] - SAFE_KNOB.turn, T[SAFE_KNOB.on], G.stops[0]);
    gauge.tremble('red', T.poison + 0.4, Infinity, 0.005);
    // the press (D's): the ETHYL slide, the front page, the calendar leaves
    slide = await LanternSlide.create(cin, { id: 'alarm/v1/ethyl', ink: ethylInk, dye: ethylDye, window: 'round' });
    slide.projected.position.copy(SLIDE_AT);
    ctx.group.add(slide.projected);
    // (sweep 10, round 4) the linen sheet the slide is thrown on (b-chorus.ts SCREEN_CLOTH; `?alscreen=0` = on black)
    slideCloth = lanternCloth(ctx.group, SLIDE_AT, SLIDE_SHEET);
    page = await Newspaper.create(cin, { id: 'alarm/v1/page', date: A_V1.page.date, headline: A_V1.page.headline, deck: A_V1.page.deck, caption: A_V1.page.caption, photo: stuntPhoto, seed: 3 }, { mode: 'film' });
    page.group.position.copy(PAGE_AT);
    ctx.group.add(page.group);
    leaf1 = await PrintedCard.create(cin, { id: 'alarm/v1/cal-1923', kind: 'calendar', lines: [A_V1.calendar.year, '', '', ''], w: 0.2, h: 0.255 }, { mode: 'film', stock: 'card' });
    leaf2 = await PrintedCard.create(cin, { id: 'alarm/v1/cal-later', kind: 'calendar', lines: [A_V1.calendar.later, '', '', ''], w: 0.2, h: 0.255 }, { mode: 'film', stock: 'card' });
    stampVac = leaf1.addStamp({ text: SHARED.facts.vacation[0], x: 0.5, y: 0.52, rot: -0.12, ink: 'red', size: 0.86, frame: 'box' });
    stampAgain = leaf2.addStamp({ text: SHARED.facts.vacation[1], x: 0.5, y: 0.5, rot: 0.1, ink: 'red', size: 0.7, frame: 'box' });
    for (const l of [leaf2, leaf1]) {
      l.group.position.copy(CAL_AT_POS);
      l.group.rotation.x = -Math.PI / 2;
      ctx.group.add(l.group);
    }
    leaf1.group.position.y += 0.0012;
    // the desk under the calendar, its props and its lamp (v1-desk.ts)
    calLights = calDesk(cin, CAL_AT_POS);
    ctx.group.add(calLights);
    // the barbershop's aside in an iris inset (C's quartet), over the calendar
    inset = new QuartetInset(cin, ctx.group, { mode: 'film', corner: 'tr', size: INSET.size });
    await Promise.all([midgley.ready, official.ready, ...photogs.map((p) => p.ready), inset.ready]);
    inset.quartet.asides(ctx.clock.linesIn('v1').filter((l) => l.voice === 'backing'));
  },

  prepare(ctx, t) {
    const s = shotAt(t).id;
    if (s === 'reel') reel.set(ctx.cin, { style: 'reel', reel: 0, id: 'alarm/v1/reel1' });
    if (s === 'toll') toll.set(ctx.cin, { style: 'fact', text: A_V1.toll, reserve: TOLL_RESERVE, id: 'alarm/v1/toll' });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const cin = ctx.cin;
    const ft = sub.frameT;
    const t = sub.t;
    const shot = shotAt(ft);
    const s = shot.id;
    const C = cuts();
    const portrait = cin.portrait;
    const inLab = s === 'door' || s === 'pipette' || s === 'gauge' || s === 'basin' || s === 'safe' || s === 'smile';
    lab.group.visible = inLab;
    reel.mesh.visible = s === 'reel';
    toll.mesh.visible = s === 'toll';
    slide.projected.visible = s === 'slide';
    if (slideCloth) slideCloth.visible = s === 'slide';
    page.group.visible = s === 'page';
    leaf1.group.visible = leaf2.group.visible = calLights.visible = s === 'cal';
    cin.scene.background = new THREE.Color(0x020202);
    if (s !== 'cal') inset.update(cin, sub, { open: 0, pose: { pop: 0 } });

    if (s === 'reel' || s === 'toll') {
      (s === 'reel' ? reel : toll).shoot(cin, { push: 0.6 * seg(t, shot.t0, shot.t0 + 2.2) });
      film.look(cin, sub, { ...NEWS, tint: s === 'reel' ? 'sepia' : 'none', cut: shot.t0 });
      return;
    }

    if (s === 'slide') {
      // the lantern's own colour on the screen (not film): the ad, then a gentle push; the lantern flickers a touch
      const u = seg(t, shot.t0, C.gauge);
      slide.project({ gain: 1.5, soft: 1, keystone: 1, flicker: (hash(Math.floor(ft * 24) * 3.1) - 0.5) * 0.05, hot: 1 });
      const fov = 30;
      const tv = Math.tan((fov * Math.PI) / 360);
      // 16:9: the slide fills ~70% of the height in the upper part of the frame (clear of the lyric card);
      // 9:16: its width fills the frame
      const tall = AL_HUNG ? SLIDE_TALL : SLIDE_TALL.before;
      const fit = portrait ? (SLIDE.aspect / 2) / (tv * cin.aspect) / tall.fill : 0.5 / tv / SLIDE_FILL;
      const d = fit * (1 - 0.035 * minJerk(u));
      const dy = portrait ? tall.y : -(2 * tv * d) * SLIDE_UP;
      cin.shot(new THREE.Vector3(SLIDE_AT.x, SLIDE_AT.y + dy, SLIDE_AT.z + d), new THREE.Vector3(SLIDE_AT.x, SLIDE_AT.y + dy, SLIDE_AT.z), { fov, aperture: 0, focus: d });
      film.look(cin, sub, { tint: 'none', cut: shot.t0, grain: 0.35, wear: 0.15, weave: 0.3, flicker: 0.5, gate: 1, hotspot: 0.4, splices: false });
      cin.grade.contrast = 1.1;
      return;
    }

    if (s === 'page') {
      const u = seg(t, shot.t0, shot.t0 + PAGE.spin);
      page.spinIn(u);
      page.light(1.15);
      const fov = 30;
      const tv = Math.tan((fov * Math.PI) / 360);
      // frame the top of the page (masthead + headline + photo) at landing
      const focusRect = page.rect('headline');
      // 16:9: the top half of the page (masthead, headline, photo); 9:16: the page's full width
      const d = portrait ? (PAPER.w / 2) / (tv * cin.aspect) / 0.94 : (PAPER.h * 0.5) / (2 * tv);
      const cy = PAGE_AT.y + (portrait ? PAPER.h * 0.08 : focusRect.y - 0.02);
      const push = 0.05 * seg(t, shot.t0 + PAGE.spin, C.cal);
      cin.shot(new THREE.Vector3(PAGE_AT.x, cy, PAGE_AT.z + d * (1 - push)), new THREE.Vector3(PAGE_AT.x, cy, PAGE_AT.z), { fov, aperture: 0, focus: d });
      film.look(cin, sub, { ...NEWS, cut: shot.t0 });
      return;
    }

    if (s === 'cal') {
      // the calendar: 1923 stamped; the leaf tears away to LATER; AGAIN slams down on "second"
      const tearT = T.second - TEAR;
      const u = clamp01((t - tearT) / 0.4);
      leaf1.stamp(stampVac, 1);
      leaf2.stamp(stampAgain, t >= T.second + STAMP ? 1 : 0);
      if (u > 0) {
        const e = u * u;
        leaf1.group.position.set(CAL_AT_POS.x + e * 0.05, CAL_AT_POS.y + 0.0012 + e * 0.35, CAL_AT_POS.z - e * 0.25);
        leaf1.group.rotation.set(-Math.PI / 2 + e * 1.6, e * 0.3, e * 0.5);
        leaf1.group.visible = u < 1;
      } else {
        leaf1.group.position.set(CAL_AT_POS.x, CAL_AT_POS.y + 0.0012, CAL_AT_POS.z);
        leaf1.group.rotation.set(-Math.PI / 2, 0, 0);
      }
      const slam = -SLAM_DIP * softHit(t, T.second + STAMP, 0.12, 0.035);
      // looking down at the desk: the leaf about two-thirds of the frame's height, in its upper part (the barbershop's
      // caps sit below it), with the desk's props round it; a slow push
      const d = (portrait ? 0.6 : 0.46) - 0.04 * seg(t, shot.t0, T.timeEnd);
      const pos = new THREE.Vector3(CAL_AT_POS.x + 0.01, CAL_AT_POS.y + d + slam, CAL_AT_POS.z + d * 0.5);
      cin.shot(pos, CAL_AT_POS.clone().add(new THREE.Vector3(0, 0, portrait ? 0.05 : 0.045)), { fov: portrait ? 50 : 36, aperture: 0.003, focus: pos.distanceTo(CAL_AT_POS) });
      const open = minJerk(seg(t, T.then - 0.05, T.then - 0.05 + INSET.open)) * (1 - minJerk(seg(t, C.smile - INSET.close, C.smile - 0.02)));
      inset.update(cin, sub, { open, pose: { pop: 1 }, look: 'three-quarter', ...(portrait && AL_CALCORNER ? { size: CAL_CORNER.size, margin: CAL_CORNER.margin } : {}) });
      film.look(cin, sub, { ...NEWS, cut: shot.t0, weave: t > T.second && t < T.second + 0.1 ? 4 : 1 });
      return;
    }

    // ---------------------------------------------------------------- the lab
    const ftN = filmT(sub);
    lab.sunShaft(t, s === 'basin' ? 0.025 : 0.045);
    // the door
    lab.doorOpen(minJerk(seg(ftN, T.midgley + DOOR.t0, T.midgley + DOOR.t1)));
    // the engine: knocking until the drop lands, then purring
    const landT = T.lead + 0.02;
    const knock = 1 - minJerk(seg(ftN, landT + PURR_AFTER, landT + PURR_AFTER + 0.4));
    lab.engine(ftN, knock);
    // the pipette and its drop (only in the pipette shot)
    lab.pipette.visible = s === 'pipette';
    lab.drop.visible = s === 'pipette';
    const cup = LAB.cup;
    const pipTip = cup.clone().add(new THREE.Vector3(-0.005, 0.11, 0.0));
    lab.pipette.position.copy(pipTip).add(new THREE.Vector3(0, 0.22, 0));
    lab.pipette.rotation.set(0, 0, 0.08);
    {
      const formU = seg(ftN, landT - DROP.fall - DROP.form, landT - DROP.fall);
      const fallU = seg(ftN, landT - DROP.fall, landT);
      const tipW = pipTip.clone().add(new THREE.Vector3(0.0, -0.002, 0));
      lab.drop.scale.setScalar(0.4 + 0.6 * formU + (fallU > 0 ? 0 : 0));
      lab.drop.position.copy(tipW).add(new THREE.Vector3(0, -0.004 * formU - fallU * fallU * (tipW.y - cup.y - 0.005), 0));
      lab.drop.scale.y = (0.4 + 0.6 * formU) * (1 + fallU * 0.6);
      lab.drop.visible = s === 'pipette' && ftN < landT;
      lab.ripple(ftN, landT);
    }
    // the bottle: on the bench, raised in his left hand on "notion" (a world point in the lab)
    const raise = minJerk(seg(ftN, T.notion - 0.25, T.notion + 0.25)) * (1 - minJerk(seg(ftN, T.twentyOne + 0.2, T.twentyOne + 0.6)));
    // Midgley: at the bench (door, pipette at the engine, the smile), at the basin (the stunt)
    const atBasin = s === 'basin' || s === 'safe';
    lab.keyFor(atBasin);
    const atEngine = s === 'pipette';
    const mPos = atBasin ? new THREE.Vector3(LAB.basin.x, 0, LAB.basin.z - 0.42) : atEngine ? new THREE.Vector3(LAB.engine.x + PIPETTE_STAND.x, 0, LAB.engine.z + PIPETTE_STAND.z) : LAB.midgley.clone();
    const mWorld = (v: THREE.Vector3) => lab.group.localToWorld(v.clone());
    let ik: IkTargets | undefined = undefined;
    let washOut = 0;
    if (!atBasin) for (const r of basinRings) r.visible = false;
    const bottleHome = LAB.bottle.clone();
    const bottleUp = LAB.midgley.clone().add(new THREE.Vector3(0.32, 1.42, 0.38));
    if (atEngine) {
      // the right hand pinches the pipette's bulb over the cup
      const bulb = mWorld(lab.pipette.position.clone().add(new THREE.Vector3(0, 0.02, 0)));
      ik = { L: midgley.wristFor('L', 'pinch', bulb, new THREE.Vector3(0.2, -0.5, 0.6).normalize(), new THREE.Vector3(-1, 0, 0)), wL: 1 };
    } else if (atBasin) {
      // he rubs his hands together in the basin, all smiles (undercranked); (mv7 w11) WASH: the hands work against each
      // other (one forward while the other comes back, each lifting a little as it comes forward, the pair swaying
      // together), rings spreading on the gasoline; on "press" he lifts them out, palms up, for the cameras
      const b = LAB.basin.clone().add(new THREE.Vector3(0, 0.03, -0.02));
      const ph = ftN * Math.PI * 2 * WASH.rate;
      const rub = Math.sin(ph);
      const sway = Math.sin(ph * 0.5) * WASH.sway;
      const fing = new THREE.Vector3(0, -0.35, 1).normalize();
      const L = mWorld(b.clone().add(new THREE.Vector3(0.05 + sway, WASH.lift * Math.max(0, rub), rub * WASH.stroke)));
      const R = mWorld(b.clone().add(new THREE.Vector3(-0.05 + sway, 0.01 + WASH.lift * Math.max(0, -rub), -rub * WASH.stroke)));
      washOut = minJerk(seg(ftN, T.press - WASH.show[0], T.press + WASH.show[1]));
      ik = { L: midgley.wristFor('L', 'palm', L, fing, new THREE.Vector3(-0.6, -0.8, 0).normalize()), wL: 1 - washOut, R: midgley.wristFor('R', 'palm', R, fing, new THREE.Vector3(0.6, -0.8, 0).normalize()), wR: 1 - washOut };
      // the rings: one from each hand as it pushes forward, spreading and fading (inside the basin's 0.19 m)
      basinRings.forEach((ring, k) => {
        const period = 1 / WASH.rate;
        const born = Math.floor((ftN - k * period * 0.5) / period) * period + k * period * 0.5;
        const age = ftN - born;
        const m = ring.material as THREE.MeshBasicMaterial;
        ring.visible = s === 'basin' && washOut < 0.99 && age < WASH.ring.life;
        ring.position.set(LAB.basin.x + (k % 2 ? -0.045 : 0.045), 0.887 + 0.002, LAB.basin.z - 0.02);
        ring.scale.setScalar(0.01 + (age / WASH.ring.life) * WASH.ring.r);
        m.opacity = WASH.ring.alpha * (1 - age / WASH.ring.life) * (1 - washOut);
      });
    } else if (!atBasin && raise > 0.001) {
      const bp = bottleHome.clone().lerp(bottleUp, raise);
      const grip = mWorld(bp.clone().add(new THREE.Vector3(0, 0.09, 0)));
      ik = { L: midgley.wristFor('L', 'grip', grip, new THREE.Vector3(1, 0, 0.2).normalize(), new THREE.Vector3(0, 0, 1)), wL: raise };
    }
    {
      const bp = atBasin ? bottleHome : bottleHome.clone().lerp(bottleUp, raise);
      lab.bottle.position.copy(bp);
      lab.bottle.rotation.set(0, raise * 0.5, -raise * 0.15);
    }
    midgley.update(t, {
      pos: mPos,
      yaw: atEngine ? PIPETTE_STAND.yaw : 0,
      film: true,
      frameT: ft,
      arms: atBasin ? (washOut > 0 ? { wash: 1 - washOut, shrug: washOut } : 'wash') : armsAt(ftN, [[0, 'rest'], [T.notion, 'rest']]),
      ik,
      lean: atBasin ? 0.12 : atEngine ? 0.15 : 0,
      look: atBasin ? null : undefined,
      smile: 1,
      nod: atEngine ? 0.25 : 0,
      // (round 9) 9:16's GAUGE insert without him between the lens and the gauge (GAUGE_TALL)
      visible: !(AL_GAUGEP && GAUGE_TALL.alone && portrait && s === 'gauge'),
    });
    // the official's gloved hand on the ALARM knob (gauge shots only)
    official.group.visible = s === 'gauge' || s === 'safe';
    if (official.group.visible) {
      const reachT0 = s === 'gauge' ? T.proven - KNOB.lead - 0.45 : T[SAFE_KNOB.on] - SAFE_KNOB.reach;
      const reachT1 = s === 'gauge' ? T.proven + 0.35 : T[SAFE_KNOB.on] + SAFE_KNOB.rest;
      // (round 8) REACH: the hand lands when it did (reachT0 + 0.4); it starts earlier and comes in slow at the end
      const landT = reachT0 + 0.4;
      // (round 9) ENTRY: the GAUGE shot in 16:9 comes into frame at an even, falling speed
      const inT = AL_REACH && AL_ENTRY && s === 'gauge' && !portrait ? entryReach(landT - t) : AL_REACH ? minJerk(Math.pow(seg(t, landT - REACH.in, landT), REACH.early)) : minJerk(seg(t, reachT0, reachT0 + 0.4));
      const outT = AL_REACH ? 1 - minJerk(Math.pow(1 - seg(t, reachT1, reachT1 + REACH.out), REACH.early)) : minJerk(seg(t, reachT1, reachT1 + 0.45));
      const reach = inT * (1 - outT);
      // the grip (V1_GRIP): set in the knob's frame, turned with the knob
      gauge.group.updateWorldMatrix(true, false);
      const gq = gauge.group.getWorldQuaternion(new THREE.Quaternion());
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(gq);
      const base = gauge.group.localToWorld(gauge.anchor('knob').add(new THREE.Vector3(0, 0, -0.022)));
      const spin = -(gauge.knobAngle(t) - V1_GRIP.midDeg * THREE.MathUtils.DEG2RAD) * V1_GRIP.follow;
      const kq = gq.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin));
      const fing = V1_GRIP.fing.clone().normalize().applyQuaternion(kq);
      const palm = V1_GRIP.palm.clone().normalize().applyQuaternion(kq);
      const at = V1_GRIP.palmAt.clone().applyQuaternion(kq).add(base).addScaledVector(n, V1_GRIP.backOff * Math.max(1 - inT, outT));
      const g = { pos: base.clone().addScaledVector(n, 0.02) };
      // he stands off to the right of the gauge and reaches across with his left hand (the knob is low on the case)
      const offPos = LAB.gauge.clone().add(new THREE.Vector3(OFFICIAL.x, -LAB.gauge.y, OFFICIAL.z));
      const wristL = official.wristFor('L', 'palm', at, fing, palm);
      official.update(t, { pos: offPos, yaw: OFFICIAL.yaw, lean: OFFICIAL.lean * reach, ik: { L: wristL, wL: reach, fingL: fing, palmL: palm }, hands: { L: 'knob' }, handsAmt: { L: AL_REACH ? seg(reach, REACH.close[0], REACH.close[1]) : Math.min(1, reach * 1.4) }, look: g.pos, film: true, frameT: ft });
      // QA: the gloved fingers meet the knob's rim without passing into the gauge's case (render/qa-contact.ts)
      gauge.update(t);
      contactCheck('v1/official-hand-vs-gauge-case', t, () => official.spheres().map((q) => ({ c: q.c, r: q.r, part: q.name })), () => [boxOf(gauge.group, { x: gauge.size.w, y: gauge.size.h, z: gauge.size.d }, 'gauge-case', { x: 0, y: 0, z: gauge.size.d / 2 })]);
    }
    // the photographers (the stunt)
    photogs.forEach((p, i) => {
      p.group.visible = s === 'basin';
      if (!p.group.visible) return;
      const at = i === 0 ? new THREE.Vector3(-0.35, 0, 0.75) : new THREE.Vector3(-0.05, 0, -0.05);
      const yaw = Math.atan2(LAB.basin.x - at.x, LAB.basin.z - at.z);
      p.update(t, { pos: at, yaw, arms: 'flash', film: true, frameT: ft, lean: 0.05 });
      posePressCamera(pcams[i], p, yaw, 1);
      checkPressCamera(`v1/photographer-${i}-hands-vs-camera`, t, pcams[i], p);
    });
    pcams.forEach((c, i) => (c.visible = photogs[i].group.visible));
    gauge.update(t);

    // ---- the shots in the lab
    let pos: THREE.Vector3;
    let tgt: THREE.Vector3;
    let fov: number;
    let ap = 0.02;
    let flash = 0;
    if (s === 'door') {
      const u = minJerk(seg(t, T.midgley + PUSH.t0, T.midgley + PUSH.t1));
      const p0 = new THREE.Vector3(0.04, 1.52, LAB.doorZ + (portrait ? 2.0 : 1.55));
      const p1 = new THREE.Vector3(0.18, 1.45, 0.9);
      pos = p0.clone().lerp(p1, u);
      pos.y += Math.sin(u * Math.PI) * 0.05;
      const t0 = new THREE.Vector3(0, 1.42, LAB.doorZ);
      const t1 = new THREE.Vector3(0.0, 1.32, LAB.midgley.z);
      tgt = t0.clone().lerp(t1, minJerk(seg(t, T.midgley, T.midgley + PUSH.t1 - 0.4)));
      fov = portrait ? 56 : 38;
      ap = 0.012;
    } else if (s === 'pipette') {
      // a medium insert on the engine: the cup and the pipette above it, the finned cylinder juddering, then purring
      // (r2: framed a little wider and higher, so his face and the hand on the pipette's bulb are whole above the cup;
      // r1 cut his head at the top of the frame)
      const u = minJerk(seg(t, shot.t0, C.slide));
      const d = (portrait ? PIPETTE_CAM.dP : PIPETTE_CAM.d) - 0.1 * u;
      tgt = cup.clone().add(new THREE.Vector3(-0.04, portrait ? PIPETTE_CAM.upP : PIPETTE_CAM.up, 0));
      pos = tgt.clone().add(new THREE.Vector3(0.32 * d, 0.1, 0.95 * d));
      fov = portrait ? 48 : PIPETTE_CAM.fov;
      ap = 0.006;
    } else if (s === 'gauge' || s === 'safe') {
      const gp = LAB.gauge.clone().add(new THREE.Vector3(0, -0.01, 0.07));
      const d = portrait ? GAUGE_CAM.dP : GAUGE_CAM.d;
      // 9:16: the gauge in the upper part, the lyric card below it; 16:9: the gauge left of centre, the card right
      const off = portrait ? new THREE.Vector3(0, -0.05, 0) : new THREE.Vector3(GAUGE_CAM.x, GAUGE_CAM.y, 0);
      // (sweep 9) 9:16 from a little left and above (GAUGE_CAM.side): from the right his sleeve, coming in from the right,
      // crossed the lower half of the narrow frame as a pale mass over ALARM
      pos = gp.clone().add(off).add(portrait ? new THREE.Vector3(GAUGE_CAM.side[0], GAUGE_CAM.side[1], d) : new THREE.Vector3(s === 'safe' ? 0.02 : 0.05, s === 'safe' ? 0.05 : 0.02, d));
      tgt = gp.clone().add(off);
      pos.z -= GAUGE_CAM.push * seg(t, shot.t0, shot.t0 + 2.4);
      fov = portrait ? GAUGE_CAM.fovP : GAUGE_CAM.fov;
      ap = 0.004;
    } else if (s === 'basin') {
      // the stunt, seen from the left-front: him at the basin, the photographers at the right edge
      const u = seg(t, shot.t0, C.safe);
      // low and a touch wide, so the basin sits above the lyric card and the raised flash pans stay in frame
      pos = new THREE.Vector3(portrait ? -2.75 : -2.55, 1.12, portrait ? 2.3 : 1.85).add(new THREE.Vector3(0.12 * u, 0, -0.18 * u));
      tgt = new THREE.Vector3(LAB.basin.x + (portrait ? 0.25 : 0.38), portrait ? 1.02 : 1.0, LAB.basin.z - 0.2);
      fov = portrait ? 58 : 44;
      ap = 0.012;
      flash = Math.max(0, 1 - (t - T.press) / 0.2) * (t >= T.press ? 1 : 0);
    } else {
      // the smile: a medium close, the iris closes on it
      pos = LAB.midgley.clone().add(new THREE.Vector3(0.12, 1.62, 1.35));
      tgt = LAB.midgley.clone().add(new THREE.Vector3(0, 1.58, 0));
      fov = portrait ? 44 : 28;
      ap = 0.01;
    }
    pos = mWorld(pos);
    tgt = mWorld(tgt);
    cin.shot(pos, tgt, { fov, aperture: ap, focus: s === 'pipette' ? pos.distanceTo(mWorld(cup)) : s === 'gauge' || s === 'safe' ? pos.distanceTo(tgt) : pos.distanceTo(midgley.anchor('head')) });
    // the flash pans' smoke curls up after the flash
    smokes.forEach((sm, i) => {
      sm.group.visible = s === 'basin';
      if (!sm.group.visible) return;
      // the powder burns in the trough over the fist (al-people-parts FLASH_PAN.above over the grip)
      const pan = lab.group.worldToLocal(photogs[i].anchor('handR').add(new THREE.Vector3(0, 0.2, 0)));
      sm.pose(t, T.press + i * 0.04, pan, pos, { rise: 0.7, spread: 0.3, life: 2.4, amt: 0.65, size: 0.16 });
    });
    let iris = null;
    if (s === 'smile') {
      const r = 1 - minJerk(seg(ft, shot.t0 + IRIS.t0, shot.t0 + IRIS.t1));
      if (r < 1) {
        const m = cin.project(midgley.anchor('mouth'));
        iris = { x: m.x / cin.W, y: m.y / cin.H, r: Math.max(0, r * 1.05), soft: 0.03 };
      }
    }
    film.look(cin, sub, { ...NEWS, cut: shot.t0, iris, hair: s === 'door' ? 0.5 : 0 });
    if (flash > 0) {
      // the flash powder: a white frame, burned into the print
      cin.grade.exposure *= 1 + flash * 2.5;
      cin.grade.flash = Math.max(cin.grade.flash, flash * 0.45);
    }
  },

  lyrics: (ctx, t) => {
    if (!T) return { ...REEL };
    const s = shotAt(t).id;
    // the gauge shots in 16:9: the card clear of the gauge's needles and its knob. GAUGE (GAUGE_CARD): low, under his
    // sleeve. SAFE (SAFE_CARD): low too, held to two lines by its width
    if (s === 'gauge' && !ctx.cin.portrait && AL_GCARD) return { ...REEL, x: GAUGE_CARD.x, place: GAUGE_CARD.place };
    if (s === 'safe' && !ctx.cin.portrait && AL_SCARD) return { ...REEL, x: SAFE_CARD.x, place: SAFE_CARD.place, width: SAFE_CARD.width };
    if ((s === 'gauge' || s === 'safe') && !ctx.cin.portrait) return { ...REEL, place: 0.6, x: 0.775, width: 0.39 };
    if (s === 'cal' && ctx.cin.portrait && AL_TYPE) return { ...REEL, voices: { ...REEL.voices, backing: { ...REEL.voices?.backing, scale: CAL_TALL.echo } } };
    return { ...REEL };
  },
};
export default section;
