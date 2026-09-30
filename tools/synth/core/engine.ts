/**
 * Offline render engine: fixed-length float buses, three send buses (reverb,
 * big reverb, ping-pong delay), scratch buffers for per-note rendering, seeded
 * randomness and an event log the arrangement fills in as it schedules notes.
 *
 * Instruments render one note at a time into scratch memory and mix it into a
 * bus with addMono/addStereo, so there is no voice management and no
 * per-sample allocation.
 */
import { TimeMap } from '../../../src/score/timemap.ts';
import type { Score } from '../../../src/score/types.ts';
import type { Edit } from './edits.ts';
import { Noise, Rng } from './prng.ts';

export interface Dest {
  bus: Bus;
  /** linear gain */
  gain?: number;
  /** -1 (left) .. 1 (right), balance law (centre = unity on both sides) */
  pan?: number;
  /** send levels (linear) */
  verb?: number;
  big?: number;
  delay?: number;
}

export type BusInsert = (bus: Bus, e: Engine) => void;

export class Bus {
  readonly L: Float32Array;
  readonly R: Float32Array;
  inserts: BusInsert[] = [];
  gain = 1;
  constructor(
    readonly name: string,
    readonly stereo: boolean,
    length: number,
  ) {
    this.L = new Float32Array(length);
    this.R = stereo ? new Float32Array(length) : this.L;
  }
}

export interface NoteEv {
  t: number;
  midi: number;
  dur: number;
}

export interface EventLog {
  kick: number[];
  snare: number[];
  clap: number[];
  hat: number[];
  openHat: number[];
  crash: number[];
  tom: number[];
  typewriter: number[];
  ding: number[];
  chirp: number[];
  impact: number[];
  robot: number[];
  bass: NoteEv[];
  chord: { t: number; symbol: string; notes: number[] }[];
  lead: (NoteEv & { word?: string; voice: string; line?: number })[];
  arp: NoteEv[];
  bell: NoteEv[];
  chop: (NoteEv & { word: string })[];
  breath: { t: number; dur: number; word: string; voice: string }[];
  riser: { t0: number; t1: number }[];
  reverse: { t0: number; t1: number }[];
  fill: { t0: number; t1: number; kind: string }[];
  stutter: { t0: number; t1: number; kind: 'repeat' | 'tapestop'; slice?: number }[];
}

export function emptyEvents(): EventLog {
  return {
    kick: [],
    snare: [],
    clap: [],
    hat: [],
    openHat: [],
    crash: [],
    tom: [],
    typewriter: [],
    ding: [],
    chirp: [],
    impact: [],
    robot: [],
    bass: [],
    chord: [],
    lead: [],
    arp: [],
    bell: [],
    chop: [],
    breath: [],
    riser: [],
    reverse: [],
    fill: [],
    stutter: [],
  };
}

export interface EngineOpts {
  sr?: number;
  /** seconds; defaults to the score's length */
  duration?: number;
  /** longest single note/scratch render in seconds */
  maxNoteSec?: number;
}

export class Engine {
  readonly sr: number;
  readonly duration: number;
  readonly length: number;
  readonly map: TimeMap;
  readonly buses = new Map<string, Bus>();
  readonly sendVerb: Float32Array;
  readonly sendBig: Float32Array;
  readonly sendDelay: Float32Array;
  readonly ev: EventLog = emptyEvents();
  readonly edits: Edit[] = [];
  readonly maxScratch: number;
  private readonly scratchBufs: Float32Array[] = [];
  private readonly rngs = new Map<string, Rng>();
  private readonly noises = new Map<string, Noise>();
  private full: Float32Array | null = null;

  constructor(
    readonly score: Score,
    o: EngineOpts = {},
  ) {
    this.sr = o.sr ?? 48000;
    this.map = new TimeMap(score);
    this.duration = o.duration ?? this.map.barToTime(score.bars);
    this.length = Math.round(this.duration * this.sr);
    this.sendVerb = new Float32Array(this.length);
    this.sendBig = new Float32Array(this.length);
    this.sendDelay = new Float32Array(this.length);
    this.maxScratch = Math.round((o.maxNoteSec ?? 24) * this.sr);
  }

  bus(name: string, stereo = true): Bus {
    let b = this.buses.get(name);
    if (!b) {
      b = new Bus(name, stereo, this.length);
      this.buses.set(name, b);
    }
    return b;
  }

  /** seconds -> sample index */
  s(t: number): number {
    return Math.round(t * this.sr);
  }

  /** time of (bar, beat) */
  at(bar: number, beat = 0): number {
    return this.map.beatToTime(bar * this.map.beatsPerBar + beat);
  }

  /** zeroed scratch buffer #i valid for [0, len); len is clamped to maxScratch */
  scratch(i: number, len: number): Float32Array {
    while (this.scratchBufs.length <= i) this.scratchBufs.push(new Float32Array(this.maxScratch));
    const b = this.scratchBufs[i];
    b.fill(0, 0, Math.min(len, this.maxScratch));
    return b;
  }

  /** clamp a note length (samples) to the scratch size */
  clampLen(len: number): number {
    return Math.max(1, Math.min(this.maxScratch, Math.round(len)));
  }

  /** a full-length temp buffer shared by inserts (contents undefined) */
  tempFull(): Float32Array {
    if (!this.full) this.full = new Float32Array(this.length);
    return this.full;
  }

  /** persistent seeded generator for a tag (sequence continues across calls) */
  rng(tag: string): Rng {
    let r = this.rngs.get(tag);
    if (!r) {
      r = new Rng(`${this.score.id}:${tag}`);
      this.rngs.set(tag, r);
    }
    return r;
  }

  noise(tag: string): Noise {
    let n = this.noises.get(tag);
    if (!n) {
      n = new Noise(`${this.score.id}:noise:${tag}`);
      this.noises.set(tag, n);
    }
    return n;
  }

  addMono(src: Float32Array, len: number, start: number, d: Dest): void {
    const g = d.gain ?? 1;
    const pan = d.pan ?? 0;
    const gl = g * (pan > 0 ? 1 - pan : 1);
    const gr = g * (pan < 0 ? 1 + pan : 1);
    const i0 = Math.max(0, -start);
    const i1 = Math.min(len, this.length - start);
    if (i1 <= i0) return;
    const L = d.bus.L;
    const R = d.bus.R;
    if (d.bus.stereo) {
      for (let i = i0; i < i1; i++) {
        const x = src[i];
        L[start + i] += x * gl;
        R[start + i] += x * gr;
      }
    } else {
      for (let i = i0; i < i1; i++) L[start + i] += src[i] * g;
    }
    this.send(this.sendVerb, src, null, i0, i1, start, g * (d.verb ?? 0));
    this.send(this.sendBig, src, null, i0, i1, start, g * (d.big ?? 0));
    this.send(this.sendDelay, src, null, i0, i1, start, g * (d.delay ?? 0));
  }

  addStereo(srcL: Float32Array, srcR: Float32Array, len: number, start: number, d: Dest): void {
    const g = d.gain ?? 1;
    const pan = d.pan ?? 0;
    const gl = g * (pan > 0 ? 1 - pan : 1);
    const gr = g * (pan < 0 ? 1 + pan : 1);
    const i0 = Math.max(0, -start);
    const i1 = Math.min(len, this.length - start);
    if (i1 <= i0) return;
    const L = d.bus.L;
    const R = d.bus.R;
    if (d.bus.stereo) {
      for (let i = i0; i < i1; i++) {
        L[start + i] += srcL[i] * gl;
        R[start + i] += srcR[i] * gr;
      }
    } else {
      const h = 0.5 * g;
      for (let i = i0; i < i1; i++) L[start + i] += (srcL[i] + srcR[i]) * h;
    }
    this.send(this.sendVerb, srcL, srcR, i0, i1, start, g * (d.verb ?? 0));
    this.send(this.sendBig, srcL, srcR, i0, i1, start, g * (d.big ?? 0));
    this.send(this.sendDelay, srcL, srcR, i0, i1, start, g * (d.delay ?? 0));
  }

  private send(dst: Float32Array, a: Float32Array, b: Float32Array | null, i0: number, i1: number, start: number, g: number) {
    if (g === 0) return;
    if (b) {
      const h = 0.5 * g;
      for (let i = i0; i < i1; i++) dst[start + i] += (a[i] + b[i]) * h;
    } else {
      for (let i = i0; i < i1; i++) dst[start + i] += a[i] * g;
    }
  }
}
