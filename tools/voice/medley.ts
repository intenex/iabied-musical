/**
 * MEDLEYS: the overture (book-00) and the curtain call (book-20) are cut from
 * the songs' own instrumental stems (the current take's no_vocals.wav, found
 * like the underscore's: underscore.ts findStem), a few whole bars at a time,
 * joined on downbeats.
 *
 *   npx tsx tools/voice/medley.ts book-00          the overture
 *   npx tsx tools/voice/medley.ts book-20          the curtain call
 *   npx tsx tools/voice/medley.ts all
 *   npx tsx tools/voice/medley.ts book-20 --stage-only   after editing a `stage` list: the events only, audio untouched
 *
 * Writes public/show/audio/<id>.m4a, a minimal SceneTiming public/show/timing/<id>.json
 * (no lines; the staging below as @do/@set events; `medley` lists where every
 * fragment landed so the look can sync to it) and adds the clip to public/show/index.json.
 *
 * ── THE EDIT POINTS (change them here) ─────────────────────────────────────
 * Bars are indices into public/timing/<song>.json downbeatTimes: bar n runs
 * from downbeat n to downbeat n+1, so `bars: [0, 4]` is the first four bars.
 *
 * book-00 OVERTURE (≈45 s)
 *   silence        0 – 3.0 s   the title, IF ANYONE BUILDS IT, EVERYONE DIES, over silence
 *   sting          where-theres-life   one piano chord at 273.98 s (bar 80's downbeat), 2.4 s, at 3.0 s: THE MUSICAL
 *   pulse          easy-call           bars 0–3    the opening pulse (clicks over a drone; bar 3's riser left out)
 *   typewriter     grown-not-crafted   bars 0–4    two bars of typewriter clicks, then the cold synth
 *   music box      ice-cream           bars 89–91  the music box alone in the outro
 *   arpeggio       sixteen-hours       bars 0–3    the synth arpeggio before the booms
 *   piano          where-theres-life   bar 81 → end  the piano's last phrase and the final chord, held to silence
 *
 * book-20 CURTAIN CALL (≈100 s)
 *   build          where-theres-life   bars 22–33  out of the AI's verse into chorus 1 (organ, strings)
 *   groove         where-theres-life   bars 55–62  the bridge's double-time gospel groove
 *   lift           where-theres-life   bars 73–77  the final chorus, after the key change
 *   hook           easy-call           bars 97–105 the last chorus's hook
 *   outro          easy-call           bars 108–111 the outro groove (skips the stop at 106–107)
 *   button         easy-call           225.475 s → end  the song's final hit, on the next downbeat (skips the a cappella tag)
 *
 * Joins: the next fragment's first downbeat lands exactly on the previous
 * fragment's last downbeat. The incoming fragment starts PRE s early with a
 * quick fade-in (its downbeat transient intact); the outgoing one fades over
 * its last END s, so the next bar's hit in the old song never sounds. Each fragment is loudness-matched to
 * FRAG_LUFS (+ its own `gain`), and the whole medley to OUT_LUFS, peak ≤ CEIL.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { decode, encodeM4a, loudness, probeDuration, SR, writeWav, db, undb } from './audio.ts';
import { ROOT } from './eleven.ts';
import { findStem } from './underscore.ts';
import type { SceneTiming, TimedEvent } from '../../src/show/types.ts';

/** loudness of each fragment before its own gain (LUFS) */
const FRAG_LUFS = -18;
/** the finished medley (LUFS integrated) and its peak ceiling (dBFS) */
const OUT_LUFS = -16;
const CEIL = -1.5;
/** the incoming fragment's lead-in before its downbeat, and its fade-in (s) */
const PRE = 0.025;
/** the outgoing fragment fades out over its last END s, gone by its closing downbeat (that bar's hit belongs to the next song) */
const END = 0.06;
/** or rings this long past the join, fading under the next (s); 0 by default */
const TAIL = 0;

interface Piece {
  /** a short name (appears in the timing's `medley` list) */
  name: string;
  song: string;
  /** [first bar, end bar) as downbeat indices; 'end' runs to the end of the stem */
  bars?: [number, number | 'end'];
  /** or a raw window in the song's seconds (the sting) */
  sec?: [number, number];
  /** where its first downbeat lands (s); default: on the previous fragment's last downbeat */
  at?: number;
  /** dB on top of FRAG_LUFS */
  gain?: number;
  /** a slower fade-in from its start (s) */
  fadeIn?: number;
  /** fade out over its last N s (default END) */
  fadeOut?: number;
  /** ring this long past its end (s), default TAIL */
  tail?: number;
}

interface Stage {
  /** seconds; negative counts back from the end */
  t: number;
  kind: 'do' | 'set';
  text: string;
}

interface Medley {
  id: string;
  pieces: Piece[];
  /** silence after the last fragment (s) */
  end?: number;
  /** @do / @set staging for the look (the scene's Blocking reads these) */
  stage: Stage[];
}

export const MEDLEYS: Record<string, Medley> = {
  'book-00': {
    id: 'book-00',
    pieces: [
      { name: 'sting', song: 'where-theres-life', sec: [273.94, 276.6], at: 3.0, gain: 1, fadeOut: 1.4 },
      { name: 'pulse', song: 'easy-call', bars: [0, 3], at: 5.0, gain: -3, fadeIn: 0.6 },
      { name: 'typewriter', song: 'grown-not-crafted', bars: [0, 4], gain: 0 },
      { name: 'music-box', song: 'ice-cream', bars: [89, 91], gain: -1 },
      { name: 'arpeggio', song: 'sixteen-hours', bars: [0, 3], gain: -1 },
      { name: 'piano', song: 'where-theres-life', bars: [81, 'end'], gain: 0, fadeOut: 3 },
    ],
    end: 0.4,
    stage: [
      { t: 0, kind: 'do', text: 'FELIX sit chair-felix' },
      { t: 0, kind: 'do', text: 'FELIX hold letter' },
      { t: 0, kind: 'set', text: 'laptop closed' },
      { t: 0, kind: 'set', text: 'icecube 1' },
      // June is already just inside the front door with her box, the door ajar behind her, when the camera comes in:
      // exactly the prologue's first frame (01 then plays her hip-bumping it shut). A small settle, no walk-in
      { t: 0, kind: 'do', text: 'JUNE at door' },
      { t: 0, kind: 'do', text: 'JUNE hold box' },
      { t: 0, kind: 'set', text: 'door ajar' },
      { t: -4.2, kind: 'do', text: 'JUNE look FELIX 3' },
      // and he looks up at her over the last 1.5 s, so his gaze at the cut is the prologue's frame 0 (up at June)
      { t: -1.5, kind: 'do', text: 'FELIX look JUNE 2' },
    ],
  },
  'book-20': {
    id: 'book-20',
    pieces: [
      { name: 'build', song: 'where-theres-life', bars: [22, 33], at: 0.6, gain: -1, fadeIn: 1.2 },
      { name: 'groove', song: 'where-theres-life', bars: [55, 62], gain: 0 },
      { name: 'lift', song: 'where-theres-life', bars: [73, 77], gain: 0.5 },
      { name: 'hook', song: 'easy-call', bars: [97, 105], gain: 0 },
      { name: 'outro', song: 'easy-call', bars: [108, 111], gain: 0 },
      { name: 'button', song: 'easy-call', sec: [225.475, 227.21], gain: 1, tail: 0, fadeOut: 0.6 },
    ],
    end: 6,
    stage: [
      // 7:02 a.m.: Ada waits in the hall doorway with her backpack while Felix opens the front door by its handle
      // (from the latch side, clear of the swing) and walks round to hold it wide by its free edge (door-hold, beyond
      // the leaf's reach); Ada crosses the kitchen and steps out once it's open; he waves her off, lets go, and the
      // closer swings the door shut away from him as the camera leaves by the window
      { t: 0, kind: 'do', text: 'JUNE sit chair-june' },
      { t: 0, kind: 'do', text: 'FELIX at stove' },
      { t: 0, kind: 'set', text: 'laptop closed' },
      { t: 0, kind: 'set', text: 'icecube 0' },
      { t: 0.2, kind: 'do', text: 'ADA enter hall' },
      { t: 0.3, kind: 'do', text: 'ADA go doorway 1.4' },
      { t: 0.4, kind: 'do', text: 'FELIX go door-handle 1.5' },
      { t: 1.0, kind: 'do', text: 'JUNE look ADA 6' },
      { t: 2.0, kind: 'do', text: 'FELIX open door' },
      { t: 2.6, kind: 'do', text: 'FELIX go door-hold 1.0' },
      { t: 3.0, kind: 'do', text: 'ADA exit outside 4.6' },
      { t: 3.9, kind: 'do', text: 'JUNE gesture wave' },
      { t: 4.2, kind: 'do', text: 'FELIX face ADA' },
      { t: 5.6, kind: 'do', text: 'FELIX gesture wave' },
      { t: 7.6, kind: 'do', text: 'FELIX close door' },
      // while the camera leaves by the window: Felix to the window, June to the casement's handle beside him; she
      // opens it and they wave down to Ada (seen from outside: June on the left, Felix on the right, as the bow card names them)
      { t: 8.6, kind: 'do', text: 'FELIX go window 2.6' },
      { t: 15.6, kind: 'do', text: 'JUNE go window-handle 2.4' },
      { t: 18.4, kind: 'do', text: 'JUNE open window' },
      { t: 33.2, kind: 'do', text: 'FELIX gesture wave' },
      { t: 33.6, kind: 'do', text: 'JUNE gesture wave' },
      { t: 35.4, kind: 'do', text: 'FELIX gesture wave' },
      // the bows
      { t: 39.4, kind: 'do', text: 'JUNE gesture wave' },
      { t: 39.8, kind: 'do', text: 'FELIX gesture wave' },
      { t: 57.0, kind: 'do', text: 'JUNE gesture wave' },
      { t: 57.3, kind: 'do', text: 'FELIX gesture wave' },
    ],
  },
};

export interface MedleyMark {
  name: string;
  song: string;
  bars?: [number, number | 'end'];
  /** where it starts and ends in the medley (s): its first and last downbeat */
  t0: number;
  t1: number;
  /** its bar length (s) */
  bar: number;
}

const raised = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));

function build(m: Medley) {
  const tmp = join(tmpdir(), `medley-${m.id}`);
  mkdirSync(tmp, { recursive: true });
  type Placed = { p: Piece; stem: string; s0: number; s1: number; at: number; bar: number; stemDur: number };
  const placed: Placed[] = [];
  let cursor = 0;
  for (const p of m.pieces) {
    const { stem, timing, how } = findStem(p.song);
    const stemDur = probeDuration(stem);
    const D = timing.downbeatTimes;
    let s0: number, s1: number;
    if (p.bars) {
      s0 = D[p.bars[0]];
      s1 = p.bars[1] === 'end' ? stemDur : D[p.bars[1]];
      if (s0 === undefined || s1 === undefined) throw new Error(`${p.song} has ${D.length} downbeats; bars ${p.bars.join('–')} are out of range`);
    } else if (p.sec) [s0, s1] = p.sec;
    else throw new Error(`${p.name}: give bars or sec`);
    const at = p.at ?? cursor;
    const bi = p.bars ? p.bars[0] : D.findIndex((d) => d >= s0);
    const bar = (D[Math.min(D.length - 1, bi + 1)] ?? s0 + 2) - (D[bi] ?? s0);
    placed.push({ p, stem, s0, s1, at, bar, stemDur });
    cursor = at + (s1 - s0);
    console.log(`[medley] ${m.id} ${p.name.padEnd(11)} ${p.song} ${p.bars ? `bars ${p.bars.join('–')}` : `${s0}–${s1} s`} (${(s1 - s0).toFixed(2)} s) at ${at.toFixed(2)} s · stem: ${how}`);
  }
  const last = placed[placed.length - 1];
  const total = last.at + (last.s1 - last.s0) + (m.end ?? 0.5);
  const N = Math.ceil(total * SR);
  const mix = new Float32Array(N * 2);
  for (const pl of placed) {
    const { p } = pl;
    const pre = Math.min(PRE, pl.s0);
    const tail = Math.max(0, Math.min(p.tail ?? TAIL, pl.stemDur - pl.s1));
    const start = pl.s0 - pre;
    const dur = pl.s1 - pl.s0 + pre + tail;
    // loudness of the fragment proper
    const body = decode(pl.stem, { channels: 2, start: pl.s0, duration: pl.s1 - pl.s0 });
    const bodyWav = join(tmp, `${p.name}.wav`);
    writeWav(bodyWav, body, 2);
    const L = loudness(bodyWav).I;
    const g = Number.isFinite(L) ? undb(FRAG_LUFS + (p.gain ?? 0) - L) : 1;
    const x = decode(pl.stem, { channels: 2, start, duration: dur });
    const n = x.length >> 1;
    const o = Math.round((pl.at - pre) * SR);
    const fi = Math.max(pre, p.fadeIn ?? 0) * SR;
    const fo = (p.fadeOut ?? (tail > 0 ? 0 : END)) * SR;
    const bodyEnd = (pre + pl.s1 - pl.s0) * SR;
    for (let i = 0; i < n; i++) {
      let e = fi > 0 ? raised(i / fi) : 1;
      if (fo > 0) e *= Math.cos((Math.PI / 2) * Math.min(1, Math.max(0, (i - (bodyEnd - fo)) / fo)));
      if (i > bodyEnd) e *= Math.cos((Math.PI / 2) * Math.min(1, (i - bodyEnd) / Math.max(1, tail * SR)));
      const k = o + i;
      if (k < 0 || k >= N) continue;
      mix[2 * k] += x[2 * i] * e * g;
      mix[2 * k + 1] += x[2 * i + 1] * e * g;
    }
    console.log(`[medley]   ${p.name}: ${L.toFixed(1)} LUFS → ${(FRAG_LUFS + (p.gain ?? 0)).toFixed(1)} (${db(g) >= 0 ? '+' : ''}${db(g).toFixed(1)} dB)`);
  }
  // the whole: to OUT_LUFS, then a look-ahead peak limiter to CEIL
  const rawWav = join(tmp, 'mix-raw.wav');
  writeWav(rawWav, mix, 2);
  const Lm = loudness(rawWav).I;
  const gm = undb(OUT_LUFS - Lm);
  for (let i = 0; i < mix.length; i++) mix[i] *= gm;
  limit(mix, undb(CEIL));
  const outWav = join(tmp, 'mix.wav');
  writeWav(outWav, mix, 2);
  const audioOut = join(ROOT, 'public', 'show', 'audio', `${m.id}.m4a`);
  encodeM4a(outWav, audioOut);
  const fin = loudness(outWav);
  console.log(`[medley] ${m.id}: ${total.toFixed(2)} s, ${fin.I.toFixed(1)} LUFS, peak ${fin.peak.toFixed(1)} dBFS → ${relative(ROOT, audioOut)}`);

  const marks: MedleyMark[] = placed.map((pl) => ({ name: pl.p.name, song: pl.p.song, ...(pl.p.bars ? { bars: pl.p.bars } : {}), t0: round(pl.at), t1: round(pl.at + pl.s1 - pl.s0), bar: round(pl.bar) }));
  const events: TimedEvent[] = m.stage.map((s, i) => ({ t: round(s.t < 0 ? total + s.t : s.t), kind: s.kind, text: s.text, src: i + 1 })).sort((a, b) => a.t - b.t);
  const timing: SceneTiming & { medley: MedleyMark[] } = {
    version: 1,
    id: m.id,
    duration: round(total),
    scratch: false,
    generatedAt: new Date().toISOString(),
    audio: `/show/audio/${m.id}.m4a`,
    lines: [],
    events,
    medley: marks,
  };
  const timingOut = join(ROOT, 'public', 'show', 'timing', `${m.id}.json`);
  writeFileSync(timingOut, JSON.stringify(timing, null, 1) + '\n');
  console.log(`[medley] ${relative(ROOT, timingOut)}: ${marks.map((k) => `${k.name}@${k.t0}`).join(' ')}`);
  addToIndex(m.id, round(total));
}

/** a look-ahead brick-wall limiter (5 ms look-ahead, 80 ms release), in place */
function limit(x: Float32Array, ceil: number) {
  const n = x.length >> 1;
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(Math.abs(x[2 * i]), Math.abs(x[2 * i + 1]));
    need[i] = a > ceil ? ceil / a : 1;
  }
  const look = Math.round(0.005 * SR);
  const rel = Math.exp(-1 / (0.08 * SR));
  // running minimum over the look-ahead window, then a smooth release
  const gmin = new Float32Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let m = need[i];
    if (m < 1) for (let j = Math.max(0, i - look); j < i; j++) gmin[j] = Math.min(gmin[j] || 1, m);
    gmin[i] = Math.min(gmin[i] || 1, m);
  }
  let g = 1;
  for (let i = 0; i < n; i++) {
    const want = gmin[i] || 1;
    g = want < g ? want : want - (want - g) * rel;
    x[2 * i] *= g;
    x[2 * i + 1] *= g;
  }
}

function addToIndex(id: string, duration: number) {
  const path = join(ROOT, 'public', 'show', 'index.json');
  const idx = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { version: 1; generatedAt: string; clips: Record<string, unknown> }) : { version: 1 as const, generatedAt: '', clips: {} };
  idx.clips[id] = { scene: id, duration, scratch: false };
  idx.clips = Object.fromEntries(Object.entries(idx.clips).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  idx.generatedAt = new Date().toISOString();
  writeFileSync(path, JSON.stringify(idx, null, 1) + '\n');
  console.log(`[medley] ${relative(ROOT, path)}: ${id} listed`);
}

const round = (v: number) => Math.round(v * 1000) / 1000;

/** rewrite only a medley's staging (its timing JSON's events): the audio, the fragment marks and the index stay */
function restage(m: Medley) {
  const path = join(ROOT, 'public', 'show', 'timing', `${m.id}.json`);
  const timing = JSON.parse(readFileSync(path, 'utf8')) as SceneTiming & { medley: MedleyMark[] };
  timing.events = m.stage.map((s, i) => ({ t: round(s.t < 0 ? timing.duration + s.t : s.t), kind: s.kind, text: s.text, src: i + 1 })).sort((a, b) => a.t - b.t);
  writeFileSync(path, JSON.stringify(timing, null, 1) + '\n');
  console.log(`[medley] ${relative(ROOT, path)}: ${timing.events.length} staging events (audio unchanged)`);
}

// --stage-only: after editing a `stage` list, rewrite the events without rebuilding the audio
const stageOnly = process.argv.includes('--stage-only');
const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!arg) {
  console.log('usage: npx tsx tools/voice/medley.ts book-00|book-20|all [--stage-only]');
  process.exit(1);
}
for (const id of arg === 'all' ? Object.keys(MEDLEYS) : [arg]) {
  const m = MEDLEYS[id];
  if (!m) throw new Error(`no medley ${id} (have ${Object.keys(MEDLEYS).join(', ')})`);
  if (stageOnly) restage(m);
  else build(m);
}
