import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';
import { plaqueEnv } from '../../../heroes/qz-plaques.ts';
import { QZ } from '../palette.ts';
import { OUTRO } from '../copy.ts';

/**
 * THE UNLIT STUDIO (builder E, outro shot C "Imagine the ones we don't!"):
 * rows of empty exhibit plinths under canvas dust sheets, each with a manila
 * shipping tag on a string, a `?` hand-lettered on it in grease pencil,
 * running off past the edge of the set into the dark. Under the sheets are
 * shapes nobody can name (a crate, a jar, two things side by side): the
 * exhibits for the tricks we don't know. The book: "The true adversary will
 * hit us harder, in areas where we understand reality less."
 *
 * Style (docs/15-style-fidelity.md): the sheets are heavy cotton drop cloth: a
 * visible plain weave with slubs, grid creases from years folded in storage,
 * cone folds hanging from the corners, a double-folded hem with a stitch line,
 * dust settled grey on the tops. The tags are real manila: card fibre, clipped
 * corners, a reinforced eyelet patch, cotton string, each `?` in a different
 * hand; the nearest one also carries a red rubber stamp (OUTRO.plinthSub).
 *
 *   const dark = await DarkStudio.create(cin, { rows, cols, pitch })
 *   ctx.group.add(dark.group)          // origin: the near-left plinth, rows run along -z (house floor level)
 *   dark.update(t, { light, reveal, lamp })  // light 0..1 (multiplies everything), reveal 0..1 (rows come up
 *                                            //  near-first), lamp 0..1 (the one bare work bulb hanging over the rows)
 *   dark.tagAnchor(out?)                // world position of the nearest tag (for a HUD chip or a focus pull)
 */

/** something under the sheet: a crate-like box (rounded rect), or a jar (flat-topped cylinder) */
type Lump = { kind: 'box'; x: number; z: number; hx: number; hz: number; h: number; rot: number } | { kind: 'jar'; x: number; z: number; r: number; h: number };
/** a sheet over an unknown shape: its footprint half-sizes (m), plinth height, and what's under it */
interface Drape {
  hx: number;
  hz: number;
  h: number;
  lumps: Lump[];
  seed: number;
}

const DRAPES: Drape[] = [
  { hx: 0.42, hz: 0.42, h: 1.0, lumps: [{ kind: 'box', x: 0.02, z: -0.04, hx: 0.2, hz: 0.15, h: 0.34, rot: 0.3 }], seed: 1 },
  { hx: 0.36, hz: 0.36, h: 1.18, lumps: [{ kind: 'jar', x: 0, z: 0, r: 0.24, h: 0.42 }], seed: 2 },
  { hx: 0.58, hz: 0.4, h: 0.9, lumps: [{ kind: 'box', x: -0.22, z: 0.0, hx: 0.14, hz: 0.18, h: 0.46, rot: -0.2 }, { kind: 'jar', x: 0.24, z: 0.05, r: 0.13, h: 0.22 }], seed: 3 },
  { hx: 0.46, hz: 0.46, h: 1.05, lumps: [{ kind: 'box', x: 0.0, z: 0.0, hx: 0.3, hz: 0.24, h: 0.14, rot: 0.6 }, { kind: 'box', x: 0.05, z: 0.02, hx: 0.12, hz: 0.1, h: 0.36, rot: 0.1 }], seed: 4 },
];

/** the cloth: weave thread pitch, crease spacing (m); the hem band and stitch line (m from the edge) */
const CLOTH = { pitch: 0.0042, crease: 0.46, hem: 0.05, stitch: 0.032 };
/**
 * the storeroom's floor (sweep 7: the sheets floated on pure black): old sealed concrete, its albedo (linear), the
 * saw-cut joints' grid (m), the sheets' contact darkening (`aoNear` m: the tight line at the hem, `aoFar` m: the wide
 * falloff, `ao` the depth at the hem) and the dust that sheds round each one (`dust` m wide); the plane's extent
 * (group-local x0..x1, z0..z1)
 */
const FLOOR = { albedo: [0.05, 0.046, 0.042], joint: 3.05, ao: 0.82, aoNear: 0.05, aoFar: 0.32, dust: 0.38, x0: -6, x1: 22, z0: -26, z1: 7 };
/**
 * the work light: a bare bulb under an enamel reflector on a long cord (group-local, m). The shade makes it a cone
 * (`angle` from straight down, `penumbra`), and it casts the sheets' shadows (`shadow` map size, `soft` PCF radius)
 */
const BULB = { pos: new THREE.Vector3(1.75, 2.45, 1.3), power: 30, decay: 2, angle: 1.32, penumbra: 0.4, shadow: 2048, soft: 4 };
/**
 * THE STAGE'S SECRET (sweep 10 round 3, the critic's AAA gap 1: the punchline's prizes sat under flat grey storeroom
 * light): one warm theatre spot from high above the near rows (group-local `pos` → `target`, a narrow cone `angle` with
 * a wide soft edge `penumbra`), so the nearest sheets and their `?` tags sit in a pool that falls off into the dark and
 * the folds catch it from above. It takes over the shadows; the bare bulb stays as a dim practical (`bulb`: its own
 * short warm glow, no shadows), and the set's cold spill drops to `spill` of its level (outro.ts `WORK_LIGHT`).
 * `&qzsecret=0` on the studio URL shows the old wide bulb light.
 */
export const SECRET = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzsecret') !== '0',
  pos: new THREE.Vector3(2.7, 7.4, 2.2),
  target: new THREE.Vector3(2.45, 0.8, -0.2),
  color: 0xffd6a0,
  power: 620,
  angle: 0.21,
  penumbra: 0.85,
  bulb: { power: 0.8, distance: 2.6 },
  spill: 0.12,
};
/** faded spike marks taped on the floor where a plinth once stood: [instance, corner x, corner z (drape-local, ×hx/hz), yaw, colour 0 yellow / 1 white] */
const SPIKES: [number, number, number, number, number][] = [
  [0, -1.25, 1.3, 0.1, 0],
  [1, -1.3, 1.25, -0.05, 1],
  [6, -1.3, 1.3, 0.2, 0],
];
/** the tag's size (m): an oversize manila shipping tag */
const TAG = { w: 0.17, h: 0.33 };

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** a dust sheet as a parametric surface: θ round the footprint, s from the top centre out and down to the floor */
function drapeGeometry(d: Drape) {
  const NT = 140;
  const NS = 52;
  const pos: number[] = [];
  const toHem: number[] = [];
  const idx: number[] = [];
  const foot = (th: number) => {
    const c = Math.cos(th);
    const s = Math.sin(th);
    const p = 5;
    return 1 / Math.pow(Math.pow(Math.abs(c) / d.hx, p) + Math.pow(Math.abs(s) / d.hz, p), 1 / p);
  };
  const TENT = 0.13;
  const capH = (x: number, z: number) => {
    let y = d.h;
    for (const L of d.lumps) {
      let sd: number;
      if (L.kind === 'box') {
        const c = Math.cos(L.rot);
        const s = Math.sin(L.rot);
        const lx = (x - L.x) * c + (z - L.z) * s;
        const lz = -(x - L.x) * s + (z - L.z) * c;
        const qx = Math.abs(lx) - L.hx + 0.03;
        const qz = Math.abs(lz) - L.hz + 0.03;
        sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 0.03;
      } else sd = Math.hypot(x - L.x, z - L.z) - L.r;
      const k = 1 - Math.min(1, Math.max(0, sd / TENT));
      const shoulder = sd < 0 ? 1 : k * k * (3 - 2 * k) * 0.9 + 0.1 * k;
      y = Math.max(y, d.h + L.h * shoulder - (sd < 0 ? 0.01 * Math.sin(Math.min(1, -sd / 0.1) * Math.PI) : 0));
    }
    return y;
  };
  const sTop = 0.42;
  const skirt = d.h + 0.06;
  const P: THREE.Vector3[] = [];
  for (let j = 0; j <= NS; j++) {
    const s = j / NS;
    for (let i = 0; i <= NT; i++) {
      const th = (i / NT) * Math.PI * 2;
      const R = foot(th);
      // the corners (where the footprint's diagonal meets the edge) hang in deep cones; the flats hang straighter
      const corner = Math.pow(Math.abs(Math.sin(2 * th)), 3);
      let x: number;
      let y: number;
      let z: number;
      if (s <= sTop) {
        const k = s / sTop;
        const r = R * k * 0.98;
        x = Math.cos(th) * r;
        z = Math.sin(th) * r;
        y = capH(x, z) - 0.012 * Math.sin(k * Math.PI) * (1 - k);
      } else {
        const k = (s - sTop) / (1 - sTop);
        const edge = Math.min(1, k / 0.08);
        const drop = Math.max(0, k - 0.08) / 0.92;
        const amp = 0.45 + 1.1 * corner;
        const fold =
          drop ** 1.25 *
          amp *
          (0.03 * Math.sin(th * 9 + d.seed * 2.1 + drop * 1.5) + 0.02 * Math.sin(th * 17 + d.seed * 5.3) + 0.01 * Math.sin(th * 31 + d.seed));
        const r = R * (0.98 + 0.05 * Math.sin(edge * Math.PI * 0.5)) + (0.05 + 0.06 * corner) * drop * drop + fold;
        x = Math.cos(th) * r;
        z = Math.sin(th) * r;
        y = d.h - 0.035 * (1 - Math.cos(edge * Math.PI * 0.5)) - drop * (skirt - 0.01);
        if (y < 0.004) y = 0.004 + 0.006 * Math.abs(Math.sin(th * 7 + d.seed));
      }
      P.push(new THREE.Vector3(x, y, z));
      pos.push(x, y, z);
    }
  }
  // uv in METRES along the cloth: u round the footprint (at the top edge), v the path length from the top centre
  const uv = new Float32Array((NS + 1) * (NT + 1) * 2);
  const vlen = new Float32Array((NS + 1) * (NT + 1));
  for (let i = 0; i <= NT; i++)
    for (let j = 1; j <= NS; j++) vlen[j * (NT + 1) + i] = vlen[(j - 1) * (NT + 1) + i] + P[j * (NT + 1) + i].distanceTo(P[(j - 1) * (NT + 1) + i]);
  const jTop = Math.round(sTop * NS);
  let ulen = 0;
  const uAt: number[] = [0];
  for (let i = 1; i <= NT; i++) {
    ulen += P[jTop * (NT + 1) + i].distanceTo(P[jTop * (NT + 1) + i - 1]);
    uAt.push(ulen);
  }
  for (let j = 0; j <= NS; j++)
    for (let i = 0; i <= NT; i++) {
      const a = j * (NT + 1) + i;
      uv[a * 2] = uAt[i];
      uv[a * 2 + 1] = vlen[a];
      toHem.push(vlen[NS * (NT + 1) + i] - vlen[a]);
    }
  for (let j = 0; j < NS; j++)
    for (let i = 0; i < NT; i++) {
      const a = j * (NT + 1) + i;
      const b = a + NT + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('toHem', new THREE.Float32BufferAttribute(toHem, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  // wind it outward (the top's normals up), so the shadow pass can draw only the sides turned away from the bulb
  // (shadowSide BackSide): a one-surface cloth drawn both ways shadowed its own lit face
  if (g.getAttribute('normal').getY(NT + 2) < 0) {
    for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

// ---------------------------------------------------------------- the manila tag
/** a hand-lettered `?` in grease pencil: a Catmull-Rom hook and stem with marker pressure, a dot; each seed a different hand */
function handQuestion(c: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, seed: number) {
  const j = (k: number, a: number) => (h1(seed * 31.7 + k) - 0.5) * a;
  const pts: [number, number][] = [
    [0.2 + j(1, 0.06), 0.3 + j(2, 0.05)],
    [0.3 + j(3, 0.04), 0.13 + j(4, 0.04)],
    [0.55 + j(5, 0.04), 0.06 + j(6, 0.03)],
    [0.78 + j(7, 0.05), 0.2 + j(8, 0.04)],
    [0.72 + j(9, 0.05), 0.4 + j(10, 0.04)],
    [0.52 + j(11, 0.05), 0.52 + j(12, 0.03)],
    [0.5 + j(13, 0.04), 0.7 + j(14, 0.03)],
  ];
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x0 + x * w, y0 + y * h, 0)), false, 'centripetal');
  const N = 220;
  const base = w * 0.075;
  const slant = j(20, 0.2);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const p = curve.getPoint(u);
      // pressure: lands lightly, presses through the curve, lifts off at the end of the stem
      const pr = Math.min(1, u / 0.06) * (1 - 0.55 * Math.max(0, (u - 0.85) / 0.15)) * (0.85 + 0.25 * Math.sin(u * 9 + seed));
      const r = base * (0.55 + 0.6 * pr) * (pass === 0 ? 1.35 : 1);
      // grease pencil skips over the card's tooth: a few dry gaps
      if (pass === 1 && h1(seed * 3.1 + i * 0.37) > 0.93) continue;
      c.globalAlpha = pass === 0 ? 0.08 : 0.9;
      c.beginPath();
      c.ellipse(p.x + slant * (p.y - y0), p.y, r, r * 0.86, 0.5, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the dot: a dab, slightly oval
  const dx = x0 + (0.5 + j(30, 0.06)) * w + slant * 0.86 * h;
  const dy = y0 + (0.87 + j(31, 0.03)) * h;
  c.globalAlpha = 0.9;
  c.beginPath();
  c.ellipse(dx, dy, base * 1.15, base * 1.0, j(32, 1.0), 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
}

/** the tag's face (colour, with alpha = the tag's die-cut shape) */
async function tagTexture(seed: number, stamp: string | null, id: string) {
  await loadCanvasFonts();
  const W = 300;
  const H = Math.round((W * TAG.h) / TAG.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // the die-cut shape: clipped corners at the eyelet end (top)
  const cut = W * 0.2;
  c.beginPath();
  c.moveTo(cut, 0);
  c.lineTo(W - cut, 0);
  c.lineTo(W, cut);
  c.lineTo(W, H);
  c.lineTo(0, H);
  c.lineTo(0, cut);
  c.closePath();
  c.save();
  c.clip();
  // manila card: warm buff with fibre and a little grime toward the edges
  c.fillStyle = '#D7B878';
  c.fillRect(0, 0, W, H);
  const img = c.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const fib = (h1(x * 0.13 + y * 7.7 + seed) - 0.5) * 18 + (h1(Math.floor(x / 3) * 1.7 + y * 0.21 + seed) - 0.5) * 10;
      const ed = Math.min(x, W - x, H - y) / (W * 0.12);
      const grime = ed < 1 ? (1 - ed) * 26 : 0;
      img.data[i] = Math.max(0, img.data[i] + fib - grime);
      img.data[i + 1] = Math.max(0, img.data[i + 1] + fib - grime * 1.1);
      img.data[i + 2] = Math.max(0, img.data[i + 2] + fib * 0.8 - grime * 1.2);
    }
  c.putImageData(img, 0, 0);
  // the reinforced eyelet patch and its hole
  c.fillStyle = '#C49F5C';
  c.beginPath();
  c.arc(W / 2, W * 0.24, W * 0.13, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(80,55,20,0.5)';
  c.lineWidth = 2;
  c.stroke();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  c.arc(W / 2, W * 0.24, W * 0.055, 0, Math.PI * 2);
  c.fill();
  c.globalCompositeOperation = 'source-over';
  // the `?`, in this tag's hand
  c.fillStyle = '#16120E';
  const qTop = stamp ? H * 0.27 : H * 0.33;
  const qH = stamp ? H * 0.42 : H * 0.55;
  handQuestion(c, W * 0.14, qTop, W * 0.72, qH, seed);
  if (stamp) {
    // a red rubber stamp across the foot, a little crooked, uneven ink
    c.save();
    c.translate(W / 2, H * 0.84);
    c.rotate(-0.07 + (h1(seed) - 0.5) * 0.04);
    const bw = W * 0.86;
    const bh = H * 0.13;
    c.strokeStyle = 'rgba(176,30,20,0.85)';
    c.lineWidth = 4;
    c.strokeRect(-bw / 2, -bh / 2, bw, bh);
    c.fillStyle = 'rgba(176,30,20,0.85)';
    const r = fitText(c, stamp, { x: -bw / 2, y: -bh / 2, w: bw, h: bh }, { id: `quiz/outro/tag-stamp/${id}`, family: CF.display, weight: 400, maxSize: bh * 0.7, minSize: 10, upper: true, tracking: 0.06, maxLines: 2, padding: 6 });
    drawFitted(c, r);
    c.restore();
    // the stamp's starved ink: knock out speckles
    const im = c.getImageData(0, 0, W, H);
    for (let i = 0; i < W * H; i++) {
      const p = i * 4;
      const red = im.data[p] > im.data[p + 1] + 60;
      if (red && h1(i * 0.731 + seed) > 0.8) {
        im.data[p] = 205;
        im.data[p + 1] = 175;
        im.data[p + 2] = 115;
      }
    }
    c.putImageData(im, 0, 0);
  }
  c.restore();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** a slightly curled card */
function tagGeometry() {
  const g = new THREE.PlaneGeometry(TAG.w, TAG.h, 6, 10);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (TAG.w / 2);
    const y = p.getY(i) / (TAG.h / 2);
    p.setZ(i, 0.008 * x * x + 0.006 * (1 - y) * (1 - y) * 0.25);
  }
  g.computeVertexNormals();
  return g;
}

const CLOTH_GLSL = /* glsl */ `
  // plain-weave canvas with slubs, grid creases from storage, and the hem's fold and stitch
  float clothH(vec2 m, float toHem){
    float p = ${CLOTH.pitch.toFixed(4)};
    float wx = sin(6.2832 * m.x / p);
    float wy = sin(6.2832 * m.y / p);
    float slubX = 0.6 + 0.8 * fract(sin(floor(m.y / p) * 12.9898) * 43758.5453);
    float slubY = 0.6 + 0.8 * fract(sin(floor(m.x / p) * 78.233) * 43758.5453);
    float weave = (wx * step(0.0, wy) * slubX + wy * step(0.0, -wx) * slubY) * 0.5;
    // fade the weave out where it would alias (thread pitch under ~2 px)
    float fw = max(fwidth(m.x), fwidth(m.y));
    weave *= 1.0 - smoothstep(p * 0.25, p * 0.6, fw);
    // storage creases: alternating ridges and valleys on a grid
    float cs = ${CLOTH.crease.toFixed(3)};
    // the creases wander a little (it was folded by hand)
    vec2 g = (m + 0.035 * vec2(sin(m.y * 3.1 + 1.3), sin(m.x * 2.7 + 0.4))) / cs;
    vec2 dg = abs(fract(g + 0.5) - 0.5) * cs;
    float sgn = mod(floor(g.x + 0.5), 2.0) < 1.0 ? 1.0 : -1.0;
    float creaseU = exp(-pow(dg.x / 0.012, 2.0)) * sgn;
    float creaseV = exp(-pow(dg.y / 0.014, 2.0)) * (mod(floor(g.y + 0.5), 2.0) < 1.0 ? -1.0 : 1.0);
    float crease = (creaseU + creaseV) * 0.0013;
    // the hem: a double-fold band (a step up) and a running stitch
    float hem = smoothstep(${CLOTH.hem.toFixed(3)} + 0.004, ${CLOTH.hem.toFixed(3)}, toHem) * 0.0016;
    float stitchLine = exp(-pow((toHem - ${CLOTH.stitch.toFixed(3)}) / 0.0016, 2.0));
    float dash = step(0.45, fract(m.x / 0.008));
    float stitch = -stitchLine * dash * 0.0012;
    return weave * 0.00045 + crease + hem + stitch;
  }
  vec3 clothPerturb(vec3 pos, vec3 n, float H){
    vec3 dpx = dFdx(pos), dpy = dFdy(pos);
    float dhx = dFdx(H), dhy = dFdy(H);
    vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
    float det = dot(dpx, r1);
    vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
    return normalize(abs(det) * n - grad);
  }
`;

/** the most sheets the floor's contact shader takes */
const MAX_DRAPES = 48;

const FLOOR_GLSL = /* glsl */ `
  uniform vec4 uDr[${MAX_DRAPES}];
  uniform vec4 uDk[${MAX_DRAPES}];
  uniform int uDn;
  uniform vec4 uSpk[${SPIKES.length}];
  varying vec2 vFl;
  float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * fn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
  // distance (m, outside > 0) from the floor point q to sheet i's hem: the drape's own superellipse footprint, its flare
  // and its hanging folds at the hem (drapeGeometry at drop 1), in the sheet's frame (position, yaw, scale)
  float hemD(vec2 q, vec4 di, vec4 dk){
    vec2 d = q - di.xy;
    if (dot(d, d) > 4.0) return 9.0;
    float c = cos(di.z), s = sin(di.z);
    vec2 l = vec2(c * d.x - s * d.y, s * d.x + c * d.y) / di.w;
    float th = atan(l.y, l.x);
    float R = 1.0 / pow(pow(abs(cos(th)) / dk.x, 5.0) + pow(abs(sin(th)) / dk.y, 5.0), 0.2);
    float corner = pow(abs(sin(2.0 * th)), 3.0);
    float amp = 0.45 + 1.1 * corner;
    float fold = amp * (0.03 * sin(th * 9.0 + dk.z * 2.1 + 1.5) + 0.02 * sin(th * 17.0 + dk.z * 5.3) + 0.01 * sin(th * 31.0 + dk.z));
    return (length(l) - (R * 1.03 + 0.05 + 0.06 * corner + fold)) * di.w;
  }
  // the floor: albedo (rgb) and roughness (a); occ: the sheets' contact darkening; hgt: the bump
  vec4 floorLook(vec2 p, out float occ, out float hgt){
    float fw = max(fwidth(p.x), fwidth(p.y));
    // concrete: broad mottling from the pour, trowel streaks, aggregate grain
    float mot = fbm(p * 0.55 + 4.0);
    float streak = fbm(vec2(p.x * 0.35 + p.y * 0.2, p.y * 2.6 - p.x * 0.4));
    float grain = fn(p * 260.0) * (1.0 - smoothstep(0.002, 0.006, fw));
    vec3 col = vec3(${FLOOR.albedo.map((v) => v.toFixed(3)).join(', ')});
    col *= 0.7 + 0.6 * mot;
    col *= 0.92 + 0.16 * streak;
    float spk = step(0.985, fh(floor(p * 180.0))) * (1.0 - smoothstep(0.003, 0.008, fw));
    col = mix(col, col * 1.7, spk * 0.6);
    // old stains (water, oil) and a sheen where feet wore it smooth
    float stain = smoothstep(0.6, 0.72, fbm(p * 0.22 + 9.0));
    col *= 1.0 - 0.32 * stain;
    float rough = 0.58 - 0.14 * stain + 0.1 * (grain - 0.5) + 0.12 * (streak - 0.5);
    // saw-cut joints: a dark groove with chipped edges
    vec2 jg = abs(fract(p / ${FLOOR.joint.toFixed(2)} + 0.5) - 0.5) * ${FLOOR.joint.toFixed(2)};
    float jw = 0.004 + 0.003 * fn(p * 18.0);
    float joint = 1.0 - smoothstep(jw, jw + max(0.003, fw), min(jg.x, jg.y));
    col *= 1.0 - 0.45 * joint;
    hgt = -0.004 * joint + 0.0004 * grain + 0.0008 * streak;
    // the sheets: dark where the cloth meets the floor, a pale skirt of dust that fell off them
    occ = 1.0;
    float dust = 0.0;
    for (int i = 0; i < ${MAX_DRAPES}; i++){
      if (i >= uDn) break;
      float d = hemD(p, uDr[i], uDk[i]);
      if (d > 1.2) continue;
      float a = d < 0.0 ? ${FLOOR.ao.toFixed(2)} : ${FLOOR.ao.toFixed(2)} * (0.62 * exp(-d / ${FLOOR.aoNear.toFixed(3)}) + 0.38 * exp(-d / ${FLOOR.aoFar.toFixed(3)}));
      occ *= 1.0 - a;
      dust = max(dust, smoothstep(${FLOOR.dust.toFixed(2)}, 0.03, d) * step(0.0, d));
    }
    float dn = fbm(p * 7.0 + 2.0);
    dust *= 0.35 + 0.65 * dn;
    col = mix(col, vec3(0.2, 0.19, 0.175), dust * 0.55);
    rough = mix(rough, 0.95, dust);
    // faded spike tape (a plinth's old mark): a 48 mm L, worn through in places
    for (int i = 0; i < ${SPIKES.length}; i++){
      vec4 s = uSpk[i];
      vec2 d = p - s.xy;
      float c = cos(s.z), sn = sin(s.z);
      vec2 l = vec2(c * d.x - sn * d.y, sn * d.x + c * d.y);
      float legA = step(0.0, l.x) * step(l.x, 0.3) * step(0.0, l.y) * step(l.y, 0.048);
      float legB = step(0.0, l.y) * step(l.y, 0.3) * step(0.0, l.x) * step(l.x, 0.048);
      float tape = max(legA, legB) * smoothstep(0.25, 0.55, fn(l * 60.0 + s.xy * 7.0) * 0.6 + fbm(l * 9.0 + 1.0) * 0.6);
      vec3 tc = s.w < 0.5 ? vec3(0.3, 0.2, 0.03) : vec3(0.22, 0.21, 0.19);
      col = mix(col, tc * (0.75 + 0.25 * dn), tape * 0.5);
      rough = mix(rough, 0.6, tape);
      hgt += 0.0003 * tape;
    }
    return vec4(col, rough);
  }
`;

export interface DarkOpts {
  rows?: number;
  cols?: number;
  /** spacing between plinths (m) */
  pitch?: number;
}

export class DarkStudio {
  readonly group = new THREE.Group();
  private fade = { uLight: { value: 1 }, uReveal: { value: 1 }, uNear: { value: new THREE.Vector3() }, uSpan: { value: 20 } };
  private nearTag = new THREE.Object3D();
  private lamp!: THREE.SpotLight;
  private glow: THREE.PointLight | null = null;
  private bulbMat!: THREE.MeshBasicMaterial;
  private shadeIn!: THREE.MeshStandardMaterial;
  private floor!: THREE.Mesh;
  private constructor(readonly cin: Cinema) {}

  static async create(cin: Cinema, o: DarkOpts = {}) {
    const d = new DarkStudio(cin);
    await d.build(o);
    return d;
  }

  private async build(o: DarkOpts) {
    const cin = this.cin;
    const env = plaqueEnv(cin.renderer);
    const rows = o.rows ?? 6;
    const cols = o.cols ?? 5;
    const pitch = o.pitch ?? 2.3;
    this.fade.uSpan.value = rows * pitch * 1.25;
    const fade = this.fade;
    const FADE = /* glsl */ `
      {
        float d = length(vDkW.xz - uNear.xz) / uSpan;
        float vis = (1.0 - smoothstep(0.0, 1.0, d)) * smoothstep(d - 0.15, d + 0.05, uReveal * 1.2);
        gl_FragColor.rgb *= vis * uLight;
      }`;
    // the sheet material: one per drape variant (dust tone varies a little per variant)
    const sheetMat = (tone: number) => {
      const m = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(QZ.cream).multiplyScalar(tone),
        roughness: 0.95,
        sheen: 0.6,
        sheenRoughness: 0.8,
        sheenColor: new THREE.Color(0xfff1d8).multiplyScalar(0.6),
        envMap: env,
        envMapIntensity: 0.1,
        side: THREE.DoubleSide,
        shadowSide: THREE.BackSide,
      });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, fade);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float toHem; varying float vToHem; varying vec2 vClM; varying vec3 vDkW; varying vec3 vDkN;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\nvClM = uv; vToHem = toHem;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvDkW = (modelMatrix * vec4(transformed, 1.0)).xyz; vDkN = normalize(mat3(modelMatrix) * objectNormal);');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying float vToHem; varying vec2 vClM; varying vec3 vDkW; varying vec3 vDkN; uniform float uLight, uReveal, uSpan; uniform vec3 uNear;\n${CLOTH_GLSL}`)
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            // dust settles on the tops: grey and flat (the tops face the bulb: clean cream there glowed into an orange
            // haze under the grade's bloom)
            float up = smoothstep(0.55, 0.95, vDkN.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.228, 0.205), up * 0.75);
            // grime toward the hem where it drags on the floor
            diffuseColor.rgb *= 1.0 - 0.25 * smoothstep(0.25, 0.0, vToHem);`,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
            normal = clothPerturb(-vViewPosition, normal, clothH(vClM, vToHem));`,
          )
          .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${FADE}`);
      };
      return m;
    };
    const geos = DRAPES.map(drapeGeometry);
    const mats = DRAPES.map((_, k) => sheetMat(0.38 + 0.05 * k));
    const tagGeo = tagGeometry();
    const tagFaces = await Promise.all([0, 1, 2, 3, 4, 5].map((k) => tagTexture(k + 1, null, `q${k}`)));
    const tagFirst = await tagTexture(11, OUTRO.plinthSub, 'first');
    const tagMat = (map: THREE.Texture) => {
      const m = new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.15 });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, fade);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDkW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvDkW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vDkW; uniform float uLight, uReveal, uSpan; uniform vec3 uNear;')
          .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${FADE}`);
      };
      return m;
    };
    const tagMats = tagFaces.map(tagMat);
    const firstMat = tagMat(tagFirst);
    const stringMat = new THREE.MeshStandardMaterial({ color: 0xd8cfbd, roughness: 0.9, envMap: env, envMapIntensity: 0.1 });
    // the floor's contact shader: each sheet's (x, z, yaw, scale) and its drape's (hx, hz, seed)
    const dr: THREE.Vector4[] = [];
    const dk: THREE.Vector4[] = [];
    let n = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const k = (r * 7 + c * 3) % DRAPES.length;
        const d = DRAPES[k];
        const sheet = new THREE.Mesh(geos[k], mats[k]);
        const x = c * pitch + (h1(n * 1.7) - 0.5) * 0.5 + (r % 2) * pitch * 0.5;
        const z = -r * pitch + (h1(n * 2.9) - 0.5) * 0.4;
        sheet.position.set(x, 0, z);
        sheet.rotation.y = (h1(n * 4.1) - 0.5) * 0.5;
        const sc = 0.92 + 0.18 * h1(n * 5.3);
        sheet.scale.setScalar(sc);
        sheet.castShadow = true;
        sheet.receiveShadow = true;
        this.group.add(sheet);
        if (dr.length < MAX_DRAPES) {
          dr.push(new THREE.Vector4(x, z, sheet.rotation.y, sc));
          dk.push(new THREE.Vector4(d.hx, d.hz, d.seed, 0));
        }
        // the tag hangs on a short loop of cotton string pinned through the sheet at the top front edge
        const first = r === 0 && c === 0;
        const hang = new THREE.Group();
        const fz = d.hz + 0.035;
        hang.position.set(0.06 * (h1(n * 6.7) - 0.5), d.h - 0.03, fz);
        const tag = new THREE.Mesh(tagGeo, first ? firstMat : tagMats[n % tagMats.length]);
        const drop = 0.07;
        tag.position.set(0, -drop - TAG.h / 2 + 0.03, 0.008);
        // (it takes the bulb's shadows like its sheet: unshadowed, a tag glowed on a sheet standing in the dark)
        // (under the high spot a tag's shadow fell as a long grey streak down the sheet, read as a stain)
        tag.castShadow = !SECRET.on;
        tag.receiveShadow = true;
        const tilt = (h1(n * 9.1) - 0.5) * 0.22;
        const pivot = new THREE.Group();
        pivot.rotation.set(-0.05, (h1(n * 8.3) - 0.5) * 0.3, tilt);
        pivot.add(tag);
        // two strands from the pin to the eyelet
        for (const sx of [-1, 1]) {
          const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, drop + 0.02, 4), stringMat);
          s.position.set(sx * 0.006, -drop / 2, 0.006);
          s.rotation.z = sx * 0.08;
          pivot.add(s);
        }
        hang.add(pivot);
        sheet.add(hang);
        if (first) tag.add(this.nearTag);
        n++;
      }
    this.buildFloor(env, dr, dk);
    // the work light: one bare bulb under an enamel reflector on a long cord, hanging in front of the first row, high
    // (the only light here): it lights the tags' faces (the tags hang on the plinths' +z sides) and, because the shade
    // makes it a cone, it throws the sheets' shadows on the floor
    cin.renderer.shadowMap.enabled = true;
    const B = BULB.pos;
    this.lamp = SECRET.on
      ? new THREE.SpotLight(SECRET.color, 0, 40, SECRET.angle, SECRET.penumbra, BULB.decay)
      : new THREE.SpotLight(0xffe0b0, 0, 30, BULB.angle, BULB.penumbra, BULB.decay);
    this.lamp.position.copy(SECRET.on ? SECRET.pos : B);
    if (SECRET.on) this.lamp.target.position.copy(SECRET.target);
    else this.lamp.target.position.set(B.x, 0, B.z);
    if (SECRET.on) {
      // the bare bulb, now only a practical: a short warm glow on the shade and the sheets' tops right under it
      this.glow = new THREE.PointLight(0xffe0b0, 0, SECRET.bulb.distance, 2);
      this.glow.position.set(B.x, B.y - 0.06, B.z);
      this.group.add(this.glow);
    }
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(BULB.shadow, BULB.shadow);
    this.lamp.shadow.camera.near = 0.15;
    this.lamp.shadow.camera.far = 30;
    this.lamp.shadow.bias = -0.0004;
    this.lamp.shadow.normalBias = 0.02;
    this.lamp.shadow.radius = BULB.soft;
    this.lamp.visible = false;
    this.group.add(this.lamp, this.lamp.target);
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe0b0, toneMapped: false });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), this.bulbMat);
    bulb.scale.set(1, 1.25, 1);
    bulb.position.set(B.x, B.y - 0.005, B.z);
    // the reflector: a pressed-steel dome, dark green enamel outside, white enamel inside (lit by the bulb), a rolled lip
    const prof = [
      [0.028, 0.2], [0.03, 0.15], [0.045, 0.13], [0.08, 0.105], [0.125, 0.07], [0.17, 0.035], [0.205, 0.012], [0.222, 0.0], [0.228, -0.006],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const shadeGeo = new THREE.LatheGeometry(prof, 48);
    const shadeOut = new THREE.MeshStandardMaterial({ color: 0x1f2a22, roughness: 0.35, metalness: 0.1, side: THREE.FrontSide, envMap: env, envMapIntensity: 0.5 });
    this.shadeIn = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.4, side: THREE.BackSide, emissive: 0xffd9a0, emissiveIntensity: 0, envMap: env, envMapIntensity: 0.2 });
    const shadeA = new THREE.Mesh(shadeGeo, shadeOut);
    const shadeB = new THREE.Mesh(shadeGeo, this.shadeIn);
    for (const m of [shadeA, shadeB]) m.position.set(B.x, B.y + 0.02, B.z);
    // the porcelain socket and the cord up into the dark
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.07, 16), new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.5, envMap: env, envMapIntensity: 0.3 }));
    socket.position.set(B.x, B.y + 0.075, B.z);
    const wire = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6, metalness: 0.6, envMap: env, envMapIntensity: 0.3 });
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 12, 6), wire);
    cord.position.set(B.x, B.y + 6.2, B.z);
    for (const m of [bulb, shadeA, shadeB, socket, cord]) m.castShadow = false;
    this.group.add(bulb, shadeA, shadeB, socket, cord);
  }

  /** the storeroom floor under the rows: concrete with joints, stains, dust and the sheets' contact (FLOOR) */
  private buildFloor(env: THREE.Texture, dr: THREE.Vector4[], dk: THREE.Vector4[]) {
    const F = FLOOR;
    const w = F.x1 - F.x0;
    const d = F.z1 - F.z0;
    const cx = (F.x0 + F.x1) / 2;
    const cz = (F.z0 + F.z1) / 2;
    const pad = (a: THREE.Vector4[]) => [...a, ...Array.from({ length: MAX_DRAPES - a.length }, () => new THREE.Vector4(0, 0, 0, 1))];
    const spk = SPIKES.map(([i, ux, uz, yaw, col]) => {
      const di = dr[i] ?? new THREE.Vector4(0, 0, 0, 1);
      const ki = dk[i] ?? new THREE.Vector4(0.4, 0.4, 0, 0);
      const lx = ux * ki.x * di.w;
      const lz = uz * ki.y * di.w;
      const c = Math.cos(di.z);
      const s = Math.sin(di.z);
      return new THREE.Vector4(di.x + c * lx + s * lz, di.y - s * lx + c * lz, di.z + yaw, col);
    });
    const uni = { uDr: { value: pad(dr) }, uDk: { value: pad(dk) }, uDn: { value: dr.length }, uSpk: { value: spk }, uFlC: { value: new THREE.Vector2(cx, cz) } };
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0, envMap: env, envMapIntensity: 0.06 });
    const fade = this.fade;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, fade, uni);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uFlC; varying vec2 vFl; varying vec3 vDkW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFl = vec2(uFlC.x + position.x, uFlC.y - position.y); vDkW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vDkW; uniform float uLight, uReveal, uSpan; uniform vec3 uNear;\n${CLOTH_GLSL}\n${FLOOR_GLSL}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float flOcc, flH;
          vec4 flLook = floorLook(vFl, flOcc, flH);
          diffuseColor.rgb = flLook.rgb * flOcc;`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = flLook.a;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = clothPerturb(-vViewPosition, normal, flH);')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= flOcc; reflectedLight.indirectSpecular *= mix(1.0, flOcc, 0.7);')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n{
          float d = length(vDkW.xz - uNear.xz) / uSpan;
          float vis = (1.0 - smoothstep(0.0, 1.0, d)) * smoothstep(d - 0.15, d + 0.05, uReveal * 1.2);
          gl_FragColor.rgb *= vis * uLight;
        }`);
    };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1), m);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    floor.visible = false;
    this.floor = floor;
    this.group.add(floor);
  }

  /** light 0..1 (multiplies everything), reveal 0..1 (rows come up out of the dark, nearest first) */
  update(t: number, o: { light?: number; reveal?: number; lamp?: number } = {}) {
    // the bare bulb: a tired filament with a faint flicker
    const lamp = (o.lamp ?? 0) * (0.92 + 0.08 * Math.sin(t * 23.0) * Math.sin(t * 7.1));
    // (the theatre spot is steady; only the bare bulb flickers)
    this.lamp.intensity = SECRET.on ? SECRET.power * (o.lamp ?? 0) : BULB.power * lamp;
    // the light, its shadow pass and the floor exist only while the storeroom is on screen
    const on = (o.light ?? 1) > 0.001;
    this.lamp.visible = on && lamp > 0.001;
    if (this.glow) {
      this.glow.intensity = SECRET.bulb.power * lamp;
      this.glow.visible = this.lamp.visible;
    }
    this.floor.visible = on;
    this.bulbMat.color.setRGB(1, 0.88, 0.69).multiplyScalar(0.05 + 6 * lamp);
    this.shadeIn.emissiveIntensity = 0.35 * lamp;
    this.fade.uLight.value = o.light ?? 1;
    this.fade.uReveal.value = o.reveal ?? 1;
    this.group.updateMatrixWorld(true);
    this.nearTag.getWorldPosition(this.fade.uNear.value);
  }

  /** world position of the nearest plinth's tag */
  tagAnchor(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.nearTag.getWorldPosition(out);
  }
}
