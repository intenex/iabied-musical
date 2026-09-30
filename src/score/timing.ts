/**
 * Real-performance timing: glue between a Score (musical time) and the
 * `songs/<dir>/timing.json` written by tools/align/analyze.py.
 *
 *   const { map, lines, sections } = applyTiming(score, timing);
 *
 * `map` is a TimeMap whose beat grid is the analysed performance, indexed by
 * SCORE beats (bar 12 in the score is wherever bar 12's material really is,
 * even if Suno made a section longer or shorter). `lines` are the score's
 * lyric lines with every word carrying the aligned t0/t1 in seconds.
 * Dependency-free; safe for the renderer and the site.
 */
import { TimeMap, timeLyrics } from './timemap.ts';
import type { TimedLine, TimedWord } from './timemap.ts';
import type { Score, Section } from './types.ts';

// ---------------------------------------------------------------------------
// timing.json shape

/** how a word's time was found: CTC forced alignment, Whisper only, interpolated
 * between located neighbours, or placed on the beat grid (not heard) */
export type WordMethod = 'ctc' | 'asr' | 'interp' | 'grid';

export interface TimingWord {
  text: string;
  t0: number;
  t1: number;
  /** 0..1 */
  confidence: number;
  method?: WordMethod | null;
}

export interface TimingLine {
  /** index into score.lines */
  index: number;
  t0: number;
  t1: number;
  words: TimingWord[];
  section?: string;
  text?: string;
  voice?: string;
  /** at least one word was located in the audio (not interpolated / grid) */
  detected?: boolean;
  confidence?: number;
}

export interface TimingSection {
  id: string;
  t0: number;
  t1: number;
  /** real length in bars */
  bars?: number;
  scoreBars?: number;
  /** start derived from aligned lyrics (vs. bar counting) */
  anchored?: boolean;
  how?: string;
}

export interface TimingEnv {
  fps: number;
  /** all 0..1, one value per frame (frame k at k / fps seconds) */
  rms: number[];
  low: number[];
  mid: number[];
  high: number[];
  vocal: number[];
}

export interface TimingSource {
  audio: string;
  hash?: string;
  analyzedAt?: string;
  separation?: string | null;
  asrModel?: string;
  ctcModel?: string | null;
}

export interface SongTiming {
  version?: number;
  songId?: string;
  source: TimingSource | string;
  duration: number;
  /** tempo of the performance */
  bpm: number;
  scoreBpm?: number;
  beatsPerBar?: number;
  downbeatPhase?: number;
  /** every beat of the recording (seconds) */
  beatTimes: number[];
  downbeatTimes: number[];
  /** real time of each SCORE beat 0..score.bars*beatsPerBar (the warp) */
  scoreBeatTimes?: number[];
  sections: TimingSection[];
  lines: TimingLine[];
  env: TimingEnv;
  onsets: { kick: number[]; snare: number[] };
  stats?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// applied result

export interface AlignedWord extends TimedWord {
  confidence: number;
  /** 'score' = no timing for this word (score changed since analysis), fell back to the map */
  method: WordMethod | 'score';
}

export interface AlignedLine extends TimedLine {
  words: AlignedWord[];
  confidence: number;
  detected: boolean;
}

export interface TimedSection extends Section {
  t0: number;
  t1: number;
}

export interface AppliedTiming {
  map: TimeMap;
  lines: AlignedLine[];
  sections: TimedSection[];
  /** score lines whose text no longer matches the analysed timing (re-run the aligner) */
  stale: number[];
}

export interface ApplyTimingOptions {
  /** words below this confidence use the beat-grid position instead (default 0: trust the file) */
  minConfidence?: number;
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** Beat grid indexed by score beats (prefers the analysed warp). */
export function timingBeats(timing: SongTiming): number[] {
  if (timing.scoreBeatTimes && timing.scoreBeatTimes.length > 1) return timing.scoreBeatTimes;
  // no warp: start the grid on the first downbeat so bar lines line up
  const first = timing.downbeatTimes[0];
  const i = first === undefined ? 0 : Math.max(0, timing.beatTimes.findIndex((t) => Math.abs(t - first) < 1e-3));
  return timing.beatTimes.slice(i);
}

export function applyTiming(score: Score, timing: SongTiming, opts: ApplyTimingOptions = {}): AppliedTiming {
  const minConf = opts.minConfidence ?? 0;
  const map = new TimeMap(score, timingBeats(timing));
  const base = timeLyrics(score, map);
  const byIndex = new Map<number, TimingLine>();
  for (const l of timing.lines) byIndex.set(l.index, l);
  const stale: number[] = [];

  const lines: AlignedLine[] = base.map((line) => {
    const tl = byIndex.get(line.index);
    const matches =
      !!tl &&
      tl.words.length === line.words.length &&
      (tl.text === undefined || norm(tl.text) === norm(line.text));
    if (tl && !matches) stale.push(line.index);
    const words: AlignedWord[] = line.words.map((w, wi) => {
      const aw = matches ? tl!.words[wi] : undefined;
      if (!aw || aw.confidence < minConf) {
        return { ...w, confidence: aw ? aw.confidence : 0, method: aw?.method ?? 'score' };
      }
      const beat = map.timeToBeat(aw.t0);
      const end = map.timeToBeat(Math.max(aw.t1, aw.t0 + 1e-3));
      return {
        ...w,
        t0: aw.t0,
        t1: Math.max(aw.t1, aw.t0 + 1e-3),
        beat,
        beats: Math.max(1e-3, end - beat),
        confidence: aw.confidence,
        method: aw.method ?? 'ctc',
      };
    });
    const confidence = words.length ? words.reduce((a, w) => a + w.confidence, 0) / words.length : 0;
    return {
      ...line,
      words,
      t0: words[0]?.t0 ?? line.t0,
      t1: words[words.length - 1]?.t1 ?? line.t1,
      confidence,
      detected: tl?.detected ?? words.some((w) => w.method === 'ctc' || w.method === 'asr'),
    };
  });

  // repeated phrases (chants, chops) can pull a weakly aligned line past its
  // neighbours; such a line goes back to the score grid
  const barSec = (60 / score.bpm) * score.beatsPerBar;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.confidence >= 0.5 || Math.abs(l.t0 - base[i].t0) < barSec) continue;
    const prev = lines[i - 1];
    const next = lines[i + 1];
    const disorder =
      (prev?.section === l.section && l.t0 < prev.t0) || (next?.section === l.section && l.t0 > next.t0);
    if (!disorder) continue;
    lines[i] = {
      ...base[i],
      words: base[i].words.map((w) => ({ ...w, confidence: 0, method: 'score' })),
      confidence: 0,
      detected: false,
    };
  }

  const secById = new Map<string, TimingSection>();
  for (const s of timing.sections) secById.set(s.id, s);
  const sections: TimedSection[] = score.sections.map((s) => {
    const ts = secById.get(s.id);
    return {
      ...s,
      t0: ts?.t0 ?? map.barToTime(s.bar),
      t1: ts?.t1 ?? map.barToTime(s.bar + s.bars),
    };
  });

  return { map, lines, sections, stale };
}

// ---------------------------------------------------------------------------
// feature helpers for visuals

export type EnvKey = 'rms' | 'low' | 'mid' | 'high' | 'vocal';

/** Linearly interpolated envelope value (0..1) at time t. */
export function envAt(timing: SongTiming, key: EnvKey, t: number): number {
  const e = timing.env[key];
  if (!e || e.length === 0) return 0;
  const x = t * timing.env.fps;
  if (x <= 0) return e[0];
  const i = Math.floor(x);
  if (i >= e.length - 1) return e[e.length - 1];
  const f = x - i;
  return e[i] * (1 - f) + e[i + 1] * f;
}

/** Onset times of `kind` in [t0, t1). */
export function onsetsBetween(timing: SongTiming, kind: 'kick' | 'snare', t0: number, t1: number): number[] {
  const a = timing.onsets[kind];
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] < t0) lo = mid + 1;
    else hi = mid;
  }
  const out: number[] = [];
  for (let i = lo; i < a.length && a[i] < t1; i++) out.push(a[i]);
  return out;
}

/** Seconds since the most recent onset of `kind` at time t (Infinity if none yet). */
export function sinceOnset(timing: SongTiming, kind: 'kick' | 'snare', t: number): number {
  const a = timing.onsets[kind];
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo === 0 ? Infinity : t - a[lo - 1];
}
