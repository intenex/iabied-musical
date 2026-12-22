# Interpretability reply lab — evidence and scope

## Primary sources

- Wu, Geiger, Huang, Arora, Icard, Potts and Goodman, *A Reply to Makelov et al. (2023)’s “Interpretability Illusion” Arguments*, arXiv:2401.12631v1, 23 January 2024. [§2: intervention and diagnostic](https://arxiv.org/html/2401.12631v1#S2), [§3.1: toy network](https://arxiv.org/html/2401.12631v1#S3.SS1), [§3.2: H3 counterexample, equations 13–15](https://arxiv.org/html/2401.12631v1#S3.SS2), [§3.3: the authors’ interpretation](https://arxiv.org/html/2401.12631v1#S3.SS3).
- Makelov, Lange and Nanda, *Is This the Subspace You Are Looking for? An Interpretability Illusion for Subspace Activation Patching*, arXiv:2311.17030v2, 6 December 2023. [§3.1: unit-direction patching](https://arxiv.org/html/2311.17030v2#S3.SS1), [§3.3: original mixed-route toy](https://arxiv.org/html/2311.17030v2#S3.SS3), [§3.4: diagnostic](https://arxiv.org/html/2311.17030v2#S3.SS4), [§8: discussion and limitations](https://arxiv.org/html/2311.17030v2#S8).

Both papers were read before implementation. The existing PatchingIllusionLab was inspected to keep this lab distinct: that lab compares a direct H3 patch with an H1/H2 mixed route; this lab examines the reply’s direct H3 direction under a row/null decomposition.

## Independently checked arithmetic

Use base input x, donor d and Δ = d − x. The exact linear network is

```
h(x) = [x, 0, x]
W = [0, 2, 1]
output(h) = h · W = x
v = [0, 0, 1]             (the ordinary H3 route)
patch(h, donor, q) = h + ((h(d) − h(x)) · q)q
```

Project v onto the line spanned by W, independently of the paper’s displayed nullspace basis:

```
r = ((v · W)/(W · W))W = (1/5)[0, 2, 1] = [0, .4, .2]
n = v − r = [0, −.4, .8]
r + n = v
r · n = 0
‖r‖² = .2; ‖n‖² = .8
r · W = 1; n · W = 2(−.4) + .8 = 0
```

The null component’s **direct output contributions cancel**. That does not force its reading of a donor difference to be zero:

```
(h(d) − h(x)) · r = .2Δ
(h(d) − h(x)) · n = .8Δ
```

The full v patch reads Δ and writes Δ entirely to H3:

```
hidden(full) = [x, 0, d]
contributions(full) = [0, 0, d]
output(full) = d
```

The reply’s §3.2 numerical comparison uses r at its projected length, **without normalizing it**, in the same algebraic update:

```
hidden(row, published size) = [x, .08Δ, x + .04Δ]
contributions(row, published size) = [0, .16Δ, x + .04Δ]
output(row, published size) = x + .2Δ
full-minus-row output gap = .8Δ
cross term = ((h(d) − h(x)) · n)(r · W) = .8Δ
```

At x = 1, d = 5, this gives hidden values [1, 0, 5] versus [1, .32, 1.16], contributions [0, 0, 5] versus [0, .64, 1.16], outputs 5 versus 1.8 and gap 3.2. The implementation derives these from vectors and dot products, rather than hardcoding the output examples.

## Normalization caveat

Equation 1’s orthogonal-projection interpretation assumes a unit direction. A projected component of a unit direction need not have unit length. The paper’s displayed calculation and its footnote about normalized controls should not be silently combined.

The lab makes normalization a visible, initially unchecked control. Unit-normalizing the row component gives q = r / √.2, so using q in the patch update multiplies the unnormalized change by 1/.2 = 5:

```
hidden(row, unit length) = [x, .4Δ, x + .2Δ]
contributions(row, unit length) = [0, .8Δ, x + .2Δ]
output(row, unit length) = x + Δ = d
full-minus-row output gap = 0 (up to floating-point roundoff)
```

Thus at x = 1, d = 5, the unit-length row patch has hidden values [1, 1.6, 1.8], contributions [0, 3.2, 1.8] and output 5. Its output agrees with the H3 patch even though its internal values and contributions differ. This independent calculation does **not** reproduce the reply footnote’s suggestion of a larger output gap for a normalized row direction in this scalar toy. No claim is made about a separate original-code experiment, downstream nonlinear readout, or real-language-model metric.

The decomposition diagram always shows the original v = r + n. Enabling the unit-length comparison does not silently replace r in that diagram or relabel the raw cross term as the normalized gap.

## Interaction and motion contract

- Unsaved React state only; no learner persistence, network requests, provider calls, dependency changes or hosted jobs.
- Base/donor sliders cover integer values −4 through 6. Presets include the published pair, reversed pair and identical-input control. Any input or convention change ends the trace and shows the completed new calculation.
- Input controls sit directly above paired network diagrams. Each shows three labeled hidden-value nodes, ×0/×2/×1 weight gates, signed branch contributions and a collecting output node. H1 has a visible zero gate and stopped route. An optional exact-arithmetic disclosure contains the shared hidden-value × weight table.
- A separate view reveals the original H3 direction’s row/null decomposition in an explicitly labeled H2/H3 plane, its vector sum, the canceling null readout and the distinct readings of the donor difference.
- The arithmetic trace is user-triggered and finite (5.6 seconds). Five legs follow reading the difference, weighting H1, weighting H2, weighting H3 and adding output contributions. Numeric pulses carry the actual hidden value to its weight gate and the weighted contribution toward the output along the matching straight or quadratic branch. H1 stops at ×0. Nodes, gates and final collection highlight the corresponding arithmetic. Displayed results stay fixed; the trace does not imply evolving intermediate answers.
- While a branch has a numeric pulse, only that branch’s fixed contribution label and background are omitted, preventing overlapping number remnants. They return on the next leg or completion. Reduced-motion steps retain all fixed labels because no pulse is rendered. Identical-input split copy explicitly says there is no difference to read.
- Pause freezes progress; resume continues from that progress. Next step works without animation. Reduced-motion mode uses manual steps. Intersection and document-visibility guards cancel the animation when offscreen or hidden; returning does not silently resume it. Effects remove listeners, observer and animation frame on cleanup.
- Explanations use native buttons, ranges, checkbox, table, details and descriptive SVG title/description. Color is accompanied by labels. Every control has a visible keyboard focus treatment. Status text changes by arithmetic leg, not by frame.

## Verification performed in source scope

The focused model suite was run with the pinned runtime, with no builds, Git operations or typecheck in Dropbox:

```
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types --test src/observatory/interpretability-reply-model.test.ts
```

Result: 7 tests passed, 0 failed. Tests check the published example; vector orthogonality and canceling readout; all 121 offered base/donor pairs under both conventions; direct, raw-row, normalized-row, gap and cross-term identities; signed/reversed/equal/negative controls; finite five-leg trace behavior; invalid and overflowing inputs; and number-label formatting.

No browser acceptance is claimed by this source implementation record. Integration, typecheck, isolated build and rendered acceptance belong to the release integration pass.

## Rendered acceptance plan

1. At desktop and 320px viewport width, verify input controls and both network output nodes remain together, without horizontal overflow. Inspect actual host sizing, branch/weight/value labels, optional table labels, geometry labels and native details expansion.
2. Start at 1 → 5: verify outputs 5 / 1.8, gap 3.2, and table hidden/contribution arithmetic. Check normalization: outputs 5 / 5, gap 0, row H2 contribution 3.2 and H3 contribution 1.8.
3. Reverse inputs: raw outputs 1 / 4.2, gap −3.2; equal inputs: both 3 and a clear uninformative-test explanation. Move each slider, including negative values, with pointer and keyboard.
4. Open the split view with either normalization setting. Verify original vector labels stay [0, .4, .2] and [0, −.4, .8], H2 components cancel, and the unit-length note remains explicit when selected.
5. Run, pause and resume the trace; verify numeric pulses follow the real hidden-value → weight gate → contribution → output geometry, H1 stops at ×0, output collection highlights and the trace ends. The pulsing branch’s fixed contribution label/background must be absent while its pulse exists, then return on leg change/completion; other branches stay labeled. Next step from complete restarts the manual sequence. Change an input during playback and verify the new calculation is complete and stopped.
6. While playing, scroll the instrument offscreen and hide the document; verify progress stops and returning requires user resume. Enable reduced motion; verify static step progression, no moving cue, and useful captions. Exercise keyboard focus, status announcements and forced colors.
7. Follow the three primary-source links and confirm versioned section destinations. Verify the main scope text, published-size default and normalization caveat remain discoverable.

## Storage and retention

This source work adds only the component, model, focused tests, scoped stylesheet and this evidence document. Tests create no output tree. No downloads, build directories, caches, screenshots or disposable scripts were created by this implementation pass; no deletion is necessary within these five owned paths. Required source and verification evidence are retained. Release integration owns its isolated build/browser artifacts and their final cleanup.
