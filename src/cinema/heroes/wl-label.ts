import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted, type FitOptions } from '../kit/fit.ts';
import { WL } from '../songs/life/palette.ts';
import { SHARED, LABEL_KIT, type Label } from '../songs/life/copy.ts';
import { HALL_U, HALL_GLSL } from './wl-light.ts';
import { unAgx, hexRGB } from './wd-print.ts';

/**
 * THE MUSEUM LABELS (No. 19 "Where There's Life", builder D; SHARED hero, used
 * by every builder). The gallery's own voice: a printed card on the lime-wash
 * under each panel, the deadpan curator who explains to a layperson what the
 * panel shows, when, and (its last line, set apart) how it maps to AI.
 * Also the museum's TITLE BOARD at the west end (SHARED.title; A's intro).
 *
 * The object: a matte off-white board (WL.label), 5 mm thick with a slightly
 * rounded, bevelled edge, stood 6 mm off the wall on a hidden cleat, so it throws
 * a soft contact shadow on the lime-wash. The type is printed: the heading
 * (panel and year) in tracked Fraunces capitals, then the AI line as the card's
 * TITLE, large, in Fraunces italic in a madder accent (`LABEL_TITLE`, sweep 7),
 * the object line in italic, a hairline rule, and at most two short paragraphs
 * in Fraunces roman (the small print). Every block is laid out with
 * kit/fit.ts at ONE type size per card (museum labels share a size; the card's
 * height follows the text unless you fix it, and then the type shrinks to fit,
 * reporting an overflow to qa-fit if it can't). Lit by the hall's own analytic
 * light (wl-light's HALL_GLSL: the sun only through the windows, past their bars,
 * the skylight, the bounce), exactly as the lime-wash round it, so a card in the
 * shade is in the shade and one in a sun patch glows; the card's printed colours
 * are matched to the hall's reference light (WL.label shows as written). The
 * contact shadow on the wall is its own soft plane.
 *
 * Stable API (it only grows):
 *
 *   import { WlLabel, titleBoard, LABEL } from '../../../heroes/wl-label.ts';
 *
 *   const lab = await WlLabel.create(cin, {
 *     label: SHARED.panels.fall.label,  // a Label from copy.ts (head, lines, ai)
 *     id: 'life/v1/label',              // fit QA id
 *     width?: 0.30,                     // card width, m (LABEL.w)
 *     height?: number,                  // m; omit = the card grows to fit its text
 *     body?: 0.0085,                    // body type size, m (LABEL.body): the heading,
 *                                       //   object line and AI line scale with it
 *     medium?: string | null,           // the object line under the heading
 *                                       //   (default LABEL_KIT.medium; null = none)
 *     res?: 6000,                       // texture px per metre
 *   });
 *   ctx.group.add(lab.group);
 *   lab.set({ pos, yaw?, pitch?, roll?, scale?, fill?, shadow? });
 *     pos   = the point ON THE WALL behind the card's centre (world, m)
 *     yaw   = rotation about +y (0: the card faces +z); pitch, roll in radians
 *     fill  = extra skylight on the board (default 0: the hall's light only)
 *     shadow= the contact shadow's strength on the wall (0..1, default 0.55)
 *   lab.w, lab.h                       // the card's size (m)
 *   lab.face(u?, v?, out?)             // world point on the printed face (u 0 left → 1
 *                                      //   right, v 0 bottom → 1 top; default the centre)
 *   lab.normal(out?)                   // world normal of the face
 *   lab.frameOn({ fov, aspect, fill?, offset? }) → { pos, target, focus, fov }
 *                                      // a FIXED camera pose that shows the whole card
 *                                      //   square-on at `fill` of the frame (default 0.8);
 *                                      //   offset = [x, y] m shift of the eye (a slight angle)
 *   lab.blockAt(k)                     // { u0, v0, u1, v1 } of block k on the face
 *                                      //   (0 head, 1 title = the AI line, 2 object line,
 *                                      //   3.. paragraphs; no AI line: 0 head, 1 object, 2..): frame one paragraph at a time in 9:16
 *
 *   const board = await titleBoard(cin, { width?: 1.0, res?: 2600 });   // SHARED.title
 *     → a WlLabel (same set/face/frameOn), 1.0 × 0.70 m, 18 mm thick, on the wall
 *       at the west end: the name in large tracked capitals, `An embroidery` in
 *       italic, the three lines, and the gallery's foot line (LABEL_KIT.titleFoot).
 *
 *   labelGrade(cin)                    // right after hallGrade in a shot that READS a label: no bloom or halation
 *                                      //   (their glow off the stock lifts the ink to grey)
 *
 *   LABEL = { w: 0.30, body: 0.0085, thick: 0.005, standoff: 0.006, sill: 0.95 }
 *     sill = the height of a label's top above the floor in the hall (m): a
 *     suggestion so every builder's labels hang in one line under the hanging.
 *
 * Every word is from copy.ts (SHARED.panels.*.label, SHARED.title, LABEL_KIT).
 */

export const LABEL = {
  /** card width, m */
  w: 0.3,
  /** body type size, m (cap height ≈ 0.65 of it) */
  body: 0.0085,
  /** board thickness, m */
  thick: 0.005,
  /** gap between the board's back and the wall, m (the hidden cleat) */
  standoff: 0.006,
  /** suggested height of a label's top above the hall floor, m */
  sill: 0.95,
} as const;

/** the house ink and the accent (the AI line) */
const INK = WL.labelInk;
const ACCENT = '#6E2A1F';
const CARD = WL.label;

export interface WlLabelOpts {
  label: Label;
  id: string;
  width?: number;
  height?: number;
  body?: number;
  medium?: string | null;
  res?: number;
  thick?: number;
  standoff?: number;
}

export interface LabelSet {
  pos?: THREE.Vector3Like;
  yaw?: number;
  pitch?: number;
  roll?: number;
  scale?: number;
  fill?: number;
  shadow?: number;
}

interface Block {
  text: string;
  o: Omit<FitOptions, 'maxSize' | 'id'>;
  /** size as a multiple of the body size */
  k: number;
  ink: string;
  /** space above this block, in body sizes */
  before: number;
  /** a rule above this block: its length as a fraction of the measure (0 = none) */
  rule?: number;
}

interface Laid {
  blocks: { b: Block; y: number; h: number; size: number }[];
  total: number;
}

const BODY: Omit<FitOptions, 'maxSize' | 'id'> = { family: 'Fraunces', weight: 380, align: 'left', valign: 'top', padding: 0, lineHeight: 1.34 };

/**
 * The card's TITLE (sweep 7, critic-w2 #1: the cards were paragraphs nobody could read in a ~3-5 s hold under a sung
 * line): a label's `ai` line is printed as the museum title, right under the heading, large (`k` × the body size) in
 * the madder italic, so a viewer reads it at speed; the object line and at most two short body lines sit under it as
 * the small print for anyone who pauses. Blocks: 0 heading, 1 title, 2 object line, 3.. body (a label with no `ai`:
 * 0 heading, 1 object line, 2.. body).
 */
export const LABEL_TITLE = { k: 1.75, weight: 470, lineHeight: 1.16, before: 0.5 };

function labelBlocks(label: Label, medium: string | null): Block[] {
  const out: Block[] = [];
  out.push({ text: label.head, o: { family: 'Fraunces', weight: 620, upper: true, tracking: 0.13, align: 'left', valign: 'top', padding: 0, lineHeight: 1.2 }, k: 0.92, ink: INK, before: 0 });
  if (label.ai) out.push({ text: label.ai, o: { family: 'Fraunces', weight: LABEL_TITLE.weight, italic: true, align: 'left', valign: 'top', padding: 0, lineHeight: LABEL_TITLE.lineHeight }, k: LABEL_TITLE.k, ink: ACCENT, before: LABEL_TITLE.before });
  if (medium) out.push({ text: medium, o: { family: 'Fraunces', weight: 380, italic: true, align: 'left', valign: 'top', padding: 0, lineHeight: 1.25 }, k: 0.86, ink: INK, before: label.ai ? 0.55 : 0.42 });
  label.lines.forEach((l, i) => out.push({ text: l, o: BODY, k: 1, ink: INK, before: i === 0 ? 1.15 : 0.62, rule: i === 0 ? 1 : 0 }));
  return out;
}

/** measure the blocks at body size `size` (px) inside measure `mw` */
function measure(c: CanvasRenderingContext2D, blocks: Block[], mw: number, size: number, id: string): Laid {
  let y = 0;
  const laid: Laid['blocks'] = [];
  blocks.forEach((b, i) => {
    y += b.before * size;
    const s = Math.max(6, Math.round(b.k * size));
    const r = fitText(c, b.text, { x: 0, y: 0, w: mw, h: 1e6 }, { ...b.o, id: `${id}/measure${i}`, maxSize: s, minSize: s });
    const lh = b.o.lineHeight ?? 1.15;
    const h = s * (1 + (r.lines.length - 1) * lh) + s * 0.28; // + descender room
    laid.push({ b, y, h, size: s });
    y += h;
  });
  return { blocks: laid, total: y };
}

function cardCanvas(w: number, h: number, seed: number, base: string = CARD, mottle = 1) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  // the board's coating: a very faint mottle and a few specks (matte card, not paper)
  let a = seed >>> 0;
  const R = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 40; i++) {
    const x = R() * w;
    const y = R() * h;
    const r = (0.08 + R() * 0.3) * Math.max(w, h);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, R() < 0.5 ? `rgba(120,104,80,${0.025 * mottle})` : `rgba(255,255,250,${0.03 * mottle})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < (w * h) / 9000; i++) {
    c.fillStyle = `rgba(90,80,64,${0.05 + R() * 0.12})`;
    c.fillRect(R() * w, R() * h, 1, 1);
  }
  return { cv, c };
}

/** the soft contact shadow the card throws on the wall (an alpha texture, blurred rounded rect) */
let SHADOW_TEX: THREE.Texture | null = null;
function shadowTex() {
  if (SHADOW_TEX) return SHADOW_TEX;
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, N, N);
  c.filter = 'blur(18px)';
  c.fillStyle = '#fff';
  c.fillRect(N * 0.2, N * 0.2, N * 0.6, N * 0.6);
  c.filter = 'none';
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  SHADOW_TEX = t;
  return t;
}

/**
 * The card's colour match: the texture is printed in display colours; the hall's materials use albedos that show
 * as written under its reference light (wl-stitch's wool(): the inverse of the Cinema's AgX). A per-channel lookup
 * of that inverse (neutral greys, 256 steps) turns every printed pixel into its albedo, so the stock shows as
 * WL.label and the ink as near-black WL.labelInk (a single scale would leave the ink a washed grey under AgX).
 */
let CARD_LUT: THREE.DataTexture | null = null;
function cardLut() {
  if (CARD_LUT) return CARD_LUT;
  const N = 256;
  const d = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const v = i / (N - 1);
    const a = unAgx([v, v, v]);
    d.set([a[0], a[1], a[2], 1], i * 4);
  }
  CARD_LUT = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat, THREE.FloatType);
  CARD_LUT.minFilter = CARD_LUT.magFilter = THREE.NearestFilter;
  CARD_LUT.needsUpdate = true;
  return CARD_LUT;
}
/**
 * The stock's brightness beside the wall: a white museum board reflects about what fresh lime-wash does, so the
 * looked-up stock (WL.label) is scaled to the lime-wash's albedo (× 1.08). Without it the card sat at twice the
 * wall's brightness, bloomed, and the bloom lifted the ink to a mid grey (wl-e's finding).
 */
const CARD_MATCH = (() => {
  const st = unAgx(hexRGB(CARD));
  const wall = unAgx(hexRGB(WL.limewash));
  return new THREE.Vector3((wall[0] / st[0]) * 1.08, (wall[1] / st[1]) * 1.08, (wall[2] / st[2]) * 1.08);
})();

/**
 * The grade for READING a label (call right after hallGrade): no bloom and no halation, whose glow off the bright
 * stock would lift the printed ink toward grey (AgX's toe makes a tiny veil visible).
 */
export function labelGrade(cin: { grade: { bloom: number; halation: number } }) {
  cin.grade.bloom = 0;
  cin.grade.halation = 0;
}
const CARD_VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vFront;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vFront = normal.z; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** where the card's edges and back sample the print: a blank corner of the paper (sweep 7, window 10: the box's edge
 * faces carried the whole print squashed into their 5 mm, a line of smeared glyphs under a card seen from below) */
const CARD_EDGE_UV = [0.012, 0.012];
// (the face is where the object normal's z > 0.98: the rounded bevel round it takes the edge's squashed UVs too)
const CARD_FRAG = /* glsl */ `
${HALL_GLSL}
uniform sampler2D map; uniform sampler2D uLut; uniform vec3 uMatch; uniform float uFill;
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vFront;
float lut(float v){ return texture2D(uLut, vec2(clamp(v, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, 0.5)).r; }
void main(){
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  // only the face carries the print; the edges and the back are plain paper (CARD_EDGE_UV)
  vec3 tx = texture2D(map, vFront > 0.98 ? vUv : vec2(${CARD_EDGE_UV[0]}, ${CARD_EDGE_UV[1]})).rgb;
  vec3 alb = vec3(lut(tx.r), lut(tx.g), lut(tx.b)) * uMatch;
  vec3 c = alb * (hallIrrSoft(vW, n, 0.08) + uSkyCol * uFill);
  // a matte coated board: a faint sheen at grazing angles
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  c += hallSpec(vW, n, V, 0.55) * fres * 0.25;
  gl_FragColor = vec4(c, 1.0);
}`;

type Draw = (c: CanvasRenderingContext2D, W: number, H: number) => void;

export class WlLabel {
  readonly group = new THREE.Group();
  readonly card: THREE.Mesh<RoundedBoxGeometry, THREE.ShaderMaterial>;
  readonly shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private blocks: { u0: number; v0: number; u1: number; v1: number }[] = [];
  private zFace: number;

  private constructor(
    readonly w: number,
    readonly h: number,
    envMap: THREE.Texture,
    tex: THREE.Texture,
    thick: number,
    standoff: number,
    blocks: { u0: number; v0: number; u1: number; v1: number }[],
  ) {
    this.blocks = blocks;
    const geo = new RoundedBoxGeometry(w, h, thick, 2, Math.min(thick * 0.45, 0.0022));
    void envMap;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...HALL_U, map: { value: tex }, uLut: { value: cardLut() }, uMatch: { value: CARD_MATCH }, uFill: { value: 0 } },
      vertexShader: CARD_VERT,
      fragmentShader: CARD_FRAG,
    });
    this.card = new THREE.Mesh(geo, mat);
    this.card.position.z = standoff + thick / 2;
    this.card.castShadow = true;
    this.card.receiveShadow = true;
    this.zFace = standoff + thick;
    // the alpha texture's bright rect spans its middle 60%: size the plane so it covers the card and a little more
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry((w + 0.012) / 0.6, (h + 0.012) / 0.6),
      new THREE.MeshBasicMaterial({ color: 0x1a120c, alphaMap: shadowTex(), transparent: true, opacity: 0.55, depthWrite: false }),
    );
    sh.position.set(0.002, -0.004, 0.0006);
    sh.renderOrder = -1;
    this.shadow = sh;
    this.group.add(sh, this.card);
  }

  /** a museum label from a copy.ts Label */
  static async create(cin: Cinema, o: WlLabelOpts): Promise<WlLabel> {
    await document.fonts.ready;
    const W = o.width ?? LABEL.w;
    const res = o.res ?? 6000;
    const margin = 0.075 * W;
    const pxW = Math.round(W * res);
    const mw = Math.round((W - margin * 2) * res);
    const blocks = labelBlocks(o.label, o.medium === undefined ? LABEL_KIT.medium : o.medium);
    const probe = document.createElement('canvas').getContext('2d')!;
    let size = Math.round((o.body ?? LABEL.body) * res);
    let laid = measure(probe, blocks, mw, size, o.id);
    let H: number;
    if (o.height) {
      H = o.height;
      const avail = Math.round((H - margin * 2) * res);
      while (laid.total > avail && size > 8) {
        size = Math.round(size * 0.96);
        laid = measure(probe, blocks, mw, size, o.id);
      }
    } else {
      H = laid.total / res + margin * 2 * 0.92;
    }
    const pxH = Math.round(H * res);
    const mx = Math.round(margin * res);
    const my = Math.round((H * res - laid.total) / 2);
    const draw: Draw = (c) => {
      laid.blocks.forEach(({ b, y, h, size: s }, i) => {
        const top = my + y;
        if (b.rule) {
          c.fillStyle = b.ink === ACCENT ? ACCENT : INK;
          c.globalAlpha = 0.55;
          const ry = top - b.before * size * 0.5;
          c.fillRect(mx, Math.round(ry), Math.round(mw * b.rule), Math.max(1, Math.round(size * 0.07)));
          c.globalAlpha = 1;
        }
        const r = fitText(c, b.text, { x: mx, y: top, w: mw, h: h + 1 }, { ...b.o, id: `${o.id}/${i}`, maxSize: s, minSize: s });
        c.fillStyle = b.ink;
        drawFitted(c, r);
      });
    };
    const tex = await bake(cin, pxW, pxH, draw, 1);
    const uv = laid.blocks.map(({ y, h }) => ({ u0: margin / W, u1: 1 - margin / W, v1: 1 - (my + y) / pxH, v0: 1 - (my + y + h) / pxH }));
    return new WlLabel(W, H, cin.envMap, tex, o.thick ?? LABEL.thick, o.standoff ?? LABEL.standoff, uv);
  }

  /** a board with your own drawing (the title board uses it) */
  static async custom(cin: Cinema, o: { width: number; height: number; res: number; thick?: number; standoff?: number; seed?: number; base?: string; mottle?: number }, draw: Draw) {
    const pxW = Math.round(o.width * o.res);
    const pxH = Math.round(o.height * o.res);
    const tex = await bake(cin, pxW, pxH, draw, o.seed ?? 3, o.base, o.mottle);
    return new WlLabel(o.width, o.height, cin.envMap, tex, o.thick ?? 0.018, o.standoff ?? 0.008, []);
  }

  set(o: LabelSet) {
    if (o.pos) this.group.position.set(o.pos.x, o.pos.y, o.pos.z);
    this.group.rotation.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ');
    this.group.scale.setScalar(o.scale ?? 1);
    this.card.material.uniforms.uFill.value = o.fill ?? 0;
    this.shadow.material.opacity = o.shadow ?? 0.55;
    this.group.updateMatrixWorld(true);
    return this;
  }

  /** world point on the printed face (u 0 left → 1 right, v 0 bottom → 1 top) */
  face(u = 0.5, v = 0.5, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return out.set((u - 0.5) * this.w, (v - 0.5) * this.h, this.zFace).applyMatrix4(this.group.matrixWorld);
  }

  normal(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return out.set(0, 0, 1).transformDirection(this.group.matrixWorld);
  }

  /** the uv box of block k (0 head, 1 object line, then paragraphs; the last is the AI line) */
  blockAt(k: number) {
    return this.blocks[Math.max(0, Math.min(this.blocks.length - 1, k))] ?? { u0: 0, v0: 0, u1: 1, v1: 1 };
  }
  get blockCount() {
    return this.blocks.length;
  }

  /**
   * A fixed camera pose showing the card (or a uv box of it) square-on.
   * fov: vertical, degrees; aspect: W/H of the frame; fill: fraction of the
   * frame the box fills (whichever side binds); offset: [x, y] m eye shift in
   * the card's plane (a slight angle), kept at the same distance.
   */
  frameOn(o: { fov: number; aspect: number; fill?: number; offset?: [number, number]; box?: { u0: number; v0: number; u1: number; v1: number } }) {
    const b = o.box ?? { u0: 0, v0: 0, u1: 1, v1: 1 };
    const target = this.face((b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2);
    const bw = (b.u1 - b.u0) * this.w * this.group.scale.x;
    const bh = (b.v1 - b.v0) * this.h * this.group.scale.x;
    const fill = o.fill ?? 0.8;
    const th = Math.tan(THREE.MathUtils.degToRad(o.fov) / 2);
    const d = Math.max(bh / fill / (2 * th), bw / fill / (2 * th * o.aspect));
    const n = this.normal();
    const pos = target.clone().addScaledVector(n, d);
    if (o.offset) {
      const right = new THREE.Vector3(1, 0, 0).transformDirection(this.group.matrixWorld);
      const up = new THREE.Vector3(0, 1, 0).transformDirection(this.group.matrixWorld);
      pos.addScaledVector(right, o.offset[0]).addScaledVector(up, o.offset[1]);
    }
    return { pos, target, focus: pos.distanceTo(target), fov: o.fov };
  }
}

async function bake(cin: Cinema, pxW: number, pxH: number, draw: Draw, seed: number, base?: string, mottle?: number) {
  const { cv, c } = cardCanvas(pxW, pxH, seed, base, mottle);
  draw(c, pxW, pxH);
  const tex = new THREE.CanvasTexture(cv);
  // display-encoded: the shader's LUT maps printed display colours to the hall's albedos
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = cin.renderer.capabilities.getMaxAnisotropy();
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * THE TITLE BOARD at the west end of the hall (SHARED.title): a larger board,
 * 18 mm thick, the name in large tracked capitals, the subtitle in italic, a
 * rule, the three lines, and the gallery's foot line at the bottom.
 */
/** the title board's coating mottle (× the labels'): sweep 7 */
export const TITLE_MOTTLE = 0.2;
/**
 * THE TITLE BOARD'S HEADLINE (sweep 10 round 8; critics 4 #12 and 8 defect 4: 33 words in 3.8 s, with the one sentence
 * a stranger needs set as body text under "An embroidery"). The premise (SHARED.title.lines[0]) is the board's
 * headline in the labels' madder italic, as every wall label after it has one; the object line (SHARED.title.sub) and
 * the other lines sit small under it. Sizes are shares of the board's height: `head` the headline's largest size and
 * `headLines` how many lines it may take, `small` the object line and the body. `on: false` (or `--q "&wltitle=0"`)
 * = the old board (the object line first, the three lines as one body).
 */
export const TITLE_HEAD = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('wltitle') !== '0', head: 0.112, headLines: 3, small: 0.05 };
/**
 * The title board's paper (sweep 10 round 9; off unless `paper` is given, so the board is bit-identical without it):
 * `mottle` the coating's mottle (× the labels'; TITLE_MOTTLE without it), `grain` a fine fibre grain and specks (0 none,
 * 1 a printed card's), `edge` how dark the paper turns in its last `reach` (share of the shorter side) at the four edges
 * (a soft fall-off, as a card's edge is in a raking light), `tone` × the whole printed sheet, warmed to a cream (1 = as printed).
 */
export type TitlePaper = { mottle: number; grain: number; edge: number; reach: number; tone: number };
export async function titleBoard(cin: Cinema, o: { width?: number; height?: number; res?: number; paper?: TitlePaper } = {}) {
  await document.fonts.ready;
  const W = o.width ?? 1.0;
  const H = o.height ?? 0.7;
  const res = o.res ?? 2600;
  const T = SHARED.title;
  // the coating's mottle at a fifth (sweep 7: under the pre-dawn light, metered up, it read as grey smudges on the board)
  return WlLabel.custom(cin, { width: W, height: H, res, thick: 0.018, standoff: 0.01, seed: 19, mottle: o.paper ? o.paper.mottle : TITLE_MOTTLE }, (c, pw, ph) => {
    const m = Math.round(pw * 0.08);
    const mw = pw - m * 2;
    // the film's name is on the wall over the card (intro-title.ts, sweep 8), so the card starts at its subtitle
    const nameBottom = Math.round(ph * 0.1);
    const foot = Math.round(ph * 0.86);
    c.fillStyle = INK;
    if (TITLE_HEAD.on) {
      // the premise as the headline, in the labels' madder italic
      c.fillStyle = ACCENT;
      const head = fitText(c, T.lines[0], { x: m, y: nameBottom, w: mw, h: Math.round(ph * 0.4) }, { id: 'life/title/head', family: 'Fraunces', weight: LABEL_TITLE.weight, italic: true, maxSize: Math.round(ph * TITLE_HEAD.head), minSize: 10, lineHeight: LABEL_TITLE.lineHeight, align: 'left', valign: 'top', padding: 0, maxLines: TITLE_HEAD.headLines });
      drawFitted(c, head);
      c.fillStyle = INK;
      const headBottom = head.lines[head.lines.length - 1].y + head.size * 0.3;
      // the rule
      c.globalAlpha = 0.6;
      c.fillRect(m, Math.round(headBottom + ph * 0.045), Math.round(mw * 0.18), Math.max(2, Math.round(ph * 0.0035)));
      c.globalAlpha = 1;
      // the object line in italic, small
      const subTop = Math.round(headBottom + ph * 0.085);
      const sub = fitText(c, T.sub, { x: m, y: subTop, w: mw, h: Math.round(ph * 0.09) }, { id: 'life/title/sub', family: 'Fraunces', weight: 380, italic: true, maxSize: Math.round(ph * TITLE_HEAD.small), align: 'left', valign: 'top', padding: 0, maxLines: 1 });
      drawFitted(c, sub);
      // the other lines, as small paragraphs
      const top = Math.round(sub.lines[0].y + sub.size * 0.3 + ph * 0.035);
      const body = fitText(c, T.lines.slice(1).join('\n'), { x: m, y: top, w: mw, h: foot - top - Math.round(ph * 0.03) }, { id: 'life/title/lines', family: 'Fraunces', weight: 400, maxSize: Math.round(ph * TITLE_HEAD.small), minSize: 10, lineHeight: 1.42, align: 'left', valign: 'top', padding: 0 });
      drawFitted(c, body);
    } else {
      // the subtitle in italic
      const sub = fitText(c, T.sub, { x: m, y: nameBottom, w: mw, h: Math.round(ph * 0.11) }, { id: 'life/title/sub', family: 'Fraunces', weight: 380, italic: true, maxSize: Math.round(ph * 0.062), align: 'left', valign: 'top', padding: 0, maxLines: 1 });
      drawFitted(c, sub);
      const subBottom = sub.lines[0].y + sub.size * 0.3;
      // the rule
      c.globalAlpha = 0.6;
      c.fillRect(m, Math.round(subBottom + ph * 0.04), Math.round(mw * 0.18), Math.max(2, Math.round(ph * 0.0035)));
      c.globalAlpha = 1;
      // the three lines, as paragraphs
      const top = Math.round(subBottom + ph * 0.085);
      const body = fitText(c, T.lines.join('\n'), { x: m, y: top, w: mw, h: foot - top - Math.round(ph * 0.03) }, { id: 'life/title/lines', family: 'Fraunces', weight: 400, maxSize: Math.round(ph * 0.07), minSize: 10, lineHeight: 1.42, align: 'left', valign: 'top', padding: 0 });
      drawFitted(c, body);
    }
    // the foot line, small tracked capitals
    c.globalAlpha = 0.82;
    const f = fitText(c, LABEL_KIT.titleFoot, { x: m, y: foot, w: mw, h: Math.round(ph * 0.06) }, { id: 'life/title/foot', family: 'Fraunces', weight: 520, upper: true, tracking: 0.14, maxSize: Math.round(ph * 0.024), align: 'left', valign: 'top', padding: 0, maxLines: 1 });
    drawFitted(c, f);
    c.globalAlpha = 1;
    if (o.paper) titlePaper(c, pw, ph, o.paper);
  });
}

/** the title board's paper over its print (TitlePaper): grain, edge fall-off, tone; a hash, no random numbers */
function titlePaper(c: CanvasRenderingContext2D, pw: number, ph: number, p: TitlePaper) {
  let a = 0x19c0ffee;
  const R = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  if (p.grain > 0) {
    // short fibres lying every way, a shade darker or lighter than the stock, and a few specks
    const n = Math.round((pw * ph) / 900);
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = R() * pw;
      const y = R() * ph;
      const l = (2 + R() * 7) * (pw / 2600);
      const ang = R() * Math.PI;
      const dark = R() < 0.6;
      c.strokeStyle = dark ? `rgba(110,92,66,${(0.05 + R() * 0.08) * p.grain})` : `rgba(255,252,240,${(0.05 + R() * 0.07) * p.grain})`;
      c.lineWidth = Math.max(1, pw / 2600);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l);
      c.stroke();
    }
    for (let i = 0; i < n / 6; i++) {
      c.fillStyle = `rgba(80,66,48,${(0.08 + R() * 0.14) * p.grain})`;
      c.fillRect(R() * pw, R() * ph, 1 + R() * 1.5, 1 + R() * 1.5);
    }
  }
  if (p.edge > 0) {
    const r = Math.round(Math.min(pw, ph) * p.reach);
    const side = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(96,76,52,${p.edge})`);
      g.addColorStop(0.35, `rgba(96,76,52,${p.edge * 0.35})`);
      g.addColorStop(1, 'rgba(96,76,52,0)');
      c.fillStyle = g;
      c.fillRect(rx, ry, rw, rh);
    };
    side(0, 0, r, 0, 0, 0, r, ph);
    side(pw, 0, pw - r, 0, pw - r, 0, r, ph);
    side(0, 0, 0, r, 0, 0, pw, r);
    side(0, ph, 0, ph - r, 0, ph - r, pw, r);
  }
  if (p.tone !== 1) {
    c.globalCompositeOperation = 'multiply';
    // a warm stock: blue a little lower than red (a card's cream, as the wall labels read)
    c.fillStyle = `rgb(${Math.round(255 * p.tone)},${Math.round(250 * p.tone)},${Math.round(236 * p.tone)})`;
    c.fillRect(0, 0, pw, ph);
    c.globalCompositeOperation = 'source-over';
  }
}
