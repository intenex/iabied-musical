import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { SHARED, D_COPY } from '../copy.ts';
import { Night, CENTRE, makeTower, type Tower } from '../../../heroes/ld-night.ts';
import { Ladder, type LadderState } from '../../../heroes/ld-ladder.ts';
import { Figure, type LadderLike } from '../../../heroes/ld-figures.ts';
import { strike } from '../../../heroes/ld-neon.ts';
import { EnamelPlate, CompanySign, NeonFlag, WorldRing, NixieRow, RING, lampOn, signShopReady } from '../../../heroes/ld-signs.ts';
import { move } from '../../../kit/motion.ts';
import { hit, seg, smooth, easeInOutCubic, hash } from '../../../kit/anim.ts';
import { LabWindow, FlagSpinner, windowNeon, flagFlicker, brickFacade } from './d-lab.ts';
import { CREW, FLAG_RUNGS, WORLD_W, Pennant, STILE_FLAG_W, SPINNER } from './e-world.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { ease, dip, kickAt } from './cam.ts';
import { checkClimber } from './c-row.ts';

/**
 * BRIDGE (≈137.22–153.18, builder D): ONE WORLD LAB. The narrator raps (`lead`). The world lab stops the race, not
 * the climb (the book: it would help a little, if AI building were banned everywhere else; it solves nothing if it
 * keeps building; it doesn't matter who's in charge). Shots, by frame time (d-time.ts):
 *   M  merge     bridgeOn → "Still"     "Build one world lab, put every nation on the ladder": from the set roof, the
 *                                       eight companies' towers (A's lattice, B's ladders lit to rung 6, each with its
 *                                       climber, racing) slide in across the rooftops and fuse on "lab" into ONE world
 *                                       ladder (B's, as wide as five climbers, the one E climbs in hook 3); its rung 1
 *                                       strikes ($10B), the vast ring at its foot strikes from the bottom round to the
 *                                       top and spells ONE WORLD LAB · EVERY NATION; every company's sign lands on the
 *                                       lab's parapet; on "put" the crew (companies and nations) stands abreast on
 *                                       rung 1; on "nation" every flag strikes up the ladder; on "ladder" the enamel
 *                                       NOTICE clicks on: ONE LAB: NO MORE RACE.
 *   S  still     "Still" → "Doesn't"    from the notice, a crane up past the crew and the flags: still a ladder (on
 *                                       "ladder"), still the dark (on "dark": dark glass rungs into the cloud).
 *   P  plates    "Doesn't" → "It"       back on the notice: its rider plate's lamp clicks on: STILL CLIMBING.
 *   W  window    "It" → "Nobody"        "It doesn't matter who's in charge": across the street, the lab's top-floor
 *                                       window; a flag sign inside flickers through nations; UNDER NEW MANAGEMENT
 *                                       strikes in violet on "doesn't" and holds (MGMT).
 *   H  hiring    "Nobody" → "It"        a dolly to the next bay: NOW HIRING strikes; the enamel card SOMEONE WHO KNOWS
 *                                       HOW TO TAME THE BLAST; APPLICANTS ALIVE: and a Nixie that rolls and lands on 0
 *                                       on "tame".
 *   F  flag      "It" → "If"            "whose flag is on the rung": locked off on rung 1 (the top lit rung); the flag
 *                                       sign on it spins through every nation, fastest on "flag", and settles; the
 *                                       dark above does not change.
 *   C  crane     "If" → end             "If anyone gets to the top, everybody's done": crane up the world ladder into
 *                                       the black; nothing on "done".
 * The bridge leaves E's hook 3 its start: rung 1 lit ($10B, its tag and `??`), the crew abreast on rung 1, every flag
 * lit, the ring lit with its beam running (E: e-world.ts; CREW, FLAG_RUNGS, WORLD_W come from there).
 * Every on-screen word: copy.ts (SHARED.worldLab, SHARED.companies, SHARED.rungs, D_COPY.bridge). EDIT.md › D.
 */

// ---------------------------------------------------------------- tweakables
/** the world ladder's seed and plates (E's World: the same ladder) */
const WORLD_SEED = 17;
const WORLD_PLATES = 7;
/** the eight companies' towers: their row spacing before the slide (m), their depth stagger, and their ladders' rung */
const SLIDE_DX = 16;
const SLIDE_DZ = 0.35;
const RACE_RUNG = 6;
/** the slide: starts this long before "Build", lands SLIDE_SETTLE s before "lab" (one min-jerk move)
 *  The calm pass (2026-10-23): the towers used to slide all the way to the middle and through one another (eight
 *  ladders, plates and climbers smeared into one pile for ~0.5 s). Now they huddle up: each stops SLIDE_END m from its
 *  neighbour, plate to plate and never inside another, and the fuse (the flash and the cut on "lab") makes them one */
const SLIDE_LEAD = 0.1;
const SLIDE_SETTLE = 0.06;
const SLIDE_END = 11.4;
/** the roofline the towers slide along (sweep 7): only towers 3 and 4 stood on the lab's block, the other six slid
 *  through the air over the street (up to 7 m over the next roofs). Now the lab's block has neighbours on both sides
 *  at its roof height, a terrace of blocks (world x0…x1 each, floor height, bay) from the lab's walls out past the
 *  outermost tower's start */
const TERRACE = [
  { x0: -61, x1: -37, floorH: 3.0, bay: 2.5 },
  { x0: -37, x1: -14, floorH: 3.5, bay: 3.0 },
  { x0: 14, x1: 36, floorH: 3.1, bay: 2.6 },
  { x0: 36, x1: 61, floorH: 3.4, bay: 2.9 },
];
/** the slide's camera (sweep 7: it looked down from over the set roof's edge, the towers small at the top of the frame
 *  and the street black below): low over the street from the left, a little above the lab's roof, ~30° along the
 *  terrace: the towers recede to the right and slide in across the frame, their foot signs above the read-along, the
 *  cloud lid over them lit (`lid`, ld-night `cloudLit`); one slow push of `push` m along the aim. The angle is what
 *  makes "lab" a cut to the frontal land shot (from the front it was the land shot's own frame: a 115 px jump, not a
 *  cut). `l` 16:9, `p` 9:16 (world) */
const SLIDE_CAM = {
  l: { pos: [-14, 4.2, -19], tg: [-2, 8.8, -40], fov: 50 },
  p: { pos: [-10, 4.4, -18], tg: [2, 9.6, -40], fov: 66 },
  push: 1.4,
  lid: 3.0,
};
/** SLIDE_FOOT_P (round 10, critic 10 row 3): 9:16 only, the slide (bridge start to "lab", 137.22-138.17): with the
 *  read-along card at the top (OPEN_LYRIC_P) the phone frame's foot third was black wet roof under the towers. The lens
 *  tilts up to aim at `tgY` (m, world; SLIDE_CAM.p's own aim is 9.6) with a `fov` of 54 (was 66): the frame's top stays where it was, and the towers, their
 *  lit boards and their foot signs fill the frame down to its foot. `?slidefoot=0` = main's framing */
const SLIDE_FOOT_P = (() => {
  const sp = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return { on: !(sp && sp.get('slidefoot') === '0'), tgY: 12.5, fov: 54 };
})();
/** the flash as they fuse (grade.flash) and its decay (s) */
const FUSE_FLASH = 0.05;
/** the towers vanish this long after "lab"; the world ladder, its ring and the signs start striking this long before */
const FUSE_HANDOVER = 0;
const FUSE_LEAD = 0.06;
const FUSE_TAU = 0.06;
/** the companies' signs fly from their towers' feet to the lab's parapet at the fuse: the stagger between them (in
 *  landing order: from the middle outward), each flight's length (s) and its arc's height (m) */
const SIGN_STAGGER = 0.05;
const SIGN_FLY = 0.42;
const SIGN_LIFT = 1.2;
/** where a sign leaves from after the fuse, from its parapet slot (m): up and back, at the world ladder's foot */
const SIGN_FROM = new THREE.Vector3(0, 1.0, -4.5);
const order8 = [3, 2, 1, 0, 0, 1, 2, 3].map((k, i) => k * 2 + (i < 4 ? 0 : 1));
/** the ring's strike: its segments rise from the bottom over RING_RISE s from "lab"; its letters strike one by one
 *  LETTERS_LAG s after "lab", LETTER_STEP s apart. Sweep 9 (critic #9): they struck from "put", so the ring read
 *  "ON … D WORLD" over a mostly black frame and ONE WORLD LAB · EVERY NATION only about 139.5, a second after "world
 *  lab" was sung; now they strike behind the signs landing on the parapet and are lit when the arc fills the frame */
const RING_RISE = 0.45;
const LETTERS_LAG = 0.1;
const LETTER_STEP = 0.014;
/** the flags strike up the ladder from "nation": per rung and per side (s) */
const FLAG_STEP = 0.07;
/** the race plate (ladder-local centre, size) and its rider below; their lamps click on at "ladder" and "Doesn't" */
const RACE = { x: 0, y: 0.42, z: 1.0, w: 2.6, h: 1.05 };
const RIDER = { x: 0, y: -0.5, z: 1.0, w: 2.1, h: 0.6 };
/** the NOTICE and rider plates' work lamps always light them (ld-neon NightLight.pin): ranked against ~100 neon
 *  tubes they fell in and out of the night's 24 lights frame to frame, so in 9:16 STILL CLIMBING strobed (sweep 7) */
const PIN_PLATE_LAMPS = true;
/** the NOTICE plate's work lamp stands this far right of the plate's centre (m), in the gap between the centre crewman
 *  and the leader beside him (sweep 9, critic #6: on the plate's axis, its bright cage stood at the centre man's crotch
 *  in the flag and crane shots, a held frontal frame) */
const NOTICE_LAMP_X = 0.75;
/** the plates shot in 9:16 (ladder-local m): the lens's height and distance, the aim's height */
const PLATES_P = { y: 0.6, z: 7.7, aimY: 2.1 };
/** the plates' work lamps (sweep 8): at the default the lamp and the bloom bleached the ink to pale grey on pale cream
 *  (STILL CLIMBING. hardly read); lower = darker ink. The rider's line is painted red, the punchline */
const PLATE_LAMP_POWER = 1.1;
/** the plates' glass skin: at full gloss the rung's reflection ran across STILL CLIMBING. in 9:16 and bleached it */
const PLATE_COAT = 0.25;
/** the lab's two top-floor bays on the centre block's south face (world x; the glass's centre height; size) */
const BAY_A_X = -3.6;
const BAY_B_X = 3.6;
const BAY = { y: 1.45, w: 4.4, h: 2.1 };
/** the bays' shots ("It doesn't matter who's in charge" / "Nobody alive knows"): the camera sits `off` m to the right
 *  of the bay it looks at, from the set roof 14 m across the street (sweep 7: 0.6, near front-on, read as a flat sign
 *  in a window on brick; ~12° off the axis the steel box's reveal, the sash and the room behind the glass read in
 *  depth) */
const BAY_CAM = { off: 3.0 };
/** bay A, "It doesn't matter who's in charge" (sweep 9, critic #3: UNDER NEW MANAGEMENT struck on "charge" and the cut
 *  came 0.4 s later, so it was lit for 0.3 s and nobody could read it; the flags stopped on "charge"). The sign strikes on
 *  "doesn't" and holds lit to the cut; the flag beside it keeps flickering through nations to the cut (whoever's in
 *  charge, the sign is the same). `sign`/`flag`: their heights in the bay (m from its centre), apart so the flag's top
 *  edge no longer touches MANAGEMENT's last T; `rate` flags a second (9 strobed once it ran 1.7 s) */
const MGMT = { sign: 0.31, flag: -0.62, flagX: 1.55, rate: 5 };
/** the lab's top floor behind the bays (d-room.ts; sweep 7: it was one flat grey wall at full size): bay A is the
 *  BOARDROOM (a table under a slim warm pendant, high-backed chairs, the old bosses' portraits either side of a pale
 *  patch where the last one hung), bay B the LAB FLOOR after hours (screens facing the glass, server racks with their
 *  status lights, the far ceiling lights on, the door to a lit corridor). Its depth (m) and its lights' levels: the
 *  ceiling troffers, the pendant, the screens and racks, the corridor; the master is `bulb` */
const ROOM = { depth: 7.0, trof: 0.5, pendant: 2.4, screens: 0.04, corridor: 0.05, bulb: 0.55 };
/** the wet brick patch round the bays (m): its width and height down from the roof */
const BRICK = { w: 19, h: 4.6 };
/** the spinner stands on rung 1 (the top lit rung) in front of the crew, between the first two climbers' legs: its
 *  spot (ladder-local x, z out from the rung), width and designs are e-world's SPINNER (hook 3 and the outro keep it
 *  there); its rate peaks on "flag" and stops this long after "rung" */
const SPIN_X = SPINNER.x;
const SPIN_Z = SPINNER.z;
const SPIN_STOP_LAG = 0.25;
/** the TOP RUNG? whose `??` sputters in the cloud from "top" (the crane ends on it) */
const FAR_TOP = 7;
/** the shutter (fraction of a frame) in the flag shot */
const FLAG_SHUTTER = 0.2;
/** the world ladder's unlit glass: visible enough that "still a ladder" reads in the dark */
const WORLD_GLASS = 1.8;
/** "still the dark": the dark rungs' electrode embers (B's `standby`, 0..1) in that shot, the crane's rise (m) and
 *  how far its aim tilts up past the lens's height by the end (m at the ladder) */
const STILL_STANDBY = 0.7;
const STILL_RISE = 2.8;
const STILL_TILT = 3.0;
/** the crane's aim from its first frame, above the lens's height (m at the ladder; sweep 7, critic-k #5): at 0 the
 *  ring's arched lettering (ONE WORLD LAB · EVERY NATION) landed right under the read-along plate, cut to "ONE … ION",
 *  and the crew's heads stood under the two-row read-ahead at the start. Raised from the start (not tilted further
 *  during the move, which made the crane faster), the arch lands under the plate with its words whole and the crew
 *  opens clear of the plate; the move itself is unchanged */
const STILL_AIM0 = 1.2;
/** where the crane starts on its path (0..1 of STILL_RISE / STILL_TILT, the end frame unchanged; sweep 7, mv7-17 #36):
 *  the full rise and tilt in 1.6 s peaked at 38 px/frame (16:9) and 42 (9:16), over the ~25 calm line. It now opens
 *  partway up (the crew and flags; in 9:16 the NOTICE at the frame's foot) and makes the rest of the same eased move, so it's one slow
 *  crane that still lands the ring's arched lettering whole under the read-along plate. Per aspect: 9:16's taller
 *  frame keeps the NOTICE in shot from further up */
const STILL_FROM = { land: 0.38, port: 0.44 };
/** the calm pass (2026-10-23): one eased move per shot, never a whip
 *  WIDEN_LEAD   the pull back from the ring's lettering starts this long before "nation" and lands before "Still"
 *  STILL_CALM   "Still a ladder. Still the dark.": the crane up the dark rungs runs from "Still" to just before
 *               "Doesn't" (it whipped 6.5 m up in 1.25 s); its rise and tilt are STILL_RISE / STILL_TILT
 *  CRANE_LAND   the closing crane lands this long after "done" (it whipped up by "top" + 0.6)
 *  The lab's windows: bay A → bay B is now a CUT on "Nobody" (the long lens made the 7 m dolly a whip). */
const WIDEN_LEAD = 1.0;
/** NOW HIRING in bay B (sweep 8: its G ran into APPLICANTS ALIVE's plate, and it read NOWHIRING): the box's width and centre, the space between its words */
const HIRING = { w: 2.34, x: -0.72, space: 1.5 };
const STILL_CALM = { lead: 0.0, land: 0.05 };
const CRANE_LAND = 0.4;
/** the pull back's end, the whole of it (sweep 8: from further out a small lit thing in the middle of a black frame): the
 *  ring filling the frame, the ladder rising out of it against a lit lid (`lid`, ld-night cloudLit) */
const WIDEN_TO = { y: 9.4, z: -20.5, py: 9.4, pz: -17.5, lid: 2.4 };
/** the closing shot, "If anyone gets to the top, everybody's done" (sweep 8: half the frame was empty black beside the
 *  ladder): low in front of the crew, looking up the whole ladder, one slow tilt, the rungs converging into the lit lid
 *  (`CRANE_LID`) with the far TOP RUNG? sputtering where they vanish. x, y0..y1, z0..z1 ladder-local; `aim` how far the
 *  tilt goes toward the far sign; `ax`, `a0` where it starts */
const CRANE_CLEAR_ON = !(typeof location !== 'undefined' && location.search.includes('craneclear=0'));
const CRANE_SHOT = {
  l: { x: 0.0, y0: 1.35, y1: 1.9, z0: 7.4, z1: 6.2, ax: 0.6, a0: 3.2, aim: 0.75, fov: 62 },
  p: { x: 0.0, y0: 1.35, y1: 1.9, z0: 8.6, z1: 7.2, ax: 0.6, a0: CRANE_CLEAR_ON ? 4.0 : 3.4, aim: 0.75, fov: 74 },
};
/** 9:16, the closing shot's read-along (sweep 10 round 8, critic 8 #1): at 'high' the card lay on the apex of the
 *  ring's lettering for the shot's first two seconds (D LAB, card, NAT). The card now sits one card height higher
 *  (`place`: where its last row sits, a fraction of the frame's height) and the tilt starts 0.6 m higher (`a0` 4.0,
 *  it was 3.4), so the lettering opens whole under the card and tilts away down. `?craneclear=0` = as it was */
const CRANE_LYRIC_P = { place: 0.115 };
/** 9:16, the bridge's first line stays put (sweep 10 round 9, critic 9's defect 2): "Build one world lab, put every
 *  nation on the ladder" runs over three cuts in 1.5 s (the slide, the land shot at "lab", the ring's lettering at
 *  "put"). Its card stood at the foot through the first cut and jumped to the top at the second, mid-line. Now it
 *  hangs in the kit's 'high' slot from the bridge's first frame (the slide and 'land' as 'letters' and 'widen' already
 *  did), which is the loop's slot too: the read-along does not move from 124.8 to the end of "still the dark", and the
 *  loop's last line hands over in place. In the land shot the ring rises under that slot, so the 9:16 lens there aims
 *  `lift` m higher: the apex of the lettering stays under the card (it came to 0.195 of the frame's height at "put",
 *  the card's foot is at 0.22). `?opencard=0` = as it was; QA: `&landlift=<m>` */
const OPEN_LYRIC_P = (() => {
  const sp = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const q = sp ? Number(sp.get('landlift') ?? NaN) : NaN;
  return { on: !(sp && sp.get('opencard') === '0'), lift: isFinite(q) ? q : 1.4 };
})();
const CRANE_LID = 2.3;
/** the cloud base (ladder-local y) per shot: high in the merge (the ring's lettering clear), low after */
const CLOUD = { merge: 15.5, still: 8.0, flag: 6.2 };
/** THE RING LIGHTS ITS OWN AIR (sweep 10, critic 3's second gap: the reveal sat in one flat grey veil, the lid lit
 *  evenly from below, and the sign lit nothing). From "put" to "Still" (the letters and the pull back): `air` =
 *  the glow of the ring, the letters and the ladder in the wet air against the sky (ld-night `update({ air })`; it
 *  falls off over a few metres, so the trusses in front of the ring stand black against it), `lid` = how far the
 *  pull back lifts the whole lid (it was WIDEN_TO.lid, 2.4: the even veil). The page param `?ringair=0` shows the
 *  reveal as it was. More glow round the sign: raise `air`; a darker far sky: lower `lid` (1 = the night's default) */
const RING_AIR = { air: 7, lid: 1.5 };
const ringAirOn = () => !(typeof location !== 'undefined' && location.search.includes('ringair=0'));
/** grade: the bridge is the coolest stretch (no race, no money) */
const GRADE = { exposure: 1.0, bloom: 0.48, bloomRadius: 0.85, halation: 0.3, saturation: 0.98, contrast: 1.07, vignette: 0.42 };
/** the flag shot (sweep 9, critic #12): close on five white climbers, the bloom and halation lifted the whole frame to a
 *  milky grey with no black left; it has its own (lower) bloom and halation. `aimY`: the 16:9 aim's height */
const FLAG_SHOT = { bloom: 0.3, halation: 0.16, aimY: 2.9 };

// ---------------------------------------------------------------- state
let T: DTimes;
let night: Night;
let world: Ladder;
let ring: WorldRing;
const crew: { fig: Figure; foot: LadderLike; pennant?: Pennant }[] = [];
const flags: { f: NeonFlag; i: number; side: number }[] = [];
let spinner: FlagSpinner;
let race: EnamelPlate;
let rider: EnamelPlate;
const sliders: { tower: Tower; ladder: Ladder; fig: Figure; x0: number; x1: number; z0: number }[] = [];
const signs: { s: CompanySign; slot: THREE.Vector3 }[] = [];
let bayA: LabWindow;
let bayB: LabWindow;
let mgmt: ReturnType<typeof windowNeon>;
let hiring: ReturnType<typeof windowNeon>;
let card: EnamelPlate;
let alive: EnamelPlate;
let nixie: NixieRow;
const managerFlags: NeonFlag[] = [];
/** "APPLICANTS ALIVE: 0" → the enamel label and the Nixie's digits */
const [ALIVE_LABEL, ALIVE_N] = (() => {
  const s = SHARED.worldLab.hiring[2];
  const k = s.lastIndexOf(':');
  return [s.slice(0, k + 1), s.slice(k + 1).trim()];
})();

type ShotId = 'slide' | 'land' | 'letters' | 'widen' | 'still' | 'plates' | 'window' | 'hiring' | 'flag' | 'crane';
function shotId(ft: number): ShotId {
  if (ft < T.lab) return 'slide';
  if (ft < T.put) return 'land';
  if (ft < T.nation) return 'letters';
  if (ft < T.still1) return 'widen';
  if (ft < T.doesnt) return 'still';
  if (ft < T.it3) return 'plates';
  if (ft < T.nobody) return 'window';
  if (ft < T.it5) return 'hiring';
  if (ft < T.if6) return 'flag';
  return 'crane';
}

/** the world ladder's state: rung 1 strikes on "lab", its plates after; nothing above it (still the dark) */
function worldState(): LadderState {
  const r1 = T.lab - FUSE_LEAD;
  // on "dark" a TOP RUNG? far above, under the cloud, begins to sputter its `??` (the unknown "still the dark" and the
  // closing crane look up at)
  const top = [r1 + 0.6, Infinity, Infinity, Infinity, Infinity, Infinity, Infinity];
  top[FAR_TOP - 1] = Math.min(T.dark2, T.top);
  return { rungs: [r1], reach: true, payout: [r1 + 0.45], top, tags: [r1 + 0.3], dollars: [r1 + 0.8], x5: 0 };
}

/** the race in the slide: stance changes a second */
const RACE_SWAP = 1.9;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** the ring's top (ladder-local): its centre plus radius plus its lettering */
const RING_TOP = RING.y + RING.radius + RING.cap * 0.9;
const RING_Z = RING.z;

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = dTimes(ctx);
    const cin = ctx.cin;
    await signShopReady();
    night = await Night.create(cin, { layout: 'centre', blocks: TERRACE.map((b) => ({ x: (b.x0 + b.x1) / 2, z: (CENTRE.south + CENTRE.north) / 2, w: b.x1 - b.x0, d: CENTRE.south - CENTRE.north, top: CENTRE.roofY, floorH: b.floorH, bay: b.bay })) });
    ctx.group.add(night.group);
    // THE WORLD LADDER (E's: same options) and its ring
    world = new Ladder({ env: cin.envMap, seed: WORLD_SEED, world: true, width: WORLD_W, plates: WORLD_PLATES } as ConstructorParameters<typeof Ladder>[0]);
    night.tower(0).ladderFrame.add(world.group);
    ring = new WorldRing({ text: SHARED.worldLab.ring, id: 'ladder/bridge/ring' });
    ring.mount(world);
    ctx.group.updateMatrixWorld(true);
    // the crew abreast on rung 1 (E's CREW)
    for (const c of CREW) {
      const foot: LadderLike = {
        rungFrame: (i: number) => (world as unknown as { rungFrame(i: number, x?: number): { pos: THREE.Vector3; quat: THREE.Quaternion } }).rungFrame(i, c.x),
        spacing: world.spacing,
        width: world.width,
        rungRadius: world.rungRadius,
      };
      const fig = new Figure({ role: c.role, name: c.co !== undefined ? SHARED.companies[c.co].name : undefined, ladder: world, seed: 40 + crew.length, poses: ['stop', 'climbL', 'climbR'] });
      ctx.group.add(fig.group);
      let pennant: Pennant | undefined;
      if (c.flag !== undefined) {
        pennant = new Pennant({ design: c.flag, seed: 60 + crew.length, light: 0.5 });
        ctx.group.add(pennant.group);
      }
      crew.push({ fig, foot, pennant });
    }
    // every nation's flag along the rungs (E's order and seeds)
    let d = 0;
    for (const i of FLAG_RUNGS) {
      for (const side of ['left', 'right'] as const) {
        const f = new NeonFlag({ design: d % 14, width: STILE_FLAG_W, seed: 80 + d, light: 0.6 });
        const fr = world.flagFrame(i, side);
        f.group.position.copy(fr.pos);
        f.group.quaternion.copy(fr.quat);
        ctx.group.add(f.group);
        flags.push({ f, i, side: side === 'left' ? 0 : 1 });
        d++;
      }
    }
    // the spinner on rung 1's left mid-rail: every flag in turn, ending on design 0
    spinner = new FlagSpinner({ width: SPINNER.w, designs: SPINNER.designs });
    // standing on rung 1 on its spindle (the mount's foot on the rung's tube, the flag at the climbers' knees)
    spinner.group.position.set(SPIN_X, 1 + 0.03, SPIN_Z);
    world.group.add(spinner.group);
    // the race plate and its rider on the world ladder's foot
    race = await EnamelPlate.create({ id: 'ladder/bridge/race', style: 'notice', head: D_COPY.bridge.notice, lines: [SHARED.worldLab.race[0]], width: RACE.w, height: RACE.h, seed: 21, wear: 0.4, maxLines: 1, lampPower: PLATE_LAMP_POWER, coat: PLATE_COAT });
    race.group.position.set(RACE.x, RACE.y, RACE.z);
    world.group.add(race.group);
    rider = await EnamelPlate.create({ id: 'ladder/bridge/rider', style: 'caption', lines: [SHARED.worldLab.race[1]], redLines: [0], width: RIDER.w, height: RIDER.h, seed: 22, wear: 0.45, maxLines: 1, lampSide: 'bottom', lampPower: PLATE_LAMP_POWER, coat: PLATE_COAT });
    rider.group.position.set(RIDER.x, RIDER.y, RIDER.z);
    // the two plates' work lamps are the plates shot's key lights: pinned in the night's light set, so they never
    // drop out of it for a frame as the flags and the crew's neon change (the 9:16 rider strobed, sweep 7)
    if (PIN_PLATE_LAMPS) for (const p of [race, rider]) if (p.lamp) p.lamp.pin = true;
    if (race.lamp) race.lamp.group.position.x = NOTICE_LAMP_X;
    world.group.add(rider.group);

    // the eight companies' towers that slide in and fuse (A's lattice, B's ladders, C's climbers)
    for (let i = 0; i < 8; i++) {
      const tower = makeTower(10 + i);
      const x0 = (i - 3.5) * SLIDE_DX;
      const z0 = CENTRE.z + (i - 3.5) * SLIDE_DZ;
      const ladder = new Ladder({ env: cin.envMap, seed: 30 + i, plates: RACE_RUNG, lights: true });
      tower.ladderFrame.add(ladder.group);
      const fig = new Figure({ role: 'climber', name: SHARED.companies[i].name, ladder, seed: 70 + i, poses: ['stop', 'climbL', 'climbR'] });
      ctx.group.add(tower.group, fig.group);
      sliders.push({ tower, ladder, fig, x0, x1: (i - 3.5) * SLIDE_END, z0 });
      // the company's sign: at the tower's foot while it slides; on the lab's parapet after the fuse
      const s = new CompanySign({ name: SHARED.companies[i].name, sub: SHARED.companies[i].sub, cap: 0.42, seed: i, id: `ladder/bridge/sign-${i}` });
      ctx.group.add(s.group);
      signs.push({ s, slot: V(0, 0, 0) });
    }
    // the parapet slots: the signs side by side along the lab's south parapet, centred
    const gap = 0.35;
    const total = signs.reduce((a, x) => a + x.s.width, 0) + gap * (signs.length - 1);
    let sx = -total / 2;
    for (const x of signs) {
      x.slot.set(sx + x.s.width / 2, CENTRE.roofY + 1.15, CENTRE.south + 0.25);
      sx += x.s.width + gap;
    }

    // the lab's two top-floor bays, across the street
    bayA = new LabWindow({ kind: 0, w: BAY.w, h: BAY.h, depth: ROOM.depth });
    bayA.group.position.set(BAY_A_X, BAY.y, CENTRE.south + 0.01);
    bayB = new LabWindow({ kind: 1, w: BAY.w, h: BAY.h, depth: ROOM.depth });
    bayB.group.position.set(BAY_B_X, BAY.y, CENTRE.south + 0.01);
    ctx.group.add(bayA.group, bayB.group);
    // the top floor's wet brick round the two bays (from the top-floor's floor to the roof)
    const brick = brickFacade(BRICK.w, BRICK.h);
    brick.position.set(0, CENTRE.roofY - BRICK.h / 2, CENTRE.south + 0.004);
    ctx.group.add(brick);
    mgmt = windowNeon(SHARED.worldLab.management, { id: 'ladder/bridge/management', box: { w: 3.4, h: 1.15 }, gas: 'violet', maxLines: 2, power: 0.8, seed: 5 });
    mgmt.sign.group.position.set(0, MGMT.sign, 0.3);
    bayA.inside.add(mgmt.sign.group);
    for (const dsg of [2, 5, 8, 11, 0, 7]) {
      const f = new NeonFlag({ design: dsg, width: 1.3, seed: 120 + dsg, pole: false, light: 0.5 });
      f.group.position.set(MGMT.flagX, MGMT.flag, 0.07);
      f.group.visible = false;
      bayA.inside.add(f.group);
      managerFlags.push(f);
    }
    hiring = windowNeon(SHARED.worldLab.hiring[0], { id: 'ladder/bridge/hiring', box: { w: HIRING.w, h: 0.62 }, gas: 'white', maxLines: 1, power: 0.8, seed: 6, wordSpace: HIRING.space });
    hiring.sign.group.position.set(HIRING.x, 0.62, 0.3);
    bayB.inside.add(hiring.sign.group);
    card = await EnamelPlate.create({ id: 'ladder/bridge/hiring-card', style: 'caption', lines: [SHARED.worldLab.hiring[1]], width: 2.6, height: 0.9, seed: 23, wear: 0.25, maxLines: 2, lamp: false });
    card.group.position.set(-0.55, -0.42, 0.3);
    bayB.inside.add(card.group);
    alive = await EnamelPlate.create({ id: 'ladder/bridge/alive', style: 'caption', lines: [ALIVE_LABEL], width: 1.45, height: 0.5, seed: 24, wear: 0.25, maxLines: 2, lamp: false });
    alive.group.position.set(1.3, 0.42, 0.3);
    bayB.inside.add(alive.group);
    nixie = await NixieRow.create({ count: Math.max(1, ALIVE_N.length), tubeHeight: 0.92, light: 0.9 });
    nixie.group.position.set(1.3, -1.08, 0.14);
    bayB.inside.add(nixie.group);
  },

  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const id = shotId(ft);
    const portrait = cin.portrait;
    const W = (x: number, y: number, z: number) => world.local(x, y, z);

    // ---- the slide and the fuse
    // the companies' towers hand their light to the world ladder: they go a beat after it starts to strike
    // (the handover is on the cut, so the huddled towers and the world ladder are never on screen together)
    const fused = ft >= T.lab + FUSE_HANDOVER;
    const slide = ease(t, T.build - SLIDE_LEAD, T.lab - SLIDE_SETTLE);
    sliders.forEach((s, i) => {
      s.tower.group.visible = !fused;
      s.fig.group.visible = !fused;
      s.tower.group.position.set(s.x0 + (s.x1 - s.x0) * slide, CENTRE.roofY, s.z0);
      s.tower.group.updateMatrixWorld(true);
      if (!fused) {
        s.ladder.update(cin, t, { frameT: ft, rungs: RACE_RUNG, reach: true, payout: RACE_RUNG - 1, top: RACE_RUNG, tags: RACE_RUNG, dollars: RACE_RUNG - 1, x5: RACE_RUNG - 1, chaseRate: 11 + i * 1.7 });
        {
          // a far shot of the race: each climber swings from one stance to the other, at his own phase
          const ph = ft * RACE_SWAP + i * 0.37;
          const odd = Math.floor(ph) % 2 === 1;
          s.fig.update(cin, t, { ft, pose: odd ? 'climbL' : 'climbR', motion: { base: RACE_RUNG, rise: 0, from: odd ? 'climbL' : 'climbR', to: odd ? 'climbR' : 'climbL', lead: 0, u: Math.max(0.01, Math.round((ph - Math.floor(ph)) * 24) / 24) }, ladder: s.ladder, rung: RACE_RUNG });
        }
        checkClimber(`bridge/slider-${i}`, ft, s.fig, s.ladder, RACE_RUNG);
      }
      // the company sign: at its tower's foot while it slides; at the fuse it flies on an arc to its slot on the
      // lab's parapet and lands (re-striking as it lands), one after another
      const g = signs[i];
      const fp = new THREE.Vector3();
      s.tower.footFrame.getWorldPosition(fp);
      // after the fuse each sign leaves from the world ladder's foot, in a row above its own slot (where the towers
      // became one), and drops forward onto the parapet: parallel paths, never through another sign (they used to
      // start piled in one place, or, once the towers huddled, streak 40 m in from the sides)
      if (ft >= T.lab) fp.copy(g.slot).add(SIGN_FROM);
      const tl0 = T.lab + SIGN_STAGGER * order8[i];
      const u = move(t, tl0, tl0 + SIGN_FLY, { over: 0.06, settle: 0.25, pIn: 1.6, pOut: 2.6 });
      if (u <= 0) g.s.group.position.copy(fp);
      else {
        g.s.group.position.lerpVectors(fp, g.slot, Math.min(1.06, u));
        g.s.group.position.y += SIGN_LIFT * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
      }
      g.s.update(ft, { level: 1, cin, on: ft >= tl0 + SIGN_FLY * 0.85 ? tl0 + SIGN_FLY * 0.85 : undefined });
    });

    // ---- the world ladder, its ring, the crew, the flags
    world.group.visible = ft >= T.lab;
    ring.group.visible = ft >= T.lab;
    const sb = id === 'still' || id === 'crane' ? STILL_STANDBY : 0;
    world.update(cin, t, { ...worldState(), frameT: ft, glass: WORLD_GLASS, standby: sb } as LadderState);
    ring.update(ft, { on: T.lab - FUSE_LEAD, rise: RING_RISE, lettersOn: T.lab + LETTERS_LAG, letterStep: LETTER_STEP, cin });
    crew.forEach((c, k) => {
      c.fig.group.visible = fused;
      c.fig.update(cin, t, { ft, pose: 'stop', ladder: c.foot, rung: 1, strikeAt: T.put + k * 0.06 });
      if (fused) checkClimber(`bridge/crew-${k}`, ft, c.fig, world, 1);
      if (c.pennant) {
        c.pennant.group.visible = fused;
        c.pennant.place(c.fig);
        c.pennant.update(cin, ft, { on: T.put + k * 0.06 + 0.1 });
      }
    });
    for (const fl of flags) {
      fl.f.group.visible = fused;
      fl.f.update(ft, { on: T.nation + (fl.i - 1) * FLAG_STEP + fl.side * 0.03, cin });
    }
    spinner.group.visible = fused;
    spinner.update(t, { t0: T.it5 + 0.05, tPeak: T.flag, t1: T.rung5 + SPIN_STOP_LAG, ft, level: fused ? strike(ft, T.nation, 9) : 0, cin });
    // a plate is barely there until its lamp clicks on (the neon round it lights it only a little)
    const lr = lampOn(ft, T.ladder1);
    const ld = lampOn(ft, T.doesnt);
    race.update(ft, { lamp: lr, level: 0.25 + 0.75 * lr });
    rider.update(ft, { lamp: ld, level: 0.05 + 0.95 * ld });

    // ---- the lab's window bays
    bayA.update(t, { bulb: ROOM.bulb, room: ROOM });
    bayB.update(t, { bulb: ROOM.bulb, room: ROOM });
    mgmt.sign.set(mgmt.text.tubes, strike(ft, T.doesnt3, 41));
    mgmt.sign.update(cin);
    const fd = flagFlicker(ft, T.it3, T.nobody, MGMT.rate);
    managerFlags.forEach((f, k) => {
      f.group.visible = ft >= T.nobody ? k === managerFlags.length - 1 : fd >= 0 && k === fd % managerFlags.length;
      if (f.group.visible) f.update(ft, { cin });
    });
    hiring.sign.set(hiring.text.tubes, strike(ft, T.nobody, 42));
    hiring.sign.update(cin);
    card.update(ft, {});
    alive.update(ft, {});
    nixie.update(ft, { show: ALIVE_N, roll: { t0: T.alive, dur: Math.max(0.1, T.tame - T.alive) }, strikeAt: T.alive - 0.05 });

    // ---- the camera
    let pos: THREE.Vector3, tg: THREE.Vector3, fov: number, ap = 0.04, focus: number | undefined;
    let cloudLocal = CLOUD.still;
    let lid = 1;
    let kick = 0;
    switch (id) {
      case 'slide': {
        // a crane over the set roof, level with the towers' lit rungs, pushing in as they slide together
        const e = ease(t, T.bridgeOn - 0.2, T.lab + 0.2);
        const C = portrait ? SLIDE_CAM.p : SLIDE_CAM.l;
        const footP = portrait && SLIDE_FOOT_P.on;
        tg = V(C.tg[0], footP ? SLIDE_FOOT_P.tgY : C.tg[1], C.tg[2]);
        pos = V(C.pos[0], C.pos[1], C.pos[2]);
        pos.addScaledVector(tg.clone().sub(pos).setY(0).normalize(), SLIDE_CAM.push * e);
        fov = footP ? SLIDE_FOOT_P.fov : C.fov;
        ap = 0.03;
        cloudLocal = CLOUD.merge;
        lid = SLIDE_CAM.lid;
        break;
      }
      case 'land': {
        // close at the lab's parapet: the companies' signs fly in and land side by side; behind them the world
        // ladder's foot strikes and the ring rises from the roof
        const e = smooth(seg(t, T.lab, T.put));
        pos = portrait ? V(0.6, 4.7, -18.5 + 0.6 * e) : V(1.2, 4.6, -19.8 + 0.8 * e);
        tg = portrait ? V(0, 8.6 + 0.4 * e + (OPEN_LYRIC_P.on ? OPEN_LYRIC_P.lift : 0), -40) : V(0, 7.2 + 0.4 * e, -40);
        fov = portrait ? 62 : 44;
        ap = 0.04;
        focus = 7.5;
        cloudLocal = CLOUD.merge;
        kick = kickAt(t, T.lab, 0.2);
        break;
      }
      case 'letters':
      case 'widen': {
        // the ring's top arc: ONE WORLD LAB · EVERY NATION, lit letter by letter since "lab"; then one
        // pull back (from WIDEN_LEAD before "nation") to the whole: the ring, the world ladder with every flag
        // striking up its rungs, the crew, the companies' signs on the lab's parapet
        const e1 = smooth(seg(t, T.put, T.nation));
        const e = ease(t, T.nation - WIDEN_LEAD, T.still1 - 0.05);
        const top = world.local(0, RING_TOP, RING_Z);
        const a = portrait ? V(0, top.y - 3.6, top.z + 26 - 0.8 * e1) : V(0, top.y - 2.8, top.z + 19.5 - 0.8 * e1);
        const b = portrait ? V(0, WIDEN_TO.py, WIDEN_TO.pz) : V(0, WIDEN_TO.y, WIDEN_TO.z);
        pos = a.lerp(b, e);
        tg = V(0, top.y - 0.4 + 0.1 * e1, top.z).lerp(portrait ? V(0, 12.2, -40) : V(0, 11.0, -40), e);
        fov = portrait ? 60 + 6 * e : 42 + 8 * e;
        ap = 0.03;
        cloudLocal = CLOUD.merge;
        lid = 1 + ((ringAirOn() ? RING_AIR.lid : WIDEN_TO.lid) - 1) * e;
        break;
      }
      case 'still': {
        // from the notice up the ladder past the crew and the flags, tilting up the dark rungs: they climb past the
        // ring's top arc (it backlights the rails) into the cloud, their electrodes' dull embers marking each rung,
        // and on "dark" a TOP RUNG? far up sputters its `??`
        const from = portrait ? STILL_FROM.port : STILL_FROM.land;
        const e = from + (1 - from) * ease(t, T.still1 + STILL_CALM.lead, T.doesnt - STILL_CALM.land);
        const y = 0.45 + STILL_RISE * e;
        pos = W(0.2, y, portrait ? 10.5 : 8.6);
        tg = W(0.3 * e, y + 0.1 + STILL_AIM0 + STILL_TILT * e, 0.6);
        fov = portrait ? 58 : 44;
        cloudLocal = CLOUD.still;
        break;
      }
      case 'plates': {
        const e = smooth(seg(t, T.doesnt, T.it3));
        // (9:16, sweep 9 critic #10: level from 6.4 m the read-along lay across the crew's torsos; PLATES_P stands back
        //  and looks up a little, so the crew stand whole under the plate and the NOTICE and its rider below them)
        pos = portrait ? W(0.25 - 0.1 * e, PLATES_P.y, PLATES_P.z - 0.3 * e) : W(0.25 - 0.1 * e, 0.3, 4.9 - 0.3 * e);
        tg = W(0, portrait ? PLATES_P.aimY : 0.3, 1.0);
        fov = portrait ? 52 : 36;
        cloudLocal = CLOUD.still;
        break;
      }
      case 'window':
      case 'hiring': {
        // across the street from the set roof's parapet (its coping in the foreground), level with the lab's bays
        const toB = ft >= T.nobody ? 1 : 0;
        const x = BAY_A_X + (BAY_B_X - BAY_A_X) * toB;
        const push = smooth(seg(t, T.it3, T.it5));
        pos = V(x + BAY_CAM.off, 1.3, -13.2 - 1.2 * push);
        tg = V(x, BAY.y, CENTRE.south);
        fov = portrait ? 40 : 21;
        ap = 0.05;
        focus = pos.distanceTo(V(x, BAY.y, CENTRE.south - 0.1));
        cloudLocal = CLOUD.merge;
        break;
      }
      case 'flag': {
        // locked off on rung 1 and the flag sign on it; the dark above fills the top of the frame and never changes
        // level with the flag sign on rung 1, looking a little up past the climbers standing on that rung to
        // the dark rungs above him (locked off: nothing moves but the flag)
        pos = portrait ? W(SPIN_X + 0.1, 1.45, SPIN_Z + 4.6) : W(SPIN_X + 0.5, 1.5, SPIN_Z + 3.9);
        // (16:9, sweep 9 critic #12: aimed at 2.55 the NOTICE plate sat half cut by the frame's foot; FLAG_SHOT.aimY
        //  lifts it out, the crew and the dark rungs above them filling the frame)
        tg = portrait ? W(SPIN_X + 0.1, 2.9, 0) : W(SPIN_X + 0.35, FLAG_SHOT.aimY, 0);
        fov = portrait ? 62 : 56;
        focus = pos.distanceTo(sfPos());
        cloudLocal = CLOUD.flag;
        break;
      }
      default: {
        // crane up the world ladder past the crew and the flags into the black, coming to rest looking up at the
        // TOP RUNG? sputtering `??` in the cloud on "top"; nothing on "done"
        const e = ease(t, T.if6, T.done + CRANE_LAND);
        const far = world.plateFrame(FAR_TOP, 'top').center;
        const C = portrait ? CRANE_SHOT.p : CRANE_SHOT.l;
        pos = W(C.x, C.y0 + (C.y1 - C.y0) * e, C.z0 + (C.z1 - C.z0) * e);
        tg = W(C.ax, C.a0 + (far.y - W(0, 0, 0).y - C.a0) * e * C.aim, 0);
        fov = C.fov;
        focus = pos.distanceTo(far);
        cloudLocal = CLOUD.flag;
        lid = CRANE_LID;
        break;
      }
    }
    pos.add(dip(kick, 0.03));
    if (tg.y < pos.y) tg.y = pos.y; // the camera rule: never look down
    cin.shot(pos, tg, { fov, focus: focus ?? pos.distanceTo(tg), aperture: ap });

    const ringAir = ringAirOn() && (id === 'letters' || id === 'widen') ? RING_AIR.air : 0;
    night.update(cin, t, { frameT: ft, cloudBase: world.local(0, cloudLocal, 0).y, cloudLit: lid, air: ringAir });
    const g = cin.grade;
    Object.assign(g, { exposure: GRADE.exposure, bloom: GRADE.bloom, bloomRadius: GRADE.bloomRadius, halation: GRADE.halation, saturation: GRADE.saturation, contrast: GRADE.contrast, vignette: GRADE.vignette });
    g.flash = FUSE_FLASH * hit(ft, T.lab, FUSE_TAU);
    if (id === 'flag') Object.assign(g, { bloom: FLAG_SHOT.bloom, halation: FLAG_SHOT.halation });
    void hash;
  },
  // a short shutter while the flag spins, so each half-turn reads as a flip and not a blur
  shutter: (_ctx, t) => (T && shotId(t) === 'flag' ? FLAG_SHUTTER : 0.5),
  lyrics: (_ctx, t) => {
    const id = T ? shotId(t) : 'merge';
    // over the black and the cloud above the ladder; low over the parapet's coping when facing the lab's windows
    // in 9:16 the ring's lettering sits mid-frame with the crew under it: the line goes into the black above, and
    // stays there through the pull back (one shot with 'letters': it dropped to the bottom on "nation" while "put
    // every nation on the ladder" was sung, then rose again on the cut, mv-sweep-5)
    // (round 9, OPEN_LYRIC_P: the slide and the land shot too, so the line's card never moves)
    if ((id === 'letters' || id === 'widen' || (OPEN_LYRIC_P.on && (id === 'slide' || id === 'land'))) && _ctx.cin.portrait) return { ...CLIMB, place: 'high' };
    if (id === 'crane' && _ctx.cin.portrait && CRANE_CLEAR_ON) return { ...CLIMB, place: CRANE_LYRIC_P.place };
    return { ...CLIMB, place: id === 'window' || id === 'hiring' || id === 'slide' || id === 'land' || id === 'letters' || id === 'widen' ? 'low' : 'high' };
  },
};

/** the spinner's world position (for focus) */
function sfPos() {
  const p = new THREE.Vector3();
  spinner.group.getWorldPosition(p);
  return p;
}

export default section;
