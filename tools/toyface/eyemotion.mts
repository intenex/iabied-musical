// How the eyes MOVE, every frame of a film (pixar-face, run 7; the user's note: "smooth, natural eyes"). Posed fast (no
// rendering) at 30 fps, per character on screen: the eyes' turn in the head as face.ts poses them (before any lens:
// `&toyfacelog`'s turn, lidsAt, blinkL) where the face is toward the lens (FACING), the head's direction (`&toyposelog`'s hf) and the gaze in the world (head + eyes).
//   npx tsx tools/toyface/eyemotion.mts --base http://127.0.0.1:5192 --video book-01 [--from A --to B] [--json out.json]
// Reports, per character:
//   saccades     gaze shifts (runs of frames over SAC deg/frame): count per second, amplitude, frames, and the SLOW ones
//                (taking more frames than a real saccade of that size, 21 ms + 2.2 ms/deg, rounded up, + 1, the head still)
//   darts        the eyes (in the head) out and back within DART frames (over DART_A deg each way): a flick
//   glides       runs of 4+ frames of slow gaze motion (GLIDE..SAC deg/frame) with the head still: swimming eyes
//   turns        head turns (runs over TURN deg/frame, TURN_A deg or more): whether the eyes lead (their shift starts no later
//                than the head's), and whether a big one (BLINK_A+ deg) has a blink near its start
//   lid snaps    an upper lid moving over LID rad in one frame with no blink
// and lists the worst moments of each kind.
import { launch, openRenderPage } from '../../render/browser.ts';
import { writeFileSync } from 'node:fs';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i];
  if (!k.startsWith('--')) continue;
  const v = process.argv[i + 1];
  if (v === undefined || v.startsWith('--')) args.set(k.slice(2), '1');
  else (args.set(k.slice(2), v), i++);
}
const base = args.get('base') ?? 'http://127.0.0.1:5192';
const video = args.get('video') ?? 'book-01';
const PIN = 18.5, FACING = 0.25, FPS = 30, SAC = 1.5, DART = 4, DART_A = 2, GLIDE = 0.35, TURN = 1.0, TURN_A = 15, BLINK_A = 25, LID = 0.12;
const browser = await launch();
const { page, duration } = await openRenderPage(browser, base, video, 640, 360, '&toyqa=1&toyfacelog&toyposelog' + (args.get('q') ?? ''));
const a = Number(args.get('from') ?? 0), b = Math.min(duration - 0.05, Number(args.get('to') ?? duration));
const ts: number[] = [];
for (let f = Math.ceil(a * FPS); f <= Math.floor(b * FPS); f++) ts.push(+(f / FPS).toFixed(5));
type Row = { t: number; cam: { pos: number[]; quat: number[]; fov: number; aspect: number; shot: string }; by: Record<string, { turn: number[][]; lids: number[][]; blink: number[]; hf: number[]; hw: number[]; gz: number[][]; ew: number[][]; lw: number[] | null }> };
const rows = (await page.evaluate(async (ts) => {
  const api = (window as unknown as { __toyQA: { fast: boolean; camAt(ts: number[]): Promise<{ pos: number[]; quat: number[]; fov: number; aspect: number; shot: string }[]> } }).__toyQA;
  const g = globalThis as unknown as { __toyFaceLog?: Record<string, { turn?: number[][]; lidsAt?: number[][]; blinkL?: number[]; gazeW?: number[][]; eyeW?: number[][]; lookW?: number[] | null }>; __toyPoseLog?: { t: number; id: string; hf: number[]; hw: number[]; look?: number[] }[] };
  const out: Row[] = [];
  for (const t of ts) {
    g.__toyFaceLog = {};
    g.__toyPoseLog = [];
    const cam = (await api.camAt([t]))[0];
    const by: Row['by'] = {};
    for (const p of g.__toyPoseLog ?? []) {
      if (Math.abs(p.t - t) > 1e-6) continue;
      const id = String(p.id).toLowerCase();
      const f = g.__toyFaceLog?.[id];
      if (!f?.turn) continue;
      by[id] = { turn: f.turn, lids: f.lidsAt ?? [], blink: f.blinkL ?? [], hf: p.hf, hw: p.hw, gz: f.gazeW ?? [], ew: f.eyeW ?? [], lw: f.lookW ?? null };
    }
    out.push({ t, cam, by });
  }
  return out;
}, ts)) as Row[];
await browser.close();

const deg = (r: number) => (r * 180) / Math.PI;
// on screen: the head inside the frame
const onScreen = (r: Row, hw: number[]) => {
  const [qx, qy, qz, qw] = r.cam.quat;
  const v = [hw[0] - r.cam.pos[0], hw[1] - r.cam.pos[1], hw[2] - r.cam.pos[2]];
  // rotate v by the camera's inverse quaternion
  const ix = qw * v[0] - qy * v[2] + qz * v[1], iy = qw * v[1] - qz * v[0] + qx * v[2], iz = qw * v[2] - qx * v[1] + qy * v[0], iw = qx * v[0] + qy * v[1] + qz * v[2];
  const x = ix * qw + iw * qx + iy * qz - iz * qy, y = iy * qw + iw * qy + iz * qx - ix * qz, z = iz * qw + iw * qz + ix * qy - iy * qx;
  if (z > -0.1) return false;
  const tv = Math.tan((r.cam.fov * Math.PI) / 360), th = tv * r.cam.aspect;
  return Math.abs(x / -z) < th * 1.05 && Math.abs(y / -z) < tv * 1.05;
};
const ids = [...new Set(rows.flatMap((r) => Object.keys(r.by)))];
const report: Record<string, unknown> = {};
for (const id of ids) {
  // per frame: eye-in-head yaw/pitch (deg; + toward the head's +x / down), head yaw/pitch, gaze = head + eye, blink, lid
  const S = rows.map((r) => {
    const x = r.by[id];
    if (!x || !onScreen(r, x.hw)) return null;
    // (and the face toward the lens: its eyes seen)
    const tc = [r.cam.pos[0] - x.hw[0], r.cam.pos[1] - x.hw[1], r.cam.pos[2] - x.hw[2]], tl = Math.hypot(...tc) || 1;
    if ((x.hf[0] * tc[0] + x.hf[1] * tc[1] + x.hf[2] * tc[2]) / tl < FACING) return null;
    const ey = deg((x.turn[0][0] - x.turn[1][0]) / 2), ep = deg((x.turn[0][1] + x.turn[1][1]) / 2);
    const hy = deg(Math.atan2(x.hf[0], x.hf[2])), hp = -deg(Math.asin(Math.max(-1, Math.min(1, x.hf[1]))));
    // (the gaze in the world: the two eyes' mean; the look target's direction from between them)
    const gv0 = [0, 1, 2].map((k) => (x.gz[0][k] + x.gz[1][k]) / 2), ec = [0, 1, 2].map((k) => (x.ew[0][k] + x.ew[1][k]) / 2);
    const gy = deg(Math.atan2(gv0[0], gv0[2])), gp = -deg(Math.atan2(gv0[1], Math.hypot(gv0[0], gv0[2])));
    const lv = x.lw ? [x.lw[0] - ec[0], x.lw[1] - ec[1], x.lw[2] - ec[2]] : null;
    const ly = lv ? deg(Math.atan2(lv[0], lv[2])) : NaN, lp = lv ? -deg(Math.atan2(lv[1], Math.hypot(lv[0], lv[2]))) : NaN;
    return { t: r.t, ey, ep, hy, hp, gy, gp, ly, lp, blink: Math.max(...x.blink), lid: ((x.lids[0]?.[0] ?? 0) + (x.lids[1]?.[0] ?? 0)) / 2 };
  });
  const sp = (i: number, k: 'g' | 'h' | 'e') => {
    const p = S[i - 1], c = S[i];
    if (!p || !c) return NaN;
    const dy = (c as never)[`${k}y`] - (p as never)[`${k}y`], dp = (c as never)[`${k}p`] - (p as never)[`${k}p`];
    return Math.hypot(dy, dp);
  };
  const n = S.length, on = S.filter(Boolean).length;
  if (on < 15) continue;
  const gv = S.map((_, i) => (i ? sp(i, 'g') : NaN)), hv = S.map((_, i) => (i ? sp(i, 'h') : NaN));
  // saccades: runs of frames over SAC
  const sacs: { t: number; amp: number; frames: number; slow: boolean; peak: number }[] = [];
  for (let i = 1; i < n; i++) {
    if (!(gv[i] > SAC)) continue;
    let j = i;
    while (j + 1 < n && gv[j + 1] > SAC) j++;
    const s0 = S[i - 1]!, s1 = S[j]!;
    const amp = Math.hypot(s1.gy - s0.gy, s1.gp - s0.gp);
    const frames = j - i + 1;
    const exp = Math.ceil(((21 + 2.2 * amp) / 1000) * FPS);
    let headMax = 0, blinkMax = 0;
    for (let q = i; q <= j; q++) (headMax = Math.max(headMax, hv[q] || 0), (blinkMax = Math.max(blinkMax, S[q]?.blink ?? 0)));
    // (under a blink the move is hidden: not judged slow)
    sacs.push({ t: S[i]!.t, amp, frames, slow: frames > exp + 1 && headMax < TURN && blinkMax < 0.6, peak: Math.max(...gv.slice(i, j + 1)) });
    i = j;
  }
  // darts: the eyes (in the head) move > DART_A and come back within DART frames: a flick of the eyes' own
  const ev = S.map((_, i) => (i ? sp(i, 'e') : NaN));
  const darts: { t: number; amp: number; frames: number }[] = [];
  for (let i = 1; i + 1 < n; i++) {
    const s0 = S[i - 1];
    if (!s0 || !S[i] || !(ev[i] > SAC)) continue;
    for (let j = i + 1; j <= Math.min(n - 1, i + DART); j++) {
      const sj = S[j];
      if (!sj) break;
      const out = Math.max(...S.slice(i, j).map((s) => (s ? Math.hypot(s.ey - s0.ey, s.ep - s0.ep) : 0)));
      const gout = Math.max(...S.slice(i, j).map((s) => (s ? Math.hypot(s.gy - s0.gy, s.gp - s0.gp) : 0)));
      // (and the gaze with them: an eye's counter-turn to a head bob keeps the gaze, and isn't one)
      if (out > DART_A && gout > DART_A && Math.hypot(sj.ey - s0.ey, sj.ep - s0.ep) < out * 0.35 && Math.hypot(sj.gy - s0.gy, sj.gp - s0.gp) < gout * 0.35) {
        darts.push({ t: S[i]!.t, amp: out, frames: j - i + 1 });
        i = j;
        break;
      }
    }
  }
  // glides: 4+ frames of slow gaze motion, the head still
  const glides: { t: number; frames: number; amp: number }[] = [];
  for (let i = 1; i < n; i++) {
    const slow = (q: number) => gv[q] > GLIDE && gv[q] <= SAC && !(hv[q] > 0.5);
    if (!slow(i)) continue;
    let j = i;
    while (j + 1 < n && slow(j + 1)) j++;
    if (j - i + 1 >= 4) {
      const s0 = S[i - 1]!, s1 = S[j]!;
      glides.push({ t: S[i]!.t, frames: j - i + 1, amp: Math.hypot(s1.gy - s0.gy, s1.gp - s0.gp) });
    }
    i = j;
  }
  // head turns
  const turns: { t: number; amp: number; lead: number; blink: boolean; big: boolean }[] = [];
  for (let i = 1; i < n; i++) {
    if (!(hv[i] > TURN)) continue;
    let j = i;
    while (j + 1 < n && hv[j + 1] > TURN * 0.5) j++;
    const s0 = S[i - 1]!, s1 = S[j]!;
    const amp = Math.hypot(s1.hy - s0.hy, s1.hp - s0.hp);
    if (amp >= TURN_A) {
      // the gaze's shift onset: the first frame within [-6, +6] of the head's with gaze speed > the head's + 1
      let g0 = NaN;
      for (let q = Math.max(1, i - 6); q <= Math.min(n - 1, i + 6); q++) if (gv[q] > (hv[q] || 0) + 1) { g0 = q; break; }
      let bl = 0;
      for (let q = Math.max(0, i - 4); q <= Math.min(n - 1, i + 8); q++) bl = Math.max(bl, S[q]?.blink ?? 0);
      turns.push({ t: S[i]!.t, amp, lead: Number.isFinite(g0) ? i - g0 : NaN, blink: bl > 0.6, big: amp >= BLINK_A });
    }
    i = j;
  }
  // lid snaps
  const lids: { t: number; d: number }[] = [];
  for (let i = 1; i < n; i++) {
    const p = S[i - 1], c = S[i];
    if (!p || !c || p.blink > 0.08 || c.blink > 0.08) continue;
    const d = Math.abs(c.lid - p.lid);
    if (d > LID) lids.push({ t: c.t, d });
  }
  // swim: during fixations (no saccade, the target still: its direction moving under SAC/3 deg/frame), how fast the gaze's error
  // to the target changes (deg/s): the eyes wandering off what they look at
  let swimSum = 0, swimN = 0;
  for (let i = 1; i < n; i++) {
    const p = S[i - 1], c = S[i];
    if (!p || !c || !(gv[i] <= SAC) || !Number.isFinite(c.ly) || !Number.isFinite(p.ly)) continue;
    if (Math.hypot(c.ly - p.ly, c.lp - p.lp) > SAC / 3 || c.blink > 0.3) continue;
    const e0 = [p.gy - p.ly, p.gp - p.lp], e1 = [c.gy - c.ly, c.gp - c.lp];
    swimSum += Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
    swimN++;
  }
  // pinned: frames with an eye at its turn's limit (EYE_TURN.max 20 deg: over PIN deg), by shot kind, and the runs
  const pinned: Record<string, number> = {};
  const pinRuns: { t: number; frames: number; shot: string }[] = [];
  for (let i = 0; i < n; i++) {
    const c = S[i];
    if (!c || Math.abs(c.ey) < PIN) continue;
    const kind = rows[i].cam.shot.split('|')[0];
    pinned[kind] = (pinned[kind] ?? 0) + 1;
    let j = i;
    while (j + 1 < n && S[j + 1] && Math.abs(S[j + 1]!.ey) >= PIN) j++;
    if (j > i) pinRuns.push({ t: c.t, frames: j - i + 1, shot: rows[i].cam.shot });
    for (let q = i + 1; q <= j; q++) pinned[rows[q].cam.shot.split('|')[0]] = (pinned[rows[q].cam.shot.split('|')[0]] ?? 0) + 1;
    i = j;
  }
  const secs = on / FPS;
  const fix = gv.filter((v, i) => Number.isFinite(v) && v <= SAC && !(hv[i] > 0.5));
  const drift = fix.length ? fix.reduce((s, v) => s + v, 0) / fix.length : 0;
  const lead = turns.filter((x) => Number.isFinite(x.lead));
  report[id] = {
    seconds: +secs.toFixed(1),
    saccades: { n: sacs.length, perSec: +(sacs.length / secs).toFixed(2), slow: sacs.filter((x) => x.slow).length, ampMedian: +([...sacs.map((x) => x.amp)].sort((p, q) => p - q)[Math.floor(sacs.length / 2)] ?? 0).toFixed(1) },
    darts: darts.length,
    glides: { n: glides.length, seconds: +(glides.reduce((s, x) => s + x.frames, 0) / FPS).toFixed(2) },
    fixationDrift: +(drift * FPS).toFixed(2),
    swim: +((swimSum / Math.max(1, swimN)) * FPS).toFixed(2),
    turns: { n: turns.length, eyesLead: lead.filter((x) => x.lead >= 0).length, eyesLag: lead.filter((x) => x.lead < 0).length, big: turns.filter((x) => x.big).length, bigWithBlink: turns.filter((x) => x.big && x.blink).length },
    lidSnaps: lids.length,
    pinned,
    worst: {
      slowSaccades: sacs.filter((x) => x.slow).sort((p, q) => q.amp - p.amp).slice(0, 5).map((x) => `${x.t.toFixed(2)} ${x.amp.toFixed(1)}deg/${x.frames}f`),
      darts: darts.sort((p, q) => q.amp - p.amp).slice(0, 5).map((x) => `${x.t.toFixed(2)} ${x.amp.toFixed(1)}deg/${x.frames}f`),
      glides: glides.sort((p, q) => q.frames - p.frames).slice(0, 5).map((x) => `${x.t.toFixed(2)} ${x.frames}f ${x.amp.toFixed(1)}deg`),
      eyesLag: lead.filter((x) => x.lead < 0).sort((p, q) => p.lead - q.lead).slice(0, 5).map((x) => `${x.t.toFixed(2)} ${x.amp.toFixed(0)}deg lag ${-x.lead}f`),
      bigNoBlink: turns.filter((x) => x.big && !x.blink).slice(0, 5).map((x) => `${x.t.toFixed(2)} ${x.amp.toFixed(0)}deg`),
      lidSnaps: lids.sort((p, q) => q.d - p.d).slice(0, 5).map((x) => `${x.t.toFixed(2)} ${x.d.toFixed(2)}rad`),
      pinned: pinRuns.filter((x) => !/^(wide|establish)/.test(x.shot)).sort((p, q) => q.frames - p.frames).slice(0, 5).map((x) => `${x.t.toFixed(2)} ${x.frames}f ${x.shot}`),
    },
  };
}
console.log(JSON.stringify({ video, report }));
if (args.get('json')) writeFileSync(args.get('json')!, JSON.stringify({ video, report }));
