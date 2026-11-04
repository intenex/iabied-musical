import * as THREE from 'three';
import { PRINT_GLSL, PRINT_VERT, PRINT_SHARED, paperTexture, disp } from '../../../heroes/wd-print.ts';
import { WD } from '../palette.ts';

/**
 * THE PRINTED GLOBE (br shot A, sweep 7): one woodblock-printed Earth drawn in a single shader on a flat quad, so it
 * turns slowly like a real globe while staying a print (builder D's plate; br-diagram.ts places two of them).
 *   - the sea: a bokashi wiped from the lit upper left to deep Prussian at the far limb, with hand-cut wave lines
 *     along the parallels (they crowd at the limb, so the disc reads as a ball);
 *   - the land: leaf-green blocks (paler on the lit side), ochre deserts, sumi mountain marks, a sumi coastline
 *     keyed to the land's contour; the Arctic ice left as the paper's white;
 *   - Hiroshige's flat-bottomed cloud bands drifting a little faster than the land;
 *   - the night side wiped dark with a hand-wiped edge; the graticule and the rim in sumi;
 *   - HEAT (0..1): the clouds and the ice go, the sea dries to a cracked ochre bed, the land burns umber, the limb
 *     glows, and a printed FLAME HALO (two rows of keyblock tongues, Fudō's karura-en) grows round the globe.
 * Uniforms: see globeMaterial(); set them with setGlobe(). Land and clouds are equirectangular canvas textures
 * drawn once (landTexture(), cloudTexture()).
 */

const D2R = Math.PI / 180;

// ───────────────────────────────────────────────────────────── textures (equirectangular, drawn once)
const LW = 3072;
const LH = 1536;
const ex = (lon: number) => ((lon + 180) / 360) * LW;
const ey = (lat: number) => ((90 - lat) / 180) * LH;

/** dry lands (lat, lon, radius lat, radius lon): the G channel */
const DESERTS: [number, number, number, number][] = [
  [23, 8, 8, 24], [26, 28, 6, 10], [22, 47, 6, 9], [29, 60, 4, 8], [25, 70, 3, 4], [42, 100, 4, 14], [-24, 20, 5, 7], [42, 62, 4, 9],
];
/** mountain ranges as polylines (lat, lon): the B channel, cut as small sumi chevrons along them */
const RANGES: [number, number][][] = [
  [[45.8, 6.5], [46.5, 9.5], [47.0, 12.5], [47.3, 14.5]],
  [[31.0, -8.5], [32.5, -4.5], [34.0, 0.0], [35.5, 4.0]],
  [[34.5, 73.5], [32.5, 78.0], [29.5, 83.0], [28.0, 87.0], [27.8, 91.5], [28.5, 95.0]],
  [[43.3, 40.0], [42.6, 44.0], [41.5, 48.0]],
  [[36.5, 45.5], [33.5, 48.5], [30.0, 52.0], [27.5, 56.5]],
  [[13.0, 38.0], [10.0, 39.0], [7.0, 39.5]],
  [[10.0, -73.0], [2.0, -77.0], [-8.0, -78.0], [-16.0, -71.5], [-24.0, -68.0], [-33.0, -70.0], [-42.0, -71.5], [-50.0, -73.0]],
  [[67.0, 65.0], [62.0, 59.5], [56.0, 59.0], [51.5, 58.5]],
  [[-28.5, 29.5], [-31.0, 27.5]],
  [[38.0, 70.0], [40.5, 75.0], [42.5, 80.0]],
  [[48.5, 87.0], [50.5, 91.0]],
  [[42.0, 23.0], [45.5, 25.0], [47.5, 25.5]],
];

let landTex: THREE.CanvasTexture | null = null;
/** R: the land mask (soft at the coast, so its 0.5 contour is a smooth coastline); G: the deserts; B: mountain marks */
export function landTexture(lands: [number, number][][]): THREE.CanvasTexture {
  if (landTex) return landTex;
  const cv = document.createElement('canvas');
  cv.width = LW;
  cv.height = LH;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, LW, LH);
  c.globalCompositeOperation = 'lighter';
  // land (red), softened a few px so the shader keys a smooth contour
  c.filter = 'blur(2.5px)';
  c.fillStyle = '#ff0000';
  for (const L of lands) {
    c.beginPath();
    L.forEach(([la, lo], i) => (i ? c.lineTo(ex(lo), ey(la)) : c.moveTo(ex(lo), ey(la))));
    c.closePath();
    c.fill();
  }
  // deserts (green), wide soft blobs (the shader keeps them inside the land)
  c.filter = 'blur(16px)';
  c.fillStyle = '#00ff00';
  for (const [la, lo, rl, rn] of DESERTS) {
    c.beginPath();
    c.ellipse(ex(lo), ey(la), (rn / 360) * LW, (rl / 180) * LH, 0, 0, Math.PI * 2);
    c.fill();
  }
  // mountain marks (blue): little chevrons along each range, a cutter's strokes
  c.filter = 'blur(0.6px)';
  c.strokeStyle = '#0000ff';
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const R of RANGES) {
    for (let i = 0; i < R.length - 1; i++) {
      const [a0, o0] = R[i];
      const [a1, o1] = R[i + 1];
      const x0 = ex(o0);
      const y0 = ey(a0);
      const x1 = ex(o1);
      const y1 = ey(a1);
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.max(1, Math.round(len / 15));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        const x = x0 + (x1 - x0) * u + (rnd() - 0.5) * 6;
        const y = y0 + (y1 - y0) * u + (rnd() - 0.5) * 6;
        const s = 6 + rnd() * 3;
        c.beginPath();
        c.moveTo(x - s, y + s * 0.55);
        c.lineTo(x - s * 0.1, y - s * 0.75);
        c.lineTo(x + s * 0.9, y + s * 0.55);
        c.stroke();
      }
    }
  }
  c.filter = 'none';
  c.globalCompositeOperation = 'source-over';
  landTex = new THREE.CanvasTexture(cv);
  landTex.wrapS = THREE.RepeatWrapping;
  landTex.colorSpace = THREE.NoColorSpace;
  landTex.anisotropy = 4;
  landTex.needsUpdate = true;
  return landTex;
}

/** cloud bands (lat, lon, length in degrees of longitude, height in degrees of latitude) */
const CLOUDS: [number, number, number, number][] = [
  [56, -20, 34, 4.5], [50, 30, 26, 3.6], [61, 70, 30, 4], [6, -22, 30, 3.2], [3, 22, 18, 2.6], [-8, 58, 24, 3.4],
  [-38, -5, 40, 4.2], [-46, 46, 34, 4], [-30, -35, 20, 3], [38, -40, 22, 3.4], [16, 88, 16, 2.6], [-55, 10, 46, 4.5],
  [30, 140, 30, 4], [-20, 100, 26, 3.4], [12, -60, 22, 3], [45, 160, 26, 4], [-35, 140, 30, 3.6], [64, -60, 28, 4],
];
const CW = 2048;
const CH = 1024;
let cloudTex: THREE.CanvasTexture | null = null;
/** R: Hiroshige's cloud bands (a flat bottom, a scalloped top), soft enough to key a smooth contour */
export function cloudTexture(): THREE.CanvasTexture {
  if (cloudTex) return cloudTex;
  const cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = CH;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, CW, CH);
  c.filter = 'blur(1.8px)';
  c.fillStyle = '#ff0000';
  let seed = 41;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cx = (lon: number) => ((((lon + 180) % 360) + 360) % 360) / 360 * CW;
  const cy = (lat: number) => ((90 - lat) / 180) * CH;
  for (const [la, lo, len, h] of CLOUDS) {
    const x0 = cx(lo - len / 2);
    const w = (len / 360) * CW;
    const y = cy(la);
    const hp = (h / 180) * CH;
    // two passes when the band wraps the seam
    for (const shift of [0, -CW]) {
      if (shift && x0 + w < CW) continue;
      const X = x0 + shift;
      c.beginPath();
      c.roundRect(X, y - hp * 0.15, w, hp * 0.55, hp * 0.27);
      c.fill();
      // the scallops along the top, larger in the middle
      const n = Math.max(3, Math.round(w / (hp * 0.9)));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        const r = hp * (0.32 + 0.38 * Math.sin(Math.PI * u) + rnd() * 0.12);
        c.beginPath();
        c.arc(X + u * w, y - hp * 0.05, r, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  c.filter = 'none';
  cloudTex = new THREE.CanvasTexture(cv);
  cloudTex.wrapS = THREE.RepeatWrapping;
  cloudTex.colorSpace = THREE.NoColorSpace;
  cloudTex.anisotropy = 4;
  cloudTex.needsUpdate = true;
  return cloudTex;
}

// ───────────────────────────────────────────────────────────── the shader
const GLOBE_FRAG = /* glsl */ `
uniform sampler2D uLand, uCloud;
uniform vec3 uPaperCol, uSeaLit, uSea, uSeaDeep, uLandA, uLandB, uDry, uMount, uNightMul, uCrack, uKey, uCloudShade;
uniform vec3 uFlBase, uFlFront, uFlBack, uFlKey;
uniform float uLat0, uLon, uCloudLon, uHeat, uKeyK, uColK, uFlame, uT, uSeed, uCloudK, uIceLat, uFlameR;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
${PRINT_GLSL}

// one row of flame tongues round the rim: the signed distance to the tongue this angle falls in (R units, < 0 inside);
// s = 0 at the tongue's root, 1 at its tip; core = the same for the tongue's paler inner flame. Each tongue leans
// one way and hooks over at the tip (the karura-en's curl), and breathes a little.
float flameRow(vec2 p, float r, float N, float off, float hMin, float hVar, float seed, out float s, out float core){
  float a = atan(p.y, p.x) / 6.2831853 * N + off;
  float id = mod(floor(a), N);
  float f = fract(a) - 0.5;
  float h1 = wdHash(vec2(id * 1.37 + seed, seed * 0.71));
  float h2 = wdHash(vec2(id * 2.11 + 7.3, seed + 1.7));
  float H = (hMin + hVar * h1) * uFlame * (1.0 + 0.06 * sin(uT * (0.9 + 0.6 * h2) + h1 * 6.283));
  s = (r - 0.985) / max(H, 1e-3);
  float dir = h2 < 0.5 ? -1.0 : 1.0;
  float bend = dir * (0.05 * s + 0.3 * s * s * s) - dir * 0.06 * sin(3.14159 * s) + 0.03 * sin(uT * 0.8 + h1 * 12.0) * s * s;
  // a full root that narrows to a fine point, a little fuller at a third of the way up
  float hw = 0.44 * pow(max(1.0 - s, 0.0), 1.05) * (1.0 + 0.28 * sin(3.14159 * clamp(s * 1.4, 0.0, 1.0)));
  hw = min(hw, 0.5 - abs(bend) * 0.6);
  float arc = 6.2831853 * r / N;
  float dx = (abs(f - bend) - hw) * arc;
  float dy = (s - 1.0) * H;
  // the inner flame: a narrower tongue from the root to 60 % of the height
  float sc = s / 0.6;
  float hc = 0.26 * pow(max(1.0 - sc, 0.0), 0.8);
  core = max((abs(f - bend * 0.8) - hc) * arc, (sc - 1.0) * H * 0.6);
  return max(dx, dy);
}
// an anti-aliased line of width w px on a distance d, with the pixel's size fw in the same units
float keyW(float d, float fw, float w){ return 1.0 - smoothstep(w * 0.5 - 0.75, w * 0.5 + 0.75, abs(d) / max(fw, 1e-6)); }

void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  vec3 sheet = uPaperCol * (1.0 + paper.x * 0.06 + paper.y * 0.015) - paper.z * 0.1;
  vec2 p = vLocal.xy / uFlameR;
  float r = length(p);
  float grain = wdGrain(vLocal.xy * 1.2 + uSeed * 13.0, 1.8, 0.2);
  float dens = wdTake(px, paper, grain, 0.45);
  // the colour blocks arrive raggedly as the plate prints on; the key draws round from the top
  float rag = wdFbm(px * 0.008 + uSeed);
  float colOn = smoothstep(rag - 0.15, rag + 0.15, uColK * 1.3 - 0.15);
  float ang01 = fract(0.25 - atan(p.y, p.x) / 6.2831853);
  float keyOn = smoothstep(ang01 - 0.02, ang01 + 0.02, uKeyK * 1.04);

  vec3 col = sheet;
  float alpha = 0.0;

  // ── the flame halo (behind the globe): a tall crimson back row, an orange front row with yellow inner flames.
  // The anti-aliasing takes its pixel size from r (the tongues' distances jump between cells, so fwidth of them
  // would key a line along every cell border)
  float fpx = max(fwidth(r), 1e-5);
  if(uFlame > 0.002 && r > 0.9){
    float sB, sF, cB0, cF0;
    float dB = flameRow(p, r, 13.0, 0.0, 0.19, 0.12, 3.1 + uSeed, sB, cB0);
    float dF = flameRow(p, r, 19.0, 0.5, 0.11, 0.08, 9.7 + uSeed, sF, cF0);
    dF = min(dF, r - (1.0 + 0.035 * uFlame));
    float inB = 1.0 - smoothstep(-fpx, fpx, dB);
    float inF = 1.0 - smoothstep(-fpx, fpx, dF);
    float inC = (1.0 - smoothstep(-fpx, fpx, cF0)) * inF;
    float kB = keyW(dB, fpx, 1.7);
    float kF = keyW(dF, fpx, 1.4);
    vec3 cB = mix(uFlFront, uFlBack, smoothstep(0.05, 0.75, sB));
    vec3 cF = mix(uFlBase, uFlFront, smoothstep(0.1, 0.85, sF));
    col = wdLay(col, cB, inB * dens * 0.96 * colOn);
    col = mix(col, uFlKey, kB * 0.8 * keyOn);
    col = wdLay(col, cF, inF * dens * colOn);
    col = wdLay(col, uFlBase, inC * 0.85 * dens * colOn);
    col = mix(col, uFlKey, kF * 0.7 * keyOn);
    alpha = max(max(inB, inF) * colOn, max(kB, kF) * keyOn);
  }

  // ── the globe
  float fr = max(fwidth(r), 1e-5);
  float inG = 1.0 - smoothstep(1.0 - fr, 1.0 + fr, r);
  if(inG > 0.0){
    vec2 q = p;
    float z = sqrt(max(1.0 - dot(q, q), 0.0));
    vec3 n = vec3(q, z);
    float sl = sin(uLat0), cl = cos(uLat0);
    float lat = asin(clamp(z * sl + q.y * cl, -1.0, 1.0));
    float lon = uLon + atan(q.x, z * cl - q.y * sl);
    vec2 uv = vec2(lon / 6.2831853 + 0.5, lat / 3.1415927 + 0.5);
    vec3 Lt = texture2D(uLand, uv).rgb;
    float land = Lt.r;
    float cloud = texture2D(uCloud, vec2((lon - uCloudLon) / 6.2831853 + 0.5, uv.y)).r;
    float latD = degrees(lat), lonD = degrees(lon);
    // the key light: up to the left, a little in front
    vec3 Ld = normalize(vec3(-0.5, 0.55, 0.67));
    float wob = (wdFbm(q * 2.6 + uSeed) - 0.5) * 0.2;
    float lit = clamp(dot(n, Ld) * 0.5 + 0.5 + wob * 0.4, 0.0, 1.0);
    // the sea: a bokashi from the lit side to the deep limb, and hand-cut wave lines along the parallels
    vec3 sea = mix(uSeaDeep, uSea, smoothstep(0.12, 0.62, lit));
    sea = mix(sea, uSeaLit, smoothstep(0.66, 1.0, lit));
    float wq = latD / 3.0 + sin(lon * 24.0 + latD * 0.35) * 0.16;
    float wd = abs(fract(wq) - 0.5);
    float wf = fwidth(wq);
    float wave = (1.0 - smoothstep(0.075 - wf, 0.075 + wf, wd)) * (1.0 - smoothstep(0.18, 0.4, wf));
    wave *= smoothstep(0.3, 0.5, wdNoise(vec2(lonD * 0.3, floor(wq) * 3.1) + uSeed));
    sea = mix(sea, uSeaDeep, wave * 0.6 * (1.0 - uHeat));
    // heat: the dried sea bed cracks (a Voronoi crackle in the sea's own coordinates)
    if(uHeat > 0.01){
      vec2 cp = vec2(lonD * cos(lat), latD) / 3.4;
      vec2 ci = floor(cp), cf = fract(cp);
      float d1 = 8.0, d2 = 8.0;
      for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
        vec2 o = vec2(float(i), float(j));
        vec2 h = vec2(wdHash(ci + o + uSeed), wdHash(ci + o + 19.7));
        vec2 d = o + h * 0.85 - cf;
        float dd = dot(d, d);
        if(dd < d1){ d2 = d1; d1 = dd; } else if(dd < d2){ d2 = dd; }
      }
      float e = sqrt(d2) - sqrt(d1);
      float ef = fwidth(e);
      float crack = 1.0 - smoothstep(0.015, 0.015 + ef * 1.3, e);
      sea = mix(sea, uCrack, crack * smoothstep(0.35, 0.9, uHeat) * 0.5);
    }
    // the land: paler on the lit side, deserts, mountain marks
    vec3 ld = mix(uLandA, uLandB, smoothstep(0.38, 0.95, lit));
    // the deserts: a firm wiped edge and a goma stipple of darker sand
    float dry = smoothstep(0.22, 0.55, Lt.g + (wdNoise(vec2(lonD, latD) * 0.6) - 0.5) * 0.12);
    float stip = step(0.8, wdHash(floor(vec2(lonD * cos(lat), latD) * 2.2) + uSeed)) * smoothstep(0.5, 0.9, dry);
    ld = mix(ld, uDry, dry * 0.85);
    ld = mix(ld, uMount, stip * 0.3);
    ld = mix(ld, uMount, Lt.b * 0.8);
    float onLand = smoothstep(0.44, 0.56, land);
    vec3 surf = mix(sea, ld, onLand);
    // the Arctic ice (the paper left white), gone with the heat
    float ice = smoothstep(uIceLat, uIceLat + 2.0, latD + (wdNoise(vec2(lonD * 0.12, 0.5)) - 0.5) * 5.0);
    surf = mix(surf, mix(uPaperCol, uSeaLit, 0.18), ice);
    // the clouds: the paper's white, a little blue on the shadow side; their edge keyed in pale Prussian
    float cOn = smoothstep(0.42, 0.58, cloud) * uCloudK;
    surf = mix(surf, mix(uPaperCol, uCloudShade, smoothstep(0.75, 0.2, lit)), cOn);
    // the night side, wiped dark by hand
    float night = smoothstep(0.36, 0.04, lit + wob * 0.35);
    surf *= mix(vec3(1.0), uNightMul, night);
    // the hot globe's limb glows
    surf = mix(surf, uFlFront, pow(max(1.0 - z, 0.0), 2.5) * uHeat * 0.5);
    col = wdLay(sheet, surf, clamp(dens, 0.0, 1.05) * colOn);
    // keylines: the coast, the cloud edges, the graticule, the rim
    float kc = wdKeyAA(land - 0.5, 1.35) * (1.0 - cOn * 0.7);
    float kcl = wdKeyAA(cloud - 0.5, 1.1) * uCloudK;
    float gLat = (fract(latD / 30.0 + 0.5) - 0.5) * 30.0;
    float gLon = (fract(lonD / 30.0 + 0.5) - 0.5) * 30.0 * cos(lat);
    float kg = max(wdKeyAA(gLat, 0.9), wdKeyAA(gLon, 0.9) * step(abs(latD), 78.0));
    col = mix(col, uKey, kg * 0.3 * keyOn);
    col = mix(col, uSea * 0.8, kcl * 0.45 * colOn);
    col = mix(col, uKey, kc * 0.82 * keyOn);
    alpha = max(alpha * (1.0 - inG), inG);
  }
  float kr = wdKeyAA(r - 1.0, 2.8);
  col = mix(col, uKey, kr * 0.95 * keyOn);
  alpha = max(alpha, kr * keyOn);
  if(alpha < 0.004) discard;
  gl_FragColor = vec4(wdToHDR(col), alpha);
}`;

export interface GlobeColours {
  sea: string;
  seaLit: string;
  seaDeep: string;
  land: string;
  landB: string;
  dry: string;
  mount: string;
  crack: string;
  /** the night side multiplies by this (display rgb, 0..1 each) */
  night: [number, number, number];
}

/** the flame halo's pigments (yellow root, vermilion front row, crimson back row, a dark red key) */
const FLAME = { base: '#F2B544', front: '#E0502E', back: '#B5321E', key: '#4A1A10' };

/** a globe of radius 1 (local units) on a quad of half-size `reach` (room for the flame halo) */
export function globeMaterial(o: { reach: number; lat0: number; seed: number; lands: [number, number][][] }) {
  return new THREE.ShaderMaterial({
    vertexShader: PRINT_VERT,
    fragmentShader: GLOBE_FRAG,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uStroke: PRINT_SHARED.uStroke,
      uStrokeP: PRINT_SHARED.uStrokeP,
      uSlip: { value: new THREE.Vector2(0, 0) },
      uLand: { value: landTexture(o.lands) },
      uCloud: { value: cloudTexture() },
      uPaperCol: { value: disp(WD.washi) },
      uSeaLit: { value: disp('#6D8DB5') },
      uSea: { value: disp(WD.prussian) },
      uSeaDeep: { value: disp('#14284A') },
      uLandA: { value: disp(WD.leaf) },
      uLandB: { value: disp('#9DB46A') },
      uDry: { value: disp('#C9A45E') },
      uMount: { value: disp('#3E3424') },
      uNightMul: { value: new THREE.Vector3(0.5, 0.55, 0.75) },
      uCrack: { value: disp('#7A4A26') },
      uKey: { value: disp(WD.sumi) },
      uCloudShade: { value: disp('#C9D5E2') },
      uFlBase: { value: disp(FLAME.base) },
      uFlFront: { value: disp(FLAME.front) },
      uFlBack: { value: disp(FLAME.back) },
      uFlKey: { value: disp(FLAME.key) },
      uLat0: { value: o.lat0 * D2R },
      uLon: { value: 0 },
      uCloudLon: { value: 0 },
      uHeat: { value: 0 },
      uKeyK: { value: 1 },
      uColK: { value: 1 },
      uFlame: { value: 0 },
      uT: { value: 0 },
      uSeed: { value: o.seed },
      uCloudK: { value: 1 },
      uIceLat: { value: 70 },
      uFlameR: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true } as never,
  });
}

/** pose a globe: lon = the longitude at the centre (degrees), cloudLon = the clouds' extra drift (degrees) */
export function setGlobe(m: THREE.ShaderMaterial, k: { lon: number; cloudLon: number; heat: number; key: number; colour: number; flame: number; t: number; colours: GlobeColours }) {
  const u = m.uniforms;
  u.uLon.value = k.lon * D2R;
  u.uCloudLon.value = k.cloudLon * D2R;
  u.uHeat.value = k.heat;
  u.uKeyK.value = k.key;
  u.uColK.value = k.colour;
  u.uFlame.value = k.flame;
  u.uT.value = k.t;
  u.uCloudK.value = 1 - smoothstep(0.08, 0.6, k.heat);
  u.uIceLat.value = 70 + 30 * smoothstep(0.05, 0.55, k.heat);
  const C = k.colours;
  u.uSea.value.copy(disp(C.sea));
  u.uSeaLit.value.copy(disp(C.seaLit));
  u.uSeaDeep.value.copy(disp(C.seaDeep));
  u.uLandA.value.copy(disp(C.land));
  u.uLandB.value.copy(disp(C.landB));
  u.uDry.value.copy(disp(C.dry));
  u.uMount.value.copy(disp(C.mount));
  u.uCrack.value.copy(disp(C.crack));
  u.uNightMul.value.set(...C.night);
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
