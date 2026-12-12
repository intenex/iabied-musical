import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../../../glsl/common.glsl.ts';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, shake, hit, hash, clamp01 } from '../../../kit/anim.ts';
import { HUD, mono } from '../../../hud.ts';
import { LABEL_SMALL } from './label-ink.ts';
import { verdict } from '../../../kit/verdict.ts';
import type { V1Times } from './v1-time.ts';
import { pf } from './v1-ice.ts';
import { SHARED, V1 } from '../copy.ts';

/**
 * EVERY MOLECULE'S A STORM: thousands of engraved water molecules (the
 * space-filling "mickey" of one oxygen and two hydrogens) in thermal chaos.
 * Each one zig-zags on straight runs between collisions: a deterministic
 * random walk (segment endpoints are hashed, so it is a pure function of
 * time), with a tiny flash at every collision; the shutter turns the runs
 * into streaks. On "storm" a gust front tears through the swarm.
 *
 * Then ONE molecule is locked (H2O #4,812,337). Forty predicted futures fan
 * out from it; at each of its real collisions it turns somewhere none of
 * them guessed, and a batch of predictions fails (red), until the last dies
 * on "goes": HARD CALL, PATH: UNKNOWABLE.
 *
 * Words and the molecule count: copy.ts (V1). Edit map: ../EDIT.md.
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const N_MOL = 5200;
/**
 * the camera's gust on "storm" (its zoom, roll and buffet) eases in over this long, peaking on the word, then
 * settles as before; the swarm's own gust is unchanged (mv-01, 2026-10-23: it used to switch on in one frame,
 * a 5-degree snap zoom)
 */
const GUST_CAM_ATTACK = 0.2;
const GUST_CAM_TAU = 0.65;
/** the camera's gust envelope 0..1 at t */
const gustCam = (t: number, gustT: number) => smooth(seg(t, gustT - GUST_CAM_ATTACK, gustT)) * (t < gustT ? 1 : Math.exp(-(t - gustT) / GUST_CAM_TAU));
/**
 * the swarm's own gust on "storm": the front sweeps from -30 to 60 m over GUST_FRONT.dur s from GUST_FRONT.lead s
 * before the word, decelerating (an ease-out cubic); the flow pushes every molecule GUST_FLOW.dist m over
 * GUST_FLOW.dur s on a smoothstep. They used to be an ease-out expo front (416 m/s at its start: each molecule
 * jumped ~7 m in two frames) and a 0.48 s ease-in-out cubic flow (162 m/s at its peak): four frames of full-frame
 * streaks that read as a lurch (review-c, 2026-10-26). The streaks now build and fade over ~0.6 s.
 */
const GUST_FRONT = { lead: 0.1, dur: 1.7 };
const GUST_FLOW = { dist: 26, lead: 0.08, dur: 0.75 };
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const BOX = V3(96, 50, 96);

function molGeometry(detail = 1) {
  const o = new THREE.SphereGeometry(1, 22 * detail, 14 * detail);
  const ang = (104.5 / 2) * (Math.PI / 180);
  const hs: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const h = new THREE.SphereGeometry(0.66, 16 * detail, 10 * detail);
    h.translate(Math.sin(ang) * 0.78 * s, Math.cos(ang) * 0.78, 0);
    hs.push(h);
  }
  const parts = [o, ...hs].map((g, i) => {
    const n = g.getAttribute('position').count;
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(i === 0 ? 0 : 1), 1));
    // local sphere centre for engraving rings
    const c = new Float32Array(n * 3);
    const cx = i === 0 ? 0 : Math.sin(ang) * 0.78 * (i === 1 ? -1 : 1);
    const cy = i === 0 ? 0 : Math.cos(ang) * 0.78;
    for (let k = 0; k < n; k++) {
      c[k * 3] = cx;
      c[k * 3 + 1] = cy;
    }
    g.setAttribute('aCtr', new THREE.BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    return g;
  });
  const m = mergeGeometries(parts, false)!;
  // centre of mass near the oxygen
  m.translate(0, -0.12, 0);
  return m;
}

const MOL_VERT = /* glsl */ `
attribute float aPart; attribute vec3 aCtr;
#ifdef SWARM
attribute vec3 aAnchor; attribute vec4 aSeed;
#endif
uniform float uTime, uWander, uGust, uGustFront, uGustW, uSpeed, uScale, uClear, uGustFlow, uIsolate, uFlowVel;
uniform float uFocus, uCoC, uPxH;
uniform vec3 uHeroPos;
uniform vec3 uGustDir;
uniform mat4 uHeroM;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vPart; varying float vFlash; varying float vSeed; varying float vFade;
varying float vSy;
${NOISE}
mat3 rotAxis(vec3 a, float t){
  float c = cos(t), s = sin(t); float C = 1.0 - c;
  return mat3(c + a.x*a.x*C, a.y*a.x*C + a.z*s, a.z*a.x*C - a.y*s,
              a.x*a.y*C - a.z*s, c + a.y*a.y*C, a.z*a.y*C + a.x*s,
              a.x*a.z*C + a.y*s, a.y*a.z*C - a.x*s, c + a.z*a.z*C);
}
void main(){
  vec3 lp = position; vec3 ln = normal;
  vPart = aPart; vL = position - aCtr;
#ifdef SWARM
  float sd = aSeed.x * 97.0;
  float dur = (0.16 + 0.22*aSeed.y) / uSpeed;
  float tt = uTime/dur + aSeed.z*10.0;
  float k = floor(tt); float f = tt - k;
  vec3 a = vec3(hash13(vec3(sd, k, 1.3)), hash13(vec3(sd, k, 7.1)), hash13(vec3(sd, k, 3.9))) - 0.5;
  vec3 b = vec3(hash13(vec3(sd, k + 1.0, 1.3)), hash13(vec3(sd, k + 1.0, 7.1)), hash13(vec3(sd, k + 1.0, 3.9))) - 0.5;
  vec3 off = mix(a, b, f) * 2.0 * uWander;
  vec3 anchor = aAnchor + vec3(sin(uTime*0.21 + aAnchor.z*0.05), 0.3*sin(uTime*0.13 + aAnchor.x*0.07), cos(uTime*0.17 + aAnchor.x*0.05)) * 1.6;
  // the gust: a travelling front that shoves everything along its path
  float fr = dot(anchor, uGustDir) - uGustFront;
  float g = uGust * exp(-fr*fr/(uGustW*uGustW));
  vec3 swirl = vec3(vnoise(anchor*0.08 + 3.0) - 0.5, vnoise(anchor*0.08 + 9.0) - 0.5, vnoise(anchor*0.08 + 5.0) - 0.5);
  // the storm: a turbulent burst of flow that sweeps the whole field (long streaks while it blows)
  vec3 ctr = anchor + off + g*(uGustDir*4.0 + swirl*6.0) + uGustFlow*(0.6 + 0.8*aSeed.y)*(uGustDir*1.0 + swirl*1.8);
  // keep the lens clear: molecules shrink away as they near the camera
  float dc = length(ctr - cameraPosition);
  // the lock clears a sightline: nothing near the hero, nothing between it and the lens
  vec3 sl = uHeroPos - cameraPosition;
  float hh = clamp(dot(ctr - cameraPosition, sl) / dot(sl, sl), 0.0, 1.0);
  float rsl = length(ctr - cameraPosition - sl*hh);
  float clear = min(smoothstep(1.4, 3.0, length(ctr - uHeroPos)), smoothstep(0.6 + 2.2*hh, 1.6 + 3.0*hh, rsl));
  lp *= uScale * smoothstep(uClear*0.5, uClear, dc) * mix(1.0, clear, uIsolate);
  // tumbling: a new spin at every collision
  vec3 ax = normalize(vec3(hash13(vec3(sd, k, 11.0)), hash13(vec3(sd, k, 13.0)), hash13(vec3(sd, k, 17.0))) - 0.5 + 1e-3);
  mat3 R = rotAxis(normalize(vec3(aSeed.w - 0.5, 0.7, aSeed.y - 0.5)), aSeed.w*30.0 + uTime*0.8) * rotAxis(ax, (k + f)*0.9);
  vec3 w = ctr + R*lp;
  vN = R*ln;
  vFlash = exp(-f*dur/0.035) * step(0.55, hash13(vec3(sd, k, 23.0)));
  vSeed = aSeed.x;
  // engraving only where it can be resolved: fade it to its average tone when the
  // molecule is defocused, moving fast within the shutter, or too small for the lines
  vec4 mvc = viewMatrix * vec4(ctr, 1.0);
  float zc = max(0.1, -mvc.z);
  float pxu = projectionMatrix[1][1] * uPxH * 0.5 / zc;
  float period = 0.05 * uScale / 0.55 * pxu;
  float coc = uCoC * abs(1.0/zc - 1.0/uFocus);
  float speed = length(b - a) * 2.0 * uWander / dur + uFlowVel * (0.6 + 0.8*aSeed.y) * 1.2 + g * 30.0;
  float disp = speed * (0.5/30.0) * pxu;
  vFade = max(max(smoothstep(0.35, 0.9, coc / period), smoothstep(0.4, 1.0, disp / period)), smoothstep(3.5, 1.8, period));
#else
  vec3 w = (uHeroM * vec4(lp * uScale, 1.0)).xyz;
  vN = mat3(uHeroM) * ln;
  vFlash = 0.0; vSeed = 0.0; vFade = 0.0;
#endif
  vW = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vSy = gl_Position.y / gl_Position.w;
}`;

const MOL_FRAG = /* glsl */ `
uniform vec3 uKey, uKeyCol, uRimCol, uFogCol; uniform float uFog, uHero, uDim, uTime, uWarm;
uniform vec3 uRow;
varying float vSy;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vPart; varying float vFlash; varying float vSeed; varying float vFade;
${NOISE}
float lines(float f, float lit, float lo, float hi){
  float w = mix(lo, hi, lit);
  float x = abs(fract(f) - 0.5);
  float aa = fwidth(f) * 1.2;
  return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
}
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  float dif = clamp(dot(n, uKey), 0.0, 1.0);
  float wrap = clamp(dot(n, uKey)*0.5 + 0.5, 0.0, 1.0);
  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
  vec3 bone = vec3(0.93, 0.89, 0.82);
  vec3 cher = vec3(0.24, 0.48, 1.0);
  // engraving: latitude rings on each atom, thick in the light, gone in shadow
  float f = (vL.y*0.8 + vL.x*0.35) * (vPart > 0.5 ? 9.0 : 11.0);
  float L = mix(lines(f, dif, 0.03, 0.55), mix(0.03, 0.55, dif), vFade);
  vec3 col;
  if(vPart < 0.5){
    // oxygen: obsidian, bone engraving
    col = mix(vec3(0.006, 0.008, 0.012), bone * (0.02 + 1.35*dif) * uKeyCol, L);
  } else {
    // hydrogen: pale bone, engraved too (finer, denser lines)
    float L2 = mix(lines(f*1.6, dif, 0.1, 0.7), mix(0.1, 0.7, dif), vFade);
    col = mix(bone*0.03, bone * (0.04 + 0.75*dif) * uKeyCol, L2);
  }
  vec3 h = normalize(uKey + v);
  col += uKeyCol * pow(clamp(dot(n, h), 0.0, 1.0), 60.0) * 0.5;
  col += uRimCol * rim * (0.35 + 0.65*L) * (vPart < 0.5 ? 1.0 : 0.6);
  // a spark at each collision
  col += (bone*1.4 + cher*1.5) * vFlash * 0.9;
  // the hero glows Cherenkov in its engraving
  col += cher * uHero * (0.5*L + 0.25*rim) * 2.0;
  // time-lapse "one even glow"
  col += bone * uWarm * 0.35;
  col *= uDim;
  float d = length(cameraPosition - vW);
  col = mix(col, uFogCol, 1.0 - exp(-d*uFog));
  // the read-along's row: a soft dark band in screen space (MOL_ROW_BAND; strength 0 = untouched)
  float ry = (vSy - uRow.x) / uRow.y;
  col *= 1.0 - uRow.z * exp(-ry*ry);
  gl_FragColor = vec4(col, 1.0);
}`;

function molMaterial(swarm: boolean, lens: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    defines: swarm ? { SWARM: 1 } : {},
    vertexShader: MOL_VERT,
    fragmentShader: MOL_FRAG,
    uniforms: {
      uFocus: lens.uFocus,
      uCoC: lens.uCoC,
      uPxH: lens.uPxH,
      uFlowVel: { value: 0 },
      uTime: { value: 0 },
      uWander: { value: 1.05 },
      uSpeed: { value: 1 },
      uScale: { value: 0.55 },
      uClear: { value: 7 },
      uGustFlow: { value: 0 },
      uIsolate: { value: 0 },
      uHeroPos: { value: V3(0, 0, 0) },
      uGust: { value: 0 },
      uGustFront: { value: -1e4 },
      uGustW: { value: 10 },
      uGustDir: { value: V3(1, 0.1, -0.2).normalize() },
      uHeroM: { value: new THREE.Matrix4() },
      uKey: { value: V3(-0.5, 0.7, 0.5).normalize() },
      uKeyCol: { value: new THREE.Color(1.15, 1.1, 1.02) },
      uRimCol: { value: new THREE.Color(0.35, 0.65, 1.6) },
      uFogCol: { value: new THREE.Color(0.004, 0.006, 0.011) },
      uFog: { value: 0.028 },
      uHero: { value: 0 },
      uDim: { value: 1 },
      uWarm: { value: 0 },
      uRow: { value: V3(0, 1, 0) },
    },
  });
}

export class Molecules {
  readonly swarm: THREE.Mesh;
  readonly hero: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly heroMat: THREE.ShaderMaterial;
  constructor(lens: Record<string, THREE.IUniform>) {
    const base = molGeometry(1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const k of ['position', 'normal', 'aPart', 'aCtr']) g.setAttribute(k, base.getAttribute(k));
    const A = new Float32Array(N_MOL * 3);
    const S = new Float32Array(N_MOL * 4);
    for (let i = 0; i < N_MOL; i++) {
      A[i * 3] = (hash(i * 1.13 + 0.1) - 0.5) * BOX.x;
      A[i * 3 + 1] = (hash(i * 2.71 + 0.3) - 0.5) * BOX.y;
      A[i * 3 + 2] = (hash(i * 3.37 + 0.7) - 0.5) * BOX.z;
      S[i * 4] = hash(i * 5.3 + 1.1);
      S[i * 4 + 1] = hash(i * 6.1 + 2.3);
      S[i * 4 + 2] = hash(i * 7.7 + 3.1);
      S[i * 4 + 3] = hash(i * 8.9 + 4.7);
    }
    g.setAttribute('aAnchor', new THREE.InstancedBufferAttribute(A, 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(S, 4));
    g.instanceCount = N_MOL;
    this.mat = molMaterial(true, lens);
    this.swarm = new THREE.Mesh(g, this.mat);
    this.swarm.frustumCulled = false;
    this.heroMat = molMaterial(false, lens);
    this.heroMat.uniforms.uHero.value = 0;
    this.hero = new THREE.Mesh(molGeometry(2), this.heroMat);
    this.hero.frustumCulled = false;
  }
}

/* ---------------------------------------------------------------- the one molecule */

export const HERO_ANCHOR = V3(4, 1, 6);

export interface HeroPath {
  times: number[];
  pts: THREE.Vector3[];
}

/** the hero's random walk: collisions at explicit times, so each one can fail a batch of predictions */
export function heroPath(T: V1Times): HeroPath {
  const tL = T.single;
  const hits = [tL + 0.14, tL + 0.33, T.goes - 0.01];
  const times: number[] = [];
  let t = T.db[1] - 0.2;
  let k = 0;
  while (t < tL - 0.12) {
    times.push(t);
    t += 0.17 + 0.12 * hash(k * 3.1 + 7);
    k++;
  }
  times.push(tL - 0.12, ...hits);
  t = hits[2];
  while (t < T.db[4] + 0.5) {
    t += 0.2 + 0.1 * hash(k * 2.3 + 1);
    times.push(t);
    k++;
  }
  const pts = times.map((_, i) => {
    const d = V3(hash(i * 1.7 + 0.2) - 0.5, (hash(i * 2.9 + 0.5) - 0.5) * 0.8, hash(i * 4.3 + 0.9) - 0.5);
    return HERO_ANCHOR.clone().addScaledVector(d, 1.9);
  });
  return { times, pts };
}

export function heroAt(H: HeroPath, t: number) {
  const n = H.times.length;
  if (t <= H.times[0]) return { p: H.pts[0].clone(), k: 0, f: 0 };
  for (let i = 0; i < n - 1; i++) {
    if (t < H.times[i + 1]) {
      const f = (t - H.times[i]) / (H.times[i + 1] - H.times[i]);
      return { p: H.pts[i].clone().lerp(H.pts[i + 1], f), k: i, f };
    }
  }
  return { p: H.pts[n - 1].clone(), k: n - 1, f: 1 };
}

export interface Prediction {
  pts: THREE.Vector3[];
  fail: number;
  born: number;
}

/** forty guesses fanned from the lock point; each fails at one of the real collisions */
export function predictions(H: HeroPath, T: V1Times, P: boolean): Prediction[] {
  const tL = T.single;
  const a = heroAt(H, tL);
  const p0 = a.p;
  const cm = camB(tL, P, H, T);
  const fwd = cm.tgt.clone().sub(cm.cam).normalize();
  const right = fwd.clone().cross(V3(0, 1, 0)).normalize();
  const up = right.clone().cross(fwd).normalize();
  // the guesses fan toward open screen space: right in landscape, up in portrait
  const v = (P ? up.clone().multiplyScalar(1).addScaledVector(right, 0.15) : right.clone().addScaledVector(up, 0.1)).addScaledVector(fwd, -0.2).normalize();
  const hits = [tL + 0.14, tL + 0.33, T.goes - 0.01];
  const out: Prediction[] = [];
  for (let j = 0; j < 40; j++) {
    const pts = [p0.clone()];
    const spread = (j / 39 - 0.5) * 2;
    let dir = v.clone().addScaledVector(P ? right : up, spread * 1.1).addScaledVector(fwd, (hash(j * 5.9 + 3) - 0.5) * 1.2).normalize();
    let p = p0.clone();
    for (let s = 0; s < 3; s++) {
      const len = (0.9 + 0.9 * hash(j * 7.1 + s * 1.3)) * (s === 0 ? 1.2 : 1);
      p = p.clone().addScaledVector(dir, len);
      pts.push(p);
      dir = dir.clone().add(V3(hash(j * 9.1 + s) - 0.5, hash(j * 2.2 + s * 3.0) - 0.5, hash(j * 6.6 + s * 5.0) - 0.5).multiplyScalar(1.1)).addScaledVector(v, 0.4).normalize();
    }
    const batch = j < 20 ? 0 : j < 32 ? 1 : 2;
    const inB = batch === 0 ? j / 20 : batch === 1 ? (j - 20) / 12 : (j - 32) / 8;
    out.push({ pts, fail: hits[batch] + 0.015 + inB * 0.07, born: tL + 0.03 + 0.004 * j });
  }
  return out;
}

/* ---------------------------------------------------------------- pose + HUD for shots B/C */

/** the camera for B/C as a pure function (the prediction fan is laid out in its screen space) */
export function camB(t: number, P: boolean, H: HeroPath, T: V1Times) {
  const hp = heroAt(H, t).p;
  const gustT = T.storm;
  const g = gustCam(t, gustT);
  const tIn = T.db[1];
  const rush = easeOutExpo(seg(t, tIn, tIn + 0.9));
  const drift = seg(t, tIn, T.db[3]);
  const orbit = 0.5 + drift * 0.9 + 0.35 * smooth(seg(t, gustT - 0.1, gustT + 0.6));
  const r = lerp(70, P ? 17 : 14, rush) - lerp(0, P ? 5 : 4, smooth(seg(t, T.couldnt, T.single + 0.3)));
  const cam = HERO_ANCHOR.clone().add(V3(Math.sin(orbit) * r, lerp(6, 1.8, rush) + 1.2 * Math.sin(t * 0.4), Math.cos(orbit) * r));
  const settle = easeInOutCubic(seg(t, T.couldnt - 0.3, T.single + 0.1));
  // aim at a slowly moving point near the hero (not the hero itself: the camera must not jitter with its zig-zags)
  const calm = HERO_ANCHOR.clone().add(V3(Math.sin(t * 0.9) * 0.3, Math.cos(t * 0.7) * 0.2, 0));
  const tgt = HERO_ANCHOR.clone().lerp(calm, settle);
  // frame the hero left of centre (landscape) or low (portrait): the fan needs room
  const side = new THREE.Vector3().subVectors(tgt, cam).cross(V3(0, 1, 0)).normalize();
  tgt.addScaledVector(side, (P ? 0 : 2.4) * settle);
  if (P) tgt.y += 2.2 * settle;
  const fov = pf(P, lerp(52, 38, rush) + 6 * g, 1.35);
  const focus = cam.distanceTo(settle > 0.3 ? hp : HERO_ANCHOR) * (settle > 0.3 ? 1 : lerp(0.35, 1, rush));
  return { cam, tgt, fov, focus, roll: 0.06 * Math.sin(t * 0.5) };
}

/**
 * the read-along's row in the swarm (shot B, 18.31-22.34, cut to cut): the molecules behind "Every molecule's a storm"
 * were grey on grey, so the line's unsung words were weak (critic8 defect 8, sweep 10 round 8). The swarm darkens in a
 * soft band under the line's row, the same in every frame of the shot (a screen-space band: the molecules pass
 * through it; nothing new moves). `y`: the band's centre as a fraction of the frame from the top, per aspect (the
 * line's rows at the kit's 'low' place); `h`: its half-height (fraction of the frame); `k`: how much it darkens at its middle.
 * The hero molecule is untouched. `&rowband=0` on the studio URL = before
 */
const MOL_ROW_BAND = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('rowband') === '0'),
  y: { land: 0.845, port: 0.81 },
  h: 0.09,
  k: 0.85,
};

export function poseMolecules(ctx: SectionCtx, sub: SubFrame, M: Molecules, H: HeroPath, T: V1Times) {
  const t = sub.t;
  const cin = ctx.cin;
  const P = cin.portrait;
  const u = M.mat.uniforms;
  u.uTime.value = t;
  const gustT = T.storm;
  const g = hit(t, gustT - 0.04, 0.65) * smooth(seg(t, gustT - 0.12, gustT));
  u.uGust.value = g;
  u.uGustFront.value = lerp(-30, 60, easeOutCubic(seg(t, gustT - GUST_FRONT.lead, gustT - GUST_FRONT.lead + GUST_FRONT.dur)));
  // displacement of the flow: a ramp (streaks) that settles
  const flow = (x: number) => GUST_FLOW.dist * smooth(seg(x, gustT - GUST_FLOW.lead, gustT - GUST_FLOW.lead + GUST_FLOW.dur));
  u.uGustFlow.value = flow(t);
  u.uFlowVel.value = (flow(t + 0.01) - flow(t - 0.01)) / 0.02;
  // the lock: everything else steps back
  const lock = smooth(seg(t, T.single - 0.05, T.single + 0.25));
  u.uDim.value = lerp(1, 0.55, lock);
  const RB = MOL_ROW_BAND;
  // (ndc y: 1 at the top; the band's half-height in ndc is twice its share of the frame)
  u.uRow.value.set(1 - 2 * (P ? RB.y.port : RB.y.land), 2 * RB.h, RB.on ? RB.k : 0);
  u.uIsolate.value = lock;
  u.uHeroPos.value.copy(heroAt(H, t).p);
  const hu = M.heroMat.uniforms;
  const a = heroAt(H, t);
  // hero tumble: a new spin per run
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(a.k * 1.3 + t * 1.1, a.k * 2.1 + t * 0.7, a.k * 0.7));
  const m = new THREE.Matrix4().compose(a.p, q, V3(1.15, 1.15, 1.15));
  hu.uHeroM.value.copy(m);
  hu.uHero.value = lock * (1 + 0.8 * hit(t, T.single, 0.15));
  hu.uTime.value = t;

  const cm = camB(t, P, H, T);
  const gc = gustCam(t, gustT);
  cm.cam.add(shake(t, 0.25 * gc + 0.05, 21));
  cin.shot(cm.cam, cm.tgt, { fov: cm.fov, focus: cm.focus, aperture: lerp(0.1, 0.14, lock), roll: cm.roll + 0.05 * gc });
  const hp = a.p;
  return { hero: hp };
}

export function hudMolecules(ctx: SectionCtx, t: number, H: HeroPath, preds: Prediction[], T: V1Times) {
  const cin = ctx.cin;
  const c = cin.hud;
  const P = cin.portrait;
  const mx = 64;
  const a0 = seg(t, T.db[1] + 0.05, T.db[1] + 0.3) * (1 - seg(t, T.db[3] - 0.15, T.db[3]));
  // the dive: zoom readout
  const zoom = Math.pow(10, 8 * easeOutExpo(seg(t, T.db[1], T.db[1] + 0.9)));
  c.save();
  c.globalAlpha = a0;
  mono(c, 12, 500);
  c.fillStyle = HUD.dim;
  const Z = V1.zoom;
  const zs = zoom >= 1e8 ? Z.max : Math.floor(zoom).toLocaleString('en-US');
  c.fillText(`${Z.prefix}${zs}`, mx, P ? 150 : 72);
  c.fillStyle = LABEL_SMALL;
  c.fillText(`${Z.field}${zoom >= 1e8 ? Z.fieldMax : (3e8 / zoom >= 1e7 ? (3e8 / zoom / 1e7).toFixed(1) + Z.cm : 3e8 / zoom >= 1e4 ? (3e8 / zoom / 1e4).toFixed(1) + Z.um : (3e8 / zoom / 1e1).toFixed(0) + Z.nm)}`, mx, P ? 170 : 92);
  // the count
  const cnt = seg(t, T.every - 0.1, T.molecules + 0.4);
  if (cnt > 0) {
    c.globalAlpha = a0 * seg(t, T.every - 0.1, T.every + 0.15);
    mono(c, 13, 500);
    c.fillStyle = HUD.blue;
    c.fillText(V1.count.label, mx, P ? 222 : 150);
    c.font = `300 ${P ? 58 : 66}px "Martian Mono"`;
    c.fillStyle = HUD.bone;
    // counts up from 1 × 10^3 to the fact (V1.facts)
    const M0 = V1.facts.moleculeMantissa;
    const mant = cnt < 1 ? (1 + (M0 - 1) * easeOutExpo(cnt)).toFixed(1) : M0.toFixed(1);
    c.fillText(V1.count.value(mant), mx - 3, P ? 286 : 214);
    const w = c.measureText(V1.count.value(mant)).width;
    c.font = `300 ${P ? 30 : 34}px "Martian Mono"`;
    const ex = Math.floor(lerp(3, V1.facts.moleculeExponent, easeOutExpo(cnt)));
    c.fillText(`${ex}`, mx + w + 4, P ? 256 : 182);
    mono(c, 11, 400);
    c.fillStyle = LABEL_SMALL;
    c.fillText(V1.count.sub, mx, P ? 314 : 244);
  }
  // (no STORM label on "storm": it only repeated the sung word; label review, 2026-10-29)
  c.restore();

  // ---- the lock and the forty futures
  const hp = heroAt(H, t).p;
  const s = cin.project(hp);
  const lockA = seg(t, T.single - 0.04, T.single + 0.08) * (1 - seg(t, T.db[3] - 0.15, T.db[3]));
  if (lockA > 0 && s.visible) {
    // the fan
    const failed = preds.filter((pr) => t >= pr.fail).length;
    for (const pr of preds) {
      const grow = easeOutExpo(seg(t, pr.born, pr.born + 0.3));
      if (grow <= 0) continue;
      const dead = seg(t, pr.fail, pr.fail + 0.28);
      const pts = pr.pts.map((p) => cin.project(p));
      c.save();
      c.globalAlpha = lockA * (1 - dead) * 0.85;
      c.strokeStyle = t >= pr.fail ? HUD.red : 'rgba(111,160,255,0.9)';
      c.lineWidth = t >= pr.fail ? 1.6 : 1.1;
      c.setLineDash([6, 5]);
      c.lineDashOffset = -t * 40;
      c.beginPath();
      // draw the polyline up to `grow` of its length
      const total = pts.length - 1;
      const lim = grow * total;
      c.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i <= total; i++) {
        const f = clamp01(lim - (i - 1));
        if (f <= 0) break;
        c.lineTo(lerp(pts[i - 1].x, pts[i].x, f), lerp(pts[i - 1].y, pts[i].y, f));
      }
      c.stroke();
      c.setLineDash([]);
      // the failure mark where it parted from reality
      if (t >= pr.fail) {
        const e = pts[1];
        const k = 5;
        c.globalAlpha = lockA * (1 - seg(t, pr.fail + 0.2, pr.fail + 0.6));
        c.strokeStyle = HUD.red;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(e.x - k, e.y - k);
        c.lineTo(e.x + k, e.y + k);
        c.moveTo(e.x + k, e.y - k);
        c.lineTo(e.x - k, e.y + k);
        c.stroke();
      }
      c.restore();
    }
    // the path it actually took: a solid bone trail
    const tL = T.single;
    c.save();
    c.globalAlpha = lockA;
    c.strokeStyle = HUD.bone;
    c.lineWidth = 2;
    c.beginPath();
    let first = true;
    for (let k = 0; k <= 30; k++) {
      const tt = lerp(tL, t, k / 30);
      const p = cin.project(heroAt(H, tt).p);
      if (first) c.moveTo(p.x, p.y);
      else c.lineTo(p.x, p.y);
      first = false;
    }
    c.stroke();
    // collision ticks on the true path
    for (let i = 0; i < H.times.length; i++) {
      const ht = H.times[i];
      if (ht < tL || ht > t) continue;
      const p = cin.project(H.pts[i]);
      const fl = hit(t, ht, 0.12);
      c.fillStyle = HUD.bone;
      c.beginPath();
      c.arc(p.x, p.y, 3 + 6 * fl, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    // tracking ring + callout
    const ringR = 34 + 30 * (1 - easeOutExpo(seg(t, T.single, T.single + 0.3)));
    c.save();
    c.globalAlpha = lockA;
    c.strokeStyle = HUD.blue;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(s.x, s.y, ringR, 0, Math.PI * 2);
    c.stroke();
    for (let k = 0; k < 4; k++) {
      const th = (k * Math.PI) / 2 + t * 0.6;
      c.beginPath();
      c.moveTo(s.x + Math.cos(th) * (ringR + 3), s.y + Math.sin(th) * (ringR + 3));
      c.lineTo(s.x + Math.cos(th) * (ringR + 12), s.y + Math.sin(th) * (ringR + 12));
      c.stroke();
    }
    const lx = Math.max(64, Math.min(cin.W - 64 - 200, P ? s.x - 140 : s.x - 250));
    const ly = P ? s.y + 150 : s.y - 110;
    c.beginPath();
    c.moveTo(s.x - ringR * 0.7, s.y + (P ? ringR * 0.7 : -ringR * 0.7));
    c.lineTo(lx + 200, ly);
    c.lineTo(lx, ly);
    c.stroke();
    mono(c, 14, 500);
    const lab = V1.lock.label;
    const tw = c.measureText(lab).width;
    c.fillStyle = HUD.blue;
    c.fillRect(lx, ly - 14, tw + 16, 21);
    c.fillStyle = '#05070b';
    c.fillText(lab, lx + 8, ly + 2);
    mono(c, 11, 400);
    c.fillStyle = HUD.dim;
    c.fillText(V1.lock.predicted(String(preds.length)), lx, ly + 24);
    c.fillStyle = failed ? HUD.red : HUD.dim;
    c.fillText(V1.lock.failed(String(failed).padStart(2, '0'), String(preds.length)), lx, ly + 40);
    c.restore();
    // the verdict on "goes"
    const vx = P ? cin.W / 2 : cin.W - 74;
    const vy = P ? cin.H * 0.2 : cin.H * 0.2;
    verdict(cin, vx, vy, 'hard', t, T.goes, { label: SHARED.chip.hard, sub: V1.pathChip, align: P ? 'center' : 'right', scale: P ? 1.3 : 1.25, out: T.db[3] - 0.12 });
  }
}
