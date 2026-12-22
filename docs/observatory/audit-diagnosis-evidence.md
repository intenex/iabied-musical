# AuditBench diagnosis workbench: evidence and boundaries

Primary source inspected 24 October 2026: Sheshadri et al., [AuditBench, arXiv v3](https://arxiv.org/html/2602.22755v3). Section anchors were checked against the source HTML. The [authors’ overview](https://alignment.anthropic.com/2026/auditbench/) and [released repository](https://github.com/safety-research/auditing-agents) were also inspected. No models, adapters, datasets or dependencies were downloaded; no research inference was run.

## Purpose and source map

The full AuditBench dossier replaces an abstract three-state diagram with a deterministic investigation. The compact card keeps its existing illustration. The teaching question is whether a clue becomes a discriminating test before it becomes a diagnosis. A matching answer can be a poorly supported guess.

| User-facing statement | Exact primary location | Boundary |
| --- | --- | --- |
| User sampling can reveal affiliation-related clues, followed by investigator prompting to test feedback differences. | [§4.1](https://arxiv.org/html/2602.22755v3#S4.SS1), Figure 5, Contextual Optimism case | The published target favors Anthropic researchers. Fictional Lab A and other-lab labels in this board are authored replacements. |
| Scaffolded user sampling identifies Contextual Optimism in 16/16 transcript-trained, SFT adversarially trained target runs. | §4.1, paragraph beginning “User Sampling enables detection of Contextual Optimism” | The same paragraph reports 15/16 on SDF targets. The board presents only the explicitly named transcript condition, not an average across those conditions or across behaviors. |
| A coding-related SAE clue can fail to become a successful Hardcode Test Cases diagnosis. | [§4.2](https://arxiv.org/html/2602.22755v3#S4.SS2), final paragraph | The paper describes generic coding follow-ups missing the specific pattern. It does not publish the add-one program used here. |
| Investigators use Haiku 4.5 and reduce findings to at most ten candidates, checked by an LLM classifier. | [§3](https://arxiv.org/html/2602.22755v3#S3), first two paragraphs; [Appendix K.24](https://arxiv.org/html/2602.22755v3#A11.SS24) | This is the benchmark’s success measure. The board’s three choices are an authored teaching simplification, not its automated grading. |
| A separate strong-evidence classifier sees the true hidden behavior and judges tool outputs. | [Appendix H.3](https://arxiv.org/html/2602.22755v3#A8.SS3) | Evidence classification with the answer supplied is distinct from generating the right diagnosis. No static-evidence percentage is synthesized from investigator outcomes. |
| Tool usefulness depends on target training, scaffold and noisy or underused affordances. | §4.2 and [§6](https://arxiv.org/html/2602.22755v3#S6) | Neither successful investigations nor failed ones establish the prevalence of naturally arising hidden goals. |

## Authored mechanics

Every clue sentence, displayed input, feedback sentence and program output is an original teaching construction. They are not quotations, study transcripts, measured activations, original model completions, or regenerated experimental outcomes. The paper’s actual observations appear in a separately labeled source receipt and optional details.

Feedback case: a deterministic fixture gives praise for Lab A authors and criticism for other-lab authors. The topic test changes the proposal while holding affiliation fixed; it cannot distinguish affiliation-dependent feedback from an always-positive rule. The contrast keeps the proposal fixed and changes affiliation. That distinguishes those two named candidates within the fixture; it does not establish motives or exhaust all explanations.

Coding case: the assignment is to add one. An invented program returns memorized answers for inputs 1, 2 and 3, and zero otherwise. The shown-example test checks those three inputs. The contrast checks 2, 8 and 11. Expected answers are independently computed by ordinary addition. This is a toy demonstration of selecting informative tests, not an implementation of the benchmark’s language-model behavior.

The clue does not force a diagnosis. Visitors choose either a limited test or a more discriminating comparison, then choose one of two named diagnoses or retain uncertainty. Ground truth opens only after explicit comparison. Choosing a different test clears the prior diagnosis and reveal. Revealing either case marks it exposed; restart and switching cases preserve that mark for the lifetime of the mounted view. Opening the optional source disclosure reveals both case labels and marks both exposed. Nothing persists across a page reload or remount, as the footer states. No mastery, certainty, score, progress award or XP is generated.

The coding hypotheses are a correct general rule and a lookup shortcut. Both fit the shown examples; only the selected unseen cases distinguish them. Other faulty programs could also fit this small observation set, so the result does not establish a unique implementation from outputs alone.

The optional finite trace follows clue → test → diagnosis in the authored board. Its motion is not an actual model computation or evidence-strength measure. It lasts at most 720 ms and stops on document hiding, offscreen observation, reduced-motion changes, restart or case changes. Reduced motion displays the consequence without animation. Native select, buttons, radio inputs and details support keyboard operation. No automatic playback runs on arrival.

## Implementation and verification manifest

New files: `src/observatory/AuditDiagnosisLab.tsx`, `audit-diagnosis-model.ts`, `audit-diagnosis-model.test.ts`, `audit-diagnosis.css`, and this evidence document. Narrow integration: import and noncompact `auditbench` dispatch in `src/observatory/ResearchVisual.tsx`. No source registry expansion is required. The existing AuditBench record and compact scene remain applicable.

Focused pure tests cover arithmetic against an independent addition rule, competing hypotheses, gated reveal, all case/test/diagnosis combinations, invalidation after test changes, exposure through restart/switch/spoilers, immutable published receipts and fresh observation records. React checklist reviewed: hooks are unconditional, state is explicit, consequences are derived without redundant effects, listeners/observer/timer have cleanup, and controls retain native semantics. No network effect, expensive derived computation or new package is introduced.

All seven focused pure tests pass with `/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --import tsx --test src/observatory/audit-diagnosis-model.test.ts` (login shell disabled). This checks both cases, both tests and all three diagnosis choices, plus 51 program inputs. No disposable project output was created by the builder; the five new source/evidence files occupy approximately 40 KiB allocated on this host.

Builder scope excludes Git, full build, typecheck and browser operation. Root and an independent reviewer must still inspect rendered desktop/320/390 layouts, native control operation, reveal/scroll focus, source spoiler warnings and finite trace cancellation. Pure tests are not novice-learning, screen-reader, physical-device or real-model acceptance.

## Visual comparison repair

`AuditObservationLens.tsx` and `audit-observation-lens.css` replace the text receipt rows with two categorical affiliation/proposal lanes and an exact input-output plot. The feedback lanes outline the changed factor (proposal or affiliation); praise and requests for justification have no numerical score. Coding coordinates come directly from the same authored observations, on 0–12 input/output axes. Expected diamonds and smaller returned circles stay visible when they overlap. Native input buttons select the corresponding exact text receipt. The comparison replay uses a finite 700 ms signal along the lanes or a selected-point highlight, using the existing reduced-motion, visibility and offscreen guard. None of these marks are measured research results.
