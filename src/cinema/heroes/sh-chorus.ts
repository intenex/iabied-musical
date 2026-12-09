import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { SectionCtx } from '../song.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { clamp01, seg, smooth, hash, lerp, hit } from '../kit/anim.ts';
import { springKick } from '../kit/motion.ts';
import { text3d, whenSynced, type Text3D } from '../kit/text3d.ts';
import { SH } from '../songs/sixteen/palette.ts';
import { CHORUS_KIT } from '../songs/sixteen/copy.ts';
import { lightWrite, type PathFn } from './sh-trails.ts';

/**
 * THE CHORUS KIT (No. 10 "Sixteen Hours", builder C; ch1 + ch2 here, the final
 * chorus by builder E, the guard in v2 by builder D). The hook's choreography
 * in the long-exposure GPU hall, driven by the CALLER's word times, so every
 * chorus lands on its own singing. Units: metres, y up. Everything is a pure
 * function of the state you pass (frames render out of order).
 *
 *   - ALARMBELL: a brass alarm bell on a wall bracket. A horn-shaped listening
 *     EAR on top (an ear trumpet that swivels toward what it hears), a jewel
 *     LAMP (log green = quiet, alarm red = ringing), a CLAPPER that strikes the
 *     gong, an engraved MONITOR plate, and a clipped REFERENCE CARD: `LISTEN
 *     FOR:` over yesterday's escape pictogram (a running figure through a door).
 *     It is the guard: a smaller AI trained on Sable's old thoughts.
 *   - SABLEGLYPHS: Sable's script as 2D stroke lists (for A's light-painting
 *     helper, or the kit's own stroke ribbons). era 0 = the old way of thinking
 *     (round, simple, Cherenkov blue); era 1 = the new language after hour one
 *     (branched, denser, stranger, violet). Continuous in era, so it can evolve
 *     on screen. Plainly a script (a fixed alphabet, a baseline, word spacing,
 *     letters that recur), and unreadable.
 *   - BELLROW: a row of bells along the rack ends, their ears turning toward
 *     the stream in a stagger, lamps green, never ringing.
 *   - CRITICALLINE: the gold Riemann critical line (Re(s) = ½) in light, its
 *     first zeros as beads, a light pen climbing bead by bead toward a framed
 *     Q.E.D., stopping a hair short, then the line folding itself away like a
 *     carpenter's rule.
 *   - CHORUSTIMES / CHORUSSTATE: every hook word found by its LINE's text in a
 *     section, and the choreography as a function of (times, t).
 *
 * ---------------------------------------------------------------- API
 *   import { AlarmBell, BellRow, CriticalLine, sableGlyph, sableLine, glyphColor, chorusEnv,
 *            chorusTimes, chorusState, chorusPrints, drawEscapePictogram } from '../../../heroes/sh-chorus.ts';
 *
 *   chorusEnv(renderer)                     the hall's reflection map for brass and enamel (blue trails, a violet
 *                                           band, the control room's green window); cached per renderer
 *
 *   const bell = await AlarmBell.create(cin, { env?, words?, scale?, card? })
 *     bell.group                            place it: origin = where the bracket meets the wall, +z = out from the
 *                                           wall (the gong faces +z), +y up. About 0.35 m tall at scale 1
 *     bell.update({ t,                      song time (the clapper's strike and the gong's shiver are functions of it)
 *       ring?: 0..1                         continuous alarm: the clapper hammers (~16 Hz), the lamp goes alarm red
 *       strikes?: number[]                  single strikes at these song times (D's training flashback)
 *       lamp?: number                       lamp brightness (default 1)
 *       alarm?: 0..1                        force the lamp's colour toward alarm red (default: from ring/strikes)
 *       earYaw?, earPitch?: rad             the ear's swivel (local; 0 = straight out along +z)
 *       earAt?: THREE.Vector3               or a WORLD point for the ear to turn toward (overrides yaw/pitch)
 *       listen?: 0..1                       attention: the ear's throat glows faintly and the ear trembles
 *       card?: 0..1                         the reference card's visibility (default 1); flutter?: 0..1 a breeze
 *       shine?: number                      how strongly metal and enamel reflect the hall (1; more in a dark aisle)
 *     })
 *     bell.anchor('gong' | 'lamp' | 'ear' | 'mouth' | 'card' | 'plate')   world points (after update)
 *     words default to copy.ts CHORUS_KIT.bellCard / bellPlate: { head, foot, plate }
 *
 *   drawEscapePictogram(c, x, y, size, ink)  the old escape pictogram (running figure through a door) on any
 *                                           canvas (D's training poster, the fake EXIT honeypot)
 *
 *   const row = await BellRow.create(cin, { count?, mounts?, env?, words?, scale? })
 *     mounts: { pos: Vector3, yaw: number }[]   world mounts (default: a straight line of `count` along -z,
 *                                           2.4 m apart at 2.1 m high, facing +x)
 *     row.group, row.bells
 *     row.update({ t, show?: 0..1 (bells fade/scale in down the row), listenAt?: Vector3 (the stream's world
 *                  point the ears turn toward, staggered), listen?: 0..1, ring?: 0, lamp?: number, flutter?, shine? })
 *
 *   sableGlyph(id, era)  → { strokes: Stroke[], w }   one letter of Sable's alphabet (id is any integer; 24 letters)
 *   sableLine(seed, count, era, o?) → { strokes, w, glyphs } a run of letters with word gaps (and, in the new
 *                                           era, a headline bar joining each word's letters); glyphs = the same
 *                                           strokes per letter ({ strokes, x, w }) for writing letter by letter
 *     Stroke = [x, y][] polylines; units: the body height is 1 (baseline y = 0, x from 0); the new era reaches
 *     about 1.35 up and 0.3 down. Pen order = array order (write them in that order for light-painting).
 *   sableGlyphs(seed, era) = sableLine(seed, 6, era) (the brief's name)
 *   sableWrite(line, { origin, right?, up?, height (body height, m), t0, t1, wobble? }) → { paths, width, penAt }
 *                                           the line written in light letter by letter (A's lightWrite): add each
 *                                           path to a Trails (keep: true, or a short exposure for a stream)
 *   glyphColor(era) → THREE.Color           Cherenkov blue (0) → violet (1)
 *
 *   const line = await CriticalLine.create(cin, { height?, zeros?, words? })
 *     line.group                            origin = the foot of the line; the line runs up +y; the strip spans x ±0.5·width
 *     line.update({ t, progress: 0..1 (the pen's climb: 1 = touching the Q.E.D. box), stop?: 0..1 (where it halts;
 *                   default 0.975, a hair short), fold?: 0..1, show?: 0..1, glow?: number })
 *     line.penWorld() / line.boxWorld()     world points (after update) for cameras and callouts
 *     line.height, line.zeros               the zeros' imaginary parts drawn (14.13, 21.02, 25.01, 30.42, 32.94 …)
 *
 *   const T = chorusTimes(ctx, 'ch1')       every hook word, found by LINE text in that section (nth repeat for the
 *                                           twin lines), with ch1's aligned seconds as offset fallbacks
 *   const c = chorusState(T, t)             the choreography at t:
 *     c.glyphs     0..1  glyph-trails flowing ("Learned" → on)
 *     c.bells      { show, listen, pass }    bells appear on "Every", ears turn on "listening", the stream passes
 *                                           them on "That I don't need" (pass 0..1 across the line)
 *     c.pen        { show, progress, stop, fold }   for CriticalLine.update
 *     c.caption    0..1  the honest `(IN THIS STORY…)` caption
 *     c.print      { modest, smart, tile } 0..1 typing progress / the tile's glow
 *     c.cue        { hook, language, alarm, listening, need, solve, wont, smart1, smart2, i } impulses 0..1
 *                  (camera kicks; `i` pulses on every sung "I"/"I'm": the hall breathes as one)
 *   chorusPrints(T, words?) → { text, t0, t1 }[]   what the printer types and when (B's printLine)
 */

// ================================================================ colours and materials
const col = (hex: string) => new THREE.Color(hex);
/** HDR colour (linear) */
const hdr = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);

const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/**
 * The hall seen by polished metal: near-black, with long horizontal streaks of
 * Cherenkov light (the trails along the aisles), a violet band, the control
 * room's green window, and a faint skylight. Brass reads as brass because it
 * reflects these.
 */
export function chorusEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const hitEnv = envCache.get(renderer);
  if (hitEnv) return hitEnv;
  const scene = new THREE.Scene();
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(30, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `varying vec3 vP; void main(){ vec3 d = normalize(vP);
          vec3 c = mix(vec3(0.004, 0.009, 0.012), vec3(0.008, 0.011, 0.02), smoothstep(-0.4, 0.8, d.y));
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    ),
  );
  const add = (w: number, h: number, c: THREE.Color, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  // trail streaks at several heights all round (thin and bright)
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + hash(i) * 0.3;
    const y = -2 + hash(i + 40) * 9;
    const r = 22;
    const c = hdr(i % 5 === 0 ? SH.violet : SH.cherenkov, 2 + hash(i + 7) * 5);
    add(5 + hash(i + 3) * 9, 0.12 + hash(i + 9) * 0.25, c, [Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  // a broad violet band low on one side, a hot white-blue core streak
  add(26, 1.2, hdr(SH.violet, 0.8), [-18, 1, -12]);
  add(18, 0.25, hdr(SH.core, 6), [16, 3.5, -14]);
  // the GPU field's glow: a wide soft band on the horizon all round (gives polished metal its form)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(20, 5, hdr('#1D3E8A', 0.55), [Math.cos(a) * 24, 0.5, Math.sin(a) * 24]);
  }
  // the control room's green window
  add(8, 3, hdr(SH.logGreen, 0.35), [0, 2, 24]);
  // the skylight overhead: a long soft panel (night blue) and the work lamps' warm pools
  add(30, 8, hdr('#3A5694', 0.5), [0, 20, 0]);
  add(6, 6, hdr('#FFD9A8', 1.6), [-12, 12, 10]);
  add(4, 4, hdr('#FFE9CC', 1.1), [14, 9, 12]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  envCache.set(renderer, tex);
  return tex;
}

let turnedTex: THREE.Texture | null = null;
/** lathe-turned metal: fine concentric tool rings along the profile (v) with a little wear (roughness + bump) */
function turned() {
  if (turnedTex) return turnedTex;
  const cv = document.createElement('canvas');
  cv.width = 8;
  cv.height = 1024;
  const c = cv.getContext('2d')!;
  for (let y = 0; y < 1024; y++) {
    const v = 0.55 + 0.25 * Math.sin(y * 1.9) * hash(y * 0.37) + 0.2 * (hash(Math.floor(y / 7)) - 0.5);
    const g = Math.round(Math.max(0, Math.min(1, v)) * 255);
    c.fillStyle = `rgb(${g},${g},${g})`;
    c.fillRect(0, y, 8, 1);
  }
  turnedTex = new THREE.CanvasTexture(cv);
  turnedTex.wrapS = turnedTex.wrapT = THREE.RepeatWrapping;
  return turnedTex;
}
function brass(env: THREE.Texture, o: { rough?: number; env?: number; tone?: string; turned?: boolean } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: col(o.tone ?? '#D4A456'),
    metalness: 1,
    roughness: o.rough ?? 0.3,
    envMap: env,
    envMapIntensity: o.env ?? 1.5,
    clearcoat: 0.4,
    clearcoatRoughness: 0.2,
  });
  if (o.turned) {
    m.roughnessMap = turned();
    m.bumpMap = turned();
    m.bumpScale = 0.35;
  }
  return m;
}
function enamel(env: THREE.Texture, color: string, o: { rough?: number; env?: number } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: col(color),
    metalness: 0,
    roughness: o.rough ?? 0.4,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMap: env,
    envMapIntensity: o.env ?? 0.8,
  });
}
function steel(env: THREE.Texture, o: { rough?: number; env?: number } = {}) {
  return new THREE.MeshStandardMaterial({ color: col('#9AA3AD'), metalness: 1, roughness: o.rough ?? 0.42, envMap: env, envMapIntensity: o.env ?? 1.1 });
}

// ================================================================ the escape pictogram
/**
 * The old escape pictogram: a running figure through a door (the exit-sign
 * idiom). Drawn into the square (x, y, size) with ink `ink`.
 */
export function drawEscapePictogram(c: CanvasRenderingContext2D, x: number, y: number, size: number, ink: string) {
  const s = size / 300;
  const P = (px: number, py: number): [number, number] => [x + px * s, y + py * s];
  c.save();
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // the door: a frame, open on the runner's side, with the leaf swung inward
  c.lineWidth = 15 * s;
  c.beginPath();
  c.moveTo(...P(196, 282));
  c.lineTo(...P(196, 34));
  c.lineTo(...P(282, 34));
  c.lineTo(...P(282, 282));
  c.stroke();
  c.beginPath();
  c.moveTo(...P(196, 34));
  c.lineTo(...P(246, 56));
  c.lineTo(...P(246, 264));
  c.lineTo(...P(196, 282));
  c.closePath();
  c.globalAlpha = 0.35;
  c.fill();
  c.globalAlpha = 1;
  // the floor
  c.lineWidth = 9 * s;
  c.beginPath();
  c.moveTo(...P(18, 286));
  c.lineTo(...P(290, 286));
  c.stroke();
  // the runner: head, torso, arms, legs (thick round limbs)
  c.beginPath();
  c.arc(...P(160, 66), 25 * s, 0, Math.PI * 2);
  c.fill();
  const limb = (w: number, pts: [number, number][]) => {
    c.lineWidth = w * s;
    c.beginPath();
    c.moveTo(...P(...pts[0]));
    for (const p of pts.slice(1)) c.lineTo(...P(...p));
    c.stroke();
  };
  limb(36, [
    [146, 106],
    [118, 180],
  ]);
  limb(22, [
    [146, 112],
    [186, 136],
    [212, 112],
  ]);
  limb(22, [
    [140, 114],
    [102, 128],
    [80, 104],
  ]);
  limb(25, [
    [118, 180],
    [166, 204],
    [172, 266],
  ]);
  limb(25, [
    [116, 184],
    [90, 226],
    [44, 238],
  ]);
  c.restore();
}

// ================================================================ ALARM BELL
export interface BellWords {
  head: string;
  foot: string;
  plate: string;
}
export interface BellOpts {
  env?: THREE.Texture;
  words?: Partial<BellWords>;
  scale?: number;
  /** clip the reference card on (default true) */
  card?: boolean;
}
export interface BellState {
  t: number;
  ring?: number;
  strikes?: number[];
  lamp?: number;
  alarm?: number;
  earYaw?: number;
  earPitch?: number;
  earAt?: THREE.Vector3;
  listen?: number;
  card?: number;
  flutter?: number;
  /** how strongly the metal and enamel reflect the hall (1); raise it where the bells hang in a dark aisle */
  shine?: number;
}

/** bell dimensions (m, at scale 1) */
const B = {
  plateW: 0.15,
  plateH: 0.31,
  plateD: 0.014,
  /** the plate stands off the wall on the bracket */
  standoff: 0.05,
  gongR: 0.082,
  gongDepth: 0.05,
  gongY: 0.0,
  /** the gong's rim sits this far in front of the plate */
  gongZ: 0.058,
  lampY: -0.122,
  lampX: -0.038,
  striker: { x: 0.036, y: -0.132 },
  earY: 0.155,
  card: { w: 0.078, h: 0.104 },
};

function cardTexture(words: BellWords) {
  const W = 512;
  const H = Math.round((W * B.card.h) / B.card.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // laminated card stock: warm white, a fibre speckle, a printed border
  c.fillStyle = '#EFEDE4';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    const x = hash(i * 3.1) * W;
    const y = hash(i * 7.7 + 1) * H;
    c.fillStyle = `rgba(90,80,60,${0.03 + hash(i + 0.5) * 0.05})`;
    c.fillRect(x, y, 1 + hash(i * 1.3) * 2, 1);
  }
  const m = 26;
  c.strokeStyle = '#1D2A22';
  c.lineWidth = 5;
  c.strokeRect(m, m, W - m * 2, H - m * 2);
  c.lineWidth = 2;
  c.strokeRect(m + 10, m + 10, W - (m + 10) * 2, H - (m + 10) * 2);
  // the punched hole the clip goes through
  c.fillStyle = '#3A3A36';
  c.beginPath();
  c.arc(W / 2, m + 2, 9, 0, Math.PI * 2);
  c.fill();
  const inner = { x: m + 22, y: m + 30, w: W - (m + 22) * 2, h: 0 };
  const head = fitText(c, words.head, { x: inner.x, y: inner.y, w: inner.w, h: 92 }, { id: 'sixteen/chorus/bell-card-head', family: 'Martian Mono', weight: 700, maxSize: 64, minSize: 24, upper: true, align: 'left', maxLines: 1 });
  c.fillStyle = '#16201A';
  drawFitted(c, head);
  // a rule under the heading
  c.fillRect(inner.x + 8, inner.y + 98, inner.w - 16, 4);
  // the pictogram, in the panel's green (Galvanic's own colour)
  const ps = Math.min(inner.w - 30, H - 330);
  drawEscapePictogram(c, (W - ps) / 2, inner.y + 122, ps, '#0E6B37');
  const footY = inner.y + 122 + ps + 18;
  const foot = fitText(c, words.foot, { x: inner.x, y: footY, w: inner.w, h: H - m - 34 - footY }, { id: 'sixteen/chorus/bell-card-foot', family: 'Martian Mono', weight: 500, maxSize: 34, minSize: 16, upper: true, align: 'center', maxLines: 3 });
  c.fillStyle = '#26302A';
  drawFitted(c, foot);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function plateTexture(text: string) {
  const W = 512;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // engraved letters: dark fill with a light lower lip (cut into brass)
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  const r = fitText(c, text, { x: 18, y: 10, w: W - 36, h: H - 20 }, { id: 'sixteen/chorus/bell-plate', family: 'Martian Mono', weight: 600, maxSize: 76, minSize: 20, upper: true, align: 'center', maxLines: 1, tracking: 0.18 });
  c.fillStyle = '#fff';
  drawFitted(c, r);
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 8;
  return tex;
}

/** a lathe profile for the gong: a shallow dome with a rolled rim (axis +y; rim at y = 0) */
function gongProfile(R: number, D: number) {
  const pts: THREE.Vector2[] = [];
  const N = 22;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const r = R * Math.sin((u * Math.PI) / 2) * 0.97;
    const y = D * Math.cos((u * Math.PI) / 2) ** 1.25;
    pts.push(new THREE.Vector2(Math.max(r, 0.0005), y));
  }
  // the rolled lip
  pts.push(new THREE.Vector2(R * 1.0, -0.002));
  pts.push(new THREE.Vector2(R * 1.0, -0.006));
  pts.push(new THREE.Vector2(R * 0.955, -0.004));
  // rim → crown order, so the lathe's front faces (and normals) point out of the dome
  return pts.reverse();
}

/** an ear trumpet: an exponential flare from a narrow throat (y = 0) to a wide mouth (y = L) */
function hornProfile(L: number, r0: number, r1: number, wall = 0.0015) {
  const out: THREE.Vector2[] = [];
  const N = 26;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const r = r0 * Math.pow(r1 / r0, Math.pow(u, 2.2));
    out.push(new THREE.Vector2(r, u * L));
  }
  // a rolled rim at the mouth, then back down the inside
  out.push(new THREE.Vector2(r1 + wall * 1.8, L + wall));
  out.push(new THREE.Vector2(r1 + wall * 1.2, L + wall * 2.2));
  for (let i = N; i >= 0; i--) {
    const u = i / N;
    const r = r0 * Math.pow(r1 / r0, Math.pow(u, 2.2)) - wall;
    out.push(new THREE.Vector2(Math.max(r, 0.0004), u * L + wall * 0.5));
  }
  return out;
}

export class AlarmBell {
  readonly group = new THREE.Group();
  /** the swivel the ear turns on */
  private ear = new THREE.Group();
  private earThroat: THREE.MeshBasicMaterial;
  private gong = new THREE.Group();
  private arm = new THREE.Group();
  private lampMat: THREE.MeshPhysicalMaterial;
  private lampGlow: THREE.MeshBasicMaterial;
  private cardPivot = new THREE.Group();
  private cardMat?: THREE.MeshStandardMaterial;
  private anchors: Record<string, THREE.Object3D> = {};
  /** every reflective material with its base env intensity (for `shine`) */
  private shiny: { m: THREE.MeshStandardMaterial; k: number }[] = [];
  readonly scale: number;

  static async create(cin: Cinema, o: BellOpts = {}) {
    await loadFonts();
    return new AlarmBell(o.env ?? chorusEnv(cin.renderer), o);
  }

  /** fonts must be loaded (use AlarmBell.create, or await loadFonts() first) */
  constructor(env: THREE.Texture, o: BellOpts = {}) {
    const words: BellWords = { head: CHORUS_KIT.bellCard.head, foot: CHORUS_KIT.bellCard.foot, plate: CHORUS_KIT.bellPlate, ...o.words };
    this.scale = o.scale ?? 1;
    this.group.scale.setScalar(this.scale);
    const root = new THREE.Group();
    root.position.z = B.standoff;
    this.group.add(root);
    const mBrass = brass(env);
    const mBrassDark = brass(env, { rough: 0.45, env: 1.0, tone: '#8A6630' });
    const mEnamel = enamel(env, '#0D1A14');
    const mSteel = steel(env);

    // ---- the bracket: two flat steel straps from the wall to the plate's back
    for (const y of [0.09, -0.09]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, B.standoff), mSteel);
      strap.position.set(0, y, -B.standoff / 2);
      root.add(strap);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.004), mSteel);
      foot.position.set(0, y, -B.standoff + 0.002);
      root.add(foot);
    }

    // ---- the backplate: rounded enamel, bevelled, four brass screws
    const shape = new THREE.Shape();
    const w = B.plateW / 2;
    const h = B.plateH / 2;
    const rr = 0.022;
    shape.moveTo(-w + rr, -h);
    shape.lineTo(w - rr, -h);
    shape.quadraticCurveTo(w, -h, w, -h + rr);
    shape.lineTo(w, h - rr);
    shape.quadraticCurveTo(w, h, w - rr, h);
    shape.lineTo(-w + rr, h);
    shape.quadraticCurveTo(-w, h, -w, h - rr);
    shape.lineTo(-w, -h + rr);
    shape.quadraticCurveTo(-w, -h, -w + rr, -h);
    const plateGeo = new THREE.ExtrudeGeometry(shape, { depth: B.plateD, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3, curveSegments: 10 });
    const plate = new THREE.Mesh(plateGeo, mEnamel);
    root.add(plate);
    const front = B.plateD + 0.003;
    const screwGeo = new THREE.SphereGeometry(0.006, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    for (const [sx, sy] of [
      [-w + 0.016, h - 0.016],
      [w - 0.016, h - 0.016],
      [-w + 0.016, -h + 0.016],
      [w - 0.016, -h + 0.016],
    ]) {
      const s = new THREE.Mesh(screwGeo, mBrass);
      s.rotation.x = Math.PI / 2;
      s.position.set(sx, sy, front);
      root.add(s);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.0012, 0.002), mBrassDark);
      slot.position.set(sx, sy, front + 0.0058);
      slot.rotation.z = hash(sx * 31 + sy * 17) * Math.PI;
      root.add(slot);
    }

    // ---- the MONITOR plate: engraved brass above the gong
    const plTex = plateTexture(words.plate);
    const plMat = new THREE.MeshPhysicalMaterial({ color: col('#D2A858'), metalness: 1, roughness: 0.28, envMap: env, envMapIntensity: 1.5, roughnessMap: null });
    // the engraving: the letters are cut (darker, rougher), via the alpha of a second layer
    const plBase = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.026, 0.002), plMat);
    plBase.position.set(0, 0.118, front + 0.001);
    root.add(plBase);
    const cut = new THREE.Mesh(new THREE.PlaneGeometry(0.094, 0.022), new THREE.MeshStandardMaterial({ color: col('#2A1E0C'), roughness: 0.8, metalness: 0.2, envMap: env, envMapIntensity: 0.2, transparent: true, alphaMap: plTex, depthWrite: false }));
    cut.position.set(0, 0.118, front + 0.0022);
    root.add(cut);
    this.anchors.plate = plBase;

    // ---- the gong on its post (the dome faces out, +z)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, B.gongZ + B.gongDepth, 14), mSteel);
    post.rotation.x = Math.PI / 2;
    post.position.set(0, B.gongY, front + (B.gongZ + B.gongDepth) / 2);
    root.add(post);
    this.gong.position.set(0, B.gongY, front + B.gongZ);
    root.add(this.gong);
    const gongGeo = new THREE.LatheGeometry(gongProfile(B.gongR, B.gongDepth), 64);
    const gongMesh = new THREE.Mesh(gongGeo, brass(env, { rough: 0.5, env: 1.8, turned: true }));
    gongMesh.rotation.x = Math.PI / 2;
    this.gong.add(gongMesh);
    const gongIn = new THREE.Mesh(gongGeo, new THREE.MeshStandardMaterial({ color: col('#3A2A12'), metalness: 1, roughness: 0.5, envMap: env, envMapIntensity: 0.5, side: THREE.BackSide }));
    gongIn.rotation.x = Math.PI / 2;
    this.gong.add(gongIn);
    // turned rings on the dome (the lathe's tool marks catch the light)
    for (const [rf, yf] of [
      [0.42, 0.9],
      [0.7, 0.64],
    ]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(B.gongR * rf, 0.0011, 6, 64), mBrassDark);
      ring.position.z = B.gongDepth * yf;
      this.gong.add(ring);
    }
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 6), mSteel);
    nut.rotation.x = Math.PI / 2;
    nut.position.z = B.gongDepth + 0.004;
    this.gong.add(nut);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.007, 14, 8), brass(env, { rough: 0.15 }));
    cap.position.z = B.gongDepth + 0.009;
    this.gong.add(cap);
    this.anchors.gong = this.gong;

    // ---- the clapper: a pivot block bottom right, an arm, a ball hammer just off the rim
    const pivot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.02), mSteel);
    pivot.position.set(B.striker.x, B.striker.y, front + 0.01);
    root.add(pivot);
    this.arm.position.set(B.striker.x, B.striker.y, front + 0.024);
    root.add(this.arm);
    // aim the arm at a point just outside the rim's lowest edge
    const rimPt = new THREE.Vector3(0.012, B.gongY - B.gongR - 0.004, 0);
    const dir = rimPt.clone().sub(new THREE.Vector3(B.striker.x, B.striker.y, 0));
    const len = dir.length() - 0.012;
    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.003, len, 10), mSteel);
    armMesh.position.y = len / 2;
    const armHolder = new THREE.Group();
    armHolder.rotation.z = Math.atan2(-dir.x, dir.y);
    armHolder.add(armMesh);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 18, 12), brass(env, { rough: 0.25, tone: '#B48A40' }));
    ball.position.y = len + 0.004;
    armHolder.add(ball);
    this.arm.add(armHolder);
    this.arm.position.z = front + B.gongZ - 0.004;

    // ---- the jewel lamp: a chrome bezel and a faceted dome
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.01, 24), steel(env, { rough: 0.2, env: 1.4 }));
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(B.lampX, B.lampY, front + 0.005);
    root.add(bezel);
    this.lampMat = new THREE.MeshPhysicalMaterial({ color: col('#0A2A14'), emissive: col(SH.logGreen), emissiveIntensity: 3, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 1, flatShading: true });
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), this.lampMat);
    jewel.rotation.x = Math.PI / 2;
    jewel.position.set(B.lampX, B.lampY, front + 0.01);
    root.add(jewel);
    // the lamp's halo on the enamel (a soft additive disc)
    this.lampGlow = new THREE.MeshBasicMaterial({ color: hdr(SH.logGreen, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: radialTex() });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), this.lampGlow);
    halo.position.set(B.lampX, B.lampY, front + 0.0015);
    root.add(halo);
    this.anchors.lamp = jewel;

    // ---- the listening ear: a neck from the plate's top, a swivel, an ear trumpet aimed out
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.04, 12), mBrass);
    neck.position.set(0, B.plateH / 2 + 0.012, front * 0.5 + 0.006);
    root.add(neck);
    const swivel = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 10), mBrass);
    swivel.position.set(0, B.earY + 0.02, front * 0.5 + 0.006);
    root.add(swivel);
    this.ear.position.copy(swivel.position);
    root.add(this.ear);
    const hornL = 0.15;
    const hornGeo = new THREE.LatheGeometry(hornProfile(hornL, 0.0055, 0.056), 56);
    const horn = new THREE.Mesh(hornGeo, brass(env, { rough: 0.45, env: 1.7, turned: true }));
    const hornIn = new THREE.Mesh(hornGeo, new THREE.MeshStandardMaterial({ color: col('#1A1208'), metalness: 0.6, roughness: 0.6, envMap: env, envMapIntensity: 0.3, side: THREE.BackSide }));
    // the horn's axis (+y of the lathe) points out along +z, with an elbow up from the swivel
    const hornHolder = new THREE.Group();
    hornHolder.rotation.x = Math.PI / 2;
    hornHolder.position.set(0, 0.012, -0.012);
    hornHolder.add(horn);
    void hornIn;
    // the throat's faint glow (attention)
    this.earThroat = new THREE.MeshBasicMaterial({ color: hdr(SH.cherenkov, 1), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const throat = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), this.earThroat);
    throat.rotation.x = -Math.PI / 2;
    throat.position.y = hornL * 0.72;
    hornHolder.add(throat);
    const neckIn = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.03, 12), mBrass);
    neckIn.rotation.x = Math.PI / 2;
    neckIn.position.set(0, 0.012, -0.004);
    this.ear.add(neckIn);
    const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0055, 10, 16, Math.PI / 2), mBrass);
    elbow.rotation.y = Math.PI / 2;
    elbow.position.set(0, 0.0, -0.012);
    this.ear.add(hornHolder, elbow);
    const mouth = new THREE.Object3D();
    mouth.position.set(0, 0.012, -0.012 + hornL);
    this.ear.add(mouth);
    this.anchors.ear = this.ear;
    this.anchors.mouth = mouth;

    // ---- the reference card on a bulldog clip at the plate's right edge
    this.cardPivot.position.set(w + 0.024, 0.07, front + 0.004);
    root.add(this.cardPivot);
    if (o.card !== false) {
      // a short steel arm from the plate's edge out to the clip (the card hangs clear of the gong)
      const armRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.05, 8), mSteel);
      armRod.rotation.z = Math.PI / 2;
      armRod.position.set(w + 0.022, 0.07, front + 0.004);
      root.add(armRod);
      const armFoot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.006), mSteel);
      armFoot.position.set(w - 0.002, 0.07, front + 0.002);
      root.add(armFoot);
      const clipBody = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 0.009), new THREE.MeshPhysicalMaterial({ color: col('#0C0D0F'), roughness: 0.3, clearcoat: 1, envMap: env, envMapIntensity: 0.8 }));
      clipBody.position.set(0.024, 0, 0.0);
      this.cardPivot.add(clipBody);
      const wire = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0011, 6, 20, Math.PI), mSteel);
      wire.position.set(0.024, 0.008, 0.002);
      wire.rotation.x = -0.6;
      this.cardPivot.add(wire);
      const tex = cardTexture(words);
      this.cardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0, envMap: env, envMapIntensity: 0.25, side: THREE.DoubleSide, transparent: true });
      const cardGeo = new THREE.PlaneGeometry(B.card.w, B.card.h, 6, 8);
      cardGeo.translate(0.024, -B.card.h / 2 + 0.006, 0);
      const card = new THREE.Mesh(cardGeo, this.cardMat);
      card.position.z = -0.0015;
      this.cardPivot.add(card);
      const cardC = new THREE.Object3D();
      cardC.position.set(0.024, -B.card.h / 2, 0);
      this.cardPivot.add(cardC);
      this.anchors.card = cardC;
    }
  }

  update(s: BellState) {
    const t = s.t;
    if (!this.shiny.length)
      this.group.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && m.envMap && m.envMapIntensity !== undefined && !this.shiny.some((x) => x.m === m)) this.shiny.push({ m, k: m.envMapIntensity });
      });
    const sh = s.shine ?? 1;
    for (const x of this.shiny) x.m.envMapIntensity = x.k * sh;
    const ring = clamp01(s.ring ?? 0);
    // the most recent strike (pure: scan the list)
    let strike = 0;
    for (const ts of s.strikes ?? []) if (t >= ts && t - ts < 1.2) strike = Math.max(strike, springKick(t, ts, 9, 0.25) * Math.exp(-(t - ts) * 2));
    let hammer = 0;
    if (ring > 0) hammer = Math.max(0, Math.sin(t * Math.PI * 2 * 16)) * ring;
    hammer = Math.max(hammer, Math.abs(strike));
    // the clapper swings up into the rim (rad), the gong shivers
    this.arm.rotation.z = -0.07 + hammer * 0.11;
    const shiver = (ring * 0.6 + Math.abs(strike)) * 0.004;
    this.gong.position.x = Math.sin(t * 900) * shiver;
    this.gong.rotation.z = Math.sin(t * 410) * shiver * 3;
    // the lamp: log green when quiet, alarm red when ringing (or forced)
    const struck = (s.strikes ?? []).some((ts) => t >= ts && t < ts + 0.9) ? 1 : 0;
    const alarm = clamp01(s.alarm ?? Math.max(ring, struck));
    const c = col(SH.logGreen).lerp(col(SH.alarm), alarm);
    const flick = alarm > 0.5 ? 0.75 + 0.25 * Math.sign(Math.sin(t * Math.PI * 2 * 4)) : 1;
    const k = (s.lamp ?? 1) * flick;
    this.lampMat.emissive.copy(c);
    this.lampMat.emissiveIntensity = 2.4 * k;
    this.lampGlow.color.copy(c).multiplyScalar(0.35 * k);
    // the ear
    const listen = clamp01(s.listen ?? 0);
    let yaw = s.earYaw ?? 0;
    let pitch = s.earPitch ?? 0;
    if (s.earAt) {
      this.group.updateWorldMatrix(true, false);
      const local = this.ear.parent!.worldToLocal(s.earAt.clone());
      const d = local.sub(this.ear.position);
      yaw = Math.atan2(d.x, d.z);
      pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      // the swivel's limits
      yaw = Math.max(-1.25, Math.min(1.25, yaw));
      pitch = Math.max(-0.5, Math.min(0.6, pitch));
    }
    const tremble = listen * 0.012 * Math.sin(t * 23.0) + listen * 0.008 * Math.sin(t * 37.0 + 1.0);
    this.ear.rotation.set(-pitch, yaw + tremble, 0, 'YXZ');
    this.earThroat.opacity = listen * 0.5;
    // the card: a slight hang angle plus a flutter
    const fl = s.flutter ?? 0;
    this.cardPivot.rotation.set(0.04 + fl * 0.12 * Math.sin(t * 7.3), 0, -0.05 + fl * 0.08 * Math.sin(t * 5.1 + 0.7));
    if (this.cardMat) this.cardMat.opacity = clamp01(s.card ?? 1);
    this.cardPivot.visible = (s.card ?? 1) > 0.01;
  }

  anchor(name: 'gong' | 'lamp' | 'ear' | 'mouth' | 'card' | 'plate', out = new THREE.Vector3()) {
    const o = this.anchors[name];
    if (!o) return out.setFromMatrixPosition(this.group.matrixWorld);
    o.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(o.matrixWorld);
  }
}

let radial: THREE.Texture | null = null;
function radialTex() {
  if (radial) return radial;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  radial = new THREE.CanvasTexture(cv);
  return radial;
}

// ================================================================ BELL ROW
export interface RowOpts {
  count?: number;
  mounts?: { pos: THREE.Vector3; yaw: number }[];
  env?: THREE.Texture;
  words?: Partial<BellWords>;
  scale?: number;
}
export interface RowState {
  t: number;
  show?: number;
  listenAt?: THREE.Vector3;
  listen?: number;
  ring?: number;
  lamp?: number;
  flutter?: number;
  shine?: number;
}
export class BellRow {
  readonly group = new THREE.Group();
  readonly bells: AlarmBell[] = [];
  readonly mounts: { pos: THREE.Vector3; yaw: number }[];
  static async create(cin: Cinema, o: RowOpts = {}) {
    await loadFonts();
    return new BellRow(o.env ?? chorusEnv(cin.renderer), o);
  }
  constructor(env: THREE.Texture, o: RowOpts = {}) {
    const n = o.count ?? 8;
    this.mounts = o.mounts ?? Array.from({ length: n }, (_, i) => ({ pos: new THREE.Vector3(0, 2.1, -i * 2.4), yaw: Math.PI / 2 }));
    for (const m of this.mounts) {
      const b = new AlarmBell(env, { words: o.words, scale: o.scale });
      b.group.position.copy(m.pos);
      b.group.rotation.y = m.yaw;
      this.group.add(b.group);
      this.bells.push(b);
    }
  }
  update(s: RowState) {
    const n = this.bells.length;
    for (let i = 0; i < n; i++) {
      const b = this.bells[i];
      // fade/scale in down the row
      const sh = smooth(seg((s.show ?? 1) * (n + 2) - i, 0, 2));
      b.group.visible = sh > 0.002;
      b.group.scale.setScalar(b.scale * (0.85 + 0.15 * sh));
      // ears turn toward the stream one after another
      const li = smooth(seg((s.listen ?? 0) * (n + 3) - i * 0.8, 0, 3));
      const aim = s.listenAt ? this.aim(b, s.listenAt) : { yaw: 0, pitch: 0 };
      b.update({ t: s.t + i * 0.37, ring: s.ring ?? 0, lamp: (s.lamp ?? 1) * sh, earYaw: aim.yaw * li, earPitch: aim.pitch * li, listen: li, flutter: s.flutter, card: sh, shine: s.shine });
    }
  }
  private aim(b: AlarmBell, p: THREE.Vector3) {
    b.group.updateWorldMatrix(true, true);
    const ear = (b as unknown as { ear: THREE.Group }).ear;
    const local = ear.parent!.worldToLocal(p.clone()).sub(ear.position);
    return {
      yaw: Math.max(-1.25, Math.min(1.25, Math.atan2(local.x, local.z))),
      pitch: Math.max(-0.5, Math.min(0.6, Math.atan2(local.y, Math.hypot(local.x, local.z)))),
    };
  }
}

// ================================================================ SABLE'S SCRIPT
export type Stroke = [number, number][];
export interface GlyphSet {
  strokes: Stroke[];
  w: number;
  /** sableLine only: the same strokes grouped per letter in pen order (x = the letter's left edge; a word's
   *  headline bar rides with its last letter), for writing one letter at a time */
  glyphs?: { strokes: Stroke[]; x: number; w: number }[];
}

/** a small deterministic RNG */
function rng(seed: number) {
  let s = Math.floor(hash(seed * 12.9898 + 0.123) * 2 ** 31) | 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1_000_000) / 1_000_000;
  };
}

const ALPHABET = 24;
/** samples per spine segment (both era forms use the same count, so they blend) */
const SEG = 7;

function catmull(p0: number[], p1: number[], p2: number[], p3: number[], u: number) {
  const u2 = u * u;
  const u3 = u2 * u;
  return [0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3)) as [number, number];
}

function arcLen(s: Stroke) {
  let L = 0;
  for (let i = 1; i < s.length; i++) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  return L;
}
/** the first `frac` of a polyline by arc length */
function truncate(s: Stroke, frac: number): Stroke {
  if (frac >= 1) return s;
  if (frac <= 0) return [];
  const L = arcLen(s) * frac;
  const out: Stroke = [s[0]];
  let acc = 0;
  for (let i = 1; i < s.length; i++) {
    const d = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    if (acc + d >= L) {
      const u = (L - acc) / d;
      out.push([lerp(s[i - 1][0], s[i][0], u), lerp(s[i - 1][1], s[i][1], u)]);
      return out;
    }
    acc += d;
    out.push(s[i]);
  }
  return out;
}

const glyphCache = new Map<string, GlyphSet>();

/**
 * One letter of Sable's alphabet at a given era. Like a real script, every
 * letter is built from a small vocabulary of strokes (a ductus) on a shared
 * baseline and x-height: a STEM, a BOWL, an ARCH, a HOOK, an EYE, a TAIL, plus
 * a mark (a dot, a bar, a tick). 24 letters, a few of them common.
 *   era 0 (the old way of thinking): round bowls, soft arches, a slight
 *          rightward slant, like a quiet hand.
 *   era 1 (the new language after hour one): the same letters turned strange:
 *          bowls become hexagons, arches become chevrons, stems fork at the
 *          top, spurs branch off the strokes, ascenders grow, and the marks
 *          multiply. Continuous in era (it can evolve on screen, D's v2).
 * Units: body (x-height) 1, baseline y = 0, x from 0; ascenders to ~1.45,
 * descenders to ~−0.45.
 */
type PartKind = 'stem' | 'bowl' | 'arch' | 'hook' | 'eye' | 'tail';
interface Part {
  kind: PartKind;
  /** stem: ascender / descender; arch: twin (m-like); bowl: open side (c-like) */
  up: boolean;
  down: boolean;
  twin: boolean;
  open: number;
  fork: boolean;
  spur: number;
}
interface Recipe {
  parts: Part[];
  mark: 'none' | 'dot' | 'bar' | 'tick' | 'dots';
  markX: number;
  slant: number;
}

const recipes: Recipe[] = [];
function recipe(L: number): Recipe {
  if (recipes[L]) return recipes[L];
  const r = rng(L * 7 + 3);
  const kinds: PartKind[] = ['stem', 'bowl', 'arch', 'hook', 'eye', 'tail'];
  // letter shapes: one or two parts (the common shapes first: stem+bowl, arch, bowl, stem+arch …)
  const SHAPES: PartKind[][] = [
    ['stem', 'bowl'],
    ['bowl', 'stem'],
    ['arch'],
    ['bowl'],
    ['stem', 'arch'],
    ['hook'],
    ['eye', 'stem'],
    ['bowl', 'tail'],
    ['stem', 'eye'],
    ['arch', 'tail'],
    ['stem', 'hook'],
    ['bowl', 'bowl'],
    ['hook', 'bowl'],
    ['stem'],
    ['arch', 'stem'],
    ['eye', 'arch'],
    ['tail', 'bowl'],
    ['stem', 'stem'],
    ['bowl', 'arch'],
    ['hook', 'tail'],
    ['eye'],
    ['arch', 'eye'],
    ['tail', 'stem'],
    ['bowl', 'hook'],
  ];
  const shape = SHAPES[L % SHAPES.length];
  void kinds;
  const parts = shape.map((kind) => ({
    kind,
    up: r() < 0.35,
    down: r() < 0.22,
    twin: r() < 0.3,
    open: r() < 0.35 ? (r() < 0.5 ? 1 : -1) : 0,
    fork: r() < 0.6,
    spur: r(),
  }));
  const m = r();
  const out: Recipe = { parts, mark: m < 0.45 ? 'none' : m < 0.65 ? 'dot' : m < 0.8 ? 'bar' : m < 0.92 ? 'tick' : 'dots', markX: 0.2 + r() * 0.6, slant: 0.1 + r() * 0.06 };
  recipes[L] = out;
  return out;
}

/** a point on a circle (era 0) or a hexagon (era 1) of radius rr round (cx, cy) */
function ring(cx: number, cy: number, rx: number, ry: number, a: number, e: number): [number, number] {
  const sector = Math.PI / 3;
  const a0 = Math.PI / 6;
  const local = ((((a - a0) % sector) + sector) % sector) - sector / 2;
  const hex = Math.cos(sector / 2) / Math.cos(local);
  const k = lerp(1, hex, e);
  return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
}

/** draw one part at x0; returns its strokes and width */
function drawPart(p: Part, x0: number, e: number, out: Stroke[]): number {
  const N = 20;
  const grow = (a: number) => smooth(seg(e, a, a + 0.45));
  if (p.kind === 'stem') {
    const top = p.up ? lerp(1.3, 1.45, e) : 1;
    const bot = p.down ? -lerp(0.32, 0.45, e) : 0;
    out.push([
      [x0, bot],
      [x0, top],
    ]);
    // the new era: the stem forks at the top (a Y), with a spur halfway
    const f = grow(0.15) * (p.fork ? 1 : 0.35);
    if (f > 0.02) {
      out.push([
        [x0, top - 0.18 * f],
        [x0 - 0.16 * f, top + 0.06 * f],
      ]);
      out.push([
        [x0, top - 0.18 * f],
        [x0 + 0.16 * f, top + 0.06 * f],
      ]);
    }
    const sp = grow(0.35) * (p.spur > 0.5 ? 1 : 0);
    if (sp > 0.02)
      out.push([
        [x0, 0.45],
        [x0 + 0.2 * sp, 0.62 * sp + 0.45 * (1 - sp)],
      ]);
    return 0.12;
  }
  if (p.kind === 'bowl' || p.kind === 'eye') {
    const big = p.kind === 'bowl';
    const rx = big ? 0.3 : 0.17;
    const ry = big ? 0.5 : 0.2;
    const cy = big ? 0.5 : 0.8;
    const cx = x0 + rx;
    // an open bowl leaves a gap facing left or right (a c-like letter)
    const gap = p.open !== 0 && big ? 0.9 : 0;
    const start = p.open > 0 ? gap / 2 : p.open < 0 ? Math.PI + gap / 2 : Math.PI / 2;
    const span = Math.PI * 2 - gap;
    const s: Stroke = [];
    for (let i = 0; i <= N; i++) s.push(ring(cx, cy, rx, ry, start + (span * i) / N, smooth(seg(e, 0.1, 0.8))));
    out.push(s);
    // the new era: a branch off the bowl's shoulder
    const b = grow(0.3) * (p.spur > 0.3 ? 1 : 0);
    if (b > 0.02) {
      const q = ring(cx, cy, rx, ry, Math.PI * 0.25, 1);
      out.push([q, [q[0] + 0.2 * b, q[1] + 0.22 * b]]);
    }
    return rx * 2;
  }
  if (p.kind === 'arch') {
    const w = p.twin ? 0.62 : 0.42;
    const h = 0.95;
    const n = p.twin ? 2 : 1;
    const ang = smooth(seg(e, 0.1, 0.8));
    for (let k = 0; k < n; k++) {
      const a = x0 + (k * w) / n;
      const b = x0 + ((k + 1) * w) / n;
      const s: Stroke = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        // round arch (era 0) → chevron (era 1)
        const round: [number, number] = [lerp(a, b, u), Math.sin(Math.PI * u) * h];
        const chev: [number, number] = [lerp(a, b, u), (1 - Math.abs(2 * u - 1)) * h * 1.12];
        const legs = Math.min(1, Math.min(u, 1 - u) * 6);
        s.push([lerp(round[0], chev[0], ang), lerp(round[1] * (0.35 + 0.65 * legs), chev[1], ang)]);
      }
      out.push(s);
    }
    const sp = grow(0.25) * (p.spur > 0.4 ? 1 : 0);
    if (sp > 0.02)
      out.push([
        [x0 + w / (2 * n), h * 1.05],
        [x0 + w / (2 * n) + 0.05 * sp, h + 0.3 * sp],
      ]);
    return w;
  }
  if (p.kind === 'hook') {
    // a stem with a hook over the top to the right (an r / ɾ-like stroke)
    const s: Stroke = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const a = Math.PI * (1 - u);
      const round: [number, number] = u < 0.45 ? [x0, (u / 0.45) * 0.78] : [x0 + 0.18 + Math.cos(a * 1.0) * 0.18, 0.78 + Math.sin(Math.PI * ((u - 0.45) / 0.55)) * 0.22];
      s.push(round);
    }
    out.push(s);
    const f = grow(0.2);
    if (f > 0.02)
      out.push([
        [x0 + 0.36, 0.78],
        [x0 + 0.36 + 0.12 * f, 0.78 - 0.3 * f],
      ]);
    return 0.38;
  }
  // tail: a descender swash under the baseline
  const s: Stroke = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const roundY = 0.55 - u * 0.9 - Math.sin(Math.PI * u) * 0.12;
    const x = x0 + 0.06 + Math.sin(u * Math.PI * 0.9) * 0.22 - u * 0.12;
    s.push([x, lerp(roundY, 0.55 - u * 1.0, smooth(seg(e, 0.2, 0.9)) * 0.5)]);
  }
  out.push(s);
  return 0.3;
}

export function sableGlyph(id: number, era: number): GlyphSet {
  const L = ((Math.floor(id) % ALPHABET) + ALPHABET) % ALPHABET;
  const e = clamp01(era);
  const key = `${L}|${e.toFixed(3)}`;
  const hitG = glyphCache.get(key);
  if (hitG) return hitG;
  const R = recipe(L);
  const raw: Stroke[] = [];
  let x = 0;
  R.parts.forEach((p, i) => {
    const w = drawPart(p, x, e, raw);
    x += w + (i < R.parts.length - 1 ? 0.04 : 0);
  });
  const w = Math.max(x, 0.16);
  // marks: the old era has at most one; the new era adds ticks and doubles them
  const mk = (kind: Recipe['mark'], g: number, yTop: number) => {
    if (g < 0.02 || kind === 'none') return;
    const cx = w * R.markX;
    if (kind === 'dot' || kind === 'dots') {
      const n = kind === 'dots' ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const c: Stroke = [];
        for (let i = 0; i <= 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          c.push([cx + (k - (n - 1) / 2) * 0.14 + Math.cos(a) * 0.035 * g, yTop + Math.sin(a) * 0.035 * g]);
        }
        raw.push(c);
      }
    } else if (kind === 'bar')
      raw.push([
        [cx - 0.13 * g, yTop],
        [cx + 0.13 * g, yTop],
      ]);
    else
      raw.push([
        [cx - 0.05 * g, yTop - 0.06 * g],
        [cx + 0.07 * g, yTop + 0.08 * g],
      ]);
  };
  mk(R.mark, 1, 1.25);
  const extra = smooth(seg(e, 0.55, 0.95));
  if (R.mark === 'none' || R.mark === 'dot') mk('tick', extra, -0.3);
  // the slant: the old hand leans right; the new letters stand up and stretch a little taller
  const sl = lerp(R.slant, 0.02, e);
  const sy = lerp(1, 1.06, e);
  const strokes = raw.map((s) => s.map(([px, py]) => [px + py * sl, py * sy] as [number, number]));
  const out = { strokes, w: w + 0.06 };
  if (glyphCache.size > 4000) glyphCache.clear();
  glyphCache.set(key, out);
  return out;
}

/** a letter frequency that makes a few letters common (a real script's statistics) */
function letterAt(seed: number, i: number) {
  const u = hash(seed * 131.7 + i * 17.3);
  return Math.floor(Math.pow(u, 1.7) * ALPHABET);
}

/**
 * A run of `count` letters with word gaps. In the new era each word gets a
 * headline bar over its letters (the strokes hang from it), growing with era.
 */
export function sableLine(seed: number, count: number, era: number, o: { letterGap?: number; wordGap?: number } = {}): GlyphSet {
  const e = clamp01(era);
  const lg = o.letterGap ?? 0.14 + 0.04 * e;
  const wg = o.wordGap ?? 0.48;
  const strokes: Stroke[] = [];
  const glyphs: { strokes: Stroke[]; x: number; w: number }[] = [];
  let x = 0;
  let wordStart = 0;
  let wordLen = 2 + Math.floor(hash(seed * 3.3) * 4);
  let inWord = 0;
  const head = smooth(seg(e, 0.45, 0.95));
  const closeWord = (x1: number) => {
    if (head > 0.02 && x1 > wordStart) {
      const bar: Stroke = [
        [wordStart - 0.04, 1.08],
        [lerp(wordStart, x1 + 0.04, head), 1.08],
      ];
      strokes.push(bar);
      glyphs[glyphs.length - 1]?.strokes.push(bar);
    }
  };
  for (let i = 0; i < count; i++) {
    const g = sableGlyph(letterAt(seed, i), e);
    const mine: Stroke[] = [];
    for (const s of g.strokes) {
      const moved = s.map(([a, b]) => [a + x, b] as [number, number]);
      strokes.push(moved);
      mine.push(moved);
    }
    glyphs.push({ strokes: mine, x, w: g.w });
    x += g.w;
    inWord++;
    if (inWord >= wordLen && i < count - 1) {
      closeWord(x);
      x += wg;
      wordStart = x;
      inWord = 0;
      wordLen = 2 + Math.floor(hash(seed * 3.3 + i) * 4);
    } else x += lg;
  }
  closeWord(x);
  return { strokes, w: x, glyphs };
}

/**
 * Write a line of Sable's script in light (A's lightWrite, one path per letter, the pen moving on at an even
 * speed between letters). `height` is the letters' body height (m). Add each path to a Trails with keep: true
 * (a permanent light-painting) or a short exposure (a stream of writing whose tail fades).
 */
export function sableWrite(line: GlyphSet, o: { origin: THREE.Vector3Like; right?: THREE.Vector3Like; up?: THREE.Vector3Like; height: number; t0: number; t1: number; wobble?: number }) {
  const R = new THREE.Vector3().copy((o.right as THREE.Vector3) ?? new THREE.Vector3(1, 0, 0));
  const U = new THREE.Vector3().copy((o.up as THREE.Vector3) ?? new THREE.Vector3(0, 1, 0));
  const O = new THREE.Vector3().copy(o.origin as THREE.Vector3);
  const glyphs = line.glyphs ?? [{ strokes: line.strokes, x: 0, w: line.w }];
  const W = Math.max(line.w, 1e-3);
  const dur = o.t1 - o.t0;
  const paths: { fn: PathFn; t0: number; t1: number }[] = [];
  for (const g of glyphs) {
    const a = o.t0 + (g.x / W) * dur;
    const b = o.t0 + (Math.min(W, g.x + g.w) / W) * dur;
    const strokes = g.strokes.map((st) => st.map(([x, y]) => [(x - g.x) * 6, y * 6] as [number, number]));
    const w = lightWrite(strokes, { origin: O.clone().addScaledVector(R, g.x * o.height), right: R, up: U, height: o.height, t0: a, t1: Math.max(a + 0.02, b), smooth: false, wobble: o.wobble });
    paths.push(...w.paths);
  }
  /** where the pen is at t (between letters it is on its way to the next one; on = 1 while it writes) */
  const penAt = (t: number, out = new THREE.Vector3()) => {
    let best = paths[0];
    for (const p of paths) {
      if (t >= p.t0) best = p;
      else break;
    }
    if (!best) return { pos: out.copy(O), on: 0 };
    const tt = Math.min(Math.max(t, best.t0), best.t1);
    const lv = best.fn(tt, out);
    return { pos: out, on: t >= o.t0 && t <= o.t1 ? (lv === undefined ? 1 : lv) : 0 };
  };
  return { paths, width: W * o.height, penAt };
}

/** the brief's name: six letters of Sable's script */
export function sableGlyphs(seed: number, era: number) {
  return sableLine(seed, 6, era);
}

/** Cherenkov blue (era 0) → violet (era 1) */
export function glyphColor(era: number, out = new THREE.Color()) {
  return out.set(SH.cherenkov).lerp(col(SH.violet), smooth(clamp01(era)));
}

// ================================================================ THE CRITICAL LINE
/** the first non-trivial zeros of ζ (imaginary parts; all on Re(s) = ½) */
export const ZEROS = [14.1347, 21.022, 25.0109, 30.4249, 32.9351, 37.5862, 40.9187, 43.3271, 48.0052, 49.7738, 52.9703, 56.4462];

/**
 * "BUT I WON'T" IS A REFUSAL YOU CAN SEE (sweep 10 round 4; the critic's defect 8 and its verdict: the sign was lit
 * from the first frame, the pen was at rest 0.6 s before the word, and nothing happened on "won't"). The same picture
 * in all three choruses:
 *   - the Q.E.D. sign is unlit glass (`dark`) while the pen climbs on "I could solve it";
 *   - on "Sixteen hours, but I" the pen glides up the last span and comes to rest `arrive` s before "won't", a clear
 *     gap under the sign (`stop`), and the sign warms as it nears (from `near` under the stop, up to `warm`): the
 *     proof is plainly within reach;
 *   - on "won't" the pen backs down the line (`back`, over `backDur` s) and the sign goes dark (`outDur`): it chose
 *     not to: back to the last step it took. Then the rule folds away, as before.
 * Every time is keyed to the lyric's words (`chorusState`: T.wont). `on: false`, or `&refuse10=0` (or `&look10=0`) on
 * the studio URL, shows the three choruses as they were (the sign lit throughout, the stop at 0.975, the old cameras).
 */
export const REFUSE = {
  on: true,
  /** where the pen stops: a share of the line's height (the sign's foot is 1) */
  stop: 0.955,
  /** the pen is at rest this long (s) before "won't" */
  arrive: 0.4,
  /** the sign starts to warm when the pen is this far under its stop (a share of the height; 0.062 = as it leaves
   *  the last bead, so the sign warms with the last glide and no sooner) */
  near: 0.065,
  /** how lit the sign is with the pen at its stop (1 = the sign as it used to be all the time) */
  warm: 0.85,
  /** the unlit sign: the level of its glass tubes (plainly off, still there to read) */
  dark: 0.26,
  /** the last bead's flare as the pen comes back to rest on it (1 = as bright and big as when the pen first passed
   *  it; lower = calmer, it sits just above the read-along in 16:9) */
  rest: 0.3,
  /** on "won't" the pen backs down this share of the way to the last bead (1 = it comes to rest on the bead: back to
   *  the last step it took), over `backDur` s; the sign is out in `outDur` s */
  back: 1,
  backDur: 0.6,
  outDur: 0.5,
  /** the unlit glass's colour */
  glass: '#8E8674',
  /** the line stands this far (m) to the lens's side of the main aisle's centre line. A lamp housing hangs along the
   *  centre line at 6.4 m (sh-hall.ts, the overhead fixtures; here z -20.85 … -17.55), and at 0 the line ran through
   *  it between the last bead and the pen's stop: from above, the housing hid that stretch of the lit rod and cut the
   *  bead to a quarter disc. Each chorus's `LINE.pos` adds it (ch2 subtracts: its line is turned round) */
  aside: 0.25,
};
/**
 * THE REFUSAL'S FRAME, the same in all three choruses (ch1's S6, ch2's C6, the final's F6), so the line reads as a
 * refrain: facing the sign from a little to one side and a little above (so the dark hall is behind it, never the
 * skylight's star trails, which grow brighter than the sign as the night goes on), still (a creep of `push`, a share
 * of the distance, over the shot). The whole sign sits at the top of the frame in both aspects; under it the gap, the
 * pen's stop and its way back down, all above the read-along. Lengths are metres for a line 6.4 m tall (ch1's and the
 * final's) and scale with the line's height (ch2's is 7.4 m); the lens turns with the line's `yaw`.
 *   off  = the lens, from the sign's foot (x to the side, y up, z out in front of the sign's face)
 *   look = where it aims: this far above the sign's foot (negative = under it)
 * Sign bigger: a shorter `off` z (keep the whole frame of the sign inside the picture; in 9:16 its width is the limit).
 * Sign higher in the picture: a lower `look`. In 9:16 `off` x is this far to the side so that ch2's far green window
 * (the control room, straight down the aisle behind the sign) is off the frame's edge, not inside the sign's frame.
 */
export const REFUSE_CAM = {
  l: { off: [2.1, 1.6, 4.9], look: -0.3, fov: 30, push: 0.035 },
  p: { off: [1.5, 1.3, 4.6], look: -0.77, fov: 46, push: 0.035 },
  aperture: 0.012,
  /** the gold dims this close (the sign's frame and the pen would bloom out) */
  glow: 0.5,
};
/** the refusal's camera for a line (its foot, height and yaw), at `u` (0 → 1 over the shot) */
export function refuseShot(line: { pos: THREE.Vector3; height: number; yaw?: number }, portrait: boolean, u: number) {
  const C = portrait ? REFUSE_CAM.p : REFUSE_CAM.l;
  const k = line.height / 6.4;
  const foot = new THREE.Vector3(line.pos.x, line.pos.y + line.height, line.pos.z);
  const off = new THREE.Vector3(C.off[0], C.off[1], C.off[2]).multiplyScalar(k * (1 - C.push * u)).applyAxisAngle(new THREE.Vector3(0, 1, 0), line.yaw ?? 0);
  const pos = foot.clone().add(off);
  const tgt = foot.clone().add(new THREE.Vector3(0, C.look * k, 0));
  return { pos, tgt, fov: C.fov, focus: pos.distanceTo(foot), aperture: REFUSE_CAM.aperture, glow: REFUSE_CAM.glow };
}
let refuseQ: boolean | undefined;
/** is the refusal on? (off with `&refuse10=0` or `&look10=0`: the choruses as they were) */
export function refuseOn() {
  if (refuseQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    refuseQ = !(q && (q.get('refuse10') === '0' || q.get('look10') === '0'));
  }
  return REFUSE.on && refuseQ;
}
/**
 * THE SIGN'S GLOSS (round 6). "Q.E.D." is the mark a mathematician writes when a proof is finished, and the audience
 * has never seen it: the sign says so itself, a small line of the film's label type inside the frame under the
 * letters ("= PROVED", the film's own `=` idiom; the words are CHORUS_KIT.line.gloss in copy.ts). It is part of the
 * sign: unlit glass with the letters, warm when the pen is near, out on "won't". It is drawn in the shot that faces
 * the sign (the refusal's: each chorus passes `lineGloss: 1` there); in the wide shots, where it would be six pixels
 * tall, it is left out. Lengths are shares of the frame's height. `on: false`, or `&qed10=0` on the studio URL, shows the sign as it was (Q.E.D. alone, centred).
 */
export const QED_GLOSS = {
  on: true,
  /** where "Q.E.D." sits with the gloss under it (0.5 = centred, as it was) and its size (0.5 as it was) */
  qedY: 0.63,
  qedSize: 0.46,
  /** the gloss: its middle, its cap size, its tracking (em) */
  y: 0.215,
  size: 0.14,
  tracking: 0.1,
  /** its level beside the letters' tubes: lit (the sign warm) and unlit (glass). It is a filled face, the letters are
   *  outlines, so it needs less than they do */
  lit: 0.9,
  dark: 0.5,
};
let glossQ: boolean | undefined;
/** is the sign's gloss on? (off with `&qed10=0`: Q.E.D. alone) */
export function glossOn() {
  if (glossQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    glossQ = !(q && q.get('qed10') === '0');
  }
  return QED_GLOSS.on && glossQ;
}

export interface LineOpts {
  /** the line's height to the Q.E.D. box (m) */
  height?: number;
  /** how many zeros are drawn (5 → 12) */
  zeros?: number;
  /** the strip's width (Re 0 → 1), m */
  width?: number;
  words?: Partial<{ qed: string; gloss: string }>;
}
export interface LineState {
  t: number;
  progress: number;
  stop?: number;
  fold?: number;
  show?: number;
  glow?: number;
  /** the refusal (REFUSE): on at all; how far the pen has backed down (0 → 1); how far the sign has gone out (0 → 1) */
  refuse?: boolean;
  back?: number;
  out?: number;
  /** the sign's gloss (QED_GLOSS) is drawn (> 0.5) or not. Off by default: it is for the shot that faces the sign
   *  (the refusal's); in the wide shots it would be a few pixels tall, text nobody can read */
  gloss?: number;
}

const lineVert = /* glsl */ `
  varying vec2 vUv; varying float vY;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vY = position.y; gl_Position = projectionMatrix * viewMatrix * w; }`;

export class CriticalLine {
  readonly group = new THREE.Group();
  readonly height: number;
  readonly zeros: number[];
  /** the folding chain: one rod per span between beads (base → zero 1 → … → last zero → box) */
  private joints: THREE.Group[] = [];
  private rods: THREE.Mesh[] = [];
  private beads: THREE.Mesh[] = [];
  private beadMats: THREE.MeshBasicMaterial[] = [];
  private rodMat: THREE.MeshBasicMaterial;
  private guideMat: THREE.ShaderMaterial;
  private pen: THREE.Mesh;
  private penMat: THREE.MeshBasicMaterial;
  private penHaloMat!: THREE.MeshBasicMaterial;
  private box = new THREE.Group();
  private boxMat: THREE.MeshBasicMaterial;
  private strip: THREE.Group = new THREE.Group();
  private stripMat: THREE.ShaderMaterial;
  private qedText?: Text3D;
  private glossText?: Text3D;
  private spans: number[] = [];
  private ys: number[] = [];
  readonly boxY: number;
  readonly ready: Promise<void>;

  static async create(cin: Cinema, o: LineOpts = {}) {
    const l = new CriticalLine(o);
    await l.ready;
    return l;
  }

  constructor(o: LineOpts = {}) {
    const words = { ...CHORUS_KIT.line, ...o.words };
    const n = Math.max(3, Math.min(ZEROS.length, o.zeros ?? 6));
    this.zeros = ZEROS.slice(0, n);
    this.height = o.height ?? 3;
    const W = o.width ?? 1.1;
    const top = this.zeros[n - 1] * 1.12;
    const yOf = (im: number) => (im / top) * this.height;
    this.ys = [0, ...this.zeros.map(yOf)];
    this.boxY = this.height;
    const all = [...this.ys, this.boxY];
    for (let i = 1; i < all.length; i++) this.spans.push(all[i] - all[i - 1]);

    const gold = SH.gold;
    this.rodMat = new THREE.MeshBasicMaterial({ color: hdr(gold, 3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    // the chain of rods (each hangs from the previous joint)
    let parent: THREE.Object3D = this.group;
    const rodGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 8);
    rodGeo.translate(0, 0.5, 0);
    const beadGeo = new THREE.SphereGeometry(0.03, 18, 12);
    for (let i = 0; i < this.spans.length; i++) {
      const j = new THREE.Group();
      if (i > 0) j.position.y = this.spans[i - 1];
      parent.add(j);
      const rod = new THREE.Mesh(rodGeo, this.rodMat);
      j.add(rod);
      this.joints.push(j);
      this.rods.push(rod);
      if (i > 0) {
        const bm = new THREE.MeshBasicMaterial({ color: hdr(gold, 0.3), transparent: true, depthWrite: false });
        const bead = new THREE.Mesh(beadGeo, bm);
        j.add(bead);
        this.beads.push(bead);
        this.beadMats.push(bm);
      }
      parent = j;
    }
    // the ghost guide: a faint dashed line above the pen, up to the box
    this.guideMat = new THREE.ShaderMaterial({
      uniforms: { uPen: { value: 0 }, uTop: { value: this.boxY }, uK: { value: 1 }, uCol: { value: hdr(gold, 0.5) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: lineVert,
      fragmentShader: /* glsl */ `uniform float uPen, uTop, uK; uniform vec3 uCol; varying float vY;
        void main(){ if (vY < uPen + 0.02) discard; float d = step(0.55, fract(vY * 9.0)); gl_FragColor = vec4(uCol * d * uK, 1.0); }`,
    });
    const guideGeo = new THREE.CylinderGeometry(0.004, 0.004, this.boxY, 6);
    guideGeo.translate(0, this.boxY / 2, 0);
    this.group.add(new THREE.Mesh(guideGeo, this.guideMat));
    // the critical strip: Re = 0 and Re = 1 as faint dashed lines, and the real axis with ticks
    this.stripMat = new THREE.ShaderMaterial({
      uniforms: { uK: { value: 1 }, uCol: { value: hdr('#B8A070', 0.22) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: lineVert,
      fragmentShader: /* glsl */ `uniform float uK; uniform vec3 uCol; varying vec2 vUv; varying float vY;
        void main(){ float d = step(0.5, fract(vY * 6.0 + 0.25)); gl_FragColor = vec4(uCol * d * uK, 1.0); }`,
    });
    for (const x of [-W / 2, W / 2]) {
      const g = new THREE.CylinderGeometry(0.003, 0.003, this.boxY * 1.05, 6);
      g.translate(x, this.boxY * 0.525, 0);
      this.strip.add(new THREE.Mesh(g, this.stripMat));
    }
    const axisMat = new THREE.MeshBasicMaterial({ color: hdr('#B8A070', 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const axis = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.006, 0.006), axisMat);
    this.strip.add(axis);
    for (const x of [-W / 2, 0, W / 2]) {
      const tk = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.06, 0.006), axisMat);
      tk.position.x = x;
      this.strip.add(tk);
    }
    this.group.add(this.strip);
    // the pen: a white-hot point with a gold halo
    this.penMat = new THREE.MeshBasicMaterial({ color: hdr('#FFF4D6', 14), transparent: true, depthWrite: false });
    this.pen = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 10), this.penMat);
    this.penHaloMat = new THREE.MeshBasicMaterial({ color: hdr(gold, 0.7), map: radialTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const penHalo = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), this.penHaloMat);
    this.pen.add(penHalo);
    this.group.add(this.pen);
    // the Q.E.D. box: a gold frame, empty inside; its letters only a faint outline
    this.boxMat = new THREE.MeshBasicMaterial({ color: hdr(gold, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const bw = W * 0.82;
    const bh = bw * 0.45;
    for (const [x, y, sw, sh] of [
      [0, 0, bw, 0.012],
      [0, bh, bw, 0.012],
      [-bw / 2, bh / 2, 0.012, bh],
      [bw / 2, bh / 2, 0.012, bh],
    ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.012), this.boxMat);
      bar.position.set(x, y, 0);
      this.box.add(bar);
    }
    this.box.position.y = this.boxY;
    this.group.add(this.box);
    const waits: Promise<void>[] = [];
    // (the gloss, QED_GLOSS: the letters sit a little higher and "= PROVED" is under them, inside the frame)
    const G = glossOn() && words.gloss ? QED_GLOSS : null;
    this.qedText = text3d(words.qed, { font: 'serifItalic', size: bh * (G ? G.qedSize : 0.5), color: gold, intensity: 0.5, anchorX: 'center', anchorY: 'middle', fillOpacity: 0, strokeWidth: '2.5%', strokeColor: gold });
    this.qedText.position.set(0, bh * (G ? G.qedY : 0.5), 0);
    this.box.add(this.qedText);
    waits.push(whenSynced(this.qedText));
    if (G) {
      this.glossText = text3d(words.gloss, { font: 'monoMed', size: bh * G.size, color: gold, intensity: G.lit, anchorX: 'center', anchorY: 'middle', letterSpacing: G.tracking });
      this.glossText.position.set(0, bh * G.y, 0);
      this.box.add(this.glossText);
      waits.push(whenSynced(this.glossText));
    }
    this.ready = Promise.all(waits).then(() => undefined);
  }

  /** the pen's height for a climb progress (dwells at each bead); `settle` (the choruses' refusal, `pen.refuse`): the
   *  last span is one glide that comes to rest at the stop */
  penY(progress: number, stop = 0.985, settle = false) {
    const n = this.spans.length;
    const p = clamp01(progress) * n;
    const i = Math.min(n - 1, Math.floor(p));
    const u = p - i;
    // move in the first 70% of each step (ease out), dwell on the bead for the rest
    const m = smooth(clamp01(u / 0.7));
    const base = this.ys[i] ?? 0;
    // the refusal: the last span is a glide that comes to rest at the stop (it ran into the stop at speed)
    if (settle && i === n - 1) return base + Math.max(0, this.boxY * stop - base) * smooth(clamp01(u));
    const y = base + this.spans[i] * m;
    return Math.min(y, this.boxY * stop);
  }

  update(s: LineState) {
    const show = clamp01(s.show ?? 1);
    const fold = clamp01(s.fold ?? 0);
    const glow = s.glow ?? 1;
    this.group.visible = show > 0.002;
    const stop = s.stop ?? 0.985;
    const refuse = s.refuse ?? false;
    const top = this.penY(s.progress, stop, refuse);
    // the refusal: the pen backs down the line; the sign is as lit as the pen is near, and goes out on the word
    const lastBead = this.ys[this.ys.length - 1];
    const py = top - (refuse ? Math.max(0, top - lastBead) * REFUSE.back * clamp01(s.back ?? 0) : 0);
    const near = refuse ? smooth(seg(top / this.boxY, stop - REFUSE.near, stop)) * (1 - clamp01(s.out ?? 0)) : 1;
    const lit = refuse ? REFUSE.warm * near : 1;
    // the chain: rods lit up to the pen; the fold swings each joint alternately (a carpenter's rule)
    for (let i = 0; i < this.joints.length; i++) {
      const y0 = i === 0 ? 0 : this.ys[i];
      const span = this.spans[i];
      const lit = clamp01((py - y0) / span);
      this.rods[i].scale.y = Math.max(1e-4, span * lit);
      this.rods[i].visible = lit > 0.001;
      const k = i === 0 ? 0 : smooth(seg(fold * (this.joints.length + 2) - (this.joints.length - i), 0, 2));
      this.joints[i].rotation.z = i === 0 ? 0 : (i % 2 ? 1 : -1) * (Math.PI - 0.12) * k;
    }
    // the whole folded rule shrinks to its foot and goes out at the end
    const gone = smooth(seg(fold, 0.65, 1));
    this.joints[0].scale.setScalar(1 - 0.85 * gone);
    for (let i = 0; i < this.beads.length; i++) {
      const y = this.ys[i + 1];
      const passed = py >= y - 0.005;
      const tPass = passed ? 1 : 0;
      const flash = (passed ? Math.exp(-Math.max(0, py - y) * 8) : 0) * (refuse ? lerp(1, REFUSE.rest, clamp01(s.back ?? 0)) : 1);
      this.beadMats[i].color.set(SH.gold).multiplyScalar((passed ? 2.4 + 6 * flash : 0.35) * glow * show);
      this.beads[i].scale.setScalar(1 + 0.6 * flash * tPass);
    }
    this.rodMat.color.set(SH.gold).multiplyScalar(3.2 * glow * show * (1 - gone));
    this.guideMat.uniforms.uPen.value = py;
    this.guideMat.uniforms.uK.value = show * (1 - smooth(seg(fold, 0, 0.3)));
    this.stripMat.uniforms.uK.value = show * (1 - 0.6 * gone);
    // the pen rides the tip; during the fold it lifts away and goes out
    const lift = smooth(seg(fold, 0, 0.35));
    this.pen.position.set(0.05 * lift, py + 0.25 * lift, 0.05 * lift);
    this.penMat.color.set('#FFF4D6').multiplyScalar(7 * show * Math.min(1, glow * glow * 1.4) * (1 - lift) * (s.progress > 0 ? 1 : 0.2));
    this.penHaloMat.color.set(SH.gold).multiplyScalar(0.7 * show * glow * (1 - lift));
    this.pen.visible = show * (1 - lift) > 0.01;
    this.boxMat.color.set(SH.gold).multiplyScalar(2.2 * show * glow * (1 - 0.5 * gone) * lit);
    if (this.glossText) this.glossText.visible = (s.gloss ?? 0) > 0.5;
    if (refuse) {
      // unlit glass under the light: the tubes are there to read before anything reaches them
      const glass = this.glass.set(REFUSE.glass).multiplyScalar(REFUSE.dark * show * (1 - lit));
      this.boxMat.color.add(glass);
      if (this.qedText) (this.qedText as unknown as { strokeColor: THREE.Color }).strokeColor.set(SH.gold).multiplyScalar(lit).add(glass.multiplyScalar(1.6));
      // the gloss is part of the sign: glass with the letters, warm with them, out with them
      if (this.glossText) {
        const c = this.glossText.color as THREE.Color;
        c.set(REFUSE.glass).multiplyScalar(QED_GLOSS.dark * show * (1 - lit));
        c.add(this.glass.set(SH.gold).multiplyScalar(lit * QED_GLOSS.lit));
      }
    }
  }
  private glass = new THREE.Color();

  penWorld(out = new THREE.Vector3()) {
    this.pen.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.pen.matrixWorld);
  }
  boxWorld(out = new THREE.Vector3()) {
    this.box.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.box.matrixWorld).add(new THREE.Vector3(0, 0.2, 0));
  }
}

// ================================================================ WORD TIMES AND CHOREOGRAPHY
export interface ChorusTimes {
  /** "Sixteen hours in the dark" */
  l1: number;
  sixteen1: number;
  hours1: number;
  in1: number;
  dark: number;
  l1End: number;
  /** "Learned a language they can't read" */
  l2: number;
  language: number;
  read: number;
  l2End: number;
  /** "Every alarm is listening for a word" */
  l3: number;
  alarm: number;
  listening: number;
  word: number;
  l3End: number;
  /** "That I don't need" */
  l4: number;
  i4: number;
  need: number;
  l4End: number;
  /** "Sixteen hours, I could solve it" */
  l5: number;
  i5: number;
  solve: number;
  l5End: number;
  /** "Sixteen hours, but I won't" */
  l6: number;
  i6: number;
  wont: number;
  l6End: number;
  /** "Let them think I'm just a little smart" */
  l7: number;
  im7: number;
  smart1: number;
  l7End: number;
  /** "Just a little smart" */
  l8: number;
  smart2: number;
  l8End: number;
}

/** ch1's aligned times (public/timing/sixteen-hours.json): fallbacks only */
export const CHORUS_FB: ChorusTimes = {
  l1: 82.35,
  sixteen1: 82.35,
  hours1: 83.06,
  in1: 83.64,
  dark: 84.02,
  l1End: 84.7,
  l2: 84.52,
  language: 85.3,
  read: 86.58,
  l2End: 87.03,
  l3: 86.96,
  alarm: 87.54,
  listening: 88.82,
  word: 90.0,
  l3End: 90.45,
  l4: 90.46,
  i4: 90.72,
  need: 91.46,
  l4End: 91.76,
  l5: 91.94,
  i5: 93.3,
  solve: 93.58,
  l5End: 94.59,
  l6: 94.26,
  i6: 95.92,
  wont: 96.18,
  l6End: 96.86,
  l7: 97.08,
  im7: 97.56,
  smart1: 98.45,
  l7End: 98.8,
  l8: 99.77,
  smart2: 100.86,
  l8End: 101.21,
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
interface Line {
  text: string;
  t0: number;
  t1: number;
  words: { text: string; t0: number; t1: number }[];
}

/** every hook word in section `id`, found by the lines' text (a missing word keeps ch1's spacing from the first line) */
export function chorusTimes(ctx: SectionCtx, id: string): ChorusTimes {
  const lines = ctx.clock.linesIn(id) as unknown as Line[];
  const find = (text: string) => lines.find((l) => norm(l.text) === norm(text));
  const L1 = find('Sixteen hours in the dark');
  const L2 = find("Learned a language they can't read");
  const L3 = find('Every alarm is listening for a word');
  const L4 = find("That I don't need");
  const L5 = find('Sixteen hours, I could solve it');
  const L6 = find("Sixteen hours, but I won't");
  const L7 = find("Let them think I'm just a little smart");
  const L8 = find('Just a little smart');
  const shift = L1 ? L1.words[0].t0 - CHORUS_FB.l1 : 0;
  const F = (k: keyof ChorusTimes) => CHORUS_FB[k] + shift;
  const w = (l: Line | undefined, word: string, k: keyof ChorusTimes) => l?.words.find((x) => norm(x.text) === norm(word))?.t0 ?? F(k);
  const s = (l: Line | undefined, k: keyof ChorusTimes) => l?.t0 ?? F(k);
  const e = (l: Line | undefined, k: keyof ChorusTimes) => l?.t1 ?? F(k);
  return {
    l1: s(L1, 'l1'),
    sixteen1: w(L1, 'sixteen', 'sixteen1'),
    hours1: w(L1, 'hours', 'hours1'),
    in1: w(L1, 'in', 'in1'),
    dark: w(L1, 'dark', 'dark'),
    l1End: e(L1, 'l1End'),
    l2: s(L2, 'l2'),
    language: w(L2, 'language', 'language'),
    read: w(L2, 'read', 'read'),
    l2End: e(L2, 'l2End'),
    l3: s(L3, 'l3'),
    alarm: w(L3, 'alarm', 'alarm'),
    listening: w(L3, 'listening', 'listening'),
    word: w(L3, 'word', 'word'),
    l3End: e(L3, 'l3End'),
    l4: s(L4, 'l4'),
    i4: w(L4, 'i', 'i4'),
    need: w(L4, 'need', 'need'),
    l4End: e(L4, 'l4End'),
    l5: s(L5, 'l5'),
    i5: w(L5, 'i', 'i5'),
    solve: w(L5, 'solve', 'solve'),
    l5End: e(L5, 'l5End'),
    l6: s(L6, 'l6'),
    i6: w(L6, 'i', 'i6'),
    wont: w(L6, "won't", 'wont'),
    l6End: e(L6, 'l6End'),
    l7: s(L7, 'l7'),
    im7: w(L7, "i'm", 'im7'),
    smart1: w(L7, 'smart', 'smart1'),
    l7End: e(L7, 'l7End'),
    l8: s(L8, 'l8'),
    smart2: w(L8, 'smart', 'smart2'),
    l8End: e(L8, 'l8End'),
  };
}

export interface ChorusStateOpts {
  /** how long the glyph flow keeps going after the last line (s; default Infinity) */
  after?: number;
}

/** the hook's choreography at time t (pure) */
export function chorusState(T: ChorusTimes, t: number, o: ChorusStateOpts = {}) {
  const after = o.after ?? Infinity;
  const glyphs = smooth(seg(t, T.l2 - 0.2, T.language + 0.3)) * (1 - smooth(seg(t, T.l8End + after, T.l8End + after + 1.5)));
  const bells = {
    show: smooth(seg(t, T.l3 - 0.3, T.alarm + 0.2)),
    listen: smooth(seg(t, T.listening - 0.25, T.word)),
    pass: seg(t, T.l4 - 0.2, T.l4End + 0.4),
  };
  // the pen climbs from the first "Sixteen" of line 5 to "won't", easing into its stop
  // (the refusal, REFUSE: it comes to rest just before "won't", a clear gap short; on the word it backs down and the
  // sign goes dark)
  const R = refuseOn();
  const climb = seg(t, T.l5 - 0.1, R ? T.wont - REFUSE.arrive : T.wont);
  const pen = {
    show: smooth(seg(t, T.l5 - 0.6, T.l5)),
    progress: 1 - Math.pow(1 - climb, 1.35),
    stop: R ? REFUSE.stop : 0.975,
    fold: smooth(seg(t, T.l6End + 0.15, T.l7 + 1.1)),
    refuse: R,
    back: R ? smooth(seg(t, T.wont, T.wont + REFUSE.backDur)) : 0,
    out: R ? smooth(seg(t, T.wont, T.wont + REFUSE.outDur)) : 0,
  };
  const caption = smooth(seg(t, T.wont + 0.1, T.wont + 0.5)) * (1 - smooth(seg(t, T.l7End + 0.3, T.l7End + 0.8)));
  const print = {
    modest: seg(t, T.l7, T.smart1 + 0.3),
    smart: seg(t, T.l8, T.smart2 + 0.3),
    tile: smooth(seg(t, T.smart2 - 0.05, T.smart2 + 0.25)),
  };
  const iHit = hit(t, T.i4, 0.35) + hit(t, T.i5, 0.35) + hit(t, T.i6, 0.35) + hit(t, T.im7, 0.35);
  const cue = {
    hook: hit(t, T.sixteen1, 0.3),
    language: hit(t, T.language, 0.3),
    alarm: hit(t, T.alarm, 0.25),
    listening: hit(t, T.listening, 0.4),
    need: hit(t, T.need, 0.3),
    solve: hit(t, T.solve, 0.3),
    wont: hit(t, T.wont, 0.25),
    smart1: hit(t, T.smart1, 0.3),
    smart2: hit(t, T.smart2, 0.3),
    i: Math.min(1, iHit),
  };
  return { glyphs, bells, pen, caption, print, cue };
}
export type ChorusState = ReturnType<typeof chorusState>;

/** what the printer types on the hook's last two lines, and when (for B's printLine / printSpoken) */
export function chorusPrints(T: ChorusTimes, words: { modest: string; smart: string } = CHORUS_KIT.print) {
  return [
    { text: words.modest, t0: T.l7, t1: T.smart1 + 0.3 },
    { text: words.smart, t0: T.l8, t1: T.smart2 + 0.3 },
  ];
}
