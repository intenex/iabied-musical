// In-page half of tools/mvqa/textaudit.mts (bundled by esbuild into an init script, so it runs before any page code).
//
// HOOKS: every 2D canvas keeps a display list since its last full clear: text draws (string, transform, font, ink box,
// alpha, colour, clip, call site) and shapes (rects, rounded rects, arcs, paths incl. Path2D, flattened to polylines,
// filled or stroked). drawImage / putImageData of a canvas onto another carries the source's list across, so text drawn
// on a layer and blitted is still seen on the canvas it lands on.
//
// PER FRAME (__ta.sample(t)): poses the film without GL (Cinema.prototype.frame runs update once and the HUD), then
// gathers all the words on screen: HUD and glow canvases, troika 3D text (world bounds through the camera), and canvas
// textures on visible meshes (canvas px -> UV -> triangle -> world -> screen). It returns the raw findings of that frame
// and the list of words; the node side merges them over time, measures legibility on real renders and writes the report.
/* eslint-disable @typescript-eslint/no-explicit-any */

type Box = [number, number, number, number];
type M6 = [number, number, number, number, number, number];

interface TextOp {
  s: string;
  seq: number;
  /** local ink box (before M) */
  ink: Box;
  M: M6;
  x: number;
  y: number;
  maxW: number | null;
  font: string;
  ls: string;
  stretch: string;
  kern: string;
  ws: string;
  caps: string;
  tr: string;
  align: string;
  base: string;
  em: number;
  fill: boolean;
  lw: number;
  alpha: number;
  color: number[] | null;
  comp: string;
  clip: Box | null;
  src: string;
  lyric: boolean;
}
interface ShapeOp {
  seq: number;
  box: Box;
  subs: number[][];
  closed: boolean[];
  mode: 'fill' | 'stroke' | 'clear';
  alpha: number;
  color: number[] | null;
  lw: number;
  rect: boolean;
  style: string;
  comp: string;
  src: string;
  lyric: boolean;
  lines: number;
}
interface Rec {
  id: number;
  cv: any;
  texts: TextOp[];
  shapes: ShapeOp[];
  version: number;
  seq: number;
  bg: { alpha: number; color: number[] | null } | null;
  styleCount: Map<string, number>;
  empties: number;
  src0: string;
  cache?: { version: number; items: Item[]; findings: RawFinding[] };
}
/** a run of text as one string (a word's passes merged, letters and words on one baseline joined) */
interface Item {
  s: string;
  ops: TextOp[];
  box: Box;
  /** unit axis along the baseline, the perpendicular, the ink extents along them */
  ux: number;
  uy: number;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  em: number;
  alpha: number;
  color: number[] | null;
  align: string;
  src: string;
  lyric: boolean;
  seq0: number;
  seq1: number;
  mirrored: boolean;
  /** the share of the ink box its clip leaves visible */
  clipFrac: number;
  rec?: Rec;
}
interface RawFinding {
  k: string;
  s: string;
  s2?: string;
  box: Box;
  box2?: Box;
  /** metrics: px over, offset, ink share, etc. */
  m: Record<string, number | string | boolean>;
  src?: string;
  src2?: string;
  ly?: boolean;
  /** items involved (for mapping a canvas finding to the screen) */
  a?: Item;
  b?: Item;
}
export interface ScreenItem {
  s: string;
  surf: 'hud' | 'glow' | '3d' | 'prop';
  cid: number;
  box: Box;
  a: number;
  em: number;
  src: string;
  ly: boolean;
  occ?: number;
  off?: number;
  col?: number[] | null;
  align?: string;
  /** the lens's blur as a share of the type's size (out of focus: over about 0.35) */
  blur?: number;
}

const G = globalThis as any;
const proto2d = CanvasRenderingContext2D.prototype as any;
const protoOff = (typeof OffscreenCanvasRenderingContext2D !== 'undefined' ? OffscreenCanvasRenderingContext2D.prototype : null) as any;
const raw = {
  fillText: proto2d.fillText,
  strokeText: proto2d.strokeText,
  fillRect: proto2d.fillRect,
  clearRect: proto2d.clearRect,
  drawImage: proto2d.drawImage,
};

const recs = new WeakMap<object, Rec>();
let nextId = 1;
const recOf = (cv: any): Rec => {
  let r = recs.get(cv);
  if (!r) recs.set(cv, (r = { id: nextId++, cv, texts: [], shapes: [], version: 0, seq: 0, bg: null, styleCount: new Map(), empties: 0, src0: '' }));
  return r;
};
const resetRec = (r: Rec) => {
  r.texts = [];
  r.shapes = [];
  r.styleCount = new Map();
  r.empties = 0;
  r.bg = null;
  r.version++;
};

// ---------------------------------------------------------------- colours, stacks, metrics
const colorMemo = new Map<string, number[] | null>();
function parseColor(v: unknown): number[] | null {
  if (typeof v !== 'string') return null;
  let c = colorMemo.get(v);
  if (c !== undefined) return c;
  c = null;
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const n = parseInt(hex[1], 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  } else {
    const m = /^rgba?\(([^)]+)\)$/.exec(v);
    if (m) {
      const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
      c = [p[0], p[1], p[2], p[3] ?? 1];
    }
  }
  if (colorMemo.size > 5000) colorMemo.clear();
  colorMemo.set(v, c);
  return c;
}
const alphaOf = (v: unknown) => parseColor(v)?.[3] ?? 1;

const stackMemo = new Map<string, { src: string; lyric: boolean }>();
function caller(): { src: string; lyric: boolean } {
  const lim = (Error as any).stackTraceLimit;
  (Error as any).stackTraceLimit = 12;
  const st = new Error().stack ?? '';
  (Error as any).stackTraceLimit = lim;
  let v = stackMemo.get(st);
  if (v) return v;
  const lyric = st.includes('kit/lyrics.ts') || st.includes('i18n/overlay');
  let src = '';
  for (const line of st.split('\n')) {
    const m = /\/(src\/[^?:)]+)(?:\?[^:)]*)?:(\d+)/.exec(line);
    if (!m) continue;
    if (/kit\/(fit|lyricfit)\.ts/.test(m[1])) continue;
    src = `${m[1].replace(/^src\/cinema\//, '')}:${m[2]}`;
    break;
  }
  v = { src, lyric };
  if (stackMemo.size > 20000) stackMemo.clear();
  stackMemo.set(st, v);
  return v;
}

interface Met {
  w: number;
  l: number;
  r: number;
  a: number;
  d: number;
}
const metMemo = new Map<string, Met>();
function metricsOf(c: any, s: string): Met {
  const key = `${c.font}|${c.letterSpacing ?? ''}|${c.wordSpacing ?? ''}|${c.fontKerning ?? ''}|${c.textAlign}|${c.textBaseline}|${c.fontStretch ?? ''}|${s}`;
  let m = metMemo.get(key);
  if (m) return m;
  const t = c.measureText(s);
  m = { w: t.width, l: t.actualBoundingBoxLeft ?? 0, r: t.actualBoundingBoxRight ?? t.width, a: t.actualBoundingBoxAscent ?? 0, d: t.actualBoundingBoxDescent ?? 0 };
  if (metMemo.size > 40000) metMemo.clear();
  metMemo.set(key, m);
  return m;
}
const emOf = (font: string) => {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return m ? Number(m[1]) : 10;
};
const mat = (c: any): M6 => {
  const t = c.getTransform();
  return [t.a, t.b, t.c, t.d, t.e, t.f];
};
const mul = (A: M6, B: M6): M6 => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const apply = (M: M6, x: number, y: number): [number, number] => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
const boxOfQuad = (M: M6, b: Box): Box => {
  const p = [apply(M, b[0], b[1]), apply(M, b[2], b[1]), apply(M, b[0], b[3]), apply(M, b[2], b[3])];
  return [Math.min(p[0][0], p[1][0], p[2][0], p[3][0]), Math.min(p[0][1], p[1][1], p[2][1], p[3][1]), Math.max(p[0][0], p[1][0], p[2][0], p[3][0]), Math.max(p[0][1], p[1][1], p[2][1], p[3][1])];
};
const interBox = (a: Box, b: Box): Box | null => {
  const r: Box = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  return r[2] > r[0] && r[3] > r[1] ? r : null;
};
const area = (b: Box) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);

// ---------------------------------------------------------------- paths (flattened to polylines in canvas px)
interface PathRec {
  subs: number[][];
  closed: boolean[];
  rect: boolean;
  /** drawn pieces in this path (a loop of moveTo/lineTo is many lines: hatching) */
  lines: number;
  over: boolean;
}
const MAX_PATH = 3000;
const newPath = (): PathRec => ({ subs: [], closed: [], rect: false, lines: 0, over: false });
const ctxPaths = new WeakMap<object, PathRec>();
const path2d = new WeakMap<object, PathRec>();
const ctxPath = (c: any) => {
  let p = ctxPaths.get(c);
  if (!p) ctxPaths.set(c, (p = newPath()));
  return p;
};
const count = (p: PathRec) => p.subs.reduce((a, s) => a + s.length, 0) / 2;
function pathMove(p: PathRec, x: number, y: number) {
  if (p.over) return;
  if (p.subs.length > 200 || count(p) > MAX_PATH) {
    p.over = true;
    return;
  }
  p.subs.push([x, y]);
  p.closed.push(false);
  p.lines++;
}
function pathLine(p: PathRec, x: number, y: number) {
  if (p.over) return;
  if (!p.subs.length) return pathMove(p, x, y);
  const s = p.subs[p.subs.length - 1];
  if (s.length > 4000) {
    p.over = true;
    return;
  }
  s.push(x, y);
}
function pathClose(p: PathRec) {
  if (p.over || !p.closed.length) return;
  p.closed[p.closed.length - 1] = true;
}
const last = (p: PathRec, X: (x: number, y: number) => [number, number]): [number, number] | null => {
  const s = p.subs[p.subs.length - 1];
  void X;
  return s && s.length >= 2 ? [s[s.length - 2], s[s.length - 1]] : null;
};

/** adds the path verbs to a target: `P()` is its PathRec, `X` maps local to the path's coordinates */
function pathVerbs(P: (self: any) => PathRec, X: (self: any) => (x: number, y: number) => [number, number]) {
  return {
    moveTo(self: any, x: number, y: number) {
      const [a, b] = X(self)(x, y);
      pathMove(P(self), a, b);
    },
    lineTo(self: any, x: number, y: number) {
      const [a, b] = X(self)(x, y);
      pathLine(P(self), a, b);
    },
    closePath(self: any) {
      pathClose(P(self));
    },
    rect(self: any, x: number, y: number, w: number, h: number) {
      const p = P(self);
      const f = X(self);
      const c = [f(x, y), f(x + w, y), f(x + w, y + h), f(x, y + h)];
      pathMove(p, c[0][0], c[0][1]);
      for (let i = 1; i < 4; i++) pathLine(p, c[i][0], c[i][1]);
      pathClose(p);
      if (p.subs.length === 1) p.rect = true;
    },
    roundRect(self: any, x: number, y: number, w: number, h: number, r: any) {
      const p = P(self);
      const f = X(self);
      const rr = Math.min(Math.abs(w), Math.abs(h)) / 2;
      const q = Math.min(typeof r === 'number' ? r : Array.isArray(r) && typeof r[0] === 'number' ? r[0] : 0, rr) * 0.3;
      const c = [f(x + q, y), f(x + w - q, y), f(x + w, y + q), f(x + w, y + h - q), f(x + w - q, y + h), f(x + q, y + h), f(x, y + h - q), f(x, y + q)];
      pathMove(p, c[0][0], c[0][1]);
      for (let i = 1; i < c.length; i++) pathLine(p, c[i][0], c[i][1]);
      pathClose(p);
      if (p.subs.length === 1) p.rect = true;
    },
    arc(self: any, x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean) {
      flatArc(P(self), X(self), x, y, r, r, 0, a0, a1, ccw);
    },
    ellipse(self: any, x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw?: boolean) {
      flatArc(P(self), X(self), x, y, rx, ry, rot, a0, a1, ccw);
    },
    arcTo(self: any, x1: number, y1: number, x2: number, y2: number) {
      const p = P(self);
      const f = X(self);
      const a = f(x1, y1);
      const b = f(x2, y2);
      pathLine(p, a[0], a[1]);
      pathLine(p, b[0], b[1]);
    },
    quadraticCurveTo(self: any, cx: number, cy: number, x: number, y: number) {
      const p = P(self);
      const f = X(self);
      const s = last(p, f);
      if (!s) return;
      const c = f(cx, cy);
      const e = f(x, y);
      for (let i = 1; i <= 6; i++) {
        const u = i / 6;
        pathLine(p, (1 - u) * (1 - u) * s[0] + 2 * (1 - u) * u * c[0] + u * u * e[0], (1 - u) * (1 - u) * s[1] + 2 * (1 - u) * u * c[1] + u * u * e[1]);
      }
    },
    bezierCurveTo(self: any, ax: number, ay: number, bx: number, by: number, x: number, y: number) {
      const p = P(self);
      const f = X(self);
      const s = last(p, f);
      if (!s) return;
      const a = f(ax, ay);
      const b = f(bx, by);
      const e = f(x, y);
      for (let i = 1; i <= 8; i++) {
        const u = i / 8;
        const v = 1 - u;
        pathLine(p, v * v * v * s[0] + 3 * v * v * u * a[0] + 3 * v * u * u * b[0] + u * u * u * e[0], v * v * v * s[1] + 3 * v * v * u * a[1] + 3 * v * u * u * b[1] + u * u * u * e[1]);
      }
    },
  };
}
function flatArc(p: PathRec, f: (x: number, y: number) => [number, number], x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw?: boolean) {
  let d = a1 - a0;
  if (ccw) {
    if (d > 0) d = d % (Math.PI * 2) - Math.PI * 2;
  } else if (d < 0) d = d % (Math.PI * 2) + Math.PI * 2;
  if (Math.abs(a1 - a0) >= Math.PI * 2) d = ccw ? -Math.PI * 2 : Math.PI * 2;
  const n = Math.max(4, Math.ceil(Math.abs(d) / (Math.PI / 14)));
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  for (let i = 0; i <= n; i++) {
    const a = a0 + (d * i) / n;
    const ex = rx * Math.cos(a);
    const ey = ry * Math.sin(a);
    const q = f(x + ex * cr - ey * sr, y + ex * sr + ey * cr);
    if (i === 0) {
      if (!p.subs.length) pathMove(p, q[0], q[1]);
      else pathLine(p, q[0], q[1]);
    } else pathLine(p, q[0], q[1]);
  }
  if (Math.abs(d) >= Math.PI * 2 - 1e-3) pathClose(p);
}

function boxOfSubs(subs: number[][]): Box | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const s of subs)
    for (let i = 0; i < s.length; i += 2) {
      if (s[i] < x0) x0 = s[i];
      if (s[i] > x1) x1 = s[i];
      if (s[i + 1] < y0) y0 = s[i + 1];
      if (s[i + 1] > y1) y1 = s[i + 1];
    }
  return x0 === Infinity ? null : [x0, y0, x1, y1];
}
/** keeps a polyline small (for inside tests and line crossings) */
function decimate(s: number[], max = 96): number[] {
  const n = s.length / 2;
  if (n <= max) return s.slice();
  const out: number[] = [];
  const step = n / max;
  for (let i = 0; i < max; i++) {
    const k = Math.floor(i * step) * 2;
    out.push(s[k], s[k + 1]);
  }
  out.push(s[s.length - 2], s[s.length - 1]);
  return out;
}

// ---------------------------------------------------------------- recording
const clipStacks = new WeakMap<object, { cur: Box | null; stack: (Box | null)[] }>();
const clipOf = (c: any) => {
  let k = clipStacks.get(c);
  if (!k) clipStacks.set(c, (k = { cur: null, stack: [] }));
  return k;
};

function isFrameSized(cv: any) {
  const o = G.__ta?.outSize;
  return !!o && cv.width === o[0] && cv.height === o[1];
}

function pushShape(c: any, rec: Rec, subs: number[][], closed: boolean[], mode: 'fill' | 'stroke' | 'clear', rectLike: boolean, lines: number, alphaOverride?: number) {
  rec.version++;
  rec.seq++;
  const seq = rec.seq;
  const box = boxOfSubs(subs);
  if (!box) return;
  const bw = box[2] - box[0];
  const bh = box[3] - box[1];
  const style = mode === 'stroke' ? c.strokeStyle : c.fillStyle;
  const alpha = alphaOverride ?? c.globalAlpha * alphaOf(style);
  const key = `${mode}|${typeof style === 'string' ? style : 'obj'}|${Math.round(c.lineWidth)}`;
  rec.styleCount.set(key, (rec.styleCount.get(key) ?? 0) + 1);
  if (bw < 12 && bh < 12) return;
  if (rec.shapes.length >= 8000) return;
  const cl = clipOf(c).cur;
  if (cl && !interBox(box, cl)) return;
  const cal = isFrameSized(rec.cv) ? caller() : { src: '', lyric: false };
  rec.shapes.push({
    seq,
    box,
    subs: subs.slice(0, 40).map((s) => decimate(s)),
    closed: closed.slice(0, 40),
    mode,
    alpha,
    color: parseColor(style),
    lw: mode === 'stroke' ? c.lineWidth * Math.hypot(c.getTransform().a, c.getTransform().b) : 0,
    rect: rectLike,
    style: key,
    comp: c.globalCompositeOperation,
    src: cal.src,
    lyric: cal.lyric,
    lines,
  });
}

function pathOfArgs(c: any, a: any[]): { p: PathRec | null; xf: M6 | null } {
  if (a[0] && typeof a[0] === 'object') return { p: path2d.get(a[0]) ?? null, xf: mat(c) };
  return { p: ctxPaths.get(c) ?? null, xf: null };
}
const xfSubs = (p: PathRec, xf: M6 | null) => {
  if (!xf) return p.subs;
  return p.subs.map((s) => {
    const o = new Array<number>(s.length);
    for (let i = 0; i < s.length; i += 2) {
      const q = apply(xf, s[i], s[i + 1]);
      o[i] = q[0];
      o[i + 1] = q[1];
    }
    return o;
  });
};

function onText(c: any, s: unknown, x: number, y: number, maxW: number | undefined, isFill: boolean) {
  const rec = recOf(c.canvas);
  rec.version++;
  rec.seq++;
  const str = String(s ?? '');
  if (!str.trim()) {
    rec.empties++;
    return;
  }
  const style = isFill ? c.fillStyle : c.strokeStyle;
  const col = parseColor(style);
  const alpha = c.globalAlpha * (col ? col[3] : 1);
  if (alpha < 0.02) return;
  if (rec.texts.length >= 12000) return;
  const met = metricsOf(c, str);
  const sx = maxW != null && met.w > maxW ? maxW / Math.max(1e-6, met.w) : 1;
  const ink: Box = [x - met.l * sx, y - met.a, x + met.r * sx, y + met.d];
  const cal = caller();
  if (!rec.src0) rec.src0 = cal.src;
  rec.texts.push({
    s: str,
    seq: rec.seq,
    ink,
    M: mat(c),
    x,
    y,
    maxW: maxW ?? null,
    font: c.font,
    ls: c.letterSpacing ?? '0px',
    stretch: c.fontStretch ?? 'normal',
    kern: c.fontKerning ?? 'auto',
    ws: c.wordSpacing ?? '0px',
    caps: c.fontVariantCaps ?? 'normal',
    tr: c.textRendering ?? 'auto',
    align: c.textAlign,
    base: c.textBaseline,
    em: emOf(c.font),
    fill: isFill,
    lw: c.lineWidth,
    alpha,
    color: col,
    comp: c.globalCompositeOperation,
    clip: clipOf(c).cur,
    src: cal.src,
    lyric: cal.lyric,
  });
}

function copyList(dst: any, srec: Rec, T: M6, srcRect: Box | null, destClip: Box | null) {
  const rec = recOf(dst.canvas);
  const ga = dst.globalAlpha;
  const comp = dst.globalCompositeOperation;
  rec.version++;
  if (srec.texts.length > 3000) return;
  // the source's opaque ground first, then its shapes and words in their own drawing order
  if (srec.bg && srec.bg.alpha * ga > 0.3) {
    rec.seq++;
    const r: Box = srcRect ?? [0, 0, srec.cv.width, srec.cv.height];
    const q = [apply(T, r[0], r[1]), apply(T, r[2], r[1]), apply(T, r[2], r[3]), apply(T, r[0], r[3])];
    const sub = q.flat();
    rec.shapes.push({ seq: rec.seq, box: boxOfSubs([sub])!, subs: [sub], closed: [true], mode: 'fill', alpha: srec.bg.alpha * ga, color: srec.bg.color, lw: 0, rect: true, style: 'blit', comp, src: srec.src0, lyric: false, lines: 1 });
  }
  const scale = Math.hypot(T[0], T[1]);
  const shapes = srec.shapes.length <= 1500 ? srec.shapes : [];
  let si = 0;
  const pushShapes = (until: number) => {
    for (; si < shapes.length && shapes[si].seq < until; si++) {
      const s = shapes[si];
      if (srcRect && !interBox(s.box, srcRect)) continue;
      rec.seq++;
      const subs = s.subs.map((u) => {
        const o = new Array<number>(u.length);
        for (let i = 0; i < u.length; i += 2) {
          const q = apply(T, u[i], u[i + 1]);
          o[i] = q[0];
          o[i + 1] = q[1];
        }
        return o;
      });
      const box = boxOfSubs(subs);
      if (!box) continue;
      // (a shape composited inside its layer stays inside it; over the page it's what the layer's blit is)
      rec.shapes.push({ ...s, seq: rec.seq, subs, box, alpha: s.alpha * ga, lw: s.lw * scale, comp: comp === 'source-over' ? s.comp : comp });
    }
  };
  for (const t of srec.texts) {
    pushShapes(t.seq);
    if (srcRect && !interBox(boxOfQuad(t.M, t.ink), srcRect)) continue;
    rec.seq++;
    const M2 = mul(T, t.M);
    const clip0 = t.clip ? boxOfQuad(T, t.clip) : null;
    const clipR = srcRect ? boxOfQuad(T, srcRect) : null;
    let clip = destClip;
    for (const k of [clip0, clipR]) if (k) clip = clip ? (interBox(clip, k) ?? [0, 0, 0, 0]) : k;
    rec.texts.push({ ...t, M: M2, seq: rec.seq, alpha: t.alpha * ga, clip, comp: comp === 'source-over' ? t.comp : comp });
  }
  pushShapes(Infinity);
}

function imageOf(a: any) {
  if (!a || typeof a !== 'object') return null;
  if (typeof HTMLCanvasElement !== 'undefined' && a instanceof HTMLCanvasElement) return a;
  if (typeof OffscreenCanvas !== 'undefined' && a instanceof OffscreenCanvas) return a;
  return null;
}

const imgData = new WeakMap<object, { rec: Rec; x: number; y: number }>();

function install(proto: any) {
  if (!proto) return;
  const orig: Record<string, any> = {};
  const wrap = (name: string, fn: (self: any, a: any[], call: () => any) => any) => {
    const f = proto[name];
    if (!f) return;
    orig[name] = f;
    proto[name] = function (this: any, ...a: any[]) {
      if (G.__ta.bypass) return f.apply(this, a);
      return fn(this, a, () => f.apply(this, a));
    };
  };
  wrap('fillText', (c, a, call) => {
    onText(c, a[0], a[1], a[2], a[3], true);
    return call();
  });
  wrap('strokeText', (c, a, call) => {
    onText(c, a[0], a[1], a[2], a[3], false);
    return call();
  });
  wrap('save', (c, _a, call) => {
    const k = clipOf(c);
    k.stack.push(k.cur);
    return call();
  });
  wrap('restore', (c, _a, call) => {
    const k = clipOf(c);
    if (k.stack.length) k.cur = k.stack.pop() ?? null;
    return call();
  });
  wrap('reset', (c, _a, call) => {
    const k = clipOf(c);
    k.cur = null;
    k.stack = [];
    resetRec(recOf(c.canvas));
    return call();
  });
  wrap('beginPath', (c, _a, call) => {
    ctxPaths.set(c, newPath());
    return call();
  });
  const X = (c: any) => {
    const m = mat(c);
    return (x: number, y: number) => apply(m, x, y);
  };
  const v = pathVerbs(ctxPath, X);
  for (const name of Object.keys(v) as (keyof typeof v)[]) {
    wrap(name, (c, a, call) => {
      (v[name] as any)(c, ...a);
      return call();
    });
  }
  wrap('fill', (c, a, call) => {
    const { p, xf } = pathOfArgs(c, a);
    const rec = recOf(c.canvas);
    if (p && !p.over) pushShape(c, rec, xfSubs(p, xf), p.closed.map(() => true), 'fill', p.rect, p.lines);
    else {
      rec.version++;
      rec.seq++;
    }
    return call();
  });
  wrap('stroke', (c, a, call) => {
    const { p, xf } = pathOfArgs(c, a);
    const rec = recOf(c.canvas);
    if (p && !p.over) pushShape(c, rec, xfSubs(p, xf), p.closed, 'stroke', p.rect, p.lines);
    else {
      rec.version++;
      rec.seq++;
    }
    return call();
  });
  wrap('clip', (c, a, call) => {
    const { p, xf } = pathOfArgs(c, a);
    const k = clipOf(c);
    if (p && !p.over) {
      const b = boxOfSubs(xfSubs(p, xf));
      if (b) k.cur = k.cur ? (interBox(k.cur, b) ?? [0, 0, 0, 0]) : b;
    }
    return call();
  });
  const rectQuad = (c: any, x: number, y: number, w: number, h: number) => {
    const m = mat(c);
    return [...apply(m, x, y), ...apply(m, x + w, y), ...apply(m, x + w, y + h), ...apply(m, x, y + h)];
  };
  wrap('fillRect', (c, a, call) => {
    const [x, y, w, h] = a;
    // (grain and noise fills: thousands of tiny rects)
    if (Math.abs(w) < 4 && Math.abs(h) < 4) {
      return call();
    }
    const rec = recOf(c.canvas);
    const q = rectQuad(c, x, y, w, h);
    const b = boxOfSubs([q])!;
    const cv = c.canvas;
    const col = parseColor(c.fillStyle);
    const alpha = c.globalAlpha * (col ? col[3] : 1);
    const whole = b[0] <= 0.5 && b[1] <= 0.5 && b[2] >= cv.width - 0.5 && b[3] >= cv.height - 0.5;
    if (whole && !clipOf(c).cur && alpha >= 0.999 && col && c.globalCompositeOperation === 'source-over') {
      resetRec(rec);
      rec.bg = { alpha, color: col };
      return call();
    }
    pushShape(c, rec, [q], [true], 'fill', true, 1);
    return call();
  });
  wrap('strokeRect', (c, a, call) => {
    const [x, y, w, h] = a;
    pushShape(c, recOf(c.canvas), [rectQuad(c, x, y, w, h)], [true], 'stroke', true, 1);
    return call();
  });
  wrap('clearRect', (c, a, call) => {
    const [x, y, w, h] = a;
    const rec = recOf(c.canvas);
    const q = rectQuad(c, x, y, w, h);
    const b = boxOfSubs([q])!;
    const cv = c.canvas;
    if (b[0] <= 0.5 && b[1] <= 0.5 && b[2] >= cv.width - 0.5 && b[3] >= cv.height - 0.5 && !clipOf(c).cur) {
      resetRec(rec);
      return call();
    }
    pushShape(c, rec, [q], [true], 'clear', true, 1, 1);
    return call();
  });
  wrap('drawImage', (c, a, call) => {
    const rec = recOf(c.canvas);
    rec.version++;
    rec.seq++;
    const img = imageOf(a[0]);
    const srec = img ? recs.get(img) : null;
    if (srec && (srec.texts.length || srec.shapes.length || srec.bg)) {
      let sx = 0;
      let sy = 0;
      let sw = img!.width;
      let sh = img!.height;
      let dx = a[1];
      let dy = a[2];
      let dw = sw;
      let dh = sh;
      if (a.length === 5) {
        dw = a[3];
        dh = a[4];
      } else if (a.length === 9) {
        sx = a[1];
        sy = a[2];
        sw = a[3];
        sh = a[4];
        dx = a[5];
        dy = a[6];
        dw = a[7];
        dh = a[8];
      }
      const k: M6 = [dw / Math.max(1e-6, sw), 0, 0, dh / Math.max(1e-6, sh), dx - (sx * dw) / Math.max(1e-6, sw), dy - (sy * dh) / Math.max(1e-6, sh)];
      copyList(c, srec, mul(mat(c), k), [sx, sy, sx + sw, sy + sh], clipOf(c).cur);
    }
    return call();
  });
  wrap('getImageData', (c, a, call) => {
    const r = call();
    imgData.set(r, { rec: recOf(c.canvas), x: a[0], y: a[1] });
    return r;
  });
  wrap('putImageData', (c, a, call) => {
    const tag = imgData.get(a[0]);
    const rec = recOf(c.canvas);
    rec.version++;
    if (tag && tag.rec !== rec) copyList(c, tag.rec, [1, 0, 0, 1, a[1] - tag.x, a[2] - tag.y], null, null);
    return call();
  });
}

function installPath2D() {
  if (typeof Path2D === 'undefined') return;
  const P = Path2D.prototype as any;
  const self = (o: any) => {
    let p = path2d.get(o);
    if (!p) path2d.set(o, (p = newPath()));
    return p;
  };
  const v = pathVerbs(self, () => (x: number, y: number) => [x, y]);
  for (const name of Object.keys(v) as (keyof typeof v)[]) {
    const f = P[name];
    if (!f) continue;
    P[name] = function (this: any, ...a: any[]) {
      (v[name] as any)(this, ...a);
      return f.apply(this, a);
    };
  }
  const add = P.addPath;
  if (add)
    P.addPath = function (this: any, o: any, m?: DOMMatrix2DInit) {
      const q = path2d.get(o);
      if (q) {
        const xf: M6 | null = m ? [m.a ?? 1, m.b ?? 0, m.c ?? 0, m.d ?? 1, m.e ?? 0, m.f ?? 0] : null;
        const me = self(this);
        for (const s of xfSubs(q, xf)) me.subs.push(s);
        me.closed.push(...q.closed);
      }
      return add.call(this, o, m as any);
    };
  const Native = Path2D;
  const Wrapped = function (this: any, a?: any) {
    const inst = a === undefined ? new Native() : new Native(a);
    if (a && typeof a === 'object' && path2d.get(a)) {
      const q = path2d.get(a)!;
      path2d.set(inst, { subs: q.subs.map((s) => s.slice()), closed: q.closed.slice(), rect: q.rect, lines: q.lines, over: q.over });
    }
    return inst;
  } as unknown as typeof Path2D;
  Wrapped.prototype = Native.prototype;
  G.Path2D = Wrapped;
}

function installSizes() {
  for (const K of [typeof HTMLCanvasElement !== 'undefined' ? HTMLCanvasElement : null, typeof OffscreenCanvas !== 'undefined' ? OffscreenCanvas : null]) {
    if (!K) continue;
    for (const name of ['width', 'height']) {
      const d = Object.getOwnPropertyDescriptor(K.prototype, name);
      if (!d?.set) continue;
      Object.defineProperty(K.prototype, name, {
        ...d,
        set(this: any, v: number) {
          const r = recs.get(this);
          if (r) resetRec(r);
          d.set!.call(this, v);
        },
      });
    }
  }
}

// ---------------------------------------------------------------- runs
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

function opAxes(t: TextOp) {
  const sx = Math.hypot(t.M[0], t.M[1]) || 1;
  const sy = Math.hypot(t.M[2], t.M[3]) || 1;
  const ux = t.M[0] / sx;
  const uy = t.M[1] / sx;
  const det = t.M[0] * t.M[3] - t.M[1] * t.M[2];
  return { ux, uy, sx, sy, mirrored: det < 0 };
}

function opItem(t: TextOp): Item {
  const { ux, uy, sy, mirrored } = opAxes(t);
  const box = boxOfQuad(t.M, t.ink);
  const q = [apply(t.M, t.ink[0], t.ink[1]), apply(t.M, t.ink[2], t.ink[1]), apply(t.M, t.ink[0], t.ink[3]), apply(t.M, t.ink[2], t.ink[3])];
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const p of q) {
    const u = p[0] * ux + p[1] * uy;
    const v = -p[0] * uy + p[1] * ux;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  const b = t.clip ? interBox(box, t.clip) : box;
  return {
    s: t.s,
    ops: [t],
    box,
    ux,
    uy,
    u0,
    u1,
    v0,
    v1,
    em: t.em * sy,
    alpha: t.alpha,
    color: t.color,
    align: t.align,
    src: t.src,
    lyric: t.lyric,
    seq0: t.seq,
    seq1: t.seq,
    mirrored,
    clipFrac: t.clip ? (b ? area(b) / Math.max(1, area(box)) : 0) : 1,
  };
}

/** the words of a canvas: passes of one word merged, letters and words on one baseline joined into runs */
function itemsOf(rec: Rec): Item[] {
  const cw = rec.cv.width;
  const ch = rec.cv.height;
  const frame: Box = [0, 0, cw, ch];
  const byStr = new Map<string, Item[]>();
  const list: Item[] = [];
  for (const t of rec.texts) {
    if (t.comp === 'destination-out' || t.comp === 'destination-in') continue;
    const it = opItem(t);
    if (it.clipFrac <= 0.02) continue;
    if (!interBox(it.box, frame)) continue;
    // a word's passes: its glow, stroke, shadow, the sung word's pop at a slightly larger size
    const same = byStr.get(t.s) ?? [];
    const cu = (it.u0 + it.u1) / 2;
    const cv2 = (it.v0 + it.v1) / 2;
    const had = same.find((o) => Math.abs(o.ux - it.ux) < 0.02 && Math.abs(o.uy - it.uy) < 0.02 && Math.hypot((o.u0 + o.u1) / 2 - cu, (o.v0 + o.v1) / 2 - cv2) < Math.max(4, it.em * 0.55));
    if (had) {
      had.ops.push(t);
      had.alpha = Math.max(had.alpha, it.alpha);
      had.seq1 = t.seq;
      continue;
    }
    same.push(it);
    byStr.set(t.s, same);
    list.push(it);
  }
  // runs
  const runs: Item[] = [];
  for (const it of list) {
    const r = runs[runs.length - 1];
    if (r && (r.src === it.src || (r.lyric && it.lyric)) && r.mirrored === it.mirrored && Math.abs(r.em - it.em) <= r.em * 0.14) {
      // a letter set on its own wobbles: a little rotation and a little off the baseline are still the same word
      const letter = [...it.s].length <= 2;
      const axisTol = letter ? 0.14 : 0.01;
      if (Math.abs(r.ux - it.ux) < axisTol && Math.abs(r.uy - it.uy) < axisTol) {
        const baseA = r.ops[r.ops.length - 1];
        const pa = apply(baseA.M, baseA.x, baseA.y);
        const pb = apply(it.ops[0].M, it.ops[0].x, it.ops[0].y);
        const dv = -(pb[0] - pa[0]) * r.uy + (pb[1] - pa[1]) * r.ux;
        // measured along the run's axis
        const q = [it.box[0], it.box[2]].flatMap((x) => [it.box[1], it.box[3]].map((y) => x * r.ux + y * r.uy));
        const iu0 = Math.min(...q);
        const iu1 = Math.max(...q);
        const gap = iu0 - r.u1;
        const dvTol = it.em * (it.lyric ? 0.35 : letter ? 0.28 : 0.15);
        const gapMax = it.em * (it.lyric ? 0.9 : letter ? 1.15 : 0.7);
        if (Math.abs(dv) < dvTol && gap > -it.em * 0.3 && gap < gapMax) {
          const spaced = letter ? gap > it.em * 0.62 : gap > it.em * 0.08;
          r.s += (spaced ? ' ' : '') + it.s;
          r.ops.push(...it.ops);
          r.box = [Math.min(r.box[0], it.box[0]), Math.min(r.box[1], it.box[1]), Math.max(r.box[2], it.box[2]), Math.max(r.box[3], it.box[3])];
          const qv = [it.box[0], it.box[2]].flatMap((x) => [it.box[1], it.box[3]].map((y) => -x * r.uy + y * r.ux));
          r.u0 = Math.min(r.u0, iu0);
          r.u1 = Math.max(r.u1, iu1);
          r.v0 = Math.min(r.v0, Math.min(...qv));
          r.v1 = Math.max(r.v1, Math.max(...qv));
          r.alpha = Math.max(r.alpha, it.alpha);
          r.seq1 = it.seq1;
          r.clipFrac = Math.min(r.clipFrac, it.clipFrac);
          continue;
        }
      }
    }
    runs.push(it);
  }
  for (const r of runs) r.rec = rec;
  return runs;
}

// ---------------------------------------------------------------- ink masks
let maskCv: HTMLCanvasElement | null = null;
let maskC: CanvasRenderingContext2D | null = null;
function maskOf(ops: TextOp[], R: Box, scale = 1): Uint8ClampedArray {
  const w = Math.max(1, Math.ceil((R[2] - R[0]) * scale));
  const h = Math.max(1, Math.ceil((R[3] - R[1]) * scale));
  G.__ta.bypass = true;
  if (!maskCv) {
    maskCv = document.createElement('canvas');
    maskC = maskCv.getContext('2d', { willReadFrequently: true })!;
  }
  if (maskCv.width < w || maskCv.height < h) {
    maskCv.width = Math.max(maskCv.width, w);
    maskCv.height = Math.max(maskCv.height, h);
  }
  const c = maskC!;
  // (reset: font state left by an earlier word, like a stretch or kerning, must not change this word's layout)
  (c as any).reset();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w + 1, h + 1);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.strokeStyle = '#000';
  for (const t of ops) {
    if (!t.fill && ops.some((o) => o.fill && o.s === t.s)) continue;
    c.setTransform(scale, 0, 0, scale, -R[0] * scale, -R[1] * scale);
    c.transform(t.M[0], t.M[1], t.M[2], t.M[3], t.M[4], t.M[5]);
    c.font = t.font;
    (c as any).letterSpacing = t.ls;
    (c as any).fontStretch = t.stretch;
    (c as any).fontKerning = t.kern;
    (c as any).wordSpacing = t.ws;
    (c as any).fontVariantCaps = t.caps;
    (c as any).textRendering = t.tr;
    c.textAlign = t.align as CanvasTextAlign;
    c.textBaseline = t.base as CanvasTextBaseline;
    c.lineWidth = t.lw;
    const a: any[] = [t.s, t.x, t.y];
    if (t.maxW != null) a.push(t.maxW);
    if (t.fill) c.fillText(a[0], a[1], a[2], a[3]);
    else c.strokeText(a[0], a[1], a[2], a[3]);
  }
  const d = c.getImageData(0, 0, w, h).data;
  G.__ta.bypass = false;
  const out = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) out[i] = d[i * 4 + 3];
  return out;
}
/** the share of the lesser ink two runs share, in their boxes' overlap */
function inkOverlap(a: Item, b: Item, R: Box): { frac: number; px: number } {
  const span = Math.max(R[2] - R[0], R[3] - R[1]);
  const scale = span > 700 ? 700 / span : 1;
  const ma = maskOf(a.ops, R, scale);
  const mb = maskOf(b.ops, R, scale);
  let both = 0;
  for (let i = 0; i < ma.length; i++) if (ma[i] > 110 && mb[i] > 110) both++;
  const inkArea = (it: Item) => Math.max(1, area(it.box) * 0.32) * scale * scale;
  return { frac: both / Math.min(inkArea(a), inkArea(b)), px: both / (scale * scale) };
}

// ---------------------------------------------------------------- canvas checks
function insidePoly(sh: ShapeOp, x: number, y: number) {
  let inside = false;
  for (const s of sh.subs) {
    const n = s.length / 2;
    if (n < 3) continue;
    let c = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = s[i * 2];
      const yi = s[i * 2 + 1];
      const xj = s[j * 2];
      const yj = s[j * 2 + 1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    if (c) inside = !inside;
  }
  return inside;
}
function distToEdges(sh: ShapeOp, x: number, y: number) {
  let best = Infinity;
  for (const s of sh.subs) {
    const n = s.length / 2;
    for (let i = 0; i < n - 1; i++) {
      const ax = s[i * 2];
      const ay = s[i * 2 + 1];
      const bx = s[i * 2 + 2];
      const by = s[i * 2 + 3];
      const dx = bx - ax;
      const dy = by - ay;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(x - ax - u * dx, y - ay - u * dy));
    }
    if (n > 2) {
      const ax = s[(n - 1) * 2];
      const ay = s[(n - 1) * 2 + 1];
      const dx = s[0] - ax;
      const dy = s[1] - ay;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(x - ax - u * dx, y - ay - u * dy));
    }
  }
  return best;
}
const itemCentre = (it: Item) => {
  const u = (it.u0 + it.u1) / 2;
  const v = (it.v0 + it.v1) / 2;
  return [u * it.ux - v * it.uy, u * it.uy + v * it.ux];
};
const itemPoint = (it: Item, u: number, v: number): [number, number] => [u * it.ux - v * it.uy, u * it.uy + v * it.ux];
/** a shape's extents along a run's axes */
function shapeExtent(sh: ShapeOp, it: Item) {
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const s of sh.subs)
    for (let i = 0; i < s.length; i += 2) {
      const u = s[i] * it.ux + s[i + 1] * it.uy;
      const v = -s[i] * it.uy + s[i + 1] * it.ux;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
  return { u0, u1, v0, v1 };
}
const isUpper = (s: string) => s === s.toUpperCase();

function canvasFindings(rec: Rec, items: Item[]): RawFinding[] {
  const out: RawFinding[] = [];
  const cw = rec.cv.width;
  const ch = rec.cv.height;
  const frameSized = isFrameSized(rec.cv);
  const coverOf = (it: Item) => {
    // the share of its ink box under opaque shapes drawn after it (a card laid over it, a stamp's plate)
    let best = 0;
    for (const sh of rec.shapes) {
      if (sh.seq <= it.seq1 || sh.comp !== 'source-over') continue;
      // (a gradient or pattern's alpha isn't known: a vignette over a whole page hides nothing)
      if (!(sh.mode === 'clear' || (sh.mode === 'fill' && sh.alpha >= 0.85 && sh.color))) continue;
      if (!interBox(sh.box, it.box)) continue;
      let inside = 0;
      const N = 8;
      for (let i = 0; i <= N; i++) {
        for (let j = 0; j <= 2; j++) {
          const [px, py] = itemPoint(it, it.u0 + ((it.u1 - it.u0) * i) / N, it.v0 + ((it.v1 - it.v0) * j) / 2);
          if (px >= sh.box[0] && px <= sh.box[2] && py >= sh.box[1] && py <= sh.box[3] && insidePoly(sh, px, py)) inside++;
        }
      }
      best = Math.max(best, inside / ((N + 1) * 3));
    }
    return best;
  };
  const covered = new Map<Item, number>();
  for (const it of items) {
    const k = coverOf(it);
    if (k > 0) covered.set(it, k);
    if (k > 0.2 && k < 0.92 && it.em >= 8 && it.alpha >= 0.3) out.push({ k: 'covered', s: it.s, box: it.box, m: { hid: +k.toFixed(2), em: Math.round(it.em), a: +it.alpha.toFixed(2) }, src: it.src, ly: it.lyric, a: it });
  }
  const live = items.filter((it) => it.alpha >= 0.08 && !it.mirrored && (covered.get(it) ?? 0) < 0.92);
  for (const it of items) if ((covered.get(it) ?? 0) >= 0.92) it.alpha = 0;
  const canvasMin = Math.min(cw, ch);
  const tiny = (it: Item) => it.em < 5;

  // ---- text over text
  const byX = live.slice().sort((a, b) => a.box[0] - b.box[0]);
  const perItem = new Map<Item, number>();
  const pairs: RawFinding[] = [];
  for (let i = 0; i < byX.length; i++) {
    const a = byX[i];
    for (let j = i + 1; j < byX.length; j++) {
      const b = byX[j];
      if (b.box[0] >= a.box[2]) break;
      if (tiny(a) || tiny(b)) continue;
      const R = interBox(a.box, b.box);
      if (!R) continue;
      const na = norm(a.s);
      const nb = norm(b.s);
      if (!na || !nb) continue;
      const small = Math.min(area(a.box), area(b.box));
      const ov = area(R) / Math.max(1, small);
      if (ov < 0.04) continue;
      // pieces of one row (a sung word's pop nudging its neighbour's box)
      if ((a.src === b.src || (a.lyric && b.lyric)) && Math.abs(a.ux - b.ux) < 0.05 && Math.abs((a.v0 + a.v1) / 2 - (b.v0 + b.v1) / 2) < Math.max(a.em, b.em) * 0.45) continue;
      // the same words at the same place (a pass, a glow, a highlight over its own line)
      if (na === nb && ov > 0.5) continue;
      if ((na.includes(nb) || nb.includes(na)) && ov > 0.7) continue;
      // something opaque laid between the two (a plate), or over both
      const cx = (R[0] + R[2]) / 2;
      const cy = (R[1] + R[3]) / 2;
      const s0 = Math.min(a.seq1, b.seq1);
      const covered = rec.shapes.some((sh) => sh.seq > s0 && (sh.mode === 'clear' || (sh.mode === 'fill' && sh.alpha >= 0.85 && sh.color && sh.comp === 'source-over')) && sh.box[0] <= cx && sh.box[2] >= cx && sh.box[1] <= cy && sh.box[3] >= cy && insidePoly(sh, cx, cy));
      if (covered) continue;
      const ink = inkOverlap(a, b, R);
      // boxes touch but no ink does (a descender's box over the next row's)
      if (ink.px < Math.max(6, 0.004 * Math.min(area(a.box), area(b.box)))) continue;
      const f: RawFinding = {
        k: 'overlap',
        s: a.s,
        s2: b.s,
        box: a.box,
        box2: b.box,
        m: { ov: +ov.toFixed(3), ink: +Math.min(1, ink.frac).toFixed(3), inkPx: Math.round(ink.px), a1: +a.alpha.toFixed(2), a2: +b.alpha.toFixed(2), em: Math.round(Math.min(a.em, b.em)) },
        src: a.src,
        src2: b.src,
        ly: a.lyric || b.lyric,
        a,
        b,
      };
      pairs.push(f);
      perItem.set(a, (perItem.get(a) ?? 0) + 1);
      perItem.set(b, (perItem.get(b) ?? 0) + 1);
    }
  }
  // a pile: many strings over each other from one call site (a deliberate heap of letters?): one finding
  const pile = new Map<string, RawFinding[]>();
  for (const f of pairs) {
    if ((perItem.get(f.a!) ?? 0) >= 4 || (perItem.get(f.b!) ?? 0) >= 4) pile.set(f.src ?? '', [...(pile.get(f.src ?? '') ?? []), f]);
    else out.push(f);
  }
  for (const [src, fs] of pile) {
    const strs = [...new Set(fs.flatMap((f) => [f.s, f.s2!]))];
    const box: Box = [Math.min(...fs.map((f) => f.box[0])), Math.min(...fs.map((f) => f.box[1])), Math.max(...fs.map((f) => f.box[2])), Math.max(...fs.map((f) => f.box[3]))];
    out.push({ k: 'pile', s: strs.slice(0, 5).join(' | '), box, m: { strings: strs.length, pairs: fs.length, ink: Math.max(...fs.map((f) => Number(f.m.ink))) }, src, ly: false, a: fs[0].a, b: fs[0].b });
  }

  // ---- borders, lines, centring
  const shapes = rec.shapes.filter((s) => (s.mode === 'stroke' && s.alpha >= 0.2) || (s.mode === 'fill' && s.alpha >= 0.25));
  const fullBleed = (s: ShapeOp) => {
    const edges = +(s.box[0] <= 2) + +(s.box[1] <= 2) + +(s.box[2] >= cw - 2) + +(s.box[3] >= ch - 2);
    return edges >= 3 || (s.box[2] - s.box[0] >= cw * 0.92 && s.box[3] - s.box[1] >= ch * 0.92);
  };
  const hatched = (s: ShapeOp) => (rec.styleCount.get(s.style) ?? 0) > 40;
  for (const it of live) {
    if (tiny(it)) continue;
    const [cx, cy] = itemCentre(it);
    const itW = it.u1 - it.u0;
    const itH = it.v1 - it.v0;
    const tol = Math.max(1.5, it.em * 0.04);
    const rowsIn: ShapeOp[] = [];
    for (const sh of shapes) {
      const b = sh.box;
      const bw = b[2] - b[0];
      const bh = b[3] - b[1];
      if (bw < 20 || bh < 10) continue;
      // lyric rows only answer to their own ground; other text doesn't answer to a lyric's ground
      if (frameSized && it.lyric !== sh.lyric) continue;
      const isClosed = sh.mode === 'fill' || sh.closed.some(Boolean);
      const containsC = isClosed && cx >= b[0] && cx <= b[2] && cy >= b[1] && cy <= b[3] && insidePoly(sh, cx, cy);
      if (containsC) {
        if (fullBleed(sh) && sh.mode === 'fill') continue;
        // a fill drawn over the text is a cover, not its ground; a box smaller than the text both ways sits inside it
        if (sh.mode === 'fill' && sh.seq > it.seq1) continue;
        const ex = shapeExtent(sh, it);
        const sw = ex.u1 - ex.u0;
        const shh = ex.v1 - ex.v0;
        // it could hold the words: a ground much smaller than them is a shape they cross, not their ground
        if (sw < itW * 0.72 || shh < itH * 0.72) continue;
        // a rectangle at another angle than the words is a ray, a wedge, a sheet of the design: they cross it on purpose
        if (sh.rect && sh.subs[0]?.length >= 4) {
          const q0 = sh.subs[0];
          const ang = Math.atan2(q0[3] - q0[1], q0[2] - q0[0]) - Math.atan2(it.uy, it.ux);
          const m90 = Math.abs(((ang % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2));
          if (Math.min(m90, Math.PI / 2 - m90) > 0.05) continue;
        }
        rowsIn.push(sh);
        // overflow: samples round the ink outside the shape
        let over = 0;
        let outside = 0;
        const N = 12;
        for (let i = 0; i <= N; i++) {
          const u = it.u0 + (itW * i) / N;
          for (const v of [it.v0, it.v1]) {
            const [px, py] = itemPoint(it, u, v);
            if (!insidePoly(sh, px, py)) {
              outside++;
              over = Math.max(over, distToEdges(sh, px, py));
            }
          }
        }
        // words mostly outside a shape aren't in it: they cross a decoration
        if (outside / (2 * (N + 1)) > 0.45) continue;
        for (const v of [it.v0 + itH * 0.5]) {
          for (const u of [it.u0, it.u1]) {
            const [px, py] = itemPoint(it, u, v);
            if (!insidePoly(sh, px, py)) {
              outside++;
              over = Math.max(over, distToEdges(sh, px, py));
            }
          }
        }
        if (over > tol) {
          const fi = sh.seq;
          const plate = rec.shapes.some((g) => g.seq > fi && g.mode === 'fill' && g.alpha >= 0.85 && g.color && g.seq < it.seq0 && g.box[0] <= it.box[0] + tol && g.box[1] <= it.box[1] + tol && g.box[2] >= it.box[2] - tol && g.box[3] >= it.box[3] - tol && !(g.box[0] <= b[0] && g.box[1] <= b[1] && g.box[2] >= b[2] && g.box[3] >= b[3]));
          if (!plate) {
            out.push({
              k: 'overflow',
              s: it.s,
              s2: `${sh.mode} ${sh.rect ? 'rect' : 'path'} ${Math.round(bw)}x${Math.round(bh)}`,
              box: it.box,
              box2: b,
              m: { overPx: +over.toFixed(1), overEm: +(over / it.em).toFixed(3), a: +it.alpha.toFixed(2), em: Math.round(it.em), area: Math.round(bw * bh) },
              src: it.src,
              ly: it.lyric,
              a: it,
            });
            break;
          }
        }
      } else if (sh.mode === 'stroke' && sh.lw >= 1.5 && !hatched(sh) && !(sh.seq > it.seq1 && sh.lines > 8)) {
        // a stroked line through the words (the map's border through a nation's name)
        const cross = lineThrough(sh, it);
        // (a plate or card laid between the line and the words: the line runs under the plate)
        const plated = cross && rec.shapes.some((g) => g.mode === 'fill' && g.alpha >= 0.85 && g.color && g.seq > sh.seq && g.seq < it.seq0 && g.box[0] <= it.box[0] && g.box[1] <= it.box[1] && g.box[2] >= it.box[2] && g.box[3] >= it.box[3]);
        if (cross && !plated) {
          // drawn after the words it's a strike-through on purpose (the red X): listed low
          out.push({ k: 'line', s: it.s, s2: `${sh.closed.some(Boolean) ? 'outline' : 'line'} ${sh.style.split('|')[1]}`, box: it.box, box2: b, m: { lw: +sh.lw.toFixed(1), a: +it.alpha.toFixed(2), em: Math.round(it.em), cross: +cross.toFixed(2), over: sh.seq > it.seq1 }, src: it.src, ly: it.lyric, a: it });
        }
      }
    }
    // centring in the smallest ground that holds it
    if (rowsIn.length) {
      const sh = rowsIn.reduce((a, b) => (area(b.box) < area(a.box) ? b : a));
      if (!fullBleed(sh)) {
        const ex = shapeExtent(sh, it);
        const sw = ex.u1 - ex.u0;
        const shh = ex.v1 - ex.v0;
        const du = (it.u0 + it.u1) / 2 - (ex.u0 + ex.u1) / 2;
        // rows in the same ground: the block is what centres vertically
        const others = live.filter((o) => o !== it && !tiny(o) && Math.abs(o.ux - it.ux) < 0.02 && (() => {
          const [ox, oy] = itemCentre(o);
          return ox >= sh.box[0] && ox <= sh.box[2] && oy >= sh.box[1] && oy <= sh.box[3] && insidePoly(sh, ox, oy);
        })());
        // a piece of a row (NOT and BUILT side by side in one plate) isn't centred on its own
        const sameRow = others.some((o) => Math.abs((o.v0 + o.v1) / 2 - (it.v0 + it.v1) / 2) < it.em * 0.45);
        // set centred, or nearly: a left-set label hugs its left edge, a word meant for the middle has margins of a similar size
        const mL = (it.u0 - ex.u0) / sw;
        const mR = (ex.u1 - it.u1) / sw;
        // (with other rows in the same ground, only a row set centred explicitly: the block's own alignment is the rows check's)
        const centreSet = it.align === 'center' || (!others.length && itH > shh * 0.12 && mL > 0.03 && mR > 0.03 && Math.min(mL, mR) / Math.max(mL, mR) > 0.35 && Math.abs(du) / sw < (sh.rect ? 0.12 : 0.25));
        const tolU = Math.max(2.5, sw * 0.015);
        // (a small word centred in a big panel is set in a column the panel doesn't draw)
        if (centreSet && !sameRow && itW > sw * 0.3 && Math.abs(du) > tolU && Math.abs(du) < sw * 0.25) {
          out.push({ k: 'offcentre', s: it.s, s2: `in ${sh.rect ? 'plate' : 'shape'} ${Math.round(sw)}x${Math.round(shh)}`, box: it.box, box2: sh.box, m: { axis: 'x', off: +du.toFixed(1), offPct: +((100 * Math.abs(du)) / sw).toFixed(1), em: Math.round(it.em), align: it.align, a: +it.alpha.toFixed(2) }, src: it.src, ly: it.lyric, a: it });
        }
        // (a lyric's height on its ground is tools/mvqa/textfit.mts's measure, on the optical band)
        if (!others.length && !it.lyric && itH > shh * 0.25 && isUpper(it.s)) {
          const dv = (it.v0 + it.v1) / 2 - (ex.v0 + ex.v1) / 2;
          const tolV = Math.max(2.5, shh * 0.04);
          if (Math.abs(dv) > tolV && Math.abs(dv) < shh * 0.25) {
            out.push({ k: 'offcentre', s: it.s, s2: `in ${sh.rect ? 'plate' : 'shape'} ${Math.round(sw)}x${Math.round(shh)}`, box: it.box, box2: sh.box, m: { axis: 'y', off: +dv.toFixed(1), offPct: +((100 * Math.abs(dv)) / shh).toFixed(1), em: Math.round(it.em), align: it.align, a: +it.alpha.toFixed(2) }, src: it.src, ly: it.lyric, a: it });
          }
        }
      }
    } else if (it.align === 'center') {
      // centred with no ground: its anchor on the canvas's axis?
      const frameWide = cw * 0.015;
      const du = cx - cw / 2;
      if ((frameSized || itW > cw * 0.4) && Math.abs(du) > Math.max(3, frameWide) && Math.abs(du) < cw * 0.05 && Math.abs(it.uy) < 0.03 && !it.lyric) {
        out.push({ k: 'offcentre', s: it.s, s2: 'on the frame axis', box: it.box, m: { axis: 'x', off: +du.toFixed(1), offPct: +((100 * Math.abs(du)) / cw).toFixed(1), em: Math.round(it.em), align: it.align, a: +it.alpha.toFixed(2) }, src: it.src, ly: it.lyric, a: it });
      }
    }
  }
  // ---- rows of a title centred on each other
  for (const f of rowFindings(live.filter((i) => Math.abs(i.uy) < 0.04 && !tiny(i)))) out.push(f);
  void canvasMin;
  return out;
}

/** a stroked polyline through the middle of a run's ink: the share of its box's height it crosses at most (0 = no crossing) */
function lineThrough(sh: ShapeOp, it: Item): number {
  const m = 0.08 * (it.u1 - it.u0);
  const a0 = it.u0 + m;
  const a1 = it.u1 - m;
  const h = it.v1 - it.v0;
  const b0 = it.v0 + h * 0.22;
  const b1 = it.v1 - h * 0.22;
  let total = 0;
  let longest = 0;
  for (const s of sh.subs) {
    const n = s.length / 2;
    const closed = sh.closed[sh.subs.indexOf(s)];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const k = (i + 1) % n;
      const au = s[i * 2] * it.ux + s[i * 2 + 1] * it.uy;
      const av = -s[i * 2] * it.uy + s[i * 2 + 1] * it.ux;
      const bu = s[k * 2] * it.ux + s[k * 2 + 1] * it.uy;
      const bv = -s[k * 2] * it.uy + s[k * 2 + 1] * it.ux;
      total += Math.hypot(bu - au, bv - av);
      // clip the segment to the inner box (Liang-Barsky)
      let t0 = 0;
      let t1 = 1;
      const dx = bu - au;
      const dy = bv - av;
      const clips: [number, number][] = [[-dx, au - a0], [dx, a1 - au], [-dy, av - b0], [dy, b1 - av]];
      let ok = true;
      for (const [p, q] of clips) {
        if (p === 0) {
          if (q < 0) ok = false;
        } else {
          const r = q / p;
          if (p < 0) t0 = Math.max(t0, r);
          else t1 = Math.min(t1, r);
        }
      }
      if (!ok || t1 <= t0) continue;
      longest = Math.max(longest, Math.hypot(dx, dy) * (t1 - t0));
    }
  }
  if (!longest || total < h * 1.5) return 0;
  // a rule parallel to the baseline is the page's ruling or a strike-through; a crossing runs across the row
  const across = crossShare(sh, it, a0, a1, b0, b1);
  return across;
}
function crossShare(sh: ShapeOp, it: Item, a0: number, a1: number, b0: number, b1: number) {
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const s of sh.subs) {
    const n = s.length / 2;
    for (let i = 0; i < n; i++) {
      const u = s[i * 2] * it.ux + s[i * 2 + 1] * it.uy;
      const v = -s[i * 2] * it.uy + s[i * 2 + 1] * it.ux;
      if (u < a0 || u > a1) continue;
      vMin = Math.min(vMin, v);
      vMax = Math.max(vMax, v);
    }
  }
  if (vMin === Infinity) {
    // a long straight segment with no vertex in the box: it crosses at some angle; treat it as across if it's steep
    let steep = false;
    for (const s of sh.subs) {
      const n = s.length / 2;
      for (let i = 0; i < n - 1; i++) {
        const du = (s[i * 2 + 2] - s[i * 2]) * it.ux + (s[i * 2 + 3] - s[i * 2 + 1]) * it.uy;
        const dv = -(s[i * 2 + 2] - s[i * 2]) * it.uy + (s[i * 2 + 3] - s[i * 2 + 1]) * it.ux;
        if (Math.abs(dv) > Math.abs(du) * 0.4) steep = true;
      }
    }
    return steep ? 1 : 0;
  }
  const h = b1 - b0;
  const share = (Math.min(vMax, b1 + h) - Math.max(vMin, b0 - h)) / Math.max(1, h);
  return share > 0.45 ? +Math.min(3, share).toFixed(2) : 0;
}

function rowFindings(items: Item[]): RawFinding[] {
  const out: RawFinding[] = [];
  const sorted = items.slice().sort((a, b) => a.box[1] - b.box[1]);
  const used = new Set<Item>();
  for (const seed of sorted) {
    // (lyric rows: tools/mvqa/textfit.mts measures them, settled; mid-word pieces of a row aren't rows)
    if (used.has(seed) || seed.lyric) continue;
    const stack = [seed];
    used.add(seed);
    for (const o of sorted) {
      if (used.has(o) || o.lyric) continue;
      const lastRow = stack[stack.length - 1];
      if (o.box[1] < lastRow.box[1]) continue;
      const hgt = Math.max(lastRow.box[3] - lastRow.box[1], o.box[3] - o.box[1]);
      const gap = o.box[1] - lastRow.box[3];
      if (gap > hgt * 1.5 || gap < -hgt * 0.4) continue;
      const overlap = Math.min(lastRow.box[2], o.box[2]) - Math.max(lastRow.box[0], o.box[0]);
      if (overlap < 0.3 * Math.min(lastRow.box[2] - lastRow.box[0], o.box[2] - o.box[0])) continue;
      if (o.em > lastRow.em * 2.2 || o.em < lastRow.em / 2.2) continue;
      // a title and a label under it in another face aren't one block (unless both are set centred)
      if (!(o.align === 'center' && lastRow.align === 'center') && o.ops[0] && lastRow.ops[0] && o.ops[0].font.replace(/[\d.]+px/, '') !== lastRow.ops[0].font.replace(/[\d.]+px/, '')) continue;
      stack.push(o);
      used.add(o);
    }
    if (stack.length < 2) continue;
    // scraps of words aren't rows
    if (stack.some((r) => norm(r.s).length < 2)) continue;
    const lefts = stack.map((r) => r.box[0]);
    const rights = stack.map((r) => r.box[2]);
    const spread = (v: number[]) => Math.max(...v) - Math.min(...v);
    if (spread(lefts) <= Math.max(2.5, seed.em * 0.06) || spread(rights) <= Math.max(2.5, seed.em * 0.06)) continue;
    const cs = stack.map((r) => (r.box[0] + r.box[2]) / 2).sort((a, b) => a - b);
    const med = cs[Math.floor(cs.length / 2)];
    const blockW = Math.max(...rights) - Math.min(...lefts);
    const allCentre = stack.every((r) => r.align === 'center');
    // set by hand, left or right, with a wobble: centring has to be clearly the alignment it's going for
    if (!allCentre && (spread(cs) > spread(lefts) * 0.5 || spread(cs) > spread(rights) * 0.5)) continue;
    const tol = Math.max(3, blockW * 0.015);
    const limit = allCentre ? blockW * 0.3 : blockW * 0.08;
    for (const r of stack) {
      const off = (r.box[0] + r.box[2]) / 2 - med;
      if (Math.abs(off) > tol && Math.abs(off) < limit) {
        out.push({ k: 'rows', s: r.s, s2: stack.filter((o) => o !== r).map((o) => o.s).join(' / ').slice(0, 80), box: r.box, box2: [Math.min(...lefts), Math.min(...stack.map((x) => x.box[1])), Math.max(...rights), Math.max(...stack.map((x) => x.box[3]))], m: { off: +off.toFixed(1), offPct: +((100 * Math.abs(off)) / blockW).toFixed(1), em: Math.round(r.em), rows: stack.length, align: r.align, a: +r.alpha.toFixed(2) }, src: r.src, ly: r.lyric, a: r });
      }
    }
  }
  return out;
}

function analyse(rec: Rec) {
  if (rec.cache && rec.cache.version === rec.version) return rec.cache;
  const items = itemsOf(rec);
  const findings = canvasFindings(rec, items);
  rec.cache = { version: rec.version, items, findings };
  return rec.cache;
}

// ---------------------------------------------------------------- the frame: scene, projection, carriers
let THREE: any = null;
const V = () => new THREE.Vector3();
function shown(o: any) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
const isText = (o: any) => 'textRenderInfo' in o && typeof o.text === 'string';
const matsOf = (o: any): any[] => ([] as any[]).concat(o.material ?? []);
function solid(o: any) {
  return matsOf(o).some((m) => m && m.visible !== false && !(m.transparent && (m.blending === THREE.AdditiveBlending || !m.depthWrite || m.opacity < 0.9)) && m.colorWrite !== false);
}

/** the lens's blur diameter (px) at this view depth */
function cocPx(cin: any, depth: number) {
  const ap = cin.lens?.aperture ?? 0;
  if (!(ap > 0) || (cin.samples ?? 2) < 2) return 0;
  const focus = Math.max(1e-3, cin.lens.focus ?? depth);
  const k = (2 * ap * cin.pxH) / (2 * Math.tan(((cin.lens.fov ?? cin.camera.fov) * Math.PI) / 360));
  return k * Math.abs(1 / Math.max(1e-3, depth) - 1 / focus);
}
function projector(cin: any) {
  const cam = cin.camera;
  cam.fov = cin.lens?.fov ?? cam.fov;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  const pv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const e = pv.elements;
  const pxW = cin.pxW;
  const pxH = cin.pxH;
  return (x: number, y: number, z: number): [number, number, number] | null => {
    const w = e[3] * x + e[7] * y + e[11] * z + e[15];
    if (w <= 1e-5) return null;
    const px = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w;
    const py = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w;
    return [((px + 1) / 2) * pxW, ((1 - py) / 2) * pxH, w];
  };
}

/** a texture's canvas -> uv grid for a mesh's geometry */
interface UVMap {
  tris: number[];
  uvx: Float32Array;
  uvy: Float32Array;
  grid: number[][];
  N: number;
  cols: number;
  rows: number;
}
const uvCache = new WeakMap<object, Map<string, UVMap | null>>();
function uvMap(geo: any, tex: any, matIndex: number | null): UVMap | null {
  let m = uvCache.get(geo);
  if (!m) uvCache.set(geo, (m = new Map()));
  tex.updateMatrix?.();
  const e = tex.matrix?.elements ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const key = `${matIndex}|${e.map((x: number) => x.toFixed(4)).join(',')}|${tex.flipY}`;
  if (m.has(key)) return m.get(key)!;
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  let out: UVMap | null = null;
  if (uv && pos) {
    const idx = geo.index;
    const triCount = (idx ? idx.count : pos.count) / 3;
    if (triCount <= 60000) {
      const n = pos.count;
      const uvx = new Float32Array(n);
      const uvy = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        let a = e[0] * u + e[3] * v + e[6];
        let b = e[1] * u + e[4] * v + e[7];
        if (tex.flipY !== false) b = 1 - b;
        if (tex.wrapS === THREE.RepeatWrapping) a = a - Math.floor(a);
        if (tex.wrapT === THREE.RepeatWrapping) b = b - Math.floor(b);
        uvx[i] = a;
        uvy[i] = b;
      }
      const tris: number[] = [];
      const ranges = matIndex != null && geo.groups?.length ? geo.groups.filter((g: any) => g.materialIndex === matIndex) : [{ start: 0, count: idx ? idx.count : pos.count }];
      for (const r of ranges) {
        for (let k = r.start; k + 2 < r.start + r.count; k += 3) {
          tris.push(idx ? idx.getX(k) : k, idx ? idx.getX(k + 1) : k + 1, idx ? idx.getX(k + 2) : k + 2);
        }
      }
      const N = 16;
      const grid: number[][] = Array.from({ length: N * N }, () => []);
      for (let t = 0; t < tris.length; t += 3) {
        const a = tris[t];
        const b = tris[t + 1];
        const c = tris[t + 2];
        const x0 = Math.min(uvx[a], uvx[b], uvx[c]);
        const x1 = Math.max(uvx[a], uvx[b], uvx[c]);
        const y0 = Math.min(uvy[a], uvy[b], uvy[c]);
        const y1 = Math.max(uvy[a], uvy[b], uvy[c]);
        if (x1 < 0 || y1 < 0 || x0 > 1 || y0 > 1) continue;
        const cx0 = Math.max(0, Math.floor(x0 * N));
        const cx1 = Math.min(N - 1, Math.floor(x1 * N));
        const cy0 = Math.max(0, Math.floor(y0 * N));
        const cy1 = Math.min(N - 1, Math.floor(y1 * N));
        for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) grid[cy * N + cx].push(t);
      }
      out = { tris, uvx, uvy, grid, N, cols: N, rows: N };
    }
  }
  m.set(key, out);
  return out;
}

interface Carrier {
  mesh: any;
  tex: any;
  uv: UVMap;
  world: any;
  size: number;
  box: Box;
  side: number;
  alpha: number;
  transparent: boolean;
}

type Project = (x: number, y: number, z: number) => [number, number, number] | null;

function meshBounds(mesh: any, world: any, project: Project): Box | null {
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox;
  if (!b || !isFinite(b.min.x)) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let any = false;
  const e = world.elements;
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? b.max.x : b.min.x;
    const y = i & 2 ? b.max.y : b.min.y;
    const z = i & 4 ? b.max.z : b.min.z;
    const p = project(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    if (!p) continue;
    any = true;
    x0 = Math.min(x0, p[0]);
    y0 = Math.min(y0, p[1]);
    x1 = Math.max(x1, p[0]);
    y1 = Math.max(y1, p[1]);
  }
  return any ? [x0, y0, x1, y1] : null;
}

const shaderSeen = new Set<string>();
const hiddenUniforms = new WeakMap<object, Record<string, any>>();
function compileUniforms(m: any, cin: any): Record<string, any> {
  const noop = (THREE.Material.prototype as any).onBeforeCompile;
  if (!m.onBeforeCompile || m.onBeforeCompile === noop) return {};
  const had = hiddenUniforms.get(m);
  if (had) return had;
  let u: Record<string, any> = {};
  try {
    const props = cin.renderer.properties.get(m);
    if (props?.uniforms) u = props.uniforms;
    else {
      const sh: any = { uniforms: {}, vertexShader: '', fragmentShader: '', defines: {} };
      m.onBeforeCompile(sh, cin.renderer);
      u = sh.uniforms ?? {};
    }
  } catch {
    u = {};
  }
  hiddenUniforms.set(m, u);
  return u;
}
function scanScene(cin: any, project: Project) {
  const texts: any[] = [];
  const meshes: any[] = [];
  const carriers = new Map<Rec, Carrier[]>();
  const pxW = cin.pxW;
  const pxH = cin.pxH;
  const frame: Box = [0, 0, pxW, pxH];
  cin.scene.traverseVisible((o: any) => {
    if (!o.isMesh) return;
    if (isText(o)) {
      texts.push(o);
      return;
    }
    meshes.push(o);
    const list = matsOf(o);
    const arr = Array.isArray(o.material);
    list.forEach((m, mi) => {
      if (!m || m.visible === false) return;
      const ta = [m.map, m.emissiveMap];
      // textures a material binds in onBeforeCompile (a page's ink): the uniforms three keeps once it's compiled, or a
      // dry run of the hook on a dummy shader before that (the real compile calls it again, so a reference a section
      // keeps to its shader ends up on the real one)
      const hidden = compileUniforms(m, cin);
      for (const k of Object.keys(hidden)) {
        const v = hidden[k]?.value;
        if (!v?.isTexture) continue;
        if (/ink|print|map|tex|art|page|sheet|label|type|word/i.test(k)) ta.push(v);
        else if (v.image) {
          const r2 = recs.get(v.image);
          if (r2) for (const t of r2.texts.slice(0, 40)) shaderSeen.add(t.s);
        }
      }
      // a shader's main map covers the mesh's UVs like a map; any other texture uniform (a stamp the shader places
      // itself, a mask, a flood) lands somewhere only the shader knows: its words count as seen but have no place
      if (m.uniforms) {
        for (const k of Object.keys(m.uniforms)) {
          const v = m.uniforms[k]?.value;
          if (!v?.isTexture) continue;
          if (/^(t|u)?(map|tex|diffuse|art|page|sheet|albedo)\d?$/i.test(k)) ta.push(v);
          else if (v.image) {
            const r2 = recs.get(v.image);
            if (r2) for (const t of r2.texts.slice(0, 40)) shaderSeen.add(t.s);
          }
        }
      }
      for (const tex of ta) {
        const img = tex?.image;
        if (!img) continue;
        const rec = recs.get(img);
        if (!rec || (!rec.texts.length && !rec.shapes.length)) continue;
        const uv = uvMap(o.geometry, tex, arr ? mi : null);
        if (!uv) continue;
        let world = o.matrixWorld;
        if (o.isInstancedMesh) {
          // the instance that shows largest
          const tmp = new THREE.Matrix4();
          let best = -1;
          let bestM: any = null;
          for (let i = 0; i < Math.min(o.count, 64); i++) {
            o.getMatrixAt(i, tmp);
            const w2 = new THREE.Matrix4().multiplyMatrices(o.matrixWorld, tmp);
            const b = meshBounds(o, w2, project);
            if (!b) continue;
            const ib = interBox(b, frame);
            if (ib && area(ib) > best) {
              best = area(ib);
              bestM = w2;
            }
          }
          if (!bestM) continue;
          world = bestM;
        }
        const box = meshBounds(o, world, project);
        if (!box) continue;
        const inside = interBox(box, frame);
        if (!inside) continue;
        if (Math.max(inside[2] - inside[0], inside[3] - inside[1]) < 20) continue;
        const c: Carrier = { mesh: o, tex, uv, world, size: area(inside), box, side: m.side ?? 0, alpha: m.opacity ?? 1, transparent: !!m.transparent };
        carriers.set(rec, [...(carriers.get(rec) ?? []), c]);
      }
    });
  });
  for (const [, cs] of carriers) cs.sort((a, b) => b.size - a.size);
  return { texts, meshes, carriers };
}

/** canvas px -> screen via a carrier's triangles (the nearest front-facing triangle that holds it) */
type Mapped = { p: [number, number, number]; w: [number, number, number]; gu: [number, number, number]; gv: [number, number, number] };
function mapPoint(c: Carrier, cw: number, ch: number, x: number, y: number, project: Project, camPos: any): Mapped | null {
  const u = x / cw;
  const v = y / ch;
  if (u < 0 || v < 0 || u > 1 || v > 1) return null;
  const uv = c.uv;
  const cell = Math.min(uv.N - 1, Math.floor(v * uv.N)) * uv.N + Math.min(uv.N - 1, Math.floor(u * uv.N));
  const cands = uv.grid[cell];
  let best: Mapped | null = null;
  const pos = c.mesh.geometry.attributes.position;
  const e = c.world.elements;
  for (const t of cands) {
    const a = uv.tris[t];
    const b = uv.tris[t + 1];
    const d = uv.tris[t + 2];
    const x0 = uv.uvx[a];
    const y0 = uv.uvy[a];
    const x1 = uv.uvx[b];
    const y1 = uv.uvy[b];
    const x2 = uv.uvx[d];
    const y2 = uv.uvy[d];
    const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(den) < 1e-12) continue;
    const w0 = ((y1 - y2) * (u - x2) + (x2 - x1) * (v - y2)) / den;
    const w1 = ((y2 - y0) * (u - x2) + (x0 - x2) * (v - y2)) / den;
    const w2 = 1 - w0 - w1;
    if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
    const lx = w0 * pos.getX(a) + w1 * pos.getX(b) + w2 * pos.getX(d);
    const ly = w0 * pos.getY(a) + w1 * pos.getY(b) + w2 * pos.getY(d);
    const lz = w0 * pos.getZ(a) + w1 * pos.getZ(b) + w2 * pos.getZ(d);
    const wx = e[0] * lx + e[4] * ly + e[8] * lz + e[12];
    const wy = e[1] * lx + e[5] * ly + e[9] * lz + e[13];
    const wz = e[2] * lx + e[6] * ly + e[10] * lz + e[14];
    // facing
    if (c.side !== 2) {
      const ax = e[0] * pos.getX(a) + e[4] * pos.getY(a) + e[8] * pos.getZ(a) + e[12];
      const ay = e[1] * pos.getX(a) + e[5] * pos.getY(a) + e[9] * pos.getZ(a) + e[13];
      const az = e[2] * pos.getX(a) + e[6] * pos.getY(a) + e[10] * pos.getZ(a) + e[14];
      const bx = e[0] * pos.getX(b) + e[4] * pos.getY(b) + e[8] * pos.getZ(b) + e[12];
      const by = e[1] * pos.getX(b) + e[5] * pos.getY(b) + e[9] * pos.getZ(b) + e[13];
      const bz = e[2] * pos.getX(b) + e[6] * pos.getY(b) + e[10] * pos.getZ(b) + e[14];
      const dx = e[0] * pos.getX(d) + e[4] * pos.getY(d) + e[8] * pos.getZ(d) + e[12];
      const dy = e[1] * pos.getX(d) + e[5] * pos.getY(d) + e[9] * pos.getZ(d) + e[13];
      const dz = e[2] * pos.getX(d) + e[6] * pos.getY(d) + e[10] * pos.getZ(d) + e[14];
      const ux = bx - ax;
      const uy = by - ay;
      const uz = bz - az;
      const vx = dx - ax;
      const vy = dy - ay;
      const vz = dz - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const dot = nx * (camPos.x - wx) + ny * (camPos.y - wy) + nz * (camPos.z - wz);
      if ((c.side === 0 && dot <= 0) || (c.side === 1 && dot >= 0)) continue;
    }
    const p = project(wx, wy, wz);
    if (!p) continue;
    if (!best || p[2] < best.p[2]) {
      // the triangle's world position per unit of the canvas's fraction, for laying the words out from their centre
      const wA = [e[0] * pos.getX(a) + e[4] * pos.getY(a) + e[8] * pos.getZ(a) + e[12], e[1] * pos.getX(a) + e[5] * pos.getY(a) + e[9] * pos.getZ(a) + e[13], e[2] * pos.getX(a) + e[6] * pos.getY(a) + e[10] * pos.getZ(a) + e[14]];
      const wB = [e[0] * pos.getX(b) + e[4] * pos.getY(b) + e[8] * pos.getZ(b) + e[12], e[1] * pos.getX(b) + e[5] * pos.getY(b) + e[9] * pos.getZ(b) + e[13], e[2] * pos.getX(b) + e[6] * pos.getY(b) + e[10] * pos.getZ(b) + e[14]];
      const wD = [e[0] * pos.getX(d) + e[4] * pos.getY(d) + e[8] * pos.getZ(d) + e[12], e[1] * pos.getX(d) + e[5] * pos.getY(d) + e[9] * pos.getZ(d) + e[13], e[2] * pos.getX(d) + e[6] * pos.getY(d) + e[10] * pos.getZ(d) + e[14]];
      const du1 = x1 - x0;
      const dv1 = y1 - y0;
      const du2 = x2 - x0;
      const dv2 = y2 - y0;
      const det = du1 * dv2 - du2 * dv1;
      const inv = Math.abs(det) > 1e-12 ? 1 / det : 0;
      const gu: [number, number, number] = [0, 1, 2].map((i) => inv * (dv2 * (wB[i] - wA[i]) - dv1 * (wD[i] - wA[i]))) as [number, number, number];
      const gv: [number, number, number] = [0, 1, 2].map((i) => inv * (du1 * (wD[i] - wA[i]) - du2 * (wB[i] - wA[i]))) as [number, number, number];
      best = { p, w: [wx, wy, wz], gu, gv };
    }
  }
  return best;
}

/** a canvas run on screen: its box (output px), the world points it covers, the screen scale */
interface OnScreen {
  box: Box;
  pts: [number, number, number][];
  emPx: number;
  depth: number;
  carrier: Carrier;
  off: number;
}
function mapItem(it: Item, rec: Rec, cs: Carrier[], project: Project, camPos: any, W: number, H: number): OnScreen | null {
  const cw = rec.cv.width;
  const ch = rec.cv.height;
  const uc = (it.u0 + it.u1) / 2;
  const vc = (it.v0 + it.v1) / 2;
  // where the words' centre lands, then their corners from that triangle's own scale (a folded sheet, a stack of sheets
  // sharing one UV island, or a curved page can't throw the box across the frame); a centre that lands on nothing tries
  // points along the row (a word half off a sheet)
  const tries: [number, number][] = [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.08, 0.5], [0.92, 0.5]];
  for (const c of cs) {
    for (const [fu, fv] of tries) {
      const u = it.u0 + (it.u1 - it.u0) * fu;
      const v = it.v0 + (it.v1 - it.v0) * fv;
      const [x, y] = itemPoint(it, u, v);
      const m = mapPoint(c, cw, ch, x, y, project, camPos);
      if (!m) continue;
      const toWorld = (ux: number, vx: number): [number, number, number] => {
        const [px, py] = itemPoint(it, ux, vx);
        const dx = (px - x) / cw;
        const dy = (py - y) / ch;
        return [m.w[0] + m.gu[0] * dx + m.gv[0] * dy, m.w[1] + m.gu[1] * dx + m.gv[1] * dy, m.w[2] + m.gu[2] * dx + m.gv[2] * dy];
      };
      const corners = [toWorld(it.u0, it.v0), toWorld(it.u1, it.v0), toWorld(it.u1, it.v1), toWorld(it.u0, it.v1)];
      const sc: [number, number][] = [];
      for (const w of corners) {
        const p = project(w[0], w[1], w[2]);
        if (p) sc.push([p[0], p[1]]);
      }
      if (sc.length < 3) continue;
      const box: Box = [Math.min(...sc.map((p) => p[0])), Math.min(...sc.map((p) => p[1])), Math.max(...sc.map((p) => p[0])), Math.max(...sc.map((p) => p[1]))];
      const inFrame = interBox(box, [0, 0, W, H]);
      if (!inFrame) continue;
      const t = project(...toWorld(uc, it.v0));
      const b = project(...toWorld(uc, it.v1));
      const inkPx = t && b ? Math.hypot(t[0] - b[0], t[1] - b[1]) : box[3] - box[1];
      const emPx = (inkPx / Math.max(1e-3, it.v1 - it.v0)) * it.em;
      return { box, pts: [toWorld(uc, vc), ...corners], emPx, depth: m.p[2], carrier: c, off: 1 - area(inFrame) / Math.max(1, area(box)) };
    }
  }
  return null;
}

// ---------------------------------------------------------------- occlusion
const raycaster = () => (occ.ray ??= new THREE.Raycaster());
const occ: { ray: any; budgetEnd: number; solids: any[]; camPos: any; cache: Map<string, { t: number; v: number; gap: number }>; gap: number } = { ray: null, budgetEnd: 0, solids: [], camPos: null, cache: new Map(), gap: 1 };
/** the share of these world points hidden behind something solid (the carrier and text itself don't count) */
function occludedShare(pts: [number, number, number][], self: any, cacheKey: string, t: number): number {
  const had = occ.cache.get(cacheKey);
  occ.gap = had?.gap ?? 1;
  if (had && Math.abs(had.t - t) < 0.75) return had.v;
  if (performance.now() > occ.budgetEnd) return had?.v ?? 0;
  const ray = raycaster();
  const cam = occ.camPos;
  let hid = 0;
  let n = 0;
  let gap = 1;
  const pick = pts.length > 5 ? [pts[0], pts[1], pts[2], pts[3], pts[4]] : pts;
  for (const p of pick) {
    const dir = new THREE.Vector3(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z);
    const d = dir.length();
    dir.divideScalar(d);
    ray.set(cam, dir);
    ray.near = 0.001;
    ray.far = d * 0.995;
    n++;
    const hits = ray.intersectObjects(occ.solids.filter((o: any) => o !== self), false);
    if (hits.length) {
      hid++;
      // how far in front of the words it is (the last hit: the surface nearest them), as a share of the distance
      gap = Math.min(gap, (d - hits[hits.length - 1].distance) / d);
    }
  }
  const v = n ? hid / n : 0;
  occ.gap = gap;
  occ.cache.set(cacheKey, { t, v, gap });
  if (occ.cache.size > 4000) occ.cache.clear();
  return v;
}

// ---------------------------------------------------------------- 3D text
interface T3 {
  s: string;
  mesh: any;
  box: Box;
  glyphs: Box[];
  emPx: number;
  depth: number;
  pts: [number, number, number][];
  alpha: number;
  color: number[] | null;
  align: string;
  off: number;
  /** a run's parent, for letters animated one by one */
  group: any;
  src: string;
  facing: number;
}
function text3dItem(t: any, project: Project, pxW: number, pxH: number, camPos: any): T3 | null {
  const info = t.textRenderInfo;
  if (!t.text || !String(t.text).trim() || !info) return null;
  const alpha = (t.fillOpacity ?? 1) * (matsOf(t)[0]?.opacity ?? 1);
  if (alpha < 0.05) return null;
  const b = info.visibleBounds ?? info.blockBounds;
  if (!b) return null;
  const [x0, y0, x1, y1] = b;
  const e = t.matrixWorld.elements;
  const toWorld = (x: number, y: number): [number, number, number] => [e[0] * x + e[4] * y + e[12], e[1] * x + e[5] * y + e[13], e[2] * x + e[6] * y + e[14]];
  const c = [toWorld(x0, y0), toWorld(x1, y0), toWorld(x1, y1), toWorld(x0, y1), toWorld((x0 + x1) / 2, (y0 + y1) / 2)];
  const sc: [number, number, number][] = [];
  for (const w of c) {
    const p = project(w[0], w[1], w[2]);
    if (!p) return null;
    sc.push(p);
  }
  const box: Box = [Math.min(...sc.map((p) => p[0])), Math.min(...sc.map((p) => p[1])), Math.max(...sc.map((p) => p[0])), Math.max(...sc.map((p) => p[1]))];
  const inFrame = interBox(box, [0, 0, pxW, pxH]);
  if (!inFrame) return null;
  const hgt = Math.hypot(sc[3][0] - sc[0][0], sc[3][1] - sc[0][1]);
  const emPx = (hgt / Math.max(1e-6, y1 - y0)) * (t.fontSize ?? 1) * 1;
  // facing the camera
  const nx = e[8];
  const ny = e[9];
  const nz = e[10];
  const nl = Math.hypot(nx, ny, nz) || 1;
  const w5 = c[4];
  const dl = Math.hypot(camPos.x - w5[0], camPos.y - w5[1], camPos.z - w5[2]) || 1;
  const facing = (nx * (camPos.x - w5[0]) + ny * (camPos.y - w5[1]) + nz * (camPos.z - w5[2])) / (nl * dl);
  const glyphs: Box[] = [];
  const gb = info.glyphBounds as Float32Array | undefined;
  if (gb && gb.length / 4 <= 200) {
    for (let i = 0; i + 3 < gb.length; i += 4) {
      const g = [toWorld(gb[i], gb[i + 1]), toWorld(gb[i + 2], gb[i + 3])];
      const p0 = project(g[0][0], g[0][1], g[0][2]);
      const p1 = project(g[1][0], g[1][1], g[1][2]);
      if (!p0 || !p1) continue;
      glyphs.push([Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])]);
    }
  }
  const col = t.color;
  let color: number[] | null = null;
  if (col && typeof col === 'object' && 'r' in col) color = [col.r * 255, col.g * 255, col.b * 255, 1];
  return {
    s: String(t.text),
    mesh: t,
    box,
    glyphs,
    emPx,
    depth: sc[4][2],
    pts: c,
    alpha,
    color,
    align: t.anchorX === 'center' || t.textAlign === 'center' ? 'center' : String(t.anchorX ?? 'left'),
    off: 1 - area(inFrame) / Math.max(1, area(box)),
    group: t.parent,
    src: '',
    facing,
  };
}

/** letters of a GlyphRun (or any run of single-letter meshes under one parent) become one word */
function mergeGlyphRuns(list: T3[]): T3[] {
  const out: T3[] = [];
  const byParent = new Map<any, T3[]>();
  for (const t of list) {
    if ([...t.s].length <= 2 && t.group) byParent.set(t.group, [...(byParent.get(t.group) ?? []), t]);
    else out.push(t);
  }
  for (const [p, ts] of byParent) {
    if (ts.length < 2) {
      out.push(...ts);
      continue;
    }
    const s = typeof p.str === 'string' ? p.str : ts.map((t) => t.s).join('');
    const box: Box = [Math.min(...ts.map((t) => t.box[0])), Math.min(...ts.map((t) => t.box[1])), Math.max(...ts.map((t) => t.box[2])), Math.max(...ts.map((t) => t.box[3]))];
    const first = ts[0];
    out.push({
      ...first,
      s,
      box,
      glyphs: ts.flatMap((t) => (t.glyphs.length ? t.glyphs : [t.box])),
      emPx: Math.max(...ts.map((t) => t.emPx)),
      depth: ts.reduce((a, t) => a + t.depth, 0) / ts.length,
      pts: ts.slice(0, 5).map((t) => t.pts[4]),
      alpha: Math.max(...ts.map((t) => t.alpha)),
      off: Math.min(...ts.map((t) => t.off)),
    });
  }
  return out;
}

const glyphOverlap = (a: T3, b: T3, R: Box) => {
  const ga = a.glyphs.length ? a.glyphs : [a.box];
  const gb = b.glyphs.length ? b.glyphs : [b.box];
  let both = 0;
  for (const p of ga) {
    const pi = interBox(p, R);
    if (!pi) continue;
    for (const q of gb) {
      const qi = interBox(pi, q);
      if (qi) both += area(qi);
    }
  }
  const sum = (g: Box[]) => g.reduce((s, x) => s + area(x), 0);
  return both / Math.max(1, Math.min(sum(ga), sum(gb)));
};

// ---------------------------------------------------------------- pixels
let pixCv: HTMLCanvasElement | null = null;
let pixC: CanvasRenderingContext2D | null = null;
let pix: ImageData | null = null;
const lin = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const LUT = Array.from({ length: 256 }, (_, i) => lin(i));
const lumAt = (d: Uint8ClampedArray, i: number) => 0.2126 * LUT[d[i]] + 0.7152 * LUT[d[i + 1]] + 0.0722 * LUT[d[i + 2]];
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const pct = (v: number[], f: number) => (v.length ? v[Math.min(v.length - 1, Math.floor(v.length * f))] : 0);

async function grabPixels() {
  const out = document.getElementById('out') as HTMLCanvasElement;
  // (the page's __grab waits for the GPU to finish; a tiny jpeg is the cheapest way through it)
  await G.__grab('image/jpeg', 0.1);
  if (!pixCv) {
    pixCv = document.createElement('canvas');
    pixC = pixCv.getContext('2d', { willReadFrequently: true })!;
  }
  pixCv.width = out.width;
  pixCv.height = out.height;
  G.__ta.bypass = true;
  pixC!.drawImage(out, 0, 0);
  pix = pixC!.getImageData(0, 0, out.width, out.height);
  G.__ta.bypass = false;
  return pix;
}

/** contrast of a canvas run from its real glyph mask: ink pixels against the pixels around them, in the final frame */
function contrastMasked(ops: TextOp[], box: Box, lyric = false) {
  const f = pix!;
  const pad = 9;
  const R: Box = [Math.max(0, Math.floor(box[0]) - pad), Math.max(0, Math.floor(box[1]) - pad), Math.min(f.width, Math.ceil(box[2]) + pad), Math.min(f.height, Math.ceil(box[3]) + pad)];
  const w = R[2] - R[0];
  const h = R[3] - R[1];
  if (w < 3 || h < 3) return null;
  const big = w * h > 900000;
  const mask = maskOf(ops, R, 1);
  // a dilated copy: pixels near the ink but not touching it are its background
  const near = new Uint8Array(w * h);
  const halo = new Uint8Array(w * h);
  const r1 = 2;
  const r2 = 7;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] < 40) continue;
      for (let dy = -r2; dy <= r2; dy += r2 > 3 && Math.abs(dy) < r2 ? 2 : 1) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -r2; dx <= r2; dx += Math.abs(dx) < r2 ? 2 : 1) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const k = yy * w + xx;
          halo[k] = 1;
          if (Math.abs(dx) <= r1 && Math.abs(dy) <= r1) near[k] = 1;
        }
      }
    }
    if (big && y % 2) continue;
  }
  const ink: number[] = [];
  const bg: number[] = [];
  const d = f.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      const i = ((y + R[1]) * f.width + x + R[0]) * 4;
      if (mask[k] >= 210) ink.push(lumAt(d, i));
      else if (halo[k] && !near[k] && mask[k] < 10) bg.push(lumAt(d, i));
    }
  }
  if (ink.length < 6 || bg.length < 6) return null;
  ink.sort((a, b) => a - b);
  bg.sort((a, b) => a - b);
  const lBg = pct(bg, 0.5);
  // (the karaoke's unsung words are dim on purpose: a lyric row reads by its strongest words)
  let lInk = pct(ink, 0.5);
  if (lyric) lInk = lInk >= lBg ? pct(ink, 0.8) : pct(ink, 0.2);
  // the background's values closest to the ink (a busy ground)
  const bgNear = lInk >= lBg ? pct(bg, 0.9) : pct(bg, 0.1);
  return { c: +ratio(lInk, lBg).toFixed(2), cw: +ratio(lInk, bgNear).toFixed(2), lInk: +lInk.toFixed(3), lBg: +lBg.toFixed(3), kind: 'mask' };
}
/** contrast of 3D or prop text: the spread of the pixels in its box */
function contrastBox(box: Box) {
  const f = pix!;
  const R: Box = [Math.max(0, Math.floor(box[0])), Math.max(0, Math.floor(box[1])), Math.min(f.width, Math.ceil(box[2])), Math.min(f.height, Math.ceil(box[3]))];
  const w = R[2] - R[0];
  const h = R[3] - R[1];
  if (w < 3 || h < 3) return null;
  const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 40000)));
  const vals: number[] = [];
  const d = f.data;
  for (let y = R[1]; y < R[3]; y += step) for (let x = R[0]; x < R[2]; x += step) vals.push(lumAt(d, (y * f.width + x) * 4));
  vals.sort((a, b) => a - b);
  const lo = pct(vals, 0.06);
  const hi = pct(vals, 0.94);
  return { c: +ratio(hi, lo).toFixed(2), cw: +ratio(hi, lo).toFixed(2), lInk: +hi.toFixed(3), lBg: +lo.toFixed(3), kind: 'box' };
}

// ---------------------------------------------------------------- one sample
interface SampleResult {
  t: number;
  also?: string[];
  items: ScreenItem[];
  findings: Omit<RawFinding, 'a' | 'b'>[];
  sec: string;
  ms: number;
}

const brief = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 70);

function emit(out: SampleResult['findings'], f: RawFinding, box: Box, box2: Box | undefined, surf: string, extra: Record<string, number | string | boolean> = {}) {
  out.push({ k: f.k, s: brief(f.s), s2: f.s2 ? brief(f.s2) : undefined, box: box.map((x) => Math.round(x)) as Box, box2: box2 ? (box2.map((x) => Math.round(x)) as Box) : undefined, m: { ...f.m, surf, ...extra }, src: f.src, src2: f.src2, ly: f.ly });
}

async function sample(t: number, opts: { render?: boolean; samples?: number; pixels?: boolean } = {}): Promise<SampleResult> {
  const T = G.__ta;
  const t0 = performance.now();
  T.fast = !opts.render;
  T.maxSamples = opts.samples ?? 3;
  await G.__render(t);
  const cin = T.cin;
  // troika text changed in update (it would sync on the next render)
  if (T.fast) {
    const pend: Promise<void>[] = [];
    cin.scene.traverseVisible((o: any) => {
      if (isText(o) && (o._needsSync || o._isSyncing))
        pend.push(
          new Promise<void>((res) => {
            o.addEventListener('synccomplete', () => res());
            if (o._needsSync && !o._isSyncing) o.sync();
          }),
        );
    });
    if (pend.length) await Promise.race([Promise.all(pend), new Promise((r) => setTimeout(r, 700))]);
  }
  cin.scene.updateMatrixWorld(true);
  const project = projector(cin);
  const cam = cin.camera;
  const camPos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
  const pxW = cin.pxW;
  const pxH = cin.pxH;
  if (opts.pixels) await grabPixels();
  const scanned = scanScene(cin, project);
  occ.camPos = camPos;
  occ.solids = scanned.meshes.filter((m) => solid(m) && !(m.isInstancedMesh && m.count > 1500));
  occ.budgetEnd = performance.now() + (opts.render ? 60 : 180);

  const items: ScreenItem[] = [];
  const findings: SampleResult['findings'] = [];
  const hudRec = recOf(cin.hud.canvas);
  const glowRec = recOf(cin.glow.canvas);
  const scaleH = cin.pxH / cin.H;
  const screenRuns: { it: ScreenItem; run?: Item; t3?: T3; os?: OnScreen }[] = [];

  // ---- HUD and glow
  for (const [rec, surf] of [[hudRec, 'hud'], [glowRec, 'glow']] as [Rec, 'hud' | 'glow'][]) {
    const { items: runs, findings: fs } = analyse(rec);
    for (const f of fs) emit(findings, f, f.box, f.box2, surf);
    for (const r of runs) {
      if (r.alpha < 0.05) continue;
      const off = 1 - area(interBox(r.box, [0, 0, pxW, pxH]) ?? [0, 0, 0, 0]) / Math.max(1, area(r.box));
      const it: ScreenItem = { s: brief(r.s), surf, cid: rec.id, box: r.box.map((x) => Math.round(x)) as Box, a: +r.alpha.toFixed(2), em: Math.round(r.em / scaleH), src: r.src, ly: r.lyric, off: +off.toFixed(2), col: r.color, align: r.align };
      items.push(it);
      screenRuns.push({ it, run: r });
      if (off > 0.01 && off < 0.8) findings.push({ k: 'clip-frame', s: it.s, box: it.box, m: { off: +off.toFixed(2), surf, em: it.em, a: it.a }, src: r.src, ly: r.lyric });
      if (r.clipFrac < 0.97 && r.clipFrac > 0.02 && !r.lyric) findings.push({ k: 'clip-region', s: it.s, box: it.box, m: { vis: +r.clipFrac.toFixed(2), surf, em: it.em, a: it.a }, src: r.src, ly: r.lyric });
    }
  }

  // ---- 3D text
  const t3s = mergeGlyphRuns(scanned.texts.filter((o) => shown(o)).map((o) => text3dItem(o, project, pxW, pxH, camPos)).filter(Boolean) as T3[]);
  for (const t3 of t3s) {
    if (t3.emPx < 4) continue;
    const occShare = occludedShare(t3.pts, t3.mesh, `t3|${t3.mesh.uuid}`, t);
    const it: ScreenItem = { s: brief(t3.s), surf: '3d', cid: 0, box: t3.box.map((x) => Math.round(x)) as Box, a: +t3.alpha.toFixed(2), em: Math.round(t3.emPx / scaleH), src: '', ly: false, occ: +occShare.toFixed(2), off: +t3.off.toFixed(2), col: t3.color, align: t3.align, blur: +(cocPx(cin, t3.depth) / Math.max(1, t3.emPx)).toFixed(2) };
    if (occShare >= 0.8 && occ.gap < 0.012 && t3.emPx >= 14 && t3.off < 0.5) findings.push({ k: 'buried', s: it.s, box: it.box, m: { hid: it.occ!, gap: +occ.gap.toFixed(4), surf: '3d', em: it.em, a: it.a } });
    if (occShare < 0.8) {
      items.push(it);
      screenRuns.push({ it, t3 });
      if (occShare > 0.15 && t3.emPx >= 10) findings.push({ k: 'cut-by-object', s: it.s, box: it.box, m: { hid: it.occ!, surf: '3d', em: it.em, a: it.a, blur: it.blur! } });
      if (t3.off > 0.04 && t3.off < 0.8) findings.push({ k: 'clip-frame', s: it.s, box: it.box, m: { off: it.off!, surf: '3d', em: it.em, a: it.a } });
    }
  }

  // ---- canvas textures on visible meshes
  for (const [rec, cs] of scanned.carriers) {
    if (rec === hudRec || rec === glowRec) continue;
    const { items: runs, findings: fs } = analyse(rec);
    const mapped = new Map<Item, OnScreen>();
    for (const r of runs) {
      if (r.mirrored || r.alpha < 0.05) continue;
      const os = mapItem(r, rec, cs, project, camPos, pxW, pxH);
      if (!os) continue;
      if (os.emPx < 5) continue;
      const occShare = occludedShare(os.pts, os.carrier.mesh, `p|${rec.id}|${Math.round(r.u0)}|${Math.round(r.v0)}|${r.s.slice(0, 12)}`, t);
      if (occShare >= 0.8) {
        // printed on something but a hair under another surface: a stamp under the sheet it should land on
        if (occ.gap < 0.012 && os.emPx >= 14 && r.alpha >= 0.3 && os.off < 0.5) findings.push({ k: 'buried', s: brief(r.s), box: os.box.map((x) => Math.round(x)) as Box, m: { hid: +occShare.toFixed(2), gap: +occ.gap.toFixed(4), surf: 'prop', em: Math.round(os.emPx / scaleH), a: +r.alpha.toFixed(2) }, src: r.src });
        continue;
      }
      mapped.set(r, os);
      const it: ScreenItem = { s: brief(r.s), surf: 'prop', cid: rec.id, box: os.box.map((x) => Math.round(x)) as Box, a: +(r.alpha * os.carrier.alpha).toFixed(2), em: Math.round(os.emPx / scaleH), src: r.src, ly: false, occ: +occShare.toFixed(2), off: +os.off.toFixed(2), col: r.color, align: r.align, blur: +(cocPx(cin, os.depth) / Math.max(1, os.emPx)).toFixed(2) };
      items.push(it);
      screenRuns.push({ it, run: r, os });
      if (occShare > 0.15 && os.emPx >= 12) findings.push({ k: 'cut-by-object', s: it.s, box: it.box, m: { hid: it.occ!, surf: 'prop', em: it.em, a: it.a, blur: it.blur! }, src: r.src });
      if (os.off > 0.06 && os.off < 0.6 && os.emPx >= 20) findings.push({ k: 'clip-frame', s: it.s, box: it.box, m: { off: it.off!, surf: 'prop', em: it.em, a: it.a, blur: it.blur! }, src: r.src });
    }
    for (const f of fs) {
      const ma = f.a ? mapped.get(f.a) : undefined;
      const mb = f.b ? mapped.get(f.b) : undefined;
      if (f.a && !ma) continue;
      if (f.b && !mb) continue;
      const box = ma?.box ?? f.box;
      const depth = ma?.depth ?? 0;
      emit(findings, f, box, mb?.box, 'prop', { emPx: Math.round(ma?.emPx ?? 0), canvas: `${rec.cv.width}x${rec.cv.height}`, cBox: f.box.map((x) => Math.round(x)).join(','), blur: +(cocPx(cin, depth) / Math.max(1, ma?.emPx ?? 1)).toFixed(2) });
    }
    // a carrier that says nothing: a framed label with no text (nothing else lies on it either)
    if (!rec.texts.length && rec.shapes.length && cs[0].size > 2500) {
      const cw = rec.cv.width;
      const ch = rec.cv.height;
      const frameShape = rec.shapes.length <= 16 && Math.max(cw, ch) <= 1600 && cw > ch * 1.8 && rec.shapes.find((s) => s.mode === 'stroke' && s.box[0] > cw * 0.005 && s.box[1] > ch * 0.005 && s.box[2] < cw * 0.995 && s.box[3] < ch * 0.995 && s.box[2] - s.box[0] > cw * 0.6 && s.box[3] - s.box[1] > ch * 0.5);
      if (frameShape && cs[0].box[2] - cs[0].box[0] >= 70) {
        const b = cs[0].box;
        const onTop = t3s.some((t3) => interBox(t3.box, b));
        if (!onTop) findings.push({ k: 'blank', s: '(no text)', s2: `canvas ${cw}x${ch} ${cs[0].mesh.name || ''}`.trim(), box: b.map((x) => Math.round(x)) as Box, m: { surf: 'prop', px: Math.round(Math.sqrt(cs[0].size)), empties: rec.empties }, src: rec.src0 });
      }
    }
    if (rec.empties && !rec.texts.length && cs[0].size > 900) {
      findings.push({ k: 'blank', s: '(empty string drawn)', s2: `canvas ${rec.cv.width}x${rec.cv.height}`, box: cs[0].box.map((x) => Math.round(x)) as Box, m: { surf: 'prop', empties: rec.empties } });
    }
  }

  // ---- different surfaces on screen (a lyric across a label, 3D type across 3D type)
  const order = screenRuns.filter((r) => r.it.a >= 0.1).sort((a, b) => a.it.box[0] - b.it.box[0]);
  for (let i = 0; i < order.length; i++) {
    const A = order[i];
    for (let j = i + 1; j < order.length; j++) {
      const B = order[j];
      if (B.it.box[0] >= A.it.box[2]) break;
      const a = A.it;
      const b = B.it;
      if (a.surf === b.surf && a.surf !== '3d' && a.cid === b.cid) continue;
      if (a.surf === '3d' && b.surf === '3d' && A.t3!.group === B.t3!.group && A.t3!.group?.isGroup && [...a.s].length <= 2 && [...b.s].length <= 2) continue;
      const R = interBox(a.box, b.box);
      if (!R) continue;
      const na = norm(a.s);
      const nb = norm(b.s);
      if (!na || !nb) continue;
      const small = Math.min(area(a.box), area(b.box));
      const ov = area(R) / Math.max(1, small);
      if (ov < 0.06) continue;
      if (na === nb && ov > 0.5) continue;
      if ((na.includes(nb) || nb.includes(na)) && ov > 0.75) continue;
      if ((a.surf === 'hud' && b.surf === 'glow') || (a.surf === 'glow' && b.surf === 'hud')) {
        if (ov > 0.75 && (na.includes(nb) || nb.includes(na))) continue;
        // (the read-along's glow pass over its own rows, whatever the runs came out as)
        if (a.ly && b.ly) continue;
      }
      let ink = ov;
      if (A.t3 && B.t3) {
        ink = glyphOverlap(A.t3, B.t3, R);
        if (ink < 0.01) continue;
      }
      // a HUD plate under the HUD words hides the 3D words under it
      let covered = false;
      const upper = a.surf === 'hud' || a.surf === 'glow' ? A : b.surf === 'hud' || b.surf === 'glow' ? B : null;
      const lower = upper === A ? B : A;
      if (upper && lower !== upper && lower.it.surf !== 'hud' && lower.it.surf !== 'glow') {
        const cx = (R[0] + R[2]) / 2;
        const cy = (R[1] + R[3]) / 2;
        covered = hudRec.shapes.some((s) => s.mode === 'fill' && s.alpha >= 0.7 && s.color && s.box[0] <= cx && s.box[2] >= cx && s.box[1] <= cy && s.box[3] >= cy && insidePoly(s, cx, cy));
      }
      // 3D against 3D: is one behind the other's solid carrier at the crossing?
      if (A.os && B.os && A.os.carrier.mesh !== B.os.carrier.mesh) {
        const front = A.os.depth < B.os.depth ? A : B;
        const back = front === A ? B : A;
        if (solid(front.os!.carrier.mesh) || front.os!.carrier.alpha > 0.9) continue;
        void back;
      }
      findings.push({
        k: 'overlap',
        s: a.s,
        s2: b.s,
        box: a.box,
        box2: b.box,
        m: { ov: +ov.toFixed(3), ink: +Math.min(1, ink).toFixed(3), a1: a.a, a2: b.a, em: Math.min(a.em, b.em), surf: a.surf, surf2: b.surf, covered, blur: Math.max(a.blur ?? 0, b.blur ?? 0) },
        src: a.src,
        src2: b.src,
        ly: a.ly || b.ly,
      });
    }
  }

  // ---- rows on screen for 3D titles
  const faceOn = t3s.filter((t3) => t3.facing > 0.96 && t3.emPx >= 10);
  if (faceOn.length >= 2) {
    const pseudo: Item[] = faceOn.map((t3) => ({ s: t3.s, ops: [], box: t3.box, ux: 1, uy: 0, u0: t3.box[0], u1: t3.box[2], v0: t3.box[1], v1: t3.box[3], em: t3.emPx, alpha: t3.alpha, color: t3.color, align: t3.align, src: '', lyric: false, seq0: 0, seq1: 0, mirrored: false, clipFrac: 1 }));
    for (const f of rowFindings(pseudo)) emit(findings, f, f.box, f.box2, '3d');
  }

  const also = [...shaderSeen];
  shaderSeen.clear();
  return { t, items, findings, also, sec: String(cin.scene.children.find((g: any) => g.isGroup && g.visible)?.name ?? ''), ms: Math.round(performance.now() - t0) };
}

/** legibility of what's on screen at t, from a real (low-sample) render */
async function measure(t: number, samples: number) {
  const res = await sample(t, { render: true, samples, pixels: true });
  const out: (ScreenItem & { c: number; cw: number; lInk: number; lBg: number; kind: string })[] = [];
  const T = G.__ta;
  const cin = T.cin;
  for (const rec of [recOf(cin.hud.canvas), recOf(cin.glow.canvas)]) {
    const runs = analyse(rec).items;
    const surf = rec === recOf(cin.hud.canvas) ? 'hud' : 'glow';
    for (const r of runs) {
      if (r.alpha < 0.05) continue;
      const k = contrastMasked(r.ops, r.box, r.lyric);
      if (!k) continue;
      const it = res.items.find((x) => x.surf === surf && x.s === brief(r.s) && Math.abs(x.box[0] - r.box[0]) < 2 && Math.abs(x.box[1] - r.box[1]) < 2);
      if (it) out.push({ ...it, ...k });
    }
  }
  for (const it of res.items) {
    if (it.surf === 'hud' || it.surf === 'glow') continue;
    const k = contrastBox(it.box);
    if (k) out.push({ ...it, ...k });
  }
  return { t, sec: res.sec, measured: out, findings: res.findings, items: res.items };
}

/** a JPEG crop (at most 960 px) of the last rendered frame */
let cropT = -1;
async function crop(t: number, box: Box, box2: Box | null, samples: number, label: string) {
  if (cropT !== t) await sample(t, { render: true, samples, pixels: true });
  cropT = t;
  return cropFromPixels(box, box2, label);
}
function cropFromPixels(box: Box, box2: Box | null, label: string) {
  const f = pix!;
  const all: Box = box2 ? [Math.min(box[0], box2[0]), Math.min(box[1], box2[1]), Math.max(box[2], box2[2]), Math.max(box[3], box2[3])] : box;
  const bw = Math.max(40, all[2] - all[0]);
  const bh = Math.max(24, all[3] - all[1]);
  const mx = Math.max(90, bw * 0.3);
  const my = Math.max(70, bh * 0.45);
  const x0 = Math.max(0, Math.floor(all[0] - mx));
  const y0 = Math.max(0, Math.floor(all[1] - my));
  const x1 = Math.min(f.width, Math.ceil(all[2] + mx));
  const y1 = Math.min(f.height, Math.ceil(all[3] + my));
  const cw = x1 - x0;
  const ch = y1 - y0;
  const k = Math.min(960 / cw, 540 / ch, 2);
  const W = Math.max(8, Math.round(cw * k));
  const H = Math.max(8, Math.round(ch * k));
  G.__ta.bypass = true;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H + 22;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#111';
  c.fillRect(0, 0, W, H + 22);
  c.drawImage(pixCv!, x0, y0, cw, ch, 0, 0, W, H);
  const tick = (b: Box, col: string) => {
    const a: Box = [(b[0] - x0) * k, (b[1] - y0) * k, (b[2] - x0) * k, (b[3] - y0) * k];
    c.strokeStyle = col;
    c.lineWidth = 1.5;
    const L = 10;
    for (const [px, py, dx, dy] of [[a[0], a[1], 1, 1], [a[2], a[1], -1, 1], [a[0], a[3], 1, -1], [a[2], a[3], -1, -1]] as number[][]) {
      c.beginPath();
      c.moveTo(px + dx * L, py);
      c.lineTo(px, py);
      c.lineTo(px, py + dy * L);
      c.stroke();
    }
  };
  tick(box, '#ffe100');
  if (box2) tick(box2, '#00e5ff');
  c.fillStyle = '#ffe100';
  c.font = '500 13px "Martian Mono", monospace';
  c.textBaseline = 'middle';
  c.fillText(label.slice(0, Math.floor(W / 8)), 6, H + 11);
  const url = cv.toDataURL('image/jpeg', 0.82);
  G.__ta.bypass = false;
  return url.split(',')[1];
}

/** debugging: the display lists of what's on screen at t */
async function dump(t: number, grep: string) {
  const res = await sample(t, {});
  const T = G.__ta;
  const cin = T.cin;
  const project = projector(cin);
  const scanned = scanScene(cin, project);
  const out: any[] = [];
  const re = grep ? new RegExp(grep, 'i') : null;
  const one = (rec: Rec, name: string) => {
    const { items, findings } = analyse(rec);
    const hit = items.filter((i) => !re || re.test(i.s));
    if (!hit.length) return;
    out.push({
      name,
      id: rec.id,
      size: `${rec.cv.width}x${rec.cv.height}`,
      items: hit.slice(0, 30).map((i) => ({ s: i.s, box: i.box.map(Math.round), em: Math.round(i.em), a: +i.alpha.toFixed(2), align: i.align, src: i.src, seq: i.seq0, u: [Math.round(i.u0), Math.round(i.u1)], v: [Math.round(i.v0), Math.round(i.v1)] })),
      shapes: rec.shapes.slice(0, 40).map((s) => ({ mode: s.mode, rect: s.rect, box: s.box.map(Math.round), a: +s.alpha.toFixed(2), style: s.style, seq: s.seq, closed: s.closed.slice(0, 3), n: s.subs.map((u) => u.length / 2).slice(0, 3) })),
      over: hit.slice(0, 8).map((i) => {
        const [cx, cy] = itemCentre(i);
        return { s: i.s, seq1: i.seq1, shapes: rec.shapes.filter((h) => h.seq > i.seq1 && h.box[0] <= cx && h.box[2] >= cx && h.box[1] <= cy && h.box[3] >= cy && h.mode !== 'stroke').slice(0, 8).map((h) => ({ seq: h.seq, mode: h.mode, comp: h.comp, a: +h.alpha.toFixed(2), rect: h.rect, box: h.box.map(Math.round), style: h.style, src: h.src })) };
      }),
      findings: findings.map((f) => `${f.k}: ${f.s} x ${f.s2 ?? ''} ${JSON.stringify(f.m)}`).slice(0, 20),
    });
  };
  one(recOf(cin.hud.canvas), 'hud');
  one(recOf(cin.glow.canvas), 'glow');
  for (const [rec, cs] of scanned.carriers) one(rec, `prop ${cs[0].mesh.name || cs[0].mesh.geometry.type} box ${cs[0].box.map(Math.round)}`);
  // what the visible meshes are textured with, for a film whose words the hooks don't find
  const tex: Record<string, number> = {};
  cin.scene.traverseVisible((o: any) => {
    if (!o.isMesh || isText(o)) return;
    for (const m of matsOf(o)) {
      const add = (k: string, t: any) => {
        const img = t?.image;
        const r = img ? recs.get(img) : null;
        const key = `${m.type}.${k}:${img?.constructor?.name ?? typeof img}${r ? `#texts${r.texts.length}` : ''}`;
        tex[key] = (tex[key] ?? 0) + 1;
      };
      if (m.map) add('map', m.map);
      if (m.emissiveMap) add('emissiveMap', m.emissiveMap);
      if (m.uniforms) for (const k of Object.keys(m.uniforms)) if (m.uniforms[k]?.value?.isTexture) add(k, m.uniforms[k].value);
    }
  });
  return { dump: out, tex, items: res.items.filter((i) => !re || re.test(i.s)), findings: res.findings.filter((f) => !re || re.test(f.s) || re.test(f.s2 ?? '')) };
}

async function boot() {
  const T = G.__ta;
  const res = performance.getEntriesByType('resource').map((e) => e.name);
  const threeUrl = res.find((n) => /\/\.vite\/deps\/three\.js(\?|$)/.test(n)) ?? res.find((n) => /\/three\/build\/three\.module\.js/.test(n));
  if (!threeUrl) throw new Error('no three module URL among the page resources');
  // (the page's own copies, by URL: a dynamic import the bundler mustn't resolve)
  const imp = new Function('s', 'return import(s)') as (s: string) => Promise<any>;
  THREE = await imp(threeUrl);
  const m: any = await imp('/src/cinema/cinema.ts');
  const P = m.Cinema.prototype;
  const frame = P.frame;
  P.frame = function (this: any, t: number, update: any, hud?: () => void) {
    T.cin = this;
    if (T.fast) {
      update({ t, frameT: t, k: 0, n: 1 });
      hud?.();
      return;
    }
    if (T.maxSamples) this.samples = Math.min(this.samples, T.maxSamples);
    return frame.call(this, t, update, hud);
  };
  const out = document.getElementById('out') as HTMLCanvasElement;
  T.outSize = [out.width, out.height];
  // one real frame so everything is initialised
  return true;
}

G.__ta = { fast: true, bypass: false, maxSamples: 3, outSize: null, cin: null, boot, sample, measure, crop, dump, ver: 1 };
G.__name = (f: unknown) => f;
install(proto2d);
install(protoOff);
installPath2D();
installSizes();
void raw;
void V;
void ({} as Screen);
