import * as THREE from 'three';
import { Trails, TRAIL, lightWrite, STROKE_FONT } from '../../../heroes/sh-trails.ts';
import { HALL, type ShHall } from '../../../heroes/sh-hall.ts';
import { SH } from '../palette.ts';

/**
 * PRE-CHORUS 1's light (builder B).
 *
 *   maths(texts, …)  light-painted maths streaming off the task cluster: the Riemann zeta function and the
 *                    heights of its first zeros, written in gold by a pen of light (A's lightWrite, with the
 *                    extra glyphs ζ ½ Σ π ˢ drawn here on the same 4 × 6 grid)
 *   curls(hall)      THE SPARE FIELD WONDERING: lights rising off the spare racks in widening, wandering spirals,
 *                    shapes that aren't equations (Sable spending its spare minds on getting better). uRise
 *                    (0..1) lets them climb toward the skylight for the build into the chorus
 *   WAKE_GLSL        the GPU field's colouring for the split: the 187,146 spare GPUs sit dim (uDim) until a wake
 *                    spreads out from the cluster (uWakeR metres from uWakeC)
 */

type Strokes = [number, number][][];
const EXTRA: Record<string, Strokes> = {
  ζ: [[[0.6, 6], [3.6, 6], [0.9, 2.8], [0.7, 1.3], [1.5, 0.7], [3.0, 0.5], [3.4, -0.3], [2.6, -1.4]]],
  '½': [[[0.2, 4.7], [0.9, 5.6], [0.9, 3.3]], [[3.6, 6], [0.4, 0]], [[2.3, 2.5], [2.8, 3.0], [3.5, 2.8], [3.6, 2.1], [2.3, 0.3], [3.8, 0.3]]],
  Σ: [[[3.8, 6], [0.2, 6], [2.4, 3], [0.2, 0], [3.8, 0]]],
  π: [[[0.2, 4.4], [3.8, 4.4]], [[1.2, 4.4], [1.0, 0]], [[2.8, 4.4], [3.0, 0.4], [3.6, 0.2]]],
  ˢ: [[[3.0, 7.4], [2.4, 7.7], [1.9, 7.4], [2.2, 6.9], [2.9, 6.7], [3.0, 6.2], [2.4, 6.0], [1.8, 6.3]]],
};
const ADV = 5.4;

/** a string as one stroke list in glyph units (A's single-stroke font plus the maths glyphs above) */
export function mathStrokes(str: string): { strokes: Strokes; width: number } {
  const out: Strokes = [];
  let x = 0;
  for (const ch of str) {
    if (ch === ' ') {
      x += ADV * 0.6;
      continue;
    }
    const g = EXTRA[ch] ?? STROKE_FONT[ch.toUpperCase()];
    if (g) for (const s of g) out.push(s.map(([a, b]) => [a + x, b] as [number, number]));
    x += ch === 'ˢ' ? ADV * 0.55 : ADV;
  }
  return { strokes: out, width: x };
}

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** the equations, each written over its own window, in a loose cloud above `center` facing +z */
export function maths(texts: string[], center: THREE.Vector3, t0: number, t1: number) {
  const tr = new Trails({ count: texts.length, segments: 220, samples: 900 });
  const span = (t1 - t0) / texts.length;
  texts.forEach((s, i) => {
    const { strokes } = mathStrokes(s);
    const w0 = t0 + i * span * 0.85;
    const w1 = w0 + span * 1.6;
    const ang = (i / texts.length) * Math.PI * 2 + 0.6;
    const origin = center.clone().add(new THREE.Vector3(Math.cos(ang) * (1.6 + 1.2 * h1(i)), 1.2 + i * 0.42, Math.sin(ang) * 1.4 - 0.4));
    const right = new THREE.Vector3(Math.cos(0.25 * (h1(i * 3) - 0.5)), 0, Math.sin(0.4 * (h1(i * 5) - 0.5))).normalize();
    const w = lightWrite(strokes, { origin, right, up: new THREE.Vector3(0, 1, 0), height: 0.34 + 0.12 * h1(i * 7), t0: w0, t1: w1, align: 'center', wobble: 0.004 });
    for (const p of w.paths) tr.add(p.fn, { t0: p.t0, t1: p.t1, keep: true, ...TRAIL.gold, width: 0.016, intensity: 1.6, head: 1, speedRef: 0 });
  });
  return tr.build();
}

const CURL_GLSL = /* glsl */ `
  uniform float uRise;
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    // A = (x, y0, z, born) · B = (radius, turns per s, phase, climb m/s)
    float age = s - A.w;
    float P = 5.0;
    float u = mod(age + B.z * P, P);
    float climb = B.w * (1.0 + 2.6 * uRise);
    float r = B.x * (0.15 + 0.85 * smoothstep(0.0, 4.5, u));
    float th = u * (0.35 + B.y) * 6.2832 + seed * 6.2832;
    // wander: the axis leans and drifts
    vec3 lean = vec3(sin(seed * 9.0), 0.0, cos(seed * 7.0)) * u * 0.12;
    vec3 p = vec3(A.x, A.y + u * climb, A.z) + lean + vec3(cos(th) * r, 0.0, sin(th) * r);
    p.y = min(p.y, 8.8);
    float lv = step(0.0, age) * smoothstep(0.0, 0.6, u) * (1.0 - smoothstep(P - 0.8, P, u));
    return vec4(p, lv);
  }`;

export function curls(hall: ShHall, born0: number, born1: number, n = 650) {
  const tr = new Trails({ count: n, segments: 140, glsl: CURL_GLSL, uniforms: { uRise: { value: 0 } } });
  const a = new THREE.Vector3();
  const task = HALL.slots.task;
  for (let i = 0; i < n; i++) {
    let gi = Math.floor(h1(i * 1.91) * HALL.gpus);
    hall.gpu(gi, a);
    // spare GPUs only, mostly in the near two-thirds of the hall
    for (let k = 0; k < 10 && (hall.isTask(gi) || a.z < -80 || a.distanceTo(task) < 6); k++) {
      gi = (gi + 104729) % HALL.gpus;
      hall.gpu(gi, a);
    }
    const born = born0 + (born1 - born0) * Math.pow(h1(i * 3.7), 1.3);
    const violet = h1(i * 5.5) < 0.18;
    tr.setData(i, [a.x, 2.45, a.z, born], [0.45 + 0.7 * h1(i * 2.2), 0.1 + 0.16 * h1(i * 6.6), h1(i * 8.8), 0.3 + 0.35 * h1(i * 4.4)], {
      ...(violet ? TRAIL.violet : TRAIL.blue),
      width: 0.03 + 0.025 * h1(i * 9.1),
      intensity: 1.0 + 0.6 * h1(i * 7.3),
      speedRef: 6,
      head: 0.8,
      seed: h1(i * 12.7),
    });
  }
  return tr.build();
}

/** the field's colouring for the split (see the header); uniforms: uWakeC (vec3), uWakeR, uDim */
export const WAKE_GLSL = /* glsl */ `
  uniform vec3 uWakeC; uniform float uWakeR; uniform float uDim; uniform float uGoldTint;
  vec3 fieldColor(vec3 p, float id, float grp, float seed, float t, vec3 c){
    if (grp > 0.5) return c * mix(vec3(1.0), vec3(1.25, 0.95, 0.5), uGoldTint);
    float d = distance(p.xz, uWakeC.xz);
    float lit = 1.0 - smoothstep(uWakeR - 4.0, uWakeR, d);
    // the wave front itself flares as it passes
    float front = exp(-pow((d - uWakeR + 1.5) / 2.0, 2.0)) * step(0.5, uWakeR);
    return c * (uDim + (1.0 - uDim) * lit) + c * front * 1.6;
  }`;

export const wakeUniforms = () => ({
  uWakeC: { value: HALL.slots.task.clone() },
  uWakeR: { value: 0 },
  uDim: { value: 1 },
  uGoldTint: { value: 0 },
});

export { SH };
