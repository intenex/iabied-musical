import * as THREE from 'three';
import { CURVE_GLSL } from './v2-curve.ts';
import { STRAND_OFF } from './v2-helix.ts';
import { sampleChild, PART, NAVEL } from './v2-childsdf.ts';
import type { Atlas } from './v2-atlas.ts';

/**
 * THE CHILD WE CAN'T READ: ~100k letters (A, C, G, T) that peel off the
 * helix and fly into a curled fetus, landing on engraved contour lines so the
 * body reads as a lit, sculpted form: bright where the key light falls,
 * vanishing into shadow, a Cherenkov rim from behind. Up close each point is
 * a legible letter; the face never resolves. Later every point snaps to a
 * grid cell (the child becomes a lattice of numbers).
 *
 * Points draw their own bokeh (cin.lensUniforms) so they defocus smoothly.
 * Everything is a pure function of uTime.
 */

export interface ChildParams {
  time: number;
  /** assembly: departure window start, spread (s), flight time (s) */
  a0: number;
  spread: number;
  fly: number;
  /** lattice snap: start, spread, and how far along the dissolve into numbers is */
  l0: number;
  lSpread: number;
  gridH: number;
  /** bone bloom (kind) and red flicker (wrong) */
  kind: number;
  wrong: number;
  wrongY: number;
  /** heartbeat pulse 0..1 */
  pulse: number;
  bright: number;
  /** scramble amount for glyphs (the face never settles) */
  scramble: number;
}

const ORDER: Record<number, [number, number]> = {
  // part -> [start, span] within the 0..1 assembly order: torso from the navel out, then head, arms, legs
  [PART.torso]: [0.0, 0.42],
  [PART.head]: [0.26, 0.5],
  [PART.armL]: [0.48, 0.3],
  [PART.armR]: [0.52, 0.3],
  [PART.legL]: [0.58, 0.36],
  [PART.legR]: [0.62, 0.36],
};

export class ChildCloud {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  readonly count: number;
  readonly model = new THREE.Matrix4();
  readonly scale: number;
  readonly local: Float32Array;

  constructor(
    lens: Record<string, THREE.IUniform>,
    helixU: Record<string, THREE.IUniform>,
    atlas: Atlas,
    opts: { position: THREE.Vector3; quat: THREE.Quaternion; scale: number; srcDs: [number, number] },
  ) {
    const S = sampleChild({});
    this.count = S.count;
    this.local = S.pos;
    this.scale = opts.scale;
    this.model.compose(opts.position, opts.quat, new THREE.Vector3(opts.scale, opts.scale, opts.scale));
    const n = S.count;
    const hash = (x: number) => {
      const v = Math.sin(x * 12.9898 + 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const info = new Float32Array(n * 4);
    const src = new Float32Array(n * 2);
    const order = new Float32Array(n * 2);
    // distance from each part's root, for "limb by limb" growth
    const roots: Record<number, THREE.Vector3> = {
      [PART.torso]: NAVEL,
      [PART.head]: new THREE.Vector3(0, 0.95, 0.1),
      [PART.armL]: new THREE.Vector3(-0.36, 0.62, 0.02),
      [PART.armR]: new THREE.Vector3(0.36, 0.62, 0.02),
      [PART.legL]: new THREE.Vector3(-0.27, -0.62, 0.08),
      [PART.legR]: new THREE.Vector3(0.27, -0.62, 0.08),
    };
    const maxD: Record<number, number> = { 0: 1.6, 1: 1.4, 2: 1.0, 3: 1.0, 4: 1.5, 5: 1.5 };
    const P = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const part = S.part[i];
      const h1 = hash(i + 0.1);
      const h2 = hash(i * 1.7 + 3.3);
      const h3 = hash(i * 2.3 + 7.7);
      info[i * 4] = part;
      info[i * 4 + 1] = S.line[i];
      info[i * 4 + 2] = h1;
      info[i * 4 + 3] = Math.floor(h2 * 4);
      src[i * 2] = opts.srcDs[0] + (opts.srcDs[1] - opts.srcDs[0]) * Math.pow(h3, 0.7);
      src[i * 2 + 1] = h2 < 0.5 ? 0 : 1;
      P.set(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]);
      const [o0, span] = ORDER[part];
      const d = Math.min(1, P.distanceTo(roots[part]) / maxD[part]);
      order[i * 2] = Math.min(1, o0 + span * (0.85 * d + 0.15 * h1));
      // lattice order: a sweep from the crown down, with jitter
      order[i * 2 + 1] = THREE.MathUtils.clamp((2.0 - P.y) / 3.4 + (h2 - 0.5) * 0.12, 0, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(S.pos, 3));
    g.setAttribute('aNrm', new THREE.BufferAttribute(S.nrm, 3));
    g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
    g.setAttribute('aSrc', new THREE.BufferAttribute(src, 2));
    g.setAttribute('aOrder', new THREE.BufferAttribute(order, 2));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...lens,
        uCurve: helixU.uCurve,
        uCurveN: helixU.uCurveN,
        uCurveRows: helixU.uCurveRows,
        uLen: helixU.uLen,
        uS0: helixU.uS0,
        uPitch: helixU.uPitch,
        uRadius: helixU.uRadius,
        uTaperS: helixU.uTaperS,
        uTaperR: helixU.uTaperR,
        uPhase: helixU.uPhase,
        uModel: { value: this.model },
        uScale: { value: opts.scale },
        uTime: { value: 0 },
        uA0: { value: 1e9 },
        uSpread: { value: 1 },
        uFly: { value: 0.6 },
        uL0: { value: 1e9 },
        uLSpread: { value: 1 },
        uGridH: { value: 0.25 },
        uKind: { value: 0 },
        uWrong: { value: 0 },
        uWrongY: { value: 0 },
        uPulse: { value: 0 },
        uBright: { value: 1 },
        uScramble: { value: 0 },
        uKey: { value: new THREE.Vector3(-0.6, 0.7, 0.4).normalize() },
        uAtlas: { value: atlas.tex },
        uGrid: { value: new THREE.Vector2(atlas.cols, atlas.rows) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aNrm; attribute vec4 aInfo; attribute vec2 aSrc; attribute vec2 aOrder;
        uniform mat4 uBaseView, uBaseProj, uModel;
        uniform float uFocus, uCoC, uPxH, uScale, uTime, uA0, uSpread, uFly, uL0, uLSpread, uGridH;
        uniform float uKind, uWrong, uWrongY, uPulse, uBright, uScramble;
        uniform float uLen, uS0, uPitch, uPhase, uRadius, uTaperS, uTaperR;
        uniform vec3 uKey;
        ${CURVE_GLSL}
        float helixR(float ds){ return uRadius * mix(1.0, uTaperR, smoothstep(uTaperS, uTaperS + 3.0, ds)); }
        vec3 strandPos(float ds, float strand){
          vec3 P, T, N; curveAt(1.0, uLen, uS0 + ds, P, T, N);
          vec3 B = cross(T, N);
          float th = -(6.2831853 * ds / uPitch + uPhase) + strand * ${STRAND_OFF.toFixed(6)};
          return P + (cos(th)*B + sin(th)*N) * helixR(ds);
        }
        varying vec4 vCol; varying float vSoft; varying float vGlyph; varying float vSize;
        float h11(float x){ return fract(sin(x*12.9898)*43758.5453); }
        void main(){
          float seed = aInfo.z;
          vec3 body = (uModel * vec4(position, 1.0)).xyz;
          vec3 nrm = normalize(mat3(uModel) * aNrm);
          // breathing and a heartbeat swell
          body += nrm * uScale * (0.004*sin(uTime*2.1 + position.y*3.0) + 0.012*uPulse*exp(-length(position - vec3(0.0, 0.3, 0.25))*2.0));
          // flight from the helix
          float td = uA0 + aOrder.x * uSpread;
          float f = clamp((uTime - td) / uFly, 0.0, 1.0);
          float fe = f*f*(3.0 - 2.0*f);
          vec3 sp = strandPos(aSrc.x, aSrc.y);
          vec3 mid = mix(sp, body, 0.5);
          vec3 d = body - sp; float L = length(d);
          vec3 sw = normalize(cross(d, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.3, 0.0));
          float ang = seed * 6.2831853;
          vec3 ctrl = mid + (sw*cos(ang) + vec3(0.0, 1.0, 0.0)*sin(ang)*0.6) * L * 0.2;
          vec3 p = mix(mix(sp, ctrl, fe), mix(ctrl, body, fe), fe);
          // lattice snap: every point collapses onto its grid cell
          float tl = uL0 + aOrder.y * uLSpread;
          float lf = clamp((uTime - tl) / 0.5, 0.0, 1.0);
          float le = lf*lf*(3.0 - 2.0*lf);
          vec3 cellP = (floor(body / uGridH) + 0.5) * uGridH;
          p = mix(p, cellP, le * 0.85);
          vec4 mv = uBaseView * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          // lighting: lines thicken in the key light, vanish in shadow
          vec3 V = normalize(-(mv.xyz));
          vec3 nV = normalize(mat3(uBaseView) * nrm);
          float facing = dot(nV, V);
          float lit = clamp(dot(nrm, uKey), 0.0, 1.0);
          float wrapL = clamp(dot(nrm, uKey)*0.5 + 0.5, 0.0, 1.0);
          float rim = pow(max(1.0 - abs(facing), 0.0), 4.0);
          vec3 bone = vec3(0.93, 0.89, 0.82);
          vec3 cher = vec3(0.3, 0.58, 1.6);
          vec3 col = bone * (0.02 + 1.7*lit*lit + 0.05*wrapL) + cher * rim * 0.6 * (0.3 + 0.7*(1.0 - lit));
          col *= mix(0.12, 1.0, smoothstep(-0.25, 0.2, facing));
          // kind: a warm bone bloom; wrong: a red band sweeping through
          col *= 1.0 + uKind * 0.9;
          col += vec3(1.0, 0.8, 0.6) * uKind * 0.25 * (0.3 + lit);
          float band = exp(-pow((position.y - uWrongY) * 3.0, 2.0));
          col = mix(col, vec3(2.4, 0.2, 0.12) * (0.4 + lit), clamp(uWrong * band, 0.0, 1.0));
          // in flight: a Cherenkov streak; arrival flash
          float fly = f > 0.0 && f < 1.0 ? 1.0 : 0.0;
          col = mix(col, cher * 0.7, fly * (1.0 - fe*0.5));
          col += cher * 1.5 * exp(-max(0.0, uTime - td - uFly) * 10.0) * step(1.0, f);
          col *= uBright;
          float alive = step(0.0001, f);
          // lattice: the letters become numbers, cooled to Cherenkov
          col = mix(col, mix(cher * 0.9, bone * 1.2, step(0.8, seed)) * (0.35 + 0.9*lit + 0.3*rim), le);
          col *= 1.0 + 2.5 * exp(-max(0.0, uTime - tl) * 6.0) * step(tl, uTime);
          float a = alive;
          float core = uScale * 0.0055 * uBaseProj[1][1] * uPxH * 0.5 / z * (0.8 + 0.5*lit);
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 64.0);
          float energy = clamp((core*core)/(size*size), 0.02, 1.0);
          vCol = vec4(col * energy, a);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vSize = size;
          // glyph: settled letters hold; the face (and flight) scramble
          float face = smoothstep(0.35, 0.05, length(position - vec3(0.0, 1.05, 0.62)));
          float scr = max(fly, max(face, uScramble));
          float g = aInfo.w;
          if(scr > 0.0) g = floor(h11(seed*91.0 + floor(uTime*18.0 + seed*7.0)) * 4.0);
          if(le > 0.5) g = 4.0 + floor(h11(seed*37.0 + floor(uTime*3.0 + seed*5.0)) * 10.0);
          vGlyph = g;
          if(z < 0.2 || a < 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform vec2 uGrid;
        varying vec4 vCol; varying float vSoft; varying float vGlyph; varying float vSize;
        void main(){
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c) * 2.0;
          if(r > 1.0) discard;
          float disc = mix(1.0 - r*r, 0.9 + 0.1*smoothstep(0.6, 0.95, r), vSoft) * (1.0 - smoothstep(0.85, 1.0, r));
          // letters once they are big enough to read
          float gl = 0.0;
          if(vSize > 3.5 && vSoft < 0.5){
            vec2 cell = vec2(mod(vGlyph, uGrid.x), floor(vGlyph / uGrid.x));
            vec2 uv = (cell + gl_PointCoord) / uGrid;
            gl = texture2D(uAtlas, vec2(uv.x, 1.0 - uv.y)).a;
          }
          float k = smoothstep(3.5, 8.0, vSize) * (1.0 - vSoft*2.0);
          float shape = mix(disc, gl * 1.6, clamp(k, 0.0, 1.0));
          gl_FragColor = vec4(vCol.rgb * shape * vCol.a, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }

  update(p: Partial<ChildParams>) {
    const u = this.mat.uniforms;
    if (p.time !== undefined) u.uTime.value = p.time;
    if (p.a0 !== undefined) u.uA0.value = p.a0;
    if (p.spread !== undefined) u.uSpread.value = p.spread;
    if (p.fly !== undefined) u.uFly.value = p.fly;
    if (p.l0 !== undefined) u.uL0.value = p.l0;
    if (p.lSpread !== undefined) u.uLSpread.value = p.lSpread;
    if (p.gridH !== undefined) u.uGridH.value = p.gridH;
    if (p.kind !== undefined) u.uKind.value = p.kind;
    if (p.wrong !== undefined) u.uWrong.value = p.wrong;
    if (p.wrongY !== undefined) u.uWrongY.value = p.wrongY;
    if (p.pulse !== undefined) u.uPulse.value = p.pulse;
    if (p.bright !== undefined) u.uBright.value = p.bright;
    if (p.scramble !== undefined) u.uScramble.value = p.scramble;
  }

  /** world position of a point in the child's local frame */
  world(local: THREE.Vector3Like) {
    return new THREE.Vector3(local.x, local.y, local.z).applyMatrix4(this.model);
  }
}
