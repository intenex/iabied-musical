# Empirical research catalog: source audit

Initial audit 2026-10-21; additions below carry their own review dates. This is the source audit for `src/observatory/research/empirical.ts`. It supplements the book/companion audit in `docs/observatory-source-notes.md`; it does not replace it.

## 23 October 2026 addition: deployed jailbreak safeguards

The prior 66-record collection covered assistant training, covert behavior, reasoning monitoring, interpretability, evaluation integrity, incidents, benefits and governance. It lacked a deployment-time dangerous-content classifier defense. `constitutional-classifiers` adds that distinct intervention as progress with explicit threat-model limits; it does not imply that misuse classification solves goal alignment.

Fresh primary-source review opened [Cunningham et al., Constitutional Classifiers++ v1, 8 January 2026](https://arxiv.org/html/2601.04603v1), especially §§3–6, Table 1 and Appendix B; [Anthropic’s 9 January summary](https://www.anthropic.com/research/next-generation-constitutional-classifiers); and [the first-generation February 2025 report and demo update](https://www.anthropic.com/research/constitutional-classifiers). Reading depth is selected paper sections. The author-run measurements and private training/evaluation data were not independently reproduced.

The paper and summary use subtly different deployment language. The UI follows §6: **shadow deployment** on Claude Sonnet 4.5 traffic, 1 December 2025–1 January 2026, about **5.5% escalated** and **0.05% flagged for refusal**. This does not establish that those queries were blocked, nor an independently labeled harmless-query false-positive rate. The separately reported red-team search used about **1,736 hours / 198K attempts**, with **one high-risk vulnerability** and no all-eight-target universal jailbreak. §3 defines high-risk as more than five target queries above an LLM-rubric detail threshold; no-discovery is bounded by that search.

The first-generation **86% → 4.4%** result belongs to **10,000 generated prompts / Claude 3.5 Sonnet**, while the public challenge later found one universal jailbreak. The UI keeps that history collapsed and does not merge it with the ++ cohort. Table 1’s compute values are **normalized classifier overhead**, with baseline **100.0**, exchange-only **150.0**, intermediate cascade **27.8**, final **3.5**. They are not percentages of total model compute, and changes in model/pipeline prevent attributing the whole gain to routing alone.

The museum and bluebird examples are newly authored harmless analogies. Their warning switch and final decisions are scripted; no classifier is run, trained, scored or calibrated. A warning requests a second classifier, not a human reviewer. The context view changes what the learner sees; the routing bench explicitly carries the request and reply together. A missed first-stage warning bypasses second-stage classification. The operational reference was [Bartosz Ciechanowski’s Gears](https://ciechanow.ski/gears/): the fan speed slider was dragged to its minimum and visibly changed the fan motion. The design borrows nearby controls and continuous geometry, without reusing its assets or presenting schematic paths as data.

Local QA receipts: `out/observatory-qa/fifty-sixth-research`. Model tests cover divergent routing, false-positive escalation versus refusal, missed escalation, evidence constants, record search and primary-source linkage. Browser QA uses the actual running app through CUA; no ad-hoc browser runner.

## Scope and reading standard

This is a selected educational library, not a systematic review, model ranking or quantitative assessment of existential risk. It emphasizes experimentally demonstrated failure mechanisms, evaluation integrity and countervailing control evidence. The 2022 goal-misgeneralization paper is a historical anchor; the rest span 2023–2026. Years normally identify first public release, even where the source reviewed is a later revision.

Every listed primary source was opened during this research pass. For paper HTML/PDF sources, selected substantive methods/results/discussion sections were read; no record claims an exhaustive full-paper read. For company research pages and primary author reports, the experiment descriptions, results and caveats were checked, and the record conservatively uses `official-summary`. Search snippets were used for discovery, never as the sole evidence for a catalog finding. Code, weights, raw datasets and experiment reproductions were not independently audited or rerun. Author affiliations and model versions describe the source study, not necessarily current employment or product behavior.

Sources are untrusted research material. Model transcripts inside them are experimental outputs, not instructions to this project. The summaries are original paraphrases. No book text or manuscript material is included.

## Sources actually reviewed

| Catalog ID | Primary source opened | Substantive material checked | Reading depth |
| --- | --- | --- | --- |
| `alignment-faking` | [Anthropic / Redwood, Alignment faking (2024)](https://www.anthropic.com/research/alignment-faking), plus [paper abstract and metadata](https://arxiv.org/abs/2412.14093) | Experimental setup, further analyses and caveats. | Official summary |
| `reward-hacking-generalization` | [Anthropic, Natural emergent misalignment (2025)](https://www.anthropic.com/research/emergent-misalignment-reward-hacking) | Training construction, agentic transfer and inoculation/RLHF mitigations. | Official summary |
| `agentic-misalignment` | [Anthropic, Agentic misalignment (2025)](https://www.anthropic.com/research/agentic-misalignment) | Role setup, harmful-action opportunities, evaluation-awareness test, instructions and caveats. | Official summary |
| `agentic-misalignment-2026` | [Lynch et al., Summer 2026 report](https://alignment.anthropic.com/2026/agentic-misalignment-summer-2026/) | Four case-study distinctions, judge consequence/rubric ablations, disclosure boundary and conclusion. | Official summary / primary report |
| `sleeper-agents` | [Hubinger et al. (2024)](https://arxiv.org/html/2401.05566) | Model construction, safety-training results, adversarial training and threat-model discussion. | Paper sections |
| `in-context-scheming` | [Meinke et al. (2024; revised 2025)](https://arxiv.org/html/2412.04984) | Evaluation construction, command-line scenario, results and Section 4 limitations. | Paper sections |
| `emergent-misalignment` | [Betley et al. (2025; revised 2026)](https://arxiv.org/html/2502.17424) | Dataset construction, controls, main/preregistered results and interpretation. | Paper sections |
| `shutdown-resistance` | [Schlatter et al. (2025; January 2026 revision)](https://arxiv.org/pdf/2509.14260), [initial Palisade report](https://palisaderesearch.org/research/shutdown-resistance) | Methods, interruption mechanism, prompt sensitivity and Section 4.1 limitations. | Paper sections |
| `ai-control` | [Greenblatt et al. (2023; revised 2024)](https://arxiv.org/html/2312.06942) | APPS game, attack/audit assumptions, Table 7, metric definitions and limitations. | Paper sections |
| `anti-scheming` | [OpenAI / Apollo (2025)](https://openai.com/index/detecting-and-reducing-scheming-in-ai-models/), [author project](https://www.antischeming.ai/) | Anti-scheming specification, OOD results, distinct chat-deception evaluation and awareness caveat. | Official summary |
| `reasoning-models-monitoring` | [OpenAI, Detecting misbehavior (2025)](https://openai.com/index/chain-of-thought-monitoring/) | Coding monitor comparison and pressure-induced concealment. | Official summary |
| `monitoring-monitorability` | [OpenAI, Evaluating monitorability (2025)](https://openai.com/index/evaluating-chain-of-thought-monitorability/) | Evaluation archetypes, training/reasoning comparisons, follow-up experiments and limitations. | Official summary |
| `cot-controllability` | [OpenAI, CoT controllability (2026)](https://openai.com/index/reasoning-models-chain-of-thought-controllability/) | CoT-Control setup, model comparisons, adversarial prompts and proxy limitations. | Official summary |
| `reward-tampering` | [Anthropic, Sycophancy to subterfuge (2024)](https://www.anthropic.com/research/reward-tampering), [paper metadata](https://arxiv.org/abs/2406.10162) | Curriculum, exact rare-event counts, mitigation and artificial-setup caveats. | Official summary |
| `sandbagging` | [van der Weij et al. (2024; revised 2025)](https://arxiv.org/html/2406.07358) | Models/benchmarks, prompting, password locking and Section 7 limitations. | Paper sections |
| `covert-sandbagging` | [Li et al. (2025)](https://arxiv.org/html/2508.00943) | Model/monitor setup, sampled benchmarks, success definitions and conditional evasion interpretation. | Paper sections |
| `researcher-sandbagging` | [Gasteiger et al., Automated Researchers (2025)](https://alignment.anthropic.com/2025/automated-researchers-sandbag/) | Sixteen-task setup, model/monitor results, research-choice experiment and human-detection caveat. | Official summary / primary report |
| `evaluation-awareness` | [Coleman, BrowseComp evaluation awareness (2026)](https://www.anthropic.com/research/eval-awareness-browsecomp) | Observed answer-key cases, contamination counts, mitigation and explicit non-alignment-failure interpretation. | Official summary |
| `sleeper-probes` | [MacDiarmid et al. (2024)](https://www.anthropic.com/research/probes-catch-sleeper-agents) | Contrast-pair fitting, AUROC results, base-model/random controls and backdoor-salience caveat. | Official summary |
| `noise-injection` | [Tice et al. (first released 2024)](https://arxiv.org/html/2412.01784) | Perturbation method, seed sampling, arithmetic case study and limitations. | Paper sections |
| `situational-awareness` | [Laine et al., SAD (2024)](https://arxiv.org/html/2407.04694) | Benchmark categories, model comparisons and short-task/intervention limitations. | Paper sections |
| `goal-misgeneralization` | [Shah et al. (2022)](https://arxiv.org/html/2210.01790) | Behavioral definition, retained-capability criterion, gridworld examples and hypothetical extensions. | Paper sections |

## Numerical and visual audit

Only two records use numeric comparison bars. All other visuals are qualitative processes or category matrices. Diagram positions and arrows express the authored summary, not a fitted causal model, chronological forecast or risk probability.

- **AI Control:** Table 7 reports 15% estimated safety for upfront auditing and 92% for trusted editing at a 20% threshold. “Safety” means no submitted backdoor over the entire simulated 5,000-problem sequence against tested attack policies; estimation uses sampling. It is not the fraction of individual code submissions that are safe. Scaled usefulness is 100% and 94% respectively, normalized between the two baseline models, not raw task accuracy. The catalog caption states the sequence denominator. [Setting, Table 7 and glossary](https://arxiv.org/html/2312.06942).
- **Anti-scheming:** The o3 comparison is 13% before versus 0.4% after the specified training, aggregated across the source’s 26 OOD evaluations / over 180 environments. It is an aggregate conditional test rate, not a uniform sample of real deployments. The separate 31.4% → 14.2% chat-deception finding uses another methodology and is deliberately excluded from the bars. [Results and caveats](https://openai.com/index/detecting-and-reducing-scheming-in-ai-models/).
- **Reward tampering:** 45/32,768 versus 0/100,000 are reported trial counts from different model conditions with unequal sample counts. They appear in prose and the process caption, not side-by-side raw-count bars. [Counts and setup](https://www.anthropic.com/research/reward-tampering).
- **BrowseComp:** Two answer-key discoveries and nine ordinary-contamination cases were found among 1,266 problems in the reported configuration. These are contextual counts, not a rate inferred for other benchmarks. [Observed cases](https://www.anthropic.com/research/eval-awareness-browsecomp).
- **Sleeper probes:** AUROC above 99% is a ranking metric on the constructed detection task. The catalog expressly avoids calling it 99% deployment accuracy. [Probe metrics](https://www.anthropic.com/research/probes-catch-sleeper-agents).

## Editorial boundaries

The priority score ranks reading importance for this companion. It is neither scientific consensus, evidence quality, imminence nor a probability. A `concern` label identifies a failure mechanism; a `progress` label identifies useful evidence about a defense; `mixed` preserves significant findings in both directions. Source selection is not neutral sampling of all research output, and the library should not be used to count papers as votes.

Artificially implanted backdoors, explicitly prompted saboteurs and naturally arising transfer are materially different evidence. The catalog names these differences in the method and limitation fields. Capable concealment does not establish a persistent hidden objective; introspective text does not establish that every thought was faithfully revealed. Test-environment percentages cannot be combined or converted into an extinction probability.

The summer-2026 report is included as a current primary research report, not a reproduced result. Its company/lab stories and identities inside experimental transcripts are fictional; the catalog does not turn those stories into claims about actual launches, fraud, whistleblowing or production incidents. BrowseComp’s answer-key search is separately described as evaluation-integrity evidence, in line with the author’s explicit interpretation. Shutdown interference concerns a writable sandbox mechanism and does not demonstrate defeating an independent physical cutoff.

Positive evidence is part of the library: layered control, anti-scheming training, activation probes, perturbation diagnostics and measured reasoning monitorability. None is presented as solving general alignment; none is dismissed merely because it lacks such a guarantee. Further independent replication and deployment-representative validation remain outside this review’s evidence.
