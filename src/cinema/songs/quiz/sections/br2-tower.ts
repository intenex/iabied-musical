import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { STUDIO } from '../../../heroes/qz-studio.ts';
import { QZ } from '../palette.ts';
import { stdMat } from './bonus-kit.ts';

/**
 * THE ENDLESS SHAFT (builder D; br2 "Nature's just the floor!"): dressing for
 * builder A's fly tower so the crane up it feels endless. It adds, inside A's
 * tower footprint (STUDIO.slots.tower) and all the way up to its top:
 *   - CHASE RAILS: vertical strings of marquee bulbs on the side and back walls,
 *     with packets of light racing UP them (the shader runs the chase);
 *   - LANTERN ROWS: battens with rows of small warm lanterns, evenly spaced
 *     from the grid to the top, so the shaft recedes to a vanishing point;
 *   - SHAFT HAZE: a raymarched warm glow in the air of the shaft that builds
 *     with height (the higher you look, the more light hangs in the haze).
 *
 *   const sh = new EndlessShaft(cin)
 *   sh.group
 *   sh.update(t, { level, chase, haze })     level 0..1 (all of it), chase speed (m/s up), haze 0..1
 */

export const SHAFT = {
  /** the first row and the spacing (m) of the extra battens and lanterns */
  y0: 9.6,
  dy: 1.5,
  /** lanterns per batten row */
  perRow: 7,
  /** bulb spacing on the chase rails (m) and the packets' length / gap (m) */
  bulbDy: 0.42,
  packet: 2.2,
  gap: 7.5,
  /** the chase's speed (m/s, up) */
  speed: 14,
  /** the haze glow's brightness at the bottom and at the top of the shaft */
  hazeLow: 0.03,
  hazeHigh: 0.3,
  /** the haze thins away over the last metres below the top, so the shaft dissolves into the dark (no lid) */
  hazeFade: 120,
  /** the dressing climbs on past the top of A's walls (y 150) to here, so the vanishing point never shows an end */
  top: 360,
  /** the haze builds up to A's shaft height, then thins away: the far end dissolves into the dark (m) */
  hazePeak: 150,
  hazeGone: 320,
  /** the haze box sits this far inside the shaft's side and back walls (m). Round 3: its back faces lay exactly on the
   *  walls, so they z-fought (the depth buffer at 100-300 m up the shaft resolves 1-10 cm) and the haze over the far
   *  walls switched on and off pixel by pixel with every millimetre the camera rose: THE CEILING's frame luma swung up
   *  to 14 levels a frame. 0.3 clears that, and the ceiling sign (0.1 off the back wall) sits behind the haze */
  hazeInset: 0.3,
  /** no battens across the sign's line of sight (y range, m). Round 3: from 69.0, not 70.2: the row at 69.6 hung 4.3 m
   *  from THE CEILING's lens, and as the lens rose past 68.7 (150.25) its lanterns rode out of the bottom of the frame and
   *  took their bloom with them, so the whole view dimmed 8 luma levels in one frame */
  clear: [69.0, 77.8] as [number, number],
};

const BULB_VERT = /* glsl */ `
  attribute float aY; attribute float aPh;
  uniform float uTime, uSpeed, uPacket, uGap, uLevel;
  varying float vI;
  void main(){
    // a packet of light racing up the rail: bright where (y - speed*t) falls in the packet
    float period = uPacket + uGap;
    float ph = mod(aY - uTime * uSpeed + aPh * period, period);
    float pk = smoothstep(0.0, 0.25, ph) * (1.0 - smoothstep(uPacket - 0.6, uPacket, ph));
    // the far bulbs dim into the dark (no visible end to the shaft)
    vI = uLevel * (0.12 + 1.6 * pk) * (1.0 - 0.92 * smoothstep(170.0, 340.0, aY));
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const BULB_FRAG = /* glsl */ `
  uniform vec3 uCol; varying float vI;
  void main(){ gl_FragColor = vec4(uCol * vI, 1.0); }`;

const HAZE_VERT = /* glsl */ `
  varying vec3 vW;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HAZE_FRAG = /* glsl */ `
  uniform vec3 uMin, uMax, uCol; uniform float uLow, uHigh, uTime, uAmt, uFade, uPeak, uGone;
  varying vec3 vW;
  float h3(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x+p.y)*p.z); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){
    vec3 ro = cameraPosition; vec3 rd = normalize(vW - ro);
    // the ray's span inside the box (slab test); the camera may be inside it
    vec3 inv = 1.0 / rd;
    vec3 t0 = (uMin - ro) * inv, t1 = (uMax - ro) * inv;
    vec3 tn = min(t0, t1), tf = max(t0, t1);
    float a = max(max(max(tn.x, tn.y), tn.z), 0.0);
    float b = min(min(tf.x, tf.y), tf.z);
    if(b <= a) discard;
    // (review round 2: 32 steps over up to 360 m with a dither that changed every sub-frame boiled in dark blotches
    // frame to frame in THE CEILING view; now 96 steps over the lit part only and a dither fixed per pixel: calm)
    float L = min(b - a, 240.0);
    float stepL = L / 96.0;
    float jit = h3(vec3(gl_FragCoord.xy, 7.0));
    float acc = 0.0;
    for(int i = 0; i < 96; i++){
      vec3 p = ro + rd * (a + (float(i) + jit) * stepL);
      float hgt = clamp((p.y - uMin.y) / (uPeak - uMin.y), 0.0, 1.0);
      float dens = mix(uLow, uHigh, pow(hgt, 0.8)) * (1.0 - smoothstep(uPeak, uGone, p.y));
      float sw = 0.75 + 0.5 * n3(p * vec3(0.12, 0.04, 0.12) + vec3(0.0, -uTime * 0.15, 0.0));
      acc += dens * sw;
    }
    acc *= stepL * 0.02;
    gl_FragColor = vec4(uCol * acc * uAmt, 1.0);
  }`;

export class EndlessShaft {
  readonly group = new THREE.Group();
  private bulbMat: THREE.ShaderMaterial;
  private lensMat: THREE.MeshStandardMaterial;
  private hazeMat: THREE.ShaderMaterial;
  constructor(cin: Cinema) {
    const T = STUDIO.slots.tower;
    // ---- the chase rails: on each side wall three rails, on the back wall four
    const rails: [number, number][] = [
      [-T.x + 0.12, T.z0 + 1.6],
      [-T.x + 0.12, (T.z0 + T.z1) / 2],
      [-T.x + 0.12, T.z1 - 1.4],
      [T.x - 0.12, T.z0 + 1.6],
      [T.x - 0.12, (T.z0 + T.z1) / 2],
      [T.x - 0.12, T.z1 - 1.4],
      // (the back wall's rails stay outside the ceiling sign's width, ±5.5 m)
      [-8.9, T.z0 + 0.12],
      [-6.6, T.z0 + 0.12],
      [6.6, T.z0 + 0.12],
      [8.9, T.z0 + 0.12],
    ];
    const nPer = Math.floor((SHAFT.top - 2 - T.y0) / SHAFT.bulbDy);
    const N = rails.length * nPer;
    const bulbG = new THREE.SphereGeometry(0.075, 10, 8);
    const aY = new Float32Array(N);
    const aPh = new Float32Array(N);
    this.bulbMat = new THREE.ShaderMaterial({
      vertexShader: BULB_VERT,
      fragmentShader: BULB_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: SHAFT.speed },
        uPacket: { value: SHAFT.packet },
        uGap: { value: SHAFT.gap },
        uLevel: { value: 1 },
        uCol: { value: new THREE.Color(QZ.bulb).multiplyScalar(4.5) },
      },
    });
    const bulbs = new THREE.InstancedMesh(bulbG, this.bulbMat, N);
    const m4 = new THREE.Matrix4();
    let k = 0;
    rails.forEach(([x, z], r) => {
      for (let i = 0; i < nPer; i++) {
        const y = T.y0 + 0.6 + i * SHAFT.bulbDy;
        m4.makeTranslation(x, y, z);
        bulbs.setMatrixAt(k, m4);
        aY[k] = y;
        aPh[k] = (r * 0.37) % 1;
        k++;
      }
    });
    bulbG.setAttribute('aY', new THREE.InstancedBufferAttribute(aY, 1));
    bulbG.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
    bulbs.frustumCulled = false;
    this.group.add(bulbs);
    // the rails themselves: thin brass channels the bulbs sit in
    const railMat = stdMat(cin, { color: '#3A2A14', metalness: 0.8, roughness: 0.45, env: 0.2 });
    for (const [x, z] of rails) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.1, SHAFT.top - T.y0, 0.1), railMat);
      ch.position.set(x + (x < -T.x + 1 ? -0.06 : x > T.x - 1 ? 0.06 : 0), T.y0 + (SHAFT.top - T.y0) / 2, z + (z < T.z0 + 1 ? -0.06 : 0));
      this.group.add(ch);
    }
    // ---- lantern rows on battens, evenly spaced to the top
    const rows: number[] = [];
    for (let y = SHAFT.y0; y < SHAFT.top - 3; y += SHAFT.dy) if (y < SHAFT.clear[0] || y > SHAFT.clear[1]) rows.push(y);
    const pipeMat = stdMat(cin, { color: '#2C2C30', metalness: 0.9, roughness: 0.35, env: 0.25 });
    const pipeG = new THREE.CylinderGeometry(0.025, 0.025, 2 * T.x - 0.8, 6);
    pipeG.rotateZ(Math.PI / 2);
    const pipes = new THREE.InstancedMesh(pipeG, pipeMat, rows.length);
    const nL = rows.length * SHAFT.perRow;
    const bodyG = new THREE.CylinderGeometry(0.12, 0.14, 0.32, 10);
    const bodies = new THREE.InstancedMesh(bodyG, stdMat(cin, { color: '#151515', roughness: 0.6, env: 0.1 }), nL);
    const lensG = new THREE.CircleGeometry(0.1, 14);
    lensG.rotateX(Math.PI / 2);
    this.lensMat = new THREE.MeshStandardMaterial({ color: 0x050403, emissive: new THREE.Color(QZ.bulb), emissiveIntensity: 0, roughness: 0.3 });
    const lenses = new THREE.InstancedMesh(lensG, this.lensMat, nL);
    k = 0;
    rows.forEach((y, i) => {
      const z = T.z0 + 1.5 + (((i * 0.618) % 1) * 0.8 + 0.1) * (T.z1 - T.z0 - 3.0);
      pipes.setMatrixAt(i, m4.makeTranslation(0, y, z));
      for (let j = 0; j < SHAFT.perRow; j++) {
        const x = -T.x + 1.4 + ((j + ((i % 3) * 0.33)) / SHAFT.perRow) * (2 * T.x - 2.8);
        bodies.setMatrixAt(k, m4.makeTranslation(x, y - 0.18, z));
        lenses.setMatrixAt(k, m4.makeTranslation(x, y - 0.345, z));
        k++;
      }
    });
    for (const m of [pipes, bodies, lenses]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    // ---- the haze in the shaft
    // (above A's walls the shaft carries on: dark walls of our own, so the rails have something to sit on)
    const wallM = stdMat(cin, { color: '#121011', roughness: 0.95, env: 0.04 });
    const HW = SHAFT.top - T.top;
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, HW, T.z1 - T.z0), wallM);
      w.position.set(sx * (T.x + 0.2), T.top + HW / 2, (T.z0 + T.z1) / 2);
      this.group.add(w);
    }
    const bw = new THREE.Mesh(new THREE.BoxGeometry(2 * T.x, HW, 0.4), wallM);
    bw.position.set(0, T.top + HW / 2, T.z0 - 0.2);
    this.group.add(bw);
    const IN = SHAFT.hazeInset;
    const box = new THREE.BoxGeometry(2 * (T.x - IN), SHAFT.top - T.y0, T.z1 - T.z0 - IN);
    this.hazeMat = new THREE.ShaderMaterial({
      vertexShader: HAZE_VERT,
      fragmentShader: HAZE_FRAG,
      uniforms: {
        uMin: { value: new THREE.Vector3(-T.x + IN, T.y0, T.z0 + IN) },
        uMax: { value: new THREE.Vector3(T.x - IN, SHAFT.top, T.z1) },
        uCol: { value: new THREE.Color('#FFC98A') },
        uLow: { value: SHAFT.hazeLow },
        uHigh: { value: SHAFT.hazeHigh },
        uTime: { value: 0 },
        uAmt: { value: 1 },
        uFade: { value: SHAFT.hazeFade },
        uPeak: { value: SHAFT.hazePeak },
        uGone: { value: SHAFT.hazeGone },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    const haze = new THREE.Mesh(box, this.hazeMat);
    haze.position.set(0, T.y0 + (SHAFT.top - T.y0) / 2, (T.z0 + IN + T.z1) / 2);
    haze.frustumCulled = false;
    haze.renderOrder = 5;
    this.group.add(haze);
  }
  update(t: number, o: { level: number; chase?: number; haze?: number }) {
    const u = this.bulbMat.uniforms;
    u.uTime.value = t;
    u.uLevel.value = o.level;
    u.uSpeed.value = o.chase ?? SHAFT.speed;
    this.lensMat.emissiveIntensity = 9 * o.level;
    this.hazeMat.uniforms.uTime.value = t;
    this.hazeMat.uniforms.uAmt.value = (o.haze ?? 1) * o.level;
    this.group.visible = o.level > 0.001;
  }
}
