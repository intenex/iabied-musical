import * as THREE from 'three';
import { withCharStrokes } from '../kit/strokes.ts';
import { SH } from '../songs/sixteen/palette.ts';

/**
 * LIGHT TRAILS AND GHOSTS: the medium of No. 10 "Sixteen Hours" (builder A
 * owns it; every section draws Sable's thinking with it). In a long exposure
 * ANYTHING THAT MOVES BECOMES LIGHT: a moving lamp draws a line with a
 * white-hot core and a coloured edge, and a fast lamp exposes each point less
 * than a slow one, so its line is dimmer. People who walk through the frame
 * are ghosts: semi-transparent where they moved, sharp where they stood still.
 *
 * Everything is a pure function of time (frames render out of order): a trail
 * at time t shows its light's path over [t − exposure, t] (or everything since
 * it was born, `keep`), clipped to the shutter ([open, close]: nothing exposes
 * before "Begin." or after "Hour sixteen.").
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { Trails, Ghost, walkPath, lightWrite, strokeText, STROKE_FONT, TRAIL } from '../../../heroes/sh-trails.ts';
 *
 *   // 1. TRAILS FROM JS PATHS (baked once in setup; any motion you can write as a function of time)
 *   const tr = new Trails({ count: 200, segments: 96, samples: 512 });   // capacity, ribbon resolution, bake samples per trail
 *   tr.add((t, out) => { out.set(x(t), y(t), z(t)); return 1; },        // position at song time t (metres, in the
 *          { t0: 40, t1: 60,                                             //   space of whatever group you add tr.mesh to);
 *            color?: SH.violet, core?: SH.core, width?: 0.02,            //   return the light's level 0..1 (0 = off, a pen
 *            intensity?: 1, dashHz?: 0, dashDuty?: 0.5, keep?: false,     //   lifted), or nothing for 1. [t0, t1] = the window
 *            speedRef?: 2, seed?: 0, head?: 0 });                         //   the path exists (baked at `samples` points)
 *   tr.build();                                    // after the last add(): bakes the data texture
 *   group.add(tr.mesh);
 *   tr.update(t, { exposure: 3, open?: tOpen, close?: tClose, gain?: 1, width?: 1, tint?: [1,1,1], shift?: { color, amount } });
 *
 *   // 2. TRAILS FROM A GLSL PATH FAMILY (thousands, free: nothing is baked, the vertex shader evaluates the path)
 *   const field = new Trails({ count: 4000, segments: 48, glsl: `
 *       vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B) {   // s = song time; A, B = your per-trail data
 *         return vec4(A.xyz + vec3(0.0, 0.0, -mod(s * A.w + seed * 50.0, 100.0)), 1.0);   // xyz, light level
 *       }`, uniforms?: { uMine: { value: 1 } } });   // extra uniforms your GLSL reads (declare them in the glsl string)
 *   field.setData(i, A: [x,y,z,w], B: [x,y,z,w], style?: { color, width, intensity, dashHz, t0, t1, keep, seed });
 *   field.build();                                 // uploads the per-trail data (call again after setData changes)
 *
 *   Style per trail: color (edge, default Cherenkov blue), core (white-hot core), width (m), intensity, dashHz (100 =
 *     an LED pulsing 100 times a second: a dashed trail when it moves), dashDuty, speedRef (m/s at which the
 *     exposure halves: brightness = speedRef / (speedRef + speed); 0 = no falloff), keep (the trail keeps all of
 *     its path since t0 instead of the last `exposure` seconds: light-painted words), head (0..1 a bright dot at
 *     the light's current position: the lamp itself), seed (free for your GLSL).
 *   update() options: exposure (s of path shown), open/close (the shutter: nothing exposes outside), gain, width
 *     (multiplier), tint (rgb multiplier), shift ({ color, amount }: slide every edge colour toward one colour, e.g.
 *     blue → violet after hour one), tailFade (0 = hard tail, 1 = the oldest light fades out; 0.35), minPx (1.4: a
 *     trail is never thinner than this on screen; thinner ones widen and dim to keep their energy).
 *   TRAIL.blue/violet/amber/gold presets (colour pairs from palette.ts).
 *
 *   // 3. LIGHT-PAINTED WORDS (a pen tip moving along strokes; the trail stays behind)
 *   const w = lightWrite('LANGUAGE', { origin, right, up, height: 0.5, t0, t1, smooth?: true });
 *       //  -> { paths: [{ fn, t0, t1 }...] one per glyph, width (m), penAt(t) -> Vector3 }
 *   for (const p of w.paths) tr.add(p.fn, { t0: p.t0, t1: p.t1, keep: true, width: 0.012 });
 *   lightWrite(strokes, ...) also takes your own strokes ([x, y][][] in glyph units, y up), e.g. Sable's glyphs.
 *   strokeText(str, o?) -> { strokes, width }   the single-stroke font's strokes for a string (units: cap height 6)
 *   STROKE_FONT: A–Z, 0–9 and . , : ; - + = / ' " ? ! ✓ × % ( ) ▸
 *
 *   // 4. GHOSTS (people in a long exposure)
 *   const g = new Ghost({ carry?: 'mug' | 'coat' | 'paper' | 'none', height?: 1.75, seed?: 0, color?: '#FFE6CC', env? });
 *   group.add(g.group);
 *   const walk = walkPath([p0, p1, p2], t0, t1, { stand?: [tStill...] });  // constant-speed walk along a polyline
 *   g.update(t, { at: walk, smear?: 0.7, opacity?: 0.55, light?: 1 });   (copies is accepted and ignored)
 *       //  at(t) -> GhostPose { pos, yaw (0 faces −z), gait (0 still .. 1 walking), phase (stride phase, radians),
 *       //                      arms?: 'swing' | 'carry' | 'reach', reach?: Vector3 (right hand target, world) }
 *       //  the figure is a soft SDF body raymarched in a box around its whole smear; every march step samples it
 *       //  at a random instant in [t − smear, t], so the frame integrates it over time per pixel: still parts
 *       //  stack into a sharp, nearly solid body (hiding what's behind), moving parts spread into a thin
 *       //  translucent streak. Lit from above with a rim; trousers darker than the shirt; `color` tints it.
 */

// ---------------------------------------------------------------- presets
export const TRAIL = {
  blue: { color: SH.cherenkov, core: SH.core },
  violet: { color: SH.violet, core: SH.violetHot },
  amber: { color: SH.seed, core: SH.seedHot },
  gold: { color: SH.gold, core: '#FFF6DE' },
  green: { color: SH.logGreen, core: '#E6FFE9' },
  white: { color: '#BFD3FF', core: '#FFFFFF' },
} as const;

export interface TrailStyle {
  color?: THREE.ColorRepresentation;
  core?: THREE.ColorRepresentation;
  width?: number;
  intensity?: number;
  dashHz?: number;
  dashDuty?: number;
  speedRef?: number;
  keep?: boolean;
  head?: number;
  seed?: number;
  /** the trail exists from t0 to t1 (song seconds). For baked paths it is also the bake window */
  t0?: number;
  t1?: number;
}

export interface TrailsOpts {
  /** most trails */
  count: number;
  /** ribbon segments per trail (resolution along the trail) */
  segments?: number;
  /** baked samples per trail (texture width) for add() paths */
  samples?: number;
  /** a GLSL path family: defines vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B) */
  glsl?: string;
  uniforms?: Record<string, THREE.IUniform>;
  /** defaults for every trail */
  style?: TrailStyle;
}

export interface TrailsUpdate {
  /** 0 = the ribbon's profile as ever (a broad pale core in a coloured band); 1 = an open-shutter plate's line: a thin
   *  white-hot filament in a soft, saturated falloff that reaches the ribbon's edge at nothing (sweep 10 round 3; pass
   *  a `width` above 1 with it, so the falloff has room and the filament stays thin) */
  hot?: number;
  exposure?: number;
  open?: number;
  close?: number;
  gain?: number;
  width?: number;
  tint?: [number, number, number];
  shift?: { color: THREE.ColorRepresentation; amount: number };
  tailFade?: number;
  minPx?: number;
}

export type PathFn = (t: number, out: THREE.Vector3) => number | void;

const TRAIL_VERT = (glsl: string | undefined) => /* glsl */ `
  attribute vec2 aUV;              // u along the trail 0 (tail) .. 1 (head), v across −1..1
  attribute vec4 iA;               // per-trail data A (GLSL families)
  attribute vec4 iB;               // per-trail data B
  attribute vec4 iWin;             // t0, t1, keep, row
  attribute vec4 iSty;             // width, intensity, dashHz, speedRef
  attribute vec4 iSty2;            // dashDuty, head, seed, id
  attribute vec3 iCol;             // edge colour (linear)
  attribute vec3 iCore;            // core colour (linear)
  uniform float uT, uExp, uOpen, uClose, uWidth, uMinPx, uPxH, uSamples, uBaked;
  uniform sampler2D uData;
  varying vec2 vUV; varying float vB; varying float vS; varying vec3 vCol; varying vec3 vCore;
  varying float vDash; varying float vDuty; varying float vHead; varying float vU0;
  ${
    glsl ??
    /* glsl */ `
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    // baked: row = trail, texel i = t0 + (t1 − t0) * i / (samples − 1)
    float x = clamp((s - iWin.x) / max(iWin.y - iWin.x, 1e-4), 0.0, 1.0) * (uSamples - 1.0);
    float i0 = floor(x); float f = x - i0;
    int r = int(iWin.w);
    vec4 a = texelFetch(uData, ivec2(int(i0), r), 0);
    vec4 b = texelFetch(uData, ivec2(int(min(i0 + 1.0, uSamples - 1.0)), r), 0);
    return mix(a, b, f);
  }`
  }
  void main(){
    float id = iSty2.w, seed = iSty2.z;
    float sHi = min(min(uT, uClose), iWin.y);
    float sLo = iWin.z > 0.5 ? iWin.x : uT - uExp;
    sLo = max(max(sLo, uOpen), iWin.x);
    float alive = step(sLo + 1e-4, sHi);
    float s = mix(sLo, sHi, aUV.x);
    float span = max(sHi - sLo, 1e-4);
    float h = max(span / ${'float(SEGMENTS)'} * 0.5, 1.0 / 960.0);
    vec4 P = trailPath(id, seed, s, iA, iB);
    vec4 Pa = trailPath(id, seed, s - h, iA, iB);
    vec4 Pb = trailPath(id, seed, s + h, iA, iB);
    vec3 tw = (modelMatrix * vec4(Pb.xyz - Pa.xyz, 0.0)).xyz;
    float speed = length(tw) / (2.0 * h);
    vec4 w = modelMatrix * vec4(P.xyz, 1.0);
    vec3 V = normalize(cameraPosition - w.xyz);
    vec3 T = length(tw) > 1e-6 ? normalize(tw) : vec3(0.0, 1.0, 0.0);
    vec3 side = cross(T, V);
    side = length(side) > 1e-5 ? normalize(side) : normalize(cross(vec3(0.0, 1.0, 0.0), V) + 1e-4);
    // never thinner than uMinPx on screen: widen and dim to keep the energy
    vec4 cc = projectionMatrix * viewMatrix * w;
    float pxPerM = uPxH * projectionMatrix[1][1] * 0.5 / max(cc.w, 1e-3);
    float wid = iSty.x * uWidth;
    float px = wid * pxPerM;
    float grow = max(1.0, uMinPx / max(px, 1e-4));
    // a fast light exposes each point less
    float ex = iSty.w > 0.0 ? iSty.w / (iSty.w + speed) : 1.0;
    w.xyz += side * aUV.y * wid * grow * 0.5;
    gl_Position = projectionMatrix * viewMatrix * w;
    vUV = aUV; vS = s;
    vB = alive * iSty.y * ex * P.w / grow;
    vCol = iCol; vCore = iCore; vDash = iSty.z; vDuty = iSty2.x; vHead = iSty2.y;
    vU0 = (s - sLo) / span;
  }`;

const TRAIL_FRAG = /* glsl */ `
  uniform float uGain, uTail, uHot; uniform vec3 uTint; uniform vec4 uShift;
  varying vec2 vUV; varying float vB; varying float vS; varying vec3 vCol; varying vec3 vCore;
  varying float vDash; varying float vDuty; varying float vHead; varying float vU0;
  void main(){
    float v = vUV.y;
    float core = exp(-v * v * 14.0);
    float glow = exp(-v * v * 3.2) * (1.0 - smoothstep(0.82, 1.0, abs(v)));
    vec3 edge = mix(vCol, uShift.rgb, uShift.a);
    vec3 c = edge * glow * 0.75 + vCore * core * 1.35;
    if (uHot > 0.0) {
      // an open-shutter line: a thin hot filament, and the colour as a soft falloff out to the ribbon's edge
      float fil = exp(-v * v * 110.0);
      float fall = exp(-v * v * 7.0) * (1.0 - smoothstep(0.6, 1.0, abs(v)));
      vec3 h = edge * fall * 0.62 + mix(edge, vCore, 0.75) * fil * 2.3;
      c = mix(c, h, uHot);
    }
    float b = vB;
    // 100 Hz dashes (anti-aliased in time)
    if (vDash > 0.0) {
      float ph = vS * vDash;
      float fw = max(fwidth(ph), 1e-4);
      float d = smoothstep(vDuty - fw, vDuty + fw, fract(ph));
      b *= mix(1.0 - d, 0.5, clamp(fw * 1.5 - 0.5, 0.0, 1.0));
    }
    // the oldest light thins out (a sliding exposure; keep-trails set tail 0 via vU0 = their whole life)
    b *= mix(1.0, smoothstep(0.0, 0.35, vU0), uTail);
    // the lamp itself at the head
    b += vHead * smoothstep(0.985, 1.0, vU0) * core * 4.0;
    gl_FragColor = vec4(c * b * uGain * uTint, 1.0);
  }`;

const _v = new THREE.Vector3();

/** light trails: instanced additive ribbons (see the file header) */
export class Trails {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly count: number;
  readonly segments: number;
  readonly samples: number;
  private geo: THREE.InstancedBufferGeometry;
  private paths: { fn: PathFn; style: TrailStyle }[] = [];
  private data: THREE.DataTexture | null = null;
  private attr: Record<string, THREE.InstancedBufferAttribute> = {};
  private baked: boolean;
  private style: TrailStyle;
  private used = 0;

  constructor(o: TrailsOpts) {
    this.count = o.count;
    this.segments = o.segments ?? 64;
    this.samples = o.samples ?? 512;
    this.baked = !o.glsl;
    this.style = o.style ?? {};
    const S = this.segments;
    const g = new THREE.InstancedBufferGeometry();
    const uv = new Float32Array((S + 1) * 2 * 2);
    const idx: number[] = [];
    for (let i = 0; i <= S; i++) {
      uv.set([i / S, -1, i / S, 1], i * 4);
      if (i < S) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    g.setAttribute('aUV', new THREE.BufferAttribute(uv, 2));
    // three needs a position attribute to size the draw
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((S + 1) * 2 * 3), 3));
    g.setIndex(idx);
    const N = this.count;
    const mk = (name: string, n: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n);
      this.attr[name] = a;
      g.setAttribute(name, a);
    };
    mk('iA', 4);
    mk('iB', 4);
    mk('iWin', 4);
    mk('iSty', 4);
    mk('iSty2', 4);
    mk('iCol', 3);
    mk('iCore', 3);
    g.instanceCount = 0;
    this.geo = g;
    const blank = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
    blank.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERT(o.glsl).replace('float(SEGMENTS)', `${S.toFixed(1)}`),
      fragmentShader: TRAIL_FRAG,
      uniforms: {
        uT: { value: 0 },
        uExp: { value: 2 },
        uOpen: { value: -1e6 },
        uClose: { value: 1e6 },
        uWidth: { value: 1 },
        uMinPx: { value: 1.4 },
        uPxH: { value: 1080 },
        uSamples: { value: this.samples },
        uBaked: { value: this.baked ? 1 : 0 },
        uData: { value: blank },
        uGain: { value: 1 },
        uHot: { value: 0 },
        uTail: { value: 0.35 },
        uTint: { value: new THREE.Vector3(1, 1, 1) },
        uShift: { value: new THREE.Vector4(0, 0, 0, 0) },
        ...(o.uniforms ?? {}),
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  /** add a baked trail from a JS path; returns its index */
  add(fn: PathFn, style: TrailStyle & { t0: number; t1: number }) {
    if (!this.baked) throw new Error('Trails.add() is for baked trails; this one has a GLSL path family (use setData)');
    if (this.paths.length >= this.count) throw new Error(`Trails: capacity ${this.count} reached`);
    this.paths.push({ fn, style });
    const i = this.paths.length - 1;
    this.setStyle(i, style, i);
    return i;
  }

  /** per-trail data for a GLSL family (A, B are yours; style as add()) */
  setData(i: number, A: ArrayLike<number>, B: ArrayLike<number> = [0, 0, 0, 0], style: TrailStyle = {}) {
    this.attr.iA.array.set(A as number[], i * 4);
    this.attr.iB.array.set(B as number[], i * 4);
    this.setStyle(i, style, 0);
    this.used = Math.max(this.used, i + 1);
  }

  private setStyle(i: number, s0: TrailStyle, row: number) {
    const s = { ...this.style, ...s0 };
    const c = new THREE.Color(s.color ?? SH.cherenkov);
    const k = new THREE.Color(s.core ?? SH.core);
    this.attr.iCol.array.set([c.r, c.g, c.b], i * 3);
    this.attr.iCore.array.set([k.r, k.g, k.b], i * 3);
    this.attr.iWin.array.set([s.t0 ?? -1e6, s.t1 ?? 1e6, s.keep ? 1 : 0, row], i * 4);
    this.attr.iSty.array.set([s.width ?? 0.02, s.intensity ?? 1, s.dashHz ?? 0, s.speedRef ?? 2], i * 4);
    this.attr.iSty2.array.set([s.dashDuty ?? 0.5, s.head ?? 0, s.seed ?? 0, i], i * 4);
  }

  /** bake (baked trails) / upload (GLSL families). Call after the last add()/setData() */
  build() {
    if (this.baked) {
      const W = this.samples;
      const H = Math.max(1, this.paths.length);
      const buf = new Float32Array(W * H * 4);
      this.paths.forEach((p, r) => {
        const t0 = p.style.t0 ?? 0;
        const t1 = p.style.t1 ?? 1;
        for (let i = 0; i < W; i++) {
          const t = t0 + ((t1 - t0) * i) / (W - 1);
          _v.set(0, 0, 0);
          const lv = p.fn(t, _v);
          buf.set([_v.x, _v.y, _v.z, lv === undefined ? 1 : lv], (r * W + i) * 4);
        }
      });
      this.data?.dispose();
      const tex = new THREE.DataTexture(buf, W, H, THREE.RGBAFormat, THREE.FloatType);
      tex.minFilter = tex.magFilter = THREE.NearestFilter;
      tex.needsUpdate = true;
      this.data = tex;
      this.mat.uniforms.uData.value = tex;
      this.used = this.paths.length;
    }
    for (const a of Object.values(this.attr)) a.needsUpdate = true;
    this.geo.instanceCount = this.used;
    return this;
  }

  /** pose for time t (every sub-frame) */
  update(t: number, o: TrailsUpdate = {}, pxH?: number) {
    const u = this.mat.uniforms;
    u.uT.value = t;
    u.uExp.value = o.exposure ?? 2;
    u.uOpen.value = o.open ?? -1e6;
    u.uClose.value = o.close ?? 1e6;
    u.uGain.value = o.gain ?? 1;
    u.uHot.value = o.hot ?? 0;
    u.uWidth.value = o.width ?? 1;
    u.uTail.value = o.tailFade ?? 0.35;
    u.uMinPx.value = o.minPx ?? 1.4;
    if (pxH) u.uPxH.value = pxH;
    const ti = o.tint ?? [1, 1, 1];
    u.uTint.value.set(ti[0], ti[1], ti[2]);
    if (o.shift) {
      const c = new THREE.Color(o.shift.color);
      u.uShift.value.set(c.r, c.g, c.b, o.shift.amount);
    } else u.uShift.value.set(0, 0, 0, 0);
  }

  /** where trail i's light is at time t (baked trails only; for HUD callouts and cameras) */
  at(i: number, t: number, out = new THREE.Vector3()) {
    const p = this.paths[i];
    if (!p) return out.set(0, 0, 0);
    p.fn(Math.min(Math.max(t, p.style.t0 ?? t), p.style.t1 ?? t), out);
    return out;
  }
}

// ---------------------------------------------------------------- the single-stroke font (light-painting)
/** glyphs on a 4 × 6 grid (cap height 6, baseline 0, y up); each glyph is a list of strokes (polylines) */
type Strokes = [number, number][][];
const O_: [number, number][] = [
  [1, 0],
  [0, 1],
  [0, 5],
  [1, 6],
  [3, 6],
  [4, 5],
  [4, 1],
  [3, 0],
  [1, 0],
];
const P_: [number, number][] = [
  [0, 0],
  [0, 6],
  [3, 6],
  [4, 5],
  [4, 3.8],
  [3, 2.8],
  [0, 2.8],
];
const DOT = (x: number, y: number): [number, number][] => [
  [x, y],
  [x, y + 0.3],
];
export const STROKE_FONT: Record<string, Strokes> = withCharStrokes({
  A: [[[0, 0], [2, 6], [4, 0]], [[0.8, 2.4], [3.2, 2.4]]],
  B: [[[0, 3], [3, 3], [4, 3.8], [4, 5.2], [3, 6], [0, 6], [0, 0], [3, 0], [4, 0.8], [4, 2.2], [3, 3]]],
  C: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]]],
  D: [[[0, 0], [0, 6], [2.4, 6], [4, 4.4], [4, 1.6], [2.4, 0], [0, 0]]],
  E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]],
  F: [[[4, 6], [0, 6], [0, 0]], [[0, 3], [3, 3]]],
  G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.8], [2.2, 2.8]]],
  H: [[[0, 6], [0, 0]], [[4, 6], [4, 0]], [[0, 3], [4, 3]]],
  I: [[[1, 6], [3, 6]], [[2, 6], [2, 0]], [[1, 0], [3, 0]]],
  J: [[[4, 6], [4, 1], [3, 0], [1, 0], [0, 1]]],
  K: [[[0, 6], [0, 0]], [[4, 6], [0, 2]], [[1.3, 3.2], [4, 0]]],
  L: [[[0, 6], [0, 0], [4, 0]]],
  M: [[[0, 0], [0, 6], [2, 2.6], [4, 6], [4, 0]]],
  N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  O: [O_],
  P: [P_],
  Q: [O_, [[2.6, 1.4], [4.2, -0.4]]],
  R: [P_, [[2, 2.8], [4, 0]]],
  S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]],
  U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]],
  V: [[[0, 6], [2, 0], [4, 6]]],
  W: [[[0, 6], [1, 0], [2, 4], [3, 0], [4, 6]]],
  X: [[[0, 6], [4, 0]], [[4, 6], [0, 0]]],
  Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]],
  Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
  '0': [O_, [[0.6, 1], [3.4, 5]]],
  '1': [[[1, 5], [2, 6], [2, 0]], [[1, 0], [3, 0]]],
  '2': [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [0, 0], [4, 0]]],
  '3': [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1.5, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  '4': [[[3, 0], [3, 6], [0, 2], [4, 2]]],
  '5': [[[4, 6], [0.4, 6], [0, 3.4], [3, 3.6], [4, 2.6], [4, 1], [3, 0], [1, 0], [0, 1]]],
  '6': [[[3.6, 6], [1.6, 6], [0, 4], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.4], [3, 3.4], [1, 3.4], [0, 2.4]]],
  '7': [[[0, 6], [4, 6], [1.5, 0]]],
  '8': [[[1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3]]],
  '9': [[[4, 3.6], [3, 2.6], [1, 2.6], [0, 3.6], [0, 5], [1, 6], [3, 6], [4, 5], [4, 2], [2.4, 0], [0.6, 0]]],
  '.': [DOT(2, 0)],
  ',': [[[2.2, 0.4], [1.6, -0.8]]],
  ':': [DOT(2, 0), DOT(2, 3.4)],
  ';': [DOT(2, 3.4), [[2.2, 0.4], [1.6, -0.8]]],
  '-': [[[0.8, 3], [3.2, 3]]],
  '+': [[[2, 1], [2, 5]], [[0, 3], [4, 3]]],
  '=': [[[0.5, 2], [3.5, 2]], [[0.5, 4], [3.5, 4]]],
  '/': [[[0, 0], [4, 6]]],
  "'": [[[2, 6], [2, 4.8]]],
  '"': [[[1.3, 6], [1.3, 4.8]], [[2.7, 6], [2.7, 4.8]]],
  '?': [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [2, 2.8], [2, 1.6]], DOT(2, 0)],
  '!': [[[2, 6], [2, 1.6]], DOT(2, 0)],
  '✓': [[[0, 2.8], [1.5, 0.6], [4.4, 6]]],
  '×': [[[0.6, 1.2], [3.4, 4.6]], [[3.4, 1.2], [0.6, 4.6]]],
  '%': [[[0, 0], [4, 6]], [[0.4, 5], [0.9, 5.6], [1.4, 5], [0.9, 4.4], [0.4, 5]], [[2.6, 1], [3.1, 1.6], [3.6, 1], [3.1, 0.4], [2.6, 1]]],
  '(': [[[3, 6.5], [1.6, 5], [1.2, 3], [1.6, 1], [3, -0.5]]],
  ')': [[[1, 6.5], [2.4, 5], [2.8, 3], [2.4, 1], [1, -0.5]]],
  '▸': [[[0.6, 1], [3.6, 3], [0.6, 5], [0.6, 1]]],
});
const ADVANCE = 5.4;

/** corner-cutting (Chaikin) so a pen's line is rounded; endpoints stay put */
function chaikin(p: [number, number][], n = 2): [number, number][] {
  let q = p;
  for (let k = 0; k < n; k++) {
    if (q.length < 3) return q;
    const r: [number, number][] = [q[0]];
    for (let i = 0; i < q.length - 1; i++) {
      const [ax, ay] = q[i];
      const [bx, by] = q[i + 1];
      r.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    r.push(q[q.length - 1]);
    q = r;
  }
  return q;
}

/** strokes for a string in the single-stroke font (units: cap height 6); one entry per glyph */
export function strokeText(str: string, o: { smooth?: boolean; tracking?: number } = {}) {
  const glyphs: { strokes: Strokes; x: number }[] = [];
  let x = 0;
  const adv = ADVANCE + (o.tracking ?? 0);
  for (const ch of str.toUpperCase()) {
    if (ch === ' ') {
      x += adv * 0.75;
      continue;
    }
    const g = STROKE_FONT[ch];
    if (g) glyphs.push({ strokes: g.map((s) => (o.smooth === false ? s : chaikin(s)).map(([a, b]) => [a + x, b] as [number, number])), x });
    x += adv;
  }
  return { glyphs, strokes: glyphs.flatMap((g) => g.strokes), width: Math.max(0, x - (adv - 4)) };
}

export interface WriteOpts {
  /** world point of the text's left baseline */
  origin: THREE.Vector3Like;
  /** unit vectors along the line and up the letters (default +x, +y) */
  right?: THREE.Vector3Like;
  up?: THREE.Vector3Like;
  /** cap height (m) */
  height?: number;
  /** writing window (song seconds) */
  t0: number;
  t1: number;
  align?: 'left' | 'center' | 'right';
  smooth?: boolean;
  tracking?: number;
  /** pen-up travel costs this fraction of drawing time per unit length (0.35) */
  liftCost?: number;
  /** a slight hand wobble (m) */
  wobble?: number;
}

/**
 * A light-painted word: a pen moves along the strokes at constant speed between t0 and t1 (light off between
 * strokes) and leaves its trail behind. Returns one path per glyph (add each to a Trails with keep: true).
 * `text` may be a string (the single-stroke font) or your own strokes ([x, y][][], glyph units, y up; height
 * maps 6 units to `height` m).
 */
export function lightWrite(text: string | Strokes, o: WriteOpts) {
  const groups: Strokes[] =
    typeof text === 'string' ? strokeText(text, { smooth: o.smooth, tracking: o.tracking }).glyphs.map((g) => g.strokes) : [text.map((s) => (o.smooth === false ? s : chaikin(s)))];
  const width = typeof text === 'string' ? strokeText(text, { tracking: o.tracking }).width : Math.max(...text.flat().map((p) => p[0]));
  const k = (o.height ?? 0.5) / 6;
  const R = new THREE.Vector3().copy((o.right as THREE.Vector3) ?? new THREE.Vector3(1, 0, 0));
  const U = new THREE.Vector3().copy((o.up as THREE.Vector3) ?? new THREE.Vector3(0, 1, 0));
  const shift = o.align === 'center' ? -width / 2 : o.align === 'right' ? -width : 0;
  const O = new THREE.Vector3().copy(o.origin as THREE.Vector3);
  const toW = (x: number, y: number, out: THREE.Vector3) => out.copy(O).addScaledVector(R, (x + shift) * k).addScaledVector(U, y * k);
  // lengths: drawn strokes plus pen-up travel between them
  const lift = o.liftCost ?? 0.35;
  type Seg = { a: [number, number]; b: [number, number]; len: number; on: boolean; g: number };
  const segs: Seg[] = [];
  let prev: [number, number] | null = null;
  groups.forEach((strokes, g) => {
    for (const s of strokes) {
      if (prev) {
        const len = Math.hypot(s[0][0] - prev[0], s[0][1] - prev[1]);
        segs.push({ a: prev, b: s[0], len: len * lift, on: false, g });
      }
      for (let i = 0; i < s.length - 1; i++) {
        const len = Math.max(Math.hypot(s[i + 1][0] - s[i][0], s[i + 1][1] - s[i][1]), 0.05);
        segs.push({ a: s[i], b: s[i + 1], len, on: true, g });
      }
      prev = s[s.length - 1];
    }
  });
  const total = segs.reduce((a, s) => a + s.len, 0) || 1;
  const cum: number[] = [];
  let acc = 0;
  for (const s of segs) {
    cum.push(acc);
    acc += s.len;
  }
  const dur = o.t1 - o.t0;
  const timeOf = (i: number) => o.t0 + (cum[i] / total) * dur;
  const wob = o.wobble ?? 0;
  const penAt = (t: number, out = new THREE.Vector3()) => {
    const d = Math.min(Math.max((t - o.t0) / dur, 0), 1) * total;
    let i = 0;
    while (i < segs.length - 1 && cum[i + 1] <= d) i++;
    const s = segs[i];
    if (!s) return { pos: toW(0, 0, out), on: 0 };
    const u = Math.min(Math.max((d - cum[i]) / s.len, 0), 1);
    toW(s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u, out);
    if (wob) out.addScaledVector(U, Math.sin(t * 23.0 + i) * wob).addScaledVector(R, Math.sin(t * 17.0 + i * 1.7) * wob);
    return { pos: out, on: s.on ? 1 : 0 };
  };
  // one path per glyph, existing from its first drawn segment's start to its last drawn segment's end
  const paths: { fn: PathFn; t0: number; t1: number }[] = [];
  for (let g = 0; g < groups.length; g++) {
    const ids = segs.map((s, i) => (s.g === g && s.on ? i : -1)).filter((i) => i >= 0);
    if (!ids.length) continue;
    const g0 = timeOf(ids[0]);
    const g1 = ids[ids.length - 1] + 1 < segs.length ? timeOf(ids[ids.length - 1] + 1) : o.t1;
    paths.push({
      t0: g0,
      t1: g1,
      fn: (t, out) => {
        const r = penAt(t, out);
        const i = segs.findIndex((_, j) => j === segs.length - 1 || cum[j + 1] > ((t - o.t0) / dur) * total);
        return r.on && segs[i]?.g === g ? 1 : 0;
      },
    });
  }
  return { paths, width: width * k, penAt: (t: number, out = new THREE.Vector3()) => penAt(t, out).pos };
}

// ---------------------------------------------------------------- ghosts
export interface GhostPose {
  pos: THREE.Vector3Like;
  /** heading (radians about +y); 0 faces −z (down the hall) */
  yaw: number;
  /** 0 standing still .. 1 walking */
  gait?: number;
  /** stride phase (radians) */
  phase?: number;
  arms?: 'swing' | 'carry' | 'reach';
  /** the right hand's target (world) for 'reach' */
  reach?: THREE.Vector3Like;
  /** forward lean (radians) */
  lean?: number;
}

export interface GhostOpts {
  carry?: 'mug' | 'coat' | 'paper' | 'none';
  height?: number;
  seed?: number;
  color?: THREE.ColorRepresentation;
  env?: THREE.Texture;
}

export interface GhostUpdate {
  at: (t: number) => GhostPose;
  /** seconds of movement smeared into the frame */
  smear?: number;
  copies?: number;
  /** overall opacity of a still figure */
  opacity?: number;
  /** how lit the figure is (the room light on it) */
  light?: number;
}

/** a constant-speed walk along a polyline between t0 and t1 (standing at the ends) */
export function walkPath(points: THREE.Vector3Like[], t0: number, t1: number, o: { stride?: number; arms?: GhostPose['arms'] } = {}) {
  const P = points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const L: number[] = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
  const total = L[L.length - 1] || 1;
  const stride = o.stride ?? 1.4; // metres per full gait cycle
  return (t: number): GhostPose => {
    const u = Math.min(Math.max((t - t0) / (t1 - t0), 0), 1);
    // ease in and out of the walk (a step to start, a step to stop)
    const e = u < 0.08 ? (u / 0.08) ** 2 * 0.04 : u > 0.92 ? 1 - ((1 - u) / 0.08) ** 2 * 0.04 : 0.04 + ((u - 0.08) / 0.84) * 0.92;
    const d = e * total;
    let i = 1;
    while (i < P.length - 1 && L[i] < d) i++;
    const a = P[i - 1];
    const b = P[i];
    const k = Math.min(Math.max((d - L[i - 1]) / Math.max(L[i] - L[i - 1], 1e-6), 0), 1);
    const pos = a.clone().lerp(b, k);
    const dir = b.clone().sub(a);
    const yaw = Math.atan2(-dir.x, -dir.z);
    const moving = t > t0 && t < t1 ? 1 : 0;
    return { pos, yaw, gait: moving, phase: (d / stride) * Math.PI * 2, arms: o.arms ?? 'swing' };
  };
}

// a figure as capsule "bones": [joint a, joint b, radius]; joints from a pose
type Joint = 'head' | 'neck' | 'chest' | 'hip' | 'shL' | 'elL' | 'haL' | 'shR' | 'elR' | 'haR' | 'hiL' | 'knL' | 'ftL' | 'hiR' | 'knR' | 'ftR';

function poseJoints(p: GhostPose, h: number, t: number, seed: number, local?: THREE.Vector3) {
  const s = h / 1.75;
  const gait = p.gait ?? 0;
  const ph = p.phase ?? 0;
  const sw = Math.sin(ph) * gait;
  const bob = Math.abs(Math.cos(ph)) * 0.03 * gait * s;
  const breathe = Math.sin(t * 1.6 + seed * 7) * 0.005;
  const lean = (p.lean ?? 0) + 0.06 * gait;
  // local frame: x right, y up, z forward (toward the heading)
  const J: Record<Joint, THREE.Vector3> = {} as never;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x * s, y * s + bob, z * s);
  J.hip = v(0, 0.98, 0);
  J.chest = v(0, 1.36 + breathe, 0.0 + Math.sin(lean) * 0.38);
  J.neck = v(0, 1.52 + breathe, Math.sin(lean) * 0.52);
  J.head = v(0, 1.66 + breathe, Math.sin(lean) * 0.6 + 0.02);
  J.shL = v(-0.2, 1.47, Math.sin(lean) * 0.48);
  J.shR = v(0.2, 1.47, Math.sin(lean) * 0.48);
  J.hiL = v(-0.1, 0.96, 0);
  J.hiR = v(0.1, 0.96, 0);
  const leg = (side: number, swing: number) => {
    const fwd = swing * 0.32;
    const lift = Math.max(0, -Math.cos(ph + (side > 0 ? Math.PI : 0))) * 0.12 * gait;
    const knee = v(side * 0.1, 0.52 + lift * 0.6, fwd * 0.6 + lift * 0.5);
    const foot = v(side * 0.11, 0.07 + lift * 0.5, fwd);
    return [knee, foot];
  };
  [J.knL, J.ftL] = leg(-1, sw);
  [J.knR, J.ftR] = leg(1, -sw);
  const arm = (side: number, swing: number, mode: string) => {
    const sh = side < 0 ? J.shL : J.shR;
    if (mode === 'carry') {
      // forearm forward at the waist, holding something
      const el = sh.clone().add(v(side * 0.04, -0.28, 0.02));
      const ha = el.clone().add(v(-side * 0.04, 0.02, 0.27));
      return [el, ha];
    }
    const a = swing * 0.35;
    const el = sh.clone().add(v(side * 0.03, -0.28 * Math.cos(a), 0.28 * Math.sin(a)));
    const ha = el.clone().add(v(side * 0.01, -0.26 * Math.cos(a * 1.3), 0.26 * Math.sin(a * 1.3) + 0.04));
    return [el, ha];
  };
  const rightMode = p.arms === 'carry' ? 'carry' : 'swing';
  [J.elL, J.haL] = arm(-1, -sw, 'swing');
  [J.elR, J.haR] = arm(1, sw, rightMode);
  if (p.arms === 'reach' && p.reach && local) {
    // two-bone IK: the right hand to the target (given in the figure's local frame)
    const sh = J.shR;
    const tgt = local.clone();
    const L1 = 0.29 * s;
    const L2 = 0.3 * s;
    const d = tgt.clone().sub(sh);
    const dist = Math.min(d.length(), (L1 + L2) * 0.999);
    const dir = d.normalize();
    const a = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist))));
    // bend the elbow outward and down
    const pole = new THREE.Vector3(1, -0.6, -0.2).normalize();
    const n = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    J.elR = sh.clone().addScaledVector(dir, Math.cos(a) * L1).addScaledVector(n, Math.sin(a) * L1);
    J.haR = sh.clone().addScaledVector(dir, dist);
  }
  return J;
}

const JOINTS: Joint[] = ['head', 'neck', 'chest', 'hip', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hiL', 'knL', 'ftL', 'hiR', 'knR', 'ftR'];
const MAXK = 10;
const _up = new THREE.Vector3(0, 1, 0);

const GHOST_VERT = /* glsl */ `
  varying vec3 vW;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/**
 * A long-exposure person as a soft emissive DENSITY, raymarched in a box around the whole smear. Each march step
 * samples the figure at a random instant inside [t − smear, t] (interpolating between MAXK baked poses), so over
 * the frame's sub-samples the figure is integrated across time per pixel: still parts stack into a dense, sharp
 * body, moving parts spread into a thin continuous streak. No overlapping-capsule hot spots: the body is one
 * smooth-unioned SDF.
 */
const GHOST_FRAG = /* glsl */ `
  uniform vec3 uJ[${MAXK * 16}];
  uniform vec4 uProp[${MAXK}];
  uniform int uK;
  uniform float uDen, uLight, uScale, uSeed, uFrame;
  uniform vec3 uColor, uBMin, uBMax;
  varying vec3 vW;
  float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
  float cone(vec3 p, vec3 a, vec3 b, float ra, float rb){
    vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    return length(pa - ba * h) - mix(ra, rb, h);
  }
  vec3 J(int c0, int c1, float f, int j){ return mix(uJ[c0 * 16 + j], uJ[c1 * 16 + j], f); }
  float figure(vec3 p, int c0, int c1, float f){
    float s = uScale;
    vec3 head = J(c0, c1, f, 0), neck = J(c0, c1, f, 1), chest = J(c0, c1, f, 2), hip = J(c0, c1, f, 3);
    float d = cone(p, hip, chest, 0.135 * s, 0.155 * s);
    d = smin(d, cone(p, J(c0, c1, f, 4), J(c0, c1, f, 7), 0.06 * s, 0.06 * s), 0.06 * s);
    d = smin(d, cone(p, chest, head, 0.055 * s, 0.045 * s), 0.04 * s);
    d = smin(d, length((p - head) * vec3(1.0, 0.88, 1.0)) - 0.098 * s, 0.03 * s);
    // arms
    d = smin(d, cone(p, J(c0, c1, f, 4), J(c0, c1, f, 5), 0.05 * s, 0.042 * s), 0.03 * s);
    d = smin(d, cone(p, J(c0, c1, f, 5), J(c0, c1, f, 6), 0.042 * s, 0.032 * s), 0.02 * s);
    d = smin(d, length(p - J(c0, c1, f, 6)) - 0.04 * s, 0.02 * s);
    d = smin(d, cone(p, J(c0, c1, f, 7), J(c0, c1, f, 8), 0.05 * s, 0.042 * s), 0.03 * s);
    d = smin(d, cone(p, J(c0, c1, f, 8), J(c0, c1, f, 9), 0.042 * s, 0.032 * s), 0.02 * s);
    d = smin(d, length(p - J(c0, c1, f, 9)) - 0.04 * s, 0.02 * s);
    // legs and feet
    vec3 rt = J(c0, c1, f, 7) - J(c0, c1, f, 4);
    vec3 fw = normalize(vec3(-rt.z, 0.0, rt.x) + vec3(1e-4, 0.0, 0.0));
    d = smin(d, cone(p, J(c0, c1, f, 10), J(c0, c1, f, 11), 0.08 * s, 0.056 * s), 0.05 * s);
    d = smin(d, cone(p, J(c0, c1, f, 11), J(c0, c1, f, 12), 0.054 * s, 0.04 * s), 0.02 * s);
    vec3 fl = J(c0, c1, f, 12) + vec3(0.0, -0.03 * s, 0.0);
    d = smin(d, cone(p, fl - fw * 0.04 * s, fl + fw * 0.16 * s, 0.04 * s, 0.035 * s), 0.02 * s);
    d = smin(d, cone(p, J(c0, c1, f, 13), J(c0, c1, f, 14), 0.08 * s, 0.056 * s), 0.05 * s);
    d = smin(d, cone(p, J(c0, c1, f, 14), J(c0, c1, f, 15), 0.054 * s, 0.04 * s), 0.02 * s);
    vec3 fr = J(c0, c1, f, 15) + vec3(0.0, -0.03 * s, 0.0);
    d = smin(d, cone(p, fr - fw * 0.04 * s, fr + fw * 0.16 * s, 0.04 * s, 0.035 * s), 0.02 * s);
    // what it carries (at the right hand)
    vec4 pr = mix(uProp[c0], uProp[c1], f);
    if (uProp[c0].w > 0.5) {
      vec3 q = p - pr.xyz;
      float ty = uProp[c0].w;
      float dp;
      if (ty < 1.5) dp = max(length(q.xz) - 0.04, abs(q.y) - 0.05);                              // a mug
      else if (ty < 2.5) { vec3 qq = q - vec3(0.0, -0.25, 0.0); dp = length(max(abs(qq) - vec3(0.17, 0.3, 0.05), 0.0)) - 0.02; } // a coat over the arm
      else dp = length(max(abs(q) - vec3(0.11, 0.15, 0.008), 0.0)) - 0.003;                        // papers
      d = min(d, dp);
    }
    return d;
  }
  void main(){
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vW - ro);
    vec3 inv = 1.0 / rd;
    vec3 t0s = (uBMin - ro) * inv, t1s = (uBMax - ro) * inv;
    vec3 tmin = min(t0s, t1s), tmax = max(t0s, t1s);
    float a = max(max(max(tmin.x, tmin.y), tmin.z), 0.0);
    float b = min(min(tmax.x, tmax.y), tmax.z);
    if (b <= a) discard;
    const int N = 40;
    float dt = (b - a) / float(N);
    float jit = h13(vec3(gl_FragCoord.xy, uFrame));
    float acc = 0.0;
    vec3 nrm = vec3(0.0, 1.0, 0.0);
    float hitY = 0.0;
    bool got = false;
    for (int i = 0; i < N; i++) {
      vec3 p = ro + rd * (a + (float(i) + jit) * dt);
      // a random instant in the smear for this sample (continuous time, integrated over the frame's sub-samples)
      float u = h13(vec3(gl_FragCoord.xy * 0.37 + float(i) * 13.1, uFrame + float(i))) * float(uK - 1);
      int c0 = int(floor(u)); int c1 = min(c0 + 1, uK - 1); float f = u - float(c0);
      float d = figure(p, c0, c1, f);
      float den = 1.0 - smoothstep(-0.03 * uScale, 0.035 * uScale, d);
      if (!got && den > 0.5) {
        // the body's normal where the ray first enters it (tetrahedral gradient)
        const vec2 k = vec2(1.0, -1.0);
        float e = 0.012;
        nrm = normalize(k.xyy * figure(p + k.xyy * e, c0, c1, f) + k.yyx * figure(p + k.yyx * e, c0, c1, f) + k.yxy * figure(p + k.yxy * e, c0, c1, f) + k.xxx * figure(p + k.xxx * e, c0, c1, f));
        hitY = p.y - uBMin.y;
        got = true;
      }
      acc += den * dt;
    }
    if (acc <= 0.0) discard;
    // lit from the hall's overhead banks (a key from above), a rim where the body turns away, darker trousers
    vec3 L = normalize(vec3(0.3, 1.0, 0.35));
    float key = 0.3 + 0.7 * max(dot(nrm, L), 0.0);
    float rim = pow(max(1.0 - abs(dot(nrm, -rd)), 0.0), 2.5);
    float cloth = mix(0.45, 1.0, smoothstep(0.75, 1.05, hitY / uScale));
    float cover = 1.0 - exp(-acc * uDen);
    vec3 col = uColor * uLight * (key * cloth * 0.85 + rim * 0.6) * cover;
    // premultiplied: a body that stood still hides what's behind it; a streak barely does
    gl_FragColor = vec4(col, cover * 0.85);
  }`;

/** a person in a long exposure (see the file header) */
export class Ghost {
  readonly group = new THREE.Group();
  private mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor(readonly o: GhostOpts = {}) {
    const carry = o.carry ?? 'none';
    this.mat = new THREE.ShaderMaterial({
      vertexShader: GHOST_VERT,
      fragmentShader: GHOST_FRAG,
      uniforms: {
        uJ: { value: Array.from({ length: MAXK * 16 }, () => new THREE.Vector3()) },
        uProp: { value: Array.from({ length: MAXK }, () => new THREE.Vector4(0, 0, 0, carry === 'mug' ? 1 : carry === 'coat' ? 2 : carry === 'paper' ? 3 : 0)) },
        uK: { value: MAXK },
        uDen: { value: 3 },
        uLight: { value: 1 },
        uScale: { value: (o.height ?? 1.75) / 1.75 },
        uSeed: { value: o.seed ?? 0 },
        uFrame: { value: 0 },
        uColor: { value: new THREE.Color(o.color ?? '#FFE6CC') },
        uBMin: { value: new THREE.Vector3() },
        uBMax: { value: new THREE.Vector3() },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      side: THREE.FrontSide,
    });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    // the camera may be inside the box (close-ups): then draw the back faces without the depth test
    this.mesh.onBeforeRender = (_r, _s, cam) => {
      const U = this.mat.uniforms;
      const c = cam.position;
      const inside = c.x > U.uBMin.value.x && c.x < U.uBMax.value.x && c.y > U.uBMin.value.y && c.y < U.uBMax.value.y && c.z > U.uBMin.value.z && c.z < U.uBMax.value.z;
      this.mat.side = inside ? THREE.BackSide : THREE.FrontSide;
      this.mat.depthTest = !inside;
    };
    this.group.add(this.mesh);
  }

  update(t: number, u: GhostUpdate) {
    const K = MAXK;
    const smear = u.smear ?? 0.7;
    const h = this.o.height ?? 1.75;
    const seed = this.o.seed ?? 0;
    const U = this.mat.uniforms;
    const carry = this.o.carry ?? 'none';
    // a still body (all copies stacked) reaches about `opacity`
    U.uDen.value = (u.opacity ?? 0.55) * 14.0;
    U.uLight.value = u.light ?? 1;
    U.uFrame.value = (t * 997.13) % 1000;
    const bmin = new THREE.Vector3(Infinity, Infinity, Infinity);
    const bmax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (let c = 0; c < K; c++) {
      const tc = t - (smear * c) / (K - 1);
      const p = u.at(tc);
      const base = new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z);
      const rot = new THREE.Quaternion().setFromAxisAngle(_up, (p.yaw ?? 0) + Math.PI);
      const local = p.reach ? new THREE.Vector3(p.reach.x, p.reach.y, p.reach.z).sub(base).applyQuaternion(rot.clone().invert()) : undefined;
      const Jt = poseJoints(p, h, tc, seed, local);
      JOINTS.forEach((j, k) => {
        const w = Jt[j].clone().applyQuaternion(rot).add(base);
        U.uJ.value[c * 16 + k].copy(w);
        bmin.min(w);
        bmax.max(w);
      });
      if (carry !== 'none') {
        const hand = Jt.haR.clone().applyQuaternion(rot).add(base);
        const off = carry === 'mug' ? new THREE.Vector3(0, 0.03, 0) : new THREE.Vector3(0, 0, 0);
        U.uProp.value[c].set(hand.x + off.x, hand.y + off.y, hand.z + off.z, U.uProp.value[c].w);
      }
    }
    const m = 0.22 * (h / 1.75);
    bmin.subScalar(m);
    bmax.addScalar(m);
    bmin.y = Math.max(bmin.y, -0.02);
    U.uBMin.value.copy(bmin);
    U.uBMax.value.copy(bmax);
    this.mesh.position.copy(bmin).add(bmax).multiplyScalar(0.5);
    this.mesh.scale.copy(bmax).sub(bmin);
  }
}
