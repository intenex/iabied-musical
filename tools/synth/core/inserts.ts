/** Bus insert factories (run once over the whole bus after all notes are rendered). */
import { compress, duckEnvelope, type CompressorOpts, type DuckOpts } from './dynamics.ts';
import type { Bus, BusInsert, Engine } from './engine.ts';
import { Biquad } from './filters.ts';
import { fastTanh } from './math.ts';

function channels(bus: Bus): Float32Array[] {
  return bus.stereo ? [bus.L, bus.R] : [bus.L];
}

export function highpass(hz: number, q = 0.7071, stages = 1): BusInsert {
  return (bus, e) => {
    for (const ch of channels(bus)) for (let s = 0; s < stages; s++) Biquad.hp(e.sr, hz, q).run(ch);
  };
}

export function lowpass(hz: number, q = 0.7071, stages = 1): BusInsert {
  return (bus, e) => {
    for (const ch of channels(bus)) for (let s = 0; s < stages; s++) Biquad.lp(e.sr, hz, q).run(ch);
  };
}

export function peakEq(hz: number, q: number, gainDb: number): BusInsert {
  return (bus, e) => {
    for (const ch of channels(bus)) Biquad.peak(e.sr, hz, q, gainDb).run(ch);
  };
}

export function shelf(kind: 'low' | 'high', hz: number, gainDb: number): BusInsert {
  return (bus, e) => {
    for (const ch of channels(bus))
      (kind === 'low' ? Biquad.lowShelf(e.sr, hz, gainDb) : Biquad.highShelf(e.sr, hz, gainDb)).run(ch);
  };
}

/** trigger-driven sidechain ducking (e.g. from kick times) */
export function duck(times: () => readonly number[], depthAt: (t: number) => number, o: DuckOpts = {}): BusInsert {
  return (bus, e) => {
    const env = e.tempFull();
    duckEnvelope(env, e.sr, times(), depthAt, o);
    for (const ch of channels(bus)) for (let i = 0; i < ch.length; i++) ch[i] *= env[i];
  };
}

export function compressor(o: CompressorOpts): BusInsert {
  return (bus, e) => {
    compress(bus.L, bus.R, e.sr, o);
  };
}

export function saturate(amount: number, mix = 1): BusInsert {
  return (bus) => {
    const n = 1 / fastTanh(amount);
    for (const ch of channels(bus))
      for (let i = 0; i < ch.length; i++) {
        const x = ch[i];
        ch[i] = x * (1 - mix) + fastTanh(x * amount) * n * mix;
      }
  };
}

/** mid/side width: 1 = unchanged, 0 = mono, >1 wider */
export function width(amount: number): BusInsert {
  return (bus) => {
    if (!bus.stereo) return;
    const L = bus.L;
    const R = bus.R;
    for (let i = 0; i < L.length; i++) {
      const m = 0.5 * (L[i] + R[i]);
      const s = 0.5 * (L[i] - R[i]) * amount;
      L[i] = m + s;
      R[i] = m - s;
    }
  };
}

export function runInserts(e: Engine): void {
  for (const b of e.buses.values()) for (const ins of b.inserts) ins(b, e);
}
