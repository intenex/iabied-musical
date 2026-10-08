import * as THREE from 'three';
import { STREET_Y } from '../toy/set-city.ts';

/**
 * THE EXTERIOR'S SHADERS: soft matte vinyl for the street, the facades and the
 * people in the windows, lit by the night (set-night.ts: the moon, then the
 * sun) and by a short list of point lights that each light only their own side
 * of a plane, so a room's lamp never lights the facade through its wall.
 * Nothing here is lit by the kitchen's lights; the kitchen isn't lit by these.
 *
 *   exMat({ color, pattern: 'brick' | 'plain' | 'asphalt' | 'towers', rough, emissive })
 *   windowMat()  the flush windows: interior-mapped rooms behind glass (instanced, per-window attributes)
 *   EX           the shared uniforms; look.ts sets them each frame (setSky, setLights)
 */

export const MAX_PL = 16;

export const EX = {
  uKeyDir: { value: new THREE.Vector3(0, 1, -1).normalize() },
  uKeyCol: { value: new THREE.Color(0.6, 0.7, 1) },
  uKeyI: { value: 0.6 },
  uTop: { value: new THREE.Color(0.03, 0.05, 0.14) },
  uHor: { value: new THREE.Color(0.1, 0.16, 0.34) },
  uGround: { value: new THREE.Color(0.05, 0.04, 0.04) },
  uHaze: { value: new THREE.Color(0.08, 0.12, 0.28) },
  uFill: { value: 0.5 },
  uDay: { value: 0 },
  uLit: { value: 0.45 },
  uTime: { value: 0 },
  uPL: { value: Array.from({ length: MAX_PL }, () => new THREE.Vector3(0, -999, 0)) },
  uPLc: { value: Array.from({ length: MAX_PL }, () => new THREE.Color(0, 0, 0)) },
  uPLr: { value: Array.from({ length: MAX_PL }, () => 1) },
  /** each light lights only where dot(n, p) + w > 0 */
  uPLp: { value: Array.from({ length: MAX_PL }, () => new THREE.Vector4(0, 0, 0, 1)) },
};

const COMMON = /* glsl */ `
uniform vec3 uKeyDir, uKeyCol, uTop, uHor, uGround, uHaze;
uniform float uKeyI, uFill, uDay, uLit, uTime;
uniform vec3 uPL[${MAX_PL}];
uniform vec3 uPLc[${MAX_PL}];
uniform float uPLr[${MAX_PL}];
uniform vec4 uPLp[${MAX_PL}];
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 lightAt(vec3 alb, vec3 N, vec3 P, vec3 V, float rough, float occl) {
  float ndl = dot(N, uKeyDir);
  float wrapK = clamp((ndl + 0.3) / 1.3, 0.0, 1.0);
  vec3 col = alb * uKeyCol * uKeyI * wrapK * occl;
  vec3 hemi = mix(uGround, mix(uHor, uTop, 0.45), N.y * 0.5 + 0.5);
  col += alb * hemi * uFill * (0.55 + 0.45 * occl);
  for (int i = 0; i < ${MAX_PL}; i++) {
    vec4 pl = uPLp[i];
    if (dot(pl.xyz, P) + pl.w < 0.0) continue;
    vec3 L = uPL[i] - P;
    float d2 = dot(L, L);
    float r = uPLr[i];
    float att = clamp(1.0 - d2 / (r * r), 0.0, 1.0);
    att = att * att / (1.0 + 4.0 * d2 / (r * r));
    col += alb * uPLc[i] * att * clamp((dot(N, L * inversesqrt(d2)) + 0.25) / 1.25, 0.0, 1.0);
  }
  // the vinyl's soft sheen: a broad fresnel rim of sky
  float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
  col += fr * mix(uHor, uTop, 0.5) * (0.35 - 0.2 * rough) * (0.4 + 0.6 * occl);
  return col;
}
vec3 haze(vec3 col, vec3 P) {
  float d = length(P - cameraPosition);
  float hz = clamp((1.0 - exp(-d / 260.0)) * 1.1, 0.0, 0.8);
  float glowK = clamp(max(col.r, max(col.g, col.b)) - 0.6, 0.0, 1.0);
  return mix(col, uHaze, hz * (1.0 - 0.55 * glowK));
}
`;

const VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec3 vO;
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  n = mat3(instanceMatrix) * n;
  #endif
  vO = p.xyz;
  vec4 w = modelMatrix * p;
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export type Pattern = 'plain' | 'brick' | 'asphalt' | 'towers' | 'stucco';
const PAT: Record<Pattern, number> = { plain: 0, brick: 1, asphalt: 2, towers: 3, stucco: 4 };

export interface ExOpts {
  color: number | THREE.Color;
  pattern?: Pattern;
  rough?: number;
  /** linear emissive (lit glass, bulbs) */
  emissive?: number | THREE.Color;
  emissiveI?: number;
  seed?: number;
  /** brick size (m) */
  brick?: [number, number];
  side?: THREE.Side;
  /** the building's window columns (any column's centre x; columns are 3 m apart): shades under sills and lintels */
  colX0?: number;
  /** inside a story room: little sky fill, no moon */
  interior?: boolean;
}

const cache = new Map<string, THREE.ShaderMaterial>();

export function exMat(o: ExOpts): THREE.ShaderMaterial {
  const key = JSON.stringify(o);
  const hit = cache.get(key);
  if (hit) return hit;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...EX,
      uColor: { value: new THREE.Color(o.color) },
      uPat: { value: PAT[o.pattern ?? 'plain'] },
      uRough: { value: o.rough ?? 0.6 },
      uEmis: { value: new THREE.Color(o.emissive ?? 0).multiplyScalar(o.emissiveI ?? 1) },
      uSeed: { value: o.seed ?? 0 },
      uBrick: { value: new THREE.Vector2(...(o.brick ?? [0.4, 0.17])) },
      uColX0: { value: o.colX0 ?? 1e6 },
      uInt: { value: o.interior ? 1 : 0 },
    },
    side: o.side ?? THREE.FrontSide,
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform vec3 uColor, uEmis; uniform float uPat, uRough, uSeed, uColX0, uInt; uniform vec2 uBrick;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      void main() {
        vec3 N = normalize(vN);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vW);
        vec3 alb = uColor;
        float occl = 1.0;
        vec3 emis = uEmis;
        vec2 p = abs(N.z) > 0.6 ? vW.xy : (abs(N.x) > 0.6 ? vW.zy : vW.xz);
        if (uPat > 0.5 && uPat < 1.5) {
          // moulded toy brick: soft rounded bricks, a recessed joint, a little colour per brick
          vec2 q = p / uBrick;
          float row = floor(q.y);
          q.x += mod(row, 2.0) * 0.5;
          vec2 c = floor(q); vec2 f = fract(q);
          float ex = min(f.x, 1.0 - f.x) * uBrick.x / uBrick.y;
          float e = min(ex, min(f.y, 1.0 - f.y));
          float joint = 1.0 - smoothstep(0.04, 0.12, e);
          float top = smoothstep(0.7, 0.95, f.y) * (1.0 - joint);
          // far away the joints average out (no moire)
          float far = smoothstep(0.12, 0.45, fwidth(q.y));
          joint = mix(joint, 0.18, far);
          top *= 1.0 - far;
          alb *= mix(0.92 + 0.14 * h2(c + uSeed), 1.0, far) * (1.0 - 0.3 * joint);
          alb *= 1.0 + 0.1 * top;
          occl *= 1.0 - 0.4 * joint;
        } else if (uPat > 1.5 && uPat < 2.5) {
          // asphalt: fine grain and a few patches
          float g = h2(floor(p * 9.0)) * 0.08 + h2(floor(p * 1.3 + 3.0)) * 0.06;
          alb *= 0.92 + g;
        } else if (uPat > 2.5 && uPat < 3.5) {
          // far towers: a grid of windows, each lit by its own hash against the night's lit fraction
          vec2 cell = vec2(3.0, 3.2);
          vec2 q = (p + vec2(uSeed * 7.0, 0.0)) / cell;
          vec2 c = floor(q); vec2 f = fract(q);
          float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.28, f.y) * step(f.y, 0.78);
          float r = h2(c + uSeed * 3.1);
          float lit = step(r, uLit * 0.7) * win * step(0.1, abs(N.y - 1.0));
          vec3 warm = mix(vec3(1.0, 0.72, 0.42), vec3(0.75, 0.85, 1.0), step(0.8, h2(c * 1.7)));
          alb = mix(alb, alb * 0.55 + uHor * 0.25 * uDay, win);
          emis += lit * warm * (0.8 + 0.8 * h2(c + 5.0)) * (1.0 - 0.8 * uDay);
        } else if (uPat > 3.5) {
          // stucco: soft mottling
          float g = h2(floor(p * 3.0)) * 0.05 + h2(floor(p * 0.7 + 1.0)) * 0.06;
          alb *= 0.94 + g;
        }
        // facades: soft shade under each sill, cornice and string course, and toward the street
        if (uColX0 < 1e5 && abs(N.z) > 0.6) {
          float yl = mod(vW.y, 3.2);
          float inCol = step(abs(fract((vW.x - uColX0) / 3.0 + 0.5) - 0.5) * 3.0, 1.05);
          occl *= 1.0 - 0.45 * inCol * smoothstep(0.55, 0.88, yl) * step(yl, 0.88);
          occl *= 1.0 - 0.35 * smoothstep(2.6, 3.17, yl) * step(yl, 3.17) * (1.0 - inCol * step(2.3, yl) * step(yl, 2.5));
          occl *= 0.55 + 0.45 * smoothstep(${STREET_Y.toFixed(2)}, ${(STREET_Y + 9).toFixed(2)}, vW.y);
        }
        vec3 col = uInt > 0.5 ? alb * (uTop * 0.25 + uKeyCol * uKeyI * 0.06) : vec3(0.0);
        col += lightAt(alb, N, vW, V, uRough, occl) * (uInt > 0.5 ? 0.0 : 1.0) + emis;
        if (uInt > 0.5) {
          for (int i = 0; i < ${MAX_PL}; i++) {
            vec4 pl = uPLp[i];
            if (dot(pl.xyz, vW) + pl.w < 0.0) continue;
            vec3 L = uPL[i] - vW; float d2 = dot(L, L); float r = uPLr[i];
            float att = clamp(1.0 - d2 / (r * r), 0.0, 1.0); att = att * att / (1.0 + 4.0 * d2 / (r * r));
            col += alb * uPLc[i] * att * clamp((dot(N, L * inversesqrt(d2)) + 0.25) / 1.25, 0.0, 1.0);
          }
          col += alb * uDay * mix(uHor, vec3(0.9, 0.85, 0.8), 0.5) * 0.6;
        }
        gl_FragColor = vec4(haze(col, vW), 1.0);
      }`,
  });
  cache.set(key, m);
  return m;
}

/**
 * The flush windows: each instance is a 1.8 × 1.4 quad on the facade (outward = local -z), and the
 * shader ray-traces a room behind it (a reveal, the glass, a 3 m room with a lamp, a blind and a
 * piece of furniture), so every window has depth and parallax without geometry. Per instance:
 *   aRoom  = (lit 0..1, kind 0 lamp | 1 tv | 2 desk, blind 0..1, seed)
 *   aTint  = the room's light colour
 */
export function windowMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...EX },
    vertexShader: /* glsl */ `
      attribute vec4 aRoom; attribute vec3 aTint;
      varying vec3 vW; varying vec3 vL; varying vec3 vCam; varying vec4 vRoom; varying vec3 vTint;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec4 w = m * vec4(position, 1.0);
        vW = w.xyz;
        vL = position;
        vCam = (inverse(m) * vec4(cameraPosition, 1.0)).xyz;
        vRoom = aRoom; vTint = aTint;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vW; varying vec3 vL; varying vec3 vCam; varying vec4 vRoom; varying vec3 vTint;
      // the opening is x ±0.9, y ±0.7 (local); the reveal runs 0..R deep (+z is inside), the room beyond
      const float R = 0.22;
      const vec3 RMIN = vec3(-1.5, -1.6, R);
      const vec3 RMAX = vec3(1.5, 1.0, R + 3.2);
      void main() {
        vec3 o = vL; vec3 d = normalize(vL - vCam);
        float lit = vRoom.x, kind = vRoom.y, blind = vRoom.z, seed = vRoom.w;
        vec3 col;
        // 1. the reveal: the ray inside the opening until it reaches the glass at z = R
        float tg = (R - o.z) / max(d.z, 1e-4);
        vec3 pg = o + d * tg;
        float tx = d.x > 0.0 ? (0.9 - o.x) / d.x : (-0.9 - o.x) / d.x;
        float ty = d.y > 0.0 ? (0.7 - o.y) / d.y : (-0.7 - o.y) / d.y;
        float tr = min(tx, ty);
        vec3 V = normalize(-d);
        if (tr < tg) {
          // a reveal face: the facade's colour, in shadow
          vec3 pr = o + d * tr;
          vec3 n = tx < ty ? vec3(-sign(d.x), 0.0, 0.0) : vec3(0.0, -sign(d.y), 0.0);
          float occ = 0.35 + 0.65 * (1.0 - pr.z / R);
          col = lightAt(vec3(0.62, 0.52, 0.44), n, vW, V, 0.7, occ) * occ;
          gl_FragColor = vec4(haze(col, vW), 1.0);
          return;
        }
        // 2. the room (from the glass point pg, same direction)
        vec3 t1 = (RMIN - pg) / d; vec3 t2 = (RMAX - pg) / d;
        vec3 tf = max(t1, t2);
        float th = min(min(tf.x, tf.y), tf.z);
        vec3 ph = pg + d * th;
        vec3 n; vec3 alb;
        float wallH = h1(seed * 13.0);
        vec3 wall = mix(vec3(0.78, 0.66, 0.52), vec3(0.55, 0.68, 0.72), step(0.55, wallH));
        wall = mix(wall, vec3(0.82, 0.58, 0.55), step(0.85, wallH));
        if (th == tf.z) { n = vec3(0.0, 0.0, -1.0); alb = wall; }
        else if (th == tf.x) { n = vec3(-sign(d.x), 0.0, 0.0); alb = wall * 0.92; }
        else if (d.y < 0.0) { n = vec3(0.0, 1.0, 0.0); alb = vec3(0.42, 0.3, 0.22); }
        else { n = vec3(0.0, -1.0, 0.0); alb = vec3(0.86, 0.84, 0.8); }
        // furniture against the back wall: a sofa / bed / shelf silhouette, and a picture
        float fx = (h1(seed * 7.0) - 0.5) * 1.2;
        if (th == tf.z) {
          if (abs(ph.x - fx) < 0.75 && ph.y < -0.95) alb = mix(vec3(0.3, 0.36, 0.5), vec3(0.6, 0.32, 0.26), step(0.5, h1(seed * 3.0)));
          if (abs(ph.x + fx * 0.6) < 0.28 && abs(ph.y - 0.05) < 0.2) alb = vec3(0.95, 0.85, 0.55) * 0.8;
          if (kind > 1.5 && abs(ph.x) < 0.9 && ph.y > -0.75 && ph.y < -0.15) alb = vec3(0.1, 0.12, 0.16);
        }
        // the light in the room: a lamp near the ceiling, a TV's flicker, or a desk's screens
        vec3 lampP = vec3(fx * 0.5, 0.6, R + 1.8);
        vec3 Lp = lampP - ph;
        float att = 1.0 / (1.0 + dot(Lp, Lp) * 0.35);
        float diff = clamp(dot(n, normalize(Lp)) * 0.6 + 0.4, 0.0, 1.0);
        vec3 light = vTint * att * diff * 2.4;
        if (kind > 0.5 && kind < 1.5) {
          float fl = 0.65 + 0.35 * sin(uTime * 7.0 + seed * 40.0) * sin(uTime * 3.1 + seed * 9.0);
          light = vec3(0.45, 0.6, 1.0) * fl * att * diff * 2.0;
        }
        if (kind > 1.5) light += vec3(0.35, 0.55, 1.0) * (1.4 / (1.0 + dot(ph - vec3(0.0, -0.45, RMAX.z), ph - vec3(0.0, -0.45, RMAX.z)) * 0.8));
        vec3 dayL = mix(uHor, vec3(0.9, 0.86, 0.8), 0.5) * 0.55 * (0.5 + 0.5 * clamp(1.0 - ph.z / 3.4, 0.0, 1.0));
        col = alb * (light * lit + dayL * uDay + uTop * 0.08);
        // 3. the blind (pulled down from the top) and curtains at the sides, in the glass plane
        float yb = 0.7 - blind * 1.4;
        if (pg.y > yb) {
          vec3 bc = mix(vec3(0.9, 0.86, 0.76), vec3(0.75, 0.82, 0.86), step(0.6, h1(seed * 5.0)));
          float slat = 0.85 + 0.15 * step(0.5, fract(pg.y * 9.0));
          col = bc * slat * (lit * vTint * 0.9 + uDay * 0.5 + 0.03) ;
        }
        float cur = 0.15 + 0.12 * h1(seed * 11.0);
        if (abs(pg.x) > 0.9 - cur) {
          vec3 cc = mix(vec3(0.7, 0.3, 0.28), vec3(0.32, 0.45, 0.4), step(0.5, h1(seed * 17.0)));
          float fold = 0.8 + 0.2 * sin(pg.x * 60.0);
          col = cc * fold * (lit * vTint * 0.7 + uDay * 0.45 + 0.03);
        }
        // the mullions and transom (the kitchen's steel pattern)
        float bar = step(abs(pg.x - 0.3), 0.018) + step(abs(pg.x + 0.3), 0.018) + step(abs(pg.y - 0.26), 0.016);
        bar += step(0.9 - 0.045, abs(pg.x)) + step(0.7 - 0.045, abs(pg.y));
        if (bar > 0.0) col = lightAt(vec3(0.12, 0.13, 0.15), vec3(0.0, 0.0, -1.0), vW, V, 0.4, 1.0);
        // 4. the glass: a fresnel reflection of the sky
        float fr = 0.05 + 0.55 * pow(1.0 - clamp(d.z, 0.0, 1.0), 4.0);
        vec3 refl = mix(uHor, uTop, clamp(d.y * -2.0 + 0.5, 0.0, 1.0)) * (1.0 + uDay * 1.5);
        col = mix(col, refl, fr * (bar > 0.0 ? 0.0 : 1.0));
        gl_FragColor = vec4(haze(col, vW), 1.0);
      }`,
  });
}

/** a lit window's light on the wall around it: a soft additive halo (instanced like the windows, same attributes) */
export function spillMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...EX },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aRoom; attribute vec3 aTint;
      varying vec2 vUv2; varying vec4 vRoom; varying vec3 vTint;
      void main() {
        vUv2 = position.xy; vRoom = aRoom; vTint = aTint;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDay;
      varying vec2 vUv2; varying vec4 vRoom; varying vec3 vTint;
      void main() {
        // outside the opening (x ±0.9, y ±0.7): falls off over ~1 m, strongest below (on the sill) and at the sides
        vec2 q = abs(vUv2) - vec2(0.9, 0.7);
        float d = length(max(q, 0.0));
        float g = exp(-d * 2.6) * step(0.0, max(q.x, q.y));
        g *= vUv2.y < 0.0 ? 1.15 : 0.8;
        float k = vRoom.x * (1.0 - vRoom.z * 0.6) * (1.0 - uDay);
        gl_FragColor = vec4(vTint * g * k * 0.22, 1.0);
      }`,
  });
}
