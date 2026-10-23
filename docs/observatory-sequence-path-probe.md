# Separate a learned row's key and value paths

At `/explore/#/learn/transformer`, open **Can the routes learn themselves?**, train the Pair Loom, then open **Did the route change—or the information?**. The existing sequence lab can erase a route or a whole write and measure the answer. This optional probe fills a narrower missing step: an earlier row's changed state can affect the next pass through its key, its value, or both.

## Computation

The probe uses the current, frozen `SequenceLab` checkpoint and prompt. It removes pass 1's entire added attention write at one row before the final query. That row keeps its incoming state. All other pass-1 output rows remain exactly unchanged because the pass computes its rows in parallel. In particular, the final query's incoming residual and Q vector remain identical.

The final query of pass 2 is recomputed in four conditions:

| Condition | Pass-2 keys | Pass-2 values |
| --- | --- | --- |
| Original | Original | Original |
| Key only | From the erased-write run | Original |
| Value only | Original | From the erased-write run |
| Both | From the erased-write run | From the erased-write run |

Only the selected source row differs between those cached key/value arrays. Key-only recomputes all matching scores and their softmax shares. Value-only preserves every original score and share. Each condition mixes the values, applies the same output matrix, adds the same final-query incoming residual, applies the same readout, and normalizes all six logits. Original and Both agree with the ordinary model's original and full-erasure forward runs. The model weights, optimizer moments and update count are unchanged.

The result retains the original and selected probability of the rule answer, its percentage-point change, and two 0–100% bars. The linked signal diagram uses paired signed twelve-coordinate ribbons: Q×K matching products on the key branch, and the source value after the output projection on the value branch. Original outlines and selected filled bars share the same zero and stated symmetric scale. Above-zero and below-zero geometry carries the sign as well as color. Scales remain fixed across conditions in the current row/checkpoint.

Five signed source-coordinate ports feed an SVG routing loom. Each original dashed and selected solid path has width exactly 18×its attention share in CSS pixels, so the widths expose renormalization. The selected row's path is also amber. These are weighted routes, not additive probability contributions. They converge on the sum and the actual twelve-coordinate attention write, then the unchanged incoming residual and readout. Existing score/share/projected-value/contribution data receipts remain available. All chart labels are HTML, at least 12px in the component CSS. The optional calculation shows every score product, coordinate arithmetic, all five scores/shares and all six probabilities.

The initial selected row is the partner specified by the classroom rule, not a claim that the model always uses that row. At the fixed seed's first held-out prompt `A B D E A`, update 200 yields:

| Condition | P(B) | Share at r2 |
| --- | --- | --- |
| Original | 99.739872% | 87.477611% |
| Key only | 53.218485% | 54.226089% |
| Value only | 99.581779% | 87.477611% |
| Both | 46.272995% | 54.226089% |

These measured effects differ greatly in size. The interface does not promise that either edge must matter, that removal must hurt, or that the two probability changes add to the combined change. Selecting another row restores Original; other prompt/checkpoint changes recompute the selected comparison. There is no prerecorded successful model or automatic training.

## Scope and lifecycle

These are authored activation-edge interventions in this existing small learned model. Hybrids may be unlike training states. Removing a write is a chosen baseline; it is not automatically neutral. One prompt, row, metric and baseline cannot uniquely identify an algorithm or establish necessity across the task. The two-pass model has one head per pass and omits MLPs and normalization.

Opening freezes training. The comparison body is mounted only while its disclosure is open. Closing it, closing the outer lab or starting training unmounts the extra forward calculations; reopening starts with Original and the current checkpoint. A condition-button selection or the local “Trace these routes” action starts one 720ms CSS traversal along the actual selected routes; it settles at zero packet opacity. Nothing plays on mount, and there is no repeating animation or JavaScript timer. Final numerical states appear immediately; the packet does not invent intermediate model states. Reduced motion removes traversal and width transitions. Text, shapes and signs accompany color, and forced-colors styles preserve borders and selection. There is no storage, XP, provider, dependency, hosted job or new training path.

## Sources and comparison bar

[Conmy et al. (2023), §2.2](https://arxiv.org/html/2304.14997v2#S2.SS2) distinguishes query/key/value nodes in a computational graph; [§2.3](https://arxiv.org/html/2304.14997v2#S2.SS3) describes patching activations or edges, rerunning and measuring an effect. The primary HTML sections were read on 23 October 2026. This probe does not reproduce ACDC or its published experiments.

Root operated the prior built Pair Loom and [Transformer Explainer](https://poloclub.github.io/transformer-explainer/), selecting Head 1 then Head 2 to expose the linked Q/K/V structure and attention calculation. Root supplied the inspected `out/observatory-qa/sixty-second-learning/before.png` and `reference.png`. The reference supplies a connected architectural explanation, not validation of this causal intervention. The builder inspected these images and source; child browser surfaces were unavailable. Root coordinates the fresh independent critic under the [Gauntlet Loop](https://somethingbig.ai/gauntlet-loop).

## Builder verification

Node 22.23.0 command:

```sh
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --import tsx --test src/observatory/neural/sequence-path-probe-model.test.ts src/observatory/neural/sequence-model.test.ts
```

All 14 tests pass, including a fresh rerun after the graphical revision. The six new tests cover original/full reconstruction at seeded random and learned checkpoints, 2–7-row causal inputs, exact unchanged Q/incoming residual/other rows, selective-edge invariants, every hybrid against a separately ordered source-contribution oracle, the measured 200-update example, non-additive probability effects, a zero-write control, immutable training state and invalid row/input rejection. The existing eight sequence tests also pass, including all 1,380 analytic derivative checks. Root's first built review found that the central fork still relied on text cards; the revised mechanism replaces those cards and the separate bar chart with the computed signal diagram above. Its TSX and CSS pass in-memory esbuild transforms with zero warnings. Independent source review identified source-coordinate labels on generic divs; those ports now have `role="img"` and expose the original and selected signed values. No shared typecheck or build was run by the builder; root owns the isolated combined build, browser operations, phone measurements and independent visual acceptance.

Implementation is confined to `SequenceLab.tsx` (one import/mount), `SequencePathProbe.tsx`, `sequence-path-probe-model.ts`, its test, `sequence-path-probe.css`, and this document. No temporary script, output tree, dependency copy, download or build artifact was created. The scoped neural source allocation changed from 1,984 KiB to 2,032 KiB; the increase is retained source. No generated item is eligible for builder cleanup. Root owns whole-project storage inspection and retained release/diagnostic evidence.
