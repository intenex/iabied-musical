/**
 * "Grown, Not Crafted" scratch arrangement.
 * Dark electropop / industrial hyperpop, F minor, 128 BPM, 112 bars (210 s).
 *
 * Everything is scheduled from the score: section boundaries, chords (per bar)
 * and lyric word timings (expandLine via the guide-melody builder). Every note
 * that the video may want to react to is logged into e.ev as it is scheduled.
 */
import { chordAtBar, sectionAtBar } from '../../../src/score/timemap.ts';
import type { Section, SectionKind } from '../../../src/score/types.ts';
import score from '../../../src/videos/grown-not-crafted/score.ts';
import type { Engine } from '../core/engine.ts';
import * as ins from '../core/inserts.ts';
import { clamp, db, expLerp } from '../core/math.ts';
import { buildGuide, type GuideNote } from '../core/melody.ts';
import type { Rng } from '../core/prng.ts';
import type { SongDef } from '../core/song.ts';
import { parseChord, pcAtOrAbove, tonesInRange, voiceLead } from '../core/theory.ts';
import { bass808, reese, sawBass, sub, type Bass808Opts, type SawBassOpts } from '../instruments/bass.ts';
import {
  carriageReturn,
  clap,
  crash,
  ding,
  hat,
  kick,
  reverseCymbal,
  snare,
  tom,
  typeClick,
  type KickOpts,
  type SnareOpts,
} from '../instruments/drums.ts';
import { chirp, dataBurst, impact, riser, tone, type ImpactOpts, type RiserOpts } from '../instruments/fx.ts';
import { fmBell, pluck, sawChord, type PluckOpts } from '../instruments/synths.ts';
import { breath, formantVoice, leadPhrase, robotBuzz, type PhraseNote } from '../instruments/voice.ts';

const SPB = 60 / score.bpm;
const S16 = SPB / 4;

const song: SongDef = {
  id: 'grown-not-crafted',
  score,
  duration: 210,
  arrange,
  returns: {
    verb: { room: 0.8, damp: 0.45, width: 1, preDelayMs: 18, hp: 260, lp: 8500, wet: 3 },
    big: { room: 0.94, damp: 0.35, width: 1, preDelayMs: 45, hp: 240, lp: 6000, wet: 2 },
    // dotted-eighth ping-pong
    delay: { time: SPB * 0.75, feedback: 0.4, lp: 4500, hp: 350, wet: 0.85, toVerb: 0.25 },
  },
  master: {
    targetLufs: -9.8,
    ceilingDb: -2,
    clipOverDb: 1.5,
    glue: { thresholdDb: -15, ratio: 1.6, kneeDb: 6, attackMs: 20, releaseMs: 180, detector: 'rms', rmsMs: 10 },
    fadeOut: [206.5, 210],
  },
};
export default song;

function arrange(e: Engine): void {
  const T = (bar: number, beat = 0) => e.at(bar, beat);

  // ---- buses ---------------------------------------------------------------
  const B = {
    kick: e.bus('kick', false),
    drums: e.bus('drums'),
    perc: e.bus('perc'),
    bass: e.bus('bass'),
    pads: e.bus('pads'),
    synth: e.bus('synth'),
    vox: e.bus('vox'),
    fx: e.bus('fx'),
  };
  const duckTimes: number[] = [];

  const sectionAtTime = (t: number) => sectionAtBar(score, Math.floor(e.map.timeToBar(t) + 1e-6));
  const chordSym = (bar: number) => chordAtBar(sectionAtBar(score, bar), bar);
  const chordOf = (bar: number) => parseChord(chordSym(bar));
  let padPrev: number[] | null = null;

  // ---- instrument helpers (render + log events) ------------------------------
  type KickStyle = 'soft' | 'verse' | 'hard';
  const KICKS: Record<KickStyle, KickOpts> = {
    soft: { fStart: 150, fEnd: 44, decay: 0.24, drive: 1.3, click: 0.12 },
    verse: { fStart: 200, fEnd: 45, decay: 0.2, drive: 1.9, click: 0.3 },
    hard: { fStart: 240, fEnd: 46, decay: 0.19, drive: 2.8, click: 0.45 },
  };
  const K = (t: number, vel = 1, style: KickStyle = 'verse', gainDb = -2) => {
    kick(e, t, { ...KICKS[style], vel }, { bus: B.kick, gain: db(gainDb) });
    e.ev.kick.push(t);
    if (vel >= 0.6) duckTimes.push(t);
  };
  const SN = (t: number, vel = 1, o: SnareOpts = {}, sends: { verb?: number; big?: number } = { verb: 0.12 }) => {
    snare(e, t, { vel, ...o }, { bus: B.drums, gain: db(-5), ...sends });
    e.ev.snare.push(t);
  };
  const CL = (t: number, vel = 1, sends: { verb?: number; big?: number } = { verb: 0.2 }) => {
    clap(e, t, { vel }, { bus: B.drums, gain: db(-6), ...sends });
    e.ev.snare.push(t);
    e.ev.clap.push(t);
  };
  const HH = (t: number, vel = 0.5, pan = 0.25) => {
    hat(e, t, { vel }, { bus: B.drums, gain: db(-15), pan });
    e.ev.hat.push(t);
  };
  const OH = (t: number, vel = 0.7, len = SPB * 0.45) => {
    hat(e, t, { vel, open: true, len }, { bus: B.drums, gain: db(-14), pan: -0.2, verb: 0.05 });
    e.ev.openHat.push(t);
  };
  const CR = (t: number, vel = 1) => {
    crash(e, t, { vel }, { bus: B.drums, gain: db(-12), verb: 0.15 });
    e.ev.crash.push(t);
  };
  const TOM = (t: number, freq: number, vel = 1) => {
    tom(e, t, { freq, vel }, { bus: B.drums, gain: db(-6), pan: clamp((freq - 160) / 120, -0.5, 0.5), verb: 0.12 });
    e.ev.tom.push(t);
  };
  const TW = (t: number, vel = 0.6, gainDb = -12) => {
    const r = e.rng('tw');
    typeClick(e, t, { vel, tone: r.range(2300, 4300), thunk: r.range(0.15, 0.4) }, { bus: B.perc, gain: db(gainDb), pan: r.range(-0.5, 0.5), verb: 0.05 });
    e.ev.typewriter.push(t);
  };
  /** humanized typing on a 16th grid (deterministic) */
  const typing = (t0: number, t1: number, density: number, vel = 0.6, gainDb = -12, human = 0.007) => {
    const r = e.rng('typing');
    for (let t = t0; t < t1 - 1e-9; t += S16) {
      if (!r.chance(density)) continue;
      const jt = Math.max(0, t + r.bipolar() * human);
      TW(jt, vel * r.range(0.55, 1), gainDb);
      if (r.chance(0.08)) TW(jt + S16 / 2 + r.bipolar() * 0.003, vel * 0.5, gainDb);
    }
  };
  const DING = (t: number, vel = 1) => {
    ding(e, t, { vel }, { bus: B.perc, gain: db(-17), pan: 0.35, verb: 0.2 });
    e.ev.ding.push(t);
  };
  const CRET = (t: number) => carriageReturn(e, t, { vel: 1 }, { bus: B.perc, gain: db(-18) });
  const CHIRP = (t: number, r: Rng, vel = 0.6) => {
    const f0 = r.range(1500, 5200);
    const f1 = r.chance(0.5) ? f0 * r.range(1.5, 3) : f0 / r.range(1.5, 3);
    const wave = r.pick(['sine', 'square', 'fm'] as const);
    chirp(e, t, { vel, f0, f1, dur: r.range(0.02, 0.08), wave, hold: r.chance(0.4) ? r.int(2, 6) : 1 }, { bus: B.perc, gain: db(-21), pan: r.range(-0.7, 0.7), delay: 0.2 });
    e.ev.chirp.push(t);
  };
  const B808 = (t: number, dur: number, midi: number, o: Bass808Opts = {}, gain = db(-5)) => {
    bass808(e, t, dur, midi, o, { bus: B.bass, gain });
    e.ev.bass.push({ t, midi, dur });
  };
  const SAWB = (t: number, dur: number, midi: number, o: SawBassOpts = {}, gain = db(-7)) => {
    sawBass(e, t, dur, midi, o, { bus: B.bass, gain });
    e.ev.bass.push({ t, midi, dur });
  };
  let arpSide = 1;
  const ARP = (t: number, midi: number, vel = 1, o: PluckOpts = {}, gain = db(-17)) => {
    arpSide = -arpSide;
    pluck(e, t, midi, { decay: 0.22, cutoff: 700, envAmt: 3200, envTau: 0.05, tine: 0.3, vel, ...o }, { bus: B.synth, gain, pan: 0.35 * arpSide, delay: 0.3, verb: 0.08 });
    e.ev.arp.push({ t, midi, dur: o.decay ?? 0.22 });
  };
  const BELL = (t: number, midi: number, vel = 1) => {
    arpSide = -arpSide;
    fmBell(e, t, midi, { vel, ratio: 3.5, index: 2.2, decay: 1.4, body: 0.6 }, { bus: B.synth, gain: db(-19), pan: 0.3 * arpSide, verb: 0.08, big: 0.2, delay: 0.12 });
    e.ev.bell.push({ t, midi, dur: 1.4 });
  };
  const IMPACT = (t: number, vel = 1, o: ImpactOpts = {}) => {
    impact(e, t, { vel, ...o }, { bus: B.fx, gain: db(-6), big: 0.2 });
    e.ev.impact.push(t);
  };
  const REV = (t1: number, dur: number, vel = 1) => {
    reverseCymbal(e, t1, dur, { vel }, { bus: B.fx, gain: db(-14) });
    e.ev.reverse.push({ t0: t1 - dur, t1 });
  };
  const RISER = (t0: number, t1: number, o: RiserOpts, gain: number) => {
    riser(e, t0, t1, o, { bus: B.fx, gain, verb: 0.15 });
    e.ev.riser.push({ t0, t1 });
  };
  const CHOP = (t: number, dur: number, midi: number, word: string, retrig = false, fall = 0) => {
    formantVoice(e, t, dur, midi, { word, shift: 1.12, drive: 2.2, bits: 10, crushHold: 2, fall, breath: 0.06, noOnset: retrig }, { bus: B.vox, gain: db(-1), verb: 0.1, delay: 0.16 });
    formantVoice(e, t, dur, midi - 12, { word, shift: 1, drive: 2.6, noOnset: true, fall }, { bus: B.vox, gain: db(-9) });
    e.ev.chop.push({ t, dur, midi, word });
  };
  const ROBOT = (t: number) => {
    bass808(e, t, SPB * 3, 29, { drive: 2.5, decay: 1.6, bend: 7, click: 0.35, clean: 0.5 }, { bus: B.bass, gain: db(-1), big: 0.04 });
    bass808(e, t, SPB * 2, 41, { drive: 3.2, decay: 0.9, bend: 5, click: 0, clean: 0.3 }, { bus: B.bass, gain: db(-9) });
    robotBuzz(e, t, SPB, 41, { bits: 6, hold: 5 }, { bus: B.vox, gain: db(-8), verb: 0.15, big: 0.25 });
    e.ev.robot.push(t);
    e.ev.impact.push(t);
    e.ev.bass.push({ t, midi: 29, dur: SPB * 3 });
  };

  // ---- chord change events -----------------------------------------------------
  let lastSym = '';
  for (let bar = 0; bar < score.bars; bar++) {
    const sym = chordSym(bar);
    if (sym !== lastSym) {
      e.ev.chord.push({ t: T(bar), symbol: sym, notes: parseChord(sym).pcs.map((pc) => pcAtOrAbove(pc, 60)) });
      lastSym = sym;
    }
  }

  // ---- sections ------------------------------------------------------------------

  function intro(s: Section) {
    const tA = T(s.bar);
    const tHit = T(s.bar + 6);
    // low drone: detuned saws, lowpass slowly opening, cut by the "(m)" hit
    sawChord(
      e,
      tA,
      tHit - tA,
      [41, 48, 53, 56],
      {
        voices: 3,
        detune: 14,
        width: 0.9,
        attack: 4.5,
        release: 0.2,
        cutoff: (ta) => expLerp(140, 1600, clamp((ta - tA) / (tHit - tA), 0, 1)),
        q: 1.1,
        sine: 0.25,
        lfoRate: 0.23,
        lfoDepth: 0.25,
      },
      { bus: B.pads, gain: db(-8), verb: 0.25, big: 0.12 },
    );
    // soft sub pulse ("lub-dub") bars 2-5
    for (let bar = s.bar + 2; bar < s.bar + 6; bar++)
      for (const bt of [0, 0.5, 2, 2.5]) {
        const accent = bt % 2 === 0;
        sub(e, T(bar, bt), accent ? 0.2 : 0.12, 29, { vel: accent ? 1 : 0.6, attack: 0.01, release: 0.09 }, { bus: B.bass, gain: db(-9) });
      }
    // typewriter: a typed line, a ding + carriage return, then space for the spoken line
    typing(T(s.bar, 0.5), T(s.bar + 3, 3), 0.55, 0.75, -8);
    DING(T(s.bar + 3, 3));
    CRET(T(s.bar + 3, 3.25));
    for (const bt of [0.25, 1, 1.75, 2.75, 3.25, 3.5]) TW(T(s.bar + 5, bt), 0.55, -8);
    // glitchy data chirps, denser towards the "(m)"
    const cr = e.rng('intro-chirps');
    for (let i = 0; i < 6; i++) {
      const cnt = i < 2 ? 1 : i < 4 ? 2 : i === 4 ? 1 : 5;
      for (let k = 0; k < cnt; k++) {
        const bt = cr.int(0, 15) / 4;
        if (i === 4 && bt < 3) continue; // "Once upon a ti—"
        CHIRP(T(s.bar + i, bt), cr, 0.5 + 0.1 * i);
      }
    }
    dataBurst(e, T(s.bar + 5, 3), { vel: 0.6, steps: 10, step: S16 / 4, pool: [1397, 1760, 2093, 2637, 3136] }, { bus: B.perc, gain: db(-22), pan: 0.3, delay: 0.2 });
    e.ev.chirp.push(T(s.bar + 5, 3));
    // bar 7: tension, then near-silence on the last beat
    TW(T(s.bar + 7, 0.5), 0.35);
    TW(T(s.bar + 7, 1.25), 0.3);
    TW(T(s.bar + 7, 2.25), 0.25);
    tone(e, T(s.bar + 6, 2), T(s.bar + 7, 3) - T(s.bar + 6, 2), 96, { vel: 0.04, fadeIn: 1.2, fadeOut: 0.15 }, { bus: B.fx, pan: 0.2 });
  }

  function verse(s: Section, v: number) {
    const n = s.bars;
    for (let i = 0; i < n; i++) {
      const bar = s.bar + i;
      const ch = chordOf(bar);
      const last = i === n - 1;
      const root = pcAtOrAbove(ch.root, 29);
      // drums: kick 1 & 3 (+ ghosts), clap 2 & 4, 16th ticking hats
      K(T(bar, 0), 1, 'verse', -4);
      K(T(bar, 2), 0.92, 'verse', -4);
      if (i % 4 === 1) K(T(bar, 2.75), 0.45, 'soft', -4);
      if (i % 4 === 3 && !last) {
        K(T(bar, 1.75), 0.4, 'soft', -4);
        K(T(bar, 3.5), 0.55, 'soft', -4);
      }
      CL(T(bar, 1), 0.8);
      if (!last) CL(T(bar, 3), 0.8);
      if (v > 0 || i >= 2)
        for (let k = 0; k < 16; k++) {
          if (last && k >= 12) break;
          HH(T(bar, k / 4), k % 4 === 0 ? 0.55 : k % 2 === 0 ? 0.42 : 0.28);
        }
      typing(T(bar), T(bar + 1), 0.16, 0.5);
      // distorted 808, syncopated on the chord root
      const pat = i % 2 === 0 ? [[0, 6], [6, 4], [10, 6]] : [[0, 6], [6, 4], [10, 3], [13, 3]];
      for (const [p, dl] of pat) {
        if (last && p >= 12) continue;
        const up = pat.length === 4 && p === 13;
        B808(T(bar, p / 4), dl * S16 * 0.95, root + (up ? 12 : 0), { drive: 2.2, decay: 0.8, bend: 3, glideFrom: up ? root : undefined, glideTau: 0.03 }, db(-10));
      }
      // low pad
      const vo = voiceLead(ch.pcs, padPrev, 60);
      padPrev = vo;
      sawChord(e, T(bar), SPB * 4, vo, { voices: 3, detune: 12, width: 0.7, attack: 0.08, release: 0.35, cutoff: 650 + v * 150, cutoffEnd: 900 + v * 250, q: 0.8, sine: 0.2 }, { bus: B.pads, gain: db(-14), verb: 0.2 });
      // sparse plucky arp through the ping-pong delay
      if (v > 0 || i >= 4) {
        const pos = v > 0 ? [0, 3, 6, 8, 11, 14] : [2, 7, 10, 15];
        const tones = [...vo.map((m) => m + 12), vo[0] + 24];
        pos.forEach((p, k) => {
          if (last && p >= 12) return;
          ARP(T(bar, p / 4), tones[(k + i) % tones.length], 0.8);
        });
      }
      if (i === 3) {
        DING(T(bar, 3.5), 0.8);
        CRET(T(bar, 3.75));
      }
    }
    // fill into the pre
    const lb = s.bar + n - 1;
    for (let k = 0; k < 4; k++) SN(T(lb, 3 + k / 4), 0.5 + k * 0.15);
    e.ev.fill.push({ t0: T(lb, 3), t1: T(lb + 1), kind: 'snare' });
  }

  function pre(s: Section, v: number) {
    const n = s.bars;
    const tGap = T(s.bar + n - 1, 3); // "And then..." near-silence
    const tEnd = T(s.bar + n);
    const brk = new Set(v === 1 ? [2, 3] : []); // pre 2: whispered threat breakdown
    const br = e.rng('pre-break');
    for (let i = 0; i < n; i++) {
      const bar = s.bar + i;
      const ch = chordOf(bar);
      const last = i === n - 1;
      const roll = i >= n - 2;
      const isBrk = brk.has(i);
      const u = i / n;
      const root = pcAtOrAbove(ch.root, 29);
      const barEnd = last ? tGap : T(bar + 1);
      if (!isBrk) {
        for (let b = 0; b < 4; b++) {
          if (last && b === 3) break;
          K(T(bar, b), 1, 'verse', -3);
        }
        if (!roll) {
          CL(T(bar, 1));
          CL(T(bar, 3));
        }
        for (let k = 0; k < 16; k++) {
          if (last && k >= 12) break;
          HH(T(bar, k / 4), k % 4 === 2 ? 0.6 : 0.22 + 0.12 * u);
        }
        for (let k = 0; k < 8; k++) {
          if (last && k >= 6) break;
          SAWB(T(bar, k / 2), S16 * 1.7, root + 12, { cutoff: 160 + 300 * u, envAmt: 900 + 1400 * u, envTau: 0.06, drive: 1.8, sub: 0.6 }, db(-9));
        }
      } else {
        K(T(bar, 0), 0.8, 'soft');
        B808(T(bar), SPB * 3.5, root, { drive: 1.6, decay: 1.5, bend: 2 }, db(-7));
        for (let k = 0; k < 3; k++) CHIRP(T(bar, br.int(0, 15) / 4), br, 0.45);
      }
      // pad with the filter opening across the section
      const vo = voiceLead(ch.pcs, padPrev, 62);
      padPrev = vo;
      sawChord(
        e,
        T(bar),
        barEnd - T(bar),
        vo,
        {
          voices: 5,
          detune: 16,
          width: 0.8,
          attack: 0.03,
          release: last ? 0.05 : 0.3,
          cutoff: isBrk ? 450 : expLerp(600, 5000, u),
          cutoffEnd: isBrk ? 650 : expLerp(600, 5000, (i + 1) / n),
          q: 0.9,
          sine: 0.15,
        },
        { bus: B.pads, gain: db(isBrk ? -11 : -13), verb: 0.2, big: isBrk ? 0.2 : 0 },
      );
      // rising 16th arp
      if (!isBrk) {
        const base = u < 0.5 ? 60 : 72;
        const tones = tonesInRange(ch.pcs, base, base + 24);
        for (let k = 0; k < 16; k++) {
          if (last && k >= 12) break;
          const idx = Math.floor(k / 4) + (k % 4);
          ARP(T(bar, k / 4), tones[Math.min(tones.length - 1, idx)], 0.6 + 0.4 * u, { decay: 0.12 + 0.08 * u, cutoff: 500 + 1500 * u }, db(-19 + 3 * u));
        }
      }
    }
    // filtered-noise riser across the build (ends at the near-silence)
    RISER(v === 1 ? T(s.bar + 4) : T(s.bar), tGap, { f0: 250, f1: 9000, power: v === 1 ? 2 : 2.6, pitched: [53, 77] }, db(-13));
    // accelerating snare roll: 8ths -> 16ths -> 32nds
    const rb = s.bar + n - 2;
    for (let k = 0; k < 8; k++) SN(T(rb, k / 2), 0.35 + (0.2 * k) / 8, { tail: 0.1 });
    for (let k = 0; k < 8; k++) SN(T(rb + 1, k / 4), 0.55 + (0.2 * k) / 8, { tail: 0.08 });
    for (let k = 0; k < 8; k++) SN(T(rb + 1, 2 + k / 8), 0.75 + (0.25 * k) / 8, { tail: 0.07 });
    e.ev.fill.push({ t0: T(rb), t1: tGap, kind: 'roll' });
    REV(tEnd, SPB * 2);
  }

  function chorus(s: Section, v: number) {
    const n = s.bars;
    IMPACT(T(s.bar));
    CR(T(s.bar));
    let upPrev: number[] | null = null;
    for (let i = 0; i < n; i++) {
      const bar = s.bar + i;
      const ch = chordOf(bar);
      const last = i === n - 1;
      const root = pcAtOrAbove(ch.root, 29);
      for (let b = 0; b < 4; b++) K(T(bar, b), 1);
      SN(T(bar, 1), 0.9);
      CL(T(bar, 1));
      if (!last) {
        SN(T(bar, 3), 0.9);
        CL(T(bar, 3));
      }
      for (let b = 0; b < 4; b++) if (!(last && b === 3)) OH(T(bar, b + 0.5), 0.75);
      for (let k = 0; k < 16; k++) {
        if (k % 4 === 2) continue;
        if (last && k >= 12) break;
        HH(T(bar, k / 4), k % 2 ? 0.3 : 0.4, 0.3);
      }
      if (v === 2 && i === 4) CR(T(bar), 0.8);
      // big detuned supersaw chords
      const up = voiceLead(ch.pcs, upPrev, 67);
      upPrev = up;
      const notes = [pcAtOrAbove(ch.root, 48), ...up, up[0] + 12];
      sawChord(e, T(bar), SPB * 4 - 0.01, notes, { voices: 7, detune: 24, width: 0.9, attack: 0.012, release: 0.28, cutoff: 4800, q: 0.6, hp: 160, envAmt: 2500, envTau: 0.25 }, { bus: B.pads, gain: db(-10), verb: 0.16 });
      // driving saw bass, straight 8ths
      for (let k = 0; k < 8; k++) SAWB(T(bar, k / 2), S16 * 1.8, root + 12 + (k === 7 ? 12 : 0), { cutoff: 260, envAmt: 1800, envTau: 0.07, drive: 2.2, sub: 0.7 }, db(-5));
      if (v >= 1) {
        const tones = [up[0] + 12, up[2] + 12, up[1] + 12, up[0] + 24];
        for (let k = 0; k < 16; k++) {
          if (last && k >= 12) break;
          ARP(T(bar, k / 4), tones[k % 4], 0.5, { decay: 0.1, cutoff: 900 }, db(-23));
        }
      }
    }
    // tom fill + riser + reverse cymbal into the drop
    const lb = s.bar + n - 1;
    [220, 185, 156, 131].forEach((f, k) => TOM(T(lb, 3 + k / 4), f, 0.8 + 0.05 * k));
    e.ev.fill.push({ t0: T(lb, 3), t1: T(lb + 1), kind: 'toms' });
    RISER(T(lb), T(lb + 1), { f0: 400, f1: 10000, power: 2.5 }, db(-16));
    REV(T(lb + 1), SPB);
  }

  function drop(s: Section, v: number) {
    const n = s.bars;
    const b0 = s.bar;
    IMPACT(T(b0));
    CR(T(b0));
    // glitch edits (applied to the rendered buses; events are remapped)
    e.edits.push(
      { kind: 'repeat', t0: T(b0 + 3, 3), t1: T(b0 + 3, 3.5), slice: S16, src: T(b0 + 3, 3) },
      { kind: 'repeat', t0: T(b0 + 3, 3.5), t1: T(b0 + 4), slice: S16 / 2, src: T(b0 + 3, 3) },
      { kind: 'repeat', t0: T(b0 + 5, 3.5), t1: T(b0 + 6), slice: S16 / 2, src: T(b0 + 5, 3.5) },
      { kind: 'tapestop', t0: T(b0 + 7, 2), t1: T(b0 + 8) },
    );
    // the tape-stop only ever reads up to beat 3 of the last bar: end notes there
    const tStopSrc = T(b0 + 7, 3);
    let upPrev: number[] | null = null;
    for (let i = 0; i < n; i++) {
      const bar = b0 + i;
      const ch = chordOf(bar);
      const last = i === n - 1;
      const root = pcAtOrAbove(ch.root, 29);
      const cap = (t: number, dur: number) => (last ? Math.max(0.01, Math.min(dur, tStopSrc - t)) : dur);
      for (let b = 0; b < 4; b++) {
        if (last && b === 3) break;
        K(T(bar, b), 1, 'hard');
      }
      SN(T(bar, 1), 1, { snap: 1.2 });
      CL(T(bar, 1));
      if (!last) {
        SN(T(bar, 3), 1, { snap: 1.2 });
        CL(T(bar, 3));
      }
      for (let k = 0; k < 16; k++) {
        if (last && k >= 12) break;
        if (k % 4 === 2) OH(T(bar, k / 4), 0.8, SPB * 0.4);
        else HH(T(bar, k / 4), k % 2 ? 0.35 : 0.5, 0.3);
      }
      // distorted 808 + reese, syncopated with slides
      const pat: [number, number, number][] = [
        [0, 3, 0],
        [3, 3, 0],
        [6, 4, 0],
        [10, 2, 12],
        [12, 4, 0],
      ];
      let prevMidi = root;
      for (const [p, dl, oct] of pat) {
        const t = T(bar, p / 4);
        if (last && t >= tStopSrc - 1e-6) continue;
        const midi = root + oct;
        const dur = cap(t, dl * S16 * 0.96);
        const glideFrom = prevMidi !== midi ? prevMidi : undefined;
        B808(t, dur, midi, { drive: 3.4, decay: 0.9, bend: 4, glideFrom, glideTau: 0.03, clean: 0.45 }, db(-4));
        reese(e, t, dur, midi + 12, { detune: 18, cutoff: 480, lfoRate: score.bpm / 60 / 2, lfoDepth: 1.6, drive: 3.5, hp: 140, glideFrom: glideFrom !== undefined ? glideFrom + 12 : undefined }, { bus: B.bass, gain: db(-12) });
        prevMidi = midi;
      }
      // supersaw stabs (even bars full rhythm; odd bars answer the vocal chops)
      const up = voiceLead(ch.pcs, upPrev, 67);
      upPrev = up;
      const stabs = i % 2 === 0 ? [0, 3, 6, 10, 12, 14] : [12, 14];
      for (const p of stabs) {
        const t = T(bar, p / 4);
        if (last && t >= tStopSrc - 1e-6) continue;
        sawChord(e, t, S16 * 0.8, [pcAtOrAbove(ch.root, 48), ...up], { voices: 5, detune: 20, width: 0.9, attack: 0.003, release: 0.06, cutoff: 1800, envAmt: 5000, envTau: 0.05, q: 0.9, hp: 180 }, { bus: B.synth, gain: db(-11), verb: 0.1, delay: 0.08 });
      }
      sawChord(e, T(bar), cap(T(bar), SPB * 4 - 0.01), up, { voices: 5, detune: 20, width: 0.9, attack: 0.02, release: last ? 0.08 : 0.25, cutoff: 2800, hp: 200 }, { bus: B.pads, gain: db(-17), verb: 0.15 });
      if (i === 4) CR(T(bar), 0.8);
    }
    for (let k = 0; k < 4; k++) SN(T(b0 + 1, 3 + k / 4), 0.6 + 0.12 * k);
    e.ev.fill.push({ t0: T(b0 + 1, 3), t1: T(b0 + 2), kind: 'snare' });
    void v;
  }

  function bridge(s: Section) {
    const n = s.bars;
    const b0 = s.bar;
    const stopBar = b0 + 6; // "(Stop.)"
    IMPACT(T(b0), 0.8, { fStart: 60, fEnd: 30, decay: 1.4, noise: 0.35 });
    // dark pad + sub, one chord per 2 bars
    for (let i = 0; i < n; i += 2) {
      const bar = b0 + i;
      const ch = chordOf(bar);
      const t0 = bar === stopBar ? T(bar + 1) : T(bar);
      const vo = voiceLead(ch.pcs, padPrev, 58);
      padPrev = vo;
      sawChord(e, t0, T(bar + 2) - t0, [pcAtOrAbove(ch.root, 41), ...vo], { voices: 4, detune: 14, width: 0.9, attack: 0.6, release: 0.8, cutoff: 480, cutoffEnd: 850, q: 1.0, sine: 0.3 }, { bus: B.pads, gain: db(-13), verb: 0.1, big: 0.18 });
      const sm = pcAtOrAbove(ch.root, 29);
      sub(e, t0, T(bar + 2) - t0 - 0.05, sm, { vel: 1, attack: 0.05, release: 0.3 }, { bus: B.bass, gain: db(-14) });
      e.ev.bass.push({ t: t0, midi: sm, dur: T(bar + 2) - t0 });
    }
    for (let i = 0; i < n; i++) {
      const bar = b0 + i;
      if (bar === stopBar) continue;
      const ch = chordOf(bar);
      const late = i >= 7;
      const build = i >= n - 2;
      if (!build) {
        // half-time: kick on 1, snare on 3, huge reverb
        K(T(bar, 0), 1, 'soft', -5);
        SN(T(bar, 2), 0.6, { tail: 0.18 }, { verb: 0.1, big: 0.3 });
        CL(T(bar, 2), 0.45, { big: 0.25 });
        if (late) {
          for (let k = 0; k < 8; k++) HH(T(bar, k / 2), k % 2 ? 0.28 : 0.18);
          if (i % 2 === 1) K(T(bar, 2.5), 0.5, 'soft', -5);
        }
      }
      const tones = tonesInRange(ch.pcs, 72, 86);
      const pos = late ? [0, 1, 2, 3] : i % 2 === 0 ? [0, 1.5, 3] : [0.5, 2];
      pos.forEach((p, k) => BELL(T(bar, p), tones[(k * 2 + i) % tones.length], late ? 0.6 : 0.9));
      typing(T(bar), T(bar + 1), 0.05, 0.4);
    }
    // build into the final chorus
    const bb = b0 + n - 2;
    RISER(T(bb), T(bb + 2), { f0: 200, f1: 10000, power: 2.2, pitched: [48, 72] }, db(-13));
    K(T(bb, 0), 1);
    K(T(bb, 2), 1);
    for (let b = 0; b < 4; b++) K(T(bb + 1, b), 1);
    for (let k = 0; k < 8; k++) SN(T(bb, k / 2), 0.35 + (0.2 * k) / 8, { tail: 0.1 });
    for (let k = 0; k < 8; k++) SN(T(bb + 1, k / 4), 0.55 + (0.2 * k) / 8, { tail: 0.08 });
    for (let k = 0; k < 16; k++) SN(T(bb + 1, 2 + k / 8), 0.75 + (0.25 * k) / 16, { tail: 0.06 });
    e.ev.fill.push({ t0: T(bb), t1: T(bb + 2), kind: 'build' });
    REV(T(b0 + n), SPB * 2);
  }

  function outro(s: Section) {
    const n = s.bars;
    const b0 = s.bar;
    IMPACT(T(b0), 0.6, { fStart: 55, fEnd: 30, decay: 1.6, noise: 0.25 });
    for (let i = 0; i < n; i += 2) {
      const bar = b0 + i;
      const ch = chordOf(bar);
      const vo = voiceLead(ch.pcs, padPrev, 57);
      padPrev = vo;
      sawChord(
        e,
        T(bar),
        SPB * 8,
        [pcAtOrAbove(ch.root, 41), ...vo],
        { voices: 3, detune: 14, width: 0.9, attack: i === 0 ? 0.15 : 0.5, release: 1.0, cutoff: expLerp(1400, 350, i / n), cutoffEnd: expLerp(1400, 350, (i + 2) / n), q: 1.0, sine: 0.3, lfoRate: 0.23, lfoDepth: 0.2 },
        { bus: B.pads, gain: db(-14), verb: 0.2, big: 0.25 },
      );
    }
    for (let i = 0; i < n - 1; i++) typing(T(b0 + i), T(b0 + i + 1), 0.4 * Math.pow(1 - i / n, 1.6), 0.55, -9);
    DING(T(b0 + 3, 3.5), 0.8);
    CRET(T(b0 + 3, 3.75));
    DING(T(b0 + 6, 2), 0.5);
    TW(T(b0 + 7, 0), 0.35);
  }

  const seen: Partial<Record<SectionKind, number>> = {};
  for (const s of score.sections) {
    const v = (seen[s.kind] = (seen[s.kind] ?? -1) + 1);
    switch (s.kind) {
      case 'intro':
        intro(s);
        break;
      case 'verse':
        verse(s, v);
        break;
      case 'pre':
        pre(s, v);
        break;
      case 'chorus':
        chorus(s, v);
        break;
      case 'drop':
        drop(s, v);
        break;
      case 'bridge':
        bridge(s);
        break;
      case 'outro':
        outro(s);
        break;
      default:
        break;
    }
  }

  // ---- vocals: guide melody, backing, chops, breath, robot ------------------------
  const guide = buildGuide(score, e.map, {
    lo: 65,
    hi: 77,
    anchors: { intro: 68, verse: 68, pre: 70, chorus: 72, drop: 72, bridge: 68, outro: 68 },
  });
  const byLine = new Map<number, GuideNote[]>();
  for (const g of guide) {
    const arr = byLine.get(g.line);
    if (arr) arr.push(g);
    else byLine.set(g.line, [g]);
  }
  const chopCount = new Map<string, number>();
  for (const [li, notes] of byLine) {
    const voice = notes[0].voice;
    const sec = notes[0].section;
    const ph: PhraseNote[] = notes.map((g) => ({ t: g.t, dur: g.dur, midi: g.midi, word: g.word }));
    switch (voice) {
      case 'lead': {
        const big = sec.kind === 'chorus';
        const soft = sec.kind === 'outro' || sec.kind === 'bridge';
        const gainDb = big ? 3 : sec.kind === 'outro' ? -5 : sec.kind === 'bridge' ? -3.5 : sec.kind === 'pre' ? 0 : -1;
        leadPhrase(e, ph, { cutoff: big ? 2600 : 2100, vibrato: 16, formant: 0.5 }, { bus: B.vox, gain: db(gainDb), verb: soft ? 0.14 : 0.1, big: soft ? 0.12 : 0.03, delay: big ? 0.07 : 0.1 });
        if (sec.id === 'ch3') leadPhrase(e, ph.map((p) => ({ ...p, midi: p.midi + 12 })), { cutoff: 3200, vibrato: 10, formant: 0.3, cents: 4 }, { bus: B.vox, gain: db(-10), verb: 0.2 });
        for (const g of notes) {
          e.ev.lead.push({ t: g.t, midi: g.midi, dur: g.dur, word: g.word, voice: 'lead', line: li });
          // spelled-out letters get typewriter keystrokes ("C-A-T-T-C-A")
          const letters = g.word.replace(/[^A-Za-z-]/g, '').split('-').filter(Boolean);
          if (letters.length >= 3 && letters.every((x) => x.length === 1)) letters.forEach((_, k) => TW(g.t + (k * g.dur) / letters.length, 0.8));
        }
        break;
      }
      case 'backing':
      case 'choir': {
        for (const [pan, c] of [
          [-0.6, -9],
          [0.6, 9],
        ])
          leadPhrase(e, ph, { cutoff: 1700, vibrato: 12, formant: 0.6, pulse: 0.1, breath: 0.12, cents: c, attack: 0.04, release: 0.2 }, { bus: B.vox, gain: db(-7), pan, verb: 0.3, delay: 0.1 });
        for (const g of notes) e.ev.lead.push({ t: g.t, midi: g.midi, dur: g.dur, word: g.word, voice, line: li });
        break;
      }
      case 'chop': {
        const idx = chopCount.get(sec.id) ?? 0;
        chopCount.set(sec.id, idx + 1);
        const retrig = idx % 2 === 1;
        notes.forEach((g, k) => {
          const fall = k === notes.length - 1 ? -2 : 0;
          if (retrig && k === 0) {
            const sl = Math.min(S16, g.dur / 3);
            CHOP(g.t, sl * 0.8, g.midi, g.word);
            CHOP(g.t + sl, sl * 0.8, g.midi, g.word, true);
            CHOP(g.t + 2 * sl, g.dur - 2 * sl, g.midi, g.word, true);
          } else CHOP(g.t, g.dur * 0.92, g.midi, g.word, false, fall);
        });
        break;
      }
      case 'spoken':
      case 'whisper': {
        for (const g of notes) {
          breath(e, g.t, g.dur, { word: g.word, whisper: voice === 'whisper' }, { bus: B.vox, gain: db(voice === 'whisper' ? -15 : -12), verb: 0.18, big: 0.12 });
          e.ev.breath.push({ t: g.t, dur: g.dur, word: g.word, voice });
        }
        break;
      }
      case 'robot': {
        for (const g of notes) ROBOT(g.t);
        break;
      }
    }
  }

  // ---- bus processing -----------------------------------------------------------
  const depth = (table: Partial<Record<SectionKind, number>>) => (t: number) => table[sectionAtTime(t).kind] ?? 0;
  B.bass.inserts.push(ins.duck(() => duckTimes, depth({ verse: 0.45, pre: 0.6, chorus: 0.7, drop: 0.55, bridge: 0.3 }), { attackMs: 2, holdMs: 10, releaseMs: 140 }), ins.lowpass(9000));
  B.pads.inserts.push(ins.highpass(140), ins.duck(() => duckTimes, depth({ verse: 0.3, pre: 0.45, chorus: 0.6, drop: 0.7, bridge: 0.25 }), { attackMs: 4, holdMs: 20, releaseMs: 200 }));
  B.synth.inserts.push(ins.highpass(200), ins.duck(() => duckTimes, depth({ verse: 0.2, pre: 0.3, chorus: 0.35, drop: 0.45 }), { releaseMs: 160 }));
  B.drums.inserts.push(ins.highpass(90));
  B.perc.inserts.push(ins.highpass(160));
  B.vox.inserts.push(ins.highpass(150), ins.compressor({ thresholdDb: -16, ratio: 2.5, attackMs: 5, releaseMs: 90, kneeDb: 6 }), ins.peakEq(3000, 0.9, 2));
}
