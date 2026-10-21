# The pair loom: a bounded local sequence lab

`SequenceLab` is optional depth after the hand-authored Transformer demonstration. Its two attention-only blocks really train in the browser. It begins at deterministic random initialization; no trained checkpoint is loaded. “Teach the pattern” requests 200 real updates, in caller-started chunks of at most 20. No training is scheduled before that action. Training never writes course progress, calls a provider, saves a checkpoint or uses a text corpus.

The visual instrument shows the editable symbol strip, actual attention paths through both passes, final-query probabilities and the rule answer together. Only the second pass’s final destination is drawn in the loom because that row feeds the displayed readout. The optional matrix inspects every causal route in either pass. Line width and brightness follow actual softmax coefficients. The probability bars use a fixed zero-to-one scale with no minimum fill. Vector ribbons explicitly disclose their individual scales and show all numerical coordinates as text.

## Scientific contract

This is an original **fixed-layout two-pair lookup** task, not a language model, arbitrary-distance induction learner or reproduction of a research paper. A training example is `a b c d q`, where the four payload symbols are distinct and `q` repeats either `a` or `c`; the target is the symbol immediately following that earlier key. There are six familiar symbol identities, not an unseen-vocabulary test.

There are 720 exact strings. FNV hashing the four-symbol payload assigns whole payload permutations to 596 training strings and 124 measured-only held-out strings, keeping both query variants together. Some reversed pair associations appear across splits: the test withholds exact permutations, **not all underlying associations**. Held-out loss or accuracy never supplies gradients. Generated earlier-value counterfactuals may themselves occur in training and are labeled causal probes rather than another held-out score.

The model has 1,380 trainable scalar parameters:

- Six learned token vectors and seven learned absolute-position vectors, dimension 12.
- Two causal, single-head residual attention blocks, each with learned 12×12 Q, K, V and O matrices.
- A learned 12×6 final readout. No MLP, normalization, biases or prescribed answer vectors.

With row-vector notation:

```text
x0[i] = token[t[i]] + position[i]
Q = x WQ; K = x WK; V = x WV
A[i,j] = causal-softmax_j(Q[i] · K[j] / √12), j ≤ i
xNext[i] = x[i] + (Σj A[i,j] V[j]) WO
logits = xFinal Wreadout
P = softmax(logits)
loss = −log P[last row, target]
```

Only the final query row receives cross-entropy loss. Earlier-row readouts are not trained predictions. Position rows 5 and 6 retain initialization because training strings have length five. The UI’s shifted-gap challenge inserts a spare symbol between pairs, making a six-symbol input. This changes the layout **and** uses a never-trained position row. Failure there is a visible limit, not a hidden test.

The analytic gradient covers every parameter group. Adam uses rate .01, batch size 24 sampled solely from training, and global gradient norm clipping at 1. Update requests are capped at 20 per call and 1,600 lifetime steps per reset. The standard seeds 21, 73 and 137 reach perfect training and exact held-out-permutation accuracy by 400 updates in the unit tests; their shifted-gap accuracy stays below 95%. This is finite-task, desktop evidence rather than a guarantee about other tasks or devices.

## Interventions and lifecycle

All edits and probes first stop active training. Inputs, causal interventions and patch comparisons use one frozen checkpoint. No intervention mutates weights.

| Control | Actual operation |
| --- | --- |
| Erase route | Remove one `A[row,source] × V[source]` summand before O; all attention coefficients remain unchanged. |
| Block route | Set its score to negative infinity and renormalize the surviving causal coefficients. Removing row 1’s sole route is disabled. |
| Erase row write | Keep the incoming residual but remove that destination’s entire attention write. All inbound loom routes are dashed to show the removed write. |
| Restore clean | Rerun inference without the intervention. |
| Patch old r2 | In a changed first-key probe, replace the complete pass-1 residual row 2 with its original vector; rerun pass 2/readout. |
| Patch other r4 | Apply the same full-vector patch at the other value row as a control. |

A full residual patch transports symbol and context information together; it does not identify a disentangled feature. A final-pass route write has an exact additive effect on that destination’s **logits**, before softmax. It is not an additive probability contribution. First-pass edits can change second-pass Q/K/softmax. Removing a non-final row’s final-pass write cannot affect the final-query output; the UI explains that architectural no-effect control.

`SequenceLab({active?: boolean})` defaults to active. Closing the parent disclosure sets `active=false`; a layout effect cancels its scheduled frame, freezes its optimizer and retains the model. Reopening never resumes training automatically. Freeze and reset cancel suspended continuations using a generation token. Reset reconstructs the seeded model and optimizer from scratch. Unmount cancels the pending frame. There is no decorative autoplay motion; reduced motion is respected.

## Verification

From the repository root with the existing Node 22 runtime:

```sh
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH node --import tsx --test src/observatory/neural/sequence-model.test.ts
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH node node_modules/typescript/bin/tsc -p tsconfig.observatory.json --noEmit
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH node --import tsx tools/observatory/sequence-lab-browser-test.ts
```

The browser check defaults to the **actual application** at the already-running loopback server on port 5188, opens the Transformer chapter’s lazy bridge, and verifies closing/reopening it plus route unmount/remount through the Neuron chapter. Set `OBSERVATORY_QA_URL=http://127.0.0.1:5195/explore/` to use an already-running production preview. It launches Playwright’s `chromium` channel with the repository’s `NO_APP_COPY` guard, blocks external/API/non-GET requests and closes its context/browser in `finally`. It does not start a server, modify dependencies or create a hosted job. For the isolated component evidence only, opt in with `SEQUENCE_LAB_QA_HARNESS=1`; that creates ignored harness files and accepts `SEQUENCE_LAB_QA_URL` as a harness URL override.

Model tests check all 1,380 derivatives with independent central differences, exact causal prefixes and extensions, split isolation, normalization/finite outputs, three seeded learning runs, shifted-gap failure, bounded updates and cancellation, deterministic reset, evaluation immutability, final-pass additive logit identities, and changed-value residual-patch/control behavior. Browser checks inspect fresh initialization, real training, query changes, erase/block controls, readable coordinates, patch/control, gap results, 44-pixel controls, overflow at 1440/390/320, reduced motion, freeze, inactive retention, reset and unmount. Cancellation clicks are triggered at observed update boundaries because a full 200-step run can finish before Playwright’s usual stability-click latency.

Artifacts belong under `out/observatory-qa/twelfth-sequence-build/`: before/trained/mechanism screenshots, `browser-checks.json`, source hashes, and reproducible verification transcripts. Independent mathematical review lives under `out/observatory-qa/twelfth-sequence-review/`; it compares the typed port against the validated feasibility prototype, rather than only comparing the implementation against itself. No physical mobile performance, assistive-technology study, novice-learning efficacy or production deployment is implied by these local checks.

## Research relationship

The motivating `A B … A → B` pattern comes from [Olsson et al., *In-context Learning and Induction Heads* (2022)](https://arxiv.org/abs/2209.11895), whose abstract distinguishes causal evidence in small attention-only models from correlational evidence in larger models with MLPs. The paper’s abstract was checked on 22 October 2026. This lab implements its own small task, split and optimizer; its results support only this toy and measured distributions. It does not reproduce the paper’s experiments or establish its broad in-context-learning hypothesis.
