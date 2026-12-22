# The Treaty Table

The Treaty room is a six-round coordination toy with published deterministic partner rules. Its numbers are invented expected toy credits. It makes an incentive mechanism inspectable; it does not forecast nations, laboratories or actual AI behavior.

## Interaction and evidence hierarchy

The first view presents current terms and a playable optical table. The sliders, conditional payoff matrix, detailed history and model assumptions are optional disclosures. At 320 and 390 CSS pixels, the first pair of choice buttons fits in an 844-pixel viewport without opening the terms.

After each choice, focus moves to the resolved-round receipt and the cockpit comes into view if necessary. The receipt gives both actual choices, both signed earned credit values and the settings and policy used. The published next neighbor move and next-choice buttons immediately follow it. A compact session total and six-round record remain in the same housing. Reset returns focus to the first choice and retains current settings and policy.

The illustration encodes state: each console displays a kept-limit check or a racing arrow; a kept limit connects to the central agreement, while a race follows an outer lane. Each of four inspection panes spans 25 percentage points; partial panes fill proportionally to the exact stipulated detection chance. The phone uses a separate compact composition, with choice labels in HTML. It does not shrink a desktop diagram containing text.

## Resolved rounds and future terms

`frontier-model.ts` remains authoritative and unchanged. Every play still calls `playTreaty`, which snapshots settings and policy and returns expected scores. Six rounds complete the room; browsing, opening disclosures or editing terms never completes it or awards learning credit. The checkpoint remains the existing independent learning checkpoint.

The receipt uses `last.scores`, `last.settings` and `last.policy`; the scene uses `last.settings` and the resolved choices. Current controls cannot reinterpret a result already earned. The current-terms strip and next partner move describe future rounds. The optional matrix is explicitly labeled conditional future outcomes. The original signed, fixed-scale live payoff lens stays adjacent to the sliders, including sticky local feedback on phones.

The record keeps all rounds, policies and terms. Its chart plots cumulative recorded scores. Reset clears that local season’s choices and totals while retaining the selected terms and neighbor policy. Existing notebook completion remains idempotent.

## Scope

- `src/observatory/TreatyTable.tsx`: Treaty component, optical scene, receipt and optional depth.
- `src/observatory/treaty-table.css`: Treaty-scoped housing, responsive composition and focus/reduced-motion treatment.
- `src/observatory/FrontierRooms.tsx`: dispatches to the extracted Treaty component; the Training Mirror import and rendering are preserved.
- `tools/observatory/treaty-table-browser-test.ts`: manual, local, isolated-browser verification.

No dependencies, APIs, hosted jobs, cost guards, songs, audio, cinema or rendering code change. The original research links (`verification-mechanisms`, `international-safety-2026`, `ai-control`), checkpoint, arithmetic and explanatory boundaries remain.

## Local verification

Run from the repository with the existing development server on port 5188:

```sh
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx tools/observatory/treaty-table-browser-test.ts
```

The test uses `playwright-core` Chromium with a fresh context, `NO_APP_COPY`, reduced motion, and a finally close path. It aborts external origins, API routes and methods other than GET/HEAD. No credentials, user browser profile, network AI or hosted work is involved.

Verified locally on 21 October 2026 at 1440×1000, 390×844 and 320×844:

- The default first race resolves to you **+7**, neighbor **−4.5**, then publishes **Race** for the reciprocal neighbor’s next move.
- The resolved scene, receipt, next move and usable next-choice buttons share each phone viewport. At 390, the first choice begins at document y744; at 320, y722. The ninth-wave 390 baseline began at y2239.
- Changing to Verified pact and Committed cooperator preserves the first result and scene. The next race earns **−1 / −6** under the new terms. Cumulative totals match the model’s recorded scores.
- The sixth round marks the room complete. Earlier partial rounds, browsing and edits do not. Both choice buttons disable at six.
- Reset clears the local season, retains current settings and policy, and focuses Keep the limit. Selecting High temptation and Incentive follower before playing publishes Race and gives a matching no-history scene label.
- Native keyboard range changes update the signed payoff lens while both the detection slider and lens stay visible at every tested size. Keyboard Space plays a round, and disclosures use native summary controls.
- Every visible control owned by the new instrument and disclosures is at least 44 pixels high. There is no document-level horizontal overflow, no page errors, no attempted blocked requests, and no instrument animations in reduced motion.

Evidence is in `out/observatory-qa/tenth-treaty/`: `results.json`, initial and resolved screenshots at each width, live-lens screenshots and full history captures. Actual 320/390 phone screenshots and desktop screenshots were inspected at native resolution. This is local browser evidence; it is not physical-device or screen-reader acceptance.

Scoped TypeScript validation:

```sh
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsc --ignoreConfig --noEmit --jsx react-jsx --moduleResolution bundler --module esnext --target es2023 --lib es2023,dom,dom.iterable --allowImportingTsExtensions --skipLibCheck --strict --types vite/client,node src/observatory/TreatyTable.tsx src/observatory/FrontierRooms.tsx
```

The complete repository build is owned by the integration task. This scoped check covers the extracted room and its imported components without changing the separate cinema work.
