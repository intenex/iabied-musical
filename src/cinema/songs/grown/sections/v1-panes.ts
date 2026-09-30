import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { lamp, LAMP_GLSL } from './intro-look.ts';
import type { GlyphAtlas } from './intro-atlas.ts';

/**
 * THE LAYERS: the field folds up into six glass panes standing in a row,
 * like the cards did. Each pane is a grid of weight cells (obsidian slabs
 * pushed out of the glass by their weight, a number etched on the face).
 *
 * Multiply 'em, add 'em up: light enters the far pane (the three input
 * tokens 15 14 03) and steps pane to pane toward the camera, one pane per
 * word. Beams run from specific lit cells to specific cells in the next
 * pane; a target blooms when its beams arrive (the sum). The last pane's
 * lit cells converge on the output cell in front of the stack.
 *
 * ReLU: negative cells tint cold, then a crisp front sweeps each pane and
 * shuts them like blinds, down to zero.
 *
 * World: panes stand on the field (y = 0) with normals along +z; pane L's
 * hinge line is at z = Z0 + L * PG.
 */

export const NPANE = 6;
export const COLS = 10;
export const ROWS = 7;
export const CP = 0.95; // cell pitch
export const PG = 5.5; // pane gap
export const Z0 = 0;
export const HINGE_Y = 0.22;
export const V0 = 0.35; // first row offset from the hinge
export const PANE_W = COLS * CP + 0.5;
export const PANE_H = V0 + ROWS * CP + 0.25;

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export interface CellInfo {
  L: number;
  i: number;
  j: number;
  w: number;
  act: boolean;
}

export interface Hop {
  from: number;
  /** target pane (NPANE = the output cell) */
  to: number;
  t0: number;
  t1: number;
}

export class Panes {
  readonly group = new THREE.Group();
  readonly cells: CellInfo[] = [];
  readonly cellMesh: THREE.Mesh;
  readonly cellMat: THREE.ShaderMaterial;
  readonly glass: THREE.Mesh[] = [];
  readonly glassMat: THREE.ShaderMaterial[] = [];
  readonly beamMesh: THREE.Mesh;
  readonly beamMat: THREE.ShaderMaterial;
  /** index of the brightest target per pane (for the HUD) */
  readonly hero: number[] = [];
  fold: number[] = new Array(NPANE).fill(0);

  constructor(atlas: GlyphAtlas, readonly out: THREE.Vector3) {
    // ---- cells and their weights; ~26% of each pane lights up
    for (let L = 0; L < NPANE; L++) {
      let best = -1;
      let bestW = -1;
      for (let j = 0; j < ROWS; j++)
        for (let i = 0; i < COLS; i++) {
          const s = L * 1000 + j * 37 + i * 7.13;
          let w = h1(s + 0.3) * 2 - 1;
          w = Math.sign(w) * Math.pow(Math.abs(w), 0.8);
          let act = h1(s + 9.7) < 0.26 && w > 0.05;
          // the input pane: our three tokens, centre row
          if (L === 0) act = j === 3 && i >= 4 && i <= 6;
          if (L === 0 && act) w = [0.15, 0.14, 0.03][i - 4] * 6;
          const idx = this.cells.length;
          this.cells.push({ L, i, j, w, act });
          if (act && Math.abs(w) > bestW && Math.abs(i - 4.5) < 3 && j > 1 && j < 6) {
            bestW = Math.abs(w);
            best = idx;
          }
        }
      this.hero.push(best);
    }
    // ---- cell instances
    const n = this.cells.length;
    const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
    const g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute('position', box.getAttribute('position'));
    g.setAttribute('normal', box.getAttribute('normal'));
    const aCell = new Float32Array(n * 4);
    const aW = new Float32Array(n * 2);
    this.cells.forEach((c, k) => {
      aCell.set([c.L, c.i, c.j, h1(k * 3.3)], k * 4);
      aW.set([c.w, c.act ? 1 : 0], k * 2);
    });
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(aCell, 4));
    g.setAttribute('aW', new THREE.InstancedBufferAttribute(aW, 2));
    g.instanceCount = n;
    const shared = {
      uFold: { value: new Array(NPANE).fill(0) },
      uLit: { value: new Array(NPANE).fill(-99) },
      uHeight: { value: 0 },
      uCold: { value: 0 },
      uFront: { value: new Array(NPANE).fill(-99) },
      uDim: { value: 1 },
      uAppear: { value: new Array(NPANE).fill(0) },
    };
    this.cellMat = new THREE.ShaderMaterial({
      uniforms: { ...lamp, ...shared, uAtlas: { value: atlas.tex } },
      vertexShader: /* glsl */ `
        attribute vec4 aCell; attribute vec2 aW;
        uniform float uFold[${NPANE}]; uniform float uFront[${NPANE}]; uniform float uAppear[${NPANE}];
        uniform float uHeight, uTime;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec4 vCell; varying vec3 vVal; varying float vShut;
        vec3 rotX(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, v.y*c - v.z*s, v.y*s + v.z*c); }
        void main(){
          int L = int(aCell.x + 0.5);
          float phi = uFold[L] * 1.5707963;
          vec3 up = vec3(0.0, sin(phi), -cos(phi));
          vec3 nor = vec3(0.0, cos(phi), sin(phi));
          float u = (aCell.y - ${((COLS - 1) / 2).toFixed(1)}) * ${CP.toFixed(3)};
          float v = ${V0.toFixed(3)} + (aCell.z + 0.5) * ${CP.toFixed(3)};
          float w = aW.x;
          // ReLU: negatives shut like blinds as the front passes (crisp: 70 ms)
          float shut = w < 0.0 ? clamp((u - uFront[L]) / -0.35 + 0.0, 0.0, 1.0) : 0.0;
          shut = smoothstep(0.0, 1.0, shut);
          float grow = uHeight * (0.6 + 0.4 * smoothstep(0.0, 1.0, clamp(uHeight * 1.4 - aCell.w * 0.4, 0.0, 1.0)));
          float d = 0.06 + abs(w) * 0.9 * grow * (1.0 - shut);
          float side = 1.0; // every cell faces the camera side, so the sign is legible
          vec3 p = position;
          p *= vec3(0.74, 0.74 * (1.0 - 0.92 * shut), d);
          // blind rotation about the cell's horizontal axis
          p = rotX(p, shut * 1.35);
          p.z += side * (d * 0.5 + 0.035);
          float app = clamp(uAppear[L] * 1.6 - aCell.w * 0.6, 0.0, 1.0);
          p *= app;
          vec3 base = vec3(u, ${HINGE_Y.toFixed(3)}, ${Z0.toFixed(2)} + float(L) * ${PG.toFixed(2)});
          vec3 wp = base + up * v + vec3(p.x, 0.0, 0.0) + up * p.y + nor * p.z;
          vW = wp; vO = position; vN = normalize(vec3(normal.x, 0.0, 0.0) + up * rotX(normal, shut * 1.35).y + nor * rotX(normal, shut * 1.35).z);
          vCell = aCell; vVal = vec3(w, aW.y, u); vShut = shut;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          if (app <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        uniform float uLit[${NPANE}];
        uniform float uCold, uDim;
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec4 vCell; varying vec3 vVal; varying float vShut;
        ${NOISE}
        ${LAMP_GLSL}
        ${atlas.glsl}
        void main(){
          vec3 n = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 Ll; vec3 E = lampAt(vW, Ll);
          float dif = max(dot(n, Ll), 0.0);
          float w = vVal.x; float aw = abs(w); float act = vVal.y;
          int L = int(vCell.x + 0.5);
          vec3 bone = vec3(0.92, 0.9, 0.86);
          vec3 cher = vec3(0.24, 0.48, 1.0);
          vec3 ice = vec3(0.22, 0.62, 1.0);
          // activation: a bloom when the sum arrives, then a steady burn
          float dt = uTime - uLit[L] - vCell.w * 0.03;
          float lit = act * step(0.0, dt) * (exp(-max(dt, 0.0) * 6.0) * 8.0 + 1.1) * uDim;
          // front face (the extruded face, away from the glass) shows the number
          float faceZ = step(0.499, vO.z);
          vec2 q = vec2(vO.x, vO.y) * 0.74;
          float ink = 0.0;
          if (faceZ > 0.5) {
            float d1 = floor(min(aw, 0.99) * 10.0);
            float d2 = floor(fract(min(aw, 0.99) * 10.0) * 10.0);
            float cw = 0.15;
            float ci = floor((q.x + 0.3) / cw);
            float code = -1.0;
            if (ci == 0.0) code = w < 0.0 ? 13.0 : 11.0;
            else if (ci == 1.0) code = 14.0;
            else if (ci == 2.0) code = 16.0 + d1;
            else if (ci == 3.0) code = 16.0 + d2;
            if (L == 0 && act > 0.5) { // the input tokens: 15 14 03
              float id = floor(aw * 100.0 / 6.0 + 0.5);
              float t1 = floor(id / 10.0); float t2 = mod(id, 10.0);
              code = ci == 1.0 ? 16.0 + t1 : ci == 2.0 ? 16.0 + t2 : -1.0;
            }
            if (code >= 0.0 && abs(q.y) < 0.14 && ci >= 0.0 && ci < 4.0) {
              float em = cw / A_ADV;
              vec2 lp = vec2((q.x + 0.3 - ci * cw) / em, (q.y + 0.09) / em);
              float sd = glyphSD(code, lp);
              float aa = fwidth(sd) * 0.8 + 0.002;
              ink = smoothstep(-aa, aa, sd);
            }
          }
          float coldT = (w < 0.0 ? 1.0 : 0.0) * uCold;
          vec3 hue = mix(mix(bone, cher, 0.55), ice, coldT);
          // obsidian body with engraved rings; the face glows by weight
          float f = vO.z * 14.0;
          float line = engraveL(f, clamp(dif, 0.0, 1.0), 0.02, 0.3);
          vec3 col = vec3(0.004, 0.005, 0.008) + bone * E * dif * 0.05 + hue * line * 0.04 * (1.0 - faceZ);
          float resting = (0.05 + 0.32 * aw * aw) * (1.0 - vShut);
          col += faceZ * hue * (resting * (0.35 + 0.65 * ink) + ink * 0.25 * (1.0 - vShut));
          // negatives: an icy glow through the whole slab, the minus sign burning
          col += coldT * ice * (faceZ * (0.07 + 1.1 * ink) + (1.0 - faceZ) * (0.05 + 0.22 * line)) * (1.0 - vShut);
          // lit cells: the sum burns Cherenkov, the number white-hot
          col += faceZ * cher * lit * (0.55 + 0.9 * ink) + (1.0 - faceZ) * cher * lit * 0.15;
          col += faceZ * vec3(1.0) * lit * ink * 0.35;
          // the shutter edge flashes as it closes
          col += ice * vShut * (1.0 - vShut) * 4.0 * 0.9;
          col = mix(col, vec3(0.002), smoothstep(0.7, 1.0, vShut));
          float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
          col += uRimCol * rim * 0.35;
          // once the guess pops, the whole stack recedes behind the b
          col *= 0.3 + 0.7 * uDim;
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    this.cellMesh = new THREE.Mesh(g, this.cellMat);
    this.cellMesh.frustumCulled = false;
    this.group.add(this.cellMesh);

    // ---- the glass panes
    const plate = new THREE.BoxGeometry(PANE_W, PANE_H, 0.05);
    plate.translate(0, PANE_H / 2, 0);
    for (let L = 0; L < NPANE; L++) {
      const m = glassMaterial(L, shared);
      const mesh = new THREE.Mesh(plate, m);
      mesh.renderOrder = 6;
      this.glass.push(mesh);
      this.glassMat.push(m);
      this.group.add(mesh);
    }

    // ---- beams: specific lit cells of pane L -> lit cells of pane L+1 (and the last pane -> the output)
    const A: number[] = [];
    const B: number[] = [];
    const S: number[] = [];
    for (let L = 0; L < NPANE; L++) {
      const src = this.cells.filter((c) => c.L === L && c.act);
      const dst = L < NPANE - 1 ? this.cells.filter((c) => c.L === L + 1 && c.act) : [null];
      dst.forEach((d, di) => {
        const fan = d ? 2 + Math.floor(h1(L * 91 + di) * 3) : src.length;
        for (let f = 0; f < fan && f < src.length; f++) {
          const s = d ? src[Math.floor(h1(L * 53 + di * 7 + f * 3.1) * src.length)] : src[f];
          A.push(L, s.i, s.j);
          if (d) B.push(L + 1, d.i, d.j);
          else B.push(NPANE, 0, 0);
          S.push(h1(A.length * 1.7), h1(A.length * 2.9));
        }
      });
    }
    const quad = new THREE.PlaneGeometry(1, 1, 1, 12);
    quad.translate(0, 0.5, 0);
    const bg = new THREE.InstancedBufferGeometry();
    bg.index = quad.index;
    bg.setAttribute('position', quad.getAttribute('position'));
    bg.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 3));
    bg.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 3));
    bg.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(S), 2));
    bg.instanceCount = A.length / 3;
    this.beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uHop0: { value: new Array(NPANE).fill(-99) },
        uHop1: { value: new Array(NPANE).fill(-99) },
        uFold: shared.uFold,
        uOut: { value: out },
        uTime: { value: 0 },
        uGain: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aA; attribute vec3 aB; attribute vec2 aS;
        uniform float uHop0[${NPANE}]; uniform float uHop1[${NPANE}]; uniform float uFold[${NPANE}];
        uniform vec3 uOut; uniform float uTime;
        varying float vHead; varying float vGlow; varying float vU; varying float vX;
        vec3 cellP(vec3 c, float side){
          if (c.x > ${(NPANE - 0.5).toFixed(1)}) return uOut;
          int L = int(c.x + 0.5);
          float phi = uFold[L] * 1.5707963;
          vec3 up = vec3(0.0, sin(phi), -cos(phi));
          vec3 nor = vec3(0.0, cos(phi), sin(phi));
          float u = (c.y - ${((COLS - 1) / 2).toFixed(1)}) * ${CP.toFixed(3)};
          float v = ${V0.toFixed(3)} + (c.z + 0.5) * ${CP.toFixed(3)};
          return vec3(u, ${HINGE_Y.toFixed(3)}, ${Z0.toFixed(2)} + c.x * ${PG.toFixed(2)}) + up * v + nor * side * 0.12;
        }
        void main(){
          int L = int(aA.x + 0.5);
          vec3 a = cellP(aA, 1.0);
          vec3 b = cellP(aB, -1.0);
          float t0 = uHop0[L] + aS.x * 0.03;
          float t1 = uHop1[L];
          float h = (uTime - t0) / max(0.05, t1 - t0);
          vHead = h;
          vGlow = step(0.0, h) * exp(-max(0.0, uTime - t1) * 2.2);
          float u = position.y;
          vU = u; vX = position.x * 2.0;
          vec3 mid = mix(a, b, 0.5) + vec3(aS.y - 0.5, aS.x - 0.5, 0.0) * 0.6;
          vec3 p = mix(mix(a, mid, u), mix(mid, b, u), u);
          vec3 tng = normalize(mix(mid - a, b - mid, u));
          vec3 toCam = normalize(cameraPosition - p);
          vec3 sd = normalize(cross(tng, toCam));
          float w = 0.03 * (1.0 + 0.02 * length(cameraPosition - p));
          p += sd * position.x * w;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          if (h < 0.0 || vGlow < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uGain;
        varying float vHead; varying float vGlow; varying float vU; varying float vX;
        void main(){
          float lateral = 1.0 - smoothstep(0.15, 1.0, abs(vX));
          float d = vHead - vU;
          float head = d >= 0.0 ? exp(-d * 7.0) : 0.0;
          float trail = step(vU, vHead) * 0.22;
          float k = (head * 3.2 + trail) * vGlow * lateral * uGain;
          gl_FragColor = vec4(vec3(0.3, 0.55, 1.0) * k, 1.0);
        }`,
    });
    this.beamMesh = new THREE.Mesh(bg, this.beamMat);
    this.beamMesh.frustumCulled = false;
    this.beamMesh.renderOrder = 7;
    this.group.add(this.beamMesh);
  }

  /** world position of a cell's face centre (for the HUD and the camera) */
  cellPos(k: number, out = new THREE.Vector3()) {
    const c = this.cells[k];
    const phi = this.fold[c.L] * Math.PI * 0.5;
    const up = new THREE.Vector3(0, Math.sin(phi), -Math.cos(phi));
    const nor = new THREE.Vector3(0, Math.cos(phi), Math.sin(phi));
    const u = (c.i - (COLS - 1) / 2) * CP;
    const v = V0 + (c.j + 0.5) * CP;
    // the extruded face (depth by weight; see the vertex shader)
    return out.set(u, HINGE_Y, Z0 + c.L * PG).addScaledVector(up, v).addScaledVector(nor, 0.035 + 0.06 + Math.abs(c.w) * 0.9);
  }
  paneCentre(L: number, out = new THREE.Vector3()) {
    const phi = this.fold[L] * Math.PI * 0.5;
    return out.set(0, HINGE_Y + Math.sin(phi) * PANE_H * 0.5, Z0 + L * PG - Math.cos(phi) * PANE_H * 0.5);
  }
  paneCorner(L: number, out = new THREE.Vector3()) {
    const phi = this.fold[L] * Math.PI * 0.5;
    return out.set(-PANE_W / 2, HINGE_Y + Math.sin(phi) * PANE_H, Z0 + L * PG - Math.cos(phi) * PANE_H);
  }

  pose(
    t: number,
    p: {
      fold: number[];
      appear: number[];
      height: number;
      lit: number[];
      hop0: number[];
      hop1: number[];
      cold: number;
      front: number[];
      dim: number;
      beamGain: number;
    },
  ) {
    this.fold = p.fold;
    const cu = this.cellMat.uniforms;
    cu.uFold.value = p.fold;
    cu.uAppear.value = p.appear;
    cu.uHeight.value = p.height;
    cu.uLit.value = p.lit;
    cu.uCold.value = p.cold;
    cu.uFront.value = p.front;
    cu.uDim.value = p.dim;
    const bu = this.beamMat.uniforms;
    bu.uHop0.value = p.hop0;
    bu.uHop1.value = p.hop1;
    bu.uTime.value = t;
    bu.uGain.value = p.beamGain;
    for (let L = 0; L < NPANE; L++) {
      const m = this.glass[L];
      const phi = p.fold[L] * Math.PI * 0.5;
      m.position.set(0, HINGE_Y, Z0 + L * PG);
      m.rotation.set(phi - Math.PI / 2, 0, 0);
      m.visible = p.appear[L] > 0.001;
      const gu = this.glassMat[L].uniforms;
      gu.uAppearG.value = p.appear[L];
      gu.uLitG.value = p.lit[L];
      gu.uFrontG.value = p.front[L];
    }
  }
}

function glassMaterial(L: number, shared: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { ...lamp, uCold: shared.uCold, uDim: shared.uDim, uAppearG: { value: 0 }, uLitG: { value: -99 }, uFrontG: { value: -99 }, uL: { value: L } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAppearG, uLitG, uFrontG, uCold, uDim, uL;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${LAMP_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - abs(dot(n, V)), 4.0);
        // plate coords: x across, y up from the hinge
        vec2 q = vec2(vO.x, vO.y);
        float ex = ${(PANE_W / 2).toFixed(3)} - abs(q.x);
        float ey = min(q.y, ${PANE_H.toFixed(3)} - q.y);
        float edge = 1.0 - smoothstep(0.0, 0.05, min(ex, ey));
        // the etched cell grid
        vec2 g = vec2(q.x / ${CP.toFixed(3)} + ${(COLS / 2).toFixed(1)}, (q.y - ${V0.toFixed(3)}) / ${CP.toFixed(3)});
        vec2 fg = abs(fract(g) - 0.5);
        vec2 fw2 = fwidth(g);
        float grid = max(1.0 - smoothstep(0.5 - fw2.x * 1.2, 0.5, fg.x), 1.0 - smoothstep(0.5 - fw2.y * 1.2, 0.5, fg.y));
        float inside = step(0.0, g.x) * step(g.x, ${COLS.toFixed(1)}) * step(0.0, g.y) * step(g.y, ${ROWS.toFixed(1)});
        grid *= inside;
        // corner registration ticks
        vec2 cq = vec2(ex, ey);
        float tick = (1.0 - smoothstep(0.0, 0.02, abs(cq.x - 0.14))) * step(cq.y, 0.5) + (1.0 - smoothstep(0.0, 0.02, abs(cq.y - 0.14))) * step(cq.x, 0.5);
        tick *= step(min(cq.x, cq.y), 0.5);
        vec3 cher = vec3(0.24, 0.48, 1.0);
        vec3 ice = vec3(0.35, 0.85, 1.0);
        float dt = max(0.0, 0.0 + (uLitG > -50.0 ? 1.0 : 0.0));
        float lt = uLitG > -50.0 ? step(uLitG, 0.0) : 0.0;
        vec3 col = vec3(0.012, 0.016, 0.028) * (0.4 + fres * 2.0);
        col += vec3(0.55, 0.62, 0.8) * (edge * 0.45 + grid * 0.08 + tick * 0.35) * uDim;
        col += uRimCol * (fres * 0.6 + edge * 0.6);
        // the ReLU front: a bright hinge line sweeping the glass
        float fr = 1.0 - smoothstep(0.0, 0.05, abs(q.x - uFrontG));
        col += ice * fr * 2.2 * step(0.0, q.y) * uCold;
        float a = clamp(0.05 + fres * 0.5 + edge * 0.8 + grid * 0.18 + tick * 0.6 + fr * uCold, 0.0, 1.0) * uAppearG;
        gl_FragColor = vec4(fogMix(col, vW), a);
      }`,
  });
}
