import * as THREE from 'three';
import { Sculpt, meshSculpt, sphere, ellipsoid, cone, chain, vnoise3, type SDF, type V3 } from '../../../heroes/pieces-sculpt.ts';
import { hash } from '../../../kit/anim.ts';

/**
 * THE CAMPFIRE (verse 1, builder B): what the aliens' scope sees, "cavemen eat".
 * Hunter-gatherers a million years ago on the East African savanna at dusk,
 * shot the way the realism note asks: firelight silhouettes, faces unseen,
 * accurate human proportions (head ≈ 1/7.5 of the height, long legs), shaggy
 * hair, hide wraps with ragged edges. Around a real fire:
 *   - an adult sitting on a log, holding a spit of roasting meat over the fire;
 *   - an adult squatting, eating berries from a cupped hand (the hand goes to the
 *     mouth on "eat");
 *   - an adult standing with a spear, hair to the shoulders;
 *   - a child sitting close to the fire;
 * an acacia's flat crown on the burning horizon, the first stars, embers.
 *
 * Units: metres, ground at y = 0, the fire at the origin of `group`.
 *   const camp = new Campfire();  group.add(camp.group)   (place it far from the saucer set)
 *   camp.update(t, { eat: 0..1 (hand to mouth), fire: 0..1 })
 *   camp.fireLight  the flickering warm point light (in the group)
 *   CAMP_CAM        a good scope framing (local to the group)
 */

export const CAMP_CAM = { pos: new THREE.Vector3(0.45, 1.4, 7.2), tgt: new THREE.Vector3(-0.05, 0.6, 0) };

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
  const hr = (o.headR ?? 0.1) * k;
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
    const hm = ellipsoid(add3(H, [-hr * 0.12, hr * 0.15 - len * 0.3, 0]), [hr * 1.12, hr * 1.12 + len * 0.35, hr * 0.98]);
    S.add(shaggy(hm, 0.011 * k, o.seed), 0, 0.02 * k);
    S.sub(ellipsoid(add3(H, [hr * 1.0, -hr * 0.2, 0]), [hr * 0.55, hr * 0.9, hr * 0.75]), 0.02 * k);
  }
  // a fur cape over the shoulders and upper back
  if (o.cape) S.add(shaggy(ellipsoid(add3(C, [-0.03 * k, 0.05 * k, 0]), [0.13 * k, 0.13 * k, 0.215 * k]), 0.012 * k, o.seed + 3, 45), 0, 0.03 * k);
  // a hide wrap round the hips with a ragged hem
  if (o.wrap) {
    const r = o.wrap * k;
    const body = ellipsoid(add3(P, [0, -0.02 * k, 0]), [r * 0.78, 0.14 * k, r]);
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
  private eater: THREE.Group;
  private embers: THREE.Points;
  private emberMat: THREE.ShaderMaterial;
  private meat: THREE.Mesh;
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
          vec3 top = vec3(0.012, 0.02, 0.06);
          vec3 mid = vec3(0.12, 0.05, 0.14);
          vec3 low = mix(vec3(0.34, 0.11, 0.1), vec3(0.95, 0.36, 0.12), pow(s, 6.0));
          vec3 c = mix(low, mid, smoothstep(0.0, 0.12, y));
          c = mix(c, top, smoothstep(0.1, 0.55, y));
          c += vec3(1.1, 0.45, 0.16) * pow(s, 24.0) * exp(-max(y, 0.0)*22.0);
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
      GP.setY(i, r < 8 ? 0 : (r - 8) * 0.012 * Math.sin(x * 0.02 + z * 0.013) * 2 + (r > 60 ? (r - 60) * 0.03 * (0.5 + 0.5 * Math.sin(x * 0.01)) : 0));
    }
    groundG.computeVertexNormals();
    const ground = new THREE.Mesh(groundG, new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.95 }));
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
    const blades = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ color: 0x5a4320, roughness: 0.9, side: THREE.DoubleSide }), NB);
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
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3c3632, roughness: 0.9 });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09 + hash(i) * 0.04, 0), stoneMat);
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
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6 - i * 0.05, 1.0 - i * 0.08), f);
      pl.position.set((hash(i * 4.4) - 0.5) * 0.12, 0.45 - i * 0.03, (hash(i * 6.6) - 0.5) * 0.12);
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
    this.skyLight = new THREE.HemisphereLight(0x3a2a5a, 0x120a08, 0.35);
    g.add(this.skyLight);
    const rimSky = new THREE.DirectionalLight(0xff9a5a, 0.6);
    rimSky.position.set(-0.15 * 50, 3, -50);
    g.add(rimSky);
    // ---- the people: backlit by the fire and the sunset, faces unseen
    const skin = new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xffa060), sheenRoughness: 0.45 });
    const add = (geo: THREE.BufferGeometry, x: number, z: number, rotY: number) => {
      const m = new THREE.Mesh(geo, skin);
      m.position.set(x, 0, z);
      m.rotation.y = rotY;
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    // 1) near left: sitting on a log, three-quarters from behind, holding a spit over the fire
    const sitJ: Joints = {
      pelvis: [0, 0.52, 0],
      chest: [0.07, 0.86, 0],
      neck: [0.1, 1.02, 0],
      head: [0.15, 1.15, 0],
      sh: [
        [0.08, 0.98, -0.18],
        [0.08, 0.98, 0.18],
      ],
      el: [
        [0.26, 0.8, -0.2],
        [0.3, 0.85, 0.22],
      ],
      wr: [
        [0.44, 0.72, -0.1],
        [0.52, 0.86, 0.12],
      ],
      hand: [
        [0.8, -0.3, 0.3],
        [0.9, 0.1, -0.2],
      ],
      hip: pair([0.04, 0.5, 0.09]),
      kn: [
        [0.44, 0.5, -0.12],
        [0.44, 0.52, 0.12],
      ],
      an: [
        [0.48, 0.08, -0.15],
        [0.42, 0.08, 0.16],
      ],
      toe: [
        [0.64, 0.03, -0.17],
        [0.58, 0.03, 0.18],
      ],
    };
    add(human({ j: sitJ, seed: 1, hair: 0.14, cape: true, wrap: 0.19 }), -1.05, 0.95, Math.PI / 4 + 0.15);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 1.3, 10), new THREE.MeshStandardMaterial({ color: 0x24170e, roughness: 0.92 }));
    log.rotation.set(Math.PI / 2, Math.PI / 4 + 0.15, 0, 'YXZ');
    log.position.set(-1.1, 0.34, 1.0);
    log.castShadow = true;
    g.add(log);
    // the spit: a stick from the sitter's hand reaching over the fire, a roasting haunch on it
    const hand = new THREE.Vector3(-0.42, 0.88, 0.5);
    const over = new THREE.Vector3(0.12, 0.72, -0.05);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 6), new THREE.MeshStandardMaterial({ color: 0x3a2814, roughness: 0.85 }));
    stick.position.copy(hand).lerp(over, 0.55);
    stick.scale.y = hand.distanceTo(over) * 1.25;
    stick.lookAt(over);
    stick.rotateX(Math.PI / 2);
    g.add(stick);
    this.meat = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 20, 14),
      new THREE.MeshPhysicalMaterial({ color: 0x5a2410, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.3, emissive: new THREE.Color(0x401000), emissiveIntensity: 0.35 }),
    );
    this.meat.scale.set(1.5, 0.85, 1);
    this.meat.position.copy(over).add(new THREE.Vector3(0, -0.02, 0));
    g.add(this.meat);
    // 2) near right: squatting, back three-quarters, eating berries (the right forearm swings at the elbow)
    const sqJ: Joints = {
      pelvis: [0, 0.4, 0],
      chest: [0.16, 0.7, 0],
      neck: [0.22, 0.86, 0],
      head: [0.28, 0.98, 0],
      sh: [
        [0.18, 0.82, -0.18],
        [0.18, 0.82, 0.18],
      ],
      el: [
        [0.36, 0.62, -0.2],
        [0.34, 0.64, 0.2],
      ],
      wr: [
        [0.5, 0.56, -0.08],
        [0.34, 0.64, 0.2],
      ],
      hand: [
        [0.7, 0.2, 0.5],
        [1, 0, 0],
      ],
      hip: pair([0.04, 0.38, 0.09]),
      kn: [
        [0.34, 0.56, -0.15],
        [0.34, 0.56, 0.15],
      ],
      an: [
        [0.16, 0.08, -0.15],
        [0.16, 0.08, 0.15],
      ],
      toe: [
        [0.34, 0.03, -0.17],
        [0.34, 0.03, 0.17],
      ],
    };
    const sq = add(human({ j: sqJ, seed: 2, hair: 0.2, wrap: 0.18, noForearm: 1 }), 1.0, 1.1, 2.3);
    this.eater = new THREE.Group();
    this.eater.position.set(0.34, 0.64, 0.2);
    sq.add(this.eater);
    const fore = (() => {
      const S2 = new Sculpt();
      S2.add(cone([0, 0, 0], [0.2, 0.06, -0.08], 0.037, 0.026), 0, 0.01);
      S2.add(cone([0.2, 0.06, -0.08], [0.27, 0.1, -0.1], 0.03, 0.022), 0, 0.012);
      S2.bounds([-0.06, -0.06, -0.16], [0.33, 0.16, 0.06]);
      return meshSculpt(S2, 0.007, 1, { aoScale: 0.01 }).geometry;
    })();
    const foreM = new THREE.Mesh(fore, skin);
    foreM.castShadow = true;
    this.eater.add(foreM);
    const berryMat = new THREE.MeshPhysicalMaterial({ color: 0xa0101e, roughness: 0.25, clearcoat: 1 });
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), berryMat);
      b.position.set(0.26 + (hash(i) - 0.5) * 0.04, 0.12 + hash(i * 3) * 0.02, -0.1 + (hash(i * 5) - 0.5) * 0.04);
      this.eater.add(b);
    }
    // 3) a child near the fire, back to us, knees up, arms round them
    const chJ: Joints = {
      pelvis: [0, 0.16, 0],
      chest: [0.04, 0.48, 0],
      neck: [0.06, 0.62, 0],
      head: [0.1, 0.76, 0],
      sh: [
        [0.05, 0.56, -0.17],
        [0.05, 0.56, 0.17],
      ],
      el: [
        [0.22, 0.42, -0.2],
        [0.22, 0.42, 0.2],
      ],
      wr: [
        [0.36, 0.42, -0.06],
        [0.36, 0.42, 0.06],
      ],
      hand: [
        [0.3, 0, 1],
        [0.3, 0, -1],
      ],
      hip: pair([0.04, 0.14, 0.09]),
      kn: [
        [0.34, 0.44, -0.11],
        [0.34, 0.44, 0.11],
      ],
      an: [
        [0.42, 0.07, -0.11],
        [0.42, 0.07, 0.11],
      ],
      toe: [
        [0.58, 0.03, -0.12],
        [0.58, 0.03, 0.12],
      ],
    };
    add(human({ j: chJ, seed: 4, scale: 0.68, headR: 0.115, hair: 0.12, wrap: 0.17 }), 0.1, 1.55, Math.PI / 2);
    // 4) far side, standing in profile against the sunset with a spear
    const stJ: Joints = {
      pelvis: [0, 0.94, 0],
      chest: [0.02, 1.28, 0],
      neck: [0.04, 1.44, 0],
      head: [0.07, 1.56, 0],
      sh: [
        [0.02, 1.4, -0.19],
        [0.02, 1.4, 0.19],
      ],
      el: [
        [0.0, 1.12, -0.22],
        [0.12, 1.16, 0.24],
      ],
      wr: [
        [0.02, 0.86, -0.22],
        [0.22, 1.32, 0.24],
      ],
      hand: [
        [0.1, -1, 0],
        [0.2, 1, 0],
      ],
      hip: pair([0.0, 0.9, 0.09]),
      kn: [
        [0.04, 0.48, -0.11],
        [-0.04, 0.48, 0.1],
      ],
      an: [
        [0.0, 0.07, -0.12],
        [-0.1, 0.07, 0.11],
      ],
      toe: [
        [0.18, 0.03, -0.13],
        [0.08, 0.03, 0.12],
      ],
    };
    add(human({ j: stJ, seed: 3, hair: 0.3, cape: true, wrap: 0.19 }), 1.15, -3.2, 0.25);
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 2.15, 6), new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.85 }));
    spear.position.set(1.15 + 0.22 * Math.cos(0.25) + 0.24 * Math.sin(0.25), 1.12, -3.2 - 0.22 * Math.sin(0.25) + 0.24 * Math.cos(0.25));
    g.add(spear);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.15, 4), stoneMat);
    tip.position.copy(spear.position).add(new THREE.Vector3(0, 1.14, 0));
    g.add(tip);
    void HIDE;
    void HAIR;
  }
  /** every lit material gets this env at a low level (three r186: otherwise a milky room fill) */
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
    // the eater lifts the berries to the mouth
    const e = o.eat ?? 0;
    this.eater.rotation.set(0, 0, e * 1.35);
    this.eater.rotation.y = -e * 0.4;
    this.meat.rotation.x = t * 0.6;
  }
}
