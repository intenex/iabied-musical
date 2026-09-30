import type { Score } from '../score/types.ts';
import { TimeMap } from '../score/timemap.ts';

// Audio features for visuals: discrete musical events (kicks, snares, chord
// changes, impacts...) and continuous envelopes. Sourced from the synth's
// events.json for scratch tracks, or from analysis (timing.json) for real
// recordings. Falls back to a grid derived from the score so scenes always
// have something to react to.

export interface EventsFile {
  bpm?: number;
  duration?: number;
  kick?: number[];
  snare?: number[];
  hat?: number[];
  openHat?: number[];
  impact?: number[];
  chop?: number[];
  bass?: { t: number; midi: number }[];
  lead?: { t: number; midi: number; word?: string }[];
  chord?: { t: number; symbol: string }[];
  riser?: { t0: number; t1: number }[];
  stutter?: { t0: number; t1: number }[];
  fill?: { t0: number; t1: number }[];
  env?: { fps: number; rms: number[]; low: number[]; mid: number[]; high: number[]; vocal?: number[] };
  onsets?: { kick?: number[]; snare?: number[] };
}

function lastIndexLE(arr: number[], t: number): number {
  let lo = 0;
  let hi = arr.length - 1;
  if (hi < 0 || arr[0] > t) return -1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (arr[mid] <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export class AudioFeatures {
  kick: number[] = [];
  snare: number[] = [];
  hat: number[] = [];
  impact: number[] = [];
  chop: number[] = [];
  lead: { t: number; midi: number; word?: string }[] = [];
  leadT: number[] = [];
  chords: { t: number; symbol: string }[] = [];
  risers: { t0: number; t1: number }[] = [];
  stutters: { t0: number; t1: number }[] = [];
  env?: EventsFile['env'];
  duration = 0;

  static fromEvents(e: EventsFile, score?: Score): AudioFeatures {
    const a = new AudioFeatures();
    a.kick = (e.kick ?? e.onsets?.kick ?? []).slice().sort((x, y) => x - y);
    a.snare = (e.snare ?? e.onsets?.snare ?? []).slice().sort((x, y) => x - y);
    a.hat = (e.hat ?? []).concat(e.openHat ?? []).sort((x, y) => x - y);
    a.impact = (e.impact ?? []).slice().sort((x, y) => x - y);
    a.chop = (e.chop ?? []).slice().sort((x, y) => x - y);
    a.lead = (e.lead ?? []).slice().sort((x, y) => x.t - y.t);
    a.leadT = a.lead.map((l) => l.t);
    a.chords = (e.chord ?? []).slice().sort((x, y) => x.t - y.t);
    a.risers = e.riser ?? [];
    a.stutters = e.stutter ?? [];
    a.env = e.env;
    a.duration = e.duration ?? 0;
    if (!a.kick.length && score) return AudioFeatures.fromScore(score);
    return a;
  }

  /** grid fallback: kicks on every beat in energetic sections, snares on 2 & 4 */
  static fromScore(score: Score, map = new TimeMap(score)): AudioFeatures {
    const a = new AudioFeatures();
    for (const s of score.sections) {
      for (let b = 0; b < s.bars * score.beatsPerBar; b++) {
        const beat = s.bar * score.beatsPerBar + b;
        const t = map.beatToTime(beat);
        const inBar = b % score.beatsPerBar;
        if (s.halfTime) {
          if (inBar === 0) a.kick.push(t);
          if (inBar === 2) a.snare.push(t);
        } else if (s.energy > 0.55) {
          a.kick.push(t);
          if (inBar % 2 === 1) a.snare.push(t);
        } else if (s.energy > 0.3) {
          if (inBar === 0 || inBar === 2) a.kick.push(t);
          if (inBar % 2 === 1) a.snare.push(t);
        }
        a.hat.push(t + map.spb / 2);
      }
      if (s.kind === 'chorus' || s.kind === 'drop') a.impact.push(map.barToTime(s.bar));
    }
    a.duration = map.barToTime(score.bars);
    return a;
  }

  /** seconds since the most recent event at or before t (Infinity if none) */
  since(list: number[], t: number): number {
    const i = lastIndexLE(list, t);
    return i < 0 ? Infinity : t - list[i];
  }

  /** exponential pulse from the most recent event */
  pulse(list: number[], t: number, tau = 0.12): number {
    const s = this.since(list, t);
    return s === Infinity ? 0 : Math.exp(-s / tau);
  }

  count(list: number[], t: number): number {
    return lastIndexLE(list, t) + 1;
  }

  kickP(t: number, tau = 0.11) {
    return this.pulse(this.kick, t, tau);
  }
  snareP(t: number, tau = 0.14) {
    return this.pulse(this.snare, t, tau);
  }
  impactP(t: number, tau = 0.6) {
    return this.pulse(this.impact, t, tau);
  }
  chopP(t: number, tau = 0.2) {
    return this.pulse(this.chop, t, tau);
  }

  chordAt(t: number): string | undefined {
    const i = lastIndexLE(
      this.chords.map((c) => c.t),
      t,
    );
    return i < 0 ? undefined : this.chords[i].symbol;
  }

  riser(t: number): number {
    for (const r of this.risers) if (t >= r.t0 && t <= r.t1) return (t - r.t0) / (r.t1 - r.t0);
    return 0;
  }

  stutter(t: number): boolean {
    for (const s of this.stutters) if (t >= s.t0 && t < s.t1) return true;
    return false;
  }

  private sampleEnv(arr: number[] | undefined, t: number) {
    if (!arr || !this.env) return 0;
    const f = t * this.env.fps;
    const i = Math.floor(f);
    if (i < 0) return arr[0] ?? 0;
    if (i >= arr.length - 1) return arr[arr.length - 1] ?? 0;
    return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
  }
  rms(t: number) {
    return this.sampleEnv(this.env?.rms, t);
  }
  low(t: number) {
    return this.sampleEnv(this.env?.low, t);
  }
  mid(t: number) {
    return this.sampleEnv(this.env?.mid, t);
  }
  high(t: number) {
    return this.sampleEnv(this.env?.high, t);
  }
}
