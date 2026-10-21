# Training Mirror: predict, reveal, record

The ninth-wave chamber keeps the four supplied rules and five test scenes unchanged. It now separates three actions: an optional prediction, an explicit path reveal, and recording the intended blue observation. Only the third changes the candidate evidence or completes the room. Guess accuracy earns no learning credit.

The field uses dimensional seed shapes and a beacon, with a text key for color and shape. Desktop shows four prediction rows and four result rows beside the field. Phones use four large pupil tabs above the field, with one selected pupil’s prediction or result directly below it. Prediction buttons include the actual seed’s shape, color and letter. Seed controls are at least 44 by 48 CSS pixels; pupil tabs are at least 44 pixels in both dimensions. Explanatory phone copy is 13 CSS pixels or larger.

The entrance contains the actual selectable training field beside the desktop introduction. On phones, the title leads directly to the example switcher and full field within the first viewport. There is one lesson board, with keyboard order matching the phone layout: the three examples, then the Ready action that focuses the test selector.

Pre-reveal scenes contain no actual routes or pupil outcome labels in the SVG, text, accessibility description or ledger. Scene descriptions disclose the visible properties needed to work out the answer, without stating the computed pupil choices. The ledger only shows a test’s outcomes once that test has been revealed. Training examples remain known cases where all four rules agree.

Revealing focuses the field and brings it into view on phones. The next keyboard controls inspect pupils; recording remains a separate action. Route drawing ends within one second, and reduced motion removes all animation. Tests can be revealed without guessing. Reset clears this local experiment session; it preserves previously earned notebook completion.

Implementation is in `TrainingMirror.tsx`, `training-mirror.css` and `training-mirror-model.ts`, imported from `FrontierRooms.tsx`. The Treaty section of `FrontierRooms.tsx` is preserved byte for byte. No supplied rule/model data, storage schema, hosted jobs, dependencies or provider calls changed.

Local verification on 21 October 2026:

- Observatory-scoped TypeScript check; nine existing frontier-model tests and four new prediction/reveal/evidence state tests.
- `tools/observatory/mirror-layout-browser-test.ts` against the local development server at 1440, 390 and 320 pixels, using isolated Chromium with API requests blocked.
- Keyboard prediction and reveal focus; pre-reveal SVG, outcome-label and ledger masking; all five scenes; four traceable revealed routes; skip; separate recording; completion only after one survivor; no guess/reveal learning credit; familiar non-discrimination; repeat-record guard; reset; no document overflow.
- Reduced-motion inspection, and a normal-motion phone check confirming the reveal finishes in under one second.
- Actual desktop and phone screenshots inspected in `out/observatory-qa/ninth-mirror/`. The first phone pass exposed small copy and too many stacked prediction rows; the selected-pupil layout and larger labels address those findings.

These are local interface and fixed-rule checks. They do not reproduce an AI training experiment, verify a production deployment or establish novice user acceptance.
