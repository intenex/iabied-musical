# Network builder: causal instrument and output field

`NetworkDemo.tsx` replaces the chapter-2 instrument, through the existing `learning-demos.tsx` re-export. It uses the unchanged `model.ts` numerical model. Training, shared instruments, other chapters, and chapter checkpoints are outside this change.

The initial state is the original seeded network: `createNetwork(4,21,false)`, input `[0.5,-0.4]`, selected hidden neuron 1. Hidden sizes remain 1, 2, 4 and 6. Changing size resets the weights using seed 21 and preserves the current hidden-bend choice. Input sliders remain −1 to +1; incoming weights remain −4 to +4, with step 0.05. The new hidden-bias, outgoing-weight and output-bias controls use −4 to +4. Reset restores the complete initial setup.

The primary instrument shows the selected hidden sum, actual tanh or straight activation, its signed outgoing contribution `h[j] × v[j]`, the remaining contributions plus output bias, the resulting total score, and the actual sigmoid output. The output field uses every hidden neuron. This makes the negative-outgoing-weight case observable: raising a hidden activation can lower the final output.

The main map supports pointer dragging and arrow-key input changes. Its heat field samples the actual model at a 32 × 32 grid. The white contour interpolates the zero output score, which corresponds to sigmoid output 0.5. The disclosed response map uses the same input and isolates the selected hidden activation. Its colors clamp outside −1 to +1 when the hidden bend is disabled. Both maps cover the closed input square [−1,+1]². Percentage readouts are model outputs, not measured or calibrated confidence.

The optional four-corner example is explicitly hand-assigned, never trained:

```json
{"w":[[3,3],[-3,-3]],"b":[-3,-3],"v":[3,3],"c":3,"linear":false}
```

Its output exceeds 0.9 at (−1,−1) and (+1,+1), and is below 0.1 at the other two corners. This demonstrates a classification of those four points. It does not claim to represent the complete continuous XOR quadrants. With these same weights and hidden bends disabled, the score is exactly −15 everywhere: `3(3x+3y−3) + 3(−3x−3y−3) + 3`. Switching the bend therefore visibly collapses the two corner regions. The exact stored weights and the contribution of every route are available in the disclosure.

## Local verification

Run against an already running development server:

```sh
node node_modules/tsx/dist/cli.mjs tools/observatory/network-builder-browser-test.ts
```

The harness defaults to `http://127.0.0.1:5188/explore/#/learn/network`. `OBSERVATORY_QA_URL` can select an existing preview or production origin. `OBSERVATORY_QA_OUT` changes the output folder; the default is `out/observatory-qa/thirteenth-network-build/`.

It launches isolated Chromium with the repository's `NO_APP_COPY` safeguard and closes it in `finally`. It blocks cross-origin traffic, `/api/` requests and every non-GET request. It neither starts a server nor opens the user's browser.

The verified cases cover 1440, 768, 390 and 320 CSS-pixel viewports; 84 native slider boundary/step cases; model-to-readout agreement; the negative outgoing-weight case; map keyboard and drag input; every hidden width and hidden-neuron selection; seeded width resets; bend preservation; the exact four-corner example and its straight collapse; disclosure and reset; and unchanged local storage. The complete mechanism, primary map and native slider fit within the initial 844px-tall phone viewport. No page errors or prohibited requests occurred.

Scoped Observatory TypeScript verification passed. The full repository TypeScript command remains blocked by existing conflicted cinema copies and `look-approved.ts` export mismatches, outside this change. Browser evidence is local/synthetic; it does not establish deployment, physical-device or user-study results.

Independent review (`spectral_design_gauntlet`) inspected fresh pixels at all four widths and exercised native outgoing-weight Home/End, signed math, map arrows, hidden-neuron selection, straight-activation collapse and the disclosure. No blocking findings remained. Its optional 320px microtype finding was addressed with stacked 9px coordinate readouts and larger sum/contribution labels; a fresh 320px inspection confirmed readability and retained first-viewport visibility.
