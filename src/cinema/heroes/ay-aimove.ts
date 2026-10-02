import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';

/**
 * THE AI'S MOVE (No. 02 "And Yet", r2 item 10): how the new player of light
 * acts on the board WITHOUT HANDS. It never lifts a finger: its moves are made
 * of RULED LIGHT, the drawing system No. 08 "Point a Stick" gave the machine
 * (heroes/ps-lattice.ts, ps-stick.ts): thin, perfectly straight lines of cold
 * blue-white light, a constant number of pixels wide, with ruler ticks, a pen
 * head, and a draughtsman's-cross flash where they land.
 *
 * The vocabulary (every piece is a pure function of what you pass this frame):
 *   select   corner brackets snap round the piece, like a selected object on a screen
 *   tether   ruled lines from the player's BRAIN to the brackets' top corners
 *            ("no body, just a brain"): the AI holds its piece with attention, not a hand
 *   plan     the route draws itself on the board before the piece moves (a ruled
 *            line with ticks and a target reticle on the square)
 *   move     pick-and-place: straight up, straight across, straight down, each leg
 *            a quintic ease that starts and stops dead (no arc, no overshoot, no wobble)
 *   strike   one ruled line that taps the board (the ape-god's index tap, as light)
 *
 * ---------------------------------------------------------------- API
 *   import { RuledLight, AI_BOX, pieceBox, pickPlace, brackets, tethers, groundLine, reticle, strike } from '../../../heroes/ay-aimove.ts';
 *
 *   const rl = new RuledLight(ctx.cin.lensUniforms);   // setup
 *   ctx.group.add(rl.group);
 *
 *   // per sub-frame: collect this frame's lines, then upload them
 *   rl.begin();
 *   const box = pieceBox(ai.group);                       // the AI piece's selection box (8 world corners)
 *   brackets(rl, box, { draw: 0..1, alpha });             // the selection
 *   tethers(rl, lp.head(), box.top, { t, t0, dur, release, back, alpha });   // brain -> top corners
 *   groundLine(rl, a, b, { draw, alpha, ticks });          // the planned route on the board
 *   reticle(rl, centre, size, tangent, { draw, alpha });  // the target square
 *   strike(rl, from, to, { t, at, dur, hold, back });      // a tap that ARRIVES on a word
 *   rl.flash(point, amount, since);                       // a draughtsman's-cross flash
 *   rl.end();
 *   // once per frame, from hud(): the soft halo into cin.glow (optional)
 *   rl.drawGlow(cin, 1);
 *
 *   pickPlace(t, t0, t1, from, to, lift) -> the piece's position on its plotted path
 *
 * Rendering: camera-facing ribbons (additive HDR, depth-tested, no depth write)
 * that skip the lens jitter and widen by the circle of confusion instead, so a
 * line out of focus stays one smooth stroke (the No. 08 stick's recipe). Needs
 * only the cinema's lens uniforms.
 */

// ---------------------------------------------------------------- the look
/** line colour (pale blue-white) and halo (Cherenkov blue: the AI's heraldry, PS.lattice / PS.latticeCore of No. 08) */
const LINE = new THREE.Color('#CFE6FF');
const CORE = new THREE.Color('#3D7BFF');

// ---------------------------------------------------------------- shaders (after ps-stick.ts BEAM_* / FLASH_*)
const RULE_VERT = /* glsl */ `
  attribute vec2 corner;
  attribute vec3 aFrom; attribute vec3 aTo;
  attribute vec4 aInfo;   // tail, head (fractions from 'from'), alpha, tick step (world units; 0 = none)
  attribute vec4 aInfo2;  // width px at 1080, pulse (0..1 along, < 0 none), tick anchor (0 from, 1 to), pen-head gain
  uniform mat4 uBaseView, uBaseProj;
  uniform float uPxH, uFocus, uCoC;
  varying float vSide; varying float vHw; varying float vW; varying float vAlpha; varying float vS; varying float vStep;
  varying float vU; varying float vE; varying float vK; varying float vF; varying float vPulse; varying float vTip;
  void main(){
    float tail = aInfo.x; float head = aInfo.y;
    vAlpha = aInfo.z; vStep = aInfo.w; vPulse = aInfo2.y; vTip = aInfo2.w;
    vSide = 0.0; vHw = 1.0; vW = 0.0; vS = 0.0; vU = 0.0; vE = 0.0; vK = 1.0; vF = 0.0;
    if (aInfo.z <= 0.0 || head <= tail) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 va = (uBaseView * vec4(mix(aFrom, aTo, tail), 1.0)).xyz;
    vec3 vb = (uBaseView * vec4(mix(aFrom, aTo, head), 1.0)).xyz;
    float near = uBaseProj[3][2] / (uBaseProj[2][2] - 1.0);
    float zc = -near * 1.05;
    float sA = tail, sB = head;
    if (va.z > zc && vb.z > zc) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    if (va.z > zc) { float k = clamp((zc - va.z) / (vb.z - va.z), 0.0, 1.0); va = mix(va, vb, k); sA = mix(sA, sB, k); }
    if (vb.z > zc) { float k = clamp((zc - vb.z) / (va.z - vb.z), 0.0, 1.0); vb = mix(vb, va, k); sB = mix(sB, sA, k); }
    vec4 ca = uBaseProj * vec4(va, 1.0);
    vec4 cb = uBaseProj * vec4(vb, 1.0);
    float aspect = uBaseProj[1][1] / uBaseProj[0][0];
    vec2 pa = ca.xy / ca.w; vec2 pb = cb.xy / cb.w;
    pa.x *= aspect; pb.x *= aspect;
    vec2 d = pb - pa;
    d = length(d) < 1e-7 ? vec2(1.0, 0.0) : normalize(d);
    vec2 nrm = vec2(-d.y, d.x);
    float k = uPxH * min(1.0, aspect) / 1080.0;
    float w = aInfo2.x * k;
    vec3 vc = corner.x < 0.5 ? va : vb;
    float z = max(0.05, -vc.z);
    float coc = 0.35 * uCoC * abs(1.0 / z - 1.0 / uFocus);
    float we = sqrt(w * w + coc * coc);
    vE = clamp(w / we, 0.05, 1.0);
    float hw = we * 0.5 + 9.0 * k;   // room for the ruler ticks and the halo
    vec4 c = corner.x < 0.5 ? ca : cb;
    vec2 off = nrm * corner.y * hw * 2.0 / uPxH + d * (corner.x * 2.0 - 1.0) * (we * 0.5 + 1.0) * 2.0 / uPxH;
    off.x /= aspect;
    c.xy += off * c.w;
    gl_Position = c;
    vSide = corner.y; vHw = hw; vW = we; vK = k;
    float len = distance(aFrom, aTo);
    float f = mix(sA, sB, corner.x);
    vF = f;
    vS = (aInfo2.z > 0.5 ? (1.0 - f) : f) * len;   // world distance from the tick anchor (perspective-correct)
    vU = corner.x;
  }`;

const RULE_FRAG = /* glsl */ `
  uniform vec3 uColor, uCore;
  varying float vSide; varying float vHw; varying float vW; varying float vAlpha; varying float vS; varying float vStep;
  varying float vU; varying float vE; varying float vK; varying float vF; varying float vPulse; varying float vTip;
  void main(){
    float dpx = vSide * vHw;
    float d = abs(dpx);
    float hwc = max(vW, 1.0) * 0.5;
    float core = (1.0 - smoothstep(hwc - 0.5, hwc + 0.7, d)) * min(1.0, vW);
    float halo = exp(-d * d / (2.0 * 5.0 * vK * vK)) * 0.22;
    // ruler ticks on one side: every step, a long one every fifth; ~1 px at any distance
    float ticks = 0.0;
    if (vStep > 0.0) {
      float x = vS / vStep;
      float fw = max(fwidth(x), 1e-5);
      float nearest = abs(fract(x + 0.5) - 0.5);
      float line = 1.0 - smoothstep(0.6 * fw, 1.6 * fw, nearest);
      float idx = floor(x + 0.5);
      float isMajor = 1.0 - step(0.5, abs(mod(idx, 5.0)));
      float len = mix(4.5, 8.0, isMajor) * vK;
      float side = smoothstep(hwc + 0.2, hwc + 1.2, dpx) * (1.0 - smoothstep(hwc + len - 0.8, hwc + len + 0.6, dpx));
      ticks = line * side * (1.0 - smoothstep(0.18, 0.4, fw)) * mix(0.45, 0.85, isMajor);
    }
    // the pen head: brightest at the drawing end
    float tip = smoothstep(0.85, 1.0, vU) * vTip;
    // a signal bead running along the line (the command going out)
    float pulse = vPulse >= 0.0 ? exp(-pow((vF - vPulse) * 18.0, 2.0)) : 0.0;
    vec3 col = uColor * (core * (1.0 + 1.5 * tip + 3.0 * pulse) + ticks) + uCore * halo * (1.0 + tip + 2.0 * pulse);
    gl_FragColor = vec4(col * vAlpha * vE, 1.0);
  }`;

const FLASH_VERT = /* glsl */ `
  attribute vec2 corner;
  attribute vec3 aPos; attribute vec2 aF;   // flash amount, since (s)
  uniform mat4 uBaseView, uBaseProj; uniform float uPxH; uniform float uSize;
  varying vec2 vC; varying float vF; varying float vSince;
  void main(){
    vF = aF.x; vSince = aF.y; vC = vec2(0.0);
    if (aF.x <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec4 c = uBaseProj * (uBaseView * vec4(aPos, 1.0));
    float aspect = uBaseProj[1][1] / uBaseProj[0][0];
    float k = uPxH * min(1.0, aspect) / 1080.0;
    float r = uSize * k;
    vC = (corner * 2.0 - 1.0);
    vec2 off = vC * r * 2.0 / uPxH;
    off.x /= aspect;
    c.xy += off * c.w;
    c.z -= 0.002 * c.w;
    gl_Position = c;
  }`;
const FLASH_FRAG = /* glsl */ `
  uniform vec3 uColor, uCore;
  varying vec2 vC; varying float vF; varying float vSince;
  void main(){
    float r = length(vC);
    float core = exp(-r * r * 260.0);
    float glow = exp(-r * r * 26.0) * 0.5;
    // four ruled spikes (a draughtsman's cross, not a lens star)
    float spk = exp(-abs(vC.y) * 160.0) * exp(-abs(vC.x) * 3.2) + exp(-abs(vC.x) * 160.0) * exp(-abs(vC.y) * 3.2);
    // a thin ring expanding from the hit
    float rr = 0.12 + vSince * 2.4;
    float ring = exp(-pow((r - rr) * 70.0, 2.0)) * exp(-vSince * 5.0) * step(r, 1.0);
    vec3 col = uColor * (core * 3.0 + spk * 1.2 + ring * 0.9) + uCore * glow;
    gl_FragColor = vec4(col * vF, 1.0);
  }`;

// ---------------------------------------------------------------- the renderer
export interface RuleOpts {
  /** drawn fraction from `a` (default 0) to (default 1) */
  tail?: number;
  head?: number;
  /** brightness (default 1) */
  alpha?: number;
  /** core width in px at 1080 (default 1.6) */
  width?: number;
  /** ruler tick spacing in world units (default 0 = none) */
  ticks?: number;
  /** measure the ticks from `b` instead of `a` (so they stay put at that end while `a` moves) */
  ticksFromB?: boolean;
  /** a signal bead at this fraction along the line (default none) */
  pulse?: number;
  /** pen-head brightness at the drawing end (default 1) */
  tip?: number;
}
interface Line {
  a: THREE.Vector3;
  b: THREE.Vector3;
  o: RuleOpts;
}
interface Flash {
  p: THREE.Vector3;
  amt: number;
  since: number;
}

export interface RuledLightOpts {
  /** most lines per frame (default 128) and flashes (default 16) */
  max?: number;
  maxFlash?: number;
  /** HDR intensity (default 2.4) */
  intensity?: number;
  /** flash radius in px at 1080 (default 64) */
  flashPx?: number;
}

/** every ruled line the AI draws in a frame, in two draw calls */
export class RuledLight {
  readonly group = new THREE.Group();
  readonly beams: THREE.Mesh;
  readonly flashes: THREE.Mesh;
  readonly max: number;
  readonly maxFlash: number;
  private lines: Line[] = [];
  private fl: Flash[] = [];
  private aFrom: THREE.InstancedBufferAttribute;
  private aTo: THREE.InstancedBufferAttribute;
  private aInfo: THREE.InstancedBufferAttribute;
  private aInfo2: THREE.InstancedBufferAttribute;
  private aPos: THREE.InstancedBufferAttribute;
  private aF: THREE.InstancedBufferAttribute;
  /** the lines and flashes uploaded by the last end() (drawGlow reads them) */
  private shown: { lines: Line[]; fl: Flash[] } = { lines: [], fl: [] };

  constructor(lens: Record<string, THREE.IUniform>, o: RuledLightOpts = {}) {
    this.max = o.max ?? 128;
    this.maxFlash = o.maxFlash ?? 16;
    const quad = (n: number) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
      g.setIndex([0, 1, 2, 2, 1, 3]);
      g.instanceCount = n;
      return g;
    };
    const dyn = (n: number, k: number) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    const gb = quad(this.max);
    gb.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 1, -1, 0, 1, 1, 1], 2));
    gb.setAttribute('aFrom', (this.aFrom = dyn(this.max, 3)));
    gb.setAttribute('aTo', (this.aTo = dyn(this.max, 3)));
    gb.setAttribute('aInfo', (this.aInfo = dyn(this.max, 4)));
    gb.setAttribute('aInfo2', (this.aInfo2 = dyn(this.max, 4)));
    const I = o.intensity ?? 2.4;
    const col = LINE.clone().multiplyScalar(I);
    const core = CORE.clone().multiplyScalar(I);
    const L = lens;
    this.beams = new THREE.Mesh(
      gb,
      new THREE.ShaderMaterial({
        vertexShader: RULE_VERT,
        fragmentShader: RULE_FRAG,
        uniforms: { uBaseView: L.uBaseView, uBaseProj: L.uBaseProj, uPxH: L.uPxH, uFocus: L.uFocus, uCoC: L.uCoC, uColor: { value: col }, uCore: { value: core } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 5;
    const gf = quad(this.maxFlash);
    gf.setAttribute('corner', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    gf.setAttribute('aPos', (this.aPos = dyn(this.maxFlash, 3)));
    gf.setAttribute('aF', (this.aF = dyn(this.maxFlash, 2)));
    this.flashes = new THREE.Mesh(
      gf,
      new THREE.ShaderMaterial({
        vertexShader: FLASH_VERT,
        fragmentShader: FLASH_FRAG,
        uniforms: { uBaseView: L.uBaseView, uBaseProj: L.uBaseProj, uPxH: L.uPxH, uSize: { value: o.flashPx ?? 64 }, uColor: { value: col }, uCore: { value: core } },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.flashes.frustumCulled = false;
    this.flashes.renderOrder = 6;
    this.group.add(this.beams, this.flashes);
    this.end();
  }

  /** start collecting this sub-frame's lines */
  begin() {
    this.lines = [];
    this.fl = [];
    return this;
  }
  /** one ruled segment from a to b (world) */
  line(a: THREE.Vector3, b: THREE.Vector3, o: RuleOpts = {}) {
    if ((o.alpha ?? 1) > 0.001 && (o.head ?? 1) > (o.tail ?? 0)) this.lines.push({ a: a.clone(), b: b.clone(), o });
    return this;
  }
  /** a polyline drawn as one pen stroke: `draw` 0..1 runs the pen along its whole length */
  poly(pts: THREE.Vector3[], o: RuleOpts & { draw?: number } = {}) {
    const lens = pts.slice(1).map((p, i) => p.distanceTo(pts[i]));
    const total = lens.reduce((s, l) => s + l, 0) || 1;
    const draw = o.draw ?? 1;
    let acc = 0;
    lens.forEach((l, i) => {
      const s0 = acc / total;
      const s1 = (acc + l) / total;
      acc += l;
      const h = (draw - s0) / Math.max(1e-6, s1 - s0);
      if (h <= 0) return;
      this.line(pts[i], pts[i + 1], { ...o, head: Math.min(1, h), tip: h < 1 ? o.tip ?? 1 : 0 });
    });
    return this;
  }
  /** a draughtsman's-cross flash at p: amount 0..1+, `since` seconds since it fired (drives the ring) */
  flash(p: THREE.Vector3, amount: number, since: number) {
    if (amount > 0.001) this.fl.push({ p: p.clone(), amt: amount, since: Math.max(0, since) });
    return this;
  }
  /** upload this sub-frame's lines */
  end() {
    const n = Math.min(this.max, this.lines.length);
    for (let i = 0; i < this.max; i++) {
      const L = this.lines[i];
      if (!L || i >= n) {
        this.aInfo.setXYZW(i, 0, 0, 0, 0);
        continue;
      }
      const o = L.o;
      this.aFrom.setXYZ(i, L.a.x, L.a.y, L.a.z);
      this.aTo.setXYZ(i, L.b.x, L.b.y, L.b.z);
      this.aInfo.setXYZW(i, o.tail ?? 0, o.head ?? 1, o.alpha ?? 1, o.ticks ?? 0);
      this.aInfo2.setXYZW(i, o.width ?? 1.6, o.pulse ?? -1, o.ticksFromB ? 1 : 0, o.tip ?? 1);
    }
    for (let i = 0; i < this.maxFlash; i++) {
      const f = this.fl[i];
      if (!f) {
        this.aF.setXY(i, 0, 0);
        continue;
      }
      this.aPos.setXYZ(i, f.p.x, f.p.y, f.p.z);
      this.aF.setXY(i, f.amt, f.since);
    }
    for (const a of [this.aFrom, this.aTo, this.aInfo, this.aInfo2, this.aPos, this.aF]) a.needsUpdate = true;
    if (this.lines.length > this.max) console.warn(`[ay-aimove] ${this.lines.length} lines > max ${this.max}`);
    this.shown = { lines: this.lines.slice(0, this.max), fl: this.fl.slice(0, this.maxFlash) };
    this.group.visible = n > 0 || this.fl.length > 0;
    return this;
  }

  /** the lines' soft blue halo into cin.glow (once per frame, from hud()); `amount` 0..1+ */
  drawGlow(cin: Cinema, amount = 1) {
    if (amount <= 0.001) return;
    const g = cin.glow;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    const k = Math.min(cin.W, cin.H) / 1080;
    for (const L of this.shown.lines) {
      const al = (L.o.alpha ?? 1) * amount;
      if (al < 0.02) continue;
      const a = cin.project(L.a.clone().lerp(L.b, L.o.tail ?? 0));
      const b = cin.project(L.a.clone().lerp(L.b, L.o.head ?? 1));
      if (!a.visible && !b.visible) continue;
      if (a.z > 1 || b.z > 1) continue;
      g.strokeStyle = '#3D7BFF';
      g.globalAlpha = Math.min(1, 0.045 * al);
      g.lineWidth = 12 * k;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.globalAlpha = Math.min(1, 0.1 * al);
      g.lineWidth = 3.5 * k;
      g.stroke();
    }
    for (const f of this.shown.fl) {
      const p = cin.project(f.p);
      if (!p.visible) continue;
      const r = (40 + 110 * (1 - Math.exp(-f.since / 0.15))) * k;
      const grd = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      grd.addColorStop(0, `rgba(207,230,255,${Math.min(1, 0.5 * f.amt * amount)})`);
      grd.addColorStop(1, 'rgba(61,123,255,0)');
      g.globalAlpha = 1;
      g.fillStyle = grd;
      g.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    }
    g.restore();
  }
}

// ---------------------------------------------------------------- timing helpers (pure)
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
/** quintic ease: zero velocity AND acceleration at both ends (a machine that starts and stops dead, never jerks) */
export const quintic = (x: number) => {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
/** a flash that fires at t0: a hard bright blink decaying, plus a softer tail (0 before t0) */
export const flashAt = (t: number, t0: number, k = 1) => (t < t0 ? 0 : k * (Math.exp(-(t - t0) / 0.09) + 0.35 * Math.exp(-(t - t0) / 0.5)));

/**
 * Pick-and-place: the piece's position on its plotted path from `from` to `to` over [t0, t1]:
 * straight up by `lift`, straight across, straight down. Each leg is a quintic that stops dead at the
 * corner (legs take `legs` = [up, across, down] fractions of the time, default 0.24 / 0.52 / 0.24).
 */
export function pickPlace(t: number, t0: number, t1: number, from: THREE.Vector3, to: THREE.Vector3, lift: number, legs: [number, number, number] = [0.24, 0.52, 0.24], out = new THREE.Vector3()) {
  const u = seg(t, t0, t1);
  const [a, b] = [legs[0], legs[0] + legs[1]];
  const up = quintic(u / a) - quintic((u - b) / (1 - b));
  const across = quintic((u - a) / (b - a));
  out.copy(from).lerp(to, across);
  out.y = from.y + (to.y - from.y) * across + lift * up;
  return out;
}
/** the plotted path's corners (for drawing the plan): from, up, across, down */
export function plotPoints(from: THREE.Vector3, to: THREE.Vector3, lift: number) {
  return [from.clone(), from.clone().setY(from.y + lift), to.clone().setY(to.y + lift), to.clone()];
}

// ---------------------------------------------------------------- the AI piece's selection box
/**
 * The AI piece (pieces.ts buildAI): a rack 2·0.15 wide and 0.42 tall on a 0.12 base of radius 0.25
 * (piece units). The selection box is a little larger than the rack: HALF across, from the board to TOP.
 */
export const AI_BOX = { half: 0.19, bottom: 0.0, top: 0.58 };
export interface Box8 {
  /** the four top corners (world), in order round the box */
  top: THREE.Vector3[];
  /** the four bottom corners (world) */
  bottom: THREE.Vector3[];
  /** box centre (world) */
  centre: THREE.Vector3;
}
/** the selection box round a piece group (scale, yaw and position from the group); `topFrac` 0..1 lowers the top (a printing piece) */
export function pieceBox(group: THREE.Object3D, o: { half?: number; bottom?: number; top?: number; topFrac?: number } = {}): Box8 {
  group.updateWorldMatrix(true, false);
  const h = o.half ?? AI_BOX.half;
  const y0 = o.bottom ?? AI_BOX.bottom;
  const y1 = y0 + ((o.top ?? AI_BOX.top) - y0) * (o.topFrac ?? 1);
  const ring = (y: number) => [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ].map(([x, z]) => group.localToWorld(new THREE.Vector3(x, y, z)));
  const top = ring(y1);
  const bottom = ring(y0);
  return { top, bottom, centre: group.localToWorld(new THREE.Vector3(0, (y0 + y1) / 2, 0)) };
}

/** the same selection box for a piece that isn't there (a planned move): at `pos` on the board, turned `yaw`, at piece scale `scale` */
export function boxAt(pos: THREE.Vector3, yaw: number, scale: number, o: { half?: number; bottom?: number; top?: number } = {}): Box8 {
  const g = new THREE.Object3D();
  g.position.copy(pos);
  g.rotation.y = yaw;
  g.scale.setScalar(scale);
  g.updateMatrixWorld(true);
  return pieceBox(g, o);
}

// ---------------------------------------------------------------- the vocabulary
/** a ghost of the piece: the box's 12 edges, drawn by `draw` 0..1 (bottom ring, then the posts, then the top ring) */
export function wireBox(rl: RuledLight, box: Box8, o: { draw?: number; alpha?: number; width?: number } = {}) {
  const draw = clamp01(o.draw ?? 1);
  if (draw <= 0) return;
  const al = o.alpha ?? 1;
  const w = o.width ?? 1.4;
  const stage = (a: number, b: number) => seg(draw, a, b);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    rl.line(box.bottom[i], box.bottom[j], { head: stage(0, 0.34), alpha: al, width: w, tip: 0 });
    rl.line(box.bottom[i], box.top[i], { head: stage(0.33, 0.67), alpha: al, width: w, tip: 0 });
    rl.line(box.top[i], box.top[j], { head: stage(0.66, 1), alpha: al, width: w, tip: 0 });
  }
}

/** the selection: L-brackets at each of the box's 8 corners (`draw` grows them out of the corners) */
export function brackets(rl: RuledLight, box: Box8, o: { draw?: number; alpha?: number; frac?: number; width?: number } = {}) {
  const draw = clamp01(o.draw ?? 1);
  if (draw <= 0) return;
  const f = (o.frac ?? 0.26) * draw;
  const al = o.alpha ?? 1;
  const w = o.width ?? 1.5;
  const corners = [...box.top, ...box.bottom];
  const nb = (i: number) => {
    const ring = i < 4 ? box.top : box.bottom;
    const j = i % 4;
    return [ring[(j + 1) % 4], ring[(j + 3) % 4], (i < 4 ? box.bottom : box.top)[j]];
  };
  corners.forEach((c, i) => {
    for (const n of nb(i)) rl.line(c, c.clone().lerp(n, f), { alpha: al, width: w, tip: 0 });
  });
}

export interface TetherState {
  /** sub-frame time */
  t: number;
  /** the lines leave the brain at t0 and reach their targets after dur (constant speed: a ruler, not a gesture) */
  t0: number;
  dur?: number;
  /** they let go at `release` and run back into the brain over `back` seconds */
  release?: number;
  back?: number;
  alpha?: number;
  width?: number;
  /** ruler tick spacing (world units, measured from the brain), default 0.06 */
  ticks?: number;
  /** a signal bead runs from the brain to the piece starting at this time (optional) */
  signal?: number;
}
/** ruled lines from the brain to each target; returns the arrival time (fire a flash on it) */
export function tethers(rl: RuledLight, brain: THREE.Vector3, targets: THREE.Vector3[], s: TetherState) {
  const dur = s.dur ?? 0.3;
  const arrive = s.t0 + dur;
  if (s.t < s.t0) return arrive;
  const head = seg(s.t, s.t0, arrive);
  const back = s.release !== undefined ? quintic(seg(s.t, s.release, s.release + (s.back ?? 0.4))) : 0;
  const h = head * (1 - back);
  if (h <= 0.001) return arrive;
  const pulse = s.signal !== undefined && s.t >= s.signal ? (s.t - s.signal) / 0.28 : -1;
  for (const p of targets) rl.line(brain, p, { head: h, alpha: s.alpha ?? 1, width: s.width ?? 1.5, ticks: s.ticks ?? 0.06, pulse: pulse <= 1.05 ? pulse : -1, tip: 1 });
  return arrive;
}

/** a ruled route lying on the board from a to b, drawn by `draw` 0..1, with ticks and end bars */
export function groundLine(rl: RuledLight, a: THREE.Vector3, b: THREE.Vector3, o: { draw?: number; alpha?: number; width?: number; ticks?: number; bar?: number } = {}) {
  const draw = clamp01(o.draw ?? 1);
  if (draw <= 0) return;
  const al = o.alpha ?? 1;
  rl.line(a, b, { head: draw, alpha: al, width: o.width ?? 1.6, ticks: o.ticks ?? 0.05, tip: draw < 1 ? 1 : 0 });
  // end bars across the route (a dimension line's stops)
  const bar = o.bar ?? 0.05;
  if (bar > 0) {
    const d = b.clone().sub(a).setY(0).normalize();
    const n = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(bar);
    rl.line(a.clone().sub(n), a.clone().add(n), { alpha: al * Math.min(1, draw * 8), width: o.width ?? 1.6, tip: 0 });
    if (draw >= 1) rl.line(b.clone().sub(n), b.clone().add(n), { alpha: al, width: o.width ?? 1.6, tip: 0 });
  }
}

/** a target reticle lying flat: corner brackets round a square of side `size` (aligned to `along`), plus a centre cross */
export function reticle(rl: RuledLight, centre: THREE.Vector3, size: number, along: THREE.Vector3, o: { draw?: number; alpha?: number; width?: number; frac?: number; cross?: boolean } = {}) {
  const draw = clamp01(o.draw ?? 1);
  if (draw <= 0) return;
  const al = o.alpha ?? 1;
  const w = o.width ?? 1.5;
  const u = along.clone().setY(0).normalize().multiplyScalar(size / 2);
  const v = new THREE.Vector3(-u.z, 0, u.x);
  const f = (o.frac ?? 0.32) * draw;
  for (const [su, sv] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const c = centre.clone().addScaledVector(u, su).addScaledVector(v, sv);
    rl.line(c, c.clone().addScaledVector(u, -2 * su * f), { alpha: al, width: w, tip: 0 });
    rl.line(c, c.clone().addScaledVector(v, -2 * sv * f), { alpha: al, width: w, tip: 0 });
  }
  if (o.cross !== false) {
    const k = 0.14 * draw;
    rl.line(centre.clone().addScaledVector(u, -k), centre.clone().addScaledVector(u, k), { alpha: al * 0.8, width: w * 0.9, tip: 0 });
    rl.line(centre.clone().addScaledVector(v, -k), centre.clone().addScaledVector(v, k), { alpha: al * 0.8, width: w * 0.9, tip: 0 });
  }
}

/**
 * One ruled strike from `from` that ARRIVES at `to` on `at` (a sung word's t0): it travels for `dur`,
 * holds for `hold`, then runs back into `from` over `back`. Fires its flash on arrival. Returns the flash amount.
 */
export function strike(rl: RuledLight, from: THREE.Vector3, to: THREE.Vector3, o: { t: number; at: number; dur?: number; hold?: number; back?: number; alpha?: number; width?: number; ticks?: number; flash?: number }) {
  const dur = o.dur ?? 0.22;
  const t0 = o.at - dur;
  if (o.t < t0) return 0;
  const head = seg(o.t, t0, o.at);
  const back = quintic(seg(o.t, o.at + (o.hold ?? 0.35), o.at + (o.hold ?? 0.35) + (o.back ?? 0.4)));
  const h = head * (1 - back);
  if (h > 0.001) rl.line(from, to, { head: h, alpha: o.alpha ?? 1, width: o.width ?? 1.7, ticks: o.ticks ?? 0.06, tip: 1 });
  const fl = flashAt(o.t, o.at, o.flash ?? 1);
  rl.flash(to, fl, o.t - o.at);
  return fl;
}
