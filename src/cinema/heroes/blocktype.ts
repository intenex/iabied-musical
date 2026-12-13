import * as THREE from 'three';
import { text3dFace } from '../kit/i18n.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * BLOCK TYPE: real extruded, bevelled 3D letters from the site's TrueType
 * fonts (a minimal glyf/cmap/hmtx parser, no external deps), with a material
 * built for type-as-architecture: an engraved / bone / emissive front face,
 * obsidian sides ringed with engraving lines along the extrusion, bevels that
 * catch the key light, a Cherenkov rim from behind, and depth fog.
 *
 * Units: 1 = cap height. Glyph front faces sit at z = 0 facing +z and extrude
 * back to z = -depth. x = 0 is the left side bearing origin, y = 0 baseline.
 */

// ---------------------------------------------------------------- TrueType
interface Pt { x: number; y: number; on: boolean }

export class TTF {
  readonly upem: number;
  readonly capH: number;
  private dv: DataView;
  private tables: Record<string, number> = {};
  private loca: number[] = [];
  private hm: { adv: number[]; n: number };
  private cmap = new Map<number, number>();
  /**
   * The film in another language (?lang=, kit/i18n.ts): the language's face. A character this font doesn't have comes from
   * it, an em wide and tall standing on the cap band, so a line of them sits where the caps would.
   */
  other: TTF | null = null;

  constructor(buf: ArrayBuffer, maxCp = 0x2100) {
    const dv = (this.dv = new DataView(buf));
    const n = dv.getUint16(4);
    for (let i = 0; i < n; i++) {
      const o = 12 + 16 * i;
      const tag = String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
      this.tables[tag] = dv.getUint32(o + 8);
    }
    const head = this.tables.head;
    this.upem = dv.getUint16(head + 18);
    const locFmt = dv.getInt16(head + 50);
    const numGlyphs = dv.getUint16(this.tables.maxp + 4);
    const os2 = this.tables['OS/2'];
    this.capH = os2 !== undefined && dv.getUint16(os2) >= 2 ? dv.getInt16(os2 + 88) : this.upem * 0.7;
    const loca = this.tables.loca;
    for (let i = 0; i <= numGlyphs; i++) this.loca.push(locFmt === 0 ? dv.getUint16(loca + i * 2) * 2 : dv.getUint32(loca + i * 4));
    const nh = dv.getUint16(this.tables.hhea + 34);
    const adv: number[] = [];
    for (let i = 0; i < nh; i++) adv.push(dv.getUint16(this.tables.hmtx + i * 4));
    this.hm = { adv, n: nh };
    // cmap format 4 (BMP)
    const c = this.tables.cmap;
    const nt = dv.getUint16(c + 2);
    let sub = -1;
    for (let i = 0; i < nt; i++) {
      const p = dv.getUint16(c + 4 + 8 * i);
      const e = dv.getUint16(c + 6 + 8 * i);
      const off = dv.getUint32(c + 8 + 8 * i);
      if (dv.getUint16(c + off) === 4 && (p === 3 || p === 0) && (sub < 0 || e === 1)) sub = c + off;
    }
    if (sub >= 0) {
      const segX2 = dv.getUint16(sub + 6);
      const seg = segX2 / 2;
      const ends = sub + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const ranges = deltas + segX2;
      for (let s = 0; s < seg; s++) {
        const end = dv.getUint16(ends + s * 2);
        const start = dv.getUint16(starts + s * 2);
        const delta = dv.getInt16(deltas + s * 2);
        const ro = dv.getUint16(ranges + s * 2);
        if (start === 0xffff) continue;
        for (let cp = start; cp <= end && cp < maxCp; cp++) {
          let g: number;
          if (ro === 0) g = (cp + delta) & 0xffff;
          else {
            const addr = ranges + s * 2 + ro + (cp - start) * 2;
            g = dv.getUint16(addr);
            if (g !== 0) g = (g + delta) & 0xffff;
          }
          this.cmap.set(cp, g);
        }
      }
    }
  }

  glyph(ch: string) {
    return this.cmap.get(ch.codePointAt(0) ?? 32) ?? 0;
  }

  advance(g: number) {
    return this.hm.adv[Math.min(g, this.hm.n - 1)];
  }

  /** contours of glyph g in font units (composites flattened) */
  contours(g: number, depth = 0): Pt[][] {
    const dv = this.dv;
    const off = this.tables.glyf + this.loca[g];
    if (this.loca[g + 1] === this.loca[g] || depth > 6) return [];
    const nc = dv.getInt16(off);
    if (nc >= 0) {
      const ends: number[] = [];
      for (let i = 0; i < nc; i++) ends.push(dv.getUint16(off + 10 + i * 2));
      const np = nc ? ends[nc - 1] + 1 : 0;
      let p = off + 10 + nc * 2;
      const il = dv.getUint16(p);
      p += 2 + il;
      const flags: number[] = [];
      while (flags.length < np) {
        const f = dv.getUint8(p++);
        flags.push(f);
        if (f & 8) {
          let r = dv.getUint8(p++);
          while (r-- > 0) flags.push(f);
        }
      }
      const xs: number[] = [];
      let v = 0;
      for (let i = 0; i < np; i++) {
        const f = flags[i];
        if (f & 2) {
          const d = dv.getUint8(p++);
          v += f & 16 ? d : -d;
        } else if (!(f & 16)) {
          v += dv.getInt16(p);
          p += 2;
        }
        xs.push(v);
      }
      const ys: number[] = [];
      v = 0;
      for (let i = 0; i < np; i++) {
        const f = flags[i];
        if (f & 4) {
          const d = dv.getUint8(p++);
          v += f & 32 ? d : -d;
        } else if (!(f & 32)) {
          v += dv.getInt16(p);
          p += 2;
        }
        ys.push(v);
      }
      const out: Pt[][] = [];
      let s = 0;
      for (const e of ends) {
        const c: Pt[] = [];
        for (let i = s; i <= e; i++) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
        out.push(c);
        s = e + 1;
      }
      return out;
    }
    // composite
    const out: Pt[][] = [];
    let p = off + 10;
    for (;;) {
      const fl = dv.getUint16(p);
      const gi = dv.getUint16(p + 2);
      p += 4;
      let dx = 0;
      let dy = 0;
      if (fl & 1) {
        dx = dv.getInt16(p);
        dy = dv.getInt16(p + 2);
        p += 4;
      } else {
        dx = dv.getInt8(p);
        dy = dv.getInt8(p + 1);
        p += 2;
      }
      let a = 1, b = 0, c = 0, d = 1;
      const f2 = (o: number) => dv.getInt16(o) / 16384;
      if (fl & 8) {
        a = d = f2(p);
        p += 2;
      } else if (fl & 0x40) {
        a = f2(p);
        d = f2(p + 2);
        p += 4;
      } else if (fl & 0x80) {
        a = f2(p);
        b = f2(p + 2);
        c = f2(p + 4);
        d = f2(p + 6);
        p += 8;
      }
      for (const con of this.contours(gi, depth + 1))
        out.push(con.map((q) => ({ x: a * q.x + c * q.y + dx, y: b * q.x + d * q.y + dy, on: q.on })));
      if (!(fl & 0x20)) break;
    }
    return out;
  }

  /** does the other face draw this character? */
  private lent(ch: string) {
    return !!this.other && !this.cmap.has(ch.codePointAt(0) ?? 32);
  }

  /** glyph outline as THREE shapes, scaled so cap height = 1 */
  shapes(ch: string): THREE.Shape[] {
    if (this.lent(ch)) return this.other!.outline(ch, 1 / this.other!.upem, OTHER_RISE);
    return this.outline(ch, 1 / this.capH, 0);
  }

  private outline(ch: string, s: number, rise: number): THREE.Shape[] {
    const path = new THREE.ShapePath();
    for (const c of this.contours(this.glyph(ch))) {
      if (c.length < 2) continue;
      // start on an on-curve point (or the midpoint of two off points)
      let k = c.findIndex((q) => q.on);
      const pts = k < 0 ? c : [...c.slice(k), ...c.slice(0, k)];
      let start: Pt;
      if (k < 0) start = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2, on: true };
      else start = pts[0];
      path.moveTo(start.x * s, start.y * s + rise);
      const seq = k < 0 ? [...pts, pts[0]] : [...pts.slice(1), pts[0]];
      let ctrl: Pt | null = null;
      for (const q of seq) {
        if (q.on) {
          if (ctrl) path.quadraticCurveTo(ctrl.x * s, ctrl.y * s + rise, q.x * s, q.y * s + rise);
          else path.lineTo(q.x * s, q.y * s + rise);
          ctrl = null;
        } else {
          if (ctrl) {
            const mx = (ctrl.x + q.x) / 2;
            const my = (ctrl.y + q.y) / 2;
            path.quadraticCurveTo(ctrl.x * s, ctrl.y * s + rise, mx * s, my * s + rise);
          }
          ctrl = q;
        }
      }
      if (ctrl) path.quadraticCurveTo(ctrl.x * s, ctrl.y * s + rise, start.x * s, start.y * s + rise);
    }
    return path.toShapes();
  }

  /** advance width in cap-height units */
  adv(ch: string) {
    if (this.lent(ch)) return this.other!.advance(this.other!.glyph(ch)) / this.other!.upem;
    return this.advance(this.glyph(ch)) / this.capH;
  }
}

/** a lent character's em box starts this far below its baseline: raised by this (in ems), it stands on the cap band */
const OTHER_RISE = 0.12;

/**
 * The language's 3D face nearest this TTF's family AND weight (the font3d keys in src/i18n/langs.ts: serif 300,
 * serifBold 700, display700, display 900, mono 300, monoMed 500, sans 500): until sweep 10 round 10 every Fraunces lent
 * the 700 and every Mono the 300, so No. 04's light italic advert bullets came out bold. `?lendweight=0` = before.
 */
const LEND_WEIGHT = typeof location === 'undefined' || new URLSearchParams(location.search).get('lendweight') !== '0';
function lentKey(url: string) {
  if (!LEND_WEIGHT) return /Fraunces/.test(url) ? 'serifBold' : /Mono/.test(url) ? 'mono' : 'display';
  const w = Number(/-(\d{3})i?\.ttf$/.exec(url)?.[1] ?? 0);
  if (/Fraunces/.test(url)) return w && w < 500 ? 'serif' : 'serifBold';
  if (/Mono/.test(url)) return w >= 400 ? 'monoMed' : 'mono';
  if (/InterTight/.test(url) && w && w < 650) return 'sans';
  return w && w < 800 ? 'display700' : 'display';
}

const fontCache = new Map<string, Promise<TTF>>();
export function loadTTF(url: string) {
  let p = fontCache.get(url);
  if (!p) {
    // the language's face to go with this font (English: none, and nothing else changes)
    const other = text3dFace(lentKey(url), '\u6F22');
    const face = (u: string, maxCp?: number) =>
      fetch(u)
        .then((r) => r.arrayBuffer())
        .then((b) => new TTF(b, maxCp));
    p = other
      ? Promise.all([face(url), face(other, 0x10000)]).then(([t, o]) => {
          t.other = o;
          return t;
        })
      : face(url);
    fontCache.set(url, p);
  }
  return p;
}

export const BLOCK_FONT = '/fonts/static/BigShoulders-900.ttf';

// ---------------------------------------------------------------- geometry
export interface ExtrudeOpts {
  depth?: number;
  bevel?: number;
  curveSegments?: number;
  bevelSegments?: number;
}

export class BlockFont {
  private cache = new Map<string, THREE.BufferGeometry>();
  constructor(readonly ttf: TTF, readonly o: ExtrudeOpts = {}) {}

  /** extruded geometry for one character (cached); front face at z=0 */
  glyph(ch: string): THREE.BufferGeometry {
    const key = ch;
    let g = this.cache.get(key);
    if (g) return g;
    const depth = this.o.depth ?? 0.3;
    const bevel = this.o.bevel ?? 0.025;
    const shapes = this.ttf.shapes(ch);
    if (!shapes.length) g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
    else {
      g = new THREE.ExtrudeGeometry(shapes, {
        depth: Math.max(0.001, depth - 2 * bevel),
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel * 0.8,
        bevelOffset: -bevel * 0.4,
        bevelSegments: this.o.bevelSegments ?? 2,
        curveSegments: this.o.curveSegments ?? 5,
      });
      g.translate(0, 0, -(depth - bevel));
      g.deleteAttribute('uv');
      g.clearGroups();
    }
    this.cache.set(key, g);
    return g;
  }

  adv(ch: string) {
    return this.ttf.adv(ch);
  }

  /** x offsets of each char of str (tracking in cap-height units) and total width */
  layout(str: string, tracking = 0.04) {
    const xs: number[] = [];
    let x = 0;
    for (const ch of str) {
      xs.push(x);
      x += this.adv(ch) + tracking;
    }
    return { xs, width: x - tracking };
  }

  /**
   * One merged geometry for a whole string, laid out along x. anchor 0 = left,
   * 0.5 = centred. Adds a per-vertex `aChar` attribute (char index, for
   * per-letter shading effects) and `aU` (0..1 along the string).
   */
  word(str: string, o: { tracking?: number; anchor?: number; y?: number } = {}) {
    const { xs, width } = this.layout(str, o.tracking ?? 0.04);
    const parts: THREE.BufferGeometry[] = [];
    [...str].forEach((ch, i) => {
      if (ch === ' ') return;
      const g = this.glyph(ch).clone();
      const x = xs[i] - width * (o.anchor ?? 0.5);
      g.translate(x, o.y ?? 0, 0);
      const n = g.getAttribute('position').count;
      g.setAttribute('aChar', new THREE.BufferAttribute(new Float32Array(n).fill(i), 1));
      g.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(n).fill((xs[i] + this.adv(ch) / 2) / width), 1));
      parts.push(g);
    });
    const m = parts.length ? mergeGeometries(parts, false)! : new THREE.BufferGeometry();
    parts.forEach((p) => p.dispose());
    return { geometry: m, width };
  }
}

// ---------------------------------------------------------------- material
export interface BlockMatOpts {
  /** front face style: 0 bone (lit paper-white), 1 engraved (lines on black), 2 emissive, 3 ghost (edges only) */
  mode?: number;
  face?: THREE.ColorRepresentation;
  emit?: number;
  side?: THREE.ColorRepresentation;
  lineFreq?: number;
  fogDensity?: number;
  fog?: THREE.ColorRepresentation;
  rim?: THREE.ColorRepresentation;
  rimAmt?: number;
  keyDir?: THREE.Vector3;
  keyAmt?: number;
  instanced?: boolean;
  /** geometry carries aChar (per-letter effects: flicker) */
  chars?: boolean;
  transparent?: boolean;
}

const U = <T,>(v: T) => ({ value: v });

export function blockUniforms(o: BlockMatOpts = {}) {
  return {
    uMode: U(o.mode ?? 0),
    uFace: U(new THREE.Color(o.face ?? 0xece6d8)),
    uEmit: U(o.emit ?? 0),
    uSide: U(new THREE.Color(o.side ?? 0x0b0d12)),
    uFreq: U(o.lineFreq ?? 34),
    uFogD: U(o.fogDensity ?? 0.02),
    uFog: U(new THREE.Color(o.fog ?? 0x020306)),
    uRim: U(new THREE.Color(o.rim ?? 0x3d7bff)),
    uRimAmt: U(o.rimAmt ?? 0.9),
    uKey: U((o.keyDir ?? new THREE.Vector3(-0.55, 0.7, 0.45)).clone().normalize()),
    uKeyAmt: U(o.keyAmt ?? 1),
    uOpacity: U(1),
    uTime: U(0),
    uHot: U(0),
    uHotCol: U(new THREE.Color(0x3d7bff)),
    uGlowEdge: U(0),
    /** point light (world), colour (HDR, 0 = off), range */
    uPtPos: U(new THREE.Vector3(0, 0, 0)),
    uPtCol: U(new THREE.Color(0, 0, 0)),
    uPtRange: U(20),
    /** per-letter flicker: fraction of letters lit, seed, colour */
    uFlick: U(0),
    uSeed: U(0),
    uFlickCol: U(new THREE.Color(2.2, 2.1, 1.9)),
    /** a band of light travelling along world z */
    uWaveZ: U(-1e4),
    uWaveW: U(3),
    uWaveAmt: U(0),
  };
}

export type BlockMaterial = THREE.ShaderMaterial & { uniforms: ReturnType<typeof blockUniforms> };

export function blockMaterial(o: BlockMatOpts = {}): BlockMaterial {
  const defines: Record<string, number> = {};
  if (o.instanced) defines.INST = 1;
  if (o.chars) defines.CHARS = 1;
  const m = new THREE.ShaderMaterial({
    uniforms: blockUniforms(o),
    defines,
    transparent: !!o.transparent,
    depthWrite: !o.transparent,
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vL; varying vec3 vNL; varying vec3 vN; varying float vChar;
      #ifdef INST
      attribute vec4 aInst; // x emission add, y opacity, z seed, w hot
      varying vec4 vInst;
      #endif
      #ifdef CHARS
      attribute float aChar;
      #endif
      void main(){
        mat4 M = modelMatrix;
        vChar = 0.0;
        #ifdef CHARS
        vChar = aChar;
        #endif
        #ifdef INST
        M = modelMatrix * instanceMatrix;
        vInst = aInst;
        vChar += aInst.z * 131.0;
        #endif
        vec4 w = M * vec4(position, 1.0);
        vW = w.xyz; vL = position; vNL = normal;
        vN = normalize(mat3(M) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uMode, uEmit, uFreq, uFogD, uRimAmt, uOpacity, uTime, uHot, uGlowEdge, uKeyAmt, uPtRange;
      uniform float uFlick, uSeed, uWaveZ, uWaveW, uWaveAmt;
      uniform vec3 uFace, uSide, uFog, uRim, uKey, uHotCol, uPtPos, uPtCol, uFlickCol;
      varying vec3 vW; varying vec3 vL; varying vec3 vNL; varying vec3 vN; varying float vChar;
      #ifdef INST
      varying vec4 vInst;
      #endif
      ${NOISE}
      float lines(float f, float lit, float lo, float hi){
        float w = mix(lo, hi, lit);
        float x = abs(fract(f) - 0.5);
        float aa = fwidth(f) * 1.2;
        return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
      }
      float h11(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
      void main(){
        float emitAdd = 0.0; float op = uOpacity; float hot = uHot;
        #ifdef INST
        emitAdd = vInst.x; op *= vInst.y; hot += vInst.w;
        #endif
        if(op < 0.004) discard;
        vec3 n = normalize(vN);
        if(!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        // lights: directional key + optional point light
        float dif = clamp(dot(n, uKey), 0.0, 1.0) * uKeyAmt;
        float wrap = clamp(dot(n, uKey)*0.5 + 0.5, 0.0, 1.0) * uKeyAmt;
        vec3 pl = uPtPos - vW; float pd = length(pl); pl /= max(pd, 1e-4);
        float att = 1.0 / (1.0 + pow(pd / uPtRange, 2.0) * 4.0);
        vec3 ptc = uPtCol * att;
        float pdif = clamp(dot(n, pl), 0.0, 1.0);
        float pwrap = clamp(dot(n, pl)*0.5 + 0.5, 0.0, 1.0);
        float ptl = dot(ptc, vec3(0.333));
        float lit = clamp(dif + pdif*ptl, 0.0, 1.0);
        vec3 h = normalize(uKey + v);
        float spec = pow(clamp(dot(n, h), 0.0, 1.0), 60.0) * uKeyAmt;
        vec3 hp = normalize(pl + v);
        spec += pow(clamp(dot(n, hp), 0.0, 1.0), 40.0) * ptl;
        float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        float face = smoothstep(0.92, 0.995, vNL.z);
        float back = smoothstep(0.92, 0.995, -vNL.z);
        float rest = clamp(1.0 - face - back, 0.0, 1.0);
        float bevel = rest * smoothstep(0.03, 0.15, abs(vNL.z));
        float side = rest - bevel;
        vec3 bone = uFace;
        // per-letter flicker (data sparks) and a travelling band of light
        float fl = step(1.0 - uFlick, h11(vChar*0.37 + uSeed));
        float wave = uWaveAmt * exp(-pow((vW.z - uWaveZ) / uWaveW, 2.0));
        float extra = uEmit + emitAdd;
        // ---- front face
        vec3 fc;
        float scan = lines(vL.y * uFreq, 0.5, 0.25, 0.25);
        vec3 lightC = bone * (wrap*wrap*1.05) + ptc * pwrap * 1.1;
        if(uMode < 0.5){
          fc = (bone*0.14 + lightC) * (1.0 - 0.3*scan);
        } else if(uMode < 1.5){
          float L = lines(vL.y * uFreq + 0.15*fbm3(vL*3.0), lit, 0.08, 0.62);
          fc = mix(vec3(0.006, 0.008, 0.012), bone*0.06 + (bone*dif + ptc*pdif) * 1.35, L);
        } else if(uMode < 2.5){
          fc = bone * (1.0 + 0.15*wrap) * (1.0 - 0.18*scan);
        } else {
          fc = bone * 0.015 * (1.0 + scan);
        }
        fc *= 1.0 + extra;
        fc += uHotCol * hot * (0.6 + 0.4*scan);
        fc += (uFlickCol * fl + bone * wave) * (0.75 + 0.25*scan);
        // ---- sides: obsidian with rings along the extrusion
        float ring = lines(vL.z * uFreq * 0.45, lit, 0.05, 0.4) * 0.5;
        vec3 sc = mix(uSide * (0.25 + 0.5*wrap + 0.5*ptl*pwrap), bone*0.02 + (bone*dif + ptc*pdif) * 0.55, ring * 0.7);
        sc += (uHotCol * hot * 0.25 + uFlickCol * fl * 0.08 + bone * wave * 0.15) * ring;
        if(uMode > 2.5) sc = uSide * 0.2 + bone * ring * 0.04;
        // ---- bevel: catches the light, a crisp edge
        vec3 bc = bone * 0.08 + (bone*dif + ptc*pdif) * 1.5 + bone * spec * 1.5;
        if(uMode > 1.5 && uMode < 2.5) bc = bone * (1.2 + extra) * 0.9;
        if(uMode > 2.5) bc = bone * (0.2 + 0.9*lit + uGlowEdge + extra) + uFlickCol * fl * 0.6;
        vec3 col = fc * face + sc * side + bc * bevel + sc * 0.6 * back;
        col += bone * spec * 0.35 * face * (uMode < 1.5 ? 1.0 : 0.0);
        col += uRim * fres * uRimAmt * (0.12*side + 0.7*bevel + 0.25*face);
        float d = length(cameraPosition - vW);
        col = mix(col, uFog, 1.0 - exp(-d*uFogD));
        gl_FragColor = vec4(col * op, op);
      }`,
  }) as BlockMaterial;
  // the shader outputs premultiplied colour, so fades blend correctly when transparent is toggled on
  m.premultipliedAlpha = true;
  if (o.transparent) {
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
  }
  return m;
}

/** load a font and build a BlockFont */
export async function blockFont(o: ExtrudeOpts = {}, url = BLOCK_FONT) {
  return new BlockFont(await loadTTF(url), o);
}
