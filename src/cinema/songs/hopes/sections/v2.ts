import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { kickAt, kickDip, kickEnv } from './kick.ts';
import { gradeOffice, drawSlate } from '../../../heroes/hc-office.ts';
import { hatch, fleuron } from '../../../heroes/hc-art.ts';
import { curtainCurve, PAINT } from '../../../heroes/hc-theatre.ts';
import { Silhouette } from '../../../heroes/hc-silhouette.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { V2 } from '../copy.ts';
import { HC } from '../palette.ts';
import { buildSet, SET, type BSet } from './v2-set.ts';
import { LetterRun, VERDICT_FIELD, smallVignette, exitFlap } from './v2-letter.ts';
import { v2Times, findLine, LINES_V2, type V2Times } from './v2-time.ts';
import { Ledger } from './v2-ledger.ts';
import { FloodMap } from './v2-map.ts';
import { EdisonBulb, Dial, Balance } from './v2-watts.ts';
import { slamShutter } from './slam-shutter.ts';

/**
 * VERSE 2 · 32.3–52.5 · Proposition No. 2, IT WILL TRADE WITH US (builder B).
 * Storyboard: docs/storyboard-07.md (VERSE 2). Book: Ch. 5, WE WOULDN'T BE GOOD
 * TRADE PARTNERS FOR IT: the law of comparative advantage (the book's hotdogs
 * and buns), its premise that both sides "just inherently go on existing", the
 * conquest it doesn't rule out, and the 100 watts a human costs.
 *
 * Shots (chosen by frame time; each cuts just before its word):
 *   A  t0 → "The"          the letter shoots out of the tube, lands, opens: PROPOSITION No. 2 ·
 *                          IT WILL TRADE WITH US (two engraved flags); the chorus's line prints on it
 *   B  → "That"            the economists' ledger: the law of comparative advantage with the book's
 *                          numbers; the dip pen writes BOTH GAIN ✓* (a real theorem) on "profit too"
 *   C  → "they"            the magnifying glass slides onto the fine print: *Assumes both countries go
 *                          on existing (it lands on "survive")
 *   D  → "And"             the theatre: the curtain rises on the map of two nations; on "take" the
 *                          machine's blue ink floods out of HIGHTECHISTAN and swallows LOWTECHNIA (us)
 *   E  → "It"              on stage a paper woman beside a glowing 100 W Edison bulb; the brass dial
 *                          ONE HUMAN · 100 W springs to 100 on "hundred watts" and holds, quivering
 *   F  → "it'd"            the brass balance: her in one pan; into the other drop the machine's blue
 *                          goods made from the same 100 W, until her pan rises on "would"
 *   G  → t1                back on the card: the stamp on "thrive", PREMISE NOT MET; tally 2
 * Words: copy.ts V2. Word times: v2-time.ts. Set: v2-set.ts. Ledger: v2-ledger.ts. Map: v2-map.ts.
 * Bulb, dial, balance: v2-watts.ts. Edit map: ../EDIT.md (V2 + V3).
 */

// ---------------------------------------------------------------- tweakables
/** 9:16: theatre shots aim this much higher (m, stage units), so the spare height shows the backcloth, not the base */
const PORTRAIT_LIFT = 0.07;
/** cuts land this long before their word */
const CUT_LEAD = 0.1;
/** the camera's dip on the stamp's slam on "thrive" (m at its bottom, kick.ts; the camera pass, 2026-10-26: was a
 * shake plus a 4 mm rise at full on the impact's frame, the probe's POP at 51.9) */
const SLAM_DIP = 0.003;
/** D: the lens nudges in on "take" (m at its deepest, kick.ts; was a 4 mm hit() at full on the word's frame) */
const TAKE_NUDGE = 0.003;
/** A: the letter leaves the tube this long after the section starts (the card slides out: v2-letter.ts SLIDE_AFTER) */
const A_SHOOT = 0.0;
/** A: the camera: close on the tube's mouth, following the letter down onto the card */
const A_CAM = { l: [new THREE.Vector3(0.48, 0.24, 0.3), new THREE.Vector3(0.37, 0.26, 0.4)], p: [new THREE.Vector3(0.56, 0.42, 0.44), new THREE.Vector3(0.4, 0.44, 0.5)] };
const A_FOV = { l: 34, p: 50 };
/** the read-along is dark ink (VOICES_ON_PAPER) from B's cut until this shot's cut: B only (round 3; it was 'D', and C's
 *  line sat on the dark blotter in dark ink) */
const INK_UNTIL: 'C' | 'D' = 'C';
/** B: the ledger lies on the blotter; the camera drifts from the table (left page) to the verdict (right page) */
const LEDGER_AT = new THREE.Vector3(SET.cardAt.x - 0.02, SET.cardAt.y, SET.cardAt.z - 0.02);
const LEDGER_YAW = -0.04;
const B_DIST = { l: [0.42, 0.3], p: [0.48, 0.4] };
const B_ELEV = { l: 0.62, p: 0.8 };
const B_FOV = { l: 30, p: 46 };
/** B: the pen starts writing on "profit" and finishes this long after "too" ends */
const B_WRITE_TAIL = 0.15;
/** C: the magnifier's slide ends this long after "survive" (s; sweep 9: 0, a quicker slide) */
const C_MAG_TAIL = 0.35;
/** C: the magnifier slides in over [C start, "survive"]; the camera sinks toward it */
const C_DIST = { l: [0.27, 0.22], p: [0.36, 0.31] };
const C_ELEV = 1.05;
const C_FOV = { l: 30, p: 46 };
/** D: the curtain starts rolling up this long after the cut, over D_CURTAIN_DUR (it's up before "take"); the flood runs "take" → "anyway" end */
const D_CURTAIN_AFTER = 0.12;
const D_CURTAIN_DUR = 1.0;
const D_FILL = { l: [0.6, 0.8], p: [0.9, 1.0] };
const D_LIFT = 0.035;
/** E: the stage props (stage-local, theatre units) */
const E_WOMAN_X = -0.12;
const E_DIAL_X = 0.0;
const E_BULB_X = 0.12;
const E_WOMAN_H = 0.17;
const E_BULB_H = 0.12;
const E_DIAL_R = 0.044;
const E_DIAL_Z = 0.07;
/** E: the dial springs to 100 W over this long from "hundred"; the bulb lights on "burn" */
const E_SPRING = 0.5;
/** F: the balance; the goods drop in from "something" to "would"; the beam tips by "would" */
const F_SPAN = 0.12;
const F_HEIGHT = 0.17;
/** F: the woman on the pan (m), short enough to stand under her tag */
const F_WOMAN_H = 0.058;
/** F, 9:16: the camera's distance (stage z, start → end; sweep 7: was 0.9 → 0.8 and cut both pans' tags at the frame's edges; 1.04 put the marquee's letters in at the top) */
const F_BACK_P = [0.95, 0.93] as const;
/** F, 9:16: the camera's drift across (stage x, start → end; 16:9 keeps 0.05 → -0.02) */
const F_DRIFT_P = [0.02, -0.02] as const;
const F_GOODS = 30;
const F_TILT = 0.32;
/** G: the verdict lands in the card's clear field (the vignette box, VERDICT_FIELD in v2-letter.ts), turned a touch, this
 *  size (× the stamp's real die); the camera looks down on it from G_DIST at G_ELEV, the print G_RAISE above centre */
const G_PRINT = VERDICT_FIELD.clone();
const G_PRINT_YAW = 0.05;
const G_PRINT_SCALE = 0.92;
const G_DIST = { l: 0.2, p: 0.27 };
const G_ELEV = 1.05;
const G_FOV = { l: 40, p: 52 };
const G_RAISE = { l: 0.012, p: 0.02 };

/** per-shot exposure and bloom over the office grade (the paper close-ups sit in the lamp's hot pool) */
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
  A: { exposure: 0.85, bloom: 0.14, halation: 0.1 },
  // (sweep 8: little bloom or halation: their veil off the hot pages washed the ledger's black print to tan)
  B: { exposure: 0.7, bloom: 0.08, halation: 0.06 },
  C: { exposure: 0.7, bloom: 0.08, halation: 0.06 },
  D: { ...STAGE, exposure: 0.92, contrast: 1.18 },
  E: { ...STAGE, exposure: 0.74 },
  F: { ...STAGE, exposure: 0.76 },
  G: { exposure: 0.85, bloom: 0.14, halation: 0.1 },
};

// ---------------------------------------------------------------- state
interface S {
  set: BSet;
  T: V2Times;
  letter: LetterRun;
  ledger: Ledger;
  map: FloodMap;
  woman: Silhouette;
  smallWoman: Silhouette;
  bulb: EdisonBulb;
  dial: Dial;
  balance: Balance;
  cuts: { A: number; B: number; C: number; D: number; E: number; F: number; G: number };
}
const st = new WeakMap<SectionCtx, S>();

/** a camera `d` from `aim`, raised `elev` radians above the desk, swung `az` radians round from the front (+z) */
function orbit(aim: THREE.Vector3, d: number, elev: number, az: number) {
  return aim.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(elev) * d, Math.sin(elev) * d, Math.cos(az) * Math.cos(elev) * d));
}

/** two engraved flags crossed on a staff (the card's vignette: two nations) */
function flagsVignette(c: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w / 2, cy = h * 0.55;
  const flag = (side: number, fill: string) => {
    c.save();
    c.translate(cx, cy + h * 0.32);
    c.rotate(side * 0.42);
    c.strokeStyle = HC.ink;
    c.lineWidth = Math.max(2, w * 0.012);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -h * 0.78);
    c.stroke();
    const fw = w * 0.3, fh = h * 0.3;
    c.beginPath();
    c.moveTo(0, -h * 0.76);
    for (let i = 0; i <= 10; i++) c.lineTo(side * (i / 10) * fw, -h * 0.76 + Math.sin(i * 0.6) * fh * 0.08);
    for (let i = 10; i >= 0; i--) c.lineTo(side * (i / 10) * fw, -h * 0.76 + fh + Math.sin(i * 0.6) * fh * 0.08);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    hatch(c, [-fw, -h, fw, 0], side * 0.8, Math.max(3, w * 0.018), 0.4);
    c.beginPath();
    c.moveTo(0, -h * 0.76);
    for (let i = 0; i <= 10; i++) c.lineTo(side * (i / 10) * fw, -h * 0.76 + Math.sin(i * 0.6) * fh * 0.08);
    for (let i = 10; i >= 0; i--) c.lineTo(side * (i / 10) * fw, -h * 0.76 + fh + Math.sin(i * 0.6) * fh * 0.08);
    c.closePath();
    c.stroke();
    c.restore();
  };
  flag(-1, 'rgba(150,140,90,0.35)');
  flag(1, 'rgba(61,123,255,0.25)');
}

/** the night-blue painted backcloth for the watts scenes (engraved stars) */
function nightCloth(c: CanvasRenderingContext2D, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#141a2c');
  g.addColorStop(1, '#2a2430');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  PAINT.hatch(c, new Path2D(`M0 0H${w}V${h}H0Z`), { angle: 0, gap: 7, width: 1.2, colour: '#05070d', alpha: 0.5 });
  for (let i = 0; i < 140; i++) {
    const x = ((i * 977) % 1000) / 1000 * w, y = ((i * 571) % 1000) / 1000 * h * 0.75;
    const r = 1.5 + ((i * 37) % 10) / 3;
    c.fillStyle = 'rgba(236,226,200,0.7)';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  // a painted floor line and a soft pool where the stage light falls
  const pg = c.createRadialGradient(w / 2, h * 0.92, 10, w / 2, h * 0.92, w * 0.5);
  pg.addColorStop(0, 'rgba(255,200,140,0.25)');
  pg.addColorStop(1, 'rgba(255,200,140,0)');
  c.fillStyle = pg;
  c.fillRect(0, 0, w, h);
  PAINT.vignette(c, w, h, 0.5);
}

/** E/F's backcloth (sweep 7: it read as a bare beige wall): a parlour wall painted on cream paper in the house's
 *  engraved line, pale so the black paper woman still reads as a true silhouette: a damask paper on an ogee lattice
 *  under a picture rail, a dado rail, panelled wainscot to the floor, and a warm pool where the stage lamp falls */
export const PARLOUR = { ink: '22,18,14', damask: 0.13, lattice: 0.12, cols: 8, dado: 0.74, rail: 0.07, pool: 0.24 };
function paperSky(c: CanvasRenderingContext2D, w: number, h: number) {
  PAINT.ground(c, w, h, 9);
  const P = PARLOUR;
  const ink = (a: number) => `rgba(${P.ink},${a})`;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(120,96,64,0.5)');
  g.addColorStop(0.75, 'rgba(200,170,120,0.08)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const top = h * P.rail, dado = h * P.dado;
  // the damask: an ogee lattice with a fleuron in every cell, staggered
  const sx = w / P.cols, sy = sx * 1.3;
  c.save();
  c.beginPath();
  c.rect(0, top, w, dado - top);
  c.clip();
  c.lineWidth = Math.max(1.2, w * 0.0016);
  c.strokeStyle = ink(P.lattice);
  for (let col = -1; col <= P.cols + 1; col++) {
    const x = col * sx;
    for (const dir of [1, -1]) {
      c.beginPath();
      for (let y = top - sy; y <= dado + sy; y += 4) {
        const k = (y - top) / sy;
        const xx = x + dir * Math.sin(k * Math.PI) * sx * 0.5 * Math.abs(Math.sin(k * Math.PI));
        if (y === top - sy) c.moveTo(xx, y);
        else c.lineTo(xx, y);
      }
      c.stroke();
    }
  }
  for (let row = 0; top + row * sy * 0.5 < dado + sy; row++)
    for (let col = 0; col <= P.cols; col++) {
      const x = col * sx + (row % 2 ? 0 : sx * 0.5), y = top + row * sy * 0.5 + sy * 0.25;
      fleuron(c, x, y, sx * 0.42, ink(P.damask), 0);
      fleuron(c, x, y + sx * 0.3, sx * 0.16, ink(P.damask * 0.8), Math.PI);
    }
  c.restore();
  // the picture rail and the dado rail: engraved mouldings, shaded underneath
  const moulding = (y: number, hh: number) => {
    c.fillStyle = 'rgba(160,126,84,0.35)';
    c.fillRect(0, y, w, hh);
    c.strokeStyle = ink(0.45);
    c.lineWidth = Math.max(1.5, w * 0.0018);
    for (const f of [0, 0.35, 1]) {
      c.beginPath();
      c.moveTo(0, y + hh * f);
      c.lineTo(w, y + hh * f);
      c.stroke();
    }
    hatch(c, [0, y + hh * 0.35, w, y + hh], 0, Math.max(3, w * 0.004), 0.45);
    hatch(c, [0, y + hh, w, y + hh * 1.6], 0, Math.max(4, w * 0.006), 0.18);
  };
  moulding(top - h * 0.02, h * 0.02);
  moulding(dado, h * 0.025);
  // the wainscot: raised panels, the bevels hatched on their shadow sides
  const wy = dado + h * 0.04, wh = h - wy - h * 0.035, pw = w / 6;
  c.fillStyle = 'rgba(120,88,56,0.16)';
  c.fillRect(0, dado + h * 0.025, w, h - dado);
  for (let i = 0; i < 6; i++) {
    const x = i * pw + pw * 0.1, ww = pw * 0.8;
    c.strokeStyle = ink(0.4);
    c.lineWidth = Math.max(1.2, w * 0.0014);
    c.strokeRect(x, wy, ww, wh);
    c.strokeRect(x + pw * 0.06, wy + wh * 0.12, ww - pw * 0.12, wh * 0.76);
    hatch(c, [x, wy + wh * 0.88, x + ww, wy + wh], 0, Math.max(3, w * 0.004), 0.35);
    hatch(c, [x + ww - pw * 0.06, wy, x + ww, wy + wh], Math.PI / 2, Math.max(3, w * 0.004), 0.3);
  }
  // the lamp's warm pool on the wall
  const pg = c.createRadialGradient(w * 0.5, h * 0.55, 10, w * 0.5, h * 0.55, w * 0.42);
  pg.addColorStop(0, `rgba(255,214,150,${P.pool})`);
  pg.addColorStop(1, 'rgba(255,214,150,0)');
  c.fillStyle = pg;
  c.fillRect(0, 0, w, h);
  PAINT.vignette(c, w, h, 0.75);
}

const section: CinemaSection = {
  async setup(ctx) {
    const { cin, group } = ctx;
    const set = await buildSet(ctx, { slots: 3 });
    const T = v2Times(ctx);
    // the letter: envelope, card No. 2 (its line prints as sung), the verdict's print waiting on it
    const line = findLine(ctx, 'v2', LINES_V2[0]);
    const letter = new LetterRun(cin, group, set.stamp, {
      number: V2.card.number,
      hope: V2.card.hope,
      line: V2.card.line,
      words: line?.words.map((w) => w.t0) ?? [],
      vignette: smallVignette(flagsVignette),
      verdict: V2.verdict,
      printAt: G_PRINT,
      printYaw: G_PRINT_YAW,
      printScale: G_PRINT_SCALE,
      seed: 72,
    });
    // the ledger
    const ledger = new Ledger(cin);
    ledger.group.position.copy(LEDGER_AT);
    ledger.group.rotation.y = LEDGER_YAW;
    group.add(ledger.group);
    // the theatre: the map (slot 0) and the night cloth (slot 1)
    const th = set.theatre;
    const map = new FloodMap(cin, th, 0);
    th.paint(1, paperSky);
    th.paint(2, nightCloth);
    // E: the woman, the dial, the bulb
    const woman = new Silhouette({ kind: 'woman', figure: 'full', mode: 'standee', height: E_WOMAN_H, env: cin.envMap, facing: 1 });
    woman.root.position.set(E_WOMAN_X, 0, 0.0);
    th.stage.add(woman.root);
    const dial = new Dial(cin, E_DIAL_R);
    dial.group.position.set(E_DIAL_X, dial.footDrop, E_DIAL_Z);
    th.stage.add(dial.group);
    const bulb = new EdisonBulb(cin, E_BULB_H);
    bulb.group.position.set(E_BULB_X, 0, 0.0);
    th.stage.add(bulb.group);
    // F: the balance with a little paper woman in the left pan
    const balance = new Balance(cin, F_SPAN, F_HEIGHT, F_GOODS);
    th.stage.add(balance.group);
    const smallWoman = new Silhouette({ kind: 'woman', figure: 'full', mode: 'cutout', height: F_WOMAN_H, env: cin.envMap });
    smallWoman.root.position.set(0.004, 0.002, 0);
    balance.left.add(smallWoman.root);
    const cuts = { A: T.t0, B: T.the - CUT_LEAD, C: T.that - CUT_LEAD, D: T.they - CUT_LEAD, E: T.and - CUT_LEAD, F: T.it - CUT_LEAD, G: T.itd - CUT_LEAD };
    st.set(ctx, { set, T, letter, ledger, map, woman, smallWoman, bulb, dial, balance, cuts });
  },

  prepare(ctx, t) {
    const s = st.get(ctx);
    if (!s) return;
    const T = s.T;
    s.ledger.prepare(seg(t, T.profit, T.tooEnd + B_WRITE_TAIL));
  },

  // the stamp's drop and lift: a short shutter so they stay one crisp stamp (slam-shutter.ts)
  shutter: (ctx, t) => {
    const s = st.get(ctx);
    return s ? slamShutter(t, [s.T.thrive], 0.5) : 0.5;
  },
  update(ctx, sub: SubFrame) {
    const s = st.get(ctx)!;
    const { cin } = ctx;
    const t = sub.t;
    const T = s.T;
    const P = cin.portrait;
    const C = s.cuts;
    // the shot is chosen by the FRAME's time, so no frame blends two shots across a cut
    const ft = sub.frameT;
    const shot = ft < C.B ? 'A' : ft < C.C ? 'B' : ft < C.D ? 'C' : ft < C.E ? 'D' : ft < C.F ? 'E' : ft < C.G ? 'F' : 'G';
    const th = s.set.theatre;
    const office = s.set.office;
    gradeOffice(cin, GRADE[shot]);

    // ---- the letter and card (A, G)
    const tShoot = C.A + A_SHOOT;
    const { slam: sl, flight: f } = s.letter.update(t, office, {
      shoot: tShoot,
      slamAt: T.thrive,
      showCard: shot === 'A' || shot === 'G',
      showEnv: shot === 'A',
      showTally: shot === 'A' || shot === 'G',
      showStamp: shot === 'G',
      tally: [
        [T.t0 - 1, 1],
        [T.thrive + 0.15, 2],
      ],
    });

    // ---- the ledger (B, C)
    const inLedger = shot === 'B' || shot === 'C';
    s.ledger.group.visible = inLedger;
    s.ledger.update({
      t,
      write: seg(t, T.profit, T.tooEnd + B_WRITE_TAIL),
      pen: shot === 'B' ? smooth(seg(t, T.partners - 0.2, T.profit)) * (1 - smooth(seg(t, T.tooEnd + B_WRITE_TAIL, T.tooEnd + B_WRITE_TAIL + 0.4))) : 0,
      mag: shot === 'C' ? easeInOutCubic(seg(t, C.C + 0.05, T.survive + C_MAG_TAIL)) : 0,
      magLift: 0.012 + 0.004 * Math.sin(t * 2.1),
    });

    // ---- the theatre (D, E, F)
    const inTheatre = shot === 'D' || shot === 'E' || shot === 'F';
    th.root.visible = true;
    const curtain = shot === 'D' ? curtainCurve(t, C.D + D_CURTAIN_AFTER, Infinity, D_CURTAIN_DUR) : 1;
    th.update({ t, curtain, drops: shot === 'D' ? [1, 0, 0] : [0, 1, 0], footlights: 1, stageKey: shot === 'D' ? 0.5 : shot === 'E' ? 0.8 : 0.9, glow: shot === 'D' ? 0.9 : 0.4 });
    s.map.update(shot === 'D' ? easeInOutCubic(seg(t, T.take, T.anywayEnd)) : 0);
    const eOn = shot === 'E';
    s.woman.root.visible = s.dial.group.visible = s.bulb.group.visible = eOn;
    s.woman.update({ t, sway: 0.0 });
    s.bulb.update(t, eOn ? smooth(seg(t, T.burn - 0.05, T.burn + 0.15)) * (0.92 + 0.08 * Math.sin(t * 50)) : 0);
    const spring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-x * 6) * Math.cos(x * 16));
    s.dial.update(t, 100 * spring(t - T.hundred) * (eOn ? 1 : 0), seg(t, T.hundred + E_SPRING, T.hundred + E_SPRING + 0.3));
    const fOn = shot === 'F';
    s.balance.group.visible = fOn;
    const goods = F_GOODS * easeInOutCubic(seg(t, T.something, T.would));
    const tilt = -0.18 * (1 - smooth(seg(t, T.something, T.would + 0.15))) + F_TILT * smooth(seg(t, T.better, T.would + 0.25));
    s.balance.update(t, tilt, goods);
    s.smallWoman.update({ t });

    // ---- light
    office.set({ t, lamp: 1, door: 1, dust: inTheatre ? 0 : 1, jolt: sl.jolt, flap: exitFlap(t, tShoot), show: { tray: false } }, sub);

    // ---- camera
    // (the camera pass: one eased dip on the stamp's slam, kick.ts; the letter's landing no longer kicks)
    const shk = kickDip(kickEnv(sl.after), SLAM_DIP);
    if (shot === 'A') {
      s.letter.cameraA(cin, t, office, f, tShoot, C.B, P ? (A_CAM.p as [THREE.Vector3, THREE.Vector3]) : (A_CAM.l as [THREE.Vector3, THREE.Vector3]), P ? A_FOV.p : A_FOV.l, shk, sub.frameT);
    } else if (shot === 'B') {
      // a low raking look across the open ledger (the theatre soft beyond): the table, then onto the right
      // page as the pen writes the verdict
      const u = easeInOutCubic(seg(t, C.B, C.C));
      const w = smooth(seg(t, T.weaker - 0.4, T.too));
      const a = P ? s.ledger.pageWorld(-1, 0.5, 0.5) : s.ledger.pageWorld(-1, 0.62, 0.46);
      const b = s.ledger.pageWorld(1, 0.42, 0.4);
      const aim = a.clone().lerp(b, w);
      const d = P ? lerp(B_DIST.p[0], B_DIST.p[1], u) : lerp(B_DIST.l[0], B_DIST.l[1], u);
      const cam = orbit(aim, d, P ? B_ELEV.p : B_ELEV.l, -0.1 + 0.18 * u).add(shk);
      cin.shot(cam, aim, { fov: P ? B_FOV.p : B_FOV.l, focus: cam.distanceTo(aim), aperture: 0.0014 });
    } else if (shot === 'C') {
      // down onto the fine print as the magnifier slides over it
      const u = easeInOutCubic(seg(t, C.C, C.D));
      const aim = s.ledger.pageWorld(1, s.ledger.fineU(0.58), s.ledger.fineV() - 0.02);
      const d = P ? lerp(C_DIST.p[0], C_DIST.p[1], u) : lerp(C_DIST.l[0], C_DIST.l[1], u);
      const cam = orbit(aim, d, C_ELEV, 0.05 - 0.08 * u).add(shk);
      cin.shot(cam, aim, { fov: P ? C_FOV.p : C_FOV.l, focus: cam.distanceTo(aim) - 0.004, aperture: 0.0011 });
    } else if (shot === 'D') {
      const u = easeInOutCubic(seg(t, C.D, C.E));
      const fill = P ? lerp(D_FILL.p[0], D_FILL.p[1], u) : lerp(D_FILL.l[0], D_FILL.l[1], u);
      const fs = th.frontShot({ portrait: P, fill, lift: D_LIFT, side: -0.05 + 0.08 * u, aim: lerp(P ? 0.5 : 0.68, 0.46, smooth(seg(t, C.D, T.take))) });
      const kick = kickAt(t, T.take) * TAKE_NUDGE;
      cin.shot(fs.pos.clone().add(shk).add(new THREE.Vector3(0, 0, -kick)), fs.target, { fov: fs.fov, focus: fs.focus + 0.12, aperture: 0.002 });
    } else if (shot === 'E') {
      // the three of them in a row, the camera easing in toward the dial as it springs to 100
      const u = easeInOutCubic(seg(t, C.E, C.F));
      const aim = th.stageWorld({ x: lerp(-0.03, 0.0, u), y: (P ? PORTRAIT_LIFT * 0.5 : 0) + 0.075, z: 0.03 });
      const cam = th.stageWorld({ x: lerp(-0.1, 0.02, u), y: lerp(0.1, 0.09, u), z: P ? lerp(0.95, 0.85, u) : lerp(0.62, 0.5, u) }).add(shk);
      cin.shot(cam, aim, { fov: P ? 40 : 30, focus: cam.distanceTo(th.stageWorld({ x: 0, y: 0.08, z: E_DIAL_Z })), aperture: 0.0016 });
    } else if (shot === 'F') {
      // the whole balance, slowly closer as the goods pile up and her pan rises
      const u = easeInOutCubic(seg(t, C.F, C.G));
      const aim = th.stageWorld({ x: 0, y: (P ? PORTRAIT_LIFT * 0.5 : 0) + 0.105, z: 0 });
      const cam = th.stageWorld({ x: P ? lerp(F_DRIFT_P[0], F_DRIFT_P[1], u) : lerp(0.05, -0.02, u), y: lerp(0.11, 0.13, u), z: P ? lerp(F_BACK_P[0], F_BACK_P[1], u) : lerp(0.56, 0.48, u) }).add(shk);
      cin.shot(cam, aim, { fov: P ? 40 : 30, focus: cam.distanceTo(aim), aperture: 0.0016 });
    } else {
      s.letter.cameraG(cin, P ? G_DIST.p : G_DIST.l, G_ELEV, 0.06 - 0.03 * seg(t, C.G, T.t1), P ? G_FOV.p : G_FOV.l, P ? G_RAISE.p : G_RAISE.l, shk);
    }
  },

  hud(ctx) {
    drawSlate(ctx.cin, 1);
  },

  lyrics(ctx, t): LyricLook {
    const S = st.get(ctx);
    // one placement for the whole verse (low, on the scrim): a line never jumps or changes size between shots.
    // clearFirst (sweep 7, critic-i #4): the choir runs "...the way that nations do!" straight into "The economists...",
    // and the next line used to rise in under the old one while "do!" was still sung (four lines of heavy caps over a
    // card printing the same words); now it waits until the old line has risen out of its way
    // (sweep 8: over the ledger's pale pages, dark ink: the pale words needed a dark smudge behind them to read at all)
    // (round 3, the critic's row 4: C's line sits on the dark blotter below the book, not on its pages, and the dark ink
    // was close to unreadable there on a phone: dark ink over the ledger's pages only, through INK_UNTIL)
    const led = !!S && t >= S.cuts.B && t < S.cuts[INK_UNTIL];
    return { ...(led ? VOICES_ON_PAPER : VOICES), place: ctx.cin.portrait ? 0.84 : 'low', clearFirst: true };
  },

};
export default section;

