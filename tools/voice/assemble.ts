/**
 * Scene assembly: lay the voiced lines on a timeline, mix the dialogue (and the
 * underscore vamp), write public/show/audio/<id>.m4a and the SceneTiming JSON
 * public/show/timing/<id>.json (side questions: <id>~<side>.*).
 *
 * Every pacing and mix constant is named here; change one and re-run
 * `scene <id>` (cached clips make that free).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { SceneScript, SceneTiming, ScriptItem, ScriptLine, TimedDialogue, TimedEvent } from '../../src/show/types.ts';
import { fitToSpan, mapAlignment, type Mapped } from './align.ts';
import { db, decode, encodeM4a, frameRms, loudness, probeDuration, SR, undb, writeWav } from './audio.ts';
import { activeLevel, type Voiced } from './clips.ts';
import { ROOT } from './eleven.ts';
import { loadVamp, renderVamp } from './underscore.ts';

// ---------------------------------------------------------------- pacing (seconds)
/** silence before the first line */
export const HEAD = 0.6;
/** after the last line (the vamp keeps playing through it) */
export const TAIL = 0.8;
/** between two lines when the speaker changes */
export const GAP_CHANGE = 0.3;
/** between two lines by the same speaker */
export const GAP_SAME = 0.18;
/** a line ending in -- is cut into this early by the next line */
export const OVERLAP = 0.25;
/** silence kept around each clip's speech when trimming */
export const PAD = 0.04;
/** fade at each trimmed clip edge */
const EDGE_FADE = 0.008;
/** how far trimming looks past the aligned words for breaths and tails (a leading [tag] looks from the clip's start) */
const REACH_BEFORE = 0.4;
const REACH_AFTER = 0.5;
/** frames this far below the clip's loudest are silence */
const SPEECH_FLOOR_DB = -45;
/** pauses shorter than this are inside a sound; sounds shorter than MIN_SOUND are clicks */
const MERGE_GAP = 0.2;
const MIN_SOUND = 0.08;
/** a word is still being said while the audio is within this of the clip's loudest */
const WORD_FLOOR_DB = -30;

// ---------------------------------------------------------------- mix (dB)
/** integrated loudness of the dialogue */
export const DIALOGUE_LUFS = -18;
/** each clip is pulled this fraction of the way toward the scene's median level (keeps the acting's dynamics, evens the takes) */
const LEVEL_EVEN = 0.5;
const LEVEL_MAX = 4;
/** the vamp's level relative to the dialogue, and how much more it ducks while someone speaks */
export const VAMP_UNDER_DB = -16;
export const DUCK_DB = -5;
/** seconds for the vamp to fade in; the duck's attack and release */
export const VAMP_FADE_IN = 2;
const DUCK_ATTACK = 0.12;
const DUCK_RELEASE = 0.45;
/** sample peak ceiling of the final mix */
const CEILING_DB = -1;

export const OUT_AUDIO = join(ROOT, 'public', 'show', 'audio');
export const OUT_TIMING = join(ROOT, 'public', 'show', 'timing');
export const MIX_DIR = join(ROOT, 'out', 'voice-mix');

export interface ClipPlan {
  scene: SceneScript;
  /** the scene file (repo-relative) */
  file: string;
  /** undefined for the scene's main clip */
  side?: string;
  /** the items of this clip, in order */
  items: ScriptItem[];
  lines: ScriptLine[];
  /** previous/next text sent along for prosody (not part of the cache key) */
  context: Map<ScriptLine, { previous?: string; next?: string }>;
}

export const clipName = (p: { scene: SceneScript; side?: string }) => (p.side ? `${p.scene.meta.id}~${p.side}` : p.scene.meta.id);

/** the main clip and one clip per side question */
export function planClips(scene: SceneScript, file: string): ClipPlan[] {
  const all = scene.items;
  const mainLines = all.filter((x): x is ScriptLine => x.kind === 'line' && !x.side);
  const ctx = (seq: ScriptLine[], line: ScriptLine) => {
    const k = seq.indexOf(line);
    return { previous: seq[k - 1]?.text, next: seq[k + 1]?.text };
  };
  const main: ClipPlan = {
    scene,
    file,
    items: all.filter((x) => !x.side),
    lines: mainLines,
    context: new Map(mainLines.map((l) => [l, ctx(mainLines, l)])),
  };
  const plans = [main];
  for (const s of scene.sides) {
    const items = all.filter((x) => x.side === s.id);
    const lines = items.filter((x): x is ScriptLine => x.kind === 'line');
    const first = all.indexOf(items[0]);
    const last = all.indexOf(items[items.length - 1]);
    // the side question branches off the main line before it and returns to the one after it
    const before = all.slice(0, first).filter((x): x is ScriptLine => x.kind === 'line' && !x.side).pop();
    const after = all.slice(last + 1).find((x): x is ScriptLine => x.kind === 'line' && !x.side);
    const seq = [...(before ? [before] : []), ...lines, ...(after ? [after] : [])];
    plans.push({ scene, file, side: s.id, items, lines, context: new Map(lines.map((l) => [l, ctx(seq, l)])) });
  }
  return plans.filter((p) => p.lines.length);
}

interface Placed {
  line: ScriptLine;
  voiced: Voiced;
  mapped: Mapped;
  /** clip-local trim, samples */
  a: number;
  b: number;
  x: Float32Array;
  gainDb: number;
  /** timeline start, samples */
  pos: number;
}

/**
 * Speech span of a clip, from the audio. Active frames (within SPEECH_FLOOR_DB
 * of the clip's loudest) are grouped into sounds, bridging pauses shorter than
 * MERGE_GAP; sounds shorter than MIN_SOUND are clicks and dropped (the model
 * sometimes leaves a pop at the very end of a clip). The span runs from the
 * first to the last sound near the aligned words (a leading [tag] may be a
 * sigh or a laugh before them, so then it looks from the clip's start).
 * Returns the trim (with PAD) in samples and the onset/offset in seconds.
 */
function trim(x: Float32Array, m: Mapped, hasLeadingTag: boolean) {
  const hop = Math.round(SR * 0.01);
  const rms = frameRms(x, hop);
  let peak = 0;
  for (const v of rms) peak = Math.max(peak, v);
  const thr = Math.max(peak * undb(SPEECH_FLOOR_DB), undb(-70));
  const dur = x.length / SR;
  const w = m.words;
  let s0 = w.length ? w[0].t0 : 0;
  let s1 = w.length ? w[w.length - 1].t1 : dur;
  if (!(s1 > s0)) (s0 = 0), (s1 = dur);
  const lo = hasLeadingTag ? 0 : s0 - REACH_BEFORE;
  const hi = s1 + REACH_AFTER;
  const sounds: [number, number][] = [];
  for (let f = 0; f < rms.length; f++) {
    if (!(rms[f] > thr)) continue;
    const last = sounds[sounds.length - 1];
    if (last && (f - last[1]) * 0.01 <= MERGE_GAP) last[1] = f + 1;
    else sounds.push([f, f + 1]);
  }
  const keep = sounds.filter(([a, b]) => (b - a) * 0.01 >= MIN_SOUND && b * 0.01 > lo && a * 0.01 < hi);
  const onset = keep.length ? keep[0][0] * 0.01 : s0;
  const offset = keep.length ? Math.min(dur, keep[keep.length - 1][1] * 0.01) : s1;
  // the last speech-loud frame: where the last word really ends (the decay after it is just a tail)
  let fl = Math.round(offset / 0.01) - 1;
  while (fl > onset / 0.01 && !(rms[fl] > peak * undb(WORD_FLOOR_DB))) fl--;
  return {
    loudEnd: Math.min(offset, (fl + 1) * 0.01),
    a: Math.max(0, Math.round((onset - PAD) * SR)),
    b: Math.min(x.length, Math.round((offset + PAD) * SR)),
    onset,
    offset,
  };
}

export interface Assembled {
  name: string;
  timing: SceneTiming;
  audioPath: string;
  timingPath: string;
  report: string[];
  /** the underscore's bar length (for the bar-line check) */
  barSec?: number;
}

/**
 * Lay out and mix one clip. `levelRef` is the scene-wide median clip level so
 * the main clip and its side questions sit at the same level.
 */
export function assemble(plan: ClipPlan, voiced: Map<ScriptLine, Voiced>, levelRef: number | undefined, scratch: boolean): Assembled {
  const name = clipName(plan);
  const report: string[] = [];
  // 1. decode, map, trim, level
  const placed: Placed[] = plan.lines.map((line) => {
    const v = voiced.get(line);
    if (!v) throw new Error(`no voice for ${plan.file}:${line.src}`);
    const x = decode(v.path);
    const raw = mapAlignment(line.text, v.alignment);
    const { a, b, onset, offset, loudEnd } = trim(x, raw, /^\s*\[/.test(line.tts) && !scratch);
    const mapped = fitToSpan(raw, onset, offset, scratch ? offset : loudEnd);
    return { line, voiced: v, mapped, a, b, x, gainDb: 0, pos: 0 };
  });
  const levels = placed.map((p) => activeLevel(p.x.subarray(p.a, p.b)));
  const ref = levelRef ?? median(levels);
  placed.forEach((p, k) => (p.gainDb = clamp(LEVEL_EVEN * (ref - levels[k]), -LEVEL_MAX, LEVEL_MAX)));

  // 2. timeline
  const events: TimedEvent[] = [];
  let pending: ScriptItem[] = [];
  let prev: Placed | undefined;
  let li = 0;
  const flush = (lineStart: number | undefined, lineIndex: number | undefined) => {
    const prevEnd = prev ? (prev.pos + prev.b - prev.a) / SR : 0;
    for (const it of pending) {
      if (it.kind === 'line') continue;
      const t = it.kind === 'shot' && lineStart !== undefined ? lineStart : prevEnd;
      const text = it.kind === 'direction' ? it.text : it.kind === 'shot' ? it.spec : String(it.seconds);
      events.push({ t: r3(t), kind: it.kind, text, ...(lineIndex !== undefined ? { line: lineIndex } : {}), src: it.src });
    }
    pending = [];
  };
  for (const it of plan.items) {
    if (it.kind !== 'line') {
      pending.push(it);
      continue;
    }
    const p = placed[li];
    const beats = pending.reduce((s, x) => s + (x.kind === 'beat' ? x.seconds : 0), 0);
    let start: number;
    if (!prev) start = HEAD + beats;
    else {
      const prevEnd = (prev.pos + prev.b - prev.a) / SR;
      const gap = prev.line.interrupted && beats === 0 ? -OVERLAP : prev.line.speaker === it.speaker ? GAP_SAME : GAP_CHANGE;
      start = Math.max(prev.pos / SR, prevEnd + gap + beats);
    }
    p.pos = Math.round(start * SR);
    flush(start, li);
    prev = p;
    li++;
  }
  const lastEnd = prev ? (prev.pos + prev.b - prev.a) / SR : HEAD;
  flush(undefined, undefined);
  const total = Math.round((lastEnd + TAIL) * SR);
  const duration = total / SR;

  // 3. dialogue bus
  const dia = new Float32Array(total);
  const fade = Math.round(EDGE_FADE * SR);
  for (const p of placed) {
    const g = undb(p.gainDb);
    const n = p.b - p.a;
    for (let i = 0; i < n; i++) {
      const e = Math.min(1, i / fade, (n - 1 - i) / fade);
      dia[p.pos + i] += p.x[p.a + i] * g * e;
    }
  }
  mkdirSync(MIX_DIR, { recursive: true });
  const diaWav = join(MIX_DIR, `${name}-dialogue.wav`);
  writeWav(diaWav, stereo(dia), 2);
  const diaLufs = loudness(diaWav).I;
  const diaGain = Number.isFinite(diaLufs) ? undb(DIALOGUE_LUFS - diaLufs) : 1;
  report.push(`dialogue ${diaLufs.toFixed(1)} LUFS → ${DIALOGUE_LUFS} (${db(diaGain) >= 0 ? '+' : ''}${db(diaGain).toFixed(1)} dB)`);
  const mix = new Float32Array(total * 2);
  for (let i = 0; i < total; i++) mix[2 * i] = mix[2 * i + 1] = dia[i] * diaGain;

  // 4. underscore vamp (main clip only)
  let music: SceneTiming['music'];
  let barSec: number | undefined;
  const u = plan.scene.meta.underscore;
  if (u && !plan.side) {
    const vamp = loadVamp(u.song, MIX_DIR);
    const { start, audio, barsPlayed } = renderVamp(vamp, total, u.lead);
    const base = DIALOGUE_LUFS + VAMP_UNDER_DB - vamp.lufs;
    // duck envelope at 10 ms resolution
    const hop = Math.round(SR * 0.01);
    const frames = Math.ceil(total / hop);
    const target = new Float32Array(frames).fill(0);
    for (const p of placed) {
      const f0 = Math.max(0, Math.floor((p.pos / SR - DUCK_ATTACK) / 0.01));
      const f1 = Math.min(frames, Math.ceil((p.pos + p.b - p.a) / SR / 0.01));
      for (let f = f0; f < f1; f++) target[f] = DUCK_DB;
    }
    const env = new Float32Array(frames);
    let cur = 0;
    const kDown = 1 - Math.exp(-0.01 / (DUCK_ATTACK / 3));
    const kUp = 1 - Math.exp(-0.01 / (DUCK_RELEASE / 3));
    for (let f = 0; f < frames; f++) {
      cur += (target[f] - cur) * (target[f] < cur ? kDown : kUp);
      env[f] = cur;
    }
    const vampOnly = new Float32Array(total * 2);
    for (let i = 0; i < audio.length / 2; i++) {
      const t = i / SR;
      const fi = Math.min(1, t / VAMP_FADE_IN);
      const g = undb(base + env[Math.floor((start + i) / hop)]) * Math.sin((fi * Math.PI) / 2);
      const o = (start + i) * 2;
      vampOnly[o] = audio[2 * i] * g;
      vampOnly[o + 1] = audio[2 * i + 1] * g;
      mix[o] += vampOnly[o];
      mix[o + 1] += vampOnly[o + 1];
    }
    const vampWav = join(MIX_DIR, `${name}-vamp.wav`);
    writeWav(vampWav, vampOnly.subarray(start * 2), 2);
    const vl = loudness(vampWav).I;
    music = { underscore: { song: u.song, t0: r3(start / SR), bar: r3(vamp.barSec), downbeat: r3(vamp.downbeat) } };
    barSec = vamp.loopLen / SR / vamp.bars;
    report.push(
      `underscore ${u.song}: bars ${vamp.fromBar + 1}–${vamp.fromBar + vamp.bars} looped (${relative(ROOT, vamp.stem)}, ${vamp.how}); ` +
        `${barsPlayed} bars of ${vamp.barSec.toFixed(3)} s from ${(start / SR).toFixed(3)} s to the end; vamp ${vl.toFixed(1)} LUFS over its span ` +
        `(${(vl - DIALOGUE_LUFS).toFixed(1)} LU under the dialogue)`,
    );
  }

  // 5. ceiling (a look-ahead limiter on the few peaks above it), write, encode
  const lim = limit(mix, undb(CEILING_DB));
  if (lim.count) report.push(`limiter: ${lim.count} peak(s) above ${CEILING_DB} dBFS, at most ${lim.maxDb.toFixed(1)} dB of reduction`);
  const mixWav = join(MIX_DIR, `${name}.wav`);
  writeWav(mixWav, mix, 2);
  const audioPath = join(OUT_AUDIO, `${name}.m4a`);
  encodeM4a(mixWav, audioPath);

  // 6. timing
  const lines: TimedDialogue[] = placed.map((p, i) => {
    const off = p.pos / SR - p.a / SR;
    const t0 = p.pos / SR;
    const t1 = (p.pos + p.b - p.a) / SR;
    const at = (t: number) => r3(clamp(t + off, t0, t1));
    return {
      i,
      speaker: p.line.speaker,
      text: p.line.text,
      tags: p.line.tags,
      emph: p.line.emph,
      t0: r3(t0),
      t1: r3(t1),
      words: p.mapped.words.map((w) => ({ text: w.text, t0: at(w.t0), t1: at(w.t1) })),
      chars: { text: p.mapped.chars.text, t0: p.mapped.chars.t0.map(at), t1: p.mapped.chars.t1.map(at) },
      ...(p.mapped.tags.length ? { tagTimes: p.mapped.tags.map((g) => ({ tag: g.tag, t0: at(g.t0), t1: at(g.t1), at: g.at })) } : {}),
      clip: p.voiced.rel,
      src: p.line.src,
    };
  });
  const timing: SceneTiming = {
    version: 1,
    id: plan.scene.meta.id,
    ...(plan.side ? { side: plan.side } : {}),
    duration: r3(duration),
    scratch,
    generatedAt: new Date().toISOString(),
    audio: `/show/audio/${name}.m4a`,
    lines,
    events,
    ...(music ? { music } : {}),
  };
  const timingPath = join(OUT_TIMING, `${name}.json`);
  mkdirSync(OUT_TIMING, { recursive: true });
  writeFileSync(timingPath, JSON.stringify(timing, null, 1) + '\n');
  return { name, timing, audioPath, timingPath, report, barSec };
}

/** the median active level of every clip in a scene (main + sides), so they all sit together */
export function sceneLevel(plans: ClipPlan[], voiced: Map<ScriptLine, Voiced>, scratch: boolean): number {
  const levels: number[] = [];
  for (const plan of plans)
    for (const line of plan.lines) {
      const v = voiced.get(line);
      if (!v) continue;
      const x = decode(v.path);
      const { a, b } = trim(x, mapAlignment(line.text, v.alignment), /^\s*\[/.test(line.tts) && !scratch);
      levels.push(activeLevel(x.subarray(a, b)));
    }
  return median(levels);
}

// ---------------------------------------------------------------- checks

/** sanity checks on a written clip; returns the problems (empty = good) */
export function checkTiming(t: SceneTiming, audioPath: string, barSec?: number): string[] {
  const bad: string[] = [];
  const eps = 0.0015;
  const real = probeDuration(audioPath);
  if (Math.abs(real - t.duration) > 0.03) bad.push(`duration ${t.duration} s but the m4a is ${real.toFixed(3)} s`);
  t.lines.forEach((l, k) => {
    const where = `line ${k} (src ${l.src})`;
    if (!(l.t1 > l.t0)) bad.push(`${where}: t1 ≤ t0`);
    if (k > 0 && l.t0 < t.lines[k - 1].t0) bad.push(`${where}: starts before the previous line`);
    const want = l.text.split(/\s+/).filter(Boolean);
    if (want.join(' ') !== l.words.map((w) => w.text).join(' ')) bad.push(`${where}: words don't match the text`);
    l.words.forEach((w, j) => {
      if (w.t1 < w.t0) bad.push(`${where} word ${j} "${w.text}": t1 < t0`);
      if (w.t0 < l.t0 - eps || w.t1 > l.t1 + eps) bad.push(`${where} word ${j} "${w.text}": outside its line`);
      if (j > 0 && w.t0 < l.words[j - 1].t1 - eps) bad.push(`${where} word ${j} "${w.text}": overlaps the previous word`);
    });
    if (l.chars) {
      const n = [...l.text].length;
      if (l.chars.text !== l.text || l.chars.t0.length !== n || l.chars.t1.length !== n) bad.push(`${where}: chars don't match the text`);
      for (let c = 1; c < l.chars.t0.length; c++) if (l.chars.t0[c] < l.chars.t0[c - 1] - eps) bad.push(`${where}: char ${c} goes backwards`);
    }
    if (l.t1 > t.duration + eps) bad.push(`${where}: ends after the clip`);
  });
  for (const e of t.events) if (e.t < 0 || e.t > t.duration + eps) bad.push(`event src ${e.src} at ${e.t} s is outside the clip`);
  const u = t.music?.underscore;
  if (u && barSec) {
    const bars = (t.duration - u.t0) / barSec;
    if (Math.abs(bars - Math.round(bars)) * barSec > 0.003) bad.push(`underscore spans ${bars.toFixed(3)} bars, not a whole number`);
  }
  return bad;
}

// ---------------------------------------------------------------- utils

/** look-ahead brickwall limiter on interleaved stereo, in place: gain ramps over LIMIT_LOOK on each side of a peak */
const LIMIT_LOOK = 0.005;
const LIMIT_RELEASE = 0.08;
function limit(mix: Float32Array, ceiling: number) {
  const n = mix.length / 2;
  const req = new Float32Array(n);
  let count = 0;
  let minG = 1;
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(mix[2 * i]), Math.abs(mix[2 * i + 1]));
    req[i] = p > ceiling ? ceiling / p : 1;
    if (req[i] < 1 && (i === 0 || req[i - 1] === 1)) count++;
    minG = Math.min(minG, req[i]);
  }
  if (!count) return { count: 0, maxDb: 0 };
  const L = Math.max(1, Math.round(LIMIT_LOOK * SR));
  // sliding minimum over [i-L, i+L], then a moving average over the same window: the average at any
  // sample only mixes minima of windows containing it, so it never exceeds that sample's required gain
  const env = new Float32Array(n);
  const dq = new Int32Array(n);
  let h = 0;
  let t = 0;
  for (let j = 0; j < n + L; j++) {
    if (j < n) {
      while (t > h && req[dq[t - 1]] >= req[j]) t--;
      dq[t++] = j;
    }
    const i = j - L;
    if (i < 0) continue;
    while (dq[h] < i - L) h++;
    env[i] = req[dq[h]];
  }
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + env[i];
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - L);
    const hi = Math.min(n - 1, i + L);
    g[i] = (pre[hi + 1] - pre[lo]) / (hi - lo + 1);
  }
  const rel = 1 / (LIMIT_RELEASE * SR);
  let cur = 1;
  for (let i = 0; i < n; i++) {
    cur = Math.min(g[i], cur + rel);
    mix[2 * i] *= cur;
    mix[2 * i + 1] *= cur;
  }
  return { count, maxDb: -db(minG) };
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
function median(xs: number[]) {
  if (!xs.length) return -20;
  const s = xs.slice().sort((a, b) => a - b);
  return s[s.length >> 1];
}
function stereo(x: Float32Array) {
  const out = new Float32Array(x.length * 2);
  for (let i = 0; i < x.length; i++) out[2 * i] = out[2 * i + 1] = x[i];
  return out;
}
