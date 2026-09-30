/**
 * Band-limited-ish oscillators (PolyBLEP). `dt` is frequency / sampleRate
 * (cycles per sample) and must stay below 0.5.
 */
import { sin01 } from './math.ts';

export function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

export class Saw {
  p: number;
  constructor(phase = 0) {
    this.p = phase;
  }
  next(dt: number): number {
    const p = this.p;
    const y = 2 * p - 1 - polyBlep(p, dt);
    let np = p + dt;
    if (np >= 1) np -= 1;
    this.p = np;
    return y;
  }
}

export class Pulse {
  p: number;
  constructor(phase = 0) {
    this.p = phase;
  }
  next(dt: number, pw = 0.5): number {
    const p = this.p;
    let y = p < pw ? 1 : -1;
    y += polyBlep(p, dt);
    let q = p - pw;
    if (q < 0) q += 1;
    y -= polyBlep(q, dt);
    let np = p + dt;
    if (np >= 1) np -= 1;
    this.p = np;
    return y;
  }
}

export class Sine {
  p: number;
  constructor(phase = 0) {
    this.p = phase;
  }
  next(dt: number): number {
    const y = sin01(this.p);
    let np = this.p + dt;
    if (np >= 1) np -= 1;
    this.p = np;
    return y;
  }
}

/** naive triangle (its harmonics fall at 12 dB/oct, aliasing is negligible here) */
export class Tri {
  p: number;
  constructor(phase = 0) {
    this.p = phase;
  }
  next(dt: number): number {
    const p = this.p;
    const y = p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    let np = p + dt;
    if (np >= 1) np -= 1;
    this.p = np;
    return y;
  }
}
