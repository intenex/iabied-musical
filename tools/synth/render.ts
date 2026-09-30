/**
 * Offline scratch-track renderer.
 *
 *   npx tsx tools/synth/render.ts <song-id> [--no-m4a] [--buses] [--spec[=<png>]] [--out=<dir>]
 *
 * Loads tools/synth/songs/<song-id>.ts, renders it, masters it, and writes
 *   public/audio/<id>.scratch.wav   (48 kHz 16-bit stereo)
 *   public/audio/<id>.scratch.m4a   (AAC 192 kbps, needs ffmpeg)
 *   public/audio/<id>.events.json   (musical events + 60 fps band envelopes)
 * then prints verification tables (section RMS/peak, loudness, grid check).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bandEnvelopes, findNonFinite, loudness, rangeStats } from './core/analysis.ts';
import { pingPong } from './core/delay.ts';
import { applyEdit, mapEvents } from './core/edits.ts';
import { Engine, type EventLog } from './core/engine.ts';
import { runInserts } from './core/inserts.ts';
import { master, peakDb } from './core/master.ts';
import { freeverb } from './core/reverb.ts';
import type { SongDef } from './core/song.ts';
import { encodeWav16 } from './core/wav.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const flag = (name: string) => argv.some((a) => a === `--${name}`);
const opt = (name: string) => argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const id = argv.find((a) => !a.startsWith('--')) ?? 'grown-not-crafted';
const FFMPEG = process.env.FFMPEG ?? (existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg');
const outDir = path.resolve(ROOT, opt('out') ?? 'public/audio');
// spectrogram is opt-in: --spec (default path under out/, gitignored) or --spec=<png>
const specPath = opt('spec') ?? (flag('spec') ? path.join(ROOT, 'out', 'synth', `${id}.spectrogram.png`) : null);

const clock = performance.now();
const lap = (label: string) => console.log(`  ${label.padEnd(28)} ${((performance.now() - clock) / 1000).toFixed(2)} s`);

const mod = (await import(`./songs/${id}.ts`)) as { default: SongDef };
const song = mod.default;
const sr = 48000;
const e = new Engine(song.score, { sr, duration: song.duration });
console.log(`Rendering "${song.score.title}" (${id}): ${e.duration.toFixed(3)} s @ ${sr} Hz`);

song.arrange(e);
lap('arrange + synthesis');

runInserts(e);
lap('bus inserts');

// ---- glitch edits on buses + sends; remap events so they stay truthful ----------
const TIMED_KEYS = [
  'kick', 'snare', 'clap', 'hat', 'openHat', 'crash', 'tom', 'typewriter', 'ding', 'chirp', 'impact', 'robot',
  'bass', 'lead', 'arp', 'bell', 'chop', 'breath',
] as const satisfies readonly (keyof EventLog)[];
{
  const tmp = new Float32Array(e.maxScratch);
  for (const ed of e.edits) {
    for (const b of e.buses.values()) {
      applyEdit(b.L, sr, ed, tmp);
      if (b.stereo) applyEdit(b.R, sr, ed, tmp);
    }
    for (const s of [e.sendVerb, e.sendBig, e.sendDelay]) applyEdit(s, sr, ed, tmp);
    const ev = e.ev as unknown as Record<string, unknown[]>;
    for (const k of TIMED_KEYS) ev[k] = mapEvents(ev[k] as (number | { t: number })[], ed);
    e.ev.stutter.push({ t0: ed.t0, t1: ed.t1, kind: ed.kind, ...(ed.kind === 'repeat' ? { slice: ed.slice } : {}) });
  }
}
lap(`edits (${e.edits.length})`);

const sections = song.score.sections.map((s) => ({
  id: s.id,
  kind: s.kind,
  label: s.label,
  bar: s.bar,
  bars: s.bars,
  energy: s.energy,
  t0: e.at(s.bar),
  t1: Math.min(e.duration, e.at(s.bar + s.bars)),
}));

if (flag('buses')) {
  console.log('\nPer-bus RMS (dBFS) by section:');
  const names = [...e.buses.keys()];
  console.log('  ' + 'section'.padEnd(8) + names.map((n) => n.padStart(7)).join(''));
  for (const s of sections) {
    const row = names.map((n) => {
      const b = e.buses.get(n)!;
      return rangeStats(b.L, b.R, sr, s.t0, s.t1).rmsDb.toFixed(1).padStart(7);
    });
    console.log('  ' + s.id.padEnd(8) + row.join(''));
  }
}

// ---- mix: buses + returns ------------------------------------------------------
const n = e.length;
const L = new Float32Array(n);
const R = new Float32Array(n);
for (const b of e.buses.values()) {
  const g = b.gain;
  const bl = b.L;
  const br = b.R;
  for (let i = 0; i < n; i++) {
    L[i] += bl[i] * g;
    R[i] += br[i] * g;
  }
  const bad = findNonFinite(bl);
  if (bad >= 0) throw new Error(`non-finite sample in bus ${b.name} at ${bad / sr}s`);
}
e.buses.clear();
{
  // returns render into a temp pair so they can be measured, then join the mix
  const tL = new Float32Array(n);
  const tR = new Float32Array(n);
  const rows: string[] = [];
  const addReturn = (name: string, fn: (l: Float32Array, r: Float32Array) => void) => {
    tL.fill(0);
    tR.fill(0);
    fn(tL, tR);
    if (flag('buses')) rows.push(`  ${name.padEnd(6)}` + sections.map((s) => rangeStats(tL, tR, sr, s.t0, s.t1).rmsDb.toFixed(1).padStart(7)).join(''));
    for (let i = 0; i < n; i++) {
      L[i] += tL[i];
      R[i] += tR[i];
    }
  };
  addReturn('delay', (l, r) => pingPong(e.sendDelay, l, r, sr, song.returns.delay, e.sendVerb));
  addReturn('verb', (l, r) => freeverb(e.sendVerb, l, r, sr, song.returns.verb));
  addReturn('big', (l, r) => freeverb(e.sendBig, l, r, sr, song.returns.big));
  if (rows.length) {
    console.log('\nReturn RMS (dBFS) by section:\n  ' + ''.padEnd(6) + sections.map((s) => s.id.padStart(7)).join(''));
    for (const r of rows) console.log(r);
  }
}
lap('mix + returns');
if (findNonFinite(L) >= 0 || findNonFinite(R) >= 0) throw new Error('non-finite sample in mix');

const m = master(L, R, sr, song.master);
lap(`master (${m.iterations} loudness passes)`);

// ---- outputs ------------------------------------------------------------------------
mkdirSync(outDir, { recursive: true });
const wavPath = path.join(outDir, `${id}.scratch.wav`);
const m4aPath = path.join(outDir, `${id}.scratch.m4a`);
const evPath = path.join(outDir, `${id}.events.json`);
writeFileSync(wavPath, encodeWav16(m.L, m.R, sr, `${id}:dither`));
lap('wav');

const env = bandEnvelopes(m.L, m.R, sr, 60, e.duration);
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const times = (a: number[]) => [...new Set(a.map(r6))].sort((x, y) => x - y);
const byT = <T extends { t: number }>(a: T[]) => [...a].sort((x, y) => x.t - y.t);
const seg = <T extends { t0: number; t1: number }>(a: T[]) => [...a].sort((x, y) => x.t0 - y.t0).map((s) => ({ ...s, t0: r6(s.t0), t1: r6(s.t1) }));
const ev = e.ev;
const events = {
  song: id,
  title: song.score.title,
  bpm: song.score.bpm,
  beatsPerBar: song.score.beatsPerBar,
  key: song.score.key,
  sampleRate: sr,
  duration: e.duration,
  generator: 'tools/synth (scratch arrangement)',
  sections: sections.map((s) => ({ ...s, t0: r6(s.t0), t1: r6(s.t1) })),
  kick: times(ev.kick),
  snare: times([...ev.snare, ...ev.clap]),
  clap: times(ev.clap),
  hat: times(ev.hat),
  openHat: times(ev.openHat),
  crash: times(ev.crash),
  tom: times(ev.tom),
  typewriter: times(ev.typewriter),
  ding: times(ev.ding),
  chirp: times(ev.chirp),
  impact: times(ev.impact),
  robot: times(ev.robot),
  bass: byT(ev.bass).map((b) => ({ t: r6(b.t), midi: b.midi, dur: r4(b.dur) })),
  chord: byT(ev.chord).map((c) => ({ t: r6(c.t), symbol: c.symbol, notes: c.notes })),
  lead: byT(ev.lead).map((l) => ({ t: r6(l.t), midi: l.midi, dur: r4(l.dur), word: l.word, voice: l.voice, line: l.line })),
  chop: byT(ev.chop).map((c) => ({ t: r6(c.t), midi: c.midi, dur: r4(c.dur), word: c.word })),
  arp: byT(ev.arp).map((a) => ({ t: r6(a.t), midi: a.midi })),
  bell: byT(ev.bell).map((a) => ({ t: r6(a.t), midi: a.midi })),
  breath: byT(ev.breath).map((b) => ({ t: r6(b.t), dur: r4(b.dur), word: b.word, voice: b.voice })),
  riser: seg(ev.riser),
  reverse: seg(ev.reverse),
  fill: seg(ev.fill),
  stutter: seg(ev.stutter).map((s) => (s.slice !== undefined ? { ...s, slice: r6(s.slice) } : s)),
  env,
};
writeFileSync(evPath, JSON.stringify(events));
lap('events.json');

if (!flag('no-m4a')) {
  // Prefer Apple's AudioToolbox AAC (clean transients, no overshoot); ffmpeg's
  // native encoder overshoots ~3 dB on this material, so fall back with a full-band cutoff.
  const enc = (codec: string[]) =>
    spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-i', wavPath, ...codec, '-b:a', '192k', '-movflags', '+faststart', m4aPath], { encoding: 'utf8' });
  let r = enc(['-c:a', 'aac_at']);
  if (r.status !== 0) r = enc(['-c:a', 'aac', '-cutoff', '20000']);
  if (r.status !== 0) console.warn(`ffmpeg aac encode failed: ${r.stderr || r.error}`);
  lap('m4a');
}
if (specPath) {
  mkdirSync(path.dirname(specPath), { recursive: true });
  const r = spawnSync(
    FFMPEG,
    ['-y', '-hide_banner', '-loglevel', 'error', '-i', wavPath, '-lavfi', 'showspectrumpic=s=2400x1024:legend=1:scale=log:fscale=log:color=intensity:mode=combined', specPath],
    { encoding: 'utf8' },
  );
  if (r.status !== 0) console.warn(`ffmpeg spectrogram failed: ${r.stderr || r.error}`);
  lap('spectrogram');
}
const total = (performance.now() - clock) / 1000;

// ---- verification -----------------------------------------------------------------
const lu = loudness(m.L, m.R, sr);
console.log(`\nDuration: ${m.L.length} samples = ${(m.L.length / sr).toFixed(6)} s (events.duration = ${e.duration})`);
console.log(`Loudness: ${lu.integrated.toFixed(2)} LUFS integrated, short-term max ${lu.shortTermMax.toFixed(2)}, LRA ~${lu.range.toFixed(1)} LU`);
console.log(`Peak: ${peakDb(m.L, m.R).toFixed(2)} dBFS sample, ${m.truePeakDb.toFixed(2)} dBTP  (drive ${m.driveDb.toFixed(1)} dB, glue GR max ${m.glueGrDb.toFixed(1)} dB, limiter GR max ${m.limiterGrDb.toFixed(1)} dB)`);
console.log('\nSection      t0 (s)   t1 (s)  energy   RMS dBFS  peak dBFS  LUFS(ungated)');
for (const s of sections) {
  const st = rangeStats(m.L, m.R, sr, s.t0, s.t1);
  console.log(
    `  ${s.id.padEnd(8)} ${s.t0.toFixed(3).padStart(8)} ${s.t1.toFixed(3).padStart(8)}  ${s.energy.toFixed(2).padStart(5)}  ${st.rmsDb.toFixed(2).padStart(8)}  ${st.peakDb.toFixed(2).padStart(9)}  ${st.lufs.toFixed(2).padStart(9)}`,
  );
}

// grid check, re-read from disk so we verify what the video will load
const disk = JSON.parse(readFileSync(evPath, 'utf8')) as typeof events;
const spb = 60 / disk.bpm;
const onGrid = (t: number, div: number) => {
  const b = (t / spb) * div;
  return Math.abs(b - Math.round(b)) < 1e-4;
};
const tapeStops = disk.stutter.filter((s) => s.kind === 'tapestop');
const inTape = (t: number) => tapeStops.some((s) => t > s.t0 + 1e-6 && t < s.t1);
const kq = disk.kick.filter((t) => onGrid(t, 1)).length;
const k16 = disk.kick.filter((t) => onGrid(t, 4) || onGrid(t, 8)).length;
const off = disk.kick.filter((t) => !(onGrid(t, 4) || onGrid(t, 8)));
const offTape = off.filter(inTape).length;
let maxDev = 0;
for (const t of disk.kick) {
  if (inTape(t)) continue;
  const b = (t / spb) * 8;
  maxDev = Math.max(maxDev, Math.abs(b - Math.round(b)) * (spb / 8));
}
console.log(
  `\nKick grid: ${disk.kick.length} kicks, ${kq} on quarter beats, ${k16} on the 16th/32nd grid, ${off.length} off-grid (${offTape} inside tape-stops, remapped); max deviation off tape-stops ${(maxDev * 1e6).toFixed(2)} us`,
);
const downbeats = disk.sections.map((s) => s.t0);
const missing = downbeats.filter((t) => !disk.kick.some((k) => Math.abs(k - t) < 1e-6));
console.log(`Section downbeats without a kick: ${missing.length ? missing.map((t) => t.toFixed(3)).join(', ') : 'none'} (intro/bridge/outro may be intentional)`);
console.log(`Env frames: ${disk.env.rms.length} @ ${disk.env.fps} fps; events: ${Object.entries(disk).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k}=${(v as unknown[]).length}`).join(' ')}`);

if (!flag('no-m4a') && existsSync(m4aPath)) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', m4aPath, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
  const txt = r.stderr ?? '';
  const I = /I:\s+(-?[\d.]+) LUFS/.exec(txt.slice(txt.lastIndexOf('Summary')))?.[1];
  const P = /Peak:\s+(-?[\d.]+) dBFS/.exec(txt.slice(txt.lastIndexOf('Summary')))?.[1];
  console.log(`m4a (ffmpeg ebur128): I = ${I ?? '?'} LUFS, true peak = ${P ?? '?'} dBFS`);
}
console.log(`\nWrote ${path.relative(ROOT, wavPath)}, ${path.relative(ROOT, m4aPath)}, ${path.relative(ROOT, evPath)}`);
console.log(`Total render time: ${total.toFixed(1)} s`);
