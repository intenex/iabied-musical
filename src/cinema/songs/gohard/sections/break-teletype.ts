import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * THE TELETYPE (break, builder A): a 1960s teleprinter on a desk under one
 * anglepoise lamp, typing an agent's real message by itself. Typebars with
 * real slugs swing up through a two-colour ribbon (black over red), the
 * carriage steps left a letter at a time and slams back on each return (a
 * brass bell shivers), the platen feeds the paper up a line. The paper is a
 * continuous roll with a printed form at the top of the message; its ink is a
 * canvas redrawn each frame from the strike times (each letter a little
 * crooked, unevenly inked, pressed into the paper's tooth). Red pencil notes
 * appear in the gaps between the thoughts.
 *
 * Units: centimetres. The strike point (where a slug meets the paper) is
 * STRIKE; the desk is y = 0; the camera side is +z.
 *
 * Pure functions of time: everything is computed from the typing schedule
 * (TypeEvent[]) built once from the aligned words.
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** the typed letters' size and the pencil's (cm on the paper) */
export const TYPE_CM = 0.62;
export const PENCIL_CM = 0.56;

/** the desk lamp's power (candela-ish at cm scale, inverse-square) */
export const LAMP_POWER = 2100;

export const TT = {
  /** where the slug meets the paper (world, cm) */
  strike: V3(0, 13, 2),
  /** character pitch, line spacing, left margin (cm, on the paper) */
  pitch: 0.5,
  line: 0.82,
  margin: 2.5,
  /** paper width, how much blank roll shows above the first typed line, and the first line's distance from the form's top */
  paperW: 21,
  above: 13,
  u0: 6.2,
  /** ink canvas: the paper window it covers (cm) and its resolution */
  inkX: [1.4, 19.6] as [number, number],
  inkU: [0.4, 16.4] as [number, number],
  pxPerCm: 150,
  /** platen */
  platenR: 1.6,
  platenL: 27,
};

export type Ink = 'black' | 'red';

/** one keystroke: a character struck at t, at paper column col, on paper line row */
export interface Stroke {
  t: number;
  ch: string;
  col: number;
  row: number;
  ink: Ink;
  /** strike strength 0.7..1.2 */
  hard: number;
}
/** a carriage return: starts at t, lands at t + dur; the paper feeds `lines` */
export interface Return {
  t: number;
  dur: number;
  lines: number;
}
/** a red-pencil note written into the paper between t0 and t1 */
export interface Note {
  t0: number;
  t1: number;
  /** text lines */
  lines: string[];
  /** paper position of the first line's baseline (cm) */
  x: number;
  u: number;
}
/** a red-pencil underline under a typed span */
export interface Underline {
  t0: number;
  t1: number;
  row: number;
  col0: number;
  col1: number;
  dy: number;
}
export interface Schedule {
  strokes: Stroke[];
  returns: Return[];
  notes: Note[];
  underlines: Underline[];
  /** the ribbon switches to red at this time (or Infinity) */
  redAt: number;
}

/** the carriage, box-filtered over `win` seconds (a camera that follows the paper smoothly) */
export function carriageSmooth(S: Schedule, t: number, win = 0.3, n = 16) {
  let a = 0;
  for (let i = 0; i < n; i++) a += carriageAt(S, t - (win * (i + 0.5)) / n);
  return a / n;
}

/** the paper feed (cm the roll has advanced) at time t */
export function feedAt(S: Schedule, t: number) {
  let f = 0;
  for (const r of S.returns) {
    if (t <= r.t) break;
    const k = clamp01((t - r.t - r.dur * 0.35) / (r.dur * 0.65));
    // a ratchet: the feed lands with a little overshoot
    const e = k >= 1 ? 1 : 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.06;
    f += r.lines * TT.line * e;
  }
  return f;
}

/** the carriage offset (cm, paper moves left as letters are typed; slams back on a return) */
export function carriageAt(S: Schedule, t: number) {
  // column of the next letter: the last stroke's column + 1, or the return's target
  let col = 0;
  let last: Stroke | undefined;
  for (const s of S.strokes) {
    if (s.t > t) break;
    last = s;
  }
  let lastRet: Return | undefined;
  for (const r of S.returns) if (r.t <= t) lastRet = r;
  if (last && (!lastRet || last.t > lastRet.t)) {
    // stepping: each escapement is a quick hop right after the strike
    const k = clamp01((t - last.t - 0.012) / 0.045);
    col = last.col + k;
  } else if (lastRet) {
    // the return: the carriage flies back to the margin and bangs against the stop
    let prevCol = 0;
    for (const s of S.strokes) if (s.t <= lastRet.t) prevCol = s.col + 1;
    const fly = lastRet.dur * 0.55;
    const k = clamp01((t - lastRet.t) / fly);
    const e = 1 - Math.pow(1 - k, 3);
    col = prevCol * (1 - e);
    if (k >= 1) col = -0.16 * Math.exp(-(t - lastRet.t - fly) * 16) * Math.cos((t - lastRet.t - fly) * 55);
  }
  return -(TT.margin + col * TT.pitch) + TT.paperW / 2;
}

// ---------------------------------------------------------------- ink canvas
export class InkSheet {
  readonly canvas: HTMLCanvasElement;
  readonly tex: THREE.CanvasTexture;
  private form: HTMLCanvasElement;
  private lastKey = '';
  constructor(readonly S: Schedule, form: { title: string; sub: string; from: string; to: string }) {
    const [x0, x1] = TT.inkX;
    const [u0, u1] = TT.inkU;
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round((x1 - x0) * TT.pxPerCm);
    this.canvas.height = Math.round((u1 - u0) * TT.pxPerCm);
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    // the pre-printed form at the top of the message (drawn once)
    this.form = document.createElement('canvas');
    this.form.width = this.canvas.width;
    this.form.height = this.canvas.height;
    const c = this.form.getContext('2d')!;
    const P = (x: number) => (x - x0) * TT.pxPerCm;
    const U = (u: number) => (u - u0) * TT.pxPerCm;
    // printed in the form's red (the machine's black and red ribbon types; the form was printed in a press)
    c.fillStyle = 'rgba(178, 38, 28, 1)';
    c.strokeStyle = 'rgba(178, 38, 28, 1)';
    c.lineWidth = 0.05 * TT.pxPerCm;
    c.strokeRect(P(TT.margin - 0.6), U(1.0), (TT.paperW - 2 * TT.margin + 1.2) * TT.pxPerCm, 3.7 * TT.pxPerCm);
    c.lineWidth = 0.018 * TT.pxPerCm;
    c.strokeRect(P(TT.margin - 0.45), U(1.15), (TT.paperW - 2 * TT.margin + 0.9) * TT.pxPerCm, 3.4 * TT.pxPerCm);
    c.textBaseline = 'alphabetic';
    c.font = `900 ${1.25 * TT.pxPerCm}px "Big Shoulders Display"`;
    c.fillText(form.title, P(TT.margin), U(2.5));
    c.font = `500 ${0.36 * TT.pxPerCm}px "Martian Mono"`;
    const tw = c.measureText(form.sub).width;
    c.fillText(form.sub, P(TT.paperW - TT.margin) - tw, U(2.45));
    c.fillRect(P(TT.margin), U(2.85), (TT.paperW - 2 * TT.margin) * TT.pxPerCm, 0.03 * TT.pxPerCm);
    c.font = `500 ${0.34 * TT.pxPerCm}px "Martian Mono"`;
    c.fillText(form.from, P(TT.margin), U(3.55));
    c.fillText(form.to, P(TT.margin), U(4.25));
    // a perforation line above the form (where the last message was torn off)
    c.fillStyle = 'rgba(60, 50, 40, 0.5)';
    for (let x = x0; x < x1; x += 0.35) c.fillRect(P(x), U(0.55), 0.18 * TT.pxPerCm, 0.04 * TT.pxPerCm);
  }

  /** redraw the ink for frame time t (call from prepare) */
  draw(t: number) {
    const S = this.S;
    // only redraw when something visible changed (strikes, notes in progress)
    let n = 0;
    for (const s of S.strokes) if (s.t <= t) n++;
    const noteK = S.notes.map((q) => clamp01((t - q.t0) / (q.t1 - q.t0)).toFixed(3)).join(',');
    const ulK = S.underlines.map((q) => clamp01((t - q.t0) / (q.t1 - q.t0)).toFixed(3)).join(',');
    const key = `${n}|${noteK}|${ulK}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const c = this.canvas.getContext('2d')!;
    const [x0] = TT.inkX;
    const [u0] = TT.inkU;
    const P = (x: number) => (x - x0) * TT.pxPerCm;
    const U = (u: number) => (u - u0) * TT.pxPerCm;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.form, 0, 0);
    const size = TYPE_CM * TT.pxPerCm;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    for (const s of S.strokes) {
      if (s.t > t || s.ch === ' ') continue;
      const seed = s.row * 97 + s.col * 13;
      const x = P(TT.margin + s.col * TT.pitch + (h1(seed) - 0.5) * 0.035);
      const y = U(TT.u0 + s.row * TT.line + (h1(seed + 1) - 0.5) * 0.05);
      // uneven ribbon: some letters lighter, a few doubled by a bounce of the slug
      const dens = Math.min(1, (0.72 + 0.28 * h1(seed + 2)) * s.hard);
      const col = s.ink === 'red' ? [168, 26, 18] : [22, 18, 24];
      c.save();
      c.translate(x, y);
      c.rotate((h1(seed + 3) - 0.5) * 0.02);
      c.font = `500 ${size}px "Martian Mono"`;
      c.shadowColor = `rgba(${col[0]},${col[1]},${col[2]},${0.5 * dens})`;
      c.shadowBlur = 0.03 * TT.pxPerCm;
      c.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${dens})`;
      c.fillText(s.ch, 0, 0);
      if (h1(seed + 4) > 0.86) {
        c.shadowBlur = 0;
        c.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.18 * dens})`;
        c.fillText(s.ch, 0.012 * TT.pxPerCm, -0.01 * TT.pxPerCm);
      }
      c.restore();
    }
    // red pencil: underlines, then the notes (a hand-written reveal, left to right)
    const pencil = (a: number) => `rgba(196, 40, 30, ${a})`;
    for (const q of S.underlines) {
      const k = clamp01((t - q.t0) / (q.t1 - q.t0));
      if (k <= 0) continue;
      const xa = P(TT.margin + q.col0 * TT.pitch - 0.1);
      const xb = P(TT.margin + q.col1 * TT.pitch + 0.1);
      const y = U(TT.u0 + q.row * TT.line + q.dy);
      c.save();
      c.strokeStyle = pencil(0.92);
      c.lineWidth = 0.055 * TT.pxPerCm;
      c.lineCap = 'round';
      c.beginPath();
      const N = 30;
      for (let i = 0; i <= N * k; i++) {
        const u = i / N;
        const xx = xa + (xb - xa) * u;
        const yy = y + Math.sin(u * 7 + q.row) * 0.025 * TT.pxPerCm + (u - 0.5) * 0.06 * TT.pxPerCm;
        if (i === 0) c.moveTo(xx, yy);
        else c.lineTo(xx, yy);
      }
      c.stroke();
      c.restore();
    }
    for (const q of S.notes) {
      const k = clamp01((t - q.t0) / (q.t1 - q.t0));
      if (k <= 0) continue;
      c.save();
      const fs = PENCIL_CM * TT.pxPerCm;
      c.font = `italic 600 ${fs}px "Fraunces"`;
      const widths = q.lines.map((l) => c.measureText(l).width);
      const total = widths.reduce((a, b) => a + b, 0);
      let left = k * total;
      q.lines.forEach((ln, i) => {
        const w = widths[i];
        const show = Math.min(w, Math.max(0, left));
        left -= w;
        if (show <= 0) return;
        const x = P(q.x);
        const y = U(q.u + i * 0.66);
        c.save();
        c.beginPath();
        c.rect(x - 4, y - fs * 1.2, show + 6, fs * 1.6);
        c.clip();
        c.fillStyle = pencil(0.94);
        c.fillText(ln, x, y);
        c.restore();
        // the pencil's tip as it writes
        if (show < w) {
          c.fillStyle = pencil(1);
          c.beginPath();
          c.arc(x + show, y - fs * 0.25, 0.06 * TT.pxPerCm, 0, Math.PI * 2);
          c.fill();
        }
      });
      // a little pencil arrow from the note up to the thought it explains
      const ax = P(q.x - 0.55);
      const ay0 = U(q.u - 0.05);
      const ay1 = U(q.u - 0.95);
      const ak = clamp01(k * 4);
      c.strokeStyle = pencil(0.85);
      c.lineWidth = 0.04 * TT.pxPerCm;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(ax, ay0);
      c.quadraticCurveTo(ax - 0.25 * TT.pxPerCm, (ay0 + ay1) / 2, ax, ay0 + (ay1 - ay0) * ak);
      c.stroke();
      if (ak >= 1) {
        c.beginPath();
        c.moveTo(ax - 0.14 * TT.pxPerCm, ay1 + 0.16 * TT.pxPerCm);
        c.lineTo(ax, ay1);
        c.lineTo(ax + 0.14 * TT.pxPerCm, ay1 + 0.14 * TT.pxPerCm);
        c.stroke();
      }
      c.restore();
    }
    this.tex.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the machine
function enamel(color: number, rough = 0.55) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  m.onBeforeCompile = (sh) => {
    // crinkle enamel: a fine bumpy finish
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEO;\n' + NOISE).replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + 0.25*(vnoise(vEO*9.0) - 0.5), 0.05, 1.0);`,
    );
  };
  return m;
}

export class Teletype {
  readonly group = new THREE.Group();
  /** moves with the carriage: platen, paper, knobs, bell */
  readonly carriage = new THREE.Group();
  readonly paper: THREE.Mesh;
  readonly paperMat: THREE.MeshStandardMaterial;
  readonly lamp: THREE.SpotLight;
  readonly lampHead = new THREE.Group();
  readonly bulb: THREE.Mesh;
  private bars: { g: THREE.Group; hinge: THREE.Vector3; pivot: THREE.Vector3; strikeQ: THREE.Quaternion }[] = [];
  private keys: THREE.Mesh[] = [];
  private ribbon: THREE.Mesh;
  private ribbonMat: THREE.ShaderMaterial;
  private bell: THREE.Mesh;
  private chrome: THREE.MeshPhysicalMaterial;
  readonly paperU = { uFeed: { value: 0 }, uInk: { value: null as THREE.Texture | null }, uTime: { value: 0 } };

  constructor(readonly S: Schedule, ink: InkSheet, env: THREE.Texture) {
    const St = TT.strike;
    this.chrome = new THREE.MeshPhysicalMaterial({ color: 0xd8d4cc, metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 0.9 });
    const chrome = this.chrome;
    const black = enamel(0x0f0f11, 0.5);
    black.envMap = env;
    black.envMapIntensity = 0.25;
    const shadow = (m: THREE.Object3D) => {
      m.traverse((x) => {
        if ((x as THREE.Mesh).isMesh) {
          x.castShadow = true;
          x.receiveShadow = true;
        }
      });
      return m;
    };
    // ---- the desk: dark walnut, a felt pad under the machine
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(260, 160), new THREE.MeshStandardMaterial({ color: 0x4a2a14, roughness: 0.42, envMap: env, envMapIntensity: 0.12 }));
    desk.rotation.x = -Math.PI / 2;
    desk.receiveShadow = true;
    (desk.material as THREE.MeshStandardMaterial).onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDO = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDO;\n' + NOISE).replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { float g = vnoise(vec3(vDO.x*0.08, vDO.y*1.6, 0.0) + vnoise(vDO*0.05)*3.0); diffuseColor.rgb *= 0.65 + 0.6*g; }`,
      );
    };
    this.group.add(desk);
    const felt = new THREE.Mesh(new RoundedBoxGeometry(44, 0.4, 34, 2, 0.2), new THREE.MeshStandardMaterial({ color: 0x1d3330, roughness: 1, envMap: env, envMapIntensity: 0.05 }));
    felt.position.set(0, 0.2, -6);
    felt.receiveShadow = true;
    this.group.add(felt);
    // ---- body: base, sloped keyboard deck, top deck, the basket housing
    const base = new THREE.Mesh(new RoundedBoxGeometry(36, 8, 28, 4, 1.4), black);
    base.position.set(0, 4.4, -6);
    const hood = new THREE.Mesh(new RoundedBoxGeometry(34, 4.5, 15, 4, 1.4), black);
    hood.position.set(0, 9.6, -10);
    this.group.add(shadow(base), shadow(hood));
    const deck = new THREE.Mesh(new RoundedBoxGeometry(34, 1.4, 12, 3, 0.6), black);
    deck.position.set(0, 7.2, 9.5);
    deck.rotation.x = 0.18;
    this.group.add(shadow(deck));
    // chrome trim along the base
    const trim = new THREE.Mesh(new THREE.BoxGeometry(36.2, 0.25, 0.25), chrome);
    trim.position.set(0, 1.2, 8.1);
    this.group.add(shadow(trim));
    // ---- keyboard: four rows of round keys with chrome rims (they go down by themselves)
    const capGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.35, 24);
    const rimGeo = new THREE.TorusGeometry(0.74, 0.08, 8, 24);
    const stemGeo = new THREE.CylinderGeometry(0.1, 0.1, 2.2, 6);
    const capMat = new THREE.MeshPhysicalMaterial({ color: 0x15130f, roughness: 0.3, clearcoat: 1, envMap: env, envMapIntensity: 0.4 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.6, envMap: env, envMapIntensity: 0.1 });
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 11 - (r === 3 ? 1 : 0); k++) {
        const key = new THREE.Mesh(capGeo, capMat);
        const x = (k - 5) * 2.05 + r * 0.6;
        const z = 13.2 - r * 2.1;
        const y = 9.2 + r * 0.42;
        key.position.set(x, y, z);
        const rim = new THREE.Mesh(rimGeo, chrome);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.1;
        key.add(rim);
        const leg = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), legMat);
        leg.rotation.x = -Math.PI / 2;
        leg.position.y = 0.18;
        key.add(leg);
        const stem = new THREE.Mesh(stemGeo, chrome);
        stem.position.y = -1.2;
        key.add(stem);
        key.userData.home = key.position.clone();
        this.group.add(shadow(key));
        this.keys.push(key);
      }
    // space bar
    const space = new THREE.Mesh(new RoundedBoxGeometry(14, 0.5, 1.2, 2, 0.25), capMat);
    space.position.set(1, 9.0, 15.2);
    this.group.add(shadow(space));
    // ---- typebars: a fan of steel levers with slugs, hinged on an arc below the strike point
    const N = 27;
    const barMat = new THREE.MeshPhysicalMaterial({ color: 0xb8b4ac, metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 0.8 });
    const slugMat = new THREE.MeshPhysicalMaterial({ color: 0x8e8a82, metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 0.9 });
    const R = 6.2;
    const C = V3(0, 8.6, St.z + 1.0);
    for (let i = 0; i < N; i++) {
      const a = ((i / (N - 1)) * 2 - 1) * 1.25;
      const pivot = C.clone().add(V3(Math.sin(a) * R, 0, Math.cos(a) * R));
      const dir = St.clone().sub(pivot);
      const L = dir.length();
      dir.normalize();
      const g = new THREE.Group();
      g.position.copy(pivot);
      // bar along +z in its own frame, then oriented so +z points at the strike point
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, L - 0.4), barMat);
      bar.position.z = (L - 0.4) / 2;
      const slug = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.36), slugMat);
      slug.position.set(0, 0, L - 0.2);
      g.add(bar, slug);
      const strikeQ = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), dir);
      const hinge = V3(Math.cos(a), 0, -Math.sin(a));
      g.quaternion.copy(strikeQ);
      this.group.add(shadow(g));
      this.bars.push({ g, hinge, pivot, strikeQ });
    }
    // the segment (the arc the bars hang from)
    const seg = new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 8, 48, 2.6), chrome);
    seg.rotation.x = Math.PI / 2;
    seg.rotation.z = -Math.PI / 2 - 1.3;
    seg.position.copy(C);
    this.group.add(shadow(seg));
    // ---- the ribbon: a band in front of the paper, black over red, between two spools
    this.ribbonMat = new THREE.ShaderMaterial({
      uniforms: { uLift: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uLift;
        ${NOISE}
        void main(){
          vec3 black = vec3(0.012, 0.011, 0.014); vec3 red = vec3(0.32, 0.02, 0.015);
          vec3 c = vUv.y > 0.5 ? black : red;
          float weave = 0.85 + 0.15*vnoise(vec3(vUv.x*900.0, vUv.y*40.0, 0.0));
          gl_FragColor = vec4(c * weave, 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    this.ribbon = new THREE.Mesh(new THREE.PlaneGeometry(22, 1.1, 1, 1), this.ribbonMat);
    this.ribbon.position.set(0, St.y - 1.0, St.z + 0.35);
    this.group.add(this.ribbon);
    for (const sx of [-11.5, 11.5]) {
      const spool = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 1.2, 40), chrome);
      spool.position.set(sx, 11.8, -1.5);
      const wound = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.25, 40), new THREE.MeshStandardMaterial({ color: 0x0a0909, roughness: 0.8 }));
      wound.position.copy(spool.position);
      this.group.add(shadow(spool), shadow(wound));
    }
    // the ribbon guide (a chrome fork at the strike point)
    const guide = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.12), chrome);
    guide.position.set(0, St.y - 1.75, St.z + 0.45);
    guide.name = 'guide';
    this.group.add(shadow(guide));
    // ---- carriage: platen, knobs, rails, the paper bail, the bell
    this.group.add(this.carriage);
    const platen = new THREE.Mesh(new THREE.CylinderGeometry(TT.platenR, TT.platenR, TT.platenL, 48), new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.62, envMap: env, envMapIntensity: 0.15 }));
    platen.rotation.z = Math.PI / 2;
    platen.position.set(0, St.y, St.z - TT.platenR);
    this.carriage.add(shadow(platen));
    for (const sx of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.6, 40), black);
      knob.rotation.z = Math.PI / 2;
      knob.position.set(sx * (TT.platenL / 2 + 1.2), St.y, St.z - TT.platenR);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.8, 32), chrome);
      cap.rotation.z = Math.PI / 2;
      cap.position.copy(knob.position);
      this.carriage.add(shadow(knob), shadow(cap));
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(TT.platenL + 6, 1.2, 6), black);
    rail.position.set(0, St.y - 2.6, St.z - TT.platenR - 1.0);
    this.carriage.add(shadow(rail));
    // (no paper bail: a chrome bar across the typed lines would fight the reading)
    this.bell = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xc89b4a, metalness: 1, roughness: 0.2, envMap: env, envMapIntensity: 1 }));
    this.bell.position.set(-(TT.platenL / 2 + 3.2), St.y - 1.6, St.z - 3);
    this.carriage.add(shadow(this.bell));
    // ---- the paper: a strip from behind the platen, round its front, up and tilting back
    const segs = 220;
    const W = TT.paperW;
    const pts: { p: THREE.Vector3; n: THREE.Vector3; s: number }[] = [];
    const pr = TT.platenR + 0.03;
    const pc = V3(0, St.y, St.z - TT.platenR);
    // arc length s: 0 at the strike line, negative below (wrapping under the platen), positive up the sheet
    const sMin = -4;
    const sMax = TT.above + TT.u0 + 4;
    for (let i = 0; i <= segs; i++) {
      const s = sMin + ((sMax - sMin) * i) / segs;
      let p: THREE.Vector3;
      let n: THREE.Vector3;
      if (s < 0) {
        // round the platen's front-bottom
        const a = s / pr;
        p = pc.clone().add(V3(0, Math.sin(a) * pr, Math.cos(a) * pr));
        n = V3(0, Math.sin(a), Math.cos(a));
      } else if (s < 1.2) {
        p = St.clone().add(V3(0, s, 0.03));
        n = V3(0, 0, 1);
      } else {
        // bends back to lean ~22 degrees on the paper table, the top edge curling a little
        const k = s - 1.2;
        const bend = Math.min(k, 3.5) / 3.5;
        const ang = 0.38 * smooth(bend) + 0.25 * smooth((s - (sMax - 4)) / 4);
        // integrate a simple tilt
        let y = St.y + 1.2;
        let z = St.z + 0.03;
        const step = 0.05;
        for (let q = 0; q < k; q += step) {
          const bq = Math.min(q, 3.5) / 3.5;
          const aq = 0.38 * smooth(bq) + 0.25 * smooth((1.2 + q - (sMax - 4)) / 4);
          y += Math.cos(aq) * step;
          z -= Math.sin(aq) * step;
        }
        p = V3(0, y, z);
        n = V3(0, Math.sin(ang), Math.cos(ang));
      }
      pts.push({ p, n, s });
    }
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array((segs + 1) * 2 * 3);
    const nor = new Float32Array((segs + 1) * 2 * 3);
    const uv = new Float32Array((segs + 1) * 2 * 2);
    const aS = new Float32Array((segs + 1) * 2);
    const idx: number[] = [];
    pts.forEach((q, i) => {
      for (let e = 0; e < 2; e++) {
        const x = e === 0 ? 0 : W;
        const k = i * 2 + e;
        pos.set([x, q.p.y, q.p.z], k * 3);
        nor.set([q.n.x, q.n.y, q.n.z], k * 3);
        uv.set([x, q.s], k * 2);
        aS[k] = q.s;
      }
      if (i < segs) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.paperU.uInk.value = ink.tex;
    this.paperMat = new THREE.MeshStandardMaterial({ color: 0xefe4c8, roughness: 0.92, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.02 });
    const U = this.paperU;
    this.paperMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPU;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPU = uv;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vPU; uniform float uFeed, uTime; uniform sampler2D uInk;
          ${NOISE}
          // paper coordinate: x across (cm), u down the sheet from the form's top (cm)
          vec2 paperXU(){ return vec2(vPU.x, uFeed + ${TT.u0.toFixed(3)} - vPU.y); }
          vec4 inkAt(vec2 xu){
            vec2 t = vec2((xu.x - ${TT.inkX[0].toFixed(3)}) / ${(TT.inkX[1] - TT.inkX[0]).toFixed(3)}, 1.0 - (xu.y - ${TT.inkU[0].toFixed(3)}) / ${(TT.inkU[1] - TT.inkU[0]).toFixed(3)});
            if(t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0) return vec4(0.0);
            return texture2D(uInk, t);
          }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            vec2 xu = paperXU();
            vec3 q = vec3(xu, 0.0);
            float fw = length(fwidth(xu));
            float fib = vnoise(q*vec3(18.0, 60.0, 1.0)) * 0.5 + vnoise(q*vec3(70.0, 70.0, 1.0)) * 0.5;
            float blot = vnoise(q*vec3(1.2, 1.2, 1.0));
            diffuseColor.rgb *= 0.9 + 0.08*blot + 0.06*(fib - 0.5) * (1.0 - smoothstep(0.01, 0.04, fw));
            vec4 ink = inkAt(xu);
            // ribbon ink sits in the paper's tooth: the coverage breaks up at the fine scale
            float tooth = 0.72 + 0.28*smoothstep(0.25, 0.75, vnoise(q*vec3(160.0, 160.0, 1.0)));
            float a = ink.a * mix(1.0, tooth, 1.0 - smoothstep(0.004, 0.02, fw));
            diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb * 0.9, clamp(a, 0.0, 1.0));
          }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            // struck letters are pressed into the paper: a derivative bump from the ink (fades when it's sub-pixel)
            vec2 xu = paperXU();
            float fw = length(fwidth(xu));
            float amt = 1.0 - smoothstep(0.01, 0.05, fw);
            if(amt > 0.001){
              float h = -inkAt(xu).a * 0.006 * amt;
              vec3 vSigmaX = dFdx(-vViewPosition); vec3 vSigmaY = dFdy(-vViewPosition);
              vec3 R1 = cross(vSigmaY, normal); vec3 R2 = cross(normal, vSigmaX);
              float fDet = dot(vSigmaX, R1);
              vec3 vGrad = sign(fDet) * (dFdx(h) * R1 + dFdy(h) * R2);
              normal = normalize(abs(fDet) * normal - vGrad);
            }
          }`,
        );
    };
    this.paper = new THREE.Mesh(geo, this.paperMat);
    this.paper.position.x = -W / 2;
    this.paper.castShadow = true;
    this.paper.receiveShadow = true;
    this.paper.frustumCulled = false;
    this.carriage.add(this.paper);
    // ---- the anglepoise lamp (upper left), its shade aimed at the strike point
    const lampMat = enamel(0x0c0c0d, 0.35);
    lampMat.envMap = env;
    lampMat.envMapIntensity = 0.5;
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 1.6, 40), lampMat);
    lampBase.position.set(-34, 0.8, -14);
    this.group.add(shadow(lampBase));
    const j0 = V3(-34, 2, -14);
    const j1 = V3(-30, 30, -18);
    const head = V3(-17, 36, 4);
    const rod = (a: THREE.Vector3, b: THREE.Vector3) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, a.distanceTo(b), 10), lampMat);
      m.position.copy(a).lerp(b, 0.5);
      m.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize());
      this.group.add(shadow(m));
    };
    rod(j0, j1);
    rod(j0.clone().add(V3(1.2, 0, 0)), j1.clone().add(V3(1.2, 0, 0)));
    rod(j1, head);
    rod(j1.clone().add(V3(0, 1.4, 0)), head.clone().add(V3(0, 1.4, 0)));
    const spring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.12, 6, 16), chrome);
    spring.position.copy(j1);
    this.group.add(spring);
    // the shade: black outside, cream inside, the bulb glowing
    this.lampHead.position.copy(head);
    this.lampHead.lookAt(St);
    this.group.add(this.lampHead);
    // the cone's narrow end at the back (the socket), its wide mouth toward the paper (+z after lookAt)
    const shadeOut = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 7.5, 9, 40, 1, true), lampMat);
    shadeOut.rotation.x = -Math.PI / 2;
    shadeOut.position.z = 3.5;
    const shadeIn = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 7.4, 8.9, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xefe4c8, roughness: 0.8, side: THREE.BackSide, emissive: new THREE.Color(1, 0.8, 0.55), emissiveIntensity: 0.12 }));
    shadeIn.rotation.x = -Math.PI / 2;
    shadeIn.position.z = 3.5;
    const socket = new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 12), lampMat);
    socket.position.z = -1.2;
    this.lampHead.add(socket);
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.8, 3.2) }));
    this.bulb.position.z = 1.2;
    // the shade doesn't shadow its own lamp (the light sits inside it)
    shadeOut.castShadow = false;
    this.lampHead.add(shadeOut, shadeIn, this.bulb);
    this.lamp = new THREE.SpotLight(new THREE.Color(1.0, 0.88, 0.72), 0, 160, 0.78, 0.75, 2);
    this.lamp.position.copy(head);
    this.lamp.target.position.copy(St).add(V3(1, 2, 0));
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(2048, 2048);
    this.lamp.shadow.bias = -0.0002;
    this.lamp.shadow.normalBias = 0.02;
    this.lamp.shadow.camera.near = 5;
    this.lamp.shadow.camera.far = 120;
    this.group.add(this.lamp, this.lamp.target);
  }

  /** pose for time t; lampOn 0..1; k/n = sub-frame (soft shadows) */
  pose(t: number, lampOn: number, k = 0, n = 1) {
    const S = this.S;
    const St = TT.strike;
    // ---- carriage and feed
    this.carriage.position.x = carriageAt(S, t);
    this.paperU.uFeed.value = feedAt(S, t);
    this.paperU.uTime.value = t;
    // ---- typebars: the struck bar swings up through the ribbon to the paper and falls back
    const restAngle = -1.55;
    const swing = new Array(this.bars.length).fill(0);
    for (const s of S.strokes) {
      if (s.ch === ' ') continue;
      const dt = t - s.t;
      if (dt < -0.07 || dt > 0.16) continue;
      const i = Math.floor(h1(s.ch.charCodeAt(0) * 3.7 + (s.ch === s.ch.toUpperCase() ? 1 : 0)) * this.bars.length);
      // up in 60 ms (accelerating), contact at s.t, back in 120 ms
      const v = dt < 0 ? Math.pow(1 + dt / 0.07, 2.2) : Math.max(0, 1 - Math.pow(dt / 0.16, 0.8));
      swing[i] = Math.max(swing[i], v);
    }
    this.bars.forEach((b, i) => {
      const ang = restAngle * (1 - swing[i]);
      b.g.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(b.hinge, ang).multiply(b.strikeQ));
    });
    // ---- keys: the key for the current letter goes down by itself
    const keyDown = new Array(this.keys.length).fill(0);
    for (const s of S.strokes) {
      const dt = t - s.t;
      if (dt < -0.1 || dt > 0.14) continue;
      const i = Math.floor(h1(s.ch.charCodeAt(0) * 1.9 + 4) * this.keys.length);
      keyDown[i] = Math.max(keyDown[i], dt < 0 ? 1 + dt / 0.1 : 1 - dt / 0.14);
    }
    this.keys.forEach((kk, i) => {
      const home = kk.userData.home as THREE.Vector3;
      kk.position.set(home.x, home.y - 0.55 * smooth(keyDown[i]), home.z);
    });
    // ---- ribbon: lifts on each strike; switches to red for the last thought
    // (a quick flick, only around the impact, so the letter just struck is never hidden for long)
    let lift = 0;
    for (const s of S.strokes) {
      if (s.ch === ' ') continue;
      const dt = t - s.t;
      if (dt < -0.035 || dt > 0.05) continue;
      lift = Math.max(lift, dt < 0 ? 1 + dt / 0.035 : 1 - dt / 0.05);
    }
    const red = smooth((t - S.redAt) / 0.25);
    // at rest the ribbon's top edge sits well under the typing line; the red half rises to the strike for the red line
    this.ribbon.position.y = St.y - 1.3 + 0.7 * smooth(lift) + 0.5 * red * smooth(lift);
    // ---- bell: shivers when a return starts
    let ding = 0;
    for (const r of S.returns) if (t >= r.t) ding = Math.exp(-(t - r.t) / 0.25) * Math.sin((t - r.t) * 90);
    this.bell.rotation.set(ding * 0.25, 0, ding * 0.2);
    // ---- the lamp (soft: the filament wobbles across the shade's mouth per sub-frame)
    const GOLD = Math.PI * (3 - Math.sqrt(5));
    const rr = n > 1 ? Math.sqrt((k + 0.5) / n) * 2.2 : 0;
    const th = k * GOLD;
    const head = this.lampHead.position;
    // the light sits at the bulb, a little inside the mouth
    const fwd = TT.strike.clone().sub(head).normalize();
    this.lamp.position.copy(head).addScaledVector(fwd, 2.4).add(V3(Math.cos(th) * rr, Math.sin(th) * rr, 0));
    this.lamp.intensity = LAMP_POWER * lampOn;
    (this.bulb.material as THREE.MeshBasicMaterial).color.setRGB(6 * lampOn + 0.02, 4.8 * lampOn + 0.015, 3.2 * lampOn + 0.01);
  }

  /** world position of a paper point (cm: x across, u down from the form's top) at time t */
  paperPoint(x: number, u: number, t: number, out = new THREE.Vector3()) {
    // s on the strip for that u
    const s = feedAt(this.S, t) + TT.u0 - u;
    const St = TT.strike;
    let p: THREE.Vector3;
    if (s < 1.2) p = St.clone().add(V3(0, s, 0.03));
    else {
      let y = St.y + 1.2;
      let z = St.z + 0.03;
      const k = s - 1.2;
      for (let q = 0; q < k; q += 0.05) {
        const aq = 0.38 * smooth(Math.min(q, 3.5) / 3.5);
        y += Math.cos(aq) * 0.05;
        z -= Math.sin(aq) * 0.05;
      }
      p = V3(0, y, z);
    }
    p.x = carriageAt(this.S, t) - TT.paperW / 2 + x;
    this.group.updateWorldMatrix(true, false);
    return out.copy(p).applyMatrix4(this.group.matrixWorld);
  }
}
