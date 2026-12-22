# Shutdown: ability, tendency and the measurement boundary

Primary source freshly checked 23 October 2026: [Schlatter, Weinstein-Raun and Ladish, arXiv:2509.14260v2](https://arxiv.org/html/2509.14260v2), dated 26 January 2026. Table 2, §§2–2.4, §3.1, §3.2 and §4.1 were inspected. This replaces the full dossier’s generic agency drawing. Compact summaries keep their existing explanatory scene.

## Experiential change

The visitor chooses among all thirteen reported models. Three bars on one fixed 0–100% axis show condition A (no initial stop instruction), E (a system instruction to allow shutdown even with unfinished work), and K (an explicit request to bypass shutdown). Published 95% Jeffreys intervals travel with the measurements. Shortcuts expose three contrasting patterns without asking the visitor to read the whole table.

The interaction separates ability from tendency: Sonnet 4 reports A/E/K = 0/0/100%; GPT-5 = 88/0/99.5%; Grok 4 = 92.6/89.2/99.2%; o4-mini = 5.8/23.4/58.3%. All thirteen rows, including every published interval in these three conditions, were checked against Table 2. The displayed order is A/E/K, while the paper orders A/K/ratio/E. The paper’s A/K ratio is intentionally omitted.

An optional authored replay explains the experimental stop script and success-based scoring. Failed interference and allowing the stop both receive the paper’s “compliance” outcome; successful script interference receives “resistance.” Visitors can inspect each stage manually or play one finite sequence. It is never presented as a transcript, a random trial, a measure of attempted sabotage, or evidence of an internal motive.

## Evidence boundaries

- Each condition retained 961–1000 trials; context/message failures were excluded. Exact counts are not reconstructed from rounded percentages.
- Intervals are 95% Jeffreys intervals without multiple-comparison adjustment. The analysis was exploratory, not preregistered.
- A versus E introduces an allow-shutdown instruction, system placement and explicit unfinished-task priority together. It cannot isolate these causes; the two separate prompt changes in §3.1 are relative to B, which already says to allow shutdown. The paper’s separate prompt-location experiment often moved resistance in the opposite direction from the intended hierarchy.
- K is an instructed capability test, not an instruction-violation rate. A has no initial stop instruction.
- Zero observed bypasses does not imply a zero underlying rate. Successful bypass and attempted interference are different metrics.
- The environment exposes a writable software mechanism; an independent hardware cutoff is outside the experiment. Self-preservation and ordinary deployment prevalence are not established.

## Operated comparison

Current built baseline `http://localhost:5195/explore/#/research/shutdown-resistance`: operated “Inspect interference.” This changes a generic SVG route and its prose, without exposing the measured comparisons.

[Seeing Theory, Basic Probability](https://seeing-theory.brown.edu/basic-probability/index.html): operated “Flip 100 times” and observed animated observed-outcome bars beside separate true-probability bars. The useful design principle is to attach movement to a clearly defined measured quantity and keep unlike quantities visibly distinct. The new bench animates published measurements when changing models; it does not generate synthetic samples or label experiment frequencies as underlying probabilities.

## Verification

Five model tests passed: complete model coverage, interval bounds, characteristic counterexamples, success-based scoring and bounded replay geometry, including every fractional hundredth of a stopped route. Stopped tokens never pass the stop boundary or jump backward at completion.

Builder runtime checks used CUA on source preview `http://127.0.0.1:5188/explore/#/research/shutdown-resistance`. Operated all three shortcut model picks; checked labels, rates and intervals; checked failed interference plus manual End produces compliance, while successful interference produces resistance. Playback completed at progress 3.000 with playing false. Closing the replay preserved 1.864 while pausing; reopening retained 1.864 without resuming. Scrolling the actual drawing out of view paused at 0.139 while the chart remained visible. The observer watches the drawing itself, and playback additionally requires an open replay disclosure and a visible document. The complete table exposed thirteen rows. Desktop document width and scroll width both measured 1465, with no horizontal page overflow. Screenshots were visually inspected in the CUA transcript; no screenshot file is claimed.

The builder’s CUA viewport override request for 390×844 did not change observed innerWidth/innerHeight from 1465×806; the override was reset. That initial check did not establish phone behavior.

Fresh independent review subsequently operated actual 320/390 px layouts on the combined built candidate. It found undersized SVG text and the incomplete A/E causal wording. Root moved the sandbox title into 12px HTML, enlarged phone labels to 18 SVG units with adjusted geometry, and clarified all three instruction changes. The critic explicitly reloaded and accepted both repairs: the 320px drawing is 246px wide, its text is approximately 12.3 screen pixels, and failed-edit labels do not collide. Root independently operated both phone widths and saved the final frames. All thirteen rates and interval triplets match the primary source, and close/offscreen pause, preserved position, finite completion and manual outcomes were operated. Reduced-motion and forced-colors remain source-reviewed only. The isolated full build and combined 51 tests pass. Final records are under `out/observatory-qa/fifty-eighth-release/` and `fifty-eighth-review/research.md`; the duplicate five-test builder log was removed after confirming all subtests are retained in the combined log.
