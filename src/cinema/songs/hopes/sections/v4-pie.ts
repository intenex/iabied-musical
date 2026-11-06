import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { canvas, texture, laidPaper, inkText, font, measure, ruleBorder, hatch, fleuron, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';
import { clamp01, smooth } from '../../../kit/anim.ts';
import { HC } from '../palette.ts';
import { V4 } from '../copy.ts';
import { MASS } from './v4-orrery.ts';

/**
 * THE TWO 0.2% PIES (v4, builder C): letterpress cards on little brass easels.
 *  - 'planets': everything orbiting the Sun, by mass (Jupiter 71%, Saturn 21%,
 *    Neptune 4%, Uranus 3%; Earth a 0.2% sliver; NEVER "of all the mass").
 *  - 'money':   the fifty-billionaire's fortune; the ask, $100M of $50B, the
 *    SAME 0.2% sliver, drawn at the same place and size, with the same loupe.
 * Both slivers sit at twelve o'clock in stamp vermilion, with a loupe that
 * magnifies the sliver (it is 0.72° wide: a hair on the real pie).
 *
 * Words: copy.ts V4.planetPie / V4.moneyPie / V4.orrery.planets (SETUP).
 * Units: metres; the card is PIE.w × PIE.h, standing on its easel (the group's
 * origin is on the desk under the easel's front feet; the face looks down +z).
 */

export const PIE = { w: 0.1, h: 0.13, lean: 0.28 };
/** the sliver, as a fraction of the whole (0.2%) */
export const SLIVER = 0.002;
/** how much the loupe magnifies the sliver */
const LOUPE_X = 30;

type Kind = 'planets' | 'money';

/** where the two thin slices' words end (canvas px, right end of the baseline): left of the pie's shoulder, one over the other */
const THIN_LABEL: Record<string, [number, number]> = { neptune: [300, 262], uranus: [262, 318] };

/** canvas px of the pie centre, radius, and the loupe, on the card texture (for HUD hairlines) */
export const PIE_GEOM = { cw: 1000, ch: 1300, cx: 500, cy: 455, r: 245, lx: 800, ly: 700, lr: 112 };

function drawPie(c: CanvasRenderingContext2D, kind: Kind) {
  const { cw, ch, cx, cy, r, lx, ly, lr } = PIE_GEOM;
  laidPaper(c, cw, ch, { seed: kind === 'money' ? 31 : 17 });
  ruleBorder(c, cw, ch, 34, HC.ink, 1);
  const words = kind === 'planets' ? V4.planetPie : V4.moneyPie;
  inkText(c, words.head, cw / 2, 120, { font: font('display', 800, kind === 'planets' ? 46 : 64), color: HC.ink, align: 'center', track: 4, maxW: cw - 120 });
  fleuron(c, cw / 2, 165, 16);
  // segments clockwise from twelve o'clock: the sliver first
  const top = -Math.PI / 2;
  const segs: { f: number; label?: string; tone: number; out?: [number, number] }[] = [];
  if (kind === 'planets') {
    const P = V4.orrery.planets;
    const tot = Object.values(MASS).reduce((a, b) => a + b, 0);
    segs.push({ f: SLIVER, tone: -1 });
    segs.push({ f: MASS.jupiter / tot, label: P.jupiter, tone: 0.22 });
    segs.push({ f: MASS.saturn / tot, label: P.saturn, tone: 0.5 });
    segs.push({ f: MASS.uranus / tot, label: P.uranus, tone: 0.75, out: THIN_LABEL.uranus });
    segs.push({ f: MASS.neptune / tot, label: P.neptune, tone: 0.35, out: THIN_LABEL.neptune });
    const used = segs.reduce((a, s) => a + s.f, 0);
    segs.push({ f: Math.max(0, 1 - used), tone: 0.6 });
  } else {
    segs.push({ f: SLIVER, tone: -1 });
    segs.push({ f: 1 - SLIVER, tone: 0.3 });
  }
  let a0 = top;
  for (const s of segs) {
    const a1 = a0 + s.f * Math.PI * 2;
    if (s.tone >= 0) {
      c.save();
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, r, a0, a1);
      c.closePath();
      c.clip();
      hatch(c, [cx - r, cy - r, cx + r, cy + r], 0.6 + s.tone * 1.5, 7, s.tone, HC.ink);
      c.restore();
      c.strokeStyle = HC.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
      c.stroke();
      if (s.label && s.f > 0.025) {
        const am = (a0 + a1) / 2;
        const inside = s.f > 0.15;
        if (inside) {
          // on a paper patch sized from the word, the word's caps centred on it
          const lf = font('serifItalic', 600, 40);
          const tx = cx + Math.cos(am) * r * 0.58;
          const ty = cy + Math.sin(am) * r * 0.58;
          const hw = measure(c, s.label, lf) / 2 + 22;
          c.save();
          c.font = lf;
          const cap = c.measureText('H').actualBoundingBoxAscent;
          c.restore();
          c.fillStyle = 'rgba(239,230,210,0.88)';
          c.fillRect(tx - hw, ty - cap / 2 - 22, hw * 2, cap + 44);
          inkText(c, s.label, tx, ty + cap / 2, { font: lf, color: HC.ink, align: 'center' });
        } else if (s.out) {
          // a thin slice's word stands clear of the pie on a leader line (sweep 8: URANUS and NEPTUNE printed over each
          // other above the pie, the pencil's line through them)
          const lf = font('serifItalic', 600, 30);
          const rx = cx + Math.cos(am) * r;
          const ry = cy + Math.sin(am) * r;
          c.strokeStyle = HC.ink;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(rx, ry);
          c.lineTo(s.out[0] + 8, s.out[1] - 8);
          c.stroke();
          inkText(c, s.label, s.out[0], s.out[1], { font: lf, color: HC.ink, align: 'right' });
        }
      }
    }
    a0 = a1;
  }
  c.strokeStyle = HC.ink;
  c.lineWidth = 5;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.stroke();
  // the sliver: a vermilion hairline wedge at twelve o'clock (true width)
  const sa = top;
  const sb = top + SLIVER * Math.PI * 2;
  c.fillStyle = HC.stamp;
  c.beginPath();
  c.moveTo(cx, cy);
  c.arc(cx, cy, r + 10, sa - 0.004, sb + 0.004);
  c.closePath();
  c.fill();
  // the loupe: the sliver magnified
  const tip = { x: cx + Math.cos((sa + sb) / 2) * r * 0.86, y: cy + Math.sin((sa + sb) / 2) * r * 0.86 };
  c.strokeStyle = HC.stamp;
  c.lineWidth = 3;
  c.setLineDash([10, 8]);
  c.beginPath();
  c.moveTo(tip.x + 8, tip.y);
  c.quadraticCurveTo(cx + r * 0.9, cy - r * 0.95, lx, ly - lr - 6);
  c.stroke();
  c.setLineDash([]);
  c.save();
  c.beginPath();
  c.arc(lx, ly, lr, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = '#F4ECDA';
  c.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
  // the magnified rim and wedge: the wedge seen through the glass is LOUPE_X× wider
  const mcx = lx;
  const mcy = ly + lr * 2.2;
  const mr = lr * 2.9;
  hatch(c, [lx - lr, ly - lr, lx + lr, ly + lr], 0.9, 9, 0.25, HC.ink);
  c.fillStyle = HC.stamp;
  c.beginPath();
  c.moveTo(mcx, mcy);
  const half = (SLIVER * Math.PI * 2 * LOUPE_X) / 2;
  c.arc(mcx, mcy, mr, top - half, top + half);
  c.closePath();
  c.fill();
  c.strokeStyle = HC.ink;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(mcx, mcy, mr, top - 0.6, top + 0.6);
  c.stroke();
  c.restore();
  c.strokeStyle = '#7a5a26';
  c.lineWidth = 12;
  c.beginPath();
  c.arc(lx, ly, lr + 6, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = HC.ink;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(lx, ly, lr + 13, 0, Math.PI * 2);
  c.stroke();
  // the sliver's caption beside the loupe
  inkText(c, words.slice, 280, 790, { font: font('display', 900, 84), color: HC.stamp, align: 'center', track: 3 });
  inkText(c, words.pct, 280, 885, { font: font('display', 900, 104), color: HC.stamp, align: 'center' });
  // the equation, big enough to read on a phone in the insert: split before " of "
  c.fillStyle = HC.ink;
  c.fillRect(70, 1005, cw - 140, 3);
  const cut = words.line.indexOf(' of ');
  const l1 = cut > 0 ? words.line.slice(0, cut) : words.line;
  const l2 = cut > 0 ? words.line.slice(cut + 1) : '';
  inkText(c, l1, cw / 2, 1105, { font: font('display', 900, 86), color: HC.ink, align: 'center', track: 2, maxW: cw - 110 });
  if (l2) inkText(c, l2, cw / 2, 1200, { font: font('serif', 600, 54), color: HC.ink, align: 'center', maxW: cw - 100 });
}

export class PieCard {
  readonly group = new THREE.Group();
  /** the card itself (child of the easel pivot) */
  readonly card: THREE.Mesh;
  private pivot = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  constructor(cin: Cinema, readonly kind: Kind) {
    const [cv, c] = canvas(PIE_GEOM.cw, PIE_GEOM.ch);
    drawPie(c, kind);
    const map = texture(cv, true);
    this.mat = officeMat(cin, { map, color: paperTone(), roughness: 0.85, env: 0.06, emissive: new THREE.Color(1, 0.95, 0.85), emissiveMap: map, emissiveIntensity: 0 });
    const back = officeMat(cin, { color: 0xd8ccb0, roughness: 0.9, env: 0.04 });
    const geo = new THREE.BoxGeometry(PIE.w, PIE.h, 0.0015);
    geo.translate(0, PIE.h / 2, 0);
    this.card = new THREE.Mesh(geo, [back, back, back, back, this.mat, back]);
    this.card.castShadow = this.card.receiveShadow = true;
    // the easel: two brass legs and a ledge, the card leaning back on it
    const brass = officeMat(cin, { color: HC.brass, metalness: 1, roughness: 0.3, env: 0.7 });
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(PIE.w * 0.9, 0.003, 0.008), brass);
    ledge.position.set(0, 0.012, 0.004);
    const legGeo = new THREE.CylinderGeometry(0.0015, 0.0015, PIE.h * 0.95, 8);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, brass);
      // (sweep 8: at z -0.015 the legs' upper half came through the leaning card, two gold streaks on its face)
      leg.position.set(sx * PIE.w * 0.36, PIE.h * 0.44, -0.021);
      leg.rotation.x = -PIE.lean * 0.9;
      leg.castShadow = true;
      this.group.add(leg);
    }
    const back3 = new THREE.Mesh(legGeo, brass);
    back3.position.set(0, PIE.h * 0.4, -0.05);
    back3.rotation.x = 0.35;
    this.group.add(ledge, back3);
    this.pivot.position.set(0, 0.012, 0.0);
    this.pivot.add(this.card);
    this.group.add(this.pivot);
  }
  /**
   * up: 0 lying flat face-up on the ledge (hidden behind it) .. 1 leaning on the easel.
   * glow: 0..1 the face catches extra light (the sliver's moment).
   */
  set(p: { up?: number; glow?: number; show?: number }) {
    const up = smooth(clamp01(p.up ?? 1));
    this.group.visible = (p.show ?? 1) > 0.001;
    this.pivot.rotation.x = -PIE.lean - (1 - up) * (Math.PI / 2 - PIE.lean);
    this.mat.emissiveIntensity = 0.03 + 0.12 * (p.glow ?? 0);
  }
  /** world point of the sliver's tip on the face (for hairlines) */
  sliverWorld(out = new THREE.Vector3()) {
    return this.facePoint(PIE_GEOM.cx, PIE_GEOM.cy - PIE_GEOM.r * 0.9, out);
  }
  /** world point of the loupe's centre */
  loupeWorld(out = new THREE.Vector3()) {
    return this.facePoint(PIE_GEOM.lx, PIE_GEOM.ly, out);
  }
  /** world point of the card's top centre */
  topWorld(out = new THREE.Vector3()) {
    return this.facePoint(PIE_GEOM.cw / 2, 0, out);
  }
  /** a texture pixel (x right, y down) → world, on the card face */
  facePoint(px: number, py: number, out = new THREE.Vector3()) {
    const x = (px / PIE_GEOM.cw - 0.5) * PIE.w;
    const y = (1 - py / PIE_GEOM.ch) * PIE.h;
    this.card.updateWorldMatrix(true, false);
    return out.set(x, y, 0.001).applyMatrix4(this.card.matrixWorld);
  }
}
