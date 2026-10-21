# Monitor Lab

The research entrance now starts with a small audit before the collection. A visitor sets an alarm cutoff, optionally predicts how many faults will pass, and opens the answer key. The same 24 cases then become a live confusion matrix: missed faults, caught faults, correctly passed results and false alarms. Selecting a cell opens an individual case with both scores, the cutoff and the actual recomputed decision.

## Calculation and boundaries

`monitor-lab-model.ts` contains all 24 authored cases, six fault labels and two score lists. These are teaching data. Scores are suspicion points, not probabilities or measurements from a model. A case is flagged when its score is at least the cutoff. Two-monitor mode combines alarms with OR; the repeated-score comparison uses the first list twice, while the different-score comparison adds the second list. The latter is not statistically independent.

At cutoff 60, one monitor misses four faults and raises four false alarms. Repeating that monitor changes nothing. Adding the different score list misses two faults and raises five false alarms. Case 24 is missed by both at that cutoff. Moving the cutoff changes each selected case, the matrix and the comparison immediately. Every result is from this finite batch; none estimates real deployment safety, intent or future failure probability.

[AI Control](https://arxiv.org/abs/2312.06942) supplies the research context of testing monitoring protocols under explicit assumptions. [Scikit-learn's confusion-matrix documentation](https://scikit-learn.org/stable/modules/model_evaluation.html#confusion-matrix) supplies the metric definitions. The lesson isolates the threshold decision; it does not reproduce the paper's protocol or simulate an adversarial model.

## Interaction and accessibility

Truth stays masked in both the board and optional score table until the audit opens. The optional first prediction retains its own cutoff, comparison mode and result; changing the live calculation cannot rewrite that record. Inspecting a cell focuses a visible case selector. Back to outcomes restores the initiating cell, or the cutoff when that cell is now disabled. Reset clears predictions and inspection, restores the initial settings, and focuses the persistent cutoff input. Native range, select, buttons and disclosures support keyboard use. Diamond/circle shapes, labels and counts carry the distinction in addition to color.

The experiment uses only component state. No API, local-storage mutation, learning credit, hosted job or dependency is involved. Browsing or agreeing with a claim earns no credit. Existing research filters, collection, connections and sources remain below it; the six-field map is optional depth.

## Local verification

- Four deterministic model tests check all 303 cutoff/mode combinations, exact partition counts, threshold monotonicity, repeated-monitor equivalence, OR behavior and known fixtures.
- `tools/observatory/monitor-lab-browser-test.ts` exercises the actual research entrance at 1440, 768, 390 and 320 pixels: masked truth, optional predictions, exact counts, individual case recomputation, keyboard extremes, source table, focus transfers, reset/reload, no stored credit and no page overflow.
- An independent review recomputed 36 UI combinations and inspected rendered desktop and phone layouts. It found and drove repairs to pre-audit truth masking, reset focus, first-action placement, visible toy scope and keyboard case inspection. Its final focused recheck found no remaining blocking finding, including return focus when the original cell becomes disabled.

Evidence lives in ignored `out/observatory-qa/monitor-lab/` and `sixth-research-critic/monitor/`. Browser API transports are blocked. These are local calculation and interaction checks, not evidence of novice learning efficacy or public-site deployment.
