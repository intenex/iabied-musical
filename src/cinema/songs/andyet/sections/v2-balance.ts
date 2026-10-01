import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { perlin } from './v2-sdf.ts';
import { brassMat } from './v2-world.ts';
import { tagTexture, plateTexture, dialTexture } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Shot 1 of verse 2: THE BRASS BALANCE ("It ain't the size, it's the wiring,
 * it's the way that it's made"). Book, Ch. 1: the whale-god objects that the
 * hominids "don't even have the largest brains"; "It's not all about size.
 * The design of their brain has something to do with it too."
 *
 *  - a brass apothecary balance: stepped foot, column, knife-edge pivot,
 *    pointer over an engraved dial, two pans on three rods each;
 *  - the HUMAN brain (≈ 1.4 kg): smoky glass, its wiring (thousands of
 *    tract fibres) glowing Cherenkov blue inside;
 *  - the WHALE brain (≈ 8 kg, 1.79× the length: mass ratio 5.7, cube root):
 *    blue-grey porcelain, folds inked;
 *  - a flip plate on the column, WEIGHING: SIZE → WEIGHING: DESIGN;
 *  - paper tags on strings with each brain's weight.
 *
 * State is a pure function of the parameters passed to pose().
 */

/** brain shape: unit direction -> surface point (x left/right, y up, z front) */
function brainPoint(d: THREE.Vector3, out: THREE.Vector3): number {
  let rx = 0.7, ry = 0.6;
  const rz = 0.95;
  rx *= 1 - 0.1 * Math.max(0, d.z);
  ry *= 1 - 0.08 * Math.max(0, -d.z);
  out.set(d.x * rx, d.y * ry, d.z * rz);
  // flat underside
  if (out.y < -0.16) out.y = -0.16 + (out.y + 0.16) * 0.5;
  // temporal lobes bulge low at the sides
  const tl = 0.07 * Math.exp(-(((out.y + 0.12) / 0.2) ** 2)) * Math.exp(-(((out.z - 0.1) / 0.4) ** 2));
  out.x += Math.sign(out.x) * tl;
  // the longitudinal fissure between the hemispheres
  const fis = 0.1 * Math.exp(-((out.x / 0.07) ** 2)) * THREE.MathUtils.smoothstep(out.y, -0.25, 0.35);
  out.multiplyScalar(1 - fis);
  // gyri and sulci: narrow grooves where a warped noise crosses zero
  const q = out.clone().multiplyScalar(5.6);
  const wx = perlin(q.x * 0.7 + 3.1, q.y * 0.7, q.z * 0.7) * 1.3;
  const wy = perlin(q.x * 0.7, q.y * 0.7 + 7.7, q.z * 0.7) * 1.3;
  const wz = perlin(q.x * 0.7, q.y * 0.7, q.z * 0.7 + 1.9) * 1.3;
  const n = perlin(q.x + wx, q.y + wy, q.z + wz);
  const groove = 1 - THREE.MathUtils.smoothstep(Math.abs(n), 0.0, 0.13);
  const n2 = perlin(q.x * 2.1 + 11, q.y * 2.1 + wx, q.z * 2.1);
  const groove2 = (1 - THREE.MathUtils.smoothstep(Math.abs(n2), 0.0, 0.12)) * 0.45;
  const g = Math.max(groove, groove2) + fis * 4;
  out.multiplyScalar(1 - 0.05 * Math.min(1, g));
  return Math.min(1, g);
}

export function brainGeometry(detail = 90) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const fold = new Float32Array(p.count);
  const d = new THREE.Vector3();
  const o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    fold[i] = brainPoint(d, o);
    p.setXYZ(i, o.x, o.y, o.z);
  }
  g.setAttribute('fold', new THREE.BufferAttribute(fold, 1));
  g.computeVertexNormals();
  return g;
}

/** porcelain brain: lit, folds inked dark */
function porcelainMat(tint: THREE.Color) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.38, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float fold; varying float vFold;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFold = fold;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFold;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(1.0, 0.18, smoothstep(0.35, 0.95, vFold));');
  };
  return m;
}

/** smoky glass brain with engraved folds (drawn over the wiring) */
function glassMat() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uKey: { value: new THREE.Vector3(-0.55, 0.95, 0.42).normalize() },
      uAlpha: { value: 1 },
      uLit: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float fold; varying float vFold; varying vec3 vN; varying vec3 vW;
      void main(){ vFold = fold; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uKey; uniform float uAlpha, uLit; varying float vFold; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
        if(!gl_FrontFacing){
          // seen from inside: dark smoky walls, the folds faintly engraved
          float s2 = smoothstep(0.4, 0.95, vFold);
          gl_FragColor = vec4(vec3(0.012, 0.016, 0.03) + vec3(0.1, 0.16, 0.32) * s2 * (0.3 + uLit * 0.5), 0.96 * uAlpha);
          return;
        }
        float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
        vec3 h = normalize(uKey + v);
        float spec = pow(clamp(dot(n, h), 0.0, 1.0), 90.0) * 2.2 + pow(clamp(dot(n, h), 0.0, 1.0), 12.0) * 0.18;
        float dif = clamp(dot(n, uKey), 0.0, 1.0);
        float sul = smoothstep(0.4, 0.95, vFold);
        vec3 glass = vec3(0.012, 0.015, 0.024);
        vec3 col = glass + vec3(1.0, 0.96, 0.9) * spec + vec3(0.35, 0.5, 0.9) * fr * 0.8;
        // engraved lines along the sulci: bone, brighter where lit, blue as the wiring blazes
        col += mix(vec3(0.85, 0.8, 0.72) * (0.15 + 0.6 * dif), vec3(0.4, 0.62, 1.4), uLit * 0.6) * sul * 0.55;
        float a = clamp(0.72 + fr * 0.3 + sul * 0.2 + spec, 0.0, 1.0) * uAlpha;
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** the wiring: tract fibres inside the human brain (additive lines with travelling pulses) */
function wiring(n: number) {
  const pos: number[] = [];
  const uu: number[] = [];
  const sd: number[] = [];
  const nodes: number[] = [];
  const rnd = (() => {
    let s = 42;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  })();
  const surf = (out: THREE.Vector3) => {
    const d = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    brainPoint(d, out);
    return out.multiplyScalar(0.8 + rnd() * 0.12);
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const SEG = 22;
  for (let i = 0; i < n; i++) {
    surf(a);
    const kind = rnd();
    if (kind < 0.5) {
      // U-fibre to a nearby fold
      b.copy(a).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.55));
      const d = b.clone().normalize();
      brainPoint(d, b);
      b.multiplyScalar(0.82);
      c.copy(a).add(b).multiplyScalar(0.5).multiplyScalar(0.72);
    } else if (kind < 0.8) {
      // long association bundle, front to back in one hemisphere
      surf(b);
      b.x = Math.abs(b.x) * Math.sign(a.x || 1);
      b.z = -Math.sign(a.z || 1) * Math.abs(b.z);
      c.set(a.x * 0.55, 0.1 + rnd() * 0.12, (a.z + b.z) * 0.2);
    } else {
      // across the midline (the corpus callosum)
      surf(b);
      b.x = -Math.sign(a.x || 1) * Math.abs(b.x);
      c.set(0, 0.12 + rnd() * 0.08, (a.z + b.z) * 0.35);
    }
    const s = rnd();
    for (let k = 0; k < SEG; k++) {
      const t0 = k / SEG, t1 = (k + 1) / SEG;
      for (const [t, v] of [[t0, p], [t1, q]] as [number, THREE.Vector3][]) {
        const u = 1 - t;
        v.set(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z);
        pos.push(v.x, v.y, v.z);
        uu.push(t);
        sd.push(s);
      }
    }
    nodes.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('u', new THREE.Float32BufferAttribute(uu, 1));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(sd, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLit: { value: 0 }, uBase: { value: 0.3 } },
    vertexShader: /* glsl */ `attribute float u; attribute float seed; varying float vU; varying float vS; varying float vD;
      void main(){ vU = u; vS = seed; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uTime, uLit, uBase; varying float vU; varying float vS; varying float vD;
      void main(){
        float ph = fract(vU * 1.0 - uTime * (0.6 + vS * 0.9) + vS * 7.0);
        float pulse = exp(-pow((ph - 0.5) * 9.0, 2.0));
        float e = uBase * (0.3 + 0.7 * vS) + uLit * (0.12 + 0.9 * pulse);
        vec3 c = mix(vec3(0.08, 0.26, 1.0), vec3(0.4, 0.66, 1.0), pulse * uLit);
        gl_FragColor = vec4(c * e * 1.1, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(g, mat);
  lines.frustumCulled = false;
  // the nodes: soft bokeh points at the fibre ends
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.Float32BufferAttribute(nodes, 3));
  const ns = new Float32Array(nodes.length / 3).map((_, i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1);
  ng.setAttribute('seed', new THREE.BufferAttribute(ns, 1));
  return { lines, mat, nodeGeo: ng };
}

export interface Balance {
  root: THREE.Group;
  /** the human brain's centre in world space (the opening push starts inside it) */
  humanCenter: THREE.Vector3;
  whaleCenter: THREE.Vector3;
  pose(p: BalancePose): void;
  /** turn the weight tags and the SIZE/DESIGN plate to face the camera */
  face(cam: THREE.Vector3): void;
  wireMat: THREE.ShaderMaterial;
  glass: THREE.ShaderMaterial;
}
export interface BalancePose {
  t: number;
  /** beam angle (radians, + = whale side down) */
  beam: number;
  /** whale brain drop: 0 = high above, 1 = in the pan */
  whaleDrop: number;
  /** impact squash 0..1 */
  squash: number;
  /** plate flip 0 (SIZE) .. 1 (DESIGN) */
  flip: number;
  /** wiring blaze 0..1 */
  lit: number;
}

/** human brain length (world units) */
export const BRAIN_LEN = 0.3;
const PIVOT_Y = 0.98;
const ARM = 0.5;
const HANG = 0.44;
const PAN_R = 0.2;
/** the weight tags' width (world units; 2:1) and the SIZE/DESIGN plate (sized to read on a phone) */
const TAG_W = 0.34;
const PLATE_W = 0.5;
const PLATE_H = 0.138;
const PLATE_Y = 0.4;

export function buildBalance(lens: Record<string, THREE.IUniform>): Balance {
  const root = new THREE.Group();
  root.name = 'v2-balance';
  const brass = brassMat(0.28);
  const brassDark = brassMat(0.42, 0xa57a39);
  const prof = [
    [0, 0], [0.3, 0], [0.31, 0.012], [0.3, 0.026], [0.25, 0.034], [0.245, 0.05], [0.2, 0.058], [0.16, 0.074], [0.1, 0.09], [0.07, 0.108], [0.052, 0.13],
    [0.046, 0.15], [0.05, 0.16], [0.04, 0.17], [0.034, 0.84], [0.044, 0.85], [0.05, 0.87], [0.036, 0.88], [0.03, 0.93], [0.04, 0.945], [0.0, 0.95],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const base = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), brass);
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);
  // fluting rings on the column
  for (const y of [0.3, 0.55, 0.78]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.006, 8, 40).rotateX(Math.PI / 2), brassDark);
    r.position.y = y;
    root.add(r);
  }
  // pivot block
  const pivot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.07), brassDark);
  pivot.position.y = PIVOT_Y - 0.02;
  pivot.castShadow = true;
  root.add(pivot);
  // the dial: an engraved brass arc behind the pointer
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.22, 64, Math.PI * 0.28, Math.PI * 0.44), new THREE.MeshStandardMaterial({ map: dialTexture(), metalness: 0.85, roughness: 0.35, color: 0xffffff, transparent: true, side: THREE.DoubleSide }));
  dial.position.set(0, PIVOT_Y, -0.045);
  root.add(dial);
  // beam: tapered bar with finials
  const beam = new THREE.Group();
  beam.position.y = PIVOT_Y;
  root.add(beam);
  const bg = new THREE.BoxGeometry(ARM * 2, 0.034, 0.024, 40, 1, 1);
  const bp = bg.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const k = 1 - 0.55 * Math.abs(x / ARM);
    bp.setY(i, bp.getY(i) * k + 0.004 * Math.cos((x / ARM) * Math.PI));
  }
  bg.computeVertexNormals();
  const beamMesh = new THREE.Mesh(bg, brass);
  beamMesh.castShadow = true;
  beam.add(beamMesh);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.018, 20, 12), brass);
    fin.position.x = s * ARM;
    fin.castShadow = true;
    beam.add(fin);
  }
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.2, 8).translate(0, 0.1, 0), brassDark);
  pointer.position.z = -0.025;
  beam.add(pointer);
  // pans: shallow bowls on three rods each
  const panProf = [
    [0, -0.012], [0.1, -0.01], [0.17, -0.002], [PAN_R, 0.018], [PAN_R + 0.008, 0.024], [PAN_R + 0.004, 0.028], [PAN_R - 0.006, 0.02], [0.16, 0.006], [0.1, -0.002], [0, -0.004],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const panGeo = new THREE.LatheGeometry(panProf, 72);
  const rodGeo = new THREE.CylinderGeometry(0.0025, 0.0025, 1, 6).translate(0, 0.5, 0);
  const pans: THREE.Group[] = [];
  for (let s = 0; s < 2; s++) {
    const g = new THREE.Group();
    const pan = new THREE.Mesh(panGeo, brass);
    pan.castShadow = true;
    pan.receiveShadow = true;
    pan.position.y = -HANG;
    g.add(pan);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      const rim = new THREE.Vector3(Math.cos(a) * (PAN_R - 0.004), -HANG + 0.022, Math.sin(a) * (PAN_R - 0.004));
      const rod = new THREE.Mesh(rodGeo, brassDark);
      rod.position.copy(rim);
      rod.lookAt(0, 0, 0);
      rod.rotateX(Math.PI / 2);
      rod.scale.y = rim.length();
      rod.castShadow = true;
      g.add(rod);
    }
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 8, 20), brassDark);
    hook.position.y = 0.0;
    g.add(hook);
    root.add(g);
    pans.push(g);
  }
  // the brains
  const geo = brainGeometry(96);
  const human = new THREE.Group();
  const glass = glassMat();
  const shell = new THREE.Mesh(geo, glass);
  shell.renderOrder = 1;
  const W = wiring(700);
  W.lines.renderOrder = 2;
  human.add(W.lines);
  human.add(shell);
  // glints at the fibre ends (bokeh-aware points)
  const glintMat = new THREE.ShaderMaterial({
    uniforms: { ...lens, uLit: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `attribute float seed; uniform float uFocus, uCoC, uPxH, uLit, uTime; uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft;
      void main(){ vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0); gl_Position = uBaseProj * mv; float z = max(0.02, -mv.z);
        float core = (0.4 + seed) * uPxH * 0.0006 / z; float coc = uCoC * abs(1.0/z - 1.0/uFocus); float size = max(core, coc);
        gl_PointSize = clamp(size, 1.0, 120.0);
        float tw = 0.5 + 0.5 * sin(uTime * (3.0 + seed * 5.0) + seed * 40.0);
        vA = (0.08 + uLit * (0.4 + 0.6 * tw)) * clamp((core*core)/(size*size), 0.02, 1.0); vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `varying float vA; varying float vSoft; void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
        float f = mix(1.0 - r*r, 0.85 + 0.15*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.92, 1.0, r)); gl_FragColor = vec4(vec3(0.45, 0.65, 1.0) * vA * f * 2.0, 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glints = new THREE.Points(W.nodeGeo, glintMat);
  glints.frustumCulled = false;
  glints.renderOrder = 2;
  human.add(glints);
  const hs = BRAIN_LEN / 1.9;
  human.scale.setScalar(hs);
  // a hidden shadow proxy (the glass shell casts a soft shadow)
  const proxy = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  proxy.castShadow = true;
  human.add(proxy);
  root.add(human);
  const whale = new THREE.Mesh(geo, porcelainMat(new THREE.Color(0.34, 0.39, 0.47)));
  whale.castShadow = true;
  whale.receiveShadow = true;
  const ws = hs * Math.cbrt(8 / 1.4);
  whale.scale.setScalar(ws);
  root.add(whale);
  // the flip plate on the column (pivots round the column to face the camera)
  const plate = new THREE.Group();
  plate.position.set(0, PLATE_Y, 0);
  root.add(plate);
  const plateIn = new THREE.Group();
  plateIn.position.z = 0.05;
  plate.add(plateIn);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(PLATE_W + 0.04, PLATE_H + 0.03, 0.014), brassDark);
  frame.position.z = -0.009;
  frame.castShadow = true;
  plateIn.add(frame);
  const flipG = new THREE.Group();
  flipG.position.z = 0.008;
  plateIn.add(flipG);
  const pm = (tex: THREE.Texture) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x1a140d, roughness: 0.5 });
  const flipMesh = new THREE.Mesh(new THREE.BoxGeometry(PLATE_W, PLATE_H, 0.006), [edge, edge, edge, edge, pm(plateTexture(V2.balance.plateA, false)), pm(plateTexture(V2.balance.plateB, true))]);
    flipG.add(flipMesh);
  // tags
  const tagGeo = new THREE.PlaneGeometry(TAG_W, TAG_W / 2);
  const tags = [V2.balance.whale, V2.balance.human].map((t) => {
    const m = new THREE.Mesh(tagGeo, new THREE.MeshStandardMaterial({ map: tagTexture(t.name, t.kg), roughness: 0.85, side: THREE.DoubleSide, transparent: true }));
    m.castShadow = true;
    const g = new THREE.Group();
    m.position.y = -0.04 - TAG_W / 4;
    g.add(m);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.04, 4).translate(0, -0.02, 0), new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 }));
    g.add(str);
    root.add(g);
    return g;
  });

  const humanCenter = new THREE.Vector3();
  const whaleCenter = new THREE.Vector3();
  const end = new THREE.Vector3();
  const pose = (p: BalancePose) => {
    beam.rotation.z = p.beam;
    // beam ends: left (whale) = -x, right (human) = +x
    for (let s = 0; s < 2; s++) {
      const sx = s === 0 ? -1 : 1;
      end.set(sx * ARM * Math.cos(p.beam), PIVOT_Y + sx * ARM * Math.sin(p.beam), 0);
      pans[s].position.copy(end);
      // a little pendulum lag on the pans
      pans[s].rotation.z = -p.beam * 0.12;
      const tag = tags[s];
      tag.visible = s === 1 || p.whaleDrop >= 1;
      tag.position.set(end.x - sx * 0.07, end.y - HANG + 0.012, PAN_R * 0.92);
      // a little sway; face() turns it to the camera
      tag.userData.sway = [0.08 + Math.sin(p.t * 1.7 + s) * 0.04, Math.sin(p.t * 1.1 + s * 2) * 0.06, Math.sin(p.t * 2.3 + s) * 0.04];
    }
    const hp = pans[1].position;
    human.position.set(hp.x, hp.y - HANG + 0.016 + 0.32 * BRAIN_LEN * 0.6, hp.z);
    human.rotation.set(0, -0.5, 0);
    humanCenter.copy(human.position);
    const wp = pans[0].position;
    const restY = wp.y - HANG + 0.016 + 0.32 * BRAIN_LEN * 0.6 * Math.cbrt(8 / 1.4);
    const sq = p.squash;
    whale.position.set(wp.x, THREE.MathUtils.lerp(restY + 1.2, restY, p.whaleDrop) - sq * 0.02, wp.z);
    whale.scale.set(ws * (1 + sq * 0.08), ws * (1 - sq * 0.12), ws * (1 + sq * 0.08));
    whale.rotation.set(0.05, 0.6 + (1 - p.whaleDrop) * 0.5, 0);
    whale.visible = p.whaleDrop > 0;
    whaleCenter.copy(whale.position);
    flipG.rotation.x = Math.PI * p.flip;
    W.mat.uniforms.uTime.value = p.t;
    W.mat.uniforms.uLit.value = p.lit;
    W.mat.uniforms.uBase.value = 0.35 + p.lit * 0.2;
    glintMat.uniforms.uLit.value = p.lit;
    glintMat.uniforms.uTime.value = p.t;
    glass.uniforms.uLit.value = p.lit;
  };
  /** turn the tags and the plate to face the camera (call after pose and after the camera is placed) */
  const wpos = new THREE.Vector3();
  const face = (cam: THREE.Vector3) => {
    root.updateMatrixWorld(true);
    for (const tag of tags) {
      tag.getWorldPosition(wpos);
      const sw = (tag.userData.sway as number[]) ?? [0, 0, 0];
      tag.rotation.set(sw[0], Math.atan2(cam.x - wpos.x, cam.z - wpos.z) + sw[1], sw[2], 'YXZ');
    }
    plate.getWorldPosition(wpos);
    plate.rotation.y = Math.atan2(cam.x - wpos.x, cam.z - wpos.z);
  };
  return { root, humanCenter, whaleCenter, pose, face, wireMat: W.mat, glass };
}
