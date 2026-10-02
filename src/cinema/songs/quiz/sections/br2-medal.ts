import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { canvas, texture } from '../../../heroes/hc-art.ts';
import { QZ } from '../palette.ts';
import { BR2 } from '../copy.ts';
import { physMat, showMats } from './bonus-kit.ts';

/**
 * THE MEDAL (builder D; br2 "Nobel Prize! (Twenty twenty-four!)"): a generic
 * gold laurel medal on a turquoise-and-gold ribbon, a show prop about 34 cm
 * across. No face and no name (brief › Don'ts): its face is a laurel wreath
 * round NOBEL PRIZE IN CHEMISTRY; on "Twenty twenty-four" 2024 is engraved
 * into it, a spark running along the cut.
 *
 *   const m = new Medal(cin)
 *   m.group                         add it; the group's origin is the ribbon's pivot (above)
 *   m.set({ pivot, len, swing, twist, show })   swing/twist in radians (pure pendulum pose)
 *   m.engrave(k)                    0..1 how much of 2024 is cut (call from prepare(): repaints)
 *   m.face(out?)                    world centre of the medal's face
 *   m.spark()                       world point of the engraving spark (null when idle)
 *   swingAt(t, t0)                  { swing, twist } the swing-in pendulum, released at t0
 */

export const MEDAL = {
  /** radius of the disc (m) */
  r: 0.17,
  /** thickness at the rim (m) */
  t: 0.022,
  /** the ribbon's width (m) */
  ribbon: 0.09,
};

const TEX = 1024;

/** the face's height map (white = raised): rim, wreath, the words; the year is added by engrave() */
function drawRelief(c: CanvasRenderingContext2D, S: number) {
  c.fillStyle = '#6A6A6A';
  c.fillRect(0, 0, S, S);
  const cx = S / 2;
  const cy = S / 2;
  const R = S * 0.48;
  // the raised rim and a bead ring inside it
  c.strokeStyle = '#E6E6E6';
  c.lineWidth = S * 0.035;
  c.beginPath();
  c.arc(cx, cy, R - S * 0.018, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#C8C8C8';
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    c.beginPath();
    c.arc(cx + Math.cos(a) * (R - S * 0.06), cy + Math.sin(a) * (R - S * 0.06), S * 0.006, 0, Math.PI * 2);
    c.fill();
  }
  // the laurel wreath: two branches rising from the bottom, leaves in pairs
  const leaf = (x: number, y: number, ang: number, len: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    const g = c.createLinearGradient(0, -len * 0.25, 0, len * 0.25);
    g.addColorStop(0, '#9A9A9A');
    g.addColorStop(0.5, '#F2F2F2');
    g.addColorStop(1, '#8A8A8A');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0);
    c.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0);
    c.fill();
    c.strokeStyle = '#7A7A7A';
    c.lineWidth = len * 0.04;
    c.beginPath();
    c.moveTo(len * 0.05, 0);
    c.lineTo(len * 0.9, 0);
    c.stroke();
    c.restore();
  };
  const WR = R * 0.74;
  for (const side of [-1, 1]) {
    // the stem
    c.strokeStyle = '#B0B0B0';
    c.lineWidth = S * 0.012;
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = Math.PI / 2 + side * (0.12 + (i / 40) * 2.35);
      const x = cx + Math.cos(a) * WR;
      const y = cy + Math.sin(a) * WR;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    for (let i = 0; i < 13; i++) {
      const a = Math.PI / 2 + side * (0.18 + (i / 13) * 2.25);
      const x = cx + Math.cos(a) * WR;
      const y = cy + Math.sin(a) * WR;
      const tang = a + side * (Math.PI / 2);
      const len = S * (0.075 - i * 0.0022);
      leaf(x, y, tang - side * 0.55, len);
      leaf(x, y, tang - side * 2.4 + Math.PI, len * 0.92);
    }
  }
  // a ribbon bow where the branches cross
  c.fillStyle = '#D8D8D8';
  c.beginPath();
  c.ellipse(cx, cy + WR, S * 0.03, S * 0.02, 0, 0, Math.PI * 2);
  c.fill();
  // the words, raised: NOBEL PRIZE / IN / CHEMISTRY (fit to the space inside the wreath)
  c.fillStyle = '#F4F4F4';
  const words = BR2.medal.ring.split(' ');
  const lines = [words.slice(0, 2).join(' '), words.slice(2, 3).join(' '), words.slice(3).join(' ')];
  const boxW = WR * 1.25;
  drawFitted(c, fitText(c, lines[0], { x: cx - boxW / 2, y: cy - WR * 0.62, w: boxW, h: WR * 0.36 }, { minSize: 8, id: 'quiz/br2/medal-l1', family: 'Big Shoulders Display', weight: 900, maxSize: 200, tracking: 0.06 }));
  drawFitted(c, fitText(c, lines[1], { x: cx - boxW / 2, y: cy - WR * 0.26, w: boxW, h: WR * 0.2 }, { minSize: 8, id: 'quiz/br2/medal-l2', family: 'Fraunces', italic: true, weight: 600, maxSize: 120 }));
  drawFitted(c, fitText(c, lines[2], { x: cx - boxW / 2, y: cy - WR * 0.06, w: boxW, h: WR * 0.34 }, { minSize: 8, id: 'quiz/br2/medal-l3', family: 'Big Shoulders Display', weight: 900, maxSize: 200, tracking: 0.06 }));
}

export class Medal {
  readonly group = new THREE.Group();
  private disc = new THREE.Group();
  private ribbonMesh: THREE.Mesh;
  private reliefBase: HTMLCanvasElement;
  private bumpCv: HTMLCanvasElement;
  private bumpC: CanvasRenderingContext2D;
  private bump: THREE.CanvasTexture;
  private colCv: HTMLCanvasElement;
  private colC: CanvasRenderingContext2D;
  private col: THREE.CanvasTexture;
  private yearBox = { x: 0, y: 0, w: 0, h: 0 };
  private engraved = -1;
  private sparkLocal: THREE.Vector3 | null = null;
  private len = 2.2;
  constructor(cin: Cinema) {
    const M = showMats(cin);
    const S = TEX;
    const [rb, rbc] = canvas(S, S);
    drawRelief(rbc, S);
    this.reliefBase = rb;
    [this.bumpCv, this.bumpC] = canvas(S, S);
    [this.colCv, this.colC] = canvas(S, S);
    this.bump = texture(this.bumpCv, false);
    this.col = texture(this.colCv, true);
    const WR = S * 0.48 * 0.74;
    this.yearBox = { x: S / 2 - WR * 0.5, y: S / 2 + WR * 0.3, w: WR, h: WR * 0.36 };
    this.engrave(0);
    // the disc: a lathe with a raised rim and a gently domed field
    const prof: [number, number][] = [
      [0, MEDAL.t * 0.42],
      [MEDAL.r * 0.88, MEDAL.t * 0.36],
      [MEDAL.r * 0.93, MEDAL.t * 0.5],
      [MEDAL.r * 0.985, MEDAL.t * 0.5],
      [MEDAL.r, MEDAL.t * 0.3],
      [MEDAL.r, -MEDAL.t * 0.3],
      [MEDAL.r * 0.985, -MEDAL.t * 0.5],
      [0, -MEDAL.t * 0.42],
    ];
    const lg = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 96);
    lg.rotateX(Math.PI / 2);
    const goldEdge = physMat(cin, { color: '#D9A93E', metalness: 1, roughness: 0.3, env: 0.55, clearcoat: 0.2 });
    const edge = new THREE.Mesh(lg, goldEdge);
    this.disc.add(edge);
    // the faces: front with the relief (bump) and a patina in the recesses; back plain
    const faceMat = physMat(cin, { color: '#E8D4A8', map: this.col, bumpMap: this.bump, bumpScale: 4.5, metalness: 1, roughness: 0.36, env: 0.45, clearcoat: 0.1, clearcoatRoughness: 0.3 });
    const fg = new THREE.CircleGeometry(MEDAL.r * 0.93, 96);
    const front = new THREE.Mesh(fg, faceMat);
    front.position.z = MEDAL.t * 0.43;
    this.disc.add(front);
    const back = new THREE.Mesh(fg, goldEdge);
    back.rotation.y = Math.PI;
    back.position.z = -MEDAL.t * 0.43;
    this.disc.add(back);
    // the suspension loop
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 10, 24), goldEdge);
    loop.position.y = MEDAL.r + 0.018;
    this.disc.add(loop);
    // the ribbon: a long band up to the pivot, turquoise with gold stripes
    const [rc, rx] = canvas(128, 512);
    rx.fillStyle = QZ.turquoise;
    rx.fillRect(0, 0, 128, 512);
    rx.fillStyle = QZ.gold;
    rx.fillRect(0, 0, 14, 512);
    rx.fillRect(114, 0, 14, 512);
    rx.fillStyle = QZ.cream;
    rx.fillRect(56, 0, 16, 512);
    for (let i = 0; i < 900; i++) {
      rx.fillStyle = `rgba(0,0,0,${0.05 * hash(i)})`;
      rx.fillRect(hash(i * 3.1) * 128, hash(i * 7.7) * 512, 1, 3 + hash(i) * 8);
    }
    const rt = texture(rc, true, true);
    rt.repeat.set(1, 6);
    const ribMat = physMat(cin, { map: rt, roughness: 0.45, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color('#9FE0DA'), env: 0.3, side: THREE.DoubleSide });
    const rg = new THREE.PlaneGeometry(MEDAL.ribbon, 1, 1, 16);
    rg.translate(0, 0.5, 0);
    this.ribbonMesh = new THREE.Mesh(rg, ribMat);
    this.group.add(this.ribbonMesh);
    this.group.add(this.disc);
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
    void M;
    void clamp01;
  }
  /** 0..1 how much of the year is engraved (repaints only when it changes) */
  engrave(k: number) {
    const q = Math.round(clamp01(k) * 60) / 60;
    if (q === this.engraved) return;
    this.engraved = q;
    const S = TEX;
    const b = this.bumpC;
    b.drawImage(this.reliefBase, 0, 0);
    // the year: cut INTO the face (dark = recessed), revealed left to right
    const yb = this.yearBox;
    const r = fitText(b, BR2.medal.year, yb, { minSize: 8, id: 'quiz/br2/medal-year', family: 'Big Shoulders Display', weight: 900, maxSize: 260, tracking: 0.12 });
    const x0 = r.lines[0]?.x ?? yb.x;
    const x1 = x0 + (r.lines[0]?.w ?? yb.w);
    const cut = x0 + (x1 - x0) * q;
    b.save();
    b.beginPath();
    b.rect(0, 0, cut, S);
    b.clip();
    b.fillStyle = '#1E1E1E';
    drawFitted(b, r);
    b.restore();
    this.bump.needsUpdate = true;
    // colour: gold, darker patina in the recesses (from the relief), bright on the raised work
    const c = this.colC;
    c.drawImage(this.bumpCv, 0, 0);
    const id = c.getImageData(0, 0, S, S);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      // the relief's height (0.42 = the field) → recess deep brown, field gold, raised bright gold
      const h = d[i] / 255;
      const k2 = h < 0.42 ? 0.35 + (h / 0.42) * 0.55 : 0.9 + ((h - 0.42) / 0.58) * 0.35;
      d[i] = Math.min(255, 250 * k2);
      d[i + 1] = Math.min(255, 192 * k2);
      d[i + 2] = Math.min(255, 96 * k2 * k2);
    }
    c.putImageData(id, 0, 0);
    this.col.needsUpdate = true;
    // the spark rides the cut while engraving
    if (q > 0 && q < 1) {
      const u = cut / S - 0.5;
      const v = 0.5 - (yb.y + yb.h * 0.55) / S;
      this.sparkLocal = new THREE.Vector3(u * MEDAL.r * 0.93 * 2, v * MEDAL.r * 0.93 * 2, MEDAL.t * 0.45);
    } else this.sparkLocal = null;
  }
  set(p: { pivot: THREE.Vector3; len: number; swing: number; twist: number; show?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001;
    this.len = p.len;
    this.group.position.copy(p.pivot);
    this.group.rotation.set(0, 0, p.swing);
    // the ribbon hangs from the pivot to the loop; the disc hangs under it and turns on it
    this.ribbonMesh.position.set(0, -p.len, 0);
    this.ribbonMesh.scale.set(1, p.len - MEDAL.r - 0.03, 1);
    this.ribbonMesh.rotation.y = p.twist * 0.5;
    this.disc.position.set(0, -p.len, 0);
    this.disc.rotation.set(0, p.twist, 0);
    this.group.updateMatrixWorld(true);
  }
  face(out = new THREE.Vector3()) {
    return this.disc.localToWorld(out.set(0, 0, MEDAL.t * 0.45));
  }
  spark() {
    return this.sparkLocal ? this.disc.localToWorld(this.sparkLocal.clone()) : null;
  }
}

/** the swing-in: released at t0 from out of frame (−swing0), overshoots and settles; it twists to face front */
export function swingAt(t: number, t0: number, swing0 = -0.85) {
  if (t < t0) return { swing: swing0, twist: -1.2 };
  const u = t - t0;
  const swing = swing0 * Math.exp(-2.6 * u) * Math.cos(4.2 * u);
  const twist = -1.2 * Math.exp(-3.2 * u) * Math.cos(5.5 * u);
  return { swing, twist };
}
