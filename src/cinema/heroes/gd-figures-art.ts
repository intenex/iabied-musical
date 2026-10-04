import * as THREE from 'three';

/**
 * THE PAPER FIGURES' ART (No. 15 "Lead Into Gold", builder C; the API is gd-figures.ts).
 *
 * Every paper part (a body, a head, an upper arm, a forearm, a baby, a satchel …) is drawn ONCE with Canvas2D as a
 * copperplate engraving, in figure units (a standard man stands 1.0 tall: feet at y = 0, facing +x in three-quarter
 * view), into four maps that the part's material reads (gd-figures.ts › FIG_GLSL):
 *   - FIELDS (field resolution): R = tone (how much ink the burin puts here, 0 paper .. 1 solid), G = stipple (0 =
 *     hatching, 1 = dots: faces and hands), and a float PHASE map (two hatch families, in figure units: the lines are
 *     the phase field's iso-lines, so they follow each form and stay crisp at any magnification; the shader swells
 *     each line with the tone and crosses a second family in the darks);
 *   - STROKES (high resolution): R = the keylines and hand-cut details (outlines that swell on the shadow side and
 *     taper to nothing, folds, features, buttons), G = the mouth closed, B = the mouth open (the material mixes
 *     the two with uMouth, so a figure can sing);
 *   - WASH (low resolution): the hand-colouring laid in after printing (transparent watercolour, a little past the
 *     lines, pooling darker at its edges); A = gold leaf (the King's crown and seal only).
 * A part's cut line is its outline offset outward by MARGIN (the thin white border a scissor leaves round a
 * printed figure).
 */

export type Pt = [number, number];

/** the paper margin left round the ink when a part is cut out (figure units) */
export const MARGIN = 0.0055;
/** the key light the engraver imagined (upper left, a little in front) */
const LKEY = new THREE.Vector3(-0.55, 0.62, 0.56).normalize();

// ---------------------------------------------------------------- curves

/** centripetal Catmull-Rom through control points, n samples per span */
export function cr(ctrl: Pt[], closed = true, n = 10): Pt[] {
  const P = ctrl;
  const m = P.length;
  const out: Pt[] = [];
  const get = (i: number): Pt => (closed ? P[((i % m) + m) % m] : P[Math.max(0, Math.min(m - 1, i))]);
  const spans = closed ? m : m - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const d = (a: Pt, b: Pt) => Math.max(1e-6, Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5));
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let k = 0; k < n; k++) {
      const t = t1 + ((t2 - t1) * k) / n;
      const L = (a: Pt, b: Pt, ta: number, tb: number): Pt => {
        const u = (t - ta) / (tb - ta);
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      };
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  if (!closed) out.push(P[m - 1]);
  return out;
}

export function bbox(pts: Pt[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

/** signed area (> 0 = counter-clockwise in y-up units) */
function area(p: Pt[]) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

export function ccw(p: Pt[]) {
  return area(p) < 0 ? p.slice().reverse() : p;
}

/** offset a closed CCW polyline outward by d (vertex normals; fine for small d on smooth shapes) */
export function offsetOut(p: Pt[], d: number): Pt[] {
  const q = ccw(p);
  const n = q.length;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = q[(i - 1 + n) % n], b = q[i], c = q[(i + 1) % n];
    let tx = c[0] - a[0], ty = c[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    // outward normal of a CCW loop is (ty, −tx)
    out.push([b[0] + ty * d, b[1] - tx * d]);
  }
  return out;
}

export function path2(pts: Pt[], closed = true) {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  if (closed) p.closePath();
  return p;
}

/** a deterministic hash in 0..1 */
export const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- fields (tone + hatch phases)

export interface Field {
  /** ink tone 0..1 */
  tone: (x: number, y: number) => number;
  /** the two hatch phases (figure units; the lines are their iso-lines) */
  ph: (x: number, y: number) => [number, number];
  /** 0 = hatch, 1 = stipple */
  stip?: number;
}

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sm = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

/** Lambert of the engraver's key on a normal, mapped to ink (dark = more ink) */
function inkOf(nx: number, ny: number, nz: number, base: number, k = 0.75) {
  const d = Math.max(0, nx * LKEY.x + ny * LKEY.y + nz * LKEY.z);
  return clamp(base + (1 - d) * k - 0.2);
}

/** flat ground: one tone, straight lines at `angle` (radians; 0 = horizontal lines) */
export function flat(tone: number, angle = 0.3): Field {
  const s = Math.sin(angle), c = Math.cos(angle);
  return { tone: () => tone, ph: (x, y) => [-s * x + c * y, c * x + s * y] };
}

/**
 * a limb, sleeve, stocking or column: a cylinder from a to b of radius r. Lines ring it (curving with the form, as
 * contour lines would seen from a little above), the cross family runs along it, the shadow side darkens.
 */
export function cyl(a: Pt, b: Pt, r: number, base = 0.15, o: { k?: number; ring?: number } = {}): Field {
  const ax = b[0] - a[0], ay = b[1] - a[1];
  const L = Math.hypot(ax, ay) || 1;
  const ux = ax / L, uy = ay / L;
  const px = -uy, py = ux; // across
  const ring = o.ring ?? 0.35;
  const k = o.k ?? 0.86;
  return {
    tone: (x, y) => {
      const dx = x - a[0], dy = y - a[1];
      const s = clamp((dx * px + dy * py) / r, -1, 1);
      const nz = Math.sqrt(1 - s * s);
      return inkOf(s * px, s * py, nz, base, k);
    },
    ph: (x, y) => {
      const dx = x - a[0], dy = y - a[1];
      const u = dx * ux + dy * uy;
      const s = clamp((dx * px + dy * py) / r, -1, 1);
      return [u - ring * r * (1 - Math.sqrt(1 - s * s)), Math.asin(s) * r * 0.9];
    },
  };
}

/** a ball or an egg (a head's skull, a cheek, a fist): stipple by default */
export function ball(c: Pt, rx: number, ry: number, base = 0.06, stip = 1, k = 0.65): Field {
  return {
    stip,
    tone: (x, y) => {
      const sx = clamp((x - c[0]) / rx, -1, 1), sy = clamp((y - c[1]) / ry, -1, 1);
      const nz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));
      const nl = Math.hypot(sx, sy, nz) || 1;
      return inkOf(sx / nl, sy / nl, nz / nl, base, k);
    },
    ph: (x, y) => {
      const sx = (x - c[0]) / rx, sy = (y - c[1]) / ry;
      return [Math.atan2(sy, sx) * 0.03 + Math.hypot(sx, sy) * rx * 0.6, (x - c[0]) * 0.7 + (y - c[1]) * 0.7];
    },
  };
}

/**
 * drapery: cloth hanging from yTop to yBot between the given silhouette, gathered into `folds` vertical folds that
 * fan out toward the hem. Lines run down each fold (following it), the cross family curves round the body like a
 * hem seen from above; each fold's shadow flank darkens.
 */
export function drape(o: { xL: number; xR: number; yTop: number; yBot: number; folds: number; base?: number; depth?: number; fan?: number; seed?: number; k?: number }): Field {
  const base = o.base ?? 0.18;
  const depth = o.depth ?? 0.45;
  const fan = o.fan ?? 0.35;
  const k = o.k ?? 0.8;
  const seed = o.seed ?? 1;
  const W = o.xR - o.xL;
  const cx = (o.xL + o.xR) / 2;
  // fold coordinate: 0..folds across, fanning toward the hem; small irregularity per fold
  const fc = (x: number, y: number) => {
    const v = clamp((o.yTop - y) / (o.yTop - o.yBot)); // 0 top .. 1 hem
    const spread = 1 + fan * v;
    const xn = (x - cx) / (W * 0.5 * spread); // −1..1
    const f = (xn * 0.5 + 0.5) * o.folds;
    return { f: f + 0.18 * Math.sin(f * 2.1 + seed) * v, v, xn };
  };
  return {
    tone: (x, y) => {
      const { f, v, xn } = fc(x, y);
      // the fold as a corrugation: its slope gives the normal across
      const ph = f * Math.PI * 2;
      const amp = depth * (0.35 + 0.65 * v);
      const slope = Math.cos(ph) * amp;
      // the body's own roundness on top
      const s = clamp(xn, -1, 1);
      const nx = s * 0.8 + slope * 0.6;
      const nz = Math.sqrt(Math.max(0.05, 1 - s * s * 0.64));
      const nl = Math.hypot(nx, 0.1, nz);
      // folds get deeper toward the hem, and the cloth under the waist darkens a little
      return clamp(inkOf(nx / nl, 0.1 / nl, nz / nl, base, k) + 0.06 * v);
    },
    ph: (x, y) => {
      const { f, xn } = fc(x, y);
      const u = (o.yTop - y);
      return [(f / o.folds) * W * 1.1 + 0.002 * Math.sin(u * 40 + seed), y + 0.02 * (1 - Math.sqrt(Math.max(0, 1 - xn * xn)))];
    },
  };
}

// ---------------------------------------------------------------- one part's art

export interface PartBuild {
  name: string;
  /** the part's outline (figure units, CCW) */
  outline: Pt[];
  /** the cut line: outline offset by MARGIN */
  cut: Pt[];
  /** bbox of the cut (figure units): the maps cover exactly this */
  x0: number;
  y0: number;
  w: number;
  h: number;
  fields: THREE.DataTexture;
  phase: THREE.DataTexture;
  strokes: THREE.DataTexture;
  wash: THREE.DataTexture;
}

export interface PartRes {
  /** px per figure unit for the fields, the strokes, the wash */
  field: number;
  stroke: number;
  wash: number;
}

/** default resolutions: bodies; heads get more (they're seen in close-up) */
export const RES_BODY: PartRes = { field: 700, stroke: 2400, wash: 360 };
export const RES_HEAD: PartRes = { field: 1100, stroke: 4200, wash: 520 };

/**
 * The drawing surface of one part. Draw in figure units (y up). Order: outline() first, then region()s (later
 * regions paint over earlier ones), wash()es, stroke()s, then build().
 */
export class PartArt {
  outlinePts: Pt[] = [];
  private regions: { pts: Pt[]; f: Field }[] = [];
  private washes: { pts: Pt[]; col: string; a: number; pool: number; stray: number; gold: boolean }[] = [];
  private ops: ((c: CanvasRenderingContext2D, ch: 'r' | 'g' | 'b') => void)[] = [];
  constructor(readonly name: string, readonly res: PartRes = RES_BODY, readonly seed = 1) {}

  outline(pts: Pt[]) {
    this.outlinePts = ccw(pts);
    return this;
  }
  region(pts: Pt[], f: Field) {
    this.regions.push({ pts, f });
    return this;
  }
  /** a watercolour wash: col (css), strength a (0..1), pooled edge, stray (how far it wanders past the line) */
  wash(pts: Pt[], col: string, a = 0.6, o: { pool?: number; stray?: number; gold?: boolean } = {}) {
    this.washes.push({ pts, col, a, pool: o.pool ?? 0.5, stray: o.stray ?? 0.0035, gold: !!o.gold });
    return this;
  }
  /**
   * an engraved line along pts (open unless closed): width w (figure units) that swells on the side turned from the
   * light (swell 0..1) and tapers at the ends (taper = fraction of the length). ch: 'r' always, 'g' mouth closed,
   * 'b' mouth open.
   */
  stroke(pts: Pt[], w: number, o: { swell?: number; taper?: number; closed?: boolean; ch?: 'r' | 'g' | 'b'; alpha?: number } = {}) {
    const swell = o.swell ?? 0.7;
    const taper = o.taper ?? 0.25;
    const closed = !!o.closed;
    const ch = o.ch ?? 'r';
    const alpha = o.alpha ?? 1;
    this.ops.push((c, cur) => {
      if (cur !== ch) return;
      ribbon(c, pts, w, swell, taper, closed, alpha);
    });
    return this;
  }
  /** a solid ink fill (shoes, pupils, a dark mouth), on channel ch */
  ink(pts: Pt[], o: { ch?: 'r' | 'g' | 'b'; alpha?: number } = {}) {
    const ch = o.ch ?? 'r';
    const a = o.alpha ?? 1;
    this.ops.push((c, cur) => {
      if (cur !== ch) return;
      c.globalAlpha = a;
      c.fillStyle = '#fff';
      c.fill(path2(pts));
      c.globalAlpha = 1;
    });
    return this;
  }
  /** a dot (stipple by hand, a button, an eye's pupil) */
  dot(p: Pt, r: number, ch: 'r' | 'g' | 'b' = 'r') {
    this.ops.push((c, cur) => {
      if (cur !== ch) return;
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(p[0], p[1], r, 0, Math.PI * 2);
      c.fill();
    });
    return this;
  }
  /** the outline as a keyline (swelling on the shadow side) */
  keyline(w = 0.004) {
    return this.stroke(this.outlinePts, w, { closed: true, swell: 0.9, taper: 0 });
  }

  build(): PartBuild {
    const cut = traceCut(this.outlinePts, MARGIN);
    const bb = bbox(cut);
    const pad = 0.002;
    const x0 = bb.x0 - pad, y0 = bb.y0 - pad;
    const w = bb.x1 - bb.x0 + 2 * pad, h = bb.y1 - bb.y0 + 2 * pad;
    // ---- fields
    const fw = Math.max(8, Math.round(w * this.res.field)), fh = Math.max(8, Math.round(h * this.res.field));
    const tone = new Float32Array(fw * fh);
    const stip = new Float32Array(fw * fh);
    const ph = new Float32Array(fw * fh * 2);
    const mk = (W: number, H: number) => {
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const c = cv.getContext('2d', { willReadFrequently: true })!;
      c.setTransform(W / w, 0, 0, -H / h, -x0 * (W / w), (y0 + h) * (H / h));
      c.lineCap = 'round';
      c.lineJoin = 'round';
      return c;
    };
    const mc = mk(fw, fh);
    // the paper outside the outline takes the nearest region's field (so the margin's lines don't stop dead);
    // inside, each region in order
    const order = this.regions;
    for (const r of order) {
      const rb = bbox(r.pts);
      const i0 = Math.max(0, Math.floor(((rb.x0 - x0) / w) * fw) - 1);
      const i1 = Math.min(fw, Math.ceil(((rb.x1 - x0) / w) * fw) + 1);
      const j0 = Math.max(0, Math.floor(((y0 + h - rb.y1) / h) * fh) - 1);
      const j1 = Math.min(fh, Math.ceil(((y0 + h - rb.y0) / h) * fh) + 1);
      if (i1 <= i0 || j1 <= j0) continue;
      mc.setTransform(1, 0, 0, 1, 0, 0);
      mc.clearRect(i0, j0, i1 - i0, j1 - j0);
      mc.setTransform(fw / w, 0, 0, -fh / h, -x0 * (fw / w), (y0 + h) * (fh / h));
      mc.fillStyle = '#fff';
      mc.fill(path2(r.pts));
      const d = mc.getImageData(i0, j0, i1 - i0, j1 - j0).data;
      const rw = i1 - i0;
      for (let j = j0; j < j1; j++) {
        const y = y0 + h - ((j + 0.5) / fh) * h;
        for (let i = i0; i < i1; i++) {
          if (d[((j - j0) * rw + (i - i0)) * 4 + 3] < 128) continue;
          const x = x0 + ((i + 0.5) / fw) * w;
          const q = j * fw + i;
          tone[q] = r.f.tone(x, y);
          stip[q] = r.f.stip ?? 0;
          const [a, b] = r.f.ph(x, y);
          ph[q * 2] = a;
          ph[q * 2 + 1] = b;
        }
      }
    }
    const fieldsData = new Uint8Array(fw * fh * 4);
    for (let q = 0; q < fw * fh; q++) {
      fieldsData[q * 4] = Math.round(clamp(tone[q]) * 255);
      fieldsData[q * 4 + 1] = Math.round(clamp(stip[q]) * 255);
      fieldsData[q * 4 + 2] = 0;
      fieldsData[q * 4 + 3] = 255;
    }
    const fields = dataTex(fieldsData, fw, fh, false);
    const phase = new THREE.DataTexture(ph, fw, fh, THREE.RGFormat, THREE.FloatType);
    phase.minFilter = THREE.LinearFilter;
    phase.magFilter = THREE.LinearFilter;
    phase.generateMipmaps = false;
    phase.needsUpdate = true;
    // ---- strokes (three channels drawn separately, white on black)
    const sw = Math.max(8, Math.round(w * this.res.stroke)), sh = Math.max(8, Math.round(h * this.res.stroke));
    const sData = new Uint8Array(sw * sh * 4);
    (['r', 'g', 'b'] as const).forEach((ch, k) => {
      const c = mk(sw, sh);
      for (const op of this.ops) op(c, ch);
      const d = c.getImageData(0, 0, sw, sh).data;
      for (let q = 0; q < sw * sh; q++) sData[q * 4 + k] = d[q * 4 + 3];
    });
    for (let q = 0; q < sw * sh; q++) sData[q * 4 + 3] = 255;
    const strokes = dataTex(sData, sw, sh, true);
    // ---- wash: rgb multiplies the paper; a = gold leaf
    const ww = Math.max(8, Math.round(w * this.res.wash)), wh = Math.max(8, Math.round(h * this.res.wash));
    const wc = mk(ww, wh);
    wc.setTransform(1, 0, 0, 1, 0, 0);
    wc.fillStyle = '#fff';
    wc.fillRect(0, 0, ww, wh);
    wc.setTransform(ww / w, 0, 0, -wh / h, -x0 * (ww / w), (y0 + h) * (wh / h));
    const gc = mk(ww, wh);
    let n = 0;
    for (const W of this.washes) {
      n++;
      // the colourist's brush wanders a little past the engraved line
      const sx = (h1(this.seed * 13 + n * 7.1) - 0.5) * 2 * W.stray, sy = (h1(this.seed * 5 + n * 3.3) - 0.5) * 2 * W.stray;
      const pts = W.pts.map(([x, y], i) => [x + sx + Math.sin(i * 0.7 + n) * W.stray * 0.5, y + sy + Math.cos(i * 0.5 + n) * W.stray * 0.5] as Pt);
      const p = path2(pts);
      if (W.gold) {
        gc.fillStyle = '#fff';
        gc.fill(path2(W.pts));
        continue;
      }
      wc.save();
      wc.globalCompositeOperation = 'multiply';
      wc.globalAlpha = W.a;
      wc.fillStyle = W.col;
      wc.filter = `blur(${Math.max(0.6, this.res.wash * 0.0012)}px)`;
      wc.fill(p);
      // the pooled edge: pigment collects where the wash dried
      wc.globalAlpha = W.a * W.pool;
      wc.strokeStyle = W.col;
      wc.lineWidth = 0.0035;
      wc.filter = `blur(${Math.max(0.5, this.res.wash * 0.0016)}px)`;
      wc.stroke(p);
      wc.restore();
    }
    const wd = wc.getImageData(0, 0, ww, wh).data;
    const gd = gc.getImageData(0, 0, ww, wh).data;
    const wData = new Uint8Array(ww * wh * 4);
    for (let q = 0; q < ww * wh; q++) {
      wData[q * 4] = wd[q * 4];
      wData[q * 4 + 1] = wd[q * 4 + 1];
      wData[q * 4 + 2] = wd[q * 4 + 2];
      wData[q * 4 + 3] = gd[q * 4 + 3];
    }
    const wash = dataTex(wData, ww, wh, true);
    wash.colorSpace = THREE.SRGBColorSpace;
    return { name: this.name, outline: this.outlinePts, cut, x0, y0, w, h, fields, phase, strokes, wash };
  }
}

/**
 * The scissors: the outline filled and dilated by `margin` (a round-jointed stroke round it) into a mask, its
 * outer boundary traced (Moore neighbourhood), smoothed and simplified. Always a simple polygon, whatever the
 * outline does (self-crossings, unions of shapes), so the card triangulates cleanly.
 */
export function traceCut(outline: Pt[], margin: number, ppu = 1400): Pt[] {
  const bb = bbox(outline);
  const pad = margin * 2 + 4 / ppu;
  const x0 = bb.x0 - pad, y1 = bb.y1 + pad;
  const W = Math.ceil((bb.x1 - bb.x0 + 2 * pad) * ppu), H = Math.ceil((bb.y1 - bb.y0 + 2 * pad) * ppu);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.setTransform(ppu, 0, 0, -ppu, -x0 * ppu, y1 * ppu);
  const p = path2(outline);
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  c.lineJoin = 'round';
  c.lineWidth = margin * 2;
  c.fill(p);
  c.stroke(p);
  const a = c.getImageData(0, 0, W, H).data;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] >= 128;
  let sx = -1, sy = -1;
  outer: for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(x, y)) {
    sx = x;
    sy = y;
    break outer;
  }
  if (sx < 0) return offsetOut(outline, margin);
  // clockwise in image space (y down): E, SE, S, SW, W, NW, N, NE
  const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const px: Pt[] = [[sx, sy]];
  let cx = sx, cy = sy, d = 0;
  for (let step = 0; step < W * H * 4; step++) {
    const s0 = (d + 6) % 8;
    let moved = false;
    for (let k = 0; k < 8; k++) {
      const dd = (s0 + k) % 8;
      const nx = cx + D[dd][0], ny = cy + D[dd][1];
      if (inside(nx, ny)) {
        cx = nx;
        cy = ny;
        d = dd;
        moved = true;
        break;
      }
    }
    if (!moved || (cx === sx && cy === sy)) break;
    px.push([cx, cy]);
  }
  // to figure units, smoothed (the pixel staircase), then simplified
  let pts: Pt[] = px.map(([x, y]) => [x0 + (x + 0.5) / ppu, y1 - (y + 0.5) / ppu]);
  for (let pass = 0; pass < 3; pass++) {
    const n = pts.length;
    pts = pts.map((_, i) => {
      const q0 = pts[(i - 1 + n) % n], q1 = pts[i], q2 = pts[(i + 1) % n];
      return [(q0[0] + 2 * q1[0] + q2[0]) / 4, (q0[1] + 2 * q1[1] + q2[1]) / 4] as Pt;
    });
  }
  const simp = rdpClosed(pts, 0.5 / ppu);
  return ccw(simp);
}

/** Ramer–Douglas–Peucker on a closed loop */
function rdpClosed(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 8) return pts;
  // split at the point farthest from the first
  let far = 0, fd = -1;
  for (let i = 1; i < pts.length; i++) {
    const dd = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
    if (dd > fd) {
      fd = dd;
      far = i;
    }
  }
  const a = rdp(pts.slice(0, far + 1), eps), b = rdp([...pts.slice(far), pts[0]], eps);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}
function rdp(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  const L = Math.hypot(bx - ax, by - ay) || 1e-9;
  let idx = 0, dmax = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const dd = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
    if (dd > dmax) {
      dmax = dd;
      idx = i;
    }
  }
  if (dmax <= eps) return [pts[0], pts[pts.length - 1]];
  const l = rdp(pts.slice(0, idx + 1), eps), r = rdp(pts.slice(idx), eps);
  return [...l.slice(0, -1), ...r];
}

function dataTex(data: Uint8Array, w: number, h: number, mips: boolean) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

/** every hand-cut stroke's weight multiplier (keylines, folds, features) */
export const INK_W = 1.4;

/** a burin line: a filled ribbon whose width swells where its normal faces away from the light and tapers at the ends */
function ribbon(c: CanvasRenderingContext2D, pts: Pt[], w0: number, swell: number, taper: number, closed: boolean, alpha: number) {
  const w = w0 * INK_W;
  const n = pts.length;
  if (n < 2) return;
  // arc length
  const s: number[] = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const S = s[n - 1] || 1;
  const L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const nx = ty, ny = -tx; // right-hand normal
    // swell: the side of the line turned from the key (light from the upper left)
    const away = clamp(0.5 + 0.5 * (nx * 0.66 + ny * -0.75));
    let wi = w * (1 - swell * 0.55 + swell * 0.9 * away);
    if (!closed && taper > 0) {
      const u = s[i] / S;
      wi *= sm(0, taper, u) * sm(0, taper, 1 - u) * 0.85 + 0.15 * Math.min(1, Math.min(u, 1 - u) / (taper * 0.25 + 1e-6));
      wi = Math.max(wi, w * 0.04);
    }
    L.push([pts[i][0] + nx * wi * 0.5, pts[i][1] + ny * wi * 0.5]);
    R.push([pts[i][0] - nx * wi * 0.5, pts[i][1] - ny * wi * 0.5]);
  }
  c.globalAlpha = alpha;
  c.fillStyle = '#fff';
  if (closed) {
    const p = new Path2D();
    p.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < n; i++) p.lineTo(L[i][0], L[i][1]);
    p.closePath();
    p.moveTo(R[n - 1][0], R[n - 1][1]);
    for (let i = n - 2; i >= 0; i--) p.lineTo(R[i][0], R[i][1]);
    p.closePath();
    c.fill(p, 'evenodd');
  } else {
    const p = new Path2D();
    p.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < n; i++) p.lineTo(L[i][0], L[i][1]);
    for (let i = n - 1; i >= 0; i--) p.lineTo(R[i][0], R[i][1]);
    p.closePath();
    c.fill(p);
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------- small drawing helpers used by the costumes

/** points along a straight line (for hatch strokes and seams) */
export function seg2(a: Pt, b: Pt, n = 6): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  return out;
}

/** an open curve through control points */
export function curve(ctrl: Pt[], n = 8): Pt[] {
  return cr(ctrl, false, n);
}

/** a closed blob through control points */
export function blob(ctrl: Pt[], n = 10): Pt[] {
  return cr(ctrl, true, n);
}

/** an ellipse polyline */
export function ellipse(c: Pt, rx: number, ry: number, n = 40, rot = 0): Pt[] {
  const out: Pt[] = [];
  const cs = Math.cos(rot), sn = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push([c[0] + x * cs - y * sn, c[1] + x * sn + y * cs]);
  }
  return out;
}

/** translate / scale a point list */
export function tr(p: Pt[], dx: number, dy: number, sx = 1, sy = sx): Pt[] {
  return p.map(([x, y]) => [x * sx + dx, y * sy + dy] as Pt);
}
