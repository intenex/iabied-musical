# Neural Workshop

The `#/learn/<id>` route opens eight linked experiments for a reader starting without a technical background. Each chapter offers plain-language, mechanism, and math/research depth. `NeuralWorkshop({initialId?: string})` defaults to `neuron` for missing or unknown IDs.

## Chapters and actual mechanisms

| Route ID | Instrument | Transfer checkpoint topic |
| --- | --- | --- |
| `neuron` | Adjustable inputs, weights, bias, weighted contribution bars, sigmoid curve, live output, user-started signal trace | signals |
| `network` | Build a hidden layer with 1/2/4/6 neurons; inspect numerical activation, actual signed weight edges, input response map, and hidden weights; compare tanh with affine layers | representations |
| `training` | Real 2–hidden–1 classifier; seeded random weights; train line/XOR with analytic gradients; measured decision regions, losses, activations and gradients | learning |
| `generalization` | Biased or diverse training data; labels always depend on x; distinct held-out data breaks the y shortcut; previous run metrics retained for comparison | generalization |
| `attention` | Explicit QK scores, scaled dot products, temperature, stable softmax, causal mask, inspectable normalized matrix, actual weighted value mixing | attention |
| `transformer` | Numerical two-dimensional residual block; explicit MLP matrices; step/play/pause trace; intervention controls; calculated output logits and token probabilities | representations |
| `superposition` | Pack assigned feature directions into two coordinates; actual linear encode/project/ReLU decode; orthogonal two-feature baseline and interference when more features share the space | interpretability |
| `interventions` | Explicit synthetic causal circuit; corruption, ablation, clean activation patching, irrelevant-channel control, patch strength, measured normalized recovery | evidence |

Checkpoint IDs are `neural-<chapterId>`. They use the shared `LearningCheckpoint` and ask mechanism/transfer questions rather than agreement with a conclusion. The progress agent registered their IDs centrally so lesson visibility does not depend on mounting the component first.

## Boundaries

- Training runs only after a user action, uses no service, is capped at 1,000 updates per run, and can be paused or reset. Each update uses all 64 training examples; 96 distinct held-out examples supply no gradients. No hosted/recurring job, API use, or paid path was added.
- The classifier uses tanh hidden units, sigmoid output, numerically stable binary cross-entropy, and exact analytic backpropagation. Width, hidden nonlinearity, task and training distribution reset weights. Learning rate changes do not reset the run.
- Classifier state stays in module memory across chapter navigation; reloading clears it. The causal scratch prediction also stays in memory and clears on reload. Shared learning progress follows the shared component's storage contract.
- Attention coordinates and transformer weights are invented and disclosed. They demonstrate arithmetic and routing, not learned English. The transformer omits normalization, learned position information, multi-head computation, and training.
- Superposition directions are assigned rather than trained. The toy is neither a sparse autoencoder nor evidence about any specific real model.
- The causal circuit's complete ground truth is assigned. Recovery on a real model would require controls, prompt variation, competing explanations, and attention to intervention baselines/distribution. No claim of complete explanation or model safety follows.
- Animations begin only on explicit Play/Trace, have pause and step controls, and use discrete explanatory stages. No decorative autoplay is present. Reduced-motion styles remove CSS motion. Native sliders, buttons, radios and checkboxes support keyboard use; plotted input probes support arrow keys. Complex phone diagrams have labeled, keyboard-focusable local scrollers; the document itself fits narrow widths.

## Sources checked 21 October 2026

The workshop links original sources and the existing research records without changing the research dataset. Live checks covered the official *Deep Learning* book index and chapter links, Distill's *Building Blocks* and *Activation Atlas*, the original *Attention Is All You Need* arXiv abstract, *Goal Misgeneralization* arXiv abstract, ROME's *Locating and Editing Factual Associations in GPT* arXiv abstract, *Toy Models of Superposition*, the 2021 transformer framework, and 2025 circuit-tracing and attention-QK sources. Several large Transformer Circuits and textbook pages exceeded the web parser's size limit; indexed primary-source excerpts and the official index verified those references. The circuit-tracing methods page was accessible and its explicit approximation, attention-freezing, validation, and scope limitations informed the text. The UI does not claim to exhaustively reproduce these papers.

## Verification

- `npx tsc -p tsconfig.observatory.json --noEmit` passes.
- `node --import tsx --test src/observatory/neural/model.test.ts`: 10 tests cover analytic gradients against central finite differences; real XOR training versus affine limitations; distinct and unmodified held-out points; actual shortcut learning versus diverse training; attention row normalization and masking; specific causal recovery/control effects; superposition additivity and interference; real neuron ablation; transformer contributions and normalized output scores; orthogonal reconstruction.
- Dedicated Playwright **Chromium** (`channel:'chromium'`, `NO_APP_COPY` from `render/browser.ts`) rendered all 8 routes at 1440, 390, and 320 pixels. No page errors or document-width overflow were observed. Mobile visual review led to larger, locally scrollable diagrams and a persistent neuron output readout.
- Browser interaction checks: moving a neuron slider changes arithmetic; explicit trace starts/pauses; hidden-neuron selection and arrow-key probing work; real XOR training at 800 updates reached 100% training / 92% held-out accuracy and losses 0.038 / 0.130; Pause stopped updates; training state survived navigation; biased shortcut training reached 100% training / 60% held-out versus 100% held-out with diverse examples; causal masking blocks future-token routes; changing an attention write changes transformer output probabilities; orthogonal feature reconstruction has zero displayed error while five-feature interference is nonzero; control patch gives 0% recovery, causal patch 100%, and zero-strength patch 0%.
- No `/api/` requests were recorded during those browser interactions. These are local classroom and browser checks, not evidence about frontier-model interpretability or deployment safety.
- Review artifacts are in `/tmp/observatory-neural-review/`: full-page viewport captures, cropped instrument captures, `report.json`, `interactions.json`, and the trained XOR capture. These are temporary QA artifacts, not production assets.

## File map

- `src/observatory/NeuralWorkshop.tsx`: route-level lesson content, depth controls, sources, transfer questions, chapter links.
- `src/observatory/neural/model.ts`: pure numerical functions.
- `src/observatory/neural/model.test.ts`: numerical and causal verification.
- `src/observatory/neural/instruments.tsx`: native controls, prediction maps, network diagram, measured loss plot.
- `src/observatory/neural/learning-demos.tsx`: neuron, network construction, actual training and distribution-shift workbenches.
- `src/observatory/neural/advanced-demos.tsx`: attention, residual block, superposition and intervention workbenches.
- `src/observatory/neural-workshop.css`: scoped responsive instrument styling.

No song, cinema, animation source, research dataset, server, dependency or deployment configuration was changed by this workshop work.

## Independent review and corrections

An independent agent reviewed numerical correctness, controls, source scope, and phone layout. Two valid findings were fixed: changing biased/diverse data now preserves the learner's chosen hidden-layer width, and the transformer explanation explicitly includes both the current and earlier positions in causal self-attention. A browser check selected six neurons and confirmed that switching data retained six. The reviewer subsequently reported no remaining blocking findings and independently checked exact update counts, pause/reset, prior-run comparison, causal-mask changes, specific patch recovery, and 320px math depth without overflow or runtime errors.
