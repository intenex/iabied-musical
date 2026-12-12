import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import * as G from '../../../heroes/gd-print.ts';
import { GD } from '../palette.ts';
import { D_ALCH } from '../copy.ts';
import { Etch, burinD, faceTone, type C2 } from './d-engrave.ts';
import { h1, vnoise2 as vn } from './d-art.ts';

/**
 * PLATE XVI · THE LABORATORIE OF THE NEW ALCHEMISTS (builder D, alch A1–A2; the left page of the chapter opening).
 * An alchemist's vaulted laboratory, engraved frontally like a frontispiece: where the jars stood, two tall banks
 * of computers (dark cabinets, drawer after drawer, their little lamps spared as bright dots and washed azurite);
 * cables hang from them like an alembic's tubes into the glass on the furnace; morning light falls through the
 * arched window behind. On the furnace sits a FLAP: the old crucible, labelled GOLD, cold under a cobweb. On
 * "They're making minds" the flap swings open: beneath it the glass where they grow A MIND (a brain, washed azurite).
 *   drawLab(book, page) → { flap }   flap.set(open 0..1)
 * Words: copy.ts › D_ALCH.lab. Layout (page cm) in LAB.
 */

/** how strongly the flap's print shows through on its back (0..1) */
const LABFLAP_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('labflap') === '0';
export const FLAP_SHOW_THROUGH = LABFLAP_OLD ? 0.2 : 0.38;
/** the flap's back (sweep 10 round 8, critic 8 defect 6): it lies open on the page now (d-bridge.ts FLAP_OPEN), back
 *  up, so the back is toned paper (a wash of `wash` at `alpha`) with the crucible's print showing through more
 *  strongly: the back of that flap, not a blank white sheet. `&labflap=0`: bare paper, the print at 0.2 */
const FLAP_BACK = { wash: '#A8946E', alpha: LABFLAP_OLD ? 0 : 0.5 };

export const LAB = {
  plate: { x0: -9.7, y0: -9.9, x1: 9.7, y1: 13.6 },
  frame: { x0: -9.0, y0: -9.2, x1: 9.0, y1: 12.9 },
  /** the eye level / vanishing point */
  vp: [0, 0.4] as C2,
  /** each bank of computers: its front face (x0, x1), height (y0, y1), the depth its inner side recedes */
  bank: { x0: 3.75, x1: 8.75, y0: -6.4, y1: 6.7, side: 0.62 },
  units: 15,
  /** the furnace (a brick tower) and the glass on it */
  furnace: { r: 2.25, y0: -9.2, y1: -4.5 },
  bulb: { x: 0, y: -2.05, r: 2.2 },
  /** the flap over the glass (centre, size); hinged on its left edge */
  flap: { x: 0, y: -1.15, w: 6.1, h: 7.5 },
};

export function drawLab(book: GdBook, page: GdPage) {
  const F = LAB.frame;
  const VP = LAB.vp;
  const K = LAB.bank;
  const e = new Etch(page);

  // ---------------------------------------------------------------- the back wall and its window (furthest)
  const back: C2[] = [[-3.2, -5.2], [3.2, -5.2], [3.2, 7.4], [-3.2, 7.4]];
  e.region(back, { gap: 0.072, angle: 0, tone: (x, y) => 0.5 + 0.12 * Math.abs(x) / 3.2 - 0.05 * (y > 0 ? 1 : 0), cross: 0.75 });
  // stone courses: every 0.55 cm a joint, staggered verticals
  for (let k = 0; k < 23; k++) {
    const y = -5.2 + k * 0.55;
    e.burin([[-3.2, y], [3.2, y]], 0.035, { taper: 0.02 });
    for (let j = 0; j < 6; j++) {
      const x = -3.2 + (j + (k % 2) * 0.5) * 1.1;
      if (x > -3.15 && x < 3.15) e.burin([[x, y], [x, y + 0.55]], 0.03, { taper: 0.1 });
    }
  }
  // the window: round-headed, morning beyond (bare paper), a deep splay (dark), a mullion and a transom
  const win: C2[] = [[-1.7, -1.2], [1.7, -1.2], [1.7, 3.5], ...Array.from({ length: 21 }, (_, i) => [Math.cos((i / 20) * Math.PI) * 1.7, 3.5 + Math.sin((i / 20) * Math.PI) * 1.7] as C2), [-1.7, 3.5]];
  const splay: C2[] = win.map(([x, y]) => [x * 1.22, -1.55 + (y + 1.2) * 1.08] as C2);
  e.region(splay, { gap: 0.06, angle: 1.2, tone: () => 0.85, cross: 0.5 }, { outline: 0.05 });
  e.occlude(win);
  e.outline(win, 0.06);
  e.burin([[0, -1.2], [0, 5.2]], 0.07, { taper: 0.02 });
  e.burin([[-1.7, 2.0], [1.7, 2.0]], 0.06, { taper: 0.02 });
  // leaded quarries (very fine) and, far off, the tops of trees in the morning
  e.raw((c, S) => {
    c.save();
    c.clip(e.path(win));
    for (let k = -14; k <= 14; k++) {
      burinD(c, S, [[k * 0.42 - 2.5, -1.2], [k * 0.42 + 2.5, 5.4]], 0.012, { taper: 0.02, ink: '#ff0000' });
      burinD(c, S, [[k * 0.42 + 2.5, -1.2], [k * 0.42 - 2.5, 5.4]], 0.012, { taper: 0.02, ink: '#ff0000' });
    }
    for (let i = 0; i < 9; i++) {
      const x = -1.6 + i * 0.4;
      const pts = G.ellipsePts(x, -0.75 + 0.25 * h1(i), 0.32, 0.28, 18);
      G.hatch(c, S, G.pathCm(S, pts), { box: G.bboxOf(pts), gap: 0.05, angle: 0.4, tone: () => 0.35, cross: 2, third: 2, ink: '#ff0000' });
    }
    c.restore();
  });
  // rays of morning: fine straight lines spreading from the window to the floor
  for (let i = 0; i < 15; i++) {
    const x0 = -1.5 + (i / 14) * 3.0;
    e.burin([[x0, -1.0], [x0 * 2.6 + (i % 2) * 0.1, -8.6]], 0.012, { taper: 0.4 });
  }

  // ---------------------------------------------------------------- the floor: flagstones in perspective toward the eye level
  const floor: C2[] = [[F.x0, F.y0], [F.x1, F.y0], [3.2, -5.2], [-3.2, -5.2]];
  e.patch(floor, (u, v) => {
    // v from the front (0) to the back wall (1): depth grows; u across
    const z = 1 / (1 - 0.72 * v);
    const yF = VP[1] + (F.y0 - VP[1]) / z;
    const xs = (F.x0 + (F.x1 - F.x0) * u) / z;
    return [xs, yF];
  }, {
    gap: 0.065,
    tone: (u, v) => {
      const z = 1 / (1 - 0.72 * v);
      const flag = (Math.floor(u * 9) + Math.floor(z * 3.2)) % 2;
      const beam = Math.exp(-Math.pow((u - 0.5) / (0.1 + 0.18 * (1 - v)), 2));
      return 0.22 + 0.32 * flag - 0.35 * beam + 0.1 * (1 - v);
    },
    cross: 0.62,
    crossGap: 0.09,
  });
  for (let i = 0; i <= 9; i++) {
    const x = F.x0 + ((F.x1 - F.x0) * i) / 9;
    e.burin([[x, F.y0], [x / 3.57, -5.2]], 0.03, { taper: 0.05 });
  }

  // ---------------------------------------------------------------- the vault: a dark coffered barrel over all
  const vault: C2[] = [[F.x0, 6.5], [-3.2, 7.4], [3.2, 7.4], [F.x1, 6.5], [F.x1, F.y1], [F.x0, F.y1]];
  e.region(vault, { gap: 0.07, kind: 'bend', bend: -1.6, angle: 0, tone: (x, y) => 0.6 + 0.25 * Math.abs(x) / 9 + 0.1 * ((y - 7) / 6), cross: 0.66, crossAngle: Math.PI / 2 });
  // coffer ribs: arches converging to the back, and transverse arcs
  for (let k = -3; k <= 3; k++) {
    const x0 = (k / 3) * 9, x1 = (k / 3) * 3.2;
    e.burin([[x0, F.y1], [x0 * 0.62, 10.6], [x1, 7.4]], 0.08, { taper: 0.03 });
  }
  for (let j = 0; j < 3; j++) {
    const f = 0.25 + j * 0.25;
    const y = 7.4 + (F.y1 - 7.4) * f;
    const hw = 3.2 + (9 - 3.2) * f;
    e.burin(Array.from({ length: 31 }, (_, i) => {
      const u = i / 30;
      return [-hw + 2 * hw * u, y + Math.sin(u * Math.PI) * (0.6 + 1.6 * f)] as C2;
    }), 0.1, { taper: 0.03 });
  }
  // the plate's title, engraved in a cartouche in the vault
  const cart: C2[] = G.ellipsePts(0, 11.15, 6.6, 1.15, 72);
  e.occlude(cart);
  e.outline(cart, 0.07);
  e.outline(G.ellipsePts(0, 11.15, 6.38, 0.98, 72), 0.02);
  e.type(D_ALCH.lab.title, { x: -5.9, y: 11.85, w: 11.8, h: 1.4 }, { caps: true, size: 0.42, weight: 640, lines: 2, lineHeight: 1.15, id: 'gold/alch/lab-title' });

  // ---------------------------------------------------------------- two banks of computers (where the jars stood)
  for (const s of [-1, 1]) {
    const xi = s * K.x0, xo = s * K.x1; // inner and outer front edges
    // the inner side (receding toward the eye level)
    const sideQ: C2[] = [[xi, K.y0], [xi - s * K.side, K.y0 + (VP[1] - K.y0) * 0.12], [xi - s * K.side, K.y1 - (K.y1 - VP[1]) * 0.12], [xi, K.y1]];
    e.region(sideQ, { gap: 0.06, angle: Math.PI / 2, tone: () => (s < 0 ? 0.42 : 0.7), cross: 0.6 }, { outline: 0.04 });
    // the front: two cabinets side by side, each a dark face of units
    for (let cab = 0; cab < 2; cab++) {
      const ca = Math.min(xi, xo) + cab * (K.x1 - K.x0) / 2, cb = ca + (K.x1 - K.x0) / 2;
      const front: C2[] = [[ca, K.y0], [cb, K.y0], [cb, K.y1], [ca, K.y1]];
      e.region(front, { gap: 0.058, angle: 0, tone: () => 0.86, cross: 0.55, crossAngle: Math.PI / 2, third: 0.8 }, { outline: 0.06 });
      const uh = (K.y1 - K.y0 - 0.5) / LAB.units;
      for (let u = 0; u < LAB.units; u++) {
        const y0 = K.y0 + 0.3 + u * uh, y1 = y0 + uh * 0.84;
        const x0 = ca + 0.18, x1 = cb - 0.18;
        // the unit's bezel: a spared (paper) rim, so each drawer reads
        e.raw((c, S) => {
          c.save();
          c.globalCompositeOperation = 'source-over';
          c.strokeStyle = '#000';
          c.lineWidth = S.s(0.05);
          c.strokeRect(S.x(x0), S.y(y1), S.s(x1 - x0), S.s(y1 - y0));
          c.restore();
        });
        // lamps: bright dots (paper) with an inked ring; some lit brighter (bigger spared halo)
        for (let l = 0; l < 4; l++) {
          const lx = x0 + 0.28 + l * 0.32, ly = (y0 + y1) / 2;
          const lit = h1(u * 7.1 + l * 3.3 + cab * 1.7 + s * 9) > 0.45;
          const r = lit ? 0.085 : 0.06;
          e.occlude(G.ellipsePts(lx, ly, r, r, 14));
          e.outline(G.ellipsePts(lx, ly, r + 0.02, r + 0.02, 14), 0.022);
        }
        // a grille of slots (spared lines) on the right of each drawer
        e.raw((c, S) => {
          c.save();
          c.globalCompositeOperation = 'source-over';
          c.strokeStyle = '#000';
          c.lineWidth = S.s(0.03);
          for (let k = 0; k < 7; k++) {
            const gx = x1 - 0.2 - k * 0.12;
            c.beginPath();
            c.moveTo(S.x(gx), S.y(y0 + 0.08));
            c.lineTo(S.x(gx), S.y(y1 - 0.08));
            c.stroke();
          }
          c.restore();
        });
      }
    }
    // the bank's label on a banderole over it
    const lx = s < 0 ? -K.x1 : K.x0;
    e.occlude([[lx - 0.1, 7.55], [lx + (K.x1 - K.x0) + 0.1, 7.55], [lx + (K.x1 - K.x0) + 0.1, 6.75], [lx - 0.1, 6.75]]);
    e.raw((c, S) => drawBand(c, S, lx - 0.1, 7.55, K.x1 - K.x0 + 0.2, 0.78));
    e.type(D_ALCH.lab.shelves[s < 0 ? 0 : 1], { x: lx + 0.45, y: 7.47, w: K.x1 - K.x0 - 0.7, h: 0.62 }, { caps: true, size: 0.36, weight: 650, lines: 1, id: `gold/alch/lab-shelf-${s < 0 ? 0 : 1}` });
    // the bank's plinth (lit top edge, dark front)
    e.region([[Math.min(xi, xo) - 0.1, K.y0 - 0.55], [Math.max(xi, xo) + 0.1, K.y0 - 0.55], [Math.max(xi, xo) + 0.1, K.y0], [Math.min(xi, xo) - 0.1, K.y0]], { gap: 0.06, angle: 0, tone: () => 0.75, cross: 2 }, { outline: 0.04 });
  }

  // ---------------------------------------------------------------- the furnace: a brick tower, lines round its form
  const FU = LAB.furnace;
  const cyl = (u: number, v: number): C2 => {
    const a = Math.PI * (1 - u);
    const y = FU.y0 + (FU.y1 - FU.y0) * v;
    return [Math.cos(a) * FU.r, y - Math.sin(a) * 0.32];
  };
  const furn: C2[] = [...Array.from({ length: 25 }, (_, i) => cyl(i / 24, 0)), ...Array.from({ length: 25 }, (_, i) => cyl(1 - i / 24, 1)), ...Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI * (i / 24);
    return [Math.cos(a) * FU.r, FU.y1 + Math.sin(a) * 0.32] as C2;
  })];
  e.patch(furn, cyl, {
    gap: 0.07,
    tone: (u) => {
      const a = Math.PI * (1 - u);
      return 0.12 + 0.85 * faceTone(Math.cos(a), 0, Math.sin(a));
    },
    cross: 0.6,
    crossGap: 0.1,
    outline: 0.06,
  });
  for (let k = 0; k < 14; k++)
    for (let j = 0; j < 9; j++) {
      const u = (j + (k % 2) * 0.5) / 9 + 0.04;
      if (u > 0.96) continue;
      const a = cyl(u, k / 14), b = cyl(u, (k + 0.7) / 14);
      e.burin([a, b], 0.03, { taper: 0.15 });
    }
  // the fire door: an arch, black inside, flames spared
  const door: C2[] = [[-0.85, -8.7], [0.85, -8.7], [0.85, -7.0], ...Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * 0.85, -7.0 + Math.sin((i / 12) * Math.PI) * 0.85] as C2), [-0.85, -7.0]];
  e.occlude(door);
  e.fill(door);
  e.raw((c, S) => {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    for (let i = 0; i < 5; i++) {
      const x = -0.6 + i * 0.3, hgt = 0.7 + 0.55 * h1(i * 3.1);
      c.beginPath();
      c.moveTo(S.x(x - 0.13), S.y(-8.65));
      c.quadraticCurveTo(S.x(x - 0.12), S.y(-8.65 + hgt * 0.6), S.x(x + 0.04), S.y(-8.65 + hgt));
      c.quadraticCurveTo(S.x(x + 0.1), S.y(-8.65 + hgt * 0.5), S.x(x + 0.13), S.y(-8.65));
      c.fill();
    }
    c.restore();
  });
  e.outline(door, 0.07);
  // the rim on top: a stone ring
  const rim = G.ellipsePts(0, FU.y1, FU.r * 1.08, 0.42, 60);
  e.occlude(rim);
  e.patch(rim, (u, v) => {
    const a = u * Math.PI * 2;
    const r = 1.08 - 0.45 * v;
    return [Math.cos(a) * FU.r * r, FU.y1 + Math.sin(a) * 0.42 * r];
  }, { gap: 0.06, tone: (_u, v) => 0.25 + 0.6 * v, outline: 0.06, occlude: false });

  // ---------------------------------------------------------------- cables from both banks into the glass
  const B = LAB.bulb;
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a: C2 = [s * (K.x0 - K.side + 0.05), 5.2 - i * 1.25];
      const b: C2 = [s * (B.r * 0.75 - i * 0.15), B.y + 0.6 - i * 0.35];
      const sag = 1.6 + i * 0.7;
      const pts: C2[] = Array.from({ length: 41 }, (_, k) => {
        const u = k / 40;
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(Math.PI * u) * sag] as C2;
      });
      // a cord: a dark core with a spared highlight on top
      e.raw((c, S) => {
        c.save();
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#000';
        burinD(c, S, pts, 0.26, { taper: 0.01, ink: '#000' });
        c.restore();
      });
      e.burin(pts, 0.17, { taper: 0.01 });
      e.raw((c, S) => {
        c.save();
        c.globalCompositeOperation = 'source-over';
        burinD(c, S, pts.map(([x, y]) => [x, y + 0.045] as C2), 0.035, { taper: 0.05, ink: '#000' });
        c.restore();
      });
    }

  // ---------------------------------------------------------------- the glass, and the mind growing in it
  const bulb = G.ellipsePts(B.x, B.y, B.r, B.r, 90);
  const neck: C2[] = [[-0.42, B.y + B.r * 0.93], [-0.4, 1.9], [-0.55, 2.15], [0.55, 2.15], [0.4, 1.9], [0.42, B.y + B.r * 0.93]];
  e.occlude(bulb);
  e.occlude(neck);
  // the brain, seen from the side: a lobed outline, gyri wandering inside, the cerebellum below at the back
  const brain = G.smooth([[-1.55, -2.2], [-1.6, -1.3], [-1.05, -0.4], [0.0, -0.05], [1.0, -0.35], [1.55, -1.1], [1.55, -2.0], [1.05, -2.55], [0.2, -2.6], [-0.6, -2.75], [-1.2, -2.6]].map(([x, y]) => [x, y + 0.15] as C2), true, 10) as C2[];
  e.outline(brain, 0.07);
  e.raw((c, S) => {
    c.save();
    c.clip(e.path(brain));
    // gyri: the folds wind round the brain's centre (streamlines of a swirling field), each sulcus a swelling line;
    // the lateral fissure runs diagonally across
    const bc: C2 = [0, -1.25];
    const inBrain = (x: number, y: number) => G.inside(brain, x, y);
    const field = (x: number, y: number) => {
      const dx = x - bc[0], dy = (y - bc[1]) * 1.35;
      const base = Math.atan2(dy, dx) + Math.PI / 2;
      return base + 1.9 * (vn(x * 1.7, y * 1.7) - 0.5) + 1.2 * Math.sin(x * 5.3 + y * 4.1);
    };
    for (let k = 0; k < 260; k++) {
      let x = -1.5 + 3.0 * h1(k * 1.37), y = -2.5 + 2.3 * h1(k * 2.71 + 5);
      if (!inBrain(x, y)) continue;
      const pts: C2[] = [[x, y]];
      const len = 0.35 + 0.7 * h1(k * 3.9);
      for (let s = 0; s < len / 0.04; s++) {
        const a = field(x, y);
        x += Math.cos(a) * 0.04;
        y += Math.sin(a) * 0.04;
        if (!inBrain(x, y)) break;
        pts.push([x, y]);
      }
      if (pts.length > 4) burinD(c, S, pts, 0.045, { taper: 0.3, ink: '#ff0000' });
    }
    burinD(c, S, G.smooth([[-1.25, -2.15], [-0.4, -1.75], [0.5, -1.55], [1.15, -1.25]], false, 8) as C2[], 0.09, { taper: 0.25, ink: '#ff0000' });
    // shade the underside: crossing short strokes
    G.hatch(c, S, e.path(brain), { box: G.bboxOf(brain), gap: 0.065, angle: 0.9, tone: (_x, y) => Math.max(0, (-1.5 - y) * 0.75), cross: 2, third: 2, ink: '#ff0000' });
    c.restore();
  });
  // the cerebellum and the stem, growing down into the glass like a root
  const cb = G.smooth([[0.35, -2.6], [1.25, -2.45], [1.45, -2.95], [0.85, -3.25], [0.3, -3.0]], true, 8) as C2[];
  e.occlude(cb);
  e.region(cb, { gap: 0.06, angle: 0.1, tone: () => 0.55, cross: 2, third: 2 }, { outline: 0.05, occlude: false });
  e.raw((c, S) => {
    const branch = (x: number, y: number, ang: number, len: number, w: number, d: number) => {
      if (d > 5 || len < 0.07) return;
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      burinD(c, S, [[x, y], [(x + x2) / 2 + 0.03 * Math.sin(d * 3), (y + y2) / 2], [x2, y2]], w, { taper: 0.2, ink: '#ff0000' });
      branch(x2, y2, ang - 0.42 - 0.2 * h1(d * 7 + x * 3), len * 0.7, w * 0.72, d + 1);
      branch(x2, y2, ang + 0.4 + 0.2 * h1(d * 5 + y * 3), len * 0.68, w * 0.72, d + 1);
    };
    branch(-0.1, -2.7, -Math.PI / 2 - 0.08, 0.55, 0.11, 0);
  });
  // the glass: keylines, a window's reflection spared bright, a ring of liquid at its base
  e.outline(bulb, 0.075, { light: [-0.7, 0.7] });
  e.outline(neck.slice(0, 3), 0.05, { closed: false });
  e.outline(neck.slice(3), 0.05, { closed: false });
  e.raw((c, S) => {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.lineWidth = S.s(0.22);
    c.strokeStyle = '#000';
    c.beginPath();
    c.arc(S.x(B.x), S.y(B.y), S.s(B.r * 0.84), Math.PI * 1.1, Math.PI * 1.36);
    c.stroke();
    c.restore();
  });
  // a label wrapped round the neck: A MIND (on a little banderole)
  e.occlude([[-1.45, 1.75], [1.45, 1.75], [1.45, 0.95], [-1.45, 0.95]]);
  e.raw((c, S) => drawBand(c, S, -1.45, 1.75, 2.9, 0.75));
  e.type(D_ALCH.lab.mind, { x: -1.05, y: 1.67, w: 2.1, h: 0.6 }, { caps: true, size: 0.36, weight: 680, lines: 1, id: 'gold/alch/lab-mind' });

  // ---------------------------------------------------------------- the frame
  e.done();
  page.draw((c, S) => {
    // shave anything past the frame, then the ruled border
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    const pr = new Path2D();
    pr.rect(S.x(F.x0 - 6), S.y(F.y1 + 6), S.s(F.x1 - F.x0 + 12), S.s(F.y1 - F.y0 + 12));
    pr.rect(S.x(F.x0), S.y(F.y1), S.s(F.x1 - F.x0), S.s(F.y1 - F.y0));
    c.fill(pr, 'evenodd');
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = '#ff0000';
    c.strokeStyle = '#ff0000';
    G.borderRules(c, S, { x0: F.x0 - 0.25, y0: F.y0 - 0.25, x1: F.x1 + 0.25, y1: F.y1 + 0.25 }, { w: 0.07, gap: 0.2, ink: '#ff0000' });
  });
  page.plate(LAB.plate);
  page.text(D_ALCH.lab.plate, { x: 5.4, y: 14.4, w: 4.2, h: 0.6 }, { caps: true, size: 0.3, align: 'right', id: 'gold/alch/lab-plate' });
  page.text(D_ALCH.lab.caption, { x: -8.6, y: -10.35, w: 17.2, h: 1.7 }, { italic: true, size: 0.46, lines: 2, id: 'gold/alch/lab-caption' });

  // ---------------------------------------------------------------- hand-colour
  page.paint((c, S) => {
    // the computers' lamps: azurite (the machine blue as a period pigment), a little past the lines
    for (const s of [-1, 1]) {
      const x0 = Math.min(s * K.x0, s * K.x1), x1 = Math.max(s * K.x0, s * K.x1);
      G.washPath(c, S, G.rectPts(x0 - 0.05, K.y0, x1 + 0.05, K.y1), GD.azurite, { alpha: 0.7, stray: 0.1, seed: 3 + s });
    }
    G.washPath(c, S, G.ellipsePts(B.x, B.y, B.r, B.r, 60), GD.azurite, { alpha: 0.7, stray: 0.1, seed: 11 });
    G.washPath(c, S, G.ellipsePts(0, -1.5, 1.5, 1.2, 40), '#7FA6D8', { alpha: 0.35, stray: 0.06, seed: 12 });
    // the window's morning, the fire, the floor's beam
    G.washPath(c, S, win, '#F0CC7E', { alpha: 0.7, stray: 0.08, seed: 13 });
    G.washPath(c, S, door, GD.vermilion, { alpha: 0.74, stray: 0.05, seed: 14 });
    G.washPath(c, S, [[-1.2, -5.2], [1.2, -5.2], [3.6, F.y0], [-3.6, F.y0]], '#EBC778', { alpha: 0.6, stray: 0.2, seed: 15 });
    // the vault's stone: a warm grey
    G.washPath(c, S, vault, '#A99A80', { alpha: 0.6, stray: 0.15, seed: 16 });
  });

  // ---------------------------------------------------------------- the flap: the old crucible, GOLD, under a cobweb
  const FL = LAB.flap;
  const flap = book.flap(page, {
    x: FL.x,
    y: FL.y,
    w: FL.w,
    h: FL.h,
    hinge: 'left',
    px: 130,
    draw: (c, S) => drawCrucibleFlap(c, S, FL.w, FL.h, FL.x, FL.y),
    // its back: plain paper with the print showing through, mirrored and faint, as thin laid paper does
    back: (c, S) => {
      const tmp = document.createElement('canvas');
      tmp.width = c.canvas.width;
      tmp.height = c.canvas.height;
      const t = tmp.getContext('2d')!;
      t.fillStyle = '#000';
      t.fillRect(0, 0, tmp.width, tmp.height);
      t.globalCompositeOperation = 'lighter';
      t.fillStyle = t.strokeStyle = '#ff0000';
      drawCrucibleFlap(t, S, FL.w, FL.h, FL.x, FL.y);
      c.save();
      c.globalAlpha = FLAP_SHOW_THROUGH;
      c.translate(tmp.width, 0);
      c.scale(-1, 1);
      c.drawImage(tmp, 0, 0);
      c.restore();
    },
    backPaint: (c, S) => {
      if (FLAP_BACK.alpha > 0) G.washPath(c, S, G.rectPts(-FL.w / 2, -FL.h / 2, FL.w / 2, FL.h / 2).map(([x, y]) => [x * 0.98, y * 0.98] as C2), FLAP_BACK.wash, { alpha: FLAP_BACK.alpha, stray: 0.05, seed: 23 });
    },
    paint: (c, S) => {
      G.washPath(c, S, G.rectPts(-FL.w / 2, -FL.h / 2, FL.w / 2, FL.h / 2).map(([x, y]) => [x * 0.98, y * 0.98] as C2), '#C9BCA4', { alpha: 0.18, stray: 0.05, seed: 21 });
      // the crucible's clay: a dull grey-ochre (no gold: it never made any)
      G.washPath(c, S, G.ellipsePts(0, -0.4, 1.5, 1.6, 30), '#8F8670', { alpha: 0.61, stray: 0.06, seed: 22 });
    },
  });
  return { flap };
}

/** a little engraved banderole label (a speech-scroll) with turned-back ends; x, y = top-left (cm) */
export function drawBand(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, w: number, h: number) {
  const t = h * 0.38;
  const ink = '#ff0000';
  const body: C2[] = [[x + t, y], [x + w - t, y], [x + w - t, y - h], [x + t, y - h]];
  G.outline(c, S, body, 0.035, { ink });
  for (const s of [-1, 1]) {
    const ex = s < 0 ? x + t : x + w - t;
    const tip = s < 0 ? x : x + w;
    const end: C2[] = [[ex, y - h * 0.22], [tip, y - h * 0.22], [tip - s * t * 0.55, y - h * 0.72], [tip, y - h * 1.22], [ex, y - h * 1.22]];
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, end));
    c.restore();
    G.hatch(c, S, G.pathCm(S, end), { box: G.bboxOf(end), gap: 0.055, angle: 0, tone: () => 0.55, cross: 2, third: 2, ink });
    G.outline(c, S, end, 0.03, { ink });
  }
}

/** the flap's face (flap-local cm; it sits at (ox, oy) on the page): the stone ring, the old crucible in it, cold, a cobweb across it, GOLD on a label */
function drawCrucibleFlap(c: CanvasRenderingContext2D, S: Scale, w: number, h: number, ox: number, oy: number) {
  const ink = '#ff0000';
  // the background continues the plate behind it: the back wall's courses and the window's lower part
  const bg: C2[] = G.rectPts(-w / 2, -h / 2, w / 2, h / 2);
  G.hatch(c, S, G.pathCm(S, bg), { box: G.bboxOf(bg), gap: 0.072, angle: 0, tone: () => 0.5, cross: 2, third: 2, ink });
  for (let k = 0; k < 15; k++) {
    const y = -5.2 + k * 0.55 - oy;
    if (y < -h / 2 || y > h / 2) continue;
    burinD(c, S, [[-w / 2, y], [w / 2, y]], 0.035, { taper: 0.02, ink });
  }
  // the furnace's rim and the top of its brickwork (matching the plate)
  const rimY = LAB.furnace.y1 - oy;
  const rim = G.ellipsePts(0, rimY, LAB.furnace.r * 1.08, 0.42, 60);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, [[-LAB.furnace.r, -h / 2], [LAB.furnace.r, -h / 2], [LAB.furnace.r, rimY], [-LAB.furnace.r, rimY]]));
  c.fill(G.pathCm(S, rim));
  c.restore();
  G.hatch(c, S, G.pathCm(S, [[-LAB.furnace.r, -h / 2], [LAB.furnace.r, -h / 2], [LAB.furnace.r, rimY], [-LAB.furnace.r, rimY]]), {
    box: { x0: -LAB.furnace.r, y0: -h / 2, x1: LAB.furnace.r, y1: rimY },
    gap: 0.07,
    kind: 'bend',
    bend: -0.3,
    angle: 0,
    tone: (x) => 0.2 + 0.7 * faceTone(x / LAB.furnace.r, 0, Math.sqrt(Math.max(0, 1 - (x / LAB.furnace.r) ** 2))),
    cross: 0.6,
    ink,
  });
  G.outline(c, S, rim, 0.06, { ink });
  // the crucible: a Hessian triangular cup, cold: grey, dull, empty
  const cup: C2[] = G.smooth([[-1.45, 1.15], [1.45, 1.15], [1.1, -0.2], [0.6, -1.6], [0, -1.85], [-0.6, -1.6], [-1.1, -0.2]], true, 8) as C2[];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, cup));
  c.restore();
  G.hatch(c, S, G.pathCm(S, cup), { box: G.bboxOf(cup), gap: 0.065, kind: 'bend', bend: -0.25, angle: 0, tone: (x, y) => 0.3 + 0.35 * (x + 1.45) / 2.9 + 0.15 * (1.15 - y) / 3, cross: 0.6, ink });
  const lip = G.ellipsePts(0, 1.15, 1.45, 0.38, 48);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, lip));
  c.restore();
  G.hatch(c, S, G.pathCm(S, G.ellipsePts(0, 1.12, 1.3, 0.3, 40)), { box: { x0: -1.3, y0: 0.8, x1: 1.3, y1: 1.45 }, gap: 0.05, angle: 0.1, tone: (x) => 0.85 - 0.3 * (x + 1.3) / 2.6, cross: 0.6, ink });
  G.outline(c, S, cup, 0.07, { ink });
  G.outline(c, S, lip, 0.05, { ink });
  // the cobweb: from the lip to the rim, radial threads and a spiral (fine, hairline)
  const hub: C2 = [0.75, 0.6];
  const spokes: C2[] = [];
  for (let k = 0; k < 10; k++) {
    const a = Math.PI * (0.55 + (k / 9) * 1.2);
    const L = 1.4 + 0.6 * h1(k * 3.3);
    spokes.push([hub[0] + Math.cos(a) * L, hub[1] + Math.sin(a) * L]);
    burinD(c, S, [hub, spokes[k]], 0.012, { taper: 0.1, ink });
  }
  for (let ring = 1; ring <= 8; ring++) {
    const f = ring / 9;
    const pts: C2[] = spokes.map(([x, y]) => [hub[0] + (x - hub[0]) * f, hub[1] + (y - hub[1]) * f - 0.04 * Math.sin(ring)] as C2);
    burinD(c, S, pts, 0.01, { taper: 0.05, ink });
  }
  // GOLD on a label above the cup
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fillRect(S.x(-1.55), S.y(2.85), S.s(3.1), S.s(1.0));
  c.restore();
  drawBand(c, S, -1.55, 2.8, 3.1, 0.85);
  G.setType(c, S, D_ALCH.lab.gold, { x: -1.15, y: 2.72, w: 2.3, h: 0.7 }, { caps: true, size: 0.46, weight: 700, lines: 1, ink, id: 'gold/alch/lab-gold' });
  // the flap's own printed edge
  G.borderRules(c, S, { x0: -w / 2 + 0.06, y0: -h / 2 + 0.06, x1: w / 2 - 0.06, y1: h / 2 - 0.06 }, { w: 0.03, gap: 0.0, ink });
}
