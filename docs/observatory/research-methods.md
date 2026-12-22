# Observatory methods research audit

Reviewed **2026-10-21**. Catalog: `src/observatory/research/methods.ts`, exported as `METHODS_STUDIES`. Companion standalone content files export `METHODS_VISUALS`, `METHODS_PREMISE_BRIDGES` and `METHODS_READING_BRIDGES`. The shared catalog, visual, premise and reading registries include all four records.

These four selected primary studies add experimentally testable understanding and evaluation of safety methods. They are not an exhaustive literature survey. All entries are original paraphrases, all reading-depth labels remain `paper-sections`, and all proposed visuals are authored teaching schematics. No model inference or hosted job was run for this research pass.

## Sources opened and material inspected

| Record | Primary source/version | Material inspected |
| --- | --- | --- |
| `othello-world-model` | [Li et al., arXiv v5](https://arxiv.org/html/2210.13382v5); [release record](https://arxiv.org/abs/2210.13382) | Sections 2–4, intervention design/results and conclusion; publication began in 2022, not the revision year. |
| `rome-editing` | [Meng et al., arXiv v5](https://arxiv.org/html/2202.05262v5); [authors’ project](https://rome.baulab.info/) | Sections 2–3.7, CounterFact evaluation, human fluency comparison and directional-edit limitation. |
| `saebench` | [Karvonen et al., arXiv v4](https://arxiv.org/html/2503.09532v4) | Sections 3–5: metric mechanics, architecture/scaling results and limits of labeled concepts. |
| `auditbench` | [Sheshadri et al., arXiv v3](https://arxiv.org/html/2602.22755v3); [authors’ overview](https://alignment.anthropic.com/2026/auditbench/) | Sections 2–4 and 6, tool-to-agent examples, investigator success grading, and target-model limitations. |

Search snippets were used for discovery only. Full-text HTML was inspected before drafting, and every pinned paper URL above was opened directly. The [SAEBench explorer](https://www.neuronpedia.org/sae-bench) returned HTTP 200, but its content exceeded the browser text extractor limit; no finding depends on reading that interface. Quantitative performance comparisons were deliberately omitted from the catalog. The AuditBench design counts were reread in its abstract, methods and discussion. Model names identify the tested setup, not a claim about current model capability.

## Illustrated methods

The three-state content is authored in `methods-visuals.ts`; `MethodsResearchScene.tsx` supplies bespoke SVG geometry for the four IDs and returns `null` for unknown IDs. The shared visual renderer selects these bespoke scenes for the four study IDs. Geometry, color, example prompts, boards and paths are authored. No measurement bars are generated from these stories.

| Record | Three states | Visible boundary |
| --- | --- | --- |
| `othello-world-model` | Trace a move sequence into a board; change the representation of a tile; compare the two legal-move sets. | Illustrates the intervention logic; it is not a replay of recorded activations. A probe label is a hypothesis to test. |
| `rome-editing` | Compare clean and corrupted prediction; restore an activation; inspect the separate weight edit through paraphrase and neighbor checks. | Temporary activation patching and persistent weight editing must stay visibly distinct. |
| `saebench` | Inspect reconstruction; switch to concept detection; intervene and inspect collateral effects. | Use qualitative lenses, never authored SAE scores or a single universal winner. |
| `auditbench` | Inspect concealed behavior; choose a toolkit and collect clues; reveal ground truth beside the investigator’s candidate diagnoses. | The game assumes a planted defect. A plausible clue is not a diagnosis or deployment certificate. |

The `visual` field in each record gives the existing schema a process or matrix fallback. Shared visual coverage tests need to include the new records rather than retain the old fixed count. The bridge content covers all eleven new premise associations and ten distinct related-reading pairs. Every explanation is an authored comparison with its own inference boundary; an association is not a direct experimental comparison. Related IDs use existing records or the other records in this file. Premise IDs are already present in `content.ts`.

## Scope of verification

Focused strict TypeScript checking passed for the three new TypeScript files. A local assertion pass verified four unique new study IDs, all premise and related references, HTTPS URLs, four complete three-state visual specs, exact bridge coverage, tuple length constraints and distinct rationale/boundary text. None of the new records supplies numerical visual values.

The scene component also passes focused strict TypeScript checking. All twelve study/state combinations were rendered into a local Chromium contact sheet and visually inspected. Their thirty-nine SVG labels stayed within the existing 560×252 viewBox; unknown IDs rendered no content, and all three states per study rendered differently. A specific state check verifies that the Othello target tile changes from light to dark and the highlighted candidate changes position. The board and candidate placements are arbitrary illustrations, with no assertion of legal Othello positions or moves. ROME visibly separates temporary activation restoration from persistent weight editing and its two follow-up tests. SAE panels have equal positions and no aggregate ranking. AuditBench’s target remains covered until the comparison state; matching abstract glyphs are illustrative hypotheses, not reproduced model outputs.

The contact sheet is a local component check, not a full dossier, mobile usability test or experiment replication. The parent integration pass still needs to check the component with its actual HTML controls, channel-isolation buttons, responsive layout and source captions.

This pass does not replicate experiments, audit underlying datasets, endorse automatic grading, or claim a complete account of interpretability progress through October 2026. The root integration/review pass must verify catalog inclusion, source-packet bounds, rendered dossiers and interactive visual coverage. No root Git commands were run.

## Integrated independent review

The integrated catalog contains 47 selected records, with 129 premise links and 53 distinct related-reading links. Exact bridge-coverage and bounded retrieval checks pass. A separate reviewer opened all four pinned primary papers, checked the eleven premise and ten reading additions, and operated all twelve illustrated states in their actual dossiers. Desktop and phone rendering, source destinations, reading-depth labels and limitations were checked. A highlighted Othello square that did not actually change color was corrected; the independent recheck confirmed the light-to-dark intervention and changed candidate marker. No scientific, source, bridge or scene blocker remained in that review's scope.

Evidence: `out/observatory-qa/sixth-methods-independent/`. This source review inspected specified paper sections, not the entirety of the literature. The illustrated scenes remain authored teaching schematics.
