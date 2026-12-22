# Layer normalization instrument

The closed optional instrument below the hand-assigned transformer is a separate four-coordinate calculation. The transformer above still omits normalization; its forward computation and predictions do not change. Wave 66 deepens the wave-49 panel along the same existing path, without a new lesson or menu.

## The missing mechanism

The old panel could shift or scale all four inputs together, but could not show how one coordinate changes the other normalized coordinates. The current entry compares two actual inputs: the original, and an authored addition to A only or to all four. Four paired input cards identify precisely which numbers changed. Both complete inputs independently supply their own shared mean and divisor, then pass through the same optional gain and bias.

The default original input is [-1, 1, 3, 5]. Adding 2 to A gives [1, 1, 3, 5]. The mean changes 2 → 2.5, variance 5 → 2.75, and divisor √5.00001 → √2.75001. B's input remains 1, while its normalized coordinate changes approximately −0.4472 → −0.9045. Changing the edit to all four moves the mean by 2 but leaves every centered, normalized and final coordinate exactly unchanged. The legal controls use integers and quarter steps, so the shared-shift equality also holds exactly in this implementation's binary arithmetic.

## What the instrument shows

Original rings and edited diamonds share a quantitative signed axis and a visible displacement segment. Four actual stages compare input, centered, normalized and final coordinates. The input/centered axis stays fixed at ±14 across all settings; normalized/final stages use an explicitly labeled closer ±4 view. This scale change is disclosed beside the plot. The diagram uses HTML labels at fixed CSS font sizes, including on phones. Paired source inputs and both cases' mean/divisor remain beside the current stage.

A single addition slider and A-only/all-four choice are the main controls. Starting offset, spread, flat-input preset and assigned per-coordinate scale/shift stay inside an optional disclosure. Math, a paired B calculation, epsilon and evidence limits remain in a separate optional disclosure. Input spread multiplies [-3, −1, 1, 3]; it is not the standard deviation. The flat preset sets spread and edit amount to zero, so both inputs are equal-coordinate cases. Adding only to A afterwards breaks that equality and recomputes the moments.

Manual Step displays complete, genuinely computed arrays. Watch starts or resumes a finite four-stage trace, with a stable Pause action, rather than interpolated model states. Changes stop the trace and show the new complete result. The actual coordinate plot—not a tall containing panel—is observed for visibility. Going offscreen, hiding the tab or closing the outer disclosure stops playback. Returning does not restart it. Opening synchronizes reduced-motion preference; changing to reduced motion stops playback and shows the complete result. Manual steps remain available, and Show full calculation needs no timer. Markers do not animate between numeric states. Native controls retain keyboard behavior; focused controls have visible outlines. Forced-colors styles distinguish selected choices and both marker shapes.

## Calculation and sources

For each case separately:

- μ = sum(x) / 4
- v = sum((x − μ)²) / 4
- d = √(v + 0.00001)
- nᵢ = (xᵢ − μ) / d
- yᵢ = γᵢ nᵢ + βᵢ

Default γ is [1,1,1,1] and β is [0,0,0,0]. The optional assigned example uses γ = [1,.5,1.5,−1] and β = [0,.5,−.5,0]. Nothing is learned. The normalized variance is v/(v+epsilon), below 1 and zero for equal inputs; positive rescaling is only approximately invariant when epsilon is nonzero. Gain and bias can change final mean and variance. Rounded text does not supply plotted positions or later calculations.

[Ba, Kiros & Hinton, Layer Normalization (2016), §3 and Eq. 3](https://arxiv.org/html/1607.06450v1#S3) was freshly checked on 24 October 2026. It establishes the shared statistics over one example's hidden coordinates and distinguishes them from statistics across examples. The A-only/all-four edit, four-coordinate values and explicit epsilon are authored teaching choices. This experiment does not establish improved training, language ability or safety. [Zhang & Sennrich, RMSNorm (2019)](https://arxiv.org/abs/1910.07467) remains the source for the distinct operation without mean subtraction.

## Current verification and evidence limits

`/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --import tsx --test src/observatory/neural/normalization-model.test.ts` passes five named tests plus the preserved original assertions. Tests independently derive variance using squared pairwise distances, cover all 10,692 combinations of legal controls, check exact all-four shift invariance (including affine output), verify zero-edit/flat cases, check both fixed axis bounds and verify array independence. The default example is separately hand-calculated.

The builder ran no browser, full build, typecheck or Git commands in Dropbox. Root supplies actual browser/reference evidence and performs the isolated release build; a fresh independent critic reviews the result. The current builder receipt is `out/observatory-qa/sixty-sixth/learning-builder.md`. The historical wave-49 browser-tool receipt describes the old component and is not current acceptance evidence. Physical-device, screen-reader and novice-learning acceptance are not claimed.
