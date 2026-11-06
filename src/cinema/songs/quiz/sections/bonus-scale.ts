import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { canvas, texture } from '../../../heroes/hc-art.ts';
import { QZ } from '../palette.ts';
import { BONUS } from '../copy.ts';
import { physMat, stdMat, showMats } from './bonus-kit.ts';

/**
 * THE BIG SCALE (builder D; bonus "so where'd the TONS of wood come from?"): a
 * 1960s show-prop weighing machine, a cream dial in a brass bezel under glass
 * on a turquoise lacquer column, its brass linkage running to the plinth (the
 * tree stands on it). The needle swings from GRAMS (the acorn) round to TONS.
 *
 *   const sc = new BigScale(cin)
 *   sc.group                       origin at the foot of the column on the deck; the dial faces +z
 *   sc.set({ needle })             0 = GRAMS … 1 = TONS (overshoot allowed)
 *   sc.dialCentre(out?)            world centre of the dial face
 *   needleAt(t, tGrow0, tTons)     the needle: creeps up as the tree grows, then slams to TONS with an overshoot
 */

export const SCALE = {
  /** the dial's centre height (m) and radius */
  y: 1.72,
  r: 0.4,
  /** the needle's sweep: from GRAMS (angle a0) clockwise to TONS (a1), radians from 12 o'clock */
  a0: -2.35,
  a1: 2.35,
  /** the face's words (fractions of the face's width from its centre; sweep 8: WEIGHT lay across GRAMS and the TONS plate, and the needle's rest cut through TONS):
   *  GRAMS, KILOS and TONS at 9, 12 and 3 o'clock, inside the ticks and clear of the hub; at rest the needle's tip lies past TONS, under its plate;
   *  WEIGHT in the dead zone at 6 o'clock, where the needle never goes */
  marks: { r: 0.215, w: 0.26, h: 0.09, tonsH: 0.112, headY: 0.255, headW: 0.3, headH: 0.07 },
  /** the glass over the face: enough for its hot reflection, little enough to keep the ink black (at 0.12 / env 1.4 it greyed the whole face) */
  glass: { opacity: 0.05, env: 0.9 },
};

export class BigScale {
  readonly group = new THREE.Group();
  private needle = new THREE.Group();
  private dial = new THREE.Group();
  constructor(cin: Cinema) {
    const M = showMats(cin);
    // the column: a stepped base, a fluted lacquer shaft with gold bands, a capital under the dial
    const prof: [number, number][] = [
      [0, 0],
      [0.3, 0],
      [0.3, 0.06],
      [0.24, 0.09],
      [0.24, 0.12],
      [0.11, 0.16],
      [0.09, 0.2],
      [0.09, SCALE.y - SCALE.r - 0.16],
      [0.13, SCALE.y - SCALE.r - 0.1],
      [0.13, SCALE.y - SCALE.r - 0.04],
      [0, SCALE.y - SCALE.r - 0.04],
    ];
    const col = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40), M.turquoise);
    this.group.add(col);
    for (const y of [0.24, 0.62, 1.0]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.093, 0.009, 8, 32), M.gold);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      this.group.add(band);
    }
    // the dial head: a deep brass drum, the face, a glass cover with a hot reflection
    this.dial.position.y = SCALE.y;
    this.group.add(this.dial);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(SCALE.r + 0.05, SCALE.r + 0.05, 0.16, 64), M.brass);
    drum.rotation.x = Math.PI / 2;
    drum.position.z = -0.06;
    this.dial.add(drum);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(SCALE.r + 0.035, 0.03, 16, 96), M.gold);
    bezel.position.z = 0.03;
    this.dial.add(bezel);
    const [fc, fx] = canvas(1400, 1400);
    this.paintFace(fx, 1400);
    const faceTex = texture(fc, true);
    const face = new THREE.Mesh(new THREE.CircleGeometry(SCALE.r, 96), stdMat(cin, { map: faceTex, roughness: 0.55, emissive: new THREE.Color(1, 1, 1), emissiveMap: faceTex, emissiveIntensity: 0.08, env: 0.1 }));
    face.position.z = 0.021;
    this.dial.add(face);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(SCALE.r * 3, 48, 16, 0, Math.PI * 2, 0, Math.asin(1 / 3)), physMat(cin, { color: '#ffffff', roughness: 0.03, transparent: true, opacity: SCALE.glass.opacity, env: SCALE.glass.env, clearcoat: 1, depthWrite: false }));
    glass.rotation.x = Math.PI / 2;
    glass.position.z = 0.03 - SCALE.r * 3 * Math.cos(Math.asin(1 / 3)) + 0.03;
    this.dial.add(glass);
    // the needle: a black lacquer spear with a brass counterweight and hub
    const blk = physMat(cin, { color: '#121212', roughness: 0.3, clearcoat: 1, env: 0.4 });
    const spear = new THREE.Shape();
    spear.moveTo(-0.012, -0.08);
    spear.lineTo(0.012, -0.08);
    spear.lineTo(0.005, SCALE.r * 0.86);
    spear.lineTo(0, SCALE.r * 0.92);
    spear.lineTo(-0.005, SCALE.r * 0.86);
    spear.closePath();
    const sg = new THREE.ExtrudeGeometry(spear, { depth: 0.008, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 });
    const sp = new THREE.Mesh(sg, blk);
    this.needle.add(sp);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 24), M.gold);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.012;
    this.needle.add(hub);
    const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 24), M.brass);
    cw.rotation.x = Math.PI / 2;
    cw.position.set(0, -0.085, 0.005);
    this.needle.add(cw);
    this.needle.position.z = 0.03;
    this.dial.add(this.needle);
    // the linkage to the plinth: a brass rod at the column's foot
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 12), M.brass);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0.6, 0.05, 0);
    this.group.add(rod);
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
    void hash;
  }
  private paintFace(c: CanvasRenderingContext2D, S: number) {
    const cx = S / 2;
    c.fillStyle = QZ.cream;
    c.beginPath();
    c.arc(cx, cx, cx, 0, Math.PI * 2);
    c.fill();
    // a turquoise outer band with tick marks
    c.strokeStyle = QZ.turquoise;
    c.lineWidth = S * 0.06;
    c.beginPath();
    c.arc(cx, cx, cx * 0.9, 0, Math.PI * 2);
    c.stroke();
    const R = cx * 0.8;
    c.strokeStyle = '#16120E';
    for (let i = 0; i <= 60; i++) {
      const a = SCALE.a0 + ((SCALE.a1 - SCALE.a0) * i) / 60 - Math.PI / 2;
      const big = i % 10 === 0;
      c.lineWidth = big ? S * 0.008 : S * 0.003;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * R, cx + Math.sin(a) * R);
      c.lineTo(cx + Math.cos(a) * (R - (big ? S * 0.06 : S * 0.03)), cx + Math.sin(a) * (R - (big ? S * 0.06 : S * 0.03)));
      c.stroke();
    }
    // the three marks: GRAMS at the start, KILOS at the middle, TONS at the end (TONS in red-free gold-on-black)
    const marks = BONUS.dial.marks;
    const K = SCALE.marks;
    marks.forEach((m, i) => {
      const u = i / (marks.length - 1);
      const a = -Math.PI + Math.PI * u; // 9 o'clock over the top to 3 o'clock
      const last = i === marks.length - 1;
      const x = cx + Math.cos(a) * S * K.r;
      const y = cx + Math.sin(a) * S * K.r;
      const bw = S * K.w;
      const bh = S * (last ? K.tonsH : K.h);
      if (last) {
        // TONS: a black enamel plate with a gold rule and gold letters
        c.fillStyle = '#121010';
        c.fillRect(x - bw / 2, y - bh / 2, bw, bh);
        c.strokeStyle = QZ.gold;
        c.lineWidth = S * 0.008;
        c.strokeRect(x - bw / 2 + S * 0.008, y - bh / 2 + S * 0.008, bw - S * 0.016, bh - S * 0.016);
        c.fillStyle = QZ.goldHot;
      } else c.fillStyle = '#16120E';
      drawFitted(c, fitText(c, m, { x: x - bw / 2, y: y - bh / 2, w: bw, h: bh }, { minSize: 8, id: 'quiz/bonus/dial-mark', family: 'Big Shoulders Display', weight: 900, maxSize: 220, upper: true, padding: Math.round(bh * 0.16) }));
    });
    c.fillStyle = '#16120E';
    drawFitted(c, fitText(c, BONUS.dial.head, { x: cx - (S * K.headW) / 2, y: cx + S * K.headY, w: S * K.headW, h: S * K.headH }, { minSize: 8, id: 'quiz/bonus/dial-head', family: 'Martian Mono', weight: 500, maxSize: 90, upper: true, tracking: 0.2 }));
  }
  set(p: { needle: number }) {
    const a = SCALE.a0 + (SCALE.a1 - SCALE.a0) * p.needle;
    this.needle.rotation.z = -a;
  }
  dialCentre(out = new THREE.Vector3()) {
    return this.dial.localToWorld(out.set(0, 0, 0.03));
  }
}

/** the needle: near GRAMS for the acorn, creeping up as the tree grows, then a slam to TONS with an overshoot on "tons" */
export function needleAt(t: number, tGrow0: number, tTons: number) {
  const creep = 0.02 + 0.3 * clamp01((t - tGrow0) / Math.max(0.1, tTons - tGrow0)) ** 2;
  if (t < tTons - 0.08) return creep;
  const u = t - (tTons - 0.08);
  const target = 1;
  const k = 1 - Math.exp(-u * 14) * Math.cos(u * 22);
  return creep + (target - creep) * k;
}
