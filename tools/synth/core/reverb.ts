/**
 * Freeverb (Jezar's Schroeder/Moorer design): 8 damped feedback combs in
 * parallel + 4 series allpasses per channel, right channel offset by `spread`.
 * Mono in, stereo wet out (added into outL/outR).
 */
import { Biquad } from './filters.ts';

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES = [556, 441, 341, 225];

class Comb {
  readonly buf: Float32Array;
  private idx = 0;
  private store = 0;
  constructor(
    size: number,
    private fb: number,
    private d1: number,
  ) {
    this.buf = new Float32Array(size);
  }
  process(x: number): number {
    const out = this.buf[this.idx];
    this.store = out * (1 - this.d1) + this.store * this.d1;
    this.buf[this.idx] = x + this.store * this.fb;
    if (++this.idx >= this.buf.length) this.idx = 0;
    return out;
  }
}

class Allpass {
  readonly buf: Float32Array;
  private idx = 0;
  constructor(size: number) {
    this.buf = new Float32Array(size);
  }
  process(x: number): number {
    const b = this.buf[this.idx];
    this.buf[this.idx] = x + b * 0.5;
    if (++this.idx >= this.buf.length) this.idx = 0;
    return b - x;
  }
}

export interface ReverbOpts {
  /** 0..1 (feedback 0.7..0.98) */
  room: number;
  /** 0..1 high-frequency damping */
  damp: number;
  /** stereo width 0..1 */
  width?: number;
  preDelayMs?: number;
  /** input high-pass / low-pass (Hz) */
  hp?: number;
  lp?: number;
  /** wet output gain */
  wet: number;
}

export function freeverb(input: Float32Array, outL: Float32Array, outR: Float32Array, sr: number, o: ReverbOpts): void {
  const scale = sr / 44100;
  const fb = o.room * 0.28 + 0.7;
  const d1 = o.damp * 0.4;
  const spread = 23;
  const cl = COMBS.map((c) => new Comb(Math.round(c * scale), fb, d1));
  const cr = COMBS.map((c) => new Comb(Math.round((c + spread) * scale), fb, d1));
  const al = ALLPASSES.map((a) => new Allpass(Math.round(a * scale)));
  const ar = ALLPASSES.map((a) => new Allpass(Math.round((a + spread) * scale)));
  const [c0, c1, c2, c3, c4, c5, c6, c7] = cl;
  const [r0, r1, r2, r3, r4, r5, r6, r7] = cr;
  const [a0, a1, a2, a3] = al;
  const [b0, b1, b2, b3] = ar;
  const width = o.width ?? 1;
  const wet1 = o.wet * (width / 2 + 0.5);
  const wet2 = o.wet * ((1 - width) / 2);
  const hp = Biquad.hp(sr, o.hp ?? 200, 0.7);
  const lp = Biquad.lp(sr, o.lp ?? 9000, 0.7);
  const pdN = Math.max(1, Math.round(((o.preDelayMs ?? 0) / 1000) * sr));
  const pd = new Float32Array(pdN);
  let pdi = 0;
  const g = 0.015;
  const n = input.length;
  for (let i = 0; i < n; i++) {
    const x0 = lp.process(hp.process(input[i]));
    const x = pd[pdi] * g;
    pd[pdi] = x0;
    if (++pdi >= pdN) pdi = 0;
    let l =
      c0.process(x) + c1.process(x) + c2.process(x) + c3.process(x) + c4.process(x) + c5.process(x) + c6.process(x) + c7.process(x);
    let r =
      r0.process(x) + r1.process(x) + r2.process(x) + r3.process(x) + r4.process(x) + r5.process(x) + r6.process(x) + r7.process(x);
    l = a3.process(a2.process(a1.process(a0.process(l))));
    r = b3.process(b2.process(b1.process(b0.process(r))));
    outL[i] += l * wet1 + r * wet2;
    outR[i] += r * wet1 + l * wet2;
  }
}
