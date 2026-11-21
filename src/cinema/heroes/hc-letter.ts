import { fitText } from '../kit/fit.ts';
import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { clamp01, lerp, smooth, seg, easeOutExpo, hash } from '../kit/anim.ts';
import { HC } from '../songs/hopes/palette.ts';
import { SHARED, HC_WORDS } from '../songs/hopes/copy.ts';
import { artReady, canvas, texture, laidPaper, deckleMask, inkText, font, measure, ruleBorder, fleuron, blurAlpha, hash2, noiseAt, paperTone } from './hc-art.ts';
import { officeMat, brassMat } from './hc-office.ts';

/**
 * THE HOPES (No. 07 "Hopes and Copes"): the letters humanity posts to the
 * machine. Owner: builder A. Used by every section. Stable API; it only grows.
 *
 * ── Units and frames ──────────────────────────────────────────────────────
 *   Metres, the office frame (hc-office.ts: y = 0 is the desk top).
 *   Every object's `group` lies FLAT by default: its local +y is the face
 *   normal, local +z points to the bottom edge of the face (toward a reader
 *   at +z), local +x to the right. So set({ pos, yaw }) lays it on the desk.
 *   Sizes: LETTER.env (envelope 0.235 × 0.16), LETTER.card (card 0.21 × 0.15).
 *
 * ── Setup (async; fonts) ─────────────────────────────────────────────────
 *   await letterReady()
 *
 * ── PropositionCard: the letterpress card a hope is printed on ──────────
 *   const card = new PropositionCard(cin, spec)
 *     spec = { number, hope, kicker?, line?, vignette?, note?, seed? }
 *       number   1 → 'PROPOSITION No. 1' (HC_WORDS.kicker; or pass kicker)
 *       hope     the hope in plain words, big woodtype: 'IT WILL NEED US'
 *       line     the chorus's sung line: printed word by word as it's sung
 *                (set({ printed })). Words are split on spaces, as sung.
 *       vignette (c, w, h) => void: draw an engraved picture in ink on a
 *                transparent w×h box (use hc-art.ts hatch/hatchRect/inkText)
 *       note     a pencilled footnote (e.g. '(true, for now)'), shown with set({ note })
 *   card.group                    add to your scene; set() poses it
 *   card.set(p: CardPose)         every sub-frame:
 *     pos, yaw, lift (m above pos), tiltX (raise the far edge toward the camera; π/2 stands it up),
 *     tiltZ (roll), bend (m: the long edges curl up; negative = sag), flex (0..1 impact dent),
 *     printed (words of `line` printed: 3.5 = three words and half the fourth pressing in),
 *     note (0..1 the pencil note writes on), dim (0..1 darken), show (0..1; 0 hides), scale
 *   card.faceAnchor               an Object3D ON the face: local x right, y up the card, z out of
 *                                 the face, origin at the centre, metres. Put stamp prints here.
 *   card.wordAt(i) → Vector3      word i of `line` (faceAnchor local), for hits/sparks
 *   card.noteAt() → Vector3       where the pencil note sits (faceAnchor local)
 *   printedAt(t, times[], press?) → number   `printed` from the words' sung t0s (each word presses
 *                                 in over `press` s, default 0.12)
 *
 * ── Envelope ─────────────────────────────────────────────────────────────
 *   const env = new Envelope(cin, { to?, care?, from?, number?, seed? })   (defaults: SHARED.address)
 *   env.group; env.set({ pos, yaw, lift, tiltX, tiltZ, flip (0 address up .. 1 back up),
 *                        open (0..1 the flap on the back opens), show, scale })
 *   env.cardSlot(out) → { pos, lift }  where a card sits relative to the envelope as it slides out
 *                                      of the top edge (out 0 inside .. 1 clear), envelope-local
 *
 * ── Motion (pure functions; each returns a partial pose to spread into set()) ──
 *   flight(t, tShoot, mouth, rest, o?)     the letter shoots out of the tube at tShoot, flies,
 *       lands and skids to `rest` = { pos, yaw }. mouth = office.tubeMouth().
 *       o = { dur (air time, 0.42 s), skid (m, 0.05), spin (flips in the air, 1), arc (m, 0.12) }
 *       returns { pos, yaw, tiltX, tiltZ, flip, show, landed (0..1), impact (an impulse on landing) }
 *   flightEnd(tShoot, o?) → time it comes to rest
 *   slideOut(t, tOpen, o?) → { out, show }   the card slides out of the envelope (0 → 1 over 0.5 s)
 *
 * ── Tally: the brass counter ─────────────────────────────────────────────
 *   const tally = new Tally(cin)           labels from SHARED.tally
 *   tally.group; tally.set({ pos, yaw, tiltX, received (number; fractional = the wheels rolling),
 *                            plus (0..1 the '+' lights for 100+), granted (0), show, glow })
 *   tallyRoll(t, steps: [time, value][]) → number   a rolled value: each step's wheels
 *                                          turn over in 0.35 s
 *
 * ── LetterPile: 100+ letters, instanced (cheap) ──────────────────────────
 *   const pile = new LetterPile(cin, { count, kind: 'envelope' | 'card', copes?: string[], seed? })
 *     copes: the hope on each variant (up to 16; letter i shows copes[i % n])
 *   pile.mesh                    add to your scene (one InstancedMesh, casts shadows)
 *   pile.pose(i, p)              p = { pos, yaw, tiltX, tiltZ, flip, scale, show }  (world/parent space)
 *   pile.commit()                after posing every letter this sub-frame
 *   Layout helpers (pure): heapSlot(i, centre, o?) a messy heap; pour(t, i, t0, rate, mouth, area, o?)
 *     letter i of a stream from the tube (one every 1/rate s from t0) landing in `area`
 *     (centre + radius) and stacking up; swirl(t, i, centre, o?) a rising swirl round centre.
 */

export const LETTER = {
  env: { w: 0.235, h: 0.16 },
  card: { w: 0.21, h: 0.15 },
};

export function letterReady() {
  return artReady();
}

// ---------------------------------------------------------------- shared shader bits
/** bend + flex in the vertex shader of a flat plane (local x across, y along, z out of the face) */
/** how far (m) a stamped sheet's edges kick up off the desk at the blow's peak (`flex` 1); they never sink below rest */
export const FLEX_RISE = 0.0039;
const BEND_VERT = /* glsl */ `
  #define FLEX_RISE ${FLEX_RISE.toFixed(5)}
  uniform float uBend, uFlex, uHalfW, uHalfH;
  uniform vec2 uFlexAt;
`;
const BEND_APPLY = /* glsl */ `
  {
    float u = transformed.x / uHalfW;
    float v = transformed.y / uHalfH;
    transformed.z += uBend * (u*u*0.8 + v*v*0.2);
    // an impact: the edges kick up off the desk and ring out. Sweep 9: never below the sheet's rest plane (it lies on the
    // blotter, 0.8 mm above it): the old dent sank the centre 2 mm and, on the ring's down swing, the rim 4 mm, so for a
    // frame the blotter showed through the card everywhere but an ellipse (51.93 "thrive", 65.83 "need")
    float r = length((transformed.xy - uFlexAt) / vec2(uHalfW, uHalfH));
    transformed.z += max(uFlex, 0.0) * FLEX_RISE * smoothstep(0.0, 1.4, r);
  }
`;

function bendable(mat: THREE.MeshStandardMaterial, w: number, h: number, extra?: (shader: THREE.WebGLProgramParametersWithUniforms) => void) {
  const u = {
    uBend: { value: 0 },
    uFlex: { value: 0 },
    uHalfW: { value: w / 2 },
    uHalfH: { value: h / 2 },
    uFlexAt: { value: new THREE.Vector2() },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${BEND_VERT}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${BEND_APPLY}`);
    extra?.(shader);
  };
  return u;
}

/** a pneumatic tube's roll (Envelope.curl, PropositionCard.curl): behind `mouthZ` (sheet-local z along the exit; its +z
 *  edge comes out first) a tight roll of radius `r`; past the mouth it springs open with distance (r·e^(d/λ)) */
export interface TubeRoll {
  mouthZ: number;
  r: number;
  lambda: number;
  spiral?: number;
}
/**
 * One row of a rolled sheet `w` wide, `nu` segments across, rolled at radius `R` from its right edge (the roll's
 * outside) inward, the inner turns tightened by `sp` so the layers never cross: [x, y] from the left edge (index 0) to
 * the right (index nu), centred on the roll's axis; y < 0 is the side it curls to (a flat sheet: -w/2..w/2, y = 0)
 */
function rollSection(w: number, nu: number, R: number, sp: number): [number, number][] {
  const ds = w / nu;
  const byU: [number, number][] = [];
  let x = 0, y = 0;
  for (let k = 0; k <= nu; k++) {
    if (k > 0) {
      const u = (k - 0.5) * ds;
      const phi = (u + (sp * u * u) / (2 * w)) / R;
      x -= Math.cos(phi) * ds;
      y -= Math.sin(phi) * ds;
    }
    byU.push([x, y]);
  }
  const row = byU.reverse();
  const cx = row.reduce((a, p) => a + p[0], 0) / row.length;
  const cy = row.reduce((a, p) => a + p[1], 0) / row.length;
  return row.map((p) => [p[0] - cx, p[1] - cy]);
}

// ---------------------------------------------------------------- the proposition card
export interface CardSpec {
  number: number | string;
  hope: string;
  kicker?: string;
  line?: string;
  vignette?: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  note?: string;
  seed?: number;
}
export interface CardPose {
  pos?: THREE.Vector3Like;
  yaw?: number;
  lift?: number;
  tiltX?: number;
  tiltZ?: number;
  bend?: number;
  flex?: number;
  printed?: number;
  /** how many sung words `printed` counts through (then a card with another number of words still prints along) */
  beats?: number;
  note?: number;
  dim?: number;
  show?: number;
  scale?: number;
}

const PX = 10000; // texture px per metre (1 px = 0.1 mm)
/** word ids are stored as R = (index + 1) × step (up to 20 words), so edge rounding never lands on a neighbour */
const MAX_LINE_WORDS = 20;
/** a card line's pieces, each printed as one word: its words, or for a language set without spaces runs of its characters;
 *  never more than MAX_LINE_WORDS */
function lineTokens(line: string): string[] {
  const up = line.toUpperCase().trim();
  const spaced = /\s/.test(up);
  const parts = spaced ? up.split(/\s+/).filter(Boolean) : [...up];
  if (parts.length <= MAX_LINE_WORDS) return parts;
  const run = Math.ceil(parts.length / MAX_LINE_WORDS);
  const out: string[] = [];
  for (let i = 0; i < parts.length; i += run) out.push(parts.slice(i, i + run).join(spaced ? ' ' : ''));
  return out;
}
const WORD_ID_STEP = 12;

export class PropositionCard {
  readonly group = new THREE.Group();
  readonly faceAnchor = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.MeshStandardMaterial;
  private u: ReturnType<typeof bendable> & { uPrinted: { value: number }; uWords: { value: THREE.Texture | null }; uNote: { value: number }; uNoteTex: { value: THREE.Texture | null }; uDim: { value: number } };
  private words: { x: number; y: number; w: number }[] = [];
  private notePos = new THREE.Vector3();
  constructor(readonly cin: Cinema, readonly spec: CardSpec) {
    const W = LETTER.card.w;
    const H = LETTER.card.h;
    const tw = Math.round(W * PX * 0.2) * 5; // 2100
    const th = Math.round(H * PX * 0.2) * 5; // 1500
    const seed = spec.seed ?? (typeof spec.number === 'number' ? spec.number * 7 + 3 : 5);
    // ---- paper + static ink
    const [pc, p] = canvas(tw, th);
    laidPaper(p, tw, th, { seed });
    const [ic, ix] = canvas(tw, th); // static ink only (for the deboss height)
    const INK = HC.ink;
    ruleBorder(ix, tw, th, 70, INK, 2.2);
    const kicker = spec.kicker ?? HC_WORDS.kicker(spec.number);
    // kicker with rules either side
    const kf = font('display', 700, 92);
    const kw = measure(ix, kicker, kf, 14);
    inkText(ix, kicker, tw / 2, 270, { font: kf, color: INK, align: 'center', track: 14, seed: seed + 1 });
    ix.fillStyle = INK;
    ix.fillRect(190, 236, tw / 2 - kw / 2 - 240, 5);
    ix.fillRect(tw / 2 + kw / 2 + 50, 236, tw / 2 - kw / 2 - 240, 5);
    fleuron(ix, 150, 238, 50, INK);
    fleuron(ix, tw - 150, 238, 50, INK, Math.PI);
    // the hope, big woodtype
    const hf = font('display', 900, 300);
    inkText(ix, spec.hope.toUpperCase(), tw / 2, 600, { font: hf, color: INK, align: 'center', track: 6, seed: seed + 2, maxW: tw - 360, uneven: 1.2 });
    ix.fillRect(180, 670, tw - 360, 7);
    ix.fillRect(180, 690, tw - 360, 2.5);
    // vignette box (left) and the print band (right)
    const vx = 190;
    const vy = 740;
    const vw = 760;
    const vh = 560;
    if (spec.vignette) {
      const [vc, vxx] = canvas(vw, vh);
      spec.vignette(vxx, vw, vh);
      ix.drawImage(vc, vx, vy);
    }
    p.drawImage(ic, 0, 0);
    // ---- the sung line's words (an id texture: R = word index + 1, A = coverage)
    const [wc, wx] = canvas(tw, th);
    const [nc, nx] = canvas(tw, th);
    const bx0 = vx + vw + 80;
    const bx1 = tw - 190;
    // where the pencil note goes (after the line's last word, or under the band), and its wipe range (uv x)
    let noteAt = { x: vx + vw * 0.55, y: vy + vh + 30, align: 'center' as CanvasTextAlign };
    const nf = font('serifItalic', 500, 78);
    const noteW = spec.note ? measure(nx, spec.note, nf) : 0;
    if (spec.line) {
      const by0 = vy + 40;
      const words = lineTokens(spec.line);
      const spaced = /\s/.test(spec.line.trim());
      let size = 120;
      // fit: shrink until the words wrap into the band (leaving room for the pencil note under them)
      const lay = (sz: number) => {
        const f = font('display', 800, sz);
        const gap = spaced ? sz * 0.32 : 0;
        const lineH = sz * 1.08;
        const out: { x: number; y: number; w: number; s: string }[] = [];
        let x = bx0;
        let y = by0 + sz;
        for (const s of words) {
          const w = measure(wx, s, f, sz * 0.03);
          if (x + w > bx1 && x > bx0) {
            x = bx0;
            y += lineH;
          }
          out.push({ x, y, w, s });
          x += w + gap;
        }
        return { out, bottom: y + sz * 0.25, f };
      };
      let L = lay(size);
      while ((L.bottom > vy + vh - (spec.note ? 90 : 20) || L.out.some((o) => o.w > bx1 - bx0)) && size > 40) {
        size -= 6;
        L = lay(size);
      }
      for (let i = 0; i < L.out.length; i++) {
        const o = L.out[i];
        inkText(wx, o.s, o.x, o.y, { font: L.f, color: `rgb(${(i + 1) * WORD_ID_STEP},0,0)`, track: size * 0.03, seed: seed + 10 + i, uneven: 0 });
        this.words.push({ x: o.x + o.w / 2, y: o.y - size * 0.35, w: o.w });
      }
      const last = L.out[L.out.length - 1];
      if (last) {
        const right = last.x + last.w + 36;
        noteAt = right + noteW < bx1 + 60 ? { x: right, y: last.y, align: 'left' } : { x: bx1 + 40, y: last.y + size * 1.0, align: 'right' };
      }
    }
    // ---- pencil note (separate texture, written on with a wipe), a graphite hand in the margin
    let noteX0 = 0.3;
    let noteX1 = 0.6;
    if (spec.note) {
      nx.save();
      nx.translate(noteAt.x, noteAt.y);
      nx.rotate(-0.035);
      inkText(nx, spec.note, 0, 0, { font: nf, color: '#1A1A22', align: noteAt.align, seed: seed + 40, uneven: 0.4 });
      nx.restore();
      const x0 = noteAt.align === 'center' ? noteAt.x - noteW / 2 : noteAt.align === 'right' ? noteAt.x - noteW : noteAt.x;
      noteX0 = x0 / tw - 0.01;
      noteX1 = (x0 + noteW) / tw + 0.01;
      this.notePos.set(((x0 + noteW / 2) / tw - 0.5) * W, (0.5 - (noteAt.y - 25) / th) * H, 0);
    }
    // ---- deckle alpha + deboss height
    const alpha = deckleMask(tw, th, 26, seed);
    const height = blurAlpha(ic, 3);
    const map = texture(pc, true);
    const amap = texture(alpha, false);
    const bump = texture(height, false);
    const wtex = texture(wc, false);
    wtex.generateMipmaps = false;
    wtex.minFilter = THREE.NearestFilter;
    wtex.magFilter = THREE.NearestFilter;
    const ntex = texture(nc, false);
    this.mat = officeMat(cin, { map, color: paperTone(), alphaMap: amap, alphaTest: 0.5, bumpMap: bump, bumpScale: -1.6, roughness: 0.82, side: THREE.DoubleSide, env: 0.05 });
    const extra = {
      uPrinted: { value: 0 },
      uWords: { value: wtex as THREE.Texture | null },
      uNote: { value: 0 },
      uNoteTex: { value: ntex as THREE.Texture | null },
      uNoteX: { value: new THREE.Vector2(noteX0, noteX1) },
      uDim: { value: 0 },
      uInk: { value: new THREE.Color(HC.ink) },
    };
    const bu = bendable(this.mat, W, H, (shader) => {
      Object.assign(shader.uniforms, extra);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uPrinted, uNote, uDim; uniform sampler2D uWords, uNoteTex; uniform vec3 uInk; uniform vec2 uNoteX;`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            vec4 wd = texture2D(uWords, vMapUv);
            float id = floor(wd.r * 255.0 / ${WORD_ID_STEP.toFixed(1)} + 0.5) - 1.0;
            float cov = wd.a;
            float pressed = clamp(uPrinted - id, 0.0, 1.0);
            // the word presses in: grey kiss first, then full black
            float k = cov * smoothstep(0.0, 0.35, pressed) * (0.55 + 0.45 * smoothstep(0.25, 1.0, pressed));
            if (id < 0.0) k = 0.0;
            diffuseColor.rgb = mix(diffuseColor.rgb, uInk, k * 0.94);
            vec4 nt = texture2D(uNoteTex, vMapUv);
            float wipe = smoothstep(vMapUv.x - 0.015, vMapUv.x + 0.015, mix(uNoteX.x, uNoteX.y, uNote));
            diffuseColor.rgb = mix(diffuseColor.rgb, nt.rgb, nt.a * wipe * step(0.001, uNote) * 0.92);
            diffuseColor.rgb *= 1.0 - uDim * 0.7;
          }`,
        );
    });
    this.u = Object.assign(bu, extra);
    const geo = new THREE.PlaneGeometry(W, H, 32, 24);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: amap, alphaTest: 0.5 });
    this.mesh.add(this.faceAnchor);
    this.faceAnchor.position.z = 0.0004;
    this.group.add(this.mesh);
  }
  wordAt(i: number): THREE.Vector3 {
    const w = this.words[Math.max(0, Math.min(this.words.length - 1, i))];
    if (!w) return new THREE.Vector3();
    const tw = Math.round(LETTER.card.w * PX * 0.2) * 5;
    const th = Math.round(LETTER.card.h * PX * 0.2) * 5;
    return new THREE.Vector3((w.x / tw - 0.5) * LETTER.card.w, (0.5 - w.y / th) * LETTER.card.h, 0);
  }
  noteAt(): THREE.Vector3 {
    return this.notePos.clone();
  }
  get wordCount() {
    return this.words.length;
  }
  set(p: CardPose) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    if (!this.group.visible) return;
    const pos = p.pos ?? { x: 0, y: 0, z: 0 };
    this.group.position.set(pos.x, pos.y + (p.lift ?? 0), pos.z);
    this.group.rotation.set(p.tiltX ?? 0, p.yaw ?? 0, p.tiltZ ?? 0, 'YXZ');
    this.group.scale.setScalar((p.scale ?? 1) * (0.6 + 0.4 * show));
    this.u.uBend.value = p.bend ?? 0;
    this.u.uFlex.value = p.flex ?? 0;
    // (`printed` counts sung words, `beats` of them; the card may hold another number of words in another language)
    const beats = p.beats ?? 0;
    this.u.uPrinted.value = (p.printed ?? 0) * (beats > 0 && this.words.length > 0 ? this.words.length / beats : 1);
    this.u.uNote.value = p.note ?? 0;
    this.u.uDim.value = p.dim ?? 0;
  }
  private flatGeo: THREE.BufferGeometry | null = null;
  private rollGeo: THREE.PlaneGeometry | null = null;
  /**
   * Roll the card the way the pneumatic tube carries it (sweep 7: v4 A and patter A1 fired a stiff 210 mm card out
   * of the 56 mm bore): as Envelope.curl (TubeRoll: card-local z along the exit, its +z edge, the foot of the face,
   * first), the printed face outward, so it springs open face up as it clears the mouth. null = flat again.
   * Keep bend and flex at 0 while it is rolled.
   */
  curl(c: TubeRoll | null) {
    const W = LETTER.card.w, H = LETTER.card.h;
    if (!c) {
      if (this.flatGeo) {
        this.mesh.geometry = this.flatGeo;
        this.flatGeo = null;
      }
      return;
    }
    const NU = 72, NV = 24;
    if (!this.rollGeo) this.rollGeo = new THREE.PlaneGeometry(W, H, NU, NV);
    if (!this.flatGeo) {
      this.flatGeo = this.mesh.geometry;
      this.mesh.geometry = this.rollGeo;
    }
    const sp = c.spiral ?? 0.35;
    // the mesh lies in its own xy (rotated flat by the group): row r at y = H/2 - r·H/NV is card-local z = -y; the
    // roll curls to the mesh's -z, under the face
    const pa = this.rollGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let r = 0; r <= NV; r++) {
      const y = H / 2 - (r * H) / NV;
      const R = Math.min(4, -y <= c.mouthZ ? c.r : c.r * Math.exp((-y - c.mouthZ) / c.lambda));
      const row = rollSection(W, NU, R, sp);
      for (let i = 0; i <= NU; i++) pa.setXYZ(r * (NU + 1) + i, row[i][0], y, row[i][1]);
    }
    pa.needsUpdate = true;
    this.rollGeo.computeVertexNormals();
    this.rollGeo.computeBoundingSphere();
  }
}

/** `printed` for a card from its words' sung t0s: each word presses in over `press` s */
export function printedAt(t: number, times: number[], press = 0.12): number {
  let n = 0;
  for (let i = 0; i < times.length; i++) {
    if (t < times[i]) break;
    n = i + Math.min(1, (t - times[i]) / press);
  }
  return n;
}

// ---------------------------------------------------------------- the envelope
export interface EnvSpec {
  to?: string;
  care?: string;
  from?: string;
  number?: number | string;
  seed?: number;
}
export interface EnvPose {
  pos?: THREE.Vector3Like;
  yaw?: number;
  lift?: number;
  tiltX?: number;
  tiltZ?: number;
  flip?: number;
  open?: number;
  show?: number;
  scale?: number;
}

function drawPennyStamp(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  c.save();
  // perforated edge
  c.fillStyle = '#F4EBD8';
  c.fillRect(x - 8, y - 8, w + 16, h + 16);
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i <= 14; i++) {
    for (const [px, py] of [
      [x - 8 + ((w + 16) * i) / 14, y - 8],
      [x - 8 + ((w + 16) * i) / 14, y + h + 8],
    ])
      c.beginPath(), c.arc(px, py, 5, 0, Math.PI * 2), c.fill();
  }
  for (let i = 0; i <= 18; i++) {
    for (const [px, py] of [
      [x - 8, y - 8 + ((h + 16) * i) / 18],
      [x + w + 8, y - 8 + ((h + 16) * i) / 18],
    ])
      c.beginPath(), c.arc(px, py, 5, 0, Math.PI * 2), c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#8E2A22';
  c.fillRect(x, y, w, h);
  // an engraved cameo: a lamp (the office's emblem), on fine lines
  c.strokeStyle = 'rgba(244,235,216,0.55)';
  c.lineWidth = 1.2;
  for (let yy = y + 6; yy < y + h - 6; yy += 4) {
    c.beginPath();
    c.moveTo(x + 6, yy);
    c.lineTo(x + w - 6, yy);
    c.stroke();
  }
  c.fillStyle = '#8E2A22';
  c.beginPath();
  c.ellipse(x + w / 2, y + h * 0.45, w * 0.32, h * 0.3, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#F4EBD8';
  c.lineWidth = 3;
  c.stroke();
  // the lamp inside the oval
  c.fillStyle = '#F4EBD8';
  c.beginPath();
  c.moveTo(x + w * 0.36, y + h * 0.42);
  c.quadraticCurveTo(x + w * 0.5, y + h * 0.26, x + w * 0.64, y + h * 0.42);
  c.closePath();
  c.fill();
  c.fillRect(x + w * 0.485, y + h * 0.42, w * 0.03, h * 0.2);
  c.fillRect(x + w * 0.4, y + h * 0.6, w * 0.2, h * 0.035);
  inkText(c, HC_WORDS.postage.top, x + w / 2, y + 26, { font: font('display', 800, 22), color: '#F4EBD8', align: 'center', track: 3, uneven: 0.3, seed });
  inkText(c, HC_WORDS.postage.value, x + w / 2, y + h - 12, { font: font('display', 800, 24), color: '#F4EBD8', align: 'center', track: 3, uneven: 0.3, seed: seed + 1 });
  c.restore();
}

function drawPostmark(c: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  c.save();
  c.globalAlpha = 0.62;
  c.strokeStyle = '#1C1A22';
  c.fillStyle = '#1C1A22';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x, y, r * 0.62, 0, Math.PI * 2);
  c.stroke();
  // ring text
  const ring = HC_WORDS.postmark.ring;
  c.font = font('display', 800, r * 0.22);
  c.textAlign = 'center';
  for (let i = 0; i < ring.length; i++) {
    const a = -Math.PI * 0.85 + (i / (ring.length - 1)) * Math.PI * 0.7;
    c.save();
    c.translate(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    c.rotate(a + Math.PI / 2);
    c.fillText(ring[i], 0, r * 0.07);
    c.restore();
  }
  c.font = font('display', 800, r * 0.2);
  c.fillText(HC_WORDS.postmark.mid, x, y + r * 0.07);
  // wavy cancellation
  c.lineWidth = 3;
  for (let k = 0; k < 5; k++) {
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const px = x + r * 1.1 + i * 9;
      const py = y - r * 0.5 + k * r * 0.25 + Math.sin(i * 0.6 + k) * 6;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
  }
  c.restore();
  void seed;
}

export class Envelope {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private flapPivot = new THREE.Group();
  private front: THREE.Mesh;
  private back: THREE.Mesh;
  private seal: THREE.Mesh;
  constructor(readonly cin: Cinema, spec: EnvSpec = {}) {
    const W = LETTER.env.w;
    const H = LETTER.env.h;
    const tw = 1880;
    const th = 1280;
    const seed = spec.seed ?? 11;
    const A = SHARED.address;
    // ---- front: buff laid paper, the address in a clerk's copperplate
    const [fc, f] = canvas(tw, th);
    laidPaper(f, tw, th, { seed, base: '#E9DCC0' });
    const INK = '#1E1A26';
    inkText(f, HC_WORDS.fromLine(spec.from ?? A.from), 120, 170, { font: font('serifItalic', 500, 64), color: INK, seed: seed + 1, uneven: 0.5 });
    drawPennyStamp(f, tw - 330, 90, 210, 250, seed);
    drawPostmark(f, tw - 520, 260, 120, seed);
    inkText(f, (spec.to ?? A.to), tw / 2, th * 0.56, { font: font('serifItalic', 600, 112), color: INK, align: 'center', seed: seed + 2, uneven: 0.4, maxW: tw - 240 });
    f.fillStyle = INK;
    f.globalAlpha = 0.7;
    f.fillRect(tw * 0.2, th * 0.56 + 30, tw * 0.6, 3);
    f.globalAlpha = 1;
    inkText(f, spec.care ?? A.care, tw / 2, th * 0.56 + 170, { font: font('serifItalic', 500, 88), color: INK, align: 'center', seed: seed + 3, uneven: 0.4 });
    if (spec.number !== undefined) inkText(f, HC_WORDS.letterNo(spec.number), 140, th - 120, { font: font('display', 800, 70), color: '#7E1A10', seed: seed + 4, uneven: 0.6, track: 6 });
    const alpha = deckleMask(tw, th, 10, seed);
    const fmat = officeMat(cin, { map: texture(fc, true), color: paperTone(), alphaMap: texture(alpha, false), alphaTest: 0.5, roughness: 0.85, env: 0.05 });
    this.front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), fmat);
    this.front.rotation.x = -Math.PI / 2;
    this.front.position.y = 0.0006;
    // ---- back: the flap seams
    const [bc, b] = canvas(tw, th);
    laidPaper(b, tw, th, { seed: seed + 9, base: '#E2D3B4' });
    b.strokeStyle = 'rgba(80,60,30,0.35)';
    b.lineWidth = 5;
    b.beginPath();
    b.moveTo(0, th);
    b.lineTo(tw / 2, th * 0.42);
    b.lineTo(tw, th);
    b.stroke();
    const bmat = officeMat(cin, { map: texture(bc, true), color: paperTone(), roughness: 0.85, env: 0.05 });
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), bmat);
    this.back.rotation.x = Math.PI / 2;
    this.back.position.y = -0.0006;
    this.body.add(this.front, this.back);
    // ---- the flap (on the back), hinged on the top edge, with the wax seal at its tip
    this.flapPivot.position.set(0, -0.0008, -H / 2);
    this.body.add(this.flapPivot);
    const fs = new THREE.Shape();
    fs.moveTo(-W / 2, 0);
    fs.lineTo(W / 2, 0);
    fs.lineTo(W * 0.04, H * 0.6);
    fs.quadraticCurveTo(0, H * 0.63, -W * 0.04, H * 0.6);
    fs.lineTo(-W / 2, 0);
    const flapGeo = new THREE.ShapeGeometry(fs);
    // shape is in xy: map to the envelope plane (x, z), facing down (-y)
    flapGeo.rotateX(Math.PI / 2);
    const [flc, fl] = canvas(512, 512);
    laidPaper(fl, 512, 512, { seed: seed + 4, base: '#DCCBA8' });
    const flap = new THREE.Mesh(flapGeo, officeMat(cin, { map: texture(flc, true), color: paperTone(), roughness: 0.85, side: THREE.DoubleSide, env: 0.05 }));
    this.flapPivot.add(flap);
    // wax seal: a squashed disc of sealing wax with a pressed rim
    const sealProf = [
      [0, 0],
      [0.017, 0],
      [0.0185, 0.0012],
      [0.0175, 0.0028],
      [0.0135, 0.0032],
      [0.012, 0.0022],
      [0.0, 0.0024],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const sealMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(HC.stampDeep).multiplyScalar(1.1), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, envMap: cin.envMap, envMapIntensity: 0.4 });
    this.seal = new THREE.Mesh(new THREE.LatheGeometry(sealProf, 40), sealMat);
    this.seal.rotation.x = Math.PI;
    this.seal.position.set(0, -0.0004, H * 0.58);
    this.seal.castShadow = true;
    this.flapPivot.add(this.seal);
    this.group.add(this.body);
    this.body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: fmat.alphaMap, alphaTest: 0.5 });
    this.front.customDepthMaterial = dm;
  }
  set(p: EnvPose) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    if (!this.group.visible) return;
    const pos = p.pos ?? { x: 0, y: 0, z: 0 };
    this.group.position.set(pos.x, pos.y + (p.lift ?? 0) + 0.0008, pos.z);
    this.group.rotation.set(p.tiltX ?? 0, p.yaw ?? 0, p.tiltZ ?? 0, 'YXZ');
    this.group.scale.setScalar(p.scale ?? 1);
    // flip over the long axis (x)
    this.body.rotation.z = (p.flip ?? 0) * Math.PI;
    this.flapPivot.rotation.x = -(p.open ?? 0) * Math.PI * 0.95;
  }
  private flatGeo: { f: THREE.BufferGeometry; b: THREE.BufferGeometry } | null = null;
  private rollGeo: { f: THREE.PlaneGeometry; b: THREE.PlaneGeometry } | null = null;
  /**
   * Roll the letter, the way a pneumatic tube carries it (sweep 7: the last letter came out of a 56 mm bore
   * as a flat 235 mm sheet): behind `mouthZ` (envelope-local z; its +z edge comes out first) it is a tight roll of
   * radius `r` about the exit axis, the address outside; past the mouth the roll springs open with distance
   * (radius r·e^(d/λ)), so the sheet uncurls as it clears the mouth. `spiral` tightens the inner turns so the
   * layers never cross. null = flat again.
   */
  curl(c: TubeRoll | null) {
    const W = LETTER.env.w, H = LETTER.env.h;
    if (!c) {
      if (this.flatGeo) {
        this.front.geometry = this.flatGeo.f;
        this.back.geometry = this.flatGeo.b;
        this.front.rotation.x = -Math.PI / 2;
        this.back.rotation.x = Math.PI / 2;
        this.front.position.set(0, 0, 0);
        this.back.position.set(0, -0.0006, 0);
        this.flapPivot.visible = true;
        this.flatGeo = null;
      }
      return;
    }
    const NU = 72, NV = 28;
    if (!this.rollGeo) this.rollGeo = { f: new THREE.PlaneGeometry(W, H, NU, NV), b: new THREE.PlaneGeometry(W, H, NU, NV) };
    if (!this.flatGeo) {
      this.flatGeo = { f: this.front.geometry, b: this.back.geometry };
      this.front.geometry = this.rollGeo.f;
      this.back.geometry = this.rollGeo.b;
      this.front.rotation.set(0, 0, 0);
      this.back.rotation.set(0, 0, 0);
      this.front.position.set(0, 0, 0);
      this.back.position.set(0, 0, 0);
      this.flapPivot.visible = false;
    }
    const sp = c.spiral ?? 0.35;
    // each row (body z, j = 0 at -H/2): the cross-section (rollSection), from the left edge across, centred on the axis
    const grid: THREE.Vector3[][] = [];
    for (let j = 0; j <= NV; j++) {
      const z = -H / 2 + (j * H) / NV;
      const R = Math.min(4, z <= c.mouthZ ? c.r : c.r * Math.exp((z - c.mouthZ) / c.lambda));
      grid.push(rollSection(W, NU, R, sp).map(([x, y]) => new THREE.Vector3(x, y, z)));
    }
    // the front's row r sits where the flat front's does (body z = -H/2 + r·H/NV, facing +y, the roll's outside), so
    // the roll and the flat envelope show the same face at the hand-over (sweep 7: it took grid[NV - r], the envelope
    // turned over, and intro C's tumbling letter swapped address and seams on the frame it went flat)
    const fp = this.rollGeo.f.getAttribute('position') as THREE.BufferAttribute;
    for (let r = 0; r <= NV; r++)
      for (let i = 0; i <= NU; i++) {
        const q = grid[r][i];
        fp.setXYZ(r * (NU + 1) + i, q.x, q.y, q.z);
      }
    fp.needsUpdate = true;
    this.rollGeo.f.computeVertexNormals();
    const fn = this.rollGeo.f.getAttribute('normal') as THREE.BufferAttribute;
    const bp = this.rollGeo.b.getAttribute('position') as THREE.BufferAttribute;
    // the back plane's row r sits at body z = H/2 - r·H/NV (the front's row NV - r, inside it), as the flat back's
    for (let r = 0; r <= NV; r++)
      for (let i = 0; i <= NU; i++) {
        const fi = (NV - r) * (NU + 1) + i;
        bp.setXYZ(r * (NU + 1) + i, fp.getX(fi) - fn.getX(fi) * 0.0012, fp.getY(fi) - fn.getY(fi) * 0.0012, fp.getZ(fi) - fn.getZ(fi) * 0.0012);
      }
    bp.needsUpdate = true;
    this.rollGeo.b.computeVertexNormals();
    this.rollGeo.f.computeBoundingSphere();
    this.rollGeo.b.computeBoundingSphere();
  }
  /** where a card sits as it slides out of the top edge (envelope-local) */
  cardSlot(out: number): { pos: THREE.Vector3; lift: number } {
    const u = clamp01(out);
    return { pos: new THREE.Vector3(0, 0.0016 + u * 0.002, -u * (LETTER.env.h * 0.9)), lift: Math.sin(u * Math.PI) * 0.01 };
  }
}

// ---------------------------------------------------------------- motion
export interface Rest {
  pos: THREE.Vector3Like;
  yaw?: number;
}
export interface FlightOpts {
  dur?: number;
  skid?: number;
  spin?: number;
  arc?: number;
  /** a drop into something with walls (the letter tray): the path's last stretch comes straight down from this high (m)
   *  over the landing point (a cubic; 0 = the quadratic that comes in at a slant) */
  drop?: number;
  /** the last `level` of the flight (0..1) is a square drop: by then it has turned to its rest yaw with no tilt or flip
   *  (0 = it tilts and turns all the way down) */
  level?: number;
  /** the yaw it settles out of on the skid (rad, default 0.12) */
  settle?: number;
  /** the size of its tilts in the air (x the default's; the tumble is `spin`) */
  tilt?: number;
}
export function flightEnd(tShoot: number, o: FlightOpts = {}) {
  return tShoot + (o.dur ?? 0.42) + 0.28;
}
export function flight(t: number, tShoot: number, mouth: { pos: THREE.Vector3; dir: THREE.Vector3 }, rest: Rest, o: FlightOpts = {}) {
  const dur = o.dur ?? 0.42;
  const skidLen = o.skid ?? 0.05;
  const spin = o.spin ?? 1;
  const arc = o.arc ?? 0.12;
  const drop = o.drop ?? 0;
  const level = Math.min(0.9, o.level ?? 0);
  const settle = o.settle ?? 0.12;
  const tilt = o.tilt ?? 1;
  const restP = new THREE.Vector3(rest.pos.x, rest.pos.y, rest.pos.z);
  const restYaw = rest.yaw ?? 0;
  const out = { pos: restP.clone(), yaw: restYaw, tiltX: 0, tiltZ: 0, flip: 0, show: 1, landed: 1, impact: 0 };
  if (t < tShoot - 0.02) {
    out.show = 0;
    out.landed = 0;
    out.pos.copy(mouth.pos);
    return out;
  }
  // skid direction: along the flight's ground track
  const track = new THREE.Vector3(restP.x - mouth.pos.x, 0, restP.z - mouth.pos.z).normalize();
  const land = restP.clone().addScaledVector(track, -skidLen);
  const a = t - tShoot;
  if (a < dur) {
    const u = clamp01(a / dur);
    // a quadratic bezier from the mouth (leaving along its direction) to the landing point
    const ctrl = mouth.pos.clone().addScaledVector(mouth.dir, 0.25).add(new THREE.Vector3(0, arc, 0));
    const p0 = mouth.pos;
    const e = u; // even speed: it's fired, not thrown
    const q =
      drop > 0
        ? p0
            .clone()
            .multiplyScalar((1 - e) ** 3)
            .addScaledVector(ctrl, 3 * (1 - e) ** 2 * e)
            .addScaledVector(land.clone().add(new THREE.Vector3(0, drop, 0)), 3 * (1 - e) * e * e)
            .addScaledVector(land, e ** 3)
        : p0.clone().multiplyScalar((1 - e) * (1 - e)).addScaledVector(ctrl, 2 * (1 - e) * e).addScaledVector(land, e * e);
    out.pos.copy(q);
    const travelYaw = Math.atan2(track.x, track.z) + Math.PI;
    // the turn, flip and tilts finish by 1 - level, so a letter dropping into the tray comes down square
    const uo = clamp01(u / (1 - level));
    out.yaw = lerp(travelYaw + 0.6, restYaw, smooth(uo));
    out.flip = spin * (1 - smooth(uo)) * 2;
    out.tiltX = Math.sin(uo * Math.PI) * 0.35 * tilt;
    out.tiltZ = Math.sin(uo * Math.PI * 2) * 0.25 * tilt;
    out.landed = 0;
    // emerging: it starts small inside the mouth (no pop)
    out.show = clamp01((a + 0.02) / 0.05);
    return out;
  }
  // skid to rest, decelerating, with a little hop on contact
  const b = a - dur;
  const u = 1 - Math.exp(-b / 0.07);
  out.pos.copy(land).lerp(restP, Math.min(1, u * 1.02));
  out.pos.y += Math.max(0, Math.sin(Math.min(1, b / 0.09) * Math.PI)) * 0.006;
  out.yaw = restYaw + (1 - u) * settle;
  out.impact = Math.exp(-b / 0.08);
  return out;
}
export function slideOut(t: number, tOpen: number, o: { dur?: number } = {}) {
  const d = o.dur ?? 0.5;
  const u = smooth(seg(t, tOpen, tOpen + d));
  return { out: u, show: t >= tOpen - 0.01 ? 1 : 0 };
}

// ---------------------------------------------------------------- tally
const labelOf = (s: string) => s.replace(/[:\s]*[\d+]*\s*$/, '');
/** the tally plate leans back this far on its wedge (radians), toward a reader looking down at it */
const TALLY_TILT = 0.45;

/**
 * the number wheel's band: ten digits round the circumference (canvas x = round the wheel), each turned
 * so it stands upright where it shows at the top of the wheel (see Tally.set for the angle)
 */
function digitStrip(): THREE.CanvasTexture {
  const W = 1280;
  const H = 160;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#17110B';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#EFE6D2';
  c.font = font('display', 800, 104);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) {
    c.save();
    c.translate((i + 0.5) * (W / 10), H / 2);
    c.rotate(Math.PI / 2);
    c.fillText(String(i), 0, 6);
    c.restore();
  }
  return texture(cv, true);
}

export class Tally {
  readonly group = new THREE.Group();
  /** the plate, tilted toward the reader on its brass wedge (like a desk nameplate) */
  private plate = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private gWheel: THREE.Mesh;
  private plusMat: THREE.MeshStandardMaterial;
  private plus!: THREE.Mesh;
  private plateMat: THREE.MeshStandardMaterial;
  constructor(readonly cin: Cinema) {
    const W = 0.16;
    const H = 0.05;
    const T = 0.008;
    const brass = brassMat(cin, { env: 0.3 });
    this.plateMat = brass;
    const lab = SHARED.tally('', 0);
    // the engraved plate face, with windows cut through it where the number wheels show
    const tw = 1600;
    const th = 500;
    const [pc, p] = canvas(tw, th);
    const [ac, a] = canvas(tw, th);
    p.fillStyle = '#C9A45C';
    p.fillRect(0, 0, tw, th);
    for (let y = 0; y < th; y += 2) {
      p.fillStyle = `rgba(90,60,20,${0.04 + hash(y) * 0.05})`;
      p.fillRect(0, y, tw, 1);
    }
    p.strokeStyle = '#3A2810';
    p.lineWidth = 8;
    p.strokeRect(22, 22, tw - 44, th - 44);
    inkText(p, labelOf(lab.received), 70, 200, { font: font('display', 800, 108), color: '#140C04', track: 6, uneven: 0.3, maxW: 1060 });
    inkText(p, labelOf(lab.granted), 70, 400, { font: font('display', 800, 108), color: '#140C04', track: 6, uneven: 0.3 });
    const win: [number, number, number, number][] = [
      [1190, 100, 300, 120],
      [1190, 300, 100, 120],
    ];
    a.fillStyle = '#fff';
    a.fillRect(0, 0, tw, th);
    a.fillStyle = '#000';
    p.strokeStyle = '#2A1A08';
    p.lineWidth = 10;
    for (const [x, y, w, h] of win) {
      a.fillRect(x, y, w, h);
      p.strokeRect(x - 6, y - 6, w + 12, h + 12);
    }
    const face = officeMat(cin, { map: texture(pc, true), alphaMap: texture(ac, false), alphaTest: 0.5, metalness: 0.55, roughness: 0.48, env: 0.25 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(W, T, H), [brass, brass, face, brass, brass, brass]);
    box.position.y = -T / 2;
    box.castShadow = box.receiveShadow = true;
    this.plate.add(box);
    // number wheels under the windows (axis along x), the visible digit on top, just under the face
    const strip = digitStrip();
    const wheelMat = officeMat(cin, { map: strip, roughness: 0.5, env: 0.1, emissive: new THREE.Color(0xffffff), emissiveMap: strip, emissiveIntensity: 0.08 });
    const R = 0.014;
    const wGeo = new THREE.CylinderGeometry(R, R, 0.0088, 48, 1, false);
    wGeo.rotateZ(Math.PI / 2);
    const mk = (x: number, z: number) => {
      const m = new THREE.Mesh(wGeo, wheelMat);
      m.position.set(x, -0.0006 - R, z);
      this.plate.add(m);
      return m;
    };
    const wx = (px: number) => (px / tw - 0.5) * W;
    const wz = (py: number) => (py / th - 0.5) * H;
    for (let i = 0; i < 3; i++) this.wheels.push(mk(wx(1190 + 50 + i * 100), wz(160)));
    this.gWheel = mk(wx(1240), wz(360));
    this.plusMat = officeMat(cin, { color: 0x2a1a08, emissive: new THREE.Color(HC.stamp), emissiveIntensity: 0, roughness: 0.4 });
    const plusTex = canvas(64, 64);
    plusTex[1].fillStyle = '#fff';
    plusTex[1].fillRect(26, 6, 12, 52);
    plusTex[1].fillRect(6, 26, 52, 12);
    this.plusMat.alphaMap = texture(plusTex[0], false);
    this.plusMat.alphaTest = 0.5;
    const plus = new THREE.Mesh(new THREE.PlaneGeometry(0.009, 0.009), this.plusMat);
    this.plus = plus;
    plus.rotation.x = -Math.PI / 2;
    plus.position.set(wx(1545), 0.0003, wz(160));
    this.plate.add(plus);
    // the brass wedge it leans on: the plate's front edge on the desk, its back raised, so the face looks up at the reader
    this.plate.rotation.x = TALLY_TILT;
    this.plate.position.set(0, Math.sin(TALLY_TILT) * (H / 2) + 0.004, 0);
    // a triangular prism under the plate: flat on the desk, its back rising to meet the plate's raised back edge
    const d = (Math.cos(TALLY_TILT) * H) / 2;
    const hb = Math.sin(TALLY_TILT) * H + 0.004;
    const tri = new THREE.Shape();
    tri.moveTo(d, 0);
    tri.lineTo(-d, 0);
    tri.lineTo(-d, hb - 0.002);
    tri.lineTo(d, 0.002);
    tri.closePath();
    const wGeo2 = new THREE.ExtrudeGeometry(tri, { depth: W * 0.94, bevelEnabled: false });
    // the shape lives in x/y: x is our z (toward the reader), y is up; extrude along x after rotating
    wGeo2.rotateY(-Math.PI / 2);
    wGeo2.translate((W * 0.94) / 2, 0, 0);
    const wedge = new THREE.Mesh(wGeo2, brass);
    wedge.castShadow = wedge.receiveShadow = true;
    this.group.add(wedge, this.plate);
  }
  set(p: { pos?: THREE.Vector3Like; yaw?: number; tiltX?: number; received?: number; plus?: number; granted?: number; show?: number; glow?: number }) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    if (!this.group.visible) return;
    const pos = p.pos ?? { x: 0, y: 0, z: 0 };
    this.group.position.set(pos.x, pos.y, pos.z);
    this.group.rotation.set(p.tiltX ?? 0, p.yaw ?? 0, 0, 'YXZ');
    this.group.scale.setScalar(0.5 + 0.5 * smooth(show));
    const v = Math.max(0, p.received ?? 0);
    // odometer: each wheel shows its digit; a wheel rolls only while every lower wheel passes 9 → 0
    const digitAngle = (val: number, place: number) => {
      const unit = Math.pow(10, place);
      const d = Math.floor(val / unit) % 10;
      const lower = (val % unit) / unit; // 0..1 progress of the lower wheels
      const roll = place === 0 ? val - Math.floor(val) : lower > (unit - 1) / unit ? (lower - (unit - 1) / unit) * unit : 0;
      return d + roll;
    };
    // digit a sits at the top of its wheel when the wheel turns 2π(a + 0.5)/10 − π/2 about its axle
    const turn = (a: number) => (2 * Math.PI * (a + 0.5)) / 10 - Math.PI / 2;
    for (let i = 0; i < 3; i++) this.wheels[i].rotation.x = turn(digitAngle(v, 2 - i));
    this.gWheel.rotation.x = turn(p.granted ?? 0);
    this.plusMat.emissiveIntensity = (p.plus ?? 0) * 3;
    this.plus.visible = (p.plus ?? 0) > 0.01;
    this.plateMat.emissiveIntensity = 0;
  }
}
/** a rolled tally value from steps [[time, value], ...]: each change turns the wheels over in 0.35 s */
export function tallyRoll(t: number, steps: [number, number][], dur = 0.35): number {
  let v = 0;
  for (const [ts, val] of steps) {
    if (t < ts) break;
    const u = easeOutExpo(clamp01((t - ts) / dur));
    v = v + (val - v) * u;
  }
  return v;
}

// ---------------------------------------------------------------- the pile (instanced)
export interface PileOpts {
  count: number;
  kind?: 'envelope' | 'card';
  copes?: string[];
  seed?: number;
  /** envelopes with the hope set big, to read from afar (the final's procession) */
  big?: boolean;
  /** each letter takes its own light (`tint`) */
  tint?: boolean;
  /** an ink print can be laid onto the letters themselves (`inkDecal`): a giant stamp's impression that breaks at each
   *  letter's edge and prints nothing on the leather between (No. 07's patter NO, round 3) */
  decal?: boolean;
}
/** an InkPrint's impression laid on a pile (see LetterPile.inkDecal) */
export interface PileDecal {
  crisp: THREE.Texture;
  soft: THREE.Texture;
  color: THREE.Color;
  deep: THREE.Color;
  /** the print's plane: its world matrix, and its width and height (m) */
  matrixWorld: THREE.Matrix4;
  size: [number, number];
  amount: number;
  spread: number;
}
export interface LetterPose {
  pos: THREE.Vector3Like;
  yaw?: number;
  tiltX?: number;
  tiltZ?: number;
  flip?: number;
  scale?: number;
  show?: number;
  /** the orientation, overriding yaw / tiltX / tiltZ / flip (pour's roll, aligned with the bore) */
  quat?: THREE.Quaternion;
  /** 0 = flat; 1 = rolled into one full turn about its long axis (radius h / 2pi), the printed face outward */
  curl?: number;
  /** the share of its long side out of the bore (0..1; pour's roll: the rest is still inside the tube) */
  out?: number;
}

/**
 * The letters' roll, in the vertex shader (sweep 7: the pour's full-size letters came straight out of the 56 mm bore,
 * through the spout and the hovering stamp). The plane lies in local xz (x the long side, z the short); aCurl wraps z
 * round a cylinder about the long axis, curvature 2pi·c / h (one turn at c = 1: radius 25 mm for an envelope, inside
 * the bore's 28), centred on the letter's pose so the roll slides out along the bore's axis.
 */
const CURL_VERT = /* glsl */ `
  attribute float aCurl;
  uniform float uLetterH;
  vec3 hcCurlPos(vec3 p) {
    float a = 3.14159265 * aCurl;
    if (a < 1e-4) return p;
    float k = 2.0 * a / uLetterH;
    float th = p.z * k;
    return vec3(p.x, p.y - (1.0 - cos(th)) / k + (1.0 - sin(a) / a) / k, sin(th) / k);
  }
  vec3 hcCurlNrm(vec3 p, vec3 n) {
    float a = 3.14159265 * aCurl;
    if (a < 1e-4) return n;
    float th = p.z * 2.0 * a / uLetterH;
    return vec3(0.0, cos(th), sin(th)) * sign(n.y + 1e-6);
  }
`;
function curlable(sh: THREE.WebGLProgramParametersWithUniforms, h: number) {
  sh.uniforms.uLetterH = { value: h };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\n${CURL_VERT}`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = hcCurlPos(transformed);');
  if (sh.vertexShader.includes('#include <beginnormal_vertex>'))
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = hcCurlNrm(position, objectNormal);');
}

export class LetterPile {
  readonly mesh: THREE.InstancedMesh;
  readonly count: number;
  private curl: THREE.InstancedBufferAttribute;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  constructor(readonly cin: Cinema, o: PileOpts) {
    this.count = o.count;
    const kind = o.kind ?? 'envelope';
    const copes = (o.copes && o.copes.length ? o.copes : ['']).slice(0, 16);
    const N = 4; // 4×4 atlas
    const cw = 470;
    const ch = 320;
    const [ac, a] = canvas(cw * N, ch * N);
    for (let k = 0; k < N * N; k++) {
      const cx = (k % N) * cw;
      const cy = Math.floor(k / N) * ch;
      const cope = copes[k % copes.length];
      a.save();
      a.translate(cx, cy);
      a.beginPath();
      a.rect(0, 0, cw, ch);
      a.clip();
      laidPaper(a, cw, ch, { seed: k + 1, base: kind === 'envelope' ? '#E9DCC0' : '#EFE6D2', laid: false });
      if (kind === 'card') {
        ruleBorder(a, cw, ch, 14, HC.ink, 0.55);
        inkText(a, HC_WORDS.kicker(k + 5), cw / 2, 62, { font: font('display', 700, 24), color: HC.ink, align: 'center', track: 4, uneven: 0.4, seed: k });
        inkText(a, cope.toUpperCase(), cw / 2, ch * 0.62, { font: font('display', 900, 64), color: HC.ink, align: 'center', maxW: cw - 70, seed: k + 3 });
      } else {
        if (o.big) inkText(a, SHARED.address.to, 28, 56, { font: font('serifItalic', 600, 24), color: '#1E1A26', maxW: cw - 120, uneven: 0.3, seed: k });
        else inkText(a, SHARED.address.to, cw / 2, ch * 0.5, { font: font('serifItalic', 600, 26), color: '#1E1A26', align: 'center', maxW: cw - 60, uneven: 0.3, seed: k });
        if (o.big && cope) {
          // the hope fills the envelope's face under its address line
          const r = fitText(a, cope, { x: 26, y: 88, w: cw - 52, h: ch - 108 }, { id: `hopes/letterpile/${k}`, family: 'Big Shoulders Display', weight: 900, maxSize: 92, minSize: 34, upper: true, lineHeight: 1.02, padding: 0 });
          for (const l of r.lines) inkText(a, l.text, l.x, l.y, { font: r.font, color: '#7E1A10', uneven: 0.5, seed: k + 2 });
        } else if (cope) inkText(a, cope.toUpperCase(), cw / 2, ch * 0.78, { font: font('display', 900, 40), color: '#7E1A10', align: 'center', maxW: cw - 60, uneven: 0.5, seed: k + 2 });
        a.fillStyle = '#8E2A22';
        a.fillRect(cw - 70, 18, 46, 56);
      }
      a.restore();
    }
    const map = texture(ac, true);
    const W = kind === 'envelope' ? LETTER.env.w : LETTER.card.w;
    const H = kind === 'envelope' ? LETTER.env.h : LETTER.card.h;
    // (16 rows across the short side, so the roll is round)
    const geo = new THREE.PlaneGeometry(W, H, 1, 16);
    geo.rotateX(-Math.PI / 2);
    this.curl = new THREE.InstancedBufferAttribute(new Float32Array(o.count), 1);
    this.curl.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCurl', this.curl);
    const cell = new Float32Array(o.count * 2);
    for (let i = 0; i < o.count; i++) {
      const k = i % (N * N) % Math.max(1, copes.length === 1 ? N * N : copes.length);
      cell[i * 2] = (k % N) / N;
      cell[i * 2 + 1] = 1 - (Math.floor(k / N) + 1) / N;
    }
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
    const mat = officeMat(cin, { map, color: paperTone(), roughness: 0.85, side: THREE.DoubleSide, env: 0.05 });
    const dec = o.decal
      ? {
          uDecInv: { value: new THREE.Matrix4() },
          uDecSize: { value: new THREE.Vector2(1, 1) },
          uDecAmt: { value: 0 },
          uDecSpread: { value: 0 },
          uDecCrisp: { value: null as THREE.Texture | null },
          uDecSoft: { value: null as THREE.Texture | null },
          uDecColor: { value: new THREE.Color() },
          uDecDeep: { value: new THREE.Color() },
        }
      : null;
    this.dec = dec;
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vMapUv * 0.25 + aCell;\n#endif');
      curlable(sh, H);
      if (dec) {
        Object.assign(sh.uniforms, dec);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vDecW;')
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
            {
              vec4 dw = vec4(transformed, 1.0);
              #ifdef USE_INSTANCING
              dw = instanceMatrix * dw;
              #endif
              vDecW = (modelMatrix * dw).xyz;
            }`,
          );
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vDecW; uniform mat4 uDecInv; uniform vec2 uDecSize; uniform float uDecAmt, uDecSpread; uniform sampler2D uDecCrisp, uDecSoft; uniform vec3 uDecColor, uDecDeep;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            if (uDecAmt > 0.0) {
              // the print's plane, straight down onto each letter (a letter lower in the heap takes it a little off
              // where it shows past the one above: the stamp's face met both)
              vec3 l = (uDecInv * vec4(vDecW, 1.0)).xyz;
              vec2 duv = l.xy / uDecSize + 0.5;
              if (duv.x > 0.0 && duv.x < 1.0 && duv.y > 0.0 && duv.y < 1.0) {
                float cr = texture2D(uDecCrisp, duv).r;
                float so = texture2D(uDecSoft, duv).r;
                float bleed = smoothstep(0.05, 0.6, so) * uDecSpread * 0.45;
                float a = clamp(max(cr * uDecAmt, bleed * uDecAmt) * 1.15, 0.0, 1.0);
                vec3 ink = mix(uDecColor, uDecDeep, 0.1 + 0.3 * uDecSpread);
                diffuseColor.rgb = mix(diffuseColor.rgb, ink, a);
              }
            }`,
          );
      }
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, o.count);
    // the shadows roll with the letters
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    depth.onBeforeCompile = (sh) => curlable(sh, H);
    const dist = new THREE.MeshDistanceMaterial({ side: THREE.DoubleSide });
    dist.onBeforeCompile = (sh) => curlable(sh, H);
    this.mesh.customDepthMaterial = depth;
    this.mesh.customDistanceMaterial = dist;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < o.count; i++) this.mesh.setMatrixAt(i, hidden);
    if (o.tint) this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.count * 3).fill(1), 3);
  }
  private dec: Record<string, { value: unknown }> | null = null;
  /** lay an ink print on the letters (needs `decal`); amount 0 takes it off */
  inkDecal(d: PileDecal) {
    const u = this.dec as unknown as Record<string, { value: any }> | null;
    if (!u) return;
    u.uDecInv.value.copy(d.matrixWorld).invert();
    u.uDecSize.value.set(d.size[0], d.size[1]);
    u.uDecAmt.value = clamp01(d.amount);
    u.uDecSpread.value = clamp01(d.spread);
    u.uDecCrisp.value = d.crisp;
    u.uDecSoft.value = d.soft;
    u.uDecColor.value.copy(d.color);
    u.uDecDeep.value.copy(d.deep);
  }
  /** letter i's light, multiplied over its paper (needs `tint`) */
  tint(i: number, r: number, g: number, b: number) {
    this.mesh.instanceColor?.setXYZ(i, r, g, b);
  }
  pose(i: number, p: LetterPose) {
    if (i < 0 || i >= this.count) return;
    const show = p.show ?? 1;
    const sc = show > 0.001 ? (p.scale ?? 1) * (0.5 + 0.5 * clamp01(show)) : 0;
    if (p.quat) this.q.copy(p.quat);
    else {
      this.e.set(p.tiltX ?? 0, p.yaw ?? 0, (p.tiltZ ?? 0) + (p.flip ?? 0) * Math.PI, 'YXZ');
      this.q.setFromEuler(this.e);
    }
    this.p.set(p.pos.x, p.pos.y, p.pos.z);
    this.s.setScalar(Math.max(sc, 1e-5));
    // (only the part out of the bore is drawn: the inside of the tube is hidden from every camera)
    if (p.out !== undefined) this.s.x *= Math.max(clamp01(p.out), 1e-3);
    this.m.compose(this.p, this.q, this.s);
    this.mesh.setMatrixAt(i, this.m);
    this.curl.setX(i, clamp01(p.curl ?? 0));
  }
  commit() {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.curl.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** a messy heap around `centre` (letter i; higher i sits higher) */
export function heapSlot(i: number, centre: THREE.Vector3Like, o: { radius?: number; thick?: number } = {}): LetterPose {
  const r = (o.radius ?? 0.12) * Math.sqrt(hash(i * 3.7 + 1));
  const a = hash(i * 9.1 + 2) * Math.PI * 2;
  return {
    pos: { x: centre.x + Math.cos(a) * r, y: centre.y + 0.001 + i * (o.thick ?? 0.0011), z: centre.z + Math.sin(a) * r },
    yaw: (hash(i * 5.3) - 0.5) * 2.4,
    tiltX: (hash(i * 2.1) - 0.5) * 0.12,
    tiltZ: (hash(i * 4.4) - 0.5) * 0.12,
  };
}

/**
 * letter i of a stream from the tube: fired at t0 + i / rate, flies along an arc, lands in
 * `area` (centre, radius) on top of the ones before it. Before its shot it's hidden.
 */
export function pour(t: number, i: number, t0: number, rate: number, mouth: { pos: THREE.Vector3; dir: THREE.Vector3 }, area: { centre: THREE.Vector3Like; radius: number }, o: { dur?: number; thick?: number; roll?: PourRoll; turn?: number; settle?: (slot: LetterPose) => void } = {}): LetterPose {
  const ts = t0 + i / rate + (hash(i * 1.7) - 0.5) * (0.6 / rate);
  const slot = heapSlot(i, area.centre, { radius: area.radius, thick: o.thick ?? 0.0012 });
  // (`turn`: its landing spot turned round the heap's centre, rad: the patter's flood steers its letters clear of the stamp)
  if (o.turn) {
    const dx = slot.pos.x - area.centre.x, dz = slot.pos.z - area.centre.z;
    const c = Math.cos(o.turn), sn = Math.sin(o.turn);
    slot.pos = { x: area.centre.x + dx * c - dz * sn, y: slot.pos.y, z: area.centre.z + dx * sn + dz * c };
    slot.yaw = (slot.yaw ?? 0) - o.turn;
  }
  // (`settle`: the caller rests the landing spot on what's under it, e.g. a deed on the blotter)
  o.settle?.(slot);
  if (o.roll) return pourRolled(t, i, ts, mouth, slot, o.roll, o.dur ?? 0.38);
  if (t < ts) return { ...slot, show: 0 };
  const dur = (o.dur ?? 0.38) * (0.85 + hash(i * 6.1) * 0.3);
  const u = clamp01((t - ts) / dur);
  const to = new THREE.Vector3(slot.pos.x, slot.pos.y, slot.pos.z);
  const ctrl = mouth.pos.clone().addScaledVector(mouth.dir, 0.22 + hash(i) * 0.12).add(new THREE.Vector3(0, 0.1 + hash(i * 2.3) * 0.12, 0));
  const q = mouth.pos.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(ctrl, 2 * (1 - u) * u).addScaledVector(to, u * u);
  const fl = 1 - smooth(u);
  return {
    pos: q,
    yaw: (slot.yaw ?? 0) + fl * (hash(i * 8.8) - 0.5) * 6,
    tiltX: (slot.tiltX ?? 0) + fl * Math.sin(u * 9 + i) * 0.6,
    tiltZ: (slot.tiltZ ?? 0) + fl * Math.cos(u * 7 + i) * 0.6,
    flip: fl * 2 * (hash(i * 3.3) > 0.5 ? 1 : -1),
    show: clamp01((t - ts) / 0.04),
  };
}

/** how a poured letter leaves the tube: rolled, its long side `len` (m) along the bore, sliding out in `slide` s (ending
 *  at its shot time), then unrolling over the first `unroll` of its flight while it turns to its flight attitude */
export interface PourRoll {
  len: number;
  slide?: number;
  unroll?: number;
  /** how high the arc's control point rises over the mouth (m, [min, spread]: min + spread·hash) */
  lift?: [number, number];
  /** how far out along the bore the arc's control point sits, past the letter's tail (m, [min, spread]) */
  reach?: [number, number];
}
const _qa = new THREE.Quaternion();
const _qf = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
function pourRolled(t: number, i: number, ts: number, mouth: { pos: THREE.Vector3; dir: THREE.Vector3 }, slot: LetterPose, r: PourRoll, dur0: number): LetterPose {
  const slide = r.slide ?? 0.1;
  const d = mouth.dir.clone().normalize();
  if (t < ts - slide) return { ...slot, show: 0 };
  // the roll's attitude in the bore: its long side (local x) along the bore, its face's normal (local y) as near
  // world up as the bore allows, turned a little per letter
  _x.copy(d);
  _y.set(0, 1, 0).addScaledVector(_x, -_x.y);
  if (_y.lengthSq() < 1e-6) _y.set(1, 0, 0);
  _y.normalize().applyAxisAngle(_x, (hash(i * 4.9) - 0.5) * 2.4);
  _z.crossVectors(_x, _y);
  _qa.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  if (t < ts) {
    // sliding out of the bore, rolled: the part out of the mouth, from the mouth to its nose
    const u = (t - ts + slide) / slide;
    const pos = mouth.pos.clone().addScaledVector(d, r.len * u * 0.5);
    return { pos, quat: _qa.clone(), curl: 1, out: u, show: 1 };
  }
  // in flight: from the mouth (its tail just clear) along the arc to its slot, unrolling and turning as it goes
  const dur = dur0 * (0.85 + hash(i * 6.1) * 0.3);
  const u = clamp01((t - ts) / dur);
  const from = mouth.pos.clone().addScaledVector(d, r.len * 0.5);
  const to = new THREE.Vector3(slot.pos.x, slot.pos.y, slot.pos.z);
  const lift = r.lift ?? [0.1, 0.12];
  const reach = r.reach ?? [0.22, 0.12];
  const ctrl = mouth.pos.clone().addScaledVector(d, reach[0] + hash(i) * reach[1] + r.len * 0.5).add(new THREE.Vector3(0, lift[0] + hash(i * 2.3) * lift[1], 0));
  const q = from.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(ctrl, 2 * (1 - u) * u).addScaledVector(to, u * u);
  const fl = 1 - smooth(u);
  _e.set((slot.tiltX ?? 0) + fl * Math.sin(u * 9 + i) * 0.6, (slot.yaw ?? 0) + fl * (hash(i * 8.8) - 0.5) * 6, (slot.tiltZ ?? 0) + fl * Math.cos(u * 7 + i) * 0.6 + fl * 2 * (hash(i * 3.3) > 0.5 ? 1 : -1) * Math.PI, 'YXZ');
  _qf.setFromEuler(_e);
  const turn = smooth(seg(u, 0.04, 0.6));
  const unroll = r.unroll ?? 0.45;
  return { pos: q, quat: _qa.clone().slerp(_qf, turn), curl: 1 - smooth(seg(u, 0, unroll)), show: 1 };
}

/** a slow rising swirl round `centre` (the final chorus): letter i at time t */
export function swirl(t: number, i: number, centre: THREE.Vector3Like, o: { radius?: number; height?: number; speed?: number; rise?: number } = {}): LetterPose {
  const R = (o.radius ?? 0.45) * (0.5 + 0.5 * hash(i * 2.9));
  const H = o.height ?? 0.8;
  const sp = (o.speed ?? 0.35) * (0.7 + 0.6 * hash(i * 4.1));
  const a = hash(i * 7.3) * Math.PI * 2 + t * sp;
  const y = ((hash(i * 5.7) * H + t * (o.rise ?? 0.05)) % H) + 0.05;
  return {
    pos: { x: centre.x + Math.cos(a) * R, y: centre.y + y, z: centre.z + Math.sin(a) * R },
    yaw: -a + Math.PI / 2,
    tiltX: 0.9 + Math.sin(t * 1.3 + i) * 0.4,
    tiltZ: Math.sin(t * 0.9 + i * 1.7) * 0.5,
  };
}

void hash2;
void noiseAt;
