import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { PS } from '../songs/stick/palette.ts';

/**
 * PS-LATTICE (builder B, No. 08 "Point a Stick"): the LATTICE drawing system.
 * Thin, perfectly straight, constant-pixel-width lines of cold blue-white
 * light, drawn segment by segment. The ship (ps-ship.ts), the stick and the
 * HOW WAS THAT ALLOWED? strikes (ps-stick.ts) and any ruled construction
 * (frames, grids, ticks) are made of it. Nothing in the codex world is ruled;
 * everything here is.
 *
 *   const b = new SegBuilder();
 *   b.line(a, b, { kind: 0 });                    // one ruled segment
 *   b.poly([p0, p1, p2], { kind: 1, closed: true }); // a polyline, drawn as one pen stroke
 *   b.window(1, 0.2, 0.5);                        // kind 1 draws while draw goes 0.2 → 0.5
 *   const lines = new LatticeLines(cin, b, { width: 1.6 });
 *   group.add(lines.mesh);
 *   // per sub-frame:
 *   lines.set({ draw: 0.7, glow: 1, kindVis: [0.5, 1, 1, 1, 1, 1] });
 *   // once per frame, in hud(): a soft PS.latticeCore halo into cin.glow
 *   lines.drawGlow(cin, 0.8);
 *
 * How the lines render: camera-facing ribbons a constant number of pixels wide
 * (scaled with the frame's short side), additive HDR light with a hot core and
 * a faint halo. They skip the lens jitter and widen themselves by the circle
 * of confusion instead (energy-conserving defocus), so a far or near line
 * stays a smooth, readable stroke of light, never a split into sub-frame
 * copies. Motion blur still comes from the sub-frames. Occluded by meshes
 * (depth-tested), never write depth.
 *
 * Draw order: every segment has an `order` (the value of `draw` at which it
 * starts) and a `dur` (how much `draw` it takes to complete); a polyline's
 * segments chain so the pen travels along it. A bright pen head rides the tip
 * of any segment that is still drawing.
 *
 * Morph: every segment can carry a second pose (`ma`, `mb`); `toMind` 0..1
 * flows each line from its first pose to its second, staggered by `delay`
 * (0..1) and lifted along an arc (ps-ship.ts uses it to fold the galleon into
 * a brain of the same line count).
 */

export const LATTICE_KINDS = 8;

export interface SegOpts {
  /** 0..7: a family of lines that draws in its own window and has its own visibility, width and brightness */
  kind?: number;
  /** brightness multiplier (default 1) */
  bright?: number;
  /** override the draw start (0..1); default: assigned by window() / finish() */
  order?: number;
  /** override the draw duration */
  dur?: number;
  /** morph delay 0..1 (default 0) and arc height multiplier (default 1) */
  delay?: number;
  arc?: number;
  /**
   * level of detail: 0 = essential (always drawn), 1 = secondary, 2 = fine. Lines of level L fade out when
   * one world unit spans fewer than `lodPx[L]` pixels on screen (so a far ship stays a delicate, countable
   * engraving instead of merging into a glow).
   */
  lod?: number;
}

interface Seg {
  a: THREE.Vector3;
  b: THREE.Vector3;
  ma?: THREE.Vector3;
  mb?: THREE.Vector3;
  kind: number;
  bright: number;
  order?: number;
  dur?: number;
  delay: number;
  arc: number;
  lod: number;
  /** stroke index (segments of one polyline share it) and position along it */
  stroke: number;
  s0: number;
  s1: number;
  /** the morph pose's own polyline: where this segment runs along it [from, to], its length and a phase 0..1 for
   *  the thought pulses that travel along it (+2 on the phase marks a sulcus, which fades when the mind is small;
   *  LatticeOpts.mindRadii; none: no pulses) */
  mpath?: [number, number, number, number];
}

/** collects ruled segments; LatticeLines turns them into one GPU mesh */
export class SegBuilder {
  readonly segs: Seg[] = [];
  private strokes: { kind: number; len: number; key: number }[] = [];
  private windows: ([number, number] | undefined)[] = [];
  /** how strokes in a kind are sequenced: 'key' (ascending sort key), or 'given' (insertion order) */
  sweep: 'key' | 'given' = 'key';

  /** draw kind `kind` while draw goes from `a` to `b` (its strokes start staggered across the window) */
  window(kind: number, a: number, b: number) {
    this.windows[kind] = [a, b];
    return this;
  }

  /** one straight segment (its own stroke) */
  line(a: THREE.Vector3Like, b: THREE.Vector3Like, o: SegOpts & { key?: number } = {}) {
    return this.poly([a, b], o);
  }

  /**
   * a polyline drawn as one pen stroke. `key` orders strokes inside their kind's window
   * (default: the stroke's lowest y, so things draw bottom-up).
   */
  poly(pts: THREE.Vector3Like[], o: SegOpts & { closed?: boolean; key?: number } = {}) {
    const P = pts.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    if (o.closed && P.length > 2) P.push(P[0].clone());
    if (P.length < 2) return this;
    const stroke = this.strokes.length;
    let len = 0;
    const lens: number[] = [];
    for (let i = 0; i < P.length - 1; i++) {
      const l = P[i].distanceTo(P[i + 1]);
      lens.push(l);
      len += l;
    }
    const kind = o.kind ?? 0;
    let acc = 0;
    for (let i = 0; i < P.length - 1; i++) {
      if (lens[i] < 1e-7) continue;
      this.segs.push({
        a: P[i],
        b: P[i + 1],
        kind,
        bright: o.bright ?? 1,
        order: o.order,
        dur: o.dur,
        delay: o.delay ?? 0,
        arc: o.arc ?? 1,
        lod: o.lod ?? 0,
        stroke,
        s0: len > 0 ? acc / len : 0,
        s1: len > 0 ? (acc + lens[i]) / len : 1,
      });
      acc += lens[i];
    }
    this.strokes.push({ kind, len, key: o.key ?? Math.min(...P.map((p) => p.y)) });
    return this;
  }

  get count() {
    return this.segs.length;
  }

  /** resolve draw orders: each kind's strokes are staggered over its window; each stroke's pen takes `penFrac` of it */
  finish(penFrac = 0.35) {
    for (let k = 0; k < LATTICE_KINDS; k++) {
      const w = this.windows[k] ?? [0, 1];
      const ids = this.strokes.map((s, i) => [s, i] as const).filter(([s]) => s.kind === k);
      if (!ids.length) continue;
      const sorted = this.sweep === 'key' ? [...ids].sort((p, q) => p[0].key - q[0].key) : ids;
      const n = sorted.length;
      const span = w[1] - w[0];
      const pen = span * Math.min(1, penFrac + 1 / Math.max(1, n));
      const rank = new Map<number, number>();
      sorted.forEach(([, i], r) => rank.set(i, r));
      for (const s of this.segs) {
        if (s.kind !== k || s.order !== undefined) continue;
        const r = rank.get(s.stroke) ?? 0;
        const start = w[0] + (n > 1 ? (r / (n - 1)) * (span - pen) : 0);
        s.order = start + s.s0 * pen;
        s.dur = Math.max(1e-4, (s.s1 - s.s0) * pen);
      }
    }
    for (const s of this.segs) {
      if (s.order === undefined) s.order = 0;
      if (s.dur === undefined) s.dur = 1e-4;
    }
    return this;
  }
}

/** the thought pulses along the mind's folds (LatticeState.pulse): speed (brain units/s along a fold; the brain is
 *  2 units long), the bead's half-length (units) and its brightness over the line's */
export const PULSE = { speed: 0.42, width: 0.05, gain: 1.7 };
/** the mind small on screen (its length in px at the frame's height): below px[1] its sulci fade toward (1 - dim) of
 *  their weight, fully by px[0] (the outline, the midline and the fissures keep theirs) */
export const MIND_SMALL = { px: [260, 560], dim: 0.68 };

const VERT = /* glsl */ `
  attribute vec2 corner;
  attribute vec3 aA; attribute vec3 aB; attribute vec3 aMA; attribute vec3 aMB;
  attribute vec4 aInfo;   // order, dur, kind, bright
  attribute vec3 aMorph;  // delay, arc, lod
  attribute vec4 aPath;   // the morph pose's polyline: from, to, length, phase (phase < 0: no pulses; phase >= 2: a sulcus)
  uniform mat4 uBaseView, uBaseProj;
  uniform vec3 uMindR;     // the morph pose's radii (local); 0 = no mind shading
  uniform float uMindShade, uPulse, uPulseT;
  uniform float uPxH, uFocus, uCoC, uDefocus;
  uniform float uDraw, uToMind, uSpread, uArc, uWidth, uHaloPx;
  uniform float uKindVis[${LATTICE_KINDS}];
  uniform float uKindW[${LATTICE_KINDS}];
  uniform vec3 uMindC;
  uniform vec3 uLodPx;     // px per world unit below which lod 1 / lod 2 lines vanish; .x = the density reference
  uniform float uDetail;   // > 1 keeps more lines at a distance

  varying float vSide; varying float vHw; varying float vW; varying float vE; varying float vB;
  varying float vHead; varying float vAlong; varying float vHaloR;
  varying float vPS; varying float vPC; varying float vPOn;
  vec3 toNear(vec3 a, vec3 b, float zc) { return a + (b - a) * clamp((zc - a.z) / (b.z - a.z), 0.0, 1.0); }
  void main(){
    int kind = int(aInfo.z + 0.5);
    float kv = uKindVis[kind];
    float f = clamp((uDraw - aInfo.x) / max(aInfo.y, 1e-5), 0.0, 1.0);
    float mt = clamp(uToMind * (1.0 + uSpread) - aMorph.x * uSpread, 0.0, 1.0);
    mt = mt * mt * (3.0 - 2.0 * mt);
    vec3 A = mix(aA, aMA, mt);
    vec3 B = mix(aB, aMB, mt);
    float arc = sin(3.14159265 * mt) * aMorph.y;
    vec3 mid = 0.5 * (A + B);
    vec3 lift = vec3(0.0, uArc, 0.0) + (uMindC - mid) * 0.22;
    A += lift * arc; B += lift * arc;
    if (f <= 0.0 || kv <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vSide = 0.0; vHw = 1.0; vW = 0.0; vE = 0.0; vB = 0.0; vHead = 0.0; vAlong = 0.0; vHaloR = 1.0; return; }
    vec3 Bd = mix(A, B, f);
    mat4 vm = uBaseView * modelMatrix;
    vec3 va = (vm * vec4(A, 1.0)).xyz;
    vec3 vb = (vm * vec4(Bd, 1.0)).xyz;
    float near = uBaseProj[3][2] / (uBaseProj[2][2] - 1.0);
    float zc = -near * 1.05;
    if (va.z > zc && vb.z > zc) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vSide = 0.0; vHw = 1.0; vW = 0.0; vE = 0.0; vB = 0.0; vHead = 0.0; vAlong = 0.0; vHaloR = 1.0; return; }
    if (va.z > zc) va = toNear(va, vb, zc);
    if (vb.z > zc) vb = toNear(vb, va, zc);
    vec4 ca = uBaseProj * vec4(va, 1.0);
    vec4 cb = uBaseProj * vec4(vb, 1.0);
    float aspect = uBaseProj[1][1] / uBaseProj[0][0];
    vec2 sa = ca.xy / ca.w; vec2 sb = cb.xy / cb.w;
    sa.x *= aspect; sb.x *= aspect;
    vec2 d = sb - sa;
    d = length(d) < 1e-7 ? vec2(1.0, 0.0) : normalize(d);
    vec2 nrm = vec2(-d.y, d.x);
    float k = uPxH * min(1.0, aspect) / 1080.0;
    float w = uWidth * uKindW[kind] * k;
    vec3 vc = corner.x < 0.5 ? va : vb;
    float z = max(0.05, -vc.z);
    // level of detail: how many pixels one local unit spans here
    float mscale = length(modelMatrix[0].xyz);
    float ppu = 0.5 * uPxH * uBaseProj[1][1] / z * mscale * uDetail;
    float lod = aMorph.z;
    float lodVis = lod < 0.5 ? 1.0 : lod < 1.5 ? smoothstep(uLodPx.y * 0.7, uLodPx.y * 1.3, ppu) : smoothstep(uLodPx.z * 0.7, uLodPx.z * 1.3, ppu);
    // density: far away, many lines share few pixels; dim and thin them so they never bloom into a blob
    float dens = clamp(ppu / max(uLodPx.x, 1e-3), 0.3, 1.0);
    w *= mix(0.72, 1.0, dens);
    float coc = uDefocus * uCoC * abs(1.0 / z - 1.0 / uFocus);
    float we = sqrt(w * w + coc * coc);
    vE = clamp(w / we, 0.04, 1.0);
    float haloR = (uHaloPx * k * dens + 0.5 * coc);
    float hw = we * 0.5 + 1.2 + haloR * 1.6;
    vec4 c = corner.x < 0.5 ? ca : cb;
    vec2 off = nrm * corner.y * hw * 2.0 / uPxH + d * (corner.x * 2.0 - 1.0) * (we * 0.5 + 0.8) * 2.0 / uPxH;
    off.x /= aspect;
    c.xy += off * c.w;
    gl_Position = c;
    vSide = corner.y; vHw = hw; vW = we; vB = aInfo.w * kv * lodVis * mix(0.45, 1.0, dens); vAlong = corner.x;
    vPS = 0.0; vPC = -10.0; vPOn = 0.0;
    if (uMindR.x > 0.0 && mt > 0.0) {
      // the mind reads as a solid of light: lines on the far side of the brain dim, the near face a little less
      // bright than its rim (where the surface turns away), the inside (cells, the net) in between
      vec3 midL = 0.5 * (A + Bd);
      vec3 dl = (midL - uMindC) / uMindR;
      vec3 nv = normalize(mat3(vm) * normalize(dl / uMindR));
      vec3 pv = (vm * vec4(midL, 1.0)).xyz;
      float facing = dot(nv, normalize(-pv));
      float surf = mix(0.2, 1.0, smoothstep(-0.32, 0.18, facing)) * (1.0 - 0.28 * smoothstep(0.45, 0.95, facing));
      float shade = mix(0.36, surf, smoothstep(0.55, 0.85, length(dl)));
      // small on screen, the sulci (aPath.w >= 2) step back to a faint texture and the outline and the fissures
      // carry the shape (a labyrinth of full-weight lines in a small brain reads as a scribble)
      float brainPx = (ppu / max(uDetail, 1e-3)) * 2.0 * uMindR.x;
      float small = 1.0 - smoothstep(${MIND_SMALL.px[0].toFixed(1)}, ${MIND_SMALL.px[1].toFixed(1)}, brainPx);
      float sulc = step(2.0, aPath.w);
      shade *= 1.0 - ${MIND_SMALL.dim.toFixed(2)} * small * sulc;
      vB *= mix(1.0, shade, uMindShade * mt);
      // thoughts: a bead of light runs along each fold of the brain now and then (the gap is the polyline's length
      // again plus a pause, each with its own phase), slow and sparse
      if (aPath.w >= 0.0 && uPulse > 0.0) {
        float period = aPath.z * 3.0 + 1.6;
        vPC = mod(uPulseT * ${PULSE.speed.toFixed(3)} + fract(aPath.w) * period, period) - 0.15;
        vPS = corner.x < 0.5 ? aPath.x : aPath.y;
        vPOn = uPulse * mt * smoothstep(-0.2, 0.3, facing);
      }
    }
    if (vB <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vHead = (f < 0.999) ? 1.0 : 0.0;
    vHaloR = max(haloR, 0.5);
  }`;

const FRAG = /* glsl */ `
  uniform vec3 uColor, uCore; uniform float uGlow, uHalo, uHeadGain;
  varying float vSide; varying float vHw; varying float vW; varying float vE; varying float vB;
  varying float vHead; varying float vAlong; varying float vHaloR;
  varying float vPS; varying float vPC; varying float vPOn;
  void main(){
    if (vB <= 0.0) discard;
    float dp = (vPS - vPC) / ${PULSE.width.toFixed(3)};
    float bead = vPOn * exp(-dp * dp) * ${PULSE.gain.toFixed(2)};
    float d = abs(vSide) * vHw;
    float hwc = max(vW, 0.9) * 0.5;
    float core = 1.0 - smoothstep(hwc - 0.55, hwc + 0.65, d);
    core *= min(1.0, vW / 0.9);
    float halo = exp(-(d * d) / (vHaloR * vHaloR * 2.0)) * uHalo;
    float head = vHead * smoothstep(0.55, 1.0, vAlong) * uHeadGain + bead;
    vec3 col = (uColor * core * (1.0 + head) + uCore * halo * (1.0 + 0.5 * head)) * vE * vB * uGlow;
    col = mix(col, vec3(1.0) * length(col) * 0.75, clamp(head * core * 0.5, 0.0, 0.6));
    gl_FragColor = vec4(col, 1.0);
  }`;

export interface LatticeOpts {
  /** core width in pixels at 1080 short side (default 1.6) */
  width?: number;
  /** per-kind width multipliers (default 1) */
  kindWidth?: number[];
  /** line colour (default PS.lattice) and halo colour (default PS.latticeCore) */
  color?: THREE.ColorRepresentation;
  core?: THREE.ColorRepresentation;
  /** HDR gain of the core (default 2.4) */
  intensity?: number;
  /** halo radius px (default 2.2) and strength (default 0.22) */
  haloPx?: number;
  halo?: number;
  /** how much the lines widen out of focus (default 0.4; 0 = always crisp) */
  defocus?: number;
  /** morph arc height (local units) and the point the arc pulls toward */
  arc?: number;
  mindCentre?: THREE.Vector3;
  /** the morph pose's radii round mindCentre (local units): turns on the mind's shading (far side dim) and pulses */
  mindRadii?: THREE.Vector3;
  /** morph stagger: how much of toMind's range the per-segment delays spread over (default 0.8) */
  spread?: number;
  /** [density reference, lod-1 threshold, lod-2 threshold] in px per local unit (default [14, 9, 20]) */
  lodPx?: [number, number, number];
  /**
   * 'add' (default): lines sum like light. 'max': where lines overlap the brightest one wins, so a dense
   * close-up never piles up into a white bloom (every line stays distinct and countable).
   */
  blend?: 'add' | 'max';
}

export interface LatticeState {
  /** reveal 0..1 (segments draw in their order) */
  draw?: number;
  /** HDR multiplier (default 1) */
  glow?: number;
  /** morph to the second pose 0..1 */
  toMind?: number;
  /** visibility per kind (0..1, default 1) */
  kindVis?: number[];
  /** width override (px at 1080) */
  width?: number;
  /** level-of-detail multiplier (default 1; 2 keeps lod-1 and lod-2 lines out to twice the distance) */
  detail?: number;
  /** the morph pose seen as a solid: 0 flat (every line alike), 1 the far side dims (needs mindRadii; default 0) */
  mindShade?: number;
  /** thought pulses along the morph pose's polylines 0..1 (needs mindRadii and Seg.mpath; default 0), at time t */
  pulse?: number;
  t?: number;
}

/** one GPU mesh of ruled lattice segments (instanced ribbons) */
export class LatticeLines {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly count: number;
  /** CPU copies for the glow halo and anchor queries */
  private A: Float32Array;
  private B: Float32Array;
  private MA: Float32Array;
  private MB: Float32Array;
  private info: Float32Array;
  private morph: Float32Array;
  private state: Required<Omit<LatticeState, 'width' | 'detail' | 'mindShade' | 'pulse' | 't'>> & { width?: number } = { draw: 1, glow: 1, toMind: 0, kindVis: new Array(LATTICE_KINDS).fill(1) };

  constructor(cin: Cinema, b: SegBuilder, o: LatticeOpts = {}) {
    b.finish();
    const n = (this.count = b.segs.length);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
    g.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 1, -1, 0, 1, 1, 1], 2));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    this.A = new Float32Array(n * 3);
    this.B = new Float32Array(n * 3);
    this.MA = new Float32Array(n * 3);
    this.MB = new Float32Array(n * 3);
    this.info = new Float32Array(n * 4);
    this.morph = new Float32Array(n * 3);
    const path = new Float32Array(n * 4);
    b.segs.forEach((s, i) => {
      path.set(s.mpath ?? [0, 0, 0, -1], i * 4);
      s.a.toArray(this.A, i * 3);
      s.b.toArray(this.B, i * 3);
      (s.ma ?? s.a).toArray(this.MA, i * 3);
      (s.mb ?? s.b).toArray(this.MB, i * 3);
      this.info.set([s.order ?? 0, s.dur ?? 1e-4, s.kind, s.bright], i * 4);
      this.morph.set([s.delay, s.arc, s.lod], i * 3);
    });
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(this.A, 3));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(this.B, 3));
    g.setAttribute('aMA', new THREE.InstancedBufferAttribute(this.MA, 3));
    g.setAttribute('aMB', new THREE.InstancedBufferAttribute(this.MB, 3));
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(this.info, 4));
    g.setAttribute('aMorph', new THREE.InstancedBufferAttribute(this.morph, 3));
    g.setAttribute('aPath', new THREE.InstancedBufferAttribute(path, 4));
    g.instanceCount = n;
    const L = cin.lensUniforms;
    const kw = new Array(LATTICE_KINDS).fill(1);
    (o.kindWidth ?? []).forEach((v, i) => (kw[i] = v));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uBaseView: L.uBaseView,
        uBaseProj: L.uBaseProj,
        uPxH: L.uPxH,
        uFocus: L.uFocus,
        uCoC: L.uCoC,
        uDefocus: { value: o.defocus ?? 0.4 },
        uDraw: { value: 1 },
        uToMind: { value: 0 },
        uSpread: { value: o.spread ?? 0.8 },
        uArc: { value: o.arc ?? 0 },
        uMindC: { value: (o.mindCentre ?? new THREE.Vector3()).clone() },
        uMindR: { value: (o.mindRadii ?? new THREE.Vector3()).clone() },
        uMindShade: { value: 0 },
        uPulse: { value: 0 },
        uPulseT: { value: 0 },
        uWidth: { value: o.width ?? 1.6 },
        uHaloPx: { value: o.haloPx ?? 2.2 },
        uLodPx: { value: new THREE.Vector3(...(o.lodPx ?? [14, 9, 20])) },
        uDetail: { value: 1 },
        uKindVis: { value: new Array(LATTICE_KINDS).fill(1) },
        uKindW: { value: kw },
        uColor: { value: new THREE.Color(o.color ?? PS.lattice).multiplyScalar(o.intensity ?? 2.4) },
        uCore: { value: new THREE.Color(o.core ?? PS.latticeCore).multiplyScalar(o.intensity ?? 2.4) },
        uGlow: { value: 1 },
        uHalo: { value: o.halo ?? 0.22 },
        uHeadGain: { value: 2.2 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      ...(o.blend === 'max'
        ? { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }
        : { blending: THREE.AdditiveBlending }),
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  /** pose for this sub-frame */
  set(s: LatticeState) {
    const u = this.mat.uniforms;
    this.state.draw = s.draw ?? 1;
    this.state.glow = s.glow ?? 1;
    this.state.toMind = s.toMind ?? 0;
    const kv = this.state.kindVis;
    for (let i = 0; i < LATTICE_KINDS; i++) kv[i] = s.kindVis?.[i] ?? 1;
    u.uDraw.value = this.state.draw;
    u.uGlow.value = this.state.glow;
    u.uToMind.value = this.state.toMind;
    (u.uKindVis.value as number[]).splice(0, LATTICE_KINDS, ...kv);
    if (s.width !== undefined) u.uWidth.value = s.width;
    u.uDetail.value = s.detail ?? 1;
    u.uMindShade.value = s.mindShade ?? 0;
    u.uPulse.value = s.pulse ?? 0;
    u.uPulseT.value = s.t ?? 0;
  }

  /** CPU replica of the shader: segment i's current local endpoints; false if not visible */
  segAt(i: number, outA: THREE.Vector3, outB: THREE.Vector3) {
    const st = this.state;
    const kind = this.info[i * 4 + 2] | 0;
    const kv = st.kindVis[kind] ?? 1;
    const f = Math.min(1, Math.max(0, (st.draw - this.info[i * 4]) / Math.max(this.info[i * 4 + 1], 1e-5)));
    if (f <= 0 || kv <= 0.001) return false;
    const spread = this.mat.uniforms.uSpread.value as number;
    let mt = Math.min(1, Math.max(0, st.toMind * (1 + spread) - this.morph[i * 3] * spread));
    mt = mt * mt * (3 - 2 * mt);
    const j = i * 3;
    outA.set(this.A[j] + (this.MA[j] - this.A[j]) * mt, this.A[j + 1] + (this.MA[j + 1] - this.A[j + 1]) * mt, this.A[j + 2] + (this.MA[j + 2] - this.A[j + 2]) * mt);
    outB.set(this.B[j] + (this.MB[j] - this.B[j]) * mt, this.B[j + 1] + (this.MB[j + 1] - this.B[j + 1]) * mt, this.B[j + 2] + (this.MB[j + 2] - this.B[j + 2]) * mt);
    const arc = Math.sin(Math.PI * mt) * this.morph[i * 3 + 1];
    if (arc !== 0) {
      const C = this.mat.uniforms.uMindC.value as THREE.Vector3;
      const lift = (this.mat.uniforms.uArc.value as number);
      const mx = (outA.x + outB.x) / 2, my = (outA.y + outB.y) / 2, mz = (outA.z + outB.z) / 2;
      const lx = (C.x - mx) * 0.22, ly = lift + (C.y - my) * 0.22, lz = (C.z - mz) * 0.22;
      outA.x += lx * arc; outA.y += ly * arc; outA.z += lz * arc;
      outB.x += lx * arc; outB.y += ly * arc; outB.z += lz * arc;
    }
    outB.lerpVectors(outA, outB, f);
    return true;
  }

  /** brightness of segment i's family right now (kind visibility × segment brightness) */
  segBright(i: number) {
    return (this.state.kindVis[this.info[i * 4 + 2] | 0] ?? 1) * this.info[i * 4 + 3];
  }

  /**
   * The soft PS.latticeCore halo of the visible lines, stroked into cin.glow (the HDR overlay,
   * so it blooms like light). Call once per frame from a section's hud(). `amount` 0..1+.
   */
  drawGlow(cin: Cinema, amount = 1, o: { color?: string; width?: number; skipKinds?: number[] } = {}) {
    if (amount <= 0.001) return;
    const cam = cin.camera;
    cam.fov = cin.lens.fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    this.mesh.updateWorldMatrix(true, false);
    const M = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(this.mesh.matrixWorld);
    const e = M.elements;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const W = cin.W;
    const H = cin.H;
    const proj = (p: THREE.Vector3) => {
      const w = e[3] * p.x + e[7] * p.y + e[11] * p.z + e[15];
      if (w <= 0.05) return null;
      return [((e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12]) / w * 0.5 + 0.5) * W, (1 - ((e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]) / w * 0.5 + 0.5)) * H] as const;
    };
    const g = cin.glow;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    const skip = new Set(o.skipKinds ?? []);
    // the same level of detail as the shader, judged at the mesh's centre
    const centre = new THREE.Vector3().setFromMatrixPosition(this.mesh.matrixWorld);
    const zc = Math.max(0.05, -centre.clone().applyMatrix4(cam.matrixWorldInverse).z);
    const mscale = new THREE.Vector3().setFromMatrixColumn(this.mesh.matrixWorld, 0).length();
    const U = this.mat.uniforms;
    const ppu = ((0.5 * cin.H * cam.projectionMatrix.elements[5]) / zc) * mscale * (U.uDetail.value as number);
    const L = U.uLodPx.value as THREE.Vector3;
    const sm = (a: number, b: number, x: number) => {
      const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };
    const lodVis = [1, sm(L.y * 0.7, L.y * 1.3, ppu), sm(L.z * 0.7, L.z * 1.3, ppu)];
    const dens = Math.min(1, Math.max(0.3, ppu / L.x));
    // close up, the halo would cover the whole hero in a haze: thin it as the hero grows on screen
    const close = Math.min(1, Math.max(0.2, (2.2 * L.x) / ppu));
    amount *= dens * dens * close;
    // two passes: a wide faint bloom and a tighter core glow; brightness buckets keep it to a few strokes
    const buckets = new Map<number, Path2D>();
    for (let i = 0; i < this.count; i++) {
      if (skip.has(this.info[i * 4 + 2] | 0)) continue;
      if (!this.segAt(i, a, b)) continue;
      const br = this.segBright(i) * lodVis[Math.round(this.morph[i * 3 + 2])];
      if (br < 0.05) continue;
      const pa = proj(a);
      const pb = proj(b);
      if (!pa || !pb) continue;
      const key = Math.min(4, Math.round(br * 4));
      let p = buckets.get(key);
      if (!p) buckets.set(key, (p = new Path2D()));
      p.moveTo(pa[0], pa[1]);
      p.lineTo(pb[0], pb[1]);
    }
    const col = o.color ?? PS.latticeCore;
    const w0 = o.width ?? 7;
    for (const [key, p] of buckets) {
      const br = (key / 4) * amount * this.state.glow;
      g.strokeStyle = col;
      g.globalAlpha = Math.min(1, 0.022 * br);
      g.lineWidth = w0 * 2.2;
      g.stroke(p);
      g.globalAlpha = Math.min(1, 0.05 * br);
      g.lineWidth = w0 * 0.8;
      g.stroke(p);
    }
    g.restore();
  }
}

/** a ruled tick-marked straight line (helper for construction: dimension lines with end bars and ticks) */
export function dimensionLine(b: SegBuilder, a: THREE.Vector3, c: THREE.Vector3, up: THREE.Vector3, o: SegOpts & { step: number; tick: number; major?: number; key?: number }) {
  b.line(a, c, o);
  const len = a.distanceTo(c);
  const dir = c.clone().sub(a).normalize();
  const n = Math.floor(len / o.step + 1e-6);
  for (let i = 0; i <= n; i++) {
    const p = a.clone().addScaledVector(dir, i * o.step);
    const big = o.major && i % o.major === 0;
    const h = o.tick * (big ? 2 : 1);
    b.line(p.clone().addScaledVector(up, -h * 0.5), p.clone().addScaledVector(up, h), { ...o, bright: (o.bright ?? 1) * (big ? 1 : 0.7), key: (o.key ?? 0) + i * 1e-3 });
  }
  // end bars
  for (const p of [a, c]) b.line(p.clone().addScaledVector(up, -o.tick * 2), p.clone().addScaledVector(up, o.tick * 3), { ...o, key: o.key });
}
