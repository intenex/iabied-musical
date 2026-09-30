/**
 * Envelopes. Offline rendering knows each note's gate length up front, so the
 * ADSR takes it in the constructor and runs as a per-sample state machine
 * (linear attack, exponential decay/release by one-pole coefficients).
 */
import { coef } from './math.ts';

export class ADSR {
  private level = 0;
  private stage = 0; // 0 attack, 1 decay/sustain, 2 release
  private n = 0;
  private readonly aInc: number;
  private readonly dC: number;
  private readonly rC: number;
  readonly gate: number;
  /** total samples until the release has decayed ~60 dB */
  readonly length: number;

  /**
   * @param attack seconds (linear)
   * @param decay  time constant (s) towards sustain
   * @param sustain level 0..1
   * @param release time constant (s)
   * @param gateSec note length in seconds (release starts here)
   */
  constructor(
    sr: number,
    attack: number,
    decay: number,
    readonly sustain: number,
    release: number,
    gateSec: number,
  ) {
    this.aInc = attack <= 0 ? 1 : 1 / (attack * sr);
    this.dC = coef(decay, sr);
    this.rC = coef(release, sr);
    this.gate = Math.max(1, Math.round(gateSec * sr));
    this.length = this.gate + Math.ceil(release * sr * 6.9);
    if (attack <= 0) {
      this.level = 1;
      this.stage = 1;
    }
  }

  next(): number {
    if (this.n === this.gate) this.stage = 2;
    this.n++;
    switch (this.stage) {
      case 0:
        this.level += this.aInc;
        if (this.level >= 1) {
          this.level = 1;
          this.stage = 1;
        }
        break;
      case 1:
        this.level = this.sustain + (this.level - this.sustain) * this.dC;
        break;
      default:
        this.level *= this.rC;
    }
    return this.level;
  }
}

/** simple exponential decay with a short linear attack (percussion) */
export class Decay {
  private level = 0;
  private n = 0;
  private readonly aN: number;
  private readonly c: number;
  constructor(sr: number, attack: number, tau: number) {
    this.aN = Math.max(1, Math.round(attack * sr));
    this.c = coef(tau, sr);
  }
  next(): number {
    if (this.n < this.aN) {
      this.n++;
      this.level = this.n / this.aN;
      return this.level;
    }
    this.level *= this.c;
    return this.level;
  }
}
