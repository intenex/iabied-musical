/**
 * Filters: RBJ biquads (TDF-II), a Cytomic/Simper TPT state-variable filter
 * (cheap to modulate), and one-pole smoothers.
 */

export class Biquad {
  b0 = 1;
  b1 = 0;
  b2 = 0;
  a1 = 0;
  a2 = 0;
  z1 = 0;
  z2 = 0;
  constructor(readonly sr: number) {}

  private setNorm(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): this {
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
    return this;
  }
  private w(f: number) {
    const w0 = (2 * Math.PI * Math.min(Math.max(f, 1), this.sr * 0.49)) / this.sr;
    return { c: Math.cos(w0), s: Math.sin(w0) };
  }
  setLP(f: number, q = 0.7071): this {
    const { c, s } = this.w(f);
    const al = s / (2 * q);
    return this.setNorm((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al);
  }
  setHP(f: number, q = 0.7071): this {
    const { c, s } = this.w(f);
    const al = s / (2 * q);
    return this.setNorm((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
  }
  /** band-pass with 0 dB peak gain */
  setBP(f: number, q = 1): this {
    const { c, s } = this.w(f);
    const al = s / (2 * q);
    return this.setNorm(al, 0, -al, 1 + al, -2 * c, 1 - al);
  }
  setNotch(f: number, q = 1): this {
    const { c, s } = this.w(f);
    const al = s / (2 * q);
    return this.setNorm(1, -2 * c, 1, 1 + al, -2 * c, 1 - al);
  }
  setPeak(f: number, q: number, gainDb: number): this {
    const { c, s } = this.w(f);
    const A = Math.pow(10, gainDb / 40);
    const al = s / (2 * q);
    return this.setNorm(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
  }
  setLowShelf(f: number, gainDb: number, slope = 1): this {
    const { c, s } = this.w(f);
    const A = Math.pow(10, gainDb / 40);
    const al = (s / 2) * Math.sqrt((A + 1 / A) * (1 / slope - 1) + 2);
    const sq = 2 * Math.sqrt(A) * al;
    return this.setNorm(
      A * (A + 1 - (A - 1) * c + sq),
      2 * A * (A - 1 - (A + 1) * c),
      A * (A + 1 - (A - 1) * c - sq),
      A + 1 + (A - 1) * c + sq,
      -2 * (A - 1 + (A + 1) * c),
      A + 1 + (A - 1) * c - sq,
    );
  }
  setHighShelf(f: number, gainDb: number, slope = 1): this {
    const { c, s } = this.w(f);
    const A = Math.pow(10, gainDb / 40);
    const al = (s / 2) * Math.sqrt((A + 1 / A) * (1 / slope - 1) + 2);
    const sq = 2 * Math.sqrt(A) * al;
    return this.setNorm(
      A * (A + 1 + (A - 1) * c + sq),
      -2 * A * (A - 1 + (A + 1) * c),
      A * (A + 1 + (A - 1) * c - sq),
      A + 1 - (A - 1) * c + sq,
      2 * (A - 1 - (A + 1) * c),
      A + 1 - (A - 1) * c - sq,
    );
  }
  /** set raw (already normalized) coefficients */
  setRaw(b0: number, b1: number, b2: number, a1: number, a2: number): this {
    this.b0 = b0;
    this.b1 = b1;
    this.b2 = b2;
    this.a1 = a1;
    this.a2 = a2;
    return this;
  }
  reset(): this {
    this.z1 = this.z2 = 0;
    return this;
  }
  process(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
  /** filter buf[start..end) in place */
  run(buf: Float32Array, start = 0, end = buf.length): void {
    const { b0, b1, b2, a1, a2 } = this;
    let z1 = this.z1;
    let z2 = this.z2;
    for (let i = start; i < end; i++) {
      const x = buf[i];
      const y = b0 * x + z1;
      z1 = b1 * x - a1 * y + z2;
      z2 = b2 * x - a2 * y;
      buf[i] = y;
    }
    this.z1 = z1;
    this.z2 = z2;
  }

  static lp(sr: number, f: number, q = 0.7071) {
    return new Biquad(sr).setLP(f, q);
  }
  static hp(sr: number, f: number, q = 0.7071) {
    return new Biquad(sr).setHP(f, q);
  }
  static bp(sr: number, f: number, q = 1) {
    return new Biquad(sr).setBP(f, q);
  }
  static peak(sr: number, f: number, q: number, gainDb: number) {
    return new Biquad(sr).setPeak(f, q, gainDb);
  }
  static lowShelf(sr: number, f: number, gainDb: number) {
    return new Biquad(sr).setLowShelf(f, gainDb);
  }
  static highShelf(sr: number, f: number, gainDb: number) {
    return new Biquad(sr).setHighShelf(f, gainDb);
  }
}

/**
 * Zero-delay-feedback state-variable filter (Andrew Simper, Cytomic).
 * `set()` costs a tan(); call it at control rate (every 16-32 samples) when
 * modulating. `lp()` also leaves the band-pass state in `bp`.
 */
export class SVF {
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  k = 1;
  bp = 0;
  constructor(
    readonly sr: number,
    fc = 1000,
    q = 0.7071,
  ) {
    this.set(fc, q);
  }
  set(fc: number, q: number): void {
    const f = fc < 10 ? 10 : fc > this.sr * 0.46 ? this.sr * 0.46 : fc;
    const g = Math.tan((Math.PI * f) / this.sr);
    const k = 1 / q;
    this.k = k;
    const a1 = 1 / (1 + g * (g + k));
    this.a1 = a1;
    this.a2 = g * a1;
    this.a3 = g * this.a2;
  }
  lp(x: number): number {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.bp = v1;
    return v2;
  }
  /** band-pass normalized to unity gain at the centre frequency */
  bpn(x: number): number {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    return this.k * v1;
  }
  hp(x: number): number {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    return x - this.k * v1 - v2;
  }
}

/** one-pole low-pass; hp() returns the complementary high-pass */
export class OnePole {
  private a = 0;
  z = 0;
  constructor(
    readonly sr: number,
    fc: number,
  ) {
    this.set(fc);
  }
  set(fc: number): void {
    this.a = Math.exp((-2 * Math.PI * fc) / this.sr);
  }
  lp(x: number): number {
    this.z = x + (this.z - x) * this.a;
    return this.z;
  }
  hp(x: number): number {
    this.z = x + (this.z - x) * this.a;
    return x - this.z;
  }
}
