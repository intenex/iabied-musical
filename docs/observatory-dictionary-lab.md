# Dictionary Lab

Dictionary Lab adds actual local sparse feature learning between the assigned-direction superposition example and causal interventions. The public chapter is `/explore/#/learn/dictionary`. It uses no service, new dependency, hosted job, or persistence. The hosted-job cost safety policy was read; no metered execution path or job is added.

## What actually runs

`src/observatory/neural/dictionary-model.ts` creates sparse, nonnegative combinations of six fixed unit directions in three dimensions. Each source is independently present with probability 0.16 and has amplitude in [0.35, 1.15). The data is noiseless. Coupling makes B copy A's presence and amplitude with a controlled probability. At complete coupling, the examples never isolate A and B. Marginals are preserved in the generating distribution, not exactly in the finite sample.

There are 192 deterministic training examples and 96 held-out examples from a distinct random stream. They are synthetic mixture samples, not a language model's activations. Model seeds 21, 27, and 66 change initialization while keeping the generator and examples fixed.

The six-latent ReLU autoencoder computes:

```
z = ReLU(We h + be)
h_hat = D z + bd
L = mean_examples[mean_3_coordinates((h_hat - h)^2) + lambda * sum_6_latents(z)]
```

All 45 scalar parameters receive analytic gradients through this exact computation. The mini-batch size is 32 and the fixed learning rate is 0.055. After each gradient update, each decoder column is projected back to unit norm. This removes the decoder scaling freedom that could undermine the activation penalty. Batches cycle deterministically. There is no momentum, latent revival, learned source label, or semantic naming. Training stops at 2,000 updates; pause and single-step operate on the same model. Resetting a seed reproduces it exactly. Changing penalty, coupling, or seed resets training and retains the immediately preceding measured score for comparison.

## What the display means

The cloud plots all 96 held-out inputs in a chosen x/y, x/z, or y/z projection. The omitted coordinate is labeled. Dot brightness is the selected latent's actual activation. Solid arrows are current decoder directions, not assigned feature arrows. Input selection shows a ring, its reconstructed point, and projected error. Exact input, reconstruction, encoder, decoder, bias, and activation values expose all three coordinates.

Reconstruction MSE averages all three coordinates. Mean active latents counts activations above 0.000001. Inactive means zero such activations in these 96 examples; it does not establish universal inactivity. The learning curve plots the training objective separately from held-out MSE. Neither metric is a semantic interpretation score.

Generator reveal adds dashed source directions and an exhaustive one-to-one assignment maximizing signed cosine similarity in full 3D. A cosine is geometric alignment, not proof of latent identity. Direction matching is separate from fitting the mixtures, and the displayed source strengths permit activation comparisons. At 100% A/B coupling, separating those two sources is underdetermined. Poor matches, seed sensitivity, inactive latents, and reconstruction/sparsity tradeoffs are retained rather than hidden.

The field exercise awards only local interaction checkmarks. It explicitly rejects lower reconstruction error as sufficient evidence that hidden features were recovered. It makes no claim about understanding a language model or human concepts.

## Primary source scope

- [Gao et al., Scaling and evaluating sparse autoencoders (2024), §2.2](https://arxiv.org/html/2406.04093v1#S2.SS2) supplies the baseline ReLU encoder, linear decoder, and reconstruction-plus-L1 objective. This lab independently uses uncentered input, an independent encoder bias, and coordinate-mean squared error. It is not the paper's TopK system or an empirical reproduction.
- [The same paper, §4](https://arxiv.org/html/2406.04093v1#S4) separates reconstruction/sparsity measurements from additional feature quality evaluations. This lab only tests synthetic geometry and activation patterns; it has no downstream language-model evaluation.
- [Elhage et al., Toy Models of Superposition (2022)](https://transformer-circuits.pub/2022/toy_model/index.html) motivates sparse mixtures and the problem of recovering directions from shared dimensions. This lab's generator is assigned; it does not reproduce the paper's training of superposition representations.

These primary sources were inspected before authoring. The arXiv HTML was read directly; the large Transformer Circuits document was retrieved through indexed excerpts from the primary site after direct retrieval exceeded the reader's size limit.

## Verification

Run from the repository with Node available:

```
node --import tsx --test src/observatory/neural/dictionary-model.test.ts
node --import tsx tools/observatory/dictionary-browser-test.ts
```

The browser suite defaults to `http://127.0.0.1:5188/explore/#/learn/dictionary`. `OBSERVATORY_DICTIONARY_URL` can supply a complete alternative URL, or `OBSERVATORY_QA_URL` can supply an explore base. It uses an isolated headless Chromium context and the shared `NO_APP_COPY` launch flag. All `/api/` requests are intercepted before navigation. Reports and screenshots go under `out/observatory-qa/dictionary/`.

The model tests cover every parameter's finite-difference gradient away from ReLU corners, exact reproducibility, unit decoder norms, no input/model mutation, decreasing fixture objective and held-out reconstruction error, finite update limits, real penalty effects including an inactive latent on the evaluation set, seed dependence, declared co-occurrence, exact synthetic reconstruction from known sources, and signed full-3D one-to-one matching. They intentionally do not assert perfect hidden-source recovery.

The browser checks cover real updates and plot changes, deterministic reset, play/pause, selecting latents/examples/projections, generator reveal, reasoning feedback, changes in sparsity under higher penalty, coupling, seed restoration, keyboard interaction, and document fit at 320, 390, 768, and 1440 px. The cloud and pressure control are checked in the same viewport. This is automated local browser evidence, not a physical-device or first-time learner study.

At seed 21, no coupling, 1,200 updates, lambda 0.035: held-out MSE is 0.0177087 (initial 0.114475), with 2.89583 active latents per input and best mean signed direction cosine 0.664528. Increasing lambda to 0.8 at the same seed/update count gives MSE 0.173997, 0.125 active latents per input, and one latent inactive on the measured set. These are finite synthetic examples of the tradeoff, not universal trends or evidence of semantic recovery.

Scope: only the new model, tests, component, style, browser test, and this document belong to this change. Chapter routing and shared progress integration are handled separately. No Git operations are needed for local verification.
