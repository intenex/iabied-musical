import * as THREE from 'three';
import { BOOK, Card, type LeafPose, type PopupU } from '../../../heroes/popup.ts';
import { clamp01, easeOutBack, hash, seg, smooth } from '../../../kit/anim.ts';
import { matArt, plumeArt, stromatoliteArt, volcanoArt, wavesArt, type Dome, type Tex2 } from './bridge-art.ts';
import type { BT } from './bridge-time.ts';
import { foldLeans, foldBow, restLift } from './bridge-fold.ts';

/**
 * PAGE 1 · 2,500,000,000 YEARS AGO · "the air turned to poison".
 * A primordial shore: a volcanic ridge, a band of sea, three rows of
 * stromatolites (layered domes built by microbial mats, their living caps
 * blue-green), mats lying on the shore. The new blue-green life exhales
 * bubbles (oxygen, a waste gas): they glint up on "air". On "poison" the
 * rust sky turns blue from the sea upward, and the old dark mats shrivel.
 */

export interface PieceDef {
  tex: Tex2;
  w: number;
  h: number;
  xc: number;
  s: number;
  /** delay in the page-open fraction before it rises (back layers first) */
  d0: number;
  freq?: number;
  card?: Card;
}

/** pop-up rise for a standing piece: proportional to the spread's opening, staggered */
export function rise(o: number, d0: number) {
  const k = clamp01((o - d0) / Math.max(0.05, 1 - d0 - 0.05));
  return smooth(k);
}

/** the "lock": paper springing into place */
export function lockKick(t: number, tl: number, amp = 0.06) {
  if (t < tl) return 0;
  const x = t - tl;
  return amp * Math.sin(x * 26) * Math.exp(-x / 0.11);
}

export class Shore {
  readonly group = new THREE.Group();
  pieces: PieceDef[] = [];
  mats: { card: Card; xc: number; s: number; yaw: number; old: boolean; seed: number }[] = [];
  bubbles!: Bubbles;
  domeTops: [number, number, number][] = [];
  constructor(readonly U: PopupU, lens: Record<string, THREE.IUniform>, readonly T: BT) {
    const v = volcanoArt(4.0, 0.85);
    const pl = plumeArt(4.0, 1.5, [
      { x: 2.05, y: 0.62 },
      { x: 3.4, y: 0.5 },
    ]);
    const wv = wavesArt(4.1, 0.34);
    const domesA = [
      { x: 0.32, w: 0.5, h: 0.3, kind: 0 },
      { x: 0.8, w: 0.36, h: 0.56, kind: 1 },
      { x: 1.26, w: 0.48, h: 0.32, kind: 2 },
      { x: 1.72, w: 0.6, h: 0.46, kind: 0 },
      { x: 2.15, w: 0.3, h: 0.36, kind: 1 },
      { x: 2.47, w: 0.4, h: 0.26, kind: 2 },
    ] as Dome[];
    const domesB = [
      { x: 0.26, w: 0.42, h: 0.24, kind: 0 },
      { x: 0.7, w: 0.5, h: 0.44, kind: 2 },
      { x: 1.12, w: 0.28, h: 0.36, kind: 1 },
      { x: 1.5, w: 0.44, h: 0.3, kind: 0 },
      { x: 1.92, w: 0.4, h: 0.26, kind: 2 },
    ] as Dome[];
    const domesC = [
      { x: 0.26, w: 0.4, h: 0.22, kind: 0 },
      { x: 0.7, w: 0.3, h: 0.34, kind: 1 },
      { x: 1.1, w: 0.42, h: 0.24, kind: 2 },
      { x: 1.43, w: 0.24, h: 0.18, kind: 0 },
    ] as Dome[];
    const sA = stromatoliteArt(2.7, 0.66, domesA, 1);
    const sB = stromatoliteArt(2.2, 0.52, domesB, 2);
    const sC = stromatoliteArt(1.6, 0.4, domesC, 3);
    const w1 = wavesArt(2.9, 0.17, 1);
    const w2 = wavesArt(2.4, 0.15, 2);
    const w3 = wavesArt(1.8, 0.13, 3);
    this.pieces = [
      { tex: pl, w: 4.0, h: 1.5, xc: 0, s: 0.2, d0: 0.0 },
      { tex: v, w: 4.0, h: 0.85, xc: 0, s: 0.26, d0: 0.0, freq: 72 },
      { tex: wv, w: 4.1, h: 0.34, xc: 0, s: 0.62, d0: 0.05 },
      { tex: sA, w: 2.7, h: 0.66, xc: -0.55, s: 1.0, d0: 0.1 },
      { tex: w1, w: 2.9, h: 0.16, xc: -0.5, s: 1.07, d0: 0.13 },
      { tex: sB, w: 2.2, h: 0.52, xc: 1.0, s: 1.3, d0: 0.16 },
      { tex: w2, w: 2.4, h: 0.14, xc: 1.0, s: 1.36, d0: 0.19 },
      { tex: sC, w: 1.6, h: 0.4, xc: -1.25, s: 1.5, d0: 0.22 },
      { tex: w3, w: 1.8, h: 0.12, xc: -1.2, s: 1.56, d0: 0.25 },
    ];
    for (const p of this.pieces) {
      p.card = new Card(U, { w: p.w, h: p.h, ink: p.tex.ink, wash: p.tex.wash, phase: p.tex.phase, freq: p.freq ?? 66, trans: 0.32, seg: [16, 6], back: 'print' });
      p.card.u.uBow.value = 0.6;
      this.group.add(p.card.mesh);
    }
    // smoke casts no shadow
    this.pieces[0].card!.mesh.layers.disable(1);
    this.domeTops = [];
    const addTops = (ds: Dome[], piece: PieceDef) => ds.forEach((d) => this.domeTops.push([piece.xc - piece.w / 2 + d.x, piece.s, d.h * 0.96]));
    addTops(domesA, this.pieces[3]);
    addTops(domesB, this.pieces[5]);
    addTops(domesC, this.pieces[7]);
    // mats lying on the shore: dark old life, and the new blue-green kind
    const matDefs = [
      { xc: -1.55, s: 1.86, old: true },
      { xc: -0.98, s: 1.82, old: false },
      { xc: -0.4, s: 1.87, old: true },
      { xc: 0.2, s: 1.83, old: true },
      { xc: 0.78, s: 1.87, old: false },
      { xc: 1.36, s: 1.82, old: true },
    ];
    matDefs.forEach((m, i) => {
      const tex = matArt(0.5, 0.3, i * 3.1 + 1, m.old ? '#4a2c48' : '#3f9a80');
      const card = new Card(U, { w: 0.5, h: 0.3, ink: tex.ink, wash: tex.wash, phase: tex.phase, freq: 110, trans: 0.2, seg: [10, 8] });
      card.u.uDarkCol.value.set(0.12, 0.07, 0.05);
      this.group.add(card.mesh);
      this.mats.push({ card, xc: m.xc, s: m.s, yaw: (hash(i * 7.3) - 0.5) * 1.2, old: m.old, seed: i });
    });
    // oxygen: bubbles from the blue-green mats and the living caps of the domes
    const sources: [number, number, number][] = [];
    for (const m of matDefs) if (!m.old) for (let k = 0; k < 2; k++) sources.push([m.xc + (hash(k * 3.3 + m.xc) - 0.5) * 0.16, m.s - 0.12 + (hash(k * 1.7) - 0.5) * 0.08, 0.004]);
    // the living caps of the domes: two or three streams from every crown
    for (const d of this.domeTops) {
      const n = d[2] > 0.3 ? 3 : 2;
      for (let k = 0; k < n; k++) sources.push([d[0] + (k - (n - 1) / 2) * 0.045 + (hash(d[0] * 9 + k) - 0.5) * 0.015, d[1], d[2] * (0.97 - 0.04 * Math.abs(k - (n - 1) / 2))]);
    }
    this.bubbles = new Bubbles(lens, sources, T);
    this.group.add(this.bubbles.points);
  }

  update(t: number, o: number, pose: LeafPose, sub: { flat: number; face?: LeafPose; cam?: THREE.Vector3 }) {
    const T = this.T;
    const vis = o > 0.002;
    this.group.visible = vis;
    if (!vis) return;
    // each piece folds forward and lies flat before the facing page reaches it (bridge-fold.ts)
    const want = this.pieces.map((p) => {
      const r = rise(o, p.d0);
      return (Math.PI / 2) * r + lockKick(t, T.same1, 0.05) * r + sub.flat;
    });
    const beta = foldLeans(pose, sub.face, this.pieces, want, sub.cam);
    this.pieces.forEach((p, i) => {
      p.card!.onPage(pose, p.xc, p.s, Math.PI - beta[i], restLift(pose, beta[i], p.h));
      foldBow(p.card!.u as never, beta[i]);
    });
    // the old mats shrivel on "poison": cup and curl, darken
    this.mats.forEach((m) => {
      const k = m.old ? smooth(seg(t, T.poison + 0.08 * m.seed, T.poison + 1.3 + 0.1 * m.seed)) : 0;
      m.card.u.uCup.value = k * 9.0;
      m.card.u.uCurl.value = k * 7.0;
      m.card.u.uDark.value = k * 0.82;
      m.card.onPage(pose, m.xc, m.s, 0.0, 0.002 + k * 0.01, m.yaw);
    });
    this.bubbles.update(t, pose, o);
  }

  /** a fixed point in the stream rising from the dome crown nearest page x (the callout locks onto it) */
  streamPoint(x: number, s: number, pose: LeafPose, up = 0.16) {
    let best = this.domeTops[0];
    for (const d of this.domeTops) if (Math.abs(d[0] - x) + Math.abs(d[1] - s) < Math.abs(best[0] - x) + Math.abs(best[1] - s)) best = d;
    const f = pose.frame(best[0], best[1]);
    return f.P.clone().addScaledVector(f.N, best[2]).add(new THREE.Vector3(0, up, 0));
  }

  /** a currently visible bubble rising from the dome nearest page x (for the HUD) */
  liveBubble(t: number, x: number, pose: LeafPose) {
    const src = this.bubbles.src;
    let best = 0;
    let bd = 1e9;
    src.forEach((p, i) => {
      const d = Math.abs(p[0] - x) + (p[2] < 0.05 ? 10 : 0);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    let pick = this.bubbleAt(t, best, pose);
    for (let k = 0; k < this.bubbles.per; k++) {
      const b = this.bubbleAt(t, best + k * src.length, pose);
      if (t > b.te && b.age > 0.2 && b.age < 0.85) {
        pick = b;
        break;
      }
    }
    return pick;
  }

  /** world point of a bubble source (for HUD callouts) */
  bubbleAt(t: number, i: number, pose: LeafPose) {
    return this.bubbles.posAt(t, i, pose);
  }
}

/**
 * Oxygen bubbles: tiny glass beads rising from the new life, glinting.
 * Point sprites that defocus themselves (bokeh) and flash on "air".
 */
export class Bubbles {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  readonly src: [number, number, number][];
  readonly N: number;
  /** bubbles per stream (cycling) and per-source extras released in a puff on "air" */
  readonly per = 12;
  readonly burst = 5;
  readonly period = 2.16;
  constructor(lens: Record<string, THREE.IUniform>, sources: [number, number, number][], readonly T: BT) {
    this.src = sources;
    const M = sources.length;
    const N = M * (this.per + this.burst);
    this.N = N;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N * 4);
    const mode = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const si = i % M;
      const k = Math.floor(i / M);
      const s = sources[si];
      pos.set([s[0], s[1], s[2]], i * 3);
      const isBurst = k >= this.per;
      // streams: evenly spaced in time (a continuous string of beads); the puff: released on "air"
      const te = isBurst ? T.air - 0.06 + (k - this.per) * 0.05 + hash(i * 7.7) * 0.06 : T.time1 + 0.35 + hash(si * 1.37) * 0.4 + (k / this.per) * this.period + hash(i * 7.7) * 0.06;
      seed.set([te, (isBurst ? 0.3 : 0.17) + hash(i * 2.11) * 0.1, hash(i * 3.7), (isBurst ? 0.015 : 0.012) + hash(i * 5.3) * 0.012], i * 4);
      mode[i] = isBurst ? 1 : 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    g.setAttribute('aMode', new THREE.BufferAttribute(mode, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...lens,
        uTime: { value: 0 },
        uAir: { value: T.air },
        uP: { value: new THREE.Vector3() },
        uTv: { value: new THREE.Vector3(0, 0, 1) },
        uNv: { value: new THREE.Vector3(0, 1, 0) },
        uAmt: { value: 1 },
        uPeriod: { value: this.period },
        uLampPos: { value: new THREE.Vector3() },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; attribute float aMode;
        uniform float uTime, uAir, uFocus, uCoC, uPxH, uAmt, uPeriod;
        uniform vec3 uP, uTv, uNv, uLampPos;
        uniform mat4 uBaseView, uBaseProj;
        varying float vA; varying float vSoft; varying float vGlint; varying vec2 vLight;
        void main(){
          float age = uTime - aSeed.x;
          if(age < 0.0){ gl_Position = vec4(2.0); vA = 0.0; return; }
          if(aMode < 0.5) age = mod(age, uPeriod);
          // the page frame (flat near page): origin uP (x = 0, s = 0), tangent uTv, normal uNv
          vec3 base = uP + vec3(position.x, 0.0, 0.0) + uTv * position.y + uNv * position.z;
          float h = age * aSeed.y * (1.0 + age * 0.25);
          vec3 p = base + vec3(0.0, h, 0.0);
          p.x += sin(age * 5.0 + aSeed.z * 30.0) * 0.012 * min(1.0, age);
          p.z += cos(age * 4.0 + aSeed.z * 17.0) * 0.008 * min(1.0, age);
          vec4 mv = uBaseView * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = aSeed.w * uPxH * 1.7 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.5, 180.0);
          float life = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.45, 0.85, h));
          vA = uAmt * life * clamp((core*core)/(size*size), 0.03, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          // glint: a flash on "air" racing through the cloud, and the odd sparkle
          // on "air": a glint races up every stream (low bubbles first), then settles to a sparkle
          float g1 = exp(-abs(uTime - uAir - 0.04 - h * 0.6) / 0.09) * step(uAir - 0.2, uTime);
          float g2 = pow(0.5 + 0.5 * sin(uTime * (7.0 + 9.0 * aSeed.z) + aSeed.z * 60.0), 24.0);
          vGlint = g1 * 3.5 + g2 * 0.8 + 0.6 * exp(-max(0.0, uTime - uAir) / 1.2) * step(uAir, uTime);
          vec3 toL = normalize(uLampPos - p);
          vLight = normalize((uBaseView * vec4(toL, 0.0)).xy);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vSoft; varying float vGlint; varying vec2 vLight;
        void main(){
          vec2 c = (gl_PointCoord - 0.5) * 2.0; c.y = -c.y;
          float r = length(c); if(r > 1.0) discard;
          // a glass bead: bright rim, clear body, a specular dot toward the lamp
          // a glass bead: a rim that catches the Cherenkov back light, a clear body, a warm specular dot toward the lamp
          float rim = smoothstep(0.6, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r));
          float backRim = rim * smoothstep(-0.3, 0.8, dot(normalize(c + 1e-4), -vLight));
          float spec = exp(-dot(c - vLight * 0.45, c - vLight * 0.45) * 40.0);
          float body = 0.1;
          float inFocus = rim * 1.3 + backRim * 1.6 + body + spec * (3.0 + vGlint * 6.0);
          float bokeh = 0.3 + 0.4 * smoothstep(0.75, 0.98, r);
          float a = mix(inFocus, bokeh * (1.2 + vGlint), vSoft);
          vec3 col = mix(vec3(0.55, 0.8, 1.35), vec3(1.0, 0.97, 0.9), clamp(spec * 1.5 + rim * 0.3 * (1.0 - backRim), 0.0, 1.0));
          gl_FragColor = vec4(col * a * vA, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  update(t: number, pose: LeafPose, o: number) {
    const u = this.mat.uniforms;
    u.uTime.value = t;
    const f = pose.frame(0, 0);
    u.uP.value.copy(f.P).add(new THREE.Vector3(0, 0, 0));
    u.uTv.value.copy(f.T);
    u.uNv.value.copy(f.N);
    u.uAmt.value = clamp01((o - 0.8) / 0.2);
  }
  posAt(t: number, i: number, pose: LeafPose) {
    const s = this.src[i % this.src.length];
    const k = Math.floor(i / this.src.length);
    const si = i % this.src.length;
    const te = this.T.time1 + 0.35 + hash(si * 1.37) * 0.4 + (k / this.per) * this.period + hash(i * 7.7) * 0.06;
    const sp = 0.17 + hash(i * 2.11) * 0.1;
    const age = Math.max(0, t - te) % this.period;
    const f = pose.frame(0, 0);
    const p = f.P.clone().add(new THREE.Vector3(s[0], 0, 0)).addScaledVector(f.T, s[1]).addScaledVector(f.N, s[2]);
    p.y += age * sp * (1 + age * 0.25);
    p.x += Math.sin(age * 5 + hash(i * 3.7) * 30) * 0.012 * Math.min(1, age);
    p.z += Math.cos(age * 4 + hash(i * 3.7) * 17) * 0.008 * Math.min(1, age);
    return { p, age, te };
  }
}

export const SHORE_SKY = {
  rust: new THREE.Color(0.86, 0.3, 0.1),
  blue: new THREE.Color(0.38, 0.6, 0.95),
  /** far page origin of the oxygen front (page coords on the cover's inside) */
  origin: [0, 0.35] as [number, number],
};

void easeOutBack;
void BOOK;
