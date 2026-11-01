// The in-page half of the COLLISION PROBE (tools/mvqa/collide.mts bundles this file with three-mesh-bvh and loads it
// into the studio page; 'three' is the page's own copy, so the scene's classes are the same ones). Each posed frame it:
//   1. gathers the visible solids: Mesh, SkinnedMesh (bones applied), InstancedMesh (one entry per instance, capped),
//      troika text (one quad per glyph), skipping what the CPU can't see or what isn't solid (listed as "unseen");
//   2. pairs them by world AABB (sort and sweep), then finds every crossing triangle pair (BVH vs BVH, exact
//      triangle-triangle tests), and for each crossing pair estimates how far one goes through the other;
//   3. says whether the crossing projects into the frame and isn't hidden behind something else.
// Nothing here renders. Read collide.mts's header for what the numbers mean.
import * as THREE from 'three';
// @ts-ignore three-mesh-bvh lives in its own prefix (out/cache/collide-deps), found when collide.mts bundles this file
import { MeshBVH } from 'three-mesh-bvh';

export interface Opts {
  /** test the instances of one InstancedMesh against each other */
  self: boolean;
  /** instances per InstancedMesh taken into the test (evenly sampled above this) */
  maxInst: number;
  /** release frame height in px (1080 for 16:9, 1920 for 9:16): the px numbers are at this size */
  outH: number;
  /** leave out meshes whose vertices a shader moves (by default they're tested with their CPU shape, marked approx) */
  strictShaders: boolean;
  /** skip troika text */
  noText: boolean;
  /** test the parts of one rigged character (skinned meshes and what's on their bones) against each other */
  rigSelf: boolean;
}

export interface Hit {
  /** scene paths (unique) and readable labels */
  a: string;
  b: string;
  la: string;
  lb: string;
  /** instance index (-1 = not instanced) */
  ia: number;
  ib: number;
  /** crossing triangle pairs found (capped) */
  n: number;
  /** penetration estimate, world units, and in release px at the contact's depth */
  depth: number;
  px: number;
  /** depth over the smaller object's size */
  rel: number;
  /** the crossing curve's extent in release px */
  cutPx: number;
  /** relative pose hash of b in a (a static contact keeps it) */
  pose: string;
  /** either side deformed this frame (skinned, morphed, CPU-edited) */
  deform: boolean;
  /** share of the crossing's points inside the frame, and of those not hidden by a third thing */
  on: number;
  vis: number;
  /** screen box of the crossing's visible points (0..1, y down) */
  box: [number, number, number, number] | null;
  /** a or b is the camera (b = the thing the camera touches or crosses) */
  cam?: boolean;
  /** a or b has GPU-moved vertices (bent cards, wobbles): tested with the CPU shape, so approximate */
  approx?: boolean;
}

export interface FrameRow {
  t: number;
  sec: string;
  solids: number;
  pairs: number;
  hits: Hit[];
  ms: number;
}

type Kind = 'mesh' | 'skin' | 'inst' | 'text';
interface Entry {
  /** the rig this belongs to (the common ancestor of a skinned mesh and its bones), if any */
  rig?: THREE.Object3D | null;
  obj: THREE.Mesh;
  inst: number;
  kind: Kind;
  bvh: MeshBVH;
  M: THREE.Matrix4;
  Minv: THREE.Matrix4;
  box: THREE.Box3;
  size: number;
  path: string;
  label: string;
  deform: boolean;
  /** usable as an occluder in the visibility test */
  occluder: boolean;
  approx?: boolean;
}

const unseen = new Map<string, string>();
let unseenNew: [string, string][] = [];
function note(path: string, why: string) {
  if (unseen.has(path)) return;
  unseen.set(path, why);
  unseenNew.push([path, why]);
}

// ---------- names ----------
const pathCache = new WeakMap<THREE.Object3D, { parent: THREE.Object3D | null; name: string; path: string; label: string }>();
function hex(m: THREE.Material | THREE.Material[] | undefined) {
  const mm = Array.isArray(m) ? m[0] : m;
  const c = (mm as THREE.MeshStandardMaterial | undefined)?.color;
  return c ? '#' + c.getHexString() : '';
}
function leaf(o: THREE.Object3D): string {
  const anyO = o as any;
  if (typeof anyO.text === 'string' && 'textRenderInfo' in anyO) return `text "${String(anyO.text).replace(/\s+/g, ' ').slice(0, 24)}"`;
  if (o.name) return o.name;
  const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
  const gt = g ? (g.type === 'BufferGeometry' ? (g.name || 'geo') : g.type.replace(/Geometry$/, '')) : '';
  const mn = (o as THREE.Mesh).material ? (Array.isArray((o as THREE.Mesh).material) ? '' : ((o as THREE.Mesh).material as THREE.Material).name) : '';
  return `${o.type}(${[gt, mn || hex((o as THREE.Mesh).material)].filter(Boolean).join(' ')})`;
}
/**
 * Where the code added this object (collide.mts patches Object3D.add before the sections' setup and keeps the stack):
 * the innermost frame in the film's own code (songs/, heroes/) and the innermost /src/ frame if that's elsewhere (a
 * kit helper). Line numbers are the dev server's transformed code: near the source line, not exact.
 */
function srcOf(o: THREE.Object3D, scene: THREE.Object3D): string {
  let p: THREE.Object3D | null = o;
  let st: string | undefined;
  while (p && p !== scene && !(st = (p.userData as any)?.__at)) p = p.parent;
  if (!st) return '';
  const frames: { fn: string; file: string; line: string }[] = [];
  for (const ln of st.split('\n')) {
    const m = /at (?:(\S+) \()?(?:https?:\/\/[^/]+)?(\/[^?:)]+)(?:\?[^:)]*)?:(\d+):\d+\)?/.exec(ln);
    if (!m) continue;
    const file = m[2];
    if (!file.startsWith('/src/') || file.endsWith('/cinema/song.ts')) continue;
    frames.push({ fn: (m[1] ?? '').replace(/^(Object|Proxy)\./, ''), file, line: m[3] });
  }
  if (!frames.length) return '';
  const own = frames.find((f) => /\/(songs|heroes)\//.test(f.file));
  const fmt = (f: { fn: string; file: string; line: string }) => `${f.fn && f.fn !== '<anonymous>' ? f.fn + ' ' : ''}${f.file.split('/').pop()}:${f.line}`;
  const first = frames[0];
  if (o !== p) return `${fmt(own ?? first)} (parent)`;
  return own && own !== first ? `${fmt(own)} via ${fmt(first)}` : fmt(own ?? first);
}
function names(o: THREE.Object3D, scene: THREE.Object3D): { path: string; label: string } {
  const c = pathCache.get(o);
  if (c && c.parent === o.parent && c.name === o.name) return c;
  const parts: string[] = [];
  const named: string[] = [];
  let p: THREE.Object3D | null = o;
  while (p && p !== scene) {
    const par: THREE.Object3D | null = p.parent;
    const idx = par ? par.children.indexOf(p) : 0;
    parts.unshift(p.name ? p.name : `${p.type}${idx}`);
    if (p !== o && p.name) named.unshift(p.name);
    p = par;
  }
  const at = srcOf(o, scene);
  const r = { parent: o.parent, name: o.name, path: parts.join('/'), label: [...named, leaf(o)].join(' › ') + (at ? ` @${at}` : '') };
  pathCache.set(o, r);
  return r;
}

// ---------- what's solid ----------
/** vertex code that moves vertices (rather than reading them): an assignment to transformed, a new transformed, displacement */
const MOVES = /\btransformed(\.[xyzw]+)?\s*[+\-*/]?=(?!=)|vec3\s+transformed\s*=|displace|\bposition(\.[xyz]+)?\s*[+\-*/]\s*[a-zA-Z(]|[+\-*]\s*position\b/;
const PLAIN_VS = /gl_Position\s*=\s*projectionMatrix\s*\*\s*(modelViewMatrix|viewMatrix\s*\*\s*modelMatrix)\s*\*\s*vec4\s*\(\s*position(\.xyz)?\s*,\s*1(\.0)?\s*\)\s*;/;
const strip = (src: string) => src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
const LIB: Record<string, string> = {
  MeshStandardMaterial: 'standard', MeshPhysicalMaterial: 'physical', MeshBasicMaterial: 'basic', MeshLambertMaterial: 'lambert',
  MeshPhongMaterial: 'phong', MeshToonMaterial: 'toon', MeshMatcapMaterial: 'matcap', MeshNormalMaterial: 'normal', MeshDepthMaterial: 'depth',
};
const vsVerdict = new WeakMap<THREE.Material, string>();
/**
 * Does this material move its vertices on the GPU? A ShaderMaterial's own vertex shader, or a built-in material's
 * onBeforeCompile run on a stub of its shader: only the lines it adds are judged (passing a varying is fine).
 * '' = the CPU geometry is what's drawn; otherwise a short reason.
 */
function vertexPosed(m: THREE.Material): string {
  const c = vsVerdict.get(m);
  if (c !== undefined) return c;
  let why = '';
  const sm = m as THREE.ShaderMaterial;
  if (sm.isShaderMaterial && !(m as any).isTroikaTextMaterial) {
    const vs = strip(sm.vertexShader || '');
    if (MOVES.test(vs)) why = 'custom vertex shader moves vertices';
    else if (!PLAIN_VS.test(vs) && !/#include <project_vertex>/.test(vs)) why = 'custom vertex shader';
  } else if (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile && !(m as any).isTroikaTextMaterial) {
    const lib = (THREE.ShaderLib as any)[LIB[m.type] ?? 'standard'];
    const orig = lib.vertexShader as string;
    const stub: any = { vertexShader: orig, fragmentShader: lib.fragmentShader, uniforms: { ...lib.uniforms }, defines: {} };
    try {
      m.onBeforeCompile(stub, undefined as any);
      if (stub.vertexShader !== orig) {
        const have = new Set(orig.split('\n').map((l: string) => l.trim()));
        const added = strip(stub.vertexShader).split('\n').filter((l: string) => !have.has(l.trim())).join('\n');
        if (MOVES.test(added)) why = 'onBeforeCompile moves vertices';
        else if (!/#include <begin_vertex>/.test(stub.vertexShader) || !/#include <project_vertex>/.test(stub.vertexShader)) {
          // a replaced chunk: fine only if the replacement still starts from the plain position
          if (!/transformed\s*=\s*vec3\s*\(\s*position\s*\)/.test(added) && !/#include <begin_vertex>/.test(stub.vertexShader)) why = 'onBeforeCompile replaces begin_vertex';
        }
      }
    } catch {
      if (MOVES.test(String(m.onBeforeCompile))) why = 'onBeforeCompile moves vertices (by its source)';
    }
  }
  vsVerdict.set(m, why);
  return why;
}
type MatClass = 'solid' | 'hidden' | 'effect' | 'shader' | 'overlay';
const shaderWhy = new WeakMap<THREE.Material, string>();
function matClass(m: THREE.Material): MatClass {
  if (!m || m.visible === false) return 'hidden';
  if (m.colorWrite === false) return 'hidden';
  if (m.opacity <= 0.02 && (m.transparent || m.opacity === 0)) return 'hidden';
  if (m.depthTest === false) return 'overlay';
  if (m.blending === THREE.AdditiveBlending) return 'effect';
  if (m.transparent && m.depthWrite === false && !(m as any).isTroikaTextMaterial) return 'effect';
  const why = vertexPosed(m);
  if (why) {
    shaderWhy.set(m, why);
    return 'shader';
  }
  return 'solid';
}
function meshClass(o: THREE.Mesh): MatClass {
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  const cl = mats.map(matClass);
  if (cl.includes('solid')) return cl.includes('shader') ? 'shader' : 'solid';
  for (const k of ['shader', 'overlay', 'effect'] as MatClass[]) if (cl.includes(k)) return k;
  return 'hidden';
}

// ---------- BVHs ----------
interface GeoRec {
  bvh: MeshBVH;
  ver: string;
  geo: THREE.BufferGeometry;
}
const geoCache = new WeakMap<object, GeoRec>();
function geoVersion(g: THREE.BufferGeometry) {
  const p = g.attributes.position as THREE.BufferAttribute;
  return `${(p as any).version ?? 0}:${(p as any).data?.version ?? 0}:${g.index?.version ?? -1}:${g.index?.count ?? -1}:${p.count}:${g.drawRange.start}:${g.drawRange.count}`;
}
/** the triangle index range a geometry actually draws */
function drawnIndex(g: THREE.BufferGeometry): THREE.BufferAttribute | null {
  const p = g.attributes.position;
  const total = g.index ? g.index.count : p.count;
  const start = Math.max(0, g.drawRange.start);
  const count = Math.min(total - start, Number.isFinite(g.drawRange.count) ? g.drawRange.count : total);
  if (start === 0 && count === total) return g.index;
  const n = Math.floor(count / 3) * 3;
  const arr = new Uint32Array(n);
  for (let i = 0; i < n; i++) arr[i] = g.index ? g.index.getX(start + i) : start + i;
  return new THREE.BufferAttribute(arr, 1);
}
function staticBVH(g: THREE.BufferGeometry): { rec: GeoRec; changed: boolean } | null {
  const p = g.attributes.position;
  if (!p || p.count < 3) return null;
  const ver = geoVersion(g);
  let rec = geoCache.get(g);
  if (rec && rec.ver === ver) return { rec, changed: false };
  const sameTopo = rec && rec.ver.split(':').slice(2).join(':') === ver.split(':').slice(2).join(':');
  if (rec && sameTopo) {
    rec.geo.attributes.position.needsUpdate = true;
    rec.bvh.refit();
    rec.geo.computeBoundingBox();
    rec.ver = ver;
    return { rec, changed: true };
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', p);
  const idx = drawnIndex(g);
  if (idx) geo.setIndex(idx);
  if ((geo.index ? geo.index.count : p.count) < 3) return null;
  geo.computeBoundingBox();
  const bvh = new MeshBVH(geo, { indirect: true, maxLeafSize: 8 });
  rec = { bvh, ver, geo };
  geoCache.set(g, rec);
  return { rec, changed: false };
}
const tmpV = new THREE.Vector3();
/** a skinned or morphed mesh, posed on the CPU into its own geometry (refit each frame) */
let bakedMoved = false;
function bakedBVH(o: THREE.Mesh): GeoRec | null {
  bakedMoved = false;
  const g = o.geometry;
  const p = g.attributes.position;
  if (!p || p.count < 3) return null;
  let rec = geoCache.get(o);
  if (!rec || (rec.geo.attributes.position as THREE.BufferAttribute).count !== p.count) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
    const idx = drawnIndex(g);
    if (idx) geo.setIndex(idx);
    rec = { bvh: null as unknown as MeshBVH, ver: '', geo };
    geoCache.set(o, rec);
  }
  const arr = (rec.geo.attributes.position as THREE.BufferAttribute).array as Float32Array;
  let moved = false;
  for (let i = 0; i < p.count; i++) {
    o.getVertexPosition(i, tmpV);
    if (!moved && (Math.abs(arr[i * 3] - tmpV.x) > 1e-6 || Math.abs(arr[i * 3 + 1] - tmpV.y) > 1e-6 || Math.abs(arr[i * 3 + 2] - tmpV.z) > 1e-6)) moved = true;
    arr[i * 3] = tmpV.x;
    arr[i * 3 + 1] = tmpV.y;
    arr[i * 3 + 2] = tmpV.z;
  }
  bakedMoved = moved && !!rec.bvh;
  rec.geo.attributes.position.needsUpdate = true;
  rec.geo.computeBoundingBox();
  if (!rec.bvh) rec.bvh = new MeshBVH(rec.geo, { indirect: true, maxLeafSize: 8 });
  else rec.bvh.refit();
  return rec;
}
/** troika text: one quad per glyph (the glyph's SDF box shrunk to roughly its ink) */
let textChanged = false;
function textBVH(o: any): GeoRec | null {
  textChanged = false;
  const info = o.textRenderInfo;
  const gb: Float32Array | undefined = info?.glyphBounds;
  if (!gb || gb.length < 4) return null;
  let rec = geoCache.get(o);
  if (rec && (rec as any).info === info) return rec;
  textChanged = !!rec;
  const n = gb.length / 4;
  const pos = new Float32Array(n * 12);
  const idx = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) {
    let [x0, y0, x1, y1] = [gb[i * 4], gb[i * 4 + 1], gb[i * 4 + 2], gb[i * 4 + 3]];
    const sx = (x1 - x0) * 0.15, sy = (y1 - y0) * 0.15;
    x0 += sx; x1 -= sx; y0 += sy; y1 -= sy;
    pos.set([x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0], i * 12);
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingBox();
  rec = { bvh: new MeshBVH(geo, { indirect: true, maxLeafSize: 8 }), ver: '', geo };
  (rec as any).info = info;
  geoCache.set(o, rec);
  return rec;
}

// ---------- gathering ----------
const instM = new THREE.Matrix4();
const rigRoots = new Set<THREE.Object3D>();
const rigOf = new WeakMap<THREE.SkinnedMesh, THREE.Object3D>();
function rigRoot(m: THREE.SkinnedMesh): THREE.Object3D | null {
  if (rigOf.has(m)) return rigOf.get(m)!;
  const b = m.skeleton?.bones?.[0];
  if (!b) return null;
  const anc = new Set<THREE.Object3D>();
  for (let p: THREE.Object3D | null = m; p; p = p.parent) anc.add(p);
  let r: THREE.Object3D | null = b;
  while (r && !anc.has(r)) r = r.parent;
  if (r) {
    rigOf.set(m, r);
    rigRoots.add(r);
  }
  return r;
}
function gather(scene: THREE.Scene, camera: THREE.Camera, opts: Opts): Entry[] {
  const out: Entry[] = [];
  const visit = (o: THREE.Object3D) => {
    if (!o.visible) return;
    if (o !== scene && !o.layers.test(camera.layers)) return;
    const anyO = o as any;
    if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) {
      note(names(o, scene).path, (o as THREE.Points).isPoints ? 'points (particles)' : (o as THREE.Line).isLine ? 'line' : 'sprite');
    } else if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      const nm = names(o, scene);
      const isText = typeof anyO.text === 'string' && 'textRenderInfo' in anyO;
      let cls = meshClass(m);
      if (isText) {
        const op = (anyO.fillOpacity ?? 1) * (Array.isArray(m.material) ? 1 : (m.material as THREE.Material).opacity ?? 1);
        cls = op <= 0.02 && !(anyO.outlineWidth && anyO.outlineOpacity) ? 'hidden' : 'solid';
        if (opts.noText) cls = 'hidden';
      }
      let approx = false;
      const why = shaderWhy.get(Array.isArray(m.material) ? m.material[0] : m.material) ?? 'custom vertex shader';
      if (cls === 'shader' && !opts.strictShaders) {
        cls = 'solid';
        approx = true;
        note(nm.path, `GPU-posed vertices (${why}): tested with the CPU shape, hits marked ≈ (approximate)`);
      }
      if (cls === 'shader') note(nm.path, `GPU-posed vertices (${why}): left out (--strict-shaders), check by eye`);
      else if (cls === 'overlay') note(nm.path, 'drawn on top (depthTest off)');
      else if (cls === 'effect') note(nm.path, 'transparent effect (additive or not depth-writing): not treated as solid');
      if ((m as any).isBatchedMesh) note(nm.path, 'BatchedMesh: not checked');
      else if (cls === 'solid') {
        let rec: GeoRec | null = null;
        let deform = false;
        let kind: Kind = 'mesh';
        const det = m.matrixWorld.determinant();
        if (Math.abs(det) < 1e-12) {
          /* scaled to nothing */
        } else if (isText) {
          rec = textBVH(anyO);
          deform = textChanged;
          kind = 'text';
        } else if ((m as THREE.SkinnedMesh).isSkinnedMesh || (m.morphTargetInfluences?.some((x) => Math.abs(x) > 1e-4) ?? false)) {
          if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
            (m as THREE.SkinnedMesh).skeleton?.update();
            rigRoot(m as THREE.SkinnedMesh);
          }
          rec = bakedBVH(m);
          deform = bakedMoved;
          kind = 'skin';
        } else {
          const r = staticBVH(m.geometry);
          if (r) {
            rec = r.rec;
            deform = r.changed;
          }
        }
        if (rec && rec.geo.boundingBox) {
          const im = m as THREE.InstancedMesh;
          if (im.isInstancedMesh) {
            const count = im.count;
            const step = count > opts.maxInst ? count / opts.maxInst : 1;
            if (step > 1) note(nm.path, `InstancedMesh of ${count}: ${opts.maxInst} instances sampled per frame`);
            for (let f = 0; f < count; f += step) {
              const i = Math.floor(f);
              im.getMatrixAt(i, instM);
              const M = new THREE.Matrix4().multiplyMatrices(m.matrixWorld, instM);
              if (Math.abs(M.determinant()) < 1e-12) continue;
              const box = rec.geo.boundingBox.clone().applyMatrix4(M);
              out.push({ obj: m, inst: i, kind: 'inst', bvh: rec.bvh, M, Minv: M.clone().invert(), box, size: box.getSize(tmpV).length(), path: nm.path, label: nm.label, deform, occluder: count <= 400, approx });
            }
          } else {
            const M = m.matrixWorld.clone();
            const box = rec.geo.boundingBox.clone().applyMatrix4(M);
            out.push({ obj: m, inst: -1, kind, bvh: rec.bvh, M, Minv: M.clone().invert(), box, size: box.getSize(tmpV).length(), path: nm.path, label: nm.label, deform, occluder: kind !== 'text' && !approx, approx });
          }
        }
      }
    }
    for (const c of o.children) visit(c);
  };
  visit(scene);
  // the OUTERMOST rig root above each entry (bones often hang under the first skinned mesh, so that mesh is a root of
  // its own while its siblings' root is the group above both)
  for (const e of out) {
    e.rig = null;
    for (let r: THREE.Object3D | null = e.obj; r; r = r.parent) if (rigRoots.has(r)) e.rig = r;
  }
  return out;
}

// ---------- narrow phase ----------
const line = new THREE.Line3();
const MAX_TRI = 3000;
const MAX_PTS = 160;
/** crossing points (world) of a and b, and the number of crossing triangle pairs */
function crossings(A: Entry, B: Entry): { pts: THREE.Vector3[]; n: number } {
  const mBA = new THREE.Matrix4().multiplyMatrices(A.Minv, B.M);
  const pts: THREE.Vector3[] = [];
  let n = 0;
  A.bvh.bvhcast(B.bvh, mBA, {
    intersectsTriangles(t1: any, t2: any) {
      if (t1.intersectsTriangle(t2, line, true)) {
        n++;
        if (pts.length < MAX_PTS) {
          pts.push(line.start.clone().applyMatrix4(A.M), line.end.clone().applyMatrix4(A.M));
        }
      }
      return n >= MAX_TRI;
    },
  });
  return { pts, n };
}

const cpTarget: any = {};
const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3(), nrm = new THREE.Vector3(), cw = new THREE.Vector3(), dv = new THREE.Vector3();
/**
 * How far X goes through Y: X's vertices inside Y's box, each to its closest point on Y (where it projects onto a
 * face, not past an edge), split by the side of that face. The shallower side's furthest vertex is the depth: a head
 * pushed 3 cm through a page gives 3 cm (the rest of the head, on the near side, is the deep side).
 */
function sideDepth(X: Entry, Y: Entry, budget = 1500): number {
  const pos = X.bvh.geometry.attributes.position;
  const ix = (X.bvh.geometry.index as THREE.BufferAttribute | null);
  const n = pos.count;
  const yIdx = Y.bvh.geometry.index as THREE.BufferAttribute | null;
  const yPos = Y.bvh.geometry.attributes.position;
  const box = Y.box;
  const step = Math.max(1, Math.floor(n / (budget * 4)));
  let pos_ = 0, neg = 0, used = 0;
  const w = new THREE.Vector3();
  const yl = new THREE.Vector3();
  for (let i = 0; i < n && used < budget; i += step) {
    w.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(X.M);
    if (!box.containsPoint(w)) continue;
    used++;
    yl.copy(w).applyMatrix4(Y.Minv);
    const r = Y.bvh.closestPointToPoint(yl, cpTarget);
    if (!r) continue;
    const f = r.faceIndex;
    const i0 = yIdx ? yIdx.getX(f * 3) : f * 3, i1 = yIdx ? yIdx.getX(f * 3 + 1) : f * 3 + 1, i2 = yIdx ? yIdx.getX(f * 3 + 2) : f * 3 + 2;
    tA.fromBufferAttribute(yPos as THREE.BufferAttribute, i0).applyMatrix4(Y.M);
    tB.fromBufferAttribute(yPos as THREE.BufferAttribute, i1).applyMatrix4(Y.M);
    tC.fromBufferAttribute(yPos as THREE.BufferAttribute, i2).applyMatrix4(Y.M);
    nrm.subVectors(tC, tB).cross(dv.subVectors(tA, tB));
    if (nrm.lengthSq() < 1e-30) continue;
    nrm.normalize();
    cw.copy(r.point).applyMatrix4(Y.M);
    dv.subVectors(w, cw);
    const d = dv.length();
    if (d < 1e-9) continue;
    const s = dv.dot(nrm);
    if (Math.abs(s) < 0.8 * d) continue; // past an edge, not over a face
    if (s > 0) pos_ = Math.max(pos_, d);
    else neg = Math.max(neg, d);
  }
  void ix;
  return Math.min(pos_, neg);
}

// ---------- visibility ----------
const ray = new THREE.Ray();
const lray = new THREE.Ray();
const hitW = new THREE.Vector3();
function occluded(p: THREE.Vector3, camPos: THREE.Vector3, entries: Entry[]): boolean {
  dv.subVectors(p, camPos);
  const dist = dv.length();
  if (dist < 1e-6) return false;
  ray.set(camPos, dv.clone().divideScalar(dist));
  const lim = dist * (1 - 4e-3);
  for (const e of entries) {
    if (!e.occluder) continue;
    if (!ray.intersectsBox(e.box)) continue;
    if (e.box.distanceToPoint(camPos) > lim) continue;
    lray.copy(ray).applyMatrix4(e.Minv);
    const h = e.bvh.raycastFirst(lray, THREE.DoubleSide);
    if (!h) continue;
    hitW.copy(h.point).applyMatrix4(e.M);
    if (hitW.distanceTo(camPos) < lim) return true;
  }
  return false;
}

// ---------- the frame ----------
const prevPair = new Map<string, { pose: string; hit: Omit<Hit, 'on' | 'vis' | 'box' | 'px' | 'cutPx'>; pts: THREE.Vector3[]; depth: number }>();
let prevCam: { p: THREE.Vector3; d: THREE.Vector3; sec: string } | null = null;
function poseKey(A: Entry, B: Entry): string {
  const r = new THREE.Matrix4().multiplyMatrices(A.Minv, B.M).elements;
  // A's local units can be anything: normalise the translation by the objects' local size
  const ls = (A.bvh.geometry.boundingBox?.getSize(tmpV).length() ?? 1) || 1;
  return r.map((x, i) => (i >= 12 && i < 15 ? Math.round((x / ls) * 2e4) : Math.round(x * 2e4))).join(',');
}

export function analyze(cin: any, t: number, opts: Opts): FrameRow {
  const t0 = performance.now();
  const scene: THREE.Scene = cin.scene;
  const camera: THREE.PerspectiveCamera = cin.camera;
  camera.fov = cin.lens.fov;
  camera.updateProjectionMatrix();
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const sec = scene.children.find((c) => c.visible && (c as THREE.Group).isGroup)?.name ?? '';
  const entries = gather(scene, camera, opts);
  // sort and sweep on x
  const order = entries.map((_, i) => i).sort((i, j) => entries[i].box.min.x - entries[j].box.min.x);
  const camPos = camera.position.clone();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const toPx = (len: number, p: THREE.Vector3) => {
    const z = Math.max(camera.near, dv.subVectors(p, camPos).dot(fwd));
    return (len / (2 * z * tanH)) * opts.outH;
  };
  const hits: Hit[] = [];
  let pairs = 0;
  const seenPairs = new Set<string>();
  for (let oi = 0; oi < order.length; oi++) {
    const A0 = entries[order[oi]];
    for (let oj = oi + 1; oj < order.length; oj++) {
      const B0 = entries[order[oj]];
      if (B0.box.min.x > A0.box.max.x) break;
      if (!A0.box.intersectsBox(B0.box)) continue;
      if (A0.obj === B0.obj && !(opts.self && A0.kind === 'inst')) continue;
      if (A0.kind === 'text' && B0.kind === 'text') continue;
      if (A0.rig && A0.rig === B0.rig && !opts.rigSelf) continue;
      // a stable order: by path, then instance
      const [A, B] = A0.path < B0.path || (A0.path === B0.path && A0.inst < B0.inst) ? [A0, B0] : [B0, A0];
      const key = `${A.path}#${A.inst}|${B.path}#${B.inst}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      pairs++;
      const pose = poseKey(A, B);
      const deform = A.deform || B.deform;
      let pts: THREE.Vector3[];
      let depth: number;
      let n: number;
      const prev = prevPair.get(key);
      if (prev && prev.pose === pose && !deform) {
        // same relative pose, same shapes: the same crossing, carried rigidly with A (its points are kept in A's frame)
        pts = prev.pts.map((p) => p.clone().applyMatrix4(A.M));
        depth = prev.depth;
        n = prev.hit.n;
      } else {
        const c = crossings(A, B);
        pts = c.pts;
        n = c.n;
        depth = n ? Math.max(sideDepth(A, B), sideDepth(B, A)) : 0;
      }
      const base = { a: A.path, b: B.path, la: A.label, lb: B.label, ia: A.inst, ib: B.inst, n, depth, rel: depth / Math.max(1e-9, Math.min(A.size, B.size)), pose, deform };
      prevPair.set(key, { pose, hit: base, pts: pts.map((p) => p.clone().applyMatrix4(A.Minv)), depth });
      if (!n) continue;
      // screen
      let on = 0, vis = 0;
      const sbox: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      const ndc = new THREE.Vector3();
      const visPts: THREE.Vector3[] = [];
      for (const p of pts) {
        ndc.copy(p).project(camera);
        if (ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1) {
          on++;
          visPts.push(p);
        }
      }
      // up to 8 occlusion rays over the on-screen points
      const sample = visPts.length <= 8 ? visPts : Array.from({ length: 8 }, (_, i) => visPts[Math.floor((i * visPts.length) / 8)]);
      for (const p of sample) {
        if (!occluded(p, camPos, entries)) {
          vis++;
          ndc.copy(p).project(camera);
          const x = (ndc.x + 1) / 2, y = (1 - ndc.y) / 2;
          sbox[0] = Math.min(sbox[0], x); sbox[1] = Math.min(sbox[1], y); sbox[2] = Math.max(sbox[2], x); sbox[3] = Math.max(sbox[3], y);
        }
      }
      const ctr = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(Math.max(1, pts.length));
      const cb = new THREE.Box3().setFromPoints(pts);
      hits.push({
        ...base,
        px: toPx(depth, ctr),
        cutPx: toPx(cb.getSize(tmpV).length(), ctr),
        on: pts.length ? on / pts.length : 0,
        vis: sample.length ? vis / sample.length : 0,
        box: vis ? sbox : null,
        approx: A.approx || B.approx,
      });
    }
  }
  // the camera: inside or touching a solid (its near plane cuts it), or crossing one since the last frame
  const nearR = camera.near * tanH * Math.hypot(1, camera.aspect) * 1.5;
  const camHit = (e: Entry, depth: number, why: string) =>
    hits.push({ a: '(camera)', b: e.path, la: '(camera) ' + why, lb: e.label, ia: -1, ib: e.inst, n: 1, depth, px: 0, rel: 0, cutPx: 0, pose: 'cam', deform: true, on: 1, vis: 1, box: [0, 0, 1, 1], cam: true });
  for (const e of entries) {
    if (e.kind === 'text') continue;
    if (e.box.distanceToPoint(camPos) > nearR) continue;
    const lp = camPos.clone().applyMatrix4(e.Minv);
    const r = e.bvh.closestPointToPoint(lp, cpTarget);
    if (!r) continue;
    const d = cw.copy(r.point).applyMatrix4(e.M).distanceTo(camPos);
    if (d < nearR) camHit(e, nearR - d, 'near plane cuts');
  }
  if (prevCam && prevCam.sec === sec) {
    const mv = camPos.distanceTo(prevCam.p);
    const turn = fwd.angleTo(prevCam.d);
    if (mv > 1e-6 && turn < 0.35) {
      ray.set(prevCam.p, camPos.clone().sub(prevCam.p).divideScalar(mv));
      for (const e of entries) {
        if (e.kind === 'text' || !e.occluder) continue;
        if (!ray.intersectsBox(e.box)) continue;
        lray.copy(ray).applyMatrix4(e.Minv);
        const h = e.bvh.raycastFirst(lray, THREE.DoubleSide);
        if (h && hitW.copy(h.point).applyMatrix4(e.M).distanceTo(prevCam.p) < mv) camHit(e, 0, 'passes through');
      }
    }
  }
  prevCam = { p: camPos, d: fwd, sec };
  return { t, sec, solids: entries.length, pairs, hits, ms: Math.round(performance.now() - t0) };
}

export function takeUnseen(): [string, string][] {
  const r = unseenNew;
  unseenNew = [];
  return r;
}
