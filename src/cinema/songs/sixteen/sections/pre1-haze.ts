import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { HALL } from '../../../heroes/sh-hall.ts';
import { SH } from '../palette.ts';

/**
 * THE LIGHT IN THE HAZE over the racks (builder B, pre1). The GPUs' LEDs sit on the rack faces, so from high up
 * they hide behind the racks; what a long exposure sees from there is their light scattered in the aisle haze
 * above them. Three stacked additive sheets over the whole hall, a pure function of their uniforms:
 *   gold    0..1  the task cluster's gold-white glow (a soft disc round HALL.slots.task)
 *   dim     0..1  the spare field's blue glow level (1 = all thinking, ~0.1 = waiting)
 *   wakeR   m     the wake: everything inside this radius from the cluster is fully lit, and its front flares
 *   gain          overall
 */
export class HazeGlow {
  readonly group = new THREE.Group();
  private u = {
    uTask: { value: HALL.slots.task.clone() },
    uR: { value: 11 },
    uGold: { value: 0 },
    uDim: { value: 1 },
    uWakeR: { value: 0 },
    uGain: { value: 1 },
    uGoldC: { value: new THREE.Color(SH.gold).multiplyScalar(1.0) },
    uBlueC: { value: new THREE.Color(SH.cherenkov) },
    uLayer: { value: 0 },
  };

  constructor() {
    const E = HALL.extent;
    const W = E.x1 - E.x0;
    const D = E.z1 - E.z0;
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...this.u, uLayer: { value: i } },
        vertexShader: /* glsl */ `
          varying vec3 vW;
          void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTask; uniform float uR, uGold, uDim, uWakeR, uGain, uLayer; uniform vec3 uGoldC, uBlueC;
          varying vec3 vW;
          ${NOISE}
          void main(){
            vec2 p = vW.xz;
            float d = distance(p, uTask.xz);
            // haze: streaks along the aisles (stretched in z), drifting a little per layer
            float n = fbm3(vec3(p.x * 0.35, p.y * 0.06, uLayer * 3.1)) * 0.7 + fbm3(vec3(p * 0.9, uLayer + 7.0)) * 0.3;
            float haze = 0.45 + 0.9 * n;
            // the walls and the far end fade out
            float edge = smoothstep(${E.x0.toFixed(1)}, ${(E.x0 + 6).toFixed(1)}, p.x) * smoothstep(${E.x1.toFixed(1)}, ${(E.x1 - 6).toFixed(1)}, p.x)
                       * smoothstep(${E.z0.toFixed(1)}, ${(E.z0 + 8).toFixed(1)}, p.y) * smoothstep(${E.z1.toFixed(1)}, ${(E.z1 - 4).toFixed(1)}, p.y);
            float gold = exp(-pow(d / uR, 2.0) * 1.6) * uGold;
            float lit = 1.0 - smoothstep(uWakeR - 5.0, uWakeR, d);
            float front = exp(-pow((d - uWakeR + 2.0) / 3.5, 2.0)) * step(0.5, uWakeR);
            float blue = mix(uDim, 1.0, lit) * 0.35 + front * 1.4;
            vec3 c = (uGoldC * gold * 1.6 + uBlueC * blue) * haze * edge * uGain * (1.0 - uLayer * 0.28);
            gl_FragColor = vec4(c * 0.22, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((E.x0 + E.x1) / 2, 2.7 + i * 0.75, (E.z0 + E.z1) / 2);
      m.renderOrder = 5;
      this.group.add(m);
    }
  }

  update(o: { gold: number; dim: number; wakeR: number; gain?: number }) {
    this.u.uGold.value = o.gold;
    this.u.uDim.value = o.dim;
    this.u.uWakeR.value = o.wakeR;
    this.u.uGain.value = o.gain ?? 1;
  }
}
