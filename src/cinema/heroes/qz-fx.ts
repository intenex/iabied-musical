import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { RIG, RIG_GLSL } from './qz-rig.ts';

/**
 * STUDIO NINE's special surfaces (internal to heroes/qz-studio.ts; builder A):
 *   Deck     the polished black stage floor: a real mirror (three's Reflector at half resolution, so it
 *            reflects EVERYTHING on the set, other builders' props included), softened by the lacquer,
 *            broken by the seams of 4×8 ft sheets, with the rig's light pools on it
 *   Tinsel   the shimmering gold tinsel curtain: hundreds of twisting mylar strands on a traveller track
 *            that part from the centre (the bottoms lag and swing)
 *   Scrim    the frosted, backlit scrim with three 1960s backing singers in silhouette behind it (2D SDF
 *            figures: bouffant flips, A-line dresses, arms posed per singer: sway, snap, punch)
 */

// ---------------------------------------------------------------- the deck (mirror floor)
const DECK_SHADER = {
  name: 'QzDeck',
  uniforms: {
    color: { value: new THREE.Color(0x0b0c10) },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: new THREE.Matrix4() },
    uTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
    uRefl: { value: 1 },
    uBlur: { value: 1 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color; uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uRefl, uBlur;
    varying vec4 vUv; varying vec3 vW;
    ${NOISE}
    ${RIG_GLSL}
    void main(){
      vec2 q = vW.xz;
      // 4x8 ft sheets of black lacquered hardboard, laid with staggered joints
      vec2 sh = q / vec2(2.44, 1.22);
      float row = floor(sh.y);
      sh.x += 0.5 * mod(row, 2.0);
      vec2 fr = fract(sh);
      float dx = min(fr.x, 1.0 - fr.x) * 2.44, dz = min(fr.y, 1.0 - fr.y) * 1.22;
      float aa = fwidth(q.x) * 1.5 + 0.0015;
      float seam = 1.0 - smoothstep(0.0025, 0.0025 + aa, min(dx, dz));
      vec2 id = floor(sh);
      float sheet = hash12(id);
      // polish varies sheet to sheet; scuffs and swirl marks (fine streaks) dull it locally
      float scuff = smoothstep(0.62, 0.9, fbm3(vec3(q * vec2(0.9, 3.2) + sheet * 9.0, 2.0)));
      float swirl = vnoise(vec3(q * 24.0, sheet * 3.0));
      float polish = (0.78 + 0.22 * sheet) * (1.0 - 0.45 * scuff) * (1.0 - seam);
      vec3 V = normalize(cameraPosition - vW);
      vec3 N = vec3(0.0, 1.0, 0.0);
      vec3 dif, spec;
      qShade(vW, N, V, 60.0, dif, spec);
      vec3 base = color * (0.85 + 0.3 * swirl * scuff);
      vec3 col = base * dif * 0.32 + spec * 0.05 * (0.4 + scuff);
      // the reflection: blurred a little (lacquer, not a mirror), more where scuffed
      vec4 pu = vUv;
      float br = (1.2 + 3.0 * scuff + 0.6 * (1.0 - sheet)) * uBlur;
      vec3 r = vec3(0.0); float ws = 0.0;
      for(int i = -2; i <= 2; i++) for(int j = -2; j <= 2; j++){
        vec2 o = vec2(float(i), float(j)) * uTexel * pu.w * br;
        float w = exp(-float(i*i + j*j) * 0.4);
        r += texture2DProj(tDiffuse, vec4(pu.xy + o, pu.z, pu.w)).rgb * w;
        ws += w;
      }
      r /= ws;
      float nv = clamp(V.y, 0.0, 1.0);
      float F = 0.22 + 0.78 * pow(max(1.0 - nv, 0.0), 4.0);
      col += r * F * polish * uRefl;
      col = qFog(col, vW);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Deck {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly reflector?: Reflector;
  constructor(w: number, d: number, size: { w: number; h: number }, reflect = true) {
    const g = new THREE.PlaneGeometry(w, d);
    if (reflect) {
      const tw = Math.round(size.w * 0.5);
      const th = Math.round(size.h * 0.5);
      const shader = { ...DECK_SHADER, uniforms: { ...THREE.UniformsUtils.clone(DECK_SHADER.uniforms), ...RIG } };
      // pass the deck colour: three's Reflector otherwise overwrites the shader's `color` uniform with
      // its own default grey (0x7F7F7F), about 60x too bright (found by No. 09's builder D)
      const r = new Reflector(g, { textureWidth: tw, textureHeight: th, clipBias: 0.002, shader: shader as never, multisample: 0, color: DECK_SHADER.uniforms.color.value.getHex() });
      this.reflector = r;
      this.mat = r.material as THREE.ShaderMaterial;
      this.mat.uniforms.uTexel.value.set(1 / tw, 1 / th);
      this.mesh = r;
    } else {
      const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
      blank.needsUpdate = true;
      this.mat = new THREE.ShaderMaterial({ ...DECK_SHADER, uniforms: { ...THREE.UniformsUtils.clone(DECK_SHADER.uniforms), ...RIG } });
      this.mat.uniforms.tDiffuse.value = blank;
      this.mat.uniforms.uRefl.value = 0;
      this.mesh = new THREE.Mesh(g, this.mat);
    }
    this.mesh.rotation.x = -Math.PI / 2;
  }
}

// ---------------------------------------------------------------- the tinsel curtain
const TINSEL_VERT = /* glsl */ `
  attribute vec4 aS; // x rest x (m), seed, width (m), layer z
  uniform float uOpen, uOpenV, uW, uH, uT;
  varying vec3 vW; varying vec3 vN; varying float vSeed; varying float vY; varying float vU;
  float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  void main(){
    float yn = position.y;            // 0 bottom .. 1 top
    float x0 = aS.x;
    float sgn = x0 < 0.0 ? -1.0 : 1.0;
    float u = abs(x0) / (uW * 0.5);   // 0 centre .. 1 edge
    // traveller: the leading (centre) strands move first and bunch at the sides
    float o = clamp(uOpen * 1.25 - (u * 0.25), 0.0, 1.0);
    o = o * o * (3.0 - 2.0 * o);
    float xOpen = sgn * (uW * 0.5 + 0.12 - (1.0 - u) * 0.45 + h1(aS.y) * 0.04);
    float x = mix(x0, xOpen, o);
    // the bottoms lag behind the track and swing
    float low = pow(max(1.0 - yn, 0.0), 1.6);
    x -= sgn * uOpenV * 0.35 * low;
    x += sin(uT * (0.9 + h1(aS.y * 3.0) * 0.8) + aS.y * 40.0 + yn * 2.5) * 0.012 * low;
    // twist: each ribbon turns about its length (a different twist per strand, drifting slowly)
    float th = (h1(aS.y * 7.0) - 0.5) * 2.4 + sin(yn * (5.0 + 6.0 * h1(aS.y)) + aS.y * 17.0 + uT * 0.6) * 0.9;
    vec3 side = vec3(cos(th), 0.0, -sin(th));
    vec3 nrm = vec3(sin(th), 0.0, cos(th));
    vec3 p = vec3(x, yn * uH, aS.w) + side * position.x * aS.z;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * nrm); vSeed = aS.y; vY = yn; vU = position.x;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const TINSEL_FRAG = /* glsl */ `
  uniform float uLit, uSpot, uLevel; uniform vec3 uTint, uSpotP;
  varying vec3 vW; varying vec3 vN; varying float vSeed; varying float vY; varying float vU;
  ${NOISE}
  ${RIG_GLSL}
  void main(){
    vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vW);
    vec3 dif, spec;
    qShade(vW, N, V, 700.0, dif, spec);
    // crinkled mylar: the glint breaks up along the strand
    float crinkle = vnoise(vec3(vSeed * 50.0, vY * 160.0, 0.0));
    float glint = pow(crinkle, 3.0) * 3.0 + 0.25;
    float nv = abs(dot(N, V));
    vec3 col = uTint * (dif * 0.08 + spec * glint * 1.6);
    // a warm sheen from the studio (env-like), stronger at grazing angles
    col += uTint * (0.004 + 0.02 * pow(max(1.0 - nv, 0.0), 2.0)) * uLit;
    // the follow spot's hot disc on the curtain
    float dsp = length(vW.xy - uSpotP.xy);
    col += uTint * uSpot * exp(-dsp * dsp * 1.4) * (0.06 + glint * 0.5 * pow(max(1.0 - nv, 0.0), 1.0));
    // edges of each ribbon darker (it's a curled strip)
    col *= 0.6 + 0.4 * (1.0 - abs(vU) * 2.0);
    col *= uLevel;
    col = qFog(col, vW);
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Tinsel {
  readonly mesh: THREE.InstancedMesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly W: number, readonly H: number, n = 520) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 28);
    g.translate(0, 0.5, 0);
    const aS = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    for (let i = 0; i < n; i++) {
      const layer = i % 2;
      const k = Math.floor(i / 2);
      const per = Math.ceil(n / 2);
      const x = -W / 2 + ((k + 0.5 + layer * 0.5) / per) * W;
      aS.setXYZW(i, x, i * 0.6180339 + layer * 0.37, 0.022 + 0.006 * Math.sin(i * 7.7), layer ? -0.035 : 0);
    }
    g.setAttribute('aS', aS);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...RIG,
        uOpen: { value: 0 },
        uOpenV: { value: 0 },
        uW: { value: W },
        uH: { value: H },
        uT: { value: 0 },
        uLit: { value: 1 },
        uSpot: { value: 0 },
        uLevel: { value: 1 },
        uSpotP: { value: new THREE.Vector3() },
        uTint: { value: new THREE.Color(1.0, 0.78, 0.42) },
      },
      vertexShader: TINSEL_VERT,
      fragmentShader: TINSEL_FRAG,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(g, this.mat, n);
    this.mesh.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, m4);
  }
}

// ---------------------------------------------------------------- the scrim and the backing singers
const SCRIM_FRAG = /* glsl */ `
  uniform vec2 uSize; uniform float uBack, uT, uSoft;
  uniform vec4 uPose[3];   // x sway (m), y right-arm lift (0 down .. 1 punch up), z left-arm lift, w snap (forearm bend)
  uniform vec4 uLook[3];   // x height scale, y hair (0 bouffant flip .. 1 tall beehive), z skirt flare, w hand on hip
  uniform vec3 uBackCol, uBackCol2;
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  ${NOISE}
  ${RIG_GLSL}
  float sdCap(vec2 p, vec2 a, vec2 b, float r){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
  float sdEll(vec2 p, vec2 r){ float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-4); }
  float sdTrap(vec2 p, float r1, float r2, float he){
    vec2 k1 = vec2(r2, he); vec2 k2 = vec2(r2 - r1, 2.0 * he);
    p.x = abs(p.x);
    vec2 ca = vec2(p.x - min(p.x, (p.y < 0.0) ? r1 : r2), abs(p.y) - he);
    vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / dot(k2, k2), 0.0, 1.0);
    float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
    return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
  }
  float smin2(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
  vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
  // one singer, feet at the origin, metres. lift: 0 arm hanging .. 1 straight up; snap bends the forearm
  // a tapered capsule (iq's uneven capsule, 2D) from a (radius ra) to b (radius rb)
  float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb){
    vec2 ba = b - a; float l = length(ba); vec2 dir = ba / l;
    vec2 q = vec2(dot(p - a, vec2(dir.y, -dir.x)), dot(p - a, dir));
    q.x = abs(q.x);
    float bb = (ra - rb) / l; float aa = sqrt(max(1.0 - bb * bb, 1e-4));
    float k = dot(q, vec2(-bb, aa));
    if(k < 0.0) return length(q) - ra;
    if(k > aa * l) return length(q - vec2(0.0, l)) - rb;
    return dot(q, vec2(aa, bb)) - ra;
  }
  // one singer seen face-on through the scrim, feet at the origin, metres. lift: 0 arm hanging .. 1 straight up
  float singer(vec2 p, vec4 pose, vec4 look){
    p /= look.x;
    p.x -= pose.x;
    p = rot(p, -pose.x * 0.35);
    float hive = look.y;
    float flip = 1.0 - hive;
    float d = sdEll(p - vec2(0.0, 1.585), vec2(0.082, 0.102));                        // head
    d = smin2(d, sdEll(p - vec2(0.0, 1.69 + 0.07 * hive), vec2(0.125 - 0.02 * hive, 0.11 + 0.1 * hive)), 0.04);   // bouffant / beehive
    d = smin2(d, sdEll(p - vec2(-0.112, 1.535), vec2(0.055, 0.032) * (0.3 + 0.7 * flip)), 0.02);   // the flipped ends
    d = smin2(d, sdEll(p - vec2(0.112, 1.535), vec2(0.055, 0.032) * (0.3 + 0.7 * flip)), 0.02);
    d = min(d, length(p - vec2(-0.085, 1.49)) - 0.013);                                // drop earrings
    d = min(d, length(p - vec2(0.085, 1.49)) - 0.013);
    d = smin2(d, sdTaper(p, vec2(0.0, 1.49), vec2(0.0, 1.39), 0.026, 0.034), 0.02);   // neck
    // the dress: shoulders, bust, a nipped waist, the hips, the skirt (sheath .. A-line) with a curved hem
    float body = sdTrap(p - vec2(0.0, 1.2), 0.1, 0.158, 0.2);
    body = smin2(body, sdEll(p - vec2(0.0, 1.29), vec2(0.15, 0.085)), 0.05);
    body = smin2(body, sdEll(p - vec2(0.0, 1.0), vec2(0.135, 0.075)), 0.06);
    float hemW = 0.17 + 0.13 * look.z;
    float skirt = sdTrap(p - vec2(0.0, 0.8), hemW, 0.12, 0.23);
    skirt = max(skirt, 0.565 + 0.04 * (p.x * p.x) / (hemW * hemW) - p.y);            // a softly curved hem
    body = smin2(body, skirt, 0.05);
    d = smin2(d, body, 0.025);
    // legs: shaped calves into slim ankles, pumps with a little heel
    for(int s = 0; s < 2; s++){
      float sg = s == 0 ? 1.0 : -1.0;
      d = min(d, sdTaper(p, vec2(0.058 * sg, 0.6), vec2(0.06 * sg, 0.33), 0.047, 0.042));
      d = min(d, sdTaper(p, vec2(0.06 * sg, 0.33), vec2(0.062 * sg, 0.07), 0.043, 0.024));
      d = min(d, sdEll(p - vec2(0.075 * sg, 0.035), vec2(0.048, 0.026)));
      d = min(d, sdCap(p, vec2(0.04 * sg, 0.04), vec2(0.045 * sg, 0.0), 0.009));
    }
    // arms: shoulder -> elbow -> wrist, tapered, with a hand
    for(int s = 0; s < 2; s++){
      float sg = s == 0 ? 1.0 : -1.0;
      float lift = s == 0 ? pose.y : pose.z;
      vec2 sh = vec2(0.15 * sg, 1.38);
      float hip = s == 1 ? look.w * (1.0 - lift) : 0.0;     // the left hand planted on the hip
      float a1 = mix(mix(0.14, 0.75, hip), 2.75, lift);    // up from hanging, outward
      vec2 dir1 = vec2(sin(a1) * sg, -cos(a1));
      vec2 el = sh + dir1 * 0.27;
      float a2 = a1 + mix(pose.w * 1.9, 0.12, lift);       // forearm: bent by the snap, straight when punching
      a2 = mix(a2, -1.05, hip);                             // ... or folded in to the waist (hand on hip)
      vec2 dir2 = vec2(sin(a2) * sg, -cos(a2));
      vec2 wr = el + dir2 * 0.24;
      d = smin2(d, sdTaper(p, sh, el, 0.046, 0.034), 0.025);
      d = smin2(d, sdTaper(p, el, wr, 0.034, 0.025), 0.012);
      d = smin2(d, sdEll(rot(p - wr - dir2 * 0.045, -atan(dir2.x, -dir2.y)), vec2(0.032, 0.05)), 0.01);   // the hand
    }
    return d;
  }
  // the singer's microphone on its stand, in front of her
  float micStand(vec2 p){
    float d = sdCap(p, vec2(0.0, 0.0), vec2(0.0, 1.38), 0.011);
    d = min(d, sdEll(p - vec2(0.0, 1.44), vec2(0.03, 0.048)));
    d = min(d, sdTrap(p - vec2(0.0, 0.015), 0.13, 0.03, 0.015));
    return d;
  }
  void main(){
    vec2 p = (vUv - vec2(0.5, 0.0)) * uSize;   // scrim-local metres, x centred, y from the bottom
    float sh = 0.0;
    for(int i = 0; i < 3; i++){
      float x = (float(i) - 1.0) * 1.05;
      float d = singer(p - vec2(x, -0.08), uPose[i], uLook[i]);
      d = min(d, micStand(p - vec2(x + 0.02, -0.08)) + 0.004);   // nearer the scrim: a touch sharper
      sh = max(sh, 1.0 - smoothstep(-uSoft, uSoft, d));
    }
    // the backlight: a warm glow, hottest behind the middle, the frost's fibres
    vec2 c = (vUv - vec2(0.5, 0.55)) * vec2(1.0, 1.25);
    float glow = exp(-dot(c, c) * 2.6);
    float frost = 0.9 + 0.1 * fbm3(vec3(vUv * vec2(40.0, 30.0), 1.0));
    vec3 back = mix(uBackCol2, uBackCol, glow) * (0.35 + 0.65 * glow) * frost * uBack;
    vec3 col = back * (1.0 - sh * 0.9);
    // the scrim's own front light (the stage spots on a pale fabric)
    vec3 V = normalize(cameraPosition - vW);
    vec3 dif, spec; qShade(vW, normalize(vN), V, 8.0, dif, spec);
    col += vec3(0.75, 0.72, 0.66) * dif * 0.12;
    col = qFog(col, vW);
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Scrim {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly w: number, readonly h: number) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...RIG,
        uSize: { value: new THREE.Vector2(w, h) },
        uBack: { value: 1 },
        uT: { value: 0 },
        uSoft: { value: 0.022 },
        uPose: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
        uLook: { value: [new THREE.Vector4(0.97, 0.0, 1.0, 1.0), new THREE.Vector4(1.03, 1.0, 0.5, 0.0), new THREE.Vector4(0.95, 0.35, 0.85, 1.0)] },
        uBackCol: { value: new THREE.Color(1.0, 0.62, 0.32).multiplyScalar(2.2) },
        uBackCol2: { value: new THREE.Color(0.9, 0.3, 0.14).multiplyScalar(0.7) },
      },
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; varying vec3 vN;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: SCRIM_FRAG,
    });
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2, 0);
    this.mesh = new THREE.Mesh(g, this.mat);
  }
  /** pose the three singers: sway (m), right/left arm lift 0..1, snap 0..1 */
  pose(i: number, sway: number, right: number, left: number, snap: number) {
    (this.mat.uniforms.uPose.value as THREE.Vector4[])[i].set(sway, right, left, snap);
  }
}
