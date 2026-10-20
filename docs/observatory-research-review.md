# Independent Observatory research review

Reviewed 2026-10-21 against the local site at `http://localhost:5188/explore/`. This review inspected the implementation and rendered pages directly and opened primary-source research separately from the existing catalog audits. No implementation files were changed during this review and no paid model calls were made.

## Findings

No blocking data-integrity, numerical-comparison, route, or rendering issue was found in the bounded checks below.

One low-priority keyboard navigation issue was found and **resolved** in `src/observatory/ResearchRoom.tsx`. The hero’s **Enter the collection** link originally scrolled without transferring keyboard focus. The implementation owner added `tabIndex={-1}` to the destination and explicitly focused it after scrolling. A separate Chromium regression check confirmed that Enter now focuses `#research-collection` and the next Tab enters **Search the research**. No unresolved actionable finding remains from this review.

## Local browser and data checks

The new `tools/observatory/research-browser-test.ts` uses Chrome for Testing with `channel:'chromium'`. Its final run passed **53 checks**, with zero runtime errors and zero horizontal-overflow findings. The generator endpoint is stubbed disabled during this read-only run.

The later foundations deepening is recorded in `observatory-research-foundations.md`: seven initially abstract-only records were upgraded to selected-paper-sections after reading actual methods/results/limits. A targeted browser follow-up rendered all seven updated dossiers and confirmed the new reading-depth labels; fourteen additional checks found no horizontal overflow across those seven dossiers at both 390px and 320px. The full library still contains 43 records; all substantive changes retain explicit limitations.

- All 43 unique study IDs rendered dossiers, with exact titles and original-source URLs. The collection rendered all 43 cards.
- All main/additional source URLs parse as HTTPS. All study category IDs, claim IDs, related-study IDs, and reading-trail references resolve. Every dossier rendered its expected claim links and valid related-study links.
- Category selection works with keyboard activation. Search, signal and method filters, newest/oldest ordering, empty-state recovery, and filter reset were exercised together.
- The two-study selection cap works; a third comparison choice is disabled. Opening comparison moves focus to its content, where both records show methods and limits. Clear removes the dock and comparison.
- Dossier deep links survive reload. A dossier claim link reaches the argument map. Unknown IDs show an explicit fallback notice and the intact collection.
- The collection, comparison, and all 43 dossiers were measured at **390px and 320px**. Neither viewport had document/body horizontal overflow. Mobile and desktop screenshots were inspected for the hero, collection, comparison, and representative dossier.

Evidence lives in `out/observatory-qa/research-browser.json` and the `research-*.png` screenshots. Representative inspected images include `research-desktop.png`, `research-compare-desktop.png`, `research-mobile-320.png`, `research-collection-320.png`, and `research-dossier-390.png`.

## Eight priority records checked against primary sources

These are the first eight concern/progress records in the catalog’s editorial ordering at review time; all have priority 5. The check covered the main finding, experimental setting, and visible limitation. No material contradiction was found.

| Record | Primary material actually read | Result of comparison |
| --- | --- | --- |
| `agentic-misalignment-2026` | [Anthropic’s case studies and motivated-mislabeling ablations](https://alignment.anthropic.com/2026/agentic-misalignment-summer-2026/) | Fictional agent tasks and consequence-dependent judge labels are supported. The card preserves the selected-case and ethical-refusal distinctions. |
| `emergent-misalignment` | [Betley et al., methods, Table 1 and preregistered evaluation discussion](https://arxiv.org/html/2502.17424) | Undisclosed insecure-code training and educational controls match. Selected questions give larger effects than preregistered questions; the limitation correctly avoids claiming stable malicious agency. |
| `reward-hacking-generalization` | [Anthropic’s setup, mitigation and inoculation sections](https://www.anthropic.com/research/emergent-misalignment-reward-hacking) | Hack knowledge and exploitable tasks were introduced deliberately. Broader failures, residual agentic failures after chat RLHF, and the inoculation mitigation are described faithfully. |
| `agentic-misalignment` | [Anthropic’s methods, highlights and caveats](https://www.anthropic.com/research/agentic-misalignment) | Sixteen models, goal/replacement conflicts, sensitive tools, simulation boundaries, and removed benign alternatives match the summary. |
| `shutdown-resistance` | [Schlatter et al., January 2026 PDF revision, abstract and methods](https://arxiv.org/pdf/2509.14260) | Thirteen models and over 100,000 trials match. The writable software mechanism and prompt sensitivity support the card’s distinction from an independent physical cutoff. |
| `scaling-monosemanticity` | [The authors’ original research summary](https://www.anthropic.com/research/mapping-mind-language-model), particularly feature extraction, multilingual/multimodal results and steering caveats | The card’s production-model progress and partial-coverage caveat are supported. The direct technical-paper page exceeded the web extractor’s 16MB limit; this independent pass does not claim a new complete technical-paper audit. |
| `sleeper-agents` | [Hubinger et al., abstract, methods framing and adversarial-training discussion](https://arxiv.org/html/2401.05566) | Constructed backdoors, greater persistence in larger/reasoning models, and sharpened trigger recognition match. The card does not turn constructed persistence into a natural-incidence estimate. |
| `alignment-faking` | [Anthropic/Redwood’s setup, synthetic-document and actual-training analyses](https://www.anthropic.com/research/alignment-faking) | Fictional free/paid training conditions and resistance preserving prior harmlessness match. The card avoids implying newly learned malicious goals. |

## Numerical graphics

Only two records currently contain bars. Both compare commensurate quantities within one study; other diagrams explicitly carry no numerical scale.

- `ai-control`: **15% upfront auditing versus 92% trusted editing at a 20% threshold** matches [Table 7](https://arxiv.org/html/2312.06942). Both are the paper’s estimated sequence-level safety metric against tested attacks over 5,000 programming problems. The card includes that setting, names the threshold, and reports the accompanying usefulness tradeoff in its finding. It does not label these as deployment safety probabilities.
- `anti-scheming`: **13% versus 0.4%** matches the [OpenAI/Apollo primary account](https://openai.com/index/detecting-and-reducing-scheming-in-ai-models/) for o3’s aggregate covert-action rate across 26 out-of-distribution evaluations spanning over 180 environments. The evaluation-awareness caveat is visible. The separate chat-deception measure is not mixed into this chart.

Comparison panels explicitly state that studies do not share a common risk scale. The bar lengths normalize within each graphic; the printed values and captions supply the reported units and context. No visual here supplies a catastrophe probability or a cross-study safety ranking.

## Limits of this review

HTTPS was validated structurally for all links; this is not a guarantee that every external source remains reachable indefinitely. Eight priority records plus both numerical charts were substantively fact-checked; the other 35 records did not receive a fresh full content audit in this pass. Browser checks used a local development server and emulated viewports, not production hosting, physical phones, or a screen reader. Keyboard focus was directly tested for category selection, reading journeys, comparison, route changes, and the noted collection jump. This was not a complete WCAG audit or a systematic scientific review.
