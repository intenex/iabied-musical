# Activation surgery: intervene in a model you trained

`ActivationPatchDemo({ model, updates })` resumes the existing Text Loop model after its eight tanh activations. It does not train an additional model. The parent opens it under **Try activation surgery**, pauses training and clones the visible model. Further training or resetting above leaves this experiment fixed. **Capture current weights** pauses and explicitly replaces the snapshot and clears the intervention.

The visitor compares two selectable two-token contexts. The donor supplies hidden values; the recipient receives the edit. Both original predictions remain visible. Each of the eight selectable circuit rows shows its actual donor, recipient and edited activation, with a common −1 to +1 bar scale. The circuit terminates in the edited next-token prediction. The control panel separately compares a selected token’s original, edited and donor probability, so a change in the winning token is distinguishable from a change in its probability.

Copying and erasure are separate methods. A strength slider interpolates continuously between the recipient value and the donor value, or zero. **Copy all 8**, **Clear selection** and **Reset** expose the useful endpoint controls. A manual optional prediction asks whether the full output distribution will move toward the donor. It awards no score; visiting, predicting and operating this instrument write no learning records. Exact contributions, all output probabilities and sources remain optional disclosures.

## Actual local calculation

The caller supplies the Text Loop’s existing weights: 13 two-coordinate embedding rows, eight tanh units with four inputs each, and twelve eligible outputs plus the context-only start marker. Donor and recipient are computed with the same `textForward` function as the trained instrument above.

For a selected hidden coordinate j:

```
edited_h[j] = (1 − strength) × recipient_h[j] + strength × target_h[j]
target_h[j] = donor_h[j]  (copy)
target_h[j] = 0           (erase)
```

Unselected values remain exactly equal to the recipient’s values. The implementation preserves exact zero/full-strength endpoints and the same-value control, avoiding interpolation rounding at those controls. Copying all eight at strength one exactly reproduces the donor’s hidden state, logits and probabilities. This is required by the architecture: the readout receives only those eight values and unchanged output weights. It does not show that any single coordinate represents the donor’s words.

The readout recalculates all output logits and a stable log-softmax using the same summation order as `textForward`. The start marker remains excluded from outputs. Hidden vectors and parameters are copied or read without mutating the caller’s model, contexts, selection or activation inputs.

The optional contribution table shows `output_weight[token,j] × (edited_h[j] − recipient_h[j])` for every coordinate. Its sum equals the actual change in that token’s logit, up to floating-point summation error. Output biases are fixed. Probability changes also depend on competing logits; they are not additive neuron contributions.

The optional whole-distribution measure is total variation distance from the donor: `½ Σ |p[token] − donor_p[token]|`. Zero means identical distributions; one is the maximum possible distance. This avoids a recovery ratio with an unstable or zero baseline denominator. The direct probability comparison answers a different question, and neither is labeled an explanation-quality score. A partial intervention can move in either direction. Values in the view are rounded; the computation uses full JavaScript numeric precision.

## Research and claim boundaries

Primary sources checked on 21 October 2026:

- [Meng et al. (2022), Locating and Editing Factual Associations](https://rome.baulab.info/): the authors’ causal-tracing explanation describes corrupting runs and restoring hidden states to investigate effects on factual predictions. Their separate weight-editing method is not implemented in this instrument.
- [Zhang and Nanda (2024), Towards Best Practices of Activation Patching in Language Models: Metrics and Methods](https://arxiv.org/abs/2309.16042): evaluation metrics and corruption choices can yield different localization results. The view exposes both selected-token probability changes and a whole-distribution distance, with their distinct meanings.

The instrument links the existing **Discover features** chapter and the assigned interventions circuit/debate. A successful patch establishes the effect of a specified intervention in this small model and context. It does not uniquely identify a semantic concept, a necessary path, a complete mechanism, broad language generalization or safety. Hybrid hidden states may be unlike those reached during training. The single-layer, two-token model is a classroom calculation, not a reproduction of transformer-scale tracing studies.

## Verification

Six deterministic tests in `src/observatory/neural/activation-patch-model.test.ts` cover independent trained-forward recomputation, exact all/none/zero-strength endpoints, partial interpolation, erasure, duplicate selection, same-context controls, start padding, extreme finite logits, immutability, exact contribution sums and invalid inputs. The reference test independently loops over embeddings, hidden weights and output weights and computes a separate normalizer. It does not use the patch helper to derive its expected numbers.

The actual-route browser script is `tools/observatory/activation-patch-browser-test.ts`. It defaults to `http://127.0.0.1:5188/explore/#/learn/text-loop`; `ACTIVATION_PATCH_QA_URL` selects another local preview. It uses isolated Playwright Chromium, the shared `NO_APP_COPY` flag, reduced motion and blocked API endpoints. It trains the existing model, opens the integration entry, checks pause and frozen snapshots, compares rendered probabilities with the pure computation for copy/erase/interpolation controls, and checks keyboard input, reset, context changes, explicit recapture, exact tables, source links and horizontal fit at 1440, 768, 390 and 320 pixels. Essential graph text is checked at 11 pixels or larger; visible buttons, selects and sliders are at least 44 pixels tall. Actual screenshots are inspected separately from these structural assertions.

Run with the repository’s Node 22 runtime:

```
node --import tsx --test src/observatory/neural/activation-patch-model.test.ts
node --import tsx tools/observatory/activation-patch-browser-test.ts
node node_modules/typescript/bin/tsc -p tsconfig.observatory.json --noEmit
```

Local results and screenshots are written to ignored `out/observatory-qa/activation-patch/`. These checks establish local arithmetic and interaction behavior. They do not establish production deployment, independent novice comprehension, exhaustive accessibility acceptance or educational efficacy. No dependency, provider, API, hosted job or deployment configuration is part of this instrument.
