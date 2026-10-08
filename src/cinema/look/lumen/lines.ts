import * as THREE from 'three';
import type { Cinema } from '../../cinema.ts';

/**
 * LUMEN LINES: glowing strokes of light, rebuilt every sub-frame from CPU
 * polylines and drawn in one call (plus one for the table-top reflection).
 *
 * A stroke is a 3D polyline. The vertex shader projects each point and its
 * neighbours and extrudes a ribbon across the screen-space tangent, so a line
 * has a constant width in pixels that grows a little with magnification
 * (`magK`: 0 = pure pen width, 1 = a world-sized tube). The fragment shader
 * draws a crisp white-hot core with an analytic 1-px edge plus a tight halo
 * (the post bloom adds the wide glow). Ends get round caps; a single point is
 * a dot (window lights, catchlights).
 *
 * Depth of field happens in the shader, not through the lens jitter: each
 * vertex knows its circle of confusion and the line widens and dims with it
 * (energy kept), so thin bright lines never break into stepped copies at 2–4
 * samples. Keep `cin.lens.aperture = 0` and set `LumenLines.aperture`.
 *
 * Lines test depth against the invisible occluder proxies (forms.ts) with a
 * small pull toward the camera (`bias`, metres), which is what gives the
 * drawing hidden-line removal.
 *
 * The reflection draw mirrors every stroke in the plane y = planeY and keeps
 * only the fragments seen through the table top's rounded rectangle, fading
 * with height above the top: a glossy black table.
 *
 * API
 *   const L = new LumenLines(cin, { maxVerts })
 *   L.begin()
 *   L.stroke(pts, n, style, perPointWidth?, perPointColor?)   pts = flat xyz
 *   L.dot(p, width, color)
 *   L.end()                       uploads; meshes L.main / L.mirror are in L.group
 */

export interface StrokeStyle {
  /** core width in design px (short side = 1080) at the reference magnification */
  width: number;
  /** linear HDR colour (intensity baked in) */
  color: THREE.ColorRepresentation | [number, number, number];
  /** brightness multiplier on color */
  intensity?: number;
  /** fraction of the length that tapers at the start and at the end */
  taper?: [number, number];
  /** width factor at a tapered tip */
  tip?: number;
  /** halo amount (0 = none, 1 = default) */
  glow?: number;
  /** draw-on: only the first `draw` (0..1) of the length is shown, with a bright pen head */
  draw?: number;
  /** this stroke's delay in a batch-wide shader reveal (0..1; default: hashed per stroke) */
  delay?: number;
}

const hashSeq = (n: number) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

const STRIDE = 19;
const _c = new THREE.Color();

const VERT = /* glsl */ `
attribute vec3 aPrev;
attribute vec3 aNext;
attribute vec4 aSide;   // side, cap, width(px), glow
attribute vec4 aColor;  // rgb, kind (0 line, 1 dot)
attribute vec2 aRev;    // 0..1 along the stroke, the stroke's draw-on delay 0..1
uniform vec2 uRes;
uniform float uBlueMix;
uniform vec3 uBlue;
uniform vec3 uBlueOrigin;
uniform float uBlueRadius;
uniform float uScale, uMagRef, uMagK, uAperture, uFocus, uBias, uReflect, uPlaneY, uWidthMul;
varying vec2 vUv;
varying float vCore;
varying float vBlur;
varying float vGlow;
varying vec3 vCol;
varying float vKind;
varying vec3 vWorld;
varying vec2 vRev;

vec3 refl(vec3 p){ if(uReflect > 0.5) p.y = 2.0 * uPlaneY - p.y; return p; }
vec2 toPx(vec4 c){ return (c.xy / max(c.w, 1e-4)) * 0.5 * uRes; }

void main(){
  vec3 P = refl(position);
  vec3 Pp = refl(aPrev);
  vec3 Pn = refl(aNext);
  vWorld = P;
  vec4 vp = viewMatrix * vec4(P, 1.0);
  float z = max(-vp.z, 0.02);
  vec4 c = projectionMatrix * vp;
  vec4 cp = projectionMatrix * viewMatrix * vec4(Pp, 1.0);
  vec4 cn = projectionMatrix * viewMatrix * vec4(Pn, 1.0);
  vec2 s = toPx(c), sp = toPx(cp), sn = toPx(cn);
  vec2 d = sn - sp;
  if (dot(d, d) < 1e-8) d = vec2(1.0, 0.0);
  vec2 dir = normalize(d);
  vec2 nrm = vec2(-dir.y, dir.x);
  // pixels per world unit at this depth
  float mag = projectionMatrix[1][1] * 0.5 * uRes.y / z;
  float core = aSide.z * uScale * uWidthMul * pow(max(mag, 1.0) / uMagRef, uMagK);
  float blur = uAperture * abs(1.0 / z - 1.0 / uFocus) * projectionMatrix[1][1] * 0.5 * uRes.y;
  float kind = aColor.a;
  // energy: a line spreads over its width, a dot over its area
  float keep = max(core, 0.6) / (max(core, 0.6) + blur);
  if (kind > 0.5) keep = pow(keep, 1.25);
  if (uReflect > 0.5) { blur += 1.5 + 0.06 * core; keep *= 0.75; }
  core = max(core, 0.6);
  float halo = aSide.w * (core * 1.4 + 2.5);
  float half_ = core * 0.5 + blur * 0.5 + halo + 1.5;
  vec2 off = nrm * aSide.x * half_ + dir * aSide.y * half_;
  c.xy += off / (0.5 * uRes) * c.w;
  // pull toward the camera for the depth test against occluders
  vec4 cb = projectionMatrix * vec4(vp.xyz * ((z - uBias) / z), 1.0);
  c.z = cb.z / cb.w * c.w;
  gl_Position = c;
  vUv = vec2(aSide.y, aSide.x) * half_;
  vCore = core * 0.5;
  vBlur = blur;
  vGlow = aSide.w;
  vec3 col = aColor.rgb;
  // Act II: the room's lines take on the screens' blue (luminance kept)
  if (uBlueMix > 0.0) {
    // the blue spreads out from the screen: everything inside uBlueRadius has taken it on
    float reach = 1.0 - smoothstep(uBlueRadius - 0.7, uBlueRadius + 0.7, distance(P, uBlueOrigin));
    col = mix(col, uBlue * (dot(col, vec3(0.299, 0.587, 0.114)) * 1.35 + 0.01), uBlueMix * reach);
  }
  vCol = col * keep;
  vKind = kind;
  vRev = aRev;
}`;

const FRAG = /* glsl */ `
uniform float uReflect, uPlaneY, uHot, uHalo, uMirrorFall;
uniform vec4 uRect;      // table top: centre x, centre z, half x, half z
uniform float uRectR;    // corner radius
uniform vec3 uCam;
uniform float uReveal;
varying vec2 vUv;
varying float vCore;
varying float vBlur;
varying float vGlow;
varying vec3 vCol;
varying float vKind;
varying vec3 vWorld;
varying vec2 vRev;
void main(){
  float fade = 1.0;
  float pen = 0.0;
  if (uReveal < 1.0) {
    // draw-on: each stroke grows from its start, strokes staggered by their delay, a hot pen head
    float p = clamp((uReveal - vRev.y * 0.45) / 0.55, 0.0, 1.0);
    if (p <= 0.0 || vRev.x > p) discard;
    pen = p < 1.0 ? exp(-pow((p - vRev.x) * 28.0, 2.0)) : 0.0;
  }
  if (uReflect > 0.5) {
    // the mirrored point lies below the table: keep it only where the eye ray crosses the top inside the rect
    float below = uPlaneY - vWorld.y;
    if (below < 0.0) discard;
    vec3 rd = vWorld - uCam;
    float tt = (uPlaneY - uCam.y) / rd.y;
    if (tt <= 0.0 || tt >= 1.0) discard;
    vec3 hit = uCam + rd * tt;
    vec2 q = abs(hit.xz - uRect.xy) - uRect.zw + uRectR;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRectR;
    if (sd > 0.0) discard;
    fade = smoothstep(0.0, -0.025, sd) * exp(-below * uMirrorFall);
  }
  float d = length(vUv);
  float r = vCore + vBlur * 0.5;
  float aa = 0.75 + vBlur * 0.35;
  float core = 1.0 - smoothstep(r - aa, r + aa, d);
  // a defocused dot reads as a bokeh disc: flat with a faint brighter rim
  if (vKind > 0.5 && vBlur > 2.0) core *= 0.8 + 0.35 * smoothstep(r * 0.55, r, d);
  float hw = vCore * 2.2 + 2.0 + vBlur * 0.6;
  float halo = exp(-(d * d) / (hw * hw)) * vGlow * uHalo;
  vec3 hot = mix(vCol, vec3(dot(vCol, vec3(0.3333))), 0.55) * uHot;
  // the white-hot centre: only when sharp (a blurred line is just its colour)
  float centre = core * (1.0 - smoothstep(0.0, r * 0.9 + 0.5, d)) * (vCore / (vCore + vBlur));
  vec3 col = vCol * core + hot * centre + vCol * halo;
  col *= 1.0 + pen * 3.0;
  gl_FragColor = vec4(col * fade, 0.0);
}`;

export interface LumenLinesOpts {
  maxVerts?: number;
  /** render order of the main draw (the mirror draws at mirrorOrder) */
  order?: number;
  mirrorOrder?: number;
  /** no mirror draw */
  noMirror?: boolean;
}

export class LumenLines {
  readonly group = new THREE.Group();
  readonly main: THREE.Mesh;
  readonly mirror: THREE.Mesh | null;
  readonly geom = new THREE.BufferGeometry();
  private data: Float32Array;
  private index: Uint32Array;
  private ibuf: THREE.BufferAttribute;
  private ib: THREE.InterleavedBuffer;
  private nv = 0;
  private ni = 0;
  private max: number;
  readonly uniforms: Record<string, THREE.IUniform>;
  readonly mirrorUniforms: Record<string, THREE.IUniform>;
  /** virtual aperture (metres) for the shader depth of field */
  aperture = 0;
  /** scratch for per-stroke processing */
  private tmpW = new Float32Array(4096);
  private tmpL = new Float32Array(4096);

  constructor(readonly cin: Cinema, o: LumenLinesOpts = {}) {
    this.max = o.maxVerts ?? 200000;
    this.data = new Float32Array(this.max * STRIDE);
    this.index = new Uint32Array(this.max * 3);
    this.ib = new THREE.InterleavedBuffer(this.data, STRIDE);
    this.ib.setUsage(THREE.DynamicDrawUsage);
    this.geom.setAttribute('position', new THREE.InterleavedBufferAttribute(this.ib, 3, 0));
    this.geom.setAttribute('aPrev', new THREE.InterleavedBufferAttribute(this.ib, 3, 3));
    this.geom.setAttribute('aNext', new THREE.InterleavedBufferAttribute(this.ib, 3, 6));
    this.geom.setAttribute('aSide', new THREE.InterleavedBufferAttribute(this.ib, 4, 9));
    this.geom.setAttribute('aColor', new THREE.InterleavedBufferAttribute(this.ib, 4, 13));
    this.geom.setAttribute('aRev', new THREE.InterleavedBufferAttribute(this.ib, 2, 17));
    this.ibuf = new THREE.BufferAttribute(this.index, 1);
    this.ibuf.setUsage(THREE.DynamicDrawUsage);
    this.geom.setIndex(this.ibuf);
    this.geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const mk = (reflect: number) => {
      const u: Record<string, THREE.IUniform> = {
        uRes: { value: new THREE.Vector2(1920, 1080) },
        uScale: { value: 1 },
        uMagRef: { value: 520 },
        uMagK: { value: 0.32 },
        uAperture: { value: 0 },
        uFocus: { value: 3 },
        uBias: { value: 0.008 },
        uReflect: { value: reflect },
        uPlaneY: { value: 0.75 },
        uWidthMul: { value: 1 },
        uHot: { value: 1.35 },
        uHalo: { value: 0.14 },
        uRect: { value: new THREE.Vector4(0, 0, 0.5, 0.5) },
        uRectR: { value: 0.05 },
        uCam: { value: new THREE.Vector3() },
        uReveal: { value: 1 },
        uMirrorFall: { value: 2.6 },
        uBlueMix: { value: 0 },
        uBlue: { value: new THREE.Vector3(0.047, 0.198, 1.0) },
        uBlueOrigin: { value: new THREE.Vector3() },
        uBlueRadius: { value: 100 },
      };
      const m = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: u,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendEquation: THREE.AddEquation,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.geom, m);
      mesh.frustumCulled = false;
      return { mesh, u };
    };
    const a = mk(0);
    this.main = a.mesh;
    this.uniforms = a.u;
    this.main.renderOrder = o.order ?? 50;
    this.group.add(this.main);
    if (!o.noMirror) {
      const b = mk(1);
      this.mirror = b.mesh;
      this.mirrorUniforms = b.u;
      this.mirror.renderOrder = o.mirrorOrder ?? 10;
      this.group.add(this.mirror);
    } else {
      this.mirror = null;
      this.mirrorUniforms = {};
    }
  }

  /** the table top the mirror shows through (rounded rect in xz at height y) */
  setMirror(y: number, cx: number, cz: number, hx: number, hz: number, r: number) {
    for (const u of [this.uniforms, this.mirrorUniforms]) {
      if (!u.uPlaneY) continue;
      u.uPlaneY.value = y;
      (u.uRect.value as THREE.Vector4).set(cx, cz, hx, hz);
      u.uRectR.value = r;
    }
  }

  /** how fast the table's reflection fades with height above the top (1/m) */
  set mirrorFall(k: number) {
    if (this.mirrorUniforms.uMirrorFall) this.mirrorUniforms.uMirrorFall.value = k;
  }

  /** per sub-frame: resolution, lens and camera uniforms */
  sync() {
    const cin = this.cin;
    for (const u of [this.uniforms, this.mirrorUniforms]) {
      if (!u.uRes) continue;
      (u.uRes.value as THREE.Vector2).set(cin.pxW, cin.pxH);
      u.uScale.value = cin.scale;
      u.uAperture.value = this.aperture;
      u.uFocus.value = cin.lens.focus;
      (u.uCam.value as THREE.Vector3).copy(cin.camera.position);
    }
  }

  begin() {
    this.nv = 0;
    this.ni = 0;
    this.seq = 0;
  }

  private col(c: StrokeStyle['color'], k: number): [number, number, number] {
    if (Array.isArray(c)) return [c[0] * k, c[1] * k, c[2] * k];
    _c.set(c as THREE.ColorRepresentation);
    return [_c.r * k, _c.g * k, _c.b * k];
  }

  private curU = 0;
  private curDelay = 0;
  private seq = 0;
  /** the draw-on spreads out from here (the screen: its light finds the room), over revealRadius m */
  revealOrigin: THREE.Vector3 | null = null;
  revealRadius = 4.5;
  /** draw-on progress 0..1 for every line in this batch (1 = fully drawn) */
  set reveal(r: number) {
    this.uniforms.uReveal.value = r;
    if (this.mirrorUniforms.uReveal) this.mirrorUniforms.uReveal.value = r;
  }
  /** 0..1 how much of the screens' blue the lines take on, within `radius` of `origin` */
  setBlue(k: number, origin?: THREE.Vector3Like, radius = 100) {
    for (const u of [this.uniforms, this.mirrorUniforms]) {
      if (!u.uBlueMix) continue;
      u.uBlueMix.value = k;
      if (origin) (u.uBlueOrigin.value as THREE.Vector3).set(origin.x, origin.y, origin.z);
      u.uBlueRadius.value = radius;
    }
  }

  private put(px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, side: number, cap: number, w: number, glow: number, r: number, g: number, b: number, kind: number) {
    const o = this.nv * STRIDE;
    const D = this.data;
    D[o + 17] = this.curU;
    D[o + 18] = this.curDelay;
    D[o] = px; D[o + 1] = py; D[o + 2] = pz;
    D[o + 3] = ax; D[o + 4] = ay; D[o + 5] = az;
    D[o + 6] = bx; D[o + 7] = by; D[o + 8] = bz;
    D[o + 9] = side; D[o + 10] = cap; D[o + 11] = w; D[o + 12] = glow;
    D[o + 13] = r; D[o + 14] = g; D[o + 15] = b; D[o + 16] = kind;
    this.nv++;
  }

  /**
   * A stroke through n points (flat xyz). perW: width multiplier per point;
   * perC: flat rgb per point (multiplies the style colour).
   */
  stroke(pts: ArrayLike<number>, n: number, st: StrokeStyle, perW?: ArrayLike<number> | null, perC?: ArrayLike<number> | null) {
    if (n < 2) return;
    const draw = st.draw ?? 1;
    if (draw <= 0) return;
    if (this.nv + (n + 3) * 2 > this.max) return;
    const [cr, cg, cb] = this.col(st.color, st.intensity ?? 1);
    const glow = st.glow ?? 1;
    const ta = st.taper?.[0] ?? 0;
    const tb = st.taper?.[1] ?? 0;
    const tip = st.tip ?? 0.12;
    // arc length
    if (this.tmpL.length < n) {
      this.tmpL = new Float32Array(n * 2);
      this.tmpW = new Float32Array(n * 2);
    }
    const L = this.tmpL;
    L[0] = 0;
    for (let i = 1; i < n; i++) {
      const dx = pts[i * 3] - pts[i * 3 - 3];
      const dy = pts[i * 3 + 1] - pts[i * 3 - 2];
      const dz = pts[i * 3 + 2] - pts[i * 3 - 1];
      L[i] = L[i - 1] + Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
    const total = L[n - 1] || 1;
    // draw-on: cut at draw * total
    let m = n;
    let endX = 0, endY = 0, endZ = 0, cut = false;
    if (draw < 1) {
      const lim = draw * total;
      m = 1;
      while (m < n && L[m] <= lim) m++;
      if (m < n) {
        const f = (lim - L[m - 1]) / Math.max(1e-9, L[m] - L[m - 1]);
        endX = pts[(m - 1) * 3] + (pts[m * 3] - pts[(m - 1) * 3]) * f;
        endY = pts[(m - 1) * 3 + 1] + (pts[m * 3 + 1] - pts[(m - 1) * 3 + 1]) * f;
        endZ = pts[(m - 1) * 3 + 2] + (pts[m * 3 + 2] - pts[(m - 1) * 3 + 2]) * f;
        cut = true;
      }
    }
    const cnt = cut ? m + 1 : m;
    if (cnt < 2) return;
    const W = this.tmpW;
    const px = (i: number) => (cut && i === cnt - 1 ? endX : pts[i * 3]);
    const py = (i: number) => (cut && i === cnt - 1 ? endY : pts[i * 3 + 1]);
    const pz = (i: number) => (cut && i === cnt - 1 ? endZ : pts[i * 3 + 2]);
    for (let i = 0; i < cnt; i++) {
      const u = (cut && i === cnt - 1 ? draw * total : L[i]) / total;
      let w = 1;
      if (ta > 0 && u < ta) w *= tip + (1 - tip) * Math.sin((u / ta) * Math.PI * 0.5);
      if (tb > 0 && u > 1 - tb) w *= tip + (1 - tip) * Math.sin(((1 - u) / tb) * Math.PI * 0.5);
      const pw = perW ? perW[Math.min(i, n - 1)] : 1;
      W[i] = st.width * w * pw;
    }
    const base = this.nv;
    const head = cut ? 2.2 : 1;
    if (st.delay !== undefined) this.curDelay = st.delay;
    else if (this.revealOrigin) {
      const o = this.revealOrigin;
      const dd = Math.hypot(pts[0] - o.x, pts[1] - o.y, pts[2] - o.z);
      this.curDelay = Math.min(1, dd / this.revealRadius) * 0.8 + hashSeq(this.seq++) * 0.2;
    } else this.curDelay = hashSeq(this.seq++);
    this.curU = 0;
    // start cap
    {
      const k = 0;
      const r = perC ? cr * perC[k * 3] : cr, g = perC ? cg * perC[k * 3 + 1] : cg, b = perC ? cb * perC[k * 3 + 2] : cb;
      const x = px(0), y = py(0), z = pz(0);
      const nx = px(1), ny = py(1), nz = pz(1);
      // tangent from the point backwards: prev = mirrored next
      this.put(x, y, z, 2 * x - nx, 2 * y - ny, 2 * z - nz, nx, ny, nz, -1, -1, W[0], glow, r, g, b, 0);
      this.put(x, y, z, 2 * x - nx, 2 * y - ny, 2 * z - nz, nx, ny, nz, 1, -1, W[0], glow, r, g, b, 0);
    }
    for (let i = 0; i < cnt; i++) {
      this.curU = (cut && i === cnt - 1 ? draw * total : L[i]) / total;
      const ip = Math.max(0, i - 1), inx = Math.min(cnt - 1, i + 1);
      const k = Math.min(i, n - 1);
      let r = perC ? cr * perC[k * 3] : cr, g = perC ? cg * perC[k * 3 + 1] : cg, b = perC ? cb * perC[k * 3 + 2] : cb;
      if (cut && i >= cnt - 2) {
        const hk = i === cnt - 1 ? head : 1 + (head - 1) * 0.4;
        r *= hk; g *= hk; b *= hk;
      }
      let ax = px(ip), ay = py(ip), az = pz(ip);
      let bx = px(inx), by = py(inx), bz = pz(inx);
      if (i === 0) { ax = 2 * px(0) - bx; ay = 2 * py(0) - by; az = 2 * pz(0) - bz; }
      if (i === cnt - 1) { bx = 2 * px(i) - ax; by = 2 * py(i) - ay; bz = 2 * pz(i) - az; }
      this.put(px(i), py(i), pz(i), ax, ay, az, bx, by, bz, -1, 0, W[i], glow, r, g, b, 0);
      this.put(px(i), py(i), pz(i), ax, ay, az, bx, by, bz, 1, 0, W[i], glow, r, g, b, 0);
    }
    {
      const i = cnt - 1;
      const k = Math.min(i, n - 1);
      const hk = cut ? head : 1;
      const r = (perC ? cr * perC[k * 3] : cr) * hk, g = (perC ? cg * perC[k * 3 + 1] : cg) * hk, b = (perC ? cb * perC[k * 3 + 2] : cb) * hk;
      const x = px(i), y = py(i), z = pz(i);
      const ax = px(i - 1), ay = py(i - 1), az = pz(i - 1);
      this.put(x, y, z, ax, ay, az, 2 * x - ax, 2 * y - ay, 2 * z - az, -1, 1, W[i], glow, r, g, b, 0);
      this.put(x, y, z, ax, ay, az, 2 * x - ax, 2 * y - ay, 2 * z - az, 1, 1, W[i], glow, r, g, b, 0);
    }
    const pairs = cnt + 2;
    const I = this.index;
    for (let i = 0; i < pairs - 1; i++) {
      const a = base + i * 2;
      I[this.ni++] = a;
      I[this.ni++] = a + 1;
      I[this.ni++] = a + 2;
      I[this.ni++] = a + 1;
      I[this.ni++] = a + 3;
      I[this.ni++] = a + 2;
    }
  }

  /** a round dot of light (width = diameter in design px) */
  dot(x: number, y: number, z: number, width: number, color: StrokeStyle['color'], intensity = 1, glow = 1) {
    if (this.nv + 6 > this.max) return;
    const [r, g, b] = this.col(color, intensity);
    const base = this.nv;
    this.curU = 0;
    if (this.revealOrigin) {
      const o = this.revealOrigin;
      this.curDelay = Math.min(1, Math.hypot(x - o.x, y - o.y, z - o.z) / this.revealRadius) * 0.8 + hashSeq(this.seq++) * 0.2;
    } else this.curDelay = hashSeq(this.seq++);
    // tangent along world x; a dot has no direction, the profile is radial
    const ax = x - 1, bx = x + 1;
    this.put(x, y, z, ax, y, z, bx, y, z, -1, -1, width, glow, r, g, b, 1);
    this.put(x, y, z, ax, y, z, bx, y, z, 1, -1, width, glow, r, g, b, 1);
    this.put(x, y, z, ax, y, z, bx, y, z, -1, 0, width, glow, r, g, b, 1);
    this.put(x, y, z, ax, y, z, bx, y, z, 1, 0, width, glow, r, g, b, 1);
    this.put(x, y, z, ax, y, z, bx, y, z, -1, 1, width, glow, r, g, b, 1);
    this.put(x, y, z, ax, y, z, bx, y, z, 1, 1, width, glow, r, g, b, 1);
    const I = this.index;
    for (let i = 0; i < 2; i++) {
      const a = base + i * 2;
      I[this.ni++] = a;
      I[this.ni++] = a + 1;
      I[this.ni++] = a + 2;
      I[this.ni++] = a + 1;
      I[this.ni++] = a + 3;
      I[this.ni++] = a + 2;
    }
  }

  end() {
    this.ib.needsUpdate = true;
    this.ib.clearUpdateRanges();
    this.ib.addUpdateRange(0, this.nv * STRIDE);
    this.ibuf.needsUpdate = true;
    this.ibuf.clearUpdateRanges();
    this.ibuf.addUpdateRange(0, this.ni);
    this.geom.setDrawRange(0, this.ni);
  }

  get vertexCount() {
    return this.nv;
  }
}
