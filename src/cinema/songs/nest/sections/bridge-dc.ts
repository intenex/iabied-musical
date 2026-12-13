import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * THE DATACENTER (bridge shots C and E2, builder E): "They're growing minds
 * from numbers there." A cold aisle between two rows of server racks, lit by
 * cold-white LED strips overhead:
 *   - racks: black 42U cabinets, perforated mesh doors with the servers seen
 *     through them (1U/2U/4U units, drive bays, green and white status LEDs
 *     blinking, a few blank panels), handles, frame rails;
 *   - a raised floor of 600 mm tiles (perforated in the cold aisle), polished:
 *     it reflects the racks (a mirrored copy under a translucent floor), the
 *     strip lights and the mind's glow;
 *   - a ceiling with LED fixtures and cable trays over each row;
 *   - depth haze: the aisle runs off into the dark.
 * Every surface also takes the grown mind's Cherenkov light (uGlow: a point at
 * the lattice's heart; the only blue in the room).
 *
 * Units: metres. Floor y = 0; the aisle runs along -z from z = 0 and is
 * AISLE.w wide (x in [-w/2, w/2]); the racks' fronts face the aisle.
 *
 *   const dc = new Datacenter(); group.add(dc.group)
 *   dc.update({ t, glow: Vector3, glowI, lights, haze })
 */

export const AISLE = {
  /** cold-aisle width (between the rack fronts) */
  w: 1.3,
  /** racks per row */
  n: 30,
  /** rack width (along the row), height, depth */
  rw: 0.6,
  rh: 2.0,
  rd: 1.07,
  /** ceiling height, cable trays' height */
  ceil: 3.2,
  tray: 2.55,
  /** the first rack's near edge (z) */
  z0: 0.6,
};
export const AISLE_LEN = AISLE.n * AISLE.rw;

/**
 * C2's room (sweep 10 round 9, bridge.ts C2_ROOM): the section can set the status lights' strength and least width and
 * the mind's glint on the rack doors (DcParams `leds`, `ledR`, `sheen`). Their lines are in the rack shader only with
 * the flag on: `?cnc2room=0` compiles the shader as it was.
 */
export const DC_LEDS = typeof location === 'undefined' || new URLSearchParams(location.search).get('cnc2room') !== '0';

const COMMON = /* glsl */ `
  uniform float uTime, uGlowI, uLights, uHaze, uRoom;${DC_LEDS ? ' uniform float uLed, uLedR2, uSheen;' : ''}
  uniform vec3 uGlow, uGlowCol;
  vec3 stripLight(vec3 p, vec3 n){
    // the LED strip runs along the aisle's centre line at the ceiling: nearest point on it
    vec3 lp = vec3(0.0, ${(AISLE.ceil - 0.08).toFixed(2)}, p.z);
    vec3 d = lp - p; float r = length(d); vec3 L = d / r;
    float fix = 0.55 + 0.45 * smoothstep(0.2, 0.0, abs(fract(p.z / 1.8) - 0.5) - 0.18);
    return vec3(0.82, 0.9, 1.0) * (max(dot(n, L), 0.0) * 3.4 / (0.6 + r * r * 0.3) * fix + 0.06) * uLights;
  }
  vec3 glowLight(vec3 p, vec3 n){
    vec3 d = uGlow - p; float r = length(d); vec3 L = d / max(r, 1e-3);
    // (uRoom: how much of the mind's light the room's surfaces take; bridge.ts C_ROOM)
    return uGlowCol * uGlowI * uRoom * (0.25 + 0.75 * max(dot(n, L), 0.0)) / (0.3 + r * r * 0.35);
  }
  vec3 haze(vec3 col, vec3 p){
    float dist = length(cameraPosition - p);
    float f = 1.0 - exp(-dist * 0.075 * uHaze);
    return mix(col, vec3(0.006, 0.008, 0.011) * uLights, f);
  }
`;

const RACK_VERT = /* glsl */ `
  attribute float aSeed;
  varying vec3 vL; varying vec3 vNL; varying vec3 vW; varying vec3 vNW; varying float vSeed;
  void main(){
    vL = position; vNL = normal; vSeed = aSeed;
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vNW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const RACK_FRAG = /* glsl */ `
  varying vec3 vL; varying vec3 vNL; varying vec3 vW; varying vec3 vNW; varying float vSeed;
  uniform float uMirror;
  ${NOISE}
  ${COMMON}
  float box(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return max(q.x, q.y); }
  float aaStep(float d){ float w = fwidth(d) * 0.8 + 1e-5; return 1.0 - smoothstep(-w, w, d); }
  void main(){
    vec3 n = normalize(vNW);
    if(!gl_FrontFacing) n = -n;
    vec3 col;
    vec3 emit = vec3(0.0);
    float front = step(0.5, vNL.z);
    if(front > 0.5){
      // local front: x in [-0.3, 0.3], y in [0, 2.0]
      vec2 p = vL.xy;
      vec3 frame = vec3(0.018, 0.019, 0.021);
      float inDoor = aaStep(box(p, vec2(0.0, 1.0), vec2(0.27, 0.965)));
      // the servers behind the door: 42U, laid out in 4U blocks
      float U = 0.04445;
      float yy = p.y - 0.07;
      float u = floor(yy / U);
      float blk = floor(u / 4.0);
      float hb = hash12(vec2(vSeed * 91.0, blk));
      float unitH = hb < 0.18 ? 4.0 : hb < 0.5 ? 2.0 : hb < 0.9 ? 1.0 : 0.0;
      float uIn = unitH > 0.0 ? mod(u, unitH) : 0.0;
      float uIdx = unitH > 0.0 ? floor(u / unitH) : 0.0;
      float fy = (yy - (u - uIn) * U) / (unitH * U + 1e-4);
      float hs = hash12(vec2(vSeed * 13.0 + uIdx, blk * 7.0));
      vec3 bez = mix(vec3(0.05, 0.052, 0.058), vec3(0.11, 0.115, 0.12), hs);
      float gap = smoothstep(0.0, 0.06, fy) * smoothstep(1.0, 0.94, fy);
      // vents / drive bays
      float bays = step(0.5, hash12(vec2(hs * 31.0, 3.0)));
      float bx = fract((p.x + 0.25) / 0.06);
      float bayLine = bays * (1.0 - smoothstep(0.0, 0.08, abs(bx - 0.5) - 0.42)) * step(-0.2, p.x) * step(p.x, 0.17);
      float vent = (1.0 - bays) * (0.5 + 0.5 * sin(p.y * 900.0)) * step(-0.22, p.x) * step(p.x, 0.1);
      vec3 srv = bez * (0.75 + 0.25 * gap) * (1.0 - 0.35 * bayLine - 0.2 * vent);
      if(unitH < 0.5 || yy < 0.0 || yy > 42.0 * U) srv = vec3(0.012);
      // status LEDs: a column on the right of each unit, plus drive-activity pips
      float led = 0.0; vec3 ledCol = vec3(0.0);
      if(unitH > 0.5 && yy > 0.0 && yy < 42.0 * U){
        for(int k=0;k<2;k++){
          float lx = 0.205 + float(k) * 0.016;
          float ly = (u - uIn) * U + 0.07 + U * 0.5;
          float d = length(p - vec2(lx, ly));
          float h = hash12(vec2(hs * 17.0 + float(k), blk));
          float rate = 0.6 + 6.0 * h * h;
          float on = step(0.35 + 0.4 * h, fract(uTime * rate + h * 9.0)) * step(0.45, hash12(vec2(hs * 5.0 + float(k), 2.0)));
          if(k == 0) on = 1.0;
          vec3 c = (k == 0) ? vec3(0.2, 1.0, 0.35) : (h > 0.6 ? vec3(0.9, 0.95, 1.0) : vec3(0.25, 1.0, 0.4));
          float px = fwidth(p.x) * 1.5;
          float dot = exp(-d * d / ${DC_LEDS ? 'max(max(2.2e-6, px * px), uLedR2)' : 'max(2.2e-6, px * px)'});
          led += dot * on; ledCol += c * dot * on;
        }
        // drive pips: a row of tiny lights flickering fast
        if(bays > 0.5){
          float slot = floor((p.x + 0.25) / 0.06);
          float hh = hash12(vec2(slot, hs * 9.0 + blk));
          float on = step(0.55, fract(uTime * (3.0 + 9.0 * hh) + hh * 5.0));
          float ly = (u - uIn) * U + 0.07 + U * 0.25;
          float d = length(p - vec2(-0.25 + (slot + 0.5) * 0.06 + 0.018, ly));
          float px = fwidth(p.x) * 1.4;
          float dt = exp(-d * d / max(1.5e-6, px * px)) * step(-0.2, p.x) * step(p.x, 0.17);
          ledCol += vec3(0.9, 1.0, 0.95) * dt * on * 0.35;
        }
      }
      // the perforated mesh door over it all: hex holes, resolved close up, their average far away
      vec2 hp = p / 0.0055; hp.x += mod(floor(hp.y), 2.0) * 0.5;
      float hole = 1.0 - smoothstep(0.28, 0.36, length(fract(hp) - 0.5));
      float res = fwidth(hp.x);
      hole = mix(hole, 0.42, smoothstep(0.25, 0.8, res));
      vec3 door = mix(vec3(0.03, 0.032, 0.036), srv, hole);
      // handles and hinge rail
      float handle = aaStep(box(p, vec2(0.235, 1.15), vec2(0.008, 0.11)));
      door = mix(door, vec3(0.16, 0.165, 0.17), handle);
      col = mix(frame, door, inDoor);
      emit = ledCol * inDoor * mix(0.35, 1.0, hole) * 1.6${DC_LEDS ? ' * uLed' : ''};
      // the face is mostly dark; it takes the light as a satin surface
      vec3 lit = stripLight(vW, n) + glowLight(vW, n);
      col = col * lit * 1.6 + emit;
      // satin sheen on the mesh from the strips
      vec3 v = normalize(cameraPosition - vW);
      vec3 h = normalize(normalize(vec3(0.0, ${(AISLE.ceil - 0.08).toFixed(2)}, vW.z) - vW) + v);
      col += vec3(0.8, 0.88, 1.0) * pow(max(dot(n, h), 0.0), 40.0) * 0.06 * uLights * (1.0 - hole * 0.5);
      col += uGlowCol * pow(max(dot(n, normalize(normalize(uGlow - vW) + v)), 0.0), 24.0) * 0.25 * uGlowI / (0.5 + dot(uGlow - vW, uGlow - vW) * 0.15)${DC_LEDS ? ' * uSheen' : ''};
      col += srv * glowLight(vW, n) * hole * 2.0;
    } else {
      // sides and top: black powder-coat
      col = vec3(0.02, 0.021, 0.024) * (stripLight(vW, n) + glowLight(vW, n)) * 1.5;
    }
    col = haze(col, vW);
    gl_FragColor = vec4(col * mix(1.0, 0.32, uMirror), 1.0);
  }`;

const FLOOR_FRAG = /* glsl */ `
  varying vec3 vW;
  ${NOISE}
  ${COMMON}
  void main(){
    vec3 p = vW;
    vec2 g = p.xz / 0.6;
    vec2 f = abs(fract(g) - 0.5);
    float fw = fwidth(g.x) * 1.2 + 1e-5;
    float grout = 1.0 - smoothstep(0.49 - fw - 0.004, 0.49 + fw - 0.004, max(f.x, f.y));
    // perforated tiles down the cold aisle's centre
    float perfTile = step(abs(p.x), 0.3) * step(0.5, fract(floor(g.y) * 0.37 + 0.2));
    vec2 hp = p.xz / 0.03;
    float holes = (1.0 - smoothstep(0.18, 0.26, length(fract(hp) - 0.5)));
    holes = mix(holes, 0.18, smoothstep(0.3, 0.8, fwidth(hp.x)));
    float tileN = vnoise(vec3(floor(g) * 3.1, 0.0)) * 0.25;
    vec3 base = vec3(0.07, 0.075, 0.08) * (0.85 + tileN);
    base = mix(base, base * 0.25, perfTile * holes * 0.8);
    vec3 n = vec3(0.0, 1.0, 0.0);
    vec3 col = base * (stripLight(p, n) * 0.6 + glowLight(p, n));
    col = mix(col, col * 0.4, 1.0 - grout);
    // polished: the strip lights mirrored in it, and the mind's glow
    vec3 v = normalize(cameraPosition - p);
    vec3 R = reflect(-v, n);
    float tt = (${(AISLE.ceil - 0.08).toFixed(2)} - p.y) / max(R.y, 1e-3);
    vec3 hit = p + R * tt;
    float fix = smoothstep(0.2, 0.0, abs(fract(hit.z / 1.8) - 0.5) - 0.18);
    float rough = 0.035 + 0.02 * tileN;
    float strip = exp(-pow(hit.x / (0.04 + rough * tt), 2.0)) * fix / (1.0 + tt * 0.08);
    col += vec3(0.8, 0.88, 1.0) * strip * 0.9 * uLights * grout;
    vec3 gm = vec3(uGlow.x, -uGlow.y, uGlow.z);
    float gs = pow(max(dot(normalize(gm - p), -v * vec3(-1.0, 1.0, -1.0) * -1.0), 0.0), 1.0);
    col += uGlowCol * uGlowI * 0.05 / (0.2 + pow(length((p - uGlow * vec3(1.0, 0.0, 1.0)).xz), 2.0)) * grout;
    col = haze(col, p);
    // translucent: the mirrored room shows through (the reflection)
    float fres = 0.35 + 0.45 * pow(1.0 - max(dot(v, n), 0.0), 3.0);
    gl_FragColor = vec4(col, 1.0 - fres * grout);
  }`;

const CEIL_FRAG = /* glsl */ `
  varying vec3 vW;
  ${NOISE}
  ${COMMON}
  void main(){
    vec3 n = vec3(0.0, -1.0, 0.0);
    vec3 col = vec3(0.03, 0.032, 0.036) * (glowLight(vW, n) + 0.05 * uLights);
    // grid of ceiling panels
    vec2 g = vW.xz / 0.6; vec2 f = abs(fract(g) - 0.5);
    col *= 0.7 + 0.3 * smoothstep(0.47, 0.49, max(f.x, f.y));
    // the LED fixtures along the centre line
    float fz = abs(fract(vW.z / 1.8) - 0.5);
    float fixt = (1.0 - smoothstep(0.03, 0.045, abs(vW.x))) * (1.0 - smoothstep(0.3, 0.32, fz));
    col += vec3(0.85, 0.92, 1.0) * fixt * 5.0 * uLights;
    col = haze(col, vW);
    gl_FragColor = vec4(col, 1.0);
  }`;

const TRAY_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vN;
  ${COMMON}
  uniform vec3 uCol;
  void main(){
    vec3 n = normalize(vN);
    vec3 col = uCol * (stripLight(vW, n) * 0.5 + glowLight(vW, n) + 0.04);
    col = haze(col, vW);
    gl_FragColor = vec4(col, 1.0);
  }`;

const SIMPLE_VERT = /* glsl */ `varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

export interface DcParams {
  t: number;
  /** the mind's light: world position, intensity */
  glow: THREE.Vector3;
  glowI: number;
  /** the strip lights 0..1 (1) */
  lights?: number;
  /** depth haze (1) */
  haze?: number;
  /** how much of the mind's light the racks, walls and floor take as diffuse light (1); its glints and its
   *  reflection in the floor are untouched */
  room?: number;
  /** the racks' status lights: strength (1) and least radius in metres (0 = as drawn: under a millimetre close up) */
  leds?: number;
  ledR?: number;
  /** the mind's broad glint on the rack doors (1) */
  sheen?: number;
}

export class Datacenter {
  readonly group = new THREE.Group();
  private readonly uniforms = {
    uTime: { value: 0 },
    uGlowI: { value: 0 },
    uLights: { value: 1 },
    uHaze: { value: 1 },
    uRoom: { value: 1 },
    uLed: { value: 1 },
    uLedR2: { value: 0 },
    uSheen: { value: 1 },
    uGlow: { value: new THREE.Vector3(0, 1.2, -6) },
    uGlowCol: { value: new THREE.Color(0.24, 0.48, 1.0) },
  };
  constructor() {
    const U = this.uniforms;
    const rack = new THREE.BoxGeometry(AISLE.rw - 0.004, AISLE.rh, AISLE.rd);
    rack.translate(0, AISLE.rh / 2, 0);
    const N = AISLE.n * 2;
    const seeds = new Float32Array(N);
    for (let i = 0; i < N; i++) seeds[i] = ((Math.sin(i * 127.1 + 3.1) * 43758.5453) % 1 + 1) % 1;
    rack.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    const mk = (mirror: number) =>
      new THREE.ShaderMaterial({ vertexShader: RACK_VERT, fragmentShader: RACK_FRAG, uniforms: { ...U, uMirror: { value: mirror } }, side: mirror ? THREE.BackSide : THREE.FrontSide });
    const racks = new THREE.InstancedMesh(rack, mk(0), N);
    const mirror = new THREE.InstancedMesh(rack, mk(1), N);
    const m4 = new THREE.Matrix4();
    const flip = new THREE.Matrix4().makeScale(1, -1, 1);
    for (let i = 0; i < AISLE.n; i++) {
      const z = AISLE.z0 - AISLE.rw * (i + 0.5);
      // left row faces +x, right row faces -x
      m4.makeRotationY(Math.PI / 2).setPosition(-(AISLE.w / 2 + AISLE.rd / 2), 0, z);
      racks.setMatrixAt(i, m4);
      mirror.setMatrixAt(i, flip.clone().multiply(m4));
      m4.makeRotationY(-Math.PI / 2).setPosition(AISLE.w / 2 + AISLE.rd / 2, 0, z);
      racks.setMatrixAt(AISLE.n + i, m4);
      mirror.setMatrixAt(AISLE.n + i, flip.clone().multiply(m4));
    }
    racks.frustumCulled = false;
    mirror.frustumCulled = false;
    this.group.add(mirror, racks);
    // the floor (translucent over the mirror)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, AISLE_LEN + 8).rotateX(-Math.PI / 2).translate(0, 0, AISLE.z0 - AISLE_LEN / 2),
      new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: FLOOR_FRAG, uniforms: U, transparent: true, depthWrite: true }),
    );
    floor.renderOrder = 1;
    this.group.add(floor);
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(12, AISLE_LEN + 8).rotateX(Math.PI / 2).translate(0, AISLE.ceil, AISLE.z0 - AISLE_LEN / 2),
      new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: CEIL_FRAG, uniforms: U }),
    );
    this.group.add(ceil);
    // cable trays over each row (yellow fibre raceway) and black power ladders
    const trayMat = (c: THREE.ColorRepresentation) => new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: TRAY_FRAG, uniforms: { ...U, uCol: { value: new THREE.Color(c) } } });
    const fibre = trayMat(new THREE.Color(0.55, 0.45, 0.12));
    const power = trayMat(new THREE.Color(0.05, 0.05, 0.055));
    for (const sx of [-1, 1]) {
      const x = sx * (AISLE.w / 2 + 0.35);
      const tray = new THREE.Group();
      const bot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.01, AISLE_LEN), fibre);
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.1, AISLE_LEN), fibre);
      const s2 = s1.clone();
      s1.position.set(-0.15, 0.05, 0);
      s2.position.set(0.15, 0.05, 0);
      tray.add(bot, s1, s2);
      tray.position.set(x, AISLE.tray, AISLE.z0 - AISLE_LEN / 2);
      this.group.add(tray);
      const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, AISLE_LEN), power);
      ladder.position.set(sx * (AISLE.w / 2 + 0.75), AISLE.tray + 0.3, AISLE.z0 - AISLE_LEN / 2);
      this.group.add(ladder);
    }
    // the end wall, far off in the haze
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, AISLE.ceil).translate(0, AISLE.ceil / 2, AISLE.z0 - AISLE_LEN - 0.5), new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: TRAY_FRAG, uniforms: { ...U, uCol: { value: new THREE.Color(0.04, 0.042, 0.046) } } }));
    this.group.add(wall);
  }
  update(P: DcParams) {
    const U = this.uniforms;
    U.uTime.value = P.t;
    U.uGlow.value.copy(P.glow);
    U.uGlowI.value = P.glowI;
    U.uLights.value = P.lights ?? 1;
    U.uHaze.value = P.haze ?? 1;
    U.uRoom.value = P.room ?? 1;
    U.uLed.value = P.leds ?? 1;
    U.uLedR2.value = (P.ledR ?? 0) * (P.ledR ?? 0);
    U.uSheen.value = P.sheen ?? 1;
  }
}
