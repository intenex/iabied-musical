import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { lamp, LAMP_GLSL } from './intro-look.ts';
import type { GlyphAtlas } from './intro-atlas.ts';

/**
 * THE LATTICE: a field of cards that becomes a trillion slots.
 *
 * Every tile is an instance; all of its state is computed in the vertex
 * shader from a handful of time-driven uniforms, so it is a pure function of
 * time and costs nothing on the CPU:
 *   - face-down (engraved guilloche backs) -> flipped by an expanding wave
 *   - shock rings from the three hero cards (tiles hop)
 *   - layers lifting off the field into stacked sheets
 *   - height and brightness = weight; negatives hang below, tinted cold
 *   - a cascade of light climbing layer to layer
 *   - ReLU: every negative collapses to zero and closes like a shutter
 * The grid wraps around the camera, so it runs to the horizon in every
 * direction; per-cell values are hashed from world cell coordinates.
 */

export const NX = 230;
export const NZ = 190;
export const LAYERS = 8;
export const PITCH_X = 1.0;
export const PITCH_Z = 1.3;
export const TILE_W = 0.84;
export const TILE_D = 1.14;
export const TILE_T = 0.06;

/** banknote-style engraved rosette for card backs (q in tile units) */
export const GUILLOCHE = /* glsl */ `
  // a playing-card back, engraved: fine crosshatch field, a double rule border, a small rosette
  float guilloche(vec2 q, float lit){
    float h1 = engraveL((q.x + q.y) * 70.0, lit, 0.05, 0.3);
    float h2 = engraveL((q.x - q.y) * 70.0, lit, 0.05, 0.3);
    float field = max(h1, h2) * 0.16;
    vec2 a = abs(q);
    float inner = max(a.x / 0.34, a.y / 0.48);
    float rule = 1.0 - smoothstep(0.0, 0.012, abs(inner - 1.0) * 0.34);
    float rule2 = 1.0 - smoothstep(0.0, 0.008, abs(inner - 0.93) * 0.34);
    float rr = length(q / vec2(1.0, 1.25));
    float th = atan(q.y, q.x);
    float ros = engraveL(rr * 60.0 + 0.9 * sin(th * 10.0 + rr * 24.0), lit, 0.05, 0.35) * (1.0 - smoothstep(0.1, 0.13, rr));
    float inField = step(inner, 0.9);
    return max(max(field * inField * (1.0 - step(rr, 0.13)), max(rule, rule2)), ros);
  }
`;

/** the same engraved back on ordinary meshes (the hero cards' bodies) */
export function cardBackMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...lamp },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${LAMP_GLSL}
      ${GUILLOCHE}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 L; vec3 E = lampAt(vW, L);
        float dif = max(dot(n, L), 0.0);
        float lit = clamp(dif * length(E) / 2.2, 0.0, 1.0);
        vec3 bone = vec3(0.86, 0.82, 0.74);
        // back face is local -z (the card stands facing +z)
        float back = step(vO.z, -0.02);
        float line = guilloche(vO.xy - vec2(0.0, 0.0), lit) * back;
        vec3 col = mix(vec3(0.004, 0.004, 0.006), bone * E * (0.25 + 1.1 * dif), line * (0.2 + 0.8 * lit));
        col += bone * E * dif * 0.03 * (1.0 - back);
        col += uRimCol * pow(1.0 - max(dot(n, normalize(cameraPosition - vW)), 0.0), 3.0) * 0.4;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}

export class Lattice {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly u: Record<string, THREE.IUniform>;

  constructor(atlas: GlyphAtlas) {
    const n = NX * NZ * LAYERS;
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute('position', box.getAttribute('position'));
    g.setAttribute('normal', box.getAttribute('normal'));
    g.setAttribute('uv', box.getAttribute('uv'));
    const cell = new Float32Array(n * 3);
    let k = 0;
    for (let l = 0; l < LAYERS; l++)
      for (let j = 0; j < NZ; j++)
        for (let i = 0; i < NX; i++) {
          cell[k * 3] = i - NX / 2;
          cell[k * 3 + 1] = j - NZ / 2;
          cell[k * 3 + 2] = l;
          k++;
        }
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 3));
    g.instanceCount = n;
    this.u = {
      ...lamp,
      uAtlas: { value: atlas.tex },
      uCam: { value: new THREE.Vector2() },
      uLayersOn: { value: 1 },
      // flip wave: centre, radius, width
      uFlip: { value: new THREE.Vector4(0, 0, -10, 6) },
      uShock: { value: [new THREE.Vector4(0, 0, -99, 0), new THREE.Vector4(0, 0, -99, 0), new THREE.Vector4(0, 0, -99, 0)] },
      // layer rise (0..1), gap
      uRise: { value: 0 },
      uGap: { value: 5.5 },
      uHeight: { value: 0 },
      // cascade: time the light reaches each layer; x = strength
      uLayerT: { value: new Array(LAYERS + 1).fill(-99) },
      uCasc: { value: new THREE.Vector4(0, 0, 0, 0) },
      // relu: negative tint, collapse wave front (world z), width
      uRelu: { value: new THREE.Vector4(0, -999, 8, 0) },
      // hide the hero cells (layer 0, row 0, cols -1..1)
      uHide: { value: 0 },
      uTileS: { value: 1 },
      uTimeL: { value: 0 },
      uBlue: { value: 0 },
      uFlicker: { value: 0 },
      uWarm: { value: 1 },
      uGlowTop: { value: 1 },
      uNight: { value: 0 },
      /** far cells (outside the lamp) switch to the night look: the field runs on into blue */
      uFar: { value: 0 },
      uOut: { value: new THREE.Vector4(0, 0, 0, 0) },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute vec3 aCell;
        uniform vec2 uCam;
        uniform float uLayersOn, uRise, uGap, uHeight, uHide, uTimeL, uFlicker, uTileS;
        uniform vec4 uFlip, uCasc, uRelu, uOut;
        uniform vec4 uShock[3];
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec4 vCell; varying vec4 vVal; varying float vFlip;
        float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        vec3 rotX(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, v.y*c - v.z*s, v.y*s + v.z*c); }
        vec3 rotZ(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x*c - v.y*s, v.x*s + v.y*c, v.z); }
        void main(){
          float L = aCell.z;
          // wrap the grid around the camera: world cell indices
          float wi = aCell.x + floor((uCam.x / ${PITCH_X.toFixed(2)} - aCell.x) / ${NX.toFixed(1)} + 0.5) * ${NX.toFixed(1)};
          float wj = aCell.y + floor((uCam.y / ${PITCH_Z.toFixed(2)} - aCell.y) / ${NZ.toFixed(1)} + 0.5) * ${NZ.toFixed(1)};
          vec2 c = vec2(wi * ${PITCH_X.toFixed(2)}, wj * ${PITCH_Z.toFixed(2)});
          float seed = h21(vec2(wi, wj) + L * 17.31);
          float w = h21(vec2(wi, wj) * 1.37 + L * 5.1 + 3.0) * 2.0 - 1.0;
          float act = h21(vec2(wi, wj) * 0.71 + L * 2.3 + 9.0);
          // upper layers exist only once the stack lifts
          float lr = L > 0.5 ? smoothstep(0.0, 1.0, clamp(uRise * 1.6 - (L - 1.0) * 0.07, 0.0, 1.0)) : 1.0;
          float hide = (L < 0.5 && wj == 0.0 && abs(wi) < 1.5 && uHide > 0.5) ? 1.0 : 0.0;
          float vis = (L > 0.5 ? step(0.001, lr) * uLayersOn : 1.0) * (1.0 - hide);
          // flip wave (face-down -> face-up)
          float r = length(c - uFlip.xy) + seed * 2.5;
          float fp = clamp((uFlip.z - r) / uFlip.w, 0.0, 1.0);
          float fl = fp < 1.0 ? fp : 1.0;
          float ang = 3.14159 * (1.0 - pow(max(1.0 - fl, 0.0), 3.0) + sin(fl * 3.14159) * 0.12);
          if (L > 0.5) ang = 3.14159;
          // heights: weight -> column; negatives hang below the sheet
          float neg = step(w, 0.0);
          float relu = neg * smoothstep(uRelu.y, uRelu.y + uRelu.z, c.y + seed * 3.0);
          float hgt = ${TILE_T.toFixed(3)} + abs(w) * uHeight * 0.4 * (1.0 - relu);
          float base = neg > 0.5 ? -(hgt - ${TILE_T.toFixed(3)}) : 0.0;
          vec3 p = position;
          float ts = mix(1.0, uTileS, L > 0.5 ? 1.0 : smoothstep(0.0, 1.0, uRise));
          p.x *= ${TILE_W.toFixed(3)} * ts; p.z *= ${TILE_D.toFixed(3)} * ts;
          p.y = p.y * hgt;
          // flip about the tile's long axis, lifting through an arc
          vec3 q = p - vec3(0.0, hgt * 0.5, 0.0);
          q = rotZ(q, ang);
          float lift = sin(fl * 3.14159) * 0.55;
          p = q + vec3(0.0, hgt * 0.5 + lift, 0.0);
          // relu shutters: the collapsing cells rotate edge-on and sink
          float sh = relu * (1.0 - relu) * 4.0;
          p = rotX(p, sh * 0.9);
          p.y += base;
          // shock rings from the hero cards
          float hop = 0.0;
          for (int s = 0; s < 3; s++) {
            vec4 S = uShock[s];
            float dt = uTimeL - S.z;
            if (dt > 0.0 && dt < 3.0) {
              float d = length(c - S.xy);
              float front = dt * 9.0;
              hop += S.w * exp(-pow((d - front) / 1.2, 2.0)) * exp(-dt * 1.4) * (L < 0.5 ? 1.0 : 0.0);
            }
          }
          p.y += hop * 0.5;
          p = rotX(p, hop * 0.25);
          // flicker: a random re-roll of the number right after the flip
          float roll = floor(uTimeL * 14.0 + seed * 9.0);
          float disp = fl > 0.99 && uFlicker > 0.0 && h21(vec2(roll, seed)) < uFlicker ? h21(vec2(roll * 1.3, wi + wj)) * 2.0 - 1.0 : w;
          float ly = L * uGap * lr;
          vec3 wp = vec3(c.x, ly, c.y) + p;
          vW = wp; vO = position; vN = normalize(rotX(rotZ(normal, ang), sh * 0.9 + hop * 0.25));
          vCell = vec4(wi, wj, L, seed);
          vVal = vec4(disp, act, relu, lift);
          vFlip = fl;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          if (vis < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        uniform float uTimeL, uBlue, uWarm, uGlowTop, uHeight, uNight, uFar;
        uniform vec4 uCasc, uRelu;
        uniform float uLayerT[${LAYERS + 1}];
        varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec4 vCell; varying vec4 vVal; varying float vFlip;
        ${NOISE}
        ${LAMP_GLSL}
        ${atlas.glsl}
        ${GUILLOCHE}
        void main(){
          vec3 n = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 Ll; vec3 E = lampAt(vW, Ll);
          float dif = max(dot(n, Ll), 0.0);
          float lit = clamp(dif * length(E) / 2.2, 0.0, 1.0);
          vec3 bone = vec3(0.86, 0.82, 0.74);
          vec3 cher = vec3(0.24, 0.48, 1.0);
          vec3 cold = vec3(0.35, 0.55, 0.95);
          float w = vVal.x;
          float L = vCell.z;
          // which face: object +y = engraved back, -y = number face
          float isTop = step(0.499, vO.y);
          float isBot = step(vO.y, 0.001);
          vec2 fuv = vO.xz; // -0.5..0.5
          vec3 col;
          float act = 0.0;
          // cascade glow: light reaches layer L at uCasc.x + L*uCasc.y
          float ta = uLayerT[int(L + 0.5)];
          float dtc = uTimeL - ta;
          float near = exp(-length(vW.xz) * 0.035);
          float on = step(0.0, dtc) * (0.25 + 0.75 * vVal.y) * uCasc.x * near * step(0.35, vVal.y);
          float pulse = on * (exp(-max(dtc, 0.0) * 3.0) * 2.5 + 0.35);
          // distance to the tile outline on the current face (for bevel lines)
          vec2 fq = fuv * vec2(${TILE_W.toFixed(2)}, ${TILE_D.toFixed(2)});
          float edgeD = min(0.5 * ${TILE_W.toFixed(2)} - abs(fq.x), 0.5 * ${TILE_D.toFixed(2)} - abs(fq.y));
          float aw = abs(w);
          float isNeg = w < 0.0 ? 1.0 : 0.0;
          float coldT = isNeg * uRelu.x * (1.0 - vVal.z);
          float farK = smoothstep(9.0, 26.0, length(vW.xz - uLampPos.xz)) * uFar;
          float night_ = max(uNight, farK);
          if (isTop > 0.5) {
            // the back: black card, bone guilloche engraved
            float line = guilloche(fq, lit);
            float border = 1.0 - smoothstep(0.004, 0.009, abs(edgeD - 0.04));
            float dim = 1.0 - smoothstep(0.004, 0.02, fwidth(fq.x));
            vec3 day = vec3(0.004, 0.004, 0.006) + bone * E * (0.08 + 0.55 * dif) * (line * mix(0.35, 1.0, dim) + border * 0.5);
            vec3 night = vec3(0.003, 0.004, 0.007) + uRimCol * line * 0.4 + cher * pulse * line * 0.8;
            col = mix(day, night, night_);
          } else if (isBot > 0.5) {
            // the face: a number (sign . d d)
            float d1 = floor(aw * 10.0);
            float d2 = floor(fract(aw * 10.0) * 10.0);
            float cw = 0.2;
            vec2 q = vec2(-fq.x, -fq.y);
            float ci = floor((q.x + 0.4) / cw);
            float code = -1.0;
            if (ci == 0.0) code = w < 0.0 ? 13.0 : -1.0;
            else if (ci == 1.0) code = 14.0;
            else if (ci == 2.0) code = 16.0 + d1;
            else if (ci == 3.0) code = 16.0 + d2;
            float ink = 0.0;
            if (code >= 0.0 && abs(q.y) < 0.2 && ci >= 0.0 && ci < 4.0) {
              float em = cw / A_ADV;
              vec2 lp = vec2((q.x + 0.4 - ci * cw) / em, (q.y + 0.12) / em);
              float sd = glyphSD(code, lp);
              float aa = fwidth(sd) * 0.8 + 0.002;
              ink = smoothstep(-aa, aa, sd);
            }
            // day: bone paper, ink numbers (turning blue as the model wakes)
            vec3 paper = bone * (0.93 + 0.07 * vnoise(vec3(fq * 40.0, vCell.w * 9.0)));
            vec3 base = paper * E * (0.1 + 0.9 * dif) + paper * uAmb * 2.0;
            vec3 inkCol = mix(vec3(0.018), cher * (0.8 + 2.5 * pulse), clamp(uBlue * 0.6 + pulse, 0.0, 1.0));
            vec3 day = mix(base, inkCol, ink);
            // night: obsidian slab, the number glowing by its weight; negatives cold
            vec3 hue = mix(mix(bone, cher, uBlue), vec3(0.3, 0.75, 1.0), coldT);
            float glow = (0.25 + 1.8 * aw * aw) * uGlowTop;
            // a glass pane lit from within by its weight; the number burns brighter
            float pane = (0.004 + 0.08 * aw * aw + 1.4 * pow(aw, 6.0)) * uGlowTop + coldT * (0.03 + 0.12 * aw);
            float cc = length(fq / vec2(${TILE_W.toFixed(2)}, ${TILE_D.toFixed(2)}));
            vec3 night = vec3(0.004, 0.005, 0.008) + hue * pane * (1.0 - 0.5 * cc) + hue * ink * glow + cher * ink * pulse * 3.0 + cher * pane * pulse * 2.0;
            float bev = 1.0 - smoothstep(0.0, 0.018, edgeD);
            night += hue * bev * 0.12 * (0.3 + aw) + cher * bev * pulse * 0.8;
            col = mix(day, night, night_);
            col += cher * pulse * 0.12 * (1.0 - ink) * (1.0 - night_);
            col += vec3(0.3, 0.75, 1.0) * vVal.z * (1.0 - vVal.z) * 4.0 * 0.5 * uNight;
            col = mix(col, vec3(0.002), smoothstep(0.5, 1.0, vVal.z));
          } else {
            // sides: engraved walls; a bright lip at the top edge
            float hgt = max(0.06, aw * uHeight * 0.4);
            vec3 hue = mix(mix(bone, cher, uBlue), vec3(0.3, 0.75, 1.0), coldT);
            float f = vO.y * 16.0 * max(1.0, uHeight * 1.5);
            float line = engraveL(f, lit, 0.0, 0.35);
            vec3 day = bone * 0.4 * E * (0.06 + 0.5 * dif) + bone * E * dif * line * 0.15;
            float lip = smoothstep(0.9, 1.0, vO.y);
            vec3 night = vec3(0.003, 0.004, 0.006) + hue * (line * 0.05 + lip * 0.3) * (0.2 + aw) * uGlowTop + cher * pulse * (0.15 + lip * 0.6);
            col = mix(day, night, night_);
            col = mix(col, vec3(0.002), vVal.z);
          }
          float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
          col += uRimCol * rim * mix(0.5, 0.12, uNight);
          col += glowAt(vW, n) * bone * 0.6;
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    // a plain Mesh draws the instanced geometry with instanceCount
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }

  /** world-space top centre of a cell (for HUD tracking) */
  cellPos(i: number, j: number, L: number, out = new THREE.Vector3()) {
    const gap = this.u.uGap.value as number;
    const rise = this.u.uRise.value as number;
    const lr = L > 0 ? Math.min(1, Math.max(0, rise * 1.6 - (L - 1) * 0.07)) : 1;
    const s = lr * lr * (3 - 2 * lr);
    return out.set(i * PITCH_X, L * gap * s + TILE_T, j * PITCH_Z);
  }
}
