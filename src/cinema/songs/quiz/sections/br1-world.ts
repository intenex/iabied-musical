import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { QZ } from '../palette.ts';
import { BR1 } from '../copy.ts';
import { stdMat, physMat, showMats, Card, rr, type ShowMats } from './bonus-kit.ts';
import { canvas, texture } from '../../../heroes/hc-art.ts';

/**
 * THE BRIDGE'S EXHIBITS (builder D; br1 + br2 build one each): the experts'
 * panel desk in the dark studio, the hard spotlight in haze, the 2008
 * computer, the lab bench with its YEARS counter, the 2008 placard and the
 * clipping. All in metres on the stage (y = 0 the floor, +z the audience).
 *
 *   DESK      the panel desk's centre on the floor (it faces +z)
 *   CHAIN     where the protein string hangs (its hook) and where it folds
 *
 *   HazeCone          a raymarched light cone in haze (additive): set({ from, to, angle, color, amt, t })
 *   Expert            a faceless silhouette panellist (black velvet, rim-lit): pose(t, { nod, lean, turn })
 *   Computer2008      the beige tower, CRT and keyboard; screen(state) repaints its face
 *   LabBench          microscope, flasks, beaker; the drum counter: counter(value)
 *
 * The desk, the panellists, the computer and the bench live in br1-paper.ts's
 * PHOTO WORLD (they appear only as the newspaper's live halftone photos).
 */

export const DESK = {
  pos: new THREE.Vector3(0, 0, -1.7),
  w: 3.9,
  h: 0.78,
  d: 0.78,
  /** the three panellists' x along the desk */
  seats: [-1.25, 0, 1.25],
};
export const CHAIN = {
  hook: new THREE.Vector3(0.05, 6.4, -0.15),
  /** where the folded protein's centre sits after "AlphaFold!" */
  folded: new THREE.Vector3(0.05, 1.75, -0.15),
};

// ---------------------------------------------------------------- the light cone in haze
const CONE_VERT = /* glsl */ `
  varying vec3 vW;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CONE_FRAG = /* glsl */ `
  uniform vec3 uApex, uDir, uCol; uniform float uCos, uLen, uAmt, uTime, uFloor, uFall;
  varying vec3 vW;
  float h3(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x+p.y)*p.z); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){
    vec3 ro = cameraPosition; vec3 rd = normalize(vW - ro);
    // this fragment is the cone's far wall (BackSide): march from it back toward the camera, 28 steps over the
    // part of the ray that can lie inside the cone (works with the camera inside the beam, too)
    float tExit = length(vW - ro);
    float span = min(tExit - 0.2, uLen * 1.2);
    float acc = 0.0;
    float stepL = max(span, 0.01) / 28.0;
    float jit = h3(vec3(gl_FragCoord.xy, uTime * 60.0));
    for(int i = 0; i < 28; i++){
      float s = tExit - (float(i) + jit) * stepL;
      vec3 p = ro + rd * s;
      vec3 d = p - uApex; float along = dot(d, uDir);
      if(along <= 0.0 || along > uLen) continue;
      if(p.y < uFloor) continue;
      float c = along / length(d);
      float edge = smoothstep(uCos, mix(uCos, 1.0, 0.35), c);
      float haze = 0.55 + 0.9 * n3(p * 1.7 + vec3(0.0, -uTime * 0.18, uTime * 0.07)) * n3(p * 0.6 - vec3(uTime*0.05));
      // never fog the lens
      float near = smoothstep(0.4, 1.6, s);
      acc += edge * haze * near / (1.0 + along * along * uFall);
    }
    acc *= stepL;
    gl_FragColor = vec4(uCol * acc * uAmt, 1.0);
  }`;

export class HazeCone {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor() {
    const g = new THREE.ConeGeometry(1, 1, 48, 1, true);
    // apex at the origin, opening along -y, unit length
    g.translate(0, -0.5, 0);
    g.rotateX(Math.PI);
    g.translate(0, 0, 0);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: CONE_VERT,
      fragmentShader: CONE_FRAG,
      uniforms: {
        uApex: { value: new THREE.Vector3() },
        uDir: { value: new THREE.Vector3(0, -1, 0) },
        uCol: { value: new THREE.Color(1, 0.95, 0.85) },
        uCos: { value: 0.95 },
        uLen: { value: 10 },
        uAmt: { value: 0.05 },
        uTime: { value: 0 },
        uFloor: { value: 0 },
        uFall: { value: 0.02 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  set(p: { from: THREE.Vector3; to: THREE.Vector3; angle: number; color?: THREE.ColorRepresentation; amt: number; t: number; floor?: number; fall?: number }) {
    const d = p.to.clone().sub(p.from);
    const L = d.length() * 1.25;
    const dir = d.normalize();
    this.mesh.position.copy(p.from);
    // the cone geometry opens along +y after the flip above; point it along dir
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const r = Math.tan(p.angle) * L;
    this.mesh.scale.set(r, L, r);
    const u = this.mat.uniforms;
    u.uApex.value.copy(p.from);
    u.uDir.value.copy(dir);
    u.uCos.value = Math.cos(p.angle);
    u.uLen.value = L;
    u.uAmt.value = p.amt;
    u.uTime.value = p.t;
    u.uFloor.value = p.floor ?? 0;
    u.uFall.value = p.fall ?? 0.02;
    if (p.color !== undefined) u.uCol.value.set(p.color as THREE.ColorRepresentation);
    this.mesh.visible = p.amt > 0.0005;
  }
}

// ---------------------------------------------------------------- a faceless panellist
export class Expert {
  readonly group = new THREE.Group();
  private upper = new THREE.Group();
  private head = new THREE.Group();
  constructor(cin: Cinema, kind: 0 | 1 | 2, velvet: THREE.Material) {
    this.group.add(this.upper);
    // the torso: a suit bust (lathe), wide shoulders, a collar
    const prof: THREE.Vector2[] = [];
    const pts: [number, number][] = [
      [0.0, -0.05],
      [0.17, -0.05],
      [0.185, 0.12],
      [0.205, 0.3],
      [0.215, 0.42],
      [0.19, 0.5],
      [0.12, 0.555],
      [0.075, 0.58],
      [0.06, 0.6],
      [0.0, 0.6],
    ];
    for (const [r, y] of pts) prof.push(new THREE.Vector2(r, y));
    const torsoG = new THREE.LatheGeometry(prof, 32);
    torsoG.scale(1.55, 1, 0.82);
    const torso = new THREE.Mesh(torsoG, velvet);
    torso.castShadow = true;
    this.upper.add(torso);
    // the neck and the head (an egg; ears; three different heads: bun, glasses, bald)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 16), velvet);
    neck.position.y = 0.63;
    this.upper.add(neck);
    this.head.position.y = 0.76;
    this.upper.add(this.head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), velvet);
    skull.scale.set(0.098, 0.125, 0.112);
    skull.castShadow = true;
    this.head.add(skull);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), velvet);
    jaw.scale.set(0.078, 0.07, 0.085);
    jaw.position.set(0, -0.06, 0.02);
    this.head.add(jaw);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 10), velvet);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, -0.005, 0.12);
    this.head.add(nose);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), velvet);
      ear.scale.set(0.014, 0.03, 0.022);
      ear.position.set(s * (kind === 2 ? 0.104 : 0.098), -0.005, -0.005);
      this.head.add(ear);
    }
    if (kind === 0) {
      // a bun on top
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), velvet);
      bun.position.set(0, 0.1, -0.06);
      this.head.add(bun);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), velvet);
      hair.scale.set(0.106, 0.122, 0.118);
      hair.position.set(0, 0.012, -0.008);
      this.head.add(hair);
    } else if (kind === 1) {
      // horn-rims and a side part: the frames stand proud of the silhouette
      const rimMat = velvet;
      for (const s of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 18), rimMat);
        lens.position.set(s * 0.042, 0.01, 0.112);
        this.head.add(lens);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.11), rimMat);
        arm.position.set(s * 0.085, 0.015, 0.06);
        this.head.add(arm);
      }
      const hair = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), velvet);
      hair.scale.set(0.104, 0.11, 0.115);
      hair.position.set(0.006, 0.03, -0.01);
      this.head.add(hair);
    }
    // arms down to the desk, forearms resting on it, hands clasped
    for (const s of [-1, 1]) {
      const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 6, 12), velvet);
      up.position.set(s * 0.27, 0.32, 0.06);
      up.rotation.set(-0.5, 0, s * 0.12);
      up.castShadow = true;
      this.upper.add(up);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.24, 6, 12), velvet);
      fore.position.set(s * 0.16, 0.13, 0.3);
      fore.rotation.set(Math.PI / 2 - 0.15, 0, s * -0.9);
      fore.castShadow = true;
      this.upper.add(fore);
    }
    const hands = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), velvet);
    hands.scale.set(0.09, 0.05, 0.07);
    hands.position.set(0, 0.11, 0.42);
    this.upper.add(hands);
    void cin;
  }
  /** nod: a head bob (0..1 drives one nod); lean forward (rad); turn the head (rad) */
  pose(o: { nod?: number; lean?: number; turn?: number; shake?: number }) {
    this.upper.rotation.x = o.lean ?? 0;
    this.head.rotation.x = 0.25 * Math.sin(Math.PI * clamp01(o.nod ?? 0));
    this.head.rotation.y = (o.turn ?? 0) + 0.25 * Math.sin((o.shake ?? 0) * Math.PI * 4) * Math.sin(Math.PI * clamp01(o.shake ?? 0));
  }
}

// ---------------------------------------------------------------- the 2008 computer
export interface ScreenState {
  /** 0 = idle, 1 = predicting */
  mode: number;
  pct: string;
  /** the progress bar's filled fraction (shown, exaggerated to stay visible: a sliver) */
  bar: number;
  /** spinner phase */
  spin: number;
}
export class Computer2008 {
  readonly group = new THREE.Group();
  readonly screen: Card;
  private st: ScreenState = { mode: 0, pct: '0.0000', bar: 0, spin: 0 };
  /** the screen's centre and normal (local), for cameras */
  readonly screenLocal = new THREE.Vector3();
  constructor(cin: Cinema, M: ShowMats) {
    const beige = M.beige;
    const darkBeige = stdMat(cin, { color: '#B7AB8C', roughness: 0.6 });
    // the CRT: a deep box tapering back, a bezel round the glass
    const crt = new THREE.Group();
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.07), beige);
    front.position.set(0, 0.31, 0.0);
    crt.add(front);
    const backG = new THREE.CylinderGeometry(0.3, 0.17, 0.34, 4, 1);
    backG.rotateY(Math.PI / 4);
    backG.rotateX(Math.PI / 2);
    backG.scale(1.0, 0.86, 1);
    const back = new THREE.Mesh(backG, darkBeige);
    back.position.set(0, 0.3, -0.2);
    crt.add(back);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.06, 24), darkBeige);
    foot.position.set(0, 0.03, -0.08);
    crt.add(foot);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), darkBeige);
    neck.position.set(0, 0.09, -0.08);
    crt.add(neck);
    // the screen face: a slightly bowed glass with a live canvas
    this.screen = new Card(cin, { w: 0.37, h: 0.29, px: 1800, depth: 0.004, emissive: 1.25, rough: 0.25, env: 0.4, round: 0.08, paint: (c, W, H) => this.paint(c, W, H) });
    this.screen.set({ pos: new THREE.Vector3(0, 0.315, 0.037) });
    crt.add(this.screen.group);
    this.screenLocal.set(0, 0.315, 0.04);
    // a power LED and a badge strip (no brand)
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7CFF6A').multiplyScalar(2) }));
    led.position.set(0.19, 0.13, 0.037);
    crt.add(led);
    this.group.add(crt);
    // the tower beside it
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.44, 0.44), beige);
    tower.position.set(0.42, 0.22, -0.05);
    this.group.add(tower);
    for (let i = 0; i < 3; i++) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.01), darkBeige);
      bay.position.set(0.42, 0.37 - i * 0.055, 0.175);
      this.group.add(bay);
    }
    const tled = led.clone();
    tled.position.set(0.47, 0.08, 0.175);
    this.group.add(tled);
    // the keyboard and mouse
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.025, 0.16), beige);
    kb.position.set(-0.02, 0.0125, 0.24);
    kb.rotation.x = 0.06;
    this.group.add(kb);
    const keyG = new THREE.BoxGeometry(0.022, 0.012, 0.022);
    const keys = new THREE.InstancedMesh(keyG, darkBeige, 15 * 5);
    let k = 0;
    const m4 = new THREE.Matrix4();
    for (let r = 0; r < 5; r++)
      for (let cI = 0; cI < 15; cI++) {
        m4.makeTranslation(-0.02 - 0.19 + cI * 0.027, 0.03 + r * 0.0018, 0.18 + r * 0.027);
        keys.setMatrixAt(k++, m4);
      }
    this.group.add(keys);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), beige);
    mouse.scale.set(1, 0.45, 1.5);
    mouse.position.set(0.3, 0.012, 0.26);
    this.group.add(mouse);
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
  }
  paint(c: CanvasRenderingContext2D, W: number, H: number) {
    // a 2008 desktop dialog: grey window, blue title bar, a progress bar
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1B2E55');
    g.addColorStop(1, '#0E1830');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const s = this.st;
    const win = { x: W * 0.07, y: H * 0.12, w: W * 0.86, h: H * 0.76 };
    c.fillStyle = '#D8D4CC';
    c.fillRect(win.x, win.y, win.w, win.h);
    c.fillStyle = '#2D57B8';
    c.fillRect(win.x, win.y, win.w, win.h * 0.17);
    c.fillStyle = '#FFFFFF';
    drawFitted(c, fitText(c, BR1.screen.title, { x: win.x + 6, y: win.y, w: win.w * 0.8, h: win.h * 0.17 }, { minSize: 8, id: 'quiz/br1/screen-title', family: 'Inter Tight', weight: 700, maxSize: 90, align: 'left', upper: true }));
    c.fillStyle = '#1A1A1A';
    drawFitted(c, fitText(c, BR1.screen.status, { x: win.x + win.w * 0.06, y: win.y + win.h * 0.22, w: win.w * 0.88, h: win.h * 0.2 }, { minSize: 8, id: 'quiz/br1/screen-status', family: 'Inter Tight', weight: 600, maxSize: 90, align: 'left' }));
    // the bar
    const bx = win.x + win.w * 0.06;
    const by = win.y + win.h * 0.48;
    const bw = win.w * 0.88;
    const bh = win.h * 0.16;
    c.fillStyle = '#FFFFFF';
    c.fillRect(bx, by, bw, bh);
    c.strokeStyle = '#6A6A6A';
    c.lineWidth = 4;
    c.strokeRect(bx, by, bw, bh);
    c.fillStyle = '#3BB54A';
    c.fillRect(bx + 3, by + 3, Math.max(0, (bw - 6) * s.bar), bh - 6);
    c.fillStyle = '#1A1A1A';
    drawFitted(c, fitText(c, BR1.screen.pct(s.pct), { x: win.x + win.w * 0.06, y: win.y + win.h * 0.68, w: win.w * 0.88, h: win.h * 0.26 }, { minSize: 8, id: 'quiz/br1/screen-pct', family: 'Martian Mono', weight: 500, maxSize: 110, align: 'left' }));
    // the wait cursor: an hourglass
    if (s.mode > 0) {
      const cx = win.x + win.w * 0.85;
      const cy = win.y + win.h * 0.32;
      const r = H * 0.05;
      c.save();
      c.translate(cx, cy);
      c.rotate(s.spin);
      c.fillStyle = '#1A1A1A';
      c.beginPath();
      c.moveTo(-r, -r);
      c.lineTo(r, -r);
      c.lineTo(-r, r);
      c.lineTo(r, r);
      c.closePath();
      c.fill();
      c.restore();
    }
    // scanlines and the CRT's vignette
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 2);
    const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
  }
  /** change the screen (call from prepare(): it repaints only when the state changes) */
  setScreen(s: ScreenState) {
    const a = this.st;
    if (a.mode === s.mode && a.pct === s.pct && Math.abs(a.bar - s.bar) < 1e-4 && Math.abs(a.spin - s.spin) < 0.05) return;
    this.st = { ...s };
    this.screen.repaint();
  }
}

// ---------------------------------------------------------------- the lab bench and its YEARS counter
const DIGITS = '0123456789';
export class LabBench {
  readonly group = new THREE.Group();
  private drums: THREE.Mesh[] = [];
  readonly plate: Card;
  /** the counter's face centre (local), for cameras */
  readonly counterLocal = new THREE.Vector3(0.12, 0.2, 0.1);
  constructor(cin: Cinema, M: ShowMats) {
    const glass = physMat(cin, { color: '#E8F0F2', roughness: 0.04, transparent: true, opacity: 0.22, env: 1.6, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
    const rim = physMat(cin, { color: '#F4F8F8', roughness: 0.1, transparent: true, opacity: 0.55, env: 1.4, depthWrite: false });
    const lathe = (pts: [number, number][], mat: THREE.Material) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40), mat);
    // an Erlenmeyer flask, a round-bottom flask on a ring, a tall beaker
    const erl = lathe([[0.0, 0.0], [0.075, 0.0], [0.08, 0.01], [0.072, 0.05], [0.03, 0.15], [0.022, 0.2], [0.022, 0.24], [0.026, 0.245]], glass);
    erl.position.set(-0.55, 0, 0.12);
    this.group.add(erl);
    const erlRim = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.004, 6, 24), rim);
    erlRim.rotation.x = Math.PI / 2;
    erlRim.position.set(-0.55, 0.245, 0.12);
    this.group.add(erlRim);
    const beaker = lathe([[0.0, 0.0], [0.055, 0.0], [0.058, 0.005], [0.058, 0.2], [0.064, 0.21]], glass);
    beaker.position.set(-0.32, 0, -0.05);
    this.group.add(beaker);
    const bRim = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.004, 6, 28), rim);
    bRim.rotation.x = Math.PI / 2;
    bRim.position.set(-0.32, 0.208, -0.05);
    this.group.add(bRim);
    // graduation marks on the beaker
    for (let i = 1; i < 6; i++) {
      const g = new THREE.Mesh(new THREE.TorusGeometry(0.0585, 0.0012, 4, 20, 0.9), rim);
      g.rotation.set(Math.PI / 2, 0, 1.0);
      g.position.set(-0.32, i * 0.032, -0.05);
      this.group.add(g);
    }
    // the microscope: black enamel and brass
    const scope = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.2), M.black);
    base.position.y = 0.0125;
    scope.add(base);
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 10, 24, Math.PI * 0.9), M.black);
    arm.rotation.set(0, Math.PI / 2, 0.1);
    arm.position.set(0, 0.14, -0.05);
    scope.add(arm);
    const stage = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.12), M.black);
    stage.position.set(0, 0.11, 0.02);
    scope.add(stage);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 20), M.brass);
    tube.position.set(0, 0.26, 0.04);
    tube.rotation.x = -0.35;
    scope.add(tube);
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.06, 16), M.black);
    eye.position.set(0, 0.37, 0.0);
    eye.rotation.x = -0.35;
    scope.add(eye);
    const obj = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.04, 12), M.brass);
    obj.position.set(0, 0.15, 0.075);
    scope.add(obj);
    scope.position.set(-0.85, 0, -0.02);
    scope.rotation.y = 0.5;
    this.group.add(scope);
    // the drum counter: a brass box, four number drums behind a window, its plate
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.17, 0.16), M.brass);
    // (sweep 7: its bottom on the bench; it stood 4.5 cm above it, the face, drums and plate with it)
    box.position.set(0.12, 0.085, 0.0);
    this.group.add(box);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.01), M.black);
    face.position.set(0.12, 0.105, 0.081);
    this.group.add(face);
    const [dc, dx] = canvas(256, 2560);
    dx.fillStyle = '#F3E7CF';
    dx.fillRect(0, 0, 256, 2560);
    dx.fillStyle = '#16120E';
    for (let i = 0; i < 10; i++) {
      // a cell is the drum's width (7.5 cm) by a tenth of its round (3.1 cm): the digit sits in a box of the arc's aspect
      // so it isn't stretched across the drum (sweep 7)
      const r = fitText(dx, DIGITS[i], { x: 128 - 60, y: i * 256, w: 120, h: 256 }, { minSize: 8, id: 'quiz/br1/counter-digit', family: 'Big Shoulders Display', weight: 900, maxSize: 230 });
      drawFitted(dx, r);
    }
    const dtex = texture(dc, true);
    const drumMat = stdMat(cin, { map: dtex, roughness: 0.5, emissive: new THREE.Color(1, 1, 1), emissiveMap: dtex, emissiveIntensity: 0.12 });
    for (let i = 0; i < 4; i++) {
      const g = new THREE.CylinderGeometry(0.05, 0.05, 0.075, 40, 1, true);
      g.rotateZ(Math.PI / 2);
      // map the 10 digits round the drum: v along the circumference
      const uv = g.attributes.uv as THREE.BufferAttribute;
      // (u runs along the drum from its right end after the turn, so it is flipped: the digits read unmirrored from the front)
      for (let j = 0; j < uv.count; j++) uv.setXY(j, 1 - uv.getY(j), uv.getX(j));
      const d = new THREE.Mesh(g, drumMat);
      d.position.set(0.12 - 0.135 + i * 0.09, 0.105, 0.04);
      this.group.add(d);
      this.drums.push(d);
    }
    this.plate = new Card(cin, {
      w: 0.42,
      h: 0.05,
      px: 2400,
      depth: 0.004,
      rough: 0.4,
      metal: 0.3,
      emissive: 0.15,
      paint: (c, W, H) => {
        c.fillStyle = '#16120E';
        c.fillRect(0, 0, W, H);
        c.fillStyle = QZ.cream;
        drawFitted(c, fitText(c, BR1.counter.label, { x: 0, y: 0, w: W, h: H }, { minSize: 8, id: 'quiz/br1/counter-label', family: 'Big Shoulders Display', weight: 800, maxSize: 200, upper: true, padding: Math.round(H * 0.18) }));
      },
    });
    this.plate.set({ pos: new THREE.Vector3(0.12, 0.03, 0.081) });
    this.group.add(this.plate.group);
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material !== glass && (o as THREE.Mesh).material !== rim) (o as THREE.Mesh).castShadow = true;
    });
  }
  /** the counter's value (fractional: the wheels rolling, odometer style) */
  counter(v: number) {
    for (let i = 0; i < 4; i++) {
      const place = Math.pow(10, 3 - i);
      const raw = v / place;
      // odometer: a wheel only turns while every wheel to its right rolls from 9 to 0
      const lower = v % place;
      const roll = place > 1 ? clamp01((lower - (place - 1)) / 1) : 0;
      const val = Math.floor(raw) % 10 + (place > 1 ? roll : raw - Math.floor(raw));
      // digit d's cell is centred at a tenth (9.5 - d) of the round; it faces the front (+z) when the drum turns by that much
      this.drums[i].rotation.x = ((9.5 - val) / 10) * Math.PI * 2;
    }
  }
}

/** the desk nameplate: a black wedge with a brass plate engraved EXPERT */
export function nameplate(cin: Cinema, M: ShowMats) {
  const g = new THREE.Group();
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-0.06, 0);
  wedgeShape.lineTo(0.06, 0);
  wedgeShape.lineTo(0.0, 0.1);
  wedgeShape.closePath();
  const wg = new THREE.ExtrudeGeometry(wedgeShape, { depth: 0.36, bevelEnabled: false });
  wg.translate(0, 0, -0.18);
  wg.rotateY(Math.PI / 2);
  const wedge = new THREE.Mesh(wg, M.black);
  wedge.castShadow = true;
  g.add(wedge);
  const plate = new Card(cin, {
    w: 0.34,
    h: 0.085,
    px: 2400,
    depth: 0.003,
    rough: 0.32,
    metal: 0.85,
    edge: M.brass,
    emissive: 0.02,
    paint: (c, W, H) => {
      const gr = c.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#E2BE6E');
      gr.addColorStop(0.5, '#B98A3A');
      gr.addColorStop(1, '#8A6426');
      c.fillStyle = gr;
      c.fillRect(0, 0, W, H);
      c.strokeStyle = '#5A3E14';
      c.lineWidth = H * 0.04;
      rr(c, H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16, H * 0.08);
      c.stroke();
      c.fillStyle = '#1A1208';
      drawFitted(c, fitText(c, BR1.nameplate, { x: 0, y: 0, w: W, h: H }, { minSize: 8, id: 'quiz/br1/nameplate', family: 'Big Shoulders Display', weight: 900, maxSize: 260, upper: true, tracking: 0.12, padding: Math.round(H * 0.2) }));
    },
  });
  // on the wedge's sloped front face (toward +z)
  plate.set({ pos: new THREE.Vector3(0, 0.05, 0.031), pitch: -Math.atan2(0.06, 0.1) });
  g.add(plate.group);
  return g;
}

