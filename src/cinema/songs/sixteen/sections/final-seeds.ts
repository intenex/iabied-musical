import { Trails, TRAIL } from '../../../heroes/sh-trails.ts';
import { HALL } from '../../../heroes/sh-hall.ts';

/**
 * THE SEEDS, THREADED THROUGH THE WHOLE HALL (final chorus, builder E). By hour
 * twelve every right answer carries Sable's seeds, so amber runs through all
 * the thinking: lights that creep along the LED rails in steps, stopping and
 * starting. In a long exposure a light that stops burns a bright bead and a
 * light that moves draws a faint line (brightness falls with speed), so each
 * one leaves a beaded amber thread: the repeated thought, again and again,
 * down the racks. A GLSL path family (nothing is baked; thousands are cheap).
 *
 *   const s = new SeedThreads(n);  group.add(s.trails.mesh);
 *   s.update(t, { gain, exposure }, cin.pxH)
 */

/** A = (x, y, z0, step m), B = (period s, span m, phase, move fraction) */
const GLSL = /* glsl */ `
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    float f = s / B.x + B.z;
    float k = floor(f);
    float u = fract(f);
    float mv = B.w;
    float d = (k + smoothstep(1.0 - mv, 1.0, u)) * A.w;
    float w = mod(d, B.y);
    float lv = smoothstep(0.0, 1.5, w) * smoothstep(B.y, B.y - 1.5, w);
    return vec4(A.x, A.y, A.z - w, lv);
  }`;

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export class SeedThreads {
  readonly trails: Trails;
  constructor(n = 420) {
    this.trails = new Trails({ count: n, segments: 72, glsl: GLSL });
    for (let i = 0; i < n; i++) {
      // rack faces: the main aisle's (x ±2.02) most, then the first cold aisles' (±5.58 / ±7.42)
      const side = h1(i * 1.1) < 0.5 ? -1 : 1;
      const f = h1(i * 2.3);
      const x = side * (f < 0.6 ? 2.03 : f < 0.8 ? 5.57 : 7.43);
      const server = Math.floor(h1(i * 3.7) * 10);
      const y = HALL.rack.serverY0 + server * HALL.rack.serverPitch + 0.07;
      const z0 = -3.6 - h1(i * 4.9) * 6;
      const step = 0.5 + h1(i * 5.3) * 0.9;
      const period = 0.45 + h1(i * 6.1) * 0.5;
      const span = 30 + h1(i * 7.7) * 60;
      this.trails.setData(i, [x, y, z0, step], [period, span, h1(i * 8.9) * 40, 0.3 + h1(i * 9.7) * 0.2], {
        ...TRAIL.amber,
        width: 0.01 + h1(i * 10.3) * 0.008,
        intensity: 0.9 + h1(i * 11.9) * 0.6,
        speedRef: 0.35,
        seed: h1(i * 12.1),
      });
    }
    this.trails.build();
  }
  update(t: number, o: { gain?: number; exposure?: number }, pxH: number) {
    this.trails.update(t, { exposure: o.exposure ?? 2.6, gain: o.gain ?? 1, tailFade: 0.5 }, pxH);
  }
}

/** the same stepping amber lights, flowing ACROSS a cross aisle (+x) with Sable's script: A = (x0, y, z, step), B as above */
const RIVER_GLSL = /* glsl */ `
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    float f = s / B.x + B.z;
    float k = floor(f);
    float u = fract(f);
    float d = (k + smoothstep(1.0 - B.w, 1.0, u)) * A.w;
    float w = mod(d, B.y);
    float lv = smoothstep(0.0, 1.0, w) * smoothstep(B.y, B.y - 1.5, w);
    return vec4(A.x + w, A.y, A.z, lv);
  }`;

/**
 * Seeds riding in the script that streams down a cross aisle past the bells (F3–F4): stepping amber lights along
 * +x from x0, at the given heights and z offsets.
 */
export class SeedRiver {
  readonly trails: Trails;
  constructor(o: { z: number; x0?: number; n?: number; span?: number }) {
    const n = o.n ?? 60;
    this.trails = new Trails({ count: n, segments: 80, glsl: RIVER_GLSL });
    for (let i = 0; i < n; i++) {
      const y = 1.95 + h1(i * 1.7) * 0.75;
      const z = o.z + (h1(i * 2.9) - 0.5) * 1.0;
      this.trails.setData(i, [o.x0 ?? 0.4, y, z, 0.35 + h1(i * 3.1) * 0.45], [0.3 + h1(i * 4.3) * 0.25, o.span ?? 26, h1(i * 5.9) * 30, 0.35], {
        ...TRAIL.amber,
        width: 0.009 + h1(i * 6.7) * 0.006,
        intensity: 1.0 + h1(i * 7.3) * 0.5,
        speedRef: 0.4,
        seed: h1(i * 8.1),
      });
    }
    this.trails.build();
  }
  update(t: number, o: { gain?: number; exposure?: number }, pxH: number) {
    this.trails.update(t, { exposure: o.exposure ?? 2.2, gain: o.gain ?? 1, tailFade: 0.5 }, pxH);
  }
}
