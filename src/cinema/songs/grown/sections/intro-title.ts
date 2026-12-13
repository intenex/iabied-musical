import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import type { GlyphAtlas } from './intro-atlas.ts';
import { extrudeText, type LendFace, type TTF } from './intro-ttf.ts';
import { typeMaterial } from './intro-type.ts';

/**
 * GROWN, NOT CRAFTED: real extruded letters that assemble out of a swarm of
 * corpus glyphs. Thousands of small letters flare blue, lift off the page,
 * tumble up along curved paths and land on sample points inside the title's
 * outlines; the solid type dissolves in behind them in the same order.
 */

export interface TitleLine {
  text: string;
  size: number;
  y: number;
  spacing?: number;
  /** Japanese or Chinese (intro.ts `titleLayout`): the face that draws the characters the Latin font hasn't got, see intro-ttf.ts */
  lend?: LendFace;
  lendCap?: number;
  lendSpacing?: number;
  lendTrail?: number;
}

export class Title {
  readonly group = new THREE.Group();
  readonly letters: THREE.Mesh[] = [];
  readonly mat: THREE.ShaderMaterial;
  readonly swarm: THREE.Mesh;
  readonly swarmMat: THREE.ShaderMaterial;
  width = 0;
  height = 0;

  constructor(font: TTF, atlas: GlyphAtlas, lines: TitleLine[], n = 7000) {
    this.mat = typeMaterial({ hatch: 1.6 });
    const samples: { p: THREE.Vector3; w: number }[] = [];
    let minX = 1e9;
    let maxX = -1e9;
    for (const ln of lines) {
      const r = extrudeText(font, ln.text, { size: ln.size, depth: ln.size * 0.22, bevel: ln.size * 0.012, bevelSegments: 2, curveSegments: 6, letterSpacing: ln.spacing ?? 0, lend: ln.lend, lendCap: ln.lendCap, lendSpacing: ln.lendSpacing, lendTrail: ln.lendTrail });
      const x0 = -r.width / 2;
      minX = Math.min(minX, x0);
      maxX = Math.max(maxX, x0 + r.width);
      for (const g of r.glyphs) {
        const m = new THREE.Mesh(g.geo, this.mat);
        m.position.set(x0 + g.x, ln.y, 0);
        this.group.add(m);
        this.letters.push(m);
        // sample points on the front face (triangles facing +z)
        const pos = g.geo.getAttribute('position') as THREE.BufferAttribute;
        const nor = g.geo.getAttribute('normal') as THREE.BufferAttribute;
        const idx = g.geo.getIndex();
        const tri = (k: number) => (idx ? idx.getX(k) : k);
        const count = idx ? idx.count : pos.count;
        const a = new THREE.Vector3();
        const b = new THREE.Vector3();
        const c = new THREE.Vector3();
        for (let k = 0; k < count; k += 3) {
          if (nor.getZ(tri(k)) < 0.95) continue;
          a.fromBufferAttribute(pos, tri(k));
          b.fromBufferAttribute(pos, tri(k + 1));
          c.fromBufferAttribute(pos, tri(k + 2));
          const area = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).length() / 2;
          if (area <= 0) continue;
          const off = new THREE.Vector3(x0 + g.x, ln.y, 0);
          samples.push({ p: a.clone().add(b).add(c).divideScalar(3).add(off), w: area });
          // stash the triangle for area sampling
          (samples[samples.length - 1] as any).tri = [a.clone().add(off), b.clone().add(off), c.clone().add(off)];
        }
      }
    }
    this.width = maxX - minX;
    // area-weighted random points in the front-face triangles
    const cdf: number[] = [];
    let acc = 0;
    for (const s of samples) {
      acc += s.w;
      cdf.push(acc);
    }
    const hash = (x: number) => {
      const v = Math.sin(x * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const target = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    const code = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = hash(i * 1.13 + 0.7) * acc;
      let lo = 0;
      let hi = cdf.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cdf[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      const [A, B, C] = (samples[lo] as any).tri as THREE.Vector3[];
      let u = hash(i * 2.7 + 1.1);
      let v = hash(i * 3.9 + 2.3);
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const p = A.clone().addScaledVector(B.clone().sub(A), u).addScaledVector(C.clone().sub(A), v);
      target[i * 3] = p.x;
      target[i * 3 + 1] = p.y;
      target[i * 3 + 2] = p.z + 0.2;
      const xn = (p.x - minX) / Math.max(1e-3, maxX - minX);
      seed[i * 4] = xn * 0.55 + hash(i * 5.1) * 0.45; // delay order: left to right, loose
      seed[i * 4 + 1] = hash(i * 6.3);
      seed[i * 4 + 2] = hash(i * 7.7);
      seed[i * 4 + 3] = hash(i * 8.9);
      code[i] = 33 + Math.floor(hash(i * 9.3) * 58); // letters, digits, punctuation
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    g.setAttribute('aTarget', new THREE.InstancedBufferAttribute(target, 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    g.setAttribute('aCode', new THREE.InstancedBufferAttribute(code, 1));
    g.instanceCount = n;
    this.swarmMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uAtlas: { value: atlas.tex },
        uT: { value: -1 },
        uDur: { value: 1.1 },
        uSpread: { value: 1.0 },
        /** title-local -> world */
        uTitleM: { value: new THREE.Matrix4() },
        /** where the swarm comes from: the page plane y and the footprint */
        uGround: { value: new THREE.Vector4(0, 0, 0, 0) },
        uGlyph: { value: 1.2 },
        uGain: { value: 1 },
        uFuse: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aTarget; attribute vec4 aSeed; attribute float aCode;
        uniform float uT, uDur, uSpread, uGlyph;
        uniform mat4 uTitleM; uniform vec4 uGround;
        varying vec2 vUv; varying float vCode; varying float vU; varying float vFlare;
        vec3 rotA(vec3 v, vec3 k, float a){ return v*cos(a) + cross(k, v)*sin(a) + k*dot(k, v)*(1.0 - cos(a)); }
        void main(){
          float delay = aSeed.x * uSpread;
          float u = clamp((uT - delay) / uDur, 0.0, 1.0);
          vU = u; vCode = aCode; vUv = uv;
          vFlare = exp(-max(0.0, uT - delay) * 5.0) * step(delay, uT);
          vec3 T = (uTitleM * vec4(aTarget, 1.0)).xyz;
          vec3 tn = normalize(mat3(uTitleM) * vec3(0.0, 0.0, 1.0));
          vec3 tr = normalize(mat3(uTitleM) * vec3(1.0, 0.0, 0.0));
          vec3 tu = normalize(mat3(uTitleM) * vec3(0.0, 1.0, 0.0));
          // start: on the page below and around the target
          vec3 S = vec3(T.x + (aSeed.y - 0.5) * uGround.z, uGround.y + 0.03, uGround.x + (aSeed.z - 0.5) * uGround.w);
          S.z += (T.y - uGround.y) * 0.15;
          float e = u * u * (3.0 - 2.0 * u);
          e = mix(e, 1.0 - pow(max(1.0 - u, 0.0), 3.0), 0.5);
          vec3 c1 = S + vec3(0.0, 8.0 + 22.0 * aSeed.w, 0.0);
          vec3 c2 = T + tn * (10.0 + 30.0 * aSeed.y) - tu * 12.0;
          float ie = 1.0 - e;
          vec3 p = ie*ie*ie*S + 3.0*ie*ie*e*c1 + 3.0*ie*e*e*c2 + e*e*e*T;
          // swirl around the path
          float sw = sin(3.14159 * e) * (2.0 + 6.0 * aSeed.z);
          float ph = aSeed.w * 6.283 + e * 7.0;
          p += (tr * cos(ph) + tn * sin(ph)) * sw;
          // orientation: lying on the page -> facing out of the title, with a tumble
          vec3 R = normalize(mix(vec3(1.0, 0.0, 0.0), tr, e));
          vec3 U = normalize(mix(vec3(0.0, 0.0, -1.0), tu, e));
          vec3 ax = normalize(vec3(aSeed.y - 0.5, aSeed.z - 0.5, aSeed.w - 0.5) + 0.01);
          float spin = sin(3.14159 * u) * (4.0 + 8.0 * aSeed.y);
          R = rotA(R, ax, spin); U = rotA(U, ax, spin);
          float s = uGlyph * mix(1.0, 0.55, e) * step(0.0001, u + vFlare);
          vec3 w = p + (position.x * R + position.y * U) * s;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform float uGain, uFuse;
        varying vec2 vUv; varying float vCode; varying float vU; varying float vFlare;
        ${NOISE}
        ${atlas.glsl}
        void main(){
          vec2 p = vec2(vUv.x * A_ADV, (vUv.y - 0.22) * 1.0);
          float sd = glyphSD(vCode, p);
          float aa = fwidth(sd) * 0.8 + 0.004;
          float c = smoothstep(-aa, aa, sd);
          float halo = smoothstep(0.12, -0.02, -sd) * 0.25;
          vec3 cher = vec3(0.24, 0.48, 1.0);
          vec3 bone = vec3(0.93, 0.89, 0.82);
          vec3 col = mix(cher, mix(cher, bone, 0.6), smoothstep(0.7, 1.0, vU));
          float fade = 1.0 - smoothstep(0.9, 1.0, vU) * uFuse;
          float k = (c + halo) * (1.2 + 3.5 * vFlare) * fade * uGain;
          gl_FragColor = vec4(col * k, 1.0);
        }`,
    });
    this.swarm = new THREE.Mesh(g, this.swarmMat);
    this.swarm.frustumCulled = false;
  }
}
