# Training Mirror layout

The training examples now show one full-width scene at a time, with three accessible example buttons and a text key for each seed’s letter, color and shape. This replaces three tiny simultaneous previews. The experiment’s candidate rules and scenes are unchanged.

The live test selector sits immediately above the board, with the current change described beside it on desktop and directly below it on phones. Recording is immediately below the board. Rule tracing sits alongside the board on larger screens and follows it on phones. A jump link from the lessons focuses the test selector. Eliminated rules stay readable and traceable.

Changes are limited to `TrainingMirror`, its training-example helper, and `.fr-mirror` CSS. Treaty controls, payoffs, models, storage and APIs are unaffected.

Local verification on 21 October 2026:

- Observatory-scoped TypeScript check and all nine existing frontier-model tests pass.
- `tools/observatory/mirror-layout-browser-test.ts` passes against development and built production previews at 1440, 768, 390 and 320 pixels with isolated browser data and API requests blocked.
- Every training scene is selectable and at least 150 CSS pixels tall; all five held-out scenes update the adjacent board; recording shape leaves three supplied rules and recording the combined scene leaves one; repeated recording is disabled; reset restores four candidates and the first test.
- The test selector and board are separated by less than 140 CSS pixels, and the document does not overflow horizontally.
- Screenshots in `out/observatory-qa/mirror-layout/` were inspected on desktop and phones. The training heading’s mobile spacing and eliminated-rule readability were adjusted after inspection.

These checks cover the local interface and the fixed rule model. They do not reproduce an AI learning experiment or establish novice user acceptance.
