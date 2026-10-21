# Research mechanism visual gauntlet

Implementation and local QA, 21 October 2026. Independent review is recorded by the parent task after this implementation pass.

## What changed

The rejected numbered prose lists and matrix grids have been replaced with authored SVG mechanisms. Every one of the 43 records has an explicit mapping, a study-specific question, three authored inspection states, and a factual boundary tied to the existing record’s methods and limitations. Compact cards and musical source previews expose a keyboard-operable cycle control. Expanded dossiers add direct state selection and three inspectable visual channels. Labels sit beside the objects they name.

The component API remains `ResearchVisual({study, compact?})`. Styling uses the separate `rv-` scope. Each mounted figure owns its SVG identifiers through React `useId`; state resets when the study changes. There is no timer, autoplay, animation loop, provider request, hosted job, or hosted-job configuration change. State changes render the complete scene immediately, including under reduced motion.

## The ten mechanism families

| Family | What the picture does | Explicit records |
| --- | --- | --- |
| Agency and conflict | Shows task work, a tool boundary, covert detours, an observer, and the distinct human-information route in the off-switch game | `agentic-misalignment`, `agentic-misalignment-2026`, `in-context-scheming`, `shutdown-resistance`, `off-switch-game` |
| Transfer and triggers | Separates training and test worlds; correlated targets separate, a conditional route opens, and the relevant training control is inspected | `alignment-faking`, `sleeper-agents`, `emergent-misalignment`, `reward-hacking-generalization`, `reward-tampering`, `goal-misgeneralization`, `learned-optimization` |
| Evaluation concealment | Separates a capability reservoir from the condition that exposes answers; includes a benchmark-answer bypass, perturbation, and situational mirror | `sandbagging`, `covert-sandbagging`, `researcher-sandbagging`, `evaluation-awareness`, `noise-injection`, `situational-awareness` |
| Oversight and monitoring | Routes actions through gates, distinguishes reasoning from action observation, and separates a clean trace from an exploit | `ai-control`, `anti-scheming`, `reasoning-models-monitoring`, `monitoring-monitorability`, `cot-controllability` |
| Feature microscope | Makes feature directions, shared space, vector addition, sparse selection and a probe/control comparison visible | `toy-superposition`, `monosemantic-features`, `scaling-monosemanticity`, `sleeper-probes` |
| Causal circuits | Traces and interrupts routes; distinguishes normal from dormant pathways and query–key interactions from routed information | `circuit-tracing`, `attention-qk`, `interp-illusions`, `interp-illusions-reply` |
| Evidence and taxonomy | Separates present observations from an unsettled forecast; the five-problem taxonomy highlights target, feedback and learning failures | `international-safety-2026`, `concrete-problems` |
| Governance verification | Connects claims to access and scrutiny; makes Govern/Map/Measure/Manage a return loop | `verification-mechanisms`, `nist-genai-profile` |
| Distribution and access | Splits workplace benefit routes by worker experience; follows copied weights and a broken recall route | `ai-benefits-productivity`, `ai-open-models` |
| Supervision and debate | Exposes who sees the source and what reaches the judge; includes weak-label recovery and reward/critique feedback loops | `weak-to-strong`, `rlhf-preferences`, `constitutional-ai`, `ai-debate`, `debate-stronger`, `weak-judge-oversight` |

## Measurement and evidence rules

Only the two records already carrying source-checked quantitative comparisons receive measured bars. AI Control retains **15% versus 92%** for the estimated probability of zero submitted backdoors across a 5,000-problem sequence, with the 20% trusted-editing threshold identified. Anti-Scheming retains **13% versus 0.4%** for o3’s aggregate covert-action rate in the reported OOD suite. Both use an absolute **0–100%** axis, including the sub-percent bar; neither is normalized to its largest value. Outcome direction and denominators are written next to the chart.

Every other position, token count, shape size, route, activation vector and circuit is clearly labeled as an authored illustration without a numerical scale. The feature-plane coordinates are chosen teaching vectors, not recovered paper weights. The probe scatter is invented illustration, not measured classification data. No scene claims to reproduce the study or estimate real-world prevalence. All factual text is constrained to the existing research records, including their reviewed methods, findings and limitations; the original source caption is preserved in the expanded figure.

## Local checks

- Observatory-only TypeScript configuration: passed.
- Four new model tests: passed. They check exact 43-record coverage and ten-family mapping, unique authored state labels, exact agreement with the two data-bearing study records, absolute percentage geometry, and actual vector addition in the toy projection.
- Initial rendered inspection: reviewed desktop collection and superposition views, plus a 320 px superposition dossier. The visual is a real geometric mechanism; controls and explanatory prose remain readable outside the SVG.
- Exhaustive Chromium interaction/layout run: **138 checks passed, zero failures and zero browser errors**. All 43 compact controls were exercised with the keyboard through three distinct SVG geometries and back to their original state. All 43 dossiers were exercised at 1440, 390 and 320 px, including every state, keyboard-operated legend isolation, 44 px minimum controls and horizontal-overflow checks. The 43-card collection had no duplicate DOM/SVG identifiers. Both measured bar pairs were checked against their actual rendered width ratios.
- Final visual inspection checked eleven mechanism screenshots. It corrected the perturbation illustration to expose more symbolic output after noise, and made the educational/inoculation controls visibly restore the paired targets. These are qualitative teaching changes; the token counts remain explicitly unmeasured.

Artifacts are local under `out/observatory-qa/research-v2/`. Browser runs use Playwright’s isolated `channel: 'chromium'` with `NO_APP_COPY` from `render/browser.ts`, reduced motion, and no paid calls. This is local browser evidence, not physical-device or screen-reader acceptance.

Repository-wide typecheck also ran, but fails on existing missing cinema modules and Dropbox conflicted-copy files outside the observatory scope. Those files were not edited.

## Independent review

The learning-progress agent identified and this implementation corrected these concrete scientific/diagram mismatches: the attention object after the head is now labeled **Output**, with keys and value vectors identified as inputs; the probe boundary now lies between the authored contrast clusters; and the illustrated dormant patch route is described as **inactive**, rather than structurally disconnected. Review also checked the corrected mitigation and noise directions, and corrected open-model adaptation and circuit-attribution channel grouping. Inactive context is faintly present so initial legend inspections have actual visual objects to isolate.

A post-review run passed **47 additional checks**: all 43 card scenes still have three distinct SVG geometries and three nonempty channels; the noise illustration changes in the intended direction; the two mitigation controls reunite the target pairs; and attention labels distinguish keys/values from output. Observatory typecheck and the combined 21 learning/visual model tests pass after these changes. The parent task’s broader review/fix loop is still in progress. No blanket independent approval is claimed by this note.
