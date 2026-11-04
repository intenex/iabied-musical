import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { CURVE_GLSL } from './v2-curve.ts';

/**
 * THE DOUBLE HELIX, swept along a baked curve entirely in the vertex shader
 * (so it can spin, taper and ignite as a pure function of time):
 *  - two sugar-phosphate backbones (tubes) offset by 150 degrees, so the
 *    major and minor grooves read as in real B-DNA,
 *  - a phosphate bead per nucleotide on each strand,
 *  - base-pair rungs as two flattened slabs meeting near the axis (purines
 *    long, pyrimidines short), bridged by glowing hydrogen bonds.
 * Obsidian with engraved bone lines, a bone key light, a Cherenkov rim, and
 * Cherenkov emission at the bonds. The helix exists only within `reveal` of
 * the origin, behind a travelling ignition front.
 */

export const RISE = 0.27;
export const STRAND_OFF = (150 / 180) * Math.PI;

const FRAME_GLSL = /* glsl */ `
${CURVE_GLSL}
uniform float uLen, uS0, uPitch, uPhase, uRadius, uTaperS, uTaperR, uTime;
float helixR(float ds){ return uRadius * mix(1.0, uTaperR, smoothstep(uTaperS, uTaperS + 3.0, ds)); }
float helixTh(float ds){ return -(6.2831853 * ds / uPitch + uPhase); }
// frame on the helix axis at arc offset ds from the origin
void axisAt(float ds, out vec3 P, out vec3 T, out vec3 N, out vec3 B){
  curveAt(1.0, uLen, uS0 + ds, P, T, N);
  B = cross(T, N);
}
vec3 strandPos(float ds, float strand){
  vec3 P, T, N, B; axisAt(ds, P, T, N, B);
  float th = helixTh(ds) + strand * ${STRAND_OFF.toFixed(6)};
  return P + (cos(th)*B + sin(th)*N) * helixR(ds);
}
`;

const SHADE_GLSL = /* glsl */ `
uniform vec3 uKey, uKeyCol, uRimCol, uGlowCol, uFog;
uniform float uFogD, uGlow, uReveal, uFrontW, uLines, uFlash, uBright;
${NOISE}
float engr(float f, float lit){
  float w = mix(0.03, 0.3, lit*lit);
  float x = abs(fract(f) - 0.5);
  float aa = fwidth(f) * 1.2;
  return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
}
vec3 shade(vec3 n, vec3 w, float stripe, float emit, float gloss){
  vec3 v = normalize(cameraPosition - w);
  float dif = clamp(dot(n, uKey), 0.0, 1.0);
  float L = engr(stripe * uLines, dif);
  // obsidian: near-black, glossy; bone engraving that thickens in the key light
  vec3 base = vec3(0.003, 0.004, 0.006);
  vec3 lineC = uKeyCol * (0.01 + 1.2*dif);
  vec3 col = mix(base, lineC, L);
  float nv = clamp(dot(n, v), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(max(1.0 - nv, 0.0), 5.0);
  // reflections of a dark studio: a soft overhead strip and a faint blue horizon
  vec3 r = reflect(-v, n);
  vec3 env = vec3(0.35, 0.33, 0.3) * smoothstep(0.55, 0.95, r.y) * smoothstep(0.9, 0.2, abs(r.x))
           + vec3(0.03, 0.06, 0.14) * smoothstep(0.4, -0.1, abs(r.y));
  col += env * F * gloss * (1.0 - 0.6*L);
  // a tight key specular (a hard glint, not a sheen)
  vec3 h = normalize(uKey + v);
  col += uKeyCol * pow(clamp(dot(n, h), 0.0, 1.0), 260.0) * gloss * 2.2;
  // Cherenkov rim from behind, only on the silhouette
  float back = clamp(dot(n, -uKey)*0.5 + 0.5, 0.0, 1.0);
  col += uRimCol * pow(max(1.0 - nv, 0.0), 7.0) * back * 0.55;
  // emission lives in the engraved grooves, not on the whole surface
  col += uGlowCol * emit * uGlow * (0.12 + 0.88*L);
  return col * uBright;
}
vec3 fogIt(vec3 col, vec3 w){
  float d = length(cameraPosition - w);
  return mix(col, uFog, 1.0 - exp(-d*uFogD));
}
`;

export interface HelixParams {
  phase: number;
  reveal: number;
  frontW: number;
  glow: number;
  flash: number;
  time: number;
  bright: number;
}

export class Helix {
  readonly group = new THREE.Group();
  readonly uniforms: Record<string, THREE.IUniform>;
  readonly n: number;
  readonly mats: THREE.ShaderMaterial[] = [];
  rungDs!: Float32Array;
  rungType!: Float32Array;

  constructor(curveTex: THREE.Texture, curveN: number, lenH: number, s0: number, opts: { dsMin: number; dsMax: number; radius?: number; pitch?: number; taperS?: number; taperR?: number }) {
    const radius = opts.radius ?? 0.8;
    this.uniforms = {
      uCurve: { value: curveTex },
      uCurveN: { value: curveN },
      uCurveRows: { value: 6 },
      uLen: { value: lenH },
      uS0: { value: s0 },
      uPitch: { value: opts.pitch ?? RISE * 10.5 },
      uPhase: { value: 0 },
      uRadius: { value: radius },
      uTaperS: { value: opts.taperS ?? 1e9 },
      uTaperR: { value: opts.taperR ?? 1 },
      uTime: { value: 0 },
      uKey: { value: new THREE.Vector3(-0.55, 0.75, 0.4).normalize() },
      uKeyCol: { value: new THREE.Color(1.0, 0.95, 0.88) },
      uRimCol: { value: new THREE.Color(0.25, 0.5, 1.4) },
      uGlowCol: { value: new THREE.Color(0.3, 0.6, 1.6) },
      uFog: { value: new THREE.Color(0.004, 0.006, 0.012) },
      uFogD: { value: 0.025 },
      uGlow: { value: 1 },
      uReveal: { value: 0 },
      uFrontW: { value: 1.2 },
      uLines: { value: 1 },
      uFlash: { value: 0 },
      uBright: { value: 1 },
    };
    const U = this.uniforms;
    const { dsMin, dsMax } = opts;

    // ---- backbones: swept tubes ----
    {
      const seg = 0.03;
      const ns = Math.ceil((dsMax - dsMin) / seg);
      const na = 14;
      const count = 2 * (ns + 1) * (na + 1);
      const attr = new Float32Array(count * 3);
      const idx: number[] = [];
      let k = 0;
      for (let st = 0; st < 2; st++) {
        const base = k;
        for (let i = 0; i <= ns; i++)
          for (let j = 0; j <= na; j++) {
            attr[k * 3] = dsMin + (i / ns) * (dsMax - dsMin);
            attr[k * 3 + 1] = (j / na) * Math.PI * 2;
            attr[k * 3 + 2] = st;
            if (i < ns && j < na) {
              const a = base + i * (na + 1) + j;
              idx.push(a, a + 1, a + na + 1, a + 1, a + na + 2, a + na + 1);
            }
            k++;
          }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      g.setAttribute('aTube', new THREE.BufferAttribute(attr, 3));
      g.setIndex(idx);
      const m = new THREE.ShaderMaterial({
        uniforms: U,
        vertexShader: /* glsl */ `
          attribute vec3 aTube;
          ${FRAME_GLSL}
          varying vec3 vW; varying vec3 vN; varying float vDs; varying float vA;
          void main(){
            float ds = aTube.x; float a = aTube.y; float st = aTube.z;
            vec3 c = strandPos(ds, st);
            vec3 c2 = strandPos(ds + 0.02, st);
            vec3 t = normalize(c2 - c);
            vec3 P, T, N, B; axisAt(ds, P, T, N, B);
            vec3 out1 = normalize(c - P - t*dot(c - P, t));
            vec3 out2 = cross(t, out1);
            float r = 0.062 * helixR(ds) / uRadius;
            vec3 nrm = cos(a)*out1 + sin(a)*out2;
            vec3 w = c + nrm * r;
            vW = (modelMatrix * vec4(w, 1.0)).xyz; vN = nrm; vDs = ds; vA = a;
            gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${SHADE_GLSL}
          varying vec3 vW; varying vec3 vN; varying float vDs; varying float vA;
          void main(){
            float fr = uReveal - abs(vDs);
            if(fr < 0.0) discard;
            vec3 n = normalize(vN);
            float front = 1.0 - smoothstep(0.0, uFrontW, fr);
            vec3 col = shade(n, vW, vDs * 52.0, front*front*2.2 + uFlash, 1.0);
            gl_FragColor = vec4(fogIt(col, vW), 1.0);
          }`,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.mats.push(m);
    }

    // ---- nucleotides: per rung, two bases + two phosphate beads ----
    const i0 = Math.ceil(dsMin / RISE);
    const i1 = Math.floor(dsMax / RISE);
    this.n = i1 - i0 + 1;
    const hash = (x: number) => {
      const v = Math.sin(x * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    // base identity per rung: 0 A-T, 1 T-A, 2 C-G, 3 G-C (seed rungs 0..5 spell CATTCA)
    const SEED = [2, 0, 1, 1, 2, 0];
    const rungDs = new Float32Array(this.n);
    const rungType = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const j = i0 + i;
      rungDs[i] = (j + 0.5) * RISE;
      rungType[i] = j >= 0 && j < 6 ? SEED[j] : Math.floor(hash(j) * 4);
    }

    this.rungDs = rungDs;
    this.rungType = rungType;
    // slabs (bases): 2 instances per rung
    {
      const box = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
      const g = new THREE.InstancedBufferGeometry();
      g.index = box.index;
      g.setAttribute('position', box.getAttribute('position'));
      g.setAttribute('normal', box.getAttribute('normal'));
      const inst = new Float32Array(this.n * 2 * 3);
      for (let i = 0; i < this.n; i++)
        for (let h = 0; h < 2; h++) {
          const o = (i * 2 + h) * 3;
          inst[o] = rungDs[i];
          inst[o + 1] = h;
          inst[o + 2] = rungType[i];
        }
      g.setAttribute('aBase', new THREE.InstancedBufferAttribute(inst, 3));
      g.instanceCount = this.n * 2;
      const m = new THREE.ShaderMaterial({
        uniforms: U,
        vertexShader: /* glsl */ `
          attribute vec3 aBase;
          ${FRAME_GLSL}
          varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vDs; varying float vPur; varying float vEnd;
          void main(){
            float ds = aBase.x; float h = aBase.y; float type = aBase.z;
            vec3 a = strandPos(ds, 0.0), b = strandPos(ds, 1.0);
            // purines (A, G) are long, pyrimidines (C, T) short; the pair meets off-centre
            bool firstIsPurine = (type < 0.5) || (type > 2.5);
            float split = firstIsPurine ? 0.56 : 0.44;
            vec3 p0 = h < 0.5 ? a : b;
            vec3 dir = h < 0.5 ? (b - a) : (a - b);
            float len = length(dir); dir /= len;
            float frac = h < 0.5 ? split : 1.0 - split;
            float L = len * frac - 0.035;
            vec3 P, T, N, B; axisAt(ds, P, T, N, B);
            vec3 up = normalize(T - dir*dot(T, dir));
            vec3 side = cross(dir, up);
            // local box: x along the base, y along the axis (thin), z across (wide, flat)
            vec3 lp = position;
            vec3 s3 = vec3(L, 0.035, 0.15 * helixR(ds)/uRadius);
            vec3 q = lp * s3;
            vec3 w = p0 + dir * (q.x + L*0.5 + 0.02) + up * q.y + side * q.z;
            vec3 nn = normalize(dir * normal.x / s3.x + up * normal.y / s3.y + side * normal.z / s3.z);
            vW = (modelMatrix * vec4(w, 1.0)).xyz; vN = nn; vO = lp; vDs = ds;
            vPur = (h < 0.5) == firstIsPurine ? 1.0 : 0.0;
            vEnd = lp.x + 0.5;
            gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${SHADE_GLSL}
          varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vDs; varying float vPur; varying float vEnd;
          void main(){
            float fr = uReveal - abs(vDs);
            if(fr < 0.0) discard;
            vec3 n = normalize(vN);
            float front = 1.0 - smoothstep(0.0, uFrontW, fr);
            // hatch across the slab; the inner tip (at the bond) glows
            float stripe = vO.z * 5.0 + 0.5;
            float tip = smoothstep(0.75, 1.0, vEnd);
            vec3 col = shade(n, vW, stripe, tip * tip * (0.6 + 0.6*vPur) + front*front*front*1.4 + uFlash*0.5, 0.7);
            gl_FragColor = vec4(fogIt(col, vW), 1.0);
          }`,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.mats.push(m);
    }

    // phosphate beads + hydrogen-bond dots: spheres, instanced
    {
      const sph = new THREE.IcosahedronGeometry(1, 3);
      const g = new THREE.InstancedBufferGeometry();
      g.index = sph.index;
      g.setAttribute('position', sph.getAttribute('position'));
      g.setAttribute('normal', sph.getAttribute('normal'));
      // kind 0/1: bead on strand 0/1; kind 2..3: bond dots
      const inst = new Float32Array(this.n * 4 * 3);
      for (let i = 0; i < this.n; i++)
        for (let k = 0; k < 4; k++) {
          const o = (i * 4 + k) * 3;
          inst[o] = rungDs[i];
          inst[o + 1] = k;
          inst[o + 2] = rungType[i];
        }
      g.setAttribute('aBead', new THREE.InstancedBufferAttribute(inst, 3));
      g.instanceCount = this.n * 4;
      const m = new THREE.ShaderMaterial({
        uniforms: U,
        vertexShader: /* glsl */ `
          attribute vec3 aBead;
          ${FRAME_GLSL}
          varying vec3 vW; varying vec3 vN; varying float vDs; varying float vKind;
          void main(){
            float ds = aBead.x; float k = aBead.y; float type = aBead.z;
            vec3 a = strandPos(ds, 0.0), b = strandPos(ds, 1.0);
            vec3 c; float r;
            if(k < 1.5){
              c = k < 0.5 ? a : b;
              r = 0.085 * helixR(ds)/uRadius;
            } else {
              bool firstIsPurine = (type < 0.5) || (type > 2.5);
              float split = firstIsPurine ? 0.56 : 0.44;
              vec3 P, T, N, B; axisAt(ds, P, T, N, B);
              vec3 mid = mix(a, b, split);
              // A-T has two bonds, G-C three; draw two dots offset along the slab width
              vec3 dir = normalize(b - a);
              vec3 up = normalize(T - dir*dot(T, dir));
              vec3 side = cross(dir, up);
              c = mid + side * (k < 2.5 ? -0.045 : 0.045) * helixR(ds)/uRadius;
              r = 0.018 * helixR(ds)/uRadius;
            }
            vec3 w = c + normal * r;
            vW = (modelMatrix * vec4(w, 1.0)).xyz; vN = normal; vDs = ds; vKind = k;
            gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${SHADE_GLSL}
          varying vec3 vW; varying vec3 vN; varying float vDs; varying float vKind;
          void main(){
            float fr = uReveal - abs(vDs);
            if(fr < 0.0) discard;
            vec3 n = normalize(vN);
            float front = 1.0 - smoothstep(0.0, uFrontW, fr);
            vec3 col;
            if(vKind > 1.5){
              col = uGlowCol * (3.5 + 4.0*front) * uGlow + vec3(0.6, 0.8, 1.0) * uFlash;
            } else {
              vec3 lp = n;
              col = shade(n, vW, lp.y * 6.0 + 0.5, front*front*front*1.6 + uFlash, 1.4);
            }
            gl_FragColor = vec4(fogIt(col, vW), 1.0);
          }`,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.mats.push(m);
    }
  }

  update(p: Partial<HelixParams>) {
    const U = this.uniforms;
    if (p.phase !== undefined) U.uPhase.value = p.phase;
    if (p.reveal !== undefined) U.uReveal.value = p.reveal;
    if (p.frontW !== undefined) U.uFrontW.value = p.frontW;
    if (p.glow !== undefined) U.uGlow.value = p.glow;
    if (p.flash !== undefined) U.uFlash.value = p.flash;
    if (p.time !== undefined) U.uTime.value = p.time;
    if (p.bright !== undefined) U.uBright.value = p.bright;
  }
}

/**
 * The letters of the helix: a glyph point on each base (A, C, G, T), so the
 * camera can "read" the strand as it flies along it.
 */
export class HelixLetters {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor(h: Helix, lens: Record<string, THREE.IUniform>, atlas: { tex: THREE.Texture; cols: number; rows: number }) {
    const n = h.n;
    const inst = new Float32Array(n * 2 * 3);
    // atlas order: A C G T
    const pair: [number, number][] = [
      [0, 3],
      [3, 0],
      [1, 2],
      [2, 1],
    ];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 2; k++) {
        const o = (i * 2 + k) * 3;
        inst[o] = h.rungDs[i];
        inst[o + 1] = k;
        inst[o + 2] = pair[h.rungType[i]][k];
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(inst, 3));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...h.uniforms, ...lens, uAtlas: { value: atlas.tex }, uGrid: { value: new THREE.Vector2(atlas.cols, atlas.rows) }, uAmt: { value: 0 } },
      vertexShader: /* glsl */ `
        ${FRAME_GLSL}
        uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH, uReveal, uAmt;
        varying vec4 vCol; varying float vSoft; varying float vGlyph; varying float vSize;
        void main(){
          float ds = position.x; float k = position.y;
          vec3 a = strandPos(ds, 0.0), b = strandPos(ds, 1.0);
          vec3 P, T, N, B; axisAt(ds, P, T, N, B);
          vec3 p = (k < 0.5 ? mix(a, b, 0.3) : mix(a, b, 0.7)) + T * 0.06 * helixR(ds)/uRadius;
          vec4 mv = uBaseView * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = 0.1 * helixR(ds)/uRadius * uBaseProj[1][1] * uPxH * 0.5 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 128.0);
          float energy = clamp((core*core)/(size*size), 0.02, 1.0);
          float vis = step(abs(ds), uReveal) * uAmt;
          vCol = vec4(vec3(0.35, 0.65, 1.7) * 2.2 * energy, vis);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vSize = size; vGlyph = position.z;
          if(z < 0.15 || vis < 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform vec2 uGrid;
        varying vec4 vCol; varying float vSoft; varying float vGlyph; varying float vSize;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0;
          float disc = (1.0 - smoothstep(0.8, 1.0, r)) * 0.25;
          vec2 cell = vec2(mod(vGlyph, uGrid.x), floor(vGlyph / uGrid.x));
          vec2 uv = (cell + gl_PointCoord) / uGrid;
          float gl = texture2D(uAtlas, vec2(uv.x, 1.0 - uv.y)).a;
          float shape = mix(gl, disc, vSoft);
          gl_FragColor = vec4(vCol.rgb * shape * vCol.a, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
}
