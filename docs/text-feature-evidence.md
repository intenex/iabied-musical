# Learned pieces inside the trained text model

This optional continuation opens inside **Watch attention write a sentence** in the Transformer lesson. It connects the learner's actual local attention text checkpoint to a second trained sparse autoencoder (SAE). It does not use the Dictionary lesson's synthetic three-dimensional generator or import its proposed feature meanings.

## What the learner can do

The default three stations follow one prefix: inspect twelve numbers carried by the trained word model; train and select small learned pieces; compare actual next-word predictions after reconstruction and a controlled feature edit. The words, learned strengths, reconstruction and probabilities all come from numerical models. Feature numbers are identifiers, with no supplied semantic labels.

**Take a frozen copy** explicitly clones the current word-model parameters and metadata. The copy records its training-update count. Fitting the microscope never changes that copy. Closing and reopening retains the copy and SAE state; the original word model can be trained again while the microscope is closed. If the original update count changes, reopening explicitly identifies the older copy. **Take a new copy** discards the earlier SAE run and captures the current model/input. **Reset pieces** restarts only the SAE on the same copy. Parent word-model training/reset controls are disabled while this continuation is open.

Both model and SAE state remain in tab memory and clear on reload. No provider, network call, saved model, dependency, background job or hosted job was added.

## Numerical contract

- The existing word model has two attention-only blocks, twelve residual coordinates, twelve tokens and 1,560 learned parameters. The microscope captures the final position's post-block-2 residual for every fitting prefix.
- The existing 72 training prefix/target rows contain **38 distinct input prefixes**. Repeated prefixes are fitted once, even when their next targets differ. SAE fitting never sees next targets.
- Of the unique prefixes in the held-out sentences, **12 also occur in fitting**; they are excluded from the microscope's new-prefix menu. The remaining **12 unique prefixes** are absent from both the word-model training inputs and SAE fitting inputs. The same vocabulary and related sentence patterns still overlap. Once explored, this finite set is not an untouched confirmation set.
- Center each coordinate using only the 38 fitting residuals. A single scalar is the root mean square of all centered fitting coordinates, floored at `1e-6`. Normalize inputs with this fixed center/scale, and undo it before inserting a reconstructed vector into the word model. This is a classroom preprocessing choice, rather than a reproduction of the paper's exact preprocessing.
- The SAE is **12 → 18 → 12**, with 462 parameters: encoder matrix/bias, decoder directions/bias. Its hidden strengths use ReLU. Its objective is mean coordinate squared error plus `0.004 × sum(strengths)`, averaged across the 38 inputs.
- Full-batch Adam uses rate `.015`, coefficients `.9/.999`, epsilon `1e-8`, and gradient-norm clipping at 1. Decoder columns are projected to unit length after each update. Analytic gradients are derivatives of the unprojected objective; normalization is a separate step.
- A click requests 100 updates, yielding after chunks of at most 10. Each reset is capped at 1,200. Pause, closing either continuation, hiding the page, leaving view, and unmounting cancel scheduled work. Training never resumes automatically.

The default display reports reconstruction RMSE in the word model's coordinates. Optional detail separately reports standardized fitting MSE, the penalized fitting objective, active piece count, downstream KL in nats, and total variation. These are different quantities.

## Three actual forward passes

For a selected prefix, compute original residual `h`, strengths `z` and reconstruction `hhat`. Let the leftover error be `e = h − hhat`. All three predictions use the same frozen model and its existing `sequenceForward(..., {patchResidual: ...})` path at block 2's last position:

1. Original: the model's unchanged residual `h`.
2. Rebuilt: substitute `hhat`, discarding the error `e`.
3. Controlled edit: substitute `h − amount × scale × z[j] × D[j]`. This equals the reconstruction with the selected contribution reduced, plus the **unchanged** leftover error.

Thus reconstruction damage and piece-removal effects are visible separately. At removal amount zero, the edited residual and output distribution equal the original exactly. A quiet piece also produces no edit. A partial-removal slider, complete probability table and vector addition are optional.

Top activating receipts are computed on all 38 fitting prefixes for the currently selected piece and sorted by actual strength. They help form a hypothesis; they are not a semantic answer key or independent validation. Selecting another piece supplies a comparison, but its activity and magnitude need not match the first.

## Source scope

[Gao et al. (2024), §2.2](https://arxiv.org/html/2406.04093v1#S2.SS2) provides the ReLU reconstruction-plus-L1 baseline. [§4.1](https://arxiv.org/html/2406.04093v1#S4.SS1) evaluates downstream predictions after substituting reconstructions. [§4.5](https://arxiv.org/html/2406.04093v1#S4.SS5) studies downstream effects of individual latent ablations. Primary HTML was read on 24 October 2026.

Those references motivate the distinctions and tests. This finite corpus, architecture, full-batch training, feature count and error-retaining edit are original classroom choices. The experiment does not reproduce the paper's TopK/large-model measurements. Since this SAE is fitted immediately before the word readout, its effects establish only local next-token readout behavior. Reconstruction and one successful intervention do not identify a complete semantic feature, a whole-model circuit, language understanding or safety.

## Verification and ownership

Focused command, using the existing installed Node 22.23.0:

```sh
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types --test src/observatory/neural/text-feature-model.test.ts
```

**Six tests passed**, including all 462 SAE coordinates checked with central finite differences, complete prefix deduplication/split exclusion, detached snapshot parameters/metadata, deterministic optimization, unchanged prior run/model/data, unit decoder directions, update/cancellation caps, actual patched probabilities, exact zero-strength and quiet-feature identities, preservation of the error vector, and the final-readout logit identity.

In the deterministic fixture (word model: seed 73, 400 updates), 100 SAE updates changed fitting standardized MSE from approximately `0.738231` to `0.003019`, and fitting physical RMSE from `2.59525` to `0.16597`. This is a local fixture result, not a convergence guarantee for every captured checkpoint. Tests assert genuine improvement without requiring perfect reconstruction or a named feature.

Implementation files: `neural/text-feature-model.ts`, `neural/text-feature-model.test.ts`, `neural/TextFeatureLab.tsx`, `neural/text-feature.css`, with a narrow lazy continuation in `neural/AttentionTextLab.tsx`. Existing numerical sequence/text/dictionary models are unchanged.

React checklist applied: on-demand module load; memoized derived computations; explicit event-driven capture/reset; no automatic training; native buttons/select/range/details; textual/vector descriptions and all-token probability table; scoped responsive CSS with 14px explanatory copy on phones. No build, typecheck or browser was run by the implementation agent. Independent numerical and browser review remain with the parent task. No generated output or temporary files were retained by this implementation.
