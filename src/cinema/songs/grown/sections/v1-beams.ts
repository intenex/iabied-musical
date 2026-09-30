import * as THREE from 'three';
import { LAYERS, PITCH_X, PITCH_Z, TILE_T } from './v1-lattice.ts';

/**
 * Multiply 'em, add 'em up: beams of light from cells in one layer to cells
 * in the next, fanning in (each target sums several sources). A comet head
 * travels each beam when its layer fires; an afterglow lingers. The last set
 * converges on the single output cell above the stack.
 */

function h(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class Beams {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;

  constructor(radius = 9, targetsPerLayer = 70, fanIn = 5) {
    const A: number[] = [];
    const B: number[] = [];
    const S: number[] = [];
    let k = 0;
    for (let L = 0; L < LAYERS; L++) {
      // the last hop converges on the output cell (encoded as layer = LAYERS)
      const nT = L === LAYERS - 1 ? 1 : targetsPerLayer;
      for (let t = 0; t < nT; t++) {
        const ang = h(k * 3.1 + L) * Math.PI * 2;
        const r = Math.sqrt(h(k * 5.7 + L * 2)) * radius * (L === LAYERS - 1 ? 0 : 1);
        const ti = Math.round(Math.cos(ang) * r);
        const tj = Math.round((Math.sin(ang) * r) / 1.3);
        const fan = L === LAYERS - 1 ? 60 : fanIn;
        for (let f = 0; f < fan; f++) {
          const sa = h(k * 7.3 + f * 1.1) * Math.PI * 2;
          const sr = (L === LAYERS - 1 ? 1.5 + h(k + f * 3.3) * radius * 0.9 : 1 + h(k * 1.9 + f) * 3.2);
          const si = Math.round(ti + Math.cos(sa) * sr);
          const sj = Math.round(tj + (Math.sin(sa) * sr) / 1.3);
          A.push(si, sj, L);
          B.push(ti, tj, L + 1);
          S.push(h(k * 11.1 + f * 0.37), h(k * 3.7 + f * 9.1));
          k++;
        }
      }
    }
    const n = k;
    const quad = new THREE.PlaneGeometry(1, 1, 1, 8);
    quad.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 3));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 3));
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(S), 2));
    g.instanceCount = n;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uLayerT: { value: new Array(LAYERS + 1).fill(-99) },
        uGap: { value: 2.2 },
        uRise: { value: 1 },
        uTimeL: { value: 0 },
        uOut: { value: new THREE.Vector3(0, 30, 0) },
        uGain: { value: 1 },
        uWidth: { value: 0.035 },
        uColor: { value: new THREE.Vector3(0.24, 0.48, 1.0) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aA; attribute vec3 aB; attribute vec2 aS;
        uniform float uLayerT[${LAYERS + 1}];
        uniform float uGap, uRise, uTimeL, uWidth;
        uniform vec3 uOut;
        varying float vHead; varying float vGlow; varying float vU; varying float vX;
        float lr(float L){ return L > 0.5 ? smoothstep(0.0, 1.0, clamp(uRise * 1.6 - (L - 1.0) * 0.07, 0.0, 1.0)) : 1.0; }
        vec3 cellP(vec3 c){
          if (c.z > ${(LAYERS - 0.5).toFixed(1)}) return uOut;
          return vec3(c.x * ${PITCH_X.toFixed(2)}, c.z * uGap * lr(c.z) + ${TILE_T.toFixed(3)}, c.y * ${PITCH_Z.toFixed(2)});
        }
        void main(){
          vec3 a = cellP(aA);
          vec3 b = cellP(aB);
          float t0 = uLayerT[int(aA.z)] + aS.x * 0.05;
          float t1 = uLayerT[int(aA.z) + 1];
          float dur = max(0.06, t1 - t0);
          float h = (uTimeL - t0) / dur;
          vHead = h;
          vGlow = step(0.0, h) * exp(-max(0.0, uTimeL - t1) * 1.6);
          float u = position.y;
          vU = u; vX = position.x * 2.0;
          // slight arc so bundles read as fibres, not ruled lines
          vec3 mid = mix(a, b, 0.5) + vec3(aS.y - 0.5, 0.0, aS.x - 0.5) * 0.35 * length(b - a) * 0.15;
          vec3 p = mix(mix(a, mid, u), mix(mid, b, u), u);
          vec3 tangent = normalize(mix(mid - a, b - mid, u));
          vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz;
          vec3 toCam = normalize(cameraPosition - wp);
          vec3 side = normalize(cross(tangent, toCam));
          float w = uWidth * (0.6 + 0.8 * aS.y) * (1.0 + 0.004 * length(cameraPosition - wp));
          wp += side * position.x * w;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          if (h < 0.0 || vGlow < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uGain; uniform vec3 uColor;
        varying float vHead; varying float vGlow; varying float vU; varying float vX;
        void main(){
          float lateral = 1.0 - smoothstep(0.2, 1.0, abs(vX));
          // comet: bright head, fading tail behind it; afterglow along the lit part
          float d = vHead - vU;
          float head = (d >= 0.0 ? exp(-d * 9.0) : 0.0) * step(vU, vHead);
          float trail = step(vU, vHead) * 0.18;
          float k = (head * 3.0 + trail) * vGlow * lateral * uGain;
          gl_FragColor = vec4(uColor * k, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
}
