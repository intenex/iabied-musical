/**
 * Glitch edits applied to the rendered buses (before reverb/delay): beat-repeat
 * and tape-stop. Each edit also knows how it moves musical events in time, so
 * events.json always describes what is actually audible.
 */

export type Edit =
  | {
      kind: 'repeat';
      t0: number;
      t1: number;
      /** slice length in seconds */
      slice: number;
      /** start of the source slice (defaults to t0) */
      src?: number;
    }
  | {
      kind: 'tapestop';
      t0: number;
      t1: number;
    };

const XF_SEC = 0.0015;

/** apply an edit to one channel in place; tmp must hold >= region length samples */
export function applyEdit(buf: Float32Array, sr: number, ed: Edit, tmp: Float32Array): void {
  const s0 = Math.round(ed.t0 * sr);
  const s1 = Math.min(buf.length, Math.round(ed.t1 * sr));
  if (s1 <= s0) return;
  const xf = Math.max(1, Math.round(XF_SEC * sr));
  if (ed.kind === 'repeat') {
    const src = Math.round((ed.src ?? ed.t0) * sr);
    const sl = Math.max(32, Math.round(ed.slice * sr));
    for (let j = 0; j < sl; j++) tmp[j] = buf[src + j] ?? 0;
    const f = Math.min(xf, sl >> 2);
    const contiguous = src === s0;
    for (let n = s0; n < s1; n++) {
      const j = (n - s0) % sl;
      let g = 1;
      if (j < f && !(contiguous && n - s0 < sl)) g = j / f;
      else if (j >= sl - f) g = (sl - j) / f;
      buf[n] = tmp[j] * g;
    }
  } else {
    // playback rate falls linearly 1 -> 0; read position p(u) = L (u - u^2/2)
    const L = s1 - s0;
    const need = Math.ceil(L * 0.5) + 2;
    for (let j = 0; j < need; j++) tmp[j] = buf[s0 + j] ?? 0;
    for (let n = s0; n < s1; n++) {
      const u = (n - s0) / L;
      const pos = L * (u - 0.5 * u * u);
      const i = Math.floor(pos);
      const fr = pos - i;
      const v = tmp[i] + (tmp[i + 1] - tmp[i]) * fr;
      const amp = u < 0.75 ? 1 : Math.cos(((u - 0.75) / 0.25) * Math.PI * 0.5);
      buf[n] = v * amp;
    }
  }
  // de-click the hand-back to the untouched audio
  for (let k = 0; k < xf && s1 + k < buf.length; k++) buf[s1 + k] *= k / xf;
}

type Timed = number | { t: number; dur?: number };

function getT(e: Timed): number {
  return typeof e === 'number' ? e : e.t;
}
function withT<T extends Timed>(e: T, t: number, maxDur?: number): T {
  if (typeof e === 'number') return t as T;
  const c = { ...e, t } as { t: number; dur?: number };
  if (maxDur !== undefined && typeof c.dur === 'number') c.dur = Math.min(c.dur, maxDur);
  return c as T;
}

/** remap a list of timed events through an edit (returns a new sorted array) */
export function mapEvents<T extends Timed>(events: readonly T[], ed: Edit): T[] {
  const eps = 1e-7;
  const inRegion = (t: number) => t >= ed.t0 - eps && t < ed.t1 - eps;
  const out: T[] = [];
  if (ed.kind === 'repeat') {
    const src = ed.src ?? ed.t0;
    for (const e of events) {
      const t = getT(e);
      if (!inRegion(t)) out.push(e);
    }
    for (const e of events) {
      const t = getT(e);
      if (t >= src - eps && t < src + ed.slice - eps) {
        for (let k = 0; ; k++) {
          const tk = ed.t0 + k * ed.slice + (t - src);
          if (tk >= ed.t1 - eps) break;
          out.push(withT(e, tk, ed.slice));
        }
      }
    }
  } else {
    const Lsec = ed.t1 - ed.t0;
    for (const e of events) {
      const t = getT(e);
      if (!inRegion(t)) {
        out.push(e);
        continue;
      }
      const s = (t - ed.t0) / Lsec;
      if (s >= 0.5 - 1e-9) continue; // never reached by the slowing tape
      const u = 1 - Math.sqrt(1 - 2 * s);
      out.push(withT(e, ed.t0 + u * Lsec));
    }
  }
  out.sort((a, b) => getT(a) - getT(b));
  return out;
}
