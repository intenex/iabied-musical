import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { fitText } from '../kit/fit.ts';
import { T } from '../kit/i18n.ts';
import { clamp01 } from '../kit/anim.ts';
import { move, wobble } from '../kit/motion.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { AL } from '../songs/alarm/palette.ts';
import { SHARED } from '../songs/alarm/copy.ts';
import { stencilDye } from './al-film.ts';

/**
 * THE GAUGE (No. 16 "I Don't Want to Be Alarmist", builder B; docs/storyboard-16.md › The idea, Recurring
 * devices). One period instrument with TWO hands, dressed for each era:
 *   - a RED needle = THE READING (what the evidence, or the expert's own honest guess, says): a long slim
 *     needle with an arrow tip and a crescent counterweight; on film it is the only red thing in the print
 *     (stencil-dyed: a light silver blade with a misregistered transparent dye copy, al-film's stencilDye);
 *   - a BLACK hand = SAID ALOUD: a broad spade-tipped set-hand, in front of the red one, set by a brass knob
 *     engraved ALARM (the hand follows the knob a beat late, then settles).
 * The two read apart at a glance by SHAPE as well as colour (the print is black and white).
 *
 * Six faces (`SHARED.gauge.faces`; each face's `stops` run from the polite end to the truth):
 *   'parlour'  the crooner's aneroid barometer: a turned-oak surround, a brass bezel, an enamel face lettered
 *              ALL CLEAR · TEENY · WORRYING · ALARMING · FIRE!, the ALARM knob in the pendant below (ch1, ch2, final)
 *   'lead'     the 1921 laboratory meter: a black-lacquered box, a sector window, binding posts (v1)
 *   'ship'     the ship's clinometer: a teak board, a brass arc, the red needle a PENDULUM hanging over it (v2)
 *   'dose'     the 1986 radiation meter: an enamelled steel box, a sector meter, a range switch (v3)
 *   'radio'    the radio's own tuning dial, in a cathedral radio's face: percent marks at their true places (v3)
 *   'today'    today's test meter: a round steel panel meter (today)
 *
 *   import { AlGauge } from '../../../heroes/al-gauge.ts';
 *   const g = await AlGauge.create(ctx.cin, { face: 'lead', mode: 'film' });   // in setup()
 *   ctx.group.add(g.group); g.group.position.set(…);                          // metres, +z out of the face
 *   g.set('red', 0, 'NOT PROVEN').set('black', 0, 'NOT PROVEN');                // where they rest before anything moves
 *   g.ease('red', T.poison - 0.1, T.poison + 0.35, 'POISON', { over: 0.05 });   // swings to POISON on "poison"
 *   g.knob(T.proven - 0.6, T.proven, 'NOT PROVEN');                             // a hand turns ALARM; the black hand follows
 *   g.tremble('red', T.poison, Infinity, 0.006);                                 // a live reading trembles
 *   update(ctx, sub) → g.update(sub.t)
 *
 * Every call takes values or times from the caller (word times, usually). Calls may be made in setup() in any
 * order; update(t) is a pure function of t.
 *
 *   AlGauge.create(cin, { face, mode = 'film' | 'live', legend = true, glass = true }) → Promise<AlGauge>
 *   g.group             local frame in METRES (real size): origin at the case's back centre (it hangs on a wall
 *                       at z = 0), +y up, +z out of the face, x right. g.size = { w, h, d } of the case.
 *   Stop                a stop's label (case-insensitive: 'TEENY', 'NOT PROVEN', or the face's reading/polite
 *                       words, e.g. 'MORE THAN 50%') or a fraction of the scale (0 = polite end, 1 = the truth;
 *                       a little past 1 lies against the stop pin). g.stopF(stop) → that fraction.
 *   g.set(hand, t, to)  'red' | 'black' jumps to `to` at t (no animation; use t = 0 or -1 for the rest pose)
 *   g.ease(hand, t0, t1, to, { over = 0.04, settle = 0.45, antic = 0 })   swings there between t0 and t1 with an
 *                       overshoot and settle (move() from kit/motion); a long span is a creep ("on its own")
 *   g.knob(t0, t1, to, { lag = 0.07, over = 0.03 })   the ALARM knob turns over [t0, t1] and the black hand
 *                       follows it to `to` (lag s behind, overshoots, settles)
 *   g.tremble(hand, t0, t1, amp = 0.006)   a live reading's tremble (fraction of the scale)
 *   g.pin(t, amp = 0.05)   the red needle slams the stop pin at t and bounces (OFF THE SCALE)
 *   g.value(hand, t) → fraction   g.update(t)   call every sub-frame
 *   g.anchor(name) → THREE.Vector3 (local metres)   'center' | 'hub' | 'face' | 'knob' | 'top' | 'bottom' |
 *                       'redTip' | 'blackTip' (at the last update's t) | 'legend'
 *   g.stopPoint(stop, rFrac = 1) → THREE.Vector3 (local)   the point on the scale at a stop (rFrac of the scale
 *                       radius): for callouts (cin.project after group.localToWorld)
 *   g.knobGrip(t) → { pos, normal, axis } (world)   where a hand's fingertips meet the knob's rim at t (the rim
 *                       point at 2 o'clock, turning with the knob), the face normal, and the knob's spin axis:
 *                       C's IK reaches here; the fingers pinch on either side of `pos` along the rim
 *   g.knobAngle(t) → rad   the knob's turn at t (0 = at the polite end; clockwise = more ALARM)
 *   AlGauge.row(cin, { mode = 'live', height = 0.5, gap = 0.12, faces? }) → Promise<AlGaugeRow>
 *                       all six (or `faces`) in a row along +x, each scaled so its case is `height` tall, bottoms
 *                       on y = 0, centred on x = 0: row.group, row.gauges[face], row.x[face] (local centre x),
 *                       row.settle(t0, step = 0.18) eases every red needle to its face's reading and every
 *                       black hand to its polite word, one after another from t0; row.update(t)
 *
 * Words: SHARED.gauge (copy.ts; SETUP, reload to see edits). Colours: AL (palette.ts). Owner: builder B.
 * Stable API; it only grows.
 */

export type GaugeFace = 'parlour' | 'lead' | 'ship' | 'dose' | 'radio' | 'today';
/** the ship's clinometer: the plate its title and legend sit on (metres from the pivot, y up) */
const SHIP_PLATE = { x0: -0.196, x1: -0.03, y0: -0.05, y1: -0.158, r: 0.006 };
export type GaugeMode = 'film' | 'live';
export type Hand = 'red' | 'black';
export type Stop = string | number;

export interface AlGaugeOpts {
  face: GaugeFace;
  mode?: GaugeMode;
  /** the legend lettered on the face (red THE READING, black SAID ALOUD); default true */
  legend?: boolean;
  /** the domed glass and its sheen; default true */
  glass?: boolean;
}

// ---------------------------------------------------------------- the faces (metres)
/** how each face is laid out: case, dial window, pivot, scale arc */
interface FaceSpec {
  case: 'roundWood' | 'box' | 'board' | 'arch' | 'roundSteel';
  /** case size */
  w: number;
  h: number;
  d: number;
  /** the dial: shape, size and centre (on the case face) */
  dial: { shape: 'circle' | 'rect' | 'arch'; w: number; h: number; x: number; y: number };
  /** the hands' pivot (case face coordinates) */
  pivot: [number, number];
  /** the scale: radius, the arc's ends (degrees from 12 o'clock, clockwise), label radius, label style */
  r: number;
  a0: number;
  a1: number;
  rl: number;
  labels: 'arc' | 'upright';
  /** red needle and black hand lengths (fractions of r) */
  red: number;
  black: number;
  /** the ALARM knob's centre (case face coordinates) and radius */
  knob: [number, number, number];
  /** where the title and the legend sit (dial-local, metres from the pivot) */
  titleY: number;
  legendY: number;
  /** the title's and the legend's boxes off-centre (pivot-relative x, y and width, metres), where the hands never sweep */
  titleAt?: [number, number, number];
  legendAt?: [number, number, number];
  /** the face's note (the radio: whose numbers these are) lettered along an arc of this radius over the scale */
  noteR?: number;
  /** the polite-to-truth positions of the stops (default evenly spaced) */
  stopF?: number[];
}

export const FACES: Record<GaugeFace, FaceSpec> = {
  parlour: {
    case: 'roundWood', w: 0.34, h: 0.5, d: 0.07,
    dial: { shape: 'circle', w: 0.21, h: 0.21, x: 0, y: 0.06 }, pivot: [0, 0.06],
    r: 0.088, a0: -128, a1: 128, rl: 0.072, labels: 'arc', red: 0.98, black: 0.68,
    knob: [0, -0.16, 0.026], titleY: 0.034, legendY: -0.05,
  },
  // a laboratory panel meter: the pivot low in a sector window, the stops lettered OUTSIDE the scale (the hands
  // never cross them), the title and the legend in the window's lower corners
  lead: {
    case: 'box', w: 0.32, h: 0.27, d: 0.14,
    dial: { shape: 'rect', w: 0.26, h: 0.16, x: 0, y: 0.04 }, pivot: [0, -0.024],
    r: 0.096, a0: -46, a1: 46, rl: 0.108, labels: 'arc', red: 1.0, black: 0.9,
    knob: [0, -0.085, 0.022], titleY: 0.04, legendY: 0.018,
    titleAt: [-0.078, 0.022, 0.086], legendAt: [0.078, 0.022, 0.086],
  },
  // the clinometer: the hands hang from the top over a one-sided arc; the title and legend in the free lower left
  ship: {
    case: 'board', w: 0.44, h: 0.34, d: 0.04,
    dial: { shape: 'rect', w: 0.4, h: 0.3, x: 0, y: 0 }, pivot: [0, 0.11],
    // (sweep 8) rl 0.184 -> 0.198: the major ticks ran through UNSINKABLE, SAFER and TAKING
    r: 0.17, a0: 180, a1: 112, rl: 0.198, labels: 'arc', red: 0.98, black: 0.9,
    knob: [-0.165, -0.115, 0.02], titleY: 0.02, legendY: -0.03,
    // (sweep 9) the title's box inside the maker's plate (y -0.075 -> -0.081): its top stood 4 mm above the plate, and
    // the Chinese title's first line (two lines) crossed the plate's border
    titleAt: [-0.112, -0.081, 0.138], legendAt: [-0.112, -0.13, 0.13],
  },
  dose: {
    case: 'box', w: 0.27, h: 0.23, d: 0.12,
    dial: { shape: 'rect', w: 0.21, h: 0.125, x: 0, y: 0.04 }, pivot: [0, -0.012],
    r: 0.074, a0: -46, a1: 46, rl: 0.084, labels: 'arc', red: 1.0, black: 0.9,
    knob: [0, -0.07, 0.024], titleY: 0.032, legendY: 0.013,
    titleAt: [-0.064, 0.016, 0.07], legendAt: [0.064, 0.016, 0.07],
  },
  // the radio's own tuning dial: percent marks at their true places; whose numbers they are, lettered over the scale
  radio: {
    case: 'arch', w: 0.36, h: 0.46, d: 0.22,
    dial: { shape: 'arch', w: 0.24, h: 0.15, x: 0, y: -0.07 }, pivot: [0, -0.133],
    r: 0.072, a0: -55, a1: 55, rl: 0.08, labels: 'upright', red: 1.0, black: 0.9,
    knob: [0.115, -0.185, 0.02], titleY: 0.028, legendY: 0.012,
    titleAt: [-0.072, 0.011, 0.078], legendAt: [0.072, 0.013, 0.078], noteR: 0.1,
    // the stops are percentages: each sits at its true place on the scale
    stopF: [0, 0.1, 0.25, 0.5, 0.75, 1],
  },
  today: {
    case: 'roundSteel', w: 0.25, h: 0.27, d: 0.08,
    dial: { shape: 'circle', w: 0.19, h: 0.19, x: 0, y: 0.03 }, pivot: [0, 0.03],
    r: 0.077, a0: -120, a1: 120, rl: 0.062, labels: 'arc', red: 0.98, black: 0.66,
    knob: [0, -0.098, 0.018], titleY: 0.03, legendY: -0.042,
  },
};

/** where the faces' reading and polite words that aren't stop labels sit (fractions of the scale) */
const EXTRA_STOPS: Partial<Record<GaugeFace, Record<string, number>>> = {
  /** the godfather's numbers: "at least 10%" at 10, "more than half" a little past 50 (never pinned) */
  radio: { 'AT LEAST 10%': 0.1, 'MORE THAN 50%': 0.57 },
};

/** the glass's environment reflection (low: a veil over the dial kills its contrast; the sheen carries the glass) */
const GLASS_ENV = 0.015;
/** the red needle's blade width (fraction of the scale radius): wide enough that its stencil red reads */
const RED_W = 0.03;
/** the knob turns this far (radians) over the whole scale */
const KNOB_SWEEP = 4.2;

// ---------------------------------------------------------------- tones (film = silver only; live = colour)
interface Tones {
  enamel: string;
  ink: string;
  brass: string;
  brassRough: number;
  wood: [string, string, string];
  lacquer: string;
  steel: string;
  blackHand: string;
  redBase: string;
  hatch: string;
}
const TONES: Record<GaugeMode, Tones> = {
  // the print: everything authored in neutral silver; the red needle is a light blade the stencil dyes
  film: {
    enamel: '#D2CEC4', ink: '#141312', brass: '#BDB8AE', brassRough: 0.32, wood: ['#5E5A55', '#46423E', '#77726B'],
    lacquer: '#1C1B1A', steel: '#8C8A86', blackHand: '#121110', redBase: '#C4C0B8', hatch: '#2A2826',
  },
  live: {
    enamel: '#E2D9C2', ink: '#1B1712', brass: AL.brass, brassRough: 0.3, wood: ['#6B4022', '#4A2A14', '#8A5630'],
    lacquer: '#141110', steel: '#6E7A72', blackHand: '#0D0C0B', redBase: AL.reading, hatch: '#2A2420',
  },
};

// ---------------------------------------------------------------- helpers
const D2R = Math.PI / 180;
const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
function vnoise2(x: number, y: number, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}
function mkTexture(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
let fontsP: Promise<void> | null = null;
function fontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['800 80px "Big Shoulders Display"', '700 80px "Big Shoulders Display"', 'italic 600 80px "Fraunces"', '600 80px "Fraunces"'].map((f) => document.fonts.load(f)),
    );
  })();
  return fontsP;
}
const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9%!]/g, '');

/** wood grain (straight, with figure and pores) in the given tones */
function woodTexture(tones: [string, string, string], seed: number, ring = false) {
  const S = 512;
  const [cv, c] = mkCanvas(S, S);
  const img = c.createImageData(S, S);
  const col = tones.map((h) => new THREE.Color(h));
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let u: number;
      if (ring) {
        const dx = x / S - 0.5, dy = y / S - 0.5;
        u = Math.sqrt(dx * dx + dy * dy) * 34 + vnoise2(x / 60, y / 60, seed) * 3;
      } else {
        u = x / S * 26 + vnoise2(x / 90, y / 14, seed) * 4 + vnoise2(x / 20, y / 200, seed + 3) * 1.2;
      }
      const g = 0.5 + 0.5 * Math.sin(u * Math.PI);
      const fine = vnoise2(x / 2.2, y / 30, seed + 7);
      const k = clamp01(g * 0.7 + fine * 0.3);
      const a = col[1].clone().lerp(col[0], k).lerp(col[2], Math.max(0, vnoise2(x / 140, y / 140, seed + 9) - 0.55) * 1.4);
      const pore = h2(x, y, seed) > 0.985 ? 0.75 : 1;
      const i = (y * S + x) * 4;
      img.data[i] = a.r * 255 * pore;
      img.data[i + 1] = a.g * 255 * pore;
      img.data[i + 2] = a.b * 255 * pore;
      img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  const t = mkTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** a soft sheen for the glass: one diagonal streak, a fainter second, a rim catch, dust */
function sheenTexture() {
  const S = 512;
  const [cv, c] = mkCanvas(S, S);
  c.fillStyle = '#000';
  c.fillRect(0, 0, S, S);
  c.save();
  c.translate(S / 2, S / 2);
  c.rotate(-0.7);
  for (const [x, w, a] of [[-130, 60, 0.14], [-40, 22, 0.08]] as const) {
    const g = c.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - w, -S, w * 2, S * 2);
  }
  c.restore();
  const rim = c.createRadialGradient(S / 2, S / 2, S * 0.43, S / 2, S / 2, S * 0.5);
  rim.addColorStop(0, 'rgba(255,255,255,0)');
  rim.addColorStop(0.8, 'rgba(255,255,255,0.12)');
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = rim;
  c.fillRect(0, 0, S, S);
  for (let k = 0; k < 70; k++) {
    c.fillStyle = `rgba(255,250,240,${0.1 + 0.25 * h2(k, 51)})`;
    c.fillRect(h2(k, 52) * S, h2(k, 53) * S, 1 + h2(k, 54) * 1.6, 1 + h2(k, 55) * 1.6);
  }
  return mkTexture(cv, false);
}

/** thin clear glass: a black additive physical material, so only its reflections add light */
function thinGlass(env: THREE.Texture, k: number) {
  return new THREE.MeshPhysicalMaterial({
    color: '#000000', metalness: 0, roughness: 0.04, envMap: env, envMapIntensity: 1.4 * k,
    clearcoat: 0.3, clearcoatRoughness: 0.2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- the timeline
interface Ev {
  t0: number;
  t1: number;
  to: number;
  over: number;
  settle: number;
  antic: number;
}

// ---------------------------------------------------------------- the gauge
/** (sweep 10) whether the gauge TAKES shadows when a film has its shadow maps on. No. 16 sets `receive` false before it
 *  builds anything (songs/alarm/shadows.ts > GAUGE_TAKES_SHADOWS): the gauge is the film's idea, so no arm reaching for
 *  the knob and no figure standing by it ever dims its face; it still throws its own shadow on the wall. true = as ever */
export const GAUGE_SHADOW = { receive: true };

export class AlGauge {
  readonly group = new THREE.Group();
  readonly face: GaugeFace;
  readonly mode: GaugeMode;
  readonly spec: FaceSpec;
  readonly size: { w: number; h: number; d: number };
  /** the words on this face (SHARED.gauge.faces[face]) */
  readonly words: (typeof SHARED.gauge.faces)[GaugeFace];
  /** the body (everything; it judders when the needle slams the pin) */
  private body = new THREE.Group();
  private dial = new THREE.Group();
  private redPivot = new THREE.Group();
  private blackPivot = new THREE.Group();
  private knobPivot = new THREE.Group();
  private evs: Record<Hand | 'knob', Ev[]> = { red: [], black: [], knob: [] };
  private trembles: { hand: Hand; t0: number; t1: number; amp: number }[] = [];
  private pins: { t: number; amp: number }[] = [];
  private lastT = 0;
  /** stencil-dyed meshes (film mode): the red needle and the legend's red swatch */
  readonly stencils: THREE.Mesh[] = [];

  private constructor(cin: Cinema, o: AlGaugeOpts) {
    this.face = o.face;
    this.mode = o.mode ?? 'film';
    this.spec = FACES[o.face];
    this.words = SHARED.gauge.faces[o.face];
    this.size = { w: this.spec.w, h: this.spec.h, d: this.spec.d };
    this.group.add(this.body);
    this.build(cin, o);
    this.group.traverse((ob) => {
      const m = ob as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const opaque = mats.every((x) => !x.transparent && x.blending === THREE.NormalBlending);
      m.castShadow = opaque;
      m.receiveShadow = opaque && GAUGE_SHADOW.receive;
      // a set's own "every opaque mesh takes shadows" pass leaves the gauge as it is here
      if (!GAUGE_SHADOW.receive) m.userData.noShadow = true;
    });
  }

  static async create(cin: Cinema, o: AlGaugeOpts) {
    await fontsReady();
    return new AlGauge(cin, o);
  }

  /** all six (or `faces`) in a row: E's final */
  static async row(cin: Cinema, o: { mode?: GaugeMode; height?: number; gap?: number; faces?: GaugeFace[] } = {}) {
    const faces = o.faces ?? (['lead', 'ship', 'dose', 'radio', 'today', 'parlour'] as GaugeFace[]);
    const height = o.height ?? 0.5;
    const gap = o.gap ?? 0.12;
    const group = new THREE.Group();
    const gauges = {} as Record<GaugeFace, AlGauge>;
    const x = {} as Record<GaugeFace, number>;
    const list: AlGauge[] = [];
    for (const f of faces) {
      const g = await AlGauge.create(cin, { face: f, mode: o.mode ?? 'live' });
      gauges[f] = g;
      list.push(g);
    }
    const widths = list.map((g) => (g.size.w * height) / g.size.h);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
    let cx = -total / 2;
    list.forEach((g, i) => {
      const s = height / g.size.h;
      g.group.scale.setScalar(s);
      const xc = cx + widths[i] / 2;
      g.group.position.set(xc, height / 2, 0);
      x[g.face] = xc;
      cx += widths[i] + gap;
      group.add(g.group);
    });
    return {
      group,
      gauges,
      x,
      /** every red needle to its reading, every black hand to its polite word, one after another */
      settle(t0: number, step = 0.18) {
        list.forEach((g, i) => {
          const t = t0 + i * step;
          g.ease('red', t, t + 0.7, g.words.reading, { over: 0.05 });
          g.ease('black', t + 0.1, t + 0.8, g.words.polite, { over: 0.04 });
        });
      },
      update(t: number) {
        for (const g of list) g.update(t);
      },
    };
  }

  // ------------------------------------------------------------ stops
  /** a stop's place on the scale (0 = polite end, 1 = the truth) */
  stopF(s: Stop): number {
    if (typeof s === 'number') return s;
    const n = norm(s);
    const extra = EXTRA_STOPS[this.face];
    if (extra) for (const [k, v] of Object.entries(extra)) if (norm(k) === n) return v;
    const stops = this.words.stops as readonly string[];
    let i = stops.findIndex((x) => norm(x) === n);
    // (sweep 9) in Japanese and Chinese the face's stops are translated (copy.ts is localized), so a section's English
    // label ('SINKING', 'TEENY') found nothing and the needle stayed at the start: look it up through the same table
    if (i < 0 && typeof s === 'string') {
      // (norm keeps only Latin letters and digits, so compare the translations whole, spaces aside)
      const loose = (x: string) => x.toUpperCase().replace(/\s+/g, '');
      const nt = loose(T(s));
      if (nt) i = stops.findIndex((x) => loose(x) === nt);
    }
    if (i < 0) {
      console.warn(`al-gauge(${this.face}): no stop "${s}"`);
      return 0;
    }
    return this.spec.stopF?.[i] ?? i / (stops.length - 1);
  }
  /** the needle angle for a fraction (radians, 0 = 12 o'clock, clockwise positive) */
  angleOf(f: number) {
    const S = this.spec;
    return (S.a0 + (S.a1 - S.a0) * f) * D2R;
  }

  // ------------------------------------------------------------ timeline API
  set(hand: Hand, t: number, to: Stop) {
    this.evs[hand].push({ t0: t, t1: t, to: this.stopF(to), over: 0, settle: 0, antic: 0 });
    if (hand === 'black') this.evs.knob.push({ t0: t, t1: t, to: this.stopF(to), over: 0, settle: 0, antic: 0 });
    this.sort();
    return this;
  }
  ease(hand: Hand, t0: number, t1: number, to: Stop, o: { over?: number; settle?: number; antic?: number } = {}) {
    this.evs[hand].push({ t0, t1, to: this.stopF(to), over: o.over ?? 0.04, settle: o.settle ?? 0.45, antic: o.antic ?? 0 });
    this.sort();
    return this;
  }
  /** the ALARM knob turns over [t0, t1]; the black hand follows it to `to` */
  knob(t0: number, t1: number, to: Stop, o: { lag?: number; over?: number } = {}) {
    const lag = o.lag ?? 0.07;
    const f = this.stopF(to);
    this.evs.knob.push({ t0, t1, to: f, over: 0, settle: 0, antic: 0 });
    this.evs.black.push({ t0: t0 + lag, t1: t1 + lag, to: f, over: o.over ?? 0.03, settle: 0.5, antic: 0 });
    this.sort();
    return this;
  }
  tremble(hand: Hand, t0: number, t1: number, amp = 0.006) {
    this.trembles.push({ hand, t0, t1, amp });
    return this;
  }
  /** the red needle slams the stop pin at t (it must be at or past the end of the scale) and bounces */
  pin(t: number, amp = 0.05) {
    this.pins.push({ t, amp });
    return this;
  }
  private sort() {
    for (const k of ['red', 'black', 'knob'] as const) this.evs[k].sort((a, b) => a.t0 - b.t0);
  }

  private track(k: Hand | 'knob', t: number) {
    let v = 0;
    for (const e of this.evs[k]) {
      if (t < e.t0 - 0.3) break;
      if (e.t1 <= e.t0) {
        if (t >= e.t0) v = e.to;
        continue;
      }
      const u = move(t, e.t0, e.t1, { over: e.over, settle: e.settle, antic: e.antic });
      if (t >= e.t0 - 0.3) v = v + (e.to - v) * u;
    }
    return v;
  }
  /** where a hand points at t (fraction of the scale; includes tremble and pin bounce) */
  value(hand: Hand, t: number) {
    let v = this.track(hand, t);
    for (const tr of this.trembles) {
      if (tr.hand !== hand || t < tr.t0 || t > tr.t1) continue;
      const fade = clamp01((t - tr.t0) / 0.3);
      v += tr.amp * fade * (Math.sin(t * 23.0 + tr.t0) * 0.5 + Math.sin(t * 37.3 + 1.3) * 0.3 + Math.sin(t * 61.7 + 2.1) * 0.2);
    }
    if (hand === 'red') for (const p of this.pins) v -= p.amp * Math.abs(wobble(t, p.t, 7, 0.16));
    return Math.max(-0.04, Math.min(1.045, v));
  }
  /** the knob's index angle at t (radians from 12 o'clock, clockwise): the polite end at -KNOB_SWEEP/2 */
  knobAngle(t: number) {
    return -KNOB_SWEEP / 2 + this.track('knob', t) * KNOB_SWEEP;
  }

  update(t: number) {
    this.lastT = t;
    this.redPivot.rotation.z = -this.angleOf(this.value('red', t));
    this.blackPivot.rotation.z = -this.angleOf(this.value('black', t));
    this.knobPivot.rotation.z = -this.knobAngle(t);
    // a pin slam judders the case
    let j = 0;
    for (const p of this.pins) j += wobble(t, p.t, 18, 0.06) * 0.0015;
    this.body.position.x = j;
  }

  // ------------------------------------------------------------ anchors
  anchor(name: 'center' | 'hub' | 'face' | 'knob' | 'top' | 'bottom' | 'redTip' | 'blackTip' | 'legend') {
    const S = this.spec;
    const zf = S.d + 0.004;
    switch (name) {
      case 'center':
        return new THREE.Vector3(0, 0, S.d / 2);
      case 'hub':
        return new THREE.Vector3(S.pivot[0], S.pivot[1], zf);
      case 'face':
        return new THREE.Vector3(S.dial.x, S.dial.y, zf);
      case 'knob':
        return new THREE.Vector3(S.knob[0], S.knob[1], S.d + 0.022);
      case 'top':
        return new THREE.Vector3(0, S.h / 2, S.d / 2);
      case 'bottom':
        return new THREE.Vector3(0, -S.h / 2, S.d / 2);
      case 'legend':
        return new THREE.Vector3(S.pivot[0] + (S.legendAt ? S.legendAt[0] : 0), S.pivot[1] + (S.legendAt ? S.legendAt[1] : S.legendY), zf);
      case 'redTip':
      case 'blackTip': {
        const hand = name === 'redTip' ? 'red' : 'black';
        const a = this.angleOf(this.value(hand, this.lastT));
        const L = S.r * (hand === 'red' ? S.red : S.black);
        return new THREE.Vector3(S.pivot[0] + Math.sin(a) * L, S.pivot[1] + Math.cos(a) * L, zf);
      }
    }
  }
  stopPoint(stop: Stop, rFrac = 1) {
    const S = this.spec;
    const a = this.angleOf(this.stopF(stop));
    return new THREE.Vector3(S.pivot[0] + Math.sin(a) * S.r * rFrac, S.pivot[1] + Math.cos(a) * S.r * rFrac, S.d + 0.004);
  }
  /** where a hand's fingertips meet the knob's rim at t (world), the face normal and the knob's axis */
  knobGrip(t: number) {
    const S = this.spec;
    const a = this.knobAngle(t) + 70 * D2R;
    const r = S.knob[2];
    const local = new THREE.Vector3(S.knob[0] + Math.sin(a) * r, S.knob[1] + Math.cos(a) * r, S.d + 0.016);
    this.group.updateWorldMatrix(true, false);
    const pos = this.group.localToWorld(local);
    const q = new THREE.Quaternion();
    this.group.getWorldQuaternion(q);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    return { pos, normal, axis: normal.clone() };
  }

  // ------------------------------------------------------------ build
  private build(cin: Cinema, o: AlGaugeOpts) {
    const S = this.spec;
    const T = TONES[this.mode];
    const env = cin.envMap;
    const brass = new THREE.MeshPhysicalMaterial({ color: T.brass, metalness: 1, roughness: T.brassRough, envMap: env, envMapIntensity: 0.9, clearcoat: 0.2, clearcoatRoughness: 0.4 });
    const dark = new THREE.MeshPhysicalMaterial({ color: T.lacquer, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18, envMap: env, envMapIntensity: 0.35 });
    this.buildCase(S, T, env, brass, dark);
    // ---- the dial
    this.dial.position.set(S.pivot[0], S.pivot[1], S.d);
    this.body.add(this.dial);
    const faceTex = this.faceTexture(o.legend !== false);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex.tex, roughness: 0.7, metalness: 0, envMap: env, envMapIntensity: 0.06, transparent: S.case === 'board', alphaTest: S.case === 'board' ? 0.5 : 0 });
    const faceGeo = this.dialGeometry(S.dial, 0);
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(S.dial.x - S.pivot[0], S.dial.y - S.pivot[1], 0.001);
    this.dial.add(face);
    // the legend's red swatch: a stencil patch over the printed swatch
    if (faceTex.swatch) {
      // the glyph's own outline (a slim needle), in pivot-local metres
      const sw = faceTex.swatch;
      const shape = new THREE.Shape(sw.pts.map(([x, y]) => new THREE.Vector2(x, y)));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), this.redMaterial(T, env, true));
      m.position.set(0, 0, 0.0016);
      this.dial.add(m);
      this.stencils.push(m);
      this.dye(m);
    }
    this.buildHands(S, T, env, brass);
    // the bezel and the glass over the dial window
    if (o.glass !== false) this.buildGlass(S, env);
    this.buildKnob(S, T, env, brass, dark);
  }

  /** a dial window's outline in dial-window-local coordinates (centred) */
  private dialShape(D: FaceSpec['dial'], grow: number) {
    const s = new THREE.Shape();
    const w = D.w / 2 + grow, h = D.h / 2 + grow;
    if (D.shape === 'circle') {
      s.absarc(0, 0, w, 0, Math.PI * 2, false);
    } else if (D.shape === 'arch') {
      // a flat bottom and a semicircular top
      const r = w;
      s.moveTo(-w, -h);
      s.lineTo(w, -h);
      s.lineTo(w, h - r);
      s.absarc(0, h - r, r, 0, Math.PI, false);
      s.lineTo(-w, -h);
    } else {
      const r = Math.min(w, h) * 0.12;
      s.moveTo(-w + r, -h);
      s.lineTo(w - r, -h);
      s.quadraticCurveTo(w, -h, w, -h + r);
      s.lineTo(w, h - r);
      s.quadraticCurveTo(w, h, w - r, h);
      s.lineTo(-w + r, h);
      s.quadraticCurveTo(-w, h, -w, h - r);
      s.lineTo(-w, -h + r);
      s.quadraticCurveTo(-w, -h, -w + r, -h);
    }
    return s;
  }
  private dialGeometry(D: FaceSpec['dial'], grow: number) {
    const g = new THREE.ShapeGeometry(this.dialShape(D, grow), 64);
    // UVs: map the window's box to 0..1
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) / D.w + 0.5;
      uv[i * 2 + 1] = pos.getY(i) / D.h + 0.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }

  private redMaterial(T: Tones, env: THREE.Texture, flat = false) {
    // film: a light silver blade (the stencil dye colours it); live: enamelled red
    const col = this.mode === 'film' ? T.redBase : AL.reading;
    return flat
      ? new THREE.MeshBasicMaterial({ color: col })
      : new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: env, envMapIntensity: 0.35 });
  }

  /** the stencil dye on film (al-film's stencilDye: a misregistered transparent dye copy, a hair off the edges) */
  private dye(mesh: THREE.Mesh) {
    mesh.userData.stencil = 'reading';
    if (this.mode === 'film') stencilDye(mesh, 'reading', { density: 1 });
  }

  private buildCase(S: FaceSpec, T: Tones, env: THREE.Texture, brass: THREE.Material, dark: THREE.Material) {
    const B = this.body;
    if (S.case === 'roundWood') {
      // the parlour barometer: a turned oak ring around a brass bezel, a carved crest above, a pendant below for the knob
      const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture(T.wood, 3, true), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.3 });
      const woodStraight = new THREE.MeshPhysicalMaterial({ map: woodTexture(T.wood, 5), roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.3 });
      const R = S.dial.w / 2;
      const prof: [number, number][] = [
        [R + 0.006, S.d - 0.004], [R + 0.012, S.d + 0.004], [R + 0.03, S.d + 0.01], [R + 0.05, S.d + 0.006], [R + 0.058, S.d - 0.006],
        [R + 0.062, S.d - 0.02], [R + 0.066, 0.01], [R + 0.066, 0],
      ];
      const ring = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), 128), wood);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(S.dial.x, S.dial.y, 0);
      B.add(ring);
      // the back disc
      const back = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.062, R + 0.062, S.d - 0.006, 96), woodStraight);
      back.rotation.x = Math.PI / 2;
      back.position.set(S.dial.x, S.dial.y, (S.d - 0.006) / 2);
      B.add(back);
      // the pendant below: a rounded tablet holding the knob's brass plate
      const pend = new THREE.Shape();
      const pw = 0.075, ptop = S.dial.y - R - 0.03, pbot = -S.h / 2 + 0.01;
      pend.moveTo(-pw, ptop);
      pend.lineTo(pw, ptop);
      pend.quadraticCurveTo(pw + 0.01, (ptop + pbot) / 2, pw * 0.55, pbot + 0.03);
      pend.quadraticCurveTo(0, pbot - 0.02, -pw * 0.55, pbot + 0.03);
      pend.quadraticCurveTo(-pw - 0.01, (ptop + pbot) / 2, -pw, ptop);
      const pg = new THREE.ExtrudeGeometry(pend, { depth: S.d - 0.02, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 24 });
      const pm = new THREE.Mesh(pg, woodStraight);
      B.add(pm);
      // the crest above: a carved scroll (a lathe knob between two leaves)
      const crest = new THREE.Shape();
      const cy0 = S.dial.y + R + 0.045;
      crest.moveTo(-0.06, cy0 - 0.02);
      crest.quadraticCurveTo(-0.05, cy0 + 0.03, -0.012, cy0 + 0.045);
      crest.quadraticCurveTo(0, cy0 + 0.075, 0.012, cy0 + 0.045);
      crest.quadraticCurveTo(0.05, cy0 + 0.03, 0.06, cy0 - 0.02);
      crest.lineTo(-0.06, cy0 - 0.02);
      const cg = new THREE.ExtrudeGeometry(crest, { depth: S.d - 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3, curveSegments: 20 });
      B.add(new THREE.Mesh(cg, woodStraight));
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.012, 24, 16), brass);
      fin.position.set(0, cy0 + 0.06, S.d - 0.02);
      B.add(fin);
      // the knob's brass escutcheon
      const esc = new THREE.Mesh(new THREE.CylinderGeometry(S.knob[2] * 1.75, S.knob[2] * 1.8, 0.003, 64), brass);
      esc.rotation.x = Math.PI / 2;
      esc.position.set(S.knob[0], S.knob[1], S.d - 0.0);
      B.add(esc);
      return;
    }
    if (S.case === 'box' || S.case === 'roundSteel') {
      const steel = S.case === 'roundSteel' || this.face === 'dose';
      const mat = steel
        ? new THREE.MeshPhysicalMaterial({ color: this.face === 'dose' ? T.steel : '#2A2B2C', roughness: 0.45, metalness: 0.2, clearcoat: 0.35, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.4 })
        : dark;
      const shape = new THREE.Shape();
      const w = S.w / 2, h = S.h / 2, r = S.case === 'roundSteel' ? 0.03 : 0.012;
      shape.moveTo(-w + r, -h);
      shape.lineTo(w - r, -h);
      shape.quadraticCurveTo(w, -h, w, -h + r);
      shape.lineTo(w, h - r);
      shape.quadraticCurveTo(w, h, w - r, h);
      shape.lineTo(-w + r, h);
      shape.quadraticCurveTo(-w, h, -w, h - r);
      shape.lineTo(-w, -h + r);
      shape.quadraticCurveTo(-w, -h, -w + r, -h);
      // the dial window cut through the front
      const holePath = new THREE.Path(this.dialShape(S.dial, 0.004).getPoints(96).map((p) => new THREE.Vector2(p.x + S.dial.x, p.y + S.dial.y)));
      shape.holes.push(holePath);
      const g = new THREE.ExtrudeGeometry(shape, { depth: S.d - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 24 });
      B.add(new THREE.Mesh(g, mat));
      // the window's recess floor (behind the dial face)
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(S.w * 0.98, S.h * 0.98), mat);
      floor.position.z = 0.002;
      B.add(floor);
      // corner screws
      const screw = new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 20);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const m = new THREE.Mesh(screw, brass);
        m.rotation.x = Math.PI / 2;
        m.position.set(sx * (w - 0.014), sy * (h - 0.014), S.d);
        B.add(m);
      }
      if (this.face === 'lead') {
        // binding posts on top (a laboratory meter's terminals)
        for (const sx of [-0.07, 0.07]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.028, 24), brass);
          post.position.set(sx, h + 0.012, S.d * 0.55);
          B.add(post);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 24), dark);
          cap.position.set(sx, h + 0.03, S.d * 0.55);
          B.add(cap);
        }
      }
      if (this.face === 'dose') {
        // the carrying lugs and a probe socket
        for (const sx of [-1, 1]) {
          const lug = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 10, 24, Math.PI), brass);
          lug.position.set(sx * (w + 0.002), h - 0.03, S.d * 0.5);
          lug.rotation.set(0, Math.PI / 2, Math.PI / 2 * sx);
          B.add(lug);
        }
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 24), brass);
        sock.rotation.x = Math.PI / 2;
        sock.position.set(w - 0.04, -h + 0.04, S.d + 0.006);
        B.add(sock);
      }
      return;
    }
    if (S.case === 'board') {
      // the ship's clinometer: a teak board with a raised edge moulding
      const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture(T.wood, 11), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.3 });
      const shape = new THREE.Shape();
      const w = S.w / 2, h = S.h / 2, r = 0.03;
      shape.moveTo(-w + r, -h);
      shape.lineTo(w - r, -h);
      shape.quadraticCurveTo(w, -h, w, -h + r);
      shape.lineTo(w, h - r);
      shape.quadraticCurveTo(w, h, w - r, h);
      shape.lineTo(-w + r, h);
      shape.quadraticCurveTo(-w, h, -w, h - r);
      shape.lineTo(-w, -h + r);
      shape.quadraticCurveTo(-w, -h, -w + r, -h);
      const g = new THREE.ExtrudeGeometry(shape, { depth: S.d - 0.01, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 4, curveSegments: 16 });
      B.add(new THREE.Mesh(g, wood));
      // brass screws at the corners
      const screw = new THREE.CylinderGeometry(0.006, 0.006, 0.002, 20);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const m = new THREE.Mesh(screw, brass);
        m.rotation.x = Math.PI / 2;
        m.position.set(sx * (w - 0.025), sy * (h - 0.025), S.d);
        B.add(m);
      }
      return;
    }
    if (S.case === 'arch') {
      // the cathedral radio: a walnut gothic-arch cabinet, a fretwork grille over the speaker cloth
      const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture(T.wood, 17), roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2, envMap: env, envMapIntensity: 0.35 });
      const w = S.w / 2, h = S.h / 2;
      const shape = new THREE.Shape();
      shape.moveTo(-w, -h);
      shape.lineTo(w, -h);
      shape.lineTo(w, h * 0.15);
      shape.quadraticCurveTo(w * 0.98, h * 0.85, 0, h);
      shape.quadraticCurveTo(-w * 0.98, h * 0.85, -w, h * 0.15);
      shape.lineTo(-w, -h);
      // the grille opening (a pointed arch) and the dial window
      const gw = w * 0.62;
      const grille = new THREE.Path();
      grille.moveTo(-gw, 0.035);
      grille.lineTo(gw, 0.035);
      grille.lineTo(gw, h * 0.25);
      grille.quadraticCurveTo(gw * 0.95, h * 0.72, 0, h * 0.8);
      grille.quadraticCurveTo(-gw * 0.95, h * 0.72, -gw, h * 0.25);
      grille.lineTo(-gw, 0.035);
      shape.holes.push(grille);
      shape.holes.push(new THREE.Path(this.dialShape(S.dial, 0.004).getPoints(96).map((p) => new THREE.Vector2(p.x + S.dial.x, p.y + S.dial.y))));
      const g = new THREE.ExtrudeGeometry(shape, { depth: S.d - 0.01, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 4, curveSegments: 32 });
      B.add(new THREE.Mesh(g, wood));
      // speaker cloth behind the grille, and the fretwork bars (a sunburst of gothic tracery)
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(gw * 2, h * 0.85), new THREE.MeshStandardMaterial({ color: this.mode === 'film' ? '#6E6A64' : '#8A7558', roughness: 0.95, envMap: env, envMapIntensity: 0.1 }));
      cloth.position.set(0, h * 0.42 + 0.02, S.d * 0.5);
      B.add(cloth);
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.008, h * 0.72, 0.012), wood);
        bar.position.set(Math.sin(a) * 0.06, h * 0.42 + 0.02, S.d * 0.6);
        bar.rotation.z = -a * 0.6;
        B.add(bar);
      }
      // the floor behind the dial window
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(S.dial.w * 1.2, S.dial.h * 1.3), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.9 }));
      floor.position.set(S.dial.x, S.dial.y, S.d * 0.5);
      B.add(floor);
      // the second knob (tuning), to the left
      const k2 = new THREE.Mesh(new THREE.CylinderGeometry(S.knob[2], S.knob[2] * 1.08, 0.022, 40), dark);
      k2.rotation.x = Math.PI / 2;
      k2.position.set(-S.knob[0], S.knob[1], S.d + 0.011);
      B.add(k2);
      return;
    }
  }

  private buildHands(S: FaceSpec, T: Tones, env: THREE.Texture, brass: THREE.Material) {
    const L = S.r * S.red;
    // the red needle (THE READING): a long slim blade, an arrow tip, a crescent counterweight
    const rs = new THREE.Shape();
    const w0 = S.r * RED_W;
    rs.moveTo(-w0, 0);
    rs.lineTo(-w0 * 0.45, L * 0.86);
    rs.lineTo(-w0 * 2.4, L * 0.84);
    rs.lineTo(0, L);
    rs.lineTo(w0 * 2.4, L * 0.84);
    rs.lineTo(w0 * 0.45, L * 0.86);
    rs.lineTo(w0, 0);
    rs.lineTo(w0 * 0.7, -S.r * 0.16);
    rs.absarc(0, -S.r * 0.2, S.r * 0.06, -0.2, Math.PI + 0.2, true);
    rs.lineTo(-w0 * 0.7, -S.r * 0.16);
    rs.closePath();
    const isShip = this.face === 'ship';
    const red = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 0.0012, bevelEnabled: false, curveSegments: 16 }), this.redMaterial(T, env));
    this.redPivot.add(red);
    this.stencils.push(red);
    this.dye(red);
    if (isShip) {
      // the clinometer's pendulum bob: a 2 mm disc just proud of the red blade, under the black hand's plane (mv7: a
      // 6 mm disc from 3 mm stood through the black hand where the two crossed, collide/16.md row 8)
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(S.r * 0.07, S.r * 0.07, 0.002, 40), this.redMaterial(T, env));
      bob.rotation.x = Math.PI / 2;
      bob.position.set(0, L * 0.62, 0.0012);
      this.redPivot.add(bob);
      this.stencils.push(bob);
      this.dye(bob);
    }
    this.redPivot.position.z = 0.004;
    this.dial.add(this.redPivot);
    // the black hand (SAID ALOUD): a broad spade-tipped set-hand, in front
    const Lb = S.r * S.black;
    const bs = new THREE.Shape();
    const wb = S.r * 0.032;
    bs.moveTo(-wb * 0.6, 0);
    bs.lineTo(-wb * 0.45, Lb * 0.66);
    // the spade: a heart-shaped broad tip with a point
    bs.quadraticCurveTo(-wb * 3.4, Lb * 0.74, -wb * 1.6, Lb * 0.86);
    bs.quadraticCurveTo(-wb * 0.6, Lb * 0.92, 0, Lb);
    bs.quadraticCurveTo(wb * 0.6, Lb * 0.92, wb * 1.6, Lb * 0.86);
    bs.quadraticCurveTo(wb * 3.4, Lb * 0.74, wb * 0.45, Lb * 0.66);
    bs.lineTo(wb * 0.6, 0);
    bs.lineTo(wb * 0.5, -S.r * 0.12);
    bs.absarc(0, -S.r * 0.14, wb * 0.8, 0, Math.PI, true);
    bs.closePath();
    const blackMat = new THREE.MeshPhysicalMaterial({ color: T.blackHand, roughness: 0.3, metalness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.15, envMap: env, envMapIntensity: 0.5 });
    const black = new THREE.Mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.0014, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelSegments: 1, curveSegments: 16 }), blackMat);
    this.blackPivot.add(black);
    this.blackPivot.position.z = 0.0075;
    this.dial.add(this.blackPivot);
    // the hub: a brass dome over both arbors
    const hub = new THREE.Mesh(new THREE.SphereGeometry(S.r * 0.055, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), brass);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.0095;
    this.dial.add(hub);
  }

  private buildGlass(S: FaceSpec, env: THREE.Texture) {
    const D = S.dial;
    const holder = new THREE.Group();
    holder.position.set(D.x - S.pivot[0], D.y - S.pivot[1], 0);
    this.dial.add(holder);
    if (D.shape === 'circle') {
      const R = D.w / 2;
      // the brass bezel: lathe profile
      const prof: [number, number][] = [[R - 0.002, 0.004], [R - 0.001, 0.014], [R + 0.004, 0.018], [R + 0.012, 0.016], [R + 0.016, 0.008], [R + 0.016, -0.002]];
      const T = TONES[this.mode];
      const bezelMat = new THREE.MeshPhysicalMaterial({ color: this.face === 'today' ? '#BFC2C4' : T.brass, metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 1.0, clearcoat: 0.3, clearcoatRoughness: 0.3 });
      const bezel = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), 128), bezelMat);
      bezel.rotation.x = Math.PI / 2;
      holder.add(bezel);
      const glass = new THREE.Mesh(new THREE.SphereGeometry(R * 4, 64, 8, 0, Math.PI * 2, 0, Math.asin(R / (R * 4))), thinGlass(env, GLASS_ENV));
      glass.rotation.x = Math.PI / 2;
      glass.position.z = 0.016 - R * 4;
      glass.renderOrder = 5;
      holder.add(glass);
    } else {
      // a flat glass in the window, its edge in a thin brass frame
      const glass = new THREE.Mesh(this.dialGeometry(D, 0.002), thinGlass(env, GLASS_ENV));
      glass.position.z = 0.014;
      glass.renderOrder = 5;
      holder.add(glass);
      const T = TONES[this.mode];
      const frameMat = new THREE.MeshPhysicalMaterial({ color: T.brass, metalness: 1, roughness: 0.25, envMap: env, envMapIntensity: 0.9 });
      const outer = this.dialShape(D, 0.009);
      outer.holes.push(new THREE.Path(this.dialShape(D, 0.001).getPoints(96)));
      const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 32 }), frameMat);
      // (mv7) its back bevel clears the black hand's top (0.0093): at 0.009 the frame's lip cut the hand where it
      // swept under it (collide/16.md row 6)
      fr.position.z = 0.0115;
      holder.add(fr);
    }
    const sheen = new THREE.Mesh(this.dialGeometry(D, 0), new THREE.MeshBasicMaterial({ map: sheenTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.12 }));
    sheen.position.z = 0.0165;
    sheen.renderOrder = 6;
    holder.add(sheen);
  }

  private buildKnob(S: FaceSpec, T: Tones, env: THREE.Texture, brass: THREE.Material, dark: THREE.Material) {
    const [kx, ky, kr] = S.knob;
    this.knobPivot.position.set(kx, ky, S.d);
    this.body.add(this.knobPivot);
    // a knurled knob: a lathe body with ridges round the grip, a domed cap, an index line
    const ridges = 36;
    const grip = new THREE.CylinderGeometry(kr, kr * 1.04, 0.018, ridges * 4, 1);
    const pos = grip.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + 0.035 * Math.max(0, Math.cos(a * ridges));
      pos.setX(i, x * k);
      pos.setZ(i, z * k);
    }
    grip.computeVertexNormals();
    const knobMat = this.face === 'parlour' || this.face === 'ship' ? brass : dark;
    const g = new THREE.Mesh(grip, knobMat);
    g.rotation.x = Math.PI / 2;
    g.position.z = 0.011;
    this.knobPivot.add(g);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(kr * 0.98, 40, 10, 0, Math.PI * 2, 0, 0.6), knobMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.02 - kr * 0.98 * Math.cos(0.6);
    this.knobPivot.add(cap);
    const idx = new THREE.Mesh(new THREE.BoxGeometry(kr * 0.12, kr * 0.8, 0.002), new THREE.MeshBasicMaterial({ color: this.mode === 'film' ? '#EDEAE2' : '#F2EAD6' }));
    idx.position.set(0, kr * 0.45, 0.0212);
    this.knobPivot.add(idx);
    // the engraved plate under it: ALARM and its little scale (drawn, laid out with fit)
    const P = 512;
    const [cv, c] = mkCanvas(P, P);
    c.clearRect(0, 0, P, P);
    const plateR = kr * 2.05;
    const sc = P / (plateR * 2);
    c.translate(P / 2, P / 2);
    const ink = this.face === 'parlour' || this.face === 'ship' ? '#1A1714' : '#E8E4DA';
    c.strokeStyle = ink;
    c.fillStyle = ink;
    // ticks from the polite end (left) round to the truth (right): the knob turns clockwise for more ALARM
    for (let i = 0; i <= 10; i++) {
      const a = -KNOB_SWEEP / 2 + (KNOB_SWEEP * i) / 10;
      const r0 = kr * 1.18 * sc, r1 = kr * (i % 5 === 0 ? 1.42 : 1.32) * sc;
      c.lineWidth = i % 5 === 0 ? 5 : 3;
      c.beginPath();
      c.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0);
      c.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1);
      c.stroke();
    }
    const r = fitText(c, SHARED.gauge.knob, { x: -P * 0.3, y: P * 0.3, w: P * 0.6, h: P * 0.17 }, { id: `al-gauge/${this.face}/knob`, family: 'Big Shoulders Display', weight: 800, maxSize: 90, minSize: 20, upper: true, align: 'center', maxLines: 1, tracking: 0.12, padding: 4 });
    c.font = r.font;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${r.tracking}px`;
    for (const l of r.lines) c.fillText(l.text, l.x, l.y);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(plateR * 2, plateR * 2), new THREE.MeshStandardMaterial({ map: mkTexture(cv), transparent: true, roughness: 0.6, envMap: env, envMapIntensity: 0.2, depthWrite: false }));
    plate.position.set(kx, ky, S.d + 0.0035);
    plate.renderOrder = 2;
    this.body.add(plate);
    void T;
  }

  // ------------------------------------------------------------ the face (canvas)
  private faceTexture(legend: boolean) {
    const S = this.spec;
    const T = TONES[this.mode];
    const D = S.dial;
    const PX = 2048 / Math.max(D.w, D.h); // px per metre
    const W = Math.round(D.w * PX), H = Math.round(D.h * PX);
    const [cv, c] = mkCanvas(W, H);
    // pivot in canvas px
    const px = (S.pivot[0] - D.x) * PX + W / 2;
    const py = H / 2 - (S.pivot[1] - D.y) * PX;
    const at = (a: number, r: number): [number, number] => [px + Math.sin(a) * r * PX, py - Math.cos(a) * r * PX];
    // ---- the ground: enamel with a faint mottle and age at the edge (brass for the ship's arc plate)
    const ship = this.face === 'ship';
    if (ship) {
      c.clearRect(0, 0, W, H);
      // a brass arc plate: a band under the scale, and a disc at the pivot
      const g = c.createLinearGradient(0, 0, W, H);
      const b = this.mode === 'film' ? ['#CFCAC0', '#A9A49B', '#D8D3CA'] : ['#D8B970', '#A88A44', '#E4C882'];
      g.addColorStop(0, b[0]);
      g.addColorStop(0.5, b[1]);
      g.addColorStop(1, b[2]);
      c.fillStyle = g;
      c.beginPath();
      // the brass band carries the scale and, outside it, the stops
      const ra = (S.rl > S.r ? S.r * 1.36 : S.r * 1.07) * PX, rb = S.r * 0.72 * PX;
      const A0 = (S.a1 - 6) * D2R, A1 = (360 - S.a1 + 6) * D2R;
      // canvas angles: our angle a (from 12, clockwise) → canvas angle a - 90°
      c.arc(px, py, ra, A0 - Math.PI / 2, A1 - Math.PI / 2, false);
      c.arc(px, py, rb, A1 - Math.PI / 2, A0 - Math.PI / 2, true);
      c.closePath();
      c.fill();
      c.beginPath();
      c.arc(px, py, S.r * 0.12 * PX, 0, Math.PI * 2);
      c.fill();
      // (sweep 8) the instrument maker's plate under the title and legend: they straddled the band's inner edge, and
      // THE SHIP · 1912 ran dark on the dark teak (metres from the pivot, y up)
      const pl = SHIP_PLATE;
      c.beginPath();
      c.roundRect(px + pl.x0 * PX, py - pl.y0 * PX, (pl.x1 - pl.x0) * PX, (pl.y0 - pl.y1) * PX, pl.r * PX);
      c.fill();
      c.strokeStyle = this.mode === 'film' ? 'rgba(40,36,30,0.55)' : 'rgba(70,50,20,0.6)';
      c.lineWidth = 0.0012 * PX;
      c.stroke();
    } else {
      c.fillStyle = T.enamel;
      c.fillRect(0, 0, W, H);
      const img = c.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y += 1) {
        for (let x = 0; x < W; x += 1) {
          const n = vnoise2(x / 90, y / 90, 4) * 0.6 + vnoise2(x / 14, y / 14, 5) * 0.4;
          const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2);
          const edge = Math.max(0, Math.hypot(dx, dy) - 0.75) * 0.25;
          const k = 1 - (n - 0.5) * 0.05 - edge;
          const i = (y * W + x) * 4;
          img.data[i] *= k;
          img.data[i + 1] *= k * (this.mode === 'live' ? 0.995 : 1);
          img.data[i + 2] *= k * (this.mode === 'live' ? 0.98 : 1);
        }
      }
      c.putImageData(img, 0, 0);
    }
    c.strokeStyle = T.ink;
    c.fillStyle = T.ink;
    const stops = this.words.stops as readonly string[];
    const N = stops.length;
    const fOf = (i: number) => S.stopF?.[i] ?? i / (N - 1);
    const A = (f: number) => (S.a0 + (S.a1 - S.a0) * f) * D2R;
    // ---- the scale: a double rule, major ticks at the stops, minor ticks between
    const arcStroke = (r: number, lw: number) => {
      c.lineWidth = lw;
      c.beginPath();
      const steps = 120;
      for (let i = 0; i <= steps; i++) {
        const [x, y] = at(A(i / steps), r);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    };
    arcStroke(S.r * 1.0, S.r * PX * 0.012);
    arcStroke(S.r * 0.94, S.r * PX * 0.006);
    // the truth's end: a hatched band between the last two stops (no colour: only the red needle is red)
    {
      const fA = fOf(N - 2), fB = 1.0;
      c.save();
      c.beginPath();
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const [x, y] = at(A(fA + ((fB - fA) * i) / steps), S.r * 1.0);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const [x, y] = at(A(fA + ((fB - fA) * i) / steps), S.r * 0.94);
        c.lineTo(x, y);
      }
      c.closePath();
      c.clip();
      c.lineWidth = S.r * PX * 0.006;
      c.strokeStyle = T.hatch;
      for (let k = -W; k < W * 2; k += S.r * PX * 0.025) {
        c.beginPath();
        c.moveTo(k, 0);
        c.lineTo(k + H, H);
        c.stroke();
      }
      c.restore();
      c.strokeStyle = T.ink;
    }
    const minorPer = this.face === 'radio' ? 0 : 4;
    for (let i = 0; i < N; i++) {
      const [x0, y0] = at(A(fOf(i)), S.r * 0.9);
      const [x1, y1] = at(A(fOf(i)), S.r * 1.06);
      c.lineWidth = S.r * PX * 0.016;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      if (i < N - 1 && minorPer) {
        for (let k = 1; k <= minorPer; k++) {
          const f = fOf(i) + ((fOf(i + 1) - fOf(i)) * k) / (minorPer + 1);
          const [a0x, a0y] = at(A(f), S.r * 0.94);
          const [a1x, a1y] = at(A(f), S.r * 1.03);
          c.lineWidth = S.r * PX * 0.006;
          c.beginPath();
          c.moveTo(a0x, a0y);
          c.lineTo(a1x, a1y);
          c.stroke();
        }
      }
    }
    if (this.face === 'radio') {
      // the tuning dial's fine percent ticks, every 5
      for (let p = 0; p <= 100; p += 5) {
        if ([0, 10, 25, 50, 75, 100].includes(p)) continue;
        const [a0x, a0y] = at(A(p / 100), S.r * 0.94);
        const [a1x, a1y] = at(A(p / 100), S.r * 1.02);
        c.lineWidth = S.r * PX * 0.007;
        c.beginPath();
        c.moveTo(a0x, a0y);
        c.lineTo(a1x, a1y);
        c.stroke();
      }
    }
    // ---- the stop labels: one size for the whole dial (as a real dial is lettered)
    const span = Math.abs(S.a1 - S.a0) * D2R;
    const gaps = stops.map((_, i) => {
      const f = fOf(i);
      const prev = i > 0 ? f - fOf(i - 1) : Infinity;
      const next = i < N - 1 ? fOf(i + 1) - f : Infinity;
      return Math.min(prev, next) * span;
    });
    const bandH = S.r * (this.face === 'radio' ? 0.2 : 0.22) * PX;
    let size = Infinity;
    const fits = stops.map((s, i) => {
      const budget = this.spec.labels === 'upright' ? Math.min(gaps[i] * S.rl * 0.95, S.r * 0.5) * PX : gaps[i] * S.rl * 0.92 * PX;
      const r = fitText(c, s, { x: 0, y: 0, w: budget, h: bandH }, { id: `al-gauge/${this.face}/stop-${i}`, family: 'Big Shoulders Display', weight: 800, maxSize: S.r * PX * 0.11, minSize: 12, upper: true, maxLines: 2, lineHeight: 0.95, tracking: 0.04, padding: 2 });
      size = Math.min(size, r.size);
      return r;
    });
    if (this.spec.labels === 'upright') {
      // one size for the dial, from the roomier labels (the crowded ones shrink on their own)
      const sizes = fits.map((f) => f.size).sort((p, q) => p - q);
      size = sizes[Math.floor(sizes.length / 2)];
    }
    for (let i = 0; i < N; i++) {
      const lines = fits[i].lines.map((l) => l.text);
      const f = fOf(i);
      const a = A(f);
      c.font = `800 ${size}px "Big Shoulders Display"`;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
      lines.forEach((ln, li) => {
        // inside the scale the lines stack inward; outside it (rl > r) they stack outward, the last line nearest the scale
        // (on the lower half of a dial the letters are turned to read upright, so "inward" is up the page: the
        // stacking flips there too, and the first line stays on top)
        const upright = Math.abs(((a / D2R + 540) % 360) - 180) < 75;
        const k = upright ? li : lines.length - 1 - li;
        const rr = S.rl > S.r ? S.rl + ((lines.length - 1 - k) * size * 0.98) / PX : S.rl - (k * size * 0.98) / PX;
        if (this.spec.labels === 'upright') {
          // upright numerals: crowded ones (0% beside 10%) letter a little smaller than the rest
          const own = Math.min(size, fits[i].size);
          c.font = `800 ${own}px "Big Shoulders Display"`;
          const rU = S.rl > S.r ? S.rl + (own * 0.55) / PX + (li * own) / PX : S.rl - (own * 0.4) / PX - (li * own) / PX;
          const [x, y] = at(a, rU);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(ln, x, y);
        } else {
          this.arcText(c, ln, px, py, rr * PX, a, size, upright);
        }
      });
    }
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    // ---- the title and the era
    const title = this.words.title + (this.words.era ? ` · ${this.words.era}` : '');
    {
      const at = S.titleAt;
      const tw = (at ? at[2] : S.rl * 1.05) * PX;
      const th = (at ? at[2] * 0.42 : S.r * 0.16) * PX;
      const cx = px + (at ? at[0] : 0) * PX;
      const cy = py - (at ? at[1] : S.titleY) * PX;
      const r = fitText(c, title, { x: cx - tw / 2, y: cy - th / 2, w: tw, h: th }, { id: `al-gauge/${this.face}/title`, family: 'Fraunces', weight: 600, italic: true, maxSize: at ? th * 0.45 : th, minSize: 10, maxLines: at ? 2 : 1, padding: 2 });
      c.font = r.font;
      // (sweep 9) broken over two lines, the title's separator ends the first line: drop it and re-centre that line
      // (it threw the rows 15 px off each other's centre: "THE SHIP ·" over "1912")
      for (const l of r.lines) {
        const text = r.lines.length > 1 ? l.text.replace(/\s*·\s*$/, '') : l.text;
        const dx = text === l.text ? 0 : (c.measureText(l.text).width - c.measureText(text).width) / 2;
        c.fillText(text, l.x + dx, l.y);
      }
    }
    if (S.noteR && 'note' in this.words) {
      // whose numbers these are, lettered along the top of the scale (every AI number on screen names who said it)
      const note = (this.words as { note: string }).note.toUpperCase();
      const span = (S.a1 - S.a0) * D2R * 1.05;
      const r = fitText(c, note, { x: 0, y: 0, w: span * S.noteR * PX, h: S.r * 0.16 * PX }, { id: `al-gauge/${this.face}/note`, family: 'Big Shoulders Display', weight: 800, upper: true, maxSize: S.r * 0.13 * PX, minSize: 8, maxLines: 1, padding: 1, tracking: 0.05 });
      this.arcText(c, note, px, py, S.noteR * PX, 0, r.size, true);
    }
    // ---- the legend: a red needle glyph + THE READING, a black spade glyph + SAID ALOUD
    let swatch: { pts: [number, number][] } | undefined;
    if (legend) {
      const at = S.legendAt;
      const lw = (at ? at[2] : S.rl * 0.95) * PX;
      const lh = (at ? at[2] * 0.15 : S.r * 0.085) * PX;
      const cy = py - (at ? at[1] : S.legendY) * PX;
      const lx = px + (at ? at[0] : 0) * PX;
      const rows = [SHARED.gauge.red, SHARED.gauge.black];
      const fitsL = rows.map((s, i) => fitText(c, s, { x: 0, y: 0, w: lw * 0.68, h: lh }, { id: `al-gauge/${this.face}/legend-${i}`, family: 'Big Shoulders Display', weight: 800, upper: true, maxSize: lh, minSize: 8, maxLines: 1, padding: 1, tracking: 0.06 }));
      const ls = Math.min(...fitsL.map((f) => f.size));
      c.font = `800 ${ls}px "Big Shoulders Display"`;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ls * 0.06}px`;
      const glyphW = ls * 1.9;
      const widest = Math.max(...rows.map((s) => c.measureText(s.toUpperCase()).width));
      const x0 = lx - (glyphW + ls * 0.4 + widest) / 2;
      rows.forEach((s, i) => {
        const y = cy + (i - 0.5) * ls * 1.25;
        // the glyph
        if (i === 0) {
          // a slim red needle (printed grey; the stencil patch dyes it)
          c.fillStyle = this.mode === 'film' ? '#8E8A82' : AL.reading;
          const poly: [number, number][] = [
            [x0, y - ls * 0.08], [x0 + glyphW * 0.78, y - ls * 0.06], [x0 + glyphW * 0.74, y - ls * 0.22], [x0 + glyphW, y],
            [x0 + glyphW * 0.74, y + ls * 0.22], [x0 + glyphW * 0.78, y + ls * 0.06], [x0, y + ls * 0.08],
          ];
          c.beginPath();
          poly.forEach(([x, yy], k) => (k ? c.lineTo(x, yy) : c.moveTo(x, yy)));
          c.closePath();
          c.fill();
          // the stencil patch takes the same outline, a hair larger (canvas px → pivot-local metres, y up)
          const gx = x0 + glyphW / 2;
          swatch = { pts: poly.map(([x, yy]) => [(gx + (x - gx) * 1.08 - px) / PX, (py - (y + (yy - y) * 1.25)) / PX] as [number, number]).reverse() };
        } else {
          c.fillStyle = T.ink;
          c.beginPath();
          c.moveTo(x0, y - ls * 0.1);
          c.lineTo(x0 + glyphW * 0.55, y - ls * 0.08);
          c.quadraticCurveTo(x0 + glyphW * 0.6, y - ls * 0.42, x0 + glyphW * 0.8, y - ls * 0.2);
          c.lineTo(x0 + glyphW, y);
          c.lineTo(x0 + glyphW * 0.8, y + ls * 0.2);
          c.quadraticCurveTo(x0 + glyphW * 0.6, y + ls * 0.42, x0 + glyphW * 0.55, y + ls * 0.08);
          c.lineTo(x0, y + ls * 0.1);
          c.closePath();
          c.fill();
        }
        c.fillStyle = T.ink;
        c.textBaseline = 'middle';
        c.fillText(s.toUpperCase(), x0 + glyphW + ls * 0.4, y + ls * 0.04);
        c.textBaseline = 'alphabetic';
      });
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    }
    // ---- the pivot's bushing ring
    c.lineWidth = S.r * PX * 0.008;
    c.beginPath();
    c.arc(px, py, S.r * 0.085 * PX, 0, Math.PI * 2);
    c.stroke();
    return { tex: mkTexture(cv), swatch };
  }

  /** letters along an arc centred on angle a (from 12 o'clock, clockwise); upper = letters' tops face out */
  private arcText(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, r: number, a: number, size: number, upper: boolean) {
    c.font = `800 ${size}px "Big Shoulders Display"`;
    const track = size * 0.04;
    const widths = [...s].map((ch) => c.measureText(ch).width + track);
    const total = widths.reduce((p, q) => p + q, 0) - track;
    const rr = upper ? r : r - size * 0.75;
    let ang = a + (upper ? -1 : 1) * (total / 2 / rr);
    const savedAlign = c.textAlign;
    const savedBase = c.textBaseline;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    for (let i = 0; i < s.length; i++) {
      const w = widths[i];
      const mid = ang + (upper ? 1 : -1) * ((w - track) / 2 / rr);
      c.save();
      c.translate(cx + Math.sin(mid) * rr, cy - Math.cos(mid) * rr);
      c.rotate(upper ? mid : mid + Math.PI);
      c.fillText(s[i], 0, upper ? 0 : size * 0.75);
      c.restore();
      ang += (upper ? 1 : -1) * (w / rr);
    }
    c.textAlign = savedAlign;
    c.textBaseline = savedBase;
  }
}

export type AlGaugeRow = Awaited<ReturnType<typeof AlGauge.row>>;
