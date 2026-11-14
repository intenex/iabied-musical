import * as THREE from 'three';
import type { GeoData } from './sculpt.ts';
import type { CharId } from './rig.ts';

/**
 * DESIGNER TOY · BAKING: every sculpted piece is meshed ONCE per page in a pool
 * of Web Workers (worker.ts) and cached; characters share the geometry. Falls
 * back to the main thread when workers are unavailable.
 */

interface Job {
  char: CharId;
  piece: string;
  resolve: (d: GeoData) => void;
  reject: (e: unknown) => void;
}
const queue: Job[] = [];
const idle: Worker[] = [];
const pending = new Map<number, Job>();
let alive = 0;
let nextId = 1;
let broken = false;

const poolSize = () => Math.max(2, Math.min(10, (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4) - 1));

function spawn(): Worker | null {
  if (broken || typeof Worker === 'undefined') return null;
  try {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    alive++;
    w.onmessage = (e: MessageEvent<{ id: number; data?: GeoData; error?: string }>) => {
      const jb = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (jb) {
        if (e.data.data) jb.resolve(e.data.data);
        else jb.reject(new Error(e.data.error));
      }
      idle.push(w);
      pump();
    };
    w.onerror = (e) => {
      console.warn('[look-toy] worker failed, meshing on the main thread', e.message);
      broken = true;
      for (const [id, jb] of pending) {
        pending.delete(id);
        queue.unshift(jb);
      }
      pump();
    };
    return w;
  } catch {
    broken = true;
    return null;
  }
}

async function runLocal(jb: Job) {
  try {
    const { buildPiece } = await import('./sculpt.ts');
    jb.resolve(buildPiece(jb.char, jb.piece));
  } catch (e) {
    jb.reject(e);
  }
}

function pump() {
  while (queue.length) {
    if (broken) {
      void runLocal(queue.shift()!);
      continue;
    }
    let w = idle.pop();
    if (!w && alive < poolSize()) w = spawn() ?? undefined;
    if (!w) {
      if (broken) continue;
      break;
    }
    const jb = queue.shift()!;
    const id = nextId++;
    pending.set(id, jb);
    // r3:lips: the page's query goes with the job, so a sculpt's look-dev switch (`&toyoff=`) reaches the worker (face-rig.ts sculptOn)
    w.postMessage({ id, char: jb.char, piece: jb.piece, q: typeof location !== 'undefined' ? location.search : '' });
  }
  if (!queue.length && !pending.size) {
    setTimeout(() => {
      if (queue.length || pending.size) return;
      for (const w of idle) w.terminate();
      alive -= idle.length;
      idle.length = 0;
    }, 3000);
  }
}

const COST: Record<string, number> = { head: 10, outer: 9, hair: 8, top: 6, legs: 4, arms: 3, shoes: 2, soles: 1, neck: 1, hand: 3, lidU: 2, lidD: 2, lash: 2, brow: 1 };
const cache = new Map<string, Promise<THREE.BufferGeometry>>();

function toGeometry(d: GeoData) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(d.attrs)) g.setAttribute(name, new THREE.BufferAttribute(a.array, a.itemSize));
  g.setIndex(new THREE.BufferAttribute(d.index, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** the baked geometry of one piece (cached per page) */
export function piece(char: CharId, name: string): Promise<THREE.BufferGeometry> {
  const key = `${char}/${name}`;
  let p = cache.get(key);
  if (!p) {
    p = new Promise<GeoData>((resolve, reject) => {
      queue.push({ char, piece: name, resolve, reject });
      const c = (j: Job) => COST[j.piece.split(':')[0]] ?? 2;
      queue.sort((a, b) => c(b) - c(a));
      queueMicrotask(pump);
    }).then(toGeometry);
    cache.set(key, p);
  }
  return p;
}

/** mirror a geometry across x (a left hand from a right one): flips positions, normals and winding */
export function mirrorX(g: THREE.BufferGeometry) {
  const m = g.clone();
  const P = m.getAttribute('position') as THREE.BufferAttribute;
  const N = m.getAttribute('normal') as THREE.BufferAttribute;
  const p = new Float32Array(P.array as Float32Array);
  const n = new Float32Array(N.array as Float32Array);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = -p[i];
    n[i] = -n[i];
  }
  m.setAttribute('position', new THREE.BufferAttribute(p, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  const I = m.getIndex()!;
  const src = I.array;
  const idx = src instanceof Uint16Array ? new Uint16Array(src) : new Uint32Array(src as Uint32Array);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t + 1];
    idx[t + 1] = idx[t + 2];
    idx[t + 2] = a;
  }
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  m.computeBoundingSphere();
  return m;
}
