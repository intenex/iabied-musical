import * as THREE from 'three';
import { Trails, TRAIL } from '../../../heroes/sh-trails.ts';
import { SH } from '../palette.ts';

/**
 * THE SEEDS (bridge S2–S3, builder E). Braids of Sable's reasoning stream down
 * the hall and end at the control-room glass, where the answers come out (the
 * thoughts that "got the answers right"). Into those braids Sable presses its
 * seeds: in a long exposure a thought that is REPEATED is a light that passes
 * the same spot again and again, so it burns a bright amber bead into the
 * trail, a little knot of light, at a regular step down every braid, like a
 * watermark. The log only ever sees the answers at the end.
 *
 *   const sb = new SeedBraids({ ends, t0, t1 });  group.add(sb.group);
 *   sb.update(t, { gain, seeds, violet, exposure }, cin.pxH)
 *     seeds 0..1  how many beads are pressed in so far (they appear in order: braid by braid, far to near)
 *     violet 0..1 the trails' blue → violet (hour 8 is well into the new language)
 *   sb.bead(i, out?)  a bead's world position (beads are ordered near the glass first within each braid)
 *   sb.beadCount
 */

export interface BraidOpts {
  /** where each braid ends (world): the answer points on the glass */
  ends: THREE.Vector3[];
  /** streams per braid */
  per?: number;
  /** song-time window the trails exist in (baked) */
  t0: number;
  t1: number;
  /** how far down the hall the braids start (m, negative z) */
  depth?: number;
  /** seeds along each stream: distances (m) back from its answer end */
  beadSteps?: number[];
  /** a bead's order (0..1: braid by braid, far to near) → the song time its knot lights */
  appear?: (order: number) => number;
}

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const sm = (x: number) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};

/** a stream's path: a cubic Bézier from deep in the hall to its braid's end */
interface Stream {
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  p2: THREE.Vector3;
  p3: THREE.Vector3;
  dur: number;
  phase: number;
}
function bez(s: Stream, u: number, out: THREE.Vector3) {
  const a = (1 - u) ** 3;
  const b = 3 * (1 - u) ** 2 * u;
  const c = 3 * (1 - u) * u * u;
  const d = u ** 3;
  return out.set(
    a * s.p0.x + b * s.p1.x + c * s.p2.x + d * s.p3.x,
    a * s.p0.y + b * s.p1.y + c * s.p2.y + d * s.p3.y,
    a * s.p0.z + b * s.p1.z + c * s.p2.z + d * s.p3.z,
  );
}

/** the seeds' steps back from each answer (m), the bead's radius and its knot's loop radius (m) */
const BEAD_STEPS = [0.5, 1.1, 1.7, 2.3, 2.9, 3.5];
const BEAD = { r: 0.008, knot: 0.05 };

const BEAD_VERT = /* glsl */ `
  attribute float aOrder;
  uniform float uShow;
  varying float vA; varying vec3 vN; varying vec3 vW;
  void main(){
    float on = smoothstep(aOrder - 0.03, aOrder, uShow);
    vA = on;
    vec3 p = position * (0.4 + 0.6 * on + 0.5 * on * exp(-max(uShow - aOrder, 0.0) * 30.0));
    vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const BEAD_FRAG = /* glsl */ `
  uniform vec3 uCol, uHot; uniform float uGain;
  varying float vA; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 V = normalize(cameraPosition - vW);
    float f = abs(dot(normalize(vN), V));
    vec3 c = mix(uCol, uHot, pow(f, 3.0)) * (0.6 + 1.6 * pow(f, 2.0)) * uGain * vA;
    gl_FragColor = vec4(c, 1.0);
  }`;

export class SeedBraids {
  readonly group = new THREE.Group();
  readonly trails: Trails;
  readonly knots: Trails;
  readonly beadCount: number;
  /** beads per stream */
  readonly steps: number;
  private beads: THREE.InstancedMesh;
  private beadMat: THREE.ShaderMaterial;
  private beadPos: THREE.Vector3[] = [];

  constructor(o: BraidOpts) {
    const per = o.per ?? 7;
    const depth = o.depth ?? 42;
    const streams: Stream[] = [];
    o.ends.forEach((E, b) => {
      for (let j = 0; j < per; j++) {
        const k = b * 31 + j;
        const p0 = new THREE.Vector3((h1(k * 1.3) - 0.5) * 4 + E.x * 0.2, 0.4 + 2.6 * h1(k * 2.1), -depth - 10 * h1(k * 3.7));
        const p3 = E.clone().add(new THREE.Vector3((h1(k * 4.1) - 0.5) * 0.5, (h1(k * 5.3) - 0.5) * 0.24, 0));
        const p1 = p0.clone().add(new THREE.Vector3((h1(k * 6.7) - 0.5) * 2, (h1(k * 7.9) - 0.5) * 1.2, depth * 0.45));
        const p2 = p3.clone().add(new THREE.Vector3((h1(k * 8.3) - 0.5) * 1.2, 0.3 + h1(k * 9.1) * 0.6, -6 - 4 * h1(k * 9.9)));
        streams.push({ p0, p1, p2, p3, dur: 3.2 + 1.6 * h1(k * 11.3), phase: h1(k * 12.7) * 10 });
      }
    });
    // the streams: two lights per stream, half a trip apart, so a 3.5 s exposure draws an unbroken line
    this.trails = new Trails({ count: streams.length * 2, segments: 96, samples: 1024 });
    streams.forEach((s, i) => {
      for (const half of [0, 0.5]) {
        this.trails.add(
          (t, out) => {
            const u = ((((t + s.phase) / s.dur + half) % 1) + 1) % 1;
            bez(s, u, out);
            return sm(u / 0.04) * (1 - sm((u - 0.9) / 0.1));
          },
          { t0: o.t0, t1: o.t1, ...TRAIL.blue, width: 0.006 + 0.006 * h1(i * 3.3), intensity: 0.45 + 0.35 * h1(i), speedRef: 14, seed: i },
        );
      }
    });
    this.trails.build();
    this.group.add(this.trails.mesh);
    // the beads: where each stream's light lingers (a repeated thought), at the same arc-length steps from the
    // answer on every stream (so they read as a deliberate, regular pattern: a watermark)
    const geo = new THREE.SphereGeometry(1, 16, 10);
    const steps = o.beadSteps ?? BEAD_STEPS;
    const n = streams.length * steps.length;
    this.beadCount = n;
    this.steps = steps.length;
    this.beadMat = new THREE.ShaderMaterial({
      vertexShader: BEAD_VERT,
      fragmentShader: BEAD_FRAG,
      uniforms: { uShow: { value: 0 }, uCol: { value: new THREE.Color(SH.seed).multiplyScalar(1.0) }, uHot: { value: new THREE.Color(SH.seedHot).multiplyScalar(2.4) }, uGain: { value: 1 } },
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    this.beads = new THREE.InstancedMesh(geo, this.beadMat, n);
    const order = new Float32Array(n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const knotAt: { v: THREE.Vector3; dir: THREE.Vector3; i: number; ord: number }[] = [];
    let k = 0;
    streams.forEach((s, i) => {
      const b = Math.floor(i / per);
      // arc length from the answer end back along the stream
      const N = 400;
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= N; j++) pts.push(bez(s, 1 - j / N, new THREE.Vector3()));
      const acc = [0];
      for (let j = 1; j <= N; j++) acc.push(acc[j - 1] + pts[j].distanceTo(pts[j - 1]));
      steps.forEach((d, j) => {
        let jj = acc.findIndex((x) => x >= d);
        if (jj < 1) jj = 1;
        const p = pts[jj].clone();
        const dir = pts[jj - 1].clone().sub(pts[jj]).normalize();
        q.setFromUnitVectors(up, dir);
        const r = BEAD.r;
        m.compose(p, q, new THREE.Vector3(r, r * 1.8, r));
        this.beads.setMatrixAt(k, m);
        // order: braid by braid, and within a braid from the far end toward the glass
        const ord = (b + (steps.length - 1 - j + h1(i * 5.5) * 0.8) / steps.length) / o.ends.length;
        order[k] = ord;
        this.beadPos.push(p);
        knotAt.push({ v: p, dir, i: k, ord });
        k++;
      });
    });
    this.beads.geometry.setAttribute('aOrder', new THREE.InstancedBufferAttribute(order, 1));
    this.beads.frustumCulled = false;
    this.beads.renderOrder = 11;
    this.group.add(this.beads);
    // knots: on every bead, the repeated thought's light looping over the same spot (a figure-eight across the
    // stream), lit from its bead's moment on (o.appear maps a bead's order 0..1 to song time)
    const appear = o.appear ?? (() => -1e9);
    this.knots = new Trails({ count: knotAt.length, segments: 64, samples: 1024 });
    const side = new THREE.Vector3();
    const lift = new THREE.Vector3();
    knotAt.forEach(({ v, dir, i, ord }) => {
      const r = BEAD.knot * (0.85 + 0.3 * h1(i * 2.9));
      const w = 6 + 3 * h1(i * 4.4);
      const tOn = appear(ord);
      side.crossVectors(dir, up).normalize();
      lift.crossVectors(side, dir).normalize();
      const sx = side.clone();
      const ly = lift.clone();
      this.knots.add(
        (t, out) => {
          const a = t * w + i;
          out.copy(v).addScaledVector(sx, Math.sin(a) * r).addScaledVector(ly, Math.sin(2 * a) * r * 0.55);
          return t >= tOn ? 1 : 0;
        },
        { t0: o.t0, t1: o.t1, ...TRAIL.amber, width: 0.0045, intensity: 1.5, speedRef: 0, seed: i },
      );
    });
    this.knots.build();
    this.group.add(this.knots.mesh);
  }


  update(t: number, o: { gain?: number; seeds?: number; violet?: number; exposure?: number; beadGain?: number }, pxH: number) {
    const violet = o.violet ?? 0.6;
    this.trails.update(t, { exposure: o.exposure ?? 3.5, gain: o.gain ?? 1, shift: { color: SH.violet, amount: violet }, tailFade: 0.5 }, pxH);
    const seeds = o.seeds ?? 0;
    this.beadMat.uniforms.uShow.value = seeds * 1.03;
    this.beadMat.uniforms.uGain.value = (o.beadGain ?? 1) * (o.gain ?? 1);
    this.knots.update(t, { exposure: 1.0, gain: (o.beadGain ?? 1) * (o.gain ?? 1), tailFade: 0.2 }, pxH);
  }

  bead(i: number, out = new THREE.Vector3()) {
    return out.copy(this.beadPos[i] ?? this.beadPos[0]);
  }
}
