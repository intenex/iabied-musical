import * as THREE from 'three';
import { loadFont } from './v2-atlas.ts';
import { fitWidth } from '../../../kit/fit.ts';

/** widest a number may be in its atlas cell (fraction of the cell; the cell frame is at 0.92) */
const ATLAS_INK_W = 0.82;

/**
 * THE LATTICE OF NUMBERS: every cell a visible number, and nothing learned
 * from any of them. Three nested grids of number-glyph points:
 *  - level 0: the child's own voxels (it snaps into these), plus a thinning
 *    halo of cells around it;
 *  - level 1: a coarser grid filling the inner galaxy;
 *  - level 2: a spiral galaxy of grid cells, hundreds of units across.
 * Each level fades in behind an expanding front, so the pull-back reveals
 * the lattice is the size of a galaxy. Points defocus themselves.
 */

export async function numberAtlas(n = 64, cell = 256) {
  await loadFont('V2Mono', '/fonts/static/MartianMono-500.ttf');
  await document.fonts.load('400 64px "V2Mono"');
  const cols = Math.ceil(Math.sqrt(n));
  const cv = document.createElement('canvas');
  cv.width = cols * cell;
  cv.height = cols * cell;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const strs: string[] = [];
  for (let i = 0; i < n; i++) {
    const h = Math.sin(i * 91.7 + 3.1) * 43758.5453;
    const f = h - Math.floor(h);
    const v = (f - 0.5) * 2.6;
    strs.push((v < 0 ? '-' : '') + Math.abs(v).toFixed(3));
  }
  // every point sprite shows exactly one cell, so a number wider than its cell is cut
  // at the cell's edge and its neighbour's digits bleed in: size them all (one size,
  // it's a mono face) so the widest fits inside the shader's faint cell frame (0.92
  // of the cell) with a margin
  const widest = strs.reduce((a, b) => (b.length > a.length ? b : a));
  fitWidth(c, widest, cell * ATLAS_INK_W, { id: 'grown/lattice/number-atlas', family: 'V2Mono', weight: 400, maxSize: Math.round(cell * 0.24), minSize: Math.round(cell * 0.12) });
  strs.forEach((s, i) => c.fillText(s, (i % cols) * cell + cell / 2, Math.floor(i / cols) * cell + cell / 2));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return { tex, cols, strs };
}

export interface LatticeParams {
  time: number;
  /** level 0 cells appear at l0 + order * lSpread */
  l0: number;
  lSpread: number;
  /** radius of the expanding front for the halo / levels 1-2 (world units) */
  front: number;
  bright: number;
  /** a travelling wave through the whole lattice (the numbers begin to talk) */
  wave: number;
  waveR: number;
}

export class Lattice {
  readonly points: THREE.Points;
  readonly ring: THREE.Points;
  readonly ringMat: THREE.ShaderMaterial;
  readonly mat: THREE.ShaderMaterial;
  readonly cells0: THREE.Vector3[] = [];
  readonly core: THREE.Vector3;

  constructor(
    lens: Record<string, THREE.IUniform>,
    atlas: { tex: THREE.Texture; cols: number },
    childPts: Float32Array,
    childModel: THREE.Matrix4,
    opts: { gridH: number; center: THREE.Vector3; galaxyNormal: THREE.Vector3 },
  ) {
    const gh = opts.gridH;
    const pos: number[] = [];
    const info: number[] = []; // level, seed, glyph, order
    const hash = (x: number) => {
      const v = Math.sin(x * 12.9898 + 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    // level 0: the child's voxels
    const seen = new Set<string>();
    const P = new THREE.Vector3();
    let yMin = 1e9, yMax = -1e9;
    const tmp: [number, number, number][] = [];
    for (let i = 0; i < childPts.length / 3; i += 3) {
      P.set(childPts[i * 3], childPts[i * 3 + 1], childPts[i * 3 + 2]).applyMatrix4(childModel);
      const kx = Math.floor(P.x / gh), ky = Math.floor(P.y / gh), kz = Math.floor(P.z / gh);
      const key = `${kx},${ky},${kz}`;
      if (seen.has(key)) continue;
      seen.add(key);
      tmp.push([kx, ky, kz]);
      yMin = Math.min(yMin, (ky + 0.5) * gh);
      yMax = Math.max(yMax, (ky + 0.5) * gh);
    }
    for (const [kx, ky, kz] of tmp) {
      const c = new THREE.Vector3((kx + 0.5) * gh, (ky + 0.5) * gh, (kz + 0.5) * gh);
      this.cells0.push(c);
      const s = hash(kx * 7.1 + ky * 13.7 + kz * 3.3);
      pos.push(c.x, c.y, c.z);
      info.push(0, s, Math.floor(hash(s * 99.0) * 64), (yMax - c.y) / Math.max(0.01, yMax - yMin));
    }
    // level 1: the lattice itself: a regular crystal of number cells around the
    // child (every 6th cell), thinning with distance; revealed by the expanding front
    const C = opts.center;
    const R0 = 16;
    const K = 6;
    const kc = [Math.round(C.x / gh / K) * K, Math.round(C.y / gh / K) * K, Math.round(C.z / gh / K) * K];
    const span = Math.ceil(R0 / gh / K);
    let hi = 0;
    for (let a = -span; a <= span; a++)
      for (let b = -span; b <= span; b++)
        for (let c3 = -span; c3 <= span; c3++) {
          const kx = kc[0] + a * K, ky = kc[1] + b * K, kz = kc[2] + c3 * K;
          const x = (kx + 0.5) * gh, y = (ky + 0.5) * gh, z = (kz + 0.5) * gh;
          const r = Math.hypot(x - C.x, y - C.y, z - C.z);
          hi++;
          if (r > R0 || r < 1.2) continue;
          const key = `${kx},${ky},${kz}`;
          if (seen.has(key)) continue;
          seen.add(key);
          pos.push(x, y, z);
          info.push(1, hash(hi * 5.3), Math.floor(hash(hi * 7.9) * 64), r);
        }
    // galaxy: a disc through the child with two log-spiral arms, snapped to coarse grids
    const nG = opts.galaxyNormal.clone().normalize();
    const e1 = new THREE.Vector3().crossVectors(nG, new THREE.Vector3(0, 0, 1)).normalize();
    const e2 = new THREE.Vector3().crossVectors(nG, e1).normalize();
    // the child sits out in an arm, ~140 units from the core
    const core = C.clone().addScaledVector(e1, -38);
    this.core = core;
    const addGalaxy = (count: number, grid: number, rMax: number, level: number, seed: number) => {
      for (let i = 0; i < count; i++) {
        const a = hash(i * 1.7 + seed), b = hash(i * 2.9 + seed * 3.1), c = hash(i * 4.3 + seed * 1.7), d = hash(i * 6.1 + seed * 2.3);
        const bulge = d > 0.86;
        const r = bulge ? rMax * 0.12 * Math.sqrt(-2 * Math.log(Math.max(1e-4, a))) * 0.6 : -(rMax / 3.2) * Math.log(1 - a * 0.985) + rMax * 0.04;
        const arm = b < 0.5 ? 0 : Math.PI;
        const spread = (c - 0.5) * (1.5 - 0.8 * Math.min(1, r / rMax)) * (0.35 + 0.65 * hash(i * 11.7 + seed));
        const th = bulge ? b * Math.PI * 2 : arm + Math.log(1 + r / 5) * 2.1 + spread + (d < 0.3 ? (d - 0.15) * 4 : 0);
        const hgt = (hash(i * 8.3 + seed) - 0.5) * rMax * (bulge ? 0.12 : 0.04) * Math.exp(-r / rMax);
        const p = core.clone().addScaledVector(e1, Math.cos(th) * r).addScaledVector(e2, Math.sin(th) * r).addScaledVector(nG, hgt);
        const q = level < 2.5 ? p.divideScalar(grid).floor().addScalar(0.5).multiplyScalar(grid) : p;
        pos.push(q.x, q.y, q.z);
        info.push(level, hash(i * 9.1 + seed), Math.floor(hash(i * 3.3 + seed) * 64), q.distanceTo(C));
      }
    };
    addGalaxy(60000, 0.5, 55, 2, 11);
    addGalaxy(150000, 1.25, 105, 3, 29);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(info), 4));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...lens,
        uTime: { value: 0 },
        uL0: { value: 1e9 },
        uLSpread: { value: 1 },
        uFront: { value: 0 },
        uBright: { value: 1 },
        uWave: { value: 0 },
        uWaveR: { value: 0 },
        uCenter: { value: C.clone() },
        uAtlas: { value: atlas.tex },
        uCols: { value: atlas.cols },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aInfo;
        uniform mat4 uBaseView, uBaseProj;
        uniform float uFocus, uCoC, uPxH, uTime, uL0, uLSpread, uFront, uBright, uWave, uWaveR;
        uniform vec3 uCenter;
        varying vec4 vCol; varying float vSoft; varying float vGlyph; varying float vSize;
        void main(){
          float level = aInfo.x; float seed = aInfo.y; float ord = aInfo.w;
          vec3 p = position;
          float a; float wsz;
          if(level < 0.5){
            float tl = uL0 + ord * uLSpread + 0.25;
            a = smoothstep(tl, tl + 0.35, uTime);
            wsz = 0.22;
          } else {
            a = 1.0 - smoothstep(uFront*0.7, uFront, ord);
            wsz = level < 1.5 ? 0.16 : level < 2.5 ? 0.22 : 0.6;
          }
          // flicker: numbers update as if something is computing
          float fl = 0.65 + 0.35*sin(uTime*(2.0 + seed*6.0) + seed*40.0);
          vec3 cher = vec3(0.3, 0.58, 1.6);
          vec3 bone = vec3(0.93, 0.89, 0.82);
          vec3 col = level < 0.5 ? mix(bone*1.1, cher*1.2, step(0.7, seed)) * fl : mix(cher, bone, step(0.85, seed)) * 0.9 * fl * exp(-ord / 7.0);
          if(level > 1.5) col = mix(cher*0.5, bone*0.8, smoothstep(0.55, 1.0, seed));
          // the wave: a shell of light rolling out through the lattice
          // the wave: a shell of light rolling out from the child through the galaxy.
          // Ahead of it the numbers are dim and still; the shell blazes; behind it they
          // stay lit (the numbers have started to talk)
          float dc = distance(p, uCenter);
          float sw = 1.5 + 0.04 * uWaveR;
          float sh = exp(-pow((dc - uWaveR) / sw, 2.0));
          float behind = smoothstep(uWaveR + sw, uWaveR - sw, dc);
          col *= mix(1.0, mix(0.4, 0.95, behind) + 9.0 * sh, uWave);
          col = mix(col, col * vec3(0.75, 1.0, 1.7) + vec3(0.1, 0.16, 0.3) * sh * 3.0, uWave * sh);
          col *= uBright;
          vec4 mv = uBaseView * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = wsz * uBaseProj[1][1] * uPxH * 0.5 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(max(core, 1.3), coc);
          gl_PointSize = clamp(size, 1.0, 96.0);
          float energy = clamp((max(core,1.3)*max(core,1.3))/(size*size), 0.02, 1.0);
          // sub-pixel cells still add up to light: keep their energy as a star
          energy *= clamp(core / 1.3, 0.05, 1.0) * (level > 1.5 ? 0.24 : 1.0);
          vCol = vec4(col * energy, a);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vSize = core;
          vGlyph = aInfo.z;
          if(z < 0.3 || a < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform float uCols;
        varying vec4 vCol; varying float vSoft; varying float vGlyph; varying float vSize;
        void main(){
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c) * 2.0;
          float disc = (1.0 - smoothstep(0.7, 1.0, r)) * mix(1.0 - r*r, 1.0, vSoft);
          float k = smoothstep(7.0, 16.0, vSize) * (1.0 - vSoft);
          float gl = 0.0;
          if(k > 0.0){
            vec2 cell = vec2(mod(vGlyph, uCols), floor(vGlyph / uCols));
            vec2 uv = (cell + gl_PointCoord) / uCols;
            gl = texture2D(uAtlas, vec2(uv.x, 1.0 - uv.y)).a * 2.2;
            // a faint cell frame
            vec2 e = abs(c);
            float fr = step(0.46, max(e.x, e.y)) * step(max(e.x, e.y), 0.49) * 0.35;
            gl = max(gl, fr);
          }
          float shape = mix(disc, gl, k);
          if(r > 1.0 && k < 0.5) discard;
          gl_FragColor = vec4(vCol.rgb * shape * vCol.a, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    // the wave front drawn explicitly: a ring of light in the galaxy plane
    const NR = 5000;
    const rp = new Float32Array(NR * 3);
    for (let i = 0; i < NR; i++) {
      const a = (i / NR) * Math.PI * 2;
      const j = hash(i * 3.7 + 1.0) - 0.5, k = hash(i * 5.1 + 2.0) - 0.5;
      rp[i * 3] = Math.cos(a);
      rp[i * 3 + 1] = Math.sin(a);
      rp[i * 3 + 2] = j * 0.05 + k * 0.03;
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.ringMat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uR: { value: 0 }, uA: { value: 0 }, uC: { value: C.clone() }, uE1: { value: e1.clone() }, uE2: { value: e2.clone() }, uN: { value: nG.clone() } },
      vertexShader: /* glsl */ `
        uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH, uR, uA; uniform vec3 uC, uE1, uE2, uN;
        varying vec3 vCol; varying float vSoft;
        void main(){
          vec3 p = uC + (uE1 * position.x + uE2 * position.y) * uR * (1.0 + position.z) + uN * position.z * uR * 0.3;
          vec4 mv = uBaseView * vec4(p, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = max(2.2, 0.004 * uR * uBaseProj[1][1] * uPxH * 0.5 / z);
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 40.0);
          vCol = vec3(0.45, 0.72, 1.9) * uA * 2.3 * clamp((core*core)/(size*size), 0.05, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if(uA < 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol; varying float vSoft;
        void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if(r > 1.0) discard; gl_FragColor = vec4(vCol * mix(1.0 - r*r, 1.0, vSoft), 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ring = new THREE.Points(rg, this.ringMat);
    this.ring.frustumCulled = false;
    this.points.frustumCulled = false;
  }

  update(p: Partial<LatticeParams>) {
    const u = this.mat.uniforms;
    if (p.time !== undefined) u.uTime.value = p.time;
    if (p.l0 !== undefined) u.uL0.value = p.l0;
    if (p.lSpread !== undefined) u.uLSpread.value = p.lSpread;
    if (p.front !== undefined) u.uFront.value = p.front;
    if (p.bright !== undefined) u.uBright.value = p.bright;
    if (p.wave !== undefined) u.uWave.value = p.wave;
    if (p.waveR !== undefined) u.uWaveR.value = p.waveR;
    if (p.waveR !== undefined) this.ringMat.uniforms.uR.value = p.waveR;
    if (p.wave !== undefined) this.ringMat.uniforms.uA.value = p.wave * (1 - Math.min(1, Math.max(0, (u.uWaveR.value - 60) / 110)));
  }
}
