/**
 * THE DIGITAL CITY'S STREET GRAPH, and the navigator that drives on it
 * (verse 3; book Ch. 3, "imagine you're training an AI to navigate the
 * streets of a digital city").
 *
 * Nothing here is keyframed by hand. The city is a jittered street grid
 * (seeded), some streets removed so blocks merge, and the pawn's routes are
 * computed: A* on the intersections (Euclidean heuristic). A ROUND is
 * simulated the way the book tells it: the navigator plans with its map,
 * drives, discovers a closed road only when it bumps into it, backs up to
 * the last intersection, replans around it, and when ordinary streets keep
 * failing it TRIES IT WEIRD: it lets itself consider the unusual edges (a
 * narrow alley cut through a block) that its normal plans ignore.
 *
 * Pure data (no THREE, no DOM), so it can be tested headless:
 *   npx tsx src/cinema/songs/gohard/sections/v3-graph.ts
 */

export interface Node {
  x: number;
  z: number;
  i: number;
  j: number;
}
export interface Edge {
  a: number;
  b: number;
  len: number;
  /** an unusual passage (an alley through a block): ignored until the navigator tries it weird */
  weird: boolean;
  /** cell the alley cuts through (weird edges only) */
  cell?: [number, number];
}

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface CityOpts {
  seed: number;
  /** cells across (x) and deep (z) */
  nx: number;
  nz: number;
  cell: number;
  /** node position jitter (fraction of a cell) */
  jitter?: number;
  /** fraction of interior streets removed (merged blocks) */
  merge?: number;
  /** nodes that must stay well connected (start, goal) */
  keep?: [number, number][];
}

export class CityGraph {
  readonly nodes: Node[] = [];
  readonly edges: Edge[] = [];
  readonly adj: number[][] = [];
  /** removed street segments (between nodes; the blocks on both sides merge) */
  readonly removed: { a: number; b: number }[] = [];
  readonly nx: number;
  readonly nz: number;
  readonly cell: number;
  constructor(readonly o: CityOpts) {
    const { nx, nz, cell } = o;
    this.nx = nx;
    this.nz = nz;
    this.cell = cell;
    const r = rng(o.seed);
    const jit = (o.jitter ?? 0.1) * cell;
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const edge = i === 0 || j === 0 || i === nx || j === nz;
        const k = edge ? 0.35 : 1;
        // a gentle warp so the grid reads hand-drawn, plus jitter
        const wx = Math.sin(j * 0.9 + o.seed) * 0.06 * cell;
        const wz = Math.sin(i * 0.7 + o.seed * 2) * 0.06 * cell;
        this.nodes.push({ x: (i - nx / 2) * cell + wx + (r() - 0.5) * 2 * jit * k, z: (j - nz / 2) * cell + wz + (r() - 0.5) * 2 * jit * k, i, j });
      }
    for (let n = 0; n < this.nodes.length; n++) this.adj.push([]);
    const keep = new Set((o.keep ?? []).map(([i, j]) => this.id(i, j)));
    const cand: [number, number][] = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        if (i < nx) cand.push([this.id(i, j), this.id(i + 1, j)]);
        if (j < nz) cand.push([this.id(i, j), this.id(i, j + 1)]);
      }
    const merge = o.merge ?? 0.1;
    for (const [a, b] of cand) {
      const A = this.nodes[a];
      const B = this.nodes[b];
      const interior = !((A.i === 0 && B.i === 0) || (A.i === nx && B.i === nx) || (A.j === 0 && B.j === 0) || (A.j === nz && B.j === nz));
      if (interior && !keep.has(a) && !keep.has(b) && r() < merge) {
        this.removed.push({ a, b });
        continue;
      }
      this.addEdge(a, b, false);
    }
    // removing streets must never strand an intersection: put back any that did
    for (let n = 0; n < this.nodes.length; n++)
      if (this.adj[n].length < 2) {
        const back = this.removed.findIndex((e) => e.a === n || e.b === n);
        if (back >= 0) {
          const e = this.removed.splice(back, 1)[0];
          this.addEdge(e.a, e.b, false);
        }
      }
  }
  id(i: number, j: number) {
    return j * (this.nx + 1) + i;
  }
  addEdge(a: number, b: number, weird: boolean, cell?: [number, number]) {
    const A = this.nodes[a];
    const B = this.nodes[b];
    const e: Edge = { a, b, len: Math.hypot(A.x - B.x, A.z - B.z), weird, cell };
    this.edges.push(e);
    const k = this.edges.length - 1;
    this.adj[a].push(k);
    this.adj[b].push(k);
    return k;
  }
  /** an alley through cell (ci, cj) along one diagonal: 0 = (i,j)->(i+1,j+1), 1 = (i+1,j)->(i,j+1) */
  addAlley(ci: number, cj: number, diag: 0 | 1) {
    const a = diag === 0 ? this.id(ci, cj) : this.id(ci + 1, cj);
    const b = diag === 0 ? this.id(ci + 1, cj + 1) : this.id(ci, cj + 1);
    return this.addEdge(a, b, true, [ci, cj]);
  }
  edgeBetween(a: number, b: number) {
    return this.adj[a].find((k) => {
      const e = this.edges[k];
      return (e.a === a && e.b === b) || (e.a === b && e.b === a);
    });
  }
  other(k: number, n: number) {
    const e = this.edges[k];
    return e.a === n ? e.b : e.a;
  }
  /** is the street between these two cells removed (the cells are one block)? */
  merged(a: number, b: number) {
    return this.removed.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
  }

  /**
   * A* from `from` to `to`. Closed edges are impassable; weird edges are only
   * considered when `weird` is true. Returns the node path, its cost, and the
   * order in which intersections were expanded (the "thinking" the film shows).
   */
  astar(from: number, to: number, closed: Set<number>, weird = false) {
    const N = this.nodes.length;
    const g = new Float64Array(N).fill(Infinity);
    const prev = new Int32Array(N).fill(-1);
    const done = new Uint8Array(N);
    const T = this.nodes[to];
    const h = (n: number) => Math.hypot(this.nodes[n].x - T.x, this.nodes[n].z - T.z);
    g[from] = 0;
    const open: number[] = [from];
    const visits: number[] = [];
    while (open.length) {
      let bi = 0;
      for (let q = 1; q < open.length; q++) if (g[open[q]] + h(open[q]) < g[open[bi]] + h(open[bi])) bi = q;
      const n = open.splice(bi, 1)[0];
      if (done[n]) continue;
      done[n] = 1;
      visits.push(n);
      if (n === to) break;
      for (const k of this.adj[n]) {
        if (closed.has(k)) continue;
        const e = this.edges[k];
        if (e.weird && !weird) continue;
        const m = this.other(k, n);
        const ng = g[n] + e.len;
        if (ng < g[m]) {
          g[m] = ng;
          prev[m] = n;
          open.push(m);
        }
      }
    }
    if (!isFinite(g[to])) return { path: [] as number[], cost: Infinity, visits };
    const path: number[] = [];
    for (let n = to; n >= 0; n = prev[n]) path.unshift(n);
    return { path, cost: g[to], visits };
  }

  /** every intersection within `limit` of `from` in breadth order (the search wave) */
  flood(from: number, closed: Set<number>, weird: boolean, limit: number) {
    const N = this.nodes.length;
    const g = new Float64Array(N).fill(Infinity);
    g[from] = 0;
    const open = [from];
    const order: { n: number; d: number }[] = [];
    const done = new Uint8Array(N);
    while (open.length) {
      let bi = 0;
      for (let q = 1; q < open.length; q++) if (g[open[q]] < g[open[bi]]) bi = q;
      const n = open.splice(bi, 1)[0];
      if (done[n]) continue;
      done[n] = 1;
      if (g[n] > limit) break;
      order.push({ n, d: g[n] });
      for (const k of this.adj[n]) {
        if (closed.has(k)) continue;
        const e = this.edges[k];
        if (e.weird && !weird) continue;
        const m = this.other(k, n);
        if (g[n] + e.len < g[m]) {
          g[m] = g[n] + e.len;
          open.push(m);
        }
      }
    }
    return order;
  }

  pathEdges(path: number[]) {
    const out: number[] = [];
    for (let q = 0; q + 1 < path.length; q++) out.push(this.edgeBetween(path[q], path[q + 1])!);
    return out;
  }
  pathLen(path: number[]) {
    return this.pathEdges(path).reduce((s, k) => s + this.edges[k].len, 0);
  }
  xy(n: number): [number, number] {
    return [this.nodes[n].x, this.nodes[n].z];
  }
}

// ---------------------------------------------------------------- the round with roadblocks
/**
 * The navigator's struggle, simulated (verse 3, "Hit a wall? Back up. Route
 * around it. Try it weird."). Starting at `start`, it plans to `goal` with
 * ordinary streets only. Road 1 is closed on its plan (`bump1At` of the way
 * there); it bumps, backs up to the intersection, replans around it; the new
 * plan's first street is closed too (road 2). Out of ordinary options nearby,
 * it tries it weird: an alley through the block beside it (added here, on
 * the cell between it and the goal), and gets through.
 */
export interface Struggle {
  /** first plan, ordinary streets */
  p0: number[];
  /** closed edge 1 (on p0) and the node where the pawn backs up to */
  e1: number;
  back1: number;
  /** the replan after road 1 */
  p1: number[];
  /** closed edge 2 (first edge of p1) */
  e2: number;
  /** the alley edge (weird) and the final plan that uses it */
  alley: number;
  p2: number[];
  /** search waves (for the "thinking" dots) */
  wave1: { n: number; d: number }[];
  wave2: { n: number; d: number }[];
}

export function simulateStruggle(G: CityGraph, start: number, goal: number, bumpFrac = 0.4): Struggle {
  const closed = new Set<number>();
  const p0 = G.astar(start, goal, closed, false).path;
  const e0 = G.pathEdges(p0);
  // road 1: the edge on p0 nearest bumpFrac of the way, never the first or the last
  const L = G.pathLen(p0);
  let acc = 0;
  let k1 = 1;
  for (let q = 0; q < e0.length; q++) {
    const mid = acc + G.edges[e0[q]].len / 2;
    if (mid >= bumpFrac * L) {
      k1 = Math.max(1, Math.min(e0.length - 2, q));
      break;
    }
    acc += G.edges[e0[q]].len;
  }
  const e1 = e0[k1];
  const back1 = p0[k1];
  closed.add(e1);
  const wave1 = G.flood(back1, closed, false, 2.6 * G.cell);
  const p1 = G.astar(back1, goal, closed, false).path;
  const e2 = G.edgeBetween(p1[0], p1[1])!;
  closed.add(e2);
  // the weird option: an alley through a cell touching back1, heading toward the goal
  const B = G.nodes[back1];
  const T = G.nodes[goal];
  const di = Math.sign(T.i - B.i) || 1;
  const dj = Math.sign(T.j - B.j) || 1;
  const ci = di > 0 ? B.i : B.i - 1;
  const cj = dj > 0 ? B.j : B.j - 1;
  const diag: 0 | 1 = di === dj ? 0 : 1;
  const alley = G.addAlley(ci, cj, diag);
  const wave2 = G.flood(back1, closed, true, 2.6 * G.cell);
  const p2 = G.astar(back1, goal, closed, true).path;
  return { p0, e1, back1, p1, e2, alley, p2, wave1, wave2 };
}

// headless check
if (typeof window === 'undefined' && typeof process !== 'undefined' && process.argv[1]?.endsWith('v3-graph.ts')) {
  for (const seed of [3, 7, 11, 19]) {
    const G = new CityGraph({ seed, nx: 8, nz: 6, cell: 1, keep: [[1, 4], [6, 2]] });
    const S = G.id(1, 4);
    const T = G.id(6, 2);
    const s = simulateStruggle(G, S, T, 0.42);
    const usesAlley = G.pathEdges(s.p2).includes(s.alley);
    console.log(`seed ${seed}: removed ${G.removed.length}, p0 ${s.p0.length - 1} edges (${G.pathLen(s.p0).toFixed(2)}), e1 at node ${s.back1}, p1 ${s.p1.length - 1}, p2 ${s.p2.length - 1} (${G.pathLen(s.p2).toFixed(2)}) alley used: ${usesAlley}, ordinary detour would be ${G.astar(s.back1, T, new Set([s.e1, s.e2]), false).cost.toFixed(2)}`);
  }
}
