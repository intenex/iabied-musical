import * as THREE from 'three';
import { fitWidth } from '../../../kit/fit.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { satin, chrome } from '../../../heroes/ic-studio.ts';
import { IC } from '../palette.ts';
import { V3 } from '../copy.ts';

/**
 * THE REPORT CARD (verse 3, shot D; builder D). A cream school report card
 * clipped to Mink's brow with a chrome binder clip. It swings down over the
 * chat on "But training", and a red pen grades only the outside: it writes
 * A+ beside THE OUTSIDE: its smile on "grades", circles it and draws a ☺ on
 * "outside"; THE INSIDE: what it wants gets a grey NOT GRADED.
 *
 * Units: 1 = 10 cm. The card hangs from its top edge (the group's origin is
 * the clip's hinge); its face points +z. Words: copy.ts V3.card.
 */

export const CARD = { w: 2.05, h: 1.5 };
const CW = 1400;
const CH = Math.round((CW * CARD.h) / CARD.w);

const lin = (h: string) => new THREE.Color(h);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export interface CardInk {
  /** 0..1 the A+ being written */
  a: number;
  /** 0..1 the circle round the A+ and the ☺ */
  circle: number;
  /** 0..1 the grey NOT GRADED stamp */
  stamp: number;
}

/** stroke a polyline progressively (p = 0..1 of its length) */
function strokeP(c: CanvasRenderingContext2D, pts: [number, number][], p: number) {
  if (p <= 0) return;
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let left = L * clamp01(p);
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length && left > 0; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const k = Math.min(1, left / d);
    c.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k);
    left -= d;
  }
  c.stroke();
}
const arcPts = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 40): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });

export class ReportCard {
  readonly group = new THREE.Group();
  /** the card (child of group), offset so its top edge is at the hinge */
  readonly leaf = new THREE.Group();
  private cv = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private key = '';

  constructor(env: THREE.Texture) {
    this.cv.width = CW;
    this.cv.height = CH;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const g = new THREE.PlaneGeometry(CARD.w, CARD.h, 24, 16);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (CARD.w / 2);
      const y = p.getY(i) / (CARD.h / 2);
      // a slight bow (card stock), the bottom corner curling toward the viewer
      p.setZ(i, 0.05 * (1 - x * x) + 0.03 * Math.max(0, -y) * Math.max(0, x));
    }
    g.computeVertexNormals();
    const paper = satin(lin('#FFF8EC'), env, { roughness: 0.7, env: 0.25 });
    paper.map = this.tex;
    paper.side = THREE.DoubleSide;
    const card = new THREE.Mesh(g, paper);
    card.position.y = -CARD.h / 2;
    card.castShadow = true;
    this.leaf.add(card);
    // the binder clip at the top centre
    const clip = new THREE.Group();
    const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.22, 0.12, 2, 0.03), new THREE.MeshPhysicalMaterial({ color: lin(IC.pinkDeep), roughness: 0.3, clearcoat: 1, envMap: env, envMapIntensity: 0.7 }));
    jaw.position.set(0.62, -0.06, 0.04);
    clip.add(jaw);
    const wire = chrome(env, { roughness: 0.1 });
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 24, Math.PI), wire);
      h.position.set(0.62 + s * 0.1, 0.04, 0.1);
      h.rotation.set(-0.5, 0, Math.PI / 2 * s * 0 );
      clip.add(h);
    }
    this.leaf.add(clip);
    this.group.add(this.leaf);
    this.draw({ a: 0, circle: 0, stamp: 0 });
  }

  /** redraw the ink (call from prepare); skips if unchanged */
  draw(ink: CardInk) {
    const key = [ink.a, ink.circle, ink.stamp].map((v) => clamp01(v).toFixed(3)).join('|');
    if (key === this.key) return;
    this.key = key;
    const c = this.cv.getContext('2d')!;
    const W = CW;
    const H = CH;
    // paper, a pink band, faint rules
    c.fillStyle = '#FFF8EC';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#FFB3D3';
    c.fillRect(0, 0, W, 190);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(0, 0, W, 12);
    c.strokeStyle = 'rgba(120,150,210,0.25)';
    c.lineWidth = 2;
    for (let y = 300; y < H - 40; y += 70) {
      c.beginPath();
      c.moveTo(60, y);
      c.lineTo(W - 60, y);
      c.stroke();
    }
    c.strokeStyle = 'rgba(242,85,154,0.35)';
    c.beginPath();
    c.moveTo(150, 190);
    c.lineTo(150, H);
    c.stroke();
    c.fillStyle = IC.ink;
    c.textBaseline = 'alphabetic';
    c.font = '900 108px "Big Shoulders Display"';
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '6px';
    c.fillText(V3.card.title, 70, 128);
    c.font = '600 34px "Martian Mono"';
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '1px';
    c.fillStyle = '#7A2B57';
    c.fillText(V3.card.sub, 72, 172);
    // rows
    const rowY = [395, 735];
    c.font = '700 60px "Inter Tight"';
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.fillStyle = IC.ink;
    c.fillText(V3.card.rowA, 190, rowY[0]);
    c.fillText(V3.card.rowB, 190, rowY[1]);
    // grade boxes
    c.strokeStyle = 'rgba(27,20,32,0.55)';
    c.lineWidth = 4;
    for (const y of rowY) c.strokeRect(1010, y - 150, 330, 210);
    // the red pen: the grade, written left to right (a clip sweeps across it)
    const a = clamp01(ink.a);
    if (a > 0) {
      c.save();
      // the grade sits inside its box (330 x 210): 200 px keeps the A's apex and the + clear of the box line
      c.font = 'italic 800 200px "Fraunces"';
      const gw = c.measureText(V3.card.gradeA).width;
      const gx = 1175 - gw / 2;
      c.beginPath();
      c.rect(gx - 20, rowY[0] - 260, (gw + 40) * a, 360);
      c.clip();
      c.fillStyle = '#E8202A';
      c.textBaseline = 'alphabetic';
      c.translate(1175, rowY[0] + 20);
      c.rotate(-0.08);
      c.fillText(V3.card.gradeA, -gw / 2, 0);
      c.restore();
    }
    c.strokeStyle = '#E8202A';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // the circle round the grade, then the ☺ next to the row text
    const ci = clamp01(ink.circle);
    c.lineWidth = 9;
    strokeP(c, arcPts(1175, rowY[0] - 48, 170, 112, -2.4, -2.4 + Math.PI * 2.15, 60), ci / 0.6);
    const sx = 950;
    const sy = rowY[0] - 22;
    c.lineWidth = 9;
    strokeP(c, arcPts(sx, sy, 58, 58, 0, Math.PI * 2, 48), (ci - 0.55) / 0.25);
    c.fillStyle = '#E8202A';
    if (ci > 0.82) {
      c.beginPath();
      c.arc(sx - 20, sy - 14, 7, 0, Math.PI * 2);
      c.arc(sx + 20, sy - 14, 7, 0, Math.PI * 2);
      c.fill();
    }
    strokeP(c, arcPts(sx, sy + 4, 32, 26, 0.25, Math.PI - 0.25, 20), (ci - 0.86) / 0.14);
    // NOT GRADED: a grey rubber stamp, a little crooked
    const st = clamp01(ink.stamp);
    if (st > 0) {
      c.save();
      c.translate(1175, rowY[1] - 45);
      c.rotate(-0.12);
      const sc = 1 + 0.25 * (1 - st);
      c.scale(sc, sc);
      c.globalAlpha = Math.min(1, st * 1.6) * 0.85;
      c.strokeStyle = '#7C7884';
      c.lineWidth = 8;
      c.strokeRect(-150, -52, 300, 104);
      c.fillStyle = '#7C7884';
      // the words fit inside the stamp's frame with 14 px to spare each side
      fitWidth(c, V3.card.gradeB, 300 - 8 - 28, { id: 'icecream/v3/not-graded', family: 'Big Shoulders Display', weight: 900, maxSize: 64, tracking: 4 / 64 });
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(V3.card.gradeB, 0, 4);
      c.restore();
    }
    this.tex.needsUpdate = true;
  }

  /** world point on the card face (u, v 0..1 from bottom-left) */
  facePoint(u: number, v: number, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return this.leaf.localToWorld(out.set((u - 0.5) * CARD.w, -CARD.h + v * CARD.h, 0.06));
  }
}
