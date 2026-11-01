import * as THREE from 'three';
import { duneBaseH, WRECK, wreckUniforms, type DuneU } from './v2-dunes.ts';

/**
 * KITTY HAWK, 1901: the glider crashed on the dune (v2.ts shot 'glider', and behind the tape and the quote).
 *
 * The glider rests on the sand like a real wreck: its two skids lie in the grooves they ploughed with sand heaped at
 * their toes, and its low wingtip has dug a furrow and pushed a heap of sand up against its leading edge. The marks
 * are part of the dune's height (`WRECK` in v2-dunes.ts, both twins), so they catch the dusk light, and the glider
 * casts a real sun shadow onto them (`SunShadow`: a depth map from the sun, soft with the gap) and hides some sky
 * under its lower wing (`uWingO/U/V` in the dune shader).
 *
 * Edit here:
 *  - WRECK_POSE: how it lies (pitch nose-down, how deep the skids and the wingtip dig in); the roll and height are
 *    solved so it rests on the skids and that wingtip (a stable three-point rest on the slope).
 *  - WRECK_MARKS: the grooves, the furrow and the heaps (metres).
 *  - SUN_SHADOW: the shadow's softness and its map's size.
 */

export const WRECK_POSE = {
  /** nose-down pitch (rad, about the span) */
  pitch: -0.27,
  /** how deep the skids' lowest point sits under the undisturbed sand (m) */
  skidDig: 0.06,
  /** how deep the low wingtip's leading-edge corner sits under the undisturbed sand (m) */
  tipDig: 0.28,
  /** which wingtip is down (+1 the glider's +z side, uphill here) */
  tipSide: 1,
};

export const WRECK_MARKS = {
  /** each skid's groove, from its toe back the way it came */
  skidGroove: { depth: 0.05, w: 0.07, length: 6.5 },
  /** sand pushed up at each skid's toe */
  skidHeap: { h: 0.085, ra: 0.3, rc: 0.14, ahead: 0.16 },
  /** the low wingtip's furrow, from its leading edge back the way it came */
  tipFurrow: { depth: 0.15, w: 0.2, length: 3.6 },
  /** the heap the wingtip pushed up against its leading edge (inboard: how far in from the tip it is centred) */
  tipHeap: { h: 0.2, ra: 0.5, rc: 0.42, ahead: 0.14, inboard: 0.3 },
};

export const SUN_SHADOW = {
  /** penumbra growth (rad): the low sun's disc plus the dusk haze */
  pen: 0.012,
  /** the map covers a square this half-size (m) across the sun's rays, and this depth along them */
  half: 5,
  range: 40,
  size: 2048,
};

// the 1901 glider's lower wing (heroes/flyer.ts buildGlider1901): span 6.7, chord 2.13, droop 0.12, camber 0.075
const SPAN = 6.7;
const CH = 2.13;
const wingY = (u: number, z: number) => {
  const s = (2 * z) / SPAN;
  return -0.12 * s * s + 0.075 * CH * 4 * u * (1 - u) * (u < 0.3 ? 1 : 1 - 0.2 * (u - 0.3));
};
/** the skid runners' points (heroes/flyer.ts), for the rest solve */
const SKID: [number, number][] = [
  [-1.0, -0.22],
  [0.6, -0.24],
  [1.2, -0.23],
  [1.9, -0.2],
  [2.1, -0.12],
  [2.35, 0],
];

const v = new THREE.Vector3();
let cache: { key: string; roll: number; y: number } | null = null;

/** pose the glider at (x, z) with this yaw so it rests on the dune, then lay its marks into the sand */
export function restGlider(g: THREE.Object3D, x: number, z: number, yaw: number, U: DuneU) {
  const P = WRECK_POSE;
  const key = `${x},${z},${yaw},${P.pitch},${P.skidDig},${P.tipDig},${P.tipSide}`;
  const height = (p: THREE.Vector3) => {
    g.localToWorld(v.copy(p));
    return v.y - duneBaseH(v.x, v.z);
  };
  const set = (roll: number, y: number) => {
    g.quaternion.setFromEuler(new THREE.Euler(roll, yaw, P.pitch, 'YXZ'));
    g.position.set(x, y, z);
    g.updateMatrixWorld(true);
  };
  const skidPts = [0.45, -0.45].flatMap((zz) => SKID.map(([sx, sy]) => new THREE.Vector3(sx, sy, zz)));
  const tipZ = (P.tipSide * SPAN) / 2;
  const tipLE = new THREE.Vector3(CH / 2, wingY(0, tipZ), tipZ);
  if (cache?.key !== key) {
    // the roll at which, resting on its skids, the low wingtip digs in by tipDig
    let best = { roll: 0, y: 0, err: Infinity };
    for (let roll = -0.3; roll <= 0.3; roll += 0.0025) {
      set(roll, 0);
      const lo = Math.min(...skidPts.map(height));
      set(roll, -P.skidDig - lo);
      const err = Math.abs(height(tipLE) + P.tipDig);
      if (err < best.err) best = { roll, y: g.position.y, err };
    }
    cache = { key, roll: best.roll, y: best.y };
  }
  set(cache.roll, cache.y);

  // ---- the marks, from the pose: travel = the nose's way (local +x) on the ground
  const W = (lx: number, ly: number, lz: number) => g.localToWorld(new THREE.Vector3(lx, ly, lz));
  const o = W(0, 0, 0);
  const fwd = W(1, 0, 0).sub(o).setY(0).normalize();
  const M = WRECK_MARKS;
  WRECK.grooves.length = 0;
  WRECK.heaps.length = 0;
  for (const zz of [0.45, -0.45]) {
    const toe = W(1.9, -0.2, zz);
    WRECK.grooves.push({ a: [toe.x, toe.z], b: [toe.x - fwd.x * M.skidGroove.length, toe.z - fwd.z * M.skidGroove.length], depth: M.skidGroove.depth, w: M.skidGroove.w });
    const hc = W(2.1, 0, zz).addScaledVector(fwd, M.skidHeap.ahead);
    WRECK.heaps.push({ c: [hc.x, hc.z], ax: [fwd.x, fwd.z], h: M.skidHeap.h, ra: M.skidHeap.ra, rc: M.skidHeap.rc });
  }
  const tip = W(CH / 2, wingY(0, tipZ), tipZ - P.tipSide * 0.08);
  WRECK.grooves.push({ a: [tip.x, tip.z], b: [tip.x - fwd.x * M.tipFurrow.length, tip.z - fwd.z * M.tipFurrow.length], depth: M.tipFurrow.depth, w: M.tipFurrow.w });
  const th = W(CH / 2, 0, tipZ - P.tipSide * M.tipHeap.inboard).addScaledVector(fwd, M.tipHeap.ahead);
  WRECK.heaps.push({ c: [th.x, th.z], ax: [fwd.x, fwd.z], h: M.tipHeap.h, ra: M.tipHeap.ra, rc: M.tipHeap.rc });
  WRECK.amt = 1;
  wreckUniforms(U);

  // ---- the sky the lower wing hides, and the skids' contact shade
  const O = W(CH / 2, wingY(0, -SPAN / 2), -SPAN / 2);
  const Uv = W(CH / 2, wingY(0, SPAN / 2), SPAN / 2).sub(O);
  const Vv = W(-CH / 2, wingY(1, -SPAN / 2), -SPAN / 2).sub(O);
  U.uWingO.value.set(O.x, O.y, O.z, 1);
  U.uWingU.value.copy(Uv);
  U.uWingV.value.copy(Vv);
  [0.45, -0.45].forEach((zz, k) => {
    const r0 = W(-1.0, -0.22, zz);
    const r1 = W(2.0, -0.18, zz);
    U.uRunA.value[k].set(r0.x, r0.z, r1.x, r1.z);
  });
}

/** every wreck mark off (the 1903 shot and the rooms) */
export function clearWreck(U: DuneU) {
  WRECK.amt = 0;
  U.uWreck.value = 0;
  U.uWingO.value.w = 0;
  U.uRunA.value.forEach((r) => r.set(999, 999, 1000, 1000));
  U.uGShOn.value = 0;
  U.uPatch.value.w = 0;
}

/** the glider's sun shadow on the sand: its meshes and wires drawn as depth from the sun into a float map */
export class SunShadow {
  readonly rt: THREE.WebGLRenderTarget;
  readonly cam: THREE.OrthographicCamera;
  private scene = new THREE.Scene();
  private pairs: { p: THREE.Object3D; s: THREE.Object3D }[] = [];
  constructor(private src: THREE.Object3D) {
    const S = SUN_SHADOW;
    this.rt = new THREE.WebGLRenderTarget(S.size, S.size, {
      type: THREE.FloatType,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
    });
    this.cam = new THREE.OrthographicCamera(-S.half, S.half, S.half, -S.half, 0, S.range);
    this.scene.overrideMaterial = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `void main(){ gl_FragColor = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0); }`,
    });
    src.traverse((o) => {
      let p: THREE.Object3D | null = null;
      if ((o as THREE.Mesh).isMesh) p = new THREE.Mesh((o as THREE.Mesh).geometry);
      else if ((o as THREE.LineSegments).isLineSegments) p = new THREE.LineSegments((o as THREE.LineSegments).geometry);
      if (!p) return;
      p.matrixAutoUpdate = false;
      p.frustumCulled = false;
      this.scene.add(p);
      this.pairs.push({ p, s: o });
    });
  }
  /** draw the map (after the glider is posed) and hand it to the dune shader */
  render(renderer: THREE.WebGLRenderer, U: DuneU, sun: THREE.Vector3, centre: THREE.Vector3) {
    const S = SUN_SHADOW;
    this.src.updateMatrixWorld(true);
    for (const { p, s } of this.pairs) {
      p.matrix.copy(s.matrixWorld);
      p.matrixWorldNeedsUpdate = true;
    }
    this.cam.position.copy(centre).addScaledVector(sun, S.range / 2);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(centre);
    this.cam.updateMatrixWorld(true);
    this.cam.updateProjectionMatrix();
    U.uGShVP.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    const prev = renderer.getRenderTarget();
    const cc = renderer.getClearColor(new THREE.Color());
    const ca = renderer.getClearAlpha();
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.cam);
    renderer.setRenderTarget(prev);
    renderer.setClearColor(cc, ca);
    U.uGSh.value = this.rt.texture;
    U.uGShOn.value = 1;
    U.uGShK.value.set(S.pen, S.range, 1 / (2 * S.half));
  }
}
