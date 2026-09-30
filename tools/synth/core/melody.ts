/**
 * Guide melody: one note per lyric word (timing from expandLine()), pitches
 * picked from the bar's chord tones. Voice-leads to the nearest chord tone
 * from the previous note, arches up through a line, resolves down at phrase
 * ends and rises on questions. Seeded by the line text so repeated lines
 * (choruses) sing the same tune.
 */
import { TimeMap, chordAtBar, expandLine, lineStartBeat, sectionAtBar } from '../../../src/score/timemap.ts';
import type { Score, Section, Voice } from '../../../src/score/types.ts';
import { Rng } from './prng.ts';
import { parseChord, tonesInRange } from './theory.ts';

export interface GuideNote {
  t: number;
  dur: number;
  beat: number;
  beats: number;
  /** MIDI pitch, or -1 for unpitched voices (spoken / whisper / robot) */
  midi: number;
  word: string;
  voice: Voice;
  line: number;
  index: number;
  chord: string;
  section: Section;
}

export interface GuideOpts {
  lo?: number;
  hi?: number;
  /** starting pitch per section kind (or section id) */
  anchors?: Partial<Record<string, number>>;
  seed?: string;
  /** override pitches for a line text (lowercased, punctuation stripped) */
  overrides?: Record<string, number[]>;
}

export const lineKey = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z' ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export function buildGuide(score: Score, map: TimeMap, o: GuideOpts = {}): GuideNote[] {
  const bpb = score.beatsPerBar;
  const lo = o.lo ?? 65;
  const hi = o.hi ?? 77;
  const out: GuideNote[] = [];
  const leadPitches = new Map<string, number[]>();
  let prevMidi: number | null = null;
  let prevEnd = -1e9;
  let prevSection = '';

  const chordAtBeat = (beat: number) => {
    const bar = Math.floor(beat / bpb + 1e-9);
    const sec = sectionAtBar(score, bar);
    return chordAtBar(sec, bar);
  };

  score.lines.forEach((line, li) => {
    const voice: Voice = line.voice ?? 'lead';
    const words = expandLine(line, bpb);
    if (!words.length) return;
    const startBeat = lineStartBeat(line, bpb);
    const section = score.sections.find((s) => s.id === line.section) ?? sectionAtBar(score, line.bar);
    const mk = (w: (typeof words)[number], wi: number, midi: number): GuideNote => ({
      t: map.beatToTime(w.beat),
      dur: map.beatToTime(w.beat + w.beats) - map.beatToTime(w.beat),
      beat: w.beat,
      beats: w.beats,
      midi,
      word: w.text,
      voice,
      line: li,
      index: wi,
      chord: chordAtBeat(w.beat),
      section,
    });

    if (voice === 'spoken' || voice === 'whisper' || voice === 'robot') {
      words.forEach((w, wi) => out.push(mk(w, wi, -1)));
      return;
    }

    const key = lineKey(line.text);
    let pitches: number[] | null = null;
    if (line.melody && line.melody.length) {
      pitches = words.map((_, i) => line.melody![i % line.melody!.length]);
    } else if (o.overrides?.[key]) {
      const ov = o.overrides[key];
      pitches = words.map((_, i) => ov[i % ov.length]);
    } else if (voice === 'backing' || voice === 'choir') {
      const echo = leadPitches.get(key);
      if (echo) {
        // harmony a chord tone above the lead's tune
        pitches = words.map((w, i) => {
          const base = echo[i % echo.length];
          const cands = tonesInRange(parseChord(chordAtBeat(w.beat)).pcs, base + 1, base + 9);
          return cands[0] ?? base + 12;
        });
      }
    }

    if (!pitches) {
      const anchor = o.anchors?.[section.id] ?? o.anchors?.[section.kind] ?? 69;
      const fresh = voice === 'chop' || section.id !== prevSection || startBeat - prevEnd > 2 * bpb || prevMidi === null;
      let cur = fresh ? anchor : prevMidi!;
      const rng = new Rng(`${o.seed ?? score.id}:${voice}:${key}`);
      const question = /\?\s*["”']?$/.test(line.text.trim());
      const n = words.length;
      pitches = [];
      const rlo = voice === 'backing' ? lo + 3 : lo;
      const rhi = voice === 'backing' ? hi + 3 : hi;
      for (let i = 0; i < n; i++) {
        const chord = parseChord(chordAtBeat(words[i].beat));
        const C = tonesInRange(chord.pcs, rlo - 1, rhi);
        let idx = 0;
        let bestD = Infinity;
        for (let j = 0; j < C.length; j++) {
          const dd = Math.abs(C[j] - cur) + (C[j] > cur ? 0.01 : 0);
          if (dd < bestD) {
            bestD = dd;
            idx = j;
          }
        }
        let step = 0;
        const repeats = pitches.length >= 2 && pitches[pitches.length - 1] === pitches[pitches.length - 2];
        if (i === 0) {
          // new line: drift back toward the section's home register
          if (!fresh) step = cur < anchor - 2 ? 1 : cur > anchor + 4 ? -1 : rng.chance(0.3) ? (rng.chance(0.5) ? 1 : -1) : 0;
        } else if (i === n - 1 && n > 1) {
          if (question) step = 1 + (rng.chance(0.4) ? 1 : 0);
          else {
            // resolve down, preferring root or third
            let best = idx;
            for (let j = idx - 1; j >= 0 && C[idx] - C[j] <= 7; j--) {
              best = j;
              const pc = ((C[j] % 12) + 12) % 12;
              if (pc === chord.root || pc === chord.pcs[1]) break;
            }
            step = best - idx;
            if (step === 0 && repeats && idx + 1 < C.length) step = 1; // can't go lower: lift instead of droning
          }
        } else {
          // arch: rise through the first half, fall through the second
          const prog = i / (n - 1);
          let up = prog < 0.55 ? 0.55 : 0.2;
          let down = prog < 0.55 ? 0.2 : 0.55;
          let stay = repeats ? 0 : 0.25;
          if (idx >= C.length - 1 || C[idx] >= rhi - 1) up *= 0.15;
          if (idx === 0 || C[idx] <= rlo + 1) down *= 0.15;
          if (words[i].beats >= 1) stay *= 0.5; // long notes like to move
          const r = rng.next() * (up + down + stay);
          step = r < up ? 1 : r < up + down ? -1 : 0;
        }
        idx = Math.max(0, Math.min(C.length - 1, idx + step));
        cur = C[idx];
        pitches.push(cur);
      }
    }

    words.forEach((w, wi) => out.push(mk(w, wi, pitches![wi])));
    if (voice === 'lead') leadPitches.set(key, pitches);
    if (voice === 'lead' || voice === 'backing') {
      prevMidi = pitches[pitches.length - 1];
      const lw = words[words.length - 1];
      prevEnd = lw.beat + lw.beats;
      prevSection = section.id;
    }
  });
  out.sort((a, b) => a.t - b.t || a.line - b.line);
  return out;
}
