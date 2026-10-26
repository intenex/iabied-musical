import * as THREE from 'three';
import { clamp01, seg } from '../../../kit/anim.ts';
import { hashN } from '../../../heroes/growth.ts';
import { BRIDGE } from '../copy.ts';

/**
 * BRIDGE S9–S10 (builder E) · the six-finger hand.
 *
 * Ch. 1: in 2021 generative-art AIs drew "impossible, eldritch hands"; hasty
 * people said "Illustrators' jobs are safe"; the AIs got better. A pencil
 * sketch on an easel draws itself: a hand with six digits. A painted sign
 * pops up beside it: ILLUSTRATORS' JOBS ARE SAFE (the masks laugh). On
 * "That's as dumb as it's ever gonna be" the wrong hand erases itself and a
 * right one draws in, shaded; the sign is quietly lowered.
 *
 * Words: copy.ts BRIDGE.hands. The sheet's canvas is redrawn in prepare().
 */

const CW = 900;
const CH = 1200;
type Pt = [number, number];
type Stroke = { pts: Pt[]; w: number; a: number };

function lenOf(pts: Pt[]) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

/** a digit's outline (left side up, round tip, right side down) and its knuckle creases */
function digit(base: Pt, ang: number, L: number, w: number, bend: number, seed: number, nail: boolean): Stroke[] {
  const N = 14;
  const c: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = ang + bend * u * u;
    const prev = c[i - 1] ?? base;
    if (i === 0) c.push(base);
    else c.push([prev[0] + Math.sin(a) * (L / N), prev[1] - Math.cos(a) * (L / N)]);
  }
  const off = (i: number, s: number): Pt => {
    const u = i / N;
    const p = c[i];
    const q = c[Math.min(N, i + 1)];
    const r = c[Math.max(0, i - 1)];
    const dx = q[0] - r[0];
    const dy = q[1] - r[1];
    const l = Math.hypot(dx, dy) || 1;
    const ww = w * (1 - 0.22 * u) * (1 + 0.06 * Math.sin(u * 9 + seed));
    return [p[0] + (-dy / l) * ww * s, p[1] + (dx / l) * ww * s];
  };
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    left.push(off(i, -1));
    right.push(off(i, 1));
  }
  // round tip
  const tip: Pt[] = [];
  const tA = c[N];
  const lt = left[N];
  for (let k = 1; k < 8; k++) {
    const th = (k / 8) * Math.PI;
    const dx = lt[0] - tA[0];
    const dy = lt[1] - tA[1];
    const ex = Math.cos(th) * dx - Math.sin(th) * dy * 1.0;
    const ey = Math.sin(th) * dx + Math.cos(th) * dy;
    tip.push([tA[0] + ex * 1.0 + Math.sin(ang + bend) * w * 0.35 * Math.sin(th), tA[1] + ey - Math.cos(ang + bend) * w * 0.35 * Math.sin(th)]);
  }
  const outline: Pt[] = [...left, ...tip, ...right.reverse()];
  const out: Stroke[] = [{ pts: outline, w: 3.2, a: 0.9 }];
  // knuckle creases
  for (const u of [0.38, 0.68]) {
    const i = Math.round(u * N);
    const a = off(i, -0.75);
    const b = off(i, 0.75);
    const m: Pt = [(a[0] + b[0]) / 2 + Math.sin(ang) * 4, (a[1] + b[1]) / 2 - Math.cos(ang) * 4];
    out.push({ pts: [a, m, b], w: 1.6, a: 0.55 });
  }
  if (nail) {
    const t = c[N - 1];
    const a0 = ang + bend;
    const pts: Pt[] = [];
    for (let k = 0; k <= 8; k++) {
      const th = Math.PI * (k / 8);
      const rx = Math.cos(th) * w * 0.5;
      const ry = -Math.sin(th) * w * 0.55;
      pts.push([t[0] + Math.cos(a0) * rx - Math.sin(a0) * ry * -1, t[1] + Math.sin(a0) * rx + Math.cos(a0) * ry * -1]);
    }
    out.push({ pts, w: 1.3, a: 0.45 });
  }
  return out;
}

function palm(top: Pt[], wristL: Pt, wristR: Pt, cuff: boolean): Stroke[] {
  const out: Stroke[] = [];
  // the sides of the palm down to the wrist
  out.push({ pts: [top[0], [top[0][0] - 18, top[0][1] + 120], [wristL[0] - 6, wristL[1] - 60], wristL], w: 3.2, a: 0.9 });
  out.push({ pts: [top[1], [top[1][0] + 14, top[1][1] + 140], [wristR[0] + 4, wristR[1] - 70], wristR], w: 3.2, a: 0.9 });
  if (cuff) out.push({ pts: [[wristL[0] - 30, wristL[1] + 8], [(wristL[0] + wristR[0]) / 2, wristL[1] + 22], [wristR[0] + 30, wristR[1] + 8]], w: 3.0, a: 0.8 });
  return out;
}

/**
 * the 2021 hand: SIX digits in all (a thumb, four fingers, and one extra
 * sprouting oddly beside the little finger). Count them before changing this:
 * an earlier version drew a thumb plus six fingers, seven digits
 * (docs/progress/02-and-yet-r2.md, item 8). The last entry is the extra one;
 * SIXTH_TIP below points at it.
 */
function badHand(): Stroke[] {
  const S: Stroke[] = [];
  const cx = 450;
  const top = 640;
  const fingers = [
    { x: cx - 112, ang: -0.3, L: 240, w: 25, b: 0.1 },
    { x: cx - 44, ang: -0.1, L: 280, w: 25, b: 0.02 },
    { x: cx + 24, ang: 0.08, L: 268, w: 24, b: -0.08 },
    { x: cx + 90, ang: 0.24, L: 228, w: 22, b: -0.16 },
    { x: cx + 146, ang: 0.52, L: 170, w: 20, b: -0.45 },
  ];
  // thumb from the left side
  S.push(...digit([cx - 150, top + 150], -1.0, 175, 30, 0.45, 1, false));
  fingers.forEach((f, i) => S.push(...digit([f.x, top + (i === 0 || i === fingers.length - 1 ? 16 : 0)], f.ang, f.L, f.w, f.b, i + 2, false)));
  S.push(...palm([[cx - 150, top + 160], [cx + 170, top + 40]], [cx - 105, top + 420], [cx + 95, top + 420], false));
  // the smudged, melted palm crease of the early models
  S.push({ pts: [[cx - 120, top + 150], [cx - 40, top + 120], [cx + 30, top + 180], [cx + 100, top + 150]], w: 2, a: 0.5 });
  return S;
}

/** a right hand: four fingers and a thumb, a nail on each, a cuff */
function goodHand(): Stroke[] {
  const S: Stroke[] = [];
  const cx = 455;
  const top = 640;
  S.push(...digit([cx - 145, top + 170], -1.05, 185, 30, 0.5, 11, true));
  const F = [
    { x: cx - 96, ang: -0.16, L: 255, w: 25, b: 0.06 },
    { x: cx - 32, ang: -0.04, L: 285, w: 26, b: 0.02 },
    { x: cx + 32, ang: 0.07, L: 270, w: 25, b: -0.02 },
    { x: cx + 92, ang: 0.2, L: 215, w: 22, b: -0.06 },
  ];
  F.forEach((f, i) => S.push(...digit([f.x, top + (i === 0 || i === 3 ? 14 : 0)], f.ang, f.L, f.w, f.b, i + 12, true)));
  S.push(...palm([[cx - 145, top + 175], [cx + 118, top + 30]], [cx - 100, top + 430], [cx + 90, top + 430], true));
  S.push({ pts: [[cx - 110, top + 175], [cx - 40, top + 150], [cx + 40, top + 160], [cx + 100, top + 120]], w: 1.6, a: 0.45 });
  S.push({ pts: [[cx - 95, top + 215], [cx - 70, top + 290], [cx - 75, top + 380]], w: 1.6, a: 0.45 });
  // hatching: the shadow side of the palm and the fingers
  for (let k = 0; k < 26; k++) {
    const y = top + 60 + k * 13;
    S.push({ pts: [[cx + 40 + (k % 3) * 4, y + 26], [cx + 96 - k * 0.6, y]], w: 1.1, a: 0.32 });
  }
  F.forEach((f, i) => {
    for (let k = 0; k < 10; k++) {
      const u = 0.12 + k * 0.075;
      const bx = f.x + Math.sin(f.ang) * f.L * u + Math.cos(f.ang) * 8;
      const by = top - Math.cos(f.ang) * f.L * u + Math.sin(f.ang) * 8;
      S.push({ pts: [[bx, by + 6], [bx + 14, by - 6]], w: 1, a: 0.3 + 0.02 * i });
    }
  });
  return S;
}

function paperBase() {
  const cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = CH;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(CW / 2, CH / 2, 100, CW / 2, CH / 2, CH * 0.75);
  g.addColorStop(0, '#ECE6D8');
  g.addColorStop(1, '#C9C0AE');
  c.fillStyle = g;
  c.fillRect(0, 0, CW, CH);
  // tooth of the paper
  const img = c.getImageData(0, 0, CW, CH);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (hashN(i * 0.37) - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  c.putImageData(img, 0, 0);
  return cv;
}

function drawStrokes(c: CanvasRenderingContext2D, S: Stroke[], u: number, alpha: number, seed: number, weight = 1) {
  const total = S.reduce((a, s) => a + lenOf(s.pts), 0);
  let budget = clamp01(u) * total;
  for (const s of S) {
    if (budget <= 0) break;
    const L = lenOf(s.pts);
    const take = Math.min(1, budget / L);
    budget -= L;
    // the visible part of this stroke
    const pts: Pt[] = [s.pts[0]];
    let acc = 0;
    for (let i = 1; i < s.pts.length; i++) {
      const d = Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
      if (acc + d > take * L) {
        const f = (take * L - acc) / d;
        pts.push([s.pts[i - 1][0] + (s.pts[i][0] - s.pts[i - 1][0]) * f, s.pts[i - 1][1] + (s.pts[i][1] - s.pts[i - 1][1]) * f]);
        break;
      }
      acc += d;
      pts.push(s.pts[i]);
    }
    // graphite: a firm pass and a looser one
    for (let pass = 0; pass < 2; pass++) {
      c.beginPath();
      pts.forEach((p, i) => {
        const j = pass ? (hashN(i * 1.7 + seed + pass) - 0.5) * 2.2 : 0;
        if (i === 0) c.moveTo(p[0] + j, p[1] + j);
        else c.lineTo(p[0] + j, p[1] - j);
      });
      c.strokeStyle = `rgba(18,16,15,${Math.min(1, (pass ? 0.4 : 1.15) * s.a) * alpha})`;
      c.lineWidth = s.w * (pass ? 0.7 : 1) * weight;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.stroke();
    }
  }
}

export class Sketch {
  readonly group = new THREE.Group();
  readonly sheet: THREE.Mesh;
  readonly sign = new THREE.Group();
  private cv = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  private base = paperBase();
  private tex: THREE.CanvasTexture;
  private bad = badHand();
  private good = goodHand();
  readonly W = 0.42;
  readonly H = 0.56;
  private key = '';
  /** the sign's painted faces (one material, both sides) and their own glow; shadeSign() dims them */
  private signFace!: THREE.MeshPhysicalMaterial;
  private readonly signGlow = new THREE.Color(0.3, 0.3, 0.32);
  constructor() {
    this.cv.width = CW;
    this.cv.height = CH;
    this.c = this.cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const mat = new THREE.MeshPhysicalMaterial({ map: this.tex, roughness: 0.85, sheen: 0.3, emissiveMap: this.tex, emissive: new THREE.Color(0.16, 0.17, 0.2) });
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H), mat);
    // an easel: a black board behind the sheet, two legs and a ledge
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: 0.5, clearcoat: 0.4 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(this.W + 0.04, this.H + 0.04, 0.012), dark);
    board.position.z = -0.008;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(this.W + 0.08, 0.02, 0.04), dark);
    ledge.position.set(0, -this.H / 2 - 0.01, 0.01);
    this.group.add(board, ledge, this.sheet);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.016, this.H * 1.25, 0.016), dark);
      leg.position.set(s * this.W * 0.38, -this.H * 0.12, -0.03);
      this.group.add(leg);
    }
    // the sign: a painted board on a stick
    const scv = document.createElement('canvas');
    scv.width = 1024;
    scv.height = 420;
    const sc = scv.getContext('2d')!;
    sc.fillStyle = '#EDE6D2';
    sc.fillRect(0, 0, 1024, 420);
    sc.strokeStyle = '#2A2420';
    sc.lineWidth = 10;
    sc.strokeRect(14, 14, 996, 392);
    sc.fillStyle = '#1C1916';
    sc.textAlign = 'center';
    sc.textBaseline = 'middle';
    const [l1, l2] = BRIDGE.hands.sign;
    sc.font = '800 132px "Big Shoulders Display"';
    sc.fillText(l1, 512, 140);
    sc.fillText(l2, 512, 290);
    const stex = new THREE.CanvasTexture(scv);
    stex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshPhysicalMaterial({ map: stex, roughness: 0.7, emissiveMap: stex, emissive: this.signGlow.clone() });
    this.signFace = face;
    const back = face;
    // painted on both faces, so it reads from either side of the table
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.164, 0.012), [dark, dark, dark, dark, face, back]);
    plate.position.y = 0.3;
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.32, 0.016), dark);
    stick.position.y = 0.11;
    this.sign.add(plate, stick);
    this.group.add(this.sign);
  }

  /** the light on the sign's painted faces, 0..1 (1 = as painted): the bridge darkens it as the sign is lowered */
  shadeSign(k: number) {
    this.signFace.color.setScalar(k);
    this.signFace.emissive.copy(this.signGlow).multiplyScalar(k);
  }

  /** redraw the sheet: draw 0..1 (the bad hand), redraw 0..1 (erase it, draw the good one) — call from prepare() */
  paint(draw: number, redraw: number) {
    const key = `${draw.toFixed(3)}|${redraw.toFixed(3)}`;
    if (key === this.key) return;
    this.key = key;
    const c = this.c;
    c.drawImage(this.base, 0, 0);
    const H = BRIDGE.hands;
    c.font = '500 30px "Martian Mono"';
    c.fillStyle = 'rgba(40,36,32,0.75)';
    c.textAlign = 'left';
    c.fillText(redraw > 0.5 ? H.now : H.year, 60, 90);
    const er = clamp01(redraw * 1.8);
    if (er < 1) drawStrokes(c, this.bad, draw, 1 - er, 1, 1.25);
    if (redraw > 0) drawStrokes(c, this.good, seg(redraw, 0.15, 1), 1, 2, 1.35);
    this.tex.needsUpdate = true;
  }

  /** world position of a canvas point (px) on the sheet */
  canvasToWorld(px: number, py: number) {
    this.sheet.updateMatrixWorld(true);
    return new THREE.Vector3((px / CW - 0.5) * this.W, (0.5 - py / CH) * this.H, 0.002).applyMatrix4(this.sheet.matrixWorld);
  }
}

/** the sixth digit's tip in canvas px (the bad hand's extra finger: the last entry of badHand's `fingers`) */
export const SIXTH_TIP: Pt = (() => {
  const x = 450 + 146 + Math.sin(0.52 - 0.45 * 0.5) * 170 * 0.98;
  const y = 640 + 16 - Math.cos(0.52 - 0.45 * 0.5) * 170;
  return [x, y];
})();
/** the good hand's little finger tip (the 5th digit) */
export const FIFTH_TIP: Pt = [455 + 92 + Math.sin(0.2) * 215, 640 + 14 - Math.cos(0.2) * 215];
