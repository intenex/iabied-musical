# Authored research bridges

The connection lens at `#/research/connections` explains why two existing atlas endpoints belong together. It covers all 161 existing associations: 118 study-to-premise links and 43 undirected related-reading links. It creates no new graph edges.

Each bridge has three independently authored fields: a short hinge label, an explanation of the relationship, and a concrete inference boundary. Endpoint questions, methods, limitations, original source links, library reading depth and source-review dates come from the existing corpus. Premise endpoints use the actual argument and its assumptions; they are explicitly distinguished from experiments. Reciprocal reading metadata retains its original authorship.

The explanations distinguish several kinds of relationship: mechanism to possible mitigation, component to larger process, small model to larger model, information gap to capability gap, alternative observation channels, and methodological disagreement. Weak associations explicitly identify the absent comparison. For example, AI Control and shutdown resistance have not been evaluated as a combined protocol; the interpretability-illusion paper does not directly test the later circuit-tracing method. Their bridges motivate a question rather than inventing a result.

No fallback rationale is generated. An invalid association or a future edge without authored content returns `undefined`. Coverage tests fail when graph metadata and the authored registry diverge.

## How to use the lens

The atlas keeps node navigation and “Why this connection?” as separate controls. A selected bridge fixes its two endpoints in view, then offers four lenses:

- **Questions** shows the two distinct questions and the shared hinge.
- **Methods** operates the existing interactive `ResearchVisual` mechanism for each study. Two-study comparisons have independent mechanism state. A premise opposite a study displays its actual assumptions and uncertainty. Actual method prose remains available in a disclosure. Illustrations retain their existing scale disclaimers and reported measurements where applicable.
- **What follows** exposes the authored reason to compare these endpoints.
- **Where it stops** exposes the specific inference boundary.

“Try the inference” invites a prediction before revealing the boundary. Twenty selected bridges include authored two-choice puzzles about a specific warranted interpretation versus an unsupported leap. Other bridges ask readers to name the untested change of task, scale, method or assumptions in their own words. These responses are local component state: no scores, progress awards, storage writes, provider calls or network requests. Changing or closing the bridge resets the response and mechanism state.

Sources and provenance are optional depth. This disclosure preserves source URLs and library reading-depth labels without implying that the bridge itself represents a full-paper review. It explains that associations are editorial, with no implied citation, agreement, causal relationship, consensus or risk magnitude. The existing atlas return control restores focus to the initiating connection button.

## Source cross-check, 21 October 2026

New bridge copy stays at the level of the existing dossier’s stated question, method and limitations. The following primary-source cross-checks supported the relationship descriptions; they do not upgrade library reading-depth labels or claim a comprehensive scientific re-audit. ArXiv abstract pages were used for broad findings and scope, with no new numerical claims. Research articles and official summaries were checked for the stated relationship and central limitation. The premise/book content remains the existing editorial argument layer, not independently verified empirical evidence.

| Source or group | Cross-check depth and purpose |
| --- | --- |
| [Goal misgeneralization](https://arxiv.org/abs/2210.01790), [learned optimization](https://arxiv.org/abs/1906.01820), [weak-to-strong](https://arxiv.org/abs/2312.09390), [AI Control](https://arxiv.org/abs/2312.06942) | Primary abstracts: distinct goals, theoretical versus empirical status, supervisor analogy, selected coding protocols. |
| [Sleeper Agents](https://arxiv.org/abs/2401.05566), [alignment faking](https://www.anthropic.com/research/alignment-faking), [sleeper probes](https://www.anthropic.com/research/probes-catch-sleeper-agents) | Abstract and official research articles: constructed hidden behavior, preference preservation, internal detection and its transfer limitation. |
| [Emergent misalignment](https://arxiv.org/abs/2502.17424), [reward tampering](https://www.anthropic.com/research/reward-tampering), [reward-hacking generalization](https://www.anthropic.com/research/emergent-misalignment-reward-hacking) | Abstract and official research summaries: different training interventions and transfer outcomes. |
| [Agentic misalignment](https://www.anthropic.com/research/agentic-misalignment), [2026 case studies](https://alignment.anthropic.com/2026/agentic-misalignment-summer-2026/), [shutdown resistance](https://arxiv.org/abs/2509.14260), [in-context scheming](https://arxiv.org/abs/2412.04984) | Official articles and abstracts: simulations, selected conflicts, supplied goals and editable mechanisms. |
| [Reasoning monitoring](https://openai.com/index/chain-of-thought-monitoring/), [monitorability](https://openai.com/index/evaluating-chain-of-thought-monitorability/), [controllability](https://openai.com/index/reasoning-models-chain-of-thought-controllability/), [anti-scheming](https://openai.com/index/detecting-and-reducing-scheming-in-ai-models/) | Official research articles: monitoring channel, optimization, formatting proxy, behavioral mitigation and evaluation-awareness caveat. |
| [Sandbagging](https://arxiv.org/abs/2406.07358), [covert sandbagging](https://arxiv.org/abs/2508.00943), [noise injection](https://arxiv.org/abs/2412.01784), [SAD](https://arxiv.org/abs/2407.04694) | Primary abstracts: elicited capabilities, conditional evasion denominator, weight-access intervention and component awareness tests. |
| [BrowseComp awareness](https://www.anthropic.com/research/eval-awareness-browsecomp), [researcher sandbagging](https://alignment.anthropic.com/2025/automated-researchers-sandbag/) | Official articles: answer-key discovery is not classified as alignment failure; sabotage is prompted and authors expect human detection of these examples. |
| [Toy superposition](https://transformer-circuits.pub/2022/toy_model/index.html), [small-model dictionaries](https://transformer-circuits.pub/2023/monosemantic-features/index.html), [production-model dictionaries](https://transformer-circuits.pub/2024/scaling-monosemanticity/index.html) | Primary article introductions and method descriptions: synthetic mechanism, dictionary extraction and scale change. Original HTML text was retrieved directly when the browser extractor rejected embedded asset size. |
| [Circuit tracing](https://transformer-circuits.pub/2025/attribution-graphs/methods.html), [attention follow-up](https://transformer-circuits.pub/2025/attention-qk/index.html) | Primary article introductions and method descriptions: replacement-model graphs and the specific held-fixed attention gap addressed by the follow-up. Attention HTML was read directly because of extractor size limits. |
| [Interpretability illusion](https://arxiv.org/abs/2311.17030), [reply](https://arxiv.org/abs/2401.12631) | Primary abstracts: intervention versus faithful explanation, positive cases, and disagreement about definitions and evaluation. The bridge preserves this as a dispute. |
| [Debate proposal](https://arxiv.org/abs/1805.00899), [reading debate](https://arxiv.org/abs/2402.06782), [weak-judge comparisons](https://arxiv.org/abs/2407.04622) | Primary abstracts: toy evidence, information asymmetry and broader task dependence; no claim of a directly measured safety guarantee. |
| [Human preference learning](https://arxiv.org/abs/1706.03741), [Constitutional AI](https://arxiv.org/abs/2212.08073), [Concrete Problems](https://arxiv.org/abs/1606.06565), [Off-Switch Game](https://arxiv.org/abs/1611.08219) | Primary abstracts: sources of feedback, organizing framework, and conditional formal shutdown incentives. Existing dossier caveats retained. |
| [Open models](https://arxiv.org/abs/2403.07918), [verification mechanisms](https://arxiv.org/abs/2004.07213), [NIST profile](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf), [international report summary](https://internationalaisafetyreport.org/sites/default/files/2026-02/ai-safety-report-2026-extended-summary-for-policymakers.pdf) | Primary abstracts and official publications: comparative release analysis, proposed evidence mechanisms, voluntary actions, and risk synthesis without policy recommendations. These are not experiments showing enforcement success. |
| [Workplace productivity](https://www.nber.org/papers/w31161) | Publisher abstract retrieved through search after direct-page access returned 403; checked only workplace benefit and heterogeneous scope. Original working-paper source remains the dossier link; no new numerical claim or general net-benefit estimate added. |

## Integration and verification

`ResearchBridge` accepts `{ connection: ResearchConnection, onInspect?: (focus: ConnectionFocus) => void }`. The registry exposes `getResearchBridge`, `getResearchBridgeByEndpoints`, `researchBridgeId` and `bridgeSummary`. Root atlas integration owns edge selection, filter behavior, panel focus and return focus. The component owns lens, mechanism, answer and disclosure state. It imports only the existing corpus, graph, React and mechanism component.

```sh
node --import tsx --test src/observatory/research-bridge-content.test.ts
node node_modules/typescript/bin/tsc -p tsconfig.observatory.json --noEmit
node --import tsx tools/observatory/research-bridge-browser-test.ts
```

The browser check defaults to `http://localhost:5188/explore/#/research/connections`. Override `OBSERVATORY_BRIDGES_QA_URL` for the full route, `OBSERVATORY_CONNECTIONS_QA_URL` for compatibility, or `OBSERVATORY_QA_URL` for the application base. It runs isolated Chromium with `NO_APP_COPY`, blocks APIs and external HTTPS, and writes ignored local artifacts under `out/observatory-bridges-qa/`.

Coverage tests require exact real-edge coverage, unique authored rationales and boundaries, reference integrity, original sources and reading depth, retained metadata authorship, reversal consistency, no invented associations and valid selected puzzles. Browser checks traverse every actual atlas edge, inspect the original sources and depth, operate mechanisms, answer both sides of a puzzle, verify no bridge storage writes, exercise focus/reset/navigation and inspect all lenses at 1440, 1024, 768, 390 and 320 pixels. These are local synthetic checks of the teaching interface; they do not demonstrate user comprehension or independent scientific replication.
