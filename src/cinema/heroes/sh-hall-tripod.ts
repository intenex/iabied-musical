import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted } from '../kit/fit.ts';

/**
 * THE TRIPOD CAMERA (part of THE HALL, heroes/sh-hall.ts; builder A): the exposure's eye. A mahogany field camera
 * on a twin-rail wooden tripod: brass-railed baseboard, front and rear standards, red leather bellows, a brass
 * lens in a leaf shutter (five blades you can see swing open down the barrel), a ground-glass back that shows the
 * hall upside down while the shutter is open, a cloth cable release ending in a plunger, and a clockwork timer
 * clamped to a leg: a 16-hour luminous dial with a red set index and an HH:MM:SS window.
 *
 * Local frame: metres, origin on the floor at the tripod's centre, the lens looking down −z. Built and driven by
 * ShHall (hall.update({ tripod })); its anchors are hall.anchor('lens' | 'timer' | 'tripod').
 */

const LENS_Y = 1.52;
const BASE_Y = 1.345;
const LENS_Z = -0.205;

function std(cin: Cinema, o: THREE.MeshStandardMaterialParameters & { env?: number } = {}) {
  const { env, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...rest });
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.03;
  return m;
}

/** a mahogany grain texture (warm, figured, varnished) */
function woodTex() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#4A2312';
  c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 140; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const xx = Math.abs(x) * 256;
    c.strokeStyle = `rgba(${20 + (i % 5) * 6},${8 + (i % 3) * 3},4,${0.25 + (i % 4) * 0.08})`;
    c.lineWidth = 0.6 + (i % 3) * 0.8;
    c.beginPath();
    for (let y = 0; y <= 512; y += 16) c.lineTo(xx + Math.sin(y * 0.02 + i) * 4 + Math.sin(y * 0.003 + i * 0.3) * 10, y);
    c.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** an accordion bellows from a rear square (half-size r0) to a front square (r1), length L, along −z */
function bellowsGeometry(r0: number, r1: number, L: number, folds: number) {
  const ring: [number, number][] = [];
  const C = 5; // corner segments
  const rc = 0.12; // corner rounding (fraction of half-size)
  for (let k = 0; k < 4; k++) {
    const cx = k === 0 || k === 3 ? 1 : -1;
    const cy = k < 2 ? 1 : -1;
    const a0 = (k * Math.PI) / 2;
    for (let i = 0; i <= C; i++) {
      const a = a0 + (i / C) * (Math.PI / 2);
      ring.push([cx * (1 - rc) + Math.cos(a) * rc, cy * (1 - rc) + Math.sin(a) * rc]);
    }
  }
  const N = folds * 2 + 1;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j < N; j++) {
    const u = j / (N - 1);
    const r = (r0 + (r1 - r0) * u) * (j % 2 ? 0.88 : 1);
    const z = -u * L;
    for (const [x, y] of ring) pos.push(x * r, y * r, z);
  }
  const M = ring.length;
  for (let j = 0; j < N - 1; j++)
    for (let i = 0; i < M; i++) {
      const a = j * M + i;
      const b = j * M + ((i + 1) % M);
      const c2 = (j + 1) * M + i;
      const d = (j + 1) * M + ((i + 1) % M);
      idx.push(a, c2, b, b, c2, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** the clockwork timer on the front leg: its box's turn about y (the face looks along the box's local +z), the face's
 *  depth in front of the box's centre, the winding key on top (box-local) and the key's turn once wound (the intro's
 *  hand winds it from KEY_FROM to this; every later section shows it wound; sweep 9: −0.55, so the hand that winds it
 *  is seen from the back, its thumb on the key's near face); a hand that winds it uses these */
/** the timer dial's hours that carry no numeral: the digital readout's plate sits over them (the ticks stay) */
const DIAL_NO_NUMERAL = [6, 10];
export const TIMER = { yaw: 0.55 + Math.PI, face: 0.026, key: new THREE.Vector3(0, 0.09, 0), wound: -0.55 };

/** the tripod's head (tripod-local) */
const TRIPOD_HEAD = new THREE.Vector3(0, 1.28, 0);
/** where the upper legs split from the lower extensions (a share of the leg's length) */
const LEG_SPLIT = 0.58;

/** leg i's twin upper rails (tripod-local centre, turn, size): the tripod builds them from this, and the intro's ghost
 *  hand probes against the front leg's (render/qa-contact.ts) */
export function legRails(i: number) {
  const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
  const foot = new THREE.Vector3(Math.sin(a) * 0.58, 0, Math.cos(a) * 0.58);
  const dir = foot.clone().sub(TRIPOD_HEAD);
  const len = dir.length();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(0.022);
  return [-1, 1].map((sgn) => ({ pos: TRIPOD_HEAD.clone().lerp(foot, LEG_SPLIT / 2).addScaledVector(side, sgn), quat: quat.clone(), size: new THREE.Vector3(0.016, len * LEG_SPLIT, 0.028) }));
}

/** the timer box's centre (tripod-local): strapped round the front leg (leg 0) */
export function timerBoxAt() {
  const legA = Math.PI / 6;
  return TRIPOD_HEAD.clone().lerp(new THREE.Vector3(Math.sin(legA) * 0.58, 0, Math.cos(legA) * 0.58), 0.16).add(new THREE.Vector3(0.05, 0, -0.05));
}

export interface TripodState {
  /** the winding key's turn (radians about the box's up axis) */
  wind?: number;
  /** false hides the cable release and its plunger */
  release?: boolean;
  shutter?: number;
  timer?: string;
  limit?: number;
  /** the run hand, in hours (default: the readout's hours) */
  hand?: number;
  press?: number;
  flash?: number;
  visible?: boolean;
}

export class TripodCam {
  readonly group = new THREE.Group();
  /** local points (add the tripod's position for world) */
  readonly lensWorld = new THREE.Vector3(0, LENS_Y, LENS_Z - 0.06);
  readonly timerWorld = new THREE.Vector3();
  private blades: THREE.Mesh[] = [];
  private plunger: THREE.Mesh;
  private key!: THREE.Object3D;
  private releaseParts: THREE.Object3D[] = [];
  private plungerY = 0;
  private flashMat: THREE.MeshBasicMaterial;
  private groundMat: THREE.MeshBasicMaterial;
  private timerCv: HTMLCanvasElement;
  private timerTex: THREE.CanvasTexture;
  private timerStr = '';
  private timerLimit = -1;
  private timerHand = -1;

  constructor(cin: Cinema) {
    const G = this.group;
    const wt = woodTex();
    const wood = std(cin, { map: wt, color: '#C8A090', roughness: 0.38, env: 0.12 });
    const woodDark = std(cin, { map: wt, color: '#8A6050', roughness: 0.45, env: 0.08 });
    const brass = std(cin, { color: '#B88D45', metalness: 1, roughness: 0.32, env: 0.35 });
    const blackM = std(cin, { color: '#0A0A0B', roughness: 0.45, env: 0.12 });
    const leather = std(cin, { color: '#4E1012', roughness: 0.62, env: 0.06 });
    // ---- the tripod: twin wooden rails per leg, brass hinge, clamp and spike
    const head = TRIPOD_HEAD.clone();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const foot = new THREE.Vector3(Math.sin(a) * 0.58, 0, Math.cos(a) * 0.58);
      const dir = foot.clone().sub(head);
      const len = dir.length();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      // upper twin rails (to the clamp: legRails), lower single extension
      const split = LEG_SPLIT;
      for (const r of legRails(i)) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(r.size.x, r.size.y, r.size.z), wood);
        rail.position.copy(r.pos);
        rail.quaternion.copy(r.quat);
        G.add(rail);
      }
      const low = new THREE.Mesh(new THREE.BoxGeometry(0.02, len * (1 - split) + 0.08, 0.024), woodDark);
      low.position.copy(head.clone().lerp(foot, split + (1 - split) / 2 - 0.02));
      low.quaternion.copy(q);
      G.add(low);
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.038), brass);
      clamp.position.copy(head.clone().lerp(foot, split));
      clamp.quaternion.copy(q);
      G.add(clamp);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 12), brass);
      knob.position.copy(clamp.position).addScaledVector(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 0.03);
      knob.rotation.z = Math.PI / 2;
      knob.rotation.y = a;
      G.add(knob);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 8), brass);
      spike.position.copy(foot).add(new THREE.Vector3(0, 0.03, 0));
      spike.rotation.x = Math.PI;
      G.add(spike);
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 12), brass);
      hinge.position.copy(head).addScaledVector(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 0.055);
      hinge.rotation.z = Math.PI / 2;
      hinge.rotation.y = a;
      G.add(hinge);
    }
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.092, 0.045, 32), woodDark);
    plate.position.set(0, 1.3, 0);
    const plateRing = new THREE.Mesh(new THREE.TorusGeometry(0.089, 0.006, 8, 40), brass);
    plateRing.rotation.x = Math.PI / 2;
    plateRing.position.set(0, 1.322, 0);
    G.add(plate, plateRing);
    // ---- the field camera
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.022, 0.38), wood);
    base.position.set(0, BASE_Y, -0.03);
    G.add(base);
    for (const x of [-0.07, 0.07]) {
      const rl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.36), brass);
      rl.position.set(x, BASE_Y + 0.015, -0.03);
      G.add(rl);
    }
    // front standard: two uprights, a crossbar, brass knobs; the lens board between
    const fz = LENS_Z + 0.025;
    for (const x of [-0.085, 0.085]) {
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.02), wood);
      up.position.set(x, BASE_Y + 0.13, fz);
      const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 16), brass);
      kn.rotation.z = Math.PI / 2;
      kn.position.set(x + Math.sign(x) * 0.018, LENS_Y - 0.03, fz);
      G.add(up, kn);
    }
    const lensBoard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.012), woodDark);
    lensBoard.position.set(0, LENS_Y, fz);
    G.add(lensBoard);
    // rear standard and the ground glass (it shows the hall upside down while the shutter is open)
    const rz = 0.135;
    const frame = new THREE.Shape();
    frame.moveTo(-0.13, -0.13);
    frame.lineTo(0.13, -0.13);
    frame.lineTo(0.13, 0.13);
    frame.lineTo(-0.13, 0.13);
    frame.lineTo(-0.13, -0.13);
    const hole = new THREE.Path();
    hole.moveTo(-0.1, -0.1);
    hole.lineTo(-0.1, 0.1);
    hole.lineTo(0.1, 0.1);
    hole.lineTo(0.1, -0.1);
    hole.lineTo(-0.1, -0.1);
    frame.holes.push(hole);
    const rear = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.03, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }), wood);
    rear.position.set(0, LENS_Y, rz - 0.015);
    G.add(rear);
    for (const [x, y] of [
      [-0.12, -0.12],
      [0.12, -0.12],
      [-0.12, 0.12],
      [0.12, 0.12],
    ]) {
      const cp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.004), brass);
      cp.position.set(x, LENS_Y + y, rz + 0.02);
      G.add(cp);
    }
    const gcv = document.createElement('canvas');
    gcv.width = 128;
    gcv.height = 128;
    const gc = gcv.getContext('2d')!;
    const gg = gc.createLinearGradient(0, 0, 0, 128);
    gg.addColorStop(0, '#0d1830');
    gg.addColorStop(0.55, '#3d6bd8');
    gg.addColorStop(0.62, '#a8c4ff');
    gg.addColorStop(1, '#060a14');
    gc.fillStyle = gg;
    gc.fillRect(0, 0, 128, 128);
    gc.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 0; i < 9; i++) gc.fillRect(0, 10 + i * 6, 128, 1);
    gc.strokeStyle = 'rgba(255,255,255,0.12)';
    gc.strokeRect(64, 0, 0.5, 128);
    gc.strokeRect(0, 64, 128, 0.5);
    const gt = new THREE.CanvasTexture(gcv);
    gt.colorSpace = THREE.SRGBColorSpace;
    this.groundMat = new THREE.MeshBasicMaterial({ map: gt, color: new THREE.Color(0, 0, 0), toneMapped: false });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), this.groundMat);
    ground.position.set(0, LENS_Y, rz + 0.016);
    G.add(ground);
    // bellows: red leather folds between the standards
    const bel = new THREE.Mesh(bellowsGeometry(0.1, 0.066, rz - 0.015 - fz - 0.008, 9), leather);
    bel.position.set(0, LENS_Y, rz - 0.015);
    G.add(bel);
    // the lens: shutter housing (black, with a speed ring), brass barrel with rings, the front glass
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 40), blackM);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, LENS_Y, fz - 0.017);
    G.add(housing);
    const speedCv = document.createElement('canvas');
    speedCv.width = 512;
    speedCv.height = 512;
    const sc = speedCv.getContext('2d')!;
    sc.fillStyle = '#0B0B0C';
    sc.fillRect(0, 0, 512, 512);
    sc.fillStyle = '#E8E4D8';
    sc.font = '600 34px "Martian Mono"';
    sc.textAlign = 'center';
    sc.textBaseline = 'middle';
    ['B', 'T', '1', '2', '5', '10', '25', '50', '100', '250'].forEach((s, i) => {
      const a = -Math.PI * 0.8 + (i / 9) * Math.PI * 1.6;
      sc.fillStyle = s === 'T' ? '#E8321E' : '#E8E4D8';
      sc.fillText(s, 256 + Math.sin(a) * 205, 256 - Math.cos(a) * 205);
    });
    const st = new THREE.CanvasTexture(speedCv);
    st.colorSpace = THREE.SRGBColorSpace;
    const ringFace = new THREE.Mesh(new THREE.RingGeometry(0.031, 0.05, 48), std(cin, { map: st, roughness: 0.4, env: 0.1 }));
    ringFace.position.set(0, LENS_Y, fz - 0.0285);
    ringFace.rotation.y = Math.PI;
    G.add(ringFace);
    const profile = [
      [0.0335, 0.0],
      [0.036, 0.0],
      [0.036, 0.008],
      [0.039, 0.008],
      [0.039, 0.014],
      [0.0365, 0.016],
      [0.0365, 0.044],
      [0.0395, 0.046],
      [0.0395, 0.054],
      [0.034, 0.056],
      [0.0325, 0.056],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const barrel = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), brass);
    barrel.rotation.x = -Math.PI / 2;
    barrel.position.set(0, LENS_Y, fz - 0.03);
    G.add(barrel);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.0325, 0.0325, 0.056, 32, 1, true), std(cin, { color: '#030303', roughness: 0.9, side: THREE.BackSide }));
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, LENS_Y, fz - 0.058);
    G.add(tube);
    // the five blades, inside the housing at the bottom of the barrel
    const bladeM = std(cin, { color: '#3A3A40', metalness: 0.8, roughness: 0.3, env: 0.9, side: THREE.DoubleSide, emissive: '#1a1c22', emissiveIntensity: 1 });
    for (let i = 0; i < 5; i++) {
      const sh = new THREE.Shape();
      // a leaf: an arc-sided blade about its pivot at (0.03, 0)
      sh.moveTo(0.036, 0);
      sh.quadraticCurveTo(0.024, 0.033, -0.008, 0.036);
      sh.quadraticCurveTo(-0.006, 0.014, -0.002, -0.006);
      sh.quadraticCurveTo(0.018, -0.008, 0.036, 0);
      const bg = new THREE.ShapeGeometry(sh, 10);
      bg.translate(-0.033, 0, 0); // the pivot (0.033, 0) to the origin
      const bl = new THREE.Mesh(bg, bladeM);
      bl.position.set(0.033, 0, 0);
      const piv = new THREE.Group();
      const a0 = (i / 5) * Math.PI * 2;
      piv.position.set(0, LENS_Y, fz - 0.0292 - i * 0.00025);
      piv.rotation.z = a0;
      piv.rotation.y = Math.PI;
      bl.userData.a0 = a0;
      piv.add(bl);
      G.add(piv);
      this.blades.push(bl);
    }
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.033, 40),
      new THREE.MeshPhysicalMaterial({ color: '#3a4660', roughness: 0.03, metalness: 0.0, transparent: true, opacity: 0.1, envMap: cin.envMap, envMapIntensity: 1.2, clearcoat: 1, iridescence: 0.6, depthWrite: false }),
    );
    glass.position.set(0, LENS_Y, fz - 0.084);
    glass.rotation.y = Math.PI;
    G.add(glass);
    this.lensWorld.set(0, LENS_Y, fz - 0.085);
    const fcv = document.createElement('canvas');
    fcv.width = fcv.height = 128;
    const fc = fcv.getContext('2d')!;
    const fg = fc.createRadialGradient(64, 64, 0, 64, 64, 64);
    fg.addColorStop(0, 'rgba(255,255,255,1)');
    fg.addColorStop(0.25, 'rgba(220,235,255,0.55)');
    fg.addColorStop(1, 'rgba(160,190,255,0)');
    fc.fillStyle = fg;
    fc.fillRect(0, 0, 128, 128);
    const ft = new THREE.CanvasTexture(fcv);
    this.flashMat = new THREE.MeshBasicMaterial({ map: ft, color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), this.flashMat);
    flash.position.set(0, LENS_Y, fz - 0.09);
    flash.rotation.y = Math.PI;
    G.add(flash);
    // the cable release: from the housing's socket, a loop of black cloth cable, a brass plunger
    const sock = new THREE.Vector3(0.05, LENS_Y - 0.01, fz - 0.017);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 30; i++) {
      const u = i / 30;
      pts.push(new THREE.Vector3(sock.x + 0.16 * u + Math.sin(u * Math.PI) * 0.06, sock.y - 0.5 * Math.sin(u * Math.PI * 0.85) - 0.06 * u, sock.z + 0.22 * u));
    }
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.0035, 6), blackM);
    this.releaseParts.push(cable);
    G.add(cable);
    const end = pts[pts.length - 1];
    const barrelP = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 14), brass);
    barrelP.position.copy(end).add(new THREE.Vector3(0, -0.025, 0));
    this.plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.018, 12), brass);
    this.plungerY = end.y + 0.008;
    this.plunger.position.set(end.x, this.plungerY, end.z);
    G.add(barrelP, this.plunger);
    this.releaseParts.push(barrelP, this.plunger);
    // ---- the timer: a bakelite clockwork box on a strap round the front leg
    this.timerCv = document.createElement('canvas');
    this.timerCv.width = 512;
    this.timerCv.height = 512;
    this.timerTex = new THREE.CanvasTexture(this.timerCv);
    this.timerTex.colorSpace = THREE.SRGBColorSpace;
    const tgroup = new THREE.Group();
    tgroup.position.copy(timerBoxAt());
    tgroup.rotation.y = TIMER.yaw;
    const box = new THREE.Mesh(new RoundedBoxGeometry(0.115, 0.115, 0.05, 4, 0.0055), std(cin, { color: '#1E1610', roughness: 0.46, env: 0.3 }));
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.005, 10, 48), brass);
    bezel.position.z = TIMER.face;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.046, 48), new THREE.MeshBasicMaterial({ map: this.timerTex, toneMapped: false }));
    face.position.z = 0.0255;
    // the winding key: a brass butterfly on a stem and a collar in the box's top (sweep 8: a plain 2 cm tile; a hand pinches it)
    const wing = new THREE.Shape();
    wing.moveTo(-0.0035, -0.006);
    wing.bezierCurveTo(-0.011, -0.009, -0.0185, -0.008, -0.0195, -0.0005);
    wing.bezierCurveTo(-0.0205, 0.0085, -0.011, 0.01, -0.0035, 0.0065);
    wing.lineTo(0.0035, 0.0065);
    wing.bezierCurveTo(0.011, 0.01, 0.0205, 0.0085, 0.0195, -0.0005);
    wing.bezierCurveTo(0.0185, -0.008, 0.011, -0.009, 0.0035, -0.006);
    wing.closePath();
    const wingG = new THREE.ExtrudeGeometry(wing, { depth: 0.0032, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0004, bevelSegments: 2, curveSegments: 14 });
    wingG.translate(0, 0, -0.0016);
    const key = new THREE.Group();
    const stemY = TIMER.key.y - 0.0575;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, stemY, 16), brass);
    stem.position.y = -0.006 - stemY / 2 + 0.002;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.0095, 0.003, 24), brass);
    collar.position.y = -TIMER.key.y + 0.0575 + 0.0015;
    key.add(new THREE.Mesh(wingG, brass), stem, collar);
    key.position.copy(TIMER.key);
    this.key = key;
    // the box's face screws (four, at the corners)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0032, 0.0016, 14), brass);
        sc.rotation.x = Math.PI / 2;
        sc.position.set(sx * 0.0485, sy * 0.0485, 0.0254);
        tgroup.add(sc);
      }
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.06), std(cin, { color: '#2A1A10', roughness: 0.8 }));
    strap.position.z = -0.03;
    tgroup.add(box, bezel, face, key, strap);
    G.add(tgroup);
    this.timerWorld.copy(tgroup.position).add(new THREE.Vector3(0, 0, TIMER.face).applyAxisAngle(new THREE.Vector3(0, 1, 0), tgroup.rotation.y));
    this.drawTimer('00:00:00', 0);
  }

  private drawTimer(s: string, limit: number, hand?: number) {
    if (s === this.timerStr && Math.abs(limit - this.timerLimit) < 0.01 && Math.abs((hand ?? -1) - this.timerHand) < 0.005) return;
    this.timerStr = s;
    this.timerLimit = limit;
    this.timerHand = hand ?? -1;
    const c = this.timerCv.getContext('2d')!;
    const W = 512;
    const g = c.createRadialGradient(W / 2, W / 2, 20, W / 2, W / 2, 256);
    g.addColorStop(0, '#0E1210');
    g.addColorStop(1, '#050605');
    c.fillStyle = g;
    c.fillRect(0, 0, W, W);
    const [hh, mm, ss] = s.split(':').map(Number);
    const hours = hand ?? (hh || 0) + (mm || 0) / 60 + (ss || 0) / 3600;
    c.save();
    c.translate(W / 2, W / 2);
    // luminous paint ticks: 64 minor, 16 major (one per hour)
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const major = i % 4 === 0;
      c.strokeStyle = major ? '#CFF3C6' : '#5D7E5A';
      c.lineWidth = major ? 9 : 4;
      c.beginPath();
      c.moveTo(Math.sin(a) * 236, -Math.cos(a) * 236);
      c.lineTo(Math.sin(a) * (major ? 196 : 216), -Math.cos(a) * (major ? 196 : 216));
      c.stroke();
    }
    c.fillStyle = '#CFF3C6';
    c.font = '600 40px "Martian Mono"';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 16; i += 2) {
      // (sweep 10 round 3: no 6 and no 10, as on a real dial with a window: the readout's plate covered half of each,
      // so the close shots showed a stray "1" and half a "6" beside it; their hour ticks stay)
      if (DIAL_NO_NUMERAL.includes(i)) continue;
      const a = (i / 16) * Math.PI * 2;
      c.fillText(String(i === 0 ? 16 : i), Math.sin(a) * 160, -Math.cos(a) * 160);
    }
    // the red set index (the limit)
    const li = (limit / 16) * Math.PI * 2;
    c.fillStyle = '#F0402A';
    c.beginPath();
    c.moveTo(Math.sin(li) * 196, -Math.cos(li) * 196);
    c.lineTo(Math.sin(li - 0.08) * 248, -Math.cos(li - 0.08) * 248);
    c.lineTo(Math.sin(li + 0.08) * 248, -Math.cos(li + 0.08) * 248);
    c.closePath();
    c.fill();
    // the run hand
    const a = (hours / 16) * Math.PI * 2;
    c.strokeStyle = '#FF8A4A';
    c.lineWidth = 10;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-Math.sin(a) * 30, Math.cos(a) * 30);
    c.lineTo(Math.sin(a) * 205, -Math.cos(a) * 205);
    c.stroke();
    c.fillStyle = '#B88D45';
    c.beginPath();
    c.arc(0, 0, 16, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // the HH:MM:SS window
    c.fillStyle = '#020302';
    c.fillRect(146, 316, 220, 64);
    c.strokeStyle = '#B88D45';
    c.lineWidth = 4;
    c.strokeRect(146, 316, 220, 64);
    const r = fitText(c, s, { x: 150, y: 318, w: 212, h: 60 }, { id: 'sixteen/hall/timer', family: 'Martian Mono', weight: 600, maxSize: 46, minSize: 18, align: 'center', valign: 'middle', padding: 6 });
    c.fillStyle = '#86FFA8';
    drawFitted(c, r);
    this.timerTex.needsUpdate = true;
  }

  update(o: TripodState) {
    this.group.visible = o.visible ?? true;
    const open = Math.min(1, Math.max(0, o.shutter ?? 1));
    for (const b of this.blades) {
      // closed: the leaves overlap across the aperture; open: each swings out about its pivot behind the housing
      // open: each leaf swings about its pivot and tucks under the brass rim (as a real leaf shutter's do)
      b.rotation.z = open * 1.3;
      b.scale.setScalar(1 - 0.6 * open);
    }
    this.groundMat.color.setScalar(open * 0.55);
    this.plunger.position.y = this.plungerY - (o.press ?? 0) * 0.01;
    this.flashMat.opacity = Math.min(1, o.flash ?? 0);
    this.flashMat.color.setScalar(2.5 * (o.flash ?? 0));
    this.drawTimer(o.timer ?? '00:00:00', o.limit ?? 16, o.hand);
    this.key.rotation.y = o.wind ?? TIMER.wound;
    // (I7: out of the close-up, or the release's cable and plunger cross the hand winding the timer)
    for (const p of this.releaseParts) p.visible = o.release !== false;
  }
}
