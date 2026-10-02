import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { CN } from '../palette.ts';

/**
 * THE TOWN AT DUSK (bridge shot D, builder E): "And they're hoping if it's
 * smart enough, it's bound to love them too." A small town at blue hour from
 * the air: rows of houses with warm lit windows, streets with warm lamps,
 * dark trees; at its edge the DATACENTER, a long windowless hall with rooftop
 * chillers under cold security light, Cherenkov blue leaking from its roof
 * vents (the mind inside). From the houses, small warm lights rise like
 * wishes and drift across to it, gathering round its glow.
 *
 * Units: metres; the town's centre at the origin, ground y = 0; the
 * datacenter at TOWN.dc (its long axis along x).
 *
 *   const town = new Town(cin.lensUniforms); group.add(town.group)
 *   town.update({ t, wishes: { t0, t1, gather } , glow, dusk })
 *   TOWN.dc, TOWN.dcSize       the hall's centre (ground) and size
 *   town.wishHalo              where the wishes gather (above the hall)
 */

export const TOWN = {
  dc: new THREE.Vector3(34, 0, -40),
  dcSize: new THREE.Vector3(46, 9, 22),
  /** houses on a grid: pitch, half-extent */
  pitch: 11,
  half: 6,
};

/** wishes from "near" houses: south of z and west of x (the side the shot looks from) */
const NEAR_WISH = { z: -4, x: 18 };
const hashJS = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

const SKY_FRAG = /* glsl */ `
  varying vec3 vD; uniform float uDusk;
  ${NOISE}
  void main(){
    vec3 d = normalize(vD);
    float y = d.y;
    // blue hour: deep blue overhead, a lighter band, a last warm glow low in the west (-x)
    vec3 top = vec3(0.01, 0.022, 0.06);
    vec3 mid = vec3(0.035, 0.065, 0.15);
    vec3 low = vec3(0.42, 0.24, 0.12);
    float west = smoothstep(0.2, -0.9, d.x);
    vec3 col = mix(mid, top, smoothstep(0.02, 0.5, y));
    col = mix(col, mix(vec3(0.09, 0.12, 0.22), low, west), exp(-max(y, 0.0) * 9.0) * (0.55 + 0.45 * west));
    // a few early stars
    vec3 q = d * 260.0; vec3 id = floor(q);
    float h = hash13(id);
    float s = step(0.993, h) * smoothstep(0.12, 0.0, length(fract(q) - 0.5)) * smoothstep(0.08, 0.4, y);
    col += vec3(0.8, 0.85, 1.0) * s * 0.5;
    // a thin crescent moon low in the west
    vec3 md = normalize(vec3(-0.85, 0.16, -0.5));
    float mr = acos(clamp(dot(d, md), -1.0, 1.0));
    vec3 lit = normalize(vec3(-1.0, -0.3, 0.2));
    vec3 off = normalize(d - md * dot(d, md));
    float disc = 1.0 - smoothstep(0.0085, 0.0095, mr);
    float crescent = disc * smoothstep(0.2, 0.6, dot(off, lit) + 0.15 * (mr / 0.009));
    col += vec3(1.0, 0.95, 0.85) * crescent * 2.5 + vec3(0.6, 0.65, 0.8) * exp(-mr * 60.0) * 0.05;
    gl_FragColor = vec4(col * uDusk, 1.0);
  }`;

const GROUND_FRAG = /* glsl */ `
  varying vec3 vW;
  uniform float uDusk; uniform vec3 uDcGlowPos; uniform float uDcGlow;
  ${NOISE}
  void main(){
    vec2 p = vW.xz;
    // roads on the house grid (between the blocks), lighter asphalt with a warm wash from the lamps
    float P = ${TOWN.pitch.toFixed(1)};
    vec2 g = abs(fract(p / (P * 2.0) + 0.5) - 0.5) * P * 2.0;
    float road = 1.0 - smoothstep(1.6, 1.9, min(g.x, g.y));
    float n = fbm3(vec3(p * 0.08, 0.0));
    vec3 grass = vec3(0.012, 0.018, 0.016) * (0.7 + 0.6 * n);
    vec3 asphalt = vec3(0.02, 0.022, 0.026);
    vec3 col = mix(grass, asphalt, road);
    // lamp pools along the roads: warm
    vec2 lp = fract(p / P + 0.5) - 0.5;
    float pool = road * exp(-dot(lp, lp) * 22.0);
    col += vec3(1.0, 0.62, 0.3) * pool * 0.06;
    // the datacenter's cold yard light and its blue spill
    float dd = length(p - uDcGlowPos.xz);
    col += vec3(0.7, 0.8, 0.95) * 0.03 * exp(-dd * 0.05);
    col += vec3(0.24, 0.48, 1.0) * uDcGlow * 0.05 * exp(-dd * 0.07);
    float far = length(vW - cameraPosition);
    col = mix(col, vec3(0.03, 0.05, 0.1), 1.0 - exp(-far * 0.0045));
    gl_FragColor = vec4(col * uDusk, 1.0);
  }`;

/** houses: walls with a grid of windows (some lit warm), dark pitched roofs */
const HOUSE_VERT = /* glsl */ `
  attribute vec4 aHouse; // x, z, yaw, seed
  attribute vec3 aSize;  // w, h, d
  varying vec3 vL; varying vec3 vN; varying vec3 vW; varying float vSeed; varying vec3 vSize;
  uniform float uRoof;
  void main(){
    // chimneys (uRoof 2) on about 60% of the houses
    if(uRoof > 1.5 && fract(aHouse.w * 7.31) < 0.4){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 p = position * aSize;
    float c = cos(aHouse.z), s = sin(aHouse.z);
    vec3 w = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) + vec3(aHouse.x, 0.0, aHouse.y);
    vec3 n = vec3(c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z);
    vL = position; vN = n; vW = w; vSeed = aHouse.w; vSize = aSize;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }`;
const HOUSE_FRAG = /* glsl */ `
  varying vec3 vL; varying vec3 vN; varying vec3 vW; varying float vSeed; varying vec3 vSize;
  uniform float uDusk, uTime, uRoof;
  uniform vec3 uWarm;
  ${NOISE}
  void main(){
    vec3 n = normalize(vN);
    vec3 sky = vec3(0.05, 0.08, 0.16);
    float up = max(n.y, 0.0);
    // walls: painted boards or brick in varied tones; roofs: tile courses
    float hv = fract(vSeed * 13.7);
    vec3 wallC = hv < 0.33 ? vec3(0.07, 0.065, 0.06) : hv < 0.66 ? vec3(0.05, 0.035, 0.03) : vec3(0.06, 0.065, 0.07);
    float boards = 0.85 + 0.15 * step(0.5, fract(vW.y * 4.0));
    vec3 col;
    if(uRoof > 1.5){
      col = vec3(0.05, 0.03, 0.025) * (0.5 + 0.5 * step(0.5, fract(vW.y * 6.0))) * (0.5 + 0.5 * up);
    } else if(uRoof > 0.5){
      float course = 0.75 + 0.25 * smoothstep(0.0, 0.25, fract(vW.y * 3.3 + 0.1 * vnoise(vW * 3.0)));
      col = vec3(0.028, 0.026, 0.03) * course * (0.4 + 0.6 * up) + sky * 0.12 * pow(up, 2.0);
    } else {
      col = wallC * boards * (0.45 + 0.55 * up);
    }
    if(uRoof < 0.5 && abs(n.y) < 0.5){
      // windows: a grid on each wall in metres; lit ones glow warm (lamp-lit rooms)
      vec2 wp = vec2(abs(n.x) > 0.5 ? vL.z * vSize.z : vL.x * vSize.x, vL.y * vSize.y);
      vec2 cell = vec2(2.2, 2.6);
      vec2 id = floor((wp + vec2(0.0, -0.6)) / cell);
      vec2 f = fract((wp + vec2(0.0, -0.6)) / cell) - 0.5;
      float win = step(abs(f.x), 0.17) * step(abs(f.y), 0.19) * step(0.3, wp.y);
      // glazing bars (a cross) and a pale sill under each window
      float bars = 1.0 - (1.0 - step(0.012, abs(f.x))) - (1.0 - step(0.012, abs(f.y + 0.02)));
      float sill = step(abs(f.x), 0.2) * step(abs(f.y + 0.22), 0.02) * step(0.3, wp.y);
      float lit = step(0.42, hash13(vec3(id, vSeed * 97.0 + n.x * 3.0 + n.z * 7.0)));
      float flick = 0.9 + 0.1 * sin(uTime * 1.3 + vSeed * 40.0);
      // a lamp-lit room: warmer low, a curtain edge on some
      float curtain = step(0.6, hash13(vec3(id, vSeed * 5.0))) * smoothstep(0.08, 0.17, abs(f.x));
      vec3 room = uWarm * mix(0.6, 1.2, hash13(vec3(id, vSeed * 11.0))) * (0.75 + 0.5 * smoothstep(0.19, -0.19, f.y)) * (1.0 - 0.45 * curtain);
      col = mix(col, room * 2.4 * flick * clamp(bars, 0.15, 1.0), win * lit);
      col += uWarm * 0.012 * win * (1.0 - lit);
      col += vec3(0.08, 0.075, 0.07) * sill * 0.6;
      // the front door (local +z) with a warm porch lamp above it, its glow on the wall
      if(n.z > 0.5 || (abs(n.x) < 0.5 && dot(n, vec3(0.0, 0.0, 1.0)) > 0.0)){
        float dx = vL.x * vSize.x;
        float door = step(abs(dx), 0.5) * step(vL.y * vSize.y, 2.1);
        col = mix(col, vec3(0.02, 0.014, 0.01), door);
        vec2 lp = vec2(dx, vL.y * vSize.y - 2.45);
        float lamp = exp(-dot(lp, lp) * 60.0);
        float wash = exp(-dot(lp * vec2(0.6, 0.9), lp * vec2(0.6, 0.9)) * 1.2);
        col += uWarm * (lamp * 6.0 + wash * 0.25) * step(0.3, fract(vSeed * 3.7));
      }
    }
    float far = length(vW - cameraPosition);
    col = mix(col, vec3(0.03, 0.05, 0.1) * 0.6, 1.0 - exp(-far * 0.0045));
    gl_FragColor = vec4(col * uDusk, 1.0);
  }`;

const DC_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vN;
  uniform float uDusk, uGlow, uTime; uniform vec3 uC, uSize;
  ${NOISE}
  void main(){
    vec3 n = normalize(vN);
    vec3 l = (vW - uC) / uSize;
    vec3 col = vec3(0.05, 0.055, 0.06) * (0.3 + 0.7 * max(n.y, 0.0));
    // corrugated cladding
    float rib = 0.5 + 0.5 * sin((abs(n.x) > 0.5 ? vW.z : vW.x) * 9.0);
    if(abs(n.y) < 0.5) col *= 0.75 + 0.25 * rib;
    // cold security lights along the top of the walls
    if(abs(n.y) < 0.5){
      float along = abs(n.x) > 0.5 ? vW.z : vW.x;
      float lamp = exp(-pow((fract(along / 9.0) - 0.5) * 9.0, 2.0) * 0.8) * exp(-pow((l.y - 0.86) * 9.0, 2.0) * 1.0);
      col += vec3(0.75, 0.85, 1.0) * lamp * 0.3;
      // wash below each lamp
      col += vec3(0.6, 0.7, 0.85) * 0.08 * exp(-pow((fract(along / 9.0) - 0.5) * 4.0, 2.0)) * smoothstep(0.9, 0.2, l.y);
      // a band of louvres glowing blue from inside
      float louv = step(abs(l.y - 0.62), 0.05) * (0.5 + 0.5 * sin(along * 30.0));
      // a long band of high windows, blue from inside
      float band = step(abs(l.y - 0.6), 0.09) * step(0.18, fract(along / 3.0)) ;
      col = mix(col, vec3(0.24, 0.48, 1.0) * (0.8 + 0.2 * louv) * uGlow, band);
    } else {
      // roof: vents in rows, blue light leaking out of them
      vec2 rp = vW.xz;
      vec2 cid = floor(rp / vec2(5.0, 4.0));
      vec2 f = fract(rp / vec2(5.0, 4.0)) - 0.5;
      float vent = step(abs(f.x), 0.28) * step(abs(f.y), 0.16);
      float h = hash13(vec3(cid, 3.0));
      float slat = 0.5 + 0.5 * sin(rp.x * 14.0);
      col = mix(col, vec3(0.01, 0.012, 0.016) + vec3(0.24, 0.48, 1.0) * (0.25 + 0.08 * sin(uTime * 3.0 + h * 20.0)) * slat * uGlow, vent * step(0.2, h));
    }
    float far = length(vW - cameraPosition);
    col = mix(col, vec3(0.03, 0.05, 0.1) * 0.6, 1.0 - exp(-far * 0.0045));
    gl_FragColor = vec4(col * uDusk, 1.0);
  }`;

const SIMPLE_VERT = /* glsl */ `varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

/** warm point lights: lens-aware sprites (wishes, street lamps) */
const PT_VERT = /* glsl */ `
  attribute float aI; attribute float aSize;
  uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH;
  varying float vA; varying float vSoft; varying float vK;
  void main(){
    vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
    gl_Position = uBaseProj * mv;
    float z = max(0.1, -mv.z);
    float core = aSize * uPxH / 1080.0 * (0.9 + 14.0 / z);
    float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
    float size = max(core * 4.0, coc);
    gl_PointSize = clamp(size, 1.0, 160.0);
    vA = aI * clamp((core * core * 16.0) / (size * size), 0.03, 1.0);
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    vK = core / max(size, 1.0);
    if(aI < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const PT_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform vec3 uHot;
  varying float vA; varying float vSoft; varying float vK;
  void main(){
    vec2 c = (gl_PointCoord - 0.5) * 2.0; float r = length(c); if(r > 1.0) discard;
    float k = max(vK, 0.03);
    float core = exp(-pow(r / k, 2.0));
    float focused = core * 2.6 + exp(-r / (k * 2.6)) * 0.4;
    float fall = mix(focused, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
    gl_FragColor = vec4(mix(uCol, uHot, clamp(core, 0.0, 1.0)) * vA * fall, 1.0);
  }`;

export interface WishParams {
  /** launch window (s): wishes leave their windows between t0 and t1 */
  t0: number;
  t1: number;
  /** when they start curving toward the hall (s) */
  turn: number;
  /** when they've gathered into a heart over it (s) */
  gather: number;
  /** the heart: centre (world), width (m), the direction it faces (toward the viewer) */
  heart: { c: THREE.Vector3; w: number; facing: THREE.Vector3 };
}

/** a point on a heart outline, u in 0..1 (x right, y up; about 2 wide, 1.9 tall) */
function heartPt(u: number) {
  const a = u * Math.PI * 2;
  const x = 16 * Math.pow(Math.sin(a), 3);
  const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
  return new THREE.Vector2(x / 16, y / 16 + 0.15);
}

export class Town {
  readonly group = new THREE.Group();
  readonly wishHalo: THREE.Vector3;
  private readonly sky: THREE.Mesh;
  private readonly houses: THREE.Mesh[] = [];
  private readonly dcMat: THREE.ShaderMaterial;
  private readonly groundMat: THREE.ShaderMaterial;
  private readonly houseMats: THREE.ShaderMaterial[] = [];
  private readonly wishes: THREE.Points;
  private readonly wishPos: THREE.BufferAttribute;
  private readonly wishI: THREE.BufferAttribute;
  private readonly wishSrc: THREE.Vector3[] = [];
  private readonly wishSeed: number[] = [];
  private houseXZ: number[] = [];
  private houseH: number[] = [];
  readonly lamps: THREE.Points;
  private readonly glowSprite: THREE.Mesh;
  private readonly trees: THREE.InstancedMesh;
  constructor(lens: Record<string, THREE.IUniform>, nWish = 120) {
    // sky dome
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(380, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uDusk: { value: 1 } },
        vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: SKY_FRAG,
      }),
    );
    this.sky.renderOrder = -3;
    this.group.add(this.sky);
    // ground
    this.groundMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: GROUND_FRAG,
      uniforms: { uDusk: { value: 1 }, uDcGlowPos: { value: TOWN.dc.clone() }, uDcGlow: { value: 1 } },
    });
    this.group.add(new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), this.groundMat));
    // houses: instanced bodies + roofs on a jittered grid, avoiding the hall
    const H: number[] = [];
    const S: number[] = [];
    const R = TOWN.half;
    const P = TOWN.pitch;
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++) {
        for (let k = 0; k < 2; k++) {
          const sd = hashJS(i * 31.7 + j * 7.3 + k * 3.1);
          if (sd < 0.12) continue;
          const x = i * P * 2 + (k ? P * 0.5 : -P * 0.5) + (hashJS(sd * 9.1) - 0.5) * 2;
          const z = j * P * 2 + (hashJS(sd * 5.3) - 0.5) * 3;
          if (Math.abs(x - TOWN.dc.x) < TOWN.dcSize.x / 2 + 6 && Math.abs(z - TOWN.dc.z) < TOWN.dcSize.z / 2 + 6) continue;
          const w = 6 + hashJS(sd * 2.1) * 3;
          const h = 3 + Math.floor(hashJS(sd * 4.7) * 2) * 2.6;
          const d = 7 + hashJS(sd * 6.9) * 3;
          H.push(x, z, Math.floor(hashJS(sd * 8.8) * 2) * (Math.PI / 2) + (hashJS(sd * 1.3) - 0.5) * 0.1, sd);
          S.push(w, h, d);
        }
      }
    const n = H.length / 4;
    for (let k = 0; k < n; k++) {
      this.houseXZ.push(H[k * 4], H[k * 4 + 1]);
      this.houseH.push(S[k * 3 + 1]);
    }
    const mkInst = (geo: THREE.BufferGeometry, roof: number) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = geo.index;
      g.setAttribute('position', geo.getAttribute('position'));
      g.setAttribute('normal', geo.getAttribute('normal'));
      g.setAttribute('aHouse', new THREE.InstancedBufferAttribute(new Float32Array(H), 4));
      g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(S), 3));
      g.instanceCount = n;
      const m = new THREE.ShaderMaterial({
        vertexShader: HOUSE_VERT,
        fragmentShader: HOUSE_FRAG,
        uniforms: { uDusk: { value: 1 }, uTime: { value: 0 }, uRoof: { value: roof }, uWarm: { value: new THREE.Color(CN.ember) } },
      });
      this.houseMats.push(m);
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      this.houses.push(mesh);
      this.group.add(mesh);
    };
    const body = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    // a gable roof: a triangular prism on top of the unit body, ridge along z
    const roof = new THREE.BufferGeometry();
    const rv = [
      // two slopes
      -0.6, 0.97, -0.57, 0, 1.45, -0.57, 0, 1.45, 0.57, -0.6, 0.97, 0.57,
      0.6, 0.97, -0.57, 0.6, 0.97, 0.57, 0, 1.45, 0.57, 0, 1.45, -0.57,
      // gable ends
      -0.5, 1, 0.5, 0, 1.45, 0.5, 0.5, 1, 0.5,
      0.5, 1, -0.5, 0, 1.45, -0.5, -0.5, 1, -0.5,
    ];
    roof.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3));
    roof.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6, 8, 10, 9, 11, 13, 12]);
    roof.computeVertexNormals();
    mkInst(body, 0);
    mkInst(roof, 1);
    // chimneys: a stack through the roof (hidden on ~40% of houses in the shader)
    mkInst(new THREE.BoxGeometry(0.09, 0.55, 0.1).translate(0.24, 1.32, 0.18), 2);
    // the datacenter hall
    this.dcMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: DC_FRAG,
      uniforms: { uDusk: { value: 1 }, uGlow: { value: 1 }, uTime: { value: 0 }, uC: { value: TOWN.dc.clone().setY(TOWN.dcSize.y / 2) }, uSize: { value: TOWN.dcSize.clone().multiplyScalar(0.5) } },
    });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(TOWN.dcSize.x, TOWN.dcSize.y, TOWN.dcSize.z), this.dcMat);
    hall.position.copy(TOWN.dc).setY(TOWN.dcSize.y / 2);
    this.group.add(hall);
    // rooftop chillers: small boxes in two rows
    const chill = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 1.6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.022, 0.025) }), 16);
    for (let i = 0; i < 16; i++) {
      const m4 = new THREE.Matrix4().setPosition(TOWN.dc.x - 18 + (i % 8) * 5.2, TOWN.dcSize.y + 0.8, TOWN.dc.z + (i < 8 ? -5.5 : 5.5));
      chill.setMatrixAt(i, m4);
    }
    this.group.add(chill);
    this.wishHalo = TOWN.dc.clone().setY(TOWN.dcSize.y + 7);
    // a soft blue haze over the roof (light from the vents in the evening air), camera-facing
    this.glowSprite = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 34),
      new THREE.ShaderMaterial({
        uniforms: { uI: { value: 1 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uI; void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p * vec2(1.0, 1.6)); float edge = (1.0 - smoothstep(0.6, 1.0, abs(p.x))) * (1.0 - smoothstep(0.6, 1.0, abs(p.y))); gl_FragColor = vec4(vec3(0.24, 0.48, 1.0) * exp(-r * r * 2.4) * 0.3 * uI * edge, 1.0); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.glowSprite.position.copy(TOWN.dc).setY(TOWN.dcSize.y + 2);
    this.glowSprite.frustumCulled = false;
    this.group.add(this.glowSprite);
    // trees: dark rounded crowns along the streets and in the gardens
    const nT = 420;
    this.trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 4), new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; ${NOISE}
        void main(){
          vec3 ip = instanceMatrix[3].xyz;
          // a lumpy, leafy crown: push the sphere out by noise (per tree)
          float n = vnoise(position * 2.6 + ip * 0.37) * 0.55 + vnoise(position * 6.0 + ip) * 0.25;
          vec3 p = position * (0.75 + n);
          vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `varying vec3 vW; varying vec3 vN; uniform float uDusk; ${NOISE}
        void main(){ vec3 n = normalize(vN); float b = 0.6 + 0.4 * vnoise(vW * 2.2); vec3 col = vec3(0.012, 0.02, 0.02) * b * (0.5 + 0.5 * max(n.y, 0.0)) + vec3(0.05, 0.08, 0.15) * 0.05 * max(n.y, 0.0);
        float far = length(vW - cameraPosition); col = mix(col, vec3(0.03, 0.05, 0.1) * 0.6, 1.0 - exp(-far * 0.0045)); gl_FragColor = vec4(col * uDusk, 1.0); }`,
      uniforms: { uDusk: { value: 1 } },
    }), nT);
    {
      const m4 = new THREE.Matrix4();
      let k = 0;
      for (let i = 0; k < nT && i < nT * 4; i++) {
        const x = (hashJS(i * 1.7 + 0.2) - 0.5) * R * P * 4.4;
        const z = (hashJS(i * 2.9 + 0.8) - 0.5) * R * P * 4.4;
        if (Math.abs(x - TOWN.dc.x) < TOWN.dcSize.x / 2 + 5 && Math.abs(z - TOWN.dc.z) < TOWN.dcSize.z / 2 + 5) continue;
        // keep off the houses: only near the roads (block edges)
        const gx = Math.abs((((x / (P * 2) + 0.5) % 1) + 1) % 1 - 0.5) * P * 2;
        const gz = Math.abs((((z / (P * 2) + 0.5) % 1) + 1) % 1 - 0.5) * P * 2;
        if (Math.min(gx, gz) > 4.2) continue;
        const sc = 1.6 + hashJS(i * 5.5) * 2.2;
        m4.compose(new THREE.Vector3(x, sc * 1.3, z), new THREE.Quaternion(), new THREE.Vector3(sc, sc * 1.25, sc));
        this.trees.setMatrixAt(k++, m4);
      }
      this.trees.count = k;
    }
    this.group.add(this.trees);
    // street lamps (warm points on the road grid)
    const lp: number[] = [];
    const li: number[] = [];
    const ls: number[] = [];
    for (let i = -R * 2; i <= R * 2; i++)
      for (let j = -R; j <= R; j++) {
        const x = i * P;
        const z = (j + 0.5) * P * 2;
        if (Math.abs(x - TOWN.dc.x) < TOWN.dcSize.x / 2 + 4 && Math.abs(z - TOWN.dc.z) < TOWN.dcSize.z / 2 + 4) continue;
        lp.push(x, 5, z);
        li.push(0.5 + 0.4 * hashJS(i * 3.3 + j));
        ls.push(1.1);
      }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lg.setAttribute('aI', new THREE.Float32BufferAttribute(li, 1));
    lg.setAttribute('aSize', new THREE.Float32BufferAttribute(ls, 1));
    const ptMat = (col: THREE.ColorRepresentation, hot: THREE.ColorRepresentation) =>
      new THREE.ShaderMaterial({
        vertexShader: PT_VERT,
        fragmentShader: PT_FRAG,
        uniforms: { ...lens, uCol: { value: new THREE.Color(col) }, uHot: { value: new THREE.Color(hot) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    this.lamps = new THREE.Points(lg, ptMat(new THREE.Color(1.0, 0.55, 0.22).multiplyScalar(1.4), '#FFE2B8'));
    {
      const nl = lp.length / 3;
      const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 5, 5).translate(0, 2.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.013, 0.016) }), nl);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < nl; i++) poles.setMatrixAt(i, m4.makeTranslation(lp[i * 3], 0, lp[i * 3 + 2] + 0.3));
      this.group.add(poles);
    }
    this.lamps.frustumCulled = false;
    this.group.add(this.lamps);
    // the wishes: each leaves from just over a house's roof; half of them from the houses nearest the
    // viewer (the near side of town, NEAR_WISH), so they're seen rising close by
    const near: number[] = [];
    for (let k = 0; k < n; k++) if (H[k * 4 + 1] > NEAR_WISH.z && H[k * 4] < NEAR_WISH.x) near.push(k);
    for (let i = 0; i < nWish; i++) {
      const k = i % 2 === 0 && near.length ? near[Math.floor(hashJS(i * 6.77 + 2.9) * near.length)] : Math.floor(hashJS(i * 4.13 + 0.7) * n);
      this.wishSrc.push(new THREE.Vector3(H[k * 4] + (hashJS(i * 2.2) - 0.5) * 3, S[k * 3 + 1] * 1.45 + 0.4, H[k * 4 + 1] + (hashJS(i * 5.9) - 0.5) * 3));
      this.wishSeed.push(hashJS(i * 9.31 + 1.3));
    }
    const wg = new THREE.BufferGeometry();
    this.wishPos = new THREE.BufferAttribute(new Float32Array(nWish * 3), 3);
    this.wishI = new THREE.BufferAttribute(new Float32Array(nWish), 1);
    this.wishPos.setUsage(THREE.DynamicDrawUsage);
    this.wishI.setUsage(THREE.DynamicDrawUsage);
    wg.setAttribute('position', this.wishPos);
    wg.setAttribute('aI', this.wishI);
    wg.setAttribute('aSize', new THREE.Float32BufferAttribute(new Array(nWish).fill(0).map((_, i) => 3.6 + hashJS(i * 7.7) * 2.2), 1));
    this.wishes = new THREE.Points(wg, ptMat(new THREE.Color(CN.ember).multiplyScalar(3.4), CN.emberHot));
    this.wishes.frustumCulled = false;
    this.group.add(this.wishes);
  }

  /**
   * Re-pick where half the wishes come from: houses in front of a camera (within `cone` radians of its
   * view, between `near` and `far` metres), so the shot sees them rise close by. Call once, in setup.
   */
  pickWishSources(cam: THREE.Vector3, tgt: THREE.Vector3, cone = 0.42, near = 14, far = 60) {
    const f = tgt.clone().sub(cam).normalize();
    const pool: number[] = [];
    const n = this.houseXZ.length / 2;
    for (let k = 0; k < n; k++) {
      const p = new THREE.Vector3(this.houseXZ[k * 2], this.houseH[k] * 1.45, this.houseXZ[k * 2 + 1]);
      const d = p.clone().sub(cam);
      const L = d.length();
      if (L < near || L > far) continue;
      if (d.normalize().dot(f) < Math.cos(cone)) continue;
      pool.push(k);
    }
    if (!pool.length) return;
    for (let i = 0; i < this.wishSrc.length; i += 2) {
      const k = pool[Math.floor(hashJS(i * 6.77 + 2.9) * pool.length)];
      this.wishSrc[i].set(this.houseXZ[k * 2] + (hashJS(i * 2.2) - 0.5) * 3, this.houseH[k] * 1.45 + 0.4, this.houseXZ[k * 2 + 1] + (hashJS(i * 5.9) - 0.5) * 3);
    }
  }

  /** where wish i is at time t (pure): rises from its window, arcs over to the hall, settles into the heart */
  wishAt(i: number, t: number, W: WishParams, out = new THREE.Vector3()) {
    const sd = this.wishSeed[i];
    const src = this.wishSrc[i];
    const launch = W.t0 + (W.t1 - W.t0) * sd;
    if (t < launch) return null;
    const a = t - launch;
    // rise with a lantern's wobble
    const rise = new THREE.Vector3(src.x + Math.sin(a * 1.3 + sd * 20) * 0.6, src.y + a * (1.8 + sd * 1.2), src.z + Math.cos(a * 1.1 + sd * 13) * 0.6);
    // its place in the heart (evenly round the outline, a little depth), breathing gently
    const f = W.heart.facing.clone().normalize();
    const xr = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    const hp = heartPt((i * 0.618034) % 1);
    const breathe = 1 + 0.03 * Math.sin(t * 2.2);
    const home = W.heart.c
      .clone()
      .addScaledVector(xr, hp.x * W.heart.w * 0.5 * breathe)
      .add(new THREE.Vector3(0, hp.y * W.heart.w * 0.5 * breathe, 0))
      .addScaledVector(f, (sd - 0.5) * 1.5)
      .add(new THREE.Vector3(Math.sin(t * 1.7 + sd * 30) * 0.25, Math.sin(t * 1.3 + sd * 17) * 0.25, 0));
    const turnAt = Math.max(W.turn, launch + 0.5);
    const k = clamp01((t - turnAt) / (W.gather - turnAt + 0.35 * sd + 0.15));
    const e = k * k * (3 - 2 * k);
    const mid = rise.clone().lerp(home, 0.5).add(new THREE.Vector3(0, 6 + sd * 5, 0));
    const p1 = rise.clone().lerp(mid, e);
    const p2 = mid.clone().lerp(home, e);
    out.copy(p1.lerp(p2, e));
    return out;
  }

  update(P: { t: number; wishes: WishParams; glow?: number; haze?: number; dusk?: number; cam?: THREE.Vector3 }) {
    const dusk = P.dusk ?? 1;
    if (P.cam) this.sky.position.copy(P.cam);
    (this.glowSprite.material as THREE.ShaderMaterial).uniforms.uI.value = (P.glow ?? 1) * (P.haze ?? 1);
    (this.sky.material as THREE.ShaderMaterial).uniforms.uDusk.value = dusk;
    this.groundMat.uniforms.uDusk.value = dusk;
    this.groundMat.uniforms.uDcGlow.value = P.glow ?? 1;
    ((this.trees.material as THREE.ShaderMaterial).uniforms.uDusk.value = dusk);
    for (const m of this.houseMats) {
      m.uniforms.uDusk.value = dusk;
      m.uniforms.uTime.value = P.t;
    }
    this.dcMat.uniforms.uDusk.value = dusk;
    this.dcMat.uniforms.uGlow.value = P.glow ?? 1;
    this.dcMat.uniforms.uTime.value = P.t;
    const v = new THREE.Vector3();
    for (let i = 0; i < this.wishSrc.length; i++) {
      const p = this.wishAt(i, P.t, P.wishes, v);
      if (!p) {
        this.wishI.setX(i, 0);
        continue;
      }
      this.wishPos.setXYZ(i, p.x, p.y, p.z);
      const launch = P.wishes.t0 + (P.wishes.t1 - P.wishes.t0) * this.wishSeed[i];
      this.wishI.setX(i, clamp01((P.t - launch) / 0.35) * (0.75 + 0.25 * Math.sin(P.t * 4 + i)));
    }
    this.wishPos.needsUpdate = true;
    this.wishI.needsUpdate = true;
  }
}
