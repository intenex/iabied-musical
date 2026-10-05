import * as THREE from 'three';
import { meshSDFBand, smin, clamp, smoothstep, ellipse2, mix } from './ay-sdfmesh.ts';

/**
 * AY WHEEL: an elegant, period-neutral steering wheel for No. 02's verse 2
 * ("you pick the right one", the one nerve pattern that turns the wheel).
 *
 *   rim     a swept oval section (deeper than it is wide), wrapped in dark
 *           chocolate leather with a pebble grain, a slanted tan cross stitch
 *           along the inner-front seam, and finger grips
 *           (knuckle ridges) round the back-inner side
 *   spokes  three tapered brass spokes, dished back to the hub, a lightening
 *           slot each, chamfered edges (polished) on brushed faces, filleted
 *           into the hub and flared into the rim (SDF-meshed, so the fillets
 *           are real geometry)
 *   hub     turned brass (lathe rings, an anisotropic circular brush), a black
 *           lacquer horn ring, a brass bezel, and an engraved medallion: a
 *           compass rose (it steers) in a beaded ring
 *   column  a black-lacquer column housing on the wheel's axis with brass
 *           collars and end cap, a brass knuckle, a turned post and foot
 *
 * Frames: everything is built in metres. The SPIN frame is the wheel's own:
 * the wheel plane is XY, +Z points at the driver, the origin is the centre of
 * the rim's section circle. `buildWheel()` returns a root group: put it where
 * the wheel stands (its origin is the foot on the table), and rotate
 * `spin.rotation.z` to turn the wheel. `rimSDF` (spin frame) is exported so a
 * hand can grip the real rim without passing through it.
 *
 * Owner: ay3-wheel (No. 02 r2, item 7).
 */

// ---------------------------------------------------------------- dimensions (metres)
export const WHEEL = {
  /** rim centreline radius (a 40 cm wheel) */
  R: 0.19,
  /** rim section half-width (in the wheel plane) and half-depth (along the axis) */
  A: 0.0152,
  B: 0.0172,
  /** finger grips: ridges round the back-inner side of the rim */
  GRIP_N: 60,
  GRIP_H: 0.0021,
  /** where on the section (angle: 0 outer, π/2 front, π inner, 3π/2 back) the grips sit, and how wide */
  GRIP_PHI: 1.26 * Math.PI,
  GRIP_W: 0.3 * Math.PI,
  /** no grips this close (rad) to a spoke */
  SPOKE_CLEAR: 0.1,
  /** spoke angles in the wheel plane (rad from +X): ten, six and two o'clock-ish */
  SPOKES: [-Math.PI / 2 - 0.62 * Math.PI, -Math.PI / 2, -Math.PI / 2 + 0.62 * Math.PI],
  /** how far the hub sits behind the rim plane (the dish) */
  DISH: 0.034,
  /** hub body radius */
  HUB_R: 0.0362,
  /** the stitched seam's position on the section (inner-front, so the driver sees it) */
  STITCH_PHI: 0.7 * Math.PI,
  /** leather texture tiles round the rim, stitches per tile (272 stitches, ≈4.2 mm pitch) */
  TILES: 34,
  STITCHES: 8,
  /** the wheel's tilt back toward the driver (rad about X) and the centre's height above the table */
  TILT: 0.42,
  HEIGHT: 0.36,
};

/** wheel tuning: colours and finishes */
const LEATHER_SRGB = [50, 33, 25];
/** the stitch: a waxed tan thread, tone on tone with the leather (a cream thread read as arrows) */
const THREAD_SRGB = [178, 132, 86];
/** a warm, slightly deep brass (not lemony) */
const BRASS = 0xcfa562;
/** the leather's gloss: base roughness of the pebbles, the extra in the creases between, and the specular */
const LEATHER_ROUGH = 0.36;
const LEATHER_ROUGH_CREASE = 0.12;
const LEATHER_SPEC = 0.85;
/** the horn ring's black lacquer: how much it mirrors the room (high reads as smoked glass) */
const LACQUER_ENV = 0.42;
/** spoke mesh cell (m): smaller is crisper chamfers, slower setup */
const SPOKE_CELL = 0.00034;
/** rim tessellation (round the wheel, round the section) */
const RIM_SEG = 1440;
const RIM_SECT = 72;

const TAU = Math.PI * 2;
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------------------------------------------------------------- the rim's shape
/** the finger-grip ridge height at wheel angle θ and section angle φ */
function gripBump(theta: number, phi: number) {
  const W = WHEEL;
  const m = smoothstep(W.GRIP_W, W.GRIP_W * 0.35, Math.abs(angDiff(phi, W.GRIP_PHI)));
  if (m <= 0) return 0;
  let s = 1;
  for (const a of W.SPOKES) s *= smoothstep(W.SPOKE_CLEAR * 0.55, W.SPOKE_CLEAR, Math.abs(angDiff(theta, a)));
  if (s <= 0) return 0;
  const c = 0.5 + 0.5 * Math.cos(W.GRIP_N * theta);
  return W.GRIP_H * m * s * c * c * c;
}

/** signed distance to the rim (spin frame, metres) */
export function rimSDF(x: number, y: number, z: number) {
  const W = WHEEL;
  const rho = Math.hypot(x, y) - W.R;
  const d = ellipse2(rho, z, W.A, W.B);
  if (d > 0.006) return d;
  const theta = Math.atan2(y, x);
  const phi = Math.atan2(z / W.B, rho / W.A);
  return d - gripBump(theta, phi);
}

/** a point on the rim's surface at (θ, φ), spin frame */
export function rimPoint(theta: number, phi: number, out = new THREE.Vector3()) {
  const W = WHEEL;
  const cp = Math.cos(phi), sp = Math.sin(phi);
  let nr = cp / W.A, nz = sp / W.B;
  const nl = Math.hypot(nr, nz);
  nr /= nl;
  nz /= nl;
  const h = gripBump(theta, phi);
  const rho = W.A * cp + h * nr;
  const zz = W.B * sp + h * nz;
  return out.set((W.R + rho) * Math.cos(theta), (W.R + rho) * Math.sin(theta), zz);
}

function rimGeometry() {
  const nT = RIM_SEG, nP = RIM_SECT;
  const pos = new Float32Array((nT + 1) * (nP + 1) * 3);
  const nrm = new Float32Array(pos.length);
  const uv = new Float32Array((nT + 1) * (nP + 1) * 2);
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  const et = 1e-4, ep = 1e-3;
  for (let i = 0; i <= nT; i++) {
    const th = (i / nT) * TAU;
    for (let j = 0; j <= nP; j++) {
      const ph = (j / nP) * TAU;
      const k = i * (nP + 1) + j;
      rimPoint(th, ph, p);
      pos.set([p.x, p.y, p.z], k * 3);
      rimPoint(th + et, ph, a);
      rimPoint(th - et, ph, b);
      rimPoint(th, ph + ep, c);
      rimPoint(th, ph - ep, d);
      a.sub(b);
      c.sub(d);
      a.cross(c).normalize();
      nrm.set([a.x, a.y, a.z], k * 3);
      uv.set([(i / nT) * WHEEL.TILES, j / nP], k * 2);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < nT; i++)
    for (let j = 0; j < nP; j++) {
      const A = i * (nP + 1) + j, B = (i + 1) * (nP + 1) + j, C = (i + 1) * (nP + 1) + j + 1, D = i * (nP + 1) + j + 1;
      idx.push(A, B, C, A, C, D);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- leather (grain, seam, slanted cross stitch)
const hash2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

function leatherTextures() {
  const W = WHEEL;
  const TW = 32 * W.STITCHES, TH = 512;
  const seamR = (W.R + W.A * Math.cos(W.STITCH_PHI)) * 1000;
  const tileLen = (TAU * seamR) / W.TILES; // mm
  const su = tileLen / TW;
  const perim = TAU * Math.sqrt((W.A * W.A + W.B * W.B) / 2) * 1000;
  const sv = perim / TH;
  const pitch = tileLen / W.STITCHES;
  const ts = (W.STITCH_PHI / TAU) * TH * sv;
  // worley cells (periodic over the tile)
  const NS = Math.round(tileLen / 0.75), NT = Math.round(perim / 0.75);
  const cs = tileLen / NS, ct = perim / NT;
  const feat = (ci: number, cj: number) => {
    const i = ((ci % NS) + NS) % NS, j = ((cj % NT) + NT) % NT;
    return [(ci + 0.15 + 0.7 * hash2(i, j, 1)) * cs, (cj + 0.15 + 0.7 * hash2(i, j, 2)) * ct];
  };
  const col = new Uint8Array(TW * TH * 4);
  const hr = new Uint8Array(TW * TH * 4);
  const D = 1.55; // thread hole distance from the seam (mm)
  const HW = 0.24; // thread half-width (mm)
  const segD = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
    return [Math.hypot(px - ax - dx * t, py - ay - dy * t), t];
  };
  for (let y = 0; y < TH; y++) {
    for (let x = 0; x < TW; x++) {
      const s = (x + 0.5) * su, t = (y + 0.5) * sv;
      let dt = t - ts;
      if (dt > perim / 2) dt -= perim;
      if (dt < -perim / 2) dt += perim;
      // grain: domed pebbles with creases between (worley F2-F1)
      const ci = Math.floor(s / cs), cj = Math.floor(t / ct);
      let f1 = 1e9, f2 = 1e9;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const [fx, fy] = feat(ci + a, cj + b);
          const dd = Math.hypot(s - fx, t - fy);
          if (dd < f1) {
            f2 = f1;
            f1 = dd;
          } else if (dd < f2) f2 = dd;
        }
      const peb = Math.sqrt(clamp((f2 - f1) / 0.32, 0, 1));
      let h = 0.16 * peb;
      let rough = LEATHER_ROUGH + LEATHER_ROUGH_CREASE * (1 - peb);
      let cr = LEATHER_SRGB[0], cg = LEATHER_SRGB[1], cb = LEATHER_SRGB[2];
      const mott = 0.94 + 0.12 * hash2(Math.floor(s / 3.1), Math.floor(t / 2.7), 5);
      cr *= mott * (0.9 + 0.1 * peb);
      cg *= mott * (0.9 + 0.1 * peb);
      cb *= mott * (0.9 + 0.1 * peb);
      // the seam: a groove where the two edges of the wrap meet, the edges puffed either side
      const groove = Math.exp(-((dt / 0.3) ** 2));
      const puff = Math.exp(-(((Math.abs(dt) - 1.0) / 0.75) ** 2));
      h += 0.28 * puff - 0.7 * groove;
      rough += 0.25 * groove;
      cr *= 1 - 0.55 * groove;
      cg *= 1 - 0.55 * groove;
      cb *= 1 - 0.55 * groove;
      // slanted cross stitch ("////"): each stitch, one thread over the seam from a hole on one side to the
      // next hole on the other, pulled a little into the leather at both ends
      const sl = s - Math.floor(s / pitch) * pitch;
      let th = 0, hole = 0, along = 0;
      for (const k of [-1, 0, 1]) {
        const s0 = k * pitch;
        const [dd, tt] = segD(sl, dt, s0, -D, s0 + pitch * 0.7, D);
        const hw = HW * (0.8 + 0.2 * Math.sin(Math.PI * tt));
        if (dd < hw) {
          const prof = Math.sqrt(1 - (dd / hw) ** 2);
          if (prof > th) {
            th = prof;
            along = tt;
          }
        }
        for (const [hs, side] of [[s0, -1], [s0 + pitch * 0.7, 1]]) {
          const dh = Math.hypot(sl - hs, dt - side * (D + 0.1));
          hole = Math.max(hole, clamp(1 - dh / 0.34, 0, 1));
        }
      }
      if (hole > 0) {
        h -= 0.45 * hole;
        cr *= 1 - 0.6 * hole;
        cg *= 1 - 0.6 * hole;
        cb *= 1 - 0.6 * hole;
      }
      if (th > 0) {
        // twisted thread: ridges across it
        const twist = 0.82 + 0.18 * Math.sin(along * 26);
        h = Math.max(h, 0.22 + 0.45 * th * twist * (0.75 + 0.25 * Math.sin(Math.PI * along)));
        const k = smoothstep(0.0, 0.35, th);
        const sh = 0.72 + 0.28 * th * twist;
        cr = mix(cr, THREAD_SRGB[0] * sh, k);
        cg = mix(cg, THREAD_SRGB[1] * sh, k);
        cb = mix(cb, THREAD_SRGB[2] * sh, k);
        rough = mix(rough, 0.6, k);
      }
      const o = (y * TW + x) * 4;
      col[o] = clamp(cr, 0, 255);
      col[o + 1] = clamp(cg, 0, 255);
      col[o + 2] = clamp(cb, 0, 255);
      col[o + 3] = 255;
      hr[o] = clamp((0.4 + 0.5 * h) * 255, 0, 255);
      hr[o + 1] = clamp(rough * 255, 0, 255);
      hr[o + 2] = 0;
      hr[o + 3] = 255;
    }
  }
  const mk = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(data, TW, TH, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(col, true), hr: mk(hr, false) };
}

function leatherMaterial() {
  const { map, hr } = leatherTextures();
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map,
    bumpMap: hr,
    bumpScale: 0.9,
    roughnessMap: hr,
    roughness: 1,
    metalness: 0,
    sheen: 0.35,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0.32, 0.24, 0.2),
    specularIntensity: LEATHER_SPEC,
    envMapIntensity: 0.55,
  });
}

// ---------------------------------------------------------------- a lathe with crisp profile corners
/**
 * Revolve a profile of [r, z] points about +Z. Corners sharper than
 * `smoothDeg` stay crisp (each profile segment has its own normals). The
 * profile runs front-to-back so the outward normal is (-dz, dr). Gives uv
 * (u round the axis, v along the profile in metres) and a circumferential
 * tangent (for an anisotropic, turned-metal brush).
 */
export function lathe(profile: [number, number][], segs = 160, smoothDeg = 28) {
  const n = profile.length - 1;
  const segN: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const dr = profile[i + 1][0] - profile[i][0], dz = profile[i + 1][1] - profile[i][1];
    const l = Math.hypot(dr, dz) || 1;
    segN.push([-dz / l, dr / l]);
  }
  const cosLim = Math.cos((smoothDeg * Math.PI) / 180);
  const endN = (i: number, end: 0 | 1): [number, number] => {
    const [nr, nz] = segN[i];
    const j = end === 0 ? i - 1 : i + 1;
    if (j < 0 || j >= n) return [nr, nz];
    const [mr, mz] = segN[j];
    if (nr * mr + nz * mz < cosLim) return [nr, nz];
    const r = nr + mr, z = nz + mz, l = Math.hypot(r, z) || 1;
    return [r / l, z / l];
  };
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], tan: number[] = [], idx: number[] = [];
  let vacc = 0;
  for (let i = 0; i < n; i++) {
    const base = pos.length / 3;
    const L = Math.hypot(profile[i + 1][0] - profile[i][0], profile[i + 1][1] - profile[i][1]);
    for (let e = 0; e < 2; e++) {
      const [r, z] = profile[i + e];
      const [nr, nz] = endN(i, e as 0 | 1);
      for (let k = 0; k <= segs; k++) {
        const a = (k / segs) * TAU;
        const ca = Math.cos(a), sa = Math.sin(a);
        pos.push(r * ca, r * sa, z);
        nrm.push(nr * ca, nr * sa, nz);
        uv.push(k / segs, vacc + e * L);
        tan.push(-sa, ca, 0, 1);
      }
    }
    vacc += L;
    const ring = segs + 1;
    for (let k = 0; k < segs; k++) {
      const A = base + k, B = base + ring + k, C = base + ring + k + 1, D = base + k + 1;
      idx.push(A, B, C, A, C, D);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('tangent', new THREE.Float32BufferAttribute(tan, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- materials
function brassMaterial(rough = 0.2, aniso = 0) {
  const m = new THREE.MeshPhysicalMaterial({ color: BRASS, metalness: 1, roughness: rough, envMapIntensity: 0.85 });
  if (aniso > 0) {
    m.anisotropy = aniso;
    m.anisotropyRotation = 0;
  }
  return m;
}
function lacquerMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: 0x0b0a0b, roughness: 0.32, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: LACQUER_ENV });
}
/** spokes: brushed brass on the broad faces, polished chamfers, slot walls and fillets */
function spokeMaterial() {
  const m = brassMaterial(0.2);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpN; varying vec3 vSpP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpN = normal; vSpP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpN; varying vec3 vSpP;')
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        {
          float flat_ = smoothstep(0.9, 0.97, abs(normalize(vSpN).z));
          // brushed along the spoke: fine streaks across it
          float st = fract(sin(floor(vSpP.y * 9000.0) * 91.7 + floor(vSpP.x * 260.0) * 3.1) * 43758.5);
          roughnessFactor = mix(0.09, 0.27 + 0.06 * st, flat_);
        }`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- spokes (SDF: chamfers, slot, fillets)
const HUB_ZC = -WHEEL.DISH - 0.0045;
const HUB_HZ = 0.0115;
function hubSDF(x: number, y: number, z: number) {
  const dr = Math.hypot(x, y) - WHEEL.HUB_R;
  const dz = Math.abs(z - HUB_ZC) - HUB_HZ;
  return Math.min(Math.max(dr, dz), 0) + Math.hypot(Math.max(dr, 0), Math.max(dz, 0));
}

/** one spoke along +X (spin frame with the spoke at angle 0) */
function spokeSDF(x: number, y: number, z: number) {
  const W = WHEEL;
  const x0 = W.HUB_R - 0.003, x1 = W.R;
  const L = x1 - x0;
  const u = clamp((x - x0) / L, 0, 1);
  const zc = -W.DISH * (1 - u);
  const w = 0.0112 - 0.0034 * u + 0.0058 * Math.exp(-u / 0.055) + 0.0032 * Math.exp(-(1 - u) / 0.03);
  const h = 0.0033 + 0.0014 * Math.exp(-u / 0.05);
  const c = 0.0011;
  const ly = Math.abs(y), lz = Math.abs(z - zc);
  let d = Math.max(ly - w, lz - h, (ly + lz - (w + h - c)) * Math.SQRT1_2);
  // the lightening slot (stadium), countersunk on both faces
  const xs0 = x0 + 0.25 * L, xs1 = x0 + 0.68 * L;
  const rs = 0.003 - 0.0007 * clamp((x - xs0) / (xs1 - xs0), 0, 1);
  const st = Math.hypot(Math.max(xs0 - x, 0, x - xs1), y) - rs;
  const ce = Math.max(0, c * 0.85 - (h - lz));
  d = Math.max(d, -(st - ce));
  d = Math.max(d, x0 - 0.006 - x);
  // fillet into the hub, keeping only what stands outside it
  const dh = hubSDF(x, y, z);
  d = smin(d, dh, 0.0065);
  d = Math.max(d, -(dh - 0.0003));
  // flare into the rim, keeping only what stands outside it (the plain oval: no grips near a spoke)
  const dr = ellipse2(Math.hypot(x, y) - W.R, z, W.A, W.B);
  d = smin(d, dr, 0.0042);
  d = Math.max(d, -(dr - 0.0003));
  return d;
}

/**
 * signed distance to the whole spinning part (rim, spokes, hub), spin frame:
 * the obstacle a gripping hand must not pass through
 */
export function wheelSDF(x: number, y: number, z: number) {
  let d = rimSDF(x, y, z);
  // spokes only matter inside the rim's inner edge and near the dish
  const r = Math.hypot(x, y);
  if (r > WHEEL.R + 0.004 || z > 0.03 || z < -WHEEL.DISH - 0.03) return d;
  for (const a of WHEEL.SPOKES) {
    const c = Math.cos(-a), s = Math.sin(-a);
    const lx = c * x - s * y, ly = s * x + c * y;
    if (lx < 0) continue;
    d = Math.min(d, spokeSDF(lx, ly, z));
  }
  return Math.min(d, hubSDF(x, y, z));
}

function spokeGeometry() {
  const W = WHEEL;
  return meshSDFBand(spokeSDF, { x: W.HUB_R - 0.006, y: -0.026, z: -W.DISH - 0.012 }, { x: W.R + 0.002, y: 0.026, z: 0.012 }, SPOKE_CELL);
}

// ---------------------------------------------------------------- the engraved medallion (compass rose in a beaded ring)
function medallionTextures() {
  const N = 512;
  const col = new Uint8Array(N * N * 4);
  const hr = new Uint8Array(N * N * 4);
  const segD = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  };
  const LINE = 0.016;
  const cut = (d: number, w = LINE) => 1 - smoothstep(w * 0.4, w, d);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N) * 2 - 1, y = ((j + 0.5) / N) * 2 - 1;
      const r = Math.hypot(x, y), a = Math.atan2(y, x);
      let c = 0; // 0 polished … 1 cut
      let hatch = 0;
      // outer rings and the bead ring
      c = Math.max(c, cut(Math.abs(r - 0.93)), cut(Math.abs(r - 0.72), 0.012));
      const beadA = (Math.round((a / TAU) * 48) / 48) * TAU;
      const bd = Math.hypot(x - 0.825 * Math.cos(beadA), y - 0.825 * Math.sin(beadA));
      c = Math.max(c, 1 - smoothstep(0.022, 0.034, bd));
      // a fine sunburst between the rings (guilloche)
      if (r > 0.735 && r < 0.785) {
        const fa = (a / TAU) * 144;
        c = Math.max(c, 0.55 * cut(Math.abs(fa - Math.floor(fa) - 0.5) * ((TAU * r) / 144), 0.006));
      }
      // compass rose: eight points, long on the cardinals
      if (r < 0.7) {
        const k = Math.round(a / (Math.PI / 4));
        const ak = k * (Math.PI / 4);
        const longP = ((k % 2) + 2) % 2 === 0;
        const R = longP ? 0.64 : 0.4;
        const rb = 0.13;
        const tip = [R * Math.cos(ak), R * Math.sin(ak)];
        const l = [rb * Math.cos(ak + Math.PI / 8), rb * Math.sin(ak + Math.PI / 8)];
        const rr = [rb * Math.cos(ak - Math.PI / 8), rb * Math.sin(ak - Math.PI / 8)];
        const e1 = segD(x, y, tip[0], tip[1], l[0], l[1]);
        const e2 = segD(x, y, tip[0], tip[1], rr[0], rr[1]);
        const e3 = segD(x, y, tip[0], tip[1], 0, 0);
        c = Math.max(c, cut(e1), cut(e2), cut(e3, 0.011));
        // inside the point's left half? (triangle tip, left base, centre)
        const side = (ax: number, ay: number, bx: number, by: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
        const s1 = side(tip[0], tip[1], l[0], l[1]), s2 = side(l[0], l[1], 0, 0), s3 = side(0, 0, tip[0], tip[1]);
        const inside = (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
        if (inside) {
          // one half of each point hatched (the engraver's shade), parallel to the point
          const px = Math.cos(ak), py = Math.sin(ak);
          const across = -x * py + y * px;
          const fh = across * 70;
          hatch = 0.75 * cut(Math.abs(fh - Math.floor(fh) - 0.5) / 70, 0.0045);
        }
      }
      c = Math.max(c, cut(Math.abs(r - 0.1)), r < 0.045 ? 1 : 0);
      const cc = Math.max(c, hatch);
      const o = (j * N + i) * 4;
      const v = 1 - 0.62 * cc;
      col[o] = 255 * v;
      col[o + 1] = 255 * v * 0.97;
      col[o + 2] = 255 * v * 0.92;
      col[o + 3] = 255;
      hr[o] = 255 * (1 - 0.85 * cc);
      hr[o + 1] = 255 * (0.12 + 0.42 * cc);
      hr[o + 3] = 255;
    }
  const mk = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(col, true), hr: mk(hr, false) };
}

// ---------------------------------------------------------------- assembly
export interface Wheel {
  /** put this where the wheel stands (origin = the foot on the table) */
  root: THREE.Group;
  /** the tilted wheel frame (non-spinning: the column hangs off it) */
  frame: THREE.Group;
  /** the spinning part (rim, spokes, hub); turn with spin.rotation.z (negative = clockwise to the driver) */
  spin: THREE.Group;
  /** every mesh, for shadow flags */
  meshes: THREE.Mesh[];
}

export function buildWheel(): Wheel {
  const W = WHEEL;
  const root = new THREE.Group();
  root.name = 'ay-wheel';
  const frame = new THREE.Group();
  frame.position.set(0, W.HEIGHT, 0);
  frame.rotation.x = -W.TILT;
  root.add(frame);
  const spin = new THREE.Group();
  frame.add(spin);
  const meshes: THREE.Mesh[] = [];
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => {
    const me = new THREE.Mesh(g, m);
    me.castShadow = true;
    me.receiveShadow = true;
    parent.add(me);
    meshes.push(me);
    return me;
  };
  // rim
  add(spin, rimGeometry(), leatherMaterial());
  // spokes
  const sg = spokeGeometry();
  const sm = spokeMaterial();
  for (const a of W.SPOKES) add(spin, sg, sm).rotation.z = a;
  // hub (turned brass), zH = the hub's reference plane
  const zH = -W.DISH;
  const turned = brassMaterial(0.24, 0.65);
  const hubProfile: [number, number][] = [
    [0.0281, 0.0085],
    [0.0306, 0.0085],
    [0.0309, 0.0082],
    [0.0311, 0.0068],
    [0.0351, 0.0046],
    [0.0359, 0.0038],
    [0.0362, 0.002],
    [0.0362, -0.0032],
    [0.0353, -0.0038],
    [0.0353, -0.0048],
    [0.0362, -0.0054],
    [0.0362, -0.0158],
    [0.0346, -0.0172],
    [0.026, -0.0186],
    [0.0168, -0.0189],
    [0.0148, -0.0198],
    [0.0148, -0.034],
    [0.0, -0.034],
  ].map(([r, z]) => [r, z + zH]);
  add(spin, lathe(hubProfile, 160), turned);
  // the lacquer horn ring (domed)
  const ringProfile: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const s = i / 14;
    const r = mix(0.0196, 0.0283, s);
    const z = 0.0086 + 0.0046 * Math.sin(Math.PI * Math.pow(s, 0.8)) + 0.0028 * (1 - s);
    ringProfile.push([r, z + zH]);
  }
  ringProfile.push([0.0284, 0.0084 + zH]);
  add(spin, lathe(ringProfile, 160, 40), lacquerMaterial());
  // brass bezel round the medallion
  const bezel: [number, number][] = [
    [0.0179, 0.0137],
    [0.0181, 0.0149],
    [0.0189, 0.0154],
    [0.0197, 0.0149],
    [0.0199, 0.0112],
  ].map(([r, z]) => [r, z + zH]);
  add(spin, lathe(bezel, 160, 35), brassMaterial(0.12, 0.4));
  // the engraved medallion
  const md = medallionTextures();
  const medMat = new THREE.MeshPhysicalMaterial({ color: BRASS, metalness: 1, roughness: 1, map: md.map, roughnessMap: md.hr, bumpMap: md.hr, bumpScale: 0.6, envMapIntensity: 0.85 });
  const med = add(spin, new THREE.CircleGeometry(0.0179, 96), medMat);
  med.position.z = zH + 0.0137;
  // the column on the wheel's axis (does not spin): brass collar, lacquer housing, brass end cap
  const zc = zH - 0.034;
  add(frame, lathe([[0.0, zc + 0.003], [0.0168, zc + 0.003], [0.0182, zc + 0.0015], [0.0182, zc - 0.006], [0.0172, zc - 0.007]], 96), brassMaterial(0.18, 0.5));
  const housing: [number, number][] = [
    [0.0172, zc - 0.007],
    [0.0205, zc - 0.012],
    [0.0222, zc - 0.03],
    [0.0228, zc - 0.075],
    [0.0224, zc - 0.098],
    [0.0, zc - 0.098],
  ];
  add(frame, lathe(housing, 96, 35), lacquerMaterial());
  const zEnd = zc - 0.098;
  add(frame, lathe([[0.0, zEnd + 0.002], [0.0236, zEnd + 0.002], [0.0242, zEnd - 0.002], [0.0242, zEnd - 0.008], [0.021, zEnd - 0.012], [0.0, zEnd - 0.013]], 96), brassMaterial(0.16, 0.5));
  // the knuckle under the column's end, then a turned post down to a turned foot (root frame, vertical)
  const kn = add(frame, new THREE.SphereGeometry(0.0145, 48, 24), brassMaterial(0.14));
  kn.position.set(0, -0.024, zEnd + 0.004);
  root.updateMatrixWorld(true);
  const knW = kn.getWorldPosition(new THREE.Vector3());
  const k0 = root.worldToLocal(knW.clone());
  const top = k0.y - 0.004;
  const postProfile: [number, number][] = [
    [0.0, top],
    [0.0075, top],
    [0.0085, top - 0.006],
    [0.0085, top - 0.02],
    [0.0106, top - 0.024],
    [0.0106, top - 0.03],
    [0.0085, top - 0.034],
    [0.0082, 0.06],
    [0.0108, 0.052],
    [0.0108, 0.046],
    [0.0, 0.046],
  ];
  // the post's profile runs down its axis: build it about +Z, then stand it up (z → y)
  const post = add(root, lathe(postProfile.map(([r, y]) => [r, y]), 64, 35).rotateX(-Math.PI / 2), brassMaterial(0.2, 0.55));
  post.position.set(k0.x, 0, k0.z);
  const footProfile: [number, number][] = [
    [0.0, 0.046],
    [0.0128, 0.046],
    [0.0145, 0.042],
    [0.0185, 0.034],
    [0.03, 0.026],
    [0.046, 0.021],
    [0.058, 0.017],
    [0.064, 0.0125],
    [0.066, 0.0105],
    [0.066, 0.004],
    [0.0645, 0.0],
    [0.0, 0.0],
  ];
  const foot = add(root, lathe(footProfile, 128, 30).rotateX(-Math.PI / 2), brassMaterial(0.22, 0.6));
  foot.position.set(k0.x, 0.001, k0.z);
  return { root, frame, spin, meshes };
}
