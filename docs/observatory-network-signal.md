# Follow a point through the network

The network chapter now begins with a concrete display task: turn a point's left/right and up/down position into an orange-to-teal color. The amount of teal is the existing model's 0–1 output. It is not confidence, accuracy, or a learned correct answer. The weights are fixed and untrained until the reader enters a later training lesson.

`NetworkSignalStory.tsx` receives NetworkDemo's existing model, point and selected neuron. It introduces five steps: read the position, multiply by weights and add an offset, bend the sum, scale the resulting signal, and combine every contribution before the final bend. Only the currently explained step's working is expanded. Each stage uses `forward` and the stored weights; no separate simulated model supplies the diagram. The first phone view places live coordinate numbers beside the output. The map retains the actual output scale, even when a seeded model produces subtle color differences.

The last step lets the reader leave out one selected hidden contribution, then restore it. The comparison uses `forward(network, x, y, selected)` with the existing ablation argument: it zeros that hidden output for the displayed comparison. It does not change the point, stored model, weights, other hidden outputs, or full-network map. The map visibly identifies itself as the complete network during a comparison. Numeric deltas are percentage points of the display's teal amount.

The original topology, output field, parameter controls, four-corner example and exact math disclosure remain under “Open the full network builder.” The original seed 21, four hidden neurons, input `[0.5,-0.4]`, selected neuron 1, resize/reset behavior and model mathematics are unchanged. No training, checkpoint IDs, sources, providers, jobs, dependency files or storage behavior changed.

The guided trace starts only when requested, supports pause and manual forward/backward steps, stops offscreen or when the document is hidden, and uses manual steps under reduced motion. Changing an input, weight or selected calculation pauses the trace and restores the complete output. Buttons remain native keyboard controls; the dot supports pointer dragging and arrow-key movement.

## Reference and verification

The audit inspected source port 5188 and built port 5195 at 1440×1000 and 390×844, in the network and dictionary chapters. The dictionary's exact rebuilding story already supplied a concrete object to follow. The remaining network gap was the number of undefined concepts introduced before the reader had a named task.

An actual Step interaction on [TensorFlow Playground](https://playground.tensorflow.org/) advanced epoch 0 to 1 and updated its numeric losses and linked network views. Its linked response maps and weighted routes informed this change's consistent representations. Its dense expert controls remain a reference for the optional builder; no reference assets or implementation were copied.

Run the manual local suites against an existing server:

```sh
node node_modules/tsx/dist/cli.mjs tools/observatory/network-signal-browser-test.ts
node node_modules/tsx/dist/cli.mjs tools/observatory/network-builder-browser-test.ts
node node_modules/tsx/dist/cli.mjs tools/observatory/network-topology-browser-test.ts
```

All suites support `OBSERVATORY_QA_URL` and `OBSERVATORY_QA_OUT`. They launch isolated Chromium with `NO_APP_COPY`, block API requests, cross-origin traffic and non-GET requests, and close their browsers in `finally`. They do not start servers or use the user's browser profile.

The new suite covers all five exact calculations, pointer/keyboard coordinates, every contribution's omission and restoration, hidden-width changes, six accessible calculation targets, straight-mode explanation, reduced-motion steps, animation pause/offscreen stop and unchanged local storage at 1440, 768, 390 and 320 widths. The legacy builder retains all 84 native parameter cases; the topology suite retains all widths, node/route/tile checks and animation checks. Each legacy suite now opens the expert disclosure before exercising it.

Rapid native key testing exposed a maximum-update-depth error from the topology resetting already-idle trace state on every model change. The one-line guard now updates only non-idle state. The original failing diagnostic is retained as `out/observatory-qa/twentysixth-neural-audit/topology/failure-rapid-before-idle-guard.json`. The full topology suite subsequently passed with no page errors. Scoped `tsconfig.observatory.json` verification also passed.

All evidence is local browser/synthetic-model evidence. This document does not establish deployment or physical-device results. Audit pixels, reports and review evidence are retained in `out/observatory-qa/twentysixth-neural-audit/`.
