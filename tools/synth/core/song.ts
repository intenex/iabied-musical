/** Song definition contract: one arrangement file per song under tools/synth/songs/. */
import type { Score } from '../../../src/score/types.ts';
import type { PingPongOpts } from './delay.ts';
import type { CompressorOpts } from './dynamics.ts';
import type { Engine } from './engine.ts';
import type { ReverbOpts } from './reverb.ts';

export interface MasterOpts {
  /** integrated loudness target (LUFS) */
  targetLufs?: number;
  /** limiter ceiling (dBTP, 4x oversampled true peak) */
  ceilingDb?: number;
  /** how far above the limiter ceiling the transient clipper saturates (dB) */
  clipOverDb?: number;
  glue?: CompressorOpts;
  /** final fade-out [start, end] in seconds */
  fadeOut?: [number, number];
}

export interface ReturnsOpts {
  verb: ReverbOpts;
  big: ReverbOpts;
  delay: PingPongOpts;
}

export interface SongDef {
  id: string;
  score: Score;
  /** total render length in seconds (defaults to the score length) */
  duration?: number;
  /** schedule every note / event / edit / bus insert into the engine */
  arrange(e: Engine): void;
  returns: ReturnsOpts;
  master?: MasterOpts;
}
