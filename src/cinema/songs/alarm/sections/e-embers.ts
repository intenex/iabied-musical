import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';

/**
 * EMBERS IN THE HOUSE (builder E; the final's wide frames). Sparks loosed from the burning stage drift up and out
 * over the stalls on the fire's draught, glowing and dying; some pass close to the lens and bloom into soft bokeh
 * discs (they defocus themselves with cin.lensUniforms, as No. 08's sparks do). Pure function of time.
 *
 *   const e = new HouseEmbers(cin, { n, box: [min, max] })   group.add(e.points)
 *   e.update(t, level)                                        level 0..1 (how many are alive)
 */
export class HouseEmbers {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(cin: Cinema, o: { n?: number; min: THREE.Vector3Like; max: THREE.Vector3Like; size?: number }) {
    const n = o.n ?? 900;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) seed[i] = i * 1.618 + 0.37;
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: {
          ...cin.lensUniforms,
          uTime: { value: 0 },
          uLevel: { value: 1 },
          uMin: { value: new THREE.Vector3(o.min.x, o.min.y, o.min.z) },
          uMax: { value: new THREE.Vector3(o.max.x, o.max.y, o.max.z) },
          uSize: { value: o.size ?? 1 },
        },
        vertexShader: /* glsl */ `
          attribute float seed;
          uniform float uTime, uLevel, uSize, uFocus, uCoC, uPxH; uniform vec3 uMin, uMax;
          uniform mat4 uBaseView, uBaseProj;
          varying float vA; varying float vSoft; varying float vHeat;
          float h(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
          void main(){
            float life = 3.0 + 4.0 * h(seed * 2.3);
            float ph = h(seed * 5.1) * life;
            float cyc = floor((uTime + ph) / life);
            float age = mod(uTime + ph, life);
            float u = age / life;
            float s2 = seed + cyc * 17.13;
            vec3 ext = uMax - uMin;
            // born low near the stage end of the box, carried up and toward the house on the draught
            vec3 p0 = uMin + ext * vec3(h(s2), 0.05 + 0.25 * h(s2 * 1.7), 0.05 + 0.5 * h(s2 * 3.3) * h(s2 * 3.3));
            vec3 v = vec3((h(s2 * 4.1) - 0.5) * 0.6, 0.9 + 1.2 * h(s2 * 7.7), 0.6 + 1.6 * h(s2 * 9.3));
            vec3 p = p0 + v * age;
            p.x += sin(uTime * 1.3 + seed) * 0.35 * u + sin(age * 3.7 + seed * 2.0) * 0.12;
            p.y += sin(age * 2.9 + seed * 3.0) * 0.1;
            vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
            gl_Position = uBaseProj * mv;
            float z = max(0.1, -mv.z);
            float core = (1.4 + 1.6 * h(seed * 9.1)) * uSize * uPxH * 0.0011 / z;
            float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
            float size = max(core, coc);
            gl_PointSize = clamp(size, 1.0, 220.0);
            float alive = step(h(seed * 13.7), uLevel);
            float fade = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.6, 1.0, u));
            vA = alive * fade * clamp((core * core) / (size * size), 0.015, 1.0) * (0.7 + 0.3 * sin(uTime * 23.0 + seed * 11.0));
            vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
            vHeat = 1.0 - u;
          }`,
        fragmentShader: /* glsl */ `
          varying float vA; varying float vSoft; varying float vHeat;
          void main(){
            vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
            float fall = mix(1.0 - r * r, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
            vec3 col = mix(vec3(1.0, 0.32, 0.06), vec3(1.0, 0.8, 0.45), vHeat * vHeat);
            gl_FragColor = vec4(col * vA * fall * 7.0, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }
  update(t: number, level = 1) {
    this.points.material.uniforms.uTime.value = t;
    this.points.material.uniforms.uLevel.value = level;
  }
}
