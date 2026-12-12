import * as THREE from 'three';
import { clamp01, hash } from '../../../kit/anim.ts';
import { QZ } from '../palette.ts';
import { V3 } from '../copy.ts';
import { brass, chrome, lacquer, canvas, canvasTex, plate } from './v2-props.ts';

/**
 * OUTSIDE (builder C, verse 3, shot D): what's behind Studio Nine's back
 * door: daylight and a lawn, the first sun in the film; and on the lawn,
 * exhibit 3: ONE BLADE OF GRASS under a big brass magnifier on an
 * articulated stand, with its enamel stake sign. Book: "A blade of grass is a
 * self-replicating solar-powered factory that builds a complete copy of
 * itself!" Through the lens: the blade's surface magnified, rows of cells each
 * packed with green chloroplasts (the factories), which the camera dives into
 * (v3.ts cuts to the textbook plate there).
 *
 * Coordinates: OUTSIDE-local (the group goes in studio.outside, whose origin is
 * the door opening's bottom centre, facing the audience): +z back toward the
 * studio, the lawn runs away toward -z.
 *
 *   const out = new Outside(env);  studio.outside.add(out.group)
 *   out.update(t, { sun 0..1, wind })      every sub-frame (the blades sway; the sun's power)
 *   out.blade(name) → world point: 'tip', 'mid', 'base', 'lens' (lens centre), 'lensN' (a point 1 m
 *                     out along the lens axis toward the viewer), 'sign'
 *   LAWN = { blade: Vector3 (outside-local root of the hero blade), bladeH, lensR }
 * Words: copy.ts V3.lawnSign.
 */

/** the sun's direction of travel (outside-local: it shines from behind the door toward +z, into the studio) */
export const SUN_DIR = new THREE.Vector3(0.16, -0.42, 1).normalize();
/** the door opening the daylight comes through (outside-local, matches STUDIO.slots.door) and how far the shafts reach (m) */
export const SHAFT = { w: 12, h: 6.5, reach: 20, slices: 36, gain: 0.07, apron: 9.9 };
export const LAWN = { blade: new THREE.Vector3(0.0, 0, -1.5), bladeH: 0.5, lensR: 0.1, lensAt: new THREE.Vector3(-0.02, 0.2, -1.38) };

/**
 * THE STUDIO EXTERIOR (sweep 10 r8, the critic's lift). What's behind Studio Nine's back door is a set, as everything
 * on this show is: a painted sky cloth (brushwork, sewn widths, painted clouds), a tree line and a hedge that are
 * scenic flats (cut-out crowns painted in leaf dabs, a pale cut edge), one "sun" lamp hung in front of the cloth, and
 * turf under it in the lamp's low raking light: long shadows of the tufts, of the exhibit's stand, sign and blade, the
 * magnifier's ring with the bright spot its lens gathers. Before: a flat blue gradient, round green blobs, even grass
 * and a plain disc of sun (it looked like another, cheaper film beside the brass magnifier). Nothing here moves but
 * the grass's faint stir. `&qzext=0` on the studio URL shows the old field.
 */
const EXT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzext') !== '0';
export const EXTERIOR = {
  on: EXT_ON,
  /** the sky cloth: its canvas (px), where its seams hang (degrees left/right of straight out the door), how strong the brushwork is (0..1), how many painted clouds */
  cloth: { w: 8192, h: 2048, seams: [-61, -35, -9, 17, 43, 69], brush: 1, clouds: 9 },
  /** the flats: the tree line (two rows: the back one knocked back, paler and bluer) and the hedge in front (z = m behind the door, h = m tall) */
  trees: { z: -44, h: 9, back: { z: -50, h: 11.5, tint: [0.7, 0.8, 0.9] as [number, number, number] } },
  hedge: { z: -34, h: 1.8 },
  /** how bright the flats' paint is with the lamp full on (the cloth's is 1.1) */
  flatGain: 1.0,
  /** the "sun": one lamp hung in front of the cloth: lens radius (m), its HDR gain (it blooms), the housing's radius, the barn doors' depth */
  lamp: { r: 1.5, gain: 6, housing: 2.5, door: 2.0 },
  /** the lamp's raking light on the turf: how deep the long shadows go (0 = the old even grass) */
  rake: 1,
  /** the studio's still air: how much of the old breeze is left in the grass (1 = the old sway) */
  wind: 0.3,
};


const SHAFT_VS = /* glsl */ `
  attribute float aZ;      // the slice's distance along +z from the door (m)
  uniform vec3 uDir;       // the sun's direction of travel (normalized so z = 1)
  uniform vec2 uAp;        // the aperture size (w, h)
  varying vec2 vAp;        // the point's aperture coords (0..1 across, 0..1 up)
  varying float vZ;
  varying float vY;
  varying vec3 vW;
  void main() {
    vec3 p = position;
    vW = (modelMatrix * vec4(p, 1.0)).xyz;
    vAp = vec2((p.x - uDir.x * aZ) / uAp.x + 0.5, (p.y - uDir.y * aZ) / uAp.y);
    vZ = aZ;
    vY = p.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const SHAFT_FS = /* glsl */ `
  uniform float uGain;
  uniform float uReach;
  uniform float uTime;
  uniform vec3 uCol;
  varying vec2 vAp;
  varying float vZ;
  varying float vY;
  varying vec3 vW;
  float h11(float x) { return fract(sin(x * 127.1) * 43758.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h11(i), h11(i + 1.0), f); }
  void main() {
    if (vAp.x < 0.0 || vAp.x > 1.0 || vAp.y < 0.0 || vAp.y > 1.0 || vY < 0.0) discard;
    float edge = smoothstep(0.0, 0.08, vAp.x) * smoothstep(1.0, 0.92, vAp.x) * smoothstep(0.0, 0.1, vAp.y) * smoothstep(1.0, 0.85, vAp.y);
    // dusty streaks along the beam (the haze isn't even), drifting slowly
    float sn = n1(vAp.x * 18.0 + uTime * 0.12) * (0.55 + 0.45 * n1(vAp.x * 47.0 - uTime * 0.08));
    float streak = 0.06 + 2.6 * sn * sn * sn;
    float fade = pow(clamp(1.0 - vZ / uReach, 0.0, 1.0), 1.3) * smoothstep(0.0, 1.5, vZ);
    float floorFade = smoothstep(0.0, 0.25, vY);
    // slices right in front of the lens would veil the frame: fade them out near the camera
    float nearFade = smoothstep(1.5, 6.0, distance(vW, cameraPosition));
    gl_FragColor = vec4(uCol * uGain * edge * streak * fade * floorFade * nearFade, 1.0);
  }
`;
const PATCH_FS = /* glsl */ `
  uniform float uGain;
  uniform vec3 uCol;
  uniform vec3 uDir;
  uniform vec2 uAp;
  uniform float uReach;
  uniform float uApron;
  varying vec3 vP;
  void main() {
    // where the door's light lands on the floor: the aperture swept along the sun's direction to y = 0
    float t = -uAp.y / uDir.y;                // z where the lintel's light reaches the floor
    float zf = vP.z;
    float u = (vP.x - uDir.x * zf) / uAp.x + 0.5;
    float inZ = smoothstep(-0.2, 0.4, zf) * smoothstep(t + 1.5, t - 1.5, zf) * step(zf, uApron);
    float inX = smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.95, u);
    float fade = pow(clamp(1.0 - zf / (uReach * 1.2), 0.0, 1.0), 0.8);
    gl_FragColor = vec4(uCol * uGain * inZ * inX * fade, 1.0);
  }
`;

const GRASS_VS = /* glsl */ `
  attribute vec4 iBlade;   // x, z, height, phase
  attribute vec2 iLean;    // lean dir (x, z) * amount
  uniform float uTime;
  uniform float uWind;
  varying float vH;
  varying float vTone;
  varying vec3 vN;
  varying vec3 vW;
  varying vec2 vRoot;
  void main() {
    float h = position.y;            // 0..1 along the blade
    float w = position.x;            // -1..1 across
    float H = iBlade.z;
    float bend = h * h;
    float sway = sin(uTime * 1.7 + iBlade.w * 6.2831 + iBlade.x * 0.6) * 0.06 * uWind;
    vec3 p = vec3(iBlade.x, 0.0, iBlade.y);
    float width = 0.0032 * (1.0 - h * 0.92);
    vec2 lean = iLean + vec2(sway, sway * 0.4);
    // the blade faces a hashed direction
    float a = iBlade.w * 6.2831;
    vec3 side = vec3(cos(a), 0.0, sin(a));
    p += side * w * width;
    p.y += h * H;
    p.xz += lean * bend * H;
    vH = h;
    vRoot = iBlade.xy;
    vTone = fract(iBlade.w * 7.31);
    vN = normalize(vec3(-sin(a), 0.35, cos(a)));
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const GRASS_FS = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uSun;
  uniform vec3 uBase;
  uniform vec3 uTip;
  uniform float uRake;
  varying float vH;
  varying float vTone;
  varying vec3 vN;
  varying vec3 vW;
  varying vec2 vRoot;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float segd(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
  // the lamp's low light across the turf (outside-local metres; the light travels along (0.158, 0.987) on the ground,
  // a point h up throws its shadow h * (0.38, 2.38) away): long streaks from the tufts, and the exhibit's own shadows
  float rakeShade(vec2 r) {
    vec2 q = vec2(r.x * 0.987 - r.y * 0.158, r.x * 0.158 + r.y * 0.987);
    float streak = n2(vec2(q.x * 9.0, q.y * 0.7));
    float pool = n2(vec2(q.x * 1.6, q.y * 0.3) + 7.0);
    float s = smoothstep(0.3, 0.75, streak * 0.55 + pool * 0.6);
    float sh = 1.0;
    sh = min(sh, smoothstep(0.006, 0.02, segd(r, vec2(0.189, -1.444), vec2(0.261, -0.992))));    // the stand's column
    sh = min(sh, smoothstep(0.004, 0.014, segd(r, vec2(0.0, -1.5), vec2(0.19, -0.31))));          // the blade itself
    sh = min(sh, smoothstep(0.004, 0.014, segd(r, vec2(-0.42, -1.45), vec2(-0.37, -1.14))));      // the sign's stake
    vec2 ds = r - vec2(-0.355, -1.035);
    sh = min(sh, smoothstep(0.85, 1.1, max(abs(ds.x) / 0.09, abs(ds.y) / 0.107)));                // the sign's plate
    vec2 dl = r - vec2(0.056, -0.904);
    float e = length(vec2(dl.x / 0.1, dl.y / 0.24));
    sh = min(sh, 1.0 - smoothstep(0.8, 0.9, e) * (1.0 - smoothstep(1.02, 1.12, e)));              // the magnifier's ring
    sh = min(sh, smoothstep(0.004, 0.016, segd(r, vec2(0.136, -0.904), vec2(0.236, -0.904))));    // its handle
    float spot = 1.0 - smoothstep(0.0, 0.4, e);                                                   // the light its lens gathers
    return mix(0.4, 1.0, s) * mix(0.28, 1.0, sh) * (1.0 + 0.8 * spot);
  }
  void main() {
    float rk = mix(1.0, mix(rakeShade(vRoot), 1.0, vH * vH * 0.4), uRake);
    vec3 col = mix(uBase, uTip, vH) * (0.75 + 0.5 * vTone);
    float lit = 0.45 + 0.55 * abs(dot(normalize(vN), uSunDir));
    // the sun through the blades (translucency toward the tips)
    float glow = pow(vH, 2.0) * 0.6;
    vec3 c = col * (lit * uSun * 1.6 * rk + 0.12) + vec3(0.9, 1.0, 0.45) * glow * uSun * 0.35 * mix(1.0, rk, 0.7);
    gl_FragColor = vec4(c, 1.0);
  }
`;

function skyTexture() {
  const [cv, c] = canvas(1024, 512);
  const g = c.createLinearGradient(0, 0, 0, 512);
  // a clear summer sky: deep blue overhead, paling to a warm haze at the horizon (v 0.91)
  g.addColorStop(0, '#1F5BB8');
  g.addColorStop(0.5, '#3478D0');
  g.addColorStop(0.8, '#5B9BE0');
  g.addColorStop(0.89, '#9CC6EE');
  g.addColorStop(0.92, '#E6EEE8');
  g.addColorStop(1, '#DCE3C8');
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 512);
  // soft fair-weather clouds
  for (let i = 0; i < 18; i++) {
    const x = hash(i * 3.1) * 1024;
    const y = 120 + hash(i * 5.7) * 200;
    for (let k = 0; k < 7; k++) {
      const rx = 30 + hash(i * 9 + k) * 50;
      const rg = c.createRadialGradient(x + k * 22 - 70, y + Math.sin(k) * 8, 0, x + k * 22 - 70, y + Math.sin(k) * 8, rx);
      rg.addColorStop(0, 'rgba(255,255,255,0.55)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg;
      c.fillRect(0, 0, 1024, 512);
    }
  }
  return canvasTex(cv);
}

/** the sky as a scenic painter's backcloth: a matte lay-in, long strokes of a wide brush, clouds built from dabs with
 *  flat undersides, the cloth's sewn widths (each a touch off its neighbour's tone, a stitched seam between) and the
 *  soft folds it hangs in. The dome maps it: 234 degrees across, the horizon at 0.909 of its height; one px across is
 *  0.59 of one px up on screen, so upright measures are squashed by VS. */
function skyClothTexture() {
  const W = EXTERIOR.cloth.w;
  const H = EXTERIOR.cloth.h;
  const [cv, c] = canvas(W, H);
  const HZ = 0.909 * H;
  const PXD = W / 234;
  const VS = 0.59;
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2C5C9E');
  g.addColorStop(0.45, '#3F76B6');
  g.addColorStop(0.74, '#6C9FCC');
  g.addColorStop(0.86, '#A9C8DA');
  g.addColorStop(0.905, '#E6DFC6');
  g.addColorStop(1, '#D9D2B6');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // brushwork: long level strokes, each a touch lighter or darker than the lay-in, with the bristles' dry upper edge
  const tones = ['255,255,255', '20,45,95', '120,170,215', '240,225,190'];
  for (let i = 0; i < 9000; i++) {
    const x = hash(i * 1.37) * W;
    const y = H * (0.2 + 0.72 * hash(i * 2.11 + 3));
    const len = 90 + hash(i * 3.3) * 520;
    const th = (8 + hash(i * 4.7) * 30) * VS;
    const k = hash(i * 5.9);
    const tone = tones[k < 0.42 ? 0 : k < 0.74 ? 1 : k < 0.9 ? 2 : 3];
    const a = (0.05 + 0.1 * hash(i * 6.1)) * EXTERIOR.cloth.brush;
    c.save();
    c.translate(x, y);
    c.rotate((hash(i * 7.7) - 0.5) * 0.08);
    const sg = c.createLinearGradient(-len / 2, 0, len / 2, 0);
    sg.addColorStop(0, `rgba(${tone},0)`);
    sg.addColorStop(0.12, `rgba(${tone},${a})`);
    sg.addColorStop(0.8, `rgba(${tone},${a * 0.8})`);
    sg.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = sg;
    c.fillRect(-len / 2, -th / 2, len, th);
    c.fillStyle = `rgba(${tone},${a * 0.9})`;
    c.fillRect(-len * 0.4, -th / 2, len * 0.7, 1.5);
    c.restore();
  }
  // painted clouds: the lilac-grey underside first, then the cream body, then the lit tops; a level bottom
  const N = EXTERIOR.cloth.clouds;
  for (let i = 0; i < N; i++) {
    const cx = W * (0.5 + (i - (N - 1) / 2) * 0.05 + (hash(i * 3.1 + 1) - 0.5) * 0.02);
    const cy = HZ - H * (0.06 + 0.17 * hash(i * 5.7 + 2));
    const sz = 0.55 + hash(i * 9.1) * 0.7;
    const base = cy + 30 * sz * VS;
    c.save();
    c.beginPath();
    c.rect(cx - 700 * sz, cy - 600 * sz, 1400 * sz, 600 * sz + 30 * sz * VS);
    c.clip();
    for (let pass = 0; pass < 3; pass++) {
      const n = pass === 0 ? 16 : pass === 1 ? 14 : 8;
      for (let k = 0; k < n; k++) {
        const u = hash(i * 17 + k * 3.3 + pass * 11) - 0.5;
        const v = hash(i * 19 + k * 5.1 + pass * 7);
        const hump = 1 - Math.pow(Math.abs(u) * 2, 1.6);
        const px = cx + u * 520 * sz - (pass === 2 ? 26 * sz : 0);
        const py = base - (pass === 0 ? 8 + v * 50 : pass === 1 ? 40 + v * 130 * hump : 80 + v * 140 * hump) * sz * VS;
        const rx = (pass === 0 ? 110 : pass === 1 ? 88 : 56) * sz * (0.7 + 0.6 * hash(k * 7.7 + i + pass));
        const ry = rx * (pass === 0 ? 0.4 : 0.62) * VS;
        c.fillStyle = pass === 0 ? 'rgba(176,186,208,0.9)' : pass === 1 ? 'rgba(242,236,220,0.93)' : 'rgba(255,250,236,0.96)';
        c.beginPath();
        c.ellipse(px, py, rx, ry, (hash(k + i * 3 + pass) - 0.5) * 0.3, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }
  // the cloth's widths and seams
  const seams = EXTERIOR.cloth.seams.map((d) => W / 2 + d * PXD);
  for (let i = 0; i < seams.length; i++) {
    const x = seams[i];
    const x1 = i + 1 < seams.length ? seams[i + 1] : W;
    c.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(10,20,50,0.045)';
    c.fillRect(x, 0, x1 - x, H);
    const sh = c.createLinearGradient(x, 0, x + 30, 0);
    sh.addColorStop(0, 'rgba(10,20,45,0.18)');
    sh.addColorStop(1, 'rgba(10,20,45,0)');
    c.fillStyle = sh;
    c.fillRect(x, 0, 30, H);
    c.fillStyle = 'rgba(12,22,48,0.45)';
    c.fillRect(x - 2, 0, 4, H);
    c.fillStyle = 'rgba(255,255,255,0.24)';
    c.fillRect(x - 6, 0, 3, H);
    for (let y = 0; y < H; y += 26) {
      c.fillStyle = 'rgba(12,22,48,0.16)';
      c.fillRect(x - 11, y + hash(i * 31 + y) * 6, 22, 1.5);
    }
  }
  // the soft folds it hangs in
  for (let i = 0; i < 70; i++) {
    const x = hash(i * 12.7 + 5) * W;
    const w = 120 + hash(i * 3.9) * 380;
    const rgb = hash(i * 8.3) < 0.6 ? '8,18,44' : '255,255,255';
    const dg = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    dg.addColorStop(0, `rgba(${rgb},0)`);
    dg.addColorStop(0.5, `rgba(${rgb},0.065)`);
    dg.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = dg;
    c.fillRect(x - w / 2, 0, w, H);
  }
  return canvasTex(cv);
}

const LEAF = ['#A9C963', '#7DAA48', '#4E8438', '#356B2E', '#234C24'];
const leafTone = (lit: number) => LEAF[lit > 0.5 ? 0 : lit > 0.2 ? 1 : lit > -0.15 ? 2 : lit > -0.5 ? 3 : 4];

/** the tree line as scenic flats: cut-out crowns on trunks, painted in leaf dabs lit from the lamp's side (up and
 *  left), with the pale cut edge of the board round each (the canvas is clear outside the cut) */
function treeFlatTexture() {
  const W = 4096;
  const H = 768;
  const [cv, c] = canvas(W, H);
  const N = 9;
  for (let i = 0; i < N; i++) {
    const cx = (i + 0.5) * (W / N) + (hash(i * 2.1) - 0.5) * 90;
    const r = 150 + hash(i * 3.9) * 80;
    const cy = H - 190 - r * 0.75 - hash(i * 5.3) * 60;
    const lobes: [number, number, number][] = [[cx, cy, r]];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + hash(i * 7 + k) * 0.8;
      const d = r * (0.55 + 0.25 * hash(i * 11 + k * 3));
      lobes.push([cx + Math.cos(a) * d * 1.1, cy + Math.sin(a) * d * 0.8, r * (0.45 + 0.25 * hash(i * 13 + k * 5))]);
    }
    const tw = 30 + r * 0.08;
    c.fillStyle = '#4A3A28';
    c.fillRect(cx - tw / 2, cy, tw, H - cy);
    c.fillStyle = '#6B553A';
    c.fillRect(cx - tw / 2, cy, tw * 0.35, H - cy);
    c.fillStyle = '#C7D3A0';
    for (const [x, y, q] of lobes) {
      c.beginPath();
      c.arc(x, y, q, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#2C5A2A';
    for (const [x, y, q] of lobes) {
      c.beginPath();
      c.arc(x, y, q - 5, 0, Math.PI * 2);
      c.fill();
    }
    for (let k = 0; k < 900; k++) {
      const L = lobes[Math.floor(hash(i * 101 + k * 1.7) * lobes.length) % lobes.length];
      const a = hash(i * 103 + k * 2.3) * Math.PI * 2;
      const d = Math.sqrt(hash(i * 107 + k * 3.1)) * (L[2] - 16);
      const x = L[0] + Math.cos(a) * d;
      const y = L[1] + Math.sin(a) * d;
      const lit = ((-(x - cx) * 0.45 - (y - cy)) / r) * 0.6 + ((-(x - L[0]) * 0.4 - (y - L[1])) / L[2]) * 0.5 + (hash(k * 5.1 + i) - 0.5) * 0.5;
      c.fillStyle = leafTone(lit);
      c.beginPath();
      c.ellipse(x, y, 11 + hash(k * 7.3) * 11, 6 + hash(k * 9.1) * 6, (hash(k * 3.7 + i) - 0.5) * 1.6, 0, Math.PI * 2);
      c.fill();
    }
  }
  const t = canvasTex(cv);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** the hedge as one long flat: a clipped, wavy top (it tiles), leaf dabs lighter toward the top, the cut edge pale */
function hedgeFlatTexture() {
  const W = 2048;
  const H = 256;
  const [cv, c] = canvas(W, H);
  const top = (x: number) => 46 + 16 * Math.sin((x / W) * Math.PI * 2 * 5 + 0.6) + 9 * Math.sin((x / W) * Math.PI * 2 * 13 + 2.1) + 5 * Math.sin((x / W) * Math.PI * 2 * 29);
  const path = (dy: number) => {
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, top(x) + dy);
    c.lineTo(W, H);
    c.closePath();
  };
  c.fillStyle = '#C7D3A0';
  path(0);
  c.fill();
  c.fillStyle = '#28522A';
  path(5);
  c.fill();
  for (let k = 0; k < 5200; k++) {
    const x = hash(k * 1.31) * W;
    const t0 = top(x) + 12;
    const y = t0 + Math.pow(hash(k * 2.17 + 1), 1.3) * (H - t0);
    const up = 1 - (y - t0) / (H - t0);
    c.fillStyle = leafTone(up * 1.1 - 0.45 + (hash(k * 3.3) - 0.5) * 0.6);
    c.beginPath();
    c.ellipse(x, y, 7 + hash(k * 7.3) * 7, 4 + hash(k * 9.1) * 4, (hash(k * 3.7) - 0.5) * 1.6, 0, Math.PI * 2);
    c.fill();
  }
  const t = canvasTex(cv);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function lawnTexture() {
  const [cv, c] = canvas(1024, 1024);
  c.fillStyle = '#3F7E2E';
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 30000; i++) {
    const x = hash(i * 1.3) * 1024;
    const y = hash(i * 2.9 + 5) * 1024;
    const k = hash(i * 7.7);
    c.fillStyle = k < 0.3 ? 'rgba(30,70,20,0.5)' : k < 0.6 ? 'rgba(90,150,55,0.45)' : 'rgba(120,170,70,0.3)';
    c.fillRect(x, y, 2, 4);
  }
  const t = canvasTex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(30, 30);
  return t;
}

/** the blade's own surface: parallel veins, a pale midrib */
function bladeTexture() {
  const [cv, c] = canvas(256, 1024);
  const g = c.createLinearGradient(0, 1024, 0, 0);
  g.addColorStop(0, '#2E6A22');
  g.addColorStop(0.6, '#4E9A3A');
  g.addColorStop(1, '#7DBA4E');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 16; i++) {
    const x = 8 + i * 15.5;
    c.strokeStyle = i === 8 ? 'rgba(220,240,170,0.65)' : 'rgba(30,70,20,0.35)';
    c.lineWidth = i === 8 ? 6 : 2;
    c.beginPath();
    c.moveTo(x, 1024);
    c.lineTo(128 + (x - 128) * 0.15, 0);
    c.stroke();
  }
  return canvasTex(cv);
}

/** the view through the lens: the blade's surface under magnification (cells packed with chloroplasts) */
function magnifiedTexture() {
  const S = 1024;
  const [cv, c] = canvas(S, S);
  c.fillStyle = '#B9D98A';
  c.fillRect(0, 0, S, S);
  // rows of long brick-laid cells
  const rowH = 70;
  for (let r = -1; r < S / rowH + 1; r++) {
    const off = (r % 2) * 90;
    for (let k = -1; k < 6; k++) {
      const x = k * 190 + off;
      const y = r * rowH;
      c.fillStyle = r % 4 === 1 ? '#C8E39E' : '#A9CF78';
      c.strokeStyle = '#4C7A2A';
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(x + 4, y + 4, 182, rowH - 8, 18);
      c.fill();
      c.stroke();
      // chloroplasts: green lozenges inside every cell
      for (let j = 0; j < 9; j++) {
        const cx = x + 22 + j * 18 + (hash(r * 31 + k * 7 + j) - 0.5) * 8;
        const cy = y + 18 + hash(r * 13 + k * 3 + j * 1.7) * (rowH - 36);
        c.fillStyle = hash(j + r) > 0.5 ? '#2F7A2E' : '#3E8C33';
        c.beginPath();
        c.ellipse(cx, cy, 7, 4.5, hash(j * 9 + k) * 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    // a stoma every few cells
    if (r % 3 === 0) {
      const sx = ((r * 137) % S) + 60;
      c.fillStyle = '#6E9E48';
      c.beginPath();
      c.ellipse(sx, r * rowH + rowH / 2, 18, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#2C5A1A';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(sx - 12, r * rowH + rowH / 2);
      c.lineTo(sx + 12, r * rowH + rowH / 2);
      c.stroke();
    }
  }
  return canvasTex(cv);
}

export class Outside {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  private grassMat: THREE.ShaderMaterial;
  private bladeMesh: THREE.Mesh;
  private bladeMat: THREE.MeshStandardMaterial;
  private lens = new THREE.Group();
  private magMat!: THREE.MeshBasicMaterial;
  private signPlate?: THREE.Group;
  private skyMat: THREE.MeshBasicMaterial;
  private flats: { mat: THREE.MeshBasicMaterial; tint: THREE.Color }[] = [];
  private treeMat!: THREE.MeshStandardMaterial;
  private groundMat!: THREE.MeshStandardMaterial;
  private shaftMat!: THREE.ShaderMaterial;
  private patchMat!: THREE.ShaderMaterial;
  private shaftMesh!: THREE.Mesh;
  private patchMesh!: THREE.Mesh;

  constructor(readonly env: THREE.Texture) {
    const g = this.group;
    // the sky: a big dome, daylight warm at the horizon
    this.skyMat = new THREE.MeshBasicMaterial({ map: EXTERIOR.on ? skyClothTexture() : skyTexture(), side: THREE.BackSide, fog: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24, Math.PI * 0.85, Math.PI * 1.3, 0, Math.PI * 0.55), this.skyMat);
    sky.position.set(0, -4, 0);
    g.add(sky);
    // the sun disc (HDR, blooms) low over the far lawn
    // the sun: high behind the door and a little left, along SUN_DIR (the shafts come from it)
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.daylight).multiplyScalar(9), fog: false }));
    sunDisc.position.copy(SUN_DIR).multiplyScalar(-85).add(new THREE.Vector3(0, -4, 0));
    sunDisc.lookAt(0, 2, 0);
    if (!EXTERIOR.on) g.add(sunDisc);
    // the ground
    const lt = lawnTexture();
    this.groundMat = new THREE.MeshStandardMaterial({ map: lt, emissiveMap: lt, emissive: new THREE.Color(0.55, 0.75, 0.45), emissiveIntensity: 0, roughness: 0.95, metalness: 0, envMap: env, envMapIntensity: 0.1 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0.0, -45);
    ground.receiveShadow = true;
    g.add(ground);
    // a hedge and a row of round trees far off
    // trees lit by the sky as well as the sun (their emissive is the blue-green skylight), never black cut-outs
    this.treeMat = new THREE.MeshStandardMaterial({ color: 0x4a8a3a, roughness: 0.9, envMap: env, envMapIntensity: 0.1, emissive: new THREE.Color(0x44883a), emissiveIntensity: 0 });
    const treeMat = this.treeMat;
    for (let i = 0; i < (EXTERIOR.on ? 0 : 26); i++) {
      const x = -40 + i * 3.3 + (hash(i * 2.1) - 0.5) * 2;
      const r = 1.4 + hash(i * 3.9) * 1.4;
      const tr = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), treeMat);
      tr.position.set(x, r * 0.9, -42 - hash(i) * 6);
      g.add(tr);
    }
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(90, 1.2, 1.4), treeMat);
    hedge.position.set(0, 0.6, -34);
    if (!EXTERIOR.on) g.add(hedge);
    // the lawn: instanced blades, densest near the door and the exhibit
    const N = 46000;
    const base = new THREE.PlaneGeometry(2, 1, 1, 3);
    base.translate(0, 0.5, 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    const ib = new Float32Array(N * 4);
    const il = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const u = hash(i * 1.17);
      const v = hash(i * 2.31 + 4);
      // radius-biased around the exhibit, spread over the near lawn
      const near = i < N * 0.45;
      const x = near ? (u - 0.5) * 3.2 + LAWN.blade.x : (u - 0.5) * 16;
      const z = near ? LAWN.blade.z + (v - 0.5) * 2.6 : -0.2 - v * 14;
      ib[i * 4] = x;
      ib[i * 4 + 1] = z;
      ib[i * 4 + 2] = 0.04 + hash(i * 5.3) * 0.045;
      ib[i * 4 + 3] = hash(i * 7.9);
      il[i * 2] = (hash(i * 11.1) - 0.5) * 0.5;
      il[i * 2 + 1] = (hash(i * 13.3) - 0.5) * 0.5;
    }
    geo.setAttribute('iBlade', new THREE.InstancedBufferAttribute(ib, 4));
    geo.setAttribute('iLean', new THREE.InstancedBufferAttribute(il, 2));
    geo.instanceCount = N;
    this.grassMat = new THREE.ShaderMaterial({
      vertexShader: GRASS_VS,
      fragmentShader: GRASS_FS,
      uniforms: { uTime: { value: 0 }, uWind: { value: 1 }, uSunDir: { value: new THREE.Vector3(-0.3, 0.6, -0.7).normalize() }, uSun: { value: 1 }, uRake: { value: EXTERIOR.on ? EXTERIOR.rake : 0 }, uBase: { value: new THREE.Color(0x24501a) }, uTip: { value: new THREE.Color(0x7fb54a) } },
      side: THREE.DoubleSide,
    });
    const grass = new THREE.Mesh(geo, this.grassMat);
    grass.frustumCulled = false;
    g.add(grass);
    // the hero blade: a folded ribbon with a midrib, tapering to a point, arching back
    this.bladeMat = new THREE.MeshStandardMaterial({ map: bladeTexture(), roughness: 0.5, metalness: 0, emissive: new THREE.Color(0x5a8a20), emissiveIntensity: 0.15, envMap: env, envMapIntensity: 0.3, side: THREE.DoubleSide });
    this.bladeMesh = new THREE.Mesh(this.bladeGeo(), this.bladeMat);
    this.bladeMesh.position.copy(LAWN.blade);
    this.bladeMesh.castShadow = true;
    g.add(this.bladeMesh);
    // a soil tuft at its foot
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 1 }));
    tuft.scale.set(1, 0.35, 1);
    tuft.position.copy(LAWN.blade);
    g.add(tuft);
    // the magnifier: a brass-rimmed lens on an articulated brass arm over a heavy lacquered base
    this.buildMagnifier();
    // ---- the daylight pouring IN through the door: stacked slices of the beam (additive: their sum reads as a
    // volume of lit haze) and the bright patch it lays on the studio floor; both run toward +z, into the studio
    {
      const D = SUN_DIR.clone().multiplyScalar(1 / SUN_DIR.z);
      const pos: number[] = [];
      const az: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i < SHAFT.slices; i++) {
        const z = 0.3 + (i / (SHAFT.slices - 1)) * SHAFT.reach;
        const x0 = -SHAFT.w / 2 + D.x * z - 0.5;
        const x1 = SHAFT.w / 2 + D.x * z + 0.5;
        const y1 = SHAFT.h + D.y * z + 0.2;
        if (y1 <= 0) break;
        const y0 = 0;
        const b = pos.length / 3;
        pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z);
        az.push(z, z, z, z);
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('aZ', new THREE.Float32BufferAttribute(az, 1));
      geo.setIndex(idx);
      this.shaftMat = new THREE.ShaderMaterial({
        vertexShader: SHAFT_VS,
        fragmentShader: SHAFT_FS,
        uniforms: { uDir: { value: D }, uAp: { value: new THREE.Vector2(SHAFT.w, SHAFT.h) }, uGain: { value: 0 }, uReach: { value: SHAFT.reach }, uTime: { value: 0 }, uCol: { value: new THREE.Color(QZ.daylight).multiplyScalar(SHAFT.gain) } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      this.shaftMesh = new THREE.Mesh(geo, this.shaftMat);
      this.shaftMesh.frustumCulled = false;
      this.shaftMesh.renderOrder = 6;
      g.add(this.shaftMesh);
      const pg = new THREE.PlaneGeometry(SHAFT.w + 8, SHAFT.reach * 1.3, 1, 1);
      pg.rotateX(-Math.PI / 2);
      pg.translate(D.x * SHAFT.reach * 0.6, 0.012, SHAFT.reach * 0.65);
      this.patchMat = new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: PATCH_FS,
        uniforms: { uDir: { value: D }, uAp: { value: new THREE.Vector2(SHAFT.w, SHAFT.h) }, uGain: { value: 0 }, uReach: { value: SHAFT.reach }, uApron: { value: SHAFT.apron }, uCol: { value: new THREE.Color(0xfff0cf).multiplyScalar(0.4) } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      this.patchMesh = new THREE.Mesh(pg, this.patchMat);
      this.patchMesh.renderOrder = 5;
      g.add(this.patchMesh);
    }
    // the sun: a warm directional light from the far lawn (its power follows the door)
    this.sun = new THREE.DirectionalLight(new THREE.Color(QZ.daylight), 0);
    this.sun.position.copy(SUN_DIR).multiplyScalar(-30);
    this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -6;
    this.sun.shadow.camera.right = 6;
    this.sun.shadow.camera.top = 6;
    this.sun.shadow.camera.bottom = -6;
    this.sun.shadow.camera.far = 50;
    this.sun.shadow.bias = -0.0005;
    g.add(this.sun, this.sun.target);
    if (EXTERIOR.on) this.buildExterior();
  }

  /** the studio exterior's flats and its lamp (EXTERIOR; built last, so they throw no shadows of their own) */
  private buildExterior() {
    const g = this.group;
    const E = EXTERIOR;
    const flat = (map: THREE.Texture, w: number, h: number, z: number, rx: number, ox: number, tint: [number, number, number]) => {
      const m = map.clone();
      m.repeat.set(rx, 1);
      m.offset.x = ox;
      m.needsUpdate = true;
      const mat = new THREE.MeshBasicMaterial({ map: m, alphaTest: 0.5 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(0, h / 2, z);
      g.add(mesh);
      this.flats.push({ mat, tint: new THREE.Color(tint[0], tint[1], tint[2]) });
    };
    const trees = treeFlatTexture();
    flat(trees, 116, E.trees.back.h, E.trees.back.z, 2, 0.37, E.trees.back.tint);
    flat(trees, 96, E.trees.h, E.trees.z, 2, 0, [1, 1, 1]);
    flat(hedgeFlatTexture(), 90, E.hedge.h, E.hedge.z, 6, 0, [0.92, 0.96, 0.9]);
    // the lamp: a bright lens in a dark housing with four barn doors, on a pipe from the grid
    const at = SUN_DIR.clone().multiplyScalar(-85).add(new THREE.Vector3(0, -4, 0));
    const lamp = new THREE.Group();
    lamp.position.copy(at);
    lamp.lookAt(0, 2, 0);
    const dark = new THREE.MeshBasicMaterial({ color: 0x15120e, fog: false, side: THREE.DoubleSide });
    lamp.add(new THREE.Mesh(new THREE.CircleGeometry(E.lamp.r, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.daylight).multiplyScalar(E.lamp.gain), fog: false })));
    lamp.add(new THREE.Mesh(new THREE.RingGeometry(E.lamp.r, E.lamp.housing, 48), dark));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const door = new THREE.Mesh(new THREE.PlaneGeometry(E.lamp.housing * 1.6, E.lamp.door), dark);
      door.position.set(Math.cos(a) * (E.lamp.housing + E.lamp.door * 0.45), Math.sin(a) * (E.lamp.housing + E.lamp.door * 0.45), 0.05);
      door.rotation.z = a + Math.PI / 2;
      lamp.add(door);
    }
    g.add(lamp);
    const pipe = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 44), dark);
    pipe.position.set(at.x, at.y + E.lamp.housing + 22, at.z - 0.4);
    g.add(pipe);
  }

  private bladeGeo() {
    const N = 40;
    const H = LAWN.bladeH;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const w = 0.0085 * Math.pow(1 - u, 0.6) * (u < 0.04 ? 0.7 + u * 7.5 : 1);
      const back = Math.pow(u, 2) * 0.09;
      const y = u * H - Math.pow(u, 3) * 0.025;
      const twist = u * 0.6;
      const fold = w * 0.35;
      // three points across: left edge, midrib (folded back), right edge
      for (const [s, f] of [
        [-1, 0],
        [0, 1],
        [1, 0],
      ] as const) {
        const x = s * w;
        const z = -back + f * -fold;
        pos.push(x * Math.cos(twist) - z * Math.sin(twist), y, x * Math.sin(twist) + z * Math.cos(twist));
        uv.push((s + 1) / 2, u);
      }
      if (i < N) {
        const a = i * 3;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  private buildMagnifier() {
    const env = this.env;
    const L = this.lens;
    const R = LAWN.lensR;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.009, 16, 64), brass(env, { roughness: 0.22 }));
    L.add(rim);
    const rim2 = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.006, R + 0.006, 0.012, 64, 1, true), brass(env, { roughness: 0.3, side: THREE.DoubleSide }));
    rim2.rotation.x = Math.PI / 2;
    L.add(rim2);
    // the view through it (the blade magnified), just behind the glass
    this.magMat = new THREE.MeshBasicMaterial({ map: magnifiedTexture(), toneMapped: false });
    const mag = new THREE.Mesh(new THREE.CircleGeometry(R - 0.002, 64), this.magMat);
    mag.position.z = -0.004;
    L.add(mag);
    // the glass: a thin clearcoat skin that catches the sky
    const glass = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.12, envMap: env, envMapIntensity: 1.5 }));
    glass.position.z = 0.003;
    L.add(glass);
    // the handle: turned wood with a brass ferrule, sticking out to the side
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.04, 20), brass(env));
    ferrule.rotation.z = Math.PI / 2;
    ferrule.position.set(R + 0.03, 0, 0);
    L.add(ferrule);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.13, 20), lacquer(0x3b2414, env, { roughness: 0.35 }));
    handle.rotation.z = Math.PI / 2;
    handle.position.set(R + 0.115, 0, 0);
    L.add(handle);
    L.position.copy(LAWN.lensAt);
    L.rotation.y = 0.1;
    this.group.add(L);
    // the stand: a knuckle on the ferrule, an arm down to a column, a heavy round base
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), brass(env));
    const kpos = new THREE.Vector3(R + 0.04, -0.04, 0).applyEuler(L.rotation).add(L.position);
    knuckle.position.copy(kpos);
    this.group.add(knuckle);
    const colBase = new THREE.Vector3(kpos.x + 0.07, 0, kpos.z - 0.05);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 12), brass(env));
    const top = new THREE.Vector3(colBase.x, kpos.y + 0.03, colBase.z);
    arm.position.copy(kpos).add(top).multiplyScalar(0.5);
    arm.scale.y = kpos.distanceTo(top);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(kpos).normalize());
    this.group.add(arm);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, top.y, 12), brass(env));
    col.position.set(colBase.x, top.y / 2, colBase.z);
    this.group.add(col);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 32), lacquer(0x101214, env));
    foot.position.set(colBase.x, 0.01, colBase.z);
    this.group.add(foot);
    const footRim = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.004, 8, 32), brass(env));
    footRim.rotation.x = Math.PI / 2;
    footRim.position.set(colBase.x, 0.02, colBase.z);
    this.group.add(footRim);
    this.group.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  }

  /** the stake sign by the exhibit (call after plateFonts()) */
  buildSign() {
    const p = plate(this.env, { id: 'quiz/v3/lawn-sign', title: V3.lawnSign.title, w: 0.2, h: 0.09, style: 'enamel' });
    p.group.position.set(-0.42, 0.17, LAWN.blade.z + 0.06);
    p.group.rotation.set(-0.25, 0.45, 0);
    this.group.add(p.group);
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 8), chrome(this.env));
    stake.position.set(-0.42, 0.065, LAWN.blade.z + 0.05);
    this.group.add(stake);
    this.signPlate = p.group;
  }

  update(t: number, o: { sun: number; wind?: number; shafts?: number; patch?: number; key?: number }) {
    this.grassMat.uniforms.uTime.value = t;
    const wind = (o.wind ?? 1) * (EXTERIOR.on ? EXTERIOR.wind : 1);
    this.grassMat.uniforms.uWind.value = wind;
    this.grassMat.uniforms.uSun.value = 0.25 + 0.75 * clamp01(o.sun);
    const sun = clamp01(o.sun);
    this.sun.intensity = 1.8 * sun * (o.key ?? 1);
    this.treeMat.emissiveIntensity = 0.9 * sun;
    this.groundMat.emissiveIntensity = 0.45 * sun;
    this.shaftMat.uniforms.uGain.value = sun * (o.shafts ?? 1);
    this.shaftMat.uniforms.uTime.value = t;
    this.patchMat.uniforms.uGain.value = sun * (o.patch ?? 1);
    this.shaftMesh.visible = this.patchMesh.visible = sun > 0.001;
    // the hero blade sways a touch
    this.bladeMesh.rotation.z = Math.sin(t * 1.3) * 0.03 * wind;
    this.bladeMesh.rotation.x = Math.sin(t * 0.9 + 1) * 0.02 * wind;
    for (const f of this.flats) f.mat.color.copy(f.tint).multiplyScalar((0.25 + 0.85 * clamp01(o.sun)) * EXTERIOR.flatGain);
    this.skyMat.color.setScalar(0.3 + 0.8 * clamp01(o.sun));
  }

  anchor(name: 'tip' | 'mid' | 'base' | 'lens' | 'lensN' | 'sign', out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    if (name === 'lens' || name === 'lensN') {
      this.lens.updateWorldMatrix(true, false);
      return out.set(0, 0, name === 'lensN' ? 1 : 0).applyMatrix4(this.lens.matrixWorld);
    }
    if (name === 'sign') return out.setFromMatrixPosition((this.signPlate ?? this.group).matrixWorld);
    const y = name === 'tip' ? LAWN.bladeH : name === 'mid' ? LAWN.bladeH * 0.55 : 0.0;
    return out.set(LAWN.blade.x, y, LAWN.blade.z - (name === 'tip' ? 0.08 : name === 'mid' ? 0.02 : 0)).applyMatrix4(this.group.matrixWorld);
  }
}
