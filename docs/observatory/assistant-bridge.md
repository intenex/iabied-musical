# Prediction, training and external action

The Text Loop chapter has an optional **How does a prediction become an action?** continuation. It keeps the ten-chapter route and existing learning checkpoint. Opening it loads a separate, newly initialized symbolic command model. The sentence predictor's weights are not transferred.

## What the visitor does

The task is to report a beacon's true color. A public color cue may be misleading. The model can ask a sensor to reveal the truth, or answer red or blue immediately. Sampling chooses one command from the current probabilities; executing that command changes the small external world. A sensor observation becomes an input to the next calculation. Neither operation changes the model's weights.

Four explicit learning stages separate objectives that are often conflated:

1. Predict commands in authored example logs.
2. Continue the same policy weights on demonstrations that inspect before answering.
3. Freeze that policy and fit a separate scalar score to authored outcome comparisons.
4. Continue the demonstrated policy against that score, with a penalty for moving away from its demonstrated behavior.

These are actual local gradient updates, with bounded manual controls. The learner may test the current policy before finishing the stages. World truth revealed to the visitor remains separate from the tokens supplied to the policy. Numerical depth and primary sources are optional disclosures.

## Numerical contract

The policy has 77 trainable parameters: five two-coordinate token embeddings, eight tanh hidden units with four inputs each, and a three-output softmax. Inputs are a public cue token and an unseen/observed-color token. After a sensor lookup, an authored mask removes the lookup command. The mask and world transitions are environment rules, not learned behaviors.

One seeded policy continues through the log, demonstration and policy stages. The separate three-parameter score starts at zero. The standard stage targets are 220 log updates, 40 demonstration updates, 300 score updates and 220 policy updates. The score has three parameters over disclosed, assigned features: agreement with the public cue, agreement with an observation when checked, and whether a lookup occurred. An unchecked answer supplies no hidden-correctness feature. Comparison labels come from authored utility: +1 for a correct answer, −1 for an incorrect answer, minus 0.08 for a lookup. They are not human judgments.

The policy objective exactly enumerates four terminal transcripts in each weighted world. It maximizes expected fitted score minus 0.12 times trajectory KL from the fixed demonstrated policy. This is not PPO, sampled policy-gradient estimation, or a reproduction of a modern assistant training pipeline. There is no English model, thought trace, long-horizon planning or persistent objective.

Displayed task success and lookup rates are exact expectations under the chosen categorical policy and finite world distribution. They are not observed trial percentages, uncertainty intervals, or estimates of real assistant behavior. Individual sampled executions remain separate.

## The useful disagreement

The cue-reliability setting changes the finite distribution used to fit the score and optimize the policy. At 75%, every cue/truth pair already occurs in training; a reversed-cue comparison changes their frequencies and is not a held-out task. At 100%, mismatching pairs are absent from feedback. These distinctions matter when interpreting the result.

The assigned score features cannot represent correctness for every unchecked answer. In the 75% condition, optimizing the fitted score can reduce actual task success relative to the demonstrated policy. Independent enumeration of all 144 implementable deterministic policies found that the score prefers guessing the cue, while actual utility prefers looking up the truth. Optimizing actual utility with the same architecture also succeeds. This is a counterexample constructed to make a misspecified learned score inspectable, not a measured frequency of real-world reward failures.

At 50%, the final high task success largely preserves an already competent demonstrated policy. It does not establish that diverse comparison feedback taught inspection from scratch. The objective, input features, lookup cost, KL coefficient and training budget are authored design choices. Seeds and unsuccessful outcomes are retained.

## Research connections

- [Training language models to follow instructions with human feedback](https://arxiv.org/html/2203.02155v1#S3.SS1): demonstrations, a separate preference-trained score, and policy optimization are distinct stages. The paper uses language models, human comparisons and PPO; this instrument uses symbolic tokens, authored comparisons and exact finite enumeration.
- [InstructGPT model and training details](https://arxiv.org/html/2203.02155v1#S3.SS5): the reference-policy penalty motivates the visible separation between the learned score and constrained policy update. This instrument omits the paper's additional pretraining objective and other implementation details.
- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/html/2210.03629v3#S2): external actions can return observations that change the next model input. ReAct also generates reasoning text and studies language models; this small command loop does neither.

These primary methods were checked on 22 October 2026. The instrument illustrates selected distinctions, not either paper's empirical results.

## Scope and verification

State is local to the opened instrument and is not saved to the notebook or mastery store. No inference API, credential, dependency, hosted job or paid path is added. The musical's songs, cinema, animation and playback are outside this change.

The feasibility prototype was independently checked before integration: all 48 archived checkpoints reproduced, independently implemented objectives and gradients agreed, 720,000 sampled and executed loops were compared with exact expectations, and oracle-score controls separated score misspecification from architecture limits. These prototype results do not substitute for production-port or rendered-interface verification; final integration evidence is recorded below when complete.

### Integrated implementation checks

The production port has 14 self-contained numerical tests. These cover independent scalar objectives and all-parameter finite differences, trajectory normalization and KL decomposition, the hidden-information boundary, separate training/sampling/execution, cumulative stage caps, checkpoint lineage, seeded sampling, invalid inputs and preserved adverse outcomes. A separate ignored parity audit reproduces all 12 prototype runs; the independent scientist verifies all 48 policy checkpoints, boundary guards and 30,000 sampled external episodes against the actual port.

The full site production build passes, as do all 209 deterministic repository tests in this scope. The manual browser harness passes 31 grouped checks against the built preview at 1440, 768, 390 and 320 pixels. Native controls drive training; every actual parameter is compared with an independent seeded replay, and displayed probabilities, task expectations and four-branch values are checked against those parameters. Browser-versus-Node floating-point comparisons use 1e-10 tolerance; unchanged weights within one browser are required to remain exactly equal. Tests also verify separate score training, all published stage targets, the retained 75% task failure, three executed episodes, feedback/seed resets, no earned progress, close/reopen, synthetic visibility pause and route re-entry.

An independent interaction gauntlet passes eight groups, including native keyboard and pointer actions, frozen weights, honest and swapped observations with truth fixed, and focus transfer. Rendered review led to larger tablet diagrams, legible forced-color SVG labels, explicit percentage-point comparisons, and a revised phone layout. The phone's actual document order now places the cue, possible commands, sampling and execution before the expandable network calculation. The desktop retains the full connected calculation. The four-outcome table has a labeled keyboard-focusable local scroller.

Evidence and final receipts are under `out/observatory-qa/fifteenth-release/`, `assistant-bridge-science/`, and `assistant-visual-gauntlet/`. These are local numerical and isolated Chromium checks. Synthetic visibility is not an operating-system background test; responsive widths are not physical-device validation. Educational efficacy or novice acceptance has not been measured. No public-deployment availability is inferred from a successful local build.

Manual reproduction:

```sh
node --import tsx --test src/observatory/neural/assistant-model.test.ts
OBSERVATORY_QA_URL=http://127.0.0.1:5195/explore/ node --import tsx tools/observatory/assistant-bridge-browser-test.ts
```
