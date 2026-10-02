import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { Cinema, SubFrame } from '../cinema.ts';
import { tryModel, eachMaterial, type ModelInstance } from '../kit/models.ts';
import { text3d, type Text3D } from '../kit/text3d.ts';
import { clamp01, lerp, smooth, hash } from '../kit/anim.ts';
import { Dust } from '../dust.ts';
import { HC } from '../songs/hopes/palette.ts';
import { SHARED, HC_WORDS } from '../songs/hopes/copy.ts';
import { artReady, canvas, texture, laidPaper, noiseAt, hash2, inkText, font } from './hc-art.ts';

/**
 * THE OFFICE OF HOPES & COPES (No. 07 "Hopes and Copes"): a lamplit
 * Victorian correspondence office at night. Owner: builder A. Used by every
 * section (B–E build on it). Stable API below; it only grows.
 *
 * ── Units and frames ──────────────────────────────────────────────────────
 *   Metres. Origin = the centre of the desk top SURFACE (y = 0 is the desk
 *   top; the floor is OFFICE.floorY). +y up. The camera normally sits at +z
 *   looking toward -z: the back wall (OFFICE.wallZ) with the MACHINE door
 *   centred on it (OFFICE.door). The desk is OFFICE.deskW × OFFICE.deskD.
 *   Suggested places for things live in OFFICE.slots (Vector3 on the desk
 *   top; copy them, don't mutate): lamp, blotter, card (where a proposition
 *   card lies to be read), inkwell, tray, tube (the terminal's foot),
 *   stampRack, theatre (a 50 cm toy theatre fits here), tally, globe, orrery,
 *   glue. Props you don't want in a shot: set({ show: { tray: false } }).
 *
 * ── Setup ────────────────────────────────────────────────────────────────
 *   const office = await HcOffice.create(ctx.cin, opts?)   // in setup(); loads desk + lamp models
 *   ctx.group.add(office.group)
 *     opts = { props?: { [PropKey]: boolean } (which props to build; default all),
 *              dust?: number (motes, default 900), shadowSize?: number (default 2048) }
 *
 * ── Every sub-frame (pure function of time) ──────────────────────────────
 *   office.set(state: OfficeState, sub)       pass the SubFrame: lights jitter across the
 *                                             sub-frames for soft shadows
 *   OfficeState (all optional; defaults = the lamplit office, door breathing):
 *     t           time (s): breathing, dust, flicker            (default sub.t)
 *     lamp        0 off .. 1 on (the banker's lamp, the KEY)    (1)
 *     lampWarm    0 .. 1: the lamp dims toward red-orange       (0)
 *     lampRock    radians: the lamp rocks on its base (jolts)   (0)
 *     fill        warm room bounce multiplier                   (1)
 *     door        the machine's blue glow behind the glass      (1)
 *     doorBreath  breathing amplitude 0..1                      (1)
 *     doorAjar    0 shut .. 1 open a crack (the coda)           (0)
 *     doorOpen    0 shut .. 1 swung wide open (~100°, same hinge; the chorus cabinet)  (0)
 *     behindGlow  multiplier for the flat blue backdrop behind the door (drop it to
 *                 ~0.15 when you stand something lit in office.behind)  (1)
 *     heat        0..1 the interlude: heat-orange tint, haze    (0)
 *     dust        0..1 motes in the lamp beam                   (1)
 *     limelight   0..1 the music-hall spot that throws HER shadow on the wall (0)
 *     dame        DameState: the debunker's shadow (needs limelight > 0 to show)
 *     flap        0 shut .. 1 open: the tube's mouth flap (use tubeFlap())
 *     jolt        0..1 a desk jolt (from a stamp impact): props hop
 *     show        { [PropKey]: boolean } hide props per shot
 *   DameState = { x (wall x of her centre), y (her feet, world y; default the
 *     floor), size (her height in m, default 1.9), pose: DamePose | 'idle' |
 *     'mc' | 'still' | 'point', time (s, for the feathers' sway) }
 *   DamePose  = { arm (0 at her side .. 1 flung up and out, MC style), fan (0..1 her other hand's
 *     fan opens), lean (-1..1), nod (-1..1), plume (0..1 feather sway) }
 *   damePose(a, b, k) blends two poses; DAME_POSES has the presets.
 *
 * ── Helpers ──────────────────────────────────────────────────────────────
 *   office.tubeMouth()  → { pos, dir }      world point and direction letters leave the tube
 *   tubeFlap(t, shots[]) → 0..1             flap angle from a list of shoot times (the thunk)
 *   tubeThunk(t, shots[]) → 0..1            an impulse at each shot (for shake / dust puffs)
 *   office.lampPos()    → Vector3           the bulb (world), for focus pulls or flares
 *   office.doorCentre() → Vector3           the middle of the glass (world): rack-focus target
 *   office.behind       Group               the machine's side of the door (coda: put things
 *                                           here; it's lit blue and only seen through the gap)
 *   OFFICE_GRADE        a base grade for the warm room (spread into cin.grade per shot)
 *   gradeOffice(cin, o?) applies OFFICE_GRADE plus overrides
 *   restyle(root, cin, o?) restyle a downloaded model into the office light
 *                          (envMap, roughness, shadows): use it on your models
 *   drawSlate(cin, a)   the film's top-left slate (SHARED.slate), same on every section
 *
 * ── Light ────────────────────────────────────────────────────────────────
 *   The office is lit by real three.js lights, so any MeshStandardMaterial you
 *   add is lit the same way (give it envMap = cin.envMap and a low
 *   envMapIntensity, ~0.05–0.2, or it gets a flat milky fill):
 *     KEY   the lamp: a warm SpotLight from the bulb, soft shadows (desk props cast)
 *     FILL  a dim warm hemisphere bounce
 *     RIM   the door: a blue RectAreaLight from the glass (spill on the floor and desk edge)
 *     LIME  the limelight (front-left, high): only HER cut-out casts its shadow
 *   Casting shadows: set mesh.castShadow / receiveShadow on your meshes (restyle() does).
 *   office.lights exposes them if a shot needs to push one.
 */

export type PropKey = 'desk' | 'lamp' | 'blotter' | 'inkwell' | 'tray' | 'tube' | 'rack' | 'room' | 'door' | 'dust';

export const OFFICE = {
  deskW: 1.61,
  deskD: 0.66,
  deskH: 0.82,
  floorY: -0.82,
  ceilY: 2.2,
  wallZ: -1.9,
  wallX: 2.6,
  /** the door on the back wall: leaf centre x, width, height; the glass panel (world y range) */
  door: { x: 0.3, w: 0.86, h: 2.06, glassY0: 0.22, glassY1: 1.12, glassW: 0.62 },
  /** builder B's toy theatre (hc-theatre.ts): put th.root here at this scale (0.8 → a 0.45 m opening) */
  theatre: { pos: new THREE.Vector3(-0.25, 0, -0.04), scale: 0.8 },
  slots: {
    lamp: new THREE.Vector3(-0.7, 0, -0.18),
    blotter: new THREE.Vector3(0.33, 0, 0.13),
    card: new THREE.Vector3(0.33, 0.004, 0.13),
    inkwell: new THREE.Vector3(0.62, 0, -0.02),
    tray: new THREE.Vector3(0.38, 0, -0.16),
    tube: new THREE.Vector3(0.68, 0, -0.22),
    stampRack: new THREE.Vector3(0.17, 0, -0.25),
    theatre: new THREE.Vector3(-0.25, 0, -0.04),
    tally: new THREE.Vector3(0.66, 0, 0.18),
    globe: new THREE.Vector3(-0.5, 0, 0.18),
    orrery: new THREE.Vector3(-0.5, 0, 0.18),
    glue: new THREE.Vector3(-0.02, 0, 0.2),
  },
};

export interface DamePose {
  arm: number;
  fan: number;
  lean: number;
  nod: number;
  plume: number;
}
export const DAME_POSES: Record<'idle' | 'mc' | 'still' | 'point', DamePose> = {
  idle: { arm: 0.15, fan: 0.6, lean: 0, nod: 0, plume: 0.6 },
  mc: { arm: 1, fan: 1, lean: -0.35, nod: 0.2, plume: 1 },
  still: { arm: 0, fan: 0, lean: 0, nod: -0.15, plume: 0 },
  point: { arm: 0.62, fan: 0.3, lean: 0.2, nod: 0.1, plume: 0.5 },
};
export function damePose(a: DamePose, b: DamePose, k: number): DamePose {
  const u = clamp01(k);
  return { arm: lerp(a.arm, b.arm, u), fan: lerp(a.fan, b.fan, u), lean: lerp(a.lean, b.lean, u), nod: lerp(a.nod, b.nod, u), plume: lerp(a.plume, b.plume, u) };
}
export interface DameState {
  x?: number;
  y?: number;
  size?: number;
  pose?: DamePose | keyof typeof DAME_POSES;
  time?: number;
}

export interface OfficeState {
  t?: number;
  lamp?: number;
  lampWarm?: number;
  lampRock?: number;
  fill?: number;
  door?: number;
  doorBreath?: number;
  doorAjar?: number;
  doorOpen?: number;
  behindGlow?: number;
  heat?: number;
  dust?: number;
  limelight?: number;
  dame?: DameState;
  flap?: number;
  jolt?: number;
  show?: Partial<Record<PropKey, boolean>>;
}

export interface OfficeOpts {
  props?: Partial<Record<PropKey, boolean>>;
  dust?: number;
  shadowSize?: number;
}

/** where the lamp points (the left half of the blotter: the card and the theatre's apron both catch it) */
const LAMP_AIM = new THREE.Vector3(0.12, 0, 0.08);
/** the lamp's yaw on the desk (its shade faces the blotter) */
const LAMP_YAW = 0.75;
/** layer only her cut-out lives on: invisible to the camera, seen by the limelight's shadow camera */
const DAME_LAYER = 3;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

let areaInit = false;
function initArea() {
  if (areaInit) return;
  RectAreaLightUniformsLib.init();
  areaInit = true;
}

/** a MeshStandardMaterial in the office light (env controlled, see docs/07-cinema.md) */
export function officeMat(cin: Cinema, o: THREE.MeshStandardMaterialParameters & { env?: number } = {}): THREE.MeshStandardMaterial {
  const { env, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...rest });
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.08;
  return m;
}

/** restyle a downloaded model into the office light: env control, roughness floor, shadows */
export function restyle(root: THREE.Object3D, cin: Cinema, o: { env?: number; rough?: number; cast?: boolean; receive?: boolean; clone?: boolean } = {}) {
  eachMaterial(root, (m) => {
    const mm = (o.clone ? m.clone() : m) as THREE.MeshStandardMaterial;
    if ('envMap' in mm) {
      mm.envMap = cin.envMap;
      mm.envMapIntensity = o.env ?? 0.12;
    }
    if (o.rough !== undefined && 'roughness' in mm) mm.roughness = Math.max(mm.roughness ?? 0, o.rough);
    mm.needsUpdate = true;
    return mm;
  });
  root.traverse((ob) => {
    const me = ob as THREE.Mesh;
    if (!me.isMesh) return;
    me.castShadow = o.cast ?? true;
    me.receiveShadow = o.receive ?? true;
  });
}

let shadowsOn = false;
function enableShadows(r: THREE.WebGLRenderer) {
  if (shadowsOn && r.shadowMap.enabled) return;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  shadowsOn = true;
}

/** the base grade for the lamplit office (warm, a little bloom on brass, film grain) */
export const OFFICE_GRADE = {
  exposure: 1.0,
  bloom: 0.32,
  bloomRadius: 0.75,
  halation: 0.3,
  vignette: 0.42,
  aberration: 0.45,
  grain: 0.07,
  saturation: 1.0,
  contrast: 1.06,
  lift: [0.006, 0.005, 0.008] as [number, number, number],
};
export function gradeOffice(cin: Cinema, o: Partial<typeof OFFICE_GRADE> & Record<string, unknown> = {}) {
  Object.assign(cin.grade, OFFICE_GRADE, o);
}

/** the film's slate, top-left (64 px from the edges), the same in every section */
export function drawSlate(cin: Cinema, a = 1) {
  if (a <= 0.01) return;
  const c = cin.hud;
  c.save();
  c.globalAlpha = a * 0.75;
  c.fillStyle = '#ECE6D8';
  c.font = '500 15px "Martian Mono"';
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '1.5px';
  c.fillText(SHARED.slate.toUpperCase(), 64, 72);
  c.restore();
}

/** flap angle 0..1 for a list of tube shoot times: snaps open as a letter leaves, bounces shut */
export function tubeFlap(t: number, shots: number[]) {
  let f = 0;
  for (const s of shots) {
    const a = t - s;
    if (a < -0.04 || a > 0.9) continue;
    if (a < 0) f = Math.max(f, smooth((a + 0.04) / 0.04) * 0.4);
    else f = Math.max(f, Math.exp(-a / 0.22) * Math.abs(Math.cos(a * 18)) * 1.0 + (a < 0.05 ? 1 : 0) * 0);
  }
  return clamp01(f);
}
/** an impulse at each shoot time (the thunk) */
export function tubeThunk(t: number, shots: number[]) {
  let k = 0;
  for (const s of shots) if (t >= s) k = Math.max(k, Math.exp(-(t - s) / 0.1));
  return k;
}

// ---------------------------------------------------------------- canvas art for the room
function damaskTex(): THREE.CanvasTexture {
  const S = 1024;
  const [cv, c] = canvas(S, S);
  c.fillStyle = '#2A3B2C';
  c.fillRect(0, 0, S, S);
  // a soft stripe
  for (let x = 0; x < S; x += S / 4) {
    c.fillStyle = 'rgba(0,0,0,0.10)';
    c.fillRect(x + S / 8 - 3, 0, 6, S);
  }
  const motif = (cx: number, cy: number, s: number) => {
    c.save();
    c.translate(cx, cy);
    c.fillStyle = '#3A5038';
    for (const sx of [1, -1]) {
      c.save();
      c.scale(sx, 1);
      c.beginPath();
      c.moveTo(0, -s);
      c.bezierCurveTo(s * 0.5, -s * 0.8, s * 0.65, -s * 0.2, s * 0.25, s * 0.05);
      c.bezierCurveTo(s * 0.7, s * 0.2, s * 0.6, s * 0.75, 0, s);
      c.lineTo(0, -s);
      c.fill();
      // curls
      c.beginPath();
      c.arc(s * 0.42, -s * 0.42, s * 0.14, 0, Math.PI * 2);
      c.arc(s * 0.45, s * 0.5, s * 0.12, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.fillStyle = '#2A3B2C';
    c.beginPath();
    c.ellipse(0, 0, s * 0.12, s * 0.42, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#41583F';
    c.beginPath();
    c.ellipse(0, 0, s * 0.05, s * 0.3, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  };
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      motif(i * (S / 2), j * (S / 2), S * 0.16);
      motif(i * (S / 2) + S / 4, j * (S / 2) + S / 4, S * 0.1);
    }
  // age: mottle and grime
  const img = c.getImageData(0, 0, S, S);
  const d = img.data;
  for (let y = 0; y < S; y += 2)
    for (let x = 0; x < S; x += 2) {
      const n = (noiseAt(x, y, 120, 4) - 0.5) * 22 + (noiseAt(x, y, 9, 5) - 0.5) * 8;
      for (const [ox, oy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        const i = ((y + oy) * S + x + ox) * 4;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n * 0.8;
      }
    }
  c.putImageData(img, 0, 0);
  const t = texture(cv, true, true);
  return t;
}

function planksTex(): { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const S = 1024;
  const [cv, c] = canvas(S, S);
  const [rv, r] = canvas(S, S);
  const N = 7; // planks across a 1 m tile
  const pw = S / N;
  for (let i = 0; i < N; i++) {
    const base = 0.75 + hash(i * 3.1) * 0.4;
    const len = S * (0.5 + hash(i * 7.7) * 0.5);
    const off = hash(i * 5.3) * S;
    for (let y = -S; y < S * 2; y += len) {
      const yy = y + off;
      const tone = base * (0.85 + hash(i * 13 + y) * 0.3);
      c.fillStyle = `rgb(${Math.round(58 * tone)},${Math.round(34 * tone)},${Math.round(20 * tone)})`;
      c.fillRect(i * pw, yy % S, pw, len);
      c.fillRect(i * pw, (yy % S) - S, pw, len);
    }
  }
  const img = c.getImageData(0, 0, S, S);
  const d = img.data;
  const rimg = r.createImageData(S, S);
  const rd = rimg.data;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const px = x % pw;
      const grain = Math.sin((y + noiseAt(x, y, 40, 2) * 60) * 0.35 + Math.floor(x / pw) * 9) * 0.5 + 0.5;
      const k = 0.85 + grain * 0.2 + (noiseAt(x, y, 6, 3) - 0.5) * 0.1;
      const seam = px < 2 || px > pw - 2 ? 0.35 : 1;
      d[i] *= k * seam;
      d[i + 1] *= k * seam;
      d[i + 2] *= k * seam;
      const rv2 = Math.round((0.55 + grain * 0.2) * 255);
      rd[i] = rd[i + 1] = rd[i + 2] = rv2;
      rd[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  r.putImageData(rimg, 0, 0);
  return { map: texture(cv, true, true), rough: texture(rv, false, true) };
}

function woodTex(dark = 1, seed = 1): THREE.CanvasTexture {
  const S = 512;
  const [cv, c] = canvas(S, S);
  const img = c.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const g = Math.sin((x + noiseAt(x, y, 70, seed) * 90) * 0.12) * 0.5 + 0.5;
      const k = (0.75 + g * 0.3 + (noiseAt(x, y, 5, seed + 2) - 0.5) * 0.12) * dark;
      const i = (y * S + x) * 4;
      d[i] = 74 * k;
      d[i + 1] = 36 * k;
      d[i + 2] = 22 * k;
      d[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  return texture(cv, true, true);
}

/** the green leather blotter: tooled gold border, darker leather corners */
function blotterTex(): THREE.CanvasTexture {
  const W = 1400;
  const H = 1000;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#21402F';
  c.fillRect(0, 0, W, H);
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const n = (noiseAt(x, y, 3, 8) - 0.5) * 14 + (noiseAt(x, y, 60, 9) - 0.5) * 18;
      const i = (y * W + x) * 4;
      d[i] += n * 0.7;
      d[i + 1] += n;
      d[i + 2] += n * 0.8;
    }
  c.putImageData(img, 0, 0);
  // tooled gold border
  c.strokeStyle = '#B8924A';
  c.lineWidth = 5;
  c.strokeRect(46, 46, W - 92, H - 92);
  c.lineWidth = 2;
  c.strokeRect(60, 60, W - 120, H - 120);
  c.setLineDash([3, 9]);
  c.strokeRect(72, 72, W - 144, H - 144);
  c.setLineDash([]);
  // leather corner pieces (darker, burgundy-brown)
  c.fillStyle = '#2B1A12';
  for (const [x, y, sx, sy] of [
    [0, 0, 1, 1],
    [W, 0, -1, 1],
    [0, H, 1, -1],
    [W, H, -1, -1],
  ] as const) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + sx * 210, y);
    c.lineTo(x, y + sy * 210);
    c.closePath();
    c.fill();
    c.strokeStyle = '#B8924A';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x + sx * 190, y);
    c.lineTo(x, y + sy * 190);
    c.stroke();
  }
  return texture(cv, true, false);
}

/** the glass: a reeded frosted panel, its glow brightest where the light behind it is */
function glassTex(): { emis: THREE.CanvasTexture; normal: THREE.DataTexture } {
  const W = 512;
  const H = 768;
  const [cv, c] = canvas(W, H);
  const img = c.createImageData(W, H);
  const d = img.data;
  const reeds = 36;
  const nd = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / H;
      const ph = (u * reeds) % 1;
      const reed = 0.8 + 0.2 * Math.cos((ph - 0.5) * Math.PI * 2);
      // a soft hot spot low-centre (the light behind), falling off to the frame
      const r = Math.hypot((u - 0.5) * 1.3, (v - 0.62) * 0.9);
      const glow = Math.exp(-r * r * 3.2) * 0.85 + 0.25;
      const frost = 0.92 + (noiseAt(x, y, 2, 11) - 0.5) * 0.12;
      const k = reed * glow * frost;
      const i = (y * W + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = Math.min(255, Math.round(k * 255));
      d[i + 3] = 255;
      // normal: tilt across each reed
      const nx = Math.sin((ph - 0.5) * Math.PI) * 0.55;
      nd[i] = Math.round((nx * 0.5 + 0.5) * 255);
      nd[i + 1] = 128;
      nd[i + 2] = 255;
      nd[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const normal = new THREE.DataTexture(nd, W, H, THREE.RGBAFormat);
  normal.needsUpdate = true;
  normal.colorSpace = THREE.NoColorSpace;
  normal.generateMipmaps = true;
  normal.minFilter = THREE.LinearMipmapLinearFilter;
  normal.magFilter = THREE.LinearFilter;
  return { emis: texture(cv, false), normal };
}

// ---------------------------------------------------------------- the dame's cut-out (shadow caster)
class DameCutout {
  readonly group = new THREE.Group();
  private body: THREE.Group;
  private head: THREE.Group;
  private armU: THREE.Group;
  private armL: THREE.Group;
  private fanArm: THREE.Group;
  private fan: THREE.Mesh;
  private plumes: THREE.Group[] = [];
  constructor() {
    const mat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
    const mesh = (shape: THREE.Shape) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), mat);
      m.castShadow = true;
      m.layers.set(DAME_LAYER);
      return m;
    };
    // the figure is drawn in "dame units": 1 = her height to the crown of the head (hat extra)
    this.body = new THREE.Group();
    this.group.add(this.body);
    // skirt with bustle (right side = her back; she faces -x, i.e. screen left)
    const skirt = new THREE.Shape();
    skirt.moveTo(-0.2, 0);
    skirt.bezierCurveTo(-0.17, 0.2, -0.1, 0.42, -0.07, 0.56);
    skirt.lineTo(0.07, 0.56);
    skirt.bezierCurveTo(0.12, 0.52, 0.24, 0.5, 0.25, 0.42);
    skirt.bezierCurveTo(0.27, 0.35, 0.2, 0.3, 0.19, 0.22);
    skirt.bezierCurveTo(0.2, 0.12, 0.24, 0.05, 0.26, 0);
    skirt.lineTo(-0.2, 0);
    this.body.add(mesh(skirt));
    // bodice (corseted), shoulders
    const bod = new THREE.Shape();
    bod.moveTo(-0.07, 0.55);
    bod.bezierCurveTo(-0.06, 0.62, -0.1, 0.7, -0.095, 0.76);
    bod.bezierCurveTo(-0.09, 0.8, -0.06, 0.82, -0.03, 0.83);
    bod.lineTo(0.05, 0.83);
    bod.bezierCurveTo(0.08, 0.81, 0.08, 0.76, 0.07, 0.72);
    bod.bezierCurveTo(0.06, 0.66, 0.07, 0.6, 0.07, 0.55);
    bod.lineTo(-0.07, 0.55);
    this.body.add(mesh(bod));
    // head + neck + bun + hat (one group so it can nod)
    this.head = new THREE.Group();
    this.head.position.set(0.0, 0.83, 0);
    this.body.add(this.head);
    const neck = new THREE.Shape();
    neck.moveTo(-0.02, 0);
    neck.lineTo(-0.025, 0.05);
    neck.lineTo(0.025, 0.05);
    neck.lineTo(0.02, 0);
    this.head.add(mesh(neck));
    const face = new THREE.Shape();
    // profile facing -x: forehead, nose, lips, chin
    face.moveTo(0.03, 0.04);
    face.bezierCurveTo(0.05, 0.08, 0.05, 0.14, 0.02, 0.16);
    face.bezierCurveTo(-0.01, 0.175, -0.04, 0.16, -0.045, 0.14);
    face.lineTo(-0.05, 0.125);
    face.lineTo(-0.062, 0.105);
    face.lineTo(-0.05, 0.1);
    face.lineTo(-0.052, 0.088);
    face.lineTo(-0.047, 0.08);
    face.lineTo(-0.05, 0.068);
    face.bezierCurveTo(-0.045, 0.05, -0.025, 0.045, -0.015, 0.04);
    face.lineTo(0.03, 0.04);
    this.head.add(mesh(face));
    const bun = new THREE.Shape();
    bun.absellipse(0.045, 0.12, 0.028, 0.024, 0, Math.PI * 2, false, 0);
    this.head.add(mesh(bun));
    // the hat: a wide brim tilted, a crown, and three towering ostrich plumes
    const brim = new THREE.Shape();
    brim.moveTo(-0.13, 0.155);
    brim.bezierCurveTo(-0.08, 0.175, 0.08, 0.2, 0.15, 0.185);
    brim.bezierCurveTo(0.13, 0.17, 0.0, 0.15, -0.13, 0.155);
    this.head.add(mesh(brim));
    const crown = new THREE.Shape();
    crown.moveTo(-0.05, 0.165);
    crown.bezierCurveTo(-0.055, 0.22, -0.02, 0.25, 0.02, 0.25);
    crown.bezierCurveTo(0.06, 0.25, 0.08, 0.22, 0.07, 0.18);
    crown.lineTo(-0.05, 0.165);
    this.head.add(mesh(crown));
    const plume = (len: number, curl: number, wid: number) => {
      const s = new THREE.Shape();
      const n = 14;
      const left: THREE.Vector2[] = [];
      const right: THREE.Vector2[] = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const a = u * curl;
        const x = Math.sin(a) * len * 0.55;
        const y = (1 - Math.cos(a)) * 0 + u * len;
        const w = wid * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (0.7 + 0.3 * Math.sin(u * 40));
        left.push(new THREE.Vector2(x - w * Math.cos(a), y + w * Math.sin(a) * 0.3));
        right.push(new THREE.Vector2(x + w * Math.cos(a), y - w * Math.sin(a) * 0.3));
      }
      s.moveTo(left[0].x, left[0].y);
      for (const p of left) s.lineTo(p.x, p.y);
      for (let i = right.length - 1; i >= 0; i--) s.lineTo(right[i].x, right[i].y);
      const g = new THREE.Group();
      g.add(mesh(s));
      return g;
    };
    for (const [x, len, curl, wid, rot] of [
      [0.0, 0.34, 1.3, 0.035, 0.1],
      [0.03, 0.28, 1.7, 0.03, -0.2],
      [-0.02, 0.24, 0.9, 0.028, 0.45],
    ] as const) {
      const p = plume(len, curl, wid);
      p.position.set(x, 0.23, 0);
      p.rotation.z = rot;
      this.head.add(p);
      this.plumes.push(p);
    }
    // the MC arm (front arm, toward screen-left): shoulder at the front of the bodice
    this.armU = new THREE.Group();
    this.armU.position.set(-0.04, 0.79, 0);
    this.body.add(this.armU);
    const upper = new THREE.Shape();
    upper.moveTo(-0.02, 0);
    upper.lineTo(-0.016, -0.17);
    upper.lineTo(0.016, -0.17);
    upper.lineTo(0.022, 0);
    this.armU.add(mesh(upper));
    this.armL = new THREE.Group();
    this.armL.position.set(0, -0.165, 0);
    this.armU.add(this.armL);
    const lower = new THREE.Shape();
    lower.moveTo(-0.016, 0);
    lower.lineTo(-0.012, -0.15);
    // a hand, fingers spread a little
    lower.lineTo(-0.02, -0.18);
    lower.lineTo(-0.006, -0.2);
    lower.lineTo(0.0, -0.215);
    lower.lineTo(0.008, -0.2);
    lower.lineTo(0.016, -0.19);
    lower.lineTo(0.012, -0.15);
    lower.lineTo(0.016, 0);
    this.armL.add(mesh(lower));
    // the back arm holds a folding fan
    this.fanArm = new THREE.Group();
    this.fanArm.position.set(0.05, 0.78, 0);
    this.body.add(this.fanArm);
    const fa = new THREE.Shape();
    fa.moveTo(-0.015, 0);
    fa.lineTo(0.05, -0.12);
    fa.lineTo(0.03, -0.2);
    fa.lineTo(0.015, -0.2);
    fa.lineTo(0.03, -0.12);
    fa.lineTo(-0.02, -0.02);
    this.fanArm.add(mesh(fa));
    const fs = new THREE.Shape();
    fs.moveTo(0, 0);
    fs.absarc(0, 0, 0.11, Math.PI * 0.25, Math.PI * 0.75, false);
    fs.lineTo(0, 0);
    this.fan = mesh(fs);
    this.fan.position.set(0.022, -0.2, 0);
    this.fanArm.add(this.fan);
  }
  set(p: DamePose, time: number) {
    this.body.rotation.z = -p.lean * 0.12;
    this.head.rotation.z = -p.nod * 0.25;
    // arm: 0 hangs, 1 flung up and out toward screen-left, elbow nearly straight
    this.armU.rotation.z = lerp(0.12, -2.25, p.arm);
    this.armL.rotation.z = lerp(0.35, 0.25, p.arm) + Math.sin(time * 2.1) * 0.04 * p.arm;
    this.fanArm.rotation.z = lerp(0.1, 0.9, p.fan);
    this.fan.scale.setScalar(Math.max(0.05, p.fan));
    this.fan.rotation.z = lerp(0, -0.4, p.fan) + Math.sin(time * 5.0) * 0.12 * p.fan;
    this.plumes.forEach((pl, i) => {
      pl.rotation.z = [0.1, -0.2, 0.45][i] + Math.sin(time * (1.3 + i * 0.4) + i) * 0.08 * p.plume;
    });
  }
}

// ---------------------------------------------------------------- the office
export class HcOffice {
  readonly group = new THREE.Group();
  /** the machine's side of the door (coda): lit blue, only seen through the gap */
  readonly behind = new THREE.Group();
  lights!: {
    key: THREE.SpotLight;
    fill: THREE.HemisphereLight;
    door: THREE.RectAreaLight;
    doorFloor: THREE.RectAreaLight;
    lime: THREE.SpotLight;
    behind: THREE.PointLight;
  };
  private props = new Map<PropKey, THREE.Object3D>();
  private lampRoot = new THREE.Group();
  private lampInst: ModelInstance | null = null;
  private lampEmissive: THREE.MeshStandardMaterial[] = [];
  private bulbLocal = new THREE.Vector3(0, 0.33, 0.02);
  private keyTarget = new THREE.Object3D();
  private limeTarget = new THREE.Object3D();
  private glassMat!: THREE.MeshStandardMaterial;
  private behindMat!: THREE.MeshBasicMaterial;
  private doorLeaf = new THREE.Group();
  private letters: Text3D | null = null;
  private dust: Dust | null = null;
  private dustGroup = new THREE.Group();
  private dame = new DameCutout();
  private flapPivot = new THREE.Group();
  private mouthLocal = new THREE.Vector3();
  private mouthDir = new THREE.Vector3(-0.55, -0.15, 0.82).normalize();
  private wallMats: THREE.MeshStandardMaterial[] = [];
  private jolters: { obj: THREE.Object3D; y: number; seed: number }[] = [];
  private constructor(readonly cin: Cinema) {}

  static async create(cin: Cinema, opts: OfficeOpts = {}): Promise<HcOffice> {
    const o = new HcOffice(cin);
    await artReady();
    await o.build(opts);
    return o;
  }

  private want(opts: OfficeOpts, k: PropKey) {
    return opts.props?.[k] ?? true;
  }

  private async build(opts: OfficeOpts) {
    const cin = this.cin;
    initArea();
    enableShadows(cin.renderer);
    const G = this.group;
    const O = OFFICE;

    // ---------------- lights
    const key = new THREE.SpotLight(HC.lamp, 0, 6, 1.05, 0.65, 2);
    key.castShadow = true;
    key.shadow.mapSize.set(opts.shadowSize ?? 2048, opts.shadowSize ?? 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.012;
    key.shadow.camera.near = 0.03;
    key.shadow.camera.far = 6;
    key.shadow.radius = 3;
    key.target = this.keyTarget;
    G.add(key, this.keyTarget);
    const fill = new THREE.HemisphereLight(0x5a4632, 0x120c08, 0.6);
    G.add(fill);
    const door = new THREE.RectAreaLight(HC.cherenkov, 0, O.door.glassW, O.door.glassY1 - O.door.glassY0);
    door.position.set(O.door.x, (O.door.glassY0 + O.door.glassY1) / 2, O.wallZ + 0.02);
    door.lookAt(O.door.x, (O.door.glassY0 + O.door.glassY1) / 2, 5);
    G.add(door);
    // the light that leaks under and round the door onto the floorboards
    const doorFloor = new THREE.RectAreaLight(HC.cherenkov, 0, O.door.w * 0.9, 0.05);
    doorFloor.position.set(O.door.x, O.floorY + 0.03, O.wallZ + 0.01);
    doorFloor.lookAt(O.door.x, O.floorY + 0.03, 5);
    G.add(doorFloor);
    const lime = new THREE.SpotLight(0xffd9a8, 0, 12, 0.32, 0.55, 2);
    lime.castShadow = true;
    lime.shadow.mapSize.set(2048, 2048);
    lime.shadow.camera.near = 0.5;
    lime.shadow.camera.far = 12;
    lime.shadow.bias = -0.0005;
    lime.shadow.camera.layers.set(DAME_LAYER);
    lime.position.set(-1.6, 1.4, 3.2);
    lime.target = this.limeTarget;
    this.limeTarget.position.set(O.door.x - 0.4, 0.7, O.wallZ);
    G.add(lime, this.limeTarget);
    const behind = new THREE.PointLight(HC.cherenkov, 0, 4, 2);
    behind.position.set(O.door.x, 0.6, O.wallZ - 0.5);
    G.add(behind);
    this.lights = { key, fill, door, doorFloor, lime, behind };

    // ---------------- room
    if (this.want(opts, 'room')) {
      const room = new THREE.Group();
      const dam = damaskTex();
      const wallH = O.ceilY - O.floorY;
      const wainY = O.floorY + 0.95;
      const mkWall = (w: number, h: number, rep: [number, number]) => {
        const t = dam.clone();
        t.needsUpdate = true;
        t.repeat.set(rep[0], rep[1]);
        const m = officeMat(cin, { map: t, roughness: 0.85, env: 0.04 });
        this.wallMats.push(m);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
        mesh.receiveShadow = true;
        return mesh;
      };
      // back wall: papered above the wainscot, with a hole for the door
      const dx0 = O.door.x - O.door.w / 2 - 0.09;
      const dx1 = O.door.x + O.door.w / 2 + 0.09;
      const dTop = O.floorY + O.door.h + 0.09;
      const paperH = O.ceilY - wainY;
      const segs: [number, number, number, number][] = [
        // [x0, x1, y0, y1]
        [-O.wallX, dx0, wainY, O.ceilY],
        [dx1, O.wallX, wainY, O.ceilY],
        [dx0, dx1, dTop, O.ceilY],
      ];
      for (const [x0, x1, y0, y1] of segs) {
        const w = x1 - x0;
        const h = y1 - y0;
        const m = mkWall(w, h, [w / 0.55, h / 0.55]);
        (m.material as THREE.MeshStandardMaterial).map!.offset.set(x0 / 0.55, y0 / 0.55);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, O.wallZ);
        room.add(m);
      }
      void paperH;
      // wainscot: mahogany panels below the dado rail
      const wood = woodTex(0.75, 3);
      const wainMat = officeMat(cin, { map: wood, roughness: 0.45, env: 0.12 });
      const panel = (x0: number, x1: number, z: number, rotY = 0) => {
        const w = x1 - x0;
        if (w <= 0.01) return;
        const g = new THREE.Group();
        const back = new THREE.Mesh(new THREE.BoxGeometry(w, wainY - O.floorY, 0.02), wainMat);
        back.position.set(0, (wainY + O.floorY) / 2, 0);
        back.receiveShadow = true;
        g.add(back);
        const n = Math.max(1, Math.round(w / 0.55));
        for (let i = 0; i < n; i++) {
          const pw = w / n;
          const raised = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.1, wainY - O.floorY - 0.32, 0.018), wainMat);
          raised.position.set(-w / 2 + pw * (i + 0.5), (wainY + O.floorY) / 2 + 0.03, 0.012);
          raised.receiveShadow = true;
          g.add(raised);
        }
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, 0.04), wainMat);
        rail.position.set(0, wainY, 0.012);
        g.add(rail);
        const skirting = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.03), wainMat);
        skirting.position.set(0, O.floorY + 0.08, 0.01);
        g.add(skirting);
        g.position.set((x0 + x1) / 2, 0, z);
        g.rotation.y = rotY;
        room.add(g);
      };
      panel(-O.wallX, dx0, O.wallZ + 0.01);
      panel(dx1, O.wallX, O.wallZ + 0.01);
      // picture rail
      const pr = new THREE.Mesh(new THREE.BoxGeometry(O.wallX * 2, 0.03, 0.03), wainMat);
      pr.position.set(0, O.floorY + 2.35, O.wallZ + 0.015);
      room.add(pr);
      // side walls
      for (const sx of [-1, 1]) {
        const d = 6;
        const m = mkWall(d, wallH, [d / 0.55, wallH / 0.55]);
        m.position.set(sx * O.wallX, (O.floorY + O.ceilY) / 2, O.wallZ + d / 2);
        m.rotation.y = (-sx * Math.PI) / 2;
        room.add(m);
      }
      // floor
      const pl = planksTex();
      pl.map.repeat.set(7, 7);
      pl.rough.repeat.set(7, 7);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), officeMat(cin, { map: pl.map, roughnessMap: pl.rough, roughness: 1, env: 0.1 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, O.floorY, O.wallZ + 3.5);
      floor.receiveShadow = true;
      room.add(floor);
      // ceiling
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), officeMat(cin, { color: 0x1a1410, roughness: 1, env: 0.02 }));
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(0, O.ceilY, O.wallZ + 3.5);
      room.add(ceil);
      G.add(room);
      this.props.set('room', room);
    }

    // ---------------- the MACHINE door
    if (this.want(opts, 'door')) {
      const dg = new THREE.Group();
      const wood = woodTex(0.85, 5);
      const woodMat = officeMat(cin, { map: wood, roughness: 0.42, env: 0.14 });
      const D = O.door;
      // architrave
      const arch = (w: number, h: number, x: number, y: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), woodMat);
        m.position.set(x, y, O.wallZ + 0.02);
        m.castShadow = m.receiveShadow = true;
        dg.add(m);
      };
      arch(0.09, D.h + 0.09, D.x - D.w / 2 - 0.045, O.floorY + (D.h + 0.09) / 2);
      arch(0.09, D.h + 0.09, D.x + D.w / 2 + 0.045, O.floorY + (D.h + 0.09) / 2);
      arch(D.w + 0.18, 0.11, D.x, O.floorY + D.h + 0.045);
      // the leaf, hinged on its left edge
      this.doorLeaf.position.set(D.x - D.w / 2, 0, O.wallZ - 0.01);
      dg.add(this.doorLeaf);
      const leaf = new THREE.Group();
      leaf.position.set(D.w / 2, 0, 0);
      this.doorLeaf.add(leaf);
      const T = 0.045;
      const stile = (w: number, h: number, x: number, y: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, T), woodMat);
        m.position.set(x, y, 0);
        m.castShadow = m.receiveShadow = true;
        leaf.add(m);
      };
      const gw = D.glassW;
      const gy0 = D.glassY0;
      const gy1 = D.glassY1;
      // stiles and rails round the glass, a solid panelled lower half
      stile((D.w - gw) / 2, D.h, -D.w / 2 + (D.w - gw) / 4, O.floorY + D.h / 2);
      stile((D.w - gw) / 2, D.h, D.w / 2 - (D.w - gw) / 4, O.floorY + D.h / 2);
      stile(gw, O.floorY + D.h - gy1, 0, (gy1 + O.floorY + D.h) / 2);
      stile(gw, gy0 - O.floorY, 0, (gy0 + O.floorY) / 2);
      // lower raised panels
      for (const py of [O.floorY + 0.32, O.floorY + 0.78]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(gw - 0.08, 0.36, 0.012), woodMat);
        m.position.set(0, py, T / 2 + 0.004);
        m.receiveShadow = true;
        leaf.add(m);
      }
      // the glass: reeded, frosted, glowing from behind
      const gt = glassTex();
      this.glassMat = officeMat(cin, {
        color: 0x0b1424,
        roughness: 0.18,
        metalness: 0,
        emissive: new THREE.Color(HC.cherenkov),
        emissiveMap: gt.emis,
        emissiveIntensity: 1,
        normalMap: gt.normal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        env: 0.35,
      });
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(gw, gy1 - gy0), this.glassMat);
      glass.position.set(0, (gy0 + gy1) / 2, 0.004);
      glass.receiveShadow = true;
      leaf.add(glass);
      // gold leaf lettering, shaded black (sign-writer style)
      const tx = text3d(SHARED.door, {
        font: 'display',
        size: 0.082,
        color: HC.gilt,
        letterSpacing: 0.06,
        anchorX: 'center',
        anchorY: 'middle',
        outlineWidth: '6%',
        outlineColor: 0x120c06,
      });
      tx.position.set(0, gy1 - 0.2, 0.008);
      leaf.add(tx);
      this.letters = tx;
      // brass knob and plate
      const brass = officeMat(cin, { color: HC.brass, metalness: 1, roughness: 0.28, env: 0.6 });
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), brass);
      knob.position.set(D.w / 2 - 0.08, O.floorY + 0.98, T / 2 + 0.035);
      knob.castShadow = true;
      leaf.add(knob);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.006), brass);
      plate.position.set(D.w / 2 - 0.08, O.floorY + 0.98, T / 2 + 0.003);
      leaf.add(plate);
      // the machine's side: a bright blue room seen only through the gap
      this.behindMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(HC.cherenkov).multiplyScalar(2.5) });
      const back = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8), this.behindMat);
      back.position.set(D.x, O.floorY + 1.4, O.wallZ - 0.9);
      this.behind.add(back);
      dg.add(this.behind);
      G.add(dg);
      this.props.set('door', dg);
    }

    // ---------------- desk (real model, real scale)
    if (this.want(opts, 'desk')) {
      const m = await tryModel('desk');
      const dg = new THREE.Group();
      if (m) {
        const inst = m.instance();
        const root = inst.root;
        root.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(root, true);
        const s = O.deskH / (b.max.y - b.min.y);
        root.scale.multiplyScalar(s);
        const c = b.getCenter(new THREE.Vector3());
        root.position.set(-c.x * s, -b.max.y * s, -c.z * s);
        restyle(root, cin, { env: 0.12 });
        dg.add(root);
      } else {
        const top = new THREE.Mesh(new THREE.BoxGeometry(O.deskW, 0.04, O.deskD), officeMat(cin, { color: HC.mahogany }));
        top.position.y = -0.02;
        dg.add(top);
      }
      G.add(dg);
      this.props.set('desk', dg);
    }

    // ---------------- blotter
    if (this.want(opts, 'blotter')) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.004, 0.38), officeMat(cin, { map: blotterTex(), roughness: 0.62, env: 0.06 }));
      bl.position.copy(O.slots.blotter).setY(0.002);
      bl.receiveShadow = true;
      bl.castShadow = true;
      G.add(bl);
      this.props.set('blotter', bl);
    }

    // ---------------- the lamp (real model) = the key light's body
    if (this.want(opts, 'lamp')) {
      const m = await tryModel('lamp');
      this.lampRoot.position.copy(O.slots.lamp);
      this.lampRoot.rotation.y = LAMP_YAW;
      if (m) {
        const inst = m.instance();
        this.lampInst = inst;
        const root = inst.root;
        root.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(root, true);
        const H = 0.42;
        const s = H / (b.max.y - b.min.y);
        root.scale.multiplyScalar(s);
        const c = b.getCenter(new THREE.Vector3());
        root.position.set(-c.x * s, -b.min.y * s, -c.z * s);
        // find the shade: the widest mesh near the top; the bulb sits under its middle
        root.updateMatrixWorld(true);
        let shadeBox: THREE.Box3 | null = null;
        let best = 0;
        root.traverse((ob) => {
          const me = ob as THREE.Mesh;
          if (!me.isMesh) return;
          const bb = new THREE.Box3().setFromObject(me, true);
          const w = bb.max.x - bb.min.x;
          if (bb.min.y > H * 0.55 && w > best) {
            best = w;
            shadeBox = bb;
          }
        });
        if (shadeBox) {
          const sb = shadeBox as THREE.Box3;
          this.bulbLocal.set((sb.min.x + sb.max.x) / 2, sb.min.y + (sb.max.y - sb.min.y) * 0.25, (sb.min.z + sb.max.z) / 2 + 0.01);
        }
        eachMaterial(root, (mm) => {
          const sm = mm.clone() as THREE.MeshStandardMaterial;
          sm.envMap = cin.envMap;
          sm.envMapIntensity = 0.5;
          if (sm.emissiveMap || sm.emissive?.getHex()) this.lampEmissive.push(sm);
          return sm;
        });
        root.traverse((ob) => {
          const me = ob as THREE.Mesh;
          if (me.isMesh) {
            me.castShadow = false;
            me.receiveShadow = true;
          }
        });
        this.lampRoot.add(root);
      }
      G.add(this.lampRoot);
      this.props.set('lamp', this.lampRoot);
    }

    // ---------------- inkwell and pen
    if (this.want(opts, 'inkwell')) {
      const g = new THREE.Group();
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfd0c8, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.55, envMap: cin.envMap, envMapIntensity: 0.9 });
      const well = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), glass);
      well.position.y = 0.025;
      well.castShadow = true;
      g.add(well);
      const ink = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.05), officeMat(cin, { color: 0x05070a, roughness: 0.1, env: 0.6 }));
      ink.position.y = 0.018;
      g.add(ink);
      const brass = officeMat(cin, { color: HC.brass, metalness: 1, roughness: 0.3, env: 0.6 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.016, 24), brass);
      cap.position.y = 0.058;
      cap.castShadow = true;
      g.add(cap);
      // a dip pen resting in a groove
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0025, 0.17, 10), officeMat(cin, { color: 0x1a0d08, roughness: 0.35, env: 0.3 }));
      pen.rotation.z = Math.PI / 2;
      pen.rotation.y = 0.3;
      pen.position.set(-0.02, 0.004, 0.06);
      pen.castShadow = true;
      g.add(pen);
      g.position.copy(O.slots.inkwell);
      G.add(g);
      this.props.set('inkwell', g);
      this.jolters.push({ obj: g, y: g.position.y, seed: 1 });
    }

    // ---------------- letter tray
    if (this.want(opts, 'tray')) {
      const g = new THREE.Group();
      const wm = officeMat(cin, { map: woodTex(0.9, 7), roughness: 0.5, env: 0.12 });
      const W = 0.24;
      const D = 0.3;
      const H = 0.045;
      const th = 0.008;
      const base = new THREE.Mesh(new THREE.BoxGeometry(W, th, D), wm);
      base.position.y = th / 2;
      g.add(base);
      for (const [w, d, x, z] of [
        [W, th, 0, D / 2],
        [W, th, 0, -D / 2],
        [th, D, W / 2, 0],
        [th, D, -W / 2, 0],
      ] as const) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wm);
        s.position.set(x, H / 2, z);
        s.castShadow = s.receiveShadow = true;
        g.add(s);
      }
      base.receiveShadow = true;
      g.position.copy(O.slots.tray);
      g.rotation.y = -0.12;
      G.add(g);
      this.props.set('tray', g);
    }

    // ---------------- the pneumatic tube terminal
    if (this.want(opts, 'tube')) {
      const g = new THREE.Group();
      const brass = officeMat(cin, { color: HC.brass, metalness: 1, roughness: 0.26, env: 0.7 });
      const dark = officeMat(cin, { color: 0x2a1c10, metalness: 0.6, roughness: 0.4, env: 0.3 });
      // foot
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.02, 40), brass);
      foot.position.y = 0.01;
      g.add(foot);
      // the receiving chamber (a lathe: base moulding, barrel, collar)
      const prof = [
        [0.0, 0.02],
        [0.06, 0.02],
        [0.062, 0.03],
        [0.052, 0.04],
        [0.05, 0.15],
        [0.058, 0.16],
        [0.058, 0.175],
        [0.045, 0.185],
        [0.04, 0.2],
        [0.0, 0.2],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), brass);
      g.add(body);
      // the spout: a short flared tube angled toward the blotter
      const spout = new THREE.Group();
      spout.position.set(0, 0.11, 0);
      const dir = this.mouthDir.clone();
      const yaw = Math.atan2(dir.x, dir.z);
      spout.rotation.y = yaw;
      g.add(spout);
      const sprof = [
        [0.033, 0.0],
        [0.033, 0.07],
        [0.042, 0.095],
        [0.046, 0.1],
        [0.04, 0.1],
        [0.036, 0.09],
        [0.028, 0.07],
        [0.028, 0.0],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const sp = new THREE.Mesh(new THREE.LatheGeometry(sprof, 40), brass);
      sp.rotation.x = Math.PI / 2 - 0.18;
      spout.add(sp);
      const mouthInner = new THREE.Mesh(new THREE.CircleGeometry(0.028, 32), officeMat(cin, { color: 0x050302, roughness: 1, env: 0 }));
      mouthInner.position.set(0, -0.015, 0.098);
      mouthInner.rotation.x = -0.18;
      spout.add(mouthInner);
      // the flap, hinged at the top of the mouth
      this.flapPivot.position.set(0, 0.03, 0.1);
      this.flapPivot.rotation.x = -0.18;
      spout.add(this.flapPivot);
      const flap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.005, 40), brass);
      flap.rotation.x = Math.PI / 2;
      flap.position.set(0, -0.044, 0.003);
      this.flapPivot.add(flap);
      this.mouthLocal.set(Math.sin(yaw) * 0.1, 0.11 - 0.012, Math.cos(yaw) * 0.1);
      // the riser up to the ceiling, then a bend back to the wall
      const riser = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.19, 0),
        new THREE.Vector3(0, 0.6, 0),
        new THREE.Vector3(0.02, 1.05, -0.12),
        new THREE.Vector3(0.1, 1.35, -0.8),
        new THREE.Vector3(0.18, 1.5, OFFICE.wallZ - O.slots.tube.z + 0.06),
        new THREE.Vector3(0.18, OFFICE.ceilY + 0.1, OFFICE.wallZ - O.slots.tube.z + 0.06),
      ]);
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(riser, 120, 0.024, 24, false), brass);
      pipe.castShadow = true;
      g.add(pipe);
      // collars on the pipe
      for (const u of [0.08, 0.3, 0.55, 0.8]) {
        const p = riser.getPoint(u);
        const tng = riser.getTangent(u);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.018, 32), brass);
        col.position.copy(p);
        col.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tng);
        g.add(col);
      }
      // a pressure gauge on the chamber
      const gauge = new THREE.Group();
      gauge.position.set(0.0, 0.15, 0.058);
      const gb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 32), brass);
      gb.rotation.x = Math.PI / 2;
      gauge.add(gb);
      const [gc, gx] = canvas(256, 256);
      gx.fillStyle = '#EFE6D2';
      gx.fillRect(0, 0, 256, 256);
      gx.strokeStyle = '#16120E';
      gx.lineWidth = 4;
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (0.75 + i * 0.15);
        gx.beginPath();
        gx.moveTo(128 + Math.cos(a) * 95, 128 + Math.sin(a) * 95);
        gx.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
        gx.stroke();
      }
      gx.lineWidth = 6;
      gx.beginPath();
      gx.moveTo(128, 128);
      gx.lineTo(128 + Math.cos(Math.PI * 1.9) * 88, 128 + Math.sin(Math.PI * 1.9) * 88);
      gx.stroke();
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.018, 32), officeMat(cin, { map: texture(gc), roughness: 0.4, env: 0.2 }));
      face.position.z = 0.0065;
      gauge.add(face);
      g.add(gauge);
      // brass maker's plate
      const [pc, px] = canvas(512, 128);
      px.fillStyle = '#B08A48';
      px.fillRect(0, 0, 512, 128);
      inkText(px, HC_WORDS.tubePlate, 256, 82, { font: font('display', 800, 54), color: '#2A1A0C', align: 'center', track: 6, uneven: 0.4 });
      const plateM = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.0175), officeMat(cin, { map: texture(pc), metalness: 0.8, roughness: 0.35, env: 0.5 }));
      const pa = yaw + 0.9;
      plateM.position.set(Math.sin(pa) * 0.0515, 0.085, Math.cos(pa) * 0.0515);
      plateM.rotation.y = pa;
      g.add(plateM);
      void dark;
      g.traverse((ob) => {
        const me = ob as THREE.Mesh;
        if (me.isMesh) {
          me.castShadow = true;
          me.receiveShadow = true;
        }
      });
      g.position.copy(O.slots.tube);
      G.add(g);
      this.props.set('tube', g);
    }

    // ---------------- dust motes in the lamp beam
    if (this.want(opts, 'dust') && (opts.dust ?? 900) > 0) {
      this.dust = new Dust(cin.lensUniforms, opts.dust ?? 900, new THREE.Vector3(16, 9, 16), new THREE.Color(HC.lampHot));
      this.dust.mat.uniforms.uScale.value = 0.7;
      this.dust.mat.uniforms.uRise.value = 0.03;
      this.dustGroup.add(this.dust.points);
      this.dustGroup.scale.setScalar(0.075);
      this.dustGroup.position.set(O.slots.lamp.x + 0.35, 0.3, O.slots.lamp.z + 0.2);
      G.add(this.dustGroup);
      this.props.set('dust', this.dustGroup);
    }

    // ---------------- her cut-out (only its shadow is ever seen)
    G.add(this.dame.group);
  }

  /** world point and direction letters leave the tube mouth */
  tubeMouth(): { pos: THREE.Vector3; dir: THREE.Vector3 } {
    const pos = this.mouthLocal.clone().add(OFFICE.slots.tube);
    return { pos, dir: this.mouthDir.clone() };
  }
  lampPos(): THREE.Vector3 {
    this.lampRoot.updateMatrixWorld(true);
    return this.bulbLocal.clone().applyMatrix4(this.lampRoot.matrixWorld);
  }
  doorCentre(): THREE.Vector3 {
    const D = OFFICE.door;
    return new THREE.Vector3(D.x, (D.glassY0 + D.glassY1) / 2, OFFICE.wallZ);
  }

  set(s: OfficeState, sub?: SubFrame) {
    const t = s.t ?? sub?.t ?? 0;
    const O = OFFICE;
    const L = this.lights;
    const heat = clamp01(s.heat ?? 0);
    const warm = clamp01(Math.max(s.lampWarm ?? 0, heat * 0.8));
    const lamp = clamp01(s.lamp ?? 1);
    // shown props
    for (const [k, obj] of this.props) obj.visible = s.show?.[k] ?? true;

    // ---- the lamp: rock on its base, the key light from the bulb, jittered over a bulb-sized disc
    const rock = s.lampRock ?? 0;
    this.lampRoot.rotation.set(rock * 0.6, LAMP_YAW, rock);
    this.lampRoot.updateMatrixWorld(true);
    const bulb = this.bulbLocal.clone().applyMatrix4(this.lampRoot.matrixWorld);
    let jx = 0;
    let jz = 0;
    if (sub && sub.n > 1) {
      const r = Math.sqrt((sub.k + 0.5) / sub.n) * 0.035;
      const a = sub.k * GOLDEN + 1.3;
      jx = Math.cos(a) * r;
      jz = Math.sin(a) * r;
    }
    L.key.position.set(bulb.x + jx, bulb.y - 0.01, bulb.z + jz);
    // aim: down and forward, toward the blotter (follows the rock)
    const aim = new THREE.Vector3().subVectors(LAMP_AIM, bulb).applyAxisAngle(new THREE.Vector3(0, 0, 1), rock).add(bulb);
    this.keyTarget.position.copy(aim);
    const flick = 1 + 0.012 * Math.sin(t * 31.0) * Math.sin(t * 7.3);
    const lampCol = new THREE.Color(HC.lamp).lerp(new THREE.Color(HC.heat), warm * 0.85);
    L.key.color.copy(lampCol);
    L.key.intensity = lamp * 9.0 * flick * (1 - warm * 0.45);
    for (const m of this.lampEmissive) m.emissiveIntensity = lamp * (1 - warm * 0.5) * 0.9;

    // ---- fill: warm bounce off the blotter and desk
    L.fill.intensity = (0.25 + 0.55 * lamp) * (s.fill ?? 1);
    L.fill.color.set(0x5a4632).lerp(new THREE.Color(HC.heat), heat * 0.4);

    // ---- the door: breathing blue
    const doorAmt = s.door ?? 1;
    const breath = 1 + 0.16 * (s.doorBreath ?? 1) * Math.sin((t * Math.PI * 2) / 4.6) + 0.04 * (s.doorBreath ?? 1) * Math.sin(t * 1.7 + 1);
    const dg = doorAmt * breath;
    if (this.glassMat) this.glassMat.emissiveIntensity = 1.6 * dg;
    L.door.intensity = 3.2 * dg;
    L.doorFloor.intensity = 9 * dg;
    // door ajar (swings away from us on its left hinge)
    const ajar = clamp01(s.doorAjar ?? 0);
    const open = clamp01(s.doorOpen ?? 0);
    this.doorLeaf.rotation.y = Math.max(ajar * 0.42, open * 1.75);
    const gap = Math.max(ajar, open);
    this.behind.visible = gap > 0.001;
    L.behind.intensity = gap * 6 * doorAmt;
    if (this.behindMat) this.behindMat.color.set(HC.cherenkov).multiplyScalar(2.2 * doorAmt * (s.behindGlow ?? 1));
    // gold letters catch the lamp a little
    if (this.letters) {
      const c = new THREE.Color(HC.gilt).multiplyScalar(0.55 + 0.35 * lamp);
      (this.letters as unknown as { color: THREE.Color }).color = c;
    }

    // ---- heat: the paper on the walls warms
    for (const m of this.wallMats) m.color.set(0xffffff).lerp(new THREE.Color(1.25, 0.8, 0.55), heat * 0.6);

    // ---- dust
    if (this.dust) {
      this.dust.update(t);
      this.dust.mat.uniforms.uAmt.value = (s.dust ?? 1) * lamp * 0.9;
    }

    // ---- the limelight and her shadow
    const lime = clamp01(s.limelight ?? 0);
    L.lime.intensity = lime * 60;
    if (sub && sub.n > 1) {
      const r = Math.sqrt((sub.k + 0.5) / sub.n) * 0.08;
      const a = sub.k * GOLDEN;
      L.lime.position.set(-1.6 + Math.cos(a) * r, 1.4 + Math.sin(a) * r, 3.2);
    }
    const dm = s.dame ?? {};
    const size = dm.size ?? 1.9;
    const pose = typeof dm.pose === 'string' ? DAME_POSES[dm.pose] : (dm.pose ?? DAME_POSES.idle);
    // the cut-out stands just in front of the wall; the shadow lands where the limelight throws it
    const dx = dm.x ?? O.door.x - 0.7;
    this.dame.group.visible = lime > 0.001;
    this.dame.group.position.set(dx, dm.y ?? O.floorY + 0.05, O.wallZ + 0.35);
    this.dame.group.scale.setScalar(size);
    this.dame.set(pose, dm.time ?? t);
    this.limeTarget.position.set(dx + 0.15, (dm.y ?? O.floorY) + size * 0.55, O.wallZ);

    // ---- the tube flap
    this.flapPivot.rotation.x = -0.18 - clamp01(s.flap ?? 0) * 1.5;

    // ---- desk jolt: loose props hop
    const jolt = s.jolt ?? 0;
    for (const j of this.jolters) j.obj.position.y = j.y + jolt * 0.006 * (0.6 + hash(j.seed) * 0.8);
    void hash2;
    void laidPaper;
  }
}
