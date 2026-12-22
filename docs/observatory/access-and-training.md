# Access puzzles and an observable training loop

The optional activities beneath the Replit, GitHub MCP and EchoLeak dossiers ask a concrete question: can the useful task survive while the unwanted route is cut? Historical reconstruction remains above the activity. The new diagrams are explicitly invented, deterministic teaching systems, not replays of real tools or measured mitigations.

Each activity shows two directed routes and computes both outcomes from the selected permissions. A disabled gate stops its route at that connection. A written reminder changes neither capability nor the scripted worker's behavior. Removing every permission loses the useful task. EchoLeak deliberately models the coarse restriction of *all* outward rendering/network requests; it also states the cost to ordinary remote images. Its result is not a claim about a complete defense for a real assistant.

Controls support manual stepping, explicit finite playback, reset, and native keyboard interaction. Playback stops on hidden/offscreen state, lost window focus, reduced-motion changes and unmount. On phones the current route carries its own controls. Optional assumptions explain the model and link to the original report. The activity is lazy-loaded only when opened and performs no external or AI call.

Three separate transfer questions test permission choice, task preservation and limits of inference. Only explicit answer submission uses the existing learning store. Opening, manipulating or solving the animated lab grants no XP. Wrong-then-correct practice preserves the original attempt and awards the existing one-time 10 XP; these points describe practice, not measured expertise or agreement with the book.

The existing training and generalization chapters now begin with Train, its step controls, and the visual key. The movable probe shows actual forward output, the specified rule, the predicted class and match/mismatch. Probe movement does not update weights. Shortcut-rule boundaries tolerate floating-point residue near zero, and the readout distinguishes the rule across the map from accuracy on sampled points. Model size, pattern and activation choices remain under an optional setup disclosure. Actual gradient calculations, seed, datasets and update cap are unchanged. Training pauses when the map leaves view or the document is hidden and does not restart on return.

## Edit map

- `IncidentBoundaryLab.tsx`, `incident-boundary-lab.css`, `incident-boundary-model.ts`: authored access graphs and local interaction.
- `ResearchChallenge.tsx`, `incident-boundary-activity.css`, `incident-boundary-challenges.ts`, `learning-model.ts`: optional integration and transfer questions.
- `neural/learning-demos.tsx`, `neural/training-console.css`: training controls and prediction readout.
- `incident-boundary-model.test.ts`, `learning-model.test.ts`: graph truth tables and persistent scoring invariants.
- `tools/observatory/incident-boundary-browser-test.ts`, `training-console-browser-test.ts`: actual dossier/chapter behavior, numerical oracle, viewports, lifecycle and storage checks.
- `tools/observatory/experience-gauntlet-browser-test.ts`: training proximity assertion now follows the action-before-map layout.

## Verification commands

Use the existing pinned Node runtime and dependencies. These browser checks are manual and local; provider/API calls are blocked. Set `OBSERVATORY_QA_URL=http://127.0.0.1:5195/explore/` to test the built preview; the default is source port 5188.

```sh
npx tsc -p tsconfig.observatory.json --noEmit
npx tsx --test src/observatory/*.test.ts src/observatory/neural/*.test.ts src/observatory/research/*.test.ts server/observatory/*.test.ts
npx tsx tools/observatory/incident-boundary-browser-test.ts
npx tsx tools/observatory/training-console-browser-test.ts
```

Independent source/numerical and rendered-interface reviews have separate receipts. Local browser acceptance does not establish novice learning outcomes, full assistive-technology acceptance, physical-device behavior or public-deployment availability. No musical, cinema, song, playback, provider, credential, dependency, hosted job or cost-guard changes belong to this wave.
