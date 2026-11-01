import * as THREE from 'three';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { mkCanvas, mkTexture, stampCanvas, slam } from '../../../heroes/ft-page.ts';
import { CARD, CARD_PX, drawSketches, type Sk } from './v2-art.ts';
import { buildPatch, PATCH_R, type PatchArt } from './v2-patch.ts';

/**
 * THE ARCHIVE CARD HINGED ON THE GAP (builder C, v2). A stiff manila card
 * taped along THE GAP with a clear-tape hinge. Its front lies LEFT of the line
 * (before: the mission on the ground) with the embroidered patch sewn to it;
 * at launch it flips over the line (θ: 0 → π) and lands face down on the RIGHT
 * (after), resting tilted on the patch under it, showing its back: the ruled
 * index card with the typed failure report, the pen's sketch, the stamps.
 *
 *   const card = new ProbeCard({ front, back, patch, sketches, seed, envMap });
 *   page.sheet.add(card.group); card.group.position.set(0, rowY, 0);   // the hinge on THE GAP (x = 0)
 *   card.flipAt(t)                         the flip's start (song s)
 *   card.stampFront(canvas, o) / card.stampBack(canvas, o)   a stamp landing at o.t (card cm, from the hinge)
 *   card.prepare(t)                        once per frame (redraws the back's ink up to t when it changed)
 *   card.update(t)                         every sub-frame
 *   card.backPoint(x, y, z?) → local point on the back face (card cm from the hinge side, y down from the top), in
 *                                          the hinge group's space (for the cord and the dish)
 *
 * Card-back coordinates: x from the hinge side (0) to the outer edge (CARD.w), y from the top (0) down.
 */

/** the gap between the card's hinge edge and the line (cm), so THE GAP stays visible */
export const HINGE_GAP = 0.18;
const THICK = 0.04;
/** the flip's shape (s): a thumb lifts the edge, it goes over, lands, settles */
const FLIP = { lift: 0.12, over: 0.42, settle: 0.35 };

export interface ProbeCardOpts {
  front: HTMLCanvasElement;
  back: HTMLCanvasElement;
  patch: PatchArt;
  sketches?: Sk[];
  seed: number;
  envMap?: THREE.Texture;
}

interface CardStamp {
  mesh: THREE.Mesh;
  t: number;
  until?: number;
  back: boolean;
}

let shadowTex: THREE.CanvasTexture | null = null;
function softRect() {
  if (shadowTex) return shadowTex;
  const [cv, c] = mkCanvas(256, 128);
  c.filter = 'blur(10px)';
  c.fillStyle = '#000';
  c.fillRect(22, 22, 212, 84);
  shadowTex = mkTexture(cv, false);
  return shadowTex;
}

export class ProbeCard {
  /** the hinge: sits on the page at (0, rowY); x across the line, y up the page, z out of the paper */
  readonly group = new THREE.Group();
  /** rotates about the hinge (local y) */
  readonly pivot = new THREE.Group();
  readonly body: THREE.Mesh;
  readonly patch: THREE.Group;
  readonly backTex: THREE.CanvasTexture;
  readonly shadow: THREE.Mesh;
  private backCanvas: HTMLCanvasElement;
  private backBase: HTMLCanvasElement;
  private sketches: Sk[];
  private stamps: CardStamp[] = [];
  private tFlip = Infinity;
  private lastKey = '';
  private base: Float32Array;
  /** the resting tilt on the patch once flipped (rad) */
  readonly rest: number;
  private patchT: number;
  /** things fixed to the card's faces (the patch, Viking's paper antenna): they ride its bend in the flip */
  private mounts: { obj: THREE.Object3D; c: number; z: number; ry: number }[] = [];

  constructor(readonly o: ProbeCardOpts) {
    const W = CARD.w, H = CARD.h;
    this.sketches = o.sketches ?? [];
    this.backBase = o.back;
    const [bc] = mkCanvas(o.back.width, o.back.height);
    this.backCanvas = bc;
    bc.getContext('2d')!.drawImage(o.back, 0, 0);
    this.backTex = mkTexture(bc);
    const frontTex = mkTexture(o.front);
    // a box: +z = the front (patch side), −z = the back (the report)
    const geo = new THREE.BoxGeometry(W, H, THICK, 28, 2, 1);
    geo.translate(-(HINGE_GAP + W / 2), 0, THICK / 2);
    this.base = Float32Array.from(geo.attributes.position.array as Float32Array);
    const env = (m: THREE.MeshStandardMaterial, k: number) => {
      if (o.envMap) {
        m.envMap = o.envMap;
        m.envMapIntensity = k;
        m.userData.envBase = k;
      }
      return m;
    };
    const edge = env(new THREE.MeshStandardMaterial({ color: 0xd9c79c, roughness: 0.9 }), 0.04);
    const front = env(new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.88 }), 0.04);
    const back = env(new THREE.MeshStandardMaterial({ map: this.backTex, roughness: 0.82 }), 0.04);
    this.body = new THREE.Mesh(geo, [edge, edge, edge, edge, front, back]);
    this.pivot.add(this.body);
    // the patch, sewn to the front near its outer end
    const pm = buildPatch(o.patch, { r: PATCH_R, envMap: o.envMap, envK: 0.1 });
    this.patch = pm.group;
    this.patchT = pm.thick;
    const px = -(HINGE_GAP + W - 0.35 - PATCH_R);
    this.patch.position.set(px, 0, THICK);
    this.pivot.add(this.patch);
    this.mount(this.patch, -px - HINGE_GAP);
    this.rest = Math.atan2(pm.thick + THICK, -px);
    this.group.add(this.pivot);
    // a soft contact shadow on the page
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softRect(), transparent: true, opacity: 0.3, depthWrite: false, color: 0x000000 }));
    this.shadow.renderOrder = 1;
    this.group.add(this.shadow);
  }

  /** card-back point (x from the hinge side, y down from the top, z off the face) in the hinge group's space, at flip angle θ */
  backPoint(x: number, y: number, z = 0, theta = Math.PI - this.rest) {
    // in the pivot's space the back face is at local z = 0 facing −z; card x runs from −HINGE_GAP (hinge) to −(HINGE_GAP + W)
    const p = new THREE.Vector3(-(HINGE_GAP + x), CARD.h / 2 - y, -z);
    p.applyAxisAngle(new THREE.Vector3(0, 1, 0), theta);
    return p;
  }

  /** fix obj (a child of the pivot, placed on a face at c cm from the hinge side) to the card, so it follows the paper's
   *  bend in the flip (its height and its tilt there) instead of the bent card passing through it */
  mount(obj: THREE.Object3D, c: number) {
    this.mounts.push({ obj, c, z: obj.position.z, ry: obj.rotation.y });
    return obj;
  }

  flipAt(t: number) {
    this.tFlip = t;
    return this;
  }

  /** the flip angle at t (0 = front up on the left; π − rest = face down on the right) */
  theta(t: number) {
    const a = t - this.tFlip;
    const end = Math.PI - this.rest;
    if (a < -FLIP.lift) return 0;
    if (a < 0) return 0.07 * Math.sin((seg(a, -FLIP.lift, 0) * Math.PI) / 2);
    if (a < FLIP.over) {
      const u = a / FLIP.over;
      // up and over: slow off the page, fast past vertical, falling onto its back
      const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u) * 0.6 - 0.4 * (1 - u);
      return 0.07 + (end - 0.07) * clamp01(e);
    }
    // landing: a small bounce off the patch, settling
    const b = a - FLIP.over;
    return end - 0.09 * Math.exp(-b / 0.07) * Math.abs(Math.sin(b * 34));
  }

  /** the paper's bend while it travels (cm at the outer edge) */
  private bend(t: number) {
    const a = t - this.tFlip;
    if (a < -FLIP.lift || a > FLIP.over + 0.15) return 0;
    if (a < 0) return 0.25 * seg(a, -FLIP.lift, 0);
    if (a < FLIP.over) return 0.25 + 0.35 * Math.sin((a / FLIP.over) * Math.PI);
    return 0.25 * (1 - seg(a, FLIP.over, FLIP.over + 0.15));
  }

  stampBack(cv: HTMLCanvasElement, o: { x: number; y: number; w: number; h: number; t: number; rot?: number; until?: number }) {
    return this.addStamp(cv, o, true);
  }
  stampFront(cv: HTMLCanvasElement, o: { x: number; y: number; w: number; h: number; t: number; rot?: number; until?: number }) {
    return this.addStamp(cv, o, false);
  }
  private addStamp(cv: HTMLCanvasElement, o: { x: number; y: number; w: number; h: number; t: number; rot?: number; until?: number }, back: boolean) {
    const tex = mkTexture(cv);
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    if (this.o.envMap) {
      mat.envMap = this.o.envMap;
      mat.envMapIntensity = 0.04;
      mat.userData.envBase = 0.04;
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat);
    m.renderOrder = 4;
    // o.x, o.y = the stamp's centre. card-local: back x from the hinge, y down; front x from the OUTER edge (as you read it on the left), y down
    const lx = back ? -(HINGE_GAP + o.x) : -(HINGE_GAP + CARD.w - o.x);
    m.position.set(lx, CARD.h / 2 - o.y, back ? -0.004 : THICK + 0.004);
    if (back) m.rotation.y = Math.PI;
    m.rotation.z = back ? -(o.rot ?? 0) : o.rot ?? 0;
    this.pivot.add(m);
    const st = { mesh: m, t: o.t, until: o.until, back };
    this.stamps.push(st);
    return { impact: (t: number) => slam(t, o.t).impact, mesh: m };
  }

  /** once per frame: redraw the back's ink when what's drawn changed */
  prepare(t: number) {
    if (!this.sketches.length) return;
    // a key of every sketch's progress (quantised): only redraw when the ink moved
    const key = this.sketches.map((s) => (t <= s.t0 ? 0 : t >= s.t1 ? 1000 : Math.round(((t - s.t0) / (s.t1 - s.t0)) * 1000))).join(',');
    if (key === this.lastKey) return;
    this.lastKey = key;
    const c = this.backCanvas.getContext('2d')!;
    c.drawImage(this.backBase, 0, 0);
    drawSketches(c, this.sketches, t);
    this.backTex.needsUpdate = true;
  }

  update(t: number) {
    const th = this.theta(t);
    this.pivot.rotation.y = th;
    // bend the card (the outer end lags the turn)
    const b = this.bend(t);
    const pos = this.body.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const x = this.base[i * 3];
      const f = clamp01((-x - HINGE_GAP) / CARD.w);
      arr[i * 3 + 2] = this.base[i * 3 + 2] - b * f * f;
    }
    pos.needsUpdate = true;
    this.body.geometry.computeVertexNormals();
    // the patch and the antenna sit on the bent paper: the card's drop and slope at their centres (the bend is −b·f², f = c/W)
    for (const m of this.mounts) {
      const f = clamp01(m.c / CARD.w);
      m.obj.position.z = m.z - b * f * f;
      m.obj.rotation.y = m.ry - Math.atan((2 * b * f) / CARD.w);
    }
    // stamps: the ink soaks in as the stamp presses
    for (const s of this.stamps) {
      const on = t >= s.t && (s.until === undefined || t < s.until);
      s.mesh.visible = on;
      (s.mesh.material as THREE.MeshStandardMaterial).opacity = on ? 0.55 + 0.45 * seg(t, s.t, s.t + 0.08) : 0;
    }
    // the shadow: the card's footprint on the page, softer and lighter as it rises
    const c = Math.cos(th);
    const lift = Math.sin(th);
    const w = Math.max(0.3, Math.abs(c) * CARD.w);
    this.shadow.scale.set(w * 1.06 + lift * 3, CARD.h * 1.08 + lift * 2, 1);
    this.shadow.position.set(-c * (HINGE_GAP + CARD.w / 2) + 0.25 + lift * 1.2, -0.25 - lift * 0.6, 0.003);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.32 * (1 - 0.75 * lift);
  }
}

/** a stamp impression canvas for a card (string or drawn), via the page's rubber-stamp inking */
export function cardStamp(content: string | HTMLCanvasElement, w: number, h: number, color: string, seed: number, face: 'display' | 'mono' = 'display') {
  return stampCanvas(content, w, h, { color, seed, face, border: true });
}
void CARD_PX;

/** a wooden hand stamp (cm): rubber face at z = 0 facing −z, the knob up +z; w × h is the rubber */
export function buildStampTool(w: number, h: number) {
  const g = new THREE.Group();
  const k = Math.min(1, h / 1.6) * 0.75;
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), new THREE.MeshStandardMaterial({ color: 0x3a1512, roughness: 0.8 }));
  rubber.position.z = 0.125;
  const foam = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 1.02, 0.25), new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.95 }));
  foam.position.z = 0.375;
  const wood = new THREE.MeshPhysicalMaterial({ color: 0x9a6a3c, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const mount = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, h * 1.12, 1.4), wood);
  mount.position.z = 1.2;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.6 * k, 0.9 * k, 3.0, 32), wood);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = 3.4;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(1.5 * k, 32, 20), wood);
  knob.scale.set(1, 1, 0.8);
  knob.position.z = 5.5;
  g.add(rubber, foam, mount, neck, knob);
  return g;
}
