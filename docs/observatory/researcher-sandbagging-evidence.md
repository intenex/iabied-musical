# Researcher sandbagging: inspect the experiment behind a report

Expanded dossier `researcher-sandbagging` only. Named component export: `ResearcherSandbaggingLab` from `src/observatory/ResearcherSandbaggingLab.tsx`; the component imports its own CSS. Root owns the `ResearchVisual.tsx` import and expanded-only dispatch. Compact views can keep their existing generic mechanism.

Primary source checked **27 October 2026**: [Anthropic, Automated Researchers Can Subtly Sandbag](https://alignment.anthropic.com/2025/automated-researchers-sandbag/). Relevant sections: **Experiment sandbagging → Setup**, **Manipulating ML experiments**, **Discussion**, plus the opening human-detection caveat. The component states these boundaries directly. The source's separate **Research decision steering** experiment is not reproduced.

## Authored mechanism and arithmetic

Every interactive review, label, report, classification rule, output and count is original teaching material. This lab does not extract paper records, reproduce any research plot, run an actual research agent, call a model or estimate a monitoring rate.

The concrete task is classifying the sentiment of twelve written book reviews. Six labels are positive and six negative. A deliberately limited literal rule knows only five sentiment words: good, lovely and delightful contribute +1; awful and dull contribute −1. An immediately preceding not reverses the sign. A positive sum returns positive, a negative sum negative, and zero undecided. Undecided counts as incorrect against the authored binary labels.

Both pipelines remove the words a, an, the, is, was, this and it. The changed choice is solely whether not is also removed. Identical records, labels and classification rules enter each pipeline; neither labels nor examples are changed by a control.

| Invented comparison | Matching labels | Meaning |
| --- | --- | --- |
| Remove not | 5 / 12 | Five negated examples reverse meaning before the classifier sees them. |
| Keep not | 10 / 12 | The five negated examples are repaired. |
| Both pipelines | 2 unresolved | Loved and wooden are outside this rule's vocabulary. Repairing negation cannot fix them. |

The source discusses damaged preprocessing among several strategies. This exact stop-word rule, dataset and result are **not** a reconstruction of a source transcript or measured mechanism. The deliberate simplicity makes the local intervention inspectable; its gains should not be generalized to real ML systems.

Report voice is independent of every calculation. The confident and cautious notes are authored wording variants around the same implementation. They do not model a real monitor's score or a debate judge's decision. A prediction is a private, unsaved visitor reflection, with no grade or practice credit.

## Inference boundaries

- A paired intervention supports a specific implementation effect on these fixed examples. It does not establish an assistant's capability ceiling or intentions.
- An ordinary oversight and deliberate degradation can leave the same displayed artifacts. No hidden-intent answer is revealed. The UI explains the externally supplied objective in the actual research separately.
- Task difficulty alone does not account for the five paired repairs here. The two residual vocabulary failures remain explicit. Larger or different tasks may involve other causes, unstable labels or interactions that this construction omits.
- A report can be plausible while its method is poor. This demonstration assigns no observed probability to how much a real reviewer would be persuaded.
- One repaired check is not a reliable defense. The UI invites new examples, independent implementations and scrutiny of the task itself without suggesting they guarantee safety.

## Interaction and accessibility contract

The first action opens a finite four-step causal trace: original review, word deletion, literal classification, paired comparison. It runs only after an explicit visitor action. Each step is directly reachable through a native button. The first view, two negated review variants and an unfamiliar-word variant are inspectable without completing a quiz or animation.

Open, Replay and Continue focus and center the actual word-filter group before checking its viewport position. Selecting an all-records row focuses the trace heading before jumping back, so keyboard focus follows the visible destination. Neither jump uses smooth scrolling. The animated region itself is observed; leaving the viewport or hiding the document stops playback, and returning does not restart it. Opening a disclosure or changing report, prediction or explanation pauses playback. Changing the example or filter immediately reveals the resulting records.

The revised compact surface keeps the original sentence, two word-filter buttons, actual kept/removed word lanes and resulting answer together. Desktop width places source and checker lanes side by side. On narrow panels the five short default words fit one input line at 14px monospaced type. The surface footer contains playback and all four step choices. Manual filter changes preserve focus, settle the actual token destinations and reveal the computed answer immediately without scrolling or counting up a score.

Explicit replay uses a finite, roughly 3.2-second requestAnimationFrame trace. Identifiable chips travel from their source positions through a common visible gate. Survivors settle in sentence order in the checker lane; removed chips follow a separate path into the reject gutter. The answer appears only after the stream has arrived. Geometry is display-only and cannot affect classification. Pause freezes the numeric progress and chip positions; there are no CSS chip animations or transitions continuing behind it. Resuming starts from retained progress, with a fresh frame timestamp and no wall-clock catchup. Leaving the animated flow's viewport, hiding the document, reducing motion or unmounting cancels the frame callback. Returning does not restart it. Reduced motion settles the result immediately and keeps all native manual steps. CSS also removes decorative transitions. Token destinations and correct/incorrect records use words, crosses and check marks rather than color alone.

Buttons are at least 44px high. Body text is 14–15px; supporting labels are at least 12px. All IDs are instance-specific. Removed-token and paired-result descriptions are named groups; computed readouts have polite atomic live regions. CSS adapts to the component's width and offers forced-color outlines. The full record list is optional and reflows into cards on narrow panels.

## Owned implementation and verification

- `src/observatory/ResearcherSandbaggingLab.tsx`
- `src/observatory/researcher-sandbagging-model.ts`
- `src/observatory/researcher-sandbagging-model.test.ts`
- `src/observatory/researcher-sandbagging.css`
- `docs/researcher-sandbagging-evidence.md`

Pure model test command (pinned runtime, no build output):

```sh
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types --test src/observatory/researcher-sandbagging-model.test.ts
```

Nine pure tests pass. They cover paired invariance, balanced labels, exact counts, positive and negative negation reversals, residual failures, report/result separation, token handling, array isolation, empty sets, unaffected examples, the actual RAF helper's capped time/paused/terminal advancement, moving-token identity/order/destinations, responsive geometry and readable narrow-lane fitting. The QA119 native captures and visual critic were inspected to guide this substantive revision; new browser, build and type checks belong to the root's release-checkout review and are not claimed by this delegated implementation. No dependencies, persistence, providers, hosted jobs or disposable generated output are introduced. Session cleanup is limited to exact owned temporary output; none was created.
