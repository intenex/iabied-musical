import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { A_INTRO } from '../copy.ts';
import { Stadium, VIEWS, PYLONS, SECTIONS, SEATS, BOWL, AISLES, bankOn, sectionAt, seatIndex, seatFrame, bowlPoint, pathPoint, treadD, treadY, type BankState } from '../../../heroes/sd-stadium.ts';
import { CardSection, INK, DOWN, CLEAR, CARD_GRADE, cardsEye, type Region, type Picture, type Layer } from '../../../heroes/sd-cards.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { SDL_U, WIDE_LOOK } from '../../../heroes/sd-stadium-light.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { introTimes, type IntroTimes } from './a-time.ts';
import { eye, aislePos, framed, farSpan, aimUnder } from './a-cams.ts';
import { boardArc } from './b-cam.ts';
import { layoutOf, race, BANNER_BOLD, bannerText, bannerInkP, type Layout } from './a-pics.ts';
import { chantPic, laidOut, layoutOf as bandLayoutOf, seatInks } from './b-pics.ts';
import { bandSeatWords } from './a-font.ts';

/**
 * INTRO (0 → ≈20.26; builder A). THE NARRATOR, spoken, over the stomp and the crowd's hum; then THE CROWD's first two
 * chants. The bowl wakes, the far stand draws the race, the scoreboard names it, and the stadium answers.
 *   S1  0 → "The" (3.58)         THE BOWL WAKES: night; (a) at the SW pylon's foot, a slow crane up looking up its
 *                                caged ladder at the lamp head as it clanks on; on the second stomp (b) a cut to over
 *                                the SW rim, the camera rising over the parapet as the bowl comes up into frame; the
 *                                floodlights clank on pylon by pylon on the stomps (SW, NW, NE, SE; each head's four
 *                                banks a beat apart), haze blooming in each beam
 *   S2  "The" → "than" (6.94)   THE RACE (the money shot: a long lens from the opposite stand at the far, east
 *                                stand): the cards flip in as lanes of unmarked racers charging at the finish, a
 *                                stride per beat; on "AI" their visors flip chip blue; on "smarter" the finish banner
 *                                flips up in the balcony band (A_INTRO.finish)
 *   S3  "than" → ROAR (10.57)   THE FIXTURE (C's scoreboard, three-quarter, S3): TONIGHT · THE RACE TO BUILD AN AI SMARTER
 *                                THAN EVERY HUMAN ALIVE landing word by word as it's spoken, VS · EVERYONE ALIVE on
 *                                "alive?"; held ≥ 2.5 s while the crowd's roar swells
 *   S4  ROAR → "down!" + S4_HOLD   the far stand again, lower: the race, then on "Shut" the cards flip red from the
 *                                centre out, SHUT IT DOWN! by "down!"
 *   S5  → "Shut"(2) − S6_LEAD    INSIDE THE STAND: a low lens on the far stand's front walkway, up a wall of red and
 *                                white cards in hands and sleeves (the near fans), a latecomer still lifting his
 *   S6  → v1 (≈20.26)            THE WHOLE BOWL ANSWERS (the widest shot): high over the near stand looking across;
 *                                on "Shut" the near stand flips red round from the far side, SHUT IT DOWN! reading
 *                                across the field; in the silence the cards come down, a few late
 * Words: A_INTRO (copy.ts). Times: a-time.ts › introTimes. Pictures: a-pics.ts (race) and B's card section.
 */

/** S2 (the race, 16:9): where the stand's top sits in the frame (a-cams FRAME.top is 0.5): the spoken line's slip is
 *  two rows tall and its foot covered the top of the finish banner's plate (round 4) */
const S2_TOP = 0.44;
// ---------------------------------------------------------------- tweakables
/** the pylons in the order they clank on (SW beside the rising camera, then NW, NE, SE), and the gap between a
 *  head's four banks (s) */
const PYLON_ORDER = [2, 3, 0, 1];
const BANK_GAP = 0.075;
/**
 * S1 is two shots, cut on the second stomp (NW's lamps clank on), each one slow eased move (the polish pass: the old
 * single rise swung 180° round while pitched up at the lamp, a whip, then held a second on blank facade):
 *   a) at the SW pylon's foot, in the gap by the facade: a slow crane up, looking up the caged ladder at the lamp
 *      head as it clanks on (`a`: from, to, the look from, to)
 *   b) over the SW rim: the camera rises over the parapet and the bowl comes up into frame as NW, NE and SE clank on
 *      (`b`); the look holds on the far side of the bowl
 */
const RISE = {
  a: { from: new THREE.Vector3(-77.5, 2.2, 153.5), to: new THREE.Vector3(-78.0, 6.2, 152.1), look0: new THREE.Vector3(-94, 30, 143), look1: new THREE.Vector3(-94, 50, 143) },
  b: { from: new THREE.Vector3(-80.3, 47.0, 145.4), to: new THREE.Vector3(-81, 56, 142), look0: new THREE.Vector3(50, 3, -22), look1: new THREE.Vector3(50, 6, -22) },
  fov: 52,
  pfov: 68,
};
/** S1's exposure lift in the dark before the first bank (the bowl reads by the city's glow) */
const DARK_EXPOSURE = 2.2;
/** S2 and S4: the money shot frames the whole picture (a-cams › framed, FRAME) from the opposite stand's camera
 *  platform (S4 from lower down: band 0's v and the camera's lift), pushing in to the exact fit */
/**
 * S3: THE FIXTURE three-quarter from the field's north-east, the home angle of every board shot in the film (b-cam
 * `boardArc`): where on the face the camera aims (board metres, y up from the face's foot), the lens, and the arc per
 * aspect (yaw degrees off square-on, the swing toward it, distance and push in m, how far below the aim), one slow
 * dolly in from "than" to the roar. The clock over it, the north stand under its foot (the spoken line sits there).
 * Sweep 7's ninth pass: square-on with a lens push it read as a flat insert pasted over the stand
 */
const S3 = {
  land: { y: 6.5, fov: 32, arc: { yaw: 20, swing: 3, dist: 54, push: 3, below: 4.5 } },
  port: { y: 6.6, fov: 32, arc: { yaw: 18, swing: 2, dist: 104, push: 3, below: 8 } },
};
/** S4: the far stand from lower down (band 0 of the west stand), slow push */
const S4 = { fromV: 0.18, lift: 1.9 };
/** S4 holds this long after "down!" before the cut inside the stand */
const S4_HOLD = 0.62;
/** S5: the cards up close: u along the far stand (and its drift), the lens over the apron (depth `out`, height
 *  eyeY: every fan ≥ 3 m away, B's near fans' range), the look up the rake (u ahead, v-row), focus row, lens */
const S5 = { u: 0.232, drift: 0.004, out: -1.5, eyeY: 2.45, lookU: 0.012, lookRow: 10, focusRow: 2, fov: 33, pfov: 41, aperture: 0.03 };
/** S5's own key (sweep 10, round 2). The film's key now comes from the scoreboard end (LIGHT_SHAPE.share), and this
 *  close sits toward the fill end of its stand, so its cards lost their lit side (the brightest quadrant fell from 135
 *  to 115 of 255). For this shot only, one pylon is trained on these rows: its light x `gain` (1 = the film's light).
 *  pylon: 0 NE, 1 SE, 2 SW, 3 NW */
const S5_KEY = { pylon: 2, gain: WIDE_LOOK ? 1.4 : 1 };
/** S5's sub-frames (the near cards are far out of focus: more samples so their blur is smooth, not stepped) */
const S5_SAMPLES = 14;
/** S5's lens, round 3 (the critic's first defect: "every card's right edge carries three or four thin ghost lines ...
 *  everything is soft"). The lens is a handful of views across the aperture, and a card's bright edge far out of focus
 *  showed as that many copies, a comb. Now each view is blurred by the gap between them (`fill`: the renderer's
 *  `grade.dofFill`, 0 = off, 1 = the gaps exactly filled), with more views (`samples`) and a smaller aperture
 *  (`aperture`, 0.03 before) so the holders in the second and third rows are sharper. `&sdclose=0` on the page's
 *  address shows the old lens (S5.aperture, S5_SAMPLES, no fill) */
const S5_LENS = { fill: 1.5, samples: 40, aperture: 0.02 };
const S5_LENS_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdclose') === '0');
/** S6 starts this long before the second "Shut" (the cut out of the stand) */
const S6_LEAD = 0.42;
/** S6: high over the near (west) stand looking east across the bowl; the crane down (height, tilt, distance) */
const S6 = { h0: 104, h1: 86, back0: 168, back1: 150, pback0: 112, pback1: 100, look: new THREE.Vector3(44, 8, 0), fov: 46, pfov: 64, top: 0.52, ptop: 0.4 };
/** the cards come down this long into the silence (ripple from the centre of the far stand) */
const DOWN_DUR = 1.25;

// ---------------------------------------------------------------- state
let st: Stadium;
let cards: CardSection;
let board: Scoreboard;
let T: IntroTimes;

/** the stunt program per aspect (9:16's pictures are re-flowed into the narrower slice it sees): built on first use */
interface Stunt {
  FAR: Region;
  span: [number, number];
  lay: Layout;
  race: Map<string, Picture>;
  chant: Picture;
  layers: Layer[];
}
const stunts = new Map<boolean, Stunt>();
function stunt(portrait: boolean): Stunt {
  let S = stunts.get(portrait);
  if (S) return S;
  const span = farSpan(portrait);
  const FAR: Region = { u0: span[0], u1: span[1], from: eye(portrait, 0.25), name: `intro-far-${portrait ? 'p' : 'l'}` };
  const lay = layoutOf(cards, FAR);
  // the chant as every chorus has it, a word a band round the aisles (sweep 8: two thin lines, an aisle through the S and T of SHUT)
  // round 8: its last word letter by letter round the aisles (16:9) or on the seats in two-card strokes (9:16):
  // b-pics › CHANT_LETTERS
  const bandLay = bandLayoutOf(cards.regionMap(FAR), portrait);
  const chant = chantPic(laidOut(cards.picture(FAR), bandLay), portrait ? { seat: true } : { letters: bandLay });
  const chantInks = seatInks(cards, FAR, chant);
  const raceCache = new Map<string, Picture>();
  const racePicture = (t: number): Picture => {
    let k = 0;
    for (const b of T.raceBeats) if (t >= b) k++;
    const visors = t >= T.ai;
    const banner = t >= T.smarter;
    const key = `${k}|${visors}|${banner}`;
    let p = raceCache.get(key);
    if (!p) raceCache.set(key, (p = cards.picture(FAR, (pp) => race(pp, lay, { k, visors, banner, bannerText: bannerText(A_INTRO.finish, A_INTRO.finishShort, portrait) }))));
    return p;
  };
  const inFar = (i: number) => SEATS.u[i] >= span[0] && SEATS.u[i] <= span[1];
  const layers: Layer[] = [
    // S2: the race flips in from the left, then advances a frame per beat
    { t0: T.the, region: FAR, picture: racePicture, flip: { kind: 'wipe', dir: 'right', dur: 0.55 }, clean: true },
    // 9:16: the finish banner's word lettered in seat space on the balcony, with the banner on "smarter"
    ...(portrait ? [{ t0: T.smarter, region: FAR, fn: bandSeatWords(cards.regionMap(FAR).idx, 2, A_INTRO.finishShort, bannerInkP(A_INTRO.finishShort), SEATS, 3), flip: { kind: 'ripple' as const, at: [0.5, 0.5] as [number, number], dur: 0.2 }, clean: true }] : []),
    // S4: "Shut": red from the centre out, SHUT IT / DOWN! by "down!"
    { t0: T.shut1, region: FAR, ...(chantInks ? { fn: (i: number) => chantInks[i] } : { picture: chant }), flip: { kind: 'ripple', at: [0.5, 0.5], dur: T.down1 - T.shut1 }, clean: true },
    // S6: the rest of the bowl answers, round from the far side both ways
    { t0: T.shut2, fn: (i) => (inFar(i) ? CLEAR : INK.red), flip: { kind: 'round', from: 0.25, dur: T.down2 - T.shut2 + 0.15, both: true } },
    // the silence: the cards come down, a few late
    { t0: T.hush, ink: DOWN, flip: { kind: 'ripple', at: [0.5, 0.5], dur: DOWN_DUR } },
  ];
  S = { FAR, span, lay, race: raceCache, chant, layers };
  stunts.set(portrait, S);
  return S;
}

/** the floodlight banks: off until their pylon's stomp, then each head's four banks a beat apart */
function banks(t: number) {
  return (p: number, b: number): BankState => {
    const order = PYLON_ORDER.indexOf(p);
    return bankOn(t, T.stomps[order] + b * BANK_GAP, 0.85);
  };
}

/** which shot is on screen at frame time ft */
function shotAt(ft: number) {
  if (ft < T.the) return 1;
  if (ft < T.than) return 2;
  if (ft < T.roar) return 3;
  if (ft < T.down1 + S4_HOLD) return 4;
  if (ft < T.shut2 - S6_LEAD) return 5;
  return 6;
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = introTimes(ctx);
    st = await Stadium.get(ctx.cin);
    cards = CardSection.shared(ctx.cin);
    // the scoreboard's fixture, word by word as it's spoken
    board = new Scoreboard({ id: 'shut/intro', env: ctx.cin.envMap });
    await board.ready();
    ctx.group.add(board.group);
    board.drop('head', A_INTRO.fixture.head, T.the + 0.1);
    board.drop('line1', A_INTRO.fixture.race, T.alive - 0.12, { stagger: 0.41 });
    board.drop('line2', A_INTRO.fixture.versus, T.alive + 0.3, { stagger: 0.16 });
    stunt(ctx.cin.portrait);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const portrait = cin.portrait;
    st.attach(ctx.group);
    cards.attach(ctx.group);
    const shot = shotAt(ft);
    let exposure = 1.0;
    let bloom = 0.3;
    let aperture = 0;
    let focus: number | undefined;

    if (shot === 1) {
      // S1: (a) up the ladder at the lamp head; on the second stomp (b) over the rim into the bowl. Each shot one
      // min-jerk move from rest to rest; the cut is chosen on the frame time
      const b = ft >= T.stomps[1];
      const R = b ? RISE.b : RISE.a;
      const k = minJerk(b ? seg(t, T.stomps[1], T.the + 0.1) : seg(t, 0, T.stomps[1]));
      const pos = R.from.clone().lerp(R.to, k);
      const look = R.look0.clone().lerp(R.look1, k);
      cin.shot(pos, look, { fov: portrait ? RISE.pfov : RISE.fov, aperture: 0.02, focus: pos.distanceTo(look) });
      // dark until the first bank: the eye opens a little on the city's glow
      exposure = lerp(DARK_EXPOSURE, 1.0, smooth(seg(t, T.stomps[0], T.stomps[0] + 0.6)));
      bloom = 0.16;
    } else if (shot === 2) {
      const k = easeInOutCubic(seg(t, T.the, T.than));
      const pos = portrait ? aislePos(0.25) : VIEWS.opposite({ u: 0.25 }).pos;
      const v = framed(pos, farSpan(portrait), cin.aspect, { push: k, aperture: portrait ? 0.05 : 0, top: portrait || !BANNER_BOLD.on ? undefined : S2_TOP });
      cin.shot(v.pos, v.target, { fov: v.fov, aperture: v.aperture, focus: v.focus });
    } else if (shot === 3) {
      const k = easeInOutCubic(seg(t, T.than, T.roar));
      const B = portrait ? S3.port : S3.land;
      const a = boardArc(board, { x: 0, y: B.y }, B.arc, k);
      cin.shot(a.pos, a.target, { fov: B.fov, aperture: 0, focus: a.dist });
      exposure = 0.9;
    } else if (shot === 4) {
      const k = easeInOutCubic(seg(t, T.roar, T.down1 + S4_HOLD));
      const from = portrait ? aislePos(0.25) : VIEWS.opposite({ u: 0.25, from: { v: S4.fromV, lift: S4.lift } }).pos;
      const v = framed(from, farSpan(portrait), cin.aspect, { push: k, aperture: portrait ? 0.05 : 0 });
      // (no handheld shake on "down!": the camera holds its push; the cards carry the hit)
      cin.shot(v.pos, v.target, { fov: v.fov, aperture: v.aperture, focus: v.focus });
    } else if (shot === 5) {
      // S5: in front of the far stand's front rows, over the apron, behind the front wall's rail: the red cards held
      // up in hands, each at its own tilt, the rows climbing the rake behind; a slow dolly along the wall
      const k = smooth(seg(t, T.down1 + S4_HOLD, T.shut2 - S6_LEAD));
      const u = S5.u + S5.drift * k;
      const p0 = pathPoint(u, S5.out);
      const pos = new THREE.Vector3(p0.x, S5.eyeY, p0.z);
      const look = bowlPoint(u + S5.lookU, S5.lookRow / 84, 0.8);
      const focus = pos.distanceTo(bowlPoint(u, S5.focusRow / 84, 0.8));
      cin.shot(pos, look, { fov: portrait ? S5.pfov : S5.fov, aperture: S5_LENS_ON ? S5_LENS.aperture : S5.aperture, focus });
      exposure = 1.0;
    } else {
      // S6: the whole bowl from high over the near stand; a slow crane down
      const k = easeInOutCubic(seg(t, T.shut2 - S6_LEAD, T.end + 0.2));
      const h = lerp(S6.h0, S6.h1, k);
      // (9:16 stands in over the near stand's rim, so the tall frame's foot is the upper tier, not the facade)
      const back = portrait ? lerp(S6.pback0, S6.pback1, k) : lerp(S6.back0, S6.back1, k);
      const pos = new THREE.Vector3(-back, h, lerp(14, 4, k));
      const fov = portrait ? S6.pfov : S6.fov;
      // pitched so the far stand's rim sits under the lyric's band
      const tgt = aimUnder(pos, S6.look, bowlPoint(0.25, 1, 2.5), fov, portrait ? S6.ptop : S6.top);
      cin.shot(pos, tgt, { fov, aperture: 0 });
    }
    void aperture;
    void focus;

    st.pose(cin, t, { banks: banks(t), near: shot === 5 ? 0.05 : 0.2 });
    // S5's own key: after the pose, which sets every pylon's light afresh each sub-frame
    if (shot === 5) SDL_U.sdlC.value[S5_KEY.pylon].multiplyScalar(S5_KEY.gain);
    // S5's lens: the out-of-focus copies of each card's edge melt into one soft disc (the grade is reset every frame)
    if (shot === 5 && S5_LENS_ON) cin.grade.dofFill = S5_LENS.fill;

    cards.update(cin, sub, { base: DOWN, layers: stunt(portrait).layers });

    board.update(t, { floods: shot === 1 ? smooth(seg(t, T.stomps[2], T.stomps[2] + 0.5)) : 1, windows: [0, 0] });

    if (shot !== 1 && shot !== 3) Object.assign(cin.grade, CARD_GRADE);
    cin.grade.exposure = shot === 1 || shot === 3 ? exposure : cin.grade.exposure;
    cin.grade.bloom = shot === 1 || shot === 3 ? bloom : cin.grade.bloom;
    cin.grade.vignette = 0.42;
    cin.grade.grain = 0.05;

  },

  samples: (_ctx: SectionCtx, t: number) => (shotAt(t) === 5 ? (S5_LENS_ON ? S5_LENS.samples : S5_SAMPLES) : 8),

  lyrics(ctx: SectionCtx, t: number) {
    const s = shotAt(t);
    if (s === 3) return { ...RALLY, place: ctx.cin.portrait ? 0.86 : 0.9 };
    return { ...RALLY, place: 'high' };
  },
};

void seatIndex;
void seatFrame;
void PYLONS;
void easeOutExpo;
void clamp01;

export default section;
