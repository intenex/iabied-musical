// The mouth's opening offline (pixar-face, 2026-10-18): the 'face' mesh morphed by channel poses (through face.ts's mouth
// conditioning, ROUND_OVER, replicated below), rasterized orthographically from the front, lambert-shaded, the opening
// (and what lies DEEP behind the mouth's front) black. Writes <out>/<pose>.ppm and prints the opening's size (head units
// x 1000) and aspect. No browser; ~15 s.
//   npx tsx tools/toyface/oo.mts <out> [june|felix] [pose,...]     poses: VISEME_CH names, or JSON via POSES='{"name":{...}}'
//   (WT=<another checkout> to measure that one; a crop for viewing: magick <out>/U.ppm -crop 160x70+70+70 +repage -scale 300% u.png)
import { writeFileSync, mkdirSync } from 'node:fs';
const WT = process.env.WT ?? new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { buildPiece } = await import(WT + '/src/cinema/look/toy/sculpt.ts');
const FR = await import(WT + '/src/cinema/look/toy/face-rig.ts');
const { FACE } = await import(WT + '/src/cinema/look/toy/rig.ts');
const { ROUND_OVER } = await import(WT + '/src/cinema/look/toy/face.ts');
const FRm = await import(WT + '/src/cinema/look/toy/face-rig.ts');
const { PUCKER, FUNNEL } = await import(WT + '/src/cinema/look/toy/sculpt-face.ts');
/** face.ts poseChannels' mouth conditioning (ROUND_OVER), replicated */
function condition(c: Record<string, number>) {
  const FR = FRm;
  const op = 1 - ROUND_OVER.open * Math.min(1, c.jawOpen * 2.5);
  for (const k of ['lipCornerDepressL', 'lipCornerDepressR', 'mouthSide', 'dimpleL', 'dimpleR']) c[k] *= op;
  const nar = PUCKER.narrow * c.lipPucker + FUNNEL.narrow * c.lipFunnel;
  if (nar > ROUND_OVER.narrowMax) { c.lipPucker *= ROUND_OVER.narrowMax / nar; c.lipFunnel *= ROUND_OVER.narrowMax / nar; }
  const rnd = Math.min(1, c.lipPucker + ROUND_OVER.funnel * c.lipFunnel);
  const ro = Math.min(rnd, c.jawOpen * 2.5) * (1 - (FR.sealOf ? FR.sealOf(c.lipPucker) : 0));
  if (ro > 0) {
    c.lowerLipDepressL += ROUND_OVER.lowLip * ro; c.lowerLipDepressR += ROUND_OVER.lowLip * ro;
    c.lipCornerDepressL += ROUND_OVER.corners * ro; c.lipCornerDepressR += ROUND_OVER.corners * ro;
    c.upperLipRaiseL += ROUND_OVER.upLip * ro; c.upperLipRaiseR += ROUND_OVER.upLip * ro;
  }
  if (rnd > 0) {
    const k = 1 - ROUND_OVER.corner * rnd;
    c.lipCornerPullL *= k; c.lipCornerPullR *= k;
    c.lipStretchL *= 1 - ROUND_OVER.stretch * rnd; c.lipStretchR *= 1 - ROUND_OVER.stretch * rnd;
  }
  return c;
}
const out = process.argv[2];
const id = (process.argv[3] ?? 'june') as 'june';
mkdirSync(out, { recursive: true });
const d = buildPiece(id, 'face');
const P0 = d.attrs.position.array as Float32Array;
const I = d.index as ArrayLike<number>;
const MP = FR.MORPHS.map((m: string) => d.attrs[`mp_${m}`].array as Float32Array);
const F = FACE[id];
const SIDE = !!process.env.SIDE;
// the mouth's front at rest (max z near the mouth's middle); what lies DEEP behind it inside the opening is the mouth's inside
let mFront = -1e9;
for (let j = 0; j < P0.length / 3; j++) if (Math.abs(P0[j * 3 + 1] - FACE[(process.argv[3] ?? 'june') as 'june'].mouth.y) < 0.006 && Math.abs(P0[j * 3]) < 0.004) mFront = Math.max(mFront, P0[j * 3 + 2]);
const DEEP = Number(process.env.DEEP ?? 0.009);
const W = 300, H = 200;
const hw = F.mouth.hw * 2.0, hh = (hw * H) / W;
const poses: Record<string, Record<string, number>> = { ...FR.VISEME_CH, ...(process.env.POSES ? JSON.parse(process.env.POSES) : {}) };
const want = process.argv[4]?.split(',');
for (const [name, ch] of Object.entries(poses)) {
  if (want && !want.includes(name)) continue;
  const c = FR.clampCh(condition(FR.addCh(FR.zeroCh(), ch)));
  const w = FR.morphWeights(c);
  const P = new Float32Array(P0);
  for (let i = 0; i < w.length; i++) if (w[i]) { const D = MP[i]; for (let j = 0; j < P.length; j++) P[j] += D[j] * w[i]; }
  // view: front (x right, y up, depth z) or side (z right, y up, depth x)
  const X = (j: number) => (SIDE ? P[j * 3 + 2] : P[j * 3]);
  const Z = (j: number) => (SIDE ? -P[j * 3] : P[j * 3 + 2]);
  let cz = 0;
  if (SIDE) { let mx = -1e9; for (let j = 0; j < P.length / 3; j++) if (Math.abs(P[j * 3 + 1] - F.mouth.y) < 0.02 && Math.abs(P[j * 3]) < 0.01) mx = Math.max(mx, P[j * 3 + 2]); cz = mx - hw * 0.6; }
  const sx = (x: number) => ((x - cz + hw) / (2 * hw)) * W, sy = (y: number) => ((F.mouth.y + hh - y) / (2 * hh)) * H;
  const zb = new Float32Array(W * H).fill(-1e9), sh = new Float32Array(W * H);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], cc = I[t + 2];
    const ax = sx(X(a)), ay = sy(P[a * 3 + 1]), bx = sx(X(b)), by = sy(P[b * 3 + 1]), cx = sx(X(cc)), cy = sy(P[cc * 3 + 1]);
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-12) continue;
    if (!process.env.BACK && area > 0 !== SIDE) continue;
    // the triangle's normal (3D) for shading
    const ux = X(b) - X(a), uy = P[b * 3 + 1] - P[a * 3 + 1], uz = Z(b) - Z(a);
    const vx = X(cc) - X(a), vy = P[cc * 3 + 1] - P[a * 3 + 1], vz = Z(cc) - Z(a);
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const lam = Math.max(0, 0.35 * nx + 0.55 * ny + 0.76 * nz);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let py = y0; py <= y1; py++)
      for (let px = x0; px <= x1; px++) {
        const qx = px + 0.5, qy = py + 0.5;
        const w0 = ((bx - qx) * (cy - qy) - (cx - qx) * (by - qy)) / area;
        const w1 = ((cx - qx) * (ay - qy) - (ax - qx) * (cy - qy)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * Z(a) + w1 * Z(b) + w2 * Z(cc);
        const k = py * W + px;
        if (z <= zb[k]) continue;
        zb[k] = z;
        sh[k] = lam;
      }
  }
  // the opening: uncovered pixels connected to the mouth's centre (front view)
  let ow = 0, oh = 0;
  if (!SIDE) {
    const seen = new Uint8Array(W * H);
    const c0 = Math.round(sy(F.mouth.y)) * W + Math.round(W / 2);
    let start = -1;
    for (let r = 0; r < 12 && start < 0; r++) for (const k of [c0 - r * W, c0 + r * W]) if (k >= 0 && k < W * H && (zb[k] < -1e8 || zb[k] < mFront - DEEP)) { start = k; break; }
    let xmin = W, xmax = -1, ymin = H, ymax = -1;
    if (start >= 0) {
      const st = [start];
      seen[start] = 1;
      while (st.length) {
        const k = st.pop()!;
        const x = k % W, y = (k / W) | 0;
        xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
        for (const n of [k - 1, k + 1, k - W, k + W]) if (n >= 0 && n < W * H && !seen[n] && (zb[n] < -1e8 || zb[n] < mFront - DEEP)) { seen[n] = 1; st.push(n); }
      }
      ow = ((xmax - xmin + 1) / W) * 2 * hw; oh = ((ymax - ymin + 1) / H) * 2 * hh;
    }
  }
  const img = Buffer.alloc(W * H * 3);
  for (let k = 0; k < W * H; k++) {
    const v = zb[k] < -1e8 || (!SIDE && zb[k] < mFront - DEEP) ? 0 : Math.round(40 + 200 * sh[k]);
    img[k * 3] = v; img[k * 3 + 1] = Math.round(v * 0.82); img[k * 3 + 2] = Math.round(v * 0.7);
  }
  writeFileSync(`${out}/${name}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), img]));
  console.log(name.padEnd(10), SIDE ? '' : `opening ${(ow * 1000).toFixed(1)} x ${(oh * 1000).toFixed(1)} (mouth hw ${(F.mouth.hw * 1000).toFixed(1)}) aspect ${(ow / Math.max(1e-6, oh)).toFixed(2)}`);
}
