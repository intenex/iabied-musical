/**
 * Bake a song for the stage: every word's time, the beats, and the singers' mouths.
 *
 *   npx tsx show/numbers/song.mts hopes-and-copes
 *
 * Reads public/timing/<song>.json (the aligned lyrics the film's own subtitles use) and writes
 *   out/numbers/<song>.words   text: one row per beat, section, line and word, for cues keyed to the lyrics
 *   out/numbers/<song>.lips    floats: the mouth channels of each voice, 30 frames a second
 *
 * The mouth shapes come from the show's own lip-sync (src/cinema/look/toy/lipsync.ts), so a sung word is shaped the way
 * June and Felix say it at the kitchen table. A sung vowel is held: consonants keep their spoken length and the vowels take
 * the rest of the word.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { lipsyncAt } from '../../src/cinema/look/toy/lipsync.ts';
import type { SceneInfo } from '../../src/show/stage/look.ts';
import type { TimedDialogue } from '../../src/show/types.ts';

const FPS = 30;
/** seconds a sung consonant takes, and the most of a word its consonants may take together */
const CONSONANT = 0.062, CONSONANTS_MAX = 0.42;
/** how much wider a singer opens than a speaker, by voice (a spoken line stays a spoken line) */
const OPEN: Record<string, number> = { spoken: 1.04 };
const SUNG = 1.16;

interface Word { text: string; t0: number; t1: number }
interface Line { section: string; text: string; voice: string; t0: number; t1: number; words: Word[] }
interface Timing { duration: number; bpm: number; beatTimes: number[]; downbeatTimes: number[]; sections: { id: string; t0: number; t1: number }[]; lines: Line[] }

const id = process.argv[2];
if (!id) throw Error('song.mts <song id>');
const song: Timing = JSON.parse(readFileSync(`public/timing/${id}.json`, 'utf8'));
const frames = Math.ceil(song.duration * FPS) + 1;

function charsOf(words: Word[]) {
  let text = '';
  const t0: number[] = [], t1: number[] = [];
  for (const [n, w] of words.entries()) {
    if (n) { text += ' '; t0.push(words[n - 1].t1); t1.push(w.t0); }
    const vowel = [...w.text].map((c, i, all) => /[aeiou]/i.test(c) || (/y/i.test(c) && i > 0) || (/w/i.test(c) && /[aeo]/i.test(all[i - 1] ?? '')));
    // a silent last e belongs to the consonant before it
    const last = w.text.replace(/[^A-Za-z]+$/, '').length - 1;
    if (last > 1 && /e/i.test(w.text[last]) && vowel.slice(0, last).some(Boolean) && !vowel[last - 1]) vowel[last] = false;
    const dur = Math.max(0.03, w.t1 - w.t0);
    const letters = [...w.text].filter((c) => /[A-Za-z]/.test(c)).length;
    const vowels = vowel.filter(Boolean).length, rest = Math.max(1, letters - vowels);
    const each = vowels ? Math.min(CONSONANT, (dur * CONSONANTS_MAX) / rest) : dur / rest;
    const held = vowels ? (dur - each * (letters - vowels)) / vowels : 0;
    let t = w.t0;
    [...w.text].forEach((c, i) => {
      const d = /[A-Za-z]/.test(c) ? (vowel[i] ? held : each) : 0;
      text += c; t0.push(t); t += d; t1.push(t);
    });
  }
  return { text, t0, t1 };
}

const voices = [...new Set(song.lines.map((l) => l.voice))];
const lines: TimedDialogue[] = song.lines.map((l, i) => ({
  i, speaker: l.voice, text: l.words.map((w) => w.text).join(' '), tags: [], emph: [], t0: l.t0, t1: l.t1,
  words: l.words, chars: charsOf(l.words), clip: '', src: i,
}));
const scene = { id: `song-${id}`, cast: voices, timing: { version: 1, id: `song-${id}`, duration: song.duration, scratch: false, lines, events: [] } } as unknown as SceneInfo;

const out: number[] = [1907, 1, FPS, frames, voices.length];
const keys = ['jawOpen', 'mouthClose', 'lipPress', 'lipPucker', 'lipFunnel', 'lipTuckD', 'lipStretchL', 'upperLipRaiseL', 'lowerLipDepressL', 'mouthSide', 'tongueUp', 'tongueOut'] as const;
for (const v of voices) {
  const gain = OPEN[v] ?? SUNG;
  for (let f = 0; f < frames; f++) {
    const { ch, on } = lipsyncAt(scene, v, f / FPS);
    const row = keys.map((k) => (ch as Record<string, number>)[k] ?? 0);
    row[0] = Math.min(1, row[0] * gain);
    if (!row.every(Number.isFinite)) throw Error(`${v} frame ${f}: not a number`);
    out.push(on, ...row);
  }
}
mkdirSync('out/numbers', { recursive: true });
writeFileSync(`out/numbers/${id}.lips`, new Float32Array(out));

const rows = [`song\t${id}\t${song.duration}\t${song.bpm}\t${voices.join(',')}`];
for (const s of song.sections) rows.push(`section\t${s.t0}\t${s.t1}\t${s.id}`);
for (const t of song.beatTimes) rows.push(`beat\t${t}`);
for (const t of song.downbeatTimes) rows.push(`bar\t${t}`);
for (const l of song.lines) {
  rows.push(`line\t${l.t0}\t${l.t1}\t${voices.indexOf(l.voice)}\t${l.section}\t${l.text}`);
  for (const w of l.words) rows.push(`word\t${w.t0}\t${w.t1}\t${w.text.toLowerCase().replace(/[^a-z0-9']/g, '')}`);
}
writeFileSync(`out/numbers/${id}.words`, rows.join('\n') + '\n');
console.log(`${id}: ${frames} frames, ${voices.join(' + ')}, ${song.lines.length} lines`);
