import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE LOSS LANDSCAPE: an immense terrain rendered as engraved contour lines
 * over a warped grid (bone on black), lit by a bead of Cherenkov light that
 * rolls downhill toward the answer. The height function exists twice, in JS
 * and GLSL, built from the same constants so the bead, its trail, the needles
 * and the racks all sit exactly on the surface the shader draws.
 *
 * Pieces: Terrain (shader plane; contours, grid, bead light, a "numbers"
 * mode where every grid cell is a weight), Needles (one per weight, tilting
 * on the phrases), Trail (the descent path as a glowing ribbon), Racks (the
 * data centre rising out of the valley floor), GlyphRain (training text
 * falling like snow).
 */

export const START = { x: -24, z: 30 };
const DL = Math.hypot(START.x, START.z);
const DX = START.x / DL;
const DZ = START.z / DL;

export function lossH(x: number, z: number, m: number) {
  const u = x * DX + z * DZ;
  const v = -x * DZ + z * DX;
  const bowl = 0.0042 * (x * x + z * z);
  const valley = -1.9 * Math.exp(-(v * v) / 16) * (1 - Math.exp(-(u * u + 30) / 900));
  const calm = 1 - 0.75 * Math.exp(-(v * v) / 50);
  const r =
    1.1 * Math.sin(0.21 * x + 0.13 * z) * Math.sin(0.17 * z - 0.09 * x) +
    0.5 * Math.sin(0.47 * x - 0.31 * z + 1.3) * Math.cos(0.39 * z + 0.2 * x) +
    0.22 * Math.sin(1.1 * x + 0.7 * z) * Math.sin(0.9 * z - 1.3 * x);
  const flat = 1 - m * (0.55 + 0.4 * Math.exp(-(x * x + z * z) / 400));
  return bowl + valley + r * calm * flat;
}

export const LOSS_GLSL = /* glsl */ `
  float lossH(vec2 p, float m){
    float x = p.x, z = p.y;
    float u = x*${DX.toFixed(8)} + z*${DZ.toFixed(8)};
    float v = -x*${DZ.toFixed(8)} + z*${DX.toFixed(8)};
    float bowl = 0.0042*(x*x + z*z);
    float valley = -1.9*exp(-(v*v)/16.0)*(1.0 - exp(-(u*u + 30.0)/900.0));
    float calm = 1.0 - 0.75*exp(-(v*v)/50.0);
    float r = 1.1*sin(0.21*x + 0.13*z)*sin(0.17*z - 0.09*x)
            + 0.5*sin(0.47*x - 0.31*z + 1.3)*cos(0.39*z + 0.2*x)
            + 0.22*sin(1.1*x + 0.7*z)*sin(0.9*z - 1.3*x);
    float flat_ = 1.0 - m*(0.55 + 0.4*exp(-(x*x + z*z)/400.0));
    return bowl + valley + r*calm*flat_;
  }
  vec3 lossN(vec2 p, float m){
    float e = 0.02;
    float hx = lossH(p + vec2(e, 0.0), m) - lossH(p - vec2(e, 0.0), m);
    float hz = lossH(p + vec2(0.0, e), m) - lossH(p - vec2(0.0, e), m);
    return normalize(vec3(-hx, 2.0*e, -hz));
  }
`;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** SGD with momentum from START (slightly off the valley axis); morph ramps as training goes on */
export function descentPath(n = 900) {
  const pts = new Float32Array(n * 2);
  let x = START.x - DZ * 3.2;
  let z = START.z + DX * 3.2;
  let vx = 0;
  let vz = 0;
  const lr = 7.6;
  const mom = 0.25;
  const e = 0.01;
  for (let k = 0; k < n; k++) {
    pts[k * 2] = x;
    pts[k * 2 + 1] = z;
    const m = Math.min(1, k / 250);
    const gx = (lossH(x + e, z, m) - lossH(x - e, z, m)) / (2 * e);
    const gz = (lossH(x, z + e, m) - lossH(x, z - e, m)) / (2 * e);
    // SGD noise and a decaying learning rate (big zigzags early, a settling glide late)
    const decay = 1 / (1 + k / 60);
    const nx = (hash(k * 1.7) - 0.5) * 0.14;
    const nz = (hash(k * 2.9 + 3) - 0.5) * 0.14;
    vx = mom * vx - lr * Math.max(decay, 0.12) * (gx + nx);
    vz = mom * vz - lr * Math.max(decay, 0.12) * (gz + nz);
    const L = Math.hypot(vx, vz);
    if (L > 2.5) {
      vx *= 2.5 / L;
      vz *= 2.5 / L;
    }
    x += vx;
    z += vz;
  }
  return pts;
}

/** position on the path at fractional step index */
export function pathAt(pts: Float32Array, idx: number, m: number, lift = 0.1) {
  const n = pts.length / 2;
  const i = Math.max(0, Math.min(n - 1.001, idx));
  const k = Math.floor(i);
  const f = i - k;
  const x = pts[k * 2] + (pts[k * 2 + 2] - pts[k * 2]) * f;
  const z = pts[k * 2 + 1] + (pts[k * 2 + 3] - pts[k * 2 + 1]) * f;
  return new THREE.Vector3(x, lossH(x, z, m) + lift, z);
}

// ---------------------------------------------------------------- terrain
const TERRAIN_VERT = /* glsl */ `
  uniform float uMorph;
  varying vec3 vW;
  ${LOSS_GLSL}
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    w.y = lossH(w.xz, uMorph);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const TERRAIN_FRAG = /* glsl */ `
  uniform float uMorph, uTime, uContour, uGrid, uGridAmt, uContourAmt, uFogD, uBeadI, uDigits, uDrain, uDrainR, uExpose, uWave, uPx, uDigitCell;
  uniform vec3 uKey, uLine, uBase, uCher, uFog, uBead, uDrainC;
  uniform sampler2D tDigits;
  varying vec3 vW;
  ${LOSS_GLSL}
  ${NOISE}
  // hairlines of constant pixel width; when they crowd closer than ~3px they fade to their mean
  float hair(float f, float px){
    float fw = max(fwidth(f), 1e-5);
    float d = abs(fract(f - 0.5) - 0.5) / fw;
    float L = 1.0 - smoothstep(px - 0.6, px + 0.6, d);
    return mix(L, clamp(px / max(1.0/fw, 1.0), 0.0, 1.0) * 0.35, smoothstep(0.18, 0.4, fw)) * (1.0 - 0.7*smoothstep(0.3, 1.5, fw));
  }
  void main(){
    vec3 n = lossN(vW.xz, uMorph);
    vec3 v = normalize(cameraPosition - vW);
    float dif = clamp(dot(n, uKey), 0.0, 1.0);
    float lit = 0.2 + 0.8*dif;
    float px = uPx;
    // contours (major every 5th): thin in shadow, thicker in the key light
    float hC = vW.y / uContour;
    float c1 = hair(hC, px * mix(0.45, 1.1, lit));
    float c2 = hair(hC / 5.0, px * mix(0.8, 1.7, lit));
    // the warped grid: xz lines draped over the relief
    float g1 = max(hair(vW.x / uGrid, px*0.5), hair(vW.z / uGrid, px*0.5));
    float g2 = max(hair(vW.x / (uGrid*5.0), px*0.8), hair(vW.z / (uGrid*5.0), px*0.8));
    float L = max(c1 * 0.75, c2) * uContourAmt;
    L = max(L, (g1 * 0.45 + g2 * 0.7) * uGridAmt);
    vec3 col = uBase * (0.4 + 0.6*dif);
    col = mix(col, uLine * (0.012 + 1.1*lit*lit*lit), clamp(L, 0.0, 1.0));
    // numbers: every grid cell is a weight (a digit that keeps changing)
    if(uDigits > 0.001){
      vec2 cell = floor(vW.xz / uDigitCell);
      vec2 f = fract(vW.xz / uDigitCell);
      float d = floor(hash12(cell + floor(uTime*6.0 + hash12(cell*1.7)*6.0)) * 10.0);
      vec2 uv = vec2((d + 0.15 + f.x*0.7) / 10.0, 0.1 + f.y*0.8);
      float ink = texture2D(tDigits, uv).r * step(0.02, f.x) * step(f.x, 0.98);
      float aa = fwidth(vW.x / uDigitCell);
      ink = mix(ink, 0.12, smoothstep(0.04, 0.2, aa));
      float r = hash12(cell + 3.1 + floor(uTime*4.0 + hash12(cell)*4.0)*0.01);
      float hot = step(0.86, r);
      col += uLine * ink * uDigits * (0.008 + 0.03*lit + hot*(0.5 + 0.6*lit));
      col += uCher * ink * uDigits * 1.2 * step(0.96, hash12(cell*1.3 + floor(uTime*3.0)));
    }
    // the bead lights its valley
    float db = length(vW - uBead);
    col += uCher * uBeadI * (L*1.2 + 0.006) * exp(-db*0.7) * 1.5;
    // a wave of light across the surface (phrase hits)
    col += uCher * uWave * L * 0.8;
    // fog, then drain to black from the edges in toward the bead
    float dist = length(cameraPosition - vW);
    col = mix(col, uFog, 1.0 - exp(-dist*uFogD));
    col *= 1.0 - uDrain * smoothstep(uDrainR*0.3, uDrainR, length(vW.xz - uDrainC.xz));
    col *= uExpose;
    gl_FragColor = vec4(col, 1.0);
  }`;

export function digitAtlas() {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 96;
  const x = c.getContext('2d')!;
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '400 72px "Martian Mono"';
  for (let d = 0; d < 10; d++) x.fillText(String(d), d * 64 + 32, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export class Terrain {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(size = 200, seg = 640) {
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
      uniforms: {
        uMorph: { value: 0 },
        uTime: { value: 0 },
        uContour: { value: 0.12 },
        uPx: { value: 1.0 },
        uDigitCell: { value: 0.32 },
        uGrid: { value: 1.0 },
        uGridAmt: { value: 0.6 },
        uContourAmt: { value: 1 },
        uFogD: { value: 0.025 },
        uBeadI: { value: 1 },
        uDigits: { value: 0 },
        uDrain: { value: 0 },
        uDrainR: { value: 60 },
        uDrainC: { value: new THREE.Vector3() },
        uExpose: { value: 1 },
        uWave: { value: 0 },
        uKey: { value: new THREE.Vector3(-0.5, 0.75, 0.4).normalize() },
        uLine: { value: new THREE.Color(0xece6d8) },
        uBase: { value: new THREE.Color(0.0012, 0.0015, 0.0025) },
        uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
        uFog: { value: new THREE.Color(0.002, 0.003, 0.006) },
        uBead: { value: new THREE.Vector3() },
        tDigits: { value: digitAtlas() },
      },
      extensions: { derivatives: true } as never,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  get u() {
    return this.mat.uniforms;
  }
}

// ---------------------------------------------------------------- needles (one per weight)
const NEEDLE_VERT = /* glsl */ `
  attribute vec2 aP; attribute float aSeed; attribute float aPart; attribute vec3 aNrm;
  uniform float uMorph, uTime, uLen, uTilt, uGrowK, uLightW, uWaveT, uWaveSpeed, uGlow, uBigT, uSmallT, uAmp, uHold, uStemR, uTipR;
  uniform vec3 uWaveO;
  varying vec3 vW; varying vec3 vN; varying float vTip; varying float vLight; varying float vSeed; varying float vPart; varying float vBend; varying vec2 vRing;
  ${LOSS_GLSL}
  void main(){
    vec3 base = vec3(aP.x, lossH(aP, uMorph), aP.y);
    vec3 nrm = lossN(aP, uMorph);
    // surface frame: downhill (the direction the nudge pushes) and across
    vec3 down = normalize(vec3(nrm.x, 0.0, nrm.z) + vec3(1e-4, 0.0, 0.0));
    vec3 across = normalize(cross(nrm, down));
    down = normalize(cross(across, nrm));
    float d = length(aP - uWaveO.xz);
    float lag = d / uWaveSpeed;
    float tb = uTime - uBigT - lag; float ts = uTime - uSmallT - lag;
    // wind over grass: a quick lean as the wave arrives, held, then a slow spring back
    float kb = tb > 0.0 ? (1.0 - exp(-tb/0.09)) * exp(-tb/uHold) : 0.0;
    float ks = ts > 0.0 ? (1.0 - exp(-ts/0.09)) * exp(-ts/uHold) : 0.0;
    float breeze = 0.07*sin(uTime*1.4 + aSeed*6.0 + aP.x*0.9 + aP.y*0.4);
    float tilt = (uTilt + uAmp*(ks - kb)) * (0.75 + 0.5*aSeed) + breeze;
    float grow = uGrowK + 0.4*kb - 0.32*ks;
    vec3 axis = normalize(nrm*cos(tilt) + down*sin(tilt));
    vec3 side = normalize(cross(axis, across));
    vec3 side2 = cross(side, axis);
    float len = uLen * (0.7 + 0.6*aSeed) * (1.0 + grow);
    vec3 p; vec3 n;
    if(aPart < 0.5){
      // stem: a tapered spike
      float y = position.y;
      float r = uStemR * (1.0 - 0.8*y);
      p = base + axis*(y*len) + (side*position.x + side2*position.z)*r;
      n = normalize(side*aNrm.x + side2*aNrm.z);
      vTip = y;
    } else if(aPart < 1.5){
      // tip bead
      p = base + axis*len + (side*position.x + axis*position.y + side2*position.z)*uTipR;
      n = normalize(side*aNrm.x + axis*aNrm.y + side2*aNrm.z);
      vTip = 1.0;
    } else {
      // pivot: an engraved ring + hub flat on the surface
      // (down, nrm, -across) keeps the disc's winding right-handed (front face up)
      p = base + (down*position.x - across*position.z) + nrm*0.003;
      n = nrm;
      vTip = 0.0;
      vRing = position.xz;
    }
    vW = p; vN = n; vPart = aPart; vBend = abs(tilt);
    float lt = uTime - uWaveT - lag;
    // a thin ring of light sweeping outward (leading edge sharp, short afterglow)
    vLight = uLightW * (lt < 0.0 ? exp(lt / 0.025) : exp(-lt / 0.09)) * step(-0.1, lt);
    vSeed = aSeed;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const NEEDLE_FRAG = /* glsl */ `
  uniform vec3 uKey, uLine, uCher, uFog, uBead, uRim; uniform float uFogD, uBeadI, uGlow, uFade, uNear;
  varying vec3 vW; varying vec3 vN; varying float vTip; varying float vLight; varying float vSeed; varying float vPart; varying float vBend; varying vec2 vRing;
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    float ndl = dot(n, uKey);
    float dif = clamp(ndl, 0.0, 1.0);
    float fres = pow(max(1.0 - abs(dot(n, v)), 0.0), 2.0);
    float db = length(vW - uBead);
    float beadL = uBeadI * (2.2 * exp(-db*1.15) + 0.12 * exp(-db*0.35));
    vec3 col;
    if(vPart < 0.5){
      // bone stem: shaped by the key, a cold rim on the far edge, brighter toward the tip
      float g = 0.2 + 0.8*vTip;
      float facing = clamp(dot(n, normalize(uBead - vW)), 0.0, 1.0);
      col = uLine * (0.002 + 0.07*dif*dif) * g;
      col += uRim * fres * (0.1 + 0.9*vTip) * 0.34;
      // the bead is the lantern: bone on the side facing it, blue spill beyond
      col += mix(uCher, uLine, 0.55) * beadL * (0.2 + 1.0*vTip) * (0.15 + 0.85*facing) * 1.3;
      col += mix(uCher, vec3(1.0), 0.45) * vLight * (0.15 + 1.4*vTip*vTip);
    } else if(vPart < 1.5){
      col = uLine * (0.006 + 0.07*dif) * (0.6 + 0.4*vSeed);
      col += mix(uCher, uLine, 0.4) * beadL * 2.0 + uCher * uGlow * (1.0 + vSeed) * 2.0;
      col += mix(uCher, vec3(1.0), 0.5) * vLight * 3.0;
      col += vec3(1.0) * pow(clamp(dot(reflect(-v, n), uKey), 0.0, 1.0), 24.0) * 0.12;
    } else {
      // pivot ring: an engraved dial base catching the bead light
      float rr = length(vRing);
      float aa = fwidth(rr) * 1.2;
      float ring = 1.0 - smoothstep(0.0022 - aa, 0.0022 + aa, abs(rr - 0.024));
      float hub = 1.0 - smoothstep(0.0055 - aa, 0.0055 + aa, rr);
      float ink = max(ring * 0.8, hub);
      // pivots are a close-up detail: they fade out with distance before they turn into texture
      ink *= 1.0 - smoothstep(2.2, 4.5, length(cameraPosition - vW));
      if(ink < 0.02) discard;
      col = uLine * ink * (0.002 + 0.02*dif) + mix(uCher, uLine, 0.5) * ink * beadL * 1.1 + uCher * ink * vLight * 0.6;
    }
    float dist = length(cameraPosition - vW);
    col = mix(col, uFog, 1.0 - exp(-dist*uFogD));
    // keep the lens clear: weights closer than uNear fade away (no giant bokeh bars)
    col *= smoothstep(uNear*0.6, uNear, dist);
    gl_FragColor = vec4(col * uFade, 1.0);
  }`;

function needleGeometry() {
  // stem (part 0): tapered 6-sided cylinder along +y (0..1), unit radius in x/z
  const stem = new THREE.CylinderGeometry(1, 1, 1, 6, 6, true);
  stem.translate(0, 0.5, 0);
  // tip (part 1): a small sphere, unit radius
  const tip = new THREE.SphereGeometry(1, 8, 6);
  // pivot (part 2): ring + hub + ticks drawn in the shader on a flat disc
  const piv = new THREE.CircleGeometry(0.032, 20);
  piv.rotateX(-Math.PI / 2);
  const parts = [stem, tip, piv];
  const pos: number[] = [];
  const nrm: number[] = [];
  const part: number[] = [];
  const idx: number[] = [];
  let off = 0;
  parts.forEach((g, k) => {
    const gp = g.getAttribute('position');
    const gn = g.getAttribute('normal');
    for (let i = 0; i < gp.count; i++) {
      pos.push(gp.getX(i), gp.getY(i), gp.getZ(i));
      nrm.push(gn.getX(i), gn.getY(i), gn.getZ(i));
      part.push(k);
    }
    const gi = g.index!;
    for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + off);
    off += gp.count;
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aNrm', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(part), 1));
  g.setIndex(idx);
  return g;
}

export class Needles {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(center: { x: number; z: number }, half = 8, spacing = 0.15) {
    const g = needleGeometry();
    const n1 = Math.floor((half * 2) / spacing);
    const P: number[] = [];
    const S: number[] = [];
    let k = 0;
    for (let i = 0; i < n1; i++)
      for (let j = 0; j < n1; j++) {
        // jittered grid: even coverage, no clumps
        const x = center.x - half + (i + 0.15 + hash(k * 1.3) * 0.7) * spacing;
        const z = center.z - half + (j + 0.15 + hash(k * 2.7 + 1) * 0.7) * spacing;
        const r = Math.hypot(x - center.x, z - center.z) / half;
        if (r < 1 && hash(k * 5.1) > r * r * 0.6) {
          P.push(x, z);
          S.push(hash(k * 3.3 + 0.7));
        }
        k++;
      }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 2));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(S), 1));
    g.instanceCount = S.length;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: NEEDLE_VERT,
      fragmentShader: NEEDLE_FRAG,
      uniforms: {
        uMorph: { value: 0 },
        uTime: { value: 0 },
        uLen: { value: 0.42 },
        uStemR: { value: 0.0042 },
        uTipR: { value: 0.0072 },
        uTilt: { value: 0 },
        uBigT: { value: -10 },
        uSmallT: { value: -10 },
        uAmp: { value: 0.7 },
        uHold: { value: 1.1 },
        uGrowK: { value: 0 },
        uLightW: { value: 0 },
        uWaveT: { value: -10 },
        uWaveSpeed: { value: 6 },
        uWaveO: { value: new THREE.Vector3() },
        uGlow: { value: 0 },
        uFade: { value: 1 },
        uNear: { value: 1.5 },
        uKey: { value: new THREE.Vector3(-0.5, 0.75, 0.4).normalize() },
        uLine: { value: new THREE.Color(0xece6d8) },
        uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
        uRim: { value: new THREE.Color(0.08, 0.2, 0.75) },
        uFog: { value: new THREE.Color(0.002, 0.003, 0.006) },
        uBead: { value: new THREE.Vector3() },
        uBeadI: { value: 1 },
        uFogD: { value: 0.03 },
      },
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  get u() {
    return this.mat.uniforms;
  }
  get count() {
    return (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount;
  }
}

// ---------------------------------------------------------------- the descent trail
const TRAIL_VERT = /* glsl */ `
  attribute vec2 aXZ; attribute vec2 aPrev; attribute vec2 aNext; attribute float aIdx; attribute float aSide; attribute float aStep;
  uniform float uMorph, uWidth, uLift;
  varying float vIdx; varying float vSide; varying float vStep;
  ${LOSS_GLSL}
  void main(){
    vec3 p = vec3(aXZ.x, lossH(aXZ, uMorph) + uLift, aXZ.y);
    vec3 a = vec3(aPrev.x, lossH(aPrev, uMorph) + uLift, aPrev.y);
    vec3 b = vec3(aNext.x, lossH(aNext, uMorph) + uLift, aNext.y);
    vec3 tng = normalize(b - a + vec3(1e-5));
    vec3 view = normalize(cameraPosition - p);
    vec3 side = normalize(cross(tng, view));
    float dist = length(cameraPosition - p);
    float w = max(uWidth, dist * 0.0016);
    p += side * aSide * w;
    vIdx = aIdx; vSide = aSide; vStep = aStep;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const TRAIL_FRAG = /* glsl */ `
  uniform float uHead, uTail, uAmt; uniform vec3 uCher;
  varying float vIdx; varying float vSide; varying float vStep;
  void main(){
    if(vIdx > uHead) discard;
    float age = uHead - vIdx;
    float core = 1.0 - smoothstep(0.0, 1.0, abs(vSide));
    float b = (0.5 + 3.2*exp(-age / uTail)) * mix(0.06, 1.0, smoothstep(0.08, 0.9, vStep));
    vec3 c = mix(uCher, vec3(0.8, 0.9, 1.0), exp(-age / (uTail*0.4)) * core);
    gl_FragColor = vec4(c * b * core * uAmt, 1.0);
  }`;

export class Trail {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(pts: Float32Array, sub = 4) {
    const n = pts.length / 2;
    // subdivide each step so the ribbon hugs the relief between samples
    const N = (n - 1) * sub + 1;
    const xz = new Float32Array(N * 2);
    const idx = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const f = i / sub;
      const k = Math.min(n - 2, Math.floor(f));
      const u = f - k;
      xz[i * 2] = pts[k * 2] + (pts[k * 2 + 2] - pts[k * 2]) * u;
      xz[i * 2 + 1] = pts[k * 2 + 1] + (pts[k * 2 + 3] - pts[k * 2 + 1]) * u;
      idx[i] = f;
    }
    const V = N * 2;
    const aXZ = new Float32Array(V * 2);
    const aPrev = new Float32Array(V * 2);
    const aNext = new Float32Array(V * 2);
    const aIdx = new Float32Array(V);
    const aSide = new Float32Array(V);
    const aStep = new Float32Array(V);
    for (let i = 0; i < N; i++) {
      const k = Math.min(n - 2, Math.floor(i / sub));
      const stepLen = Math.hypot(pts[k * 2 + 2] - pts[k * 2], pts[k * 2 + 3] - pts[k * 2 + 1]);
      const p = Math.max(0, i - 1);
      const q = Math.min(N - 1, i + 1);
      for (let s = 0; s < 2; s++) {
        const j = i * 2 + s;
        aXZ.set([xz[i * 2], xz[i * 2 + 1]], j * 2);
        aPrev.set([xz[p * 2], xz[p * 2 + 1]], j * 2);
        aNext.set([xz[q * 2], xz[q * 2 + 1]], j * 2);
        aIdx[j] = idx[i];
        aSide[j] = s ? 1 : -1;
        aStep[j] = stepLen;
      }
    }
    const index: number[] = [];
    for (let i = 0; i < N - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3));
    g.setAttribute('aXZ', new THREE.BufferAttribute(aXZ, 2));
    g.setAttribute('aPrev', new THREE.BufferAttribute(aPrev, 2));
    g.setAttribute('aNext', new THREE.BufferAttribute(aNext, 2));
    g.setAttribute('aIdx', new THREE.BufferAttribute(aIdx, 1));
    g.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1));
    g.setAttribute('aStep', new THREE.BufferAttribute(aStep, 1));
    g.setIndex(index);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      uniforms: {
        uMorph: { value: 0 },
        uWidth: { value: 0.03 },
        uLift: { value: 0.05 },
        uHead: { value: 0 },
        uTail: { value: 4 },
        uAmt: { value: 1 },
        uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  get u() {
    return this.mat.uniforms;
  }
}

// ---------------------------------------------------------------- racks (the data centre)
const RACK_VERT = /* glsl */ `
  attribute vec3 aP; attribute float aSeed;
  uniform float uMorph, uRise, uRiseT, uTime, uRiseSpeed;
  varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vSeed;
  ${LOSS_GLSL}
  void main(){
    float d = length(aP.xz);
    float k = clamp((uRise - d / uRiseSpeed - aSeed*0.25) / 0.6, 0.0, 1.0);
    k = k*k*(3.0 - 2.0*k);
    float ground = lossH(aP.xz, uMorph);
    vec3 p = position;
    p.y = p.y * k - 0.02;
    vec3 w = vec3(aP.x, ground, aP.z) + p;
    vW = w; vN = normal; vL = position; vSeed = aSeed;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }`;
const RACK_FRAG = /* glsl */ `
  uniform float uTime, uFogD, uLed, uFade;
  uniform vec3 uKey, uLine, uCher, uFog, uSize;
  varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vSeed;
  ${NOISE}
  float line(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f)*1.2; float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x); return mix(L, w*0.6, smoothstep(0.3, 0.9, aa)); }
  void main(){
    vec3 n = normalize(vN);
    float dif = clamp(dot(n, uKey), 0.0, 1.0);
    vec3 col = vec3(0.006, 0.007, 0.01);
    float front = step(0.5, abs(n.z));
    float top = step(0.5, n.y);
    // rack units: engraved horizontal rules on the faces
    float ru = line(vL.y / 0.11, 0.12) * (1.0 - top);
    float edge = max(line(vL.x / uSize.x + 0.5, 0.04), line(vL.y / uSize.y, 0.03));
    col += uLine * (ru * 0.22 + edge * 0.45) * (0.04 + 0.8*dif);
    // LEDs: a grid of little blinking lights on the front faces
    if(front > 0.5){
      vec2 q = vec2(vL.x / uSize.x + 0.5, vL.y / 0.11);
      vec2 cell = floor(q * vec2(9.0, 1.0));
      vec2 f = fract(q * vec2(9.0, 1.0));
      float on = step(0.55, hash12(cell + vec2(vSeed*91.0, floor(uTime*(3.0 + 8.0*hash12(cell + vSeed)) + hash12(cell)*9.0))));
      float dotm = (1.0 - smoothstep(0.12, 0.2, length((f - vec2(0.5, 0.5)) * vec2(1.0, 1.4)))) * step(0.05, vL.y);
      vec3 lc = mix(uCher, vec3(0.8, 0.9, 1.0), step(0.93, hash12(cell + 7.0)));
      col += lc * on * dotm * uLed * 14.0;
    }
    float dist = length(cameraPosition - vW);
    col = mix(col, uFog, 1.0 - exp(-dist*uFogD));
    gl_FragColor = vec4(col * uFade, 1.0);
  }`;

export class Racks {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(rows = 42, cols = 70, w = 0.62, h = 2.1, d = 0.9, aisle = 1.7) {
    const base = new THREE.BoxGeometry(w, h, d);
    base.translate(0, h / 2, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('normal', base.getAttribute('normal'));
    const P: number[] = [];
    const S: number[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = (c - cols / 2) * (w + 0.04) + Math.floor(c / 10) * 1.2;
        const z = (r - rows / 2) * aisle;
        P.push(x, 0, z);
        S.push(hash(r * 131 + c * 7.3));
      }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(S), 1));
    g.instanceCount = S.length;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: RACK_VERT,
      fragmentShader: RACK_FRAG,
      uniforms: {
        uMorph: { value: 1 },
        uRise: { value: 0 },
        uRiseT: { value: 0 },
        uRiseSpeed: { value: 30 },
        uTime: { value: 0 },
        uFogD: { value: 0.03 },
        uLed: { value: 1 },
        uFade: { value: 1 },
        uSize: { value: new THREE.Vector3(w, h, d) },
        uKey: { value: new THREE.Vector3(-0.5, 0.75, 0.4).normalize() },
        uLine: { value: new THREE.Color(0xece6d8) },
        uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
        uFog: { value: new THREE.Color(0.002, 0.003, 0.006) },
      },
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  get u() {
    return this.mat.uniforms;
  }
}

// ---------------------------------------------------------------- glyph rain (the training text)
export function glyphAtlas(chars: string, cell = 64) {
  const cols = 16;
  const rows = Math.ceil(chars.length / cols);
  const c = document.createElement('canvas');
  c.width = cols * cell;
  c.height = rows * cell;
  const x = c.getContext('2d')!;
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `400 ${Math.round(cell * 0.72)}px "Martian Mono"`;
  for (let i = 0; i < chars.length; i++) x.fillText(chars[i], (i % cols) * cell + cell / 2, Math.floor(i / cols) * cell + cell * 0.54);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return { tex: t, cols, rows, n: chars.length };
}

const RAIN_VERT = /* glsl */ `
  attribute vec3 aP; attribute vec2 aR;
  uniform float uTime, uMorph, uTop, uSpeed, uSize, uCols, uRows, uN, uAmt;
  varying vec2 vUv; varying float vA; varying float vHot;
  ${LOSS_GLSL}
  void main(){
    float ground = lossH(aP.xz, uMorph);
    float span = uTop - ground;
    float per = span / (uSpeed * (0.7 + 0.6*aR.x));
    float ph = fract(uTime / per + aR.y);
    float y = uTop - ph * span;
    vec3 c = vec3(aP.x, y, aP.z);
    // camera-facing quad
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float s = uSize * (0.6 + 0.8*aR.x);
    vec3 p = c + (right * position.x + up * position.y) * s;
    float gi = floor(fract(aR.y * 31.7 + floor(uTime*2.0 + aR.x*9.0) * 0.137) * uN);
    vec2 cell = vec2(mod(gi, uCols), floor(gi / uCols));
    vUv = (cell + (position.xy + 0.5)) / vec2(uCols, uRows);
    vUv.y = 1.0 - vUv.y;
    vUv = vec2((cell.x + position.x + 0.5) / uCols, 1.0 - (cell.y + 0.5 - position.y) / uRows);
    float dc = length(cameraPosition - c);
    vA = uAmt * smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.9, 1.0, ph)) * smoothstep(2.5, 6.0, dc);
    vHot = step(0.9, aR.x);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const RAIN_FRAG = /* glsl */ `
  uniform sampler2D tAtlas; uniform vec3 uLine, uCher;
  varying vec2 vUv; varying float vA; varying float vHot;
  void main(){
    float ink = texture2D(tAtlas, vUv).r;
    if(ink < 0.02) discard;
    gl_FragColor = vec4(mix(uLine*0.35, uCher*2.2, vHot) * ink * vA, 1.0);
  }`;

export class GlyphRain {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(center: { x: number; z: number }, half = 30, count = 26000) {
    const at = glyphAtlas('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,;:!?\'"()-');
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    const P = new Float32Array(count * 3);
    const R = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      P[i * 3] = center.x + (hash(i * 1.1) * 2 - 1) * half;
      P[i * 3 + 2] = center.z + (hash(i * 2.3 + 1) * 2 - 1) * half;
      R[i * 2] = hash(i * 3.7 + 2);
      R[i * 2 + 1] = hash(i * 5.9 + 3);
    }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 3));
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(R, 2));
    g.instanceCount = count;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: RAIN_VERT,
      fragmentShader: RAIN_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uTop: { value: 22 },
        uSpeed: { value: 4 },
        uSize: { value: 0.11 },
        uCols: { value: at.cols },
        uRows: { value: at.rows },
        uN: { value: at.n },
        uAmt: { value: 1 },
        tAtlas: { value: at.tex },
        uLine: { value: new THREE.Color(0xece6d8) },
        uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  get u() {
    return this.mat.uniforms;
  }
}
