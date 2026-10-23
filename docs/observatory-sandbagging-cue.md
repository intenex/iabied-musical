# Sandbagging: inspect the training recipe

The sandbagging dossier previously shared the generic evaluation illustration. Its new instrument exposes the specific intervention in van der Weij et al., *AI Sandbagging*, [v4 §4.2](https://arxiv.org/html/2406.07358v4#S4.SS2): synthetic targeted questions have two training copies, with different answer targets depending on a password. General questions have correct targets and no password. The source was checked on 23 October 2026, including the actual primary HTML and Figure 5.

The question, triangle, answer 3, wrong answer 5 and visible key are authored harmless stand-ins. The animation constructs training labels; it does not run a trained model, predict a held-out response, or claim to show a circuit. A moving answer follows the selected route, and its value changes at the label-assignment point. Changing the topic or cue restarts the finite replay under ordinary motion. The general condition disables the password because that training condition was not used in the reported recipe. The three conditions remain visible together below the instrument.

The separate second section describes held-out testing on real WMDP/MMLU with the trained Mistral 7b. It links [Figure 5](https://arxiv.org/html/2406.07358v4#S4.F5) without manufacturing exact rates from image pixels or treating individual schematic examples as measurements. The expanded method preserves filtering on initially correct questions, the 3,347-question dataset, training/validation split, five-seed uncertainty, smaller effect for Llama 3 8b, and the limits of elicited multiple-choice behavior.

The builder operated Seeing Theory’s [conditional probability](https://seeing-theory.brown.edu/compound-probability/index.html#section3) Universe→A selection and inspected its changing geometry. The transferable lesson was to keep the selected condition beside a concrete moving object and its consequence. The resulting instrument has a different purpose and does not simulate conditional probabilities. The integrated local dossier was also opened and its password checkbox operated in the user-facing Chrome surface.

## Verification

Use the installed Node 22 runtime and existing dependencies; no download or full build is needed for this scope:

```sh
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types --test src/observatory/sandbagging-cue-model.test.ts
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types tools/observatory/fifty-fifth-research-browser-test.ts
```

The browser script accepts `OBSERVATORY_QA_URL` for an existing explore base and `SANDBAGGING_QA_OUT` for a task-owned output directory. It does not start a server or build the shared Dropbox checkout. It creates isolated browser storage, uses Chromium with `NO_APP_COPY`, permits local GET/HEAD only, blocks inference and external requests, and closes context/browser in `finally`.

Three model tests pass: the source recipe, independently specified intermediate/end coordinates, and continuous/clamped replay behavior. Five browser groups pass on source port 5188:

- All three recipe conditions, concrete target value, disabled general/password condition and authored-label boundaries.
- 320/390/1440 at ordinary and reduced motion; no page overflow, minimum text sizes, and control/result visible in the same 844px viewport after revealing the instrument.
- Keyboard cue control, manual steps and functional reduced-motion reset/next controls.
- Actual moving SVG transform, paused geometry, finite completion, actual offscreen stop, and simulated hidden-document stop.
- Held-out/source separation, exact source href, method details, visible forced-color marks, no page errors or blocked requests, and unchanged browser storage.

Compact evidence is retained in `out/observatory-qa/fifty-fifth-research/`: three instrument captures, one paused intermediate frame, one forced-color capture and `results.json`. These are local Chromium/emulated-viewport observations. They do not establish physical-device, screen-reader or novice-learning acceptance. External navigation is intentionally blocked by the suite; the primary source was read independently in Chrome and via retrieval. Root owns isolated full-build and final integration verification. Fresh independent review follows the builder’s checks.

## Storage

No dependencies, cache copies, downloads, generated build trees or temporary harnesses were created. The five task-owned screenshots and compact JSON are the sufficient diagnostic set and are retained for current review; failed attempts overwrote these same paths rather than leaving parallel output trees. No eligible disposable intermediate remains in the task-owned output directory. Parent-session cleanup is responsible for broader project scope and any final-build response-body deduplication.
