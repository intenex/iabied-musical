import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, hit, clamp01 } from '../../../kit/anim.ts';
import { kickDip, kickEnv } from './kick.ts';
import { gradeOffice, drawSlate } from '../../../heroes/hc-office.ts';
import { canvas, texture, inkText, font, paperTone } from '../../../heroes/hc-art.ts';
import { curtainCurve } from '../../../heroes/hc-theatre.ts';
import { PaperPuppet, REST_ARM } from '../../../heroes/hc-puppet.ts';
import { VOICES } from '../look.ts';
import { V3 } from '../copy.ts';
import { HC } from '../palette.ts';
import { buildSet, type BSet } from './v2-set.ts';
import { LetterRun, VERDICT_FIELD, smallVignette, exitFlap } from './v2-letter.ts';
import { v3Times, findLine, LINES_V3, type V3Times } from './v2-time.ts';
import { Animal, ClockworkHound, Cushion, Couch, Pawprints, FlownCard, SoldTag, Podium } from './v3-pets.ts';
import { catVignette, parlour, showHall } from './v3-art.ts';
import { slamShutter } from './slam-shutter.ts';
import { easeIO } from '../../../kit/motion.ts';
import { contactCheck, boxOf, slabSpheres, planeBox, type Sphere } from '../../../kit/contact.ts';

/**
 * VERSE 3 · 52.5–66.2 · Proposition No. 3, IT WILL KEEP US AS PETS (builder B).
 * Storyboard: docs/storyboard-07.md (VERSE 3). Book: Ch. 5, WE WOULDN'T MAKE THE
 * BEST PETS: we kept dogs, not wolves ("a new kind of wolf that we liked
 * better"); a synthetic dog that "never threw up on your couch or got sick"
 * would win; humans aren't likely to be the best version of whatever it wants.
 *
 * Shots (chosen by frame time; each cuts just before its word):
 *   A  t0 → "cats"−0.5    letter No. 3 shoots out of the tube and its card slides out: PROPOSITION
 *                         No. 3 · IT WILL KEEP US AS PETS (an engraved cat on a cushion); the line prints
 *   A2 → "We"             the theatre's curtain rises on a real cat curled on a velvet cushion ("cats")
 *   B  → "The"            the cat pads off; a wolf prowls on, lit cold; on "dog" it spins into a Labrador
 *                         that wags; the board flies in, wolf → dog (we bred a better wolf); on "built"
 *                         the clockwork hound rolls on, key turning
 *   C  → "And"            the parlour couch: the real dog's muddy pawprints across it on "muddy paws";
 *                         the hound sits spotless; the shop card flies in, THE BETTER BREED · NEVER SHEDS ·
 *                         NEVER SICK · NEVER MUDDY; on "breed" its SOLD tag flips over
 *   D  → "mind"           the show: blue-lit things on the podium win the rosettes (BEST IN
 *                         SHOW on "best"); a paper man stands on the floor beside it, HUMAN · not placed
 *   E  → t1               back on the card: the stamp on "need", BETTER BREED AVAILABLE; tally 3
 * Words: copy.ts V3. Word times: v2-time.ts (v3Times). Props: v3-pets.ts. Painted art: v3-art.ts.
 * The letter run: v2-letter.ts. Set: v2-set.ts. Edit map: ../EDIT.md (V2 + V3).
 */

// ---------------------------------------------------------------- tweakables
/** 9:16: theatre shots aim this much higher (m, stage units), so the spare height shows the backcloth, not the base */
const PORTRAIT_LIFT = 0.07;
/** 9:16: the show (shot D) aims only this much higher, so the THEATRE OF PROOFS marquee stays above the frame (at
 *  PORTRAIT_LIFT its letters' lower halves showed cut along the top edge, 63-65) */
const D_LIFT_P = 0.04;
const CUT_LEAD = 0.1;
/** A2 starts this long before "cats" (the curtain rises over it, up on "cats") */
const A2_LEAD = 0.55;
/** A2: the curtain starts rising this long after the cut and takes `dur` s (round 3, the critic's row 12: 0.08 and 0.5,
 *  a fast-start rise: this low framing sees only the curtain's foot, so the stage was open in four frames and read as a
 *  red flash; now an eased rise that starts slowly) */
const A2_CURTAIN = { delay: 0.0, dur: 0.8 };
/** A: the letter leaves the tube this long after the section starts */
const A_SHOOT = 0.0;
/** A: open on the tube's mouth as the letter fires (v2 A's framing). Off (round 3, the critic's row 1): v3 starts as
 *  the letter fires, so that framing lasted ACTION_CUT (3 frames) between the PREMISE NOT MET card and the blotter and
 *  read as a flash, with the next line wiping in across it; now v3 opens on the blotter and the letter flies in */
const A_TUBE_SHOT = false;
const A_CAM = { l: [new THREE.Vector3(0.5, 0.25, 0.3), new THREE.Vector3(0.38, 0.27, 0.42)], p: [new THREE.Vector3(0.56, 0.42, 0.44), new THREE.Vector3(0.4, 0.44, 0.5)] };
const A_FOV = { l: 34, p: 50 };
/** stage props (stage-local, theatre units: the stage is ±0.25 wide, z = +0.11 is downstage) */
const CUSHION_X = -0.05;
const CAT_H = 0.058;
const WOLF_H = 0.1;
const DOG_H = 0.088;
const HOUND_H = 0.08;
/** B: the wolf prowls from WOLF_FROM to WOLF_TO (x), the cat leaves to CAT_EXIT; the spin lasts SPIN s round "dog" */
const WOLF_FROM = -0.4;
const WOLF_TO = -0.16;
/** B: the wolf starts on from the wings this long after the cut (s) */
const WOLF_ENTER = 0.05;
/** B: the wolf's walk on (a sine ease-out: it comes on at a steady prowl, half the cubic's first speed, and settles) */
const wolfWalk = (x: number) => Math.sin((Math.PI / 2) * clamp01(x));
const CAT_EXIT = 0.42;
/** B: the cat bounds off from CAT_GO[0] after "We" to CAT_GO[1] after "dog" (s) */
const CAT_GO = [0.05, 0.3] as const;
const SPIN = 0.26;
/** B: the hound rolls from HOUND_FROM to HOUND_AT (x) between "built" and "dog" (2nd) */
const HOUND_FROM = 0.45;
const HOUND_AT = 0.12;
/** B: the caption board (stage-local x, y, z; sweep 8: low enough that the slate isn't printed across it as the camera drifts) */
const BOARD_AT = new THREE.Vector3(-0.15, 0.155, -0.04);
/** B, 9:16: the board sits this share of BOARD_AT.x from the middle (round 3, sweep 8's 9:16 note: at 0.6 its left edge
 *  and the "w" of wolf ran past the frame at 58.9-59.4) */
const BOARD_X_P = 0.5;
/** C: the couch, the dog's walk along its seat ("muddy" → "couch"), the hound beside it, the shop card */
const COUCH_X = -0.07;
/** C: the muddy prints: how many on the seat and up the arm, and their size (m; a dog's paw is ~0.012 at this
 *  scale: drawn larger so they read at phone size) */
const PRINTS_SEAT = 12;
/** prints up the right arm (0, sweep 7: the dog stops on the seat, its paws never reach the arm) */
const PRINTS_ARM = 0;
const PRINT_SIZE = 0.03;
/** C: the dog's walk along the seat, couch-local x of its middle (m; its paws are ~0.045 ahead and ~0.035 behind).
 *  Sweep 7: it was -0.12 -> 0.05, so the shot opened with its hind legs standing in the air off the left arm and
 *  ended with its front legs buried in the right arm's roll; the seat between the arms' rolls is -0.079..0.079. */
const WALK_FROM = -0.04;
const WALK_TO = 0.028;
/** C: the clockwork hound beside the couch (offset from the couch, yaw) */
const C_HOUND_DX = 0.175;
const C_HOUND_YAW = -0.12;
const C_HOUND_Z = 0.0;
/** C, 9:16: the camera's aim pans from the couch to the hound (stage x) on "buy" */
const C_PAN_P = [-0.07, 0.1];
/* (sweep 8: y 0.15 cut its heading at the frame's top; x 0.16: the hound's key clear of its last line) */
const SHOP_AT = new THREE.Vector3(0.16, 0.125, -0.035);
/** D: the podium and the paper man (stage-local x) */
const PODIUM_X = 0.05;
const MAN_X = -0.14;
const MAN_H = 0.16;
/** D: the man is a jointed toy-theatre figure (heroes/hc-puppet.ts, bronzed card in a top hat, like the coda's young
 *  man; sweep 7: he was a flat black standee). He holds his arm out a little (MAN_ARM, rad over REST_ARM) and his ticket
 *  HUMAN · not placed hangs on a string from his hand (the hand's grip, PaperPuppet.handWorld), TICKET_DROP below it,
 *  in front of his card (TICKET_Z); the ticket's width (m) and the string's radius */
const MAN_ARM = { shoulder: 0.22, elbow: 0.1 };
const TICKET_W = 0.066;
const TICKET_DROP = 0.012;
const TICKET_Z = 0.008;
const TICKET_STRING_R = 0.00055;
/** QA: the ticket's face and its string as spheres (world) */
function ticketSpheres(s: { manCard: THREE.Mesh; hand: THREE.Vector3; ticketAt: THREE.Vector3 }): Sphere[] {
  const out = slabSpheres(boxOf(s.manCard, { x: TICKET_W, y: TICKET_W / 2, z: 0.0004 }, 'ticket'), 8);
  s.manCard.updateWorldMatrix(true, false);
  const top = s.ticketAt.clone().add(new THREE.Vector3(0, TICKET_W / 4, 0));
  const stage = s.manCard.parent!;
  for (let k = 0; k <= 8; k++) {
    const p = stage.localToWorld(s.hand.clone().lerp(top, k / 8));
    out.push({ c: p, r: TICKET_STRING_R, part: k === 0 ? 'string.top' : 'string' });
  }
  return out;
}
/** QA: his figure's card, his foot block (hc-silhouette buildStandee) and the boards, as boxes (world) */
function manBoxes(s: { man: PaperPuppet; manCard: THREE.Mesh }) {
  const h = s.man.size.h;
  const w = Math.max(s.man.size.w * 0.9, h * 0.22);
  const floorY = s.manCard.parent!.localToWorld(new THREE.Vector3(0, 0, 0)).y;
  return [
    boxOf(s.man.root, { x: s.man.size.w * 1.2, y: h, z: 0.002 }, 'figure', { x: 0, y: h * 0.057 + h / 2, z: 0 }),
    boxOf(s.man.root, { x: w, y: h * 0.063, z: h * 0.12 }, 'block', { x: 0, y: h * 0.0315, z: 0 }),
    planeBox(floorY, 'boards'),
  ];
}
/** E: the verdict lands in the card's clear field (VERDICT_FIELD), turned a touch, this size; the slam is quick (the
 *  section ends 0.4 s after "need"), and the camera looks down on the print as in v2 G */
const E_PRINT = VERDICT_FIELD.clone();
const E_PRINT_YAW = -0.04;
const E_PRINT_SCALE = 0.92;
/** (round 3, the critic's row 7: drop 0.07, hold 0.05, lift 0.13: the press's whole visit was three frames; now it comes
 *  down through three frames from just above the frame (hover; at 0.5 it was out of the close frame until it landed),
 *  holds four and lifts over five, still landing on "need" and gone before v4) */
const E_SLAM = { hover: 0.16, drop: 0.1, hold: 0.13, lift: 0.17, liftTo: 0.3 };
/** C (9:16, the couch): the read-along's place (fraction of the frame's height). At the verse's 0.84 its second row lay
 *  along the theatre's gold footlight bar, grey on gold until sung; at 0.805 both rows are on the dark apron between
 *  the candles and the bar (round 8; `?couchline=0` shows 0.84) */
const C_LYRIC_P = 0.805;
const C_LYRIC_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('couchline') !== '0';
/** the camera's dip on the stamp's slam on "need" (m at its bottom, kick.ts; the camera pass, 2026-10-26: was a
 * shake plus a 4 mm rise at full on the impact's frame, the probe's POP at 65.8) */
const SLAM_DIP = 0.003;
const E_DIST = { l: 0.2, p: 0.27 };
const E_ELEV = 1.05;
const E_FOV = { l: 40, p: 52 };
const E_RAISE = { l: 0.012, p: 0.02 };

/** the stage shots: deeper blacks (no lifted shadows), more contrast and a firmer vignette, the footlights' warmth kept */
const STAGE: { exposure?: number; bloom?: number; halation?: number; contrast?: number; lift?: [number, number, number]; vignette?: number; saturation?: number } = {
  bloom: 0.14,
  halation: 0.1,
  contrast: 1.24,
  lift: [0, 0, 0.0015],
  vignette: 0.55,
  saturation: 1.06,
};
const GRADE: Record<string, typeof STAGE> = {
  // (A, E, sweep 8: little bloom or halation on the lamp-lit paper: their veil washed its black print to tan)
  A: { exposure: 0.85, bloom: 0.14, halation: 0.1 },
  A2: { ...STAGE, exposure: 0.86 },
  B: { ...STAGE, exposure: 0.8 },
  C: { ...STAGE, exposure: 0.8 },
  D: { ...STAGE, exposure: 0.82, bloom: 0.18 },
  E: { exposure: 0.85, bloom: 0.14, halation: 0.1 },
};

// ---------------------------------------------------------------- state
interface S {
  set: BSet;
  T: V3Times;
  letter: LetterRun;
  cat: Animal;
  cushion: Cushion;
  wolf: Animal;
  lab: Animal;
  hound: ClockworkHound;
  board: FlownCard;
  couch: Couch;
  prints: Pawprints;
  shop: FlownCard;
  sold: SoldTag;
  podium: Podium;
  man: PaperPuppet;
  /** his hand's grip and the ticket's centre (stage-local) */
  hand: THREE.Vector3;
  ticketAt: THREE.Vector3;
  manCard: THREE.Mesh;
  puff: THREE.Sprite[];
  cuts: { A: number; A2: number; B: number; C: number; D: number; E: number };
  walk: { x0: number; x1: number; t0: number; t1: number };
}
const st = new WeakMap<SectionCtx, S>();

function orbit(aim: THREE.Vector3, d: number, elev: number, az: number) {
  return aim.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(elev) * d, Math.sin(elev) * d, Math.cos(az) * Math.cos(elev) * d));
}

/** the caption board: wolf → dog (we bred a better wolf) */
function drawBoard(c: CanvasRenderingContext2D, w: number, h: number) {
  c.strokeStyle = HC.ink;
  c.lineWidth = 10;
  c.strokeRect(18, 18, w - 36, h - 36);
  inkText(c, `${V3.bred.a}  →  ${V3.bred.b}`, w / 2, h * 0.55, { font: font('display', 900, Math.round(h * 0.42)), align: 'center', track: 6, seed: 101, maxW: w - 80 });
  c.font = font('serifItalic', 600, Math.round(h * 0.2));
  c.fillStyle = '#3a2412';
  c.textAlign = 'center';
  c.fillText(V3.bred.note, w / 2, h * 0.84, w - 80);
}

/** the shop card: THE BETTER BREED · NEVER SHEDS · NEVER SICK · NEVER MUDDY */
function drawShop(c: CanvasRenderingContext2D, w: number, h: number) {
  c.strokeStyle = HC.ink;
  c.lineWidth = 10;
  c.strokeRect(18, 18, w - 36, h - 36);
  c.lineWidth = 3;
  c.strokeRect(34, 34, w - 68, h - 68);
  inkText(c, V3.shop.head, w / 2, h * 0.22, { font: font('display', 900, Math.round(h * 0.12)), align: 'center', track: 8, seed: 102, maxW: w - 100, color: HC.stampDeep });
  V3.shop.lines.forEach((ln, i) => {
    inkText(c, ln, w / 2, h * (0.44 + i * 0.18), { font: font('display', 800, Math.round(h * 0.13)), align: 'center', track: 6, seed: 103 + i, maxW: w - 120 });
  });
}

/** a soft painted cloud (the transformation's puff) */
function puffTexture() {
  const [cv, c] = canvas(256, 256);
  const g = c.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, 'rgba(255,248,235,0.9)');
  g.addColorStop(0.5, 'rgba(240,230,210,0.5)');
  g.addColorStop(1, 'rgba(240,230,210,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  return texture(cv);
}

const section: CinemaSection = {
  async setup(ctx) {
    const { cin, group } = ctx;
    const set = await buildSet(ctx, { slots: 2 });
    const T = v3Times(ctx);
    const th = set.theatre;
    th.paint(0, parlour);
    th.paint(1, showHall);
    // the letter: card No. 3
    const line = findLine(ctx, 'v3', LINES_V3[0]);
    const letter = new LetterRun(cin, group, set.stamp, {
      number: V3.card.number,
      hope: V3.card.hope,
      line: V3.card.line,
      words: line?.words.map((w) => w.t0) ?? [],
      vignette: smallVignette(catVignette),
      verdict: V3.verdict,
      printAt: E_PRINT,
      printYaw: E_PRINT_YAW,
      printScale: E_PRINT_SCALE,
      seed: 73,
    });
    // the cat on its cushion
    const cushion = new Cushion(cin, 0.11, 0.09, 0.024);
    cushion.group.position.set(CUSHION_X, 0, 0.02);
    th.stage.add(cushion.group);
    const cat = await new Animal('cat', CAT_H).load(cin, { rough: 0.6 });
    th.stage.add(cat.group);
    // the wolf, the Labrador, the clockwork hound
    const wolf = await new Animal('wolf', WOLF_H).load(cin, { rough: 0.6 });
    th.stage.add(wolf.group);
    const lab = await new Animal('labrador', DOG_H).load(cin, { rough: 0.6 });
    lab.enableMud(0.2);
    th.stage.add(lab.group);
    const hound = await new ClockworkHound(HOUND_H).load(cin);
    th.stage.add(hound.group);
    const sold = new SoldTag(cin, V3.sold, 0.034, V3.forSale);
    hound.group.add(sold.group);
    sold.group.position.set(HOUND_H * 0.5, hound.baseH + HOUND_H * 0.62, HOUND_H * 0.32);
    // the transformation puff
    const ptex = puffTexture();
    const puff: THREE.Sprite[] = [];
    for (let i = 0; i < 7; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex, transparent: true, depthWrite: false, opacity: 0 }));
      th.stage.add(sp);
      puff.push(sp);
    }
    // the caption board and the shop card, flown in on strings
    const board = new FlownCard(cin, drawBoard, 0.16, 0.07);
    board.group.position.copy(BOARD_AT);
    th.stage.add(board.group);
    const shop = new FlownCard(cin, drawShop, 0.12, 0.12);
    shop.group.position.copy(SHOP_AT);
    th.stage.add(shop.group);
    // the couch and the muddy prints across its seat
    const couch = new Couch(cin, 0.2);
    couch.group.position.set(COUCH_X, 0, -0.02);
    th.stage.add(couch.group);
    // muddy prints: across the seat cushions (and up the right arm, PRINTS_ARM, if the walk reaches it)
    const prints = new Pawprints(cin, PRINTS_SEAT + PRINTS_ARM, PRINT_SIZE);
    couch.group.add(prints.mesh);
    const walk = { x0: COUCH_X + WALK_FROM, x1: COUCH_X + WALK_TO, t0: T.muddy - 0.1, t1: T.couch };
    const path: { p: THREE.Vector3; yaw: number; t: number; tilt?: number }[] = [];
    for (let i = 0; i < PRINTS_SEAT; i++) {
      const k = i / (PRINTS_SEAT - 1);
      const side = i % 2 ? 1 : -1;
      const x = lerp(-couch.seatW * 0.44, couch.seatW * 0.36, k);
      path.push({ p: new THREE.Vector3(x, couch.seatY + 0.0006, side * 0.014 + 0.004), yaw: -Math.PI / 2 + (hash1(i) - 0.5) * 0.5, t: lerp(walk.t0, walk.t1, k) + 0.04 });
    }
    for (let j = 0; j < PRINTS_ARM; j++) {
      const k = (j + 1) / PRINTS_ARM;
      const side = j % 2 ? 1 : -1;
      // up the inner slope of the roll, then on its top
      const ang = lerp(1.0, 0.0, k);
      const r = 0.2 * 0.075;
      const x = couch.armX - Math.sin(ang) * r * 1.05;
      const y = couch.armTop - r + Math.cos(ang) * r * 1.05 + 0.0005;
      path.push({ p: new THREE.Vector3(x, y, side * 0.012 + 0.004), yaw: -Math.PI / 2, tilt: ang, t: walk.t1 + 0.06 + j * 0.09 });
    }
    prints.setPath(path);
    // the podium and the paper man beside it
    const podium = new Podium(cin, 0.075);
    podium.group.position.set(PODIUM_X, 0, -0.01);
    th.stage.add(podium.group);
    const man = new PaperPuppet({ kind: 'man', height: MAN_H, hat: true, env: cin.envMap, seed: 11, legs: 'stout' });
    man.root.position.set(MAN_X, 0, 0.02);
    man.set({ shoulder: REST_ARM.shoulder + MAN_ARM.shoulder, elbow: REST_ARM.elbow + MAN_ARM.elbow });
    th.stage.add(man.root);
    th.stage.updateWorldMatrix(true, true);
    const hand = th.stage.worldToLocal(man.handWorld());
    const ticketAt = hand.clone().add(new THREE.Vector3(0, -TICKET_DROP - TICKET_W / 4, TICKET_Z));
    const [mcv, mc] = canvas(512, 256);
    mc.fillStyle = '#efe4c8';
    mc.fillRect(0, 0, 512, 256);
    mc.strokeStyle = HC.ink;
    mc.lineWidth = 8;
    mc.strokeRect(10, 10, 492, 236);
    inkText(mc, V3.podium.human, 256, 120, { font: font('display', 900, 96), align: 'center', track: 6, seed: 111 });
    mc.font = font('serifItalic', 600, 70);
    mc.fillStyle = HC.stampDeep;
    mc.textAlign = 'center';
    mc.fillText(V3.podium.humanSub, 256, 200);
    const manCard = new THREE.Mesh(new THREE.PlaneGeometry(TICKET_W, TICKET_W / 2), new THREE.MeshStandardMaterial({ map: texture(mcv), color: paperTone(0.6), roughness: 0.8, envMap: cin.envMap, envMapIntensity: 0.05, side: THREE.DoubleSide }));
    // his ticket hangs on a string from his hand, held out in front of him (clear of his figure)
    manCard.position.copy(ticketAt);
    manCard.castShadow = true;
    const top = ticketAt.clone().add(new THREE.Vector3(0, TICKET_W / 4, 0));
    const strLen = hand.distanceTo(top);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(TICKET_STRING_R, TICKET_STRING_R, strLen, 6), new THREE.MeshStandardMaterial({ color: '#d8cdb4', roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.05 }));
    str.position.copy(hand).add(top).multiplyScalar(0.5);
    str.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(hand).normalize());
    manCard.add(str);
    str.position.sub(ticketAt);
    th.stage.add(manCard);
    const cuts = { A: T.t0, A2: T.cats - A2_LEAD, B: T.we - CUT_LEAD, C: T.end - 0.35, D: T.and - CUT_LEAD, E: T.mind - CUT_LEAD };
    st.set(ctx, { set, T, letter, cat, cushion, wolf, lab, hound, board, couch, prints, shop, sold, podium, man, hand, ticketAt, manCard, puff, cuts, walk });
  },

  // the stamp's drop and lift: a short shutter so they stay one crisp stamp (slam-shutter.ts)
  shutter: (ctx, t) => {
    const s = st.get(ctx);
    return s ? slamShutter(t, [s.T.need], 0.5) : 0.5;
  },
  update(ctx, sub: SubFrame) {
    const s = st.get(ctx)!;
    const { cin } = ctx;
    const t = sub.t;
    const T = s.T;
    const P = cin.portrait;
    const C = s.cuts;
    const ft = sub.frameT;
    const shot = ft < C.A2 ? 'A' : ft < C.B ? 'A2' : ft < C.C ? 'B' : ft < C.D ? 'C' : ft < C.E ? 'D' : 'E';
    const th = s.set.theatre;
    const office = s.set.office;
    gradeOffice(cin, GRADE[shot]);

    // ---- the letter (A, E)
    const tShoot = C.A + A_SHOOT;
    const { slam: sl, flight: f } = s.letter.update(t, office, {
      shoot: tShoot,
      slamAt: T.need,
      showCard: shot === 'A' || shot === 'E',
      showEnv: shot === 'A',
      showTally: shot === 'A' || shot === 'E',
      showStamp: shot === 'E',
      slam: E_SLAM,
      tally: [
        [T.t0 - 1, 2],
        [T.need + 0.15, 3],
      ],
    });

    // ---- the theatre
    const inTheatre = shot === 'A2' || shot === 'B' || shot === 'C' || shot === 'D';
    const curtain = shot === 'A2' ? smooth(seg(t, C.A2 + A2_CURTAIN.delay, C.A2 + A2_CURTAIN.delay + A2_CURTAIN.dur)) : 1;
    // the wolf is lit cold while it prowls; warm again for the dog
    const cold = shot === 'B' ? smooth(seg(t, C.B - 0.1, C.B + 0.2)) * (1 - smooth(seg(t, T.dog - 0.05, T.dog + 0.2))) : 0;
    const keyTint = new THREE.Color(HC.lampHot).lerp(new THREE.Color('#9fb6dc'), cold);
    th.update({ t, curtain, drops: shot === 'D' ? [0, 1] : [1, 0], footlights: 1, stageKey: 0.9, keyTint, glow: 0.4 });

    // A2/B: the cat curled on the cushion, then off
    const catOn = shot === 'A2' || shot === 'B';
    const rise = smooth(seg(t, T.we, T.we + 0.2));
    // (the polish pass: the cat bounds off, its legs driven by the distance it covers: v3-pets GAIT; it used to
    // glide off in its idle pose)
    const goAt = (x: number) => easeIO(seg(x, T.we + CAT_GO[0], T.dog + CAT_GO[1]), 2.2, 1.4);
    const go = goAt(t);
    const catX = lerp(CUSHION_X, CAT_EXIT, go);
    const sunk = (1 - rise) * CAT_H * 0.46;
    const onCushionY = s.cushion.top - 0.004;
    const catY = Math.max(0, onCushionY * (1 - smooth(seg(t, T.we + 0.25, T.we + 0.45))) - sunk);
    s.cat.group.position.set(catX, catY, 0.02);
    s.cat.group.rotation.y = (1 - rise) * 0.5;
    s.cat.pose({ t, clip: 1.2 + t * 0.4, curl: (1 - rise) * 0.35, headDown: (1 - rise) * 0.35, wag: 0.12, gait: { dist: go * (CAT_EXIT - CUSHION_X), amount: smooth(seg(go, 0, 0.08)), kind: 'bound' } });
    s.cat.group.visible = catOn && catX < CAT_EXIT - 0.01;
    s.cushion.group.visible = shot === 'A2' || shot === 'B';

    // B: the wolf prowls on; the spin; the Labrador; the hound rolls on
    const spinMid = T.dog;
    const sp = clamp01((t - (spinMid - SPIN / 2)) / SPIN);
    // (sweep 7: it came on with an expo ease from before the cut, so it was nearly at its mark while the cat was still
    // getting up, and its muzzle went into the cat's rump, 56.0-56.3; now it prowls on from the wings after the cut,
    // WOLF_ENTER, easing to its mark, and stays a body's length behind the bounding cat)
    const wolfX = lerp(WOLF_FROM, WOLF_TO, wolfWalk(seg(t, C.B + WOLF_ENTER, spinMid - SPIN / 2)));
    const spinAng = sp * Math.PI * 3;
    const isWolf = t < spinMid;
    s.wolf.group.position.set(wolfX, 0, 0.0);
    s.wolf.group.rotation.y = isWolf ? spinAng : 0;
    s.wolf.pose({ t, clip: 3.0 + t * 0.6, headDown: 0.32, wag: 0.03, gait: { dist: wolfX - WOLF_FROM, amount: 1 - smooth(seg(t, spinMid - SPIN / 2 - 0.05, spinMid - SPIN / 2)) } });
    s.wolf.group.visible = shot === 'B' && isWolf;
    const dogOnB = shot === 'B' && !isWolf;
    // after the spin the dog trots over and takes the cat's cushion
    const hop = easeInOutCubic(seg(t, T.dog + SPIN / 2 + 0.1, T.wolf + 0.15));
    const hopY = Math.min(1, hop * 1.6) * (s.cushion.top - 0.006) + Math.sin(Math.min(1, hop) * Math.PI) * 0.012 * (hop > 0.3 && hop < 0.95 ? 1 : 0);
    s.lab.group.position.set(lerp(WOLF_TO, CUSHION_X, hop), hop > 0 ? hopY : 0, 0.02 * hop);
    s.lab.group.rotation.y = dogOnB ? -Math.PI * 3 * (1 - sp) + Math.sin(t * 1.3) * 0.05 + 0.15 * smooth(seg(t, T.wolf, T.wolf + 0.4)) : 0;
    // C: the dog walks along the couch seat leaving prints, then sits looking out
    const cOn = shot === 'C';
    const wk = easeInOutCubic(seg(t, s.walk.t0, s.walk.t1));
    if (cOn) {
      s.lab.group.position.set(lerp(s.walk.x0, s.walk.x1, wk), s.couch.seatY, -0.02 + 0.004);
      s.lab.group.rotation.y = lerp(0, 0.5, smooth(seg(t, s.walk.t1, s.walk.t1 + 0.4)));
    }
    // (the polish pass: its legs walk, driven by the distance covered: v3-pets GAIT; the idle clip used to be sped up)
    const labDist = cOn ? wk * Math.abs(s.walk.x1 - s.walk.x0) : hop * Math.abs(CUSHION_X - WOLF_TO);
    const labWalking = cOn ? smooth(seg(wk, 0, 0.04)) * (1 - smooth(seg(wk, 0.96, 1))) : smooth(seg(hop, 0, 0.04)) * (1 - smooth(seg(hop, 0.55, 0.7)));
    s.lab.pose({ t, clip: 4 + t * 0.8, wag: cOn ? 0.55 : 0.5, wagHz: 4, headTurn: cOn ? 0.25 : 0.3, gait: { dist: labDist, amount: labWalking } });
    s.lab.group.visible = dogOnB || cOn;
    s.lab.mud(cOn ? 1 : 0);
    // puff: a painted cloud bursting at the spin
    const pk = clamp01((t - (spinMid - 0.08)) / 0.55);
    s.puff.forEach((spr, i) => {
      const a = (i / s.puff.length) * Math.PI * 2;
      const r = 0.012 + pk * 0.05;
      spr.position.set(WOLF_TO + Math.cos(a) * r, 0.045 + Math.sin(a) * r * 0.6 + pk * 0.02, 0.03 + (i % 2) * 0.01);
      spr.scale.setScalar(0.04 + pk * 0.07);
      (spr.material as THREE.SpriteMaterial).opacity = shot === 'B' ? Math.sin(Math.min(1, pk) * Math.PI) * 0.75 : 0;
      spr.visible = shot === 'B' && pk > 0 && pk < 1;
    });
    // the hound: rolls on in B; sits beside the couch in C
    const roll = easeOutExpo(seg(t, T.built, T.dog2 + 0.1));
    const houndX = shot === 'C' ? COUCH_X + C_HOUND_DX : lerp(HOUND_FROM, HOUND_AT, roll);
    s.hound.group.position.set(houndX, 0, shot === 'C' ? C_HOUND_Z : 0.02);
    s.hound.group.rotation.y = shot === 'C' ? C_HOUND_YAW : Math.PI + 0.25 * roll;
    s.hound.pose(t, (HOUND_FROM - houndX) * (shot === 'C' ? 0 : 1), { wag: 0.3, headTurn: shot === 'C' ? -0.2 : -0.25 });
    s.hound.group.visible = (shot === 'B' && t > T.built - 0.2) || shot === 'C';
    s.sold.update(t, T.breed);
    s.sold.group.visible = shot === 'C';
    // the flown cards (a little nearer the middle in 9:16)
    s.board.group.position.set(P ? BOARD_AT.x * BOARD_X_P : BOARD_AT.x, BOARD_AT.y, BOARD_AT.z);
    s.shop.group.position.set(SHOP_AT.x, SHOP_AT.y, SHOP_AT.z);
    s.board.update(t, shot === 'B' ? easeInOutCubic(seg(t, T.not - 0.15, T.wolf + 0.1)) : 0);
    s.shop.update(t, shot === 'C' ? easeInOutCubic(seg(t, C.C + 0.05, C.C + 0.5)) : 0);
    s.couch.group.visible = cOn;
    s.prints.update(t);
    // D: the podium
    const dOn = shot === 'D';
    s.podium.group.visible = s.man.root.visible = s.manCard.visible = dOn;
    s.podium.update(t, [smooth(seg(t, T.best - 0.05, T.best + 0.25)), smooth(seg(t, T.anything - 0.1, T.anything + 0.2)), smooth(seg(t, T.anything + 0.15, T.anything + 0.45))], 1 + 0.6 * smooth(seg(t, T.starsized, T.mind)));
    // QA (render/qa-contact.ts, ?qacontact=1 only): the ticket and its string never pass through his figure, his foot
    // block or the boards; the string's top is in his hand (it may touch the figure's card there)
    if (dOn) contactCheck('v3 D ticket', t, () => ticketSpheres(s), () => manBoxes(s), { allow: [{ box: 'figure', parts: ['string.top'], depth: 0.002 }] });

    // ---- light
    office.set({ t, lamp: 1, door: 1, dust: inTheatre ? 0 : 1, jolt: sl.jolt, flap: exitFlap(t, tShoot), show: { tray: false } }, sub);

    // ---- camera
    // (the camera pass: one eased dip on the stamp's slam, kick.ts; the letter's landing no longer kicks)
    const shk = kickDip(kickEnv(sl.after), SLAM_DIP);
    if (shot === 'A') {
      s.letter.cameraA(cin, t, office, f, tShoot, C.A2, P ? (A_CAM.p as [THREE.Vector3, THREE.Vector3]) : (A_CAM.l as [THREE.Vector3, THREE.Vector3]), P ? A_FOV.p : A_FOV.l, shk, sub.frameT, A_TUBE_SHOT);
    } else if (shot === 'A2') {
      // the curtain's roller rises across a close two-shot of the cushion: the cat, curled, on "cats"
      const u = easeInOutCubic(seg(t, C.A2, C.B + 0.4));
      const aim = th.stageWorld({ x: CUSHION_X + 0.01, y: P ? -0.02 : 0.015, z: 0.02 }); // the cat sits high in frame, clear of the chorus's big caps
      const cam = th.stageWorld({ x: lerp(CUSHION_X - 0.02, CUSHION_X + 0.0, u), y: 0.12, z: P ? lerp(0.75, 0.7, u) : lerp(0.46, 0.42, u) }).add(shk);
      cin.shot(cam, aim, { fov: P ? 40 : 30, focus: cam.distanceTo(aim), aperture: 0.0016 });
    } else if (shot === 'B') {
      const u = easeInOutCubic(seg(t, C.B, C.C));
      const aim = th.stageWorld({ x: lerp(-0.06, 0.02, smooth(seg(t, T.built, T.dog2 + 0.3))), y: (P ? PORTRAIT_LIFT : 0) + 0.065, z: 0.0 });
      const cam = th.stageWorld({ x: lerp(-0.08, 0.03, u), y: 0.13, z: P ? lerp(0.95, 0.85, u) : lerp(0.6, 0.52, u) }).add(shk);
      cin.shot(cam, aim, { fov: P ? 40 : 30, focus: cam.distanceTo(aim), aperture: 0.0016 });
    } else if (shot === 'C') {
      // a little above the couch so the muddy seat reads; the shop card and the hound's placard in frame.
      // 9:16 can't hold all three large: it starts close on the muddy couch and pans to the hound on "buy"
      const u = easeInOutCubic(seg(t, C.C, C.D));
      const pan = smooth(seg(t, T.buy - 0.35, T.better2));
      const ax = P ? lerp(C_PAN_P[0], C_PAN_P[1], pan) : lerp(0.0, 0.02, u);
      const aim = th.stageWorld({ x: ax, y: (P ? PORTRAIT_LIFT * 0.6 : 0) + 0.045, z: 0.0 });
      const cam = th.stageWorld({ x: ax + (P ? 0.0 : 0.01 + 0.02 * u), y: lerp(0.25, 0.22, u), z: P ? lerp(0.74, 0.7, u) : lerp(0.6, 0.53, u) }).add(shk);
      cin.shot(cam, aim, { fov: P ? 40 : 30, focus: cam.distanceTo(aim), aperture: 0.0016 });
    } else if (shot === 'D') {
      const u = easeInOutCubic(seg(t, C.D, C.E));
      const aim = th.stageWorld({ x: lerp(-0.03, 0.0, u), y: (P ? D_LIFT_P : 0) + 0.085, z: 0.0 });
      const cam = th.stageWorld({ x: lerp(-0.08, 0.0, u), y: lerp(0.08, 0.11, u), z: P ? lerp(1.0, 0.92, u) : lerp(0.7, 0.62, u) }).add(shk);
      cin.shot(cam, aim, { fov: P ? 40 : 30, focus: cam.distanceTo(aim), aperture: 0.0016 });
    } else {
      s.letter.cameraG(cin, P ? E_DIST.p : E_DIST.l, E_ELEV, 0.05, P ? E_FOV.p : E_FOV.l, P ? E_RAISE.p : E_RAISE.l, shk);
    }
    void hit;
    void orbit;
  },

  hud(ctx) {
    drawSlate(ctx.cin, 1);
  },

  lyrics(ctx, t): LyricLook {
    // one placement for the whole verse (low, on the scrim): a line never jumps or changes size between shots
    // (round 8, 9:16: but C's line, "The end of muddy paws upon the couch, / we'd buy the better breed!", which is sung
    // inside shot C from its first word to its last, sits one row higher there: C_LYRIC_P)
    const s = st.get(ctx);
    const inC = C_LYRIC_ON && s && t >= s.cuts.C && t < s.cuts.D;
    return { ...VOICES, place: ctx.cin.portrait ? (inC ? C_LYRIC_P : 0.84) : 'low' };
  },

};
export default section;

function hash1(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
