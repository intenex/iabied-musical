# One word model, from learning to an intervention

The Transformer lesson now offers **Train a word model. Investigate its answer.** beside its main instrument. The four-step investigation makes an existing numerical experiment easier to follow: teach a small attention word model, keep an owned frozen copy, fit a separate eighteen-piece microscope to its activations, and test a piece's effect on the copied model's actual next-word readout.

This is separate from the main lesson's assigned transformer block. It reuses the existing `attention-text-model.ts`, `text-feature-model.ts` and `sequence-model.ts` computations. It does not add another neural model, training algorithm, synthetic feature generator, provider request or saved learner record.

## Four steps and one retained investigation

**Train** starts with the existing seeded random word-model weights. Explicit training uses the authored teaching sentences and the existing bounded chunks. Changing the first noun keeps the current weights and changes only the input. The current prefix, model's actual next word, probability and given answer remain beside the controls. Misses remain visible. The diagram says **Model weights**, which is accurate before and after training.

**Freeze** explicitly captures the current model parameters and metadata through the existing copy function. The copy belongs to the microscope session; it does not alias the live word-model weights. A provenance strip distinguishes live word-model updates, frozen-copy updates and separate microscope updates. An untrained copy remains possible and is identified as untrained.

**Inspect** explicitly trains the existing 12 → 18 → 12 ReLU sparse autoencoder on the frozen model's final-position residual vectors. Only the microscope learns. Original and rebuilt twelve-number vectors use a shared plotting scale. Numbered pieces, their strengths, bright fitting examples and reconstruction error remain available. A piece number is an identifier, not a supplied semantic meaning. Small reconstruction error does not establish a clean concept.

**Test** subtracts a selected learned piece's contribution from the original residual and recomputes the copied word model's actual readout. The leftover reconstruction error stays in the stream. The original and edited bars show probability of the same original winning word on a 0–100% scale; each outcome also names its own highest-probability word. Feedback distinguishes an exact no-effect result, changed probabilities with the same winner, and a changed winner. Restoring the piece is the exact zero-edit control.

The Test vector is the **Full contribution · piece N (reference)**, not a depiction of the currently applied edit amount. Its caption separately states the **Actual edit**, including a retained partial percentage. A 50% removal from the full microscope therefore remains 50% when returning to the guide; it is neither silently reset nor described as full removal.

One conditional bridge lazily loads one word learner. Its single microscope instance remains mounted after first use, hidden and inactive when returning to Train. The compact guide and optional full instruments share their existing component state. Opening complete controls does not instantiate a second learner or a second copy. Later live word-model training leaves the earlier copy and its pieces intact; returning displays the older-copy warning. Taking a fresh copy explicitly replaces that investigation and resets its microscope updates.

Opening, navigation and selecting inputs never train automatically. Stage changes cancel scheduled work, and explicit stage navigation focuses the named heading. Existing chunk limits, pause, hidden-page, offscreen, close and unmount cancellation remain. A dynamic change enabling reduced motion also stops both trainers and requires an explicit training action to resume. The microscope listener is removed on teardown; disabling reduced motion does not resume work.

## What the experiment establishes

The original residual equals its reconstruction plus leftover error. Replacing the entire residual with its reconstruction discards that error; removing one contribution from the original residual retains it. These are different experiments and remain separate in the complete instrument.

The new-prefix menu excludes exact inputs used by either fit, using the existing deduplication and split rules. Its familiar words and related sentence patterns still overlap with training. Once examined, these finite examples are exploratory checks. They do not measure open-ended language generalization.

The temporary conclusion activity asks what the observed intervention supports. A local output effect does not identify a piece's complete meaning or the model's whole normal algorithm. A quiet piece and an unchanged result remain valid observations. Neither reconstruction nor a successful edit establishes language understanding, safety, or behavior on all future inputs.

The retained primary references are [Vaswani et al., Attention Is All You Need](https://arxiv.org/abs/1706.03762) for attention architecture and [Gao et al., §2.2](https://arxiv.org/html/2406.04093v1#S2.SS2), [§4.1](https://arxiv.org/html/2406.04093v1#S4.SS1) and [§4.5](https://arxiv.org/html/2406.04093v1#S4.SS5) for the ReLU sparse-autoencoder baseline and separate reconstruction/latent-ablation evaluations. The existing source ledger is `docs/text-feature-evidence.md`. The classroom corpus, two attention-only blocks without MLP or normalization, eighteen pieces, preprocessing, fitting schedule and error-retaining edit are our teaching choices. This experiment does not reproduce production transformers or the cited paper's TopK and large-model measurements. This wave retains those source boundaries rather than introducing new research results.

## Wave 132 evidence

The independent reviewer ran the focused existing numerical suites: **14 tests passed**. Their checks cover the original attention text and feature-model behavior; no numerical model or numerical test was changed for this presentation. Source review found and repaired the inherited microscope's missing dynamic reduced-motion stop and the guide's initially ambiguous partial-removal labels. Final R4 source/copy review has no blocking finding. The visual reviewer accepts the supplied final narrow-phone and desktop frames, including the neutral weight label and explicit reference-vector/actual-edit distinction.

The coordinator's actual browser operation records:

- At 100 word-model updates, the key prefix predicts **opens, 99.8%**. Changing only the first noun predicts **sings, 99.3%**, with the update count unchanged.
- Capturing at 100 and fitting 100 microscope updates retains **word model 100 / copy 100 / pieces 100**. Removing piece 12 changes the selected bird prefix's **sings** probability from **99.3% to 89.4%**; the winning word stays **sings**.
- A prefix excluded from both fits can be selected with the same copied weights. The checked key prefix displays **opens, 99.8%**; rounded equality does not mean its complete probabilities are exactly equal before and after the edit.
- A 50% edit selected in the complete microscope remains 50% in the guide. Later word-model training gives **word model 200 / copy 100 / pieces 100** and the older-copy warning. A fresh copy gives **word model 200 / copy 200 / pieces 0**.
- Closing and reopening retains the investigation. Keyboard Enter operates navigation and focuses the stage heading. Checked 320-, 390- and 1280-pixel layouts have no document overflow.

These are finite coordinator browser observations, separately attributed from independent source and numerical review. The action receipt was captured before the final label-only refinement; the final stills witness the R4 copy. Evidence is retained under `out/observatory-qa/one-hundred-thirty-second/`, including `learning-native-actions.json`, `learning-independent-review.md`, `learning-art-review.md`, the exact four-file `learning-candidate-manifest.json`, candidate phone Train/Freeze/Inspect/Test originals and final `learning-final-narrow-train.jpg`, `learning-final-narrow-test.jpg` and `learning-final-desktop-test.jpg`.

Dynamic reduced-motion behavior has source review, not native operating-system preference acceptance in this pass. The recorded interactions and stills do not establish screen-reader acceptance, physical-device performance, uninterrupted frame quality, novice learning gains or behavior on every possible input. Build/release acceptance belongs to the coordinator's combined release evidence rather than this document's source-only authorship.
