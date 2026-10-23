# Testing one transformer neuron

At `/explore/#/learn/transformer`, station 04 already exposed the arithmetic of the two actual MLP neurons. It allowed inspection and whole-MLP scaling, but could not test one neuron's downstream effect in that same block. The optional **Test h1/h2 · what if it sends zero?** panel now makes that connection.

## Mechanism and boundaries

The panel receives the current mixed stream and MLP gain from the existing station. It sets exactly one post-ReLU hidden activation to zero, preserves its peer, then recomputes the MLP write, residual addition, four output logits and softmax. It compares that result with the unchanged calculation under the same current controls. The main transformer preview remains the unchanged run. Selecting another neuron starts a fresh, closed comparison. Closing and reopening the same comparison preserves it.

The visual route follows activation → selected neuron's signed write → other write plus incoming stream → next-token probabilities. The stream's signed change is printed. Paired probability bars share a 0–100% scale, with changes in percentage points. The original hidden activation and all weights remain available in the existing inspector; the copy in this panel is the only intervention.

The block is hand-assigned and untrained. Zero is an explicit intervention baseline, not a claim about a neutral state in trained models. Removing a neuron here tests a local causal effect; it does not identify its meaning, establish necessity across contexts, or explain a trained language model. No weights, training, chapter routing, checkpoint, progress, data, provider, dependencies or jobs change.

## Trace and interaction

**Make h send zero** starts a bounded four-stage trace. A stage advances every 1.2 seconds; the trace stops at the comparison after three advances. It highlights the current calculation and moves a light along the relevant connection. Probability beams transition to their actual final widths. All printed values are explicitly the complete-result preview throughout; the animation does not fabricate interpolated arithmetic.

Pause/resume, replay and manual Next part remain available. Closing the disclosure, leaving the viewport, hiding the document, changing upstream input/gain or unmounting stops the timer. No trace starts on mount. With reduced motion, automatic tracing is disabled and manual stages remain; CSS transitions and keyframes are removed. Restoration returns keyboard focus to the Make h send zero button. The native disclosure ignores bubbled toggle events from potential nested details.

## Reference inspection

The existing built learning route at port 5195 was inspected through CUA, including transformer station 04 and the separate causal-intervention chapter. [Transformer Explainer](https://poloclub.github.io/transformer-explainer/) was operated directly: clicking MLP highlighted its architectural path and opened explanation 13/20. Its connected view informed the aligned causal route. This panel retains the workshop's explicit two-coordinate toy and does not claim to reproduce that reference's GPT-2 computation.

## Verification on 23 October 2026

- Node 22.23.0: nine tests pass across the new intervention helper and existing MLP helper. The unchanged comparison is exactly equal to `transformerTrace` for all 6,724 current control combinations and both neuron choices (13,448 comparisons). Independent arithmetic tests check preserved input/peer, residual addition, removed signed contribution, normalized distributions, probability redistribution, inactive-neuron and zero-gain controls, and invalid input rejection.
- Source port 5188 was operated through CUA at an actual **1465 × 806** viewport. The document width remained 1465 px. All five panel action/disclosure targets measured 44 px high.
- Object query, gains 1/1, residual retained: removing h1 changes `opens` from 68.352056% to 58.255650% (−10.096406 percentage points). Removing inactive h2 leaves all probabilities identical.
- Color query, attention gain 1, MLP gain 2: h2 activates to approximately 0.053; zeroing it changes `opens` from 43.360113% to 44.856396% and `blue` from 19.477175% to 18.268910%.
- Keyboard Home on MLP gain produces zero deltas with an active h1. Enter operates manual stepping and restoration, with focus returned to the primary action. The trace was observed at stage 0 while playing and stage 3 stopped; Pause froze stage 0, Next advanced to stage 1 without playing, and scrolling the panel out of view paused it. Closing/reopening retained the selected neuron and intervention without restarting playback.
- Desktop screenshots were inspected in the CUA tool transcript. No screenshot file is claimed. A compact receipt and TAP result are retained at `out/observatory-qa/fifty-seventh-neural/`.

The Chrome session's console included extension-provider errors and an existing access-to-storage context error during initial page loads. It is not described as a clean-console session. No instrument crash was observed. Mobile rendering, live reduced-motion emulation, and the isolated full build are left to the root's coordinated integration check; the reduced-motion behavior above is source inspection until independently exercised.

## Owned files and storage

Implementation is confined to `TransformerMlpCircuit.tsx`, `TransformerNeuronTest.tsx`, `transformer-neuron-test-model.ts`, `transformer-neuron-test-model.test.ts`, and `transformer-neuron-test.css`, plus this document. The existing block/model source and main landing/musical files are untouched by this change. No build tree, dependency copy, runner, download, or other disposable output was created in the project. Only the small final QA receipt and test log are retained. The root owns isolated release building, independent review and whole-project cleanup.
