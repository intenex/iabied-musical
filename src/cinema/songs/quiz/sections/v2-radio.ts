import * as THREE from 'three';
import { clamp01, smooth } from '../../../kit/anim.ts';
import { QZ } from '../palette.ts';
import { V2 } from '../copy.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { brass, chrome, lacquer, plate, canvas, canvasTex, rrPath, roundedRect, boxUV, type Plate } from './v2-props.ts';

/**
 * THE MEMORY RADIO (builder C, verse 2): the radio waves the memory chips give
 * off, and the phone on a stand nearby that picks them up (book Q2: "reading
 * just the right memory cells at just the right frequencies, a computer can
 * send out radio signals which can be picked up by nearby cell phones";
 * GSMem, 2015).
 *
 *   RadioRings: expanding shells drawn as latitude rings (so a sphere of radio
 *   reads in 3D without filling the frame), blue-white, emitted at given
 *   times from a centre, fading out by `reach` metres: the book says NEARBY
 *   phones, so the rings die out within a couple of metres. A soft dash pattern
 *   runs round each ring (data riding the wave).
 *     const rr = new RadioRings({ reach: 1.6, speed: 1.4 });  group.add(rr.mesh)
 *     rr.update(t, centreWorld, emits[], gain)   every sub-frame
 *
 *   PhoneStand: a generic phone (black glass, an aluminium frame, no logo) on a
 *   chrome easel on a lacquered foot, its brass tag A PHONE NEARBY. The screen
 *   is a canvas redrawn in prepare(): phone.screen({ bars, head, msg, glow })
 *   (bars 0..4 signal bars, head = the small heading, msg = the received text so
 *   far). Its origin is the foot's centre on the floor; the screen faces +z.
 *     phone.screenWorld() / phone.topWorld()   world anchors
 * Words: copy.ts V2.phoneTag, V2.phoneHead, V2.phoneMsg.
 */

// ---------------------------------------------------------------- rings
const RING_VS = /* glsl */ `
  attribute vec3 aRing;   // cos u, sin u, u/2pi
  attribute vec2 aTube;   // cos v, sin v
  attribute vec4 iRing;   // radius, height, alpha, phase
  uniform float uThick;
  varying float vA;
  varying float vU;
  #include <common>
  void main() {
    float R = iRing.x;
    vec3 radial = vec3(aRing.x, 0.0, aRing.y);
    vec3 c = radial * R + vec3(0.0, iRing.y, 0.0);
    vec3 p = c + (radial * aTube.x + vec3(0.0, 1.0, 0.0) * aTube.y) * uThick;
    vA = iRing.z;
    vU = aRing.z + iRing.w;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const RING_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uDash;
  varying float vA;
  varying float vU;
  void main() {
    float d = 0.55 + 0.45 * smoothstep(0.2, 0.8, abs(fract(vU * uDash) - 0.5) * 2.0);
    gl_FragColor = vec4(uColor * vA * d, 1.0);
  }
`;

export interface RingsOpts {
  /** how far the rings travel before they're gone (m) */
  reach?: number;
  /** expansion speed (m/s) */
  speed?: number;
  /** latitude rings per shell */
  lat?: number;
  /** most shells alive at once */
  maxShells?: number;
  /** tube thickness (m) */
  thick?: number;
}

export class RadioRings {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private inst: THREE.InstancedBufferAttribute;
  private mat: THREE.ShaderMaterial;
  readonly o: Required<RingsOpts>;
  constructor(o: RingsOpts = {}) {
    this.o = { reach: o.reach ?? 1.6, speed: o.speed ?? 1.3, lat: o.lat ?? 7, maxShells: o.maxShells ?? 8, thick: o.thick ?? 0.0022 };
    const N = 160;
    const M = 6;
    const ring: number[] = [];
    const tube: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * Math.PI * 2;
      for (let j = 0; j <= M; j++) {
        const v = (j / M) * Math.PI * 2;
        ring.push(Math.cos(u), Math.sin(u), i / N);
        tube.push(Math.cos(v), Math.sin(v));
      }
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const a = i * (M + 1) + j;
        const b = a + M + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(ring.length), 3));
    g.setAttribute('aRing', new THREE.Float32BufferAttribute(ring, 3));
    g.setAttribute('aTube', new THREE.Float32BufferAttribute(tube, 2));
    g.setIndex(idx);
    const count = this.o.maxShells * this.o.lat;
    this.inst = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    g.setAttribute('iRing', this.inst);
    g.instanceCount = 0;
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: RING_VS,
      fragmentShader: RING_FS,
      uniforms: { uThick: { value: this.o.thick }, uColor: { value: new THREE.Color(QZ.cherenkovHot).lerp(new THREE.Color(QZ.cherenkov), 0.35).multiplyScalar(3.2) }, uDash: { value: 36 } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  /** emits: times each shell leaves the centre; gain 0..1 */
  update(t: number, centre: THREE.Vector3, emits: number[], gain = 1, scale = 1) {
    this.mesh.position.copy(centre);
    const { reach, speed, lat, maxShells, thick } = this.o;
    this.mat.uniforms.uThick.value = thick * scale;
    const a = this.inst.array as Float32Array;
    let n = 0;
    const live = emits.filter((e) => t >= e && (t - e) * speed < reach * scale).slice(-maxShells);
    for (const e of live) {
      const R = (t - e) * speed;
      const life = R / (reach * scale);
      const fade = clamp01(life * 12) * Math.pow(1 - life, 1.6) * gain;
      for (let k = 0; k < lat; k++) {
        // latitudes between ~25° and ~155° from the pole (no tiny cap rings)
        const th = 0.45 + (k / (lat - 1)) * (Math.PI - 0.9);
        a[n * 4] = R * Math.sin(th);
        a[n * 4 + 1] = R * Math.cos(th);
        a[n * 4 + 2] = fade * (0.55 + 0.45 * Math.sin(th));
        a[n * 4 + 3] = e * 0.37 + k * 0.13;
        n++;
      }
    }
    this.geo.instanceCount = n;
    this.inst.needsUpdate = true;
    this.mesh.visible = n > 0;
  }
}

// ---------------------------------------------------------------- the phone on its stand
export const PHONE = { w: 0.074, h: 0.152, d: 0.0085, standH: 0.95, lean: 0.18 };

export interface ScreenState {
  bars: number;
  head: string;
  msg: string;
  /** 0..1 the screen's light (asleep at 0) */
  glow: number;
  /** 0..1 a ripple ring behind the message (reception) */
  ping?: number;
}

export class PhoneStand {
  readonly group = new THREE.Group();
  private screenCv: HTMLCanvasElement;
  private screenCtx: CanvasRenderingContext2D;
  private screenTex: THREE.CanvasTexture;
  private screenMat: THREE.MeshBasicMaterial;
  private phone = new THREE.Group();
  private last = '';
  private tagPlate?: Plate;
  constructor(readonly env: THREE.Texture) {
    const { w, h, d, standH } = PHONE;
    // the foot and the column
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 40), lacquer(QZ.turquoiseDeep, env));
    foot.position.y = 0.015;
    this.group.add(foot);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.005, 8, 48), brass(env));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.03;
    this.group.add(rim);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, standH, 20), chrome(env, { roughness: 0.1 }));
    col.position.y = standH / 2;
    this.group.add(col);
    // the easel cradle: a small chrome plate tipped back, a lip at the bottom
    const cradle = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.6, 0.004), chrome(env, { roughness: 0.2 }));
    back.position.set(0, h * 0.25, -d / 2 - 0.003);
    cradle.add(back);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, 0.006, 0.02), chrome(env, { roughness: 0.2 }));
    lip.position.set(0, -h / 2 - 0.003, 0.004);
    cradle.add(lip);
    // the phone
    const body = new THREE.Mesh(boxUV(new THREE.ExtrudeGeometry(roundedRect(w, h, 0.011), { depth: d * 0.6, bevelEnabled: true, bevelThickness: d * 0.2, bevelSize: 0.0016, bevelSegments: 3, curveSegments: 10 }), w, h), new THREE.MeshStandardMaterial({ color: 0x9da3aa, metalness: 1, roughness: 0.25, envMap: env, envMapIntensity: 1.1 }));
    body.position.z = -d * 0.3;
    this.phone.add(body);
    const glass = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(w - 0.002, h - 0.002, 0.0105), { depth: 0.0006, bevelEnabled: false, curveSegments: 10 }), new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: 0.05, metalness: 0, clearcoat: 1, envMap: env, envMapIntensity: 1 }));
    glass.position.z = d * 0.5;
    this.phone.add(glass);
    ;[this.screenCv, this.screenCtx] = canvas(540, 1120);
    this.screenTex = canvasTex(this.screenCv);
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false, transparent: false });
    const scr = new THREE.Mesh(boxUV(new THREE.ShapeGeometry(roundedRect(w - 0.006, h - 0.008, 0.009), 10), w - 0.006, h - 0.008), this.screenMat);
    scr.position.z = d * 0.5 + 0.0008;
    this.phone.add(scr);
    cradle.add(this.phone);
    cradle.position.set(0, standH + h / 2 + 0.006, 0.0);
    cradle.rotation.x = -PHONE.lean;
    this.group.add(cradle);
    this.group.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    this.screen({ bars: 0, head: '', msg: '', glow: 0 });
  }

  /** the brass tag on the column (call after plateFonts()) */
  buildTag() {
    this.tagPlate = plate(this.env, { id: 'quiz/v2/phone-tag', title: V2.phoneTag, w: 0.16, h: 0.05, style: 'brass' });
    this.tagPlate.group.position.set(0, PHONE.standH * 0.7, 0.016);
    this.group.add(this.tagPlate.group);
  }

  screenWorld(out = new THREE.Vector3()) {
    this.phone.updateWorldMatrix(true, false);
    return out.set(0, 0, 0.01).applyMatrix4(this.phone.matrixWorld);
  }
  topWorld(out = new THREE.Vector3()) {
    this.phone.updateWorldMatrix(true, false);
    return out.set(0, PHONE.h / 2, 0).applyMatrix4(this.phone.matrixWorld);
  }

  /** redraw the screen (prepare() only; skipped when nothing changed) */
  screen(s: ScreenState) {
    const key = `${s.bars}|${s.head}|${s.msg}|${s.glow.toFixed(2)}|${(s.ping ?? 0).toFixed(2)}`;
    if (key === this.last) return;
    this.last = key;
    const c = this.screenCtx;
    const W = this.screenCv.width;
    const H = this.screenCv.height;
    const g = clamp01(s.glow);
    // asleep: black glass; awake: a deep blue-black gradient
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, `rgba(${Math.round(8 + 10 * g)},${Math.round(12 + 22 * g)},${Math.round(20 + 48 * g)},1)`);
    bg.addColorStop(1, `rgba(${Math.round(3 + 4 * g)},${Math.round(5 + 8 * g)},${Math.round(10 + 18 * g)},1)`);
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    if (g > 0.02) {
      c.globalAlpha = g;
      // status row: signal bars (top right) and an antenna glyph
      const bx = W - 150;
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i < s.bars ? '#CFE6FF' : 'rgba(207,230,255,0.18)';
        const bh = 14 + i * 10;
        c.fillRect(bx + i * 22, 74 - bh, 14, bh);
      }
      // reception rings behind the message
      const ping = s.ping ?? 0;
      if (ping > 0) {
        for (let k = 0; k < 3; k++) {
          const r = 90 + ((ping * 2 + k / 3) % 1) * 260;
          c.strokeStyle = `rgba(110,170,255,${0.5 * (1 - ((ping * 2 + k / 3) % 1))})`;
          c.lineWidth = 6;
          c.beginPath();
          c.arc(W / 2, H * 0.5, r, 0, Math.PI * 2);
          c.stroke();
        }
      }
      if (s.head) {
        c.fillStyle = '#8FB6FF';
        const r = fitText(c, s.head, { x: 50, y: 150, w: W - 100, h: 90 }, { id: 'quiz/v2/phone-head', family: 'Martian Mono', weight: 600, maxSize: 46, minSize: 16, upper: true, tracking: 0.08 });
        drawFitted(c, r);
        c.fillStyle = 'rgba(143,182,255,0.4)';
        c.fillRect(70, 262, W - 140, 3);
      }
      if (s.msg) {
        // the message in a speech bubble, filling as it arrives
        const bw = W - 80;
        const bh = 300;
        const by = H * 0.5 - bh / 2;
        c.fillStyle = 'rgba(61,123,255,0.92)';
        rrPath(c, 40, by, bw, bh, 48);
        c.fill();
        c.beginPath();
        c.moveTo(90, by + bh - 4);
        c.lineTo(70, by + bh + 50);
        c.lineTo(150, by + bh - 4);
        c.fill();
        c.fillStyle = '#FFFFFF';
        // fit the FULL word so the size never jumps while it types
        const full = V2.phoneMsg;
        const box = { x: 60, y: by + 20, w: bw - 40, h: bh - 40 };
        const rf = fitText(c, full, box, { id: 'quiz/v2/phone-msg', family: 'Big Shoulders Display', weight: 900, maxSize: 240, minSize: 40, upper: true, tracking: 0.04, align: 'left' });
        const r = { ...rf, lines: rf.lines.map((l) => ({ ...l, text: s.msg.toUpperCase() })) };
        drawFitted(c, r);
      }
      c.globalAlpha = 1;
    }
    this.screenTex.needsUpdate = true;
    this.screenMat.color.setScalar(0.35 + 1.5 * g);
  }
}

/** a soft smoothstep helper for callers */
export const ease = smooth;
