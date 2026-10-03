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
  /** seeds along each stream, as fractions of its length (toward the answer) */
  beadsAt?: number[];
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
    const beadsAt = o.beadsAt ?? [0.42, 0.56, 0.7, 0.84, 0.95];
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
    // the beads: where each stream's light lingers (a repeated thought), at the same steps on every stream
    const geo = new THREE.SphereGeometry(1, 16, 10);
    const n = streams.length * beadsAt.length;
    this.beadCount = n;
    this.steps = beadsAt.length;
    this.beadMat = new THREE.ShaderMaterial({
      vertexShader: BEAD_VERT,
      fragmentShader: BEAD_FRAG,
      uniforms: { uShow: { value: 0 }, uCol: { value: new THREE.Color(SH.seed).multiplyScalar(1.4) }, uHot: { value: new THREE.Color(SH.seedHot).multiplyScalar(3.2) }, uGain: { value: 1 } },
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    this.beads = new THREE.InstancedMesh(geo, this.beadMat, n);
    const order = new Float32Array(n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const p2 = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    let k = 0;
    streams.forEach((s, i) => {
      const b = Math.floor(i / per);
      beadsAt.forEach((u, j) => {
        bez(s, u, p);
        bez(s, Math.min(1, u + 0.01), p2);
        const dir = p2.sub(p).normalize();
        q.setFromUnitVectors(up, dir);
        // a teardrop along the trail, a few cm long, bigger far down the hall (so it reads at distance)
        const r = 0.008 + 0.014 * (1 - u);
        m.compose(p, q, new THREE.Vector3(r, r * 1.9, r));
        this.beads.setMatrixAt(k, m);
        // order: braid by braid, and within a braid from the far end toward the glass
        order[k] = (b + (j + h1(i * 5.5) * 0.8) / beadsAt.length) / o.ends.length;
        this.beadPos.push(p.clone());
        k++;
      });
    });
    this.beads.geometry.setAttribute('aOrder', new THREE.InstancedBufferAttribute(order, 1));
    this.beads.frustumCulled = false;
    this.beads.renderOrder = 11;
    this.group.add(this.beads);
    // knots: around the nearest beads, the repeated thought's light circling the same spot (a tiny lissajous)
    const near = this.beadPos.map((v, i) => ({ v, i })).sort((a, b) => b.v.z - a.v.z).slice(0, 24);
    this.knots = new Trails({ count: near.length, segments: 64, samples: 1024 });
    near.forEach(({ v, i }) => {
      const r = 0.02 + 0.015 * h1(i * 2.9);
      const w = 9 + 5 * h1(i * 4.4);
      this.knots.add(
        (t, out) => {
          out.set(v.x + Math.sin(t * w) * r, v.y + Math.sin(t * w * 2 + 1.3) * r * 0.6, v.z + Math.cos(t * w) * r * 0.5);
          return 1;
        },
        { t0: o.t0, t1: o.t1, ...TRAIL.amber, width: 0.0025, intensity: 0.7, speedRef: 0, seed: i },
      );
    });
    this.knots.build();
    this.knotOrder = near.map(({ i }) => order[i]);
    this.group.add(this.knots.mesh);
  }
  private knotOrder: number[];

  update(t: number, o: { gain?: number; seeds?: number; violet?: number; exposure?: number; beadGain?: number }, pxH: number) {
    const violet = o.violet ?? 0.6;
    this.trails.update(t, { exposure: o.exposure ?? 3.5, gain: o.gain ?? 1, shift: { color: SH.violet, amount: violet }, tailFade: 0.5 }, pxH);
    const seeds = o.seeds ?? 0;
    this.beadMat.uniforms.uShow.value = seeds * 1.03;
    this.beadMat.uniforms.uGain.value = (o.beadGain ?? 1) * (o.gain ?? 1);
    // knots show once their bead is in (the gain of the whole knot set follows the nearest beads' order)
    const kOn = this.knotOrder.length ? sm((seeds * 1.03 - Math.min(...this.knotOrder)) / 0.1) : 0;
    this.knots.update(t, { exposure: 1.2, gain: kOn * (o.beadGain ?? 1) * (o.gain ?? 1), tailFade: 0.2 }, pxH);
  }

  bead(i: number, out = new THREE.Vector3()) {
    return out.copy(this.beadPos[i] ?? this.beadPos[0]);
  }
}
