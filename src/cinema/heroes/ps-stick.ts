import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { PS } from '../songs/stick/palette.ts';
import { B_STICK } from '../songs/stick/copy.ts';
import { hasCJK, solidScript } from '../kit/i18n.ts';

/**
 * THE STICK (builder B, No. 08 "Point a Stick"; shared hero).
 *
 * A ruled line of light from any 3D point (out in the dark) to a target. It
 * extends at a settable, constant speed (a ruler, not a gesture), with faint
 * ruler ticks along its length and a pen head at the tip, flashes on arrival,
 * holds, then retracts toward the target (or fades). No blood, no smoke: the
 * horror is how easy it looks. Every function is a pure function of time.
 *
 * API (stable; it may only grow):
 *   const spec: StickSpec = { from, to, t0, speed?: m/s | dur?: s, hold?, fade?, glow?, ticks?, width? };
 *   stickArrival(spec)            → the time the line reaches `to` (start the codex figure's unInk on it)
 *   // keyed to a word instead: leave so it ARRIVES on the word
 *   const spec = arriveAt({ from, to, at: wordT0, dur: 0.3 });
 *
 *   const sticks = new StickSet(cin, 32);          // up to N lines in one draw call (the final's 30)
 *   ctx.group.add(sticks.group);
 *   sticks.update(t, [specA, specB, ...]);         // every sub-frame; returns [{ arrive, progress, head }]
 *   sticks.drawGlow(cin, t, [specA, ...]);         // once per frame from hud(): the latticeCore halo
 *   const one = new Stick(cin);                     // a one-line convenience with the same methods
 *
 * HOW WAS THAT ALLOWED? (the chorus's question, set on codex glyph-cards that
 * a lattice line strikes word by word). Builder B designs it in ch1; builder
 * D reuses it in ch2 (flat on chess squares) and the final (huge across the
 * dark board).
 *   const q = new AllowedCards(cin, { words?: ['HOW', 'WAS', 'THAT', 'ALLOWED?'] });
 *   await q.ready;                      // in setup (the cards' type is drawn into canvas textures)
 *   ctx.group.add(q.group);
 *   q.update(t, {
 *     hits: [tHow, tWas, tThat, tAllowed],          // each word's sung t0 (from your *-time.ts)
 *     layout: { centre, size?: 1 (card height, world units), yaw?: 0, pose?: 'stand' | 'lie',
 *               lean?: 0.18, gap?: 0.14, stack?: false (two rows, for 9:16), at?: Vector3[] },
 *     show?, hide?,                                 // when the cards stand up / go (default: just before hits[0], never)
 *     shows?: number[],                             // or per-card rise times (each word of an earlier line)
 *     from?: Vector3 | Vector3[],                   // where the strikes come from (default: out of the dark behind the camera-left)
 *     travel?: 0.22, glow?: 1, surface?: 'sand' | 'board' | 'none',
 *   });
 *   q.drawGlow(cin, t)                  // once per frame from hud(): the strikes' halo
 *   q.cardCentre(i) / q.cardTop(i)      // world points (aim the camera / place the read-along)
 *
 * The struck card recoils (it was hit), its word re-draws itself in ruled light
 * (the codex's own word rewritten in the other drawing system), and a ruled
 * underline with ruler ticks stays under it.
 */

// ---------------------------------------------------------------- timing
export interface StickSpec {
  /** where the line comes from (world) */
  from: THREE.Vector3;
  /** what it reaches (world) */
  to: THREE.Vector3;
  /** when it leaves `from` */
  t0: number;
  /** constant speed in world units per second (wins over dur) */
  speed?: number;
  /** travel time in seconds (default 0.32) */
  dur?: number;
  /** how long the full line stays after arriving (default 1.2) */
  hold?: number;
  /** exit duration (default 0.45) */
  fade?: number;
  /** 'retract': the tail runs to the target (default) · 'fade': the whole line dims */
  exit?: 'retract' | 'fade';
  /** brightness multiplier (default 1) */
  glow?: number;
  /** ruler tick spacing in world units (default: length / 28; 0 = none) */
  ticks?: number;
  /** core width in px at 1080 (default 2.0) */
  width?: number;
  /** arrival flash size multiplier (default 1; 0 = none) */
  flash?: number;
}

export function stickTravel(s: StickSpec) {
  const len = s.from.distanceTo(s.to);
  return s.speed ? len / s.speed : s.dur ?? 0.32;
}
/** the moment the line reaches its target */
export function stickArrival(s: StickSpec) {
  return s.t0 + stickTravel(s);
}
/** a spec that leaves early enough to ARRIVE at `at` (e.g. on a sung word's t0) */
export function arriveAt(o: Omit<StickSpec, 't0'> & { at: number }): StickSpec {
  const { at, ...rest } = o;
  const s = { ...rest, t0: 0 } as StickSpec;
  s.t0 = at - stickTravel(s);
  return s;
}

/** the line's state at t: tail and head as fractions from `from` to `to`, and its brightness */
export function stickState(t: number, s: StickSpec) {
  const tr = Math.max(1e-3, stickTravel(s));
  const arrive = s.t0 + tr;
  const hold = s.hold ?? 1.2;
  const fade = s.fade ?? 0.45;
  let head = (t - s.t0) / tr;
  head = head <= 0 ? 0 : head >= 1 ? 1 : head;
  let tail = 0;
  let alpha = (s.glow ?? 1) * (t >= s.t0 ? 1 : 0);
  const out = (t - arrive - hold) / fade;
  if (out > 0) {
    // (out clamped: past 1 the unclamped smoothstep fell back below 1 and then below 0, so a retracted line grew back
    // from its target and on past its start as a long ray while its spec was still listed: ch2 E's landing square
    // drew rays across the board through the black pieces, sweep 7)
    if ((s.exit ?? 'retract') === 'retract') {
      const o = Math.min(1, out);
      tail = o * o * (3 - 2 * o);
    }
    else alpha *= Math.max(0, 1 - out);
  }
  // the arrival flash: a quick bright bloom, decaying
  const since = t - arrive;
  const flash = since < 0 ? 0 : Math.exp(-since / 0.09) + 0.35 * Math.exp(-since / 0.5);
  const live = t >= s.t0 && tail < 1 && alpha > 0.001;
  return { head, tail, alpha, arrive, flash: flash * (s.flash ?? 1), since, live };
}

// ---------------------------------------------------------------- the beam (instanced ribbons)
const BEAM_VERT = /* glsl */ `
  attribute vec2 corner;
  attribute vec3 aFrom; attribute vec3 aTo;
  attribute vec4 aInfo;   // tail, head, alpha, tickStep (world)
  attribute vec2 aInfo2;  // width px, flash
  uniform mat4 uBaseView, uBaseProj;
  uniform float uPxH, uFocus, uCoC;
  varying float vSide; varying float vHw; varying float vW; varying float vAlpha; varying float vS; varying float vStep; varying float vLen; varying float vU; varying float vE;
  vec3 toNear(vec3 a, vec3 b, float zc) { return a + (b - a) * clamp((zc - a.z) / (b.z - a.z), 0.0, 1.0); }
  void main(){
    float tail = aInfo.x; float head = aInfo.y;
    vAlpha = aInfo.z; vStep = aInfo.w;
    if (aInfo.z <= 0.0 || head <= tail) { gl_Position = vec4(2.0,2.0,2.0,1.0); vSide=0.0; vHw=1.0; vW=0.0; vS=0.0; vLen=0.0; vU=0.0; vE=0.0; return; }
    vec3 A = mix(aFrom, aTo, tail);
    vec3 B = mix(aFrom, aTo, head);
    vec3 va = (uBaseView * vec4(A, 1.0)).xyz;
    vec3 vb = (uBaseView * vec4(B, 1.0)).xyz;
    float near = uBaseProj[3][2] / (uBaseProj[2][2] - 1.0);
    float zc = -near * 1.05;
    float sA = tail, sB = head;
    if (va.z > zc && vb.z > zc) { gl_Position = vec4(2.0,2.0,2.0,1.0); vSide=0.0; vHw=1.0; vW=0.0; vS=0.0; vLen=0.0; vU=0.0; vE=0.0; return; }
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
    vSide = corner.y; vHw = hw; vW = we;
    float len = distance(aFrom, aTo);
    vLen = len;
    vS = mix(sA, sB, corner.x) * len;        // world distance from 'from' (perspective-correct)
    vU = corner.x;
  }`;
const BEAM_FRAG = /* glsl */ `
  uniform vec3 uColor, uCore; uniform float uPxScale;
  varying float vSide; varying float vHw; varying float vW; varying float vAlpha; varying float vS; varying float vStep; varying float vLen; varying float vU; varying float vE;
  void main(){
    float dpx = vSide * vHw;                 // signed px from the centre line
    float d = abs(dpx);
    float hwc = max(vW, 1.0) * 0.5;
    float core = (1.0 - smoothstep(hwc - 0.5, hwc + 0.7, d)) * min(1.0, vW);
    float halo = exp(-d * d / (2.0 * 5.0 * uPxScale * uPxScale)) * 0.2;
    // ruler ticks on one side: every step, a long one every fifth; ~1 px thick at any distance
    float ticks = 0.0;
    if (vStep > 0.0) {
      float x = vS / vStep;
      float fw = max(fwidth(x), 1e-5);
      float nearest = abs(fract(x + 0.5) - 0.5);
      float line = 1.0 - smoothstep(0.6 * fw, 1.6 * fw, nearest);
      float major = step(abs(fract(x / 5.0 + 0.5 / 5.0) - 0.5 / 5.0 * 1.0) * 5.0, 0.5) ;
      float idx = floor(x + 0.5);
      float isMajor = 1.0 - step(0.5, abs(mod(idx, 5.0)));
      float len = mix(4.5, 8.0, isMajor) * uPxScale;
      float side = smoothstep(hwc + 0.2, hwc + 1.2, dpx) * (1.0 - smoothstep(hwc + len - 0.8, hwc + len + 0.6, dpx));
      // too dense to resolve (far away): fade them out rather than alias
      ticks = line * side * (1.0 - smoothstep(0.18, 0.4, fw)) * mix(0.45, 0.8, isMajor);
    }
    // the pen head: brightest at the tip
    float tip = smoothstep(0.8, 1.0, vU);
    vec3 col = uColor * (core * (1.0 + 1.5 * tip) + ticks) + uCore * halo * (1.0 + tip);
    gl_FragColor = vec4(col * vAlpha * vE, 1.0);
  }`;

const FLASH_VERT = /* glsl */ `
  attribute vec2 corner;
  attribute vec3 aPos; attribute vec2 aF;   // flash amount, since (s)
  uniform mat4 uBaseView, uBaseProj; uniform float uPxH; uniform float uSize;
  varying vec2 vC; varying float vF; varying float vSince;
  void main(){
    vF = aF.x; vSince = aF.y;
    if (aF.x <= 0.001) { gl_Position = vec4(2.0,2.0,2.0,1.0); vC = vec2(0.0); return; }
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
  uniform vec3 uColor, uCore; uniform float uSize;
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

export interface StickSetOpts {
  color?: THREE.ColorRepresentation;
  core?: THREE.ColorRepresentation;
  /** HDR intensity (default 3) */
  intensity?: number;
  /** arrival flash radius in px at 1080 (default 70) */
  flashPx?: number;
}

/** up to `max` sticks in two draw calls (beams + flashes) */
export class StickSet {
  readonly group = new THREE.Group();
  readonly beams: THREE.Mesh;
  readonly flashes: THREE.Mesh;
  private aFrom: THREE.InstancedBufferAttribute;
  private aTo: THREE.InstancedBufferAttribute;
  private aInfo: THREE.InstancedBufferAttribute;
  private aInfo2: THREE.InstancedBufferAttribute;
  private aPos: THREE.InstancedBufferAttribute;
  private aF: THREE.InstancedBufferAttribute;

  constructor(cin: Cinema, readonly max = 32, o: StickSetOpts = {}) {
    const L = cin.lensUniforms;
    const quad = () => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
      g.setIndex([0, 1, 2, 2, 1, 3]);
      g.instanceCount = max;
      return g;
    };
    const gb = quad();
    gb.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 1, -1, 0, 1, 1, 1], 2));
    this.aFrom = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aTo = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aInfo = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aInfo2 = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
    gb.setAttribute('aFrom', this.aFrom);
    gb.setAttribute('aTo', this.aTo);
    gb.setAttribute('aInfo', this.aInfo);
    gb.setAttribute('aInfo2', this.aInfo2);
    const I = o.intensity ?? 2.2;
    const col = new THREE.Color(o.color ?? PS.lattice).multiplyScalar(I);
    const core = new THREE.Color(o.core ?? PS.latticeCore).multiplyScalar(I);
    const pxScale = { value: 1 };
    this.beams = new THREE.Mesh(
      gb,
      new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        uniforms: { uBaseView: L.uBaseView, uBaseProj: L.uBaseProj, uPxH: L.uPxH, uFocus: L.uFocus, uCoC: L.uCoC, uColor: { value: col }, uCore: { value: core }, uPxScale: pxScale },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 5;
    this.beams.onBeforeRender = () => {
      pxScale.value = ((L.uPxH.value as number) * Math.min(1, cin.aspect)) / 1080;
    };
    const gf = quad();
    gf.setAttribute('corner', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aF = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
    gf.setAttribute('aPos', this.aPos);
    gf.setAttribute('aF', this.aF);
    this.flashes = new THREE.Mesh(
      gf,
      new THREE.ShaderMaterial({
        vertexShader: FLASH_VERT,
        fragmentShader: FLASH_FRAG,
        uniforms: { uBaseView: L.uBaseView, uBaseProj: L.uBaseProj, uPxH: L.uPxH, uSize: { value: o.flashPx ?? 70 }, uColor: { value: col }, uCore: { value: core } },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.flashes.frustumCulled = false;
    this.flashes.renderOrder = 6;
    this.group.add(this.beams, this.flashes);
  }

  /** pose every line for sub-frame time t (specs beyond `max` are ignored) */
  update(t: number, specs: StickSpec[]) {
    const out: { arrive: number; progress: number; head: THREE.Vector3; live: boolean }[] = [];
    for (let i = 0; i < this.max; i++) {
      const s = specs[i];
      if (!s) {
        this.aInfo.setXYZW(i, 0, 0, 0, 0);
        this.aF.setXY(i, 0, 0);
        continue;
      }
      const st = stickState(t, s);
      this.aFrom.setXYZ(i, s.from.x, s.from.y, s.from.z);
      this.aTo.setXYZ(i, s.to.x, s.to.y, s.to.z);
      const len = s.from.distanceTo(s.to);
      this.aInfo.setXYZW(i, st.tail, st.head, st.live ? st.alpha : 0, s.ticks ?? len / 28);
      this.aInfo2.setXY(i, s.width ?? 1.5, st.flash);
      this.aPos.setXYZ(i, s.to.x, s.to.y, s.to.z);
      this.aF.setXY(i, (s.flash ?? 1) > 0 ? st.flash * (s.glow ?? 1) : 0, Math.max(0, st.since));
      out.push({ arrive: st.arrive, progress: st.head, head: s.from.clone().lerp(s.to, st.head), live: st.live });
    }
    for (const a of [this.aFrom, this.aTo, this.aInfo, this.aInfo2, this.aPos, this.aF]) a.needsUpdate = true;
    return out;
  }

  /** the lines' PS.latticeCore halo into cin.glow (once per frame, from hud()) */
  drawGlow(cin: Cinema, t: number, specs: StickSpec[], amount = 1) {
    const g = cin.glow;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (const s of specs.slice(0, this.max)) {
      const st = stickState(t, s);
      if (!st.live) continue;
      const a = cin.project(s.from.clone().lerp(s.to, st.tail));
      const b = cin.project(s.from.clone().lerp(s.to, st.head));
      if (a.z > 1 || b.z > 1) continue;
      g.strokeStyle = PS.latticeCore;
      g.globalAlpha = Math.min(1, 0.05 * st.alpha * amount);
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.globalAlpha = Math.min(1, 0.12 * st.alpha * amount);
      g.lineWidth = 3.5;
      g.stroke();
      if (st.flash > 0.01) {
        const r = 40 + 120 * (1 - Math.exp(-st.since / 0.15));
        const grd = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
        grd.addColorStop(0, `rgba(207,230,255,${Math.min(1, 0.55 * st.flash * amount)})`);
        grd.addColorStop(1, 'rgba(61,123,255,0)');
        g.globalAlpha = 1;
        g.fillStyle = grd;
        g.fillRect(b.x - r, b.y - r, 2 * r, 2 * r);
      }
    }
    g.restore();
  }
}

/** one stick (a StickSet of one) */
export class Stick extends StickSet {
  constructor(cin: Cinema, o: StickSetOpts = {}) {
    super(cin, 1, o);
  }
  updateOne(t: number, s: StickSpec | null) {
    return this.update(t, s ? [s] : [])[0];
  }
}

// ---------------------------------------------------------------- HOW WAS THAT ALLOWED?
export interface AllowedLayout {
  /** the row's centre (world): the cards' feet for 'stand', their centres for 'lie' */
  centre: THREE.Vector3;
  /** card height in world units (default 1) */
  size?: number;
  /** the row's yaw (radians): 0 = the row runs along +x and the cards face +z */
  yaw?: number;
  /** 'stand' upright (leaning back by `lean` rad), or 'lie' flat face-up (the card's top toward -z before yaw) */
  pose?: 'stand' | 'lie';
  lean?: number;
  /** gap between cards (fraction of size, default 0.14) */
  gap?: number;
  /** two rows: HOW WAS / THAT ALLOWED? (for 9:16) */
  stack?: boolean;
  /** explicit card positions (world), replacing the row */
  at?: THREE.Vector3[];
}
export interface AllowedState {
  hits: number[];
  layout: AllowedLayout;
  /** when the cards rise (default: 0.5 s before hits[0], staggered 60 ms) */
  show?: number;
  /** per-card rise times (e.g. each word of an earlier sung line), overriding `show` */
  shows?: number[];
  /** when they go (default: never) */
  hide?: number;
  /** strike origins (world): one for all or one per card (default: far behind and to the left of the row) */
  from?: THREE.Vector3 | THREE.Vector3[];
  /** stick travel time (default 0.22) */
  travel?: number;
  glow?: number;
  /** a contact shadow under each card: 'sand' (soft, warm), 'board' (tight), 'none' */
  surface?: 'sand' | 'board' | 'none';
}

/** a card's width over its height: 0.27 per letter of the word (a Big Shoulders capital). A ja / zh-Hans character is
 *  a full em, so it counts as `CARD_CJK` letters, and a break-mark space (not drawn) as none: cardLen. English counts
 *  its length, as before (sweep 10 round 10: そんなの / 凭什么 drew at 60% of HOW's size on a card sized for 4 letters) */
export const CARD_ASPECT = (w: string) => Math.max(0.82, 0.3 + 0.27 * cardLen(w));
/** how many Big Shoulders capitals one CJK character's width is worth on a card (1 em / the 0.86-wide word's share) */
const CARD_CJK = 1.9;
function cardLen(w: string) {
  if (!solidScript() || !hasCJK(w)) return w.length;
  return [...w].reduce((n, ch) => n + (ch === ' ' ? 0 : hasCJK(ch) ? CARD_CJK : 1), 0);
}

/** amate paper with a codex border and a word, drawn once into a canvas */
function drawCard(word: string, W: number, H: number) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  // amate: warm bark paper with fibres
  g.fillStyle = PS.amateLight;
  g.fillRect(0, 0, W, H);
  let seed = word.length * 17 + 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const l = 10 + rnd() * 60;
    const a = (rnd() - 0.5) * 0.9 + (rnd() < 0.5 ? 0 : Math.PI / 2);
    g.strokeStyle = rnd() < 0.5 ? 'rgba(142,107,62,0.16)' : 'rgba(255,240,205,0.18)';
    g.lineWidth = 0.6 + rnd() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 6, y + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 6, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  // mottled tone
  for (let i = 0; i < 40; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = 30 + rnd() * 120;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, rnd() < 0.5 ? 'rgba(142,107,62,0.10)' : 'rgba(255,236,190,0.12)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // codex border: a cochineal band between two hand-drawn ink contours, step-frets in the band
  const m = H * 0.055;
  const band = H * 0.085;
  const wob = (x: number) => Math.sin(x * 0.05 + word.length) * 1.2 + Math.sin(x * 0.13) * 0.8;
  const inkRect = (inset: number, lw: number) => {
    g.lineWidth = lw;
    g.strokeStyle = PS.ink;
    g.beginPath();
    const x0 = inset;
    const y0 = inset;
    const x1 = W - inset;
    const y1 = H - inset;
    const n = 40;
    for (let i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](x0 + ((x1 - x0) * i) / n, y0 + wob(i * 31));
    for (let i = 0; i <= n; i++) g.lineTo(x1 + wob(i * 17), y0 + ((y1 - y0) * i) / n);
    for (let i = 0; i <= n; i++) g.lineTo(x1 - ((x1 - x0) * i) / n, y1 + wob(i * 23));
    for (let i = 0; i <= n; i++) g.lineTo(x0 + wob(i * 29), y1 - ((y1 - y0) * i) / n);
    g.closePath();
    g.stroke();
  };
  g.fillStyle = PS.cochineal;
  g.fillRect(m, m, W - 2 * m, band);
  g.fillRect(m, H - m - band, W - 2 * m, band);
  g.fillRect(m, m, band, H - 2 * m);
  g.fillRect(W - m - band, m, band, H - 2 * m);
  // step-fret (xicalcoliuhqui) motifs along the top and bottom bands, in ink
  g.fillStyle = PS.ink;
  const fret = (x: number, y: number, s: number, flip: number) => {
    g.save();
    g.translate(x, y);
    g.scale(flip, 1);
    g.beginPath();
    g.moveTo(-s, s * 0.45);
    g.lineTo(-s * 0.35, s * 0.45);
    g.lineTo(-s * 0.35, -s * 0.05);
    g.lineTo(s * 0.15, -s * 0.05);
    g.lineTo(s * 0.15, s * 0.2);
    g.lineTo(s * 0.4, s * 0.2);
    g.lineTo(s * 0.4, -s * 0.3);
    g.lineTo(-s * 0.6, -s * 0.3);
    g.lineTo(-s * 0.6, s * 0.15);
    g.lineTo(-s, s * 0.15);
    g.closePath();
    g.fill();
    g.restore();
  };
  const fs = band * 0.62;
  const nf = Math.max(2, Math.floor((W - 2 * m - 2 * band) / (fs * 2.6)));
  for (let i = 0; i < nf; i++) {
    const x = m + band + ((i + 0.5) * (W - 2 * m - 2 * band)) / nf;
    fret(x, m + band * 0.5, fs, i % 2 ? -1 : 1);
    fret(x, H - m - band * 0.5, fs, i % 2 ? 1 : -1);
  }
  // corner dots (codex numeral dots)
  for (const [x, y] of [
    [m + band / 2, m + band / 2],
    [W - m - band / 2, m + band / 2],
    [m + band / 2, H - m - band / 2],
    [W - m - band / 2, H - m - band / 2],
  ]) {
    g.beginPath();
    g.arc(x, y, band * 0.28, 0, Math.PI * 2);
    g.fillStyle = PS.amateLight;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = PS.ink;
    g.stroke();
  }
  inkRect(m, 5);
  inkRect(m + band, 4);
  // the word: heavy caps in ink, a little bleed
  const inner = { x: m + band, y: m + band, w: W - 2 * (m + band), h: H - 2 * (m + band) };
  let size = inner.h * 0.62;
  g.font = `900 ${size}px "Big Shoulders Display"`;
  const tw = g.measureText(word).width;
  if (tw > inner.w * 0.86) size *= (inner.w * 0.86) / tw;
  g.font = `900 ${size}px "Big Shoulders Display"`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const cx = W / 2;
  const cy = inner.y + inner.h * 0.53;
  g.fillStyle = 'rgba(23,17,11,0.25)';
  for (const [dx, dy] of [
    [1.5, 0.5],
    [-1, 1.2],
  ])
    g.fillText(word, cx + dx, cy + dy);
  g.fillStyle = PS.ink;
  g.fillText(word, cx, cy);
  // the word mask for the light re-draw: the word's outline and ruled hatching inside it, on transparent
  const mk = document.createElement('canvas');
  mk.width = W;
  mk.height = H;
  const mg = mk.getContext('2d')!;
  mg.font = g.font;
  mg.textAlign = 'center';
  mg.textBaseline = 'middle';
  mg.fillStyle = 'rgba(255,255,255,0.22)';
  mg.fillText(word, cx, cy);
  // hatching inside the letters (ruled, parallel, exact)
  mg.save();
  mg.globalCompositeOperation = 'source-atop';
  mg.strokeStyle = 'rgba(255,255,255,0.9)';
  mg.lineWidth = Math.max(1.2, size * 0.014);
  for (let x = -H; x < W + H; x += Math.max(6, size * 0.06)) {
    mg.beginPath();
    mg.moveTo(x, 0);
    mg.lineTo(x + H * 0.5, H);
    mg.stroke();
  }
  mg.restore();
  mg.strokeStyle = '#fff';
  mg.lineWidth = Math.max(2, size * 0.03);
  mg.strokeText(word, cx, cy);
  return { paper: c, mask: mk, word: { cx: cx / W, cy: cy / H, w: Math.min(tw, inner.w * 0.86) / W, h: size / H } };
}

/** a struck word's ruled light once its flash has died (× the mask: its outline and hatching, added over the ink). It stays
 *  on the word as a blue edge with the ink still dark, so all four words read to the end (sweep 8: at 0.85 the light
 *  filled the letters, and a struck word went pale on its pale card, under 2:1) */
const STRUCK_HOLD = 0.26;

export class AllowedCards {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly words: string[];
  private cards: { root: THREE.Group; pivot: THREE.Group; paper: THREE.Mesh; glow: THREE.Mesh; shadow: THREE.Mesh; aspect: number; wordBox: { cx: number; cy: number; w: number; h: number } }[] = [];
  private sticks: StickSet;
  private rules: StickSet;
  private lastSpecs: StickSpec[] = [];
  private lastRules: StickSpec[] = [];

  constructor(cin: Cinema, o: { words?: string[]; lit?: boolean; flat?: [number, number, number] } = {}) {
    const words = (this.words = o.words ?? [...B_STICK.allowed]);
    this.sticks = new StickSet(cin, words.length, { flashPx: 90 });
    this.rules = new StickSet(cin, words.length, { intensity: 2.4, flashPx: 30 });
    this.group.add(this.sticks.group, this.rules.group);
    this.ready = (async () => {
      await Promise.all(['900 100px "Big Shoulders Display"'].map((f) => document.fonts.load(f)));
      const shadowTex = (() => {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const g = c.getContext('2d')!;
        const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        grd.addColorStop(0, 'rgba(0,0,0,0.75)');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd;
        g.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      })();
      for (const w of words) {
        const aspect = CARD_ASPECT(w);
        const H = 512;
        const W = Math.round(H * aspect);
        const art = drawCard(w, W, H);
        const tex = new THREE.CanvasTexture(art.paper);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        const mtex = new THREE.CanvasTexture(art.mask);
        mtex.anisotropy = 8;
        const geo = new THREE.PlaneGeometry(aspect, 1);
        geo.translate(0, 0.5, 0);
        const paperMat = o.lit === false
          ? new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(...(o.flat ?? ([0.55, 0.5, 0.42] as [number, number, number]))) })
          : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0, emissive: new THREE.Color(PS.amate), emissiveIntensity: 0.06, emissiveMap: tex, side: THREE.DoubleSide });
        if (paperMat instanceof THREE.MeshStandardMaterial) {
          paperMat.envMap = cin.envMap;
          paperMat.envMapIntensity = 0.03;
        }
        const paper = new THREE.Mesh(geo, paperMat);
        const glow = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({ map: mtex, color: new THREE.Color(0, 0, 0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        glow.position.z = 0.004;
        glow.renderOrder = 3;
        // a card has thickness: a thin dark back
        const back = new THREE.Mesh(new THREE.BoxGeometry(aspect, 1, 0.012).translate(0, 0.5, -0.008), new THREE.MeshStandardMaterial({ color: PS.amateDeep, roughness: 1 }));
        (back.material as THREE.MeshStandardMaterial).envMap = cin.envMap;
        (back.material as THREE.MeshStandardMaterial).envMapIntensity = 0.02;
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, color: 0x000000 }));
        shadow.rotation.x = -Math.PI / 2;
        shadow.renderOrder = 1;
        const pivot = new THREE.Group();
        pivot.add(paper, glow, back);
        const root = new THREE.Group();
        root.add(shadow, pivot);
        this.group.add(root);
        this.cards.push({ root, pivot, paper, glow, shadow, aspect, wordBox: art.word });
      }
    })();
  }

  /** the row layout: each card's world foot position and the row's frame */
  private layoutOf(L: AllowedLayout) {
    const size = L.size ?? 1;
    const gap = (L.gap ?? 0.14) * size;
    const yaw = L.yaw ?? 0;
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); // the cards' facing
    const lie = (L.pose ?? 'stand') === 'lie';
    const rows: number[][] = L.stack ? [[0, 1], [2, 3]] : [this.cards.map((_, i) => i)];
    const pos: THREE.Vector3[] = new Array(this.cards.length);
    rows.forEach((row, ri) => {
      const ws = row.map((i) => (this.cards[i]?.aspect ?? 1) * size);
      const total = ws.reduce((s, w) => s + w, 0) + gap * (row.length - 1);
      let x = -total / 2;
      row.forEach((i, k) => {
        const cx = x + ws[k] / 2;
        x += ws[k] + gap;
        // stacked rows: standing cards go one row behind the other (raised); lying cards one row further down the page
        const rowOff = L.stack ? (ri - (rows.length - 1) / 2) : 0;
        const p = L.centre.clone().addScaledVector(right, cx);
        // lying: the first row is further up the page (-fwd); standing: the first row stands behind (-fwd), so a
        // camera above the front row reads HOW WAS over THAT ALLOWED? without one row hiding the other
        if (lie) p.addScaledVector(fwd, rowOff * size * 1.18);
        else p.addScaledVector(fwd, rowOff * size * 1.5);
        pos[i] = L.at?.[i]?.clone() ?? p;
      });
    });
    return { size, yaw, right, fwd, lie, pos };
  }

  update(t: number, s: AllowedState) {
    const L = this.layoutOf(s.layout);
    const travel = s.travel ?? 0.22;
    const show = s.show ?? s.hits[0] - 0.5;
    const glowAmt = s.glow ?? 1;
    const outOf = (t: number) => (s.hide === undefined ? 0 : Math.min(1, Math.max(0, (t - s.hide) / 0.4)));
    // 1. pose every card
    this.cards.forEach((c, i) => {
      const hitT = s.hits[i] ?? Infinity;
      const tShow = s.shows?.[i] ?? show + i * 0.06;
      const vis = t >= tShow && (s.hide === undefined || t < s.hide + 0.4);
      c.root.visible = vis;
      if (!vis) return;
      // rise: the card swings up from flat (stand) or drops onto the board (lie)
      const up = Math.min(1, Math.max(0, (t - tShow) / 0.32));
      const upE = 1 - Math.pow(1 - up, 3);
      const out = outOf(t);
      const recoil = t < hitT ? 0 : Math.exp(-(t - hitT) / 0.16) * Math.sin((t - hitT) * 28) * 0.5 + Math.exp(-(t - hitT) / 0.08) * 0.6;
      c.root.position.copy(L.pos[i]);
      c.root.rotation.set(0, L.yaw, 0);
      c.root.scale.setScalar(L.size);
      if (L.lie) {
        c.pivot.rotation.set(-Math.PI / 2 + recoil * 0.12, 0, 0);
        c.pivot.position.set(0, 0.004 + (1 - upE) * 0.6 + recoil * 0.02, 0.5);
      } else {
        const lean = s.layout.lean ?? 0.18;
        c.pivot.rotation.set(-(Math.PI / 2) * (1 - upE) - lean - recoil * 0.22 - out * 1.2, 0, 0);
        c.pivot.position.set(0, 0, 0);
      }
      const glowM = c.glow.material as THREE.MeshBasicMaterial;
      const lit = t < hitT ? 0 : Math.min(1, (t - hitT) / 0.12);
      const pulse = t < hitT ? 0 : Math.exp(-(t - hitT) / 0.25);
      glowM.color.set(PS.lattice).multiplyScalar(glowAmt * (lit * STRUCK_HOLD + pulse * 2.2) * (1 - out));
      // contact shadow
      const sh = s.surface ?? 'sand';
      c.shadow.visible = sh !== 'none';
      if (L.lie) {
        c.shadow.scale.set(c.aspect * 1.1, 1.15, 1);
        c.shadow.position.set(0, 0.003, 0.5);
      } else {
        c.shadow.scale.set(c.aspect * 1.25, sh === 'sand' ? 0.5 : 0.3, 1);
        c.shadow.position.set(0, 0.003, -0.12);
      }
      (c.shadow.material as THREE.MeshBasicMaterial).opacity = (sh === 'sand' ? 0.55 : 0.75) * upE * (1 - out);
    });
    this.group.updateMatrixWorld(true);
    // 2. the strikes (a ruled line from the dark that arrives on the word) and the underlines that stay
    const specs: StickSpec[] = [];
    const rules: StickSpec[] = [];
    this.cards.forEach((c, i) => {
      if (!c.root.visible) return;
      const hitT = s.hits[i] ?? Infinity;
      const out = outOf(t);
      const target = this.cardCentre(i);
      const from = Array.isArray(s.from) ? s.from[i] ?? s.from[0] : s.from ?? target.clone().add(L.right.clone().multiplyScalar(-14 * L.size)).add(new THREE.Vector3(0, 6 * L.size, 0)).addScaledVector(L.fwd, 10 * L.size);
      specs.push({ from, to: target, t0: hitT - travel, dur: travel, hold: 0.5, fade: 0.3, glow: glowAmt, width: 1.6, flash: 1 });
      const wb = c.wordBox;
      const y = 1 - (wb.cy + wb.h * 0.42);
      const a = c.pivot.localToWorld(new THREE.Vector3((wb.cx - 0.5 - wb.w * 0.5) * c.aspect, y, 0.006));
      const b = c.pivot.localToWorld(new THREE.Vector3((wb.cx - 0.5 + wb.w * 0.5) * c.aspect, y, 0.006));
      rules.push({ from: a, to: b, t0: hitT + 0.02, dur: 0.16, hold: (s.hide ?? 1e6) - hitT, fade: 0.3, glow: glowAmt * 0.8 * (1 - out), width: 1.3, ticks: (wb.w * c.aspect * L.size) / 16, flash: 0 });
    });
    this.lastSpecs = specs;
    this.lastRules = rules;
    this.sticks.update(t, specs);
    this.rules.update(t, rules);
  }

  /** card i's centre in world space (after the last update) */
  cardCentre(i: number) {
    const c = this.cards[i];
    if (!c) return new THREE.Vector3();
    return c.pivot.localToWorld(new THREE.Vector3((c.wordBox.cx - 0.5) * c.aspect, 1 - c.wordBox.cy, 0.01));
  }
  /** card i's top edge centre in world space */
  cardTop(i: number) {
    const c = this.cards[i];
    if (!c) return new THREE.Vector3();
    return c.pivot.localToWorld(new THREE.Vector3(0, 1, 0));
  }

  /** the strikes' halo into cin.glow (once per frame from hud()) */
  drawGlow(cin: Cinema, t: number, amount = 1) {
    this.sticks.drawGlow(cin, t, this.lastSpecs, amount);
    this.rules.drawGlow(cin, t, this.lastRules, amount * 0.5);
  }
}
