/**
 * Export the "expected" lyric structure of a song's Score for the alignment
 * pipeline (tools/align/analyze.py).
 *
 *   npx tsx tools/align/export-lyrics.ts <songId>
 *
 * Reads  src/videos/<songId>/score.ts
 * Writes songs/<songDir>/work/lyrics.json, where <songDir> is `songs/<songId>`
 * if it exists, else the numbered folder `songs/NN-<songId>`.
 *
 * Every time here is NOMINAL (constant score tempo). The aligner only uses
 * them as priors / fallbacks; the real performance decides.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TimeMap, lineStartBeat, syllables, timeLyrics } from '../../src/score/timemap.ts';
import type { Score } from '../../src/score/types.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function resolveSongDir(songId: string): string {
  const songs = join(ROOT, 'songs');
  const direct = join(songs, songId);
  if (existsSync(direct)) return direct;
  if (existsSync(songs)) {
    const hit = readdirSync(songs, { withFileTypes: true }).find(
      (d) => d.isDirectory() && new RegExp(`^\\d+-${songId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`).test(d.name),
    );
    if (hit) return join(songs, hit.name);
  }
  return direct;
}

export interface ExpectedWord {
  index: number;
  text: string;
  syllables: number;
  /** nominal absolute score beat */
  beat: number;
  beats: number;
  /** nominal seconds at constant score tempo */
  t0: number;
  t1: number;
}

export interface ExpectedLine {
  index: number;
  text: string;
  voice: string;
  section: string;
  bar: number;
  beat: number;
  beats: number;
  startBeat: number;
  /** backing vocal / ad-lib (parenthesized or voice === 'backing'): optional in alignment */
  backing: boolean;
  t0: number;
  t1: number;
  expectedWords: ExpectedWord[];
}

export interface ExpectedSection {
  id: string;
  kind: string;
  label: string;
  bar: number;
  bars: number;
  energy: number;
  halfTime: boolean;
  chords: string[];
  t0: number;
  t1: number;
  lineIndices: number[];
}

export interface ExpectedLyrics {
  songId: string;
  songDir: string;
  title: string;
  bpm: number;
  beatsPerBar: number;
  leadIn: number;
  bars: number;
  duration: number;
  sections: ExpectedSection[];
  lines: ExpectedLine[];
}

export function buildExpected(score: Score, songDir: string): ExpectedLyrics {
  const map = new TimeMap(score);
  const timed = timeLyrics(score, map);
  const r3 = (x: number) => Math.round(x * 1000) / 1000;

  const lines: ExpectedLine[] = timed.map((tl) => {
    const text = tl.text.trim();
    return {
      index: tl.index,
      text,
      voice: tl.voice ?? 'lead',
      section: tl.section,
      bar: tl.bar,
      beat: tl.beat ?? 0,
      beats: tl.beats,
      startBeat: lineStartBeat(tl, score.beatsPerBar),
      backing: tl.voice === 'backing' || /^\(.*\)$/.test(text),
      t0: r3(tl.t0),
      t1: r3(tl.t1),
      expectedWords: tl.words.map((w, i) => ({
        index: i,
        text: w.text,
        syllables: syllables(w.text),
        beat: w.beat,
        beats: w.beats,
        t0: r3(w.t0),
        t1: r3(w.t1),
      })),
    };
  });

  const sections: ExpectedSection[] = score.sections.map((s) => ({
    id: s.id,
    kind: s.kind,
    label: s.label,
    bar: s.bar,
    bars: s.bars,
    energy: s.energy,
    halfTime: !!s.halfTime,
    chords: s.chords,
    t0: r3(map.barToTime(s.bar)),
    t1: r3(map.barToTime(s.bar + s.bars)),
    lineIndices: lines.filter((l) => l.section === s.id).map((l) => l.index),
  }));

  return {
    songId: score.id,
    songDir: relative(ROOT, songDir),
    title: score.title,
    bpm: score.bpm,
    beatsPerBar: score.beatsPerBar,
    leadIn: score.leadIn,
    bars: score.bars,
    duration: r3(map.barToTime(score.bars)),
    sections,
    lines,
  };
}

async function main() {
  const songId = process.argv[2];
  if (!songId) {
    console.error('usage: npx tsx tools/align/export-lyrics.ts <songId>');
    process.exit(2);
  }
  const scorePath = join(ROOT, 'src', 'videos', songId, 'score.ts');
  if (!existsSync(scorePath)) {
    console.error(`no score at ${relative(ROOT, scorePath)}`);
    process.exit(1);
  }
  const mod = (await import(pathToFileURL(scorePath).href)) as { score?: Score; default?: Score };
  const score = mod.score ?? mod.default;
  if (!score) throw new Error(`${scorePath} exports neither \`score\` nor a default Score`);

  const songDir = resolveSongDir(songId);
  const out = join(songDir, 'work', 'lyrics.json');
  mkdirSync(dirname(out), { recursive: true });
  const expected = buildExpected(score, songDir);
  writeFileSync(out, JSON.stringify(expected, null, 1) + '\n');
  const words = expected.lines.reduce((n, l) => n + l.expectedWords.length, 0);
  console.log(
    `wrote ${relative(ROOT, out)}: ${expected.sections.length} sections, ${expected.lines.length} lines, ${words} words, ` +
      `${expected.bpm} BPM, nominal ${expected.duration.toFixed(1)} s`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
