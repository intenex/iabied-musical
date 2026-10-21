# Transformer instrument

The Transformer chapter now opens one station of the existing numerical teaching block at a time. Six selectable stations sit on a residual-stream rail. On phones, a native selector retains each station’s full label; selection, manual stepping and starting Play bring the active chamber into view. Step, previous, play, query, range and inspection controls have targets of at least 44 px.

## What the visitor can inspect

1. The assigned “door” vector `[0.700, −0.300]`.
2. The attention mixture multiplied by the attention contribution.
3. The original path plus the attention write, with both coordinate additions printed.
4. Incoming stream → ReLU hidden values → MLP write.
5. Incoming stream plus MLP write, with both coordinate additions printed.
6. Final stream → four output scores → softmax probabilities.

The amber bypass at stations 01–03 carries the original vector, or `[0, 0]` when its path is removed. At stations 04–05, the bypass is explicitly labeled as the **incoming mixed stream** around the MLP. The final station instead shows the forward scoring route. Copy responds to removed paths and zero writes.

All vector gauges share the fixed signed scale **−4 to +4**. This includes hidden-neuron values, whose separate coordinate space is disclosed at station 04. Exact readouts are rounded to three decimals; model calculations retain full precision. Logits and probabilities are identified as different units. Probability beams always encode their actual percentage of a 100% track.

The adjacent output dock runs the final calculation for the current settings. Before station 06 it says **final-calculation preview** and explains that it runs all six stations; it does not imply the earlier station already produced a prediction. No word is sampled. On phones, this output and the currently selected control’s actual write stay visible while adjusting attention or MLP contribution. Range changes keep keyboard focus.

Object/color query, both gains, the original residual-path checkbox and exact MLP/output matrix inspection remain available. This is a hand-assigned, untrained, two-dimensional block. Normalization, learned positions, multiple heads and training are omitted; the word labels do not demonstrate language understanding.

## Playback

Playback starts only from Play. A station advances every 3.6 seconds and stops at station 06. Pause, selecting a station, manual Step, changing a control or unmounting cancels the pending timer. Play from the final station restarts at station 01; there is no repeating autoplay loop. Starting Play from a phone entrance scrolls the cockpit into view while retaining button focus; Pause leaves the viewport stationary. The instrument’s CSS respects reduced motion.

## Scope and evidence

Implementation: `src/observatory/neural/TransformerDemo.tsx` and `transformer.css`. `advanced-demos.tsx` re-exports the component to preserve its existing public import. Its other three demo functions are byte-identical to their baseline function bodies. `neural/model.ts` is byte-identical to `out/observatory-qa/eleventh-release/baseline/src/observatory/neural/model.ts`, SHA-256 `213cd946ba1ba84230c499446a0e6681cfb763de7233569c4dea1c71778e4deb`.

No shared chapter, source, scoring, checkpoint, provider, dependency, hosted-job, song, cinema or show-playback changes are part of this instrument. The QA script is manual and local.

Commands:

```sh
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsc -p tsconfig.observatory.json --noEmit
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx tools/observatory/transformer-browser-test.ts
```

Both passed against the local development preview at `http://127.0.0.1:5188/explore/` on 2026-10-21. The browser test uses isolated headless Playwright Chromium, `NO_APP_COPY`, fresh contexts at **1440×1000, 390×844 and 320×844**, reduced motion, local GET/HEAD requests only, API blocking and browser/context cleanup in `finally`. It does not access a user Chrome profile, CDP session, provider or real user storage.

The test covers 108 model-grid cases: both queries, gains 0/1/2 and both original-path states at all three widths. It compares the rendered live distribution against `transformerTrace` to `1e−12`, checks all six station vectors, printed addition arithmetic, actual signal widths and logits, tests phone chamber visibility and unclipped labels/readouts, and operates the ranges from the keyboard. An additional sweep of all 6,724 available control combinations confirms no vector gauge clips at the ±4 bound; the largest absolute value is approximately 3.849726.

The reproduction of the former phone failure is now measured directly. With attention at zero and the original path retained:

| Width | Distribution within viewport | Actual write within viewport | Attention slider within viewport |
| --- | --- | --- | --- |
| 1440 | y=102–205 | y=271–366 | y=492–536 |
| 390 | y=88–182 | y=240–307 | y=414–458 |
| 320 | y=83–178 | y=235–324 | y=414–458 |

This intervention changes attention write to `[0.000, 0.000]`, preserves incoming `[0.700, −0.300]`, and changes the output from `[68.4%, 2.1%, 5.3%, 24.3%]` to `[50.6%, 8.9%, 12.1%, 28.3%]` in token order opens/closes/blue/key. Removing the original path as well produces `[25.0%, 25.0%, 25.0%, 25.0%]` even with MLP gain at 2, because its input is zero.

The suite also confirms bounded playback, pause, manual cancellation, restart, unmount cleanup, no horizontal page overflow, unchanged local storage, zero page errors and zero attempted blocked requests.

Receipts and screenshots: `out/observatory-qa/eleventh-transformer/results.json`, `scope.json`, `scale-grid.json`, and `entry-*`, `station-3-*`, `station-5-*`, `station-6-*`, `attention-zero-*`, `mlp-double-*`, `both-paths-zero-*`, `matrices-*` PNGs. These are local rendered/model comparisons, not novice learning evidence, public deployment verification or a claim about a trained language model.
