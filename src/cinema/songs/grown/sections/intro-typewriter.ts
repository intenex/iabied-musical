import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { lamp, LAMP_GLSL } from './intro-look.ts';
import type { GlyphAtlas } from './intro-atlas.ts';
import { INTRO } from '../copy.ts';

/**
 * THE TYPEWRITER: the last machine a human wrote with. Units are centimetres.
 *
 *   x  along the typed line (left -> right)
 *   y  up
 *   z  toward the typist
 *
 * The platen (rubber roller) axis runs along x through C. Paper wraps its
 * front; the print point P sits on the platen front. Typebars pivot on a
 * semicircular segment below P, rest in a fan (the basket) and swing ~100
 * degrees up to strike P. Each slug is fixed to its bar at the angle that
 * meets the platen face-on at impact, exactly like the real mechanism.
 *
 * The paper stays still and the machine (basket, guide, scale) carries along
 * x, so the camera can track the print point while the text slides by.
 */

export const R_PLATEN = 1.6;
export const THETA_P = (98 * Math.PI) / 180;
export const C_PLATEN = new THREE.Vector3(0, -R_PLATEN, 0);
/** print point for carriage x = 0 */
export const P0 = new THREE.Vector3(0, C_PLATEN.y + R_PLATEN * Math.cos(THETA_P), R_PLATEN * Math.sin(THETA_P));
/** paper normal at P (toward the typist) and paper "up" */
export const NP = new THREE.Vector3(0, Math.cos(THETA_P), Math.sin(THETA_P));
export const UP = new THREE.Vector3(0, Math.sin(THETA_P), -Math.cos(THETA_P));

export const CHAR_W = 0.254;
export const LINE_H = 0.46;

const NBARS = 44;
const SEG_R = 2.4;
const SEG_H = 6.2;
const SLUG_D = 0.34;
const SLUG_W = 0.3;
const SLUG_H = 0.62;
const BAR_T = 0.07;
const BAR_TALL = 0.2;

/** the letter on each typebar's slug, in basket order (copy.ts INTRO.typewriter.typebarSlugs) */
export const BAR_CHARS = INTRO.typewriter.typebarSlugs;

export interface Strike {
  t: number;
  ch: string;
  /** which bar (or -1 for space: carriage only) */
  bar: number;
  /** column this strike prints at */
  col: number;
  /** emits light instead of ink */
  emit?: boolean;
  /** does not swing a bar (the model's keystroke) */
  ghost?: boolean;
}

export function barFor(ch: string) {
  const i = BAR_CHARS.indexOf(ch.toLowerCase());
  return i < 0 ? -1 : i;
}

interface BarRig {
  Q: THREE.Vector3;
  T: THREE.Vector3;
  dRest: THREE.Vector3;
  sweep: number;
  L: number;
  slugLocal: THREE.Matrix4;
}

const tmpQ = new THREE.Quaternion();
const tmpM = new THREE.Matrix4();
const tmpV = new THREE.Vector3();

/** strike envelope: 0 at rest, 1 at impact (fast accel, hard stop, rebound) */
export function swing(t: number, ts: number) {
  const up = 0.055;
  const down = 0.12;
  if (t < ts - up || t > ts + down + 0.08) return 0;
  if (t <= ts) {
    const u = (t - (ts - up)) / up;
    return u * u * (1.4 - 0.4 * u);
  }
  const u = (t - ts) / down;
  if (u < 1) {
    // dwell a hair on the paper, then fall back
    const k = Math.max(0, (u - 0.08) / 0.92);
    return 1 - k * k * (3 - 2 * k);
  }
  // settle bounce on the rest pad
  const b = (t - ts - down) / 0.08;
  return 0.06 * Math.sin(b * Math.PI) * (1 - b);
}

export class Typewriter {
  readonly group = new THREE.Group();
  /** carriage group: everything that moves with the print point */
  readonly carriage = new THREE.Group();
  readonly bars: THREE.InstancedMesh;
  readonly slugs: THREE.InstancedMesh;
  readonly rigs: BarRig[] = [];
  readonly metal: THREE.ShaderMaterial;
  readonly slugMat: THREE.ShaderMaterial;
  readonly rubber: THREE.ShaderMaterial;
  readonly scaleMat: THREE.ShaderMaterial;
  carriageX = 0;

  constructor(atlas: GlyphAtlas) {
    this.metal = metalMaterial({ axis: new THREE.Vector3(0, 1, 0), freq: 55 });
    this.slugMat = slugMaterial(atlas);
    this.rubber = rubberMaterial();
    this.scaleMat = scaleMaterial(atlas);
    this.group.add(this.carriage);

    // ---- platen: rubber roller + end knobs + axle
    const platen = new THREE.Mesh(new THREE.CylinderGeometry(R_PLATEN, R_PLATEN, 27, 160, 1, false), this.rubber);
    platen.rotation.z = Math.PI / 2;
    platen.position.copy(C_PLATEN);
    this.group.add(platen);
    for (const sx of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.6, 64, 1), this.rubber);
      knob.rotation.z = Math.PI / 2;
      knob.position.set(sx * 15.5, C_PLATEN.y, C_PLATEN.z);
      this.group.add(knob);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.2, 32), this.metal);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(sx * 14.3, C_PLATEN.y, C_PLATEN.z);
      this.group.add(hub);
    }
    // paper bail: a chrome rod above the line with two rubber rollers
    const bailA = THETA_P - 1.35 / R_PLATEN;
    const bailPos = new THREE.Vector3(0, C_PLATEN.y + (R_PLATEN + 0.12) * Math.cos(bailA), (R_PLATEN + 0.12) * Math.sin(bailA));
    const bail = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 24, 24), this.metal);
    bail.rotation.z = Math.PI / 2;
    bail.position.copy(bailPos);
    this.group.add(bail);
    for (const x of [-6.5, 4.5]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.9, 32), this.rubber);
      roller.rotation.z = Math.PI / 2;
      roller.position.copy(bailPos).add(new THREE.Vector3(x, 0, 0)).addScaledVector(NP.clone().setX(0), -0.02);
      this.group.add(roller);
    }

    // ---- typebars
    const S = P0.clone().add(new THREE.Vector3(0, -SEG_H, 0.4));
    const E = P0.clone().addScaledVector(NP, SLUG_D);
    for (let i = 0; i < NBARS; i++) {
      const phi = THREE.MathUtils.lerp(-1.36, 1.36, i / (NBARS - 1));
      const o = new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi));
      const Q = S.clone().addScaledVector(o, SEG_R);
      const dS = E.clone().sub(Q);
      const L = dS.length();
      dS.normalize();
      const dRest = o.clone().multiplyScalar(Math.cos(0.12)).add(new THREE.Vector3(0, Math.sin(0.12), 0)).normalize();
      let T = new THREE.Vector3().crossVectors(dRest, dS).normalize();
      let sweep = dRest.angleTo(dS);
      // swing must go up (through the vertical), not down into the machine
      if (new THREE.Vector3().crossVectors(T, dRest).y < 0) {
        T = T.negate();
        sweep = Math.PI * 2 - sweep;
      }
      // slug at strike: face (+z local) into the paper (-NP), char up = paper up
      const barStrike = barFrame(Q, T, dRest, sweep);
      const slugWorld = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(UP, NP.clone().negate()), UP, NP.clone().negate());
      slugWorld.setPosition(P0.clone().addScaledVector(NP, SLUG_D / 2));
      const slugLocal = barStrike.clone().invert().multiply(slugWorld);
      this.rigs.push({ Q, T, dRest, sweep, L, slugLocal });
    }
    // bar geometry along +z from 0 to 1 (scaled per bar), thin in x, tall in y; a kink near the slug
    const barGeo = new THREE.BoxGeometry(BAR_T, BAR_TALL, 1, 1, 1, 24);
    barGeo.translate(0, 0, 0.5);
    {
      const p = barGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        const z = p.getZ(k);
        // taper and a gentle arch
        const s = 1 - 0.35 * z;
        p.setY(k, p.getY(k) * s + Math.sin(z * Math.PI) * 0.18);
      }
      barGeo.computeVertexNormals();
    }
    this.bars = new THREE.InstancedMesh(barGeo, metalMaterial({ lines: false }), NBARS);
    this.bars.frustumCulled = false;
    this.carriage.add(this.bars);
    const slugGeo = new RoundedBoxGeometry(SLUG_W, SLUG_H, SLUG_D, 3, 0.035);
    this.slugs = new THREE.InstancedMesh(slugGeo, this.slugMat, NBARS);
    this.slugs.frustumCulled = false;
    const chars = new Float32Array(NBARS * 2);
    for (let i = 0; i < NBARS; i++) {
      const ch = BAR_CHARS[i] ?? ' ';
      chars[i * 2] = atlas.code(ch);
      chars[i * 2 + 1] = atlas.code(ch.toUpperCase());
    }
    this.slugs.geometry.setAttribute('aChar', new THREE.InstancedBufferAttribute(chars, 2));
    this.carriage.add(this.slugs);

    // segment: the slotted arc the bars pivot on
    const segGeo = new THREE.TorusGeometry(SEG_R, 0.22, 16, 96, 2.9);
    const seg = new THREE.Mesh(segGeo, this.metal);
    seg.rotation.x = Math.PI / 2;
    seg.rotation.z = 0.12;
    seg.position.copy(S);
    this.carriage.add(seg);
    // alignment scale: a thin curved plate hugging the platen just below the line
    const scale = new THREE.Mesh(scaleGeometry(), this.scaleMat);
    this.carriage.add(scale);
    // rest pad: a felt arc the bars lie on
    const pad = new THREE.Mesh(new THREE.TorusGeometry(SEG_R + 6.6, 0.25, 12, 96, 2.9), this.rubber);
    pad.rotation.x = Math.PI / 2;
    pad.rotation.z = 0.12;
    pad.position.copy(S).add(new THREE.Vector3(0, 0.55, 0));
    this.carriage.add(pad);
  }

  /** pose all bars at time t for a strike list; returns capsules of raised bars (world) for shadows */
  pose(t: number, strikes: Strike[], carriageX: number) {
    this.carriageX = carriageX;
    this.carriage.position.x = carriageX;
    const amt = new Float32Array(NBARS);
    for (const s of strikes) {
      if (s.bar < 0 || s.ghost) continue;
      const a = swing(t, s.t);
      if (a > amt[s.bar]) amt[s.bar] = a;
    }
    const caps: THREE.Vector4[] = [];
    for (let i = 0; i < NBARS; i++) {
      const r = this.rigs[i];
      // a tiny idle tremor so the basket never looks frozen
      const a = amt[i] * r.sweep + 0.004 * Math.sin(t * 3.1 + i * 1.7);
      const F = barFrame(r.Q, r.T, r.dRest, a);
      const barM = F.clone().multiply(tmpM.makeScale(1, 1, r.L - SLUG_D * 0.2));
      this.bars.setMatrixAt(i, barM);
      this.slugs.setMatrixAt(i, F.clone().multiply(r.slugLocal));
      if (amt[i] > 0.05) {
        const a0 = new THREE.Vector3().setFromMatrixPosition(F);
        const tip = new THREE.Vector3().setFromMatrixPosition(F.clone().multiply(r.slugLocal));
        a0.x += carriageX;
        tip.x += carriageX;
        caps.push(new THREE.Vector4(a0.x, a0.y, a0.z, 0), new THREE.Vector4(tip.x, tip.y, tip.z, 0.2));
      }
    }
    this.bars.instanceMatrix.needsUpdate = true;
    this.slugs.instanceMatrix.needsUpdate = true;
    return caps;
  }
}

function barFrame(Q: THREE.Vector3, T: THREE.Vector3, dRest: THREE.Vector3, a: number) {
  tmpQ.setFromAxisAngle(T, a);
  const z = dRest.clone().applyQuaternion(tmpQ);
  const x = T.clone();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  m.setPosition(Q);
  return m;
}

function scaleGeometry() {
  // a strip on a cylinder of radius R+0.04, from angle THETA_P+0.22 to +0.36 (just below the line)
  const g = new THREE.BufferGeometry();
  const nx = 2;
  const na = 12;
  const pos: number[] = [];
  const uv: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const R = R_PLATEN + 0.05;
  const a0 = THETA_P + 0.2 / R_PLATEN;
  const a1 = THETA_P + 1.5 / R_PLATEN;
  for (let j = 0; j <= na; j++) {
    const a = a0 + (a1 - a0) * (j / na);
    for (let i = 0; i < nx; i++) {
      const x = i === 0 ? -12 : 12;
      pos.push(x, C_PLATEN.y + R * Math.cos(a), R * Math.sin(a));
      nor.push(0, Math.cos(a), Math.sin(a));
      uv.push(x, (j / na) * (a1 - a0) * R);
    }
  }
  for (let j = 0; j < na; j++) {
    const k = j * nx;
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/* ---------------------------------------------------------------- materials */

const VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv;
  #ifdef SLUG
  attribute vec2 aChar; varying vec2 vChar;
  #endif
  void main(){
    mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
    M = M * instanceMatrix;
    #endif
    vec4 w = M * vec4(position, 1.0);
    vW = w.xyz; vO = position; vUv = uv;
    vN = normalize(mat3(M) * normal);
    #ifdef SLUG
    vChar = aChar;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** a fake studio environment for metals: the lamp as a soft box, a dark room, a blue rim */
const ENV_GLSL = /* glsl */ `
  vec3 envRefl(vec3 R, vec3 p){
    vec3 L; vec3 E = lampAt(p, L);
    float s = max(dot(R, L), 0.0);
    vec3 c = E * (pow(s, 900.0) * 14.0 + pow(s, 90.0) * 0.18 + pow(s, 12.0) * 0.012);
    c += uRimCol * pow(max(dot(R, uRimDir), 0.0), 6.0) * 1.5;
    c += vec3(0.004, 0.0038, 0.0035) * (0.5 + 0.5 * R.y);
    // the lit page as a big reflector with a hard horizon (what makes chrome read as chrome)
    float b = dot(R, uBounceDir);
    c += uBounceCol * smoothstep(0.62, 0.66, b) * (0.7 + 0.3 * smoothstep(0.66, 0.98, b));
    c += uBounceCol * 0.08 * smoothstep(0.0, 0.6, b);
    // and a thin strip light from the other side to cut the form
    c += uBounceCol * 0.35 * smoothstep(0.9, 0.94, dot(R, normalize(vec3(0.75, 0.6, 0.25))));
    return c;
  }
`;

export function metalMaterial(o: { axis?: THREE.Vector3; freq?: number; lines?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...lamp, uAxis: { value: (o.axis ?? new THREE.Vector3(0, 0, 1)).clone() }, uFreq: { value: o.freq ?? 30 }, uLines: { value: o.lines === false ? 0 : 1 } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uAxis; uniform float uFreq, uLines;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv;
      ${NOISE}
      ${LAMP_GLSL}
      ${ENV_GLSL}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vW);
        vec3 L; vec3 E = lampAt(vW, L);
        float dif = max(dot(n, L), 0.0);
        float lit = clamp(dif * length(E) / 2.5, 0.0, 1.0);
        // machined grooves along the part, thicker where lit (engraving)
        float f = dot(vO, uAxis) * uFreq + 0.6 * vnoise(vO * 9.0);
        float line = mix(1.0, engraveL(f, lit, 0.06, 0.55), uLines);
        vec3 R = reflect(-V, n);
        float fres = 0.55 + 0.45 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 steel = vec3(0.62, 0.6, 0.58);
        vec3 col = envRefl(R, vW) * steel * fres * (0.55 + 0.45 * line);
        // bone engraving lines lit by the lamp
        col += vec3(0.93, 0.89, 0.82) * E * dif * line * 0.07;
        col += uAmb * 0.5;
        col += uRimCol * pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.6 * line;
        col += glowAt(vW, n) * steel * 0.6;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}

function slugMaterial(atlas: GlyphAtlas) {
  return new THREE.ShaderMaterial({
    defines: { SLUG: 1 },
    uniforms: { ...lamp, uAtlas: { value: atlas.tex } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv; varying vec2 vChar;
      ${NOISE}
      ${LAMP_GLSL}
      ${ENV_GLSL}
      ${atlas.glsl}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vW);
        vec3 L; vec3 E = lampAt(vW, L);
        float ink = 0.0;
        // the striking face (+z local): two mirrored glyphs, raised
        if (vO.z > ${(SLUG_D / 2 - 0.001).toFixed(4)}) {
          float em = ${(CHAR_W / 0.62).toFixed(4)} / A_ADV;
          // upper half: capital, lower half: lower case (mirrored in x)
          float half_ = vO.y > 0.0 ? 1.0 : 0.0;
          float code = half_ > 0.5 ? vChar.y : vChar.x;
          vec2 p = vec2(-vO.x, vO.y - (half_ > 0.5 ? 0.04 : -0.27)) / em;
          p.x += A_ADV * 0.5;
          float sd = glyphSD(code, p) * em;
          float e = 0.004;
          float sx = glyphSD(code, p + vec2(e/em, 0.0)) * em - sd;
          float sy = glyphSD(code, p + vec2(0.0, e/em)) * em - sd;
          float raised = smoothstep(-0.006, 0.006, sd);
          // bevel normal from the SDF gradient near the edge
          float edge = 1.0 - smoothstep(0.0, 0.018, abs(sd));
          vec3 tX = normalize(cross(vec3(0.0, 1.0, 0.0), n));
          vec3 tY = cross(n, tX);
          n = normalize(n + (tX * (-sx) + tY * sy) / e * edge * 0.9);
          ink = (1.0 - raised) * 0.85;
        }
        float dif = max(dot(n, L), 0.0);
        vec3 R = reflect(-V, n);
        float fres = 0.6 + 0.4 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 chrome = vec3(0.7, 0.68, 0.65);
        vec3 col = envRefl(R, vW) * chrome * fres * (1.0 - ink);
        col += E * dif * vec3(0.9, 0.86, 0.8) * 0.06 * (1.0 - ink);
        col += uRimCol * pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.5;
        col += glowAt(vW, n) * chrome;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}

function rubberMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...lamp },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv;
      ${NOISE}
      ${LAMP_GLSL}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vW);
        vec3 L; vec3 E = lampAt(vW, L);
        float dif = max(dot(n, L), 0.0);
        vec3 H = normalize(L + V);
        float grain = mix(0.5, vnoise(vW * vec3(4.0, 40.0, 40.0)), 1.0 - smoothstep(0.008, 0.03, length(fwidth(vW))));
        float spec = pow(max(dot(n, H), 0.0), 18.0) * 0.12 * (0.7 + 0.3 * grain);
        vec3 col = vec3(0.016, 0.015, 0.016) * E * dif + E * spec;
        // fine circumferential engraving that only shows in the highlight
        float f = vW.x * 22.0;
        float line = engraveL(f, clamp(spec * 6.0, 0.0, 1.0), 0.0, 0.35);
        col += E * line * spec * 0.8;
        col += uRimCol * pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.35;
        col += uAmb * 0.3 + glowAt(vW, n) * 0.03;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}

function scaleMaterial(atlas: GlyphAtlas) {
  return new THREE.ShaderMaterial({
    uniforms: { ...lamp, uAtlas: { value: atlas.tex }, uCarriage: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas; uniform float uCarriage;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv;
      ${NOISE}
      ${LAMP_GLSL}
      ${ENV_GLSL}
      ${atlas.glsl}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vW);
        vec3 L; vec3 E = lampAt(vW, L);
        float dif = max(dot(n, L), 0.0);
        // local coords: x along the line (0 = print point), y from the top edge down
        float x = vUv.x; float y = vUv.y;
        float cw = ${CHAR_W.toFixed(4)};
        float k = x / cw;
        float minor = 1.0 - smoothstep(0.012, 0.02, abs(fract(k + 0.5) - 0.5) * cw);
        float major = 1.0 - smoothstep(0.012, 0.02, abs(fract(k / 5.0 + 0.5) - 0.5) * cw * 5.0);
        float tick = minor * step(y, 0.06) + major * step(y, 0.11);
        // numbers every 10 columns
        float col10 = floor(k / 10.0 + 0.5);
        float em = 0.1;
        vec2 lp = vec2((x - col10 * 10.0 * cw) / em + A_ADV * 0.5, (0.27 - y) / em);
        float num = 0.0;
        if (abs(lp.x - A_ADV * 0.5) < A_ADV * 0.5 && y > 0.14 && y < 0.3) {
          float d = mod(abs(col10) + 3.0, 10.0);
          float sdn = glyphSDG(16.0 + d, lp, dFdx(lp), dFdy(lp));
          float aan = fwidth(sdn) * 0.8 + 0.004;
          num = smoothstep(-aan, aan, sdn);
        }
        // the print-point indicator: a V notch at x = 0
        float notch = 1.0 - smoothstep(0.0, 0.01, abs(x) - max(0.0, 0.07 - y) * 0.9);
        notch *= step(y, 0.08);
        float mark = max(max(tick, num), 0.0);
        vec3 R = reflect(-V, n);
        // black enamel plate, bone engraved graduations, a bright chamfer at the top edge
        vec3 col = envRefl(R, vW) * vec3(0.08) + vec3(0.006);
        float lit = clamp(dif * length(E) / 3.0, 0.0, 1.0);
        col += vec3(0.93, 0.89, 0.82) * E * (0.05 + 0.25 * dif) * mark;
        float chamfer = 1.0 - smoothstep(0.0, 0.012, y);
        col += envRefl(R, vW) * 0.6 * chamfer + E * 0.08 * chamfer;
        col = mix(col, vec3(0.0), notch * 0.0);
        col += vec3(0.93, 0.89, 0.82) * E * 0.3 * notch;
        col += uRimCol * pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.3;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}
