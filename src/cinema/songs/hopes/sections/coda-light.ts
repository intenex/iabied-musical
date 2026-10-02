import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import { OFFICE, officeMat } from '../../../heroes/hc-office.ts';
import { noise1, hash, clamp01 } from '../../../kit/anim.ts';
import { HC } from '../palette.ts';

/**
 * CODA LIGHT (builder E): the coda is lit by one candle and the crack of the
 * MACHINE door (builder A's office lamp is off).
 *
 *  - Candle: a brass chamberstick and a wax candle on the desk; its flame (an
 *    emissive teardrop that flickers, a pure function of time) and two lights:
 *    a soft-shadowed warm spot looking down over the desk (the flame jitters
 *    across sub-frames, so its shadows are soft) and a dim warm glow for the room.
 *  - The crack: a cold blue spot from the machine's room, shining out through
 *    the gap of the door ajar (builder A's doorAjar). Its shadows come from two
 *    invisible casters (the back wall with the door's hole, and a copy of the
 *    door leaf that follows doorAjar), so only a thin blade of blue escapes:
 *    across the floor, up the desk, through whatever is held in it. A faint
 *    volumetric sheet with motes shows the blade in the air.
 *
 *   const L = new CodaLight(cin, { candle: Vector3 (desk point under the flame) })
 *   group.add(L.group)
 *   L.update(sub, { candle, flare, gutter, crack, ajar, beam })   every sub-frame
 *   L.flamePos()          world point of the flame (focus pulls, HUD)
 *   L.gapLine()           { bottom, top } world points of the door's gap (the crack)
 */

/**
 * builder A's door leaf: rotation.y = max(doorAjar × 0.42, doorOpen × 1.75) (hc-office.ts set()); the
 * caller passes that rotation as `swing` so the shadow caster follows the real leaf
 */
export const LEAF_AJAR = 0.42;
export const LEAF_OPEN = 1.75;
/** how far behind the gap the crack's light sits (m): further = a narrower blade */
const CRACK_BACK = 2.6;

export interface CodaLightState {
  /** 0 out .. 1 the candle burns */
  candle?: number;
  /** a flare of the flame (an impulse 0..1 on a hit) */
  flare?: number;
  /** the flame bends and gutters (0..1, the stamp's wind) */
  gutter?: number;
  /** the crack's blue light 0..1 */
  crack?: number;
  /** the door leaf's rotation (rad; see LEAF_AJAR / LEAF_OPEN): the gap the light comes through */
  swing?: number;
  /** 0..1 the volumetric sheet in the air */
  beam?: number;
  /** a multiplier on the crack's light where it falls (the volumetric sheet keeps `beam`) */
  crackScale?: number;
  /** 0..1 a warm wash on the back wall (the candle's light reaching the portraits) */
  wall?: number;
  wallAim?: THREE.Vector3Like;
  /** the crack light's aim (world): where the blade falls */
  aim?: THREE.Vector3Like;
}

const FLAME_VERT = /* glsl */ `
  uniform float uTime, uGutter, uSeed;
  varying vec3 vP;
  void main(){
    vec3 p = position;
    // the flame licks: its tip sways more than its base, and stretches on a flare
    float k = clamp(p.y / 0.03, 0.0, 1.0);
    p.x += k * k * (0.0025 * sin(uTime * 13.0 + uSeed) + 0.0015 * sin(uTime * 23.0) + uGutter * 0.012);
    p.z += k * k * 0.0018 * sin(uTime * 17.0 + 1.3);
    p.y *= 1.0 + 0.08 * sin(uTime * 9.0 + uSeed) - uGutter * 0.35;
    vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FLAME_FRAG = /* glsl */ `
  uniform float uAmt;
  varying vec3 vP;
  void main(){
    float h = clamp(vP.y / 0.03, 0.0, 1.0);
    // white-hot core low down, amber flank, a blue root
    vec3 core = vec3(1.0, 0.92, 0.72) * 9.0;
    vec3 flank = vec3(1.0, 0.55, 0.16) * 5.0;
    vec3 root = vec3(0.25, 0.4, 1.0) * 2.0;
    float r = length(vP.xz) / (0.006 * (1.0 - h * 0.7) + 1e-4);
    vec3 c = mix(core, flank, smoothstep(0.2, 0.95, r) + h * 0.35);
    c = mix(root, c, smoothstep(0.0, 0.18, h));
    gl_FragColor = vec4(c * uAmt, 1.0);
  }`;

// the flame's bokeh: one self-defocusing point (it skips the lens jitter and draws its own smooth disc,
// energy conserved), so an out-of-focus flame is a soft warm disc instead of 8 sub-sample copies
const BOKEH_VERT = /* glsl */ `
  uniform float uFocus, uCoC, uPxH, uAmt;
  uniform mat4 uBaseView, uBaseProj;
  varying float vA; varying float vSoft;
  void main(){
    vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
    gl_Position = uBaseProj * mv;
    float z = max(0.05, -mv.z);
    float core = uPxH * 0.012 / z;
    float coc = uCoC * abs(1.0/z - 1.0/uFocus);
    float size = max(core, coc);
    gl_PointSize = clamp(size, 1.0, 420.0);
    vA = uAmt * clamp((core*core)/(size*size), 0.004, 1.0);
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
  }`;
const BOKEH_FRAG = /* glsl */ `
  uniform vec3 uColor; varying float vA; varying float vSoft;
  void main(){
    vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c,c))*2.0; if(r > 1.0) discard;
    float fall = mix(exp(-r*r*5.0), 0.8 + 0.2*smoothstep(0.65, 0.97, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
    gl_FragColor = vec4(uColor * vA * fall, 1.0);
  }`;

const BEAM_VERT = /* glsl */ `
  attribute vec2 aUV;
  varying vec2 vUV; varying vec3 vW;
  void main(){
    vUV = aUV;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const BEAM_FRAG = /* glsl */ `
  uniform float uAmt, uTime;
  uniform vec3 uCol;
  varying vec2 vUV; varying vec3 vW;
  float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){
    // vUV.x: 0 at the crack .. 1 far; vUV.y: -1..1 across the sheet's height
    float along = vUV.x;
    float fall = exp(-along * 2.2) * smoothstep(0.02, 0.22, along) * (1.0 - smoothstep(0.65, 1.0, along));
    float edge = 1.0 - smoothstep(0.55, 1.0, abs(vUV.y));
    float haze = 0.55 + 0.45 * vn(vW * 7.0 + vec3(0.0, uTime * 0.05, uTime * 0.03));
    float motes = smoothstep(0.82, 0.97, vn(vW * 90.0 + vec3(uTime * 0.2, uTime * 0.15, 0.0)));
    gl_FragColor = vec4(uCol * uAmt * fall * edge * (haze * 0.35 + motes * 2.5), 1.0);
  }`;

/**
 * an invisible shadow caster the shape of the back wall with the doorway cut out: lights on either
 * side of the wall stop at it (only what passes the doorway gets through). Add it to your group.
 */
export function wallCaster(): THREE.Mesh {
  const D = OFFICE.door;
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  const wall = new THREE.Shape();
  const X0 = -OFFICE.wallX - 1,
    X1 = OFFICE.wallX + 1,
    Y0 = OFFICE.floorY - 0.5,
    Y1 = OFFICE.ceilY + 0.5;
  wall.moveTo(X0, Y0);
  wall.lineTo(X1, Y0);
  wall.lineTo(X1, Y1);
  wall.lineTo(X0, Y1);
  wall.closePath();
  const hole = new THREE.Path();
  hole.moveTo(D.x - D.w / 2, OFFICE.floorY - 0.01);
  hole.lineTo(D.x - D.w / 2, OFFICE.floorY + D.h);
  hole.lineTo(D.x + D.w / 2, OFFICE.floorY + D.h);
  hole.lineTo(D.x + D.w / 2, OFFICE.floorY - 0.01);
  hole.closePath();
  wall.holes.push(hole);
  const wm = new THREE.Mesh(new THREE.ShapeGeometry(wall), ghost);
  wm.position.z = OFFICE.wallZ - 0.03;
  wm.castShadow = true;
  return wm;
}

export class CodaLight {
  readonly group = new THREE.Group();
  readonly candleSpot: THREE.SpotLight;
  readonly candleGlow: THREE.PointLight;
  readonly crack: THREE.SpotLight;
  readonly wallWash: THREE.SpotLight;
  private flame: THREE.Mesh;
  private flameU: Record<string, THREE.IUniform>;
  private beam: THREE.Mesh;
  private bokeh: THREE.Points;
  private bokehU: Record<string, THREE.IUniform>;
  private flameAmt = 1;
  private beamU: Record<string, THREE.IUniform>;
  private leafPivot = new THREE.Group();
  private stick = new THREE.Group();
  private base: THREE.Vector3;
  private wickTop: THREE.Vector3;

  constructor(cin: Cinema, o: { candle: THREE.Vector3; candleH?: number }) {
    this.base = o.candle.clone();
    const candleH = o.candleH ?? 0.12;
    // ---- the chamberstick: a brass dish, a socket, a ring handle; a cream wax candle with a drip
    const brass = officeMat(cin, { color: 0xc9a45c, metalness: 1, roughness: 0.32, env: 0.5 });
    // the wax glows from within near the flame (unlit: the flame's own lights sit too close to shade it)
    const wax = new THREE.MeshBasicMaterial({ vertexColors: true });
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.008, 48), brass);
    dish.position.y = 0.004;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.004, 10, 48), brass);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.009;
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.03, 32), brass);
    socket.position.y = 0.023;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0035, 10, 32), brass);
    ring.position.set(0.074, 0.012, 0);
    const waxGeo = (g: THREE.BufferGeometry, h: number, y0: number) => {
      const p = g.getAttribute('position') as THREE.BufferAttribute;
      const col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const k = THREE.MathUtils.clamp((p.getY(i) + y0) / h, 0, 1);
        const glow = Math.pow(k, 7);
        col.set([0.075 + 1.4 * glow, 0.058 + 0.85 * glow, 0.04 + 0.38 * glow], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };
    const candle = new THREE.Mesh(waxGeo(new THREE.CylinderGeometry(0.0115, 0.012, candleH, 32), candleH, candleH / 2), wax);
    candle.position.y = 0.038 + candleH / 2;
    const drip = new THREE.Mesh(waxGeo(new THREE.CapsuleGeometry(0.0028, 0.03, 4, 8), candleH, candleH - 0.02), wax);
    drip.position.set(0.0105, 0.038 + candleH - 0.02, 0.004);
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.008, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    wick.position.y = 0.038 + candleH + 0.004;
    for (const m of [dish, lip, socket, ring, candle, drip]) {
      m.castShadow = false;
      m.receiveShadow = true;
    }
    this.stick.add(dish, lip, socket, ring, candle, drip, wick);
    this.stick.position.copy(this.base);
    this.group.add(this.stick);
    this.wickTop = new THREE.Vector3(0, 0.038 + candleH + 0.006, 0);
    // ---- the flame
    const fg = new THREE.SphereGeometry(0.006, 24, 16);
    fg.translate(0, 0.006, 0);
    const pos = fg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      // a teardrop: stretch the top half up to a point
      const y = pos.getY(i);
      if (y > 0.006) {
        const k = (y - 0.006) / 0.006;
        pos.setY(i, 0.006 + k * 0.024);
        pos.setX(i, pos.getX(i) * (1 - 0.75 * k));
        pos.setZ(i, pos.getZ(i) * (1 - 0.75 * k));
      }
    }
    fg.computeVertexNormals();
    this.flameU = { uTime: { value: 0 }, uGutter: { value: 0 }, uSeed: { value: 1.7 }, uAmt: { value: 1 } };
    this.flame = new THREE.Mesh(fg, new THREE.ShaderMaterial({ vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, uniforms: this.flameU }));
    this.flame.position.copy(this.base).add(this.wickTop);
    this.group.add(this.flame);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
    this.bokehU = { ...(cin.lensUniforms as unknown as Record<string, THREE.IUniform>), uAmt: { value: 0 }, uColor: { value: new THREE.Color(1.0, 0.62, 0.28).multiplyScalar(14) } };
    this.bokeh = new THREE.Points(bg, new THREE.ShaderMaterial({ vertexShader: BOKEH_VERT, fragmentShader: BOKEH_FRAG, uniforms: this.bokehU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.bokeh.frustumCulled = false;
    this.group.add(this.bokeh);
    // ---- the candle's light
    this.candleSpot = new THREE.SpotLight(0xffb36a, 1, 0, 1.35, 1, 2);
    this.candleSpot.castShadow = true;
    this.candleSpot.shadow.mapSize.set(1536, 1536);
    this.candleSpot.shadow.camera.near = 0.01;
    this.candleSpot.shadow.camera.far = 4;
    this.candleSpot.shadow.bias = -0.0004;
    this.candleSpot.shadow.normalBias = 0.002;
    this.group.add(this.candleSpot, this.candleSpot.target);
    this.candleGlow = new THREE.PointLight(0xff9a50, 0.5, 0, 2);
    this.group.add(this.candleGlow);
    this.wallWash = new THREE.SpotLight(0xffa860, 0, 0, 0.5, 1, 2);
    this.group.add(this.wallWash, this.wallWash.target);
    // ---- the crack: a blue spot behind the door, shadowed by the wall-with-a-hole and the leaf
    const D = OFFICE.door;
    this.crack = new THREE.SpotLight(new THREE.Color(HC.cherenkov), 0, 0, 0.32, 0.2, 2);
    this.crack.castShadow = true;
    this.crack.shadow.mapSize.set(2048, 2048);
    this.crack.shadow.camera.near = 0.1;
    this.crack.shadow.camera.far = 10;
    this.crack.shadow.bias = -0.0003;
    this.crack.position.set(D.x + D.w * 0.62, 0.15, OFFICE.wallZ - 0.85);
    this.group.add(this.crack, this.crack.target);
    const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
    this.group.add(wallCaster());
    this.leafPivot.position.set(D.x - D.w / 2, 0, OFFICE.wallZ - 0.01);
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(D.w + 0.01, D.h), ghost);
    lm.position.set(D.w / 2, OFFICE.floorY + D.h / 2, -0.03);
    lm.castShadow = true;
    this.leafPivot.add(lm);
    this.group.add(this.leafPivot);
    // ---- the blade of light in the air: a thin sheet fanning out of the gap, three layers deep
    const g = new THREE.BufferGeometry();
    const P: number[] = [];
    const UV: number[] = [];
    const I: number[] = [];
    const NA = 24;
    const NB = 6;
    for (let layer = 0; layer < 3; layer++) {
      const base0 = P.length / 3;
      for (let a = 0; a <= NA; a++)
        for (let b = 0; b <= NB; b++) {
          // local frame: x along the beam, y up, z across (layer offset)
          const u = a / NA;
          const v = (b / NB) * 2 - 1;
          P.push(u, v, (layer - 1) * 0.5);
          UV.push(u, v);
        }
      for (let a = 0; a < NA; a++)
        for (let b = 0; b < NB; b++) {
          const i0 = base0 + a * (NB + 1) + b;
          I.push(i0, i0 + NB + 1, i0 + 1, i0 + 1, i0 + NB + 1, i0 + NB + 2);
        }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aUV', new THREE.Float32BufferAttribute(UV, 2));
    g.setIndex(I);
    this.beamU = { uAmt: { value: 0 }, uTime: { value: 0 }, uCol: { value: new THREE.Color(HC.cherenkov).multiplyScalar(1.0) } };
    this.beam = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: this.beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.beam.frustumCulled = false;
    this.group.add(this.beam);
  }

  /** world point of the flame's heart */
  flamePos(out = new THREE.Vector3()) {
    return out.copy(this.base).add(this.wickTop).add(new THREE.Vector3(0, 0.01, 0));
  }

  /**
   * call after the camera is posed (cin.shot) each sub-frame: an out-of-focus flame hands over from the
   * mesh to its smooth bokeh disc (the defocus is worked out from the lens, as the Cinema does)
   */
  lensFix(cin: Cinema) {
    const cam = cin.camera;
    cam.updateMatrixWorld(true);
    const f = this.flamePos();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const z = Math.max(0.05, f.clone().sub(cam.position).dot(fwd));
    const coc = (2 * cin.lens.aperture * cin.pxH) / (2 * Math.tan(THREE.MathUtils.degToRad(cin.lens.fov) / 2)) * Math.abs(1 / z - 1 / Math.max(0.05, cin.lens.focus));
    const k = THREE.MathUtils.smoothstep(coc, 6, 26);
    this.flameU.uAmt.value = this.flameAmt * (1 - k);
    this.bokeh.position.copy(f).add(new THREE.Vector3(0, 0.006, 0));
    this.bokehU.uAmt.value = this.flameAmt * k * (this.flame.visible ? 1 : 0);
  }

  /** the gap between the leaf's latch edge and the jamb, with the leaf swung `swing` rad (world points) */
  gapLine(swing: number) {
    const D = OFFICE.door;
    const a = swing;
    const hx = D.x - D.w / 2;
    const ex = hx + Math.cos(a) * D.w;
    const ez = OFFICE.wallZ - 0.01 - Math.sin(a) * D.w;
    const jamb = new THREE.Vector3(D.x + D.w / 2, 0, OFFICE.wallZ);
    const mid = new THREE.Vector3((ex + jamb.x) / 2, 0, (ez + jamb.z) / 2);
    return { bottom: mid.clone().setY(OFFICE.floorY), top: mid.clone().setY(OFFICE.floorY + D.h), jamb, edge: new THREE.Vector3(ex, 0, ez) };
  }

  update(sub: SubFrame, s: CodaLightState) {
    const t = sub.t;
    const candle = clamp01(s.candle ?? 1);
    const flare = s.flare ?? 0;
    const gutter = s.gutter ?? 0;
    // flicker: slow breathing plus a quick shimmer (pure functions of t)
    const flick = 1 + 0.1 * noise1(t * 2.3, 3) + 0.05 * noise1(t * 11.0, 5) - 0.35 * gutter;
    const amt = candle * Math.max(0.15, flick) * (1 + 0.8 * flare);
    this.flameU.uTime.value = t;
    this.flameU.uGutter.value = gutter;
    this.flameAmt = candle * (0.85 + 0.15 * flick) * (1 + flare);
    this.flameU.uAmt.value = this.flameAmt;
    this.flame.visible = candle > 0.01;
    this.flame.scale.setScalar(0.6 + 0.4 * candle + 0.3 * flare);
    // the light jitters over a small disc across the sub-frames: soft shadows
    const f = this.flamePos();
    const k = sub.k + 0.5;
    const r = 0.006 * Math.sqrt(k / Math.max(1, sub.n));
    const th = k * 2.39996;
    const jx = Math.cos(th) * r + 0.002 * noise1(t * 7, 9);
    const jz = Math.sin(th) * r;
    this.candleSpot.position.set(f.x + jx, f.y + 0.03, f.z + jz);
    this.candleSpot.target.position.set(f.x + jx * 2, f.y - 1, f.z + jz * 2 + 0.25);
    this.candleSpot.intensity = 1.6 * amt;
    this.candleGlow.position.set(f.x, f.y + 0.05, f.z);
    this.candleGlow.intensity = 0.45 * amt;
    // the wall wash: from the candle toward the portraits
    const ww = clamp01(s.wall ?? 0) * candle;
    this.wallWash.visible = ww > 0.001;
    this.wallWash.position.set(f.x, f.y + 0.05, f.z + 0.1);
    if (s.wallAim) this.wallWash.target.position.set(s.wallAim.x, s.wallAim.y, s.wallAim.z);
    this.wallWash.intensity = 6 * ww * Math.max(0.3, flick);
    // the crack
    const swing = Math.max(0, s.swing ?? 0);
    this.leafPivot.rotation.y = swing;
    const crack = clamp01(s.crack ?? 0) * (swing > 0.001 ? 1 : 0);
    const gl = this.gapLine(Math.max(swing, 0.01));
    const aim = s.aim ?? { x: 0.3, y: 0, z: 0.1 };
    // the light sits behind the gap, on the line from the aim back through the gap
    const gapMid = gl.bottom.clone().lerp(gl.top, 0.45);
    const dir = new THREE.Vector3(aim.x - gapMid.x, aim.y - gapMid.y, aim.z - gapMid.z).normalize();
    const src = gapMid.clone().addScaledVector(dir, -CRACK_BACK);
    this.crack.position.copy(src);
    this.crack.target.position.set(aim.x, aim.y, aim.z);
    this.crack.intensity = 320 * crack * (s.crackScale ?? 1);
    this.crack.visible = crack > 0.001;
    // the sheet: from the gap toward the aim, as tall as the gap where it leaves, spreading
    const beam = clamp01(s.beam ?? 1) * crack;
    this.beam.visible = beam > 0.001;
    if (this.beam.visible) {
      const len = gapMid.distanceTo(new THREE.Vector3(aim.x, aim.y, aim.z)) * 0.95;
      const x = dir.clone();
      const z = new THREE.Vector3().crossVectors(x, new THREE.Vector3(0, 1, 0)).normalize();
      const y = new THREE.Vector3().crossVectors(z, x).normalize();
      const halfH = OFFICE.door.h / 2;
      const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(len), y.multiplyScalar(halfH), z.multiplyScalar(0.006 + 0.05 * swing));
      m.setPosition(gl.bottom.clone().lerp(gl.top, 0.5));
      this.beam.matrixAutoUpdate = false;
      this.beam.matrix.copy(m);
      this.beam.matrixWorldNeedsUpdate = true;
      this.beamU.uAmt.value = 0.45 * beam;
      this.beamU.uTime.value = t;
    }
    void hash;
  }
}
