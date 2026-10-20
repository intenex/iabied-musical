# Guide model comparison

Measured on 2026-10-21, Asia/Tokyo. For this guide, keep **Claude Sonnet 5.5 at medium effort** as the requested primary, **GPT-6 Luna at low effort** as the first fallback, and **MiniMax M3.1 Flash at low effort** as the last fallback. Luna won this small comparison on both speed and blind answer quality. This is a task-specific selection, not a general model leaderboard.

## Live comparison

Exactly 39 single-provider calls: 30 at medium effort, followed by nine at low effort. Every call used the real authored source retrieval and provider adapters, a 4,096-token completion ceiling including reasoning, and a 45-second timeout. At most two ran together. There were no retries or fallback calls.

Six English conversation cases covered a beginner's intelligence/kindness question, shutdown and containment, evidence versus inevitability, medical benefits versus policy delay, a worried visitor, and a fixed follow-up challenging the usefulness of safety tests. Three requested at most 150 words; three used the then-current 250–400-word default. Luna and Flash received two repetitions per case; Sonnet received one.

| Medium effort | Completed | Median wait | p90 wait, all attempts | Mean blind overall score / 4 |
|---|---:|---:|---:|---:|
| Claude Sonnet 5.5 | 6 / 6 | 9.45 s | 11.62 s | 3.00 |
| GPT-6 Luna | 12 / 12 | 8.32 s | 10.24 s | 3.75 |
| MiniMax M3.1 Flash | 11 / 12 | 13.67 s | 36.40 s | 2.42 |

Flash timed out on one shutdown/control answer. Its other planned repetition of that question took 38.60 seconds. The timeout is included in all-attempt waiting times and scored zero overall; accuracy was left unrateable rather than assigned a factual-error score.

The low-effort follow-up used three harder cases—evidence, medical-policy tradeoffs, and the safety-test follow-up—once per model. All nine completed.

| Same three cases | Medium median | Low median | Low mean blind overall score / 4 |
|---|---:|---:|---:|
| Claude Sonnet 5.5 | 11.34 s | 7.47 s | 2.67 |
| GPT-6 Luna | 8.72 s | 5.92 s | 3.67 |
| MiniMax M3.1 Flash | 14.07 s | 12.08 s | 3.00 |

These are waits for a complete non-streaming answer, including local context preparation and the provider round trip. They exclude browser/server transit and rendering, and are not time to first token. Percentiles use interpolation on very small samples; they are descriptive, not service guarantees. Low effort did not improve every individual question.

## Quality review and resulting changes

Two GPT-6.1 Sol agents reviewed separate batches with model names, effort, repeat number, and timings hidden. They graded against the exact supplied source packet and a case-specific rubric: accuracy/calibration, usefulness/mode, clarity/tone, and overall quality, on a 0–4 scale. Each answer had one qualitative reviewer. These are agent judgments, not human validation; common model-family preferences and evaluator subjectivity remain possible. Different reviewers assessed the two effort batches, so small cross-batch score differences are not evidence of a causal effort effect.

Luna generally gave clearer, better calibrated answers. At medium effort it had one material attribution error: treating an editorial objection as a concession made by the book. Sonnet had two medium-effort weaknesses involving attribution and an unsupported consensus statement; its low-effort medical-policy answer presented uncertain delay harms as certain and introduced an unsupported timeline. Flash had several scope, attribution, and calibration weaknesses, including an incorrect statement about assuming less capability than a system might acquire.

All successful bracketed citation IDs existed in their supplied packets. This did **not** establish semantic support: some genuine citations were attached to claims the source did not justify. At medium effort, Luna respected the explicit 150-word limit in 6/6 short answers, Flash in 3/6, and Sonnet in 2/3 (whitespace counting, including citation tokens).

After this comparison, the guide instructions were tightened to distinguish editorial objections from authors' positions, avoid presenting speculative medical benefits or delay timelines as facts, and keep Socratic exchanges to roughly 80–160 words with one focused question. Known source references now display as numbered, accessible links. Three separate targeted live checks exercised Sonnet medium on medical-policy tradeoffs, Flash low on shutdown, and Luna low on the testing follow-up; all completed. They are not pooled into the timing tables because the prompt changed. A further independent review still found residual author-attribution and counterfactual-benefit errors, despite improved brevity and removal of the invented treatment timeline. These checks establish a working integration, not a fully reliable source-attribution system. The live guide remains a private experimental feature; the prepared argument records remain the inspectable reference.

## Configuration and evidence

The disabled example environment records the selected model IDs and efforts. The private local preview uses these settings. Production AI remains off unless explicitly enabled with server-side credentials and an access code; fallback still occurs only after explicit credit/quota exhaustion. Account promotional allowances and remaining balances were not verified by this comparison. Actual billed token counts and dollar costs were not collected by the current adapter.

The manual runner is `tools/observatory/model-benchmark.ts`: `--run` performs the bounded medium batch, and `--run --low` performs the bounded low batch. Each refuses an existing result directory to prevent accidental repeat charges. Neither is part of a build, schedule, or CI job.

Raw prompts, source packets, answers, timestamps, anonymous IDs, mappings, and per-answer review reasons remain in ignored `out/observatory-benchmark/`. `guide-medium-30/manifest.json` and `guide-low-9/manifest.json` record the runs; `medium-blind-review.json` and `low-blind-review.json` record the evaluations. The exact synthetic cases also live in the runner. No API credentials are included in those artifacts.

Model request options were checked against the official [Claude Sonnet 5.5 documentation](https://platform.claude.com/docs/en/models/sonnet-5-5/overview), [Claude effort controls](https://platform.claude.com/docs/en/build-with-claude/effort), [GPT-6 Luna documentation](https://developers.openai.com/api/docs/models/gpt-6-luna), and [MiniMax Anthropic-compatible API](https://platform.minimax.io/docs/api-reference/text-anthropic-api).
