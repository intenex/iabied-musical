# Observatory source and editorial notes

Prepared 2026-10-21 for the educational companion. These notes describe the scope of the source work, not a comprehensive assessment of AI risk.

## Book coverage

Read the introduction, all fourteen numbered chapters, and the Part II Coda from the user-supplied EPUB of *If Anyone Builds It, Everyone Dies*. The extraction preserved chapter boundaries. The content map follows the book's main technical, institutional, and policy argument. Endnotes were not exhaustively audited. The authors' online resources index, the chapter-companion landing pages, and selected topical supplements were checked during independent review; this was not an exhaustive review of the online supplements.

All public-facing content in `src/observatory/content.ts` is original paraphrase or editorial analysis. No full book text, extracted passages, EPUB, or local source path should enter a public build. Public companion links are reading pointers; a source link does not independently verify every sentence in an entry.

The [authors' resources index](https://ifanyonebuildsit.com/resources) lists individual companion pages for chapters 1–6 and 10–13. Chapters 7–9 share the [Part II companion](https://ifanyonebuildsit.com/ii). Chapter 13's companion states that chapter 14 has no separate online appendix, so chapter 14 entries link to the general resources index with an explicit label. Do not generate numeric `/7`, `/8`, `/9`, or `/14` companion links. Direct automated fetches met a Vercel security checkpoint; readable indexed pages and the authors' own table of contents supplied the verification.

The EPUB has a numbering trap: its Coda is `chapter010.xhtml`; numbered chapter 10 begins in `chapter011.xhtml`, and numbered chapter 14 is `chapter015.xhtml`. Use chapter title and section in the interface; EPUB filenames are internal locators only.

## What the map represents

Thirteen claims cover physical possibility, research feedback, opacity, agency, goal generalization, values, instrumental incentives, physical power, irreversible testing, safety research, race incentives, policy, and the final extinction conclusion. Twenty-three objections cover the central capability, alignment, control, and governance challenges, including competing or defensive AI, possible AI welfare, and the safety/accountability tradeoffs of open weights. This covers the book's main case, not every argument or possible objection.

An edge records a premise or supporting dependency, not logical sufficiency, empirical causation, or an independent probability. Do not multiply user confidence ratings into an extinction probability. Some mechanisms are alternatives rather than mandatory links: an intelligence explosion amplifies concern but is not necessary in every version of the argument.

The book explicitly presents Part II's Sable story as illustrative rather than a prediction of its particular pathway. Chapter 4 likewise disclaims forecasting the precise preferences illustrated by the Mink vignettes. Historical analogies show why a mechanism deserves attention; they do not calibrate its frequency. The authors themselves express much higher confidence in the final outcome than many researchers share.

The objection responses paraphrase the book's position. The remaining uncertainties and proposed evidence tests are editorial analysis; they are not attributed quotations or claims that the authors concede each point.

## Selected primary research checked

- [Shah et al., Goal Misgeneralization (2022)](https://arxiv.org/abs/2210.01790): the abstract demonstrates goal misgeneralization in particular learning systems; catastrophic extensions are hypothetical. Supports the existence of a mechanism, not the claim that nearly every advanced system fails.
- [Anthropic / Redwood, Alignment faking (2024)](https://www.anthropic.com/research/alignment-faking): research summary, experimental setup, analyses, and caveats read. The setup introduces a conflict with earlier harmlessness training. The authors expressly do not demonstrate malicious goals or inevitable dangerous faking. Supports concern about evaluation and training behavior, not proof of malicious global intent.
- [Greenblatt et al., AI Control (2023; revised 2024)](https://arxiv.org/abs/2312.06942): abstract checked. Evaluates protocols against intentional subversion in a limited programming setting and reports improvements over baselines. Supports control as a substantive research counterargument; does not establish control of arbitrary superintelligence.
- [OpenAI, Weak-to-strong generalization (2023)](https://openai.com/index/weak-to-strong-generalization/): research summary read. Reports initial supervision results, task failures, and disanalogies. Supports empirical progress and its limits. Does not resolve the full alignment problem.
- [Leike et al., AI Safety Gridworlds (2017)](https://arxiv.org/abs/1711.09883): abstract checked. Small environments separate intended performance from observed reward and test interruption, side effects, reward gaming, and distribution shift. These are demonstrations in toy settings, not estimates of real-world catastrophe.
- [Irving et al., AI Safety via Debate (2018)](https://arxiv.org/abs/1805.00899): abstract checked. Proposes adversarial debate as an oversight approach, reports an initial limited experiment, and identifies empirical questions and scaling weaknesses. This is a research direction, not evidence that global multi-AI defense works.
- [Schroeder de Witt et al., Open Challenges in Multi-Agent Security (2025; revised 2026)](https://arxiv.org/abs/2505.02077): abstract checked. Presents a threat taxonomy and research agenda for interacting agents. It supports taking both helpful interaction and systemic vulnerabilities seriously; it does not establish unavoidable collusion or catastrophe.
- [Anthropic, Exploring Model Welfare (2025)](https://www.anthropic.com/research/exploring-model-welfare): project page read. Describes a research program and acknowledges deep uncertainty about consciousness and moral status. It is not a finding that any particular model is conscious. The authors' [Effectiveness, Consciousness, and AI Welfare](https://ifanyonebuildsit.com/5/effectiveness-consciousness-and-ai-welfare) supplement separately states that conscious AIs would deserve rights and good treatment.
- [Kapoor et al., On the Societal Impact of Open Foundation Models (2024)](https://arxiv.org/abs/2403.07918): abstract and [authors' project page](https://crfm.stanford.edu/open-fms/) checked. Distinguishes benefits of access and scrutiny from inability to recall weights or monitor downstream use, and calls for marginal-risk comparisons. Neither openness nor closure alone establishes safety.

These nine items are selected mechanism and counterargument checks, not a systematic literature review or an up-to-date survey of everything published after the book. No external paper is cited as establishing the title's conclusion. The additional objections are editorial analysis and cite the authors' own [many-AI](https://ifanyonebuildsit.com/10/what-if-there-are-lots-of-different-ais) and [debate/oversight](https://ifanyonebuildsit.com/11/what-if-we-made-ais-debate-compete-with-or-oversee-each-other) supplements where relevant.

## Conditional thought experiments

The following are research-derived design candidates, not a shipped-feature inventory. The current companion implements the greenhouse Wish Machine and Decision Room; these notes also preserve ideas for later experiments.

1. **Same examples, different rules.** Give several candidate objectives identical scores on a finite training set. Let the visitor select a new situation and see their choices diverge. Explicitly disclose which candidate rules were supplied; do not imply a measured distribution over real model goals.
2. **Goals and affordances.** Compare a satiating task, an open-ended task, and a task with a stable human-protection constraint. Change access and resource cost. Resource seeking should disappear under some settings; it is conditional on the objective, not an unavoidable property of intelligence.
3. **The oversight gap.** Vary observation error, independent checks, action permissions, and reversibility. Let defense succeed as well as fail. An error rate chosen for the game is a modeling assumption, not a measurement of future AI monitoring.
4. **The shared-risk race.** Make private rewards, shared losses, monitoring, and reciprocal commitments visible. Show how cooperation changes incentives. Do not encode the authors' preferred policy as the only route to a good result.
5. **Feedback with friction.** Change research returns, verification time, compute supply, and experimental throughput. Show growth that saturates as well as growth that accelerates. The graph is a consequence of its equation and settings, not a timeline forecast.

None needs paid model calls or hosted jobs. A later AI guide should retrieve these small authored records, clearly separate the book's claims from the guide's reasoning, cite exact chapter locators, and avoid claiming that toy outcomes establish real-world probabilities.
