import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { lamp, LAMP_GLSL } from './intro-look.ts';
import { CORPUS_H, CORPUS_W, corpusTexture, type GlyphAtlas } from './intro-atlas.ts';
import { CHAR_W, C_PLATEN, LINE_H, R_PLATEN, THETA_P } from './intro-typewriter.ts';

/**
 * THE PAPER: bone paper wrapped over the platen front, then lying flat and
 * running back forever: the corpus. Every glyph is drawn in the shader from
 * paper-space coordinates (x along the line, v up the page, centimetres):
 *
 *  - typed rows come from uniforms (code, strike time, emit, density), so a
 *    character appears on the exact sub-frame its slug lands, dents the
 *    paper, and can emit Cherenkov light instead of ink;
 *  - corpus rows come from a text texture, with blue "probability sparks";
 *  - fibres and dents are a height field lit by the raking lamp;
 *  - raised typebars cast soft analytic capsule shadows.
 */

export const TYPED_PER_ROW = 24;
export const V_TOP = R_PLATEN * THETA_P;
const V_BOTTOM = -R_PLATEN * (2.25 - THETA_P);
export const SHEET_HALF = 10.8;

export interface TypedChar {
  code: number;
  t: number;
  emit: number;
  density: number;
}

export class Paper {
  readonly group = new THREE.Group();
  readonly mat: THREE.ShaderMaterial;
  readonly sheet: THREE.Mesh;
  readonly plain: THREE.Mesh;
  readonly em: number;

  constructor(atlas: GlyphAtlas, opts: { stand?: boolean } = {}) {
    this.em = CHAR_W / atlas.adv;
    const typed = Array.from({ length: TYPED_PER_ROW * 2 }, () => new THREE.Vector4(-1, 1e9, 0, 1));
    const caps = Array.from({ length: 8 }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...lamp,
        uAtlas: { value: atlas.tex },
        uCorpus: { value: corpusTexture(atlas) },
        uEm: { value: this.em },
        uX0: { value: -4 },
        uFeed: { value: 0 },
        uRowB: { value: -2 },
        uTyped: { value: typed },
        uCorpusAmt: { value: 1 },
        uCorpusRow0: { value: 1 },
        uSpark: { value: 0 },
        uSparkDensity: { value: 0.03 },
        uCaps: { value: caps },
        uNCaps: { value: 0 },
        uSheetOnly: { value: 0 },
        uPaperGain: { value: 1 },
        uTextFade: { value: 0 },
        uSwarm: { value: new THREE.Vector4(0, 0, 0, 0) },
        /** corpus type grows beyond this paper v, over this length (cm) */
        uGrowV: { value: V_TOP + 5 },
        uGrowA: { value: 20 },
        uFill: { value: 0 },
        /** the typed sheet's top edge (paper v): no corpus on the sheet itself */
        uSheetTop: { value: V_TOP + 24 },
      },
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec2 aPaper;
        varying vec3 vW; varying vec3 vN; varying vec2 vP;
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vP = aPaper;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform sampler2D uCorpus;
        uniform float uGrowV, uGrowA, uFill, uSheetTop;
        uniform float uEm, uX0, uFeed, uRowB, uCorpusAmt, uCorpusRow0, uSpark, uSparkDensity, uNCaps, uSheetOnly, uPaperGain, uTextFade;
        uniform vec4 uTyped[${TYPED_PER_ROW * 2}];
        uniform vec4 uCaps[8];
        uniform vec4 uSwarm;
        varying vec3 vW; varying vec3 vN; varying vec2 vP;
        ${NOISE}
        ${LAMP_GLSL}
        ${atlas.glsl}
        const float CW = ${CHAR_W.toFixed(5)};
        const float LH = ${LINE_H.toFixed(5)};

        float segDist(vec3 p1, vec3 q1, vec3 p2, vec3 q2, out float s1){
          vec3 d1 = q1 - p1, d2 = q2 - p2, r = p1 - p2;
          float a = dot(d1,d1), e = max(dot(d2,d2), 1e-6), f = dot(d2,r);
          float c = dot(d1,r), b = dot(d1,d2);
          float den = a*e - b*b;
          float s = den > 1e-7 ? clamp((b*f - c*e)/den, 0.0, 1.0) : 0.0;
          float t = (b*s + f)/e;
          if (t < 0.0) { t = 0.0; s = clamp(-c/a, 0.0, 1.0); }
          else if (t > 1.0) { t = 1.0; s = clamp((b - c)/a, 0.0, 1.0); }
          s1 = s;
          return length(p1 + d1*s - (p2 + d2*t));
        }

        void main(){
          float x = vP.x; float v = vP.y;
          if (uSheetOnly > 0.5 && (abs(x) > ${SHEET_HALF.toFixed(2)} || v > ${(V_TOP + 25).toFixed(2)})) discard;
          vec3 n0 = normalize(vN); if(!gl_FrontFacing) n0 = -n0;
          vec3 V = normalize(cameraPosition - vW);
          float fw = max(fwidth(x), fwidth(v));

          // ---- paper height field: long fibres, cloudy formation, tooth
          float fib = vnoise(vec3(x * 38.0, v * 9.0, 1.3)) * 0.6 + vnoise(vec3(x * 9.0 + v * 30.0, v * 70.0, 4.1)) * 0.4;
          float tooth = vnoise(vec3(x * 160.0, v * 160.0, 7.7));
          float cloud = fbm3(vec3(x * 0.9, v * 0.9, 2.0));
          float detail = 1.0 - smoothstep(0.004, 0.03, fw);
          float h = (fib * 0.004 + tooth * 0.0016) * detail;

          // ---- text
          // row coordinate: uniform on the sheet, then log-mapped so type grows with distance
          float vt = v + uFeed + uEm * 0.36;
          float R = vt / LH;
          float kk = 1.0;
          float r0 = (uGrowV + uFeed + uEm * 0.36) / LH;
          if (v > uGrowV) R = r0 + (uGrowA / LH) * log(1.0 + (v - uGrowV) / uGrowA);
          float row = floor(R + 0.28);
          if (row > r0) kk = exp(max(0.0, row + 0.2 - r0) * LH / uGrowA);
          float ly = (R - row) * LH / uEm;
          float cx = (x - uX0) / (CW * kk) + (row > r0 ? floor(hash12(vec2(row, 1.9)) * 40.0) : 0.0);
          float col = floor(cx);
          float lx = (cx - col) * A_ADV;
          vec2 lp = vec2(lx, ly);
          float cover = 0.0; float emit = 0.0; float dent = 0.0; float spark = 0.0; float density = 1.0;
          float lod = log2(max(fw / uEm * 84.0, 1.0));
          // continuous em-coordinate derivatives (no seams at cell borders)
          vec2 gdx = vec2(dFdx(cx) * A_ADV, dFdx(R) * LH / uEm);
          vec2 gdy = vec2(dFdy(cx) * A_ADV, dFdy(R) * LH / uEm);
          // rows only blur together once a pixel spans a whole line
          float rowFw = max(abs(dFdx(R)), abs(dFdy(R)));
          float resolve = 1.0 - smoothstep(0.3, 0.85, rowFw);
          // typed rows
          float slot = -1.0;
          if (row == 0.0 && col >= 0.0 && col < ${TYPED_PER_ROW.toFixed(1)}) slot = col;
          if (row == uRowB && col >= 0.0 && col < ${TYPED_PER_ROW.toFixed(1)}) slot = col + ${TYPED_PER_ROW.toFixed(1)};
          if (slot >= 0.0) {
            vec4 T = uTyped[int(slot)];
            if (T.x >= 0.0 && uTime >= T.y) {
              float age = uTime - T.y;
              // ink roughness: fibres break the edge, heavier strikes spread
              float rough = (fib - 0.5) * 0.05 + (tooth - 0.5) * 0.03;
              float sd = glyphSDG(T.x, lp, gdx, gdy) + rough + 0.012 * T.w;
              float aa = max(fwidth(ly), 0.004) * 0.8;
              float c = smoothstep(-aa, aa, sd);
              // ink density varies inside the letter (uneven ribbon)
              float mott = 0.9 + 0.1 * vnoise(vec3(x * 60.0, v * 60.0, T.y));
              density = T.w * mott;
              if (T.z > 0.0) { emit = c * T.z; } else { cover = c; }
              dent = smoothstep(-0.03, 0.05, sd) * (T.z > 0.0 ? 0.3 : 1.0) * detail;
              // the impact flash of pressure right at the strike
              dent *= 1.0 + 0.6 * exp(-age * 30.0);
            }
          } else if (row >= uCorpusRow0 && uCorpusAmt > 0.0 && !(abs(x) < ${SHEET_HALF.toFixed(2)} && v < uSheetTop)) {
            float lineLen = 88.0 + floor(hash12(vec2(row, 3.1)) * 30.0);
            float cc = col + floor(hash12(vec2(row, 7.7)) * 4000.0) - (mod(row, 2.0) * 0.0);
            // ragged right margin every ~lineLen characters, paragraph gaps
            float inLine = step(mod(col + 400.0, lineLen + 6.0), lineLen);
            float idx = mod(row * 131.0 + cc, ${(CORPUS_W * CORPUS_H).toFixed(1)});
            float code = texelFetch(uCorpus, ivec2(int(mod(idx, ${CORPUS_W.toFixed(1)})), int(floor(idx / ${CORPUS_W.toFixed(1)}))), 0).r * 255.0;
            if (inLine > 0.5 && code > 0.5) {
              float sd = glyphSDG(code, lp, gdx, gdy) + (fib - 0.5) * 0.04 * detail;
              float aa = max(fwidth(sd), 0.002) * 0.9;
              float c = smoothstep(-aa, aa, sd);
              // unresolved rows: the average ink of a line, as a soft stripe
              float stripe = 0.2 * smoothstep(0.55, 0.25, abs(ly - 0.3) );
              c = mix(stripe, c, resolve);
              cover = c * uCorpusAmt * (1.0 - uTextFade);
              density = 0.82 + 0.18 * hash12(vec2(row, col));
              // probability sparks: a glyph flares blue for a moment
              float hs = hash12(vec2(row * 1.7, col * 2.3));
              float per = 1.6 + 3.0 * hash12(vec2(col, row));
              float ph = fract(uTime / per + hs * 7.0);
              float on = step(hash12(vec2(col * 0.37, row * 5.1)), uSparkDensity * 3.0);
              spark = on * exp(-ph * 22.0) * c * uCorpusAmt;
            }
          }
          h -= dent * 0.012;
          // the sheet lies on the corpus: a thin raised edge and a contact shadow outside it
          float sheetEdge = 0.0;
          if (uSheetTop > 0.0 && v > ${V_TOP.toFixed(3)} + 0.01) {
            float dx = abs(x) - ${SHEET_HALF.toFixed(2)};
            float dv = v - uSheetTop;
            float outside = max(dx, dv);
            sheetEdge = (1.0 - smoothstep(0.0, 0.35, outside)) * step(0.0, outside) * step(dx, 0.35) * step(dv, 0.35);
          }
          vec3 n = bumpNormal(vW, n0, h);

          // ---- light
          vec3 L; vec3 E = lampAt(vW, L);
          float dif = max(dot(n, L), 0.0);
          // soft analytic shadows from raised typebars
          float sh = 1.0;
          for (int i = 0; i < 4; i++) {
            if (float(i) >= uNCaps) break;
            vec4 a = uCaps[i*2]; vec4 b = uCaps[i*2+1];
            float s1;
            vec3 lp3 = vW + L * 40.0;
            float d = segDist(vW, lp3, a.xyz, b.xyz, s1);
            float occ = s1 * 40.0;
            float pen = 0.02 + occ * 0.09;
            float r = mix(0.06, b.w, 0.7);
            sh *= mix(0.12, 1.0, smoothstep(r - pen, r + pen, d));
          }
          vec3 paper = vec3(0.80, 0.765, 0.69) * (0.94 + 0.08 * cloud) * (0.97 + 0.05 * mix(0.5, fib, detail)) * uPaperGain;
          vec3 inkCol = vec3(0.028, 0.026, 0.03);
          vec3 alb = mix(paper, inkCol, cover * density);
          alb *= 1.0 - 0.55 * sheetEdge;
          vec3 H = normalize(L + V);
          float sheen = pow(max(dot(n, H), 0.0), 10.0) * 0.035 + pow(max(dot(n, H), 0.0), 60.0) * 0.12 * cover;
          vec3 col3 = alb * E * (dif * 0.92 + 0.08) * sh + E * sheen * sh;
          col3 += alb * uAmb;
          // a cool, directionless fill over the far plain (the corpus in the dark)
          col3 += alb * uFill * vec3(0.55, 0.65, 0.9) * (1.0 - exp(-length(vW - uLampPos) * 0.012));
          col3 += alb * glowAt(vW, n) * 1.4;
          // Cherenkov: the model's keystroke and the corpus sparks
          vec3 cher = vec3(0.24, 0.48, 1.0);
          col3 = mix(col3, col3 * 0.4, emit * 0.5);
          col3 += vec3(0.12, 0.34, 1.0) * emit * 1.05;
          col3 += cher * spark * uSpark * 9.0;
          // the swarm lifting off leaves the page lit from above for a moment
          col3 += cher * uSwarm.w * 0.05 * exp(-length(vW.xz - uSwarm.xz) * 0.02);
          gl_FragColor = vec4(fogMix(col3, vW), 1.0);
        }`,
    });

    // curved sheet over the platen front (fine rows), plus the flat plain behind
    this.sheet = new THREE.Mesh(sheetGeometry(), this.mat);
    this.plain = new THREE.Mesh(opts.stand ? standGeometry() : plainGeometry(), this.mat);
    this.sheet.frustumCulled = false;
    this.plain.frustumCulled = false;
    this.group.add(this.sheet, this.plain);
  }

  setTyped(rows: TypedChar[][]) {
    const u = this.mat.uniforms.uTyped.value as THREE.Vector4[];
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < TYPED_PER_ROW; i++) {
        const c = rows[r]?.[i];
        u[r * TYPED_PER_ROW + i].set(c ? c.code : -1, c ? c.t : 1e9, c ? c.emit : 0, c ? c.density : 1);
      }
    }
  }

  setShadows(caps: THREE.Vector4[]) {
    const u = this.mat.uniforms.uCaps.value as THREE.Vector4[];
    const n = Math.min(4, caps.length / 2);
    for (let i = 0; i < n * 2; i++) u[i].copy(caps[i]);
    this.mat.uniforms.uNCaps.value = n;
  }
}

/** paper position for paper coords (x, v): curved over the platen for v <= V_TOP, flat behind */
export function paperPos(x: number, v: number, out = new THREE.Vector3()) {
  if (v <= V_TOP) {
    const th = THETA_P - v / R_PLATEN;
    const r = R_PLATEN + 0.012;
    return out.set(x, C_PLATEN.y + r * Math.cos(th), C_PLATEN.z + r * Math.sin(th));
  }
  return out.set(x, C_PLATEN.y + R_PLATEN + 0.012, -(v - V_TOP));
}
export function paperNormal(v: number, out = new THREE.Vector3()) {
  if (v <= V_TOP) {
    const th = THETA_P - v / R_PLATEN;
    return out.set(0, Math.cos(th), Math.sin(th));
  }
  return out.set(0, 1, 0);
}

function sheetGeometry() {
  const nx = 64;
  const nv = 220;
  const pos: number[] = [];
  const nor: number[] = [];
  const pp: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const nn = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    const v = V_BOTTOM + (V_TOP - V_BOTTOM) * (j / nv);
    for (let i = 0; i <= nx; i++) {
      const x = -SHEET_HALF + 2 * SHEET_HALF * (i / nx);
      paperPos(x, v, p);
      paperNormal(v, nn);
      pos.push(p.x, p.y, p.z);
      nor.push(nn.x, nn.y, nn.z);
      pp.push(x, v);
    }
  }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPaper', new THREE.Float32BufferAttribute(pp, 2));
  g.setIndex(idx);
  return g;
}

/** the sheet standing up behind the platen, leaning back on the paper table (outro) */
const LEAN = (58 * Math.PI) / 180;
const BEND = 2.2;
export function standPos(x: number, v: number, out = new THREE.Vector3()) {
  const y0 = C_PLATEN.y + R_PLATEN + 0.012;
  const d = v - V_TOP;
  const Rb = BEND / LEAN;
  if (d <= BEND) {
    const a = d / Rb;
    // arc from heading -z (a = 0) up toward the lean direction
    return out.set(x, y0 + Rb * (1 - Math.cos(a)), -Rb * Math.sin(a));
  }
  const ex = y0 + Rb * (1 - Math.cos(LEAN));
  const ez = -Rb * Math.sin(LEAN);
  const k = d - BEND;
  return out.set(x, ex + Math.sin(LEAN) * k, ez - Math.cos(LEAN) * k);
}
function standGeometry() {
  const nx = 48;
  const nv = 90;
  const pos: number[] = [];
  const pp: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    const v = V_TOP + 25 * Math.pow(j / nv, 1.3);
    for (let i = 0; i <= nx; i++) {
      const x = -SHEET_HALF + 2 * SHEET_HALF * (i / nx);
      // a gentle curl at the free edge and a slight sag across the width
      standPos(x, v, p);
      const sag = 0.25 * (1 - Math.pow(x / SHEET_HALF, 2)) * Math.min(1, (v - V_TOP) / 12);
      p.z += sag * Math.cos(LEAN);
      p.y -= sag * Math.sin(LEAN) * 0.3;
      pos.push(p.x, p.y, p.z);
      pp.push(x, v);
    }
  }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPaper', new THREE.Float32BufferAttribute(pp, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the shader wants normals facing the typist/lamp side (front of the sheet)
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const mid = Math.floor(n.count / 2);
  if (n.getY(mid) + n.getZ(mid) < 0) for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
  return g;
}

function plainGeometry() {
  // flat, from the platen top back into the dark; denser near the machine
  const xs: number[] = [];
  const vs: number[] = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    xs.push(Math.sign(u - 0.5) * Math.pow(Math.abs(u - 0.5) * 2, 2) * 700);
  }
  for (let j = 0; j <= 40; j++) {
    const u = j / 40;
    vs.push(V_TOP + u * u * 900);
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const pp: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  for (const v of vs)
    for (const x of xs) {
      paperPos(x, v, p);
      pos.push(p.x, p.y, p.z);
      nor.push(0, 1, 0);
      pp.push(x, v);
    }
  const nx = xs.length;
  for (let j = 0; j < vs.length - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPaper', new THREE.Float32BufferAttribute(pp, 2));
  g.setIndex(idx);
  return g;
}
