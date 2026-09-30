import { rng } from './math.ts';

// GLOW growth: space-colonization branching (Runions et al. 2007), precomputed
// once with a seed and stored with per-node birth order. Rendering is a pure
// function of a progress value, so growth is seekable and deterministic.

export interface GrowthNode {
  x: number;
  y: number;
  parent: number;
  /** normalized birth time 0..1 */
  birth: number;
  /** pipe-model thickness (descendant count based) */
  thick: number;
  depth: number;
}

export interface GrowthOptions {
  seed: number;
  /** attractor sampler: return points (x,y) in design units */
  attractors: { x: number; y: number }[];
  roots: { x: number; y: number }[];
  step?: number;
  influence?: number;
  kill?: number;
  maxIter?: number;
  maxNodes?: number;
  jitter?: number;
}

export class Growth {
  nodes: GrowthNode[] = [];
  maxThick = 1;
  iterations = 0;

  constructor(o: GrowthOptions) {
    const R = rng(o.seed);
    const step = o.step ?? 8;
    const infl = o.influence ?? 90;
    const kill = o.kill ?? step * 1.5;
    const maxIter = o.maxIter ?? 400;
    const maxNodes = o.maxNodes ?? 30000;
    const jitter = o.jitter ?? 0.35;
    const cell = infl;
    const grid = new Map<number, number[]>();
    const key = (x: number, y: number) => ((Math.floor(x / cell) + 4096) << 13) ^ (Math.floor(y / cell) + 4096);
    const nodesX: number[] = [];
    const nodesY: number[] = [];
    const parent: number[] = [];
    const iter: number[] = [];
    const depth: number[] = [];
    const addNode = (x: number, y: number, p: number, it: number) => {
      const id = nodesX.length;
      nodesX.push(x);
      nodesY.push(y);
      parent.push(p);
      iter.push(it);
      depth.push(p >= 0 ? depth[p] + 1 : 0);
      const k = key(x, y);
      let arr = grid.get(k);
      if (!arr) grid.set(k, (arr = []));
      arr.push(id);
      return id;
    };
    for (const r of o.roots) addNode(r.x, r.y, -1, 0);
    let ax = o.attractors.map((a) => a.x);
    let ay = o.attractors.map((a) => a.y);
    let alive = new Uint8Array(ax.length).fill(1);
    let it = 0;
    for (; it < maxIter; it++) {
      const dirX = new Map<number, number>();
      const dirY = new Map<number, number>();
      const cnt = new Map<number, number>();
      let any = false;
      for (let a = 0; a < ax.length; a++) {
        if (!alive[a]) continue;
        const x = ax[a],
          y = ay[a];
        const gx = Math.floor(x / cell),
          gy = Math.floor(y / cell);
        let best = -1;
        let bd = infl * infl;
        for (let dx = -1; dx <= 1; dx++)
          for (let dy = -1; dy <= 1; dy++) {
            const arr = grid.get(((gx + dx + 4096) << 13) ^ (gy + dy + 4096));
            if (!arr) continue;
            for (const n of arr) {
              const ddx = nodesX[n] - x,
                ddy = nodesY[n] - y;
              const d = ddx * ddx + ddy * ddy;
              if (d < bd) {
                bd = d;
                best = n;
              }
            }
          }
        if (best < 0) continue;
        if (bd < kill * kill) {
          alive[a] = 0;
          continue;
        }
        any = true;
        const d = Math.sqrt(bd);
        dirX.set(best, (dirX.get(best) ?? 0) + (x - nodesX[best]) / d);
        dirY.set(best, (dirY.get(best) ?? 0) + (y - nodesY[best]) / d);
        cnt.set(best, (cnt.get(best) ?? 0) + 1);
      }
      if (!any) break;
      for (const [n, sx] of dirX) {
        let dx = sx + (R.next() - 0.5) * jitter * (cnt.get(n) ?? 1);
        let dy = dirY.get(n)! + (R.next() - 0.5) * jitter * (cnt.get(n) ?? 1);
        const l = Math.hypot(dx, dy) || 1;
        dx /= l;
        dy /= l;
        addNode(nodesX[n] + dx * step, nodesY[n] + dy * step, n, it + 1);
        if (nodesX.length >= maxNodes) break;
      }
      if (nodesX.length >= maxNodes) break;
    }
    this.iterations = it + 1;
    // pipe model thickness: accumulate descendants
    const N = nodesX.length;
    const desc = new Float32Array(N).fill(1);
    for (let i = N - 1; i >= 0; i--) if (parent[i] >= 0) desc[parent[i]] += desc[i];
    let maxT = 1;
    for (let i = 0; i < N; i++) maxT = Math.max(maxT, Math.sqrt(desc[i]));
    this.maxThick = maxT;
    for (let i = 0; i < N; i++) {
      this.nodes.push({
        x: nodesX[i],
        y: nodesY[i],
        parent: parent[i],
        birth: iter[i] / this.iterations,
        thick: Math.sqrt(desc[i]) / maxT,
        depth: depth[i],
      });
    }
  }

  /**
   * Draw the growth at progress g (0..1). Segments are bucketed by width to
   * batch strokes. `widthFn(thick, age)` returns a line width in design units.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    g: number,
    opts: {
      color: string;
      widthFn: (thick: number, age: number) => number;
      alpha?: number;
      buckets?: number;
      transform?: (x: number, y: number) => [number, number];
    },
  ) {
    if (g <= 0) return;
    const B = opts.buckets ?? 8;
    const paths: Path2D[] = Array.from({ length: B }, () => new Path2D());
    const widths = new Float32Array(B);
    const tr = opts.transform;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.parent < 0 || n.birth > g) continue;
      const p = this.nodes[n.parent];
      const age = g - n.birth;
      const w = opts.widthFn(n.thick, age);
      if (w <= 0.01) continue;
      const b = Math.min(B - 1, Math.floor(n.thick * B));
      widths[b] = Math.max(widths[b], w);
      // tip interpolation: the newest segment extends smoothly
      const iterSpan = 1 / Math.max(1, this.iterations);
      const f = Math.min(1, age / iterSpan);
      let x1 = p.x + (n.x - p.x) * f;
      let y1 = p.y + (n.y - p.y) * f;
      let x0 = p.x;
      let y0 = p.y;
      if (tr) {
        [x0, y0] = tr(x0, y0);
        [x1, y1] = tr(x1, y1);
      }
      paths[b].moveTo(x0, y0);
      paths[b].lineTo(x1, y1);
    }
    ctx.save();
    ctx.strokeStyle = opts.color;
    ctx.globalAlpha *= opts.alpha ?? 1;
    ctx.lineCap = 'round';
    for (let b = 0; b < B; b++) {
      if (widths[b] <= 0) continue;
      ctx.lineWidth = widths[b];
      ctx.stroke(paths[b]);
    }
    ctx.restore();
  }

  /** active growth tips at progress g (for sparks) */
  tips(g: number, window = 0.02): GrowthNode[] {
    const out: GrowthNode[] = [];
    for (const n of this.nodes) if (n.birth <= g && n.birth > g - window) out.push(n);
    return out;
  }
}

/** sample attractors uniformly within a rect, optionally masked */
export function rectAttractors(
  seed: number,
  n: number,
  x: number,
  y: number,
  w: number,
  h: number,
  mask?: (x: number, y: number) => boolean,
) {
  const R = rng(seed);
  const pts: { x: number; y: number }[] = [];
  let guard = 0;
  while (pts.length < n && guard++ < n * 30) {
    const px = x + R.next() * w;
    const py = y + R.next() * h;
    if (!mask || mask(px, py)) pts.push({ x: px, y: py });
  }
  return pts;
}
