import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, E_OUTRO, C_SEATCARD } from '../copy.ts';
import { SD } from '../palette.ts';
import { seg, smooth, hash } from '../../../kit/anim.ts';
import { seatIndex, seatFrame, bankOff, type BankState } from '../../../heroes/sd-stadium.ts';
import { INK, type CardFrame, type Layer } from '../../../heroes/sd-cards.ts';
import { SeatCard, SLIP } from '../../../heroes/sd-seatcard.ts';
import { SdPerson, SdCrowd, trackPoint } from '../../../heroes/sd-people.ts';

type Role = ConstructorParameters<typeof SdPerson>[0];
import { eTimes, type ETimes } from './e-time.ts';
import { outroShot, outroShotStart, type OutroShot } from './e-shots.ts';
import { EWorld } from './e-world.ts';
import { CARD_HEX } from './e-inks.ts';

/**
 * OUTRO · 182.07–195.97 · AFTER THE RALLY; THE LIGHTS GO OFF (builder E). Storyboard: docs/storyboard-18.md › OUTRO.
 * Brief: docs/book/18-shut-it-down.md (Ch. 14: write to your representatives; vote, above all in the primaries;
 * march, large and lawful; talk about it; the footnote against violence). The narrator SPEAKS over a stomp-clap a
 * bar; the music stops under "Talk about it."; a great hit; the crowd's quiet "Shut it down." Shots (e-shots.ts):
 *   F1 card      182.07 → "lawfully" 186.64   in your seat (SEC 37 · ROW 12 · SEAT 9): your hands hold the card low in
 *                                             your lap, the instruction slip turned over on its tape hinge (TURN):
 *                                             AFTER THE RALLY; each ask underlined in pencil as it's said
 *   F2 track     → "Talk" 189.46              the marchers leaving round the track, loose, cards carried; on
 *                                             "loudly" they lift them overhead
 *   F3 talk      → 190.62                     back in your seat: the slip's last line underlined on "Talk"; the
 *                                             focus racks past it to the row in front turning to each other, talking
 *   F4 fulltime  → 195.97                     the scoreboard over the north stand: in the silence the operator slides
 *                                             in the end card (SHARED.endCard) beside UNWATCHED 0; the great hit
 *                                             (191.96) every card comes up at once; on "Shut" / "it" / "down." the
 *                                             floodlights go off pylon by pylon, bank by bank; the board under its
 *                                             own work lamps is the last light, held (the end card ≥ 4.5 s)
 * Words: copy.ts › SHARED.asks (C_SEATCARD prints them), SHARED.endCard, E_OUTRO. Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** your seat (the same seat as pre-chorus 1's YOU: C_SEATCARD) */
const YOU = { sec: C_SEATCARD.sec, row: C_SEATCARD.row, seat: C_SEATCARD.seat };
/** F1: how far above the slip's centre the camera aims (m, world up; 16:9 shows the stencil and the bowl over the
 *  slip, 9:16 centres the slip: its asks in the middle third), the vertical fov, aperture, and the slow push */
export const CARD_CAM = { lookUp: [0.08, 0.0], fov: [30, 62], aperture: 0.005, push: 0.06 };
/** the turned slip's centre on the card (card metres: flipped up on its tape hinge, C's SLIP), where E's cameras aim */
const SLIP_Y = SLIP.hingeY + SLIP.h / 2;
/** 9:16 only: the eye leans back (m, away from the field) and up, so the whole 40 cm card fits the frame's width */
export const PORTRAIT_EYE = { back: 0.07, up: 0.03 };
/** the rows round you: how high they hold their cards while they sit (an SdPerson hold height: 0 lap, 0.5 chest, 1
 *  face): resting just on the lap. Sweep 7: at 0.05 the one in the groom's body (the row in front, left of your card)
 *  had it 4 cm down into his thighs through F1 */
const FRONT_CARD = 0.15;
/** F3: the card raised from the lap toward the chest (lap 1 → this), so the slip and the row in front share the frame */
export const TALK_POSE = { lap: 0.25, look: 0.68, aperture: 0.0045, lookP: 0.9, fovP: 62 };
/** sub-frames per frame in your seat (F1, F3): the far stand is deep out of focus there, and 8 lens samples break
 *  its lines into separate copies; these shots are cheap, so they take more */
export const SEAT_SAMPLES = 16;
/** your lap under the card (seat metres: +z to the field, +y up, x across): thighs from the hip to the knee and
 *  shins down from the knee, in dark denim; the 9:16 reading shots look down past the card onto them */
export const LAP = {
  hipX: 0.1, hip: [0.08, -0.06] as [number, number], knee: [0.095, 0.4] as [number, number], thighR: 0.07,
  foot: [-0.33, 0.47] as [number, number], shinR: 0.05, denim: '#1E2839',
};
/**
 * the slip: `turned` = already turned over on its tape hinge when the shot opens, so AFTER THE RALLY reads from the
 * cut's first frame; false = it turns over from the section's start (+ lead s) over dur s. (The 0.38 s turn right
 * after the hard cut read as a glitch: two frames of blur and a black band, review-b 182.22-182.38, round 3)
 */
export const TURN = { turned: true, lead: 0.02, dur: 0.38 };
/** each ask's pencil line runs over its spoken line (the line's first word → its last word's end), with a lead (s) */
export const UNDERLINE = { lead: -0.05 };
/** the people in the row in front who turn to each other on "Talk" (seat, role, variant, which way they turn) */
export const NEIGHBOURS: { row: number; seat: number; role: Role; v: number; turn: number }[] = [
  // Sweep 8: the row right in front stands empty (the rally's over): at 60 cm the backs read as huge clay lumps over your
  // card; the people left talking sit two and three rows down, and the bowl shows soft beyond them. (col 1 is a fan's
  // right-hand end; turn + = toward their left)
  { row: 9, seat: 6, role: 'farmer', v: 0, turn: 0.7 },
  { row: 9, seat: 7, role: 'fan', v: 3, turn: -0.75 },
  { row: 9, seat: 11, role: 'student', v: 0, turn: 0.35 },
  { row: 9, seat: 12, role: 'grandma', v: 0, turn: -0.6 },
  { row: 8, seat: 8, role: 'fan', v: 11, turn: -0.4 },
  { row: 8, seat: 9, role: 'builder', v: 0, turn: 0.8 },
  { row: 8, seat: 10, role: 'fan', v: 7, turn: -0.8 },
  { row: 7, seat: 5, role: 'nurse', v: 0, turn: 0.3 },
  { row: 7, seat: 6, role: 'teacher', v: 0, turn: -0.5 },
];
/** the row in front and yours: nobody in these seats (row, from seat, to seat) */
const CLEARED = [
  { row: 12, seats: [6, 12] },
  { row: 11, seats: [4, 14] },
  { row: 10, seats: [5, 13] },
  { row: 9, seats: [8, 10] },
];
/**
 * F1 / F3: a work lamp's light on your card, warm, from up and to your left, so the paper is the brightest thing in the
 * frame and falls off toward its corners (it read flat grey under the far floods): world offset from the card (m:
 * +y up, along the seat's left and back), power (cd), cone (rad), penumbra, range
 */
const CARD_KEY = { left: 0.5, up: 1.1, back: 0.35, power: 1.25, angle: 0.3, penumbra: 0.85, color: '#FFE7C4' };
/** the march round the track: marchers, how fast they walk (m/s), lanes used */
export const MARCH = { n: 1600, speed: 1.35, lanes: 8, spacing: 1.05, apexAt: 1.4, apexS: 2 * 42.195 + (Math.PI * (36.5 + 4 * 1.22)) / 2 };
/** the banks going off on the quiet "Shut it down.": which pylons on each word (0 NE · 1 SE · 2 SW · 3 NW), the
 *  gap between one pylon's banks (s) and the lamps' fade (s) */
export const LIGHTS_OFF = { groups: [[1, 2], [3], [0]] as number[][], bankGap: 0.06, fade: 0.32 };
/** F2's light (sweep 7: the plainest crowd wide, lit evenly from all round): the two south pylons (1 SE, 2 SW: behind
 *  and beside the lens) down to `level`, so the north pylons over the bend backlight the river of marchers and lay
 *  their shadows toward the lens; `exposure` makes up the lost fill. Back to all four on the cut */
export const TRACK_LIGHT = { dim: [1, 2], level: 0.25, exposure: 1.25 };
/** the great hit: every card up, and how fast (s) */
export const HIT = { dur: 0.14 };
/** the grade: the quiet outro, and in the dark */
export const GRADE = {
  quiet: { exposure: 1.0, bloom: 0.42, halation: 0.28, saturation: 1.0, contrast: 1.06, vignette: 0.48 },
  dark: { exposure: 1.02, bloom: 0.5, halation: 0.32, saturation: 1.0, contrast: 1.1, vignette: 0.55 },
  seat: { exposure: 1.0, bloom: 0.12, halation: 0.08, saturation: 1.05, contrast: 1.12, vignette: 0.5 },
};
/** F4: the scoreboard framing (board metres: y the aim, how far out, how far below the aim the camera stands, the
 *  push over the shot, the vertical fov): the face and its NEXT FIXTURE panel fill about two thirds of the height */
export const FULL_CAM = {
  land: { y: 4.8, dist: 76, below: 10, push: 3, fov: 22 },
  port: { y: 7.6, dist: 96, below: 14, push: 4, fov: 34 },
};
/** the end card's boards land this long after the music stops (s; the downbeat after "Talk about it."): FULL TIME on
 *  the head board, line 1, line 2, the title and sub on the caption row, NEXT FIXTURE; legible from the last one to
 *  the film's last frame (≥ 4.5 s) */
export const END_CARD_AT = [0.62, 0.8, 0.98, 1.16, 1.3];

let T: ETimes;
let W: EWorld;
let SC: SeatCard;
let PEOPLE: { p: SdPerson; n: (typeof NEIGHBOURS)[number] }[] = [];
let MARCHERS: SdCrowd;
let LAP_GROUP: THREE.Group;
let KEY: THREE.SpotLight;

/** your legs in the seat (seat frame), under the card in your lap */
function buildLap(env?: THREE.Texture) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: LAP.denim, roughness: 0.92 });
  if (env) {
    mat.envMap = env;
    mat.envMapIntensity = 0.03;
  }
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(m);
  };
  for (const sx of [-1, 1]) {
    const hip = new THREE.Vector3(sx * LAP.hipX, LAP.hip[0], LAP.hip[1]);
    const knee = new THREE.Vector3(sx * (LAP.hipX + 0.01), LAP.knee[0], LAP.knee[1]);
    const foot = new THREE.Vector3(sx * (LAP.hipX + 0.02), LAP.foot[0], LAP.foot[1]);
    limb(hip, knee, LAP.thighR);
    limb(knee, foot, LAP.shinR);
  }
  return g;
}

type Cam = { p: THREE.Vector3; tg: THREE.Vector3; fov: number; ap: number; focus: number; near: number };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** your eye in the seat (9:16: leaned back a touch, PORTRAIT_EYE) */
function seatEye(P: boolean) {
  const eye = SC.eye();
  if (!P) return eye;
  const f = seatFrame(seatIndex(YOU.sec, YOU.row, YOU.seat));
  return eye.addScaledVector(f.facing, -PORTRAIT_EYE.back).add(V(0, PORTRAIT_EYE.up, 0));
}

function camera(id: OutroShot, t: number, P: boolean): Cam {
  const t0 = outroShotStart(T, id);
  switch (id) {
    case 'card': {
      // your eye, looking down into your lap at the slip, the bowl beyond it out of focus at the top of the frame;
      // a slow breath of a push. 9:16: the eye leans back a touch and the lens widens so the whole card fits the
      // width with a margin, the slip's asks in the middle third
      const eye = seatEye(P);
      const slip = SC.cardPoint(0, SLIP_Y, 0);
      const e = smooth(seg(t, t0, T.march));
      const p = eye.clone().lerp(slip, CARD_CAM.push * e);
      const tg = slip.clone().add(V(0, CARD_CAM.lookUp[P ? 1 : 0], 0));
      return { p, tg, fov: P ? CARD_CAM.fov[1] : CARD_CAM.fov[0], ap: CARD_CAM.aperture, focus: p.distanceTo(slip), near: 0.03 };
    }
    case 'track': {
      // from high in the west stand over the north bend: the river of marchers curves round the track under the
      // scoreboard, cards carried; on "loudly" the river turns red as the cards go up. A slow drift along.
      const e = smooth(seg(t, t0, T.talk));
      const p = V(-98 + 6 * e, 33, -18 - 6 * e);
      const tg = V(-6, 2, -76 - 4 * e);
      return { p, tg, fov: P ? 40 : 26, ap: 0.004, focus: p.distanceTo(tg), near: 0.5 };
    }
    case 'talk': {
      // your eye again: the slip sharp in the lower half (its last line underlined on "Talk"); beyond it, soft, the
      // rows in front turning to each other and talking (their faces never sharp). The aim stays put (a moving aim
      // smears the pitch's lines under the shutter)
      const eye = seatEye(P);
      const c = SC.cardPoint(0, SLIP_Y, 0);
      const f = seatFrame(seatIndex(YOU.sec, YOU.row - 1, YOU.seat));
      const tg = f.eye.clone().addScaledVector(f.facing, 1.5).setY(f.eye.y - 0.25).lerp(c, P ? TALK_POSE.lookP : TALK_POSE.look);
      const p = P ? eye : eye.clone().add(V(0, 0.05, 0));
      return { p, tg, fov: P ? TALK_POSE.fovP : 50, ap: TALK_POSE.aperture, focus: p.distanceTo(c), near: 0.03 };
    }
    case 'fulltime': {
      // from the field's north end, looking up at the scoreboard over the north stand's top rows: the face and the
      // NEXT FIXTURE panel fill the frame, the stand's last rows under them (the great hit's cards, then the dark),
      // the lyric under the panel; a slow push
      const F = P ? FULL_CAM.port : FULL_CAM.land;
      const e = smooth(seg(t, t0, T.end));
      const tg = W.board.world(0, F.y, 0);
      const p = W.board.world(0, F.y - F.below, F.dist - F.push * e);
      return { p, tg, fov: F.fov, ap: 0.004, focus: p.distanceTo(tg), near: 0.5 };
    }
  }
}

/** the bank (pylon p, bank b) at time t: on until its word on the quiet "Shut it down.", then off, bank by bank */
function bank(t: number, p: number, b: number): BankState {
  const k = LIGHTS_OFF.groups.findIndex((g) => g.includes(p));
  const word = T.lightsOff[k];
  const g = LIGHTS_OFF.groups[k];
  const tOff = word + (g.indexOf(p) * 4 + b) * LIGHTS_OFF.bankGap;
  return bankOff(t, tOff, LIGHTS_OFF.fade);
}

/** the cards in the stands: down in laps after the rally (people talking), every one up at once on the great hit */
function cardFrame(ft: number, missing: number[]): CardFrame {
  const layers: Layer[] = [{ t0: T.hit - 0.02, ink: INK.red, flip: { kind: 'cut', jitter: 0.03 }, tight: true }];
  return {
    base: INK.white,
    layers,
    up: ft < T.hit ? W.cards.holdersUp(0) : W.cards.holdersUp(1, T.hit, HIT.dur, 0),
    missing,
    lights: { level: 1 },
    life: 1,
  };
}

/** the card frame is the same for every sub-frame of an output frame: build it once (B's card section recomputes
 *  the seats whenever the frame time or the layers array changes) */
let cardsCache: { ft: number; f: CardFrame } | null = null;
function frameCards(ft: number, missing: number[]) {
  if (!cardsCache || cardsCache.ft !== ft) cardsCache = { ft, f: cardFrame(ft, missing) };
  return cardsCache.f;
}

const RED = new THREE.Color(SD.cardRed);
const lin = (hex: string): [number, number, number] => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = eTimes(ctx);
    const { cin } = ctx;
    // the field is empty now: the marchers walk round the track
    W = await EWorld.create(ctx, 'outro', { field: false });
    MARCHERS = new SdCrowd({ n: MARCH.n, seed: 41, env: cin.envMap, detail: 'near' });
    ctx.group.add(MARCHERS.group);
    // your seat, your card, your hands
    SC = new SeatCard({ id: 'shut/outro/seatcard', env: cin.envMap, words: C_SEATCARD, front: SD.cardSea });
    await SC.ready();
    ctx.group.add(SC.group);
    const you = seatFrame(seatIndex(YOU.sec, YOU.row, YOU.seat));
    SC.place(you);
    KEY = new THREE.SpotLight(CARD_KEY.color, CARD_KEY.power, 0, CARD_KEY.angle, CARD_KEY.penumbra, 0);
    ctx.group.add(KEY, KEY.target);
    const fr = seatFrame(seatIndex(YOU.sec, YOU.row, YOU.seat));
    const leftDir = new THREE.Vector3(1, 0, 0).applyQuaternion(fr.quat);
    KEY.position.copy(fr.pos).addScaledVector(leftDir, CARD_KEY.left).add(V(0, CARD_KEY.up, 0)).addScaledVector(fr.facing, -CARD_KEY.back);
    LAP_GROUP = buildLap(cin.envMap);
    LAP_GROUP.position.copy(you.pos);
    LAP_GROUP.quaternion.copy(you.quat);
    ctx.group.add(LAP_GROUP);
    // the row in front
    PEOPLE = [];
    for (const n of NEIGHBOURS) {
      const p = new SdPerson(n.role, { variant: n.v, env: cin.envMap, card: { front: SD.cardRed, back: SD.cardWhite }, seat: [YOU.sec, n.row, n.seat] });
      ctx.group.add(p.group);
      await p.ready;
      PEOPLE.push({ p, n });
    }
    // the board: UNWATCHED 0 as chorus 3 left it; in the silence the operator slides in the end card
    const B = W.board;
    const E = SHARED.endCard;
    const steps = SHARED.count.steps;
    B.set('nameL', SHARED.count.watched);
    B.set('numL', String(steps[0]));
    B.set('nameR', SHARED.count.unwatched);
    B.set('numR', String(steps[3]));
    B.drop('head', E_OUTRO.fullTime, T.silence + END_CARD_AT[0]);
    B.slide('line1', E.line1, T.silence + END_CARD_AT[1]);
    B.slide('line2', E.line2, T.silence + END_CARD_AT[2], { from: 'left' });
    B.drop('cap', `${E.title}\n${E.sub}`, T.silence + END_CARD_AT[3], { lines: 2 });
    B.drop('next', E.next, T.silence + END_CARD_AT[4]);
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const P = cin.portrait;
    const id = outroShot(T, ft);
    // (no camera kick on the great hit: every card coming up at once carries it, and the board must read still)
    // the slip: turned over at the start, each ask underlined over its spoken line, held dead still (life 0). Pose it
    // before aiming: the camera aims at this frame's card, never the last one's
    const lines = [
      [T.call, T.o1End],
      [T.vote, T.o2End],
      [T.march, T.o3End],
      [T.talk, T.o4End],
    ];
    const pose = {
      hands: 1,
      pick: 1,
      lap: id === 'talk' && !P ? TALK_POSE.lap : 1,
      // held dead still while it's read (no breath or tremble against the lens)
      life: 0,
      turn: TURN.turned ? 1 : smooth(seg(t, T.outroStart + TURN.lead, T.outroStart + TURN.lead + TURN.dur)),
      underline: lines.map(([a, b]) => seg(t, a + UNDERLINE.lead, b)),
    };
    SC.update(t, pose);
    const c = camera(id, t, P);
    const pos = c.p.clone();
    cin.shot(pos, c.tg, { fov: c.fov, focus: c.focus, aperture: c.ap });

    SC.group.visible = id === 'card' || id === 'talk';
    KEY.visible = SC.group.visible;
    KEY.target.position.copy(SC.cardPoint(0, SLIP_Y, 0));
    KEY.target.updateMatrixWorld();
    LAP_GROUP.visible = SC.group.visible;

    // the row in front: cards in laps (FRONT_CARD); on "Talk" they turn to each other and talk
    const talk = smooth(seg(t, T.talk, T.talk + 0.6));
    for (const { p, n } of PEOPLE) {
      const d = hash(n.seat * 3.1 + n.row) * 0.25;
      const tk = smooth(seg(t, T.talk + d, T.talk + d + 0.6));
      // your own row's neighbours sit beside your card: they turn and laugh with the row but never gesture (a talking
      // hand would reach across your card); the rows in front do the talking with their hands
      const beside = n.row === YOU.row;
      p.update(t, { seat: seatIndex(YOU.sec, n.row, n.seat), sit: 1, card: FRONT_CARD, talk: beside ? 0 : tk, laugh: beside ? 0.5 * tk : 0, turn: n.turn * tk, nod: 0.3 * talk, frameT: ft });
      p.group.visible = id === 'card' || id === 'talk';
    }

    // the march round the track (anticlockwise from above), loose, never in step; cards up on "loudly"
    const up = smooth(seg(t, T.loudly - 0.1, T.loudly + 0.5));
    MARCHERS.group.visible = id === 'track';
    if (id === 'track')
      MARCHERS.update(t, (i, m) => {
        const sd = MARCHERS.seedOf(i);
        const lane = (i % MARCH.lanes) + (sd - 0.5) * 0.7;
        const rank = Math.floor(i / MARCH.lanes);
        const s0 = (rank - MARCH.n / MARCH.lanes / 2) * MARCH.spacing + (hash(i * 7.7) - 0.5) * 0.5;
        const sp = MARCH.speed * (0.88 + 0.24 * sd);
        // the column's middle rounds the north bend's apex as the shot holds (MARCH.apexAt after "lawfully")
        const s = s0 + sp * (t - T.lawfully - MARCH.apexAt) + MARCH.apexS;
        const q = trackPoint(s, lane);
        m.x = q.x;
        m.z = q.z;
        m.yaw = q.yaw ?? 0;
        m.walk = (sp * (t - T.outroStart)) / 0.72 + sd * 7;
        m.walkAmt = 1;
        m.up = 0.15 + 0.85 * Math.min(1, up * (0.7 + 0.6 * hash(i * 2.3)));
        m.color = lin(CARD_HEX.red);
        m.back = lin(CARD_HEX.white);
      });

    const missing = [seatIndex(YOU.sec, YOU.row, YOU.seat), ...NEIGHBOURS.map((n) => seatIndex(YOU.sec, n.row, n.seat)), ...CLEARED.flatMap((c) => Array.from({ length: c.seats[1] - c.seats[0] + 1 }, (_, k) => seatIndex(YOU.sec, c.row, c.seats[0] + k)))];
    W.update(cin, ctx, sub, {
      banks: (p, b) => (id === 'track' && TRACK_LIGHT.dim.includes(p) ? TRACK_LIGHT.level : bank(t, p, b)),
      stadium: { near: c.near },
      cards: frameCards(ft, missing),
      field: () => {},
      board: { level: 1 },
    });

    const g = cin.grade;
    Object.assign(g, t < T.quietShut ? GRADE.quiet : GRADE.dark);
    if (id === 'track') g.exposure = TRACK_LIGHT.exposure;
    // in your seat: the print stays black on the lit paper (the quiet grade's bloom veiled it)
    if (id === 'card' || id === 'talk') Object.assign(g, GRADE.seat);
    void RED;
  },
  samples: (_ctx, t) => (T && (outroShot(T, t) === 'card' || outroShot(T, t) === 'talk') ? SEAT_SAMPLES : 8),
  hud(ctx, t) {
    if (!location.search.includes('edebug')) return;
    const c = ctx.cin.hud;
    c.fillStyle = '#ffcc00';
    c.font = '600 28px monospace';
    c.fillText(`E outro · ${outroShot(T, t)} · ${t.toFixed(2)}`, 64, 64);
  },
  lyrics: (ctx, t): LyricLook => {
    const id = T ? outroShot(T, t) : 'card';
    const P = ctx.cin.portrait;
    if (id === 'fulltime') return { ...RALLY, place: P ? 0.84 : 0.9 };
    if (id === 'card' || id === 'talk') return { ...RALLY, place: P ? 0.1 : 'high' };
    return { ...RALLY, place: P ? 0.1 : 'high' };
  },
};
export default section;
