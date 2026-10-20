/**
 * RETIME: shorten a scene's @beats in its already-mixed audio and timing, for a machine that can't re-assemble
 * the scene (the voice tool needs the next song's stems, songs/NN/work/stems, to cut the vamp, and they aren't
 * on every machine).
 *
 *   1. edit the @beat values in show/book/NN-*.md (the source of truth: a re-assembly gives the same scene)
 *   2. npx tsx tools/voice/retime.ts book-12 [--dry]
 *
 * For every main-track beat whose script value is now shorter than the timing says, it cuts the silence at the
 * beat's end, [beat start + new, beat start + old). That is exactly where the assembler's timeline would close
 * up: everything written after the beat moves earlier by the difference, lines and staging alike. It splices
 * public/show/audio/<id>.m4a there (a short equal-power crossfade over the room tone), shifts every time in
 * public/show/timing/<id>.json (lines, words, letters, tags, events, the vamp's start, the duration), and
 * updates public/show/index.json. It refuses a cut inside a line or once the vamp has started (that would
 * break its bar line: re-assemble those on a machine with the stems), and only shortens (a longer beat needs
 * the assembler). Side questions keep their own clips and aren't touched.
 *
 * Each run adds its cuts to the timing's `retimed` list ([[old t0, old t1], …] in the timing's seconds before the
 * run), so anything keyed to the old times (the released films' camera pins, look-approved.ts) can map a time back:
 * beforeRetime (src/show/retime-map.ts).
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseScript } from '../../src/show/script.ts';
import type { SceneTiming } from '../../src/show/types.ts';
import { decode, encodeM4a, probeDuration, SR, writeWav } from './audio.ts';
import { ROOT } from './eleven.ts';

/** the splice's crossfade (s), centred on each cut's edges */
const XFADE = 0.04;
/** a cut keeps clear of any line by at least this (s) */
const CLEAR = 0.05;
/** and ends this long before the vamp starts (s) */
const VAMP_CLEAR = 0.1;

const id = process.argv.slice(2).find((a) => !a.startsWith('--'));
const dry = process.argv.includes('--dry');
if (!id) {
  console.log('usage: npx tsx tools/voice/retime.ts book-NN [--dry]');
  process.exit(1);
}
const book = join(ROOT, 'show', 'book');
const file = readdirSync(book).find((f) => f.startsWith(`${id.replace(/^book-/, '')}-`) && f.endsWith('.md'));
if (!file) throw new Error(`no show/book file for ${id}`);
const script = parseScript(readFileSync(join(book, file), 'utf8'), `show/book/${file}`);
const timingPath = join(ROOT, 'public', 'show', 'timing', `${id}.json`);
const audioPath = join(ROOT, 'public', 'show', 'audio', `${id}.m4a`);
const T = JSON.parse(readFileSync(timingPath, 'utf8')) as SceneTiming;

// 1. the cuts: each main-track beat the script now makes shorter
const want = new Map<number, number>();
for (const it of script.items) if (it.kind === 'beat' && !it.side) want.set(it.src, it.seconds);
const cuts: [number, number][] = [];
for (const e of T.events) {
  if (e.kind !== 'beat') continue;
  const old = Number(e.text);
  const now = want.get(e.src);
  if (now === undefined) throw new Error(`${id}: the beat at ${e.t} s (src ${e.src}) is gone from the script; re-assemble`);
  if (now > old + 1e-6) throw new Error(`${id}: the beat at ${e.t} s (src ${e.src}) is longer now (${old} → ${now} s); re-assemble`);
  if (old - now < 1e-6) continue;
  cuts.push([e.t + now, e.t + old]);
}
cuts.sort((a, b) => a[0] - b[0]);
if (!cuts.length) {
  console.log(`[retime] ${id}: no beat is shorter in the script than in the timing; nothing to do`);
  process.exit(0);
}
const vamp = T.music?.underscore?.t0 ?? Infinity;
for (const [a, b] of cuts) {
  const hit = T.lines.find((l) => l.t0 < b + CLEAR && l.t1 > a - CLEAR);
  if (hit) throw new Error(`${id}: the cut ${a.toFixed(3)}–${b.toFixed(3)} s touches line ${hit.i} (${hit.t0}–${hit.t1} s)`);
  if (b > vamp - VAMP_CLEAR) throw new Error(`${id}: the cut ${a.toFixed(3)}–${b.toFixed(3)} s is inside the vamp (from ${vamp} s): re-assemble it where the stems are`);
  const inside = T.events.filter((e) => e.t > a + 1e-6 && e.t < b - 1e-6);
  if (inside.length) console.log(`[retime] ${id}: note, ${inside.length} event(s) inside the cut ${a.toFixed(2)}–${b.toFixed(2)} s move to its start: ${inside.map((e) => e.text).join('; ')}`);
}
const map = (t: number) => {
  let d = 0;
  for (const [a, b] of cuts) d += Math.min(b - a, Math.max(0, t - a));
  return r3(t - d);
};
const removed = cuts.reduce((s, [a, b]) => s + b - a, 0);
for (const [a, b] of cuts) console.log(`[retime] ${id}: cut ${a.toFixed(3)}–${b.toFixed(3)} s (${(b - a).toFixed(2)} s)`);
console.log(`[retime] ${id}: ${T.duration} s → ${r3(T.duration - removed)} s (−${removed.toFixed(2)} s)`);
if (dry) process.exit(0);

// 2. the audio: the kept stretches, joined with an equal-power crossfade at each cut
const x = decode(audioPath, { channels: 2 });
const n = x.length >> 1;
const xf = Math.round(XFADE * SR);
const keep: [number, number][] = [];
let from = 0;
for (const [a, b] of cuts) {
  keep.push([from, Math.round(a * SR)]);
  from = Math.round(b * SR);
}
keep.push([from, n]);
const total = keep.reduce((s, [a, b]) => s + (b - a), 0);
const out = new Float32Array(total * 2);
const joins: { o: number; b: number; nb: number }[] = [];
let o = 0;
keep.forEach(([a, b], k) => {
  for (let i = a; i < b; i++, o++) {
    out[2 * o] = x[2 * i];
    out[2 * o + 1] = x[2 * i + 1];
  }
  if (k + 1 < keep.length) joins.push({ o, b, nb: keep[k + 1][0] });
});
// at each join, over XFADE centred on it: the old continuation past the cut's start fades out while the audio
// leading up to the cut's end fades in (both room tone)
const h = xf >> 1;
for (const { o: at, b, nb } of joins)
  for (let j = -h; j < h; j++) {
    const p = at + j;
    if (p < 0 || p >= total) continue;
    const u = (j + h) / xf;
    const ia = Math.min(n - 1, Math.max(0, b + j));
    const ib = Math.min(n - 1, Math.max(0, nb + j));
    for (let c = 0; c < 2; c++) out[2 * p + c] = x[2 * ia + c] * Math.cos((u * Math.PI) / 2) + x[2 * ib + c] * Math.sin((u * Math.PI) / 2);
  }
const tmp = join(ROOT, 'out', 'retime');
mkdirSync(tmp, { recursive: true });
const wav = join(tmp, `${id}.wav`);
writeWav(wav, out, 2);
encodeM4a(wav, audioPath);

// 3. the timing
const t1 = T.duration - removed;
T.duration = r3(t1);
for (const l of T.lines) {
  l.t0 = map(l.t0);
  l.t1 = map(l.t1);
  for (const w of l.words) (w.t0 = map(w.t0)), (w.t1 = map(w.t1));
  if (l.chars) (l.chars.t0 = l.chars.t0.map(map)), (l.chars.t1 = l.chars.t1.map(map));
  for (const g of l.tagTimes ?? []) (g.t0 = map(g.t0)), (g.t1 = map(g.t1));
}
for (const e of T.events) {
  e.t = map(e.t);
  if (e.kind === 'beat') e.text = String(want.get(e.src));
}
if (T.music?.underscore) T.music.underscore.t0 = map(T.music.underscore.t0);
T.retimed = [...(T.retimed ?? []), { cuts: cuts.map(([a, b]) => [r3(a), r3(b)] as [number, number]) }];
T.generatedAt = new Date().toISOString();
writeFileSync(timingPath, JSON.stringify(T, null, 1) + '\n');
const real = probeDuration(audioPath);
if (Math.abs(real - T.duration) > 0.03) throw new Error(`${id}: the m4a is ${real.toFixed(3)} s but the timing says ${T.duration} s`);

// 4. the index
const idxPath = join(ROOT, 'public', 'show', 'index.json');
const idx = JSON.parse(readFileSync(idxPath, 'utf8')) as { generatedAt: string; clips: Record<string, { duration: number }> };
if (idx.clips[id]) idx.clips[id].duration = T.duration;
idx.generatedAt = new Date().toISOString();
writeFileSync(idxPath, JSON.stringify(idx, null, 1) + '\n');
console.log(`[retime] ${id}: wrote ${relative(ROOT, audioPath)} (${real.toFixed(3)} s), ${relative(ROOT, timingPath)} (its \`retimed\` cuts) and the index`);

function r3(v: number) {
  return Math.round(v * 1000) / 1000;
}
