/** An original, local, attention-only toy. No authored routing, pretrained weights or corpus.
 * Row vectors: x0 = token + position; xNext = x + softmax(QKᵀ/√d) V O.
 * Two blocks; loss on the last row alone. The implementation has analytic reverse-mode
 * derivatives, checked separately with central finite differences in sequence-model.test.ts.
 */
export const SEQUENCE_CONFIG = Object.freeze({ vocab: 6, dim: 12, maxLength: 7, layers: 2 });
export const SEQUENCE_LIMITS = Object.freeze({ steps: 1600, batch: 24, perCall: 20, rate: .01 });
export const SEQUENCE_SYMBOLS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export type SequenceConfig = Readonly<{vocab:number;dim:number;maxLength:number;layers:number}>;
export type SequenceExample = { tokens: number[]; target: number; source: number; keySource: number; family: 'distinct-pairs' | 'repeated-value' | 'untrained-gap' | 'text-prefix' };
export type MatrixSpec = { name: string; offset: number; rows: number; cols: number; scale: number };
export type SequenceModel = { config: SequenceConfig; weights: Float64Array; index: Record<string, MatrixSpec>; specs: MatrixSpec[]; seed: number };
export type SequenceRoute = { layer: number; row: number; source: number };
export type SequenceIntervention = { blockRoute?: SequenceRoute; eraseRoute?: SequenceRoute; eraseWrite?: { layer: number; row: number }; patchResidual?: { layer: number; row: number; vector: ArrayLike<number> } };
export type SequenceBlock = { x: Float64Array; q: Float64Array; k: Float64Array; value: Float64Array; scores: Float64Array; attention: Float64Array; mixed: Float64Array; write: Float64Array; y: Float64Array };
export type SequenceTrace = { tokens: number[]; embedding: Float64Array; blocks: SequenceBlock[]; residual: Float64Array; logits: Float64Array; probabilities: Float64Array; logProbabilities: Float64Array; final: number[]; prediction: number };
export type SequenceMetrics = { examples: number; loss: number; accuracy: number; targetProbability: number };
export type SequenceTraining = { model: SequenceModel; training: readonly SequenceExample[]; steps: number; m: Float64Array; v: Float64Array; random: () => number; frozen: boolean };

export function sequenceRandom(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296); }
export function sequenceArgmax(a: ArrayLike<number>) { let best = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[best]) best = i; return best; }
export function createSequenceModel(seed = 73, requestedConfig:SequenceConfig = SEQUENCE_CONFIG): SequenceModel {
  if ([requestedConfig.vocab,requestedConfig.dim,requestedConfig.maxLength,requestedConfig.layers].some(value=>!Number.isInteger(value)||value<1)||requestedConfig.vocab<2||requestedConfig.vocab>128||requestedConfig.dim>64||requestedConfig.maxLength>32||requestedConfig.layers>4) throw Error('Choose a bounded positive attention configuration.');
  const config = Object.freeze({...requestedConfig}), random = sequenceRandom(seed), specs: MatrixSpec[] = [], index: Record<string, MatrixSpec> = {}; let count = 0;
  const add = (name: string, rows: number, cols: number, scale: number) => { const spec = { name, rows, cols, offset: count, scale }; index[name] = spec; specs.push(spec); count += rows * cols; };
  add('token', config.vocab, config.dim, .6); add('position', config.maxLength, config.dim, .4);
  for (let layer = 0; layer < config.layers; layer++) for (const name of ['q', 'k', 'v', 'o']) add(`${layer}.${name}`, config.dim, config.dim, Math.sqrt(3 / config.dim));
  add('readout', config.dim, config.vocab, Math.sqrt(3 / config.dim));
  const weights = new Float64Array(count);
  for (const spec of specs) for (let i = 0; i < spec.rows * spec.cols; i++) weights[spec.offset + i] = (random() * 2 - 1) * spec.scale;
  return { config, weights, index, specs, seed };
}
export function cloneSequenceModel(model: SequenceModel): SequenceModel { return { ...model, weights: model.weights.slice() }; }
function multiply(x: Float64Array, n: number, d: number, w: Float64Array, offset: number, o: number) {
  const y = new Float64Array(n * o);
  for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) { const value = x[i * d + k]; for (let j = 0; j < o; j++) y[i * o + j] += value * w[offset + k * o + j]; }
  return y;
}
function multiplyBack(x: Float64Array, dy: Float64Array, n: number, d: number, w: Float64Array, offset: number, o: number, dw: Float64Array) {
  const dx = new Float64Array(n * d);
  for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) for (let j = 0; j < o; j++) { const g = dy[i * o + j]; dx[i * d + k] += g * w[offset + k * o + j]; dw[offset + k * o + j] += x[i * d + k] * g; }
  return dx;
}
function addInto(x: Float64Array, y: Float64Array) { for (let i = 0; i < x.length; i++) x[i] += y[i]; }
function validTokens(model: SequenceModel, tokens: readonly number[]) {
  if (!tokens.length || tokens.length > model.config.maxLength || tokens.some(token => !Number.isInteger(token) || token < 0 || token >= model.config.vocab)) throw Error(`Use one to ${model.config.maxLength===7?'seven':model.config.maxLength} known symbol IDs.`);
}
function validIntervention(model: SequenceModel, n: number, intervention: SequenceIntervention) {
  for (const route of [intervention.blockRoute, intervention.eraseRoute]) if (route && (!Number.isInteger(route.layer) || route.layer < 0 || route.layer >= model.config.layers || !Number.isInteger(route.row) || route.row < 0 || route.row >= n || !Number.isInteger(route.source) || route.source < 0 || route.source > route.row)) throw Error('Choose an existing causal route.');
  for (const row of [intervention.eraseWrite, intervention.patchResidual]) if (row && (!Number.isInteger(row.layer) || row.layer < 0 || row.layer >= model.config.layers || !Number.isInteger(row.row) || row.row < 0 || row.row >= n)) throw Error('Choose an existing residual row.');
  const patch = intervention.patchResidual;
  if (patch && (patch.vector.length !== model.config.dim || Array.from(patch.vector).some(value => !Number.isFinite(value)))) throw Error(`A residual patch needs ${model.config.dim===12?'twelve':model.config.dim} finite coordinates.`);
}
/** Inference only. Erase: remove a weighted summand, without renormalizing. Block: set
 * one score to −∞ and renormalize. Patch: replace a complete post-block residual row. */
export function sequenceForward(model: SequenceModel, tokens: readonly number[], intervention: SequenceIntervention = {}): SequenceTrace {
  validTokens(model, tokens); const { dim: d, vocab: v, layers } = model.config, n = tokens.length, w = model.weights, I = model.index; validIntervention(model, n, intervention);
  let x = new Float64Array(n * d);
  for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) x[i * d + a] = w[I.token.offset + tokens[i] * d + a] + w[I.position.offset + i * d + a];
  const embedding = x.slice(), blocks: SequenceBlock[] = [];
  for (let layer = 0; layer < layers; layer++) {
    const q = multiply(x, n, d, w, I[`${layer}.q`].offset, d), k = multiply(x, n, d, w, I[`${layer}.k`].offset, d), value = multiply(x, n, d, w, I[`${layer}.v`].offset, d);
    const scores = new Float64Array(n * n).fill(-Infinity), attention = new Float64Array(n * n), mixed = new Float64Array(n * d);
    for (let i = 0; i < n; i++) {
      let maximum = -Infinity;
      for (let j = 0; j <= i; j++) {
        let score = 0; for (let a = 0; a < d; a++) score += q[i * d + a] * k[j * d + a]; score /= Math.sqrt(d);
        if (intervention.blockRoute?.layer === layer && intervention.blockRoute.row === i && intervention.blockRoute.source === j) score = -Infinity;
        scores[i * n + j] = score; maximum = Math.max(maximum, score);
      }
      if (!Number.isFinite(maximum)) throw Error('Cannot block every causal route in a row.');
      let sum = 0; for (let j = 0; j <= i; j++) { const a = Math.exp(scores[i * n + j] - maximum); attention[i * n + j] = a; sum += a; }
      for (let j = 0; j <= i; j++) {
        attention[i * n + j] /= sum; let a = attention[i * n + j];
        if (intervention.eraseRoute?.layer === layer && intervention.eraseRoute.row === i && intervention.eraseRoute.source === j) a = 0;
        for (let z = 0; z < d; z++) mixed[i * d + z] += a * value[j * d + z];
      }
    }
    const write = multiply(mixed, n, d, w, I[`${layer}.o`].offset, d), y = x.slice();
    for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) y[i * d + a] += intervention.eraseWrite?.layer === layer && intervention.eraseWrite.row === i ? 0 : write[i * d + a];
    if (intervention.patchResidual?.layer === layer) { const patch = intervention.patchResidual; for (let a = 0; a < d; a++) y[patch.row * d + a] = patch.vector[a]; }
    blocks.push({ x, q, k, value, scores, attention, mixed, write, y }); x = y;
  }
  const logits = multiply(x, n, d, w, I.readout.offset, v), probabilities = new Float64Array(n * v), logProbabilities = new Float64Array(n * v);
  for (let i = 0; i < n; i++) {
    let maximum = -Infinity; for (let a = 0; a < v; a++) maximum = Math.max(maximum, logits[i * v + a]);
    let sum = 0; for (let a = 0; a < v; a++) sum += Math.exp(logits[i * v + a] - maximum); const logZ = maximum + Math.log(sum);
    for (let a = 0; a < v; a++) { logProbabilities[i * v + a] = logits[i * v + a] - logZ; probabilities[i * v + a] = Math.exp(logProbabilities[i * v + a]); }
  }
  const final = Array.from(probabilities.slice((n - 1) * v));
  return { tokens: [...tokens], embedding, blocks, residual: x, logits, probabilities, logProbabilities, final, prediction: sequenceArgmax(final) };
}
function validTarget(model: SequenceModel, example: SequenceExample) { if (!Number.isInteger(example.target) || example.target < 0 || example.target >= model.config.vocab) throw Error('Choose a known target symbol.'); }
export function sequenceLoss(model: SequenceModel, example: SequenceExample) { validTarget(model, example); return -sequenceForward(model, example.tokens).logProbabilities[(example.tokens.length - 1) * model.config.vocab + example.target]; }
export function sequenceGradient(model: SequenceModel, examples: readonly SequenceExample[]) {
  const { dim: d, vocab: v, layers } = model.config, w = model.weights, I = model.index, dw = new Float64Array(w.length); let totalLoss = 0;
  for (const example of examples) {
    validTarget(model, example); const trace = sequenceForward(model, example.tokens), n = example.tokens.length, dy = new Float64Array(n * v); totalLoss -= trace.logProbabilities[(n - 1) * v + example.target];
    for (let a = 0; a < v; a++) dy[(n - 1) * v + a] = (trace.final[a] - Number(a === example.target)) / examples.length;
    const dx = multiplyBack(trace.residual, dy, n, d, w, I.readout.offset, v, dw);
    for (let layer = layers - 1; layer >= 0; layer--) {
      const b = trace.blocks[layer], dmixed = multiplyBack(b.mixed, dx, n, d, w, I[`${layer}.o`].offset, d, dw), dvalue = new Float64Array(n * d), dquery = new Float64Array(n * d), dkey = new Float64Array(n * d);
      for (let i = 0; i < n; i++) {
        const da = new Float64Array(n); let weighted = 0;
        for (let j = 0; j <= i; j++) { for (let a = 0; a < d; a++) { da[j] += dmixed[i * d + a] * b.value[j * d + a]; dvalue[j * d + a] += b.attention[i * n + j] * dmixed[i * d + a]; } weighted += b.attention[i * n + j] * da[j]; }
        for (let j = 0; j <= i; j++) { const ds = b.attention[i * n + j] * (da[j] - weighted) / Math.sqrt(d); for (let a = 0; a < d; a++) { dquery[i * d + a] += ds * b.k[j * d + a]; dkey[j * d + a] += ds * b.q[i * d + a]; } }
      }
      addInto(dx, multiplyBack(b.x, dvalue, n, d, w, I[`${layer}.v`].offset, d, dw)); addInto(dx, multiplyBack(b.x, dquery, n, d, w, I[`${layer}.q`].offset, d, dw)); addInto(dx, multiplyBack(b.x, dkey, n, d, w, I[`${layer}.k`].offset, d, dw));
    }
    for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) { dw[I.token.offset + example.tokens[i] * d + a] += dx[i * d + a]; dw[I.position.offset + i * d + a] += dx[i * d + a]; }
  }
  return { gradient: dw, loss: examples.length ? totalLoss / examples.length : 0 };
}
export function sequenceMetrics(model: SequenceModel, examples: readonly SequenceExample[]): SequenceMetrics {
  let loss = 0, correct = 0, probability = 0;
  for (const example of examples) { validTarget(model, example); const trace = sequenceForward(model, example.tokens); loss -= trace.logProbabilities[(example.tokens.length - 1) * model.config.vocab + example.target]; correct += Number(trace.prediction === example.target); probability += trace.final[example.target]; }
  return { examples: examples.length, loss: examples.length ? loss / examples.length : 0, accuracy: examples.length ? correct / examples.length : 0, targetProbability: examples.length ? probability / examples.length : 0 };
}
export function createSequenceTraining(seed = 73, training: readonly SequenceExample[] = SEQUENCE_DATA.train, config:SequenceConfig = SEQUENCE_CONFIG): SequenceTraining {
  const model = createSequenceModel(seed,config); return { model, training, steps: 0, m: new Float64Array(model.weights.length), v: new Float64Array(model.weights.length), random: sequenceRandom(seed + 101), frozen: false };
}
/** Mutates only caller-owned training state. At most 20 updates/call, 24 examples/update,
 * 1600 lifetime updates. Evaluation data are never sampled here. UI schedules chunks only
 * after an explicit click, cancels suspended continuations, and yields between chunks. */
export function trainSequenceChunk(state: SequenceTraining, requested = 20, shouldStop: () => boolean = () => false) {
  const count = Math.min(SEQUENCE_LIMITS.perCall, SEQUENCE_LIMITS.steps - state.steps, Math.max(0, Math.floor(Number.isFinite(requested) ? requested : 0))); let ran = 0; const start = performance.now();
  if (!state.training.length) return { ran, steps: state.steps, ms: performance.now() - start };
  for (let s = 0; s < count; s++) {
    if (state.frozen || shouldStop()) break;
    const batch = Array.from({ length: SEQUENCE_LIMITS.batch }, () => state.training[Math.floor(state.random() * state.training.length)]), g = sequenceGradient(state.model, batch).gradient; let norm = 0; for (const x of g) norm += x * x;
    if (!Number.isFinite(norm)) { state.frozen = true; throw Error('Training stopped because a derivative was not finite. Reset to start again.'); }
    const scale = Math.min(1, 1 / Math.sqrt(norm)), step = ++state.steps;
    for (let p = 0; p < g.length; p++) { const x = g[p] * scale; state.m[p] = .9 * state.m[p] + .1 * x; state.v[p] = .999 * state.v[p] + .001 * x * x; state.model.weights[p] -= SEQUENCE_LIMITS.rate * (state.m[p] / (1 - .9 ** step)) / (Math.sqrt(state.v[p] / (1 - .999 ** step)) + 1e-8); }
    ran++;
  }
  return { ran, steps: state.steps, ms: performance.now() - start };
}
function payloadHash(tokens: number[]) { let h = 2166136261; for (const x of tokens) h = Math.imul(h ^ (x + 1), 16777619); return h >>> 0; }
function makeDatasets() {
  const train: SequenceExample[] = [], heldout: SequenceExample[] = [], repeatedValues: SequenceExample[] = [], gap: SequenceExample[] = [];
  for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 6; c++) for (let d = 0; d < 6; d++) {
    if (new Set([a, b, c, d]).size === 4) { const destination = payloadHash([a, b, c, d]) % 5 === 0 ? heldout : train; for (const [query, target] of [[a, b], [c, d]]) destination.push({ tokens: [a, b, c, d, query], target, source: query === a ? 1 : 3, keySource: query === a ? 0 : 2, family: 'distinct-pairs' }); }
    if (a !== c && b === d && a !== b && c !== b) for (const query of [a, c]) repeatedValues.push({ tokens: [a, b, c, d, query], target: b, source: query === a ? 1 : 3, keySource: query === a ? 0 : 2, family: 'repeated-value' });
  }
  for (const e of heldout) { const spare = Array.from({ length: 6 }, (_, i) => i).find(token => !e.tokens.includes(token))!; gap.push({ ...e, tokens: [e.tokens[0], e.tokens[1], spare, e.tokens[2], e.tokens[3], e.tokens[4]], source: e.source === 1 ? 1 : 4, keySource: e.keySource === 0 ? 0 : 3, family: 'untrained-gap' }); }
  return { train, heldout, repeatedValues, gap };
}
export const SEQUENCE_DATA = makeDatasets();
/** Exact selected weighted value after the output projection, in residual coordinates.
 * In block 2 it has an additive logit identity; block 1 changes later softmaxes. Neither
 * is an additive probability contribution. This helper does not change the model. */
export function sequenceRouteWrite(model: SequenceModel, trace: SequenceTrace, route: SequenceRoute) {
  validIntervention(model, trace.tokens.length, { eraseRoute: route }); const d = model.config.dim, n = trace.tokens.length, b = trace.blocks[route.layer], write = new Float64Array(d), a = b.attention[route.row * n + route.source], offset = model.index[`${route.layer}.o`].offset;
  for (let k = 0; k < d; k++) for (let j = 0; j < d; j++) write[j] += a * b.value[route.source * d + k] * model.weights[offset + k * d + j];
  return write;
}
export function sequenceExample(tokens: number[], queryPair: 0 | 1): SequenceExample {
  if (tokens.length !== 4 || new Set(tokens).size !== 4 || tokens.some(token => !Number.isInteger(token) || token < 0 || token > 5)) throw Error('Choose four distinct familiar symbols.');
  const keySource = queryPair * 2, source = keySource + 1;
  return { tokens: [...tokens, tokens[keySource]], target: tokens[source], source, keySource, family: 'distinct-pairs' };
}
export function sequenceSplit(example: SequenceExample): 'training' | 'held-out' | 'outside task' {
  if (example.tokens.length !== 5 || new Set(example.tokens.slice(0, 4)).size !== 4 || ![example.tokens[0], example.tokens[2]].includes(example.tokens[4])) return 'outside task';
  return payloadHash(example.tokens.slice(0, 4)) % 5 === 0 ? 'held-out' : 'training';
}
