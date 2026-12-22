# Decision Room: release mechanism and trace cockpit

The Decision Room is a fixed, conditional teaching story. It does not run an AI system, estimate risk, or certify a deployment. Its selected settings are still passed directly to `runDeployment` in `src/observatory/experiment-model.ts`; that model, its arithmetic, and its authored trace branches are unchanged.

## Interaction

The default design is Adaptive / hidden failure / one greenhouse / routine tests / no approval gate / verified local restore. The assumed world is visible first. Capabilities and release controls expand from “Change capabilities + controls.” A receipt keeps the selected design visible before the trace.

The wide-screen introduction pairs the title with its explanation, keeping both the Trace action and complete preview mechanism in the initial 1440×1000 viewport. This composition applies only above 1100px; phone layouts and the active trace keep their separate arrangements.

“Trace this decision” computes the existing branch and moves scroll and keyboard focus to the first-step cockpit. The current authored label and explanation sit above the mechanism, followed by Play/Pause, Previous, and Next. Playback advances only after an explicit action, at 6.5 seconds per step. It stops at the final step; Replay starts again. Manual stepping pauses playback. All timers clean up on state changes and unmount.

Desktop offers numbered step buttons. Phones use a native “Jump to a trace step” select with the full labels and 44px minimum height. The inactive representation is hidden with `display:none`. Every playback target is at least 44px high, including the 44px-wide Previous button. Current teaching copy, result summaries, selected-control values, and revision controls stay at least 12px on 320px and 390px layouts. The meaningful phone mechanism caption is 11px; redundant metadata is omitted there.

A short control receipt stays visible in the cockpit. Its disclosure reveals the exact assumed world and all five selected control fields at readable sizes. The branch destination is identified as the end of the **selected branch**, rather than a completed step or forecast. The branch’s complete limitation and complete authored trace remain available in separate disclosures. “Revise this decision” preserves settings and returns focus to the assumed-world select. Reset restores the original defaults and returns focus there too.

## Visual semantics

The optical release bench contains a planning core, a test chamber, an independent permission gateway, and greenhouse sites. Phones show a fitted close view of the current mechanism with neighboring context; the scene does not require sideways panning.

- A detected failure lights the evaluation chamber and holds access before the gate or greenhouse.
- A clean world is explicitly stipulated. Its intended benefit is not inferred from successful controls.
- A hidden-fault step shows an attempted action. A selected approval boundary keeps that attempt before the gate; greenhouse plants are not colored as damaged by a rejected action.
- A holding boundary leads either to snapshot comparison (a comparison plate) or manual inspection (an inspection lens), according to the selected restore setting. Rejected changes remain unapplied in both branches.
- Local pilot restoration shows a cyan return path and the restored foreground site.
- Pilot repair without a snapshot leaves the local plants amber.
- Broad repair retains amber external sites. With rollback, the foreground local site is restored while amber external sites remain; the authored explanation states that sent changes cannot be recalled.

The scene uses no moving particles, decorative orbital animation, percentages, or severity scale. Reduced-motion preferences disable CSS animation/transition/scroll effects. Playback remains an explicit, pausable reading action.

## Boundaries preserved

`WishMachine` in `Experiments.tsx` is byte-identical to its pre-extraction source (SHA-256 `c5a34c24b4adf117274d3e3076e12e4f021188535578392a547834903d12388a`). Shared `experiments.css`, `ExperimentScenes.tsx`, and `experiment-scenes.css` are untouched. The existing Decision transfer-checkpoint ID, question, choices, explanations, and scoring are preserved. Experiment source IDs still come from the unchanged `Experiments` source footer. Songs, audio, cinema, rendering infrastructure, APIs, dependencies, scheduled/CI jobs, and hosted costs are outside this change.

## Local verification, 21 October 2026

Commands use Node 22.23.0:

```sh
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsc -p tsconfig.observatory.json --noEmit
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx --test src/observatory/experiment-model.test.ts
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx tools/observatory/decision-room-browser-test.ts
```

Scoped TypeScript and all seven existing model tests pass. The existing model suite includes the 144 capability/scenario/control combinations. The new manual browser test exercises ten substantive branch fixtures at 1440×1000, 390×844, and 320×844: 30 complete UI runs with every current authored trace label and detail compared with the model. It checks first-step focus/scroll continuity, scene/control/receipt/result geometry, readable computed font sizes, playback target heights, no document overflow, revision focus and preserved settings, native step selection, reduced-motion keyboard Tab/Enter, automatic advance, pause, manual Next, and Reset.

The browser is isolated Playwright Chromium, `channel:'chromium'`, headless, with `NO_APP_COPY` imported from `render/browser.ts`. Nonlocal requests, API paths, and all methods except GET/HEAD are blocked. The browser closes in a `finally` path. No AI or other paid request is made.

Evidence is in `out/observatory-qa/tenth-decision/`: `report.json` records continuity coordinates and checks; `after-trace-{1440,390,320}.png` records the actual first-step viewport; setup, pilot restoration, held release, rejected attempt, manual inspection, and broad rollback screenshots cover branch presentation. The builder visually inspected the desktop setup/final cockpit, phone first-step cockpit, 320px contained-attempt view, and phone broad rollback view using the actual saved screenshots.

This is local rendered-browser evidence. Screen-reader acceptance, physical devices, production publication, and independent review are separate evidence boundaries.
