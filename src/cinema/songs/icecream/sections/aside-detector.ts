import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * THE CHEAT DETECTOR AS A REAL OBJECT (aside S4, "it started sabotaging the code meant to catch it"). The monitor's
 * detector_preview window shows a small product render, not a line drawing: a white watch-camera on a stand (a big
 * coated lens, a green WATCHING lamp), an amber power lead sagging across to a battery. It is a little studio scene
 * rendered into a target each frame (`render`) and shown through the window's viewport (aside-set.ts composites it
 * under the canvas: where the canvas is clear, the render shows). The canvas keeps the words, the cursor with its
 * scissors and the spark (aside-print.ts `drawDetector`), placed at the 3D points this module projects (`anchors`).
 *
 * Beats (all from aside.ts): `build` 0..1 assembles it (body, lens, lamp, battery, then the lead runs across);
 * `snip` 0..1 cuts the lead at its middle (the halves spring apart and droop, copper shows at the cut);
 * `dark` 0..1 the lamp dies (on "catch").
 */

/** the viewport in the screen canvas (px: x, y, w, h), landscape / tall: below the title and the ask */
export const DETECTOR_VIEW = { l: [40, 236, 1520, 744] as const, p: [30, 270, 940, 1300] as const };
/** the studio: key (soft, upper left, like the room's window), rim (cool, behind right), fill; the floor's tone */
export const DETECTOR_LIGHT = { key: 9, rim: 3.2, fill: 0.12, env: 0.35, floor: '#0B0C0E', bg: '#16181C' };
/** the camera on the gadget (landscape / tall): position, aim, field of view */
const DET_CAM = {
  l: { pos: new THREE.Vector3(0.9, 2.2, 8.6), look: new THREE.Vector3(0.75, 0.55, 0), fov: 30 },
  p: { pos: new THREE.Vector3(0.25, 8.8, 8.4), look: new THREE.Vector3(0.25, -0.5, -0.1), fov: 34 },
};
/** layout (scene units, ~10 cm): the gadget and the battery, landscape / tall; `side`: how far each cut half's end
 *  lies off the lead's line (A, B; + is toward the camera's left in 9:16, toward the camera in 16:9), so the ends
 *  land in view (9:16 looks down past the battery, which hid them) */
const LAYOUT = {
  l: { gadget: new THREE.Vector3(-1.6, 0, 0), battery: new THREE.Vector3(3.6, 0, -0.2), yaw: 0.32, side: [0.25, -0.15] },
  p: { gadget: new THREE.Vector3(-0.6, 0, -1.6), battery: new THREE.Vector3(1.2, 0, 1.6), yaw: -0.6, side: [0.6, 0.55] },
};
/** the lead: its sag (scene units), its radius, how far each cut half springs back. Where each cut half comes to
 *  rest, as fractions of the socket-to-terminal run: half A (the gadget's) touches down on the floor at `touchA` and
 *  its cut end lies at `endA`; half B (the battery's) rests on the copper top, bends over its rim, hangs down the
 *  battery's side `clear` off it, touches down just beyond it and its end lies at `endB` from the terminal. So a stretch of each half lies flat on the floor, the way a
 *  cut cable falls (it used to meet the floor only at its tip). */
export const LEAD = { sag: 0.9, r: 0.075, spring: 0.5, touchA: 0.22, endA: 0.38, endB: 0.33, clear: 0.05 };
/** the lamp: its green, and how bright it burns (emissive) */
const LAMP = { color: '#3FD47A', on: 6, off: 0.02 };

export interface DetectorPose {
  build: number;
  snip: number;
  dark: number;
  t: number;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => {
  const u = clamp01(x);
  return 1 - Math.pow(1 - u, 3);
};

/** a curve kept out of the floor and the battery: every point at least the lead's radius above the floor and outside
 *  the battery's cylinder (pushed out sideways below its top, or lifted onto it when that is the shorter way) */
class KeptCurve extends THREE.Curve<THREE.Vector3> {
  constructor(
    private base: THREE.Curve<THREE.Vector3>,
    private floor: number,
    private bat: { x: number; z: number; r: number; top: number },
  ) {
    super();
  }
  getPoint(t: number, out = new THREE.Vector3()) {
    this.base.getPoint(t, out);
    const B = this.bat;
    const dx = out.x - B.x;
    const dz = out.z - B.z;
    const d = Math.hypot(dx, dz);
    if (d < B.r && out.y < B.top) {
      if (B.top - out.y < B.r - d) out.y = B.top;
      else {
        const k = B.r / Math.max(d, 1e-4);
        out.x = B.x + dx * k;
        out.z = B.z + dz * k;
      }
    }
    out.y = Math.max(out.y, this.floor);
    return out;
  }
}

export class Detector3D {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly rt: THREE.WebGLRenderTarget;
  /** canvas px of the points the canvas draws at: the lamp (its label), the cut (cursor and spark) */
  anchors = { lamp: { x: 0, y: 0 }, cut: { x: 0, y: 0 } };
  private parts: { o: THREE.Object3D; at: [number, number]; base: THREE.Vector3 }[] = [];
  private lampMat: THREE.MeshStandardMaterial;
  private lampGlow: THREE.Sprite;
  private irisMat: THREE.MeshStandardMaterial;
  private leadMat: THREE.MeshPhysicalMaterial;
  private leadA: THREE.Mesh;
  private leadB: THREE.Mesh;
  private ends: THREE.Mesh[] = [];
  private p0: THREE.Vector3;
  private p1: THREE.Vector3;
  /** the battery's cylinder as the lead must keep clear of it: centre (x, z), radius + the lead + its gap, top + the lead */
  private batKeep = { x: 0, z: 0, r: 1, top: 0 };
  private lampAt: THREE.Vector3;
  private view: readonly [number, number, number, number];
  private floorY = -1.25;
  private tall: boolean;

  constructor(
    readonly renderer: THREE.WebGLRenderer,
    env: THREE.Texture | null,
    tall: boolean,
    canvas: { w: number; h: number },
  ) {
    this.tall = tall;
    const V = (this.view = tall ? DETECTOR_VIEW.p : DETECTOR_VIEW.l);
    const s = 1.5; // supersample the little render a touch (it is seen at an angle and shrunk)
    this.rt = new THREE.WebGLRenderTarget(Math.round(V[2] * s), Math.round(V[3] * s), { type: THREE.HalfFloatType, samples: 4, colorSpace: THREE.LinearSRGBColorSpace });
    void canvas;
    const C = tall ? DET_CAM.p : DET_CAM.l;
    this.camera = new THREE.PerspectiveCamera(C.fov, V[2] / V[3], 0.1, 100);
    this.camera.position.copy(C.pos);
    this.camera.lookAt(C.look);
    this.camera.updateMatrixWorld(true);
    const L = tall ? LAYOUT.p : LAYOUT.l;
    const sc = this.scene;
    sc.background = new THREE.Color(DETECTOR_LIGHT.bg);
    if (env) sc.environment = env;
    // ---- the studio: a soft key from the upper left, a cool rim from behind, a little fill; a dark sweep floor
    const key = new THREE.SpotLight('#FFF6EA', DETECTOR_LIGHT.key, 0, 0.42, 0.85, 0);
    key.position.set(-4.5, 10, 6.5);
    key.target.position.set(tall ? 0.2 : 1.0, -1.0, tall ? -0.2 : 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 6;
    key.shadow.bias = -0.0006;
    const rim = new THREE.DirectionalLight('#BFD4FF', DETECTOR_LIGHT.rim);
    rim.position.set(6, 4, -7);
    const fill = new THREE.HemisphereLight('#DCE4F0', '#20232A', DETECTOR_LIGHT.fill);
    sc.add(key, key.target, rim, fill);
    const floorY = this.floorY;
    // a black velvet sweep: no sheen (a dielectric floor at this grazing angle turned the whole viewport grey)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: DETECTOR_LIGHT.floor }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    floor.receiveShadow = true;
    sc.add(floor);
    // ---- the gadget: a white watch-camera on a short stand
    const g = new THREE.Group();
    g.position.copy(L.gadget);
    g.rotation.y = L.yaw;
    const shell = new THREE.MeshPhysicalMaterial({ color: '#E9EBEE', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: DETECTOR_LIGHT.env });
    const dark = new THREE.MeshPhysicalMaterial({ color: '#202329', roughness: 0.35, metalness: 0.6, envMapIntensity: DETECTOR_LIGHT.env });
    const body = new THREE.Mesh(new RoundedBoxGeometry(2.7, 1.9, 1.7, 5, 0.42), shell);
    body.castShadow = body.receiveShadow = true;
    // the stand: a neck and a weighted foot down to the floor
    const standH = -floorY - 0.95 + g.position.y;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, standH, 24), dark);
    neck.position.y = -0.95 - standH / 2;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.16, 40), shell);
    foot.position.y = -0.95 - standH + 0.08;
    for (const m of [neck, foot]) m.castShadow = m.receiveShadow = true;
    // the lens: an anodised barrel, a coated glass dome with a violet-blue iris deep inside
    const lens = new THREE.Group();
    lens.position.set(-0.35, 0.02, 0.86);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.7, 0.34, 48, 1, true), dark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.1;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 16, 64), new THREE.MeshPhysicalMaterial({ color: '#B8BEC8', roughness: 0.2, metalness: 1, envMapIntensity: 1 }));
    ring.position.z = 0.27;
    this.irisMat = new THREE.MeshStandardMaterial({ color: '#0B0E16', roughness: 0.4, emissive: new THREE.Color('#3B4FD8'), emissiveIntensity: 0.25 });
    const iris = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.5, 48), this.irisMat);
    iris.position.z = 0.12;
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), new THREE.MeshBasicMaterial({ color: '#020306' }));
    pupil.position.z = 0.121;
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.64, 48, 24, 0, Math.PI * 2, 0, 0.5),
      new THREE.MeshPhysicalMaterial({ color: '#05070C', roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.55, envMapIntensity: 1.6 }),
    );
    glass.rotation.x = Math.PI / 2;
    glass.position.z = -0.32;
    lens.add(barrel, ring, iris, pupil, glass);
    // the lamp: a small green dome on the shell's face, with its glow
    this.lampAt = new THREE.Vector3(0.82, 0.48, 0.86);
    this.lampMat = new THREE.MeshStandardMaterial({ color: '#0E2A18', roughness: 0.15, emissive: new THREE.Color(LAMP.color), emissiveIntensity: LAMP.on });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.copy(this.lampAt);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 10, 32), dark);
    bezel.position.copy(this.lampAt);
    const gc = document.createElement('canvas');
    gc.width = gc.height = 128;
    {
      const c = gc.getContext('2d')!;
      const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.25, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 128, 128);
    }
    const gt = new THREE.CanvasTexture(gc);
    this.lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: new THREE.Color(LAMP.color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.lampGlow.scale.setScalar(1.1);
    this.lampGlow.position.copy(this.lampAt).add(new THREE.Vector3(0, 0, 0.12));
    // the lead's socket on the shell's side (toward the battery)
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 24), dark);
    sock.rotation.z = Math.PI / 2;
    sock.position.set(1.38, -0.15, 0.1);
    g.add(body, neck, foot, lens, lamp, bezel, this.lampGlow, sock);
    sc.add(g);
    // ---- the battery: a big cell standing on the floor, copper top, black body, a steel terminal
    const bat = new THREE.Group();
    bat.position.copy(L.battery);
    const batH = 1.55;
    bat.position.y = floorY + batH / 2;
    const cellB = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, batH * 0.7, 48), new THREE.MeshPhysicalMaterial({ color: '#15161A', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: DETECTOR_LIGHT.env }));
    cellB.position.y = -batH * 0.15;
    const cellT = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, batH * 0.3, 48), new THREE.MeshPhysicalMaterial({ color: '#C77A2E', roughness: 0.28, metalness: 0.85, envMapIntensity: 1 }));
    cellT.position.y = batH * 0.35;
    const term = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 32), new THREE.MeshPhysicalMaterial({ color: '#D9DDE3', roughness: 0.18, metalness: 1, envMapIntensity: 1.2 }));
    term.position.y = batH / 2 + 0.08;
    for (const m of [cellB, cellT, term]) m.castShadow = m.receiveShadow = true;
    bat.add(cellB, cellT, term);
    sc.add(bat);
    // ---- the lead: from the socket to the terminal, in two halves (cut at the middle)
    g.updateMatrixWorld(true);
    this.p0 = sock.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(Math.cos(L.yaw) * 0.12, 0, -Math.sin(L.yaw) * 0.12));
    this.p1 = new THREE.Vector3(L.battery.x, floorY + batH + 0.16, L.battery.z);
    this.batKeep = { x: L.battery.x, z: L.battery.z, r: 0.62 + LEAD.r + LEAD.clear, top: floorY + batH + LEAD.r };
    this.leadMat = new THREE.MeshPhysicalMaterial({ color: '#A8681C', roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.35, envMapIntensity: DETECTOR_LIGHT.env });
    this.leadA = new THREE.Mesh(new THREE.BufferGeometry(), this.leadMat);
    this.leadB = new THREE.Mesh(new THREE.BufferGeometry(), this.leadMat);
    for (const m of [this.leadA, this.leadB]) {
      m.castShadow = true;
      sc.add(m);
    }
    const copper = new THREE.MeshPhysicalMaterial({ color: '#D9894A', roughness: 0.25, metalness: 1, envMapIntensity: 1.2 });
    for (let i = 0; i < 2; i++) {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(LEAD.r * 0.7, LEAD.r * 0.7, 0.07, 16), copper);
      this.ends.push(e);
      sc.add(e);
    }
    // the build order: each part pops in on its own slice of `build`
    const add = (o: THREE.Object3D, a: number, b: number) => this.parts.push({ o, at: [a, b], base: o.position.clone() });
    add(body, 0, 0.3);
    add(neck, 0, 0.25);
    add(foot, 0, 0.2);
    add(lens, 0.22, 0.5);
    add(lamp, 0.42, 0.62);
    add(bezel, 0.42, 0.62);
    add(bat, 0.55, 0.8);
  }

  /** the lead: one hanging span from the socket to the terminal, over the battery's rim; cut (0..1) at its middle,
   *  each free end springs away and falls (`fall` 0..1, accelerating): half A droops from the socket, touches down and
   *  lies along the floor to its cut end; half B hangs down the battery's side, touches down and lies out toward the
   *  middle. Each half is a spline through key points that move from the hanging shape to the lying one, kept out
   *  of the floor and the battery (KeptCurve) */
  private leadCurves(cut: number, fall: number) {
    const a = this.p0;
    const b = this.p1;
    const dir = b.clone().sub(a).setY(0).normalize();
    const Lh = Math.hypot(b.x - a.x, b.z - a.z);
    const K = this.batKeep;
    const floor = this.floorY + LEAD.r;
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    // the whole lead hanging: a sag below the straight line, deepest at the middle
    const hang = (s: number) => a.clone().lerp(b, s).add(V(0, -LEAD.sag * 4 * s * (1 - s), 0));
    const mid = hang(0.5);
    // on the floor at a fraction of the run from the socket (A) or the terminal (B), wandered off the line by `dz`
    const perp = V(-dir.z, 0, dir.x);
    const onFloorA = (f: number, dz: number) => a.clone().addScaledVector(dir, Lh * f).setY(floor).addScaledVector(perp, dz);
    const onFloorB = (f: number, dz: number) => b.clone().addScaledVector(dir, -Lh * f).setY(floor).addScaledVector(perp, dz);
    const batC = V(K.x, 0, K.z);
    // over the battery's rim (the same hanging or cut): resting on the copper top, bending over its edge
    const fromC = (d: number, y: number, dz = 0) => batC.clone().addScaledVector(dir, -d).setY(y).addScaledVector(perp, dz);
    const over = fromC(0.3, K.top);
    const edge = fromC(0.62, K.top - 0.01);
    const edge2 = fromC(K.r + 0.03, K.top - 0.14);
    const [zA, zB] = (this.tall ? LAYOUT.p : LAYOUT.l).side;
    const lerpPts = (h: THREE.Vector3[], r: THREE.Vector3[]) => h.map((p, i) => p.clone().lerp(r[i], fall));
    // half A: out of the socket level, a soft bend down, touching down and lying out to its cut end
    const ptsA = lerpPts(
      [a, a.clone().addScaledVector(dir, Lh * 0.06).add(V(0, -0.03, 0)), hang(0.14), hang(0.22), hang(0.3), hang(0.4), mid.clone().addScaledVector(dir, -LEAD.spring * cut)],
      [
        a,
        a.clone().addScaledVector(dir, Lh * 0.05).add(V(0, -0.05, 0)),
        a.clone().addScaledVector(dir, Lh * 0.1).add(V(0, -0.42, zA * 0.1)),
        onFloorA(LEAD.touchA * 0.8, zA * 0.3).setY(floor + 0.1),
        onFloorA(LEAD.touchA, zA * 0.5),
        onFloorA((LEAD.touchA + LEAD.endA) / 2, zA * 0.8),
        onFloorA(LEAD.endA, zA),
      ],
    );
    // half B: from its cut end along the floor, a J up to hang down the battery's side, over the rim to the terminal
    const ptsB = lerpPts(
      [mid.clone().addScaledVector(dir, LEAD.spring * cut), hang(0.58), hang(0.66), hang(0.74), edge2, edge, over, b],
      [onFloorB(LEAD.endB, zB), fromC(K.r + 0.3, floor, zB * 0.6), fromC(K.r + 0.12, floor + 0.07, zB * 0.3), fromC(K.r + 0.03, floor + 0.42), edge2, edge, over, b],
    );
    const bat = { x: K.x, z: K.z, r: K.r, top: K.top };
    const ca = new KeptCurve(new THREE.CatmullRomCurve3(ptsA, false, 'centripetal'), floor, bat);
    const cb = new KeptCurve(new THREE.CatmullRomCurve3(ptsB, false, 'centripetal'), floor, bat);
    return { ca, cb, mA: ca.getPoint(1), mB: cb.getPoint(0), mid };
  }

  pose(p: DetectorPose) {
    const b = clamp01(p.build);
    for (const part of this.parts) {
      const u = ease((b - part.at[0]) / (part.at[1] - part.at[0]));
      part.o.visible = u > 0.001;
      part.o.scale.setScalar(0.82 + 0.18 * u);
      part.o.position.copy(part.base).add(new THREE.Vector3(0, 0.35 * (1 - u), 0));
    }
    // the lead runs across from the socket once the battery has landed
    const run = clamp01((b - 0.7) / 0.3);
    const cut = ease(p.snip);
    const fall = Math.pow(clamp01(p.snip), 1.6);
    const { ca, cb, mA, mB, mid } = this.leadCurves(cut, fall);
    this.leadA.geometry.dispose();
    this.leadB.geometry.dispose();
    this.leadA.geometry = new THREE.TubeGeometry(ca, 72, LEAD.r, 12, false);
    this.leadB.geometry = new THREE.TubeGeometry(cb, 72, LEAD.r, 12, false);
    const nA = this.leadA.geometry.index!.count;
    const nB = this.leadB.geometry.index!.count;
    this.leadA.geometry.setDrawRange(0, Math.floor((nA * Math.min(1, run * 2)) / 6) * 6);
    this.leadB.geometry.setDrawRange(0, Math.floor((nB * clamp01(run * 2 - 1)) / 6) * 6);
    this.leadA.visible = run > 0;
    this.leadB.visible = run > 0.5;
    // the copper at the cut ends, along each end's tangent
    const ta = ca.getTangent(1);
    const tb = cb.getTangent(0).negate();
    [
      [mA, ta],
      [mB, tb],
    ].forEach(([pt, tg], i) => {
      const e = this.ends[i];
      e.visible = cut > 0.02;
      e.position.copy(pt as THREE.Vector3).addScaledVector(tg as THREE.Vector3, 0.03);
      e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tg as THREE.Vector3);
    });
    // the lamp: alive (a faint breath) until "catch", then dead
    const on = 1 - clamp01(p.dark);
    const breath = 0.92 + 0.08 * Math.sin(p.t * 5.5);
    this.lampMat.emissiveIntensity = LAMP.off + (LAMP.on - LAMP.off) * on * breath;
    (this.lampGlow.material as THREE.SpriteMaterial).opacity = 0.9 * on * breath;
    this.lampGlow.visible = on > 0.01 && b > 0.5;
    this.irisMat.emissiveIntensity = 0.06 + 0.3 * on;
    // where the canvas draws: the lamp's label, the cut (cursor and spark)
    this.scene.updateMatrixWorld(true);
    const lampW = this.lampGlow.parent!.localToWorld(this.lampAt.clone());
    this.anchors.lamp = this.toCanvas(lampW);
    this.anchors.cut = this.toCanvas(mid);
  }

  private toCanvas(w: THREE.Vector3) {
    const n = w.clone().project(this.camera);
    const V = this.view;
    return { x: V[0] + (n.x * 0.5 + 0.5) * V[2], y: V[1] + (0.5 - n.y * 0.5) * V[3] };
  }

  render() {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    r.render(this.scene, this.camera);
    r.setRenderTarget(prev);
  }

  /** the viewport as a uv rectangle on the screen texture (flipY): u0, v0, du, dv */
  uvRect(canvas: { w: number; h: number }) {
    const V = this.view;
    return new THREE.Vector4(V[0] / canvas.w, 1 - (V[1] + V[3]) / canvas.h, V[2] / canvas.w, V[3] / canvas.h);
  }
}
