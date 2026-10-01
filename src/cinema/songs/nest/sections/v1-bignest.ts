import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { stoneGeometry } from './v1-stones.ts';

/**
 * THE BOY'S DREAM (builder B, v1 "Surely all the wisest minds up there must
 * build them too"): a nest built round a whole star. The star sits in it like
 * an egg. The nest is a cup of tens of thousands of river stones laid along
 * woven strands (tilted circles that cross, the way twigs cross in a real
 * nest), several layers deep, with a rounded lip; the star lights the inner
 * wall hot and leaks out through the gaps; the outside is moonlit-cool.
 *
 *   const n = new StarNest({ seed: 1 });   // star radius 1 at the origin
 *   group.add(n.group);
 *   n.update(t, { glow, starAmt, fill, warm });
 *
 * Every stone's star-occlusion is baked per instance (inner layers bright,
 * outer layers shadowed by the ones inside), so it reads as a real heap.
 */

export interface StarNestOpts {
  seed?: number;
  /** stones (default 42k) */
  count?: number;
  /** inner wall radius, wall thickness (star radii) */
  inner?: number;
  thick?: number;
  /** the lip's polar angle from straight up (radians); the cup spans lip..bottom */
  lip?: number;
}

const STONE_VERT = /* glsl */ `
  attribute float aOcc; attribute float aTint;
  varying vec3 vN, vW, vC; varying float vOcc;
  void main(){
    mat4 m = modelMatrix * instanceMatrix;
    vec4 w = m * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(m) * normal);
    vC = color * aTint;
    vOcc = aOcc;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const STONE_FRAG = /* glsl */ `
  uniform vec3 uStarPos, uStarCol, uFillDir, uFillCol, uEmber; uniform float uStarPow, uGlow;
  varying vec3 vN, vW, vC; varying float vOcc;
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 Ld = uStarPos - vW; float d = length(Ld); vec3 L = Ld / d;
    float ndl = max(dot(N, L), 0.0);
    float fall = uStarPow / (1.0 + d * d * 0.35);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 48.0) * 0.6;
    vec3 star = uStarCol * fall * vOcc * (ndl * vC + spec);
    float fd = 0.35 + 0.65 * max(dot(N, normalize(uFillDir)), 0.0);
    vec3 fill = uFillCol * fd * vC;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    // embers: the stones nearest the star glow from inside (a correct nest's warmth)
    vec3 ember = uEmber * uGlow * pow(vOcc, 3.0) * (0.35 + 0.65 * ndl) / (1.0 + d * d * 0.6);
    vec3 col = star + fill + fill * rim * 1.5 + ember;
    gl_FragColor = vec4(col, 1.0);
  }`;

const STAR_FRAG = /* glsl */ `
  ${NOISE}
  uniform float uTime, uAmt; uniform vec3 uHot, uCool;
  varying vec3 vN, vW, vObj;
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    float mu = max(dot(N, V), 0.0);
    vec3 p = vObj * 9.0 + vec3(uTime * 0.05);
    // granulation: bright cells, dark lanes
    float g = fbm3(p) * 0.6 + fbm3(p * 3.1 + 7.0) * 0.4;
    float lanes = smoothstep(0.35, 0.6, g);
    float limb = pow(mu, 0.45);
    vec3 col = mix(uCool, uHot, limb) * (0.65 + 0.5 * lanes) * (0.35 + 0.65 * limb);
    gl_FragColor = vec4(col * uAmt, 1.0);
  }`;
const STAR_VERT = /* glsl */ `
  varying vec3 vN, vW, vObj;
  void main(){
    vObj = normalize(position);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const CORONA_FRAG = /* glsl */ `
  uniform vec3 uCol, uCenter; uniform float uR, uAmt;
  varying vec3 vN, vW, vObj;
  void main(){
    vec3 V = normalize(vW - cameraPosition);
    vec3 oc = uCenter - cameraPosition;
    float tca = dot(oc, V);
    float d = sqrt(max(dot(oc, oc) - tca * tca, 0.0)) / uR;
    if (d < 1.0) discard;
    float a = (exp(-(d - 1.0) * 5.0) * 0.55 + exp(-(d - 1.0) * 1.6) * 0.08) * (1.0 - smoothstep(1.8, 3.1, d));
    gl_FragColor = vec4(uCol * a * uAmt, 1.0);
  }`;

export class StarNest {
  readonly group = new THREE.Group();
  readonly stones: THREE.InstancedMesh;
  readonly star: THREE.Mesh;
  private stoneMat: THREE.ShaderMaterial;
  private starMat: THREE.ShaderMaterial;
  private coronaMat: THREE.ShaderMaterial;
  /** a few stone positions on the lip (for macro framing) */
  readonly lipPoints: THREE.Vector3[] = [];
  readonly opts: Required<StarNestOpts>;
  constructor(o: StarNestOpts = {}) {
    const O = (this.opts = { seed: o.seed ?? 1, count: o.count ?? 46000, inner: o.inner ?? 1.14, thick: o.thick ?? 0.46, lip: o.lip ?? 1.42 });
    const shapes = [0, 1, 2, 3, 4, 5].map((i) => stoneGeometry(O.seed * 13 + i * 5.7, 1));
    // one geometry with 6 shapes is not possible with InstancedMesh: use the first few for variety via scale/rotation
    const geo = shapes[0];
    this.stoneMat = new THREE.ShaderMaterial({
      uniforms: {
        uStarPos: { value: new THREE.Vector3() },
        uStarCol: { value: new THREE.Color(1.0, 0.72, 0.38) },
        uStarPow: { value: 9 },
        uFillDir: { value: new THREE.Vector3(-0.4, 0.8, 0.5) },
        uFillCol: { value: new THREE.Color(0.018, 0.024, 0.04) },
        uEmber: { value: new THREE.Color(1.0, 0.45, 0.12) },
        uGlow: { value: 1 },
      },
      vertexShader: STONE_VERT,
      fragmentShader: STONE_FRAG,
      vertexColors: true,
    });
    const N = O.count;
    const mesh = new THREE.InstancedMesh(geo, this.stoneMat, N);
    const occ = new Float32Array(N);
    const tint = new Float32Array(N);
    const h = (i: number, k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233 + O.seed * 17.3) * 43758.5453;
      return x - Math.floor(x);
    };
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    let i = 0;
    // strands: tilted circles on spheres between inner and inner+thick
    const ri = O.inner, T = O.thick;
    let strand = 0;
    while (i < N && strand < 4000) {
      const s = strand++;
      const depth = Math.pow(h(s, 1), 0.8);
      const r = ri + depth * T;
      // a circle on the sphere: axis tilted from vertical, at a latitude in the cup
      const tiltA = (h(s, 2) - 0.5) * 0.9;
      const tiltB = h(s, 3) * Math.PI * 2;
      const axis = new THREE.Vector3(Math.sin(tiltA) * Math.cos(tiltB), Math.cos(tiltA), Math.sin(tiltA) * Math.sin(tiltB)).normalize();
      const lat = O.lip + h(s, 4) * (Math.PI - O.lip - 0.25); // polar angle of the circle (from its axis)
      const cr = Math.sin(lat) * r;
      const cy = Math.cos(lat) * r;
      const e1 = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(0.3, 0.1, 0.9)).normalize();
      const e2 = new THREE.Vector3().crossVectors(axis, e1).normalize();
      const size = 0.05 + 0.05 * Math.pow(h(s, 5), 2.0);
      const step = size * (0.85 + 0.2 * h(s, 6));
      const nSteps = Math.floor((Math.PI * 2 * cr) / step);
      const ph0 = h(s, 7) * 6.283;
      for (let k = 0; k < nSteps && i < N; k++) {
        const ph = ph0 + (k / nSteps) * Math.PI * 2;
        const p = axis.clone().multiplyScalar(cy).addScaledVector(e1, Math.cos(ph) * cr).addScaledVector(e2, Math.sin(ph) * cr);
        // keep only the cup (below the lip, polar angle from +y)
        const pol = Math.acos(THREE.MathUtils.clamp(p.y / p.length(), -1, 1));
        if (pol < O.lip - 0.05) continue;
        // jitter
        const j = 0.25 * size;
        p.x += (h(i, 8) - 0.5) * j;
        p.y += (h(i, 9) - 0.5) * j;
        p.z += (h(i, 10) - 0.5) * j;
        // the lip bulges out and up a little
        const lipK = Math.exp(-Math.pow((pol - O.lip) / 0.12, 2));
        p.multiplyScalar(1 + 0.12 * lipK * depth);
        // orient: long axis along the strand, flat face toward the centre
        const tan = e1.clone().multiplyScalar(-Math.sin(ph)).addScaledVector(e2, Math.cos(ph)).normalize();
        const nrm = p.clone().normalize();
        const bin = new THREE.Vector3().crossVectors(nrm, tan).normalize();
        const tan2 = new THREE.Vector3().crossVectors(bin, nrm).normalize();
        const basis = new THREE.Matrix4().makeBasis(tan2, nrm, bin);
        q.setFromRotationMatrix(basis);
        const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(h(i, 11) - 0.5, h(i, 12) - 0.5, h(i, 13) - 0.5).normalize(), (h(i, 14) - 0.5) * 0.9);
        q.multiply(roll);
        const sc = size * (0.8 + 0.5 * h(i, 15));
        m4.compose(p, q, new THREE.Vector3(sc * (1.1 + 0.5 * h(i, 16)), sc * (0.9 + 0.3 * h(i, 17)), sc * (0.9 + 0.4 * h(i, 18))));
        mesh.setMatrixAt(i, m4);
        // the star sees the inner layer; deeper layers sit in its shadow (with gaps)
        const gap = h(i, 19) > 0.86 ? 0.5 : 0;
        occ[i] = Math.min(1, Math.exp(-depth * 4.5) + gap * Math.exp(-depth * 1.5));
        tint[i] = 0.75 + 0.5 * h(i, 20);
        if (lipK > 0.8 && depth < 0.3 && this.lipPoints.length < 64) this.lipPoints.push(p.clone());
        i++;
      }
    }
    void up;
    mesh.count = i;
    geo.setAttribute('aOcc', new THREE.InstancedBufferAttribute(occ, 1));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 1));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    this.stones = mesh;
    this.group.add(mesh);
    // the star
    this.starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAmt: { value: 1 }, uHot: { value: new THREE.Color(1.9, 1.35, 0.75) }, uCool: { value: new THREE.Color(1.3, 0.55, 0.16) } },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
    });
    this.star = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), this.starMat);
    this.group.add(this.star);
    this.coronaMat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(1.2, 0.62, 0.24) }, uCenter: { value: new THREE.Vector3() }, uR: { value: 1 }, uAmt: { value: 1 } },
      vertexShader: STAR_VERT,
      fragmentShader: CORONA_FRAG,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const corona = new THREE.Mesh(new THREE.SphereGeometry(3.2, 64, 32), this.coronaMat);
    this.group.add(corona);
  }
  /** count of stones actually laid */
  get count() {
    return this.stones.count;
  }
  update(t: number, o: { glow?: number; star?: number; fill?: THREE.Color; warm?: number } = {}) {
    this.group.updateMatrixWorld();
    const c = new THREE.Vector3().setFromMatrixPosition(this.group.matrixWorld);
    const s = this.group.scale.x;
    const u = this.stoneMat.uniforms;
    u.uStarPos.value.copy(c);
    u.uStarPow.value = 9 * (o.star ?? 1) * s * s;
    u.uGlow.value = o.glow ?? 1;
    if (o.fill) u.uFillCol.value.copy(o.fill);
    this.starMat.uniforms.uTime.value = t;
    this.starMat.uniforms.uAmt.value = o.star ?? 1;
    this.coronaMat.uniforms.uCenter.value.copy(c);
    this.coronaMat.uniforms.uR.value = s;
    this.coronaMat.uniforms.uAmt.value = o.star ?? 1;
  }
}
