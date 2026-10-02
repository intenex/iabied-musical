import * as THREE from 'three';
import { MindTrail, GlowPoints } from '../../../heroes/cn-compass.ts';
import { CN } from '../palette.ts';

/**
 * CHORUS DRAWINGS IN LIGHT (builder C): what a mind's trail draws in the sky.
 *   LightNest   the correct nest an alien mind draws to show it KNOWS our answer:
 *               eleven pebbles of light on a ring (a nest seen a little from above),
 *               each outlined by the pen, then filled with ember light; swept aside.
 *   RingWork    the alien's own structure: tilted rings of silver light round a
 *               spindle, drawn ring by ring, slowly turning (nothing nest-like).
 * Both are pure functions of their pose; build in setup, pose per sub-frame.
 */

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

// ---------------------------------------------------------------- a pebble of light
const STONE_VERT = /* glsl */ `
  attribute float ang; attribute float rr;
  varying float vA; varying float vR;
  void main(){ vA = ang; vR = rr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STONE_FRAG = /* glsl */ `
  uniform float uDraw, uFill, uK, uWarm; uniform vec3 uFillCol, uRimCol, uPaleFill, uPaleRim;
  varying float vA; varying float vR;
  void main(){
    float drawn = step(vA, uDraw);
    float rim = exp(-pow((vR - 1.0) * 11.0, 2.0));
    float inner = vR < 1.0 ? (0.3 + 0.7 * pow(vR, 3.0)) : 0.0;
    float halo = vR > 1.0 ? exp(-(vR - 1.0) * 6.0) * 0.3 : 0.0;
    // drawn in the pen's pale light; it turns warm (correct) when the whole nest is done
    vec3 rimC = mix(uPaleRim, uRimCol, uWarm);
    vec3 fillC = mix(uPaleFill, uFillCol, uWarm);
    vec3 c = rimC * rim * drawn * (0.6 + 0.4 * uFill) + fillC * (inner + halo) * uFill;
    gl_FragColor = vec4(c * uK, 1.0);
  }`;

/** a pebble outline (noisy ellipse) as a fan: centre, the outline (rr 1), an outer halo ring (rr 1.7) */
function pebbleGeometry(seed: number, rx: number, ry: number) {
  const N = 48;
  const pos: number[] = [0, 0, 0];
  const ang: number[] = [0];
  const rr: number[] = [0];
  const rad = (a: number) => 1 + 0.07 * Math.sin(a * 2 + seed * 3) + 0.05 * Math.sin(a * 3 + seed * 7) + 0.03 * Math.sin(a * 5 + seed);
  for (const ring of [1, 1.7]) {
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = rad(a) * (ring === 1 ? 1 : 1 + 0.7 * 0.6);
      pos.push(Math.cos(a) * rx * r, Math.sin(a) * ry * r, 0);
      ang.push(i / N);
      rr.push(ring);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < N; i++) idx.push(0, 1 + i, 2 + i);
  const o = 1 + (N + 1);
  for (let i = 0; i < N; i++) {
    const a = 1 + i;
    const b = 2 + i;
    const c = o + i;
    const d = o + i + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('ang', new THREE.BufferAttribute(new Float32Array(ang), 1));
  g.setAttribute('rr', new THREE.BufferAttribute(new Float32Array(rr), 1));
  g.setIndex(idx);
  return { g, outline: (k: number) => rad(k * Math.PI * 2) };
}

export interface NestPose {
  t: number;
  /** stones fully drawn (0..11, fractional = the pen is on stone floor(drawn)) */
  drawn: number;
  /** 0..1 the ember fill (the nest "glows correct") */
  fill: number;
  /** 0..1 a flash on top of the fill */
  flash?: number;
  /** 0..1 swept away (stones blown along `sweepDir`, fading) */
  sweep?: number;
  sweepDir?: THREE.Vector3;
  /** overall brightness */
  k?: number;
}

/** eleven pebbles of light on a ring; the group faces +z (turn it to the camera) */
export class LightNest {
  static readonly N = 11;
  readonly group = new THREE.Group();
  readonly stones: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; home: THREE.Vector3; rx: number; ry: number; outline: (k: number) => number; rot: number }[] = [];
  readonly hearth: GlowPoints;
  /** ring radii in the group's plane (a nest seen a little from above) */
  readonly RX = 1.0;
  readonly RY = 0.46;
  constructor(lens: Record<string, THREE.IUniform>) {
    for (let i = 0; i < LightNest.N; i++) {
      // round the ring from the front-left, clockwise (the order the pen draws them)
      const a = -Math.PI * 0.62 - (i / LightNest.N) * Math.PI * 2 + (hash(i * 3.3) - 0.5) * 0.18;
      const back = Math.sin(a) > 0 ? 1 : 0;
      const s = (0.8 + 0.25 * hash(i * 7.1)) * (back ? 0.86 : 1);
      const rx = 0.2 * s;
      const ry = 0.14 * s;
      const { g, outline } = pebbleGeometry(i + 1, rx, ry);
      const mat = new THREE.ShaderMaterial({
        vertexShader: STONE_VERT,
        fragmentShader: STONE_FRAG,
        uniforms: {
          uDraw: { value: 0 },
          uFill: { value: 0 },
          uK: { value: 1 },
          uWarm: { value: 0 },
          uFillCol: { value: new THREE.Color(CN.ember).multiplyScalar(1.7) },
          uRimCol: { value: new THREE.Color(CN.emberHot).multiplyScalar(2.6) },
          uPaleFill: { value: new THREE.Color(CN.moon).multiplyScalar(0.45) },
          uPaleRim: { value: new THREE.Color('#EEF2FF').multiplyScalar(1.8) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(g, mat);
      const home = new THREE.Vector3(Math.cos(a) * this.RX, Math.sin(a) * this.RY + (back ? 0.02 : -0.02), back ? -0.05 : 0.05);
      const rot = (hash(i * 5.7) - 0.5) * 0.9;
      mesh.position.copy(home);
      mesh.rotation.z = rot;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.stones.push({ mesh, mat, home, rx, ry, outline, rot });
    }
    this.hearth = new GlowPoints(lens, 1, { defocus: 0.2 });
    this.group.add(this.hearth.mesh);
  }

  /** world points of stone i's outline, in pen order (for the pen trail) */
  outlineWorld(i: number, n = 14, out: THREE.Vector3[] = []) {
    const s = this.stones[i];
    this.group.updateMatrixWorld(true);
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const r = s.outline(k / n);
      const p = new THREE.Vector3(Math.cos(a) * s.rx * r, Math.sin(a) * s.ry * r, 0);
      p.applyAxisAngle(new THREE.Vector3(0, 0, 1), s.rot).add(s.home);
      out.push(this.group.localToWorld(p));
    }
    return out;
  }
  centreWorld(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.group.localToWorld(out.set(0, 0, 0));
  }

  update(p: NestPose) {
    const sweep = p.sweep ?? 0;
    const k = p.k ?? 1;
    const dir = p.sweepDir ?? new THREE.Vector3(-1, 0.3, 0);
    for (let i = 0; i < this.stones.length; i++) {
      const s = this.stones[i];
      const draw = clamp01(p.drawn - i);
      // swept aside: each stone slides off in a little stagger (the sweep crosses the ring), tumbles,
      // cools and dims, but the drawing stays in frame: it knew the answer; it just won't build it
      const order = (s.home.x / this.RX + 1) / 2;
      const w = smooth((sweep - (1 - order) * 0.35) / 0.65);
      const fly = 1 - (1 - w) * (1 - w);
      s.mesh.position.copy(s.home).addScaledVector(dir, fly * (0.9 + 0.6 * hash(i * 9.1))).add(new THREE.Vector3(0, fly * (hash(i * 2.2) - 0.5) * 0.5, 0));
      s.mesh.rotation.z = s.rot + fly * (hash(i * 4.4) - 0.5) * 2.4;
      s.mesh.scale.setScalar(1 - 0.22 * fly);
      s.mat.uniforms.uDraw.value = draw >= 1 ? 1.01 : draw;
      // each stone fills with pale light once its outline closes; the nest turns warm on `fill`
      const closed = smooth((p.drawn - i - 1) * 4 + 1);
      s.mat.uniforms.uFill.value = Math.max(0.4 * closed, clamp01(p.fill + (p.flash ?? 0) * 0.8)) * (draw >= 1 ? 1 : 0);
      s.mat.uniforms.uWarm.value = clamp01(p.fill) * (1 - 0.85 * w);
      s.mat.uniforms.uK.value = k * (1 - 0.68 * w) * (1 + 0.6 * (p.flash ?? 0));
      s.mesh.visible = draw > 0;
    }
    const hk = p.fill * (1 - 0.8 * smooth(sweep * 1.6)) * k;
    if (hk > 0.001) this.hearth.set(0, new THREE.Vector3(0, 0, 0), { size: 150 + 60 * (p.flash ?? 0), color: new THREE.Color(CN.ember).multiplyScalar(0.55 * hk * (1 + (p.flash ?? 0))), spikes: 0 });
    else this.hearth.hide(0);
    this.hearth.commit();
  }
}

export interface RingPose {
  t: number;
  /** rings drawn (0..n, fractional = the ring being drawn) */
  built: number;
  /** turning (rad); the rings precess at different rates */
  spin?: number;
  k?: number;
}

/** the alien's own structure: tilted rings of silver light round a spindle (nothing like a nest) */
export class RingWork {
  readonly group = new THREE.Group();
  readonly rings: MindTrail[] = [];
  readonly spindle: MindTrail;
  readonly nodes: GlowPoints;
  private tilts: { axis: THREE.Vector3; tilt: number; r: number; rate: number }[] = [];
  constructor(lens: Record<string, THREE.IUniform>, readonly n = 5, color: THREE.ColorRepresentation = CN.moon) {
    for (let i = 0; i < n; i++) {
      const tr = new MindTrail(lens, { color, width: 3.2, n: 140, head: 0.8, defocus: 0.25 });
      this.rings.push(tr);
      this.group.add(tr.mesh);
      // rings face the group's +z (turn the group to the camera), each tilted about an in-plane axis
      const ax = new THREE.Vector3(Math.cos(i * 2.4), Math.sin(i * 2.4), 0);
      this.tilts.push({ axis: ax, tilt: 0.3 + 0.9 * (i / Math.max(1, n - 1)), r: 1 - 0.12 * i + 0.05 * Math.sin(i * 3), rate: 0.25 + 0.12 * i });
    }
    this.spindle = new MindTrail(lens, { color, width: 2.4, n: 40, head: 0.6, defocus: 0.25 });
    this.group.add(this.spindle.mesh);
    this.nodes = new GlowPoints(lens, n * 4 + 2, { defocus: 0.25 });
    this.group.add(this.nodes.mesh);
  }
  /** world position of the structure's centre */
  centreWorld(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.group.localToWorld(out.set(0, 0, 0));
  }
  update(p: RingPose) {
    const k = p.k ?? 1;
    const spin = p.spin ?? 0;
    const col = new THREE.Color(CN.moon);
    for (let i = 0; i < this.n; i++) {
      const T = this.tilts[i];
      // the tilt axis precesses round +z, so each ring wheels slowly at its own rate
      const pa = Math.atan2(T.axis.y, T.axis.x) + spin * T.rate;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(pa), Math.sin(pa), 0), T.tilt);
      const qs = new THREE.Quaternion();
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 48; j++) {
        const a = (j / 48) * Math.PI * 2;
        const v = new THREE.Vector3(Math.cos(a) * T.r, Math.sin(a) * T.r, 0).applyQuaternion(q);
        pts.push(v);
      }
      // the rings, spindle and nodes are children of the group: their points are in its local space
      this.rings[i].setPoints(pts);
      const d = clamp01(p.built - i);
      this.rings[i].update({ draw: d, bright: 1.6 * k, head: d < 1 ? 1 : 0 });
      for (let m = 0; m < 4; m++) {
        const a = (m / 4) * Math.PI * 2 + i;
        const v = new THREE.Vector3(Math.cos(a) * T.r, Math.sin(a) * T.r, 0).applyQuaternion(q).applyQuaternion(qs);
        if (d >= (m + 1) / 4) this.nodes.set(i * 4 + m, v, { size: 9, color: col.clone().multiplyScalar(1.4 * k), spikes: 0.2 });
        else this.nodes.hide(i * 4 + m);
      }
    }
    const sd = clamp01((p.built - 0.5) / 1.5);
    this.spindle.setPoints([new THREE.Vector3(0, -1.3, 0), new THREE.Vector3(0, 1.3, 0)]);
    this.spindle.update({ draw: sd, bright: 1.2 * k, head: 0 });
    for (const [j, y] of [
      [this.n * 4, 1.3],
      [this.n * 4 + 1, -1.3],
    ] as const) {
      if (sd > 0.98) this.nodes.set(j, new THREE.Vector3(0, y, 0), { size: 16, color: col.clone().multiplyScalar(2 * k), spikes: 0.6 });
      else this.nodes.hide(j);
    }
    this.nodes.commit();
  }
}
