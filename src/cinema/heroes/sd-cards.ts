import * as THREE from 'three';
import type { Cinema, SubFrame } from '../cinema.ts';
import { CARDS_FRAG, CARDS_VERT } from './sd-cards-glsl.ts';
import { CARD_H, CARD_W, farGeometry, nearGeometry } from './sd-cards-geo.ts';
import { CLEAR, DOWN, EMPTY, INK, INK_HEX, Picture, SEAL_INKS, solid, type Ink } from './sd-cards-picture.ts';
import { SD } from '../songs/shut/palette.ts';
import { SDL_U } from './sd-stadium-light.ts';
import { bowlPoint, SEATS } from './sd-stadium-map.ts';
const SEATS_DEFAULT = () => SEATS as unknown as SeatMapLike;
import { seatVisibility } from './sd-stadium-parts.ts';

export { CLEAR, DOWN, EMPTY, INK, INK_HEX, Picture, SEAL_INKS, solid, type Ink };
export { CARD_W, CARD_H };

/**
 * THE CARD SECTION (No. 18 "Shut It Down"; builder B owns it; everyone builds on it). A two-sided card in every
 * one of the bowl's 100,000 seats, held by its fan: matte card stock 40 × 30 cm, bowed, each at its own tilt in a
 * pair of hands, the seat number stencilled on the side the fan sees; the fans in their own clothes (jackets,
 * hoods, beanies, caps, rain ponchos, scarves), seated or standing, arms that raise, lower and flip the card.
 * Never a screen of pixels: the gaps between cards and the heads between them show at every scale, the aisles
 * and the seam between tiers run through every picture, and the imperfections are there, deterministic per seat
 * (latecomers, a wrong colour now and then, an upside-down card showing its stencilled back, a child holding it
 * sideways, empty seats).
 *
 * API (stable; it only grows):
 *
 *   const cards = CardSection.shared(ctx.cin);                   // setup: THE film's one instance (over A's SEATS)
 *   cards.attach(ctx.group);                                     // update: every sub-frame, before cards.update
 *   (new CardSection(SEATS) still works, but every instance holds 100,000 fans: share it)
 *
 *   // STUNT PROGRAMS: a picture at seat resolution over a region of the bowl (sd-cards-picture.ts for the helpers)
 *   const FAR = { u0: 0.16, u1: 0.34, from: cardsEye(0.25) };            // region: a slice of the bowl (u wraps; v0/v1;
 *                                                                   // tiers; secs), read straight from `from`
 *   const chant = cards.picture(FAR, (p) => p.fill(INK.red).text(SHARED.chant, { x: 2, y: 2, w: p.w - 4, h: p.h - 4 },
 *                                                       INK.white, { id: 'chorus1/chant' }));
 *
 *   // per SUB-frame (state is computed once per output frame, from sub.frameT; motion runs on sub.t):
 *   cards.update(cin, sub, {
 *     base: DOWN,                                                   // what every seat shows before any layer
 *     layers: [                                                     // in time order; each one flips the seats it
 *       { t0: T.shut, region: FAR, picture: chant, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.6 } },
 *       { t0: T.echo, ink: INK.red, flip: { kind: 'round', from: 0.5, dur: 0.9, both: true } },   // whole bowl
 *       { t0: T.dies, ink: INK.black, flip: { kind: 'cut' } },
 *       { t0: T.x, fn: (seat) => myInk(seat) },                     // per-seat ink function (CLEAR = keep below)
 *       { t0: T.y, region: R, picture: (t) => frames[...] },        // animated pictures (only changed cards flip)
 *     ],
 *     waves: [cards.wave(t0, 0.25, { laps: 3, ink: INK.sea, band: 0.04 })],   // the stadium wave (up to 4 at once)
 *     up: cards.holdersUp(0.25, t0, dur),                           // a fraction of the seats with cards up (D)
 *     stand: cards.standing(1, t0, 1.2),                            // a fraction of the fans standing
 *     missing: [seatIndex(37, 12, 9)],                              // nobody in these seats (C's one empty seat)
 *     down: [i],                                                    // these keep their cards on the lap (foregrounds)
 *     fillEmpty: t,                                                 // the stray empty seats fill at t (C's pre2)
 *     lights: { torches, level },                                   // extra torches, a light multiplier (A's banks light
 *                                                                   // the cards through SDL_U by themselves)
 *     eye,                                                          // the level-of-detail centre (default: camera)
 *   });
 *
 *   Flip kinds (each seat's delay from the layer's t0): cut (a human ±jitter), ripple (from a picture point, reaching
 *   the farthest seat after dur), wipe (left/right/up/down), rows (row by row), ring (by angle round a picture
 *   point: a ring closing seat by seat), scatter, round (round the bowl by u from `from`: the echo), world (from a
 *   world point at `speed` m/s). Layer `ink: DOWN` lowers the cards; `ink: EMPTY` is never needed (use missing).
 *   Only cards whose ink changes flip; a flip turns the card about the line through its two grips (a rock past
 *   flat, a settle), the ink changing as it passes edge-on.
 *
 *   Frames & helpers: cards.picture(region, paint) · cards.regionMap(region) (seat list, picture coords, size) ·
 *   cards.regionCentre(region) (world) · cards.seatCard(i, t) (where a card is: centre, normal; for close shots and
 *   contact) · cards.inkAt(i) (the ink a seat shows after the last update) · cards.wave · cards.holdersUp ·
 *   cards.standing · cardsEye(uCentre) (the money shot's reading point: the opposite stand's camera platform).
 *
 * Level of detail: within `nearDist` (18 m) of the eye up to `maxNear` (3200) seats are drawn with sculpted fans
 * (hands round the card's edge, sleeves, hair and hats, the stencilled seat number); the rest as simple fans.
 * Each of the 100 sections is its own frustum-culled draw.
 */

export interface SeatMapLike {
  count: number;
  /** the seat pan's centre, metres, ×3 */
  pos: Float32Array;
  /** facing the field: forward = (sin yaw, 0, cos yaw) */
  yaw: Float32Array;
  sec: ArrayLike<number>;
  row: ArrayLike<number>;
  col: ArrayLike<number>;
  tier: ArrayLike<number>;
  u: Float32Array;
  v: Float32Array;
}

/** a region of the bowl; omitted fields = all of it */
export interface Region {
  /** u range round the bowl (wraps: u0 0.9, u1 0.1 is the north end) */
  u0?: number;
  u1?: number;
  v0?: number;
  v1?: number;
  tiers?: number[];
  /** sections (1–100) */
  secs?: number[];
  /** read straight from this point (the picture is pre-distorted for it); omitted = plain (u, rows) */
  from?: THREE.Vector3Like;
  /**
   * the picture IS this camera's frame: the region keeps the seats (of its u/v range) that this camera sees, and a
   * seat's picture cell is where it lands in the frame (x across, y down; the sky and the pitch are cells with no
   * seats). Lay a picture out for one shot (9:16's slices) so every band spans the same width on screen. Overrides
   * `from`; with `gaps: false` the rows close up as usual.
   */
  view?: { pos: THREE.Vector3Like; target: THREE.Vector3Like; fov: number; aspect: number };
  /**
   * false: close the promenade and the balcony (rows by rank: the picture runs on across the gaps, which then
   * read as seams); default true (the gaps are holes in the picture, as in physical space)
   */
  gaps?: boolean;
  /**
   * leave out every seat of this other region: two regions whose u ranges overlap (9:16's far stand is what its
   * camera sees, which reaches past the slice the rest of the bowl is cut around) then never paint the same seat, so
   * a later layer on one can't overwrite the other's picture (chorus 1's third chant lost the T of SHUT and of IT to
   * the bowl's red echo in 9:16, 64.8-67.0)
   */
  notIn?: Region;
  /** a name for caching and QA */
  name?: string;
}

export type Flip =
  /**
   * every card at once (± jitter). `snap`: no turn at all: the new ink shows whole from the first output frame whose
   * frame time reaches the layer's t0 (a flip timed to a camera cut: a turned card shows its new face only ≈0.04 s in,
   * so a cut flip on a cut half-turns the frame before it; v1's DIES, the cut-frame audit's 35.267)
   */
  | { kind: 'cut'; jitter?: number; snap?: boolean }
  | { kind: 'ripple'; at?: [number, number]; dur: number; jitter?: number }
  | { kind: 'wipe'; dir: 'right' | 'left' | 'up' | 'down'; dur: number; jitter?: number }
  | { kind: 'rows'; dir?: 'up' | 'down'; dur: number }
  | { kind: 'ring'; at: [number, number]; dur: number; from?: number; ccw?: boolean }
  | { kind: 'scatter'; dur: number }
  | { kind: 'round'; from: number; dur: number; both?: boolean; jitter?: number }
  | { kind: 'world'; at: THREE.Vector3Like; speed: number; jitter?: number };

export interface Layer {
  t0: number;
  region?: Region;
  picture?: Picture | ((t: number) => Picture);
  ink?: Ink;
  fn?: (seat: number) => Ink;
  flip?: Flip;
  /** no wrong colours in this layer (text that must read clean) */
  clean?: boolean;
  /** latecomers off (a hard cut that must land on one frame, e.g. DIES) */
  tight?: boolean;
  /** seed for this layer's per-seat randomness (default from t0) */
  seed?: number;
}

export interface Wave {
  t0: number;
  /** laps per second */
  speed: number;
  /** where it starts (u) */
  startU: number;
  laps: number;
  /** how high the fans rise (0..1) */
  amp: number;
  /** how long a seat is up (s, gaussian width) */
  width: number;
  /** +1 clockwise (u increasing), −1 back */
  dir: number;
  /** how far round it runs (fraction of a lap from startU; default 1: the whole way) */
  span: number;
  /** cards in the passing band flip to this ink and back (optional) */
  ink?: Ink;
  /** the ink band's width (u) */
  band: number;
}

export interface Ramp {
  from: number;
  to: number;
  t0: number;
  dur: number;
  /** each seat's own threshold in 0..1 (a seat is up while the ramp is past it); default a hash of the seat, so a
   *  fraction is a random scatter. The quarter's grid (quarter.ts › QUARTER_GRID) passes its own */
  thr?: ArrayLike<number>;
}

/**
 * The cards and fans are lit by A's stadium (its floodlight banks and extra lights through SDL_U: whatever the
 * stadium's pose() and setExtraLights() set, the cards follow, so a bank switching off darkens them). On top:
 */
export interface CardLights {
  /** phone torches close by (D's quarter), beyond the stadium's 12 extra lights: intensity is irradiance at 1 m */
  torches?: { pos: THREE.Vector3Like; color?: THREE.ColorRepresentation; intensity: number }[];
  /** a multiplier on everything the cards and fans receive (default 1) */
  level?: number;
  /**
   * a close's lighter jacket mix (0..1, default 0): this share of the fans in the three darkest jackets (~41% of the
   * crowd) wear one of the lighter ones instead, so the gaps between the cards read as people, not black crosses.
   * Wides keep 0 (there the dark grout between the cards is what makes a picture read as cards); set per shot
   */
  cloth?: number;
  /**
   * a close's scale on the held card's shadow on its holder and the row in front's on the lap (default 1, the wides'
   * dark grout). In a close the card at the face shades the face and the upper chest, not the whole body
   */
  shade?: number;
  /**
   * a close's soft fill on the fans (irradiance, default 0): the lit bowl's bounce from the pitch side, so the bodies
   * and hands in the gaps between the cards show their colours instead of black under one bank. Wides keep 0
   */
  fill?: number;
  /** the light left on the fans alone, the cards keeping theirs (default 1): the quarter's dark (quarter.ts ›
   *  QUARTER_GRID.fans), where the raised cards are the picture and the crowd between them must not read as speckle */
  fans?: number;
}

export interface CardFrame {
  layers?: Layer[];
  base?: Ink;
  waves?: Wave[];
  up?: Ramp;
  stand?: Ramp;
  missing?: number[];
  /** these seats keep their cards down on the lap (a fan in the foreground of a close camera, so the lens sees past) */
  down?: number[];
  fillEmpty?: number;
  lights?: CardLights;
  eye?: THREE.Vector3Like;
  /** how much people move (0..1, default 1) */
  life?: number;
  /** a camera inside the crowd: the fans by the lens are dark shapes (0..1, default 0; sd-cards-glsl › FAN_NEAR_DARK) */
  nearDark?: number;
  /** a close in front of the crowd: the fans within [m, fade m] of the lens hold a raised card at the chest, their faces
   *  seen over it (sd-cards-glsl › CHEST_HOLD; default none: at the face, as a stunt holds them) */
  chestNear?: [number, number];
}

export interface CardOpts {
  env?: THREE.Texture;
  nearDist?: number;
  maxNear?: number;
  /** stray empty seats (fraction, default 0.005) */
  empty?: number;
  /** latecomers (fraction, default 0.012) */
  late?: number;
  /** wrong colours per layer (fraction, default 0.002) */
  wrong?: number;
}

/**
 * The grade for any shot where the cards read (paper under floodlight, nothing glows): little bloom and halation
 * (a veil of glow over thousands of white cards washes the red to salmon) and a touch more saturation (the filmic
 * curve desaturates the stunt's spot colours). `Object.assign(cin.grade, CARD_GRADE)` then adjust.
 */
export const CARD_GRADE = { exposure: 0.95, bloom: 0.12, halation: 0.05, saturation: 1.3, contrast: 1.12 };

const FLIP_DUR = 0.2;
/** a `snap` cut's change is dated this far back, so the shader draws it as a flip long done (past FLIP_DUR + 0.6) */
const SNAP_AGE = FLIP_DUR + 0.7;
const RAISE_DUR = 0.42;
const HOLD = 0.76;
const STATE_W = 512;

/** the same integer hash as the shader's hs() */
export function hs(id: number, k: number) {
  let x = (Math.imul(id >>> 0, 747796405) + Math.imul(k >>> 0, 2891336453 | 0) + 12345) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 2246822519 | 0) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 3266489917 | 0) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967295;
}

interface RegionMap {
  idx: Int32Array;
  /** picture coords 0..1 (x right, y down) */
  px: Float32Array;
  py: Float32Array;
  /** seats across and rows down (one picture cell per seat) */
  w: number;
  h: number;
  /** a cell's apparent height / width */
  aspect: number;
  centre: THREE.Vector3;
}

const lin = (c: THREE.ColorRepresentation) => new THREE.Color(c);

/**
 * The money shot's reading point for a stand centred on u: the opposite stand's camera platform (A's
 * VIEWS.opposite default: v 0.36, 2.2 m over the seats). Pass it as a region's `from` so the picture reads
 * straight from there.
 */
export function cardsEye(uCentre: number, out = new THREE.Vector3()) {
  return bowlPoint(uCentre + 0.5, 0.36, 2.2, out);
}

const SHARED_CARDS = new WeakMap<object, CardSection>();

export class CardSection {
  /**
   * THE FILM's ONE card section (built once, on first call, for this Cinema): every section shares it and re-parents
   * it into its own group each update (`cards.attach(ctx.group)`); 100,000 fans exist once in memory. Pictures and
   * region names belong to their section (prefix region names with your section id: the region cache is shared).
   */
  static shared(cin: Cinema): CardSection {
    let c = SHARED_CARDS.get(cin);
    if (!c) {
      c = new CardSection(SEATS_DEFAULT());
      SHARED_CARDS.set(cin, c);
    }
    return c;
  }
  static async get(cin: Cinema): Promise<CardSection> {
    return CardSection.shared(cin);
  }
  /** move the shared card section into the section on screen (cheap; call every update) */
  attach(group: THREE.Object3D) {
    if (this.group.parent !== group) group.add(this.group);
  }

  readonly group = new THREE.Group();
  readonly uniforms: Record<string, THREE.IUniform>;
  readonly farMat: THREE.ShaderMaterial;
  readonly nearMat: THREE.ShaderMaterial;
  private stateData: Float32Array;
  private stateTex: THREE.DataTexture;
  private prev: Uint8Array;
  private cur: Uint8Array;
  private chg: Float32Array;
  private flips: Uint16Array;
  private nearFlag: Uint8Array;
  private near: THREE.Mesh;
  private chunks: { mid: THREE.Mesh; far: THREE.Mesh; sphere: THREE.Sphere }[] = [];
  private nearGeo: THREE.InstancedBufferGeometry;
  private nearSeat: THREE.InstancedBufferAttribute;
  private nearInfo: THREE.InstancedBufferAttribute;
  private nearVis!: THREE.InstancedBufferAttribute;
  private vis!: Uint8Array;
  private maps = new Map<unknown, RegionMap>();
  private lastFrameT = NaN;
  private lastLayers: Layer[] | undefined = undefined;
  private emptySeat: Uint8Array;
  private lateBy: Float32Array;
  readonly nearDist: number;
  readonly maxNear: number;
  private o: Required<Pick<CardOpts, 'empty' | 'late' | 'wrong'>>;

  constructor(
    readonly seats: SeatMapLike,
    opts: CardOpts = {},
  ) {
    const n = seats.count;
    this.nearDist = opts.nearDist ?? 18;
    this.maxNear = opts.maxNear ?? 3200;
    this.o = { empty: opts.empty ?? 0.005, late: opts.late ?? 0.012, wrong: opts.wrong ?? 0.002 };
    const H = Math.ceil(n / STATE_W);
    this.stateData = new Float32Array(STATE_W * H * 4);
    this.stateTex = new THREE.DataTexture(this.stateData, STATE_W, H, THREE.RGBAFormat, THREE.FloatType);
    this.stateTex.minFilter = this.stateTex.magFilter = THREE.NearestFilter;
    this.stateTex.needsUpdate = true;
    this.prev = new Uint8Array(n);
    this.cur = new Uint8Array(n);
    this.chg = new Float32Array(n);
    this.flips = new Uint16Array(n);
    this.nearFlag = new Uint8Array(n);
    this.emptySeat = new Uint8Array(n);
    this.lateBy = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.emptySeat[i] = hs(i, 61) < this.o.empty ? 1 : 0;
      this.lateBy[i] = hs(i, 62) < this.o.late ? 0.3 + 0.7 * hs(i, 63) : 0;
    }
    const inks = INK_HEX.map((h) => lin(h));
    const v3 = (k: number) => Array.from({ length: k }, () => new THREE.Vector3());
    this.uniforms = {
      ...SDL_U,
      uState: { value: this.stateTex },
      uStateW: { value: STATE_W },
      uTime: { value: 0 },
      uFrameT: { value: 0 },
      uFlipDur: { value: FLIP_DUR },
      uRaiseDur: { value: RAISE_DUR },
      uWave: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      uWaveShape: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      uStand: { value: new THREE.Vector4(0, 0, 0, 1) },
      uNearPass: { value: 0 },
      uBob: { value: 1 },
      uCard: { value: new THREE.Vector2(CARD_W, CARD_H) },
      uHold: { value: HOLD },
      uInk: { value: inks.map((c) => new THREE.Vector3(c.r, c.g, c.b)) },
      uTorchPos: { value: v3(24) },
      uTorchCol: { value: v3(24) },
      uTorchN: { value: 0 },
      uLight: { value: 1 },
      uCloth: { value: 0 },
      uNearDark: { value: 0 },
      uChest: { value: new THREE.Vector2(0, 1) },
      uShadeK: { value: 1 },
      uFanK: { value: 1 },
      uFill: { value: 0 },
      uGlyphs: { value: glyphAtlas() },
      uStencilInk: { value: (() => { const c = lin(SD.cardBackInk); return new THREE.Vector3(c.r, c.g, c.b); })() },
    };
    this.farMat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: CARDS_VERT, fragmentShader: CARDS_FRAG, side: THREE.DoubleSide });
    this.nearMat = new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, uNearPass: { value: 1 } }, vertexShader: CARDS_VERT, fragmentShader: CARDS_FRAG, side: THREE.DoubleSide, defines: { NEAR: 1 } });
    // keep the near material's uniforms the same objects (except its pass flag)
    for (const k of Object.keys(this.uniforms)) if (k !== 'uNearPass') this.nearMat.uniforms[k] = this.uniforms[k];

    // far: one draw per section, frustum-culled by its own bounding sphere
    // mid and far: one draw per section, frustum-culled by its own bounding sphere; a section switches between
    // its mid (arms, hands, hair) and far (card, body, head) mesh by how big a fan is on screen
    const geos = { mid: farGeometry('mid'), far: farGeometry('far') };
    const VIS = seatVisibility();
    this.vis = VIS;
    const bySec = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      const s = seats.sec[i];
      if (!bySec.has(s)) bySec.set(s, []);
      bySec.get(s)!.push(i);
    }
    for (const [, ids] of bySec) {
      const seat = new Float32Array(ids.length * 4);
      const info = new Float32Array(ids.length * 4);
      const box = new THREE.Box3();
      const p = new THREE.Vector3();
      ids.forEach((i, k) => this.fillSeat(i, seat, info, k, box, p));
      box.expandByScalar(2.5);
      const vis = new Uint8Array(ids.length * 4);
      ids.forEach((i, k) => vis.set(VIS.subarray(i * 4, i * 4 + 4), k * 4));
      const aVis = new THREE.InstancedBufferAttribute(vis, 4, true);
      const aSeat = new THREE.InstancedBufferAttribute(seat, 4);
      const aInfo = new THREE.InstancedBufferAttribute(info, 4);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const mk = (src: THREE.BufferGeometry) => {
        const g = new THREE.InstancedBufferGeometry();
        g.index = src.index;
        for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.getAttribute(k));
        g.setAttribute('aSeat', aSeat);
        g.setAttribute('aInfo', aInfo);
        g.setAttribute('aVis', aVis);
        g.instanceCount = ids.length;
        g.boundingBox = box;
        g.boundingSphere = sphere;
        const m = new THREE.Mesh(g, this.farMat);
        m.frustumCulled = true;
        this.group.add(m);
        return m;
      };
      this.chunks.push({ mid: mk(geos.mid), far: mk(geos.far), sphere });
    }
    // near: up to maxNear seats, chosen per frame round the eye
    const ng = nearGeometry();
    this.nearGeo = new THREE.InstancedBufferGeometry();
    this.nearGeo.index = ng.index;
    for (const k of Object.keys(ng.attributes)) this.nearGeo.setAttribute(k, ng.getAttribute(k));
    this.nearSeat = new THREE.InstancedBufferAttribute(new Float32Array(this.maxNear * 4), 4);
    this.nearInfo = new THREE.InstancedBufferAttribute(new Float32Array(this.maxNear * 4), 4);
    this.nearSeat.setUsage(THREE.DynamicDrawUsage);
    this.nearInfo.setUsage(THREE.DynamicDrawUsage);
    this.nearGeo.setAttribute('aSeat', this.nearSeat);
    this.nearGeo.setAttribute('aInfo', this.nearInfo);
    this.nearVis = new THREE.InstancedBufferAttribute(new Uint8Array(this.maxNear * 4), 4, true);
    this.nearVis.setUsage(THREE.DynamicDrawUsage);
    this.nearGeo.setAttribute('aVis', this.nearVis);
    this.nearGeo.instanceCount = 0;
    this.near = new THREE.Mesh(this.nearGeo, this.nearMat);
    this.near.frustumCulled = false;
    this.group.add(this.near);
    this.light({});
  }

  private fillSeat(i: number, seat: Float32Array, info: Float32Array, k: number, box?: THREE.Box3, p?: THREE.Vector3) {
    const S = this.seats;
    seat[k * 4] = S.pos[i * 3];
    seat[k * 4 + 1] = S.pos[i * 3 + 1];
    seat[k * 4 + 2] = S.pos[i * 3 + 2];
    seat[k * 4 + 3] = S.yaw[i];
    info[k * 4] = i;
    info[k * 4 + 1] = S.u[i];
    info[k * 4 + 2] = S.v[i];
    info[k * 4 + 3] = S.sec[i] * 10000 + S.row[i] * 100 + S.col[i];
    if (box && p) box.expandByPoint(p.set(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]));
  }

  // ------------------------------------------------------------------ regions and pictures
  private inRegion(i: number, R: Region) {
    const S = this.seats;
    if (R.tiers && !R.tiers.includes(S.tier[i])) return false;
    if (R.secs && !R.secs.includes(S.sec[i])) return false;
    if (R.v0 !== undefined && S.v[i] < R.v0) return false;
    if (R.v1 !== undefined && S.v[i] > R.v1) return false;
    if (R.u0 !== undefined && R.u1 !== undefined) {
      const span = (((R.u1 - R.u0) % 1) + 1) % 1 || 1;
      const d = (((S.u[i] - R.u0) % 1) + 1) % 1;
      if (d > span) return false;
    }
    return true;
  }

  /** the seats of a region, each seat's picture coords and the picture size (cached per region object) */
  regionMap(R: Region = {}): RegionMap {
    const key = R.name ?? R;
    const hit = this.maps.get(key);
    if (hit) return hit;
    const S = this.seats;
    const ids: number[] = [];
    let skip: Uint8Array | null = null;
    if (R.notIn) {
      skip = new Uint8Array(S.count);
      for (const i of this.regionMap(R.notIn).idx) skip[i] = 1;
    }
    for (let i = 0; i < S.count; i++) if (this.inRegion(i, R) && !skip?.[i]) ids.push(i);
    const idx = Int32Array.from(ids);
    const px = new Float32Array(ids.length);
    const py = new Float32Array(ids.length);
    const centre = new THREE.Vector3();
    for (const i of ids) centre.x += S.pos[i * 3], centre.y += S.pos[i * 3 + 1] + HOLD, centre.z += S.pos[i * 3 + 2];
    centre.divideScalar(Math.max(1, ids.length));
    // rows: the bowl's v-rows (A's seat map: v = vrow / 84, with the promenade and the balcony as gaps, so a
    // picture has holes where the stands do); the width is the median seats per row in the region
    const VR = 84;
    const vrow = (i: number) => Math.round(S.v[i] * VR);
    let rmin = 1e9,
      rmax = -1e9;
    const perRow = new Map<number, number>();
    for (const i of ids) {
      const r = vrow(i);
      rmin = Math.min(rmin, r);
      rmax = Math.max(rmax, r);
      perRow.set(r, (perRow.get(r) ?? 0) + 1);
    }
    const counts = [...perRow.values()].sort((a, b) => a - b);
    const closed = R.gaps === false;
    const occupied = [...perRow.keys()].sort((a, b) => b - a);
    const rankOf = new Map(occupied.map((r, k) => [r, k]));
    const h = closed ? Math.max(1, occupied.length) : Math.max(1, rmax - rmin + 1);
    const rowY = (i: number) => (closed ? (rankOf.get(vrow(i))! + 0.5) / h : (rmax - vrow(i) + 0.5) / h);
    const w = Math.max(1, counts[Math.floor(counts.length / 2)] ?? 1);
    let aspect = 1;
    if (R.view) {
      // the seats this camera sees, at their place in its frame
      const V = R.view;
      const cam = new THREE.PerspectiveCamera(V.fov, V.aspect, 0.05, 5000);
      cam.position.set(V.pos.x, V.pos.y, V.pos.z);
      cam.lookAt(V.target.x, V.target.y, V.target.z);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      const q = new THREE.Vector3();
      const keep: number[] = [];
      const X: number[] = [],
        Y: number[] = [];
      ids.forEach((i) => {
        q.set(S.pos[i * 3], S.pos[i * 3 + 1] + HOLD, S.pos[i * 3 + 2]).project(cam);
        if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || q.z > 1) return;
        keep.push(i);
        X.push((q.x + 1) / 2);
        Y.push((1 - q.y) / 2);
      });
      const kidx = Int32Array.from(keep);
      const kpx = Float32Array.from(X);
      // cells: seats per unit of frame width (the median row), rows per unit of frame height
      const rowsX = new Map<number, number[]>();
      const rowY = new Map<number, number[]>();
      keep.forEach((i, k) => {
        const r = vrow(i);
        if (!rowsX.has(r)) rowsX.set(r, []), rowY.set(r, []);
        rowsX.get(r)!.push(X[k]);
        rowY.get(r)!.push(Y[k]);
      });
      const dens = [...rowsX.values()].filter((a) => a.length > 4).map((a) => a.length / Math.max(1e-3, Math.max(...a) - Math.min(...a))).sort((a, b) => a - b);
      const wv = Math.max(1, Math.round(dens[Math.floor(dens.length / 2)] ?? 1));
      const ry = [...rowY.entries()].map(([r, a]) => [r, a.reduce((s2, x) => s2 + x, 0) / a.length] as [number, number]).sort((a, b) => a[0] - b[0]);
      const span = ry.length > 1 ? Math.abs(ry[ry.length - 1][1] - ry[0][1]) / (ry[ry.length - 1][0] - ry[0][0]) : 0.01;
      const hv = Math.max(1, Math.round(1 / Math.max(1e-4, span)));
      let kpy = Float32Array.from(Y);
      let hh = hv;
      if (R.gaps === false) {
        // rows closed up: the picture's rows are the seats' row ranks, top to bottom, over the frame's stand
        const occ = [...rowsX.keys()].sort((a, b) => b - a);
        const rk = new Map(occ.map((r, k) => [r, k]));
        hh = Math.max(1, occ.length);
        kpy = Float32Array.from(keep.map((i) => (rk.get(vrow(i))! + 0.5) / hh));
      }
      let ya = 1e9,
        yb = -1e9;
      for (const y of Y) (ya = Math.min(ya, y)), (yb = Math.max(yb, y));
      const yExt = Y.length ? yb - ya : 1;
      const asp = R.gaps === false ? (yExt * wv) / (hh * V.aspect) : wv / (hv * V.aspect);
      const m: RegionMap = { idx: kidx, px: kpx, py: kpy, w: wv, h: hh, aspect: asp, centre };
      this.maps.set(key, m);
      return m;
    }
    if (!R.from) {
      const u0 = R.u0 ?? 0;
      const span = R.u0 !== undefined && R.u1 !== undefined ? (((R.u1 - R.u0) % 1) + 1) % 1 || 1 : 1;
      ids.forEach((i, k) => {
        px[k] = ((((S.u[i] - u0) % 1) + 1) % 1) / span;
        py[k] = rowY(i);
      });
      // a row reads about 1.6 seats tall from the opposite stand (rake and distance)
      aspect = 1.6;
    } else {
      const E = new THREE.Vector3(R.from.x, R.from.y, R.from.z);
      const f = centre.clone().sub(E).normalize();
      const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(r, f);
      const d = new THREE.Vector3();
      let x0 = 1e9,
        x1 = -1e9,
        y0 = 1e9,
        y1 = -1e9;
      const X = new Float32Array(ids.length),
        Y = new Float32Array(ids.length);
      ids.forEach((i, k) => {
        d.set(S.pos[i * 3], S.pos[i * 3 + 1] + HOLD, S.pos[i * 3 + 2]).sub(E);
        const z = d.dot(f);
        X[k] = d.dot(r) / z;
        Y[k] = d.dot(up) / z;
        x0 = Math.min(x0, X[k]);
        x1 = Math.max(x1, X[k]);
        y0 = Math.min(y0, Y[k]);
        y1 = Math.max(y1, Y[k]);
      });
      ids.forEach((i, k) => {
        px[k] = (X[k] - x0) / (x1 - x0 || 1);
        py[k] = closed ? rowY(i) : (y1 - Y[k]) / (y1 - y0 || 1);
      });
      aspect = (y1 - y0) / h / ((x1 - x0) / w);
    }
    const m: RegionMap = { idx, px, py, w, h, aspect, centre };
    this.maps.set(key, m);
    return m;
  }

  /** a blank picture sized for a region (one cell per seat, the cells' apparent aspect), painted by `paint` */
  picture(R: Region, paint?: (p: Picture) => void) {
    const m = this.regionMap(R);
    const p = new Picture(m.w, m.h, m.aspect);
    paint?.(p);
    return p;
  }

  regionCentre(R: Region = {}, out = new THREE.Vector3()) {
    return out.copy(this.regionMap(R).centre);
  }

  /** the world point (a held card's height) of the seat that shows picture point (px, py) of a region (0..1, y down) */
  picturePoint(R: Region, px: number, py: number, out = new THREE.Vector3()) {
    const m = this.regionMap(R);
    let best = 0,
      bd = 1e9;
    for (let k = 0; k < m.idx.length; k++) {
      const d = (m.px[k] - px) ** 2 + ((m.py[k] - py) * (m.h / m.w)) ** 2;
      if (d < bd) {
        bd = d;
        best = m.idx[k];
      }
    }
    const S = this.seats;
    return out.set(S.pos[best * 3], S.pos[best * 3 + 1] + HOLD, S.pos[best * 3 + 2]);
  }

  // ------------------------------------------------------------------ waves, ramps
  wave(t0: number, speed: number, o: Partial<Omit<Wave, 't0' | 'speed'>> = {}): Wave {
    return { t0, speed, startU: o.startU ?? 0, laps: o.laps ?? 1, amp: o.amp ?? 1, width: o.width ?? 0.45, dir: o.dir ?? 1, span: o.span ?? 1, ink: o.ink, band: o.band ?? 0.03 };
  }
  /** a fraction of the seats holding their cards up (the rest down on their laps), ramping from `from` to it */
  holdersUp(fraction: number, t0 = -1e9, dur = 0.001, from = fraction, thr?: ArrayLike<number>): Ramp {
    return { from, to: fraction, t0, dur, thr };
  }
  /** a fraction of the fans on their feet */
  standing(fraction: number, t0 = -1e9, dur = 0.001, from = fraction): Ramp {
    return { from, to: fraction, t0, dur };
  }

  // ------------------------------------------------------------------ light
  light(L: CardLights) {
    const u = this.uniforms;
    const torches = L.torches ?? [];
    u.uTorchN.value = Math.min(24, torches.length);
    torches.slice(0, 24).forEach((f, k) => {
      (u.uTorchPos.value[k] as THREE.Vector3).set(f.pos.x, f.pos.y, f.pos.z);
      const c = lin(f.color ?? SD.torch).multiplyScalar(f.intensity);
      (u.uTorchCol.value[k] as THREE.Vector3).set(c.r, c.g, c.b);
    });
    u.uLight.value = L.level ?? 1;
    u.uCloth.value = L.cloth ?? 0;
    u.uShadeK.value = L.shade ?? 1;
    u.uFanK.value = L.fans ?? 1;
    u.uFill.value = L.fill ?? 0;
  }

  // ------------------------------------------------------------------ per frame
  private delay(f: Flip | undefined, i: number, k: number, m: RegionMap, seed: number) {
    const S = this.seats;
    const jit = (j: number) => (hs(i, seed + 7) - 0.5) * j;
    if (f?.kind === 'cut' && f.snap) return 0;
    if (!f || f.kind === 'cut') return Math.max(0, jit(f?.jitter ?? 0.07) + 0.035);
    switch (f.kind) {
      case 'ripple': {
        const [ax, ay] = f.at ?? [0.5, 0.5];
        const dx = m.px[k] - ax,
          dy = (m.py[k] - ay) * (m.h * m.aspect) / m.w;
        const far = Math.hypot(Math.max(ax, 1 - ax), Math.max(ay, 1 - ay) * (m.h * m.aspect) / m.w);
        return (Math.hypot(dx, dy) / (far || 1)) * f.dur + jit(f.jitter ?? 0.05);
      }
      case 'wipe': {
        const c = f.dir === 'right' ? m.px[k] : f.dir === 'left' ? 1 - m.px[k] : f.dir === 'down' ? m.py[k] : 1 - m.py[k];
        return c * f.dur + jit(f.jitter ?? 0.04);
      }
      case 'rows': {
        const r = Math.floor(m.py[k] * m.h) / Math.max(1, m.h - 1);
        return (f.dir === 'down' ? r : 1 - r) * f.dur + jit(0.03);
      }
      case 'ring': {
        const [ax, ay] = f.at;
        let a = Math.atan2((m.py[k] - ay) * m.aspect * m.h, (m.px[k] - ax) * m.w) - (f.from ?? -Math.PI / 2);
        a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (f.ccw) a = Math.PI * 2 - a;
        return (a / (Math.PI * 2)) * f.dur;
      }
      case 'scatter':
        return hs(i, seed + 9) * f.dur;
      case 'round': {
        let d = (((S.u[i] - f.from) % 1) + 1) % 1;
        if (f.both) d = Math.min(d, 1 - d) * 2;
        return d * f.dur + jit(f.jitter ?? 0.05);
      }
      case 'world': {
        const dx = S.pos[i * 3] - f.at.x,
          dy = S.pos[i * 3 + 1] - f.at.y,
          dz = S.pos[i * 3 + 2] - f.at.z;
        return Math.hypot(dx, dy, dz) / f.speed + jit(f.jitter ?? 0.05);
      }
    }
    return 0;
  }

  private computeState(t: number, F: CardFrame, eye: THREE.Vector3, look: THREE.Vector3) {
    const S = this.seats;
    const n = S.count;
    const { prev, cur, chg, flips } = this;
    const base = F.base ?? DOWN;
    prev.fill(base);
    cur.fill(base);
    chg.fill(-1e4);
    flips.fill(0);
    const set = (i: number, c: number, at: number) => {
      if (c === cur[i]) return;
      const wasDown = cur[i] === DOWN;
      prev[i] = cur[i];
      cur[i] = c;
      chg[i] = at;
      if (!wasDown && c !== DOWN) flips[i]++;
    };
    const layers = [...(F.layers ?? [])].sort((a, b) => a.t0 - b.t0);
    for (const L of layers) {
      if (L.t0 - 2 > t) continue;
      const m = this.regionMap(L.region ?? {});
      const seed = L.seed ?? Math.round(L.t0 * 1000) % 100000;
      const pic = typeof L.picture === 'function' ? L.picture(t) : L.picture;
      for (let k = 0; k < m.idx.length; k++) {
        const i = m.idx[k];
        const at = L.t0 + this.delay(L.flip, i, k, m, seed) + (L.tight ? 0 : this.lateBy[i]);
        if (at > t) continue;
        let c = L.fn ? L.fn(i) : L.ink !== undefined ? L.ink : pic ? pic.at(m.px[k], m.py[k]) : CLEAR;
        if (c === CLEAR) continue;
        if (!L.clean && c < DOWN - 1 && hs(i, seed + 3) < this.o.wrong) c = WRONG[(c + 1 + Math.floor(hs(i, seed + 4) * 3)) % WRONG.length];
        set(i, c, L.flip?.kind === 'cut' && L.flip.snap ? at - SNAP_AGE : at);
      }
    }
    // the wave's ink band (the motion is in the shader)
    for (const w of F.waves ?? []) {
      if (w.ink === undefined || t < w.t0) continue;
      for (let i = 0; i < n; i++) {
        if (cur[i] === DOWN) continue;
        const d = (((S.u[i] - w.startU) * w.dir) % 1 + 1) % 1;
        if (d > w.span) continue;
        const kNow = Math.floor((t - w.t0) * w.speed - d);
        if (kNow < 0) continue;
        const k = Math.min(kNow, w.laps - 1);
        const ta = w.t0 + (d + k) / w.speed;
        const half = w.band / w.speed / 2;
        if (t < ta - half) continue;
        const under = cur[i];
        if (t < ta + half) set(i, w.ink, ta - half);
        else if (k >= 0) {
          prev[i] = w.ink;
          chg[i] = ta + half;
          flips[i] += 2;
          cur[i] = under;
        }
      }
    }
    // a fraction of the cards up (the others down on the laps)
    if (F.up) {
      const r = F.up;
      const now = r.from + (r.to - r.from) * Math.min(1, Math.max(0, (t - r.t0) / Math.max(1e-6, r.dur)));
      for (let i = 0; i < n; i++) {
        if (cur[i] === DOWN) continue;
        const thr = r.thr ? r.thr[i] : hs(i, 71);
        const upNow = thr < now,
          upBefore = thr < r.from;
        // the moment this seat's threshold was crossed (if the ramp crossed it)
        const tc = r.to !== r.from ? r.t0 + (r.dur * (thr - r.from)) / (r.to - r.from) : -1e4;
        if (upNow) {
          if (!upBefore && tc > chg[i]) {
            prev[i] = DOWN;
            chg[i] = tc;
          }
        } else {
          prev[i] = cur[i];
          cur[i] = DOWN;
          chg[i] = upBefore ? tc : -1e4;
        }
      }
    }
    // empty seats
    const fill = F.fillEmpty ?? 1e9;
    for (let i = 0; i < n; i++) if (this.emptySeat[i] && t < fill) cur[i] = EMPTY;
    for (const i of F.missing ?? []) if (i >= 0 && i < n) cur[i] = EMPTY;
    for (const i of F.down ?? [])
      if (i >= 0 && i < n && cur[i] !== EMPTY) {
        prev[i] = DOWN;
        cur[i] = DOWN;
        chg[i] = -1e4;
      }

    // level of detail: the seats nearest the eye, in front of it
    this.nearFlag.fill(0);
    const nd2 = this.nearDist * this.nearDist;
    const cand: number[] = [];
    const dist: number[] = [];
    for (let i = 0; i < n; i++) {
      const dx = S.pos[i * 3] - eye.x,
        dy = S.pos[i * 3 + 1] - eye.y,
        dz = S.pos[i * 3 + 2] - eye.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > nd2) continue;
      if (dx * look.x + dy * look.y + dz * look.z < -2) continue;
      cand.push(i);
      dist.push(d2);
    }
    let chosen = cand;
    if (cand.length > this.maxNear) {
      const order = cand.map((_, k) => k).sort((a, b) => dist[a] - dist[b]);
      chosen = order.slice(0, this.maxNear).map((k) => cand[k]);
    }
    const sa = this.nearSeat.array as Float32Array,
      ia = this.nearInfo.array as Float32Array;
    const va = this.nearVis.array as Uint8Array;
    chosen.forEach((i, k) => {
      this.nearFlag[i] = 1;
      this.fillSeat(i, sa, ia, k);
      va.set(this.vis.subarray(i * 4, i * 4 + 4), k * 4);
    });
    this.nearVis.needsUpdate = true;
    this.nearGeo.instanceCount = chosen.length;
    this.nearSeat.needsUpdate = true;
    this.nearInfo.needsUpdate = true;

    const D = this.stateData;
    for (let i = 0; i < n; i++) {
      D[i * 4] = prev[i];
      D[i * 4 + 1] = cur[i];
      D[i * 4 + 2] = Math.max(-1e4, chg[i] - t);
      D[i * 4 + 3] = this.nearFlag[i] + 2 * (flips[i] & 1);
    }
    this.stateTex.needsUpdate = true;
  }

  /** pose for this sub-frame; the seats' state is computed once per output frame (sub.frameT) */
  update(cin: Cinema, sub: SubFrame, F: CardFrame = {}) {
    const u = this.uniforms;
    u.uTime.value = sub.t;
    u.uFrameT.value = sub.frameT;
    u.uBob.value = F.life ?? 1;
    u.uNearDark.value = F.nearDark ?? 0;
    (u.uChest.value as THREE.Vector2).set(F.chestNear?.[0] ?? 0, F.chestNear?.[1] ?? 1);
    const waves = F.waves ?? [];
    for (let k = 0; k < 4; k++) {
      const w = waves[k];
      const a = u.uWave.value[k] as THREE.Vector4,
        b = u.uWaveShape.value[k] as THREE.Vector4;
      if (w) {
        a.set(w.t0, w.speed, w.startU, w.laps);
        b.set(w.amp, w.width, w.dir, w.span);
      } else b.set(0, 1, 1, 0);
    }
    const st = F.stand ?? { from: 0, to: 0, t0: 0, dur: 1 };
    (u.uStand.value as THREE.Vector4).set(st.from, st.to, st.t0, Math.max(1e-3, st.dur));
    // everything a section passes is reset here, so one shared instance never carries a section's state into another
    this.light(F.lights ?? {});
    if (sub.frameT !== this.lastFrameT || F.layers !== this.lastLayers) {
      this.lastFrameT = sub.frameT;
      this.lastLayers = F.layers;
      const eye = F.eye ? new THREE.Vector3(F.eye.x, F.eye.y, F.eye.z) : cin.camera.position.clone();
      const look = new THREE.Vector3(0, 0, -1).applyQuaternion(cin.camera.quaternion);
      this.computeState(sub.frameT, F, eye, look);
      // mid or far per section: mid while a fan's arm (≈6 cm) would be wider than about a pixel
      const tanH = Math.tan(THREE.MathUtils.degToRad(cin.lens.fov) / 2);
      const midDist = (0.06 * cin.pxH) / (2 * tanH * 1.1);
      for (const c of this.chunks) {
        const d = Math.max(0, c.sphere.center.distanceTo(eye) - c.sphere.radius);
        c.mid.visible = d < midDist;
        c.far.visible = !c.mid.visible;
      }
    }
  }

  /** the ink a seat shows after the last update (DOWN, EMPTY or an INK) */
  inkAt(i: number) {
    return this.cur[i];
  }

  /** where seat i's card is held (up, at rest; world): its centre and its field-facing normal */
  seatCard(i: number, out = { centre: new THREE.Vector3(), normal: new THREE.Vector3() }) {
    const S = this.seats;
    const yaw = S.yaw[i];
    const sc = hs(i, 11) < 0.012 ? 0.7 : 0.93 + 0.14 * hs(i, 1);
    const fx = Math.sin(yaw),
      fz = Math.cos(yaw);
    const cz = 0.3;
    out.centre.set(S.pos[i * 3] + fx * cz, S.pos[i * 3 + 1] + HOLD * sc, S.pos[i * 3 + 2] + fz * cz);
    out.normal.set(fx, 0.1, fz).normalize();
    return out;
  }
}

/** the inks a wrong card shows (nothing reads as a word) */
const WRONG = [INK.white, INK.red, INK.gold, INK.black, INK.chip];

let atlas: THREE.Texture | null = null;
/** the stencil's glyphs: 0–9, S E C R O W A T ·, space; bridged like a cut stencil */
function glyphAtlas() {
  if (atlas) return atlas;
  const cw = 48,
    ch = 64;
  const cv = document.createElement('canvas');
  cv.width = cw * 20;
  cv.height = ch;
  const c = cv.getContext('2d')!;
  const chars = '0123456789SECROWAT· ';
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '800 58px "Big Shoulders Display"';
  for (let k = 0; k < chars.length; k++) {
    c.fillText(chars[k], k * cw + cw / 2, ch / 2 + 3);
    // stencil bridges: the closed counters get two cuts
    if ('0689ROAB'.includes(chars[k])) {
      c.clearRect(k * cw + cw / 2 - 2, 6, 4, 12);
      c.clearRect(k * cw + cw / 2 - 2, ch - 18, 4, 12);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.flipY = true;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  atlas = t;
  return t;
}
