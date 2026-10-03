import * as THREE from 'three';
import { Trails, TRAIL } from '../../../heroes/sh-trails.ts';
import { HALL, rackAt, railAt, type ShHall } from '../../../heroes/sh-hall.ts';
import { SH } from '../palette.ts';

/**
 * VERSE 1's light (builder B): Sable's thinking as long-exposure trails, all
 * GLSL path families (pure functions of time, nothing baked).
 *
 *   streams(hall)   THOUGHT-LIGHT along the racks: lights running down the rows at LED-rail height, hopping
 *                   between rails, the odd one crossing an aisle. Everywhere in v1 after the banks go dark.
 *   railDashes()    THE MACRO (S3, "a hundred thoughts a second"): from each of one server's 8 LEDs, a light
 *                   leaves the rail and runs along the rack face, pulsing 100 times a second, so its trail is
 *                   a dashed line: every dash is one "thought". RAIL names the rack and server.
 *   nerves(hall)    THE LINKS (S4, "times two hundred thousand minds"): lights arcing between GPUs far apart
 *                   across the hall, like nerves: 200,000 pieces of one mind sharing what they learn.
 *                   `born` spreads their first appearance over [t0, t1] so the web builds as the camera pulls back.
 */

/** the macro's rack and server (row 0 beside the main aisle, side +1, block 0, rack 9; server 5) */
export const RAIL = { side: 1, row: 0, block: 0, j: 9, server: 5 };
export function railPoints() {
  const r = rackAt(RAIL.side, RAIL.row, RAIL.block, RAIL.j);
  const rail = railAt(r, RAIL.server);
  return { rack: r, ...rail };
}

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- streams along the racks
const STREAM_GLSL = /* glsl */ `
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    // A = (x, y0, zNear, speed m/s) · B = (zLen, phase, hop height, normal x)
    float L = B.x;
    float d = mod(s * A.w + B.y * L, L);
    float z = A.z - d;
    // hop between server rails: a smooth step every ~3 m
    float k = d / 3.1 + seed * 7.0;
    float hop = B.z * (floor(k) + smoothstep(0.35, 0.65, fract(k)));
    float y = A.y + mod(hop, 1.2);
    float x = A.x + B.w * 0.03;
    // fade in and out at the ends of the run
    float lv = smoothstep(0.0, 1.2, d) * smoothstep(0.0, 1.2, L - d);
    return vec4(x, y, z, lv);
  }`;

export function streams(n = 1400) {
  const tr = new Trails({ count: n, segments: 36, glsl: STREAM_GLSL });
  for (let i = 0; i < n; i++) {
    const side = h1(i * 3.1) < 0.5 ? -1 : 1;
    const row = Math.floor(h1(i * 5.7) * HALL.rows);
    const block = Math.floor(h1(i * 9.3) * HALL.blocks);
    const r = rackAt(side, row, block, 0);
    const zNear = r.z + 0.4;
    const len = HALL.perBlock * HALL.rack.w - 0.6;
    const y0 = 0.36 + Math.floor(h1(i * 2.3) * 10) * HALL.rack.serverPitch;
    const speed = 0.9 + 2.6 * h1(i * 4.9);
    const violetish = h1(i * 8.1) < 0.12;
    tr.setData(i, [r.pos.x, y0, zNear, speed], [len, h1(i * 6.6), h1(i * 1.7) < 0.3 ? HALL.rack.serverPitch : 0, r.normal.x], {
      ...(violetish ? { color: '#5A6CFF', core: SH.core } : TRAIL.blue),
      width: 0.012 + 0.01 * h1(i * 7.7),
      intensity: 0.55 + 0.6 * h1(i * 3.3),
      speedRef: 2.5,
      seed: h1(i * 11.1),
    });
  }
  return tr.build();
}

// ---------------------------------------------------------------- the rail macro's dashes
const DASH_GLSL = /* glsl */ `
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    // A = (LED x, y, z, speed) · B = (normal x, period, lead, rise)
    float P = B.y;
    float u = mod(s + seed * P, P);           // seconds since this light left its LED
    float d = u * A.w;                        // metres travelled
    float out_ = min(d, 0.012);               // off the LED's lens first
    float along = max(d - 0.012, 0.0);
    vec3 p = vec3(A.x + B.x * (out_ + along * 0.03), A.y + along * B.w + 0.0025 * sin(along * 30.0 + seed * 9.0), A.z - along);
    float lv = smoothstep(0.0, 0.02, d) * (1.0 - smoothstep(P * A.w * 0.75, P * A.w, d));
    return vec4(p, lv);
  }`;

/** the macro's hero LED (index on the rail): its dashes are the brightest */
export const HERO_LED = 3;

export function railDashes() {
  const R = railPoints();
  const perLed = 3;
  const tr = new Trails({ count: 8 * perLed, segments: 160, glsl: DASH_GLSL });
  for (let k = 0; k < 8; k++) {
    const p = R.a.clone().lerp(R.b, k / 7);
    for (let m = 0; m < perLed; m++) {
      const i = k * perLed + m;
      const hero = k === HERO_LED;
      tr.setData(i, [p.x, p.y, p.z, 0.5 + 0.08 * h1(i)], [R.rack.normal.x, 0.9, 0, (hero ? 0.012 : 0.03) * (h1(i * 3.3) - 0.4)], {
        ...TRAIL.blue,
        width: hero ? 0.0034 : 0.0024,
        intensity: hero ? 2.2 : 0.7,
        dashHz: 100,
        dashDuty: 0.45,
        speedRef: 0,
        head: 1,
        seed: (m / perLed + h1(i * 7.1) * 0.2) % 1,
      });
    }
  }
  return tr.build();
}

// ---------------------------------------------------------------- nerves across the hall
const NERVE_GLSL = /* glsl */ `
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    // A = (from xyz, travel time) · B = (to xyz, born). One pass from a to b; the exposure keeps the arc.
    float u = clamp((s - B.w) / A.w, 0.0, 1.0);
    vec3 a = A.xyz; vec3 b = B.xyz;
    float dist = length(b - a);
    vec3 mid = (a + b) * 0.5 + vec3(0.0, 1.4 + dist * 0.2, 0.0);
    float e = u * u * (3.0 - 2.0 * u);
    vec3 p = mix(mix(a, mid, e), mix(mid, b, e), e);
    return vec4(p, 1.0);
  }`;

/**
 * THE LINKS: `n` arcs of light between GPUs 8–40 m apart (the near two-thirds of the hall), each drawn once by a
 * light travelling from one GPU to the other, born between born0 and born1; the long exposure keeps every arc,
 * so the web builds up as the camera pulls back.
 */
export function nerves(hall: ShHall, born0: number, born1: number, n = 220) {
  const tr = new Trails({ count: n, segments: 48, glsl: NERVE_GLSL });
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let ia = Math.floor(h1(i * 1.37) * HALL.gpus);
    hall.gpu(ia, a);
    for (let k = 0; k < 8 && a.z < -70; k++) {
      ia = (ia + 7919) % HALL.gpus;
      hall.gpu(ia, a);
    }
    let ib = ia;
    for (let k = 0; k < 16; k++) {
      ib = Math.floor(h1(i * 2.71 + k * 0.37) * HALL.gpus);
      hall.gpu(ib, b);
      const d = a.distanceTo(b);
      if (ib !== ia && d > 8 && d < 40 && b.z > -80) break;
    }
    const born = born0 + (born1 - born0) * Math.pow(h1(i * 5.3), 1.2);
    const travel = 0.45 + 0.5 * h1(i * 3.9);
    tr.setData(i, [a.x, a.y, a.z, travel], [b.x, b.y, b.z, born], {
      ...(h1(i * 6.1) < 0.15 ? { color: '#6C7BFF', core: SH.core } : TRAIL.blue),
      width: 0.035 + 0.03 * h1(i * 8.8),
      intensity: 0.9 + 0.6 * h1(i * 4.4),
      speedRef: 0,
      head: 1,
      keep: true,
      t0: born,
      t1: born + travel,
      seed: h1(i * 9.9),
    });
  }
  return tr.build();
}
/** the macro's hardware: one server's front bezel with its 8 status LEDs (lens domes in chrome rims), on A's rack */
export function railBezel(env: THREE.Texture) {
  const R = railPoints();
  const g = new THREE.Group();
  const nx = R.rack.normal.x;
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.004, 0.034, Math.abs(R.b.z - R.a.z) + 0.08),
    new THREE.MeshStandardMaterial({ color: '#15181C', roughness: 0.45, metalness: 0.5, envMap: env, envMapIntensity: 0.6 }),
  );
  plate.position.set(R.a.x - nx * 0.006, R.y, (R.a.z + R.b.z) / 2);
  g.add(plate);
  const rimMat = new THREE.MeshStandardMaterial({ color: '#AEB4BB', roughness: 0.2, metalness: 1, envMap: env, envMapIntensity: 1 });
  const ledMat = new THREE.MeshStandardMaterial({ color: '#0A1430', emissive: new THREE.Color(SH.cherenkov), emissiveIntensity: 6, roughness: 0.1, envMap: env, envMapIntensity: 0.8 });
  const heroMat = ledMat.clone();
  heroMat.emissiveIntensity = 10;
  for (let k = 0; k < 8; k++) {
    const p = R.a.clone().lerp(R.b, k / 7);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0034, 0.0008, 8, 24), rimMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(p.x - nx * 0.0035, p.y, p.z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 16, 10, 0, Math.PI), k === HERO_LED ? heroMat : ledMat);
    dome.rotation.y = nx < 0 ? -Math.PI / 2 : Math.PI / 2;
    dome.position.set(p.x - nx * 0.0035, p.y, p.z);
    g.add(rim, dome);
  }
  return g;
}
