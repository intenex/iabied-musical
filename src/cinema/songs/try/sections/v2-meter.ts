import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { mkCanvas, mkTexture, h2, vnoise2 } from '../../../heroes/ft-page.ts';

/**
 * THE UNDERSTOOD METER (builder C, v2 S6–S8; the No. 03 callback as a real
 * instrument). A bench panel meter in black bakelite with a cream dial, a
 * mirror band under the scale (to read it without parallax), a fine black
 * needle on a jewelled pivot, a domed glass front, nickel screws and two
 * binding posts. Its dial says what it measures: UNDERSTOOD, by the people who
 * made it, in %. It swings to 100% for the probes and to 0 for the grown AI.
 *
 *   const m = new UnderstoodMeter({ label, sub, unit, maker, envMap });   // cm
 *   page.sheet.add(m.group); m.group.position.set(x, y, 0)  (stands on the page, face toward the reader, −y)
 *   m.set(value 0..100)   every sub-frame
 */

const W = 8.4, H = 6.6, D = 3.0;
const FACE_TILT = 0.32; // the face leans back (rad)
const ARC = 0.92; // half the scale's sweep (rad)

function dialCanvas(o: { label: string; sub: string; unit: string; maker: string; id: string }) {
  const px = 140;
  const w = W - 1.0, h = H - 1.4;
  const Wp = Math.round(w * px), Hp = Math.round(h * px);
  const [cv, c] = mkCanvas(Wp, Hp);
  c.fillStyle = '#F1EAD6';
  c.fillRect(0, 0, Wp, Hp);
  // printed card's grain and a little age
  const img = c.getImageData(0, 0, Wp, Hp);
  for (let y = 0; y < Hp; y++)
    for (let x = 0; x < Wp; x++) {
      const i = (y * Wp + x) * 4;
      const n = 1 + 0.03 * (vnoise2(x / 7, y / 7, 3) - 0.5) + 0.02 * (h2(x, y, 4) - 0.5);
      img.data[i] *= n;
      img.data[i + 1] *= n;
      img.data[i + 2] *= n * 0.99;
    }
  c.putImageData(img, 0, 0);
  const cx = Wp / 2, cy = Hp * 0.86; // the pivot
  const R = Hp * 0.58;
  c.strokeStyle = '#141418';
  c.fillStyle = '#141418';
  // the mirror band (silvered strip under the scale)
  c.save();
  c.lineWidth = R * 0.07;
  const g = c.createLinearGradient(0, cy - R, 0, cy - R * 0.6);
  g.addColorStop(0, '#9CA3AA');
  g.addColorStop(0.5, '#E4E8EC');
  g.addColorStop(1, '#8D949B');
  c.strokeStyle = g;
  c.beginPath();
  c.arc(cx, cy, R * 0.86, -Math.PI / 2 - ARC, -Math.PI / 2 + ARC);
  c.stroke();
  c.restore();
  // the scale arc and ticks
  c.lineWidth = 3;
  c.beginPath();
  c.arc(cx, cy, R, -Math.PI / 2 - ARC, -Math.PI / 2 + ARC);
  c.stroke();
  for (let v = 0; v <= 100; v += 2) {
    const a = -Math.PI / 2 - ARC + (v / 100) * 2 * ARC;
    const major = v % 25 === 0, mid = v % 10 === 0;
    const l = major ? R * 0.13 : mid ? R * 0.085 : R * 0.05;
    c.lineWidth = major ? 4 : 2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    c.lineTo(cx + Math.cos(a) * (R + l), cy + Math.sin(a) * (R + l));
    c.stroke();
    if (major) {
      // the figure, upright, fitted in a box just outside the tick (kept on the dial card)
      const bw = R * 0.3, bh = R * 0.16;
      const lx = Math.min(Wp - bw / 2 - 4, Math.max(bw / 2 + 4, cx + Math.cos(a) * R * 1.25));
      const ly = Math.max(bh / 2 + 4, cy + Math.sin(a) * R * 1.25);
      const rv = fitText(c, String(v), { x: lx - bw / 2, y: ly - bh / 2, w: bw, h: bh }, { id: `${o.id}/fig${v}`, family: 'Big Shoulders Display', weight: 700, maxSize: R * 0.14, minSize: 10, align: 'center', valign: 'middle' });
      drawFitted(c, rv);
    }
  }
  // the words: what it measures, big; its small print
  const r1 = fitText(c, o.label, { x: Wp * 0.16, y: cy - R * 0.66, w: Wp * 0.68, h: R * 0.3 }, { id: `${o.id}/label`, family: 'Big Shoulders Display', weight: 900, maxSize: R * 0.28, minSize: 14, tracking: 0.08, align: 'center', valign: 'middle', upper: true });
  drawFitted(c, r1);
  const r2 = fitText(c, o.sub, { x: Wp * 0.2, y: cy - R * 0.36, w: Wp * 0.6, h: R * 0.12 }, { id: `${o.id}/sub`, family: 'Martian Mono', weight: 500, maxSize: R * 0.075, minSize: 8, tracking: 0.06, align: 'center', valign: 'middle', upper: true });
  drawFitted(c, r2);
  const r3 = fitText(c, o.unit, { x: Wp * 0.42, y: cy - R * 0.22, w: Wp * 0.16, h: R * 0.16 }, { id: `${o.id}/unit`, family: 'Big Shoulders Display', weight: 800, maxSize: R * 0.15, minSize: 10, align: 'center', valign: 'middle' });
  drawFitted(c, r3);
  c.fillStyle = 'rgba(20,20,24,0.65)';
  const r4 = fitText(c, o.maker, { x: Wp * 0.05, y: Hp * 0.86, w: Wp * 0.36, h: Hp * 0.1 }, { id: `${o.id}/maker`, family: 'Martian Mono', weight: 400, maxSize: Hp * 0.045, minSize: 7, tracking: 0.06, align: 'left', valign: 'middle', upper: true });
  drawFitted(c, r4);
  // the pivot boss
  c.fillStyle = '#141418';
  c.beginPath();
  c.arc(cx, cy, R * 0.07, 0, 6.283);
  c.fill();
  return { cv, w, h, pivot: [cx / px - w / 2, h / 2 - cy / px] as [number, number], R: R / px };
}

export class UnderstoodMeter {
  readonly group = new THREE.Group();
  private needle: THREE.Group;
  private face = new THREE.Group();

  constructor(o: { label: string; sub: string; unit: string; maker: string; envMap?: THREE.Texture; id: string }) {
    const env = <T extends THREE.MeshStandardMaterial>(m: T, k: number) => {
      if (o.envMap) {
        m.envMap = o.envMap;
        m.envMapIntensity = k;
        m.userData.envBase = k;
      }
      return m;
    };
    // the case: black bakelite, a little worn on the edges; it stands on the page (page z up), face toward −y, leaning back
    const bakelite = env(new THREE.MeshPhysicalMaterial({ color: 0x141312, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.35 }), 0.35);
    const box = new THREE.Mesh(new RoundedBoxGeometry(W, D, H, 4, 0.45), bakelite);
    // the body's origin is the case's BACK bottom edge: it rests there and leans back, its front propped on a bail
    const body = new THREE.Group();
    box.position.set(0, -D / 2, H / 2);
    body.add(box);
    // the dial, recessed in the front (−y) face
    const d = dialCanvas({ ...o, id: o.id });
    const dialMat = env(new THREE.MeshStandardMaterial({ map: mkTexture(d.cv), roughness: 0.7 }), 0.06);
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), dialMat);
    this.face.position.set(0, -D - 0.002, H / 2 + 0.15);
    this.face.rotation.x = Math.PI / 2;
    this.face.add(dial);
    // a bevelled black bezel round the window
    const bezelShape = new THREE.Shape();
    bezelShape.moveTo(-d.w / 2 - 0.35, -d.h / 2 - 0.35);
    bezelShape.lineTo(d.w / 2 + 0.35, -d.h / 2 - 0.35);
    bezelShape.lineTo(d.w / 2 + 0.35, d.h / 2 + 0.35);
    bezelShape.lineTo(-d.w / 2 - 0.35, d.h / 2 + 0.35);
    bezelShape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-d.w / 2, -d.h / 2);
    hole.lineTo(-d.w / 2, d.h / 2);
    hole.lineTo(d.w / 2, d.h / 2);
    hole.lineTo(d.w / 2, -d.h / 2);
    hole.closePath();
    bezelShape.holes.push(hole);
    const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(bezelShape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 3 }), bakelite);
    bezel.position.z = 0.0;
    this.face.add(bezel);
    // the needle on its pivot
    this.needle = new THREE.Group();
    const black = env(new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.45 }), 0.1);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, d.R * 1.04, 0.02), black);
    blade.position.y = d.R * 0.52;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, d.R * 0.22, 0.03), black);
    tail.position.y = -d.R * 0.08;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.03, d.R * 0.25, 0.022), env(new THREE.MeshStandardMaterial({ color: 0xb3141a, roughness: 0.4 }), 0.1));
    tip.position.y = d.R * 0.98;
    const jewel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 20), env(new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 1, roughness: 0.25 }), 0.6));
    jewel.rotation.x = Math.PI / 2;
    this.needle.add(blade, tail, tip, jewel);
    this.needle.position.set(d.pivot[0], d.pivot[1], 0.06);
    this.face.add(this.needle);
    // the glass: a thin pane that catches the lamp
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(d.w + 0.1, d.h + 0.1),
      env(new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false }), 0.12),
    );
    glass.position.z = 0.16;
    glass.renderOrder = 7;
    this.face.add(glass);
    // nickel screws in the bezel's corners
    const nickel = env(new THREE.MeshStandardMaterial({ color: 0xd2d5da, metalness: 1, roughness: 0.22 }), 0.8);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), nickel);
      sc.rotation.x = Math.PI / 2;
      sc.scale.set(1, 1, 0.4);
      sc.position.set(sx * (d.w / 2 + 0.05), sy * (d.h / 2 + 0.05), 0.26);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.03), black);
      slot.position.copy(sc.position).add(new THREE.Vector3(0, 0, 0.07));
      slot.rotation.z = h2(sx, sy) * 3;
      this.face.add(sc, slot);
    }
    body.add(this.face);
    // two binding posts on top (red, black)
    for (const [x, col] of [[-1.8, 0xb3141a], [1.8, 0x1a1a1c]] as const) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.9, 24), env(new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.3, clearcoat: 0.8 }), 0.4));
      post.rotation.x = Math.PI / 2;
      post.position.set(x, -D / 2 + 0.2, H + 0.4);
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 12), nickel);
      stud.rotation.x = Math.PI / 2;
      stud.position.set(x, -D / 2 + 0.2, H + 1.0);
      body.add(post, stud);
    }
    // lean back about the back edge (its front lifts), and the chrome bail that props the front
    body.rotation.x = -FACE_TILT;
    body.position.set(0, D, 0);
    this.group.add(body);
    const lift = D * Math.sin(FACE_TILT);
    const front = D - D * Math.cos(FACE_TILT);
    const bailMat = env(new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 1, roughness: 0.45 }), 0.15);
    for (const sx of [-1, 1]) {
      const a = new THREE.Vector3(sx * (W / 2 - 0.1), front, lift + 0.15), b = new THREE.Vector3(sx * (W / 2 - 0.1), front - 0.9, 0.08);
      const len = a.distanceTo(b);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 10), bailMat);
      leg.position.copy(a).add(b).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      this.group.add(leg);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, W - 0.2, 10), bailMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, front - 0.9, 0.08);
    this.group.add(bar);
    // a soft contact shadow
    const [scv, sc2] = mkCanvas(256, 256);
    sc2.filter = 'blur(16px)';
    sc2.fillStyle = '#000';
    sc2.fillRect(44, 60, 168, 136);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.45, D * 2.4), new THREE.MeshBasicMaterial({ map: mkTexture(scv, false), transparent: true, opacity: 0.55, depthWrite: false, color: 0x000000 }));
    sh.position.set(0.6, 0.9, 0.01);
    sh.renderOrder = 1;
    this.group.add(sh);
  }

  /** the needle at value v (0..100; a hair past either stop is allowed) */
  set(v: number) {
    const a = -ARC + (Math.max(-3, Math.min(103, v)) / 100) * 2 * ARC;
    this.needle.rotation.z = -a;
  }

  /** the needle tip in the group's space (for a callout) */
  get size() {
    return { w: W, h: H, d: D };
  }
}

/**
 * The meter as a flat drawing (for v2PageArt: the page photocopied with the meter standing on it), seen from the
 * front: the black case, the dial, the needle at v. Returns the canvas and its size in cm (w × h; the case's foot at
 * the bottom edge).
 */
export function meterArt(o: { label: string; sub: string; unit: string; maker: string; id: string }, v: number, px = 60) {
  const d = dialCanvas(o);
  const Wp = Math.round(W * px), Hp = Math.round(H * px);
  const [cv, c] = mkCanvas(Wp, Hp);
  // the bakelite case, a soft highlight on its top edge
  const rr = 0.45 * px;
  c.fillStyle = '#141312';
  c.beginPath();
  c.roundRect(0, 0, Wp, Hp, rr);
  c.fill();
  const g = c.createLinearGradient(0, 0, 0, Hp);
  g.addColorStop(0, 'rgba(255,255,255,0.14)');
  g.addColorStop(0.12, 'rgba(255,255,255,0.03)');
  g.addColorStop(1, 'rgba(0,0,0,0.2)');
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(0, 0, Wp, Hp, rr);
  c.fill();
  // the dial in its window (the face sits 0.15 cm above the case's middle)
  const dx = (W - d.w) / 2 * px, dy = (H / 2 - 0.15 - d.h / 2) * px;
  c.fillStyle = '#050505';
  c.fillRect(dx - 0.12 * px, dy - 0.12 * px, d.w * px + 0.24 * px, d.h * px + 0.24 * px);
  c.drawImage(d.cv, dx, dy, d.w * px, d.h * px);
  // the needle: pivot in dial cm from its centre (y up)
  const pxp = dx + (d.w / 2 + d.pivot[0]) * px, pyp = dy + (d.h / 2 - d.pivot[1]) * px;
  const a = -ARC + (Math.max(-3, Math.min(103, v)) / 100) * 2 * ARC;
  c.save();
  c.translate(pxp, pyp);
  c.rotate(a);
  c.fillStyle = '#0D0D0F';
  c.fillRect(-0.035 * px, -d.R * 1.04 * px, 0.07 * px, d.R * 1.04 * px);
  c.fillRect(-0.08 * px, 0, 0.16 * px, d.R * 0.15 * px);
  c.fillStyle = '#B3141A';
  c.fillRect(-0.015 * px, -d.R * 1.1 * px, 0.03 * px, d.R * 0.25 * px);
  c.fillStyle = '#B8BCC2';
  c.beginPath();
  c.arc(0, 0, 0.12 * px, 0, 6.283);
  c.fill();
  c.restore();
  // a glint on the domed glass
  const gl = c.createLinearGradient(dx, dy, dx + d.w * px, dy + d.h * px);
  gl.addColorStop(0, 'rgba(255,255,255,0.0)');
  gl.addColorStop(0.3, 'rgba(255,255,255,0.10)');
  gl.addColorStop(0.36, 'rgba(255,255,255,0.0)');
  c.fillStyle = gl;
  c.fillRect(dx, dy, d.w * px, d.h * px);
  // nickel screws in the corners
  for (const [sx, sy] of [[0.45, 0.45], [W - 0.45, 0.45], [0.45, H - 0.45], [W - 0.45, H - 0.45]]) {
    c.fillStyle = '#C9CDD2';
    c.beginPath();
    c.arc(sx * px, sy * px, 0.17 * px, 0, 6.283);
    c.fill();
    c.strokeStyle = '#6A6E74';
    c.lineWidth = 0.04 * px;
    c.beginPath();
    c.moveTo((sx - 0.12) * px, sy * px);
    c.lineTo((sx + 0.12) * px, sy * px);
    c.stroke();
  }
  return { cv, w: W, h: H };
}
