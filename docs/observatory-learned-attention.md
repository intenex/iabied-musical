# Learned attention: route a value, then test the route

`LearnedAttentionDemo` is a named React export with no props. Render `<LearnedAttentionDemo />` as the default Attention chapter instrument; the component imports its own CSS. It owns no navigation, practice IDs or progress credit. The hand-assigned `AttentionDemo` remains useful as an optional calculation sandbox. The new head connects the trained Text Loop to the existing transformer block without claiming either instrument is a full transformer.

The first action is **Train 40 updates**. A question names one of three displayed color-tagged sources, each carrying a different shape. The scene displays the actual model calculation: query, source keys and scores, route widths and percentages, the weighted shape mixture and its largest-probability prediction. Users can change the question, swap shape values, open another measured-only scene, or switch the complete scene between initial and current weights. A shape swap changes the values while preserving every query/key score and route weight.

Route strokes include a minimum visible width; the percentages give the exact computed weights rounded to one decimal place. A blocked route is dashed, with a displayed score of negative infinity and zero mixing weight.

Both desktop and phone framing use one short heading and action sentence. Starting training immediately brings the toolbar and calculation into view without moving keyboard focus or animating the scroll. Source cards, routes, prediction and the result sentence remain visible together at the checked viewport sizes; the layout reduces spacing rather than shrinking the numerical labels. A pending reveal frame is canceled on unmount.

The route-removal disclosure compares a clean run, blocking the requested route, and blocking one competing route. The exact requested-shape probability and difference in percentage points sit beside those controls. Geometry, gradients, data, losses and competing questions are a further disclosure, followed by sources and limits. All visible source buttons are native keyboard-operable buttons; controls have a minimum 44-pixel height. Route color is accompanied by written color names, shapes and numbers. Text and controls remain HTML at narrow widths; the route diagram contains geometry rather than tiny embedded labels.

## Actual computation

The source of truth is `src/observatory/neural/learned-attention-model.ts`. Each of four color identities has a learned 2D query row and a separate learned 2D key row: 16 trainable numbers. These lookups can be viewed as learned linear projections of one-hot color identities. For a question vector `q` and three source keys `kᵢ`:

```text
sᵢ = q · kᵢ / √2
a = softmax(s)
vᵢ = oneHot(shape at source i), dimension 3
p = Σᵢ aᵢ vᵢ
L = mean(−log p[shape at the queried color])
```

Softmax subtracts its largest score for stability. Log probabilities are computed from log-softmax rather than a clipped displayed probability. Three distinct values mean each output probability equals one route weight; the mix is the output distribution, with no additional learned readout. The full-batch analytic gradient is `∂L/∂sᵢ = (aᵢ − 1[i = requested slot]) / batch size`, propagated through the scaled dot products into both query and key rows. Every update subtracts learning rate 1.2 times this gradient. Values, the copier and the objective are fixed teaching choices.

The model omits learned value/output projections, multiple heads, residual streams, MLPs, normalization layers, positional encoding, language tokenization, pretrained knowledge and generation. It is a query-to-memory retrieval head, rather than self-attention over text. The input grammar enforces three distinct known keys and shapes and a query that is present. Absent keys, duplicate values, arbitrary user text and non-classroom inputs are outside this instrument.

## Data and the measurement boundary

There are 24 ordered selections of three colors from four possibilities. Each receives all six permutations of the three shapes and all three present-color questions: 432 exact examples. Four shape permutations supply 288 training examples; the other two supply 144 measured-only examples. No exact query/binding pair overlaps the split, but all identities, key arrangements and output shapes are familiar. The four visible test scenes are fixed selections from the measured-only split.

These are new bindings of known symbols, not new concepts or a broad generalization test. The architecture reads routing scores only from color identities and directly copies fixed values. Consequently, changing a value permutation preserves routing loss; mean training and measured-only losses are equal up to floating-point rounding. That equality is disclosed in the UI. Successful copying and token-order equivariance partly follow from the chosen architecture and should not be narrated as an independent discovery.

Seed 73 begins at mean loss 1.089267 and accuracy 33.3%; after 40 updates the measured local values are loss 0.090574 and accuracy 100% on both splits. These results describe this fixed synthetic task. They do not establish language understanding, factual reliability, safety, calibrated confidence or novice-user learning.

## Intervention semantics

Blocking one route sets its score to negative infinity before softmax. Its weight becomes exactly zero and the remaining weights renormalize. Query/key parameters and source values stay fixed. Because every source carries a unique shape, blocking the requested route necessarily removes the only contribution to that output. Blocking a competing route is a comparison intervention; it can increase the requested probability through normalization. The UI reports that effect rather than promising a zero-effect control.

The result is causal inside this known computation. It does not make a wide attention route a general explanation of a real transformer. Larger models may mix repeated values, preserve parallel paths, add later processing and react differently to off-distribution interventions. The instrument makes no safety or complete-mechanism claim.

## Local lifecycle

All state lives in React memory. The component makes no network or provider call, writes no storage, registers no job, and awards no XP. Training runs only after an explicit action, caps at 400 updates per reset, and uses four updates per 90-millisecond interval during **Keep training**. Pause, scene manipulations, before/current switching, the document becoming hidden, and component unmount stop that interval. **Reset** restores the exact seed and first scene; a reload clears the session. The reduced-motion media query removes CSS transition/animation. A finite step remains available without any timed presentation.

## Primary sources and scope

Checked on 21 October 2026:

- [Vaswani et al., Attention Is All You Need (2017), §3.2](https://arxiv.org/html/1706.03762v7#S3.SS2): source for scaled dot-product attention and learned query/key projections. This implementation retains that operation while supplying fixed values and a deliberately small retrieval objective; it does not reproduce the paper’s transformer or results.
- [Jain and Wallace, Attention is not Explanation (2019)](https://aclanthology.org/N19-1357/): experiments demonstrating limits of treating learned attention weights as explanations in the studied NLP models. The route-removal experiment here measures a narrower effect in a completely specified toy computation. The reference is not presented as resolving the entire interpretability debate.

## Verification

Run the pure model checks with:

```sh
node --import tsx --test src/observatory/neural/learned-attention-model.test.ts
npx tsc -p tsconfig.observatory.json --noEmit
```

Six model tests check every learned derivative against central finite differences (absolute tolerance 2×10⁻⁹), exact split disjointness, real learning and held-out measurements, immutable snapshots, the exact training-gradient path, bounded update requests, finite stable probabilities/log probabilities, the displayed mixture, unchanged routes under value rebinding, token-order equivariance and route-removal/control effects without mutation. These are local synthetic numerical checks.

The manual local browser script is `tools/observatory/learned-attention-browser-test.ts`. Its default target is `http://127.0.0.1:5188/explore/#/learn/attention`; `LEARNED_ATTENTION_QA_URL` overrides that address. For isolated testing before integration, `LEARNED_ATTENTION_QA_HARNESS=1` writes a temporary harness under `out/observatory-qa/learned-attention/` without changing a shared source entrypoint. It uses Chromium, an isolated session, reduced motion, and the existing `NO_APP_COPY` flag. Screenshots and a machine-readable `result.json` go in the same output directory.

The browser flow covers 1440, 768, 390 and 320-pixel layouts, first-action placement, touch-sized controls, hover contrast, and visibility of the complete calculation after Train at both 844- and 900-pixel viewport heights while preserving button focus. It also checks true learning, value swaps, keyboard query selection, before/current scene switching, route removal and its competitor, measured-only scenes, disclosure content, play/pause/reset, the 400-update cap, reload reset, overflow, runtime errors and blocked provider endpoints. Rendered screenshots also require visual inspection. Passing local checks does not establish deployment availability or acceptance by novice users.

On 21 October 2026, all six model tests and the scoped Observatory TypeScript check passed. Both the isolated harness and integrated Attention chapter passed the browser flow at all four widths with zero page errors or intercepted API requests. Rendered first-fold, trained-scene, geometry and intervention screenshots were inspected, including the 320-pixel layout. Independent review identified the primary button's hover contrast; an explicit hover style fixed it and a rendered contrast-ratio check (at least 4.5:1) now guards that state.

The final independent review also checked 20,736 forward/intervention cases with a separate calculation and 192 derivative coordinates with numerical differences. It found and drove corrections to stale explanatory text after continuous training, pause, before/current switches and swaps from a blocked route. These transitions now replace the prior explanation, restore clean-route descriptions when appropriate, and compare the previously visible prediction. The reviewer cleared the corrected behavior and all eight post-training viewport combinations. After a fresh full-site build in the isolated release checkout, the expanded browser suite passed against its production preview at all four widths, with no runtime errors or provider requests. This verifies the local built experience; it is not a public deployment or a novice learning study.
