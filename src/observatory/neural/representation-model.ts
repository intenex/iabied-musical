/** Local five-feature, two-dimensional tied-weight reconstruction experiment.
 * No checkpoint, weight normalization, retry, feature selection, or remote inference.
 */
export const N = 5;
export const D = 2;
const PARAMETERS = D * N + N;
export const LIMITS = Object.freeze({ maxUpdates: 6000, maxChunk: 128, batch: 128, train: 2048, heldout: 4096 });
type Vector = ArrayLike<number>;
export interface RunConfig { seed?: number; p?: number; ratio?: number; trainSeed?: number; heldoutSeed?: number; maxUpdates?: number }
export interface Run {
  theta: Float64Array; m: Float64Array; v: Float64Array; updates: number;
  seed: number; p: number; ratio: number; trainSeed: number; heldoutSeed: number;
  importance: Float64Array; train: Float64Array; heldout: Float64Array; maxUpdates: number;
}
export interface Forward { h: Float64Array; pre: Float64Array; output: Float64Array }
export interface FeatureMetrics { mse: number; activeMse: number | null; inactiveLeakage: number | null; active: number; inactive: number }
export interface Metrics { loss: number; mse: number; per: FeatureMetrics[]; byCount: { count: number; loss: number | null }[] }
export interface Geometry { vectors: number[][]; norms: number[]; gram: number[][]; bias: number[]; cosines: (number | null)[][] }
export interface Probe { feature: number; input: number[]; hidden: number[]; pre: number[]; output: number[] }
export interface Summary {
  seed: number; p: number; ratio: number; updates: number; theta: number[];
  train: Metrics; heldout: Metrics; dropBaseline: Metrics; relativeToDrop: number | null;
  geometry: Geometry; probes: Probe[];
}
export interface ProbeRow { self: number; interference: number; bias: number; pre: number; output: number; error: number; weightedError: number; contributions: number[] }
export interface ProbeDecomposition { input: number[]; hidden: number[]; pre: number[]; output: number[]; weightedLoss: number; rows: ProbeRow[] }
function finite(value: number, name: string): void { if (!Number.isFinite(value)) throw new Error(`${name} must be finite`); }
function seedValue(seed: number): void { if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('seed must be a uint32'); }
function vector(values: Vector, size: number, name: string): void {
  if (!values || values.length !== size) throw new Error(`${name} must have ${size} entries`);
  for (let i = 0; i < size; i++) finite(values[i], name);
}
function presence(p: number): void { finite(p, 'presence'); if (p < .01 || p > 1) throw new Error('presence outside [.01,1]'); }
function importanceVector(values: Vector): void {
  vector(values, N, 'importance');
  let sum = 0;
  for (let i = 0; i < N; i++) { if (values[i] < 0) throw new Error('importance must be nonnegative'); sum += values[i]; }
  if (!(sum > 0) || !Number.isFinite(sum)) throw new Error('importance must have a positive finite total');
}
function dataset(data: Vector): number {
  const rows = data?.length / N;
  if (!Number.isInteger(rows) || rows < 1 || rows > LIMITS.heldout) throw new Error('data shape or cap');
  for (let i = 0; i < data.length; i++) { finite(data[i], 'data'); if (data[i] < 0 || data[i] > 1) throw new Error('data outside [0,1]'); }
  return rows;
}
export function rng(seed: number): () => number {
  seedValue(seed); let state = seed >>> 0;
  return () => { state = (state + 0x6D2B79F5) >>> 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function importances(ratio = .7): Float64Array {
  finite(ratio, 'importance ratio'); if (ratio < .1 || ratio > 1) throw new Error('importance ratio outside [.1,1]');
  return Float64Array.from({ length: N }, (_, i) => ratio ** i);
}
/** Consume both presence and amplitude uniforms for every feature in every condition. */
export function makeData(p: number, count: number, seed: number): Float64Array {
  presence(p); if (!Number.isInteger(count) || count < 1 || count > LIMITS.heldout) throw new Error('data cap');
  const random = rng(seed), data = new Float64Array(count * N);
  for (let q = 0; q < data.length; q++) { const u = random(), amplitude = random(); data[q] = u < p ? amplitude : 0; }
  return data;
}
export function initialize(seed = 1): Float64Array {
  const random = rng(seed), scale = Math.sqrt(3 / N);
  return Float64Array.from({ length: PARAMETERS }, (_, i) => i < D * N ? (random() * 2 - 1) * scale : 0);
}
function forwardUnchecked(theta: Vector, x: Vector): Forward {
  const h = new Float64Array(D), pre = new Float64Array(N), output = new Float64Array(N);
  for (let k = 0; k < D; k++) for (let i = 0; i < N; i++) h[k] += theta[k * N + i] * x[i];
  for (let i = 0; i < N; i++) { pre[i] = theta[D * N + i]; for (let k = 0; k < D; k++) pre[i] += theta[k * N + i] * h[k]; output[i] = Math.max(0, pre[i]); }
  return { h, pre, output };
}
export function forward(theta: Vector, x: Vector): Forward {
  vector(theta, PARAMETERS, 'theta'); vector(x, N, 'input');
  const result = forwardUnchecked(theta, x); vector(result.h, D, 'hidden result'); vector(result.pre, N, 'readout result'); return result;
}
/** Mean over examples; sum over features. Both tied-weight gradient paths are included. */
function lossUnchecked(theta: Vector, data: Vector, importance: Vector, offset: number, count: number): { loss: number; gradient: Float64Array } {
  const gradient = new Float64Array(PARAMETERS), h = new Float64Array(D), delta = new Float64Array(N), rows = data.length / N;
  let loss = 0;
  for (let a = 0; a < count; a++) {
    const row = ((offset + a) % rows) * N; h.fill(0);
    for (let k = 0; k < D; k++) for (let i = 0; i < N; i++) h[k] += theta[k * N + i] * data[row + i];
    for (let i = 0; i < N; i++) {
      let pre = theta[D * N + i]; for (let k = 0; k < D; k++) pre += theta[k * N + i] * h[k];
      const error = Math.max(0, pre) - data[row + i]; loss += importance[i] * error * error / count;
      delta[i] = pre > 0 ? 2 * importance[i] * error / count : 0; gradient[D * N + i] += delta[i];
    }
    for (let k = 0; k < D; k++) {
      let hiddenDelta = 0; for (let j = 0; j < N; j++) hiddenDelta += theta[k * N + j] * delta[j];
      for (let i = 0; i < N; i++) gradient[k * N + i] += delta[i] * h[k] + hiddenDelta * data[row + i];
    }
  }
  return { loss, gradient };
}
export function lossAndGradient(theta: Vector, data: Vector, importance: Vector, offset = 0, count = data.length / N): { loss: number; gradient: Float64Array } {
  vector(theta, PARAMETERS, 'theta'); const rows = dataset(data); importanceVector(importance);
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(count) || count < 1 || count > rows) throw new Error('invalid batch');
  const result = lossUnchecked(theta, data, importance, offset % rows, count);
  finite(result.loss, 'loss'); vector(result.gradient, PARAMETERS, 'gradient'); return result;
}
export function createRun({ seed = 1, p = .05, ratio = .7, trainSeed = 503, heldoutSeed = 1709, maxUpdates = LIMITS.maxUpdates }: RunConfig = {}): Run {
  if (!Number.isInteger(maxUpdates) || maxUpdates < 1 || maxUpdates > LIMITS.maxUpdates) throw new Error('update cap');
  return { theta: initialize(seed), m: new Float64Array(PARAMETERS), v: new Float64Array(PARAMETERS), updates: 0, seed, p, ratio, trainSeed, heldoutSeed, importance: importances(ratio), train: makeData(p, LIMITS.train, trainSeed), heldout: makeData(p, LIMITS.heldout, heldoutSeed), maxUpdates };
}
function validateRun(run: Run): void {
  vector(run.theta, PARAMETERS, 'theta'); vector(run.m, PARAMETERS, 'Adam first moment'); vector(run.v, PARAMETERS, 'Adam second moment');
  if (!Number.isInteger(run.maxUpdates) || run.maxUpdates < 1 || run.maxUpdates > LIMITS.maxUpdates || !Number.isInteger(run.updates) || run.updates < 0 || run.updates > run.maxUpdates) throw new Error('invalid run update state');
  presence(run.p); seedValue(run.seed); importances(run.ratio); importanceVector(run.importance);
  if (run.train.length !== LIMITS.train * N || run.heldout.length !== LIMITS.heldout * N) throw new Error('invalid run data shape');
  dataset(run.train); dataset(run.heldout);
  for (const value of run.v) if (value < 0) throw new Error('Adam second moment must be nonnegative');
}
/** Bounded synchronous work. Callers yield between chunks and request 32 or 64 updates. */
export function trainChunk(run: Run, requested = 32): { steps: number; updates: number; capped: boolean } {
  if (!Number.isSafeInteger(requested) || requested < 0) throw new Error('invalid chunk'); validateRun(run);
  const steps = Math.min(requested, LIMITS.maxChunk, run.maxUpdates - run.updates);
  for (let s = 0; s < steps; s++) {
    const { gradient } = lossUnchecked(run.theta, run.train, run.importance, (run.updates * LIMITS.batch) % LIMITS.train, LIMITS.batch);
    const t = run.updates + 1, rate = .02 * (.1 + .9 * .5 * (1 + Math.cos(Math.PI * run.updates / run.maxUpdates)));
    for (let j = 0; j < PARAMETERS; j++) {
      run.m[j] = .9 * run.m[j] + .1 * gradient[j]; run.v[j] = .999 * run.v[j] + .001 * gradient[j] * gradient[j];
      run.theta[j] -= rate * (run.m[j] / (1 - .9 ** t)) / (Math.sqrt(run.v[j] / (1 - .999 ** t)) + 1e-8);
      finite(run.theta[j], 'trained model'); finite(run.m[j], 'Adam first moment'); finite(run.v[j], 'Adam second moment');
    }
    run.updates++;
  }
  return { steps, updates: run.updates, capped: run.updates >= run.maxUpdates };
}
/** Keep A/B exactly; predict their population means for C–E. Never applied to a learner. */
export function dropBaseline(p: number): Float64Array {
  presence(p); const theta = new Float64Array(PARAMETERS); theta[0] = 1; theta[N + 1] = 1;
  for (let i = D; i < N; i++) theta[D * N + i] = p / 2; return theta;
}
export function metrics(theta: Vector, data: Vector, importance: Vector): Metrics {
  vector(theta, PARAMETERS, 'theta'); const count = dataset(data); importanceVector(importance);
  let loss = 0, mse = 0;
  const per = Array.from({ length: N }, () => ({ mse: 0, activeMse: 0, inactiveLeakage: 0, active: 0, inactive: 0 }));
  const byCount = Array.from({ length: N + 1 }, () => ({ count: 0, loss: 0 }));
  const input = new Float64Array(N);
  for (let r = 0; r < count; r++) {
    for (let i = 0; i < N; i++) input[i] = data[r * N + i];
    const f = forwardUnchecked(theta, input); let rowLoss = 0, active = 0;
    for (let i = 0; i < N; i++) {
      const error = (f.output[i] - input[i]) ** 2; per[i].mse += error; rowLoss += importance[i] * error; mse += error / N;
      if (input[i] > 0) { per[i].active++; per[i].activeMse += error; active++; } else { per[i].inactive++; per[i].inactiveLeakage += error; }
    }
    loss += rowLoss; byCount[active].count++; byCount[active].loss += rowLoss;
  }
  finite(loss, 'metric loss'); finite(mse, 'metric MSE');
  return { loss: loss / count, mse: mse / count, per: per.map(e => ({ ...e, mse: e.mse / count, activeMse: e.active ? e.activeMse / e.active : null, inactiveLeakage: e.inactive ? e.inactiveLeakage / e.inactive : null })), byCount: byCount.map(e => ({ count: e.count, loss: e.count ? e.loss / e.count : null })) };
}
export function geometry(theta: Vector): Geometry {
  vector(theta, PARAMETERS, 'theta');
  const vectors = Array.from({ length: N }, (_, i) => Array.from({ length: D }, (_, k) => theta[k * N + i]));
  const norms = vectors.map(v => Math.hypot(...v)), gram = vectors.map(a => vectors.map(b => a.reduce((sum, value, k) => sum + value * b[k], 0)));
  for (const row of gram) vector(row, N, 'Gram result');
  return { vectors, norms, gram, bias: Array.from({ length: N }, (_, i) => theta[D * N + i]), cosines: gram.map((row, i) => row.map((g, j) => norms[i] * norms[j] > 1e-10 ? Math.max(-1, Math.min(1, g / (norms[i] * norms[j]))) : null)) };
}
export function probes(theta: Vector): Probe[] {
  vector(theta, PARAMETERS, 'theta');
  return Array.from({ length: N }, (_, feature) => { const input = Array<number>(N).fill(0); input[feature] = 1; const f = forward(theta, input); return { feature, input, hidden: Array.from(f.h), pre: Array.from(f.pre), output: Array.from(f.output) }; });
}
/** Exact raw readout decomposition. Signed contributions precede output ReLU. */
export function probeDecomposition(theta: Vector, input: Vector, importance: Vector = importances()): ProbeDecomposition {
  const f = forward(theta, input), g = geometry(theta); importanceVector(importance);
  const rows = Array.from({ length: N }, (_, i) => {
    const contributions = g.gram[i].map((dot, j) => dot * input[j]);
    const self = contributions[i], interference = contributions.reduce((sum, value, j) => sum + (i === j ? 0 : value), 0), error = f.output[i] - input[i];
    return { self, interference, bias: g.bias[i], pre: f.pre[i], output: f.output[i], error, weightedError: importance[i] * error ** 2, contributions };
  });
  const weightedLoss = rows.reduce((sum, row) => sum + row.weightedError, 0); finite(weightedLoss, 'probe loss');
  return { input: Array.from(input), hidden: Array.from(f.h), pre: Array.from(f.pre), output: Array.from(f.output), weightedLoss, rows };
}
/** Minimum actual off-diagonal dot product, including positive minima and tiny columns. */
export function mostOpposingPair(theta: Vector): { features: [number, number]; dot: number; cosine: number | null } {
  const g = geometry(theta); let features: [number, number] = [0, 1];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (g.gram[i][j] < g.gram[features[0]][features[1]]) features = [i, j];
  return { features, dot: g.gram[features[0]][features[1]], cosine: g.cosines[features[0]][features[1]] };
}
/** Full-dataset metrics are intended for periodic/frozen inspection, not every frame. */
export function summarize(run: Run): Summary {
  validateRun(run); const heldout = metrics(run.theta, run.heldout, run.importance), baseline = metrics(dropBaseline(run.p), run.heldout, run.importance);
  return { seed: run.seed, p: run.p, ratio: run.ratio, updates: run.updates, theta: Array.from(run.theta), train: metrics(run.theta, run.train, run.importance), heldout, dropBaseline: baseline, relativeToDrop: baseline.loss > 0 ? heldout.loss / baseline.loss : null, geometry: geometry(run.theta), probes: probes(run.theta) };
}
