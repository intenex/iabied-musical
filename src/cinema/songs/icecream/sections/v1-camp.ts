import * as THREE from 'three';
import { Sculpt, meshSculpt, sphere, ellipsoid, cone, chain, vnoise3, type SDF, type V3 } from '../../../heroes/pieces-sculpt.ts';
import { hash } from '../../../kit/anim.ts';

/**
 * THE CAMPFIRE (verse 1, builder B): what the aliens' scope sees, "cavemen eat".
 * Hunter-gatherers a million years ago on the East African savanna at dusk,
 * shot the way the realism note asks: TRUE SILHOUETTES. The camera sits low, so
 * heads and shoulders break the horizon against the burning sky; every figure is
 * a pure black shape lit only by a thin warm rim on its fire side (no front fill),
 * which reads as human instantly and hides sculpt detail.
 *
 * The cast (poses are DATA in campPoses(), so real human models can replace the
 * sculpts later: each entry is a position, a facing and the joints of a body):
 *   - SPIT: sitting on a log left of the fire, holding meat on a stick over it;
 *   - EATER: sitting cross-legged right of the fire, lifting berries to the mouth on "eat";
 *   - HUNTER: standing behind the fire in profile, a spear upright in his hand;
 *   - CHILD: standing beside the hunter, reaching toward the fire.
 *
 * Units: metres, ground at y = 0, the fire at the origin of `group`.
 *   const camp = new Campfire();  group.add(camp.group)   (place it far from the saucer set)
 *   camp.update(t, { eat: 0..1 (hand to mouth), fire: 0..1 })
 *   campPoses()     the cast's poses (swap the sculpts for models by reading these)
 *   CAMP_CAM        the scope's framing (local to the group): low, looking across the fire at the sunset
 */

export const CAMP_CAM = { pos: new THREE.Vector3(0.1, 0.42, 4.9), tgt: new THREE.Vector3(-0.05, 0.86, -0.6), fov: 38 };

const SKIN = 0x2b1a12;
const HIDE = 0x3a2416;
const HAIR = 0x120a07;

/** joint positions of a figure (metres, the figure faces +x, its left is -z) */
interface Joints {
  pelvis: V3;
  chest: V3;
  neck: V3;
  head: V3;
  sh: [V3, V3];
  el: [V3, V3];
  wr: [V3, V3];
  /** where each hand points (unit-ish direction from the wrist) */
  hand: [V3, V3];
  hip: [V3, V3];
  kn: [V3, V3];
  an: [V3, V3];
  toe: [V3, V3];
}

const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mid3 = (a: V3, b: V3, t = 0.5): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** an ellipsoid squashed by an arbitrary scale (approximate distance: fine for meshing) */
const shaggy = (f: SDF, amp: number, seed: number, freq = 60): SDF =>
  Object.assign((x: number, y: number, z: number) => f(x, y, z) + amp * ((vnoise3(x * freq + seed, y * freq * 0.35, z * freq) - 0.5) * 2 + 0.5 * (vnoise3(x * freq * 2.7, y * freq * 2.7 + seed, z * freq * 2.7) - 0.5)), { bb: f.bb && ([f.bb[0].map((v) => v - amp * 2), f.bb[1].map((v) => v + amp * 2)] as SDF['bb']) });

/**
 * A human body from its joints: a narrow-waisted torso (wide across the
 * shoulders, shallow front to back), deltoids, a neck, a skull longer than it
 * is wide with a jaw, tapered limbs with calves, mitten hands, feet; shaggy
 * hair, a fur cape over the shoulders and a hide wrap with a ragged hem.
 */
function human(o: { j: Joints; hair?: number; cape?: boolean; wrap?: number; scale?: number; seed: number; headR?: number; noForearm?: number }) {
  const S = new Sculpt();
  const k = o.scale ?? 1;
  const J = o.j;
  const sc = (v: V3): V3 => [v[0] * k, v[1] * k, v[2] * k];
  const P = sc(J.pelvis);
  const C = sc(J.chest);
  const N = sc(J.neck);
  const H = sc(J.head);
  const hr = (o.headR ?? 0.093) * k;
  // torso: pelvis, waist, ribcage (wide on z, shallow on x)
  S.add(ellipsoid(P, [0.11 * k, 0.1 * k, 0.16 * k]), 0, 0.05 * k);
  const waist = mid3(P, C, 0.45);
  S.add(ellipsoid(waist, [0.095 * k, 0.12 * k, 0.13 * k]), 0, 0.06 * k);
  S.add(ellipsoid(C, [0.105 * k, 0.14 * k, 0.165 * k]), 0, 0.05 * k);
  // shoulders: deltoids and a trapezius line to the neck
  for (const sh of J.sh) {
    const s0 = sc(sh);
    S.add(sphere(s0, 0.052 * k), 0, 0.04 * k);
    S.add(cone(N, s0, 0.045 * k, 0.04 * k), 0, 0.04 * k);
  }
  S.add(cone(C, N, 0.06 * k, 0.048 * k), 0, 0.03 * k);
  S.add(cone(N, add3(H, [0, -hr * 0.6, 0]), 0.048 * k, 0.045 * k), 0, 0.03 * k);
  // the head: a skull (long front to back), a jaw and brow
  S.add(ellipsoid(H, [hr * 1.02, hr * 1.1, hr * 0.8]), 0, 0.02 * k);
  S.add(ellipsoid(add3(H, [hr * 0.38, -hr * 0.62, 0]), [hr * 0.55, hr * 0.42, hr * 0.56]), 0, 0.03 * k);
  S.add(ellipsoid(add3(H, [hr * 0.78, hr * 0.12, 0]), [hr * 0.3, hr * 0.18, hr * 0.62]), 0, 0.02 * k);
  // a profile that reads: a heavy brow, a broad nose, lips, a chin
  S.add(cone(add3(H, [hr * 0.86, -hr * 0.05, 0]), add3(H, [hr * 1.12, -hr * 0.32, 0]), hr * 0.17, hr * 0.12), 0, 0.012 * k);
  S.add(ellipsoid(add3(H, [hr * 0.8, -hr * 0.62, 0]), [hr * 0.22, hr * 0.14, hr * 0.32]), 0, 0.015 * k);
  S.add(ellipsoid(add3(H, [hr * 0.62, -hr * 0.92, 0]), [hr * 0.26, hr * 0.2, hr * 0.3]), 0, 0.02 * k);
  // arms
  for (let i = 0; i < 2; i++) {
    const s0 = sc(J.sh[i]);
    const e = sc(J.el[i]);
    const w = sc(J.wr[i]);
    S.add(cone(s0, e, 0.047 * k, 0.037 * k), 0, 0.02 * k);
    if (o.noForearm === i) continue;
    S.add(cone(e, w, 0.037 * k, 0.026 * k), 0, 0.015 * k);
    S.add(cone(w, add3(w, J.hand[i], 0.085 * k), 0.03 * k, 0.022 * k), 0, 0.015 * k);
  }
  // legs (a calf bulge behind the shin)
  for (let i = 0; i < 2; i++) {
    const hp = sc(J.hip[i]);
    const kn = sc(J.kn[i]);
    const an = sc(J.an[i]);
    const toe = sc(J.toe[i]);
    S.add(cone(hp, kn, 0.082 * k, 0.05 * k), 0, 0.03 * k);
    const calf = add3(mid3(kn, an, 0.35), [-0.025 * k, 0, 0]);
    S.add(chain([kn, calf, an], [0.047 * k, 0.052 * k, 0.03 * k]), 0, 0.02 * k);
    S.add(cone(an, toe, 0.036 * k, 0.026 * k), 0, 0.015 * k);
  }
  // shaggy hair over the crown and down the nape
  if (o.hair) {
    const len = o.hair * k;
    // hair: over the crown and back of the skull, falling to the nape (the face stays clear: no carving)
    const hm = ellipsoid(add3(H, [-hr * 0.3, hr * 0.02 - len * 0.32, 0]), [hr * 0.86, hr * 1.0 + len * 0.32, hr * 0.92]);
    S.add(shaggy(hm, 0.004 * k, o.seed), 0, 0.03 * k);
  }
  // a fur cape over the shoulders and upper back
  if (o.cape) S.add(shaggy(ellipsoid(add3(C, [-0.025 * k, 0.04 * k, 0]), [0.115 * k, 0.12 * k, 0.2 * k]), 0.006 * k, o.seed + 3, 45), 0, 0.025 * k);
  // a hide wrap round the hips with a ragged hem
  if (o.wrap) {
    const r = o.wrap * k;
    const body = ellipsoid(add3(P, [0, -0.02 * k, 0]), [r * 0.66, 0.14 * k, r]);
    const yHem = P[1] - 0.13 * k;
    const ragged: SDF = Object.assign(
      (x: number, y: number, z: number) => {
        const th = Math.atan2(z - P[2], x - P[0]);
        const hem = yHem + 0.03 * k * (Math.sin(th * 7 + o.seed) * 0.6 + Math.sin(th * 13 + o.seed * 2) * 0.4);
        return Math.max(body(x, y, z), hem - y);
      },
      { bb: body.bb },
    );
    S.add(ragged, 0, 0.015 * k);
  }
  let mn: V3 = [1e9, 1e9, 1e9];
  let mx: V3 = [-1e9, -1e9, -1e9];
  for (const p of S.prims)
    for (let a = 0; a < 3; a++) {
      mn[a] = Math.min(mn[a], p.bb[0][a]);
      mx[a] = Math.max(mx[a], p.bb[1][a]);
    }
  mn = mn.map((v) => v - 0.03) as V3;
  mx = mx.map((v) => v + 0.03) as V3;
  S.bounds(mn, mx);
  return meshSculpt(S, 0.01 * k, 1, { aoScale: 0.02 }).geometry;
}

/** mirror a side's joint (z → -z) */
const pair = (v: V3): [V3, V3] => [[v[0], v[1], -v[2]], v];

const flameMat = (seed: number) =>
  new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uAmt: { value: 1 }, uSeed: { value: seed } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uT, uAmt, uSeed; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*n(p); p *= 2.1; a *= 0.5; } return s; }
      void main(){
        vec2 p = vUv; p.x -= 0.5;
        float y = p.y;
        // rising turbulence
        float t = uT * 2.2 + uSeed * 10.0;
        float turb = fbm(vec2(p.x*3.0, y*2.4 - t)) - 0.5;
        float x = p.x + turb * 0.28 * y;
        // a teardrop that narrows and breaks up toward the tip
        float w = 0.32 * (1.0 - y) * sqrt(max(0.0, y*3.0 + 0.05)) ;
        float body = smoothstep(w, w*0.2, abs(x));
        float breakup = smoothstep(0.25, 0.75, fbm(vec2(x*5.0, y*5.0 - t*1.6)) + 0.55 - y*0.7);
        float a = body * breakup * smoothstep(1.0, 0.6, y) * smoothstep(0.0, 0.06, y);
        vec3 core = vec3(1.0, 0.92, 0.6);
        vec3 mid = vec3(1.0, 0.5, 0.12);
        vec3 tip = vec3(0.8, 0.18, 0.04);
        vec3 c = mix(core, mid, smoothstep(0.1, 0.45, y + abs(x)*1.5));
        c = mix(c, tip, smoothstep(0.45, 0.85, y));
        gl_FragColor = vec4(c * a * uAmt * (2.2 - y*1.2), 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

export class Campfire {
  readonly group = new THREE.Group();
  readonly fireLight: THREE.PointLight;
  readonly skyLight: THREE.HemisphereLight;
  private flames: THREE.ShaderMaterial[] = [];
  private eater = new THREE.Group();
  private foreRest = new THREE.Vector3(1, 0, 0);
  private foreMouth = new THREE.Vector3(0, 1, 0);
  private silMat!: THREE.ShaderMaterial;
  private embers: THREE.Points;
  private emberMat: THREE.ShaderMaterial;
  private meat = new THREE.Mesh();
  private sky: THREE.Mesh;
  constructor() {
    const g = this.group;
    // ---- the sky: a dusk dome (deep blue overhead, rose, a burning band on the horizon behind the fire)
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uSun: { value: new THREE.Vector3(-0.15, 0.02, -1).normalize() } },
      vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; varying vec3 vD;
        float h(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
        void main(){
          float y = vD.y;
          float s = max(dot(normalize(vec3(vD.x, 0.0, vD.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
          // a bright afterglow band low on the horizon (the silhouettes stand against it), rose above, night overhead
          vec3 top = vec3(0.01, 0.016, 0.05);
          vec3 mid = vec3(0.16, 0.06, 0.16);
          vec3 low = mix(vec3(0.62, 0.24, 0.14), vec3(1.25, 0.55, 0.2), pow(s, 3.0));
          vec3 c = mix(low, mid, smoothstep(0.0, 0.16, y));
          c = mix(c, top, smoothstep(0.14, 0.6, y));
          c += vec3(1.4, 0.6, 0.2) * pow(s, 18.0) * exp(-max(y, 0.0)*16.0);
          // first stars
          vec3 q = vD * 260.0; vec3 id = floor(q);
          float st = step(0.992, h(id)) * smoothstep(0.12, 0.4, y) * (0.3 + 0.7*h(id+3.1));
          c += vec3(st) * 0.5;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMat);
    this.sky.renderOrder = -1;
    g.add(this.sky);
    // ---- the ground: dry grass at dusk, gently rolling, a dark band of grass tufts
    const groundG = new THREE.PlaneGeometry(600, 600, 200, 200);
    groundG.rotateX(-Math.PI / 2);
    const GP = groundG.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < GP.count; i++) {
      const x = GP.getX(i);
      const z = GP.getZ(i);
      const r = Math.hypot(x, z);
      GP.setY(i, r < 8 ? 0 : (r - 8) * 0.004 * Math.sin(x * 0.02 + z * 0.013));
    }
    groundG.computeVertexNormals();
    const ground = new THREE.Mesh(groundG, new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.95 }));
    ground.receiveShadow = true;
    g.add(ground);
    // grass tufts: instanced thin blades round the camp, catching the firelight
    const bladeG = new THREE.PlaneGeometry(0.03, 0.32, 1, 3);
    bladeG.translate(0, 0.16, 0);
    {
      const B = bladeG.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < B.count; i++) B.setX(i, B.getX(i) * (1 - B.getY(i) / 0.34));
    }
    const NB = 2600;
    // dark grass: it silhouettes against the horizon too, the fire picks out the nearest blades
    const blades = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0x1a1208, roughness: 0.9, side: THREE.DoubleSide }), NB);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < NB; i++) {
      const a = hash(i * 1.3) * Math.PI * 2;
      const r = 2.2 + Math.pow(hash(i * 2.1), 0.6) * 14;
      const s = 0.6 + hash(i * 3.7) * 1.2;
      q.setFromEuler(new THREE.Euler((hash(i * 5.1) - 0.5) * 0.5, hash(i * 7.3) * 6.28, (hash(i * 9.1) - 0.5) * 0.5));
      m4.compose(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), q, new THREE.Vector3(s, s, s));
      blades.setMatrixAt(i, m4);
    }
    g.add(blades);
    // ---- the acacia on the horizon (flat crown, forked trunk) and a distant ridge
    const treeMat = new THREE.MeshBasicMaterial({ color: 0x050304 });
    const acacia = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 6, 8), treeMat);
    trunk.position.y = 3;
    trunk.rotation.z = 0.08;
    acacia.add(trunk);
    for (const [dx, rz] of [
      [-1.5, 0.55],
      [1.6, -0.5],
      [0.2, -0.08],
    ]) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 4, 6), treeMat);
      br.position.set(dx * 0.6, 6.6, 0);
      br.rotation.z = rz;
      acacia.add(br);
    }
    const crownS = new THREE.Shape();
    crownS.moveTo(-6, 0);
    for (let i = 0; i <= 24; i++) {
      const x = -6 + (i / 24) * 12;
      crownS.lineTo(x, 1.1 + 0.5 * Math.sin(i * 1.7) * hash(i) + (1 - Math.pow(Math.abs(x) / 6, 2)) * 0.8);
    }
    crownS.lineTo(6, 0);
    crownS.lineTo(-6, 0);
    const crown = new THREE.Mesh(new THREE.ShapeGeometry(crownS), treeMat);
    crown.position.y = 8.2;
    acacia.add(crown);
    acacia.position.set(-28, -0.5, -70);
    acacia.rotation.y = 0.2;
    acacia.scale.setScalar(1.2);
    g.add(acacia);
    const ridgeS = new THREE.Shape();
    ridgeS.moveTo(-400, -5);
    for (let i = 0; i <= 80; i++) {
      const x = -400 + i * 10;
      ridgeS.lineTo(x, 6 + 7 * Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1) + 3 * hash(i));
    }
    ridgeS.lineTo(400, -5);
    const ridge = new THREE.Mesh(new THREE.ShapeGeometry(ridgeS), new THREE.MeshBasicMaterial({ color: 0x0b0610 }));
    ridge.position.set(0, -1, -230);
    g.add(ridge);
    // ---- the fire: a ring of stones, crossed logs, flames, embers
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.85 });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085 + hash(i) * 0.035, 2), stoneMat);
      st.position.set(Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42);
      st.scale.set(1.2, 0.7, 1);
      st.rotation.set(hash(i * 3), hash(i * 5) * 6, 0);
      st.castShadow = true;
      g.add(st);
    }
    const logMat = new THREE.MeshStandardMaterial({ color: 0x1c120c, roughness: 0.85, emissive: new THREE.Color(0xff4a10), emissiveIntensity: 0.25 });
    for (let i = 0; i < 4; i++) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.75, 8), logMat);
      lg.rotation.set(Math.PI / 2 - 0.35, (i / 4) * Math.PI, 0, 'YXZ');
      lg.position.y = 0.1;
      g.add(lg);
    }
    for (let i = 0; i < 5; i++) {
      const f = flameMat(i * 1.37);
      this.flames.push(f);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.78 - i * 0.06, 1.25 - i * 0.1), f);
      pl.position.set((hash(i * 4.4) - 0.5) * 0.14, 0.56 - i * 0.04, (hash(i * 6.6) - 0.5) * 0.14);
      pl.rotation.y = (i / 5) * Math.PI;
      pl.renderOrder = 4;
      g.add(pl);
    }
    this.emberMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } },
      vertexShader: /* glsl */ `attribute float seed; uniform float uT; varying float vA;
        void main(){
          float life = fract(uT*0.45 + seed);
          vec3 p = position + vec3(sin(uT*1.3 + seed*30.0)*0.15*life, life*2.6, cos(uT*1.1 + seed*20.0)*0.15*life);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(9.0 / -mv.z, 1.0, 6.0);
          vA = (1.0 - life) * smoothstep(0.0, 0.08, life);
        }`,
      fragmentShader: /* glsl */ `varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; if(length(c) > 0.5) discard; gl_FragColor = vec4(vec3(1.0, 0.5, 0.12)*vA*4.0, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const NE = 90;
    const ep = new Float32Array(NE * 3);
    const es = new Float32Array(NE);
    for (let i = 0; i < NE; i++) {
      ep[i * 3] = (hash(i * 2.3) - 0.5) * 0.3;
      ep[i * 3 + 1] = 0.3;
      ep[i * 3 + 2] = (hash(i * 4.7) - 0.5) * 0.3;
      es[i] = hash(i * 8.9);
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
    eg.setAttribute('seed', new THREE.BufferAttribute(es, 1));
    this.embers = new THREE.Points(eg, this.emberMat);
    this.embers.frustumCulled = false;
    g.add(this.embers);
    this.fireLight = new THREE.PointLight(0xff8a3a, 8, 14, 1.6);
    this.fireLight.position.set(0, 0.55, 0);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(1024, 1024);
    this.fireLight.shadow.bias = -0.002;
    g.add(this.fireLight);
    this.skyLight = new THREE.HemisphereLight(0x3a2a5a, 0x120a08, 0.12);
    g.add(this.skyLight);
    const rimSky = new THREE.DirectionalLight(0xff9a5a, 0.6);
    rimSky.position.set(-0.15 * 50, 3, -50);
    g.add(rimSky);
    // ---- the people: pure silhouettes with a thin warm rim on the fire side (campPoses() holds the poses)
    this.silMat = silhouetteMaterial();
    for (const person of campPoses()) {
      const geo = human({ j: person.joints, seed: person.seed, scale: person.scale, headR: person.headR, hair: person.hair, cape: person.cape, wrap: person.wrap, noForearm: person.animForearm ? 1 : undefined });
      const m = new THREE.Mesh(geo, this.silMat);
      m.position.set(person.at[0], 0, person.at[1]);
      m.rotation.y = person.rotY;
      g.add(m);
      if (person.animForearm) {
        // the eater's right forearm: a group at the elbow, swung from the knee to the mouth by `eat`
        const J = person.joints;
        const k = person.scale ?? 1;
        const el = new THREE.Vector3(...J.el[1]).multiplyScalar(k);
        this.eater = new THREE.Group();
        this.eater.position.copy(el);
        m.add(this.eater);
        const fore = (() => {
          const S2 = new Sculpt();
          S2.add(cone([0, 0, 0], [0.25, 0, 0], 0.036, 0.026), 0, 0.01);
          S2.add(cone([0.25, 0, 0], [0.33, 0.02, 0], 0.03, 0.022), 0, 0.012);
          S2.bounds([-0.06, -0.06, -0.06], [0.4, 0.08, 0.06]);
          return meshSculpt(S2, 0.006, 1, { aoScale: 0.01 }).geometry;
        })();
        this.eater.add(new THREE.Mesh(fore, this.silMat));
        const berryMat = new THREE.MeshBasicMaterial({ color: 0x050202 });
        for (let i = 0; i < 4; i++) {
          const bb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), berryMat);
          bb.position.set(0.34 + (hash(i) - 0.5) * 0.03, 0.035 + hash(i * 3) * 0.015, (hash(i * 5) - 0.5) * 0.04);
          this.eater.add(bb);
        }
        this.foreRest = new THREE.Vector3(...J.wr[1]).multiplyScalar(k).sub(el).normalize();
        this.foreMouth = new THREE.Vector3(...J.head).multiplyScalar(k).add(new THREE.Vector3(0.1 * k, -0.06 * k, 0)).sub(el).normalize();
      }
      // props
      if (person.prop === 'spit') {
        // the stick from the hands out over the fire, a roasting haunch on its end
        m.updateMatrixWorld(true);
        const hand = m.localToWorld(new THREE.Vector3(...person.joints.wr[1]).add(new THREE.Vector3(0.06, 0.01, -0.06)));
        const over = new THREE.Vector3(0.12, 0.66, 0.08);
        const end = over.clone().add(over.clone().sub(hand).normalize().multiplyScalar(0.12));
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 1, 6), this.silMat);
        stick.position.copy(hand).lerp(end, 0.5);
        stick.scale.y = hand.distanceTo(end);
        stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(hand).normalize());
        g.add(stick);
        // a haunch: a teardrop along the stick (the stick's axis is local y)
        this.meat = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), this.silMat);
        this.meat.scale.set(0.9, 1.6, 0.9);
        this.meat.position.copy(over);
        this.meat.quaternion.copy(stick.quaternion);
        g.add(this.meat);
        // the bone end sticking out of the haunch
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.12, 8), this.silMat);
        bone.position.copy(over).add(hand.clone().sub(over).normalize().multiplyScalar(0.18));
        bone.quaternion.copy(stick.quaternion);
        g.add(bone);
      }
      if (person.prop === 'spear') {
        m.updateMatrixWorld(true);
        const hand = m.localToWorld(new THREE.Vector3(...person.joints.wr[1]));
        const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 2.15, 6), this.silMat);
        spear.position.set(hand.x, 1.07, hand.z);
        g.add(spear);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.16, 4), this.silMat);
        tip.position.set(hand.x, 2.22, hand.z);
        g.add(tip);
      }
      if (person.prop === 'log') {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 1.2, 10), this.silMat);
        log.rotation.set(Math.PI / 2, person.rotY, 0, 'YXZ');
        log.position.set(person.at[0] - 0.02, 0.3, person.at[1]);
        g.add(log);
      }
    }
  }
  setEnv(env: THREE.Texture, k = 0.04) {
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        m.envMap = env;
        m.envMapIntensity = k;
      }
    });
  }
  update(t: number, o: { eat?: number; fire?: number } = {}) {
    const f = o.fire ?? 1;
    const flick = 0.82 + 0.12 * Math.sin(t * 17.3) + 0.08 * Math.sin(t * 29.1 + 1.3) + 0.05 * Math.sin(t * 7.7);
    this.fireLight.intensity = 9 * f * flick;
    this.fireLight.position.set(0.04 * Math.sin(t * 11), 0.5 + 0.05 * Math.sin(t * 13), 0.04 * Math.cos(t * 9));
    this.flames.forEach((m) => {
      m.uniforms.uT.value = t;
      m.uniforms.uAmt.value = f;
    });
    this.emberMat.uniforms.uT.value = t;
    // the eater lifts the berries to the mouth (the forearm swings from the knee to the face)
    const e = o.eat ?? 0;
    const dir = this.foreRest.clone().lerp(this.foreMouth, e).normalize();
    this.eater.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    // the silhouettes' rim follows the fire's flicker
    this.silMat.uniforms.uFire.value.copy(this.fireLight.position);
    this.silMat.uniforms.uRim.value = 1.0 * f * flick;
  }
}

// ================================================================ the cast's poses (data)
export interface CampPerson {
  id: 'spit' | 'eater' | 'hunter' | 'child';
  /** ground position (x, z) and facing (radians; 0 = the figure faces +x) */
  at: [number, number];
  rotY: number;
  joints: Joints;
  scale?: number;
  headR?: number;
  hair?: number;
  cape?: boolean;
  wrap?: number;
  seed: number;
  prop?: 'spit' | 'spear' | 'log';
  /** the right forearm is a separate, animated part (the eater) */
  animForearm?: boolean;
}

/**
 * Where everyone sits or stands and how (metres; each figure faces +x in its own
 * frame, its left side toward -z). Adult proportions: head ~0.22 m of a 1.65 m body,
 * shoulders 0.38 m wide, thigh and shin ~0.42 m each.
 */
export function campPoses(): CampPerson[] {
  return [
    {
      // sitting on a log left of the fire, leaning in, both hands on the spit
      id: 'spit',
      at: [-0.98, 0.25],
      rotY: 0.12,
      seed: 1,
      hair: 0.08,
      cape: true,
      wrap: 0.16,
      prop: 'spit',
      joints: {
        pelvis: [0, 0.52, 0],
        chest: [0.1, 0.86, 0],
        neck: [0.16, 1.0, 0],
        head: [0.21, 1.12, 0],
        sh: [
          [0.11, 0.95, -0.18],
          [0.11, 0.95, 0.18],
        ],
        el: [
          [0.3, 0.8, -0.17],
          [0.32, 0.82, 0.17],
        ],
        wr: [
          [0.5, 0.85, -0.06],
          [0.52, 0.87, 0.06],
        ],
        hand: [
          [1, 0.1, 0.2],
          [1, 0.1, -0.2],
        ],
        hip: [
          [0.03, 0.5, -0.09],
          [0.03, 0.5, 0.09],
        ],
        kn: [
          [0.45, 0.52, -0.11],
          [0.45, 0.52, 0.11],
        ],
        an: [
          [0.47, 0.08, -0.12],
          [0.43, 0.08, 0.13],
        ],
        toe: [
          [0.63, 0.03, -0.13],
          [0.59, 0.03, 0.14],
        ],
      },
    },
    {
      // sitting cross-legged right of the fire, facing it; left hand on the knee, berries in the right
      id: 'eater',
      at: [0.92, 0.32],
      rotY: Math.PI - 0.12,
      seed: 2,
      hair: 0.1,
      wrap: 0.155,
      animForearm: true,
      joints: {
        pelvis: [0, 0.17, 0],
        chest: [0.04, 0.5, 0],
        neck: [0.06, 0.64, 0],
        head: [0.09, 0.76, 0],
        sh: [
          [0.04, 0.58, -0.18],
          [0.04, 0.58, 0.18],
        ],
        el: [
          [0.12, 0.38, -0.23],
          [0.14, 0.38, 0.21],
        ],
        wr: [
          [0.27, 0.24, -0.2],
          [0.36, 0.3, 0.12],
        ],
        hand: [
          [1, -0.4, 0],
          [1, 0, 0],
        ],
        hip: [
          [0.02, 0.15, -0.09],
          [0.02, 0.15, 0.09],
        ],
        kn: [
          [0.3, 0.14, -0.3],
          [0.3, 0.14, 0.3],
        ],
        an: [
          [0.34, 0.07, 0.08],
          [0.34, 0.07, -0.08],
        ],
        toe: [
          [0.42, 0.05, 0.17],
          [0.42, 0.05, -0.17],
        ],
      },
    },
    {
      // standing behind the fire in profile, weight on the back leg, a spear upright in the near hand
      id: 'hunter',
      at: [-0.45, -1.85],
      rotY: 0.1,
      seed: 3,
      hair: 0.16,
      cape: true,
      wrap: 0.16,
      prop: 'spear',
      joints: {
        pelvis: [0, 0.95, 0],
        chest: [0.02, 1.3, 0],
        neck: [0.04, 1.46, 0],
        head: [0.07, 1.58, 0],
        sh: [
          [0.02, 1.41, -0.19],
          [0.02, 1.41, 0.19],
        ],
        el: [
          [-0.02, 1.13, -0.22],
          [0.12, 1.16, 0.22],
        ],
        wr: [
          [0.0, 0.88, -0.21],
          [0.27, 1.22, 0.2],
        ],
        hand: [
          [0.1, -1, 0],
          [0, 1, 0],
        ],
        hip: [
          [0, 0.92, -0.09],
          [0, 0.92, 0.09],
        ],
        kn: [
          [-0.05, 0.5, -0.1],
          [0.07, 0.5, 0.1],
        ],
        an: [
          [-0.1, 0.08, -0.11],
          [0.05, 0.07, 0.11],
        ],
        toe: [
          [0.06, 0.03, -0.12],
          [0.21, 0.03, 0.12],
        ],
      },
    },
    {
      // a child beside the hunter, facing the fire's way, one arm reaching out
      id: 'child',
      at: [0.42, -1.7],
      rotY: Math.PI + 0.25,
      seed: 4,
      scale: 0.62,
      headR: 0.13,
      hair: 0.05,
      wrap: 0.155,
      joints: {
        pelvis: [0, 0.95, 0],
        chest: [0.02, 1.28, 0],
        neck: [0.04, 1.44, 0],
        head: [0.07, 1.58, 0],
        sh: [
          [0.02, 1.39, -0.19],
          [0.02, 1.39, 0.19],
        ],
        el: [
          [0.0, 1.12, -0.22],
          [0.2, 1.3, 0.2],
        ],
        wr: [
          [0.03, 0.88, -0.21],
          [0.44, 1.36, 0.16],
        ],
        hand: [
          [0.1, -1, 0],
          [1, 0.2, 0],
        ],
        hip: [
          [0, 0.92, -0.09],
          [0, 0.92, 0.09],
        ],
        kn: [
          [0.02, 0.5, -0.1],
          [0.04, 0.5, 0.1],
        ],
        an: [
          [0.0, 0.07, -0.11],
          [0.02, 0.07, 0.11],
        ],
        toe: [
          [0.16, 0.03, -0.12],
          [0.18, 0.03, 0.12],
        ],
      },
    },
  ];
}

/** pure black with a thin warm rim where the surface turns away from the camera on the fire's side */
function silhouetteMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uFire: { value: new THREE.Vector3(0, 0.55, 0) }, uRim: { value: 1 }, uRimCol: { value: new THREE.Color(1.0, 0.52, 0.2) }, uSkyCol: { value: new THREE.Color(0.9, 0.42, 0.3) } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFire; uniform float uRim; uniform vec3 uRimCol; uniform vec3 uSkyCol;
      varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        if (dot(N, V) < 0.0) N = -N;
        vec3 L = normalize(uFire - vW);
        float edge = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
        float toFire = smoothstep(-0.05, 0.5, dot(N, L));
        float near = 1.0 / (1.0 + 0.35 * dot(uFire - vW, uFire - vW));
        vec3 c = vec3(0.004, 0.003, 0.003);
        c += uRimCol * edge * toFire * uRim * near * 2.2;
        // the faintest sky rim on top edges (the dusk behind)
        c += uSkyCol * edge * max(N.y, 0.0) * 0.08;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
