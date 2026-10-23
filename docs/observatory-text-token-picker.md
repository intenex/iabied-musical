# From a next-word distribution to one word

The Text Loop generation window now contains **Why can the same input give different words?** Its default remains most-likely generation. This optional native disclosure replaces the selection menu previously buried at the end of the full model mechanism.

The learner can keep the learned weights and current two-token input fixed, lay all twelve computed probabilities end to end, move a draw over that strip, and add the selected token. The selected interval brightens; its actual word and probability appear next to the action. A compact receipt then shows the word just added and the new two-token context. The resulting probability strip comes from the model on that new context. No new language model, training objective or temperature transformation is introduced.

The same `generateTextToken` function in `text-loop-model.ts` remains authoritative for both preview and commit. `textTokenPick` exposes the underlying cumulative intervals in token-ID order. Generation recomputes the choice inside its state update using the current frozen generation snapshot and current context, so it does not commit a cached preview from an earlier prompt or model. Restarting, starting a new generation snapshot and choosing another prompt clear any manual draw override. Adding a word consumes one seeded step and clears the override for the next prediction. The separate seeded-draw button advances the same repeatable pseudorandom sequence without adding a word.

Each interval includes its left endpoint and excludes its right endpoint. Draws are clamped to `[0, 1)` by the same rule as the existing generator. The zero draw selects the end marker's first interval, rather than invoking a special stop rule. The optional interval list has full-precision interior selection buttons, including for tiny intervals that are hard to select by dragging; its labels explicitly disclose rounding. Manually positioning a draw is a controlled intervention in selection, not a random sample. The probabilities still describe next-word predictions rather than truth or safety estimates.

The comparison reference was the actually operated [Seeing Theory Chance Events experiment](https://seeing-theory.brown.edu/basic-probability/index.html#section1). A single coin flip changed observed outcomes to all tails while the blue true-probability bars remained half heads and half tails. Here, the fixed strip and varied draw make that distinction explicit before the selected token enters the next model input. This is a bounded numerical teaching mechanism; it does not match Seeing Theory's breadth or establish novice comprehension.

All state remains in the mounted Text Loop. The picker makes no service call, stores no data, awards no progress or XP, and starts no timer or animation. Existing training pause and visibility behavior is retained. Controls are native and at least 44 pixels; essential text is at least 12 pixels. The phone frame keeps the draw, selected word and add action together at 320 and 390 pixels. The rest of the exact interval list remains optional ordinary scrolling.

After an ordinary Add, the disclosure stays open and the same action keeps keyboard focus. End-marker and token-cap completion remove the optional picker; focus transfers to the actual generation receipt and the existing generation window is framed so the final token remains visible. This finite explicit-action response does not animate or start playback.

Verification commands use the existing installed runtime and browser:

```sh
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types --test src/observatory/neural/text-token-picker-model.test.ts src/observatory/neural/text-loop-model.test.ts
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types tools/observatory/text-token-picker-browser-test.ts
```

Eight model tests include the six existing Text Loop tests and two new checks: every interval midpoint and endpoint for four contexts at three training stages, generator agreement under normal and edge draws, no weight mutation, fixed-probability branching and next-input feedback. The manual browser matrix covers 320/390/1440 widths in both motion preferences, seeded and manual selection, keyboard range input, adding the previewed token, prompt changes, end-marker stopping, most-likely generation, unchanged training count and storage, readable controls and a shared action/result frame. It permits only same-origin, non-API GET requests. Evidence is under `out/observatory-qa/forty-eighth-neural/`. These are local synthetic/Chromium checks, not a physical-device, public-deployment or human-learning result. Independent review and integrated release acceptance are separate.
