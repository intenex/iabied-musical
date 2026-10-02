import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';

/**
 * INTRO helper (builder A): the flint strikes that light the fire. Each strike
 * throws a burst of hot sparks from just above the brazier's rim; they arc,
 * fall into the cold coals and die. GPU points posed from time alone (pure),
 * defocusing themselves like the shore's own sparks (cin.lensUniforms).
 */
export class FlintSparks {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(cin: Cinema, strikes: number[], o: { per?: number; origin?: THREE.Vector3 } = {}) {
    const per = o.per ?? 26;
    const n = strikes.length * per;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const seed = new Float32Array(n);
    const t0 = new Float32Array(n);
    strikes.forEach((s, k) => {
      for (let i = 0; i < per; i++) {
        seed[k * per + i] = k * 31.7 + i * 1.37 + 0.5;
        t0[k * per + i] = s;
      }
    });
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('t0', new THREE.BufferAttribute(t0, 1));
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...cin.lensUniforms, uTime: { value: 0 }, uOrigin: { value: o.origin ?? new THREE.Vector3(0.05, 0.86, 0.05) } },
        vertexShader: /* glsl */ `
          attribute float seed; attribute float t0;
          uniform float uTime, uFocus, uCoC, uPxH; uniform vec3 uOrigin;
          uniform mat4 uBaseView, uBaseProj;
          varying float vA; varying float vSoft; varying float vHeat;
          float h(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
          void main(){
            float age = uTime - t0;
            float life = 0.35 + 0.5 * h(seed * 2.3);
            float u = age / life;
            float a = h(seed) * 6.2832;
            float sp = 0.6 + 1.6 * h(seed * 4.1);
            vec3 v = vec3(cos(a) * sp, 0.6 + 1.4 * h(seed * 7.7), sin(a) * sp);
            vec3 p = uOrigin + v * age + vec3(0.0, -4.9 * age * age, 0.0);
            p.y = max(p.y, 0.6);
            vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
            gl_Position = uBaseProj * mv;
            float z = max(0.1, -mv.z);
            float core = (1.2 + 1.0 * h(seed * 9.1)) * uPxH * 0.0011 / z;
            float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
            float size = max(core, coc);
            gl_PointSize = clamp(size, 1.0, 160.0);
            vA = (age < 0.0 || u > 1.0) ? 0.0 : (1.0 - u) * clamp((core * core) / (size * size), 0.02, 1.0);
            vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
            vHeat = 1.0 - u;
          }`,
        fragmentShader: /* glsl */ `
          varying float vA; varying float vSoft; varying float vHeat;
          void main(){
            vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
            float fall = mix(1.0 - r * r, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
            vec3 col = mix(vec3(1.0, 0.4, 0.08), vec3(1.0, 0.92, 0.7), vHeat);
            gl_FragColor = vec4(col * vA * fall * 9.0, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.points.frustumCulled = false;
  }
  update(t: number) {
    this.points.material.uniforms.uTime.value = t;
  }
}
