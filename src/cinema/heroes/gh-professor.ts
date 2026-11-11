import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';
import { blockFont, type BlockFont } from './blocktype.ts';
import { drift, fanWave } from './gh-voice.ts';

/**
 * THE PROFESSOR, THE STUDENT AND THE LECTURE STAGE (No. 04 "Go Hard").
 * Ch. 3's opening parable, as a 1960s caper title sequence: Saul Bass in 3D.
 * Everything is cut paper and card with real thickness, hand-cut edges, fibre
 * and tooth, posed like a paper marionette (pinned joints), lit by real
 * spotlights that cast real shadows between the layers.
 *
 * Units: metres. Stage floor y = 0. The audience looks down -z (the stage's
 * front edge is at z = STAGE.apron, the backdrop at z = STAGE.back). Figures
 * stand in the plane z = their pos.z and face +x (stage left to right) in profile
 * unless `face` flips them.
 *
 * ---------------------------------------------------------------- API (stable)
 *
 *   paperMats(o: PaperOpts): [face, edge]   MeshStandardMaterials for cut card
 *   applyEnv(root, env, paperK?)   give every lit material in a finished set its
 *       own envMap (three r186: scene.environment would wash the stage out)
 *       (o.color, o.weave 0 plain / 1 tweed herringbone, o.tooth, o.fiber, o.emissive)
 *   new Puppet(specs: PartSpec[], mats, opts)  any cut-paper marionette (parts
 *       from SVG-style path strings in y-up centimetres, pivots, layer z)
 *
 *   const prof = new Professor()          group: prof.group (add to your scene)
 *   prof.pose({ pos, face, lean, head, arm:[shoulder,elbow,wrist], backArm:[s,e],
 *               hold:'none'|'pointer'|'loupe', talk, blush, fluster, specs, t })
 *     - angles in radians; arm 0 = hanging, + = raised toward where she faces
 *     - lean + = bows forward; head + = nods down
 *   Professor.gesture(name, u, t)  -> Partial<ProfessorPose> presets:
 *       'rest' | 'present' (palm out to the machine) | 'whip' (u 0..1 through the
 *       cloth whip) | 'point' (pointer out) | 'tap' (u = tap phase) | 'loupe'
 *       (bent, loupe to eye) | 'fluster' | 'fan' (u = fan phase)
 *   prof.reach(target, 'hand'|'tip', wrist?, bend?) -> arm angles that put her hand or
 *     the pointer's tip on a world point (call pose() for the body first)
 *   prof.handWorld(), prof.tipWorld() (pointer tip), prof.eyeWorld(), prof.headWorld()
 *
 *   const stu = new Student()            the Student: a cool 60s silhouette in
 *   stu.pose({ pos, face, lean, head, arm:[s,e,w], jaw, laugh, t })   black card
 *   stu.reach(target, wrist?, bend?) -> arm angles that put his fingertip on a world point
 *   stu.fingerWorld(), stu.headWorld()
 *   armIK(puppet, upper, lower, hand, tip, target, wrist, bend)  the planar solver
 *
 *   const stage = new LectureStage(text?: StageText)     (await stage.ready)
 *   stage.pose({ t, open, drop, house, wash, spot, mspot, back, foot, followAt,
 *                machineAt, footFrom, flash, laugh, k, n })
 *     open 0 closed .. 1 open (accordion curtains), drop 0 up .. 1 fallen,
 *     spot / mspot / back / foot = light levels 0..1+, followAt = follow-spot
 *     target, flash = a press flashbulb in the house (0..1), laugh = audience
 *     shakes, k/n = sub-frame index (soft shadows: the lamps wobble per sub-frame)
 *   stage.placard (Group: the WANTS: NOTHING card on its easel, local origin =
 *     the easel's foot), stage.placardFace() world centre of the card,
 *     stage.setPlacard({ tilt, lift, fan }) for the taps and the fanning
 *   stage.titleGroup: the title letters pinned to the closed curtain (they part with it)
 *   stage.lights.{follow, machine, back, foot, house, wash, hemi}
 *   STAGE: layout constants (apron, back, opening width/height, audience rows)
 *
 * All visible words come in through StageText (No. 04 passes copy.ts INTRO.stage).
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

/** Saul Bass palette (sRGB hex; materials convert) */
export const PAL = {
  black: 0x111012,
  ink: 0x0b0b0c,
  red: 0xc8231b,
  redDeep: 0x8e1712,
  cream: 0xefe4c8,
  creamDeep: 0xd9ccaa,
  mustard: 0xd9a21b,
  teal: 0x1e6e6a,
  tealDeep: 0x17605c,
  skin: 0xe8c39c,
  skinDeep: 0xe3be99,
  silver: 0xc9c5bd,
  silverDeep: 0xbbb6ad,
  stocking: 0xd3b190,
  stockingDeep: 0xc2a07f,
  gold: 0xb08a2e,
  board: 0x1a1512,
};

// ---------------------------------------------------------------- paths
/** parse an absolute SVG-style path (M, L, C, Q, Z; y-up cm) into a polyline */
export function parsePath(d: string, seg = 10): THREE.Vector2[] {
  const tok = d.match(/[MLCQZ]|-?\d*\.?\d+/g) ?? [];
  const pts: THREE.Vector2[] = [];
  let i = 0;
  let cmd = 'M';
  let cur = new THREE.Vector2();
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    const t = tok[i];
    if (/[MLCQZ]/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'Z') continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      cur = new THREE.Vector2(num(), num());
      pts.push(cur.clone());
    } else if (cmd === 'C') {
      const a = cur.clone();
      const b = new THREE.Vector2(num(), num());
      const c = new THREE.Vector2(num(), num());
      const e = new THREE.Vector2(num(), num());
      for (let k = 1; k <= seg; k++) {
        const u = k / seg;
        const v = 1 - u;
        pts.push(
          new THREE.Vector2(
            v * v * v * a.x + 3 * v * v * u * b.x + 3 * v * u * u * c.x + u * u * u * e.x,
            v * v * v * a.y + 3 * v * v * u * b.y + 3 * v * u * u * c.y + u * u * u * e.y,
          ),
        );
      }
      cur = e;
    } else if (cmd === 'Q') {
      const a = cur.clone();
      const b = new THREE.Vector2(num(), num());
      const e = new THREE.Vector2(num(), num());
      for (let k = 1; k <= seg; k++) {
        const u = k / seg;
        const v = 1 - u;
        pts.push(new THREE.Vector2(v * v * a.x + 2 * v * u * b.x + u * u * e.x, v * v * a.y + 2 * v * u * b.y + u * u * e.y));
      }
      cur = e;
    } else i++;
  }
  // drop duplicate closing point
  if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-4) pts.pop();
  return pts;
}

/** a closed outline around an open polyline (a stroke of `w` cm) */
export function strokeOutline(d: string, w: number): THREE.Vector2[] {
  const p = parsePath(d, 12);
  const L: THREE.Vector2[] = [];
  const R: THREE.Vector2[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[Math.min(p.length - 1, i + 1)];
    const t = b.clone().sub(a).normalize();
    const n = new THREE.Vector2(-t.y, t.x).multiplyScalar(w / 2);
    // taper the ends a little (a cut strip, not a sausage)
    const taper = 0.55 + 0.45 * Math.sin((Math.PI * i) / Math.max(1, p.length - 1));
    L.push(p[i].clone().addScaledVector(n, taper));
    R.push(p[i].clone().addScaledVector(n, -taper));
  }
  return [...L, ...R.reverse()];
}

/** hand-cut wobble: each outline point nudged along its normal by a little low-frequency noise (cm) */
function scissor(pts: THREE.Vector2[], amp: number, seed: number) {
  if (amp <= 0) return pts;
  const n = pts.length;
  let s = 0;
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    s += pts[i].distanceTo(a);
    const t = b.clone().sub(a);
    if (t.lengthSq() < 1e-10) {
      out.push(pts[i].clone());
      continue;
    }
    t.normalize();
    const nn = new THREE.Vector2(t.y, -t.x);
    const f = Math.sin(s * 0.9 + seed * 3.1) * 0.6 + Math.sin(s * 2.3 + seed * 1.7) * 0.3 + (h1(i + seed * 13) - 0.5) * 0.25;
    out.push(pts[i].clone().addScaledVector(nn, f * amp));
  }
  return out;
}

/** outline (cm) -> THREE.Shape in metres relative to `pivot` */
export function cutShape(pts: THREE.Vector2[], pivot: [number, number] = [0, 0], scale = 0.01, wobble = 0.06, seed = 0) {
  const w = scissor(pts, wobble, seed);
  // keep counter-clockwise winding (outward normals for the extrusion)
  let area = 0;
  for (let i = 0; i < w.length; i++) {
    const a = w[i];
    const b = w[(i + 1) % w.length];
    area += a.x * b.y - b.x * a.y;
  }
  const pp = area < 0 ? w.reverse() : w;
  const sh = new THREE.Shape();
  pp.forEach((p, i) => {
    const x = (p.x - pivot[0]) * scale;
    const y = (p.y - pivot[1]) * scale;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  });
  sh.closePath();
  return sh;
}

/** extrude a cut shape into card of thickness `thick` (m), front face at z = 0 facing +z */
export function cardGeometry(shape: THREE.Shape | THREE.Shape[], thick = 0.003, bevel = 0.0005) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.0002, thick - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: 6,
    steps: 1,
  });
  g.translate(0, 0, -(thick - bevel));
  return g;
}

// ---------------------------------------------------------------- paper material
export interface PaperOpts {
  color: THREE.ColorRepresentation;
  /** 0 plain card, 1 tweed (herringbone weave with flecks), 2 velvet (deep, soft sheen) */
  weave?: number;
  rough?: number;
  /** relief of the paper's tooth (raking light shows it) */
  tooth?: number;
  /** colour variation of the fibres */
  fiber?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  /** the cut edge: brighter (white-core card) or darker */
  edge?: number;
  side?: THREE.Side;
  /** world size of one tweed cell (m) */
  weaveScale?: number;
}

const PAPER_GLSL = /* glsl */ `
uniform float uWeave, uTooth, uFiber, uEdgeK, uWScale;
varying vec3 vPObj;
${NOISE}
float paperH(vec3 q){ return vnoise(q*260.0)*0.6 + vnoise(q*700.0)*0.4; }
`;

/**
 * three r186: scene.environment overrides envMapIntensity on any material
 * without its own envMap (a milky fill that kills noir light). Call this on a
 * finished set: every lit material gets `env` of its own; card gets `paperK`
 * (near zero), other materials keep the intensity they were built with.
 */
export function applyEnv(root: THREE.Object3D, env: THREE.Texture, paperK = 0.012) {
  root.traverse((x) => {
    const mm = (x as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(mm) ? mm : mm ? [mm] : []) {
      const sm = m as THREE.MeshStandardMaterial;
      if (!sm.isMeshStandardMaterial || sm.envMap) continue;
      sm.envMap = env;
      if (sm.userData.paper) sm.envMapIntensity = paperK;
    }
  });
}

/** cut card: [face, edge] materials (MeshStandardMaterial: lit by real lights, casts and takes shadows) */
export function paperMats(o: PaperOpts): [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] {
  const mk = (edge: boolean) => {
    const col = new THREE.Color(o.color);
    if (edge) col.multiplyScalar(o.edge ?? 1.12);
    const m = new THREE.MeshStandardMaterial({
      color: col,
      roughness: o.rough ?? (o.weave === 2 ? 0.95 : 0.86),
      metalness: 0,
      side: o.side ?? THREE.FrontSide,
      emissive: new THREE.Color(o.emissive ?? 0x000000),
      emissiveIntensity: o.emissiveIntensity ?? 1,
      // card takes no image-based light (the film's room environment would wash the stage out): only the stage's lamps
      envMapIntensity: 0,
    });
    const uni = {
      uWeave: { value: edge ? 0 : o.weave ?? 0 },
      uTooth: { value: o.tooth ?? 1 },
      uFiber: { value: o.fiber ?? 1 },
      uEdgeK: { value: edge ? 1 : 0 },
      uWScale: { value: o.weaveScale ?? 0.011 },
    };
    m.userData.paper = uni;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPObj;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPObj = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + PAPER_GLSL)
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
          {
            vec3 q = vPObj;
            float fw = length(fwidth(q));
            float blot = vnoise(q*38.0)*0.55 + vnoise(q*120.0)*0.45;
            // fine fibres fade out once they're smaller than a pixel (no shimmer)
            float fibA = 1.0 - smoothstep(0.0008, 0.003, fw);
            float fib = vnoise(q*vec3(520.0, 1600.0, 520.0));
            float k = 0.93 + 0.11*blot*uFiber + 0.08*(fib - 0.5)*fibA*uFiber;
            if(uWeave > 0.5 && uWeave < 1.5){
              // tweed: herringbone twill with coloured flecks
              vec2 p = q.xy / uWScale;
              float col = floor(p.x);
              float sgn = mod(col, 2.0) < 1.0 ? 1.0 : -1.0;
              float tw = fract(p.y*2.0 + sgn*p.x*2.0);
              float aaW = clamp(fw / uWScale * 3.0, 0.0, 1.0);
              float twill = mix(smoothstep(0.15, 0.5, abs(tw - 0.5)), 0.5, aaW);
              k *= 0.86 + 0.24*twill;
              float fl = vnoise(q*900.0);
              float fleck = smoothstep(0.82, 0.9, fl) * (1.0 - aaW);
              vec3 fc = mod(floor(fl*97.0), 3.0) < 1.0 ? vec3(0.85, 0.62, 0.12) : (mod(floor(fl*97.0), 3.0) < 2.0 ? vec3(0.9, 0.86, 0.75) : vec3(0.6, 0.12, 0.08));
              diffuseColor.rgb = mix(diffuseColor.rgb, fc, fleck*0.55);
            }
            if(uWeave > 1.5){
              // velvet: pile that darkens toward the folds' facing angle (handled by roughness) + fine crush
              k *= 0.9 + 0.2*vnoise(q*vec3(60.0, 8.0, 60.0));
            }
            if(uEdgeK > 0.5) k *= 0.96 + 0.08*vnoise(q*2200.0);
            diffuseColor.rgb *= k;
          }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `#include <normal_fragment_maps>
          {
            // paper tooth: a tiny bump (three's derivative bump), only while it is bigger than a pixel
            vec3 q = vPObj;
            float fw = length(fwidth(q));
            float hA = (1.0 - smoothstep(0.0012, 0.004, fw)) * uTooth;
            if(hA > 0.001){
              float h = paperH(q) * 0.00012 * hA;
              if(uWeave > 0.5 && uWeave < 1.5){
                vec2 p = q.xy / uWScale; float sgn = mod(floor(p.x), 2.0) < 1.0 ? 1.0 : -1.0;
                h += smoothstep(0.1, 0.5, abs(fract(p.y*2.0 + sgn*p.x*2.0) - 0.5)) * 0.00025 * hA;
              }
              vec3 vSigmaX = dFdx(-vViewPosition); vec3 vSigmaY = dFdy(-vViewPosition);
              vec3 R1 = cross(vSigmaY, normal); vec3 R2 = cross(normal, vSigmaX);
              float fDet = dot(vSigmaX, R1);
              vec3 vGrad = sign(fDet) * (dFdx(h) * R1 + dFdy(h) * R2);
              normal = normalize(abs(fDet) * normal - vGrad);
            }
          }`,
        );
    };
    m.customProgramCacheKey = () => `paper-${edge ? 1 : 0}`;
    return m;
  };
  return [mk(false), mk(true)];
}

// ---------------------------------------------------------------- puppets
export interface PartSpec {
  id: string;
  /** closed outline path (y-up cm) */
  d?: string;
  /** or an open path cut as a strip of width w (cm) */
  stroke?: [string, number];
  /** material key */
  mat: string;
  /** layer: absolute z in cm (front = +) */
  z: number;
  /** joint position (cm, drawing coordinates); default = parent's pivot */
  pivot?: [number, number];
  parent?: string;
  /** card thickness (cm) */
  thick?: number;
  /** no hand-cut wobble (for wire, rods) */
  clean?: boolean;
}

export class Puppet {
  readonly root = new THREE.Group();
  readonly parts: Record<string, THREE.Group> = {};
  readonly meshes: Record<string, THREE.Mesh> = {};
  readonly pivots: Record<string, [number, number]> = {};
  constructor(specs: PartSpec[], mats: Record<string, [THREE.Material, THREE.Material]>, o: { scale?: number; wobble?: number; seed?: number; shadows?: boolean } = {}) {
    const S = o.scale ?? 0.01;
    const absZ: Record<string, number> = {};
    for (const p of specs) {
      const parentPivot = p.parent ? this.pivots[p.parent] : [0, 0];
      const pivot = p.pivot ?? (parentPivot as [number, number]);
      this.pivots[p.id] = pivot;
      absZ[p.id] = p.z;
      const g = new THREE.Group();
      g.name = p.id;
      const pz = p.parent ? absZ[p.parent] : 0;
      g.position.set((pivot[0] - parentPivot[0]) * S, (pivot[1] - parentPivot[1]) * S, (p.z - pz) * S);
      (p.parent ? this.parts[p.parent] : this.root).add(g);
      this.parts[p.id] = g;
      const outline = p.d ? parsePath(p.d) : p.stroke ? strokeOutline(p.stroke[0], p.stroke[1]) : null;
      if (!outline) continue;
      const shape = cutShape(outline, pivot, S, p.clean ? 0 : o.wobble ?? 0.07, (o.seed ?? 0) + specs.indexOf(p) * 7.1);
      const geo = cardGeometry(shape, (p.thick ?? 0.3) * S, Math.min(0.0005, (p.thick ?? 0.3) * S * 0.2));
      const m = mats[p.mat];
      const mesh = new THREE.Mesh(geo, [m[0], m[1]]);
      mesh.castShadow = o.shadows ?? true;
      mesh.receiveShadow = o.shadows ?? true;
      g.add(mesh);
      this.meshes[p.id] = mesh;
    }
  }
  /** world position of a drawing point (cm) carried by a part */
  world(part: string, x: number, y: number, out = new THREE.Vector3()) {
    const pv = this.pivots[part];
    out.set((x - pv[0]) * 0.01, (y - pv[1]) * 0.01, 0);
    this.root.updateWorldMatrix(true, true);
    return out.applyMatrix4(this.parts[part].matrixWorld);
  }
}

/**
 * Two-link planar IK for a puppet arm: the z rotations (added to the rest
 * pose) of `upper` and `lower` that bring a point carried by `hand` (drawing
 * cm) to a world target. `wrist` is the hand's own rotation; `bend` picks the
 * elbow side (+1 / -1). The puppet's parent chain must already be posed.
 */
export function armIK(pp: Puppet, upper: string, lower: string, hand: string, tip: [number, number], target: THREE.Vector3, wrist = 0, bend = 1): [number, number] {
  pp.root.updateWorldMatrix(true, true);
  const up = pp.parts[upper];
  const parent = up.parent as THREE.Group;
  const ppv: [number, number] = parent.name && pp.parts[parent.name] === parent ? pp.pivots[parent.name] : [0, 0];
  const lt = target.clone().applyMatrix4(parent.matrixWorld.clone().invert());
  const T = new THREE.Vector2(lt.x * 100 + ppv[0], lt.y * 100 + ppv[1]);
  const S = new THREE.Vector2(...pp.pivots[upper]);
  const E = new THREE.Vector2(...pp.pivots[lower]);
  const H = new THREE.Vector2(...pp.pivots[hand]);
  const F = new THREE.Vector2(tip[0], tip[1]).sub(H).rotateAround(new THREE.Vector2(), wrist).add(H);
  const L1 = E.distanceTo(S);
  const L2 = F.distanceTo(E);
  const d = Math.min(L1 + L2 - 1e-3, Math.max(Math.abs(L1 - L2) + 1e-3, T.distanceTo(S)));
  const base = Math.atan2(T.y - S.y, T.x - S.x);
  const alpha = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const a1 = base + bend * alpha;
  const E2 = new THREE.Vector2(S.x + Math.cos(a1) * L1, S.y + Math.sin(a1) * L1);
  const a2 = Math.atan2(T.y - E2.y, T.x - E2.x);
  const a1r = Math.atan2(E.y - S.y, E.x - S.x);
  const a2r = Math.atan2(F.y - E.y, F.x - E.x);
  const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
  return [wrap(a1 - a1r), wrap(a2 - a1 - (a2r - a1r))];
}

// ---------------------------------------------------------------- the Professor
/** her jaw's pin (drawing cm, under the ear) and how far it swings for a fully open vowel (rad) */
const JAW_HINGE: [number, number] = [0.3, 130.4];
export const PROF_JAW = 0.11;
/** the Student's jaw for a fully open vowel (rad) */
export const STU_JAW = 0.2;
const PROF_SPECS: PartSpec[] = [
  // back limbs (behind the body)
  { id: 'legB', mat: 'stockingDeep', z: -1.2, d: 'M -9.6 47 C -11 38 -11 31 -9.4 23 C -8.6 16 -8.6 12 -8.2 8 L -4.2 8 C -4.2 12 -3.8 16 -3.6 23 C -3 31 -3.4 39 -3 47 Z' },
  { id: 'shoeB', mat: 'shoe', z: -1.0, d: 'M -8.8 9.2 L -9.2 0 L -6.6 0 L -6.4 2.4 C -2 2.2 3.6 1.2 7 0.2 C 8.8 -0.2 9.8 0.4 9.6 1.6 C 9.2 3.4 5 5.8 0.6 7.6 C -2.2 8.8 -4.6 9.6 -5.6 9.6 Z' },
  { id: 'legF', mat: 'stocking', z: -0.6, d: 'M -0.4 47 C -1.8 38 -1.6 31 0 23 C 0.8 16 0.8 12 1.2 8 L 5.2 8 C 5.2 12 5.6 16 5.8 23 C 6.6 31 6.6 39 7 47 Z' },
  { id: 'shoeF', mat: 'shoe', z: -0.4, d: 'M 0.6 9.2 L 0.2 0 L 2.8 0 L 3 2.4 C 7.4 2.2 13 1.2 16.4 0.2 C 18.2 -0.2 19.2 0.4 19 1.6 C 18.6 3.4 14.4 5.8 10 7.6 C 7.2 8.8 4.8 9.6 3.8 9.6 Z' },
  // skirt (fixed to the root), torso (bends at the waist)
  { id: 'skirt', mat: 'tweed', z: 0, d: 'M -12.6 80 C -14 70 -15.8 60 -17.2 50 C -17.6 48 -17.8 47 -17.8 45.6 L 16.6 45.6 C 16.2 52 14.8 60 13 67 C 12 71 11 74 10.4 80 Z' },
  { id: 'hem', mat: 'tealDeep', z: 0.15, parent: 'skirt', d: 'M -17.8 48.6 L 16.4 48.6 L 16.6 45.6 L -17.8 45.6 Z', thick: 0.2 },
  { id: 'armB', mat: 'tealDeep', z: -0.8, pivot: [-6, 106], d: 'M -12 108 C -15.5 96 -16 86 -14.6 78 C -13.6 72 -10 70.6 -8.6 73.4 C -7.4 82 -6.6 94 -4.6 106 Z' },
  { id: 'torso', mat: 'tweed', z: 0.3, pivot: [-1, 79], d: 'M -12.4 111 C -15.6 104 -16.6 96 -15 86 C -14.2 82 -13.2 79 -12.6 76 L 10.6 76 C 12.4 83 14.6 89 15.2 95 C 15.8 101 14.2 105 10.6 108 C 8.6 110.4 6.6 113 5.2 114.4 C 1 116.4 -6 116 -12.4 111 Z' },
  { id: 'peplum', mat: 'tealDeep', z: 0.5, parent: 'torso', d: 'M -13.2 79.6 C -6 77.8 4 77.8 11.2 79.8 L 11.8 76.4 C 4 74.6 -6 74.6 -13.8 76.2 Z', thick: 0.2 },
  { id: 'brooch', mat: 'mustard', z: 0.6, parent: 'torso', d: 'M 9.6 96 C 9.6 97.6 11.8 97.6 11.8 96 C 11.8 94.4 9.6 94.4 9.6 96 Z', thick: 0.4 },
  { id: 'blouse', mat: 'cream', z: 0.55, parent: 'torso', d: 'M 3.4 115 C 6.6 114.2 9 112.4 10 110 C 8.8 107.8 6.6 106.8 4.2 107.2 C 2 108.4 0.4 111.4 0.2 114 Z' },
  { id: 'bow', mat: 'cream', z: 0.75, parent: 'torso', d: 'M 6 109.4 C 9.6 111.4 12.4 110 12.6 107.6 C 12.4 105.4 9.6 105.2 6.8 107.6 C 8 104.8 7.8 101.2 6 99.6 C 4.8 102.2 4.8 105.6 5.6 108 Z' },
  // head (on the torso, pivot at the neck)
  // the head is cut along the jaw (from the hinge under the ear to the lips); the jaw is its own card, pinned under
  // the ear, in front of a skin backing and the mouth's dark inside (seen only when she speaks; the backing hides the
  // seam's far end, so only the lips part)
  { id: 'head', mat: 'skin', z: 0.4, parent: 'torso', pivot: [0, 113], d: 'M 3.7 111.6 C 3.7 115.0 4.0 118.2 5.0 121.0 L 0.3 130.4 L 10.8 128.7 L 12.55 128.9 C 12.8 129.4 12.75 130.1 12.4 130.6 C 14.0 131.4 16.6 132.5 18.0 134.0 C 15.8 135.1 12.7 135.9 11.4 137.0 C 12.1 138.5 12.4 140.1 11.6 141.7 C 9.8 146.2 5.3 148.3 0.0 148.3 C -6.6 148.0 -10.6 142.8 -10.8 136.2 C -10.8 129.6 -7.9 124.3 -6.3 120.8 C -5.0 116.4 -4.5 113.7 -4.2 110.6 Z' },
  { id: 'crease', mat: 'crease', z: 0.36, parent: 'head', d: 'M 0.3 130.5 L 10.8 128.8 L 12.2 128.95 L 11.8 127.4 L 10.4 127.1 L 0.4 129.7 Z', thick: 0.1 },
  { id: 'mouth', mat: 'mouth', z: 0.37, parent: 'head', d: 'M 7.6 129.2 L 10.8 128.95 L 12.25 129.05 L 12.0 127.6 L 10.4 127.7 Z', thick: 0.1 },
  { id: 'jaw', mat: 'skin', z: 0.42, parent: 'head', pivot: JAW_HINGE, d: 'M 0.15 130.6 L 10.8 128.85 L 12.6 129.0 C 12.7 128.6 12.75 128.35 12.7 128.1 C 11.4 127.2 12.4 126.1 11.0 124.5 C 9.0 123.0 6.6 122.3 5.0 121.0 L 4.75 120.9 Z' },
  { id: 'cheek', mat: 'blush', z: 0.62, parent: 'head', pivot: [7.2, 130.1], d: 'M 5.5 130.1 C 5.5 132.2 9.0 132.2 9.0 130.1 C 9.0 128.0 5.5 128.0 5.5 130.1 Z', thick: 0.12 },
  { id: 'ear', mat: 'skinDeep', z: 0.65, parent: 'head', d: 'M -2.4 133.3 C -1.6 135.9 1.8 136.2 2.1 133.0 C 2.4 130.4 0.8 127.7 -1.3 128.5 C -2.6 129.3 -2.9 131.4 -2.4 133.3 Z', thick: 0.2 },
  { id: 'bun', mat: 'silverDeep', z: 0.55, parent: 'head', pivot: [-10, 140], d: 'M -8.7 146.7 C -14.5 150.7 -20.1 146.5 -19.0 140.1 C -18.2 134.8 -12.4 133.8 -9.5 136.4 Z' },
  { id: 'pencil', mat: 'mustard', z: 0.5, parent: 'bun', d: 'M -21.9 147.5 L -8.4 142.2 L -9.0 140.9 L -22.4 146.2 Z', thick: 0.5 },
  { id: 'hair', mat: 'silver', z: 0.8, parent: 'head', d: 'M 11.4 142.0 C 10.8 146.7 6.1 149.6 0.0 149.6 C -7.9 149.6 -12.1 143.6 -12.1 136.2 C -12.1 130.1 -10.0 125.1 -7.1 122.2 C -6.3 126.4 -5.3 129.6 -4.0 131.7 C -3.2 136.2 0.0 138.0 3.2 138.3 C 6.3 138.5 9.0 139.6 11.4 142.0 Z' },
  { id: 'lid', mat: 'ink', z: 0.75, parent: 'head', stroke: ['M 8.4 137.7 C 9.5 138.5 10.8 138.3 11.4 137.2', 0.55], thick: 0.15 },
  { id: 'brow', mat: 'silverDeep', z: 0.75, parent: 'head', stroke: ['M 7.9 140.6 C 9.2 141.4 10.8 141.2 11.6 140.4', 0.6], thick: 0.15 },
  // spectacles slide down the nose with `specs`
  { id: 'specs', mat: 'gold', z: 1.0, parent: 'head', pivot: [11.4, 135.5] },
  { id: 'lens', mat: 'gold', z: 1.0, parent: 'specs', stroke: ['M 11.4 135.6 C 11.6 133.0 15.3 132.5 15.6 135.4', 0.5], thick: 0.15, clean: true },
  { id: 'temple', mat: 'gold', z: 1.0, parent: 'specs', stroke: ['M 11.4 135.6 L 0.8 135.4', 0.38], thick: 0.15, clean: true },
  { id: 'chain', mat: 'gold', z: 1.0, parent: 'specs', stroke: ['M 1.1 135.2 C -2.6 128.2 -4.0 120.3 -3.2 112.4', 0.25], thick: 0.1, clean: true },
  // front arm (in front of everything): upper, forearm, hand
  { id: 'armU', mat: 'tweed', z: 1.4, parent: 'torso', pivot: [-1.7, 110], d: 'M -6.4 112 C -7.2 102 -6.6 93 -5.6 85 C -4.8 82 0.6 82 1.4 85 C 2.4 93 3.2 102 3 112 C 1.8 115.6 -5.2 115.6 -6.4 112 Z' },
  { id: 'armL', mat: 'tweed', z: 1.6, parent: 'armU', pivot: [-2, 86], d: 'M -5.6 87 C -5 79 -4.6 72 -4 66 L 1.6 66 C 1.4 72 1.6 79 1.6 87 C 0.4 89.4 -4.6 89.4 -5.6 87 Z' },
  { id: 'cuff', mat: 'cream', z: 1.8, parent: 'armL', d: 'M -4.4 67.8 L 1.9 67.8 L 1.7 64.4 L -4.0 64.4 Z', thick: 0.2 },
  // the hand: four fingers and a thumb cut out of the card (sweep 8: it was a mitten)
  { id: 'hand', mat: 'skin', z: 1.7, parent: 'armL', pivot: [-1.2, 65], d: 'M -3.6 65.4 C -4.1 63.4 -4.5 61.4 -4.5 59.6 L -4.7 55.9 C -4.7 54.9 -3.5 54.8 -3.4 55.7 L -3.15 58.5 L -3.2 54.5 C -3.2 53.4 -1.95 53.4 -1.9 54.4 L -1.75 58.4 L -1.65 54.2 C -1.65 53.2 -0.4 53.2 -0.4 54.3 L -0.35 58.5 L -0.1 55.3 C -0.05 54.4 1.05 54.5 1.0 55.5 L 0.9 59.6 L 2.9 57.2 C 3.5 56.5 4.4 57.2 3.9 58 L 2.1 61.6 C 1.9 63 1.7 64.2 1.4 65.4 Z' },
  { id: 'prop', mat: 'ink', z: 1.9, parent: 'hand', pivot: [-1.2, 58] },
];

export interface ProfessorPose {
  pos: THREE.Vector3;
  /** yaw in radians (0 = profile facing +x) */
  face: number;
  /** bow forward at the waist */
  lean: number;
  /** nod down */
  head: number;
  /** front arm: shoulder, elbow, wrist (0 = hanging; + = toward where she faces) */
  arm: [number, number, number];
  backArm: [number, number];
  hold: 'none' | 'pointer' | 'loupe';
  /** mouth open (speaking), 0..1: the jaw swings PROF_JAW for a fully open vowel */
  talk: number;
  /** 0..1 an inhale (the chest lifts a touch, the head with it) */
  breath: number;
  blush: number;
  /** the fluster: bun wobble, a few strands of hair spring loose */
  fluster: number;
  /** spectacles slide down the nose 0..1 */
  specs: number;
  t: number;
}

export class Professor {
  readonly group = new THREE.Group();
  readonly puppet: Puppet;
  readonly pointer: THREE.Group;
  readonly loupe: THREE.Group;
  readonly loupeLens: THREE.Mesh;
  private strands: THREE.Mesh[] = [];
  constructor() {
    const mats: Record<string, [THREE.Material, THREE.Material]> = {
      tweed: paperMats({ color: PAL.teal, weave: 1, edge: 1.25 }),
      tealDeep: paperMats({ color: PAL.tealDeep, edge: 1.2 }),
      cream: paperMats({ color: PAL.cream, edge: 0.95 }),
      skin: paperMats({ color: PAL.skin, edge: 0.95 }),
      skinDeep: paperMats({ color: PAL.skinDeep }),
      silver: paperMats({ color: PAL.silver }),
      silverDeep: paperMats({ color: PAL.silverDeep }),
      stocking: paperMats({ color: PAL.stocking }),
      stockingDeep: paperMats({ color: PAL.stockingDeep }),
      shoe: paperMats({ color: 0x1a1a1a, rough: 0.5, edge: 1.6 }),
      mustard: paperMats({ color: PAL.mustard }),
      ink: paperMats({ color: PAL.ink, edge: 1.8 }),
      mouth: paperMats({ color: 0x3a0f0c }),
      crease: paperMats({ color: PAL.skin, edge: 0.95 }),
      blush: paperMats({ color: 0xe2685a }),
      gold: paperMats({ color: PAL.gold, rough: 0.35, edge: 1.3 }),
    };
    this.puppet = new Puppet(PROF_SPECS, mats, { seed: 3 });
    this.group.add(this.puppet.root);
    // the pointer: a black lacquered stick with a brass ferrule (cut card, held in the fist)
    this.pointer = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0xb98a4e, roughness: 0.45, envMapIntensity: 0.1 }));
    stick.rotation.z = -Math.PI / 2;
    stick.position.x = 0.22;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), new THREE.MeshStandardMaterial({ color: 0x15110d, roughness: 0.3, envMapIntensity: 0.25 }));
    tip.position.x = 0.47;
    this.pointer.add(stick, tip);
    stick.castShadow = tip.castShadow = true;
    // the loupe: a brass ring with a glass lens and a turned handle
    this.loupe = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: 0xc7973f, roughness: 0.28, metalness: 1, envMapIntensity: 0.25 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 12, 48), brass);
    ring.position.set(0.07, 0.02, 0);
    ring.rotation.y = Math.PI / 2;
    this.loupeLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.036, 40),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.25, clearcoat: 1, envMapIntensity: 0.3 }),
    );
    this.loupeLens.position.copy(ring.position);
    this.loupeLens.rotation.y = Math.PI / 2;
    // the handle runs from the ring's foot down into her hand (sweep 8: it stopped short of the ring, which floated beside it)
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.009, 0.088, 10), new THREE.MeshStandardMaterial({ color: 0x241510, roughness: 0.4, envMapIntensity: 0.1 }));
    handle.position.set(0.033, -0.03, 0);
    handle.rotation.z = -1.29;
    ring.castShadow = handle.castShadow = true;
    this.loupe.add(ring, this.loupeLens, handle);
    // the whole loupe stands LOUPE_FRONT in front of the hand's layer, so its ring (0.038 m, turned to face her gaze)
    // stays in front of her head's card when she holds it to her eye (sweep 7: centred on the hand's layer, its back
    // half went through her cheek, eyelid and nose in O1, up to 150 px at 190.53)
    this.loupe.position.z = LOUPE_FRONT;
    const prop = this.puppet.parts.prop;
    prop.add(this.pointer, this.loupe);
    // fluster strands: three loose hairs that spring out of the bun
    const sm = paperMats({ color: PAL.silver });
    const strandD = ['M -9 143 C -12 148 -16 150 -19 149', 'M -6 146 C -7 151 -9 155 -12 156', 'M -11 138 C -15 139 -18 137 -20 134'];
    strandD.forEach((d, i) => {
      const sh = cutShape(strokeOutline(d, 0.35), [-9, 141], 0.01, 0, i);
      const m = new THREE.Mesh(cardGeometry(sh, 0.0012, 0.0002), [sm[0], sm[1]]);
      m.position.z = 0.002;
      m.castShadow = true;
      this.puppet.parts.bun.add(m);
      this.strands.push(m);
    });
  }

  pose(p: Partial<ProfessorPose>) {
    const P = this.puppet.parts;
    const t = p.t ?? 0;
    const pos = p.pos ?? V3(0, 0, 0);
    this.group.position.copy(pos);
    this.group.rotation.set(0, p.face ?? 0, 0);
    const fl = p.fluster ?? 0;
    // breathing (a slow idle breath, plus the inhale before she speaks) and a prim sway
    const br = Math.sin(t * 1.7) * 0.004 + 0.02 * clamp01(p.breath ?? 0);
    P.torso.rotation.z = -(p.lean ?? 0) + br;
    // flustered: slow huffs of the head (a drift, never a buzz)
    P.head.rotation.z = -(p.head ?? 0) - 0.04 + fl * 0.035 * drift(t, 1.3, 1) + Math.sin(t * 1.1 + 0.4) * 0.01 + 0.012 * clamp01(p.breath ?? 0);
    const arm = p.arm ?? [0, 0, 0];
    P.armU.rotation.z = arm[0];
    P.armL.rotation.z = arm[1];
    P.hand.rotation.z = arm[2];
    const ba = p.backArm ?? [0, 0];
    P.armB.rotation.z = ba[0] + Math.sin(t * 1.7 + 1) * 0.01;
    P.jaw.rotation.z = -PROF_JAW * clamp01(p.talk ?? 0);
    const bl = clamp01(p.blush ?? 0);
    P.cheek.scale.setScalar(Math.max(0.001, bl));
    P.cheek.visible = bl > 0.01;
    P.bun.rotation.z = fl * 0.06 * drift(t, 1.6, 2);
    P.specs.position.set(0.017 * (p.specs ?? 0), -0.012 * (p.specs ?? 0), P.specs.position.z);
    P.specs.rotation.z = -0.12 * (p.specs ?? 0);
    this.strands.forEach((s, i) => {
      const a = smooth((fl - i * 0.15) / 0.4);
      s.visible = a > 0.01;
      s.scale.setScalar(Math.max(0.001, a));
      s.rotation.z = 0.12 * drift(t, 1.4 + i * 0.3, 5 + i) * a;
    });
    const hold = p.hold ?? 'none';
    this.pointer.visible = hold === 'pointer';
    this.loupe.visible = hold === 'loupe';
  }

  /** a gesture preset: u is the gesture's own phase (0..1) */
  static gesture(name: 'rest' | 'present' | 'whip' | 'point' | 'tap' | 'loupe' | 'fluster' | 'fan', u = 0, t = 0): Partial<ProfessorPose> {
    switch (name) {
      case 'rest':
        return { arm: [0.08, 0.35, 0.1], backArm: [0.05, 0], lean: 0, head: -0.05, hold: 'none' };
      case 'present': {
        // palm out toward the machine, chin up
        return { arm: [1.15, 0.25, -0.35], backArm: [-0.1, 0], lean: -0.02, head: -0.1, hold: 'none' };
      }
      case 'whip': {
        // wind up low and forward, then fling up and back over the shoulder
        const a = smooth(u / 0.35);
        const b = smooth((u - 0.3) / 0.45);
        const sh = 0.9 * a + 1.9 * b;
        return { arm: [sh, 0.5 * a - 0.45 * b, -0.3 * b], backArm: [-0.2 * b, 0], lean: 0.08 * a - 0.12 * b, head: -0.12 * b, hold: 'none' };
      }
      case 'point':
        return { arm: [1.38, -0.05, 0.0], backArm: [0.05, 0], lean: 0.02, head: 0.0, hold: 'pointer' };
      case 'tap': {
        // u: 0..1 one tap (down and back up)
        const k = Math.sin(Math.PI * clamp01(u));
        return { arm: [1.38 - 0.16 * k, -0.05 - 0.1 * k, 0.05 * k], backArm: [0.05, 0], lean: 0.03 + 0.02 * k, head: 0.04 * k, hold: 'pointer' };
      }
      case 'loupe':
        return { arm: [2.0, 1.25, -0.3], backArm: [0.3, 0], lean: 0.32, head: 0.12, hold: 'loupe' };
      case 'fluster':
        return { arm: [2.35, 1.6 + 0.05 * drift(t, 1.2, 9), 0.2], backArm: [0.1, 0], lean: -0.04, head: -0.08, hold: 'none', fluster: 1, blush: 1, specs: 1 };
      case 'fan': {
        // u: strokes (a flick out, an eased return; gh-voice fanWave)
        const k = fanWave(u);
        return { arm: [1.9 + 0.12 * k, 1.5 + 0.25 * k, 0.35 * k], backArm: [0.25, 0], lean: -0.05, head: -0.1, hold: 'none', fluster: 1, blush: 1, specs: 1 };
      }
    }
    return {};
  }

  /** arm angles that put her hand (or the pointer's tip) on a world point; call after pose() set her body */
  reach(target: THREE.Vector3, via: 'hand' | 'tip' = 'hand', wrist = 0, bend = -1): [number, number, number] {
    const tip: [number, number] = via === 'tip' ? [-1.2 + 48, 58] : [-1.2, 58];
    const [a, b] = armIK(this.puppet, 'armU', 'armL', 'hand', tip, target, wrist, bend);
    return [a, b, wrist];
  }
  handWorld(out = new THREE.Vector3()) {
    return this.puppet.world('hand', -1.2, 58, out);
  }
  tipWorld(out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return out.set(0.48, 0, 0).applyMatrix4(this.pointer.matrixWorld);
  }
  loupeWorld(out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return out.set(0.07, 0.02, 0).applyMatrix4(this.loupe.matrixWorld);
  }
  eyeWorld(out = new THREE.Vector3()) {
    return this.puppet.world('head', 10, 137.5, out);
  }
  headWorld(out = new THREE.Vector3()) {
    return this.puppet.world('head', 2, 134, out);
  }
}

/** the title's letter-spacing (cap-height units) */
const TITLE_TRACK = 0.06;
/** where (in layout units) the curtains' seam should fall in a title row: the middle of the letter gap (or word space)
 *  nearest the row's centre, so the seam never splits a letter; a row is off-centre by at most half a letter */
function seamGap(chars: string[], xs: number[], width: number, adv: (ch: string) => number) {
  let best = width / 2;
  let bestD = Infinity;
  for (let i = 0; i < chars.length - 1; i++) {
    if (chars[i] === ' ') continue;
    let j = i + 1;
    while (j < chars.length && chars[j] === ' ') j++;
    if (j >= chars.length) break;
    const m = (xs[i] + adv(chars[i]) + xs[j]) / 2;
    if (Math.abs(m - width / 2) < bestD) {
      bestD = Math.abs(m - width / 2);
      best = m;
    }
  }
  return best;
}

/** how far (m) the loupe stands in front of the hand's paper layer (toward the house): more than its ring's radius */
const LOUPE_FRONT = 0.05;

// ---------------------------------------------------------------- the Student
const STU_SPECS: PartSpec[] = [
  // slim trousers and pointed boots (drawn facing -x)
  { id: 'legs', mat: 'coatDeep', z: -0.4, d: 'M -11.6 92 C -12 70 -11 46 -10.4 24 C -10.2 16 -10 10 -10 7 C -14 6 -19 4 -21.4 2.4 C -22.4 1.6 -22 0 -20.6 0 L -4.6 0 L -4.4 7 C -4.2 20 -3 40 -0.6 60 L 0.8 60 C 2.6 40 4 22 4.4 8 C 1 7 -2 5 -3.4 3.4 C -4 2 -3.4 0.4 -2 0.4 L 10.6 0.4 L 10.8 8 C 11.6 30 13.6 60 15.6 92 Z' },
  { id: 'armB', mat: 'coatDeep', z: -0.8, pivot: [8, 146], d: 'M 12 151 C 16 139 17 127 15 115 C 14 109 7 109 7 115 C 7 127 6 139 5 149 Z' },
  { id: 'torso', mat: 'coat', z: 0, pivot: [2, 92], d: 'M 15 151 C 20 141 20.4 124 18.4 108 C 17.6 100 16.6 96 16.6 90 L -12.4 90 C -12.6 98 -13.4 106 -14.6 116 C -15.8 128 -15.4 141 -11.4 149 C -7 155 9 156 15 151 Z' },
  { id: 'collar', mat: 'knit', z: 0.3, parent: 'torso', d: 'M -7.6 152.4 C -8.6 149 -5 146.4 0 146.2 C 5 146 8.6 148.6 8.4 152 C 8.2 156 -7 156.4 -7.6 152.4 Z' },
  { id: 'head', mat: 'skin', z: 0.4, parent: 'torso', pivot: [0, 154], d: 'M 6.4 155 C 8.6 160 9.6 167 8.6 174 C 7.6 180 3.6 183.4 -1.6 183.4 C -6 183.4 -9.4 181.4 -10.6 178.2 C -11.2 176.6 -10.8 175.6 -11 174.6 C -11.8 173.6 -13.8 172.2 -14 170.8 C -13.4 170.2 -12.2 170 -11.8 169.6 C -12 168.8 -11.4 168.2 -11.6 167.6 L -9 166 L 2 165 C 0 160 -2 157 -4.6 155 Z' },
  { id: 'jaw', mat: 'skin', z: 0.45, parent: 'head', pivot: [-1, 167], d: 'M -11.6 167.8 C -12.2 166.4 -12 164.6 -11.2 163.2 C -10.4 161.4 -9 160.4 -7.2 160 C -6.6 159.2 -5.6 158.8 -4.6 159.2 C -2.4 160.2 0.4 162.6 2 166 L -1 168.4 Z' },
  { id: 'quiff', mat: 'hair', z: 0.6, parent: 'head', d: 'M -9.4 177.6 C -12.6 180.6 -13.6 184 -11.6 186.2 C -7.6 189.6 2 189.8 6.4 186.6 C 9.8 183.6 9.8 178.4 8.6 173.8 C 8.2 170 7.4 167 6.2 164.6 C 5 168 3 172 2 176 C -1.6 178.4 -5.6 178.8 -9.4 177.6 Z' },
  { id: 'shades', mat: 'shades', z: 0.8, parent: 'head', d: 'M -12.2 174.8 C -12.2 173 -10 172.2 -8.2 172.4 C -6.4 172.6 -5.6 173.6 -6 175 C -6.4 176.2 -8 176.6 -9.6 176.4 C -11.2 176.2 -12.2 175.8 -12.2 174.8 Z', thick: 0.25 },
  { id: 'arm', mat: 'shades', z: 0.8, parent: 'head', stroke: ['M -6.4 174.8 L 2.4 175.4', 0.5], thick: 0.15, clean: true },
  { id: 'armU', mat: 'coat', z: 1.2, parent: 'torso', pivot: [5, 146], d: 'M 1 150 C -1 140 -2 130 -2.4 120 C -2.6 116 3.4 115 3.8 119 C 5 129 7 139 9.4 148 C 8 152 2 153 1 150 Z' },
  { id: 'armL', mat: 'coat', z: 1.4, parent: 'armU', pivot: [0.6, 119], d: 'M -2.6 121.4 C -2.6 113 -2.8 105 -2.4 97 L 3.4 97 C 3.6 105 3.8 113 4 121.4 C 2.6 124 -1.4 124 -2.6 121.4 Z' },
  { id: 'cuffS', mat: 'shirt', z: 1.5, parent: 'armL', d: 'M -2.6 99 L 3.6 99 L 3.6 96 L -2.6 96 Z', thick: 0.2 },
  // the hand: a pointing finger, the others curled, a thumb (sweep 8: a spike on a block)
  { id: 'hand', mat: 'skin', z: 1.45, parent: 'armL', pivot: [0.5, 96.5], d: 'M -2.6 97 C -3 95.6 -3.6 94.6 -4.6 93.2 C -5.4 92 -4.2 91 -3.2 91.8 L -2.5 92.4 C -2.7 91 -2.6 89.8 -2.4 88.6 L -2.2 80 C -2 78.8 -0.8 78.8 -0.6 80 L -0.4 87.4 C 0 86.8 1 86.8 1.2 87.6 C 1.8 87.3 2.6 87.6 2.7 88.4 C 3.3 88.3 3.9 88.8 3.8 89.6 C 4.2 90 4.2 90.8 3.9 91.4 C 4.2 93 4 95 3.4 97 Z' },
  // the relaxed hand (sweep 9: the pointing hand, lowered at his side in the outro, read as a pistol at his hip): the
  // back of the hand, four fingers together and a touch curled (the middle longest, the little finger shortest), the
  // thumb a little apart in front. Same pivot as the pointing hand; Student.pose({ hand: 'open' }) shows it instead
  { id: 'handOpen', mat: 'skin', z: 1.45, parent: 'armL', pivot: [0.5, 96.5], d: 'M -2.6 97.2 C -3 96 -3.7 94.9 -4.5 93.7 L -5.55 90.6 C -5.85 89.5 -5.1 88.7 -4.45 89.2 L -3.45 91.4 C -3.55 89.6 -3.6 87.4 -3.45 85.6 C -3.35 84.2 -1.9 84 -1.78 85.1 L -1.72 86.3 L -1.68 84.6 C -1.58 83.2 -0.15 83.2 -0.05 84.3 L -0.02 85.6 L 0.02 84.9 C 0.12 83.7 1.55 83.8 1.65 85 L 1.68 86.4 L 1.72 86.2 C 1.85 85.2 3.25 85.3 3.35 86.4 C 3.6 88.2 3.6 90.6 3.45 92.4 L 3.4 97.2 Z' },
];

export interface StudentPose {
  pos: THREE.Vector3;
  face: number;
  lean: number;
  head: number;
  arm: [number, number, number];
  /** jaw drop 0..1 (STU_JAW for a fully open vowel) */
  jaw: number;
  /** laughter 0..1 (thrown back, held, settling; gh-voice laughAt().env) */
  laugh: number;
  /** the current "ha" 0..1 (gh-voice laughAt().ha): the shoulders catch, the head kicks back, the jaw drops */
  ha: number;
  /** the breath between bursts 0..1 */
  inhale: number;
  /** which hand: 'point' (the intro: his fingertip pushes the knight) or 'open' (relaxed, the outro) */
  hand: 'point' | 'open';
  t: number;
}

export class Student {
  readonly group = new THREE.Group();
  readonly puppet: Puppet;
  constructor() {
    // a black silhouette, but cut from several blacks so the layers still read in the rim light
    const mats: Record<string, [THREE.Material, THREE.Material]> = {
      coat: paperMats({ color: 0x0c0c0d, edge: 2.6, rough: 0.9 }),
      coatDeep: paperMats({ color: 0x0c0c0d, edge: 2.0 }),
      knit: paperMats({ color: 0x1c1c1f, weave: 1, weaveScale: 0.008, edge: 2 }),
      skin: paperMats({ color: 0x0b0b0c, edge: 2.6, rough: 0.85 }),
      hair: paperMats({ color: 0x0a0a0b, rough: 0.45, edge: 2.4 }),
      shades: paperMats({ color: PAL.mustard, rough: 0.3, emissive: PAL.mustard, emissiveIntensity: 0.25 }),
      shirt: paperMats({ color: 0x2a2620 }),
    };
    this.puppet = new Puppet(STU_SPECS, mats, { seed: 11 });
    // drawn facing -x (toward the machine, stage left): the head path already looks left
    this.group.add(this.puppet.root);
    this.torsoY = this.puppet.parts.torso.position.y;
  }
  private torsoY = 0;
  pose(p: Partial<StudentPose>) {
    const P = this.puppet.parts;
    const t = p.t ?? 0;
    this.group.position.copy(p.pos ?? V3(0, 0, 0));
    this.group.rotation.set(0, p.face ?? 0, 0);
    // he faces -x: every angle here is mirrored so that + still means "toward where he faces"
    const laugh = clamp01(p.laugh ?? 0);
    const ha = clamp01(p.ha ?? 0) * laugh;
    const inh = clamp01(p.inhale ?? 0) * laugh;
    P.torso.rotation.z = (p.lean ?? 0) - laugh * 0.13 - ha * 0.03 - inh * 0.015 + Math.sin(t * 1.5) * 0.004;
    P.torso.position.y = this.torsoY + ha * 0.009 + inh * 0.004;
    P.head.rotation.z = (p.head ?? 0) - laugh * 0.2 - ha * 0.05;
    // his face is drawn looking -x: + swings the chin down
    P.jaw.rotation.z = STU_JAW * clamp01(Math.max(p.jaw ?? 0, laugh * 0.3 + ha * 0.7));
    const a = p.arm ?? [0, 0, 0];
    P.armU.rotation.z = -a[0];
    P.armL.rotation.z = -a[1];
    P.hand.rotation.z = -a[2];
    P.handOpen.rotation.z = -a[2];
    const open = p.hand === 'open';
    P.hand.visible = !open;
    P.handOpen.visible = open;
    P.armB.rotation.z = -laugh * 0.12 - ha * 0.06;
  }
  /** arm angles that put his fingertip on a world point; call after pose() set his body (lean) */
  reach(target: THREE.Vector3, wrist = 0, bend = 1): [number, number, number] {
    const [a, b] = armIK(this.puppet, 'armU', 'armL', 'hand', [-1.4, 79.5], target, -wrist, bend);
    // his angles are mirrored in pose(): + means toward where he faces
    return [-a, -b, wrist];
  }
  fingerWorld(out = new THREE.Vector3()) {
    return this.puppet.world('hand', -1.4, 79.5, out);
  }
  headWorld(out = new THREE.Vector3()) {
    return this.puppet.world('head', -2, 172, out);
  }
}

// ---------------------------------------------------------------- the lecture stage
export const STAGE = {
  /** stage floor front edge (z) and the backdrop (z) */
  apron: 2.0,
  back: -2.6,
  /** proscenium opening half-width, height, and plane (z) */
  openW: 3.6,
  openH: 4.3,
  prosZ: 1.75,
  curtainZ: 1.5,
  dropZ: 1.62,
  /** audience rows (z) and their head height (y) */
  rows: [3.2, 4.15, 5.1],
  rowY: [0.12, 0.26, 0.4],
};

export interface StageText {
  /** the cartouche over the proscenium, two lines */
  cartouche: [string, string];
  /** the title pinned to the closed curtain, one line per row (big, then small) */
  title: string[];
  /** the placard: small top word, big word, small footnote */
  placard: { top: string; big: string; foot: string };
}
export const STAGE_TEXT: StageText = {
  cartouche: ['A PARABLE', 'THE PROFESSOR & THE STUDENT'],
  title: ['THE MACHINE', "THAT DOESN'T WANT"],
  placard: { top: 'WANTS:', big: 'NOTHING', foot: '— THE PROFESSOR' },
};

export interface StagePose {
  t: number;
  /** main curtains: 0 closed .. 1 open */
  open: number;
  /** the front drop curtain: 0 flown out .. 1 down */
  drop: number;
  /** house lights 0..1 */
  house: number;
  /** the balcony wash on the house curtain 0..1 */
  wash: number;
  spot: number;
  mspot: number;
  back: number;
  foot: number;
  followAt: THREE.Vector3;
  machineAt: THREE.Vector3;
  /** where the footlight key sits (steers the big shadows on the backdrop) */
  footFrom: THREE.Vector3;
  /** press flashbulb in the audience */
  flash: number;
  /** the curtain title: when each row starts to slam in (omit = already there) */
  titleAt: number[];
  /** ...and when its letters drop off the parting curtain (omit = never) */
  titleFallAt: number;
  /** the audience laughs */
  laugh: number;
  /** sub-frame index / count (soft shadows) */
  k: number;
  n: number;
}

const GOLD = Math.PI * (3 - Math.sqrt(5));

function curtainGeometry(panels: number, rows: number) {
  // non-indexed: each panel a flat facet (the accordion's light-dark stripes)
  const g = new THREE.BufferGeometry();
  const nv = panels * rows * 6;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
  return g;
}

function canvasTex(cv: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** an audience head-and-shoulders silhouette (cm, y-up, centred at x = 0, shoulders at y = 0) */
const HEADS: string[] = [
  // beehive
  'M -22 0 C -20 8 -12 12 -7 14 C -9 20 -9 26 -7 30 C -8 38 -6 48 0 50 C 6 48 8 38 7 30 C 9 26 9 20 7 14 C 12 12 20 8 22 0 Z',
  // fedora
  'M -22 0 C -20 8 -12 12 -7 14 C -9 19 -9 24 -8 27 L -15 27 C -16 28 -16 29.4 -14 29.6 L -9 30 C -8 36 -4 38 0 38 C 4 38 8 36 9 30 L 14 29.6 C 16 29.4 16 28 15 27 L 8 27 C 9 24 9 19 7 14 C 12 12 20 8 22 0 Z',
  // bald, big ears
  'M -22 0 C -20 8 -12 12 -7 14 C -8.4 17 -9.4 19 -10.4 20 C -11.6 21.6 -10.6 24 -8.6 23.6 C -8 31 -5 34 0 34 C 5 34 8 31 8.6 23.6 C 10.6 24 11.6 21.6 10.4 20 C 9.4 19 8.4 17 7 14 C 12 12 20 8 22 0 Z',
  // bob with a bow
  'M -21 0 C -19 8 -12 12 -8 13 C -11 17 -11 24 -9 30 C -7 35 -3 37 0 37 C 3 37 6 36 8 33 L 11 36 C 12 37 13.4 36 12.6 34.6 L 10.4 31 C 11 25 11 18 8 13 C 12 12 19 8 21 0 Z',
  // pillbox hat
  'M -22 0 C -20 8 -12 12 -7 14 C -9 20 -9 26 -7.4 29 C -9 30 -9 35 -8 36 L 8 36 C 9 35 9 30 7.4 29 C 9 26 9 20 7 14 C 12 12 20 8 22 0 Z',
  // mop top
  'M -22 0 C -20 8 -12 12 -8 14 C -10 17 -11 21 -11 25 C -11 32 -6 36 0 36 C 6 36 11 32 11 25 C 11 21 10 17 8 14 C 12 12 20 8 22 0 Z',
  // the press photographer: camera up with a flash reflector
  'M -22 0 C -20 8 -12 12 -7 14 C -8 18 -8.6 21 -8 24 C -6 31 6 31 8 24 L 10 24 L 10 20 L 16 20 L 16 30 L 20 34 C 23 34 26 31 26 28 C 26 25 23 22 20 22 L 16 26 L 16 16 L 10 16 C 9 15 8 14 7 13 C 12 12 20 8 22 0 Z',
  // spectacles + side parting
  'M -22 0 C -20 8 -12 12 -7 14 C -8.6 19 -9 25 -8 29 C -6 35 -2 36 1 36 C 6 36 9 32 9 26 L 11 25.4 L 11 23.6 L 8.8 23.6 C 8.6 19 8 16 7 14 C 12 12 20 8 22 0 Z',
];

export class LectureStage {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly lights: {
    follow: THREE.SpotLight;
    machine: THREE.SpotLight;
    back: THREE.SpotLight;
    foot: THREE.SpotLight;
    house: THREE.SpotLight;
    wash: THREE.SpotLight;
    hemi: THREE.HemisphereLight;
  };
  readonly placard = new THREE.Group();
  readonly placardCard: THREE.Group;
  readonly titleGroup = new THREE.Group();
  readonly drop = new THREE.Group();
  /** a root for anything that must ride on the left / right curtain (title letters) */
  readonly curtainL = new THREE.Group();
  readonly curtainR = new THREE.Group();
  private curtains: { mesh: THREE.Mesh; trim: THREE.Mesh; side: number }[] = [];
  private heads: { g: THREE.Group; seed: number; base: THREE.Vector3 }[] = [];
  private footBulbs!: THREE.InstancedMesh;
  private flashMesh!: THREE.Mesh;
  private flashPos = V3(0, 0, 0);
  private letters: { m: THREE.Mesh; side: number; home: THREE.Vector3; row: number; i: number; cap: number }[] = [];
  private followBase = V3(-1.2, 7.5, 9.5);
  private machineBase = V3(2.8, 6.4, 3.2);
  constructor(readonly text: StageText = STAGE_TEXT) {
    this.group.name = 'lecture-stage';
    const S = STAGE;
    // ---- floor: dark stage boards (black card strips with hairline gaps)
    const floorMat = paperMats({ color: 0x1b1714, rough: 0.7, tooth: 0.6 });
    const boards = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const w = 0.36;
      const x = -4.7 + i * w;
      const geo = new THREE.BoxGeometry(w - 0.006, 0.02, S.apron - S.back + 0.4);
      const m = new THREE.Mesh(geo, floorMat[0]);
      m.position.set(x + w / 2, -0.01 - h1(i) * 0.003, (S.apron + S.back) / 2 - 0.2);
      m.receiveShadow = true;
      boards.add(m);
    }
    this.group.add(boards);
    // the apron's front face: black with a mustard rule
    const apronMat = paperMats({ color: 0x0d0c0c });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.2, 0.04), apronMat[0]);
    apron.position.set(0, -0.6, S.apron);
    apron.receiveShadow = true;
    this.group.add(apron);
    const rule = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.035, 0.012), paperMats({ color: PAL.mustard })[0]);
    rule.position.set(0, -0.08, S.apron + 0.026);
    this.group.add(rule);
    // ---- backdrop: cream card
    // the backdrop: a warm mustard card (black shadows on orange-gold: the Saul Bass field)
    const backMat = paperMats({ color: 0xd9a443, tooth: 0.8 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(11, 7), backMat[0]);
    back.position.set(0, 3.2, S.back);
    back.receiveShadow = true;
    this.group.add(back);
    // a low cut-paper skyline of the lecture hall's wainscot at the foot of the backdrop
    const wain = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 0.02), paperMats({ color: 0x8e5a1e })[0]);
    wain.position.set(0, 0.25, S.back + 0.02);
    wain.receiveShadow = wain.castShadow = true;
    this.group.add(wain);
    // ---- proscenium: three layered cut frames (black, red, mustard trim) + cartouche
    // an arch outline: straight jambs, rounded shoulders, a flat or scalloped head
    const arch = (pth: THREE.Path, hw: number, top: number, bottom: number, scallop: boolean) => {
      pth.moveTo(-hw, bottom);
      pth.lineTo(hw, bottom);
      pth.lineTo(hw, top - 0.6);
      pth.quadraticCurveTo(hw, top, hw - 0.6, top);
      if (scallop) {
        const n = 13;
        for (let i = n - 1; i >= 1; i--) {
          const x = -hw + 0.6 + ((hw * 2 - 1.2) * i) / n;
          const xm = -hw + 0.6 + ((hw * 2 - 1.2) * (i + 0.5)) / n;
          pth.quadraticCurveTo(xm, top - 0.2, x, top);
        }
        pth.quadraticCurveTo(-hw + 0.6 + (hw * 2 - 1.2) * (0.5 / n), top - 0.2, -hw + 0.6, top);
      } else pth.lineTo(-hw + 0.6, top);
      pth.quadraticCurveTo(-hw, top, -hw, top - 0.6);
      pth.closePath();
    };
    const band = (outerHW: number | null, outerTop: number, innerHW: number, innerTop: number, z: number, color: number, scallop: boolean, thick: number) => {
      const outer = new THREE.Shape();
      if (outerHW === null) {
        outer.moveTo(-6.2, -1.6);
        outer.lineTo(6.2, -1.6);
        outer.lineTo(6.2, 6.4);
        outer.lineTo(-6.2, 6.4);
        outer.closePath();
      } else arch(outer, outerHW, outerTop, -1.5, false);
      // the hole sits strictly inside the outline (a shared edge breaks the triangulation)
      const hole = new THREE.Path();
      arch(hole, innerHW, innerTop, -1.3, scallop);
      outer.holes.push(hole);
      const [f, e] = paperMats({ color, edge: 1.2 });
      const m = new THREE.Mesh(cardGeometry(outer, thick, 0.002), [f, e]);
      m.position.z = z;
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    };
    const OW = S.openW;
    const OH = S.openH;
    band(null, 0, OW + 0.62, OH + 0.5, S.prosZ, PAL.black, false, 0.03);
    band(OW + 0.66, OH + 0.54, OW + 0.24, OH + 0.16, S.prosZ + 0.05, PAL.redDeep, false, 0.02);
    band(OW + 0.28, OH + 0.2, OW, OH, S.prosZ + 0.09, PAL.mustard, true, 0.012);
    // ---- the cartouche over the arch (printed card)
    {
      const cv = document.createElement('canvas');
      cv.width = 1600;
      cv.height = 400;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#EFE4C8';
      c.fillRect(0, 0, 1600, 400);
      c.strokeStyle = '#111012';
      c.lineWidth = 10;
      c.strokeRect(22, 22, 1556, 356);
      c.lineWidth = 3;
      c.strokeRect(44, 44, 1512, 312);
      c.fillStyle = '#C8231B';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 64px "Martian Mono"';
      c.fillText(text.cartouche[0], 800, 130);
      c.fillStyle = '#111012';
      c.font = '900 150px "Big Shoulders Display"';
      c.fillText(text.cartouche[1], 800, 262, 1440);
      const tex = canvasTex(cv);
      const shape = new THREE.Shape();
      const w = 1.9;
      const h = 0.5;
      shape.moveTo(-w, -h);
      shape.lineTo(w, -h);
      shape.quadraticCurveTo(w + 0.22, 0, w, h);
      shape.lineTo(-w, h);
      shape.quadraticCurveTo(-w - 0.22, 0, -w, -h);
      const geo = cardGeometry(shape, 0.01, 0.001);
      // planar uvs for the cap
      const pos = geo.getAttribute('position');
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = (pos.getX(i) + w) / (2 * w);
        uv[i * 2 + 1] = (pos.getY(i) + h) / (2 * h);
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, envMapIntensity: 0 });
      const m = new THREE.Mesh(geo, [face, paperMats({ color: PAL.cream })[1]]);
      m.position.set(0, S.openH + 0.55, S.prosZ + 0.13);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }
    // ---- main curtains: accordion-folded red card, two halves
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(curtainGeometry(22, 1), paperMats({ color: PAL.red, weave: 2, rough: 0.92, side: THREE.DoubleSide, edge: 1.1 })[0]);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const trim = new THREE.Mesh(curtainGeometry(22, 1), paperMats({ color: PAL.mustard, side: THREE.DoubleSide })[0]);
      trim.castShadow = true;
      trim.frustumCulled = false;
      this.group.add(mesh, trim);
      this.curtains.push({ mesh, trim, side });
    }
    this.group.add(this.curtainL, this.curtainR);
    // valance (pelmet): scalloped red card over the curtain heads
    {
      const sh = new THREE.Shape();
      const w = S.openW + 0.2;
      sh.moveTo(-w, 0.7);
      sh.lineTo(w, 0.7);
      sh.lineTo(w, 0);
      const n = 9;
      for (let i = n; i >= 0; i--) {
        const x0 = -w + (2 * w * i) / n;
        const xm = x0 - w / n;
        if (i > 0) sh.quadraticCurveTo(xm, -0.34, x0 - (2 * w) / n, 0);
      }
      sh.closePath();
      const [f, e] = paperMats({ color: PAL.red, weave: 2, edge: 1.1 });
      const m = new THREE.Mesh(cardGeometry(sh, 0.02, 0.002), [f, e]);
      m.position.set(0, S.openH - 0.62, S.curtainZ + 0.12);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      const tsh = new THREE.Shape();
      for (let i = 0; i <= 90; i++) {
        const x = -w + (2 * w * i) / 90;
        const k = ((x + w) / (2 * w)) * n;
        const f2 = k - Math.floor(k);
        const y = -0.34 * 4 * f2 * (1 - f2) * 0.98;
        if (i === 0) tsh.moveTo(x, y);
        else tsh.lineTo(x, y);
      }
      for (let i = 90; i >= 0; i--) {
        const x = -w + (2 * w * i) / 90;
        const k = ((x + w) / (2 * w)) * n;
        const f2 = k - Math.floor(k);
        tsh.lineTo(x, -0.34 * 4 * f2 * (1 - f2) * 0.98 + 0.05);
      }
      const tm = new THREE.Mesh(cardGeometry(tsh, 0.008, 0.001), paperMats({ color: PAL.mustard })[0]);
      tm.position.copy(m.position).add(V3(0, 0, 0.006));
      tm.castShadow = true;
      this.group.add(tm);
    }
    // ---- the front drop: a flat red card with a scalloped hem and a gold fringe (flies in at the end)
    {
      const sh = new THREE.Shape();
      const w = S.openW + 0.1;
      const H = 5.2;
      sh.moveTo(-w, H);
      sh.lineTo(-w, 0.2);
      const n = 12;
      for (let i = 0; i < n; i++) {
        const x0 = -w + (2 * w * i) / n;
        const x1 = -w + (2 * w * (i + 1)) / n;
        sh.quadraticCurveTo((x0 + x1) / 2, -0.12, x1, 0.2);
      }
      sh.lineTo(w, H);
      sh.closePath();
      const [f, e] = paperMats({ color: PAL.red, weave: 2, edge: 1.1 });
      const m = new THREE.Mesh(cardGeometry(sh, 0.015, 0.002), [f, e]);
      m.castShadow = m.receiveShadow = true;
      this.drop.add(m);
      // fringe: fine gold tassels along the scallops
      const tg = new THREE.BoxGeometry(0.012, 0.14, 0.004);
      const tas = new THREE.InstancedMesh(tg, paperMats({ color: PAL.mustard, rough: 0.5 })[0], 150);
      const mm = new THREE.Matrix4();
      for (let i = 0; i < 150; i++) {
        const x = -w + (2 * w * (i + 0.5)) / 150;
        const k = ((x + w) / (2 * w)) * n;
        const f2 = k - Math.floor(k);
        const y = 0.2 - 0.32 * 4 * f2 * (1 - f2) * 0.5 - 0.07;
        mm.makeTranslation(x, y, 0.004);
        tas.setMatrixAt(i, mm);
      }
      tas.castShadow = true;
      this.drop.add(tas);
      this.drop.position.set(0, 8, S.dropZ);
      this.group.add(this.drop);
    }
    // ---- footlights: a row of brass shells with warm bulbs at the apron
    {
      const n = 16;
      const shellMat = new THREE.MeshStandardMaterial({ color: 0x8a6a2c, roughness: 0.35, metalness: 1, envMapIntensity: 0.2 });
      const shell = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), shellMat, n);
      const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.62, 0.3) }), n);
      const mm = new THREE.Matrix4();
      for (let i = 0; i < n; i++) {
        const x = -4.2 + (8.4 * (i + 0.5)) / n;
        mm.compose(V3(x, 0.0, S.apron - 0.08), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 - 0.5, 0, 0)), V3(1, 0.6, 1));
        shell.setMatrixAt(i, mm);
        mm.makeTranslation(x, 0.03, S.apron - 0.1);
        bulbs.setMatrixAt(i, mm);
      }
      this.footBulbs = bulbs;
      this.group.add(shell, bulbs);
    }
    // ---- the audience: three rows of cut-paper heads in silhouette
    {
      const black = paperMats({ color: 0x0e0d0e, edge: 1.8, rough: 0.8 });
      const navy = paperMats({ color: 0x14191c, edge: 1.6, rough: 0.8 });
      let seed = 0;
      S.rows.forEach((z, r) => {
        const n = 9 + r;
        for (let i = 0; i < n; i++) {
          seed++;
          const kind = Math.floor(h1(seed * 3.3) * HEADS.length);
          const x = -5.2 + ((10.4 * (i + 0.5)) / n) + (h1(seed * 1.7) - 0.5) * 0.35 + (r % 2) * 0.25;
          const sc = 1.0 + (h1(seed * 5.1) - 0.5) * 0.12 + r * 0.04;
          const g = new THREE.Group();
          const sh = cutShape(parsePath(HEADS[kind]), [0, 0], 0.01, 0.08, seed);
          const m = new THREE.Mesh(cardGeometry(sh, 0.004, 0.0006), r === 1 ? navy : black);
          m.castShadow = true;
          m.receiveShadow = true;
          g.add(m);
          // a shoulder card below so no row floats
          const body = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.9), black[0]);
          body.position.set(0, -0.45, -0.002);
          g.add(body);
          g.scale.set(h1(seed * 2.9) > 0.5 ? sc : -sc, sc, 1);
          const base = V3(x, S.rowY[r] - 0.12 + (h1(seed * 7.7) - 0.5) * 0.06, z);
          g.position.copy(base);
          this.heads.push({ g, seed, base });
          this.group.add(g);
          if (kind === 6 && this.flashPos.lengthSq() === 0) this.flashPos.set(x + 0.2 * Math.sign(g.scale.x), base.y + 0.3 * sc, z + 0.05);
        }
      });
      if (this.flashPos.lengthSq() === 0) this.flashPos.set(1.6, 0.2, S.rows[0] + 0.05);
      this.flashMesh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) }));
      this.flashMesh.position.copy(this.flashPos);
      this.group.add(this.flashMesh);
    }
    // ---- the placard on its easel
    this.placardCard = new THREE.Group();
    {
      const easel = paperMats({ color: 0x18120e, edge: 1.5 });
      const legD = ['M -26 0 L -22 0 L -4 150 L -8 150 Z', 'M 22 0 L 26 0 L 8 150 L 4 150 Z', 'M -2 0 L 2 0 L 2 140 L -2 140 Z'];
      legD.forEach((d, i) => {
        const m = new THREE.Mesh(cardGeometry(cutShape(parsePath(d), [0, 0], 0.01, 0.03, i), 0.008, 0.001), easel);
        m.position.z = i === 2 ? -0.03 : 0;
        m.castShadow = m.receiveShadow = true;
        this.placard.add(m);
      });
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.06), easel[0]);
      ledge.position.set(0, 0.92, 0.02);
      ledge.castShadow = true;
      this.placard.add(ledge);
      // the card: printed in black and red
      const cv = document.createElement('canvas');
      cv.width = 1024;
      cv.height = 1280;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#EFE4C8';
      c.fillRect(0, 0, 1024, 1280);
      c.strokeStyle = '#111012';
      c.lineWidth = 14;
      c.strokeRect(40, 40, 944, 1200);
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillStyle = '#111012';
      c.font = '900 210px "Big Shoulders Display"';
      c.fillText(text.placard.top, 512, 400);
      c.fillStyle = '#C8231B';
      c.font = '900 330px "Big Shoulders Display"';
      c.fillText(text.placard.big, 512, 800, 880);
      c.fillStyle = '#111012';
      c.fillRect(160, 880, 704, 8);
      c.font = 'italic 460 64px "Fraunces"';
      c.fillText(text.placard.foot, 512, 1040, 880);
      const tex = canvasTex(cv);
      const cw = 0.56;
      const ch = 0.7;
      const geo = new THREE.BoxGeometry(cw, ch, 0.008);
      // (a little under full white: under the stage key the bright card's bloom washed its ink, sweep 8)
      const faceM = new THREE.MeshStandardMaterial({ map: tex, color: 0xc8c8c8, roughness: 0.85, envMapIntensity: 0 });
      const edgeM = paperMats({ color: PAL.cream })[0];
      const card = new THREE.Mesh(geo, [edgeM, edgeM, edgeM, edgeM, faceM, edgeM]);
      card.castShadow = card.receiveShadow = true;
      card.position.set(0, ch / 2, 0);
      this.placardCard.add(card);
      this.placardCard.position.set(0, 0.935, 0.05);
      this.placardCard.rotation.x = -0.1;
      this.placard.add(this.placardCard);
    }
    this.group.add(this.placard);
    // ---- lights
    const follow = new THREE.SpotLight(new THREE.Color(1.0, 0.9, 0.74), 0, 30, 0.11, 0.18, 1.6);
    follow.castShadow = true;
    follow.shadow.mapSize.set(2048, 2048);
    follow.shadow.bias = -0.00012;
    follow.shadow.normalBias = 0.004;
    follow.shadow.camera.near = 4;
    follow.shadow.camera.far = 20;
    const machine = new THREE.SpotLight(new THREE.Color(1.0, 0.94, 0.84), 0, 20, 0.2, 0.3, 1.6);
    machine.castShadow = true;
    machine.shadow.mapSize.set(2048, 2048);
    machine.shadow.bias = -0.00015;
    machine.shadow.normalBias = 0.004;
    machine.shadow.camera.near = 2;
    machine.shadow.camera.far = 14;
    // a cool rim from upstage, aimed at the floor so it edges the figures but leaves the backdrop alone
    const backL = new THREE.SpotLight(new THREE.Color(0.35, 0.75, 0.8), 0, 18, 0.55, 0.6, 1.4);
    backL.position.set(0.5, 5.2, -2.3);
    backL.target.position.set(0.2, 0.0, 1.2);
    // the footlights: a low warm key that throws the players' shadows huge up the backdrop (expressionist)
    const foot = new THREE.SpotLight(new THREE.Color(1.0, 0.7, 0.42), 0, 14, 1.15, 0.55, 1.2);
    foot.position.set(0, 0.14, S.apron - 0.06);
    foot.target.position.set(0, 1.9, S.back);
    foot.castShadow = true;
    foot.shadow.mapSize.set(2048, 2048);
    foot.shadow.bias = -0.0002;
    foot.shadow.normalBias = 0.006;
    foot.shadow.camera.near = 0.3;
    foot.shadow.camera.far = 9;
    const house = new THREE.SpotLight(new THREE.Color(1.0, 0.8, 0.6), 0, 14, 1.0, 0.8, 1.5);
    house.position.set(0, 3.0, 0.4);
    house.target.position.set(0, 0, 5);
    // a wide warm wash from the balcony for the closed house curtain
    const wash = new THREE.SpotLight(new THREE.Color(1.0, 0.72, 0.5), 0, 22, 0.42, 0.7, 1.2);
    wash.position.set(-0.8, 8.0, 9.5);
    wash.target.position.set(0, 2.0, S.curtainZ);
    wash.castShadow = true;
    wash.shadow.mapSize.set(2048, 2048);
    wash.shadow.bias = -0.0002;
    wash.shadow.normalBias = 0.004;
    wash.shadow.camera.near = 6;
    wash.shadow.camera.far = 18;
    const hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.5, 0.45), new THREE.Color(0.12, 0.09, 0.07), 0);
    this.group.add(follow, follow.target, machine, machine.target, backL, backL.target, foot, foot.target, house, house.target, wash, wash.target, hemi);
    this.lights = { follow, machine, back: backL, foot, house, wash, hemi };
    this.titleGroup.name = 'curtain-title';
    this.ready = this.buildTitle();
  }

  /** the title: cut-paper letters (Big Shoulders 900, cream card) pinned to the closed curtains */
  private async buildTitle() {
    let font: BlockFont;
    try {
      font = await blockFont({ depth: 0.03, bevel: 0.004, curveSegments: 5, bevelSegments: 1 });
    } catch {
      return;
    }
    const [faceM] = paperMats({ color: PAL.cream, edge: 0.92 });
    const rows = this.text.title;
    const caps = [0.62, 0.36];
    let y = 2.7;
    rows.forEach((row, r) => {
      const cap = caps[Math.min(r, caps.length - 1)];
      const { xs, width } = font.layout(row, TITLE_TRACK);
      const chars = [...row];
      const mid = seamGap(chars, xs, width, (ch) => font.adv(ch));
      chars.forEach((ch, i) => {
        if (ch === ' ') return;
        const g = font.glyph(ch);
        // blocktype geometry has no groups: one material for face and sides
        const m = new THREE.Mesh(g, faceM);
        m.scale.setScalar(cap);
        // the row is laid so the curtains' seam (x = 0) runs down a gap between letters, never through one (sweep 9:
        // it ran through the A, which sat on the right half and was mirrored into the C: THE M ACHINE)
        const x = (xs[i] - mid) * cap;
        const home = V3(x, y, STAGE.curtainZ + 0.16);
        m.position.copy(home);
        m.castShadow = true;
        m.receiveShadow = true;
        this.titleGroup.add(m);
        this.letters.push({ m, side: x + font.adv(ch) * cap * 0.5 < 0 ? -1 : 1, home, row: r, i, cap });
      });
      y -= cap * 1.35 + 0.12;
    });
    this.group.add(this.titleGroup);
  }

  setPlacard(o: { tilt?: number; lift?: THREE.Vector3; fan?: number; visible?: boolean }) {
    this.placardCard.rotation.set(-0.1 + (o.fan ?? 0) * 0.0, 0, o.tilt ?? 0);
    if (o.lift) this.placardCard.position.set(0, 0.935, 0.05).add(o.lift);
    else this.placardCard.position.set(0, 0.935, 0.05);
    if (o.visible !== undefined) this.placard.visible = o.visible;
  }
  placardFace(out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return out.set(0, 0.35, 0.01).applyMatrix4(this.placardCard.matrixWorld);
  }

  /** x extent of the closed-curtain half at opening u (0 closed .. 1 open) */
  private curtainSpan(side: number, open: number) {
    const W = STAGE.openW + 0.25;
    const inner = side * (0.02 + (W - 0.55) * smooth(open));
    const outer = side * W;
    return [inner, outer];
  }

  pose(p: Partial<StagePose>) {
    const t = p.t ?? 0;
    const S = STAGE;
    const open = clamp01(p.open ?? 1);
    // ---- curtains: accordion panels; the panel length is constant, so as a half bunches up the folds deepen
    const panels = 22;
    const H = S.openH + 0.1;
    for (const c of this.curtains) {
      const [a, b] = this.curtainSpan(c.side, open);
      const span = Math.abs(b - a);
      const L = (S.openW + 0.3) / panels;
      const pw = span / panels;
      const depth = Math.sqrt(Math.max(0, L * L - pw * pw)) * 0.9 + 0.02;
      const pos = c.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const nor = c.mesh.geometry.getAttribute('normal') as THREE.BufferAttribute;
      const tpos = c.trim.geometry.getAttribute('position') as THREE.BufferAttribute;
      const tnor = c.trim.geometry.getAttribute('normal') as THREE.BufferAttribute;
      // a breath of air in the cloth
      const sway = Math.sin(t * 0.9 + c.side) * 0.01;
      for (let i = 0; i < panels; i++) {
        // both halves wind left-to-right so their faces (and shadow normal-bias) point at the house
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        const x0 = lo + (hi - lo) * (i / panels);
        const x1 = lo + (hi - lo) * ((i + 1) / panels);
        const z0 = S.curtainZ + (i % 2 ? depth : 0) + sway * i * 0.1;
        const z1 = S.curtainZ + ((i + 1) % 2 ? depth : 0) + sway * (i + 1) * 0.1;
        // the hem kicks out a little as it moves
        const kick = 0.06 * Math.sin(Math.PI * open) * c.side;
        const yb = 0.02;
        const quad = [
          [x0, yb, z0],
          [x1, yb, z1],
          [x1, H, z1],
          [x0, yb, z0],
          [x1, H, z1],
          [x0, H, z0],
        ];
        const nx = -(z1 - z0);
        const nz = x1 - x0;
        const nl = Math.hypot(nx, nz) || 1;
        const sgn = c.side < 0 ? 1 : -1;
        for (let v = 0; v < 6; v++) {
          const q = quad[v];
          pos.setXYZ(i * 6 + v, q[0] + (q[1] < 0.5 ? kick : 0), q[1], q[2]);
          nor.setXYZ(i * 6 + v, (sgn * nx) / nl, 0, (sgn * nz) / nl);
          // the trim band: the bottom 9 cm, a hair in front
          const ty = q[1] < 0.5 ? yb : yb + 0.09;
          tpos.setXYZ(i * 6 + v, q[0] + (q[1] < 0.5 ? kick : 0), ty, q[2] + 0.004);
          tnor.setXYZ(i * 6 + v, (sgn * nx) / nl, 0, (sgn * nz) / nl);
        }
      }
      pos.needsUpdate = tpos.needsUpdate = true;
      // facet normals from the winding (DoubleSide flips them for the half seen from behind)
      c.mesh.geometry.computeVertexNormals();
      c.trim.geometry.computeVertexNormals();
      c.mesh.geometry.computeBoundingSphere();
      c.trim.geometry.computeBoundingSphere();
    }
    // title letters ride their half of the curtain
    // ...and slam in, a row at a time, letter after letter (out of the dark toward the curtain, overshoot, settle)
    for (const L of this.letters) {
      const [a, b] = this.curtainSpan(L.side, open);
      const dx = a - L.side * 0.02;
      // pinned to the cloth: each letter keeps its place along its half as the half bunches into the wing, and
      // narrows with the pleats (sweep 8; the letters rode out rigidly over the wing)
      const span = Math.abs(b - a);
      const full = STAGE.openW + 0.25 - 0.02;
      // (signed: a letter's place on its own half; abs() mirrored a letter whose left edge crossed the seam)
      const along = THREE.MathUtils.clamp((L.side * L.home.x - 0.02) / full, 0, 1);
      const squeeze = span / full;
      const t0 = p.titleAt?.[L.row];
      const k = t0 === undefined ? 1 : clamp01((t - t0 - L.i * 0.028) / 0.2);
      const e = k >= 1 ? 1 : 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
      // when the curtains part, the pins give: each letter drops off and tumbles to the boards
      const tf = p.titleFallAt === undefined ? -1 : t - p.titleFallAt - h1(L.i * 3.7 + L.row * 11) * 0.35;
      const fall = tf > 0 ? 4.9 * tf * tf : 0;
      const spin = tf > 0 ? (h1(L.i + L.row * 5) - 0.5) * 7 * tf : 0;
      const xOnCloth = L.side * (Math.abs(a) + along * span);
      L.m.position.set(tf > 0 ? L.home.x + dx * 0.3 : xOnCloth, L.home.y + (1 - e) * 0.25 - fall, L.home.z + (1 - e) * 1.4 + (tf > 0 ? tf * 0.6 : 0));
      L.m.scale.setScalar(L.cap * (1 + (1 - e) * 0.6));
      if (tf <= 0) L.m.scale.x *= squeeze;
      L.m.rotation.set(tf > 0 ? spin * 0.4 : 0, 0, (1 - e) * (h1(L.i + L.row * 17) - 0.5) * 0.9 + spin);
      L.m.visible = k > 0 && L.m.position.y > -0.6 && open < 0.99;
    }
    // ---- the drop: falls with a bounce (fallen at y = 0)
    const dr = clamp01(p.drop ?? 0);
    this.drop.position.y = (1 - dr) * 6.2;
    this.drop.visible = dr > 0.001;
    // ---- lights (soft shadows: the lamps wobble over a small disc, one point per sub-frame)
    const k = p.k ?? 0;
    const n = Math.max(1, p.n ?? 1);
    const rr = n > 1 ? Math.sqrt((k + 0.5) / n) * 0.18 : 0;
    const th = k * GOLD;
    const jit = V3(Math.cos(th) * rr, Math.sin(th) * rr, 0);
    const L = this.lights;
    L.follow.position.copy(this.followBase).add(jit);
    L.follow.target.position.copy(p.followAt ?? V3(-1.2, 0.8, 0));
    L.follow.intensity = 125 * (p.spot ?? 1);
    L.machine.position.copy(this.machineBase).add(jit.clone().multiplyScalar(0.6));
    L.machine.target.position.copy(p.machineAt ?? V3(0.9, 0.9, -0.1));
    L.machine.intensity = 90 * (p.mspot ?? 1);
    L.back.intensity = 30 * (p.back ?? 1);
    L.foot.intensity = 9 * (p.foot ?? 1);
    L.foot.position.copy(p.footFrom ?? V3(0, 0.14, S.apron - 0.06)).add(jit.clone().multiplyScalar(0.25));
    L.house.intensity = 6 * (p.house ?? 0);
    L.wash.intensity = 70 * (p.wash ?? 0);
    // only cast while it's up (a shadow map we can't see still costs a pass per sub-frame)
    L.wash.castShadow = (p.wash ?? 0) > 0.02;
    L.wash.position.set(-0.8, 8.0, 9.5).add(jit.clone().multiplyScalar(1.5));
    L.hemi.intensity = 0.03 + 0.12 * (p.house ?? 0);
    const fb = 0.25 + 0.75 * (p.foot ?? 1);
    (this.footBulbs.material as THREE.MeshBasicMaterial).color.setRGB(1.0 * fb * 5, 0.62 * fb * 5, 0.3 * fb * 5);
    // ---- audience
    const laugh = clamp01(p.laugh ?? 0);
    for (const hd of this.heads) {
      const s = hd.seed;
      // laughing: each head on its own rhythm (soft "ha" pulses, a catch and a release, never an |sin| bounce),
      // swelling and easing on a slow drift so the house never laughs in unison; thrown back a touch
      const ph = t * (4.2 + h1(s * 3) * 1.6) + s * 3.7;
      const pulse = Math.pow(0.5 - 0.5 * Math.cos(ph * Math.PI * 2), 2);
      const swell = 0.55 + 0.45 * drift(t, 0.7 + h1(s) * 0.4, s);
      const bob = Math.sin(t * (0.6 + h1(s) * 0.5) + s) * 0.006 + laugh * swell * pulse * 0.022;
      hd.g.position.set(hd.base.x, hd.base.y + bob, hd.base.z);
      hd.g.rotation.z = laugh * (0.035 + 0.02 * swell * pulse) * (h1(s * 5) < 0.5 ? 1 : -1) + Math.sin(t * 0.4 + s) * 0.01;
    }
    const fl = clamp01(p.flash ?? 0);
    (this.flashMesh.material as THREE.MeshBasicMaterial).color.setRGB(40 * fl, 40 * fl, 46 * fl);
    this.flashMesh.visible = fl > 0.002;
  }
  get flashWorld() {
    return this.flashPos.clone();
  }
}
