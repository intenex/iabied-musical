# Learning to test a claim

## Edit map

- `src/observatory/neural/learning-demos.tsx`, `training-console.css`, and `NeuralWorkshop.tsx`: the generalization lesson starts with the examples used for training. An optional prediction asks which clue the network might use. After training, an explicit action shows examples where the clues disagree. The workbench remains freely accessible; its calculations are unchanged.
- `src/observatory/neural/AuditSelectionLab.tsx`, `audit-selection.css`, `audit-selection-model.ts`: `#/learn/audit` compares actual trained small networks on a shared selection set, records a choice, then reveals an independent final sample. The route is lazy-loaded in `App.tsx`. The experiment distinguishes a fixed first candidate, selection by the highest score, ordinary sample variation, and a consumed test set.
- `src/observatory/ShutdownIncentiveLab.tsx`, `shutdown-incentive-lab.css`, `shutdown-incentive-model.ts`: an optional experiment in `#/objections/shutdown`. A simplified Off-Switch Game compares acting, asking a person, and stopping. The result is computed from explicit assumptions; it is not a measurement of an AI model or a working shutdown mechanism.
- `src/observatory/ArgumentAtlas.tsx`: the shutdown experiment opens only on request. The smaller-failures objection links to the selection experiment. Neither addition changes the home page or the musical's primary action.
- `src/observatory/experiment-model.ts` and `DecisionRoom.tsx`: whether a failure is covered by routine tests, challenge tests, or neither is chosen separately from capability. Capability no longer determines test coverage by assumption.

## Evidence boundaries

All experiments run locally. No provider calls, recurring jobs, dependencies, or hosted services are added. Their results do not award agreement points or measure a visitor's real-world competence.

The generalization workbench is an actual trained classifier in an authored synthetic setting. A score at the crosshair describes one point; dataset accuracy describes the sampled examples. Neither establishes the behavior of frontier models.

The audit lesson trains its candidate family before evaluating the shared audit cases. All splits use the same generator and separate pseudorandom streams. Its optional repeated experiment includes all declared draws, including negative gaps. The selected model can perform better than the fixed control while its selection score remains optimistic. The classroom recipe was adjusted during development; it is not a preregistered research result. Client-side hiding of a test supports the lesson, not adversarial secrecy. A versioned sessionStorage record remembers only which numbered tests were revealed in this tab, including across navigation and reload. If session storage is unavailable, in-memory tracking lasts only until reload; the page explains that limitation. This metadata carries no notes, scores, answers, or agreement judgments.

The shutdown lesson specializes the Off-Switch Game to two possible utilities and a symmetric human decision-accuracy parameter. It assumes a shared objective, known probabilities, and three available actions. Asking can win, lose, or tie. A favorable toy incentive is not evidence of enforceable shutdown or general corrigibility.

## Sources

- [Cawley and Talbot, 2010](https://www.jmlr.org/papers/v11/cawley10a.html): selection on finite evidence can bias a reported evaluation.
- [Dwork et al., 2015](https://arxiv.org/abs/1506.02629): adaptive reuse of a holdout, distinct from this fixed candidate family.
- [Roelofs et al., 2019](https://papers.neurips.cc/paper_files/paper/2019/hash/ee39e503b6bedf0c98c388b7e8589aca-Abstract.html): empirical counterweight; over 100 competitions showed little substantial overfitting.
- [The Off-Switch Game, 2017](https://arxiv.org/html/1611.08219v2): the role of uncertainty and informative human decisions in an agent's incentive to defer.

## Verification

Local model tests check numerical behavior and data separation. Manual browser tests cover the experiment flows, narrow layouts, keyboard operation, motion controls, and local-only behavior. Release evidence is retained under `out/observatory-qa/nineteenth-release/`; independent reviews retain their own compact receipts. Run only the relevant manual scripts when these features change. No CI or recurring runs are enabled.
