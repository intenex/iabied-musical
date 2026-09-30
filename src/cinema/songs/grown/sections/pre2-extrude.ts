import * as THREE from 'three';
import { loadFont } from './v2-atlas.ts';

/**
 * Real extruded 3D type without a font parser: each glyph is rasterised on a
 * canvas, traced with marching squares into closed outlines (holes found by
 * containment), simplified, and extruded with a bevel. Letters come back as
 * separate geometries laid out along a baseline, centred on the string, so
 * they can be animated one by one.
 */

interface Loop {
  pts: THREE.Vector2[];
  area: number;
}

export function traceLoops(alpha: Uint8ClampedArray, w: number, h: number, iso = 128): THREE.Vector2[][] {
  const v = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[(y * w + x) * 4 + 3]);
  // edge ids: horizontal edge (x,y)->(x+1,y) = 2*(y*w+x); vertical (x,y)->(x,y+1) = 2*(y*w+x)+1
  const pos = new Map<number, THREE.Vector2>();
  const adj = new Map<number, number[]>();
  const edgePt = (id: number) => {
    let p = pos.get(id);
    if (p) return p;
    const base = id >> 1;
    const x = base % w;
    const y = Math.floor(base / w);
    if ((id & 1) === 0) {
      const a = v(x, y), b = v(x + 1, y);
      const t = (iso - a) / (b - a || 1);
      p = new THREE.Vector2(x + t, y);
    } else {
      const a = v(x, y), b = v(x, y + 1);
      const t = (iso - a) / (b - a || 1);
      p = new THREE.Vector2(x, y + t);
    }
    pos.set(id, p);
    return p;
  };
  const link = (a: number, b: number) => {
    edgePt(a);
    edgePt(b);
    (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
    (adj.get(b) ?? adj.set(b, []).get(b)!).push(a);
  };
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const a = v(x, y) >= iso ? 1 : 0;
      const b = v(x + 1, y) >= iso ? 1 : 0;
      const c = v(x + 1, y + 1) >= iso ? 1 : 0;
      const d = v(x, y + 1) >= iso ? 1 : 0;
      const cs = a | (b << 1) | (c << 2) | (d << 3);
      if (cs === 0 || cs === 15) continue;
      const top = 2 * (y * w + x);
      const bottom = 2 * ((y + 1) * w + x);
      const left = 2 * (y * w + x) + 1;
      const right = 2 * (y * w + x + 1) + 1;
      const ctr = (v(x, y) + v(x + 1, y) + v(x + 1, y + 1) + v(x, y + 1)) / 4 >= iso;
      switch (cs) {
        case 1: case 14: link(top, left); break;
        case 2: case 13: link(top, right); break;
        case 3: case 12: link(left, right); break;
        case 4: case 11: link(right, bottom); break;
        case 6: case 9: link(top, bottom); break;
        case 7: case 8: link(left, bottom); break;
        case 5: if (ctr) { link(top, right); link(left, bottom); } else { link(top, left); link(right, bottom); } break;
        case 10: if (ctr) { link(top, left); link(right, bottom); } else { link(top, right); link(left, bottom); } break;
      }
    }
  const loops: THREE.Vector2[][] = [];
  const used = new Set<string>();
  const key = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  for (const [start, ns] of adj) {
    for (const n0 of ns) {
      if (used.has(key(start, n0))) continue;
      const loop: THREE.Vector2[] = [pos.get(start)!];
      used.add(key(start, n0));
      let prev = start;
      let cur = n0;
      let guard = 0;
      while (cur !== start && guard++ < 100000) {
        loop.push(pos.get(cur)!);
        const nn = adj.get(cur)!;
        let next = -1;
        for (const cand of nn) {
          if (cand === prev) continue;
          if (used.has(key(cur, cand))) continue;
          next = cand;
          break;
        }
        if (next < 0) break;
        used.add(key(cur, next));
        prev = cur;
        cur = next;
      }
      if (loop.length > 6) loops.push(loop);
    }
  }
  return loops;
}

function simplify(pts: THREE.Vector2[], eps: number): THREE.Vector2[] {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let md = 0;
    let mi = -1;
    const A = pts[a], B = pts[b];
    const dx = B.x - A.x, dy = B.y - A.y;
    const L = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i].x - A.x) * dy - (pts[i].y - A.y) * dx) / L;
      if (d > md) {
        md = d;
        mi = i;
      }
    }
    if (md > eps && mi > 0) {
      keep[mi] = 1;
      stack.push([a, mi], [mi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Douglas-Peucker on a closed loop: split at the point farthest from the start */
function simplifyLoop(l: THREE.Vector2[], eps: number) {
  let far = 0;
  let fd = -1;
  for (let i = 1; i < l.length; i++) {
    const d = l[i].distanceToSquared(l[0]);
    if (d > fd) {
      fd = d;
      far = i;
    }
  }
  const a = simplify(l.slice(0, far + 1), eps);
  const b = simplify([...l.slice(far), l[0]], eps);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

function area(p: THREE.Vector2[]) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}
function inside(pt: THREE.Vector2, poly: THREE.Vector2[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

export interface ExtrudedGlyph {
  char: string;
  geo: THREE.BufferGeometry;
  /** resting x (centre of the glyph) along the line, world units */
  x: number;
  width: number;
}

export interface ExtrudeOpts {
  family?: string;
  url?: string;
  weight?: number;
  /** cap height in world units */
  size?: number;
  depth?: number;
  bevel?: number;
  letterSpacing?: number;
  px?: number;
}

const cache = new Map<string, { shapes: THREE.Shape[]; adv: number; bounds: [number, number] }>();

export async function extrudeText(str: string, o: ExtrudeOpts = {}): Promise<{ glyphs: ExtrudedGlyph[]; width: number }> {
  const family = o.family ?? 'P2Display';
  await loadFont(family, o.url ?? '/fonts/static/BigShoulders-900.ttf');
  const weight = o.weight ?? 900;
  await document.fonts.load(`${weight} 64px "${family}"`);
  const px = o.px ?? 220;
  const size = o.size ?? 1;
  const cap = px * 0.72;
  const k = size / cap;
  const depth = o.depth ?? size * 0.28;
  const bevel = o.bevel ?? size * 0.025;
  const cv = document.createElement('canvas');
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  const font = `${weight} ${px}px "${family}"`;
  c.font = font;
  const spacing = (o.letterSpacing ?? 0.02) * size;
  // layout by cumulative advances
  const xs: number[] = [];
  let x = 0;
  const advs: number[] = [];
  for (const ch of str) {
    c.font = font;
    const adv = c.measureText(ch).width * k;
    xs.push(x);
    advs.push(adv);
    x += adv + spacing;
  }
  const total = x - spacing;
  const glyphs: ExtrudedGlyph[] = [];
  let i = 0;
  for (const ch of str) {
    const x0 = xs[i];
    const adv = advs[i];
    i++;
    if (ch === ' ') continue;
    const ck = `${family}|${weight}|${px}|${size}|${ch}`;
    let g = cache.get(ck);
    if (!g) {
      c.font = font;
      const m = c.measureText(ch);
      const pad = 12;
      const W = Math.ceil(m.width + pad * 2 + px * 0.2);
      const H = Math.ceil(px * 1.35 + pad * 2);
      cv.width = W;
      cv.height = H;
      c.font = font;
      c.clearRect(0, 0, W, H);
      c.fillStyle = '#fff';
      c.textBaseline = 'alphabetic';
      const baseY = pad + px * 1.05;
      c.fillText(ch, pad, baseY);
      const img = c.getImageData(0, 0, W, H);
      const raw = traceLoops(img.data, W, H);
      const loops: Loop[] = raw
        .map((l) => simplifyLoop(l, 0.45))
        .filter((l) => l.length >= 3)
        .map((l) => {
          // canvas y-down -> world y-up, origin at the glyph's left baseline
          const pts = l.map((p) => new THREE.Vector2((p.x - pad) * k, (baseY - p.y) * k));
          return { pts, area: area(pts) };
        })
        .filter((l) => Math.abs(l.area) > 1e-5 * size * size);
      // outer loops are those not contained in an odd number of other loops
      const depthOf = loops.map((l) => loops.filter((o2) => o2 !== l && Math.abs(o2.area) > Math.abs(l.area) && inside(l.pts[0], o2.pts)).length);
      const shapes: THREE.Shape[] = [];
      loops.forEach((l, li) => {
        if (depthOf[li] % 2 !== 0) return;
        const pts = l.area < 0 ? [...l.pts].reverse() : l.pts;
        const sh = new THREE.Shape(pts);
        loops.forEach((h2, hi) => {
          if (depthOf[hi] !== depthOf[li] + 1) return;
          if (!inside(h2.pts[0], l.pts)) return;
          const hp = h2.area > 0 ? [...h2.pts].reverse() : h2.pts;
          sh.holes.push(new THREE.Path(hp));
        });
        shapes.push(sh);
      });
      g = { shapes, adv, bounds: [0, m.width * k] };
      cache.set(ck, g);
    }
    const geo = new THREE.ExtrudeGeometry(g.shapes, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.8,
      bevelSegments: 2,
      curveSegments: 1,
      steps: 1,
    });
    // centre each glyph on its own origin (x) and on the extrusion (z)
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const cx = (bb.min.x + bb.max.x) / 2;
    geo.translate(-cx, 0, -depth / 2);
    geo.computeVertexNormals();
    glyphs.push({ char: ch, geo, x: x0 + cx - total / 2, width: bb.max.x - bb.min.x });
  }
  return { glyphs, width: total };
}
