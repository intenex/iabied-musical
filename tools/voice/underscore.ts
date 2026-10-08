/**
 * The underscore: under the last seconds of a scene the band "vamps till
 * ready" on the next song's opening bars (instrumental stem, bar-cut on the
 * song's downbeats, looped), ending exactly on a bar line at the scene's end so
 * the song's own film can follow.
 */
import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { decode, frameRms, loudness, SR, writeWav } from './audio.ts';
import { ROOT } from './eleven.ts';

/** loop this many bars of the intro (2 if four bars would run longer than VAMP_MAX_LOOP seconds) */
export const VAMP_BARS = 4;
export const VAMP_MAX_LOOP = 12;
/** crossfade at each loop seam, seconds */
const SEAM = 0.012;

export interface SongTimingLite {
  songId: string;
  downbeatTimes: number[];
  source?: { audio?: string };
}

export function songDir(song: string): string {
  const songs = join(ROOT, 'songs');
  const hit = readdirSync(songs).find((d) => new RegExp(`^\\d+-${song.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`).test(d));
  if (!hit) throw new Error(`no songs/NN-${song} folder`);
  return join(songs, hit);
}

/** tools/align/common.py file_hash: sha1 of "size|model" + the first and last 4 MB, first 16 hex */
function stemHash(path: string, model: string) {
  const st = statSync(path);
  const h = createHash('sha1');
  h.update(`${st.size}|${model}`);
  const fd = openSync(path, 'r');
  try {
    const chunk = Buffer.alloc(4 << 20);
    const n = readSync(fd, chunk, 0, chunk.length, 0);
    h.update(chunk.subarray(0, n));
    if (st.size > 8 << 20) {
      const tail = Buffer.alloc(4 << 20);
      const m = readSync(fd, tail, 0, tail.length, st.size - (4 << 20));
      h.update(tail.subarray(0, m));
    }
  } finally {
    closeSync(fd);
  }
  return h.digest('hex').slice(0, 16);
}

/** the instrumental stem of the song's current take (the one public/timing/<song>.json was analysed from) */
export function findStem(song: string): { stem: string; timing: SongTimingLite; how: string } {
  const timingPath = join(ROOT, 'public', 'timing', `${song}.json`);
  if (!existsSync(timingPath)) throw new Error(`no ${relative(ROOT, timingPath)} (run the aligner for ${song})`);
  const timing = JSON.parse(readFileSync(timingPath, 'utf8')) as SongTimingLite;
  const dir = songDir(song);
  const stemsRoot = join(dir, 'work', 'stems');
  if (!existsSync(stemsRoot)) throw new Error(`no stems in ${relative(ROOT, stemsRoot)} (tools/align separates them)`);
  const dirs = readdirSync(stemsRoot)
    .map((d) => join(stemsRoot, d))
    .filter((d) => existsSync(join(d, 'no_vocals.wav')));
  if (!dirs.length) throw new Error(`no no_vocals.wav under ${relative(ROOT, stemsRoot)}`);
  const take = timing.source?.audio ? resolve(ROOT, timing.source.audio) : undefined;
  if (take && existsSync(take)) {
    const want = join(stemsRoot, stemHash(take, 'htdemucs'));
    if (dirs.includes(want)) return { stem: join(want, 'no_vocals.wav'), timing, how: 'hash of the current take' };
    const rel = relative(ROOT, take);
    const byMeta = dirs.filter((d) => {
      try {
        const a = String((JSON.parse(readFileSync(join(d, 'meta.json'), 'utf8')) as { audio?: string }).audio ?? '');
        return a.endsWith(rel);
      } catch {
        return false;
      }
    });
    if (byMeta.length) return { stem: join(newest(byMeta), 'no_vocals.wav'), timing, how: 'meta.json names the current take' };
  }
  return { stem: join(newest(dirs), 'no_vocals.wav'), timing, how: 'newest stem (no match for the current take)' };
}

const newest = (dirs: string[]) => dirs.slice().sort((a, b) => statSync(join(b, 'no_vocals.wav')).mtimeMs - statSync(join(a, 'no_vocals.wav')).mtimeMs)[0];

export interface Vamp {
  song: string;
  stem: string;
  how: string;
  /** first downbeat index of the loop, and how many bars it holds */
  fromBar: number;
  bars: number;
  /** loop length in samples (exactly `bars` bars) */
  loopLen: number;
  /** stereo interleaved: the loop plus SEAM seconds of run-on for the crossfade */
  audio: Float32Array;
  /** integrated loudness of the loop, LUFS */
  lufs: number;
  barSec: number;
  /** the song's first downbeat in its own film (s) */
  downbeat: number;
}

/** a loop's bars may differ in level by at most this (no swells or hits in the vamp) */
const VAMP_BAR_SPREAD_DB = 6;
/** and no eighth of a bar may jump this far above the loop's level */
const VAMP_PEAK_DB = 10;
/** a bar quieter than this has no music in it (a count-in, a silence) */
const VAMP_SILENT_DB = -50;

/**
 * Pick the song's first 2–4 bars of instrumental that make a steady loop:
 * every bar has music, the bars sit within VAMP_BAR_SPREAD_DB of each other
 * and nothing jumps out (a swell or a hit would poke through the dialogue on
 * every pass). Four bars when they qualify, else two; else a later start.
 */
export function loadVamp(song: string, tmpDir: string): Vamp {
  const { stem, timing, how } = findStem(song);
  const D = timing.downbeatTimes;
  if (!D || D.length < 6) throw new Error(`${song}: not enough downbeats in public/timing/${song}.json`);
  const diffs = D.slice(1, 17).map((t, k) => t - D[k]).sort((a, b) => a - b);
  const barSec = diffs[diffs.length >> 1];
  const sizes = VAMP_BARS * barSec <= VAMP_MAX_LOOP ? [VAMP_BARS, 2] : [2];
  const maxStart = Math.min(6, D.length - 1 - sizes[0]);
  const head = decode(stem, { channels: 2, duration: D[Math.min(D.length - 1, maxStart + sizes[0])] + 1 });
  const seam = Math.round(SEAM * SR);
  const lvl = (x: Float32Array) => 20 * Math.log10(frameRms(x, Math.max(1, x.length))[0] + 1e-9);
  let best: { s: number; bars: number; spread: number } | undefined;
  let pick: { s: number; bars: number } | undefined;
  for (let s = 0; s <= maxStart && !pick; s++)
    for (const bars of sizes) {
      const a = Math.round(D[s] * SR);
      const b = Math.round(D[s + bars] * SR);
      const mono = new Float32Array(b - a);
      for (let i = 0; i < mono.length; i++) mono[i] = 0.5 * (head[2 * (a + i)] + head[2 * (a + i) + 1]);
      const barLv = Array.from({ length: bars }, (_, k) => lvl(mono.subarray(Math.round(((b - a) * k) / bars), Math.round(((b - a) * (k + 1)) / bars))));
      const eighths = Array.from({ length: bars * 8 }, (_, k) => lvl(mono.subarray(Math.round(((b - a) * k) / (bars * 8)), Math.round(((b - a) * (k + 1)) / (bars * 8)))));
      const spread = Math.max(...barLv) - Math.min(...barLv);
      const jump = Math.max(...eighths) - lvl(mono);
      if (Math.min(...barLv) < VAMP_SILENT_DB) continue;
      if (!best || spread + Math.max(0, jump - VAMP_PEAK_DB) < best.spread) best = { s, bars, spread: spread + Math.max(0, jump - VAMP_PEAK_DB) };
      if (spread <= VAMP_BAR_SPREAD_DB && jump <= VAMP_PEAK_DB) {
        pick = { s, bars };
        break;
      }
    }
  const { s, bars } = pick ?? best ?? { s: 0, bars: 2 };
  const a = Math.round(D[s] * SR);
  const b = Math.round(D[s + bars] * SR);
  const audio = head.slice(a * 2, (b + seam) * 2);
  const loopWav = join(tmpDir, `vamp-${song}.wav`);
  writeWav(loopWav, audio.slice(0, (b - a) * 2), 2);
  const lufs = loudness(loopWav).I;
  return { song, stem, how, fromBar: s, bars, loopLen: b - a, audio, lufs, barSec: (b - a) / SR / bars, downbeat: D[0] };
}

/**
 * The vamp for a scene of `total` samples: K whole bars (K ≈ lead / bar) ending
 * exactly at `total` on a loop boundary (so the last bar heard is the loop's
 * last bar and the song's bar 1 follows). Returns the start sample and the
 * un-enveloped stereo audio.
 */
export function renderVamp(v: Vamp, total: number, lead: number): { start: number; audio: Float32Array; barsPlayed: number } {
  const barSamples = v.loopLen / v.bars;
  let K = Math.max(1, Math.round((lead * SR) / barSamples));
  while (K > 1 && K * barSamples > total) K--;
  const len = Math.min(total, Math.round(K * barSamples));
  const start = total - len;
  const offset = (v.loopLen - (len % v.loopLen)) % v.loopLen;
  const seam = Math.round(SEAM * SR);
  const out = new Float32Array(len * 2);
  for (let p = 0; p < len; p++) {
    const q = (offset + p) % v.loopLen;
    for (let c = 0; c < 2; c++) {
      let s = v.audio[q * 2 + c];
      if (q < seam && p >= q) {
        // a seam inside the vamp: crossfade the previous pass's run-on into this pass
        const k = q / seam;
        const run = v.audio[(v.loopLen + q) * 2 + c] ?? 0;
        s = s * Math.sin((k * Math.PI) / 2) + run * Math.cos((k * Math.PI) / 2);
      }
      out[p * 2 + c] = s;
    }
  }
  return { start, audio: out, barsPlayed: K };
}
