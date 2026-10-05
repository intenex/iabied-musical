import * as THREE from 'three';
import { sdBuildPiece, sdBodyKey, type SdBodySpec, type GeoData, type Detail } from './sd-people-sculpt.ts';
import { sourceHash, decodeGeo } from './al-people-cache.ts';
import srcSculpt from './sd-people-sculpt.ts?raw';
import srcMesh from './qz-puppets-mesh.ts?raw';
import srcPieces from './pieces-sculpt.ts?raw';

/**
 * THE PEOPLE'S BODY MESHES, No. 18 (internal to heroes/sd-people.ts, builder D). A present-day body's 'body' and
 * 'arms' pieces (heroes/sd-people-sculpt.ts), fetched from the baked cache when it's there and meshed in a small
 * Web Worker pool when it isn't (seconds per piece: bake them). Each piece is meshed once per page and shared.
 *
 * The baked cache (gitignored): public/.cache/sd-people/<hash of the sculpt sources>/<body key>-<piece>-<detail>.bin.
 * Bake (or re-bake after editing the sculpts; the hash changes by itself):
 *   npx tsx tools/people/sd-bake.ts
 * A release worktree needs it too: bake there, or link public/.cache from the main tree.
 */
export const SD_CACHE_DIR = '.cache/sd-people';
export const SD_SCULPT_SOURCES = ['src/cinema/heroes/sd-people-sculpt.ts', 'src/cinema/heroes/qz-puppets-mesh.ts', 'src/cinema/heroes/pieces-sculpt.ts'];
export const sdCacheFile = (spec: SdBodySpec, piece: string, detail: Detail) => `${sdBodyKey(spec)}-${piece}-${detail}.bin`;
const HASH = sourceHash([srcSculpt, srcMesh, srcPieces]);

interface Job {
  spec: SdBodySpec;
  piece: 'body' | 'arms';
  detail: Detail;
  resolve: (d: GeoData) => void;
  reject: (e: unknown) => void;
}
const queue: Job[] = [];
const idle: Worker[] = [];
const pending = new Map<number, Job>();
let alive = 0;
let nextId = 1;
let broken = false;
const poolSize = () => Math.max(2, Math.min(6, (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4) - 2));

function spawn(): Worker | null {
  if (broken || typeof Worker === 'undefined') return null;
  try {
    const w = new Worker(new URL('./sd-people-worker.ts', import.meta.url), { type: 'module' });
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
      console.warn('[sd-people] worker failed, meshing on the main thread', e.message);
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
function pump() {
  while (queue.length) {
    if (broken) {
      const jb = queue.shift()!;
      try {
        jb.resolve(sdBuildPiece(jb.spec, jb.piece, jb.detail));
      } catch (e) {
        jb.reject(e);
      }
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
    w.postMessage({ id, spec: jb.spec, piece: jb.piece, detail: jb.detail });
  }
}
function job(spec: SdBodySpec, piece: 'body' | 'arms', detail: Detail) {
  return new Promise<GeoData>((resolve, reject) => {
    queue.push({ spec, piece, detail, resolve, reject });
    queueMicrotask(pump);
  });
}
async function baked(spec: SdBodySpec, piece: string, detail: Detail): Promise<GeoData | null> {
  try {
    const r = await fetch(`/${SD_CACHE_DIR}/${HASH}/${sdCacheFile(spec, piece, detail)}`);
    if (!r.ok || !(r.headers.get('content-type') ?? '').match(/octet|binary|bin/)) return null;
    return decodeGeo(await r.arrayBuffer());
  } catch {
    return null;
  }
}
function toGeometry(d: GeoData) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(d.attrs)) g.setAttribute(name, new THREE.BufferAttribute(a.array, a.itemSize));
  g.setIndex(new THREE.BufferAttribute(d.index, 1));
  g.computeBoundingSphere();
  return g;
}
const PAGE: Map<string, Promise<THREE.BufferGeometry>> = ((globalThis as unknown as { __sdPeople?: Map<string, Promise<THREE.BufferGeometry>> }).__sdPeople ??= new Map());

/** a body piece's geometry (baked, else meshed; once per page) */
export function sdPieceGeometry(spec: SdBodySpec, piece: 'body' | 'arms', detail: Detail = 'crowd') {
  const key = `${HASH}|${sdBodyKey(spec)}|${piece}|${detail}`;
  let p = PAGE.get(key);
  if (!p) {
    p = baked(spec, piece, detail).then((d) => (d ? toGeometry(d) : job(spec, piece, detail).then(toGeometry)));
    PAGE.set(key, p);
  }
  return p;
}
