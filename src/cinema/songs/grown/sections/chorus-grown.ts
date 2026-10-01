import * as THREE from 'three';
import { colonize, GrowthMesh, GrowthPoints, hashN, type Tree } from '../../../heroes/growth.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { rasterMask, maskAttractors, inkAt, type GlyphMask } from './chorus-type.ts';
import { CHORUS } from '../copy.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * GROWN, not crafted.
 *  - GROWN: the letters are *made of* growth. Attractors fill the letter
 *    volumes (rasterised from Big Shoulders 900), roots sit under each stem,
 *    and the tree grows up into the words. A faint SDF ghost of the letters
 *    glows Cherenkov from inside so the word reads even while it grows.
 *  - "not crafted": engraved italic serif cut into a brushed steel plate,
 *    pre-fractured into Voronoi shards that crack, then blow apart.
 */

export const GROWN_H = 3.1;

export interface GrownSet {
  group: THREE.Group;
  tree: GrowthMesh;
  pts: GrowthPoints;
  ghost: Text3D;
  ghostBack: Text3D;
  width: number;
  plate: Plate;
}

function stemRoots(M: GlyphMask, H: number, map: ReturnType<typeof maskAttractors>['map']) {
  // one root under every run of ink along the bottom rows
  const roots: [number, number, number][] = [];
  const yRow = M.y1 - (M.y1 - M.y0) * 0.04;
  let inRun = false;
  let x0 = 0;
  for (let x = M.x0 - 2; x <= M.x1 + 2; x++) {
    const ink = inkAt(M, x, yRow);
    if (ink && !inRun) {
      inRun = true;
      x0 = x;
    } else if (!ink && inRun) {
      inRun = false;
      const [lx, ly] = map.toLocal((x0 + x) / 2, yRow);
      roots.push([lx, ly - H * 0.02, 0]);
    }
  }
  return roots;
}

export function buildGrown(lens: Record<string, THREE.IUniform>): GrownSet {
  const group = new THREE.Group();
  const M = rasterMask(CHORUS.grown, '900 {px}px "Big Shoulders Display"', 420);
  const H = GROWN_H;
  const { pts: att, map } = maskAttractors(M, H, 15000, 0.34, 'fill', 9);
  const roots = stemRoots(M, H, map);
  const tree: Tree = colonize({ attractors: att, roots, influence: 0.3, kill: 0.045, step: 0.028, rTip: 0.004, rMax: 0.05, rExp: 2.3, jitter: 0.3, seed: 21, tropism: [0, 0.1, 0] });
  const mesh = new GrowthMesh(tree, { rings: 70, rTipMin: 0.3 });
  const pts = new GrowthPoints(tree, lens, 26);
  group.add(mesh, pts);

  // SDF ghost: the word glowing from inside the growth (fitted to the mask's ink box in setup)
  const ghost = text3d(CHORUS.grown, { font: 'display', size: H * 1.4, color: new THREE.Color(0.2, 0.42, 1.0), anchorX: 'center', anchorY: 'middle', outlineWidth: '0.6%', outlineColor: 0x4d8cff });
  const ghostBack = text3d(CHORUS.grown, { font: 'display', size: H * 1.4, color: new THREE.Color(0.05, 0.12, 0.35), anchorX: 'center', anchorY: 'middle' });
  for (const g of [ghost, ghostBack]) {
    const m = g.material as THREE.MeshBasicMaterial;
    m.transparent = true;
    m.depthWrite = false;
    m.blending = THREE.AdditiveBlending;
    m.toneMapped = false;
    group.add(g);
  }
  ghost.position.z = 0.02;
  ghostBack.position.z = -0.36;

  const plate = new Plate(map.width * 0.78, H * 0.36);
  plate.group.position.set(0, -H * 0.5 - 0.62, 0.55);
  group.add(plate.group);

  return { group, tree: mesh, pts, ghost, ghostBack, width: map.width, plate };
}

/** after troika has laid out the ghosts: fit their ink box to the mask's (height GROWN_H, centred) */
export function fitGhost(g: Text3D) {
  const info = g.textRenderInfo as unknown as { visibleBounds?: number[]; blockBounds: number[] } | null;
  const vb = info?.visibleBounds ?? info?.blockBounds;
  if (!vb) return;
  const h = vb[3] - vb[1];
  const k = GROWN_H / h;
  g.scale.setScalar(k);
  g.position.x = -((vb[0] + vb[2]) / 2) * k;
  g.position.y = -((vb[1] + vb[3]) / 2) * k;
}

// ---------------------------------------------------------------- the steel plate
const PLATE_VERT = /* glsl */ `
  attribute vec2 aOff;
  varying vec2 vP; varying vec3 vW; varying vec3 vN; varying float vFace; varying vec3 vL;
  void main(){
    vP = position.xy + aOff; vL = position;
    vFace = step(0.5, abs(normal.z));
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const PLATE_FRAG = /* glsl */ `
  uniform sampler2D tText; uniform vec2 uSize; uniform float uCrack, uHeat, uTime, uFogD;
  uniform vec3 uKey, uCher, uFog;
  uniform sampler2D tSeam;
  varying vec2 vP; varying vec3 vW; varying vec3 vN; varying float vFace; varying vec3 vL;
  ${NOISE}
  void main(){
    vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    vec2 uv = vP / uSize + 0.5;
    // engraved text: groove where ink; bevel from the ink gradient
    float e = 1.0/1024.0;
    float ink = texture2D(tText, uv).r;
    float ix = texture2D(tText, uv + vec2(e, 0.0)).r - texture2D(tText, uv - vec2(e, 0.0)).r;
    float iy = texture2D(tText, uv + vec2(0.0, e*4.0)).r - texture2D(tText, uv - vec2(0.0, e*4.0)).r;
    vec3 nb = n;
    if(vFace > 0.5) nb = normalize(n + (vec3(-ix, -iy, 0.0)) * 2.2);
    // brushed steel: fine horizontal streaks
    float br = vnoise(vec3(vP.x*1.5, vP.y*260.0, 0.0))*0.6 + vnoise(vec3(vP.x*6.0, vP.y*900.0, 3.0))*0.4;
    vec3 h = normalize(uKey + v);
    float ndl = clamp(dot(nb, uKey), 0.0, 1.0);
    float spec = pow(clamp(dot(nb, h), 0.0, 1.0), 38.0) * (0.55 + 0.9*br);
    float sheen = pow(clamp(dot(nb, h), 0.0, 1.0), 6.0) * 0.25;
    vec3 steel = vec3(0.018, 0.02, 0.024) * (0.35 + 0.65*ndl) * (0.7 + 0.6*br);
    // a soft light sweep travelling across the brushed face
    float sweep = exp(-pow((vP.x - (uTime*2.2 - floor(uTime*2.2/uSize.x/2.2)*uSize.x*2.2) + uSize.x) * 1.8, 2.0)) * (0.3 + 1.0*br);
    vec3 col = steel + vec3(1.0, 0.97, 0.92) * (spec*1.4 + sheen*0.15 + sweep*0.05*vFace);
    // environment: a cold gradient reflected
    vec3 r = reflect(-v, nb);
    col += vec3(0.05, 0.09, 0.18) * smoothstep(-0.2, 0.8, r.y) * 0.8;
    // groove: dark, with a lit lip
    float groove = smoothstep(0.35, 0.65, ink) * vFace;
    col = mix(col, vec3(0.004, 0.005, 0.008) + uCher*0.05*uHeat, groove*0.92);
    col += vec3(1.0, 0.96, 0.9) * clamp(ix*1.2 - iy*0.6, 0.0, 1.0) * 1.6 * vFace;
    // fracture seams glowing before the break
    float seam = texture2D(tSeam, uv).r * vFace;
    col += uCher * seam * uCrack * (2.0 + 6.0*uHeat);
    col += uCher * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) * 0.4;
    float d = length(cameraPosition - vW);
    col = mix(col, uFog, 1.0 - exp(-d*uFogD));
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Plate {
  readonly group = new THREE.Group();
  readonly shards: { mesh: THREE.Mesh; c: THREE.Vector3; dir: THREE.Vector3; axis: THREE.Vector3; speed: number; spin: number }[] = [];
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly w: number, readonly h: number, depth = 0.11, nCells = 34) {
    // engraving + seam textures
    const tc = document.createElement('canvas');
    tc.width = 2048;
    tc.height = Math.round((2048 * h) / w);
    const c2 = tc.getContext('2d')!;
    c2.fillStyle = '#000';
    c2.fillRect(0, 0, tc.width, tc.height);
    c2.fillStyle = '#fff';
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.font = `italic 300 ${Math.round(tc.height * 0.62)}px "Fraunces"`;
    c2.fillText(CHORUS.plate, tc.width / 2, tc.height * 0.5);
    // thin engraved frame rule
    c2.strokeStyle = '#fff';
    c2.lineWidth = 3;
    c2.strokeRect(tc.width * 0.02, tc.height * 0.08, tc.width * 0.96, tc.height * 0.84);
    const tText = new THREE.CanvasTexture(tc);
    tText.colorSpace = THREE.NoColorSpace;
    tText.anisotropy = 8;
    // Voronoi seeds (denser toward the impact at the left third)
    const seeds: THREE.Vector2[] = [];
    for (let i = 0; i < nCells; i++) {
      const a = hashN(i * 3.7 + 1.1);
      const b = hashN(i * 5.3 + 2.9);
      const bias = Math.pow(a, 1.4);
      seeds.push(new THREE.Vector2((bias - 0.5) * w, (b - 0.5) * h));
    }
    // seam texture: distance to the nearest Voronoi edge
    const sc = document.createElement('canvas');
    sc.width = 512;
    sc.height = Math.round((512 * h) / w);
    const s2 = sc.getContext('2d')!;
    const img = s2.createImageData(sc.width, sc.height);
    for (let y = 0; y < sc.height; y++)
      for (let x = 0; x < sc.width; x++) {
        const px = (x / sc.width - 0.5) * w;
        const py = (0.5 - y / sc.height) * h;
        let d1 = 1e9;
        let d2 = 1e9;
        for (const s of seeds) {
          const d = Math.hypot(px - s.x, py - s.y);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
        const edge = Math.max(0, 1 - (d2 - d1) / 0.035);
        const v = Math.round(255 * edge * edge);
        const k = (y * sc.width + x) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
        img.data[k + 3] = 255;
      }
    s2.putImageData(img, 0, 0);
    const tSeam = new THREE.CanvasTexture(sc);
    tSeam.colorSpace = THREE.NoColorSpace;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: PLATE_VERT,
      fragmentShader: PLATE_FRAG,
      uniforms: {
        tText: { value: tText },
        tSeam: { value: tSeam },
        uSize: { value: new THREE.Vector2(w, h) },
        uCrack: { value: 0 },
        uHeat: { value: 0 },
        uTime: { value: 0 },
        uFogD: { value: 0.03 },
        uKey: { value: new THREE.Vector3(-0.55, 0.8, 0.12).normalize() },
        uCher: { value: new THREE.Color(0x3d7bff) },
        uFog: { value: new THREE.Color(0.003, 0.004, 0.008) },
      },
    });
    // cells: clip the plate rectangle by the bisector half-planes
    for (let i = 0; i < seeds.length; i++) {
      let poly: THREE.Vector2[] = [new THREE.Vector2(-w / 2, -h / 2), new THREE.Vector2(w / 2, -h / 2), new THREE.Vector2(w / 2, h / 2), new THREE.Vector2(-w / 2, h / 2)];
      const si = seeds[i];
      for (let j = 0; j < seeds.length && poly.length; j++) {
        if (j === i) continue;
        const sj = seeds[j];
        const m = si.clone().add(sj).multiplyScalar(0.5);
        const nrm = sj.clone().sub(si);
        const out: THREE.Vector2[] = [];
        for (let k = 0; k < poly.length; k++) {
          const a = poly[k];
          const b = poly[(k + 1) % poly.length];
          const da = a.clone().sub(m).dot(nrm);
          const db = b.clone().sub(m).dot(nrm);
          if (da <= 0) out.push(a);
          if (da * db < 0) out.push(a.clone().lerp(b, da / (da - db)));
        }
        poly = out;
      }
      if (poly.length < 3) continue;
      const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
      const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
      const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x - cx, p.y - cy)));
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      g.translate(0, 0, -depth / 2);
      const off = new Float32Array(g.getAttribute('position').count * 2);
      for (let k = 0; k < off.length; k += 2) {
        off[k] = cx;
        off[k + 1] = cy;
      }
      g.setAttribute('aOff', new THREE.BufferAttribute(off, 2));
      const mesh = new THREE.Mesh(g, this.mat);
      const c = new THREE.Vector3(cx, cy, 0);
      mesh.position.copy(c);
      const dir = new THREE.Vector3(cx - -w * 0.22, cy * 1.4, 0).normalize().multiplyScalar(0.85).add(new THREE.Vector3(0, 0.25, 1.0)).normalize();
      this.shards.push({
        mesh,
        c,
        dir,
        axis: new THREE.Vector3(hashN(i * 2.2) - 0.5, hashN(i * 4.4) - 0.5, hashN(i * 6.6) - 0.5).normalize(),
        speed: 2.2 + 3.8 * hashN(i * 8.8 + 0.3) * (1.2 - Math.min(1, Math.abs(cx + w * 0.22) / w)),
        spin: 2 + 7 * hashN(i * 9.9),
      });
      this.group.add(mesh);
    }
  }
  /** tau: seconds since the shatter (<0 = intact); crack 0..1; heat 0..1 */
  pose(tau: number, crack: number, heat: number, t: number) {
    const u = this.mat.uniforms;
    u.uCrack.value = crack;
    u.uHeat.value = heat;
    u.uTime.value = t;
    const q = new THREE.Quaternion();
    for (const s of this.shards) {
      if (tau <= 0) {
        s.mesh.position.copy(s.c);
        s.mesh.quaternion.identity();
        continue;
      }
      // a violent first instant, then drift (drag), a little fall
      const d = s.speed * (1 - Math.exp(-tau / 0.35)) * 0.9 + s.speed * 0.12 * tau;
      s.mesh.position.copy(s.c).addScaledVector(s.dir, d);
      s.mesh.position.y -= 0.5 * tau * tau;
      q.setFromAxisAngle(s.axis, s.spin * (1 - Math.exp(-tau / 0.5)) * 1.2 + s.spin * 0.15 * tau);
      s.mesh.quaternion.copy(q);
    }
  }
}
