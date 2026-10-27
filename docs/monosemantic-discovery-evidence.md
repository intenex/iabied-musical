# Monosemantic discovery instrument · scientific and implementation evidence

Checked 2026-10-27. This record concerns the new `MonosemanticDiscoveryLab` and its pure numerical model. Root integration, isolated build, rendered testing, release and independent final review are separate evidence gates.

## Visitor experiment

“Discover the pieces” performs 48 genuine alternating sparse-dictionary fitting steps. At each step the displayed dictionary changes to the weights just calculated. The seeded starting weights are not semantic templates. There is no prerecorded coefficient sequence, pretrained artifact, network request, hosted job, storage or downstream model intervention.

Nine readings are displayed as a 3×3 light map. Twelve learned vectors form an overcomplete dictionary. All twelve are visible and numbered by their original random slot; no source names or concept labels are assigned. The selected held-out sample, weighted reconstruction and actual residual are simultaneously visible in a three-column row, including the narrow layout. Selecting a piece shows its weighted contribution and its numeric contribution to the ringed first reading. Previous/next controls traverse 48 separately seeded held-out maps. The three inference-penalty controls recalculate the selected sample using the fixed current dictionary. In revision C2 these controls sit immediately beneath the observed/rebuilt/difference row, making the live control and result co-visible in the narrow layout; exact threshold/penalty interpretation remains in optional depth.

Normal motion executes one real fitting step approximately every 85 ms, plus actual calculation time. One-step and pause controls are available. The working instrument is observed; leaving view or hiding the document stops the running state, so resuming requires the visitor to continue. Timers, media-query and visibility listeners, and the observer are cleaned on unmount. Reduced motion and the manual motion-off control remove CSS transitions and use bounded 16 ms step scheduling. Training remains capped at 48 steps. No animation loops run after completion.

## Dataset and numerical specification

Specification ID: `sparse-lights-v1`. Generator seeds: 1801 training, 8309 held-out. Dictionary initialization seed: 27.

- 12 authored source patterns, each three equally strong cells on a 3×3 grid; each vector has Euclidean norm 1.
- 240 training maps, 48 held-out maps. Every map contains one or two source patterns with variable positive coefficients. There is no observation noise.
- The fitter receives only arrays of nine numeric readings. It has no access to source indices, original coefficients, source names or generator directions. Held-out rows are used for evaluation, never dictionary updates or checkpoint selection.
- Objective per map: `0.5 * sum_i((x_i - (Dz)_i)^2) + lambda * sum_j(z_j)`, with `z >= 0`, `D >= 0`, and each dictionary vector constrained to the unit L2 ball.
- Training lambda is always 0.065. Each fitting step recomputes codes from zero with 32 cyclic coordinate-descent sweeps, then updates each dictionary vector from the least-squares residual and projects its positive part onto the unit ball. Codes are finite approximations; there is no learned encoder.
- Inference-only penalties are 0, 0.065, 0.4. Every nonzero coefficient contributes to the reconstruction. “Active” counts coefficients greater than 0.01.
- A grid cell’s brightness represents absolute reading magnitude using a common 0–0.90 scale, capped at 0.90. Residuals use coral; signed numeric vectors are available in each accessible image label. Brightness alone does not encode residual sign.
- “Energy missed” is summed residual squared magnitude divided by summed input squared magnitude. Pooled held-out results use pooled sums, not the mean of per-sample ratios. The chart and held-out metrics always evaluate lambda 0.065, independently of the selected sample’s inference control.

Pinned Node 22.23.0 calculations:

| Metric | Seeded random dictionary | After 48 actual fitting steps |
| --- | ---: | ---: |
| Held-out MSE per reading | 0.06345641583506291 | 0.000612305822529898 |
| Held-out residual / input energy | 0.3999360106120083 | 0.003859076260682867 |
| Mean units above 0.01 per held-out map | 2.9583333333333335 | 1.4166666666666667 |
| Units active on at least one held-out map | 12 / 12 | 12 / 12 |

Nearest-source cosine inspection happens only after fitting and does not relabel units. All twelve units have closest-source cosine above 0.999 for this favorable seed. This is not guaranteed recovery, a semantic score, or an empirical result about a language model. Multiple units may match one source; arbitrary seeds and distributions can yield duplicates, unused units and alternative decompositions. Low residual error alone does not establish meaning or causal role.

## Primary paper boundary

[Bricken et al., *Towards Monosemanticity: Decomposing Language Models With Dictionary Learning* (2023)](https://transformer-circuits.pub/2023/monosemantic-features/index.html) studies a one-layer transformer with a 512-neuron MLP. The detailed A/1 analysis uses 4,096 learned features. The paper trains sparse autoencoders using a ReLU encoder and linear decoder with biases, MSE reconstruction and an L1 activity penalty. The toy uses nonnegative sparse dictionary fitting and iterative coefficient inference; it does not implement their SAE architecture or reproduce their text data, scale, feature semantics or interventions. The toy’s noiseless authored geometry makes separation unusually easy.

The following exact anchor IDs were checked in the downloaded primary HTML using a streaming HTML parser, excluding script/style text:

- [`setup-autoencoder`](https://transformer-circuits.pub/2023/monosemantic-features/index.html#setup-autoencoder): encoder/decoder architecture, tied input/output bias, L1/reconstruction training.
- [`setup-transformer`](https://transformer-circuits.pub/2023/monosemantic-features/index.html#setup-transformer): one-layer transformer studied.
- [`feature-arabic-neuron`](https://transformer-circuits.pub/2023/monosemantic-features/index.html#feature-arabic-neuron): individual learned feature compared with neurons; a feature is not simply a named neuron.
- [`global-analysis-interp-caveats`](https://transformer-circuits.pub/2023/monosemantic-features/index.html#global-analysis-interp-caveats): interpretation assessment caveats.
- [`phenomenology-feature-splitting`](https://transformer-circuits.pub/2023/monosemantic-features/index.html#phenomenology-feature-splitting): dictionary-size changes can split features.

The browser fetch tool rejected this approximately 20 MB article as too large. A direct read-only HTTPS fetch and Python standard-library HTML parsing verified the relevant text and IDs without retaining a downloaded article. Independent science review also checked these five anchors and the mathematical updates.

## Pure-model verification

Ran:

`/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types --test src/observatory/monosemantic-discovery-model.test.ts`

Result: 6 tests passed, zero failures. Coverage includes sparse generated mixtures; separate deterministic train/test samples; exact coordinate soft-thresholding with nonunit dictionary norms; independent reconstruction and residual sums; real held-out improvement; nonnegative unit-ball dictionary constraints; immutable inputs; deterministic one-step versus full-run equality; pause/resume equivalence; bounded fitting; live inference-only sparsity tradeoff; independently derived metrics; training-objective decrease; and invalid input rejection.

No source-worktree build, dependency installation or typecheck was run by this builder. No temporary files, compiled artifacts, downloads or new dependencies were created. All five delivered paths are source/test/evidence files; none is eligible disposable output. Root owns isolated build/browser witnesses and final storage cleanup.

## Remaining acceptance gates

Root must verify the integrated route, local production build, desktop and 320 px layout, button/keyboard behavior, numerical DOM witnesses, finite motion/reduced-motion, explicit offscreen/hidden resume behavior, and absence of regressions in surrounding dossier content. The model suite establishes local numerical behavior, not rendered layout or accessibility-tool acceptance.
