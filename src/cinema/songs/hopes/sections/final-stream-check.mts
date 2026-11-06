// No two letters of the procession overlap, on screen or in space, at any frame of final A, in either aspect.
//   npx tsx src/cinema/songs/hopes/sections/final-stream-check.mts
// Each letter's four corners are projected through the shot's camera; the quads are tested by separating axes.
import * as THREE from 'three';
import { buildLanes, laneHead, letterS, streamPose, streamCount, STREAM_CAM, STREAM_CX, STREAM_W, STREAM_H, STREAM, type StreamLetter } from './final-stream.ts';
import { streamLaunches, streamEnd, FB_FINAL } from './final-time.ts';

const lanes = buildLanes();
const fbT = { ...FB_FINAL, t0: 136.8, t1: 146.9 };
const launch = streamLaunches(fbT);
const end = streamEnd(fbT);
console.log(`letters ${streamCount(lanes)}; lane lengths ${lanes.map((l) => l.length.toFixed(2)).join(' ')}; counts ${lanes.map((l) => l.count).join(' ')}`);
console.log(`launches ${launch.map((x) => x.toFixed(2)).join(' ')}; end ${end.toFixed(2)}`);
const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3((a * STREAM_W) / 2, 0, (b * STREAM_H) / 2));
type Quad = [number, number][];
function sep(a: Quad, b: Quad) {
  // the largest gap along any edge normal (negative: overlapping by that much, px)
  let best = -Infinity;
  for (const q of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = q[i];
      const [x1, y1] = q[(i + 1) % 4];
      const nx = y1 - y0;
      const ny = x0 - x1;
      const n = Math.hypot(nx, ny) || 1;
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const [x, y] of a) { const d = (x * nx + y * ny) / n; amin = Math.min(amin, d); amax = Math.max(amax, d); }
      for (const [x, y] of b) { const d = (x * nx + y * ny) / n; bmin = Math.min(bmin, d); bmax = Math.max(bmax, d); }
      best = Math.max(best, Math.max(amin - bmax, bmin - amax));
    }
  }
  return best;
}
for (const asp of ['l', 'p'] as const) {
  const W = asp === 'l' ? 1920 : 1080;
  const H = asp === 'l' ? 1080 : 1920;
  const c = STREAM_CAM[asp];
  const cam = new THREE.PerspectiveCamera(c.fov, W / H, 0.05, 50);
  const v = new THREE.Vector3();
  const out: StreamLetter = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), y: 0 };
  let worst = Infinity, worstAt = '', overlaps = 0, peakOn = 0, frames = 0, least3d = Infinity, maxSpeed = 0;
  const t0 = fbT.we - 0.06, t1 = fbT.we2 - 0.35;
  for (let t = t0; t < t1; t += 1 / 30) {
    frames++;
    const u = Math.max(0, Math.min(1, (t - (fbT.we + 0.6)) / (t1 - fbT.we - 0.6)));
    const e = u * u * (3 - 2 * u);
    cam.position.copy(c.pos).add(new THREE.Vector3(0, 0, -1).multiplyScalar(STREAM_CAM.push * e));
    cam.lookAt(c.tgt);
    cam.updateMatrixWorld(true);
    const quads: { q: Quad; id: string; p: THREE.Vector3 }[] = [];
    lanes.forEach((l, li) => {
      const head = laneHead(l, t, launch[li], end);
      for (let j = 0; j < l.count; j++) {
        const s = letterS(head, j);
        if (s <= 0) break;
        streamPose(l, j, s, t, STREAM_CX[asp], c.pos, out);
        const q: Quad = corners.map((k) => {
          v.copy(k).applyQuaternion(out.quat).add(out.pos).project(cam);
          return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
        });
        if (q.every(([x, y]) => x < 0 || x > W || y < 0 || y > H)) continue;
        quads.push({ q, id: `${li}/${j}`, p: out.pos.clone() });
      }
    });
    peakOn = Math.max(peakOn, quads.length);
    for (let i = 0; i < quads.length; i++) {
      for (let j = i + 1; j < quads.length; j++) {
        const g = sep(quads[i].q, quads[j].q);
        if (g < worst) { worst = g; worstAt = `${t.toFixed(2)} ${quads[i].id} ${quads[j].id}`; }
        if (g < 0) overlaps++;
        least3d = Math.min(least3d, quads[i].p.distanceTo(quads[j].p));
      }
    }
  }
  console.log(`${asp}: ${frames} frames, up to ${peakOn} letters on screen, ${overlaps} overlapping pairs, tightest gap ${worst.toFixed(1)} px at ${worstAt}, closest centres ${least3d.toFixed(3)} m`);
}
void STREAM;
