/** Waveshapers and lo-fi processors. */
import { fastTanh } from './math.ts';

/** tanh drive normalized so full-scale input maps to full-scale output */
export function drive(x: number, amount: number): number {
  return fastTanh(x * amount) / fastTanh(amount);
}

/** smooth soft clip: ~linear below 0.5, asymptotic to +-1 */
export function softClip(x: number): number {
  const a = Math.abs(x);
  const a2 = a * a;
  return x / Math.sqrt(Math.sqrt(1 + a2 * a2));
}

export function hardClip(x: number, c = 1): number {
  return x > c ? c : x < -c ? -c : x;
}

/** sine wavefolder (adds dense upper harmonics without hard edges) */
export function fold(x: number, amount: number): number {
  return Math.sin(x * amount * 1.5707963);
}

/** asymmetric "tube" saturation (adds even harmonics) */
export function asym(x: number, amount: number): number {
  const y = fastTanh(x * amount + 0.2) - fastTanh(0.2);
  return y / fastTanh(amount);
}

/** bit depth reduction + sample-and-hold downsampling, stateful */
export class Crusher {
  private held = 0;
  private cnt = 0;
  private readonly q: number;
  constructor(
    bits: number,
    readonly hold: number,
  ) {
    this.q = Math.pow(2, bits - 1);
  }
  process(x: number): number {
    if (this.cnt <= 0) {
      this.held = Math.round(x * this.q) / this.q;
      this.cnt = this.hold;
    }
    this.cnt--;
    return this.held;
  }
}

export function driveBuffer(buf: Float32Array, amount: number, start = 0, end = buf.length): void {
  const n = 1 / fastTanh(amount);
  for (let i = start; i < end; i++) buf[i] = fastTanh(buf[i] * amount) * n;
}

/**
 * Knee clipper: linear up to `knee`, then tanh-shaped towards `ceiling`.
 * Used before the limiter to shave only the tallest transients.
 */
export function kneeClip(x: number, knee: number, ceiling: number): number {
  const a = x < 0 ? -x : x;
  if (a <= knee) return x;
  const r = ceiling - knee;
  const y = knee + r * fastTanh((a - knee) / r);
  return x < 0 ? -y : y;
}
