# Learned representation experiment

The Observatory instrument trains a small numerical model in the browser after the learner starts it. It reconstructs five independent synthetic features through two real hidden coordinates. It does not run a language model, inspect a language model's activations, train an SAE, or measure educational efficacy. The existing assigned superposition geometry and dictionary instrument remain separate experiments.

The implementation is `src/observatory/neural/representation-model.ts`. Its numerical contract follows the local feasibility study in `out/observatory-qa/learned-representation-feasibility/report.md`, which inspected [Elhage et al., *Toy Models of Superposition*, pp. 8–13](https://arxiv.org/pdf/2209.10652). This is a small adaptation of that toy setup, not a reproduction of the paper's optimizer, scale, phase diagrams, or real-network evidence.

## Model and objective

For a five-entry input x, the hidden state is h = Wx and the reconstruction is ReLU(Wᵀh + b). W has shape 2×5, b has five entries, and the output ReLU acts on each coordinate. Feature i has importance Iᵢ = ratioⁱ, starting at one for A. The loss is the mean over examples of the **sum** of Iᵢ(x̂ᵢ − xᵢ)² over five features; there is no division by the feature count. The ReLU derivative at zero is defined as zero.

The gradient includes the encoder and decoder paths through the shared W. There is no sparsity penalty, weight decay, normalization, learned checkpoint, automatic restart, seed selection, or validation-based stopping. A run is the finite result of its declared initialization, data, and optimizer, including visible failures.

Each input feature is independently present with probability p. An independent amplitude uniform on [0,1) supplies its value when present. Both uniforms are consumed for every coordinate in every condition, so dense and sparse datasets using the same seed share the same latent draws. Dense p=1 and sparse p=.05 use the same model initialization, importances, amplitude draws, and optimizer budget. Train and heldout streams have different fixed seeds (503 and 1709).

Each run has 2,048 fixed training examples, 4,096 heldout examples, mini-batches of 128, and at most 6,000 Adam updates. The two moments use .9/.999, epsilon is 1e−8, and the learning rate follows the prototype's fixed cosine schedule from .02 toward .002 over the update budget. Initial W entries are uniform on ±√(3/5); all biases and Adam moments start at zero. Mini-batches traverse the fixed dataset in order and wrap. Every reset recreates the declared seeded run.

## Reading the evidence

Learned column norms describe encoding strength; they do not establish recovery. Inspect active-conditional error as well. At p=.05, about 77.38% of population examples have no active feature, while about 2.26% have two or more. Raw dense and sparse losses are therefore not comparable measures of quality. Report heldout loss alongside its same-distribution reference, per-feature error conditioned on presence, absent-coordinate leakage, and loss/count by the number of active inputs. A stratum with no examples is `null`, never fabricated as zero error.

The authored drop-three reference encodes A and B with perpendicular unit directions and reconstructs them exactly. It predicts the population mean p/2 for C–E. Its population loss is (p/3 − p²/4) times the sum of importances for C–E. Displayed reference loss is evaluated on the exact same heldout examples as the learned model. This comparator never replaces learned W or controls optimization; it is not claimed to be the best possible two-dimensional model.

The raw readout for feature i is exactly its self-signal ‖wᵢ‖²xᵢ plus interference Σⱼ≠ᵢ(wᵢ·wⱼ)xⱼ plus bias bᵢ. `probeDecomposition` returns these signed terms and then the actual ReLU output and weighted reconstruction error. Negative interference can disappear at output ReLU, while negative bias may suppress smaller positive interference. These are readout mechanisms to inspect in a frozen trained model, not guarantees about every learned solution.

`mostOpposingPair` finds the minimum actual off-diagonal dot product. Selecting it sets a probe only. If every dot is positive, the returned minimum is still positive; near-zero columns can also win this minimum. The UI should show the measured dot/cosine and avoid implying an opposed pair exists in every model. Probe endpoints of amplitude one are controlled examples, not random draws from the training distribution. Low average loss can coexist with a severe particular collision.

Any orthogonal rotation R of the hidden space replaces W by RW without changing WᵀW or any reconstruction. Axis orientation and apparent layout are not unique. Dense finite training may be slightly worse than the reference. Sparse runs may drop features, including a more important feature while retaining a less important one. Declared seed 1 at p=.05, ratio=.7 leaves E almost unencoded; this failure is preserved, with no hidden retry.

Equal importance is an exploratory tie case. A dense rank-two solution can spread its encoding over several input columns without improving reconstruction relative to the reference. More visible arrows do not by themselves establish a benefit from sparse inputs or accurate feature recovery. Compare the same-distribution reference and conditional errors, rather than counting directions.

An SAE instead learns a sparse decomposition of frozen activations. This instrument learns W to reconstruct the synthetic input through a bottleneck. It does not export a trained SAE, and the existing dictionary generator is not the direct inverse of this model.

## Runtime and public API

Original prototype exports are preserved: `N`, `D`, `LIMITS`, `initialize`, `forward`, `lossAndGradient`, `createRun`, `trainChunk`, `dropBaseline`, `metrics`, `geometry`, `probes`, `summarize`, `importances`, and `makeData`. `Run`, `Summary`, and numerical result interfaces are exported for the instrument, along with `rng`, `probeDecomposition`, and `mostOpposingPair`.

`trainChunk` defaults to 32 updates and clamps requests to 128 and the remaining total budget. The instrument should request 32 or 64, then yield to the browser between calls. `summarize` scans complete training and heldout datasets and the heldout reference, so call it periodically or when frozen rather than every animation frame. State and datasets live in memory; the numerical model makes no network, storage, paid-provider, scheduled-job, or deployment calls.

Public boundaries validate uint32 seeds, probability and importance ranges, fixed parameter shapes, finite values, data range/shape/caps, integral batch positions, update caps, and Adam state. Training validates mutable run state once per chunk and uses an unchecked inner numerical loop to avoid rescanning inputs per update. Finite-result checks reject overflow. A numerical error throws; it never silently resets a model.

## Verification boundary

The checked-in `representation-model.test.ts` has eleven local numerical tests:

- An independent Gram-matrix objective and central finite differences check all 15 parameters across twelve differentiable seeded models, staying away from ReLU kinks.
- Hidden rotation preserves outputs, loss, and Gram geometry; probe terms sum to the raw readout and weighted loss.
- The explicit drop reference, paired latent draws, independent heldout streams, active/zero/multiple-input frequencies, and conditional diagnostic denominators are checked.
- Seeded reset and differently divided chunks reproduce every W, bias, and Adam moment; an independently computed first Adam update checks corrections.
- Chunk/total caps, frozen calls, failure visibility, actual minimum-dot selection, full seeded training, and invalid public inputs are checked.

Run locally with Node 22 on PATH:

```sh
node --import tsx --test src/observatory/neural/representation-model.test.ts
```

All eleven tests pass under Node v22.23.0. A separate local parity check compared final W/b and both Adam moments **exactly** to the original prototype after all 6,000 updates for dense ratio .7, sparse ratio .7, and sparse ratio .25 (seed 1). Heldout losses were respectively .09028755699, .00438058745, and .00098014366. A clean Node 22 diagnostic run measured roughly 80–101 ms of training CPU per run and maximum 64-update chunk 7.7 ms. These are local desktop Node measurements; they exclude rendering and are not browser, phone, or device guarantees. The isolated model and test also pass strict TypeScript checking. Integration and browser evidence belong to the app verification record; these numerical checks make no claim about learning outcomes.


## Integrated lesson and independent review

The learned model is the primary superposition lesson. The former assigned-direction sketch remains optional. Dense and sparse learners share a seed and update count; a narrow-screen switch chooses which model to view without changing the training pair. A–E probe buttons and a minimum-dot pair sit within the model instrument. The two-dimensional geometry, encoded input, reconstructed outputs and weighted probe error use the same frozen or current weights. Controls remain native, while technical loss, conditional-count and signed-arithmetic tables are optional.

An independent reviewer validated 540 finite-difference comparisons across the prototype and typed port, then checked exact W/b and Adam-state parity for 18 full runs. A fresh evaluation stream retained the sparse advantage when all-zero examples were excluded. The review also required explicit treatment of the equal-importance case; it does not infer recovery from arrow count. Final scientific source fingerprints and the review are in `out/observatory-qa/representation-science-review/`.

The clean production build passes full TypeScript and 195 deterministic tests. The native browser suite passes 44 groups at 1440, 768, 390 and 320 CSS pixels, comparing actual selected-seed weights, readouts and references against a replay; it covers pause/reset/caps, default missed E, opposing-pair collision, held-out strata, exact signed readout, route re-entry and zero learning credit from exploration. Eight neural-bridge and 24 cross-room experience groups also pass against production. A separate visual critic identified and verified fixes to duplicate headings and offscreen probe results. Source snapshots and build/browser logs are under `out/observatory-qa/fourteenth-release/`.

These checks do not prove physical-device performance, learning outcomes, complete accessibility or exhaustive interpretability coverage. No songs, cinema, playback, hosted jobs, provider settings, credentials, dependencies or cost guards were changed.
