import * as THREE from 'three';
import { loadFonts } from '../../motion/fonts.ts';
import { IC } from '../songs/icecream/palette.ts';

/**
 * THE SHELF TAG and THE RUBBER STAMP (No. 05 "Ice Cream", builder A).
 * The film's spine device: a supermarket shelf-edge label that reads
 * `TRAINED FOR → GOT` (docs/storyboard-05.md › Recurring devices).
 *
 * Every word comes in as a parameter: callers keep their strings in their own
 * group in songs/icecream/copy.ts and pass them in. Nothing here hard-codes copy.
 *
 * ---------------------------------------------------------------- API
 *   await tagReady()                      fonts for the printed faces (call in setup)
 *
 *   const tag = new ShelfTag({
 *     front: { header, rows: [{ label, value }, …], foot, code },   // TagFace
 *     back?:  TagFace,                    // what a flip shows (default: barcode + fine print)
 *     paper?: 'pink' | 'mint' | 'butter' | 'lilac' | 'cream',
 *     hang?:  'string' | 'clip' | 'none', // a string from a punched hole, a clear clip on a rail, or loose
 *     stringLen?: number,                 // string length (tag widths), default 0.55
 *     fillRow?: number,                   // this row's value is hand-filled (marker) and revealed by pose.fill
 *     env?: THREE.Texture,                // ALWAYS pass cin.envMap (three r186 env override)
 *   });
 *   scene.add(tag.group);
 *   tag.setFront(face) / tag.setBack(face)  change the print (call from prepare(); redraws only on change)
 *   tag.pose({
 *     pos,            // world position of the PIVOT (string top / clip / tag top-centre)
 *     scale?,         // world size: 1 = tag 1 unit wide (TAG_W) — a hero close-up tag is ~0.3–0.6 m in the aisle
 *     yaw?, pitch?,   // orientation of the whole rig (radians; yaw 0 = the print faces +z)
 *     swing?,         // pendulum angle about the pivot (radians; use swing() below)
 *     twist?,         // spin on the string (radians)
 *     flip?,          // 0..1 turns the tag over to show the back (0.5 = edge-on)
 *     fill?,          // 0..1 left-to-right reveal of the hand-filled row (fillRow)
 *     fog?,           // 0..1 frost / condensation over the face (the final chorus fogs it over)
 *     string?,        // the string's length for this frame (tag widths; default: the built stringLen)
 *     glow?,          // 0..1 the print lifts a little (a light kiss when it lands)
 *     visible?,
 *   });
 *   tag.attach(obj, u, v)   parent obj to the FRONT face at face uv (0..1, origin bottom-left), +z out of the print
 *   tag.uvToWorld(u, v)     world point on the front face (for HUD callouts)
 *   swing(t, t0, { amp, freq, damp })  angle of a tag released at t0 (held at amp before t0)
 *
 *   const st = new Stamp({ text: 'WRONG', ink?: '#FF3B2F', shape?: 'box' | 'round', size?: 0.5, rot?: -0.12, seed?, block?: true, env })
 *   st.group → place it on a surface (+z out of the surface), e.g. tag.attach(st.group, 0.7, 0.4)
 *   st.pose(t, t0)          slams down at t0: the block falls, squashes, lifts; the imprint lands
 *                           1.3× → 1× with overshoot, ink spreads; returns { kick } for camera shake
 *   slam(t, t0)             the same motion numbers, for your own objects
 *   drawStamp(c, x, y, text, t, t0, { ink, size, rot, alpha })   the same stamp on a Canvas2D HUD
 *
 * Colour rule (palette.ts): RED ink only for WRONG / BUT NO! / CHEATED / CARE ✗.
 * Mint ink for CLOSE! and ticks, IC.ink for neutral stamps.
 */

export const TAG_W = 1;
export const TAG_H = 0.46;
/** the punched hole's centre, down from the tag's top edge (tag units): the card hangs from here */
export const HOLE_FROM_TOP = 0.032;
const THICK = 0.008;
/** canvas pixels across the tag (texture width) */
const CW = 2048;
const CH = Math.round((CW * TAG_H) / TAG_W);

export interface TagRow {
  label: string;
  value: string;
}
export interface TagFace {
  /** small caps band across the top */
  header?: string;
  rows: TagRow[];
  /** the line under the rule */
  foot?: string;
  /** digits under the barcode (also seeds the bars) */
  code?: string;
}
export type TagPaper = 'pink' | 'mint' | 'butter' | 'lilac' | 'cream';

const PAPER: Record<TagPaper, { card: string; band: string; edge: string; ink: string }> = {
  pink: { card: '#FFD3E6', band: '#FF9CCB', edge: '#F7B5D2', ink: IC.ink },
  mint: { card: '#CFF7E8', band: '#86E8C6', edge: '#A9EBD5', ink: IC.ink },
  butter: { card: '#FFF1B8', band: '#FFD95E', edge: '#F2DE93', ink: IC.ink },
  lilac: { card: '#E9DCFF', band: '#C7A6FF', edge: '#D8C6F7', ink: IC.ink },
  cream: { card: '#FFF6E8', band: '#F6E0B8', edge: '#EBDDC6', ink: IC.ink },
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const strSeed = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003;
  return h;
};

let readyP: Promise<void> | null = null;
export function tagReady() {
  readyP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['900 100px "Big Shoulders Display"', '700 100px "Big Shoulders Display"', '500 40px "Martian Mono"', '700 40px "Martian Mono"', 'italic 600 60px "Fraunces"'].map((f) => document.fonts.load(f)),
    );
  })();
  return readyP;
}

/** pendulum angle of a tag released at t0 from amp (held at amp before t0) */
export function swing(t: number, t0: number, o: { amp?: number; freq?: number; damp?: number } = {}) {
  const amp = o.amp ?? 1.1;
  if (t <= t0) return amp;
  const f = o.freq ?? 1.15;
  const z = o.damp ?? 0.2;
  const x = t - t0;
  return amp * Math.exp(-z * 6.283 * f * x) * Math.cos(6.283 * f * x * Math.sqrt(1 - z * z));
}

/** the rubber-stamp motion: impression, block drop/squash, camera kick */
export function slam(t: number, t0: number) {
  const fall = seg(t, t0 - 0.16, t0);
  const drop = t < t0 ? 1 - fall * fall : t < t0 + 0.12 ? 0 : Math.pow(seg(t, t0 + 0.12, t0 + 0.5), 1.6) * 1.4;
  const squash = t >= t0 ? Math.exp(-(t - t0) / 0.07) : 0;
  const ink = t >= t0 ? 1 - Math.exp(-(t - t0) / 0.04) : 0;
  // the impression lands big and settles with one overshoot (it reads as a slam)
  const x = t - t0;
  const scale = t < t0 ? 1.3 : 1 + 0.3 * Math.exp(-x / 0.05) * Math.cos(x * 40);
  const kick = t >= t0 ? Math.exp(-(t - t0) / 0.12) : 0;
  return { drop, squash, ink, scale, kick, visible: t > t0 - 0.5 };
}

// ---------------------------------------------------------------- print (canvas)
function fitFont(c: CanvasRenderingContext2D, text: string, weight: string, family: string, size: number, maxW: number) {
  let s = size;
  c.font = `${weight} ${s}px "${family}"`;
  while (c.measureText(text).width > maxW && s > 20) {
    s -= 4;
    c.font = `${weight} ${s}px "${family}"`;
  }
  return s;
}

function barcode(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, code: string, ink: string) {
  const seed = strSeed(code || 'tag');
  c.fillStyle = ink;
  let px = x;
  let i = 0;
  // guard bars, then hashed widths (an EAN look, not a real symbology)
  const bar = (bw: number, fill: boolean, hh = h) => {
    if (fill) c.fillRect(px, y, bw, hh);
    px += bw;
  };
  const u = w / 95;
  bar(u, true, h + 18);
  bar(u, false);
  bar(u, true, h + 18);
  while (px < x + w - 3 * u) {
    const bw = u * (1 + Math.floor(hash(seed + i * 3.7) * 3));
    bar(bw, i % 2 === 0);
    i++;
  }
  px = x + w - 3 * u;
  bar(u, true, h + 18);
  bar(u, false);
  bar(u, true, h + 18);
  if (code) {
    c.font = `500 30px "Martian Mono"`;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    c.fillText(code, x + w / 2, y + h + 22);
  }
}

/** a box of a face's print a stamp should not cover (face uv, bottom-left origin): the value lines and the arrow */
export interface PrintBox { u0: number; u1: number; v0: number; v1: number }

function drawFace(c: CanvasRenderingContext2D, face: TagFace, paper: TagPaper, fillRow: number, isBack: boolean, seedS: string): PrintBox[] {
  const inks: PrintBox[] = [];
  const P = PAPER[paper];
  const seed = strSeed(seedS);
  c.clearRect(0, 0, CW, CH);
  // card stock with a little tooth
  c.fillStyle = P.card;
  c.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 9000; i++) {
    const x = hash(i * 1.37 + seed) * CW;
    const y = hash(i * 2.71 + seed * 3) * CH;
    c.fillStyle = hash(i * 4.1 + seed) > 0.5 ? 'rgba(60,30,40,0.035)' : 'rgba(255,255,255,0.08)';
    c.fillRect(x, y, 1.5 + hash(i) * 3, 1 + hash(i * 7) * 1.5);
  }
  const ink = P.ink;
  const L = 96;
  const R = CW - 96;
  // the top band (under the perforation)
  const bandH = 158;
  c.fillStyle = P.band;
  c.fillRect(0, 34, CW, bandH);
  c.fillStyle = ink;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  if (face.header) {
    fitFont(c, face.header, '700', 'Martian Mono', 50, CW * 0.62);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '4px';
    c.fillText(face.header, L, 34 + bandH * 0.68);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  }
  // little star of a shelf-tag logo, right of the band (no brand)
  c.save();
  c.translate(R - 50, 34 + bandH * 0.6);
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const r = k % 2 ? 22 : 48;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
  c.fillStyle = '#FFFFFF';
  c.fill();
  c.restore();

  const rows = face.rows;
  const top = 34 + bandH + 40;
  const footH = face.foot || face.code ? 190 : 40;
  const avail = CH - top - footH;
  const rowH = rows.length ? avail / rows.length : avail;
  const codeW = face.code !== undefined ? 430 : 0;
  rows.forEach((row, i) => {
    const y0 = top + i * rowH;
    const last = i === rows.length - 1;
    // label: small mono caps
    c.fillStyle = ink;
    c.globalAlpha = 0.78;
    c.textBaseline = 'top';
    c.font = `700 ${Math.round(Math.min(56, rowH * 0.26))}px "Martian Mono"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '3px';
    c.fillText(row.label.toUpperCase(), L, y0 + 4);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.globalAlpha = 1;
    // value: the price-sized line (the last row is the biggest: the GOT)
    const vSize = Math.round(rowH * (last ? 0.86 : 0.7));
    const vy = y0 + rowH * 0.26 + 6;
    if (i === fillRow) {
      // a blank to fill: a printed rule the marker writes over (the fill layer)
      c.fillStyle = ink;
      c.globalAlpha = 0.55;
      c.fillRect(L, vy + vSize * 0.96, R - L - (last ? codeW * 0 : 0), 6);
      c.globalAlpha = 1;
    } else if (row.value) {
      c.fillStyle = ink;
      const vs = fitFont(c, row.value.toUpperCase(), '900', 'Big Shoulders Display', vSize, R - L);
      c.textBaseline = 'top';
      c.fillText(row.value.toUpperCase(), L - 4, vy);
      inks.push({ u0: (L - 4) / CW, u1: (L - 4 + c.measureText(row.value.toUpperCase()).width) / CW, v0: 1 - (vy + vs) / CH, v1: 1 - vy / CH });
    }
    // the arrow between rows (TRAINED FOR → GOT)
    if (!last && !isBack) {
      c.save();
      c.translate(R - 70, y0 + rowH * 0.62);
      inks.push({ u0: (R - 116) / CW, u1: (R - 24) / CW, v0: 1 - (y0 + rowH * 0.62 + 70) / CH, v1: 1 - (y0 + rowH * 0.62 - 60) / CH });
      c.fillStyle = ink;
      c.globalAlpha = 0.85;
      c.beginPath();
      c.moveTo(-18, -60);
      c.lineTo(18, -60);
      c.lineTo(18, 12);
      c.lineTo(46, 12);
      c.lineTo(0, 70);
      c.lineTo(-46, 12);
      c.lineTo(-18, 12);
      c.closePath();
      c.fill();
      c.restore();
    }
  });
  // foot rule, foot line, barcode
  const fy = CH - footH + 18;
  if (face.foot || face.code) {
    c.fillStyle = ink;
    c.globalAlpha = 0.5;
    c.fillRect(L, fy, R - L, 4);
    c.globalAlpha = 1;
  }
  if (face.foot) {
    c.fillStyle = ink;
    c.textBaseline = 'middle';
    fitFont(c, face.foot.toUpperCase(), '700', 'Martian Mono', 60, R - L - codeW - 40);
    c.fillText(face.foot.toUpperCase(), L, fy + (footH - 18) / 2 + 4);
  }
  if (face.code !== undefined) barcode(c, R - codeW, fy + 26, codeW, footH - 110, face.code, ink);
  return inks;
}

/** the marker fill (its own layer, revealed left to right) */
function drawFill(c: CanvasRenderingContext2D, face: TagFace, fillRow: number) {
  c.clearRect(0, 0, CW, CH);
  const row = face.rows[fillRow];
  if (!row || !row.value) return { x0: 0, x1: 1 };
  const bandH = 158;
  const top = 34 + bandH + 40;
  const footH = face.foot || face.code ? 190 : 40;
  const rowH = (CH - top - footH) / face.rows.length;
  const y0 = top + fillRow * rowH;
  const last = fillRow === face.rows.length - 1;
  const vSize = Math.round(rowH * (last ? 0.86 : 0.7));
  const L = 96;
  const R = CW - 96;
  const txt = row.value.toUpperCase();
  const s = fitFont(c, txt, '700', 'Big Shoulders Display', vSize * 1.02, R - L - 20);
  c.textBaseline = 'top';
  // marker ink: each letter a hair off its neighbours (hand lettering)
  let x = L + 8;
  const seed = strSeed(txt);
  c.fillStyle = '#2A1A3A';
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    const w = c.measureText(ch).width;
    c.save();
    c.translate(x + w / 2, y0 + rowH * 0.26 + 4 + s / 2 + (hash(seed + i) - 0.5) * 10);
    c.rotate((hash(seed + i * 3.1) - 0.5) * 0.08);
    c.fillText(ch, -w / 2, -s / 2);
    c.restore();
    x += w;
  }
  return { x0: (L + 8) / CW, x1: x / CW };
}

/** perforated card outline: rounded corners, tear perforation along the top, a punched hole */
function tagShape(withHole: boolean) {
  const w = TAG_W;
  const h = TAG_H;
  const r = 0.03;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  // perforation bites along the top edge (right to left)
  const n = 44;
  const pr = 0.0055;
  const x0 = w / 2 - r - 0.004;
  const x1 = -w / 2 + r + 0.004;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    s.lineTo(x + pr, h / 2);
    s.absarc(x, h / 2, pr, 0, Math.PI, true);
  }
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  if (withHole) {
    const hole = new THREE.Path();
    hole.absarc(0, h / 2 - HOLE_FROM_TOP, 0.018, 0, Math.PI * 2, false);
    s.holes.push(hole);
  }
  return s;
}

function remapUV(g: THREE.BufferGeometry, flipX = false) {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / TAG_W + 0.5;
    uv[i * 2] = flipX ? 1 - u : u;
    uv[i * 2 + 1] = p.getY(i) / TAG_H + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const FACE_FRAG = /* glsl */ `
  uniform sampler2D uFillMap; uniform float uFill, uFillX0, uFillX1, uFog, uGlow, uTime;
  float th(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float tn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(th(i), th(i+vec2(1,0)), f.x), mix(th(i+vec2(0,1)), th(i+vec2(1,1)), f.x), f.y); }
`;

function faceMaterial(map: THREE.Texture, fillMap: THREE.Texture | null, env?: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.62, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.35 });
  if (env) m.envMap = env;
  const u = {
    uFillMap: { value: fillMap },
    uFill: { value: 0 },
    uFillX0: { value: 0 },
    uFillX1: { value: 1 },
    uFog: { value: 0 },
    uGlow: { value: 0 },
    uTime: { value: 0 },
  };
  m.userData.u = u;
  // the closure's code depends on fillMap: key the program by it (three caches by source text)
  m.customProgramCacheKey = () => `icTagFace-${fillMap ? 1 : 0}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FACE_FRAG}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        ${fillMap ? `{ vec4 fm = texture2D(uFillMap, vMapUv);
          float edge = mix(uFillX0, uFillX1, uFill);
          float rev = smoothstep(edge + 0.004, edge - 0.004, vMapUv.x) * step(0.001, uFill);
          diffuseColor.rgb = mix(diffuseColor.rgb, fm.rgb, fm.a * rev); }` : ''}
        // frost: grows in from the edges with a crystalline grain, then fogs the middle
        { vec2 q = vMapUv;
          float edgeD = min(min(q.x, 1.0 - q.x) * 2.2, min(q.y, 1.0 - q.y));
          float n = tn(q * vec2(38.0, 17.0)) * 0.55 + tn(q * vec2(110.0, 48.0)) * 0.3 + tn(q * vec2(300.0, 130.0)) * 0.15;
          float front = uFog * 1.35 - edgeD - 0.25 * n;
          float frost = smoothstep(0.0, 0.08, front);
          float crystal = smoothstep(0.62, 0.9, tn(q * vec2(420.0, 180.0) + n * 3.0));
          vec3 frostCol = vec3(0.93, 0.97, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, frostCol, frost * (0.82 + 0.18 * crystal));
          // condensation beads where the frost is thin
          float bead = smoothstep(0.86, 0.95, tn(q * vec2(90.0, 40.0) + 7.0)) * smoothstep(0.0, 0.4, uFog) * (1.0 - frost);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), bead * 0.35);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uGlow * 0.35;`,
      );
  };
  return m;
}

export interface TagOpts {
  front: TagFace;
  back?: TagFace;
  paper?: TagPaper;
  hang?: 'string' | 'clip' | 'none';
  stringLen?: number;
  fillRow?: number;
  env?: THREE.Texture;
}

export interface TagPose {
  pos?: THREE.Vector3Like;
  scale?: number;
  yaw?: number;
  pitch?: number;
  roll?: number;
  swing?: number;
  twist?: number;
  flip?: number;
  fill?: number;
  fog?: number;
  /** the string's length for this frame (tag widths; default: the built `stringLen`) */
  string?: number;
  glow?: number;
  visible?: boolean;
  time?: number;
}

export class ShelfTag {
  readonly group = new THREE.Group();
  /** the swinging part (rotates about the pivot) */
  readonly pendulum = new THREE.Group();
  /** the card itself (twists and flips); front face at +z */
  readonly card = new THREE.Group();
  readonly hang: 'string' | 'clip' | 'none';
  readonly stringLen: number;
  private frontCanvas = document.createElement('canvas');
  private backCanvas = document.createElement('canvas');
  private fillCanvas = document.createElement('canvas');
  private frontTex: THREE.CanvasTexture;
  private backTex: THREE.CanvasTexture;
  private fillTex: THREE.CanvasTexture;
  private frontMat: THREE.MeshPhysicalMaterial;
  private backMat: THREE.MeshPhysicalMaterial;
  private edgeMat: THREE.MeshStandardMaterial;
  private frontKey = '';
  private backKey = '';
  private fillX = { x0: 0, x1: 1 };
  /** the front's value lines and arrow as drawn (face uv): where a stamp would cover print */
  frontPrint: PrintBox[] = [];
  readonly paper: TagPaper;
  readonly fillRow: number;
  private front: THREE.Mesh;
  private cord: THREE.Mesh | null = null;
  private knot: THREE.Mesh | null = null;

  constructor(o: TagOpts) {
    this.paper = o.paper ?? 'pink';
    this.hang = o.hang ?? 'string';
    this.stringLen = o.stringLen ?? 0.55;
    this.fillRow = o.fillRow ?? -1;
    for (const cv of [this.frontCanvas, this.backCanvas, this.fillCanvas]) {
      cv.width = CW;
      cv.height = CH;
    }
    const mk = (cv: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t;
    };
    this.frontTex = mk(this.frontCanvas);
    this.backTex = mk(this.backCanvas);
    this.fillTex = mk(this.fillCanvas);
    this.frontMat = faceMaterial(this.frontTex, this.fillRow >= 0 ? this.fillTex : null, o.env);
    this.backMat = faceMaterial(this.backTex, null, o.env);
    this.edgeMat = new THREE.MeshStandardMaterial({ color: PAPER[this.paper].edge, roughness: 0.8 });
    if (o.env) {
      this.edgeMat.envMap = o.env;
      this.edgeMat.envMapIntensity = 0.3;
    }
    const shape = tagShape(this.hang === 'string');
    const side = new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false, curveSegments: 6 });
    side.translate(0, 0, -THICK / 2);
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    const edge = new THREE.Mesh(side, [hidden, this.edgeMat]);
    const fg = new THREE.ShapeGeometry(shape, 6);
    remapUV(fg);
    this.front = new THREE.Mesh(fg, this.frontMat);
    this.front.position.z = THICK / 2 + 0.0004;
    const bg = new THREE.ShapeGeometry(shape, 6);
    remapUV(bg);
    const back = new THREE.Mesh(bg, this.backMat);
    back.rotation.y = Math.PI;
    back.position.z = -THICK / 2 - 0.0004;
    // the card hangs below its hole (string) or its top edge (clip)
    const hangY = this.hang === 'string' ? -(TAG_H / 2 - HOLE_FROM_TOP) : -TAG_H / 2;
    for (const m of [edge, this.front, back]) {
      m.position.y += hangY;
      this.card.add(m);
    }
    if (this.hang === 'string') {
      // the string (a thin twisted cord) from the pivot down to the hole, and a knot
      const L = this.stringLen;
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0035, 0.0035, L, 8, 1),
        new THREE.MeshStandardMaterial({ color: '#F4EEE6', roughness: 0.9, envMap: o.env ?? null, envMapIntensity: 0.2 }),
      );
      cord.position.y = -L / 2;
      this.pendulum.add(cord);
      const knot = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0045, 8, 24), cord.material);
      knot.position.y = -L;
      this.pendulum.add(knot);
      this.card.position.y = -L;
      this.cord = cord;
      this.knot = knot;
    } else if (this.hang === 'clip') {
      // a clear acrylic clip pinching the top edge
      const clipMat = new THREE.MeshPhysicalMaterial({ color: '#EAF6FF', roughness: 0.08, metalness: 0, transmission: 0, transparent: true, opacity: 0.55, clearcoat: 1, envMap: o.env ?? null, envMapIntensity: 1 });
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.03), clipMat);
      clip.position.y = -0.012;
      this.pendulum.add(clip);
    }
    this.pendulum.add(this.card);
    this.group.add(this.pendulum);
    this.setFront(o.front);
    this.setBack(o.back ?? { rows: [], foot: '', code: o.front.code ?? '0 41005 13377 5' });
  }

  setFront(face: TagFace) {
    const key = JSON.stringify(face);
    if (key === this.frontKey) return;
    this.frontKey = key;
    const c = this.frontCanvas.getContext('2d')!;
    this.frontPrint = drawFace(c, face, this.paper, this.fillRow, false, key);
    this.frontTex.needsUpdate = true;
    if (this.fillRow >= 0) {
      this.fillX = drawFill(this.fillCanvas.getContext('2d')!, face, this.fillRow);
      this.fillTex.needsUpdate = true;
    }
  }
  setBack(face: TagFace) {
    const key = JSON.stringify(face);
    if (key === this.backKey) return;
    this.backKey = key;
    drawFace(this.backCanvas.getContext('2d')!, face, this.paper, -1, true, key + 'b');
    this.backTex.needsUpdate = true;
  }

  pose(p: TagPose) {
    const g = this.group;
    g.visible = p.visible ?? true;
    if (p.pos) g.position.set(p.pos.x, p.pos.y, p.pos.z);
    g.scale.setScalar(p.scale ?? 1);
    g.rotation.set(p.pitch ?? 0, p.yaw ?? 0, p.roll ?? 0, 'YXZ');
    this.pendulum.rotation.set(0, 0, p.swing ?? 0);
    if (this.cord && this.knot) {
      const L = Math.max(0.02, p.string ?? this.stringLen);
      this.cord.scale.y = L / this.stringLen;
      this.cord.position.y = -L / 2;
      this.knot.position.y = -L;
      this.card.position.y = -L;
    }
    this.card.rotation.set(0, (p.twist ?? 0) + Math.PI * (p.flip ?? 0), 0);
    for (const m of [this.frontMat, this.backMat]) {
      const u = m.userData.u;
      u.uFog.value = p.fog ?? 0;
      u.uGlow.value = p.glow ?? 0;
      u.uTime.value = p.time ?? 0;
    }
    const u = this.frontMat.userData.u;
    u.uFill.value = p.fill ?? 1;
    u.uFillX0.value = this.fillX.x0;
    u.uFillX1.value = this.fillX.x1;
  }

  /** parent obj to the front face at face uv (0..1, bottom-left origin); +z points out of the print */
  attach(obj: THREE.Object3D, u: number, v: number) {
    obj.position.set((u - 0.5) * TAG_W, (v - 0.5) * TAG_H + this.front.position.y, THICK / 2 + 0.002);
    this.card.add(obj);
  }
  /** world position of a point on the front face (for HUD callouts) */
  uvToWorld(u: number, v: number) {
    this.group.updateMatrixWorld(true);
    return this.front.localToWorld(new THREE.Vector3((u - 0.5) * TAG_W, (v - 0.5) * TAG_H, 0));
  }
}

// ---------------------------------------------------------------- the stamp
export interface StampOpts {
  text: string;
  /** ink colour (red only for WRONG / BUT NO! / CHEATED / CARE ✗) */
  ink?: string;
  shape?: 'box' | 'round';
  /** imprint width in world units (before group scale) */
  size?: number;
  /** imprint rotation (radians) */
  rot?: number;
  seed?: number;
  /** show the rubber stamp block that slams it down */
  block?: boolean;
  env?: THREE.Texture;
}

function drawImprint(c: CanvasRenderingContext2D, W: number, H: number, text: string, ink: string, shape: 'box' | 'round', seed: number) {
  c.clearRect(0, 0, W, H);
  c.save();
  c.strokeStyle = ink;
  c.fillStyle = ink;
  const pad = 34;
  if (shape === 'round') {
    c.lineWidth = 22;
    c.beginPath();
    c.ellipse(W / 2, H / 2, W / 2 - pad, H / 2 - pad, 0, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 8;
    c.beginPath();
    c.ellipse(W / 2, H / 2, W / 2 - pad - 34, H / 2 - pad - 34, 0, 0, Math.PI * 2);
    c.stroke();
  } else {
    c.lineWidth = 30;
    c.beginPath();
    c.roundRect(pad, pad, W - pad * 2, H - pad * 2, 26);
    c.stroke();
    c.lineWidth = 7;
    c.beginPath();
    c.roundRect(pad + 34, pad + 34, W - pad * 2 - 68, H - pad * 2 - 68, 14);
    c.stroke();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const maxW = W - pad * 2 - 120;
  let s = H * 0.56;
  c.font = `900 ${s}px "Big Shoulders Display"`;
  while (c.measureText(text).width > maxW && s > 30) {
    s -= 6;
    c.font = `900 ${s}px "Big Shoulders Display"`;
  }
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(s * 0.04)}px`;
  c.fillText(text, W / 2, H / 2 + s * 0.05);
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  c.restore();
  // distress: knock holes in the ink (rubber that didn't take), heavier at one corner
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) {
    const x = hash(seed + i * 1.91) * W;
    const y = hash(seed * 2 + i * 3.17) * H;
    const corner = 1 - Math.hypot(x / W - 0.85, y / H - 0.2) * 0.9;
    if (hash(i * 7.7 + seed) > 0.55 + 0.4 * (1 - corner)) continue;
    c.globalAlpha = 0.35 + 0.65 * hash(i * 5.3);
    c.beginPath();
    c.arc(x, y, 1 + hash(i * 2.9) * 5, 0, Math.PI * 2);
    c.fill();
  }
  // a few dry streaks
  for (let i = 0; i < 4; i++) {
    c.globalAlpha = 0.35;
    const y = hash(seed + i * 9.1) * H;
    c.fillRect(0, y, W, 2 + hash(i) * 4);
  }
  c.restore();
}

export class Stamp {
  readonly group = new THREE.Group();
  readonly imprint: THREE.Mesh;
  readonly block?: THREE.Group;
  private mat: THREE.MeshStandardMaterial;
  readonly size: number;
  constructor(o: StampOpts) {
    const W = 1024;
    const H = 512;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ink = o.ink ?? IC.red;
    drawImprint(cv.getContext('2d')!, W, H, o.text.toUpperCase(), ink, o.shape ?? 'box', o.seed ?? strSeed(o.text));
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.size = o.size ?? 0.5;
    this.mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    if (o.env) {
      this.mat.envMap = o.env;
      this.mat.envMapIntensity = 0.3;
    }
    this.imprint = new THREE.Mesh(new THREE.PlaneGeometry(this.size, this.size * (H / W)), this.mat);
    this.imprint.rotation.z = o.rot ?? -0.12;
    this.imprint.renderOrder = 3;
    this.group.add(this.imprint);
    if (o.block) {
      // a rubber stamp: lacquered knob, turned neck, wooden mount, ink-soaked rubber
      const b = new THREE.Group();
      const wood = new THREE.MeshPhysicalMaterial({ color: '#C98A55', roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3, envMap: o.env ?? null, envMapIntensity: 0.6 });
      const knobM = new THREE.MeshPhysicalMaterial({ color: IC.pinkDeep, roughness: 0.25, clearcoat: 1, envMap: o.env ?? null, envMapIntensity: 0.8 });
      const rub = new THREE.MeshStandardMaterial({ color: new THREE.Color(ink).multiplyScalar(0.55), roughness: 0.9, envMap: o.env ?? null, envMapIntensity: 0.2 });
      const w = this.size * 0.92;
      const h = w * 0.48;
      const mount = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06 * this.size * 2), wood);
      mount.position.z = 0.1 * this.size;
      const rubber = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, h * 0.94, 0.03 * this.size), rub);
      rubber.position.z = 0.03 * this.size;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * this.size, 0.1 * this.size, 0.28 * this.size, 24), wood);
      neck.rotation.x = Math.PI / 2;
      neck.position.z = 0.3 * this.size;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17 * this.size, 32, 20), knobM);
      knob.position.z = 0.52 * this.size;
      b.add(mount, rubber, neck, knob);
      b.rotation.z = o.rot ?? -0.12;
      this.block = b;
      this.group.add(b);
    }
  }
  /** slams down at t0; returns the kick (0..1) for a camera shake */
  pose(t: number, t0: number, o: { alpha?: number } = {}) {
    const m = slam(t, t0);
    const a = o.alpha ?? 1;
    this.imprint.visible = t >= t0 && a > 0.001;
    this.imprint.scale.setScalar(m.scale);
    this.mat.opacity = m.ink * a * 0.94;
    if (this.block) {
      this.block.visible = m.drop < 1.3 && t > t0 - 0.5 && t < t0 + 0.6;
      this.block.position.z = 0.002 + m.drop * this.size * 1.6;
      const sq = 1 - 0.18 * m.squash;
      this.block.scale.set(1 / Math.sqrt(sq), 1 / Math.sqrt(sq), sq);
    }
    return { kick: m.kick };
  }
}

/** the stamp on a Canvas2D HUD (design units); same slam timing as Stamp.pose */
export function drawStamp(c: CanvasRenderingContext2D, x: number, y: number, text: string, t: number, t0: number, o: { ink?: string; size?: number; rot?: number; alpha?: number } = {}) {
  if (t < t0) return;
  const m = slam(t, t0);
  const size = o.size ?? 120;
  const ink = o.ink ?? IC.red;
  c.save();
  c.globalAlpha = (o.alpha ?? 1) * m.ink * 0.92;
  c.translate(x, y);
  c.rotate(o.rot ?? -0.12);
  c.scale(m.scale, m.scale);
  c.font = `900 ${size}px "Big Shoulders Display"`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(text).width + size * 0.6;
  const h = size * 1.15;
  c.strokeStyle = ink;
  c.lineWidth = size * 0.07;
  c.beginPath();
  c.roundRect(-w / 2, -h / 2, w, h, size * 0.1);
  c.stroke();
  c.fillStyle = ink;
  c.fillText(text, 0, size * 0.04);
  c.restore();
}
