# Wish Machine: optical greenhouse bench

The Wish Machine is an invented, rule-based thought experiment about measured objectives and intended outcomes. It runs no AI. `runWish`, the seven garden plans, objective scores, guard rules, tie behavior, wellbeing arithmetic, completion ID, and transfer checkpoint are unchanged.

## Interaction and continuity

The native objective select sits directly above the actual garden. The initial garden remains the shared garden until Run; changing controls does not preview or disclose the chosen outcome. Optimization pressure unlocks 2, 5, or 7 fixed plans. Optional “Write the boundaries” contains the three original guard checkboxes and their exact descriptions, with the active count visible when closed. A prediction is still required before Run and cannot be changed while the result is shown.

On desktop the garden and pressure/prediction controls share one bench. Phones put the objective and real plot tray before the remaining controls, replacing the old long form followed by the first full garden. The actual phone garden begins around 588px at 390px width and 614px at 320px width in the tested shell. Initial Run is around 1528px and 1560px respectively: this layout deliberately gives the real garden precedence, and does not claim the whole initial activity fits in one phone viewport.

Run computes the existing model, records the same completion, and moves scroll and keyboard focus to the result region. Counted score, intended outcome, wider wellbeing, starting values, and a short wellbeing comparison appear together above the garden. Revise is a visible 44px action in that same region. The causal explanation and sealed settings remain alongside the garden on desktop and below it on phones. Revise preserves all settings and the prediction and returns focus to the setup bench. Reset restores the original objective, pressure, empty boundaries, and empty prediction and returns focus there.

All score units remain explicit classroom units. Plot specimens do not encode the numerical flower score: three blossoms drawn on a plot are a visual marker for its type, not three flowers or three score units. Species checklist points remain separate from habitat quality. The complete original rules and plan table remain under Inspect the rules; their prose and the transfer checkpoint markup were preserved exactly during extraction.

## Living specimens and optics

The greenhouse contains exactly 24 individual native HTML plot buttons, with a stable permutation of the plan's actual plot counts. Wide layouts use six columns and four rows; phone layouts use five columns and five rows with four plots in the final row. The empty last position is not a plot. Measured phone button sizes are about 61×64px at 390px and 47×49px at 320px. The responsive tray requires no horizontal panning.

Each plot uses a layered dimensional SVG specimen: native leaves with veins and small flower heads, living blooms with petals and centers, folded paper shapes with visible seams, paved access, or a reflective water habitat. Optical housing, molded tray edges, structural reflections, specimen shadows, and a selection light give the scene depth. There are no decorative animation loops.

The living-garden lens shows every plot type. The flower-counter lens preserves native/bloom/paper shapes while dimming water and access, explicitly illustrating what a flower-only count omits. Plot selection opens an inspection compartment with a larger specimen, a native plot select, and a type-specific explanation. These controls retain the actual selected plot and type during replay.

Replay is optional and starts only after an explicit action. The 0–24 slider has 25 states: step 0 is the shared garden, step 24 is the chosen plan, and each intervening step assigns the next plot position from the chosen plan. Some types stay the same. This is a visual comparison, not simulated growth or a chronological model trace. The plot inventory describes the currently visible frame; the score board always describes the complete chosen plan. Pause, manual scrubbing, changing plans, closing the replay disclosure, reset, and unmount stop or clean up playback. Reduced motion disables CSS transitions; explicit pausable comparison playback remains available.

## Scope

`WishMachine.tsx` and `wish-machine.css` own the bench; `WishGarden.tsx` and `wish-garden.css` own the new specimens. `Experiments.tsx` imports the extracted component while its experiment wrapper, Decision Room integration, and source IDs remain semantically and textually unchanged. Shared `ExperimentScenes.tsx`, `experiments.css`, and `experiment-scenes.css` remain untouched. The Decision Room and all other rooms keep their existing implementations. Songs, cinema, animation/playback infrastructure, private notes, APIs, dependencies, hosted/recurring jobs, CI, and deployment configuration are outside this change.

## Local verification — 21 October 2026

```sh
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsc -p tsconfig.observatory.json --noEmit
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx --test src/observatory/experiment-model.test.ts
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx tools/observatory/wish-machine-browser-test.ts
```

Scoped TypeScript and all seven existing model tests pass. The focused manual browser test independently enumerates all 72 objective/pressure/guard combinations, checks eligibility and stable maximum selection, and confirms all seven plans are attainable. It exercises all 72 settings through the 1440×1000 UI and each of the seven outcomes at 390×844 and 320×844: 86 complete UI runs. Every chosen plan, counted score, intended outcome, wellbeing value, 24-plot inventory, revision setting, and focus handoff agrees with the model. It also checks native keyboard plot selection, the inspection select, both lenses, actual visible inventories at steps 0/7/24, explicit playback, pause, pause on disclosure close, reduced-motion transitions, reset, and both prediction outcomes. No page errors occurred.

The complete result garden ends at or before 718px in the 844px-high phone viewports, including the score board and Revise action above it. Meaningful lesson copy, readouts, and control descriptions are at least 12px; redundant plot numbers and instrument metadata are smaller. No document overflow occurs at the three tested widths.

The isolated headless Playwright Chromium browser imports `NO_APP_COPY` from `render/browser.ts`. All nonlocal-origin requests, API paths, and non-GET requests are blocked. The browser closes in `finally`. The script creates no recurring or hosted job, installs no dependencies, and makes no AI or other paid calls. It does not attach to the user's browser profile or CDP session.

Evidence is in `out/observatory-qa/eleventh-wish/`: `report.json`, initial viewport/full-page captures, all seven outcomes at all three widths, and paper-plan comparison steps 0, 7, and 24. The builder visually inspected desktop entrance, phone entrance, the paper result at 390px, the festival result at 320px, and the saved transition frames. This is local rendered-browser evidence; physical-device, assistive-technology, independent-review, and production acceptance are separate evidence boundaries.

## Short-screen result continuity — 23 October 2026

The result now shows starting → chosen values directly above the changed garden. Revision and the delivery practice follow the complete garden, so the invitation cannot displace the visible consequence of running a wish. Simulation rules, scores, plot rendering, journey context, and focus destinations are unchanged.

`tools/observatory/wish-machine-result-browser-test.ts` passes on the local source preview at 320×568, 390×664, and 1440×900 under normal and reduced motion. It operates the first guided trail, runs the wish using native keyboard controls, checks the changed 24-plot plan, lenses and plot inspection, enters and returns from delivery practice, and revises while retaining settings and prediction. The changed chamber begins at 310px, 278px, and 315px respectively after the result focus handoff; plot targets remain at least 47×49px on the smallest viewport. No horizontal overflow or page errors were observed. Scoped Observatory TypeScript also passes.

Evidence: `out/observatory-qa/thirtyninth-entry-audit/result-verification.json` and `repaired-result-*.png`. The desktop, both phone results, and 320px reduced-motion result were visually inspected. This verifies local source-browser behavior; independent comparative review and release integration remain separate.
