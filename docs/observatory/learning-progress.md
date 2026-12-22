# Observatory learning practice

The progress map records answers to authored questions, not time spent, pages viewed, book agreement, persuasion, intelligence, or a percentage of knowledge. The constellation has ten topic nodes; each lights after one correct answer in that topic. Each star is a pointer and keyboard accessible link that selects its topic and focuses the practice heading. Matching topic buttons provide a text alternative. At narrow widths the map changes to a two-column constellation with a 400 × 700 viewBox; star, path and decoration coordinates change together so the labels remain readable. Lines are decorative connections rather than prerequisites. The drill reader presents one question at a time with previous/next controls, an index, a topic filter, and recorded-history context. All 18 questions remain accessible; changing filters does not erase recorded attempts. No streaks, leaderboards, subscriptions, API calls, or scheduled jobs are involved.

## Authored coverage

There are 18 transfer drills covering signals, gradient updates, held-out evaluation, distribution shift, goal generalization, distributed representations, superposition, attention, causal interventions, observational confounding, denominators, interpretability, correlated oversight failure, permissions, reward proxies, human comparisons, and conditional arguments.

Fourteen selected research dossiers include an individually authored method or interpretation puzzle. Other dossiers intentionally have no generic quiz. The component labels the curated coverage. Every study puzzle links to that dossier's original primary source after feedback. The copy is based on the research corpus's bounded descriptions; it does not claim a new paper review. Workshop checkpoints use the same component and log.

## Interaction and evidence

`LearningCheckpoint` accepts `{id, topic, question, choices: {id,text,explanation}[], correctId, sourceIds?, title?}`. It requires an answer prediction before revealing explanations and records confidence before checking. Explanations, the correct answer, and answer-source links are conditionally rendered only after submission. Native radio groups support keyboard navigation, and one polite live region announces feedback. Choices are deterministically rotated by question ID so the correct answer is not always first. A retry clears the selection and moves focus back to the first choice.

Each distinct question answered correctly earns 10 practice XP once. Correcting an initial error can earn that question's unique credit; the original wrong prediction remains in first-attempt and confidence counts. Repeating an answer earns no additional XP. A correct first response on a later visit, at least 24 hours after the previous recorded attempt, earns a retest marker once, with no extra XP. A retry after feedback in the same component session cannot earn that marker. This is self-reported browser practice and cannot verify retention, prevent deliberate editing, or distinguish honest returns from browser reloads. We do not label it mastery.

Four small milestones describe concrete actions: one correct answer, correct answers in three topics, an initial miss followed by a correct response, and a delayed successful retest. No preferred ideological conclusion is graded. First-prediction confidence is descriptive: counts of correct/confident answers are displayed with sample-size and topic limitations, without a diagnostic score.

## Data contract

`learning-model.ts` exports `LearningTopic`, `Confidence`, `Challenge`, the authored drill and research banks, `applyAttempt`, `parseLearning`, `learningSummary`, and the versioned key. Fixed IDs in authored components are trusted application registrations. Stored unknown IDs and topic mismatches are rejected before they can add visible XP or consume the recording budget. The workshop, reasoning, and room checkpoint IDs are registered centrally so their recorded evidence appears even before visiting the workshop again.

`recordAttempt({challengeId, topic, correct, confidence?, practice?})` records a prediction. Components register fixed IDs via `registerLearningChallenge`. The `practice` flag prevents feedback-informed retries from earning a delayed retest. `useLearningProgress()` returns a stable snapshot:

- `data`: `{version: 1, records: LearningRecord[]}`.
- `durable`: whether the latest browser-storage operation succeeded.
- `recovered`: whether unreadable or structurally invalid records were detected when loading.
- `summary`: `{xp, solved, attempted, retested, firstCorrect, practiceAttempts, confidentTotal, confidentCorrect, topics}`. Each `topics[LearningTopic]` has `{attempted, solved, retested}`.

Each record stores a registered question ID, topic, bounded attempt count, first outcome/confidence, last-attempt time, optional first-success time, and optional retest time. It stores no free text, notes, or raw answers. Data has a 400,000-character input limit, 1,000 records inspected, and a shared 1,000-attempt limit. At the cap the questions remain usable but recording stops; the page explains this and offers export or erase. Timestamps must be finite and ordered. Duplicate IDs, malformed counts and invalid topics are discarded. Data cannot register a challenge or select its topic. Known IDs can still be edited by a local user, hence the explicit self-report boundary.

Storage key: `iabied.observatory.learning.v1`. Nothing is uploaded or synced. Storage failures leave a usable in-memory log and a visible warning. Storage events update other open tabs. Export downloads only this learning log plus a timestamp and notice. Erase requires a specific inline confirmation and removes only this key; the existing notebook key and unrelated origin storage remain untouched. It does not promise removal if browser storage rejects the delete operation.

## Verification

The model test suite checks unique XP, feedback-informed retries, delayed retests and clock rollback, first-prediction confidence, unknown IDs, topic mismatches, cap-poisoning rejection, registration, global bounds, malformed recovery, duplicate filtering, timestamp ordering, zero-time success, all ten drill topics, valid answer keys, and study-source resolution. Browser checks cover answer withholding, real prediction/feedback persistence, retry credit, topic filtering, narrow screen overflow, storage warnings, export and scoped erase. These checks establish the behavior of the practice tool, not educational efficacy or durable retention.
