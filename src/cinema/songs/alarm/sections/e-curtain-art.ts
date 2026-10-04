import { SHARED, E_CURTAIN } from '../copy.ts';
import { AL } from '../palette.ts';
import { mkCanvas, brushFill, craquelure, signText, arcText, rng, mix, rgba, fbm2, paperGround } from './e-art.ts';

/**
 * THE FIRE CURTAIN's painting (builder E; the outro). A picture palace's painted safety curtain, as the period had
 * them: a sign-painter's grid of advertisements around a central cartouche, in a painted (trompe-l'oeil) gilt frame,
 * under a painted valance of red swags; flat oil colours with the brush's streaks, sign-writer's lettering (block
 * shades, keylines, split highlights), cracked paint, and a varnish gone amber with age.
 *
 * Every ad is a callback to one of the night's reels (copy.ts › E_CURTAIN.ads): ETHYL (1921), the unsinkable
 * steamer (1912), the teakettle (1986), TEENY-TONE NEWS, the two-week pause (2026). The centre is the Freon ad
 * (SHARED.freon), whose globe's ozone layer tears open and begins to mend, and whose icebox winks: it is redrawn
 * from its params (`Cartouche.draw`).
 *
 * Units: the curtain is CURTAIN.W × CURTAIN.H metres; every panel rect is in metres from the curtain's top-left
 * (x right, y down). Canvas resolution is chosen per piece (px per metre in PPM).
 */

export const CURTAIN = {
  /** the curtain's size (m): a little wider and taller than the proscenium opening it closes */
  W: 13.0,
  H: 8.8,
  /** the painted gilt frame's width (m) */
  frame: 0.24,
  /** the valance of painted swags across the top (m from the top) */
  valance: 1.15,
  /** the header scroll (m) */
  header: { x: 3.55, y: 0.92, w: 5.9, h: 0.9 },
  /** the ad panels (m from the top-left); each is its own high-resolution painting laid over the base */
  ads: {
    ethyl: { x: 0.62, y: 2.0, w: 3.4, h: 2.45 },
    steamer: { x: 0.62, y: 4.65, w: 3.4, h: 2.45 },
    kettle: { x: 8.98, y: 2.0, w: 3.4, h: 2.45 },
    news: { x: 8.98, y: 4.65, w: 3.4, h: 2.45 },
    doily: { x: 4.45, y: 7.28, w: 4.1, h: 0.86 },
  },
  /** the central cartouche's box (m): an oval in a gilt frame */
  cartouche: { x: 4.25, y: 1.95, w: 4.5, h: 5.2 },
  /** the hem notice band (m) */
  hem: { x: 0.62, y: 8.2, w: 11.76, h: 0.36 },
  /** canvas px per metre: the base, the side ads, the cartouche */
  PPM: { base: 276, ad: 412, cart: 380 },
};
export type AdId = keyof typeof CURTAIN.ads;

// the sign-painter's palette (flat oil colours, slightly dulled; the varnish warms them all)
const P = {
  ground: '#2C1C17',
  groundLit: '#3A2620',
  red: '#8E1E1E',
  redDeep: '#56100F',
  redLit: '#B23A2C',
  gold: '#C9A24C',
  goldLit: '#F2D88A',
  goldDeep: '#6A4B1A',
  cream: '#EDE0C0',
  ink: '#1A1512',
  navy: '#1E2B45',
  teal: '#2E5A52',
  mustard: '#D6A93A',
  rose: AL.slideRose,
  sky: '#A9C6D8',
  skyDeep: '#5E8FB0',
  ice: '#F4F7F8',
  olive: '#7E8A4A',
  ochre: '#C08A3E',
};

// ---------------------------------------------------------------- shared painting moves
/** a painted gilt moulding: bands from dark to light to dark (a trompe-l'oeil round), with a bead row */
function giltRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, bw: number, seed = 1) {
  const bands: [number, string][] = [
    [0, P.goldDeep],
    [0.16, P.gold],
    [0.34, P.goldLit],
    [0.48, P.gold],
    [0.66, P.goldDeep],
    [0.78, '#8C6A28'],
    [1, P.goldDeep],
  ];
  for (let i = 0; i < bands.length - 1; i++) {
    const a = bands[i][0] * bw, b = bands[i + 1][0] * bw;
    c.strokeStyle = bands[i][1];
    c.lineWidth = b - a + 0.6;
    const m = (a + b) / 2;
    c.strokeRect(x + m, y + m, w - m * 2, h - m * 2);
  }
  // beads along the inner edge
  const R = rng(seed);
  const r = bw * 0.09;
  const ins = bw * 0.86;
  const along = (x0: number, y0: number, x1: number, y1: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.floor(L / (r * 3));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u;
      c.fillStyle = P.goldDeep;
      c.beginPath();
      c.arc(px + r * 0.25, py + r * 0.25, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = R() < 0.85 ? P.goldLit : P.gold;
      c.beginPath();
      c.arc(px - r * 0.15, py - r * 0.15, r * 0.7, 0, Math.PI * 2);
      c.fill();
    }
  };
  along(x + ins, y + ins, x + w - ins, y + ins);
  along(x + ins, y + h - ins, x + w - ins, y + h - ins);
  along(x + ins, y + ins, x + ins, y + h - ins);
  along(x + w - ins, y + ins, x + w - ins, y + h - ins);
}

/** the varnish: amber with age, darker at the edges where the smoke of a thousand nights has settled */
function varnish(c: CanvasRenderingContext2D, w: number, h: number, amount = 1) {
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = `rgba(255,226,170,${0.55 * amount})`;
  c.fillRect(0, 0, w, h);
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(1, `rgba(120,90,60,${0.35 * amount})`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.restore();
}

/** a panel's painted ground and pinstripe border; returns the inner rect */
function panelGround(c: CanvasRenderingContext2D, w: number, h: number, ground: string, stripe: string, seed: number) {
  const all = new Path2D();
  all.rect(0, 0, w, h);
  brushFill(c, all, ground, { angle: 0.02, width: Math.max(10, w / 70), streak: 0.1, seed });
  const s = Math.min(w, h);
  // the pinstripe: a fine double line, hand-pulled (slightly uneven)
  c.save();
  c.strokeStyle = stripe;
  c.lineWidth = s * 0.008;
  c.strokeRect(s * 0.05, s * 0.05, w - s * 0.1, h - s * 0.1);
  c.lineWidth = s * 0.003;
  c.strokeRect(s * 0.068, s * 0.068, w - s * 0.136, h - s * 0.136);
  // corner flourishes: small teardrop strokes, the sign-painter's signature
  const corner = (x: number, y: number, sx: number, sy: number) => {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + sx * s * 0.06, y + sy * s * 0.01, x + sx * s * 0.09, y + sy * s * 0.05);
    c.stroke();
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + sx * s * 0.01, y + sy * s * 0.06, x + sx * s * 0.05, y + sy * s * 0.09);
    c.stroke();
  };
  c.lineWidth = s * 0.004;
  corner(s * 0.085, s * 0.085, 1, 1);
  corner(w - s * 0.085, s * 0.085, -1, 1);
  corner(s * 0.085, h - s * 0.085, 1, -1);
  corner(w - s * 0.085, h - s * 0.085, -1, -1);
  c.restore();
  return { x: s * 0.1, y: s * 0.1, w: w - s * 0.2, h: h - s * 0.2 };
}

/** a ribbon banner with swallowtails, lettered (fitted) */
function ribbon(
  c: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  w: number,
  h: number,
  o: { fill: string; ink: string; shade?: string; id: string; italic?: boolean; family?: string; weight?: number; seed?: number },
) {
  const tail = h * 0.7;
  const p = new Path2D();
  p.moveTo(cx - w / 2, cy - h / 2);
  p.lineTo(cx + w / 2, cy - h / 2);
  p.lineTo(cx + w / 2 + tail, cy - h / 2 + h * 0.15);
  p.lineTo(cx + w / 2 + tail * 0.55, cy + h * 0.1);
  p.lineTo(cx + w / 2 + tail, cy + h / 2 + h * 0.15);
  p.lineTo(cx + w / 2, cy + h / 2);
  p.lineTo(cx - w / 2, cy + h / 2);
  p.lineTo(cx - w / 2 - tail, cy + h / 2 + h * 0.15);
  p.lineTo(cx - w / 2 - tail * 0.55, cy + h * 0.1);
  p.lineTo(cx - w / 2 - tail, cy - h / 2 + h * 0.15);
  p.closePath();
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.translate(h * 0.06, h * 0.08);
  c.fill(p);
  c.restore();
  brushFill(c, p, o.fill, { angle: 0, width: h * 0.25, streak: 0.12, seed: o.seed ?? 11 });
  c.save();
  c.strokeStyle = rgba(P.ink, 0.6);
  c.lineWidth = h * 0.04;
  c.stroke(p);
  c.restore();
  signText(
    c,
    text,
    { x: cx - w / 2, y: cy - h / 2, w, h },
    { id: o.id, family: o.family ?? 'Fraunces', weight: o.weight ?? 800, italic: o.italic ?? true, maxSize: h * 0.72, minSize: h * 0.2, maxLines: 1, padding: h * 0.14 },
    { fill: o.ink, shade: o.shade, shadeDepth: 0.04 },
  );
}

// ---------------------------------------------------------------- the base: frame, valance, header, hem
export function paintCurtainBase(): HTMLCanvasElement {
  const K = CURTAIN.PPM.base;
  const W = Math.round(CURTAIN.W * K), H = Math.round(CURTAIN.H * K);
  const [cv, c] = mkCanvas(W, H);
  const m = (v: number) => v * K;
  // the ground: deep oxblood-brown, brushed
  const all = new Path2D();
  all.rect(0, 0, W, H);
  brushFill(c, all, P.ground, { angle: 0.01, width: m(0.06), streak: 0.08, seed: 21 });
  // a broad lighter field behind the panels (the painter's "sky" for the composition)
  const field = c.createRadialGradient(W / 2, H * 0.52, m(1), W / 2, H * 0.52, m(7.5));
  field.addColorStop(0, rgba(P.groundLit, 0.9));
  field.addColorStop(1, rgba(P.ground, 0));
  c.fillStyle = field;
  c.fillRect(0, 0, W, H);
  // shadow pockets behind each panel (painted drop shadows: down-right)
  const shadowRect = (r: { x: number; y: number; w: number; h: number }) => {
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.38)';
    c.filter = `blur(${m(0.05)}px)`;
    c.fillRect(m(r.x + 0.08), m(r.y + 0.1), m(r.w), m(r.h));
    c.restore();
  };
  for (const r of Object.values(CURTAIN.ads)) shadowRect(r);
  // the cartouche's oval shadow
  const ct = CURTAIN.cartouche;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.42)';
  c.filter = `blur(${m(0.06)}px)`;
  c.beginPath();
  c.ellipse(m(ct.x + ct.w / 2 + 0.1), m(ct.y + ct.h / 2 + 0.12), m(ct.w / 2), m(ct.h / 2), 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  // gilt frames painted around every panel (the panels themselves are laid over these)
  for (const [i, r] of Object.values(CURTAIN.ads).entries()) {
    const b = 0.12;
    giltRect(c, m(r.x - b), m(r.y - b), m(r.w + b * 2), m(r.h + b * 2), m(b), 30 + i);
  }
  // ornament between panels: painted acanthus scrolls (simple C-scrolls in gold)
  const scroll = (x: number, y: number, s: number, flip: number) => {
    c.save();
    c.translate(m(x), m(y));
    c.scale(flip * m(s), m(s));
    c.strokeStyle = P.goldDeep;
    c.lineWidth = 0.09;
    c.lineCap = 'round';
    const path = () => {
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(0.5, -0.4, 1.1, -0.1, 0.9, 0.35);
      c.bezierCurveTo(0.8, 0.6, 0.5, 0.55, 0.55, 0.35);
    };
    path();
    c.stroke();
    c.strokeStyle = P.gold;
    c.lineWidth = 0.05;
    c.translate(-0.02, -0.02);
    path();
    c.stroke();
    c.restore();
  };
  for (const y of [4.5, 4.62]) {
    scroll(2.3, y, 0.5, 1);
    scroll(2.3, y, 0.5, -1);
    scroll(10.7, y, 0.5, 1);
    scroll(10.7, y, 0.5, -1);
  }
  // the valance: painted red swags with gold fringe and tassels (trompe-l'oeil drapery across the top)
  paintValance(c, W, m(CURTAIN.valance), K);
  // the header scroll
  const hd = CURTAIN.header;
  ribbonHeader(c, m(hd.x), m(hd.y), m(hd.w), m(hd.h));
  // the hem notice: cream sign-writing on a black rail
  const hm = CURTAIN.hem;
  c.save();
  const rail = new Path2D();
  rail.rect(m(hm.x), m(hm.y), m(hm.w), m(hm.h));
  brushFill(c, rail, P.ink, { angle: 0, width: m(0.03), streak: 0.08, seed: 40 });
  c.strokeStyle = P.gold;
  c.lineWidth = m(0.012);
  c.strokeRect(m(hm.x + 0.03), m(hm.y + 0.03), m(hm.w - 0.06), m(hm.h - 0.06));
  c.restore();
  signText(
    c,
    E_CURTAIN.hem,
    { x: m(hm.x + 0.2), y: m(hm.y), w: m(hm.w - 0.4), h: m(hm.h) },
    { id: 'alarm/e/curtain/hem', family: 'Big Shoulders Display', weight: 800, maxSize: m(0.26), minSize: m(0.1), maxLines: 1, tracking: 0.12, upper: true, padding: m(0.05) },
    { fill: P.cream, shade: P.redDeep, shadeDepth: 0.05 },
  );
  // the outer painted gilt frame around the whole curtain
  giltRect(c, 0, 0, W, H, m(CURTAIN.frame), 50);
  // age: cracks, varnish
  craquelure(c, W, H, { seed: 61, scale: K / 300, cell: K * 0.09, alpha: 0.36, flakes: 60 });
  varnish(c, W, H, 0.8);
  return cv;
}

function paintValance(c: CanvasRenderingContext2D, W: number, vh: number, K: number) {
  const n = 5;
  const sw = W / n;
  const top = 0;
  // back fill: the swags' shadowed folds
  for (let i = 0; i < n; i++) {
    const x0 = i * sw, x1 = x0 + sw;
    const dip = vh * 0.92;
    const p = new Path2D();
    p.moveTo(x0, top);
    p.lineTo(x1, top);
    p.bezierCurveTo(x1, top + dip * 0.6, x0 + sw * 0.75, top + dip, (x0 + x1) / 2, top + dip);
    p.bezierCurveTo(x0 + sw * 0.25, top + dip, x0, top + dip * 0.6, x0, top);
    p.closePath();
    // a vertical gradient of red (fold shading), brushed
    brushFill(c, p, P.red, { angle: 0.3, width: K * 0.05, streak: 0.12, seed: 70 + i });
    c.save();
    c.clip(p);
    // folds: arcs of darker and lighter red following the swag
    for (let k = 0; k < 7; k++) {
      const f = k / 7;
      c.strokeStyle = k % 2 ? rgba(P.redLit, 0.35) : rgba(P.redDeep, 0.55);
      c.lineWidth = vh * 0.07;
      c.beginPath();
      const y = top + dip * (0.15 + f * 0.85);
      c.moveTo(x0 - 4, top + vh * 0.05 * f);
      c.quadraticCurveTo((x0 + x1) / 2, y + dip * 0.15, x1 + 4, top + vh * 0.05 * f);
      c.stroke();
    }
    c.restore();
    // gold fringe along the swag's hem
    c.save();
    c.strokeStyle = P.gold;
    c.lineWidth = vh * 0.025;
    c.beginPath();
    for (let u = 0; u <= 1.0001; u += 0.01) {
      const x = x0 + sw * u;
      const yy = top + dip * Math.sin(Math.PI * u) ** 0.8;
      for (let j = 0; j < 1; j++) {
        c.moveTo(x, yy);
        c.lineTo(x + vh * 0.004, yy + vh * 0.09);
      }
    }
    c.stroke();
    c.restore();
    // a tassel where two swags meet
    const tx = x0;
    if (i > 0) tassel(c, tx, top + vh * 0.12, vh * 0.55);
  }
}

function tassel(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save();
  c.strokeStyle = P.goldDeep;
  c.lineWidth = s * 0.03;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y + s * 0.35);
  c.stroke();
  c.fillStyle = P.gold;
  c.beginPath();
  c.ellipse(x, y + s * 0.42, s * 0.08, s * 0.1, 0, 0, Math.PI * 2);
  c.fill();
  const g = c.createLinearGradient(x - s * 0.12, 0, x + s * 0.12, 0);
  g.addColorStop(0, P.goldDeep);
  g.addColorStop(0.4, P.goldLit);
  g.addColorStop(1, P.goldDeep);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - s * 0.06, y + s * 0.5);
  c.lineTo(x + s * 0.06, y + s * 0.5);
  c.lineTo(x + s * 0.13, y + s * 0.92);
  c.lineTo(x - s * 0.13, y + s * 0.92);
  c.closePath();
  c.fill();
  c.strokeStyle = rgba(P.goldDeep, 0.8);
  c.lineWidth = s * 0.008;
  for (let k = -5; k <= 5; k++) {
    c.beginPath();
    c.moveTo(x + k * s * 0.011, y + s * 0.52);
    c.lineTo(x + k * s * 0.024, y + s * 0.91);
    c.stroke();
  }
  c.restore();
}

function ribbonHeader(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  // a cream scroll, curling at both ends, lettered THE TRANQUIL with SAFETY CURTAIN beneath
  const curl = h * 0.45;
  const p = new Path2D();
  p.moveTo(x, y + h * 0.12);
  p.quadraticCurveTo(x + w / 2, y - h * 0.12, x + w, y + h * 0.12);
  p.lineTo(x + w, y + h * 0.88);
  p.quadraticCurveTo(x + w / 2, y + h * 0.64, x, y + h * 0.88);
  p.closePath();
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.translate(h * 0.05, h * 0.07);
  c.fill(p);
  c.restore();
  // the curled ends
  for (const s of [-1, 1]) {
    const ex = s < 0 ? x : x + w;
    c.save();
    const e = new Path2D();
    e.ellipse(ex + s * curl * 0.35, y + h * 0.55, curl * 0.5, h * 0.42, 0, 0, Math.PI * 2);
    brushFill(c, e, mix(P.cream, P.ochre, 0.45), { width: h * 0.1, seed: s < 0 ? 81 : 82 });
    c.strokeStyle = rgba(P.ink, 0.5);
    c.lineWidth = h * 0.025;
    c.stroke(e);
    c.restore();
  }
  brushFill(c, p, P.cream, { angle: 0, width: h * 0.12, streak: 0.1, seed: 83 });
  c.save();
  c.strokeStyle = rgba(P.ink, 0.55);
  c.lineWidth = h * 0.025;
  c.stroke(p);
  c.restore();
  signText(
    c,
    E_CURTAIN.header,
    { x: x + w * 0.06, y: y + h * 0.04, w: w * 0.88, h: h * 0.6 },
    { id: 'alarm/e/curtain/header', family: 'Big Shoulders Display', weight: 900, maxSize: h * 0.6, minSize: h * 0.2, maxLines: 1, tracking: 0.08, upper: true, padding: h * 0.04 },
    { fill: P.red, shade: P.ink, shadeDepth: 0.06, highlight: rgba(P.goldLit, 0.8) },
  );
  signText(
    c,
    E_CURTAIN.headerSub,
    { x: x + w * 0.25, y: y + h * 0.58, w: w * 0.5, h: h * 0.24 },
    { id: 'alarm/e/curtain/header-sub', family: 'Fraunces', weight: 700, maxSize: h * 0.2, minSize: h * 0.08, maxLines: 1, tracking: 0.3, upper: true, padding: h * 0.02 },
    { fill: P.ink },
  );
}

// ---------------------------------------------------------------- the side ads
export function adCanvas(id: AdId): HTMLCanvasElement {
  const r = CURTAIN.ads[id];
  const K = CURTAIN.PPM.ad;
  const w = Math.round(r.w * K), h = Math.round(r.h * K);
  const [cv, c] = mkCanvas(w, h);
  const A = E_CURTAIN.ads;
  if (id === 'ethyl') adEthyl(c, w, h, A.ethyl);
  else if (id === 'steamer') adSteamer(c, w, h, A.steamer);
  else if (id === 'kettle') adKettle(c, w, h, A.kettle);
  else if (id === 'news') adNews(c, w, h);
  else adDoily(c, w, h, A.doily);
  craquelure(c, w, h, { seed: 90 + id.length, scale: K / 320, cell: K * 0.085, alpha: 0.32, flakes: 6 });
  varnish(c, w, h, 0.65);
  return cv;
}

function adEthyl(c: CanvasRenderingContext2D, w: number, h: number, a: { title: string; line: string; small: string }) {
  const R = panelGround(c, w, h, P.teal, P.mustard, 101);
  // the pump: a 1920s visible-glass petrol pump (left third): a stepped plinth, a red column with a round gallons
  // dial, the tall glass cylinder of amber fuel with its graduations, a fluted crown, and the globe on top, smiling
  const px = R.x + R.w * 0.2, base = R.y + R.h * 0.98;
  const pw = R.w * 0.12, ph = R.h * 0.8;
  const ink = () => {
    c.strokeStyle = P.ink;
    c.lineWidth = pw * 0.045;
  };
  const plinth = new Path2D();
  plinth.rect(px - pw * 0.75, base - ph * 0.06, pw * 1.5, ph * 0.06);
  brushFill(c, plinth, '#3A3530', { width: pw * 0.1, seed: 106 });
  const col = new Path2D();
  col.moveTo(px - pw * 0.55, base - ph * 0.06);
  col.lineTo(px - pw * 0.45, base - ph * 0.5);
  col.lineTo(px + pw * 0.45, base - ph * 0.5);
  col.lineTo(px + pw * 0.55, base - ph * 0.06);
  col.closePath();
  brushFill(c, col, P.red, { angle: Math.PI / 2, width: pw * 0.18, seed: 102 });
  c.save();
  ink();
  c.stroke(plinth);
  c.stroke(col);
  // the gallons dial on the column
  c.fillStyle = P.cream;
  c.beginPath();
  c.arc(px, base - ph * 0.33, pw * 0.26, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(px, base - ph * 0.33);
  c.lineTo(px + pw * 0.16, base - ph * 0.37);
  c.stroke();
  c.restore();
  // the glass cylinder
  const gx0 = px - pw * 0.38, gx1 = px + pw * 0.38, gy0 = base - ph * 0.86, gy1 = base - ph * 0.5;
  const glass = new Path2D();
  glass.rect(gx0, gy0, gx1 - gx0, gy1 - gy0);
  brushFill(c, glass, '#F0E6C8', { angle: Math.PI / 2, width: pw * 0.12, seed: 103 });
  const fuel = new Path2D();
  fuel.rect(gx0, gy0 + (gy1 - gy0) * 0.28, gx1 - gx0, (gy1 - gy0) * 0.72);
  brushFill(c, fuel, '#E2A93A', { angle: Math.PI / 2, width: pw * 0.12, seed: 107 });
  c.save();
  c.strokeStyle = rgba(P.ink, 0.7);
  c.lineWidth = pw * 0.025;
  for (let i = 1; i < 10; i++) {
    const y = gy0 + ((gy1 - gy0) * i) / 10;
    c.beginPath();
    c.moveTo(gx0, y);
    c.lineTo(gx0 + (gx1 - gx0) * (i % 5 ? 0.25 : 0.45), y);
    c.stroke();
  }
  c.fillStyle = 'rgba(255,255,255,0.4)';
  c.fillRect(gx1 - pw * 0.2, gy0 + pw * 0.05, pw * 0.08, gy1 - gy0 - pw * 0.1);
  ink();
  c.stroke(glass);
  // the fluted crown and the collar under the cylinder
  c.fillStyle = P.red;
  c.fillRect(px - pw * 0.5, gy0 - pw * 0.22, pw, pw * 0.22);
  c.strokeRect(px - pw * 0.5, gy0 - pw * 0.22, pw, pw * 0.22);
  c.fillRect(px - pw * 0.5, gy1 - pw * 0.04, pw, pw * 0.1);
  c.strokeRect(px - pw * 0.5, gy1 - pw * 0.04, pw, pw * 0.1);
  // the hose looping from the column to the nozzle hung on its hook
  c.lineWidth = pw * 0.08;
  c.beginPath();
  c.moveTo(px + pw * 0.5, base - ph * 0.45);
  c.bezierCurveTo(px + pw * 1.6, base - ph * 0.4, px + pw * 1.5, base - ph * 0.04, px + pw * 0.95, base - ph * 0.2);
  c.stroke();
  c.fillStyle = '#9AA0A3';
  c.beginPath();
  c.moveTo(px + pw * 0.95, base - ph * 0.2);
  c.lineTo(px + pw * 0.62, base - ph * 0.27);
  c.lineTo(px + pw * 0.6, base - ph * 0.24);
  c.closePath();
  c.fill();
  c.lineWidth = pw * 0.035;
  c.stroke();
  c.restore();
  // the globe on top, with a happy face (the period's anthropomorphic pump)
  const gy = gy0 - pw * 0.22 - pw * 0.48;
  const gl = new Path2D();
  gl.ellipse(px, gy, pw * 0.62, pw * 0.5, 0, 0, Math.PI * 2);
  brushFill(c, gl, P.cream, { angle: 0.4, width: pw * 0.12, seed: 104 });
  c.save();
  ink();
  c.stroke(gl);
  c.fillStyle = P.ink;
  c.beginPath();
  c.arc(px - pw * 0.19, gy - pw * 0.06, pw * 0.06, 0, Math.PI * 2);
  c.arc(px + pw * 0.19, gy - pw * 0.06, pw * 0.06, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(px, gy + pw * 0.04, pw * 0.24, 0.2, Math.PI - 0.2);
  c.stroke();
  c.restore();
  // motor "hum" lines beside the pump: little musical notes
  c.save();
  c.fillStyle = P.mustard;
  c.strokeStyle = P.mustard;
  c.lineWidth = pw * 0.04;
  for (let i = 0; i < 3; i++) {
    const nx = px + pw * (1.0 + i * 0.5), ny = gy + pw * (0.2 - i * 0.45);
    c.beginPath();
    c.ellipse(nx, ny, pw * 0.11, pw * 0.08, -0.4, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(nx + pw * 0.1, ny);
    c.lineTo(nx + pw * 0.1, ny - pw * 0.42);
    c.lineTo(nx + pw * 0.26, ny - pw * 0.32);
    c.stroke();
  }
  c.restore();
  // the lettering, right two thirds
  const tx = R.x + R.w * 0.4, tw = R.w * 0.58;
  signText(
    c,
    a.title,
    { x: tx, y: R.y + R.h * 0.02, w: tw, h: R.h * 0.42 },
    { id: 'alarm/e/ad/ethyl-title', family: 'Big Shoulders Display', weight: 900, maxSize: R.h * 0.5, minSize: R.h * 0.15, maxLines: 1, tracking: 0.06, upper: true, padding: R.h * 0.02 },
    { fill: P.mustard, shade: P.redDeep, shadeDepth: 0.08, outline: P.ink, outlineW: 0.05, highlight: rgba('#FFF4C8', 0.9) },
  );
  ribbon(c, a.line, tx + tw / 2, R.y + R.h * 0.58, tw * 0.86, R.h * 0.2, { fill: P.cream, ink: P.red, shade: rgba(P.ink, 0.6), id: 'alarm/e/ad/ethyl-line', seed: 105 });
  signText(
    c,
    a.small,
    { x: tx, y: R.y + R.h * 0.74, w: tw, h: R.h * 0.24 },
    { id: 'alarm/e/ad/ethyl-small', family: 'Fraunces', weight: 600, italic: true, maxSize: R.h * 0.1, minSize: R.h * 0.04, maxLines: 2, padding: R.h * 0.02 },
    { fill: P.cream },
  );
}

function adSteamer(c: CanvasRenderingContext2D, w: number, h: number, a: { title: string; line: string; small: string }) {
  const R = panelGround(c, w, h, P.navy, P.gold, 111);
  // a night sea band and a four-funnel liner in profile (generic, glowing portholes)
  const seaY = R.y + R.h * 0.72;
  const sea = new Path2D();
  sea.rect(R.x, seaY, R.w, R.y + R.h - seaY);
  brushFill(c, sea, '#14203A', { angle: 0, width: R.h * 0.03, seed: 112 });
  c.save();
  c.strokeStyle = rgba(P.sky, 0.35);
  c.lineWidth = R.h * 0.008;
  const RR = rng(113);
  for (let i = 0; i < 14; i++) {
    const y = seaY + R.h * 0.03 + RR() * (R.y + R.h - seaY - R.h * 0.04);
    const x = R.x + RR() * R.w * 0.85;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + R.w * 0.04, y - R.h * 0.01, x + R.w * 0.09, y);
    c.stroke();
  }
  c.restore();
  const sx = R.x + R.w * 0.08, sw = R.w * 0.84, hullTop = seaY - R.h * 0.12;
  const hull = new Path2D();
  hull.moveTo(sx, hullTop);
  hull.lineTo(sx + sw, hullTop);
  hull.lineTo(sx + sw * 0.97, seaY + R.h * 0.01);
  hull.lineTo(sx + sw * 0.05, seaY + R.h * 0.01);
  hull.closePath();
  brushFill(c, hull, P.ink, { width: R.h * 0.02, seed: 114 });
  // the superstructure
  const sup = new Path2D();
  sup.rect(sx + sw * 0.12, hullTop - R.h * 0.07, sw * 0.72, R.h * 0.07);
  brushFill(c, sup, P.cream, { width: R.h * 0.02, seed: 115 });
  // funnels: buff with black tops
  for (let i = 0; i < 4; i++) {
    const fx = sx + sw * (0.22 + i * 0.16);
    const f = new Path2D();
    f.moveTo(fx, hullTop - R.h * 0.07);
    f.lineTo(fx + sw * 0.07, hullTop - R.h * 0.07);
    f.lineTo(fx + sw * 0.08, hullTop - R.h * 0.24);
    f.lineTo(fx + sw * 0.01, hullTop - R.h * 0.24);
    f.closePath();
    brushFill(c, f, P.ochre, { angle: Math.PI / 2, width: R.h * 0.015, seed: 116 + i });
    c.fillStyle = P.ink;
    c.fillRect(fx + sw * 0.008, hullTop - R.h * 0.24, sw * 0.07, R.h * 0.035);
  }
  // portholes, lit warm
  c.save();
  c.fillStyle = '#F6D58A';
  for (let i = 0; i < 26; i++) {
    c.beginPath();
    c.arc(sx + sw * (0.1 + i * 0.031), hullTop + R.h * 0.04, R.h * 0.007, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  // lettering above
  signText(
    c,
    a.title,
    { x: R.x, y: R.y + R.h * 0.0, w: R.w, h: R.h * 0.25 },
    { id: 'alarm/e/ad/steamer-title', family: 'Big Shoulders Display', weight: 900, maxSize: R.h * 0.24, minSize: R.h * 0.08, maxLines: 1, tracking: 0.05, upper: true, padding: R.h * 0.02 },
    { fill: P.cream, shade: P.red, shadeDepth: 0.07, outline: P.ink, outlineW: 0.04 },
  );
  ribbon(c, a.line, R.x + R.w / 2, R.y + R.h * 0.33, R.w * 0.62, R.h * 0.13, { fill: P.red, ink: P.cream, shade: rgba(P.ink, 0.5), id: 'alarm/e/ad/steamer-line', seed: 117 });
  signText(
    c,
    a.small,
    { x: R.x + R.w * 0.1, y: R.y + R.h * 0.86, w: R.w * 0.8, h: R.h * 0.13 },
    { id: 'alarm/e/ad/steamer-small', family: 'Fraunces', weight: 600, italic: true, maxSize: R.h * 0.09, minSize: R.h * 0.04, maxLines: 1, padding: R.h * 0.01 },
    { fill: P.cream },
  );
}

function adKettle(c: CanvasRenderingContext2D, w: number, h: number, a: { title: string; line: string; small: string }) {
  const R = panelGround(c, w, h, P.cream, P.red, 121);
  // a whistling kettle, painted plump, steam curling from its spout (lower left; the title runs across the top)
  const kx = R.x + R.w * 0.24, ky = R.y + R.h * 0.75, kr = R.h * 0.2;
  const body = new Path2D();
  body.ellipse(kx, ky, kr * 1.05, kr * 0.85, 0, Math.PI * 1.02, Math.PI * 1.98);
  body.lineTo(kx + kr * 1.08, ky + kr * 0.55);
  body.quadraticCurveTo(kx, ky + kr * 0.75, kx - kr * 1.08, ky + kr * 0.55);
  body.closePath();
  brushFill(c, body, '#9AA3A8', { angle: Math.PI / 2, width: kr * 0.12, seed: 122 });
  c.save();
  c.clip(body);
  const sh = c.createLinearGradient(kx - kr, 0, kx + kr, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0.0)');
  sh.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  sh.addColorStop(0.45, 'rgba(255,255,255,0.0)');
  sh.addColorStop(1, 'rgba(0,0,0,0.3)');
  c.fillStyle = sh;
  c.fillRect(kx - kr * 1.2, ky - kr, kr * 2.4, kr * 2);
  c.restore();
  c.save();
  c.strokeStyle = P.ink;
  c.lineWidth = kr * 0.05;
  c.stroke(body);
  // spout
  c.beginPath();
  c.moveTo(kx + kr * 0.8, ky + kr * 0.1);
  c.quadraticCurveTo(kx + kr * 1.5, ky - kr * 0.05, kx + kr * 1.6, ky - kr * 0.55);
  c.lineWidth = kr * 0.2;
  c.strokeStyle = '#8C959A';
  c.stroke();
  c.lineWidth = kr * 0.04;
  c.strokeStyle = P.ink;
  c.stroke();
  // handle
  c.beginPath();
  c.arc(kx, ky - kr * 0.75, kr * 0.62, Math.PI * 1.05, Math.PI * 1.95);
  c.lineWidth = kr * 0.1;
  c.strokeStyle = P.ink;
  c.stroke();
  // a little smile on the kettle, eyes shut in bliss (it is very sure of itself)
  c.lineWidth = kr * 0.045;
  c.beginPath();
  c.arc(kx - kr * 0.3, ky - kr * 0.05, kr * 0.1, Math.PI * 1.1, Math.PI * 1.9);
  c.stroke();
  c.beginPath();
  c.arc(kx + kr * 0.25, ky - kr * 0.05, kr * 0.1, Math.PI * 1.1, Math.PI * 1.9);
  c.stroke();
  c.beginPath();
  c.arc(kx, ky + kr * 0.12, kr * 0.22, 0.25, Math.PI - 0.25);
  c.stroke();
  // steam curls
  c.strokeStyle = rgba('#FFFFFF', 0.9);
  c.lineWidth = kr * 0.07;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    const sx = kx + kr * 1.6 + i * kr * 0.12, sy = ky - kr * 0.7 - i * kr * 0.3;
    c.moveTo(sx, sy);
    c.bezierCurveTo(sx + kr * 0.3, sy - kr * 0.25, sx - kr * 0.15, sy - kr * 0.45, sx + kr * 0.2, sy - kr * 0.7);
    c.stroke();
  }
  c.restore();
  signText(
    c,
    a.title,
    { x: R.x, y: R.y + R.h * 0.0, w: R.w, h: R.h * 0.46 },
    { id: 'alarm/e/ad/kettle-title', family: 'Big Shoulders Display', weight: 900, maxSize: R.h * 0.24, minSize: R.h * 0.07, maxLines: 2, lineHeight: 0.95, tracking: 0.03, upper: true, padding: R.h * 0.02 },
    { fill: P.red, shade: P.ink, shadeDepth: 0.06, highlight: rgba('#FFE7D0', 0.8) },
  );
  const tx = R.x + R.w * 0.52, tw = R.w * 0.48;
  signText(
    c,
    a.small,
    { x: tx, y: R.y + R.h * 0.55, w: tw, h: R.h * 0.42 },
    { id: 'alarm/e/ad/kettle-small', family: 'Fraunces', weight: 600, italic: true, maxSize: R.h * 0.1, minSize: R.h * 0.04, maxLines: 3, padding: R.h * 0.02 },
    { fill: P.ink },
  );
}

function adNews(c: CanvasRenderingContext2D, w: number, h: number) {
  const R = panelGround(c, w, h, P.ink, P.gold, 131);
  // a hand-crank newsreel camera on a tripod, its lens a wide-open eye (SEES ALL) and a tiny closed mouth (SAYS LITTLE)
  const cx = R.x + R.w * 0.2, cy = R.y + R.h * 0.48, s = R.h * 0.22;
  c.save();
  c.strokeStyle = P.gold;
  c.lineWidth = s * 0.08;
  // tripod
  c.beginPath();
  c.moveTo(cx, cy + s * 0.6);
  c.lineTo(cx - s * 0.8, cy + s * 2.0);
  c.moveTo(cx, cy + s * 0.6);
  c.lineTo(cx + s * 0.8, cy + s * 2.0);
  c.moveTo(cx, cy + s * 0.6);
  c.lineTo(cx, cy + s * 2.05);
  c.stroke();
  c.restore();
  const box = new Path2D();
  box.roundRect(cx - s * 0.9, cy - s * 0.6, s * 1.6, s * 1.2, s * 0.12);
  brushFill(c, box, '#4B4038', { width: s * 0.1, seed: 132 });
  // the two film magazines on top
  for (const dx of [-0.45, 0.35]) {
    const m = new Path2D();
    m.arc(cx + dx * s, cy - s * 0.85, s * 0.42, 0, Math.PI * 2);
    brushFill(c, m, '#4B4038', { width: s * 0.1, seed: 133 });
    c.save();
    c.strokeStyle = P.gold;
    c.lineWidth = s * 0.04;
    c.stroke(m);
    c.restore();
  }
  c.save();
  c.strokeStyle = P.gold;
  c.lineWidth = s * 0.05;
  c.stroke(box);
  // the lens: an eye
  const ex = cx + s * 0.9, ey = cy;
  c.fillStyle = P.cream;
  c.beginPath();
  c.ellipse(ex, ey, s * 0.42, s * 0.3, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#3B6E8C';
  c.beginPath();
  c.arc(ex + s * 0.06, ey, s * 0.17, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = P.ink;
  c.beginPath();
  c.arc(ex + s * 0.06, ey, s * 0.08, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFFFFF';
  c.beginPath();
  c.arc(ex + s * 0.01, ey - s * 0.06, s * 0.035, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = P.gold;
  c.lineWidth = s * 0.05;
  c.beginPath();
  c.ellipse(ex, ey, s * 0.42, s * 0.3, 0, 0, Math.PI * 2);
  c.stroke();
  // the crank
  c.beginPath();
  c.moveTo(cx - s * 0.9, cy + s * 0.1);
  c.lineTo(cx - s * 1.2, cy + s * 0.1);
  c.lineTo(cx - s * 1.2, cy + s * 0.45);
  c.stroke();
  // a tiny zipped mouth on the camera's side (it says little)
  c.strokeStyle = P.cream;
  c.lineWidth = s * 0.035;
  c.beginPath();
  c.moveTo(cx - s * 0.3, cy + s * 0.32);
  c.lineTo(cx + s * 0.1, cy + s * 0.32);
  c.stroke();
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(cx - s * 0.27 + i * s * 0.08, cy + s * 0.27);
    c.lineTo(cx - s * 0.27 + i * s * 0.08, cy + s * 0.37);
    c.stroke();
  }
  c.restore();
  const tx = R.x + R.w * 0.45, tw = R.w * 0.55;
  signText(
    c,
    SHARED.newsreel.name,
    { x: tx, y: R.y + R.h * 0.04, w: tw, h: R.h * 0.5 },
    { id: 'alarm/e/ad/news-title', family: 'Big Shoulders Display', weight: 900, maxSize: R.h * 0.26, minSize: R.h * 0.08, maxLines: 2, lineHeight: 0.95, tracking: 0.04, upper: true, padding: R.h * 0.02 },
    { fill: P.goldLit, shade: P.goldDeep, shadeDepth: 0.07, highlight: rgba('#FFFFFF', 0.7) },
  );
  ribbon(c, SHARED.newsreel.motto, tx + tw / 2, R.y + R.h * 0.64, tw * 0.84, R.h * 0.13, { fill: P.gold, ink: P.ink, id: 'alarm/e/ad/news-motto', italic: false, family: 'Big Shoulders Display', weight: 800, seed: 134 });
  signText(
    c,
    E_CURTAIN.ads.news.small,
    { x: tx, y: R.y + R.h * 0.78, w: tw, h: R.h * 0.2 },
    { id: 'alarm/e/ad/news-small', family: 'Fraunces', weight: 600, italic: true, maxSize: R.h * 0.09, minSize: R.h * 0.04, maxLines: 2, padding: R.h * 0.02 },
    { fill: P.cream },
  );
}

function adDoily(c: CanvasRenderingContext2D, w: number, h: number, a: { title: string; line: string; small: string }) {
  const R = panelGround(c, w, h, P.rose, P.cream, 141);
  // a lace doily at each end, a satin bow at its top
  for (const side of [-1, 1]) {
    const dx = side < 0 ? R.x + R.h * 0.5 : R.x + R.w - R.h * 0.5, dy = R.y + R.h * 0.5, dr = R.h * 0.46;
    c.save();
    c.fillStyle = '#FBF5EA';
    c.beginPath();
    const k = 28;
    for (let i = 0; i <= k * 2; i++) {
      const an = (i / (k * 2)) * Math.PI * 2;
      const rr = i % 2 ? dr : dr * 0.9;
      const px = dx + Math.cos(an) * rr, py = dy + Math.sin(an) * rr;
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.closePath();
    c.fill();
    // lace holes in rings
    c.fillStyle = P.rose;
    for (const [ring, n, hr] of [
      [0.72, 20, 0.07],
      [0.5, 14, 0.06],
      [0.28, 8, 0.05],
    ] as const) {
      for (let i = 0; i < n; i++) {
        const an = (i / n) * Math.PI * 2 + ring;
        c.beginPath();
        c.arc(dx + Math.cos(an) * dr * ring, dy + Math.sin(an) * dr * ring, dr * hr, 0, Math.PI * 2);
        c.fill();
      }
    }
    // the bow
    c.fillStyle = P.red;
    c.beginPath();
    c.ellipse(dx - dr * 0.25, dy - dr * 0.85, dr * 0.28, dr * 0.14, -0.4, 0, Math.PI * 2);
    c.ellipse(dx + dr * 0.25, dy - dr * 0.85, dr * 0.28, dr * 0.14, 0.4, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(dx, dy - dr * 0.85, dr * 0.08, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  const tx = R.x + R.h * 1.05, tw = R.w - R.h * 2.1;
  signText(
    c,
    a.title,
    { x: tx, y: R.y, w: tw * 0.6, h: R.h * 0.62 },
    { id: 'alarm/e/ad/doily-title', family: 'Big Shoulders Display', weight: 900, maxSize: R.h * 0.56, minSize: R.h * 0.2, maxLines: 1, tracking: 0.04, upper: true, padding: R.h * 0.04 },
    { fill: P.cream, shade: P.redDeep, shadeDepth: 0.07, outline: P.ink, outlineW: 0.04 },
  );
  signText(
    c,
    a.line,
    { x: tx + tw * 0.6, y: R.y, w: tw * 0.4, h: R.h * 0.62 },
    { id: 'alarm/e/ad/doily-line', family: 'Fraunces', weight: 800, italic: true, maxSize: R.h * 0.4, minSize: R.h * 0.14, maxLines: 1, padding: R.h * 0.04 },
    { fill: P.red, shade: rgba(P.ink, 0.5), shadeDepth: 0.04 },
  );
  signText(
    c,
    a.small,
    { x: tx, y: R.y + R.h * 0.6, w: tw, h: R.h * 0.4 },
    { id: 'alarm/e/ad/doily-small', family: 'Fraunces', weight: 600, italic: true, maxSize: R.h * 0.24, minSize: R.h * 0.1, maxLines: 1, padding: R.h * 0.04 },
    { fill: P.ink },
  );
}

// ---------------------------------------------------------------- the central cartouche (the Freon ad)
export interface CartoucheState {
  /** 0..1 how far the ozone layer has torn open over the South Pole (1 = its widest) */
  hole: number;
  /** 0..1 the hole label's visibility (THE OZONE HOLE, with its arrow) */
  holeLabel: number;
  /** 0..1 the icebox's wink (its right eye closes) */
  wink: number;
  /** 0..1 the cold breath's phase along its stream (it loops) */
  puff: number;
  /** 0..1 how much cold breath streams from the icebox (it stops once the ban is pasted) */
  breath: number;
}

/**
 * The Freon ad in its oval gilt frame: FREON! arched over the top, THE MIRACLE COOLANT on a ribbon, a cheerful
 * monitor-top icebox on legs (left) breathing its cold gas toward a painted globe (right) that wears THE OZONE LAYER
 * as a sky-blue halo; 1928 in a medallion and "from the inventor of ETHYL" at the foot. `draw(state)` paints the
 * static picture once and the changing parts (the layer, the hole, the label, the eyes, the puffs) over it.
 */
export class Cartouche {
  readonly canvas: HTMLCanvasElement;
  private readonly c: CanvasRenderingContext2D;
  private readonly still: HTMLCanvasElement;
  readonly w: number;
  readonly h: number;
  private key = '';
  // geometry (px)
  private readonly g: { cx: number; cy: number; rx: number; ry: number; gx: number; gy: number; gr: number; fx: number; fy: number; fs: number };
  constructor() {
    const K = CURTAIN.PPM.cart;
    const ct = CURTAIN.cartouche;
    this.w = Math.round(ct.w * K);
    this.h = Math.round(ct.h * K);
    [this.canvas, this.c] = mkCanvas(this.w, this.h);
    const [sc, sx] = mkCanvas(this.w, this.h);
    this.still = sc;
    const w = this.w, h = this.h;
    this.g = { cx: w / 2, cy: h / 2, rx: w * 0.47, ry: h * 0.47, gx: w * 0.66, gy: h * 0.56, gr: w * 0.18, fx: w * 0.31, fy: h * 0.58, fs: w * 0.15 };
    this.paintStill(sx);
  }

  private paintStill(c: CanvasRenderingContext2D) {
    const { w, h } = this;
    const G = this.g;
    c.clearRect(0, 0, w, h);
    const oval = new Path2D();
    oval.ellipse(G.cx, G.cy, G.rx, G.ry, 0, 0, Math.PI * 2);
    // the sky inside: pale blue at the top to cream at the foot, brushed
    c.save();
    c.clip(oval);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#9CC0D6');
    sky.addColorStop(0.55, '#D9E4DA');
    sky.addColorStop(1, '#EFE2BE');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const all = new Path2D();
    all.rect(0, 0, w, h);
    c.globalAlpha = 0.5;
    brushFill(c, all, 'rgba(0,0,0,0)', { angle: 0.05, width: w / 60, streak: 0.18, seed: 151 });
    c.globalAlpha = 1;
    // stars of frost scattered in the sky (the coolant's sparkle)
    const R = rng(152);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 26; i++) {
      const x = w * (0.1 + R() * 0.8), y = h * (0.28 + R() * 0.2), s = w * (0.004 + R() * 0.006);
      c.save();
      c.translate(x, y);
      c.rotate(R());
      for (let k = 0; k < 4; k++) {
        c.rotate(Math.PI / 4);
        c.fillRect(-s * 2.2, -s * 0.18, s * 4.4, s * 0.36);
      }
      c.restore();
    }
    // a painted floor line under the icebox and globe
    c.fillStyle = 'rgba(120,100,70,0.25)';
    c.beginPath();
    c.ellipse(G.fx, G.fy + G.fs * 1.32, G.fs * 0.9, G.fs * 0.12, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // FREON! arched over the top
    arcText(c, SHARED.freon.ad.split('!')[0] + '!', G.cx, G.cy + h * 0.24, h * 0.56, -Math.PI * 0.5 - 0.62, -Math.PI * 0.5 + 0.62, h * 0.15, {
      id: 'alarm/e/cartouche/freon',
      family: 'Big Shoulders Display',
      weight: 900,
      maxSize: h * 0.15,
      minSize: h * 0.05,
      tracking: 0.04,
      upper: true,
    }, { fill: P.red, shade: P.ink, shadeDepth: 0.06, outline: P.cream, outlineW: 0.06 });
    // THE MIRACLE COOLANT on a ribbon
    const sub = SHARED.freon.ad.split('!').slice(1).join('!').trim();
    ribbon(c, sub, G.cx, h * 0.3, w * 0.56, h * 0.06, { fill: P.navy, ink: P.cream, id: 'alarm/e/cartouche/coolant', italic: false, family: 'Big Shoulders Display', weight: 800, seed: 153 });
    // the icebox (a monitor-top refrigerator on four legs), static parts
    this.paintIcebox(c);
    // the globe (static: the sphere, its seas and lands)
    this.paintGlobe(c);
    // 1928 medallion and the foot line
    const my = h * 0.86;
    c.save();
    c.fillStyle = P.gold;
    c.beginPath();
    c.arc(G.cx, my - h * 0.035, h * 0.045, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = P.goldDeep;
    c.lineWidth = h * 0.006;
    c.stroke();
    c.restore();
    signText(
      c,
      SHARED.freon.year,
      { x: G.cx - h * 0.04, y: my - h * 0.07, w: h * 0.08, h: h * 0.07 },
      { id: 'alarm/e/cartouche/year', family: 'Big Shoulders Display', weight: 900, maxSize: h * 0.04, minSize: h * 0.015, maxLines: 1, padding: h * 0.004 },
      { fill: P.ink },
    );
    signText(
      c,
      SHARED.freon.from,
      { x: w * 0.22, y: my + h * 0.01, w: w * 0.56, h: h * 0.06 },
      { id: 'alarm/e/cartouche/from', family: 'Fraunces', weight: 700, italic: true, maxSize: h * 0.045, minSize: h * 0.015, maxLines: 1, padding: h * 0.004 },
      { fill: P.ink },
    );
    // the oval's gilt frame: concentric bands and a ring of beads, scroll ornaments at the top and foot
    c.save();
    const bands: [number, string][] = [
      [0.0, P.goldDeep],
      [0.012, P.gold],
      [0.022, P.goldLit],
      [0.03, P.gold],
      [0.04, P.goldDeep],
    ];
    for (const [d, col] of bands) {
      c.strokeStyle = col;
      c.lineWidth = w * 0.012;
      c.beginPath();
      c.ellipse(G.cx, G.cy, G.rx + w * d, G.ry + w * d, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // mask the outside of the oval frame to transparent (the base shows its own shadow there)
    c.globalCompositeOperation = 'destination-in';
    c.beginPath();
    c.ellipse(G.cx, G.cy, G.rx + w * 0.048, G.ry + w * 0.048, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    craquelure(c, w, h, { seed: 155, scale: CURTAIN.PPM.cart / 320, cell: CURTAIN.PPM.cart * 0.085, alpha: 0.28, flakes: 5 });
    // keep the cracks inside the oval
    c.save();
    c.globalCompositeOperation = 'destination-in';
    c.beginPath();
    c.ellipse(G.cx, G.cy, G.rx + w * 0.048, G.ry + w * 0.048, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    varnish(c, w, h, 0.6);
    c.save();
    c.globalCompositeOperation = 'destination-in';
    c.beginPath();
    c.ellipse(G.cx, G.cy, G.rx + w * 0.048, G.ry + w * 0.048, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  private paintIcebox(c: CanvasRenderingContext2D) {
    const { fx, fy, fs } = this.g;
    // legs
    c.save();
    c.fillStyle = P.ink;
    for (const dx of [-0.42, -0.2, 0.2, 0.42]) c.fillRect(fx + dx * fs - fs * 0.04, fy + fs * 0.95, fs * 0.08, fs * 0.32);
    c.restore();
    // the cabinet: white enamel, rounded
    const cab = new Path2D();
    cab.roundRect(fx - fs * 0.55, fy - fs * 0.55, fs * 1.1, fs * 1.55, fs * 0.12);
    brushFill(c, cab, P.ice, { angle: Math.PI / 2, width: fs * 0.08, streak: 0.1, seed: 161 });
    c.save();
    c.clip(cab);
    const sh = c.createLinearGradient(fx - fs * 0.55, 0, fx + fs * 0.55, 0);
    sh.addColorStop(0, 'rgba(255,255,255,0.4)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    sh.addColorStop(1, 'rgba(60,80,100,0.3)');
    c.fillStyle = sh;
    c.fillRect(fx - fs, fy - fs, fs * 2, fs * 3);
    c.restore();
    c.save();
    c.strokeStyle = P.ink;
    c.lineWidth = fs * 0.035;
    c.stroke(cab);
    // the door's seam and its chrome handle
    c.lineWidth = fs * 0.02;
    c.beginPath();
    c.moveTo(fx - fs * 0.48, fy + fs * 0.12);
    c.lineTo(fx + fs * 0.48, fy + fs * 0.12);
    c.stroke();
    c.fillStyle = '#8D99A2';
    c.fillRect(fx + fs * 0.3, fy + fs * 0.22, fs * 0.08, fs * 0.3);
    c.strokeRect(fx + fs * 0.3, fy + fs * 0.22, fs * 0.08, fs * 0.3);
    // the "monitor" on top: the round coil housing on a little neck
    c.fillStyle = P.ice;
    c.fillRect(fx - fs * 0.12, fy - fs * 0.7, fs * 0.24, fs * 0.16);
    c.strokeRect(fx - fs * 0.12, fy - fs * 0.7, fs * 0.24, fs * 0.16);
    const mon = new Path2D();
    mon.ellipse(fx, fy - fs * 0.86, fs * 0.42, fs * 0.2, 0, 0, Math.PI * 2);
    brushFill(c, mon, '#DDE5E8', { width: fs * 0.06, seed: 162 });
    c.stroke(mon);
    c.strokeStyle = rgba(P.ink, 0.6);
    c.lineWidth = fs * 0.015;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(fx + i * fs * 0.1, fy - fs * 1.03);
      c.lineTo(fx + i * fs * 0.1, fy - fs * 0.69);
      c.stroke();
    }
    // the smile (the eyes are drawn live: they wink)
    c.strokeStyle = P.ink;
    c.lineWidth = fs * 0.04;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(fx, fy - fs * 0.13, fs * 0.2, 0.3, Math.PI - 0.3);
    c.stroke();
    // rosy cheeks
    c.fillStyle = rgba('#E58A8A', 0.45);
    c.beginPath();
    c.arc(fx - fs * 0.3, fy - fs * 0.1, fs * 0.07, 0, Math.PI * 2);
    c.arc(fx + fs * 0.3, fy - fs * 0.1, fs * 0.07, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  private paintGlobe(c: CanvasRenderingContext2D) {
    const { gx, gy, gr } = this.g;
    const sph = new Path2D();
    sph.arc(gx, gy, gr, 0, Math.PI * 2);
    brushFill(c, sph, '#3E79A6', { angle: 0.6, width: gr * 0.08, streak: 0.12, seed: 171 });
    c.save();
    c.clip(sph);
    // lands: blobby continents in olive and ochre (painted, not a map)
    const R = rng(172);
    const blob = (x: number, y: number, r: number, col: string) => {
      const p = new Path2D();
      const k = 14;
      for (let i = 0; i <= k; i++) {
        const an = (i / k) * Math.PI * 2;
        const rr = r * (0.7 + R() * 0.5);
        const px = x + Math.cos(an) * rr * 1.1, py = y + Math.sin(an) * rr;
        i ? p.lineTo(px, py) : p.moveTo(px, py);
      }
      p.closePath();
      brushFill(c, p, col, { width: gr * 0.05, seed: Math.floor(R() * 1000) });
    };
    blob(gx - gr * 0.38, gy - gr * 0.35, gr * 0.32, P.olive);
    blob(gx - gr * 0.2, gy + gr * 0.18, gr * 0.22, P.ochre);
    blob(gx + gr * 0.38, gy - gr * 0.15, gr * 0.3, P.olive);
    blob(gx + gr * 0.25, gy + gr * 0.3, gr * 0.18, P.ochre);
    // Antarctica: a white cap at the South Pole
    c.fillStyle = '#F2F2EE';
    c.beginPath();
    c.ellipse(gx, gy + gr * 0.95, gr * 0.5, gr * 0.17, 0, 0, Math.PI * 2);
    c.fill();
    // shading: lit from the upper left
    const sh = c.createRadialGradient(gx - gr * 0.4, gy - gr * 0.45, gr * 0.1, gx, gy, gr * 1.05);
    sh.addColorStop(0, 'rgba(255,255,255,0.35)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    sh.addColorStop(1, 'rgba(0,10,30,0.45)');
    c.fillStyle = sh;
    c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    // meridians
    c.strokeStyle = 'rgba(255,255,255,0.25)';
    c.lineWidth = gr * 0.012;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.ellipse(gx, gy, Math.abs(i) * gr * 0.35, gr, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
    c.save();
    c.strokeStyle = P.ink;
    c.lineWidth = gr * 0.025;
    c.stroke(sph);
    c.restore();
  }

  /** paint the cartouche for `s` (skips the work if nothing visible changed); returns true if the canvas changed */
  draw(s: CartoucheState): boolean {
    const q = (v: number, n: number) => Math.round(Math.max(0, Math.min(1, v)) * n);
    const key = `${q(s.hole, 240)}|${q(s.holeLabel, 30)}|${q(s.wink, 24)}|${q(s.puff, 60)}|${q(s.breath, 30)}`;
    if (key === this.key) return false;
    this.key = key;
    const c = this.c;
    const { w, h } = this;
    const G = this.g;
    c.clearRect(0, 0, w, h);
    c.drawImage(this.still, 0, 0);
    // the cold breath: a stream of little sign-painter's curls rising from the icebox's coil and arcing over to the
    // globe's south, where the hole opens (it stops once the notice bans it)
    const br = Math.max(0, Math.min(1, s.breath));
    if (br > 0.01) {
      const P0 = [G.fx, G.fy - G.fs * 1.05], P1 = [G.fx + (G.gx - G.fx) * 0.25, G.fy - G.fs * 2.1];
      const P2 = [G.gx - G.gr * 1.55, G.gy + G.gr * 1.45], P3 = [G.gx - G.gr * 0.25, G.gy + G.gr * 1.02];
      const bz = (u: number, i: 0 | 1) => {
        const v = 1 - u;
        return v * v * v * P0[i] + 3 * v * v * u * P1[i] + 3 * v * u * u * P2[i] + u * u * u * P3[i];
      };
      c.save();
      c.lineCap = 'round';
      // the faint dotted path of the stream
      c.strokeStyle = `rgba(62,110,150,${0.45 * br})`;
      c.lineWidth = G.fs * 0.018;
      c.setLineDash([G.fs * 0.03, G.fs * 0.07]);
      c.beginPath();
      for (let k = 0; k <= 40; k++) {
        const u = k / 40;
        k ? c.lineTo(bz(u, 0), bz(u, 1)) : c.moveTo(bz(u, 0), bz(u, 1));
      }
      c.stroke();
      c.setLineDash([]);
      const N = 7;
      for (let i = 0; i < N; i++) {
        const u = (i / N + s.puff) % 1;
        const x = bz(u, 0), y = bz(u, 1);
        const r = G.fs * (0.07 + 0.05 * Math.sin(u * Math.PI));
        const al = br * Math.sin(u * Math.PI) ** 0.6;
        // a curl: a small spiral stroke, white with a pale blue shadow (the period's "cold" lines)
        for (const [col, off, lw] of [
          [`rgba(62,110,150,${0.9 * al})`, r * 0.14, G.fs * 0.034],
          [`rgba(255,255,255,${0.95 * al})`, 0, G.fs * 0.026],
        ] as const) {
          c.strokeStyle = col;
          c.lineWidth = lw;
          c.beginPath();
          for (let k = 0; k <= 24; k++) {
            const a = (k / 24) * Math.PI * 2.6 + u * 4;
            const rr = r * (1 - k / 30);
            const px = x + off + Math.cos(a) * rr, py = y + off + Math.sin(a) * rr * 0.8;
            k ? c.lineTo(px, py) : c.moveTo(px, py);
          }
          c.stroke();
        }
      }
      c.restore();
    }
    // the hole: a dark violet stain spreading over the South Pole on the globe
    const hole = Math.max(0, Math.min(1, s.hole));
    if (hole > 0.001) {
      c.save();
      const sph = new Path2D();
      sph.arc(G.gx, G.gy, G.gr, 0, Math.PI * 2);
      c.clip(sph);
      const hr = G.gr * (0.12 + 0.5 * hole);
      const g = c.createRadialGradient(G.gx, G.gy + G.gr * 0.95, hr * 0.2, G.gx, G.gy + G.gr * 0.95, hr * 1.25);
      g.addColorStop(0, `rgba(48,22,64,${0.92 * Math.min(1, hole * 2)})`);
      g.addColorStop(0.7, `rgba(80,40,90,${0.6 * Math.min(1, hole * 2)})`);
      g.addColorStop(1, 'rgba(80,40,90,0)');
      c.fillStyle = g;
      c.fillRect(G.gx - G.gr, G.gy, G.gr * 2, G.gr * 1.2);
      c.restore();
    }
    // THE OZONE LAYER: a sky-blue halo round the globe; the hole opens it at the bottom (a gap, centred on the pole)
    const lr = G.gr * 1.17;
    const gap = hole * 1.15; // half-angle of the gap (radians)
    const bot = Math.PI / 2;
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = rgba('#CFE6F2', 0.95);
    c.lineWidth = G.gr * 0.16;
    c.beginPath();
    c.arc(G.gx, G.gy, lr, bot + gap + 0.001, bot - gap + Math.PI * 2 - 0.001);
    c.stroke();
    c.strokeStyle = rgba('#7FB2D2', 0.9);
    c.lineWidth = G.gr * 0.035;
    c.beginPath();
    c.arc(G.gx, G.gy, lr + G.gr * 0.075, bot + gap + 0.001, bot - gap + Math.PI * 2 - 0.001);
    c.stroke();
    c.beginPath();
    c.arc(G.gx, G.gy, lr - G.gr * 0.075, bot + gap + 0.001, bot - gap + Math.PI * 2 - 0.001);
    c.stroke();
    // torn ends of the layer at the gap (ragged)
    if (gap > 0.02) {
      c.fillStyle = rgba('#CFE6F2', 0.95);
      for (const sgn of [-1, 1]) {
        const an = bot + sgn * gap;
        for (let k = 0; k < 4; k++) {
          const a2 = an + sgn * (k * 0.03);
          const rr = lr + (k % 2 ? 1 : -1) * G.gr * 0.04;
          c.beginPath();
          c.arc(G.gx + Math.cos(a2) * rr, G.gy + Math.sin(a2) * rr, G.gr * 0.03, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    c.restore();
    // the layer's label along its top arc
    arcText(c, E_CURTAIN.layer, G.gx, G.gy, lr + G.gr * 0.22, -Math.PI / 2 - 0.85, -Math.PI / 2 + 0.85, G.gr * 0.18, {
      id: 'alarm/e/cartouche/layer',
      family: 'Big Shoulders Display',
      weight: 800,
      maxSize: G.gr * 0.15,
      minSize: G.gr * 0.06,
      tracking: 0.08,
      upper: true,
    }, { fill: P.navy });
    // THE OZONE HOLE: a painted label with an arrow to the pole
    if (s.holeLabel > 0.01) {
      c.save();
      c.globalAlpha = Math.min(1, s.holeLabel);
      const lx = G.gx + G.gr * 0.12, ly = G.gy + G.gr * 1.32;
      const lw = G.gr * 1.6, lh = G.gr * 0.3;
      const tag = new Path2D();
      tag.roundRect(lx - lw / 2, ly - lh / 2, lw, lh, lh * 0.2);
      brushFill(c, tag, P.ink, { width: lh * 0.2, seed: 181 });
      signText(
        c,
        SHARED.freon.hole,
        { x: lx - lw / 2, y: ly - lh / 2, w: lw, h: lh },
        { id: 'alarm/e/cartouche/hole', family: 'Big Shoulders Display', weight: 900, maxSize: lh * 0.7, minSize: lh * 0.25, maxLines: 1, tracking: 0.06, upper: true, padding: lh * 0.12 },
        { fill: '#F3D36B' },
      );
      // arrow up to the pole
      c.strokeStyle = P.ink;
      c.fillStyle = P.ink;
      c.lineWidth = G.gr * 0.035;
      c.beginPath();
      c.moveTo(lx - lw * 0.05, ly - lh / 2);
      c.lineTo(G.gx, G.gy + G.gr * 1.05);
      c.stroke();
      c.beginPath();
      const ax = G.gx, ay = G.gy + G.gr * 0.98;
      c.moveTo(ax, ay);
      c.lineTo(ax - G.gr * 0.08, ay + G.gr * 0.14);
      c.lineTo(ax + G.gr * 0.07, ay + G.gr * 0.12);
      c.closePath();
      c.fill();
      c.restore();
    }
    // the icebox's eyes: dots with a highlight; the right one closes into an arc on the wink
    const ey = G.fy - G.fs * 0.33, er = G.fs * 0.075;
    c.save();
    c.fillStyle = P.ink;
    c.beginPath();
    c.arc(G.fx - G.fs * 0.2, ey, er, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.arc(G.fx - G.fs * 0.22, ey - er * 0.35, er * 0.32, 0, Math.PI * 2);
    c.fill();
    const wk = Math.max(0, Math.min(1, s.wink));
    if (wk < 0.5) {
      c.fillStyle = P.ink;
      c.beginPath();
      c.ellipse(G.fx + G.fs * 0.2, ey, er, er * (1 - wk * 1.8), 0, 0, Math.PI * 2);
      c.fill();
      if (wk < 0.3) {
        c.fillStyle = '#FFFFFF';
        c.beginPath();
        c.arc(G.fx + G.fs * 0.18, ey - er * 0.35, er * 0.32, 0, Math.PI * 2);
        c.fill();
      }
    } else {
      c.strokeStyle = P.ink;
      c.lineWidth = G.fs * 0.035;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(G.fx + G.fs * 0.2, ey - er * 0.4, er * 1.1, Math.PI * 0.15, Math.PI * 0.85);
      c.stroke();
    }
    c.restore();
    return true;
  }
}

/** a soft fbm stain (soot, damp) for anything that needs a mottled shadow */
export function stain(c: CanvasRenderingContext2D, w: number, h: number, seed: number, colour: string, alpha: number) {
  const sw = 96, sh = Math.max(8, Math.round((96 * h) / w));
  const [mc, mx] = mkCanvas(sw, sh);
  const img = mx.createImageData(sw, sh);
  const p = parseInt(colour.slice(1), 16);
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const n = fbm2(x / 18 + seed, y / 18 - seed, 4);
      const i = (y * sw + x) * 4;
      img.data[i] = (p >> 16) & 255;
      img.data[i + 1] = (p >> 8) & 255;
      img.data[i + 2] = p & 255;
      img.data[i + 3] = Math.round(255 * alpha * Math.max(0, n - 0.45) * 2.2);
    }
  mx.putImageData(img, 0, 0);
  c.save();
  c.imageSmoothingEnabled = true;
  c.drawImage(mc, 0, 0, w, h);
  c.restore();
}

export { paperGround };
