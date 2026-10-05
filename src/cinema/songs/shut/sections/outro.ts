import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, C_SEATCARD } from '../copy.ts';
import { SD } from '../palette.ts';
import { seg, smooth, easeInOutCubic, hit, shake, hash } from '../../../kit/anim.ts';
import { seatIndex, seatFrame, bankOff, type BankState } from '../../../heroes/sd-stadium.ts';
import { INK, type CardFrame, type Layer } from '../../../heroes/sd-cards.ts';
import { SeatCard } from '../../../heroes/sd-seatcard.ts';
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
 *                                             your lap and turn the instruction slip over on its tape hinge: AFTER
 *                                             THE RALLY; each ask underlined in pencil as it's said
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
/** the slip turns over on its hinge from the section's start (s) */
export const TURN = { lead: 0.02, dur: 0.38 };
/** each ask's pencil line runs over its spoken line (the line's first word → its last word's end), with a lead (s) */
export const UNDERLINE = { lead: -0.05 };
/** the people in the row in front who turn to each other on "Talk" (seat, role, variant, which way they turn) */
export const NEIGHBOURS: { row: number; seat: number; role: Role; v: number; turn: number }[] = [
  { row: 11, seat: 7, role: 'fan', v: 3, turn: -0.9 },
  { row: 11, seat: 8, role: 'grandma', v: 0, turn: 0.8 },
  { row: 11, seat: 10, role: 'student', v: 0, turn: -0.7 },
  { row: 11, seat: 11, role: 'fan', v: 11, turn: 0.9 },
  { row: 10, seat: 8, role: 'nurse', v: 0, turn: -0.6 },
  { row: 10, seat: 9, role: 'fan', v: 7, turn: 0.75 },
];
/** the march round the track: marchers, how fast they walk (m/s), lanes used */
export const MARCH = { n: 1600, speed: 1.35, lanes: 8, spacing: 1.05 };
/** the banks going off on the quiet "Shut it down.": which pylons on each word (0 NE · 1 SE · 2 SW · 3 NW), the
 *  gap between one pylon's banks (s) and the lamps' fade (s) */
export const LIGHTS_OFF = { groups: [[1, 2], [3], [0]] as number[][], bankGap: 0.06, fade: 0.32 };
/** the great hit: every card up, and how fast (s) */
export const HIT = { dur: 0.14 };
/** the grade: the quiet outro, and in the dark */
export const GRADE = {
  quiet: { exposure: 1.0, bloom: 0.42, halation: 0.28, saturation: 1.0, contrast: 1.06, vignette: 0.48 },
  dark: { exposure: 1.02, bloom: 0.5, halation: 0.32, saturation: 1.0, contrast: 1.1, vignette: 0.55 },
};
const KICK = { hit: 0.06, stomp: 0.004, tau: 0.2 };
/** the end card's boards land this long after the music stops (s; the downbeat after "Talk about it."): the title,
 *  line 1, line 2, the sub and next; legible from the last one to the film's last frame (≥ 4.5 s) */
export const END_CARD_AT = [0.62, 0.82, 1.02, 1.22];

let T: ETimes;
let W: EWorld;
let SC: SeatCard;
let PEOPLE: { p: SdPerson; n: (typeof NEIGHBOURS)[number] }[] = [];
let MARCHERS: SdCrowd;

type Cam = { p: THREE.Vector3; tg: THREE.Vector3; fov: number; ap: number; focus: number; near: number };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function camera(id: OutroShot, t: number, P: boolean): Cam {
  const t0 = outroShotStart(T, id);
  switch (id) {
    case 'card': {
      // your eye, looking down into your lap at the slip; a slow breath of a push
      const eye = SC.eye();
      const c = SC.cardCentre();
      const e = smooth(seg(t, t0, T.lawfully));
      const p = eye.clone().lerp(c, 0.06 * e);
      return { p, tg: c, fov: P ? 52 : 38, ap: 0.012, focus: p.distanceTo(c), near: 0.03 };
    }
    case 'track': {
      // on the grass at the inside kerb of the west straight, low, looking north up it: the marchers come down the
      // track toward and past the lens on the left, the scoreboard lit at the far end
      const e = smooth(seg(t, t0, T.talk));
      return { p: V(-34.6, 1.35, 6 - 2 * e), tg: V(-41, 3.5, -60), fov: P ? 56 : 40, ap: 0.03, focus: 14, near: 0.1 };
    }
    case 'talk': {
      // your eye again, a little higher: the slip at the bottom of the frame; the focus racks to the row in front
      const eye = SC.eye();
      const c = SC.cardCentre();
      const f = seatFrame(seatIndex(YOU.sec, YOU.row - 1, YOU.seat));
      const tg = f.eye.clone().addScaledVector(f.facing, 1.5).setY(f.eye.y - 0.25);
      const rack = smooth(seg(t, T.o4End - 0.1, T.o4End + 0.35));
      const focus = THREE.MathUtils.lerp(eye.distanceTo(c), eye.distanceTo(f.eye), rack);
      return { p: eye.clone().add(V(0, 0.05, 0)), tg: tg.lerp(c, 0.35 * (1 - rack)), fov: P ? 56 : 42, ap: 0.012, focus, near: 0.03 };
    }
    case 'fulltime': {
      // from the field's north end, looking up at the scoreboard over the north stand's top rows; a slow push
      const e = smooth(seg(t, t0, T.end));
      const v = W.board.view('face', P, P ? 34 : 20);
      const p = v.pos.clone().setY(v.pos.y - (P ? 10 : 14));
      p.lerp(v.target, 0.04 * e);
      const tg = v.target.clone().setY(v.target.y - (P ? 4 : 3.5));
      return { p, tg, fov: P ? 34 : 20, ap: 0.004, focus: p.distanceTo(tg), near: 0.5 };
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
    up: ft < T.hit ? W.cards.holdersUp(0.06) : W.cards.holdersUp(1, T.hit, HIT.dur, 0.06),
    missing,
    lights: { level: 1 },
    life: 1,
  };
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
    W = await EWorld.create(ctx, 'outro', { fieldDetail: 'far' });
    // the field is empty now: the marchers walk round the track
    W.field.group.visible = false;
    MARCHERS = new SdCrowd({ n: MARCH.n, seed: 41, env: cin.envMap, detail: 'near' });
    ctx.group.add(MARCHERS.group);
    // your seat, your card, your hands
    SC = new SeatCard({ id: 'shut/outro/seatcard', env: cin.envMap, words: C_SEATCARD, front: SD.cardSea });
    await SC.ready();
    ctx.group.add(SC.group);
    SC.place(seatFrame(seatIndex(YOU.sec, YOU.row, YOU.seat)));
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
    B.set('cap', SHARED.breathe);
    B.drop('head', E.title, T.silence + END_CARD_AT[0]);
    B.slide('line1', E.line1, T.silence + END_CARD_AT[1]);
    B.slide('line2', E.line2, T.silence + END_CARD_AT[2], { from: 'left' });
    B.drop('cap', `${E.sub}\n${E.next}`, T.silence + END_CARD_AT[3], { lines: 2 });
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const P = cin.portrait;
    const id = outroShot(T, ft);
    const k = KICK.hit * hit(t, T.hit, KICK.tau);
    const c = camera(id, t, P);
    const pos = c.p.clone().add(shake(t, k, 3));
    cin.shot(pos, c.tg, { fov: c.fov, focus: c.focus, aperture: c.ap });

    // the slip: turned over at the start, each ask underlined over its spoken line
    const lines = [
      [T.call, T.o1End],
      [T.vote, T.o2End],
      [T.march, T.o3End],
      [T.talk, T.o4End],
    ];
    SC.update(t, {
      hands: 1,
      pick: 1,
      lap: 1,
      turn: smooth(seg(t, T.outroStart + TURN.lead, T.outroStart + TURN.lead + TURN.dur)),
      underline: lines.map(([a, b]) => seg(t, a + UNDERLINE.lead, b)),
    });
    SC.group.visible = id === 'card' || id === 'talk';

    // the row in front: cards in laps; on "Talk" they turn to each other and talk
    const talk = smooth(seg(t, T.talk, T.talk + 0.6));
    for (const { p, n } of PEOPLE) {
      const d = hash(n.seat * 3.1 + n.row) * 0.25;
      const tk = smooth(seg(t, T.talk + d, T.talk + d + 0.6));
      p.update(t, { seat: seatIndex(YOU.sec, n.row, n.seat), sit: 1, card: 0.05, talk: tk, turn: n.turn * tk, nod: 0.3 * talk, frameT: ft });
      p.group.visible = id === 'card' || id === 'talk';
    }

    // the march round the track (anticlockwise from above), loose, never in step; cards up on "loudly"
    const up = smooth(seg(t, T.loudly - 0.1, T.loudly + 0.5));
    const per = 2 * 2 * 42.195 + 2 * Math.PI * (36.5 + 4 * 1.22);
    MARCHERS.group.visible = id === 'track';
    if (id === 'track')
      MARCHERS.update(t, (i, m) => {
        const sd = MARCHERS.seedOf(i);
        const lane = (i % MARCH.lanes) + (sd - 0.5) * 0.7;
        const s0 = Math.floor(i / MARCH.lanes) * MARCH.spacing * (1 + 0.25 * (hash(i * 7.7) - 0.5)) - 60;
        const sp = MARCH.speed * (0.88 + 0.24 * sd);
        const s = s0 + sp * (t - T.outroStart) + per * 0.62;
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

    const missing = [seatIndex(YOU.sec, YOU.row, YOU.seat), ...NEIGHBOURS.map((n) => seatIndex(YOU.sec, n.row, n.seat))];
    W.update(cin, ctx, sub, {
      banks: (p, b) => bank(t, p, b),
      stadium: { near: c.near },
      cards: cardFrame(ft, missing),
      field: () => {},
      board: { level: 1 },
    });

    const g = cin.grade;
    Object.assign(g, t < T.quietShut ? GRADE.quiet : GRADE.dark);
    void RED;
  },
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
    if (id === 'fulltime') return { ...RALLY, place: P ? 0.86 : 'low' };
    return { ...RALLY, place: P ? 0.12 : 'high' };
  },
};
export default section;
