import type { LyricLine, Score, Section, WordTiming } from './types.ts';

/**
 * Maps musical time (beats) <-> seconds.
 * Constant tempo by default; pass explicit beat times (from beat tracking of a
 * real recording) to follow a live performance's tempo drift exactly.
 */
export class TimeMap {
  readonly bpm: number;
  readonly beatsPerBar: number;
  readonly leadIn: number;
  private beatTimes: number[] | null;

  constructor(score: Pick<Score, 'bpm' | 'beatsPerBar' | 'leadIn'>, beatTimes?: number[]) {
    this.bpm = score.bpm;
    this.beatsPerBar = score.beatsPerBar;
    this.leadIn = score.leadIn;
    this.beatTimes = beatTimes && beatTimes.length > 1 ? beatTimes : null;
  }

  get spb() {
    return 60 / this.bpm;
  }

  /** absolute beat (fractional) -> seconds */
  beatToTime(beat: number): number {
    const bt = this.beatTimes;
    if (!bt) return this.leadIn + beat * this.spb;
    if (beat <= 0) return bt[0] + beat * (bt[1] - bt[0]);
    const i = Math.floor(beat);
    if (i >= bt.length - 1) {
      const last = bt.length - 1;
      const d = bt[last] - bt[last - 1];
      return bt[last] + (beat - last) * d;
    }
    const f = beat - i;
    return bt[i] + f * (bt[i + 1] - bt[i]);
  }

  /** seconds -> absolute beat (fractional) */
  timeToBeat(t: number): number {
    const bt = this.beatTimes;
    if (!bt) return (t - this.leadIn) / this.spb;
    if (t <= bt[0]) return (t - bt[0]) / (bt[1] - bt[0]);
    // binary search
    let lo = 0;
    let hi = bt.length - 1;
    if (t >= bt[hi]) return hi + (t - bt[hi]) / (bt[hi] - bt[hi - 1]);
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (bt[mid] <= t) lo = mid;
      else hi = mid;
    }
    return lo + (t - bt[lo]) / (bt[hi] - bt[lo]);
  }

  barToTime(bar: number): number {
    return this.beatToTime(bar * this.beatsPerBar);
  }

  timeToBar(t: number): number {
    return this.timeToBeat(t) / this.beatsPerBar;
  }
}

// ---------------------------------------------------------------------------
// Lyric expansion: line -> words with syllable-weighted timing

const VOWEL_GROUPS = /[aeiouy]+/g;

/** rough English syllable estimate; good enough for distributing timing */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const m = trimmed.match(VOWEL_GROUPS);
  return Math.max(1, m ? m.length : 1);
}

export function lineStartBeat(line: LyricLine, beatsPerBar: number) {
  return line.bar * beatsPerBar + (line.beat ?? 0);
}

/**
 * Split a line into words and spread them over the line's beats.
 * Words are quantized to 16th notes so the guide melody locks to the grid.
 */
export function expandLine(line: LyricLine, beatsPerBar: number): WordTiming[] {
  if (line.words && line.words.length) return line.words;
  const tokens = line.text.split(/\s+/).filter(Boolean);
  const weights = tokens.map((t) => syllables(t) + (/[,.;:!?—]$/.test(t) ? 0.6 : 0));
  const total = weights.reduce((a, b) => a + b, 0);
  const start = lineStartBeat(line, beatsPerBar);
  // leave a little air at the end of the line
  const span = line.beats * 0.92;
  const q = 0.25; // 16th note
  let acc = 0;
  return tokens.map((text, i) => {
    const b0 = start + Math.round(((acc / total) * span) / q) * q;
    acc += weights[i];
    const b1 = start + Math.round(((acc / total) * span) / q) * q;
    return { text, beat: b0, beats: Math.max(q, b1 - b0) };
  });
}

export interface TimedWord extends WordTiming {
  t0: number;
  t1: number;
  line: number;
  index: number;
}

export interface TimedLine extends LyricLine {
  index: number;
  t0: number;
  t1: number;
  words: TimedWord[];
  /** false when a real take has no audio evidence for the line (an optional chop that was not sung) */
  detected?: boolean;
}

export function timeLyrics(score: Score, map: TimeMap): TimedLine[] {
  return score.lines.map((line, index) => {
    const words = expandLine(line, score.beatsPerBar).map((w, wi) => ({
      ...w,
      t0: w.t0 ?? map.beatToTime(w.beat),
      t1: w.t1 ?? map.beatToTime(w.beat + w.beats),
      line: index,
      index: wi,
    }));
    const s = lineStartBeat(line, score.beatsPerBar);
    return {
      ...line,
      index,
      words,
      t0: words[0]?.t0 ?? map.beatToTime(s),
      t1: words[words.length - 1]?.t1 ?? map.beatToTime(s + line.beats),
    };
  });
}

export function sectionAtBar(score: Score, bar: number): Section {
  let cur = score.sections[0];
  for (const s of score.sections) if (bar >= s.bar) cur = s;
  return cur;
}

export function chordAtBar(section: Section, bar: number): string {
  const i = Math.floor(bar - section.bar);
  return section.chords[((i % section.chords.length) + section.chords.length) % section.chords.length];
}
