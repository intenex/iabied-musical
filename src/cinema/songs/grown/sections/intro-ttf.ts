import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * A minimal TrueType (glyf) reader -> THREE shapes -> real extruded,
 * bevelled 3D type. troika gives us flat SDF text; hero type needs mass
 * (sides that catch the lamp, bevels that glint, occlusion), so we read the
 * outlines straight from the static TTFs in /public/fonts/static.
 */

interface Pt {
  x: number;
  y: number;
  on: boolean;
}

export class TTF {
  unitsPerEm = 1000;
  ascender = 800;
  descender = -200;
  private dv: DataView;
  private tables = new Map<string, { off: number; len: number }>();
  private loca: number[] = [];
  private cmap = new Map<number, number>();
  private adv: number[] = [];
  private numH = 0;
  private kern = new Map<number, number>();

  constructor(buf: ArrayBuffer) {
    this.dv = new DataView(buf);
    const dv = this.dv;
    const n = dv.getUint16(4);
    for (let i = 0; i < n; i++) {
      const o = 12 + i * 16;
      const tag = String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
      this.tables.set(tag, { off: dv.getUint32(o + 8), len: dv.getUint32(o + 12) });
    }
    const head = this.tables.get('head')!.off;
    this.unitsPerEm = dv.getUint16(head + 18);
    const locFmt = dv.getInt16(head + 50);
    const hhea = this.tables.get('hhea')!.off;
    this.ascender = dv.getInt16(hhea + 4);
    this.descender = dv.getInt16(hhea + 6);
    this.numH = dv.getUint16(hhea + 34);
    const maxp = this.tables.get('maxp')!.off;
    const numGlyphs = dv.getUint16(maxp + 4);
    const loca = this.tables.get('loca')!.off;
    for (let i = 0; i <= numGlyphs; i++) this.loca.push(locFmt === 0 ? dv.getUint16(loca + i * 2) * 2 : dv.getUint32(loca + i * 4));
    const hmtx = this.tables.get('hmtx')!.off;
    for (let i = 0; i < numGlyphs; i++) {
      const j = Math.min(i, this.numH - 1);
      this.adv.push(dv.getUint16(hmtx + j * 4));
    }
    this.readCmap();
    this.readKern();
  }

  private readCmap() {
    const dv = this.dv;
    const base = this.tables.get('cmap')!.off;
    const nt = dv.getUint16(base + 2);
    let best = -1;
    let fmtBest = 0;
    for (let i = 0; i < nt; i++) {
      const pid = dv.getUint16(base + 4 + i * 8);
      const eid = dv.getUint16(base + 6 + i * 8);
      const off = dv.getUint32(base + 8 + i * 8);
      const fmt = dv.getUint16(base + off);
      if ((pid === 3 && (eid === 1 || eid === 10)) || pid === 0) {
        if (fmt === 12 || (fmt === 4 && fmtBest !== 12)) {
          best = base + off;
          fmtBest = fmt;
        }
      }
    }
    if (best < 0) return;
    if (fmtBest === 4) {
      const segX2 = dv.getUint16(best + 6);
      const ends = best + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const ranges = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = dv.getUint16(ends + s * 2);
        const start = dv.getUint16(starts + s * 2);
        const delta = dv.getInt16(deltas + s * 2);
        const ro = dv.getUint16(ranges + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g: number;
          if (ro === 0) g = (c + delta) & 0xffff;
          else {
            const addr = ranges + s * 2 + ro + (c - start) * 2;
            g = dv.getUint16(addr);
            if (g !== 0) g = (g + delta) & 0xffff;
          }
          this.cmap.set(c, g);
        }
      }
    } else {
      const ng = dv.getUint32(best + 12);
      for (let i = 0; i < ng; i++) {
        const o = best + 16 + i * 12;
        const s = dv.getUint32(o);
        const e = dv.getUint32(o + 4);
        const g = dv.getUint32(o + 8);
        for (let c = s; c <= e; c++) this.cmap.set(c, g + (c - s));
      }
    }
  }

  /** pair kerning from GPOS PairPos format 1 / 2 (lookup type 2), best effort */
  private readKern() {
    const t = this.tables.get('GPOS');
    if (!t) return;
    try {
      const dv = this.dv;
      const g = t.off;
      const lookupList = g + dv.getUint16(g + 8);
      const nl = dv.getUint16(lookupList);
      for (let li = 0; li < nl; li++) {
        const lk = lookupList + dv.getUint16(lookupList + 2 + li * 2);
        let type = dv.getUint16(lk);
        const nsub = dv.getUint16(lk + 4);
        for (let si = 0; si < nsub; si++) {
          let st = lk + dv.getUint16(lk + 6 + si * 2);
          if (type === 9) {
            // extension
            const et = dv.getUint16(st + 2);
            if (et !== 2) continue;
            st = st + dv.getUint32(st + 4);
          } else if (type !== 2) continue;
          this.readPairPos(st);
        }
      }
    } catch {
      /* no kerning */
    }
  }

  private coverage(off: number): number[] {
    const dv = this.dv;
    const fmt = dv.getUint16(off);
    const out: number[] = [];
    if (fmt === 1) {
      const n = dv.getUint16(off + 2);
      for (let i = 0; i < n; i++) out.push(dv.getUint16(off + 4 + i * 2));
    } else {
      const n = dv.getUint16(off + 2);
      for (let i = 0; i < n; i++) {
        const s = dv.getUint16(off + 4 + i * 6);
        const e = dv.getUint16(off + 6 + i * 6);
        for (let gi = s; gi <= e; gi++) out.push(gi);
      }
    }
    return out;
  }

  private classDef(off: number): Map<number, number> {
    const dv = this.dv;
    const m = new Map<number, number>();
    const fmt = dv.getUint16(off);
    if (fmt === 1) {
      const s = dv.getUint16(off + 2);
      const n = dv.getUint16(off + 4);
      for (let i = 0; i < n; i++) m.set(s + i, dv.getUint16(off + 6 + i * 2));
    } else {
      const n = dv.getUint16(off + 2);
      for (let i = 0; i < n; i++) {
        const s = dv.getUint16(off + 4 + i * 6);
        const e = dv.getUint16(off + 6 + i * 6);
        const c = dv.getUint16(off + 8 + i * 6);
        for (let gi = s; gi <= e; gi++) m.set(gi, c);
      }
    }
    return m;
  }

  private readPairPos(st: number) {
    const dv = this.dv;
    const fmt = dv.getUint16(st);
    const cov = this.coverage(st + dv.getUint16(st + 2));
    const vf1 = dv.getUint16(st + 4);
    const vf2 = dv.getUint16(st + 6);
    const size = (vf: number) => {
      let n = 0;
      for (let b = 0; b < 8; b++) if (vf & (1 << b)) n++;
      return n * 2;
    };
    const s1 = size(vf1);
    const s2 = size(vf2);
    // x advance is bit 2; its position in the record
    const xAdvOff = (vf: number) => {
      if (!(vf & 4)) return -1;
      let o = 0;
      if (vf & 1) o += 2;
      if (vf & 2) o += 2;
      return o;
    };
    const xo = xAdvOff(vf1);
    if (xo < 0) return;
    if (fmt === 1) {
      const nsets = dv.getUint16(st + 8);
      for (let i = 0; i < nsets && i < cov.length; i++) {
        const ps = st + dv.getUint16(st + 10 + i * 2);
        const n = dv.getUint16(ps);
        for (let j = 0; j < n; j++) {
          const r = ps + 2 + j * (2 + s1 + s2);
          const second = dv.getUint16(r);
          const v = dv.getInt16(r + 2 + xo);
          const key = cov[i] * 65536 + second;
          if (!this.kern.has(key)) this.kern.set(key, v);
        }
      }
    } else if (fmt === 2) {
      const cd1 = this.classDef(st + dv.getUint16(st + 8));
      const cd2 = this.classDef(st + dv.getUint16(st + 10));
      const c1n = dv.getUint16(st + 12);
      const c2n = dv.getUint16(st + 14);
      const rec = s1 + s2;
      const firsts = new Set(cov);
      const byClass2 = new Map<number, number[]>();
      for (const [gi, c] of cd2) {
        if (!byClass2.has(c)) byClass2.set(c, []);
        byClass2.get(c)!.push(gi);
      }
      // only cache pairs for glyphs we care about (ASCII)
      const want = new Set<number>();
      for (let c = 32; c < 127; c++) {
        const gi = this.cmap.get(c);
        if (gi !== undefined) want.add(gi);
      }
      for (const a of firsts) {
        if (!want.has(a)) continue;
        const c1 = cd1.get(a) ?? 0;
        if (c1 >= c1n) continue;
        for (const b of want) {
          const c2 = cd2.get(b) ?? 0;
          if (c2 >= c2n) continue;
          const v = dv.getInt16(st + 16 + (c1 * c2n + c2) * rec + xo);
          if (v === 0) continue;
          const key = a * 65536 + b;
          if (!this.kern.has(key)) this.kern.set(key, v);
        }
      }
    }
  }

  glyphIndex(ch: string) {
    return this.cmap.get(ch.codePointAt(0)!) ?? 0;
  }
  advance(gi: number) {
    return this.adv[gi] ?? this.unitsPerEm * 0.5;
  }
  kerning(a: number, b: number) {
    return this.kern.get(a * 65536 + b) ?? 0;
  }

  /** contours of a glyph in font units (composites resolved) */
  contours(gi: number, depth = 0): Pt[][] {
    const dv = this.dv;
    const glyf = this.tables.get('glyf')!.off;
    const o = glyf + this.loca[gi];
    if (this.loca[gi + 1] === this.loca[gi]) return [];
    const nc = dv.getInt16(o);
    if (nc < 0) {
      if (depth > 4) return [];
      // composite
      const out: Pt[][] = [];
      let p = o + 10;
      for (;;) {
        const flags = dv.getUint16(p);
        const cgi = dv.getUint16(p + 2);
        p += 4;
        let dx = 0;
        let dy = 0;
        if (flags & 1) {
          dx = dv.getInt16(p);
          dy = dv.getInt16(p + 2);
          p += 4;
        } else {
          dx = dv.getInt8(p);
          dy = dv.getInt8(p + 1);
          p += 2;
        }
        let a = 1,
          b = 0,
          c = 0,
          d = 1;
        const f2 = (q: number) => dv.getInt16(q) / 16384;
        if (flags & 8) {
          a = d = f2(p);
          p += 2;
        } else if (flags & 0x40) {
          a = f2(p);
          d = f2(p + 2);
          p += 4;
        } else if (flags & 0x80) {
          a = f2(p);
          b = f2(p + 2);
          c = f2(p + 4);
          d = f2(p + 6);
          p += 8;
        }
        for (const ct of this.contours(cgi, depth + 1)) out.push(ct.map((q) => ({ x: a * q.x + c * q.y + dx, y: b * q.x + d * q.y + dy, on: q.on })));
        if (!(flags & 0x20)) break;
      }
      return out;
    }
    const ends: number[] = [];
    for (let i = 0; i < nc; i++) ends.push(dv.getUint16(o + 10 + i * 2));
    const np = nc ? ends[nc - 1] + 1 : 0;
    let p = o + 10 + nc * 2;
    const il = dv.getUint16(p);
    p += 2 + il;
    const flags: number[] = [];
    while (flags.length < np) {
      const f = dv.getUint8(p++);
      flags.push(f);
      if (f & 8) {
        let r = dv.getUint8(p++);
        while (r-- > 0) flags.push(f);
      }
    }
    const xs: number[] = [];
    let x = 0;
    for (let i = 0; i < np; i++) {
      const f = flags[i];
      if (f & 2) {
        const dx = dv.getUint8(p++);
        x += f & 16 ? dx : -dx;
      } else if (!(f & 16)) {
        x += dv.getInt16(p);
        p += 2;
      }
      xs.push(x);
    }
    const ys: number[] = [];
    let y = 0;
    for (let i = 0; i < np; i++) {
      const f = flags[i];
      if (f & 4) {
        const dy = dv.getUint8(p++);
        y += f & 32 ? dy : -dy;
      } else if (!(f & 32)) {
        y += dv.getInt16(p);
        p += 2;
      }
      ys.push(y);
    }
    const out: Pt[][] = [];
    let s = 0;
    for (const e of ends) {
      const ct: Pt[] = [];
      for (let i = s; i <= e; i++) ct.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
      out.push(ct);
      s = e + 1;
    }
    return out;
  }
}

const fontCache = new Map<string, Promise<TTF>>();
export function loadTTF(url: string) {
  let p = fontCache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => new TTF(b));
    fontCache.set(url, p);
  }
  return p;
}

export const TTF_URL = {
  display: '/fonts/static/BigShoulders-900.ttf',
  display700: '/fonts/static/BigShoulders-700.ttf',
  serif: '/fonts/static/Fraunces-300.ttf',
  serifBold: '/fonts/static/Fraunces-700.ttf',
  serifItalic: '/fonts/static/Fraunces-300i.ttf',
  mono: '/fonts/static/MartianMono-500.ttf',
} as const;

function contourToPath(path: THREE.ShapePath, ct: Pt[], s: number, ox: number, oy: number) {
  if (ct.length < 2) return;
  // rotate so we start on an on-curve point
  let start = ct.findIndex((p) => p.on);
  let pts = ct;
  if (start < 0) {
    // all off-curve: synthesize a midpoint start
    const m = { x: (ct[0].x + ct[1].x) / 2, y: (ct[0].y + ct[1].y) / 2, on: true };
    pts = [m, ...ct.slice(1), ct[0]];
    start = 0;
  } else pts = [...ct.slice(start), ...ct.slice(0, start)];
  const X = (p: Pt) => ox + p.x * s;
  const Y = (p: Pt) => oy + p.y * s;
  path.moveTo(X(pts[0]), Y(pts[0]));
  const n = pts.length;
  let i = 1;
  while (i <= n) {
    const p = pts[i % n];
    if (p.on) {
      path.lineTo(X(p), Y(p));
      i++;
    } else {
      const nx = pts[(i + 1) % n];
      if (nx.on) {
        path.quadraticCurveTo(X(p), Y(p), X(nx), Y(nx));
        i += 2;
      } else {
        const mx = (p.x + nx.x) / 2;
        const my = (p.y + nx.y) / 2;
        path.quadraticCurveTo(X(p), Y(p), ox + mx * s, oy + my * s);
        i += 1;
      }
    }
  }
}

export interface ExtrudedGlyph {
  char: string;
  geo: THREE.BufferGeometry;
  /** pen position (left of advance) in text units */
  x: number;
  /** advance width */
  adv: number;
  /** bbox centre (local geometry is centred on it) */
  center: THREE.Vector3;
  size: THREE.Vector3;
}

export interface ExtrudeOpts {
  size?: number;
  depth?: number;
  bevel?: number;
  bevelSegments?: number;
  curveSegments?: number;
  letterSpacing?: number;
  /** centre each glyph geometry on its own bbox (for per-letter animation) */
  centerGlyphs?: boolean;
  /**
   * The film in Japanese or Chinese: a face that draws what this font has no glyph for (heroes/blocktype.ts `loadTTF`,
   * whose TTF lends the language's 3D face: shapes and advances in ems, an em standing on the cap band). Unset (English,
   * and `?titlecjk=0`): nothing changes.
   */
  lend?: LendFace;
  /** a lent character's em, as a fraction of `size` (the Latin face's cap height, so a lent em is as tall as a cap) */
  lendCap?: number;
  /** letter spacing between lent characters, as a fraction of `size` (default: `letterSpacing`) */
  lendSpacing?: number;
  /** advance of a line-final CJK comma or stop, in ems (its ink sits in the left half: a full em would pull the line off centre) */
  lendTrail?: number;
}

/** what extrudeText borrows for characters its font doesn't have (heroes/blocktype.ts TTF fits: `shapes`, `adv`) */
export interface LendFace {
  shapes(ch: string): THREE.Shape[];
  adv(ch: string): number;
}

/** CJK punctuation that may hang half-width at the end of a line */
const CJK_TRAIL = /[、。，．,.]/;

/** scale a shape's points in place (each point once: curves may share them) */
function scaleShapes(shapes: THREE.Shape[], k: number) {
  const seen = new Set<THREE.Vector2>();
  const visit = (p: THREE.Path) => {
    for (const c of p.curves as unknown as Record<string, unknown>[])
      for (const v of Object.values(c))
        if (v instanceof THREE.Vector2 && !seen.has(v)) {
          seen.add(v);
          v.multiplyScalar(k);
        }
  };
  for (const s of shapes) {
    visit(s);
    s.holes.forEach(visit);
  }
}

/**
 * Extrude a string. Returns per-glyph geometries plus the laid-out width.
 * Units: `size` = em height. Baseline at y = 0, front face at z = depth/2.
 */
export function extrudeText(font: TTF, str: string, o: ExtrudeOpts = {}) {
  const size = o.size ?? 1;
  const s = size / font.unitsPerEm;
  const depth = o.depth ?? size * 0.2;
  const bevel = o.bevel ?? size * 0.02;
  const glyphs: ExtrudedGlyph[] = [];
  let pen = 0;
  let prev = -1;
  let lastSp = (o.letterSpacing ?? 0) * size;
  const chars = [...str];
  for (let ci = 0; ci < chars.length; ci++) {
    const ch = chars[ci];
    const gi = font.glyphIndex(ch);
    if (o.lend && gi === 0 && ch !== ' ') {
      // a character this font hasn't got, from the language's face: an em of it is `lendCap` of the size (a cap tall)
      const em = size * (o.lendCap ?? 1);
      let adv = o.lend.adv(ch) * em;
      if (ci === chars.length - 1 && CJK_TRAIL.test(ch)) adv *= o.lendTrail ?? 1;
      const shapes = o.lend.shapes(ch);
      scaleShapes(shapes, em);
      if (shapes.length) {
        let geo: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shapes, {
          depth: Math.max(1e-4, depth - 2 * bevel),
          bevelEnabled: bevel > 0,
          bevelThickness: bevel,
          bevelSize: bevel * 0.8,
          bevelOffset: -bevel * 0.8,
          bevelSegments: o.bevelSegments ?? 3,
          curveSegments: o.curveSegments ?? 8,
        });
        geo.translate(0, 0, -(depth - 2 * bevel) / 2);
        geo.computeBoundingBox();
        const bb = geo.boundingBox!;
        const center = bb.getCenter(new THREE.Vector3());
        const sz = bb.getSize(new THREE.Vector3());
        if (o.centerGlyphs) geo.translate(-center.x, -center.y, 0);
        geo = toCreasedNormals(geo, Math.PI / 5);
        glyphs.push({ char: ch, geo, x: pen, adv, center: new THREE.Vector3(pen + center.x, center.y, 0), size: sz });
      }
      lastSp = (o.lendSpacing ?? o.letterSpacing ?? 0) * size;
      pen += adv + lastSp;
      prev = -1;
      continue;
    }
    if (prev >= 0) pen += font.kerning(prev, gi) * s;
    const adv = font.advance(gi) * s;
    const cts = font.contours(gi);
    if (cts.length && ch !== ' ') {
      const path = new THREE.ShapePath();
      for (const ct of cts) contourToPath(path, ct, s, 0, 0);
      // holes are found by containment (three r18x)
      const shapes = path.toShapes();
      let geo: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shapes, {
        depth: Math.max(1e-4, depth - 2 * bevel),
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel * 0.8,
        bevelOffset: -bevel * 0.8,
        bevelSegments: o.bevelSegments ?? 3,
        curveSegments: o.curveSegments ?? 8,
      });
      geo.translate(0, 0, -(depth - 2 * bevel) / 2);
      geo.computeBoundingBox();
      const bb = geo.boundingBox!;
      const center = bb.getCenter(new THREE.Vector3());
      const sz = bb.getSize(new THREE.Vector3());
      if (o.centerGlyphs) geo.translate(-center.x, -center.y, 0);
      geo = toCreasedNormals(geo, Math.PI / 5);
      glyphs.push({ char: ch, geo, x: pen, adv, center: new THREE.Vector3(pen + center.x, center.y, 0), size: sz });
    }
    lastSp = (o.letterSpacing ?? 0) * size;
    pen += adv + lastSp;
    prev = gi;
  }
  return { glyphs, width: pen - lastSp, capHeight: size * 0.72 };
}
