import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { QZ } from '../palette.ts';
import { BR2 } from '../copy.ts';
import { Card, rr, showMats, stdMat, type ShowMats } from './bonus-kit.ts';

/**
 * BRIDGE 2's printed things (builder D): the ALPHAFOLD tag and the NARROW AI
 * badge on telescoping brass rods (museum label holders that spring up out of
 * the plinth), and the two cards that drop in on fly lines on "life" and
 * "mind": PREDICTED (2008), in the newspaper's ink, against HAPPENED, in the
 * show's gold. Each card carries a little grid of 24 folded proteins: on the
 * prediction three hand-picked easy ones are inked; on what happened almost
 * all of them are, in the AI's blue.
 *
 *   tagOnRod(cin, M, kind)  → { group, card, set({ base, up, show, face }) }   kind 'alpha' | 'narrow'
 *   flyCard(cin, M, kind)   → { group, card, set({ pos, drop, show, face }) }  kind 'predicted' | 'happened'
 *   dropAt(t, t0)           the drop: 0 (above) → 1 (hanging), with a bounce on the lines
 */

/** a tiny folded protein glyph (a coil and an arrow), drawn into a w×w cell */
function proteinGlyph(c: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number) {
  c.save();
  c.translate(x + w / 2, y + w / 2);
  c.rotate((hash(seed) - 0.5) * 1.2);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = w * 0.09;
  // a helix: a squashed sine coil
  c.beginPath();
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const px = -w * 0.32 + u * w * 0.36;
    const py = -w * 0.12 + Math.sin(u * Math.PI * 6) * w * 0.1;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  // a loop to an arrow
  c.quadraticCurveTo(w * 0.22, -w * 0.2, w * 0.2, w * 0.05);
  c.lineTo(w * 0.02, w * 0.2);
  c.stroke();
  c.beginPath();
  c.moveTo(-w * 0.04, w * 0.08);
  c.lineTo(w * 0.04, w * 0.3);
  c.lineTo(w * 0.12, w * 0.1);
  c.closePath();
  c.fill();
  c.restore();
}

/** the 6 × 4 grid: `lit(i)` decides which of the 24 are inked */
function glyphGrid(c: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, lit: (i: number) => boolean, ink: string, ghost: string, circle?: string) {
  const cols = 6;
  const rows = 4;
  const cw = box.w / cols;
  const ch = box.h / rows;
  const w = Math.min(cw, ch) * 0.86;
  for (let i = 0; i < cols * rows; i++) {
    const gx = box.x + (i % cols) * cw + (cw - w) / 2;
    const gy = box.y + Math.floor(i / cols) * ch + (ch - w) / 2;
    const on = lit(i);
    c.fillStyle = c.strokeStyle = on ? ink : ghost;
    proteinGlyph(c, gx, gy, w, i * 7.3 + 1);
    if (on && circle) {
      c.strokeStyle = circle;
      c.lineWidth = w * 0.05;
      c.beginPath();
      c.arc(gx + w / 2, gy + w / 2, w * 0.52, 0, Math.PI * 2);
      c.stroke();
    }
  }
}

/**
 * The cards' two fly lines (sweep 7: they were unlit black, invisible on the dark set, so the cards hung on nothing):
 * steel cable (radius `r`) that catches the light, `x` of the card's width either side of its centre, each ending in a
 * brass clamp over the card's top edge (`clamp`: width, height, how far it rises above the edge, its jaw's lip on each
 * face) with a ferrule where the cable goes in.
 */
export const FLY_LINE = { r: 0.0022, x: 0.38, clamp: { w: 0.05, h: 0.065, up: 0.018, lip: 0.006 } };

/** the card that drops in on its fly lines */
export function flyCard(cin: Cinema, M: ShowMats, kind: 'predicted' | 'happened') {
  const W0 = 1.0;
  const H0 = 1.22;
  const predicted = kind === 'predicted';
  const words = predicted ? BR2.predicted : BR2.happened;
  const card = new Card(cin, {
    w: W0,
    h: H0,
    px: 1300,
    depth: 0.03,
    edge: predicted ? stdMat(cin, { color: '#BDB39E', roughness: 0.9 }) : M.gold,
    emissive: 0.12,
    round: 0.03,
    paint: (c, W, H) => {
      const pad = W * 0.06;
      if (predicted) {
        // newsprint, the same ink as the 2008 page
        c.fillStyle = QZ.newsprint;
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 2600; i++) {
          c.fillStyle = `rgba(80,60,30,${0.015 + 0.03 * hash(i * 9.1)})`;
          c.fillRect(hash(i * 3.3) * W, hash(i * 5.7) * H, 1 + hash(i) * 3, 6 + hash(i * 2.2) * 30);
        }
        c.strokeStyle = QZ.sepia;
        c.lineWidth = W * 0.006;
        c.strokeRect(pad * 0.5, pad * 0.5, W - pad, H - pad);
        c.fillStyle = QZ.sepia;
        drawFitted(c, fitText(c, words.head, { x: pad, y: pad, w: W - 2 * pad, h: H * 0.13 }, { minSize: 8, id: 'quiz/br2/pred-head', family: 'Big Shoulders Display', weight: 900, maxSize: 220, upper: true }));
        c.fillRect(pad, pad + H * 0.135, W - 2 * pad, H * 0.004);
        drawFitted(c, fitText(c, words.body, { x: pad, y: pad + H * 0.15, w: W - 2 * pad, h: H * 0.28 }, { minSize: 8, id: 'quiz/br2/pred-body', family: 'Fraunces', weight: 700, maxSize: 120, upper: true, maxLines: 4, lineHeight: 1.08 }));
        glyphGrid(c, { x: pad, y: H * 0.5, w: W - 2 * pad, h: H * 0.44 }, (i) => i === 3 || i === 10 || i === 19, QZ.sepia, 'rgba(42,32,24,0.16)', 'rgba(42,32,24,0.85)');
      } else {
        // the show's card: cream, a double gold rule, the AI's blue
        c.fillStyle = QZ.cream;
        c.fillRect(0, 0, W, H);
        c.strokeStyle = QZ.gold;
        c.lineWidth = W * 0.014;
        rr(c, pad * 0.45, pad * 0.45, W - pad * 0.9, H - pad * 0.9, W * 0.03);
        c.stroke();
        c.lineWidth = W * 0.004;
        rr(c, pad * 0.75, pad * 0.75, W - pad * 1.5, H - pad * 1.5, W * 0.02);
        c.stroke();
        c.fillStyle = '#16120E';
        drawFitted(c, fitText(c, words.head, { x: pad, y: pad, w: W - 2 * pad, h: H * 0.13 }, { minSize: 8, id: 'quiz/br2/happ-head', family: 'Big Shoulders Display', weight: 900, maxSize: 220, upper: true }));
        c.fillStyle = QZ.gold;
        c.fillRect(pad, pad + H * 0.135, W - 2 * pad, H * 0.004);
        c.fillStyle = '#16120E';
        drawFitted(c, fitText(c, words.body, { x: pad, y: pad + H * 0.15, w: W - 2 * pad, h: H * 0.28 }, { minSize: 8, id: 'quiz/br2/happ-body', family: 'Fraunces', weight: 700, maxSize: 120, upper: true, maxLines: 4, lineHeight: 1.08 }));
        glyphGrid(c, { x: pad, y: H * 0.5, w: W - 2 * pad, h: H * 0.44 }, (i) => i !== 7 && i !== 20, '#2C5FE0', 'rgba(22,18,14,0.18)');
      }
    },
  });
  const group = new THREE.Group();
  group.add(card.group);
  // two fly lines up into the dark: steel cable from a brass clamp on the top edge (FLY_LINE)
  const lineMat = stdMat(cin, { color: '#A9AEB4', metalness: 1, roughness: 0.32, env: 0.8 });
  const C = FLY_LINE.clamp;
  const jaw = 0.03 + 2 * C.lip; // the card's depth inside the jaw
  for (const s of [-1, 1]) {
    const x = s * W0 * FLY_LINE.x;
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(C.w, C.h, jaw), M.brass);
    clamp.position.set(x, H0 / 2 + C.up - C.h / 2, 0);
    group.add(clamp);
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.022, 12), M.brass);
    ferrule.position.set(x, H0 / 2 + C.up + 0.011, 0);
    group.add(ferrule);
    const top = H0 / 2 + C.up + 0.022;
    const l = new THREE.Mesh(new THREE.CylinderGeometry(FLY_LINE.r, FLY_LINE.r, 9, 6), lineMat);
    l.position.set(x, top + 4.5, 0);
    group.add(l);
  }
  card.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  return {
    group,
    card,
    size: { w: W0, h: H0 },
    set(p: { pos: THREE.Vector3; drop: number; show?: number; yaw?: number; swing?: number }) {
      group.visible = (p.show ?? 1) > 0.001 && p.drop > 0.001;
      group.position.copy(p.pos).add(new THREE.Vector3(0, (1 - p.drop) * 3.2, 0));
      group.rotation.set(0, p.yaw ?? 0, p.swing ?? 0);
    },
  };
}

/** the drop on fly lines: falls fast, catches on the lines, bounces and settles (0 above … 1 hanging) */
export function dropAt(t: number, t0: number, fall = 0.28) {
  if (t < t0 - fall) return 0;
  const u = t - (t0 - fall);
  if (u < fall) {
    const k = u / fall;
    return k * k;
  }
  const a = u - fall;
  return 1 + 0.06 * Math.exp(-6 * a) * Math.sin(a * 18);
}

/** a label (or a round badge) on a brass rod that telescopes up out of the plinth */
export function tagOnRod(cin: Cinema, M: ShowMats, kind: 'alpha' | 'narrow') {
  const alpha = kind === 'alpha';
  const card = alpha
    ? new Card(cin, {
        w: 0.46,
        h: 0.21,
        px: 2400,
        depth: 0.012,
        edge: M.brass,
        emissive: 0.1,
        round: 0.08,
        paint: (c, W, H) => {
          c.fillStyle = QZ.cream;
          c.fillRect(0, 0, W, H);
          c.strokeStyle = QZ.brass;
          c.lineWidth = H * 0.05;
          rr(c, H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12, H * 0.08);
          c.stroke();
          c.fillStyle = '#16120E';
          drawFitted(c, fitText(c, BR2.alpha.name, { x: W * 0.06, y: H * 0.1, w: W * 0.88, h: H * 0.52 }, { minSize: 8, id: 'quiz/br2/alpha-name', family: 'Big Shoulders Display', weight: 900, maxSize: 400, upper: true, tracking: 0.05 }));
          c.fillStyle = '#2C5FE0';
          drawFitted(c, fitText(c, BR2.alpha.sub, { x: W * 0.1, y: H * 0.6, w: W * 0.8, h: H * 0.3 }, { minSize: 8, id: 'quiz/br2/alpha-sub', family: 'Martian Mono', weight: 500, maxSize: 200, tracking: 0.08 }));
        },
      })
    : new Card(cin, {
        w: 0.3,
        h: 0.3,
        px: 2600,
        depth: 0.016,
        edge: M.chrome,
        emissive: 0.1,
        round: 0.5,
        paint: (c, W, H) => {
          // a 1960s tin pin-back button: a tangerine ring, cream field, printed words
          const cx = W / 2;
          const r = W / 2;
          c.fillStyle = QZ.tangerine;
          c.beginPath();
          c.arc(cx, cx, r, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = QZ.cream;
          c.beginPath();
          c.arc(cx, cx, r * 0.8, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = '#16120E';
          c.lineWidth = W * 0.008;
          c.beginPath();
          c.arc(cx, cx, r * 0.8, 0, Math.PI * 2);
          c.stroke();
          c.fillStyle = '#16120E';
          drawFitted(c, fitText(c, BR2.narrow.name, { x: W * 0.2, y: H * 0.24, w: W * 0.6, h: H * 0.3 }, { minSize: 8, id: 'quiz/br2/narrow-name', family: 'Big Shoulders Display', weight: 900, maxSize: 300, upper: true, maxLines: 2 }));
          c.fillRect(W * 0.3, H * 0.555, W * 0.4, H * 0.006);
          drawFitted(c, fitText(c, BR2.narrow.sub, { x: W * 0.22, y: H * 0.58, w: W * 0.56, h: H * 0.18 }, { minSize: 8, id: 'quiz/br2/narrow-sub', family: 'Inter Tight', weight: 800, maxSize: 120, upper: true, maxLines: 2 }));
        },
      });
  const group = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 12), M.brass);
  rod.geometry.translate(0, 0.5, 0);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.02, 24), M.brass);
  foot.position.y = 0.01;
  group.add(rod, foot, card.group);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  return {
    group,
    card,
    set(p: { base: THREE.Vector3; up: number; height: number; show?: number; face?: THREE.Vector3; tilt?: number }) {
      const u = Math.max(0, p.up);
      group.visible = (p.show ?? 1) > 0.001 && u > 0.001;
      group.position.copy(p.base);
      const h = p.height * u;
      rod.scale.set(1, Math.max(0.001, h), 1);
      const top = new THREE.Vector3(0, h + (alpha ? 0.1 : 0.15), 0);
      card.group.position.copy(top);
      if (p.face) {
        const wp = p.base.clone().add(top);
        const d = p.face.clone().sub(wp);
        card.group.rotation.set(-(p.tilt ?? 0.12), Math.atan2(d.x, d.z), 0, 'YXZ');
      }
      card.group.scale.setScalar(clamp01(u * 1.2));
    },
  };
}
