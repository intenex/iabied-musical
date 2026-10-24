# Attention QK research exercise

Wave 84 · 24 October 2026 · full `#/research/attention-qk` dossier only.

## Purpose and scope

The compact research card keeps its existing mechanism. The full dossier now opens an authored attention-score decomposition instead of the generic three-step routing diagram. The court already teaches a two-key dot-product example; the neural workshop already teaches learned query/key routing and carried values. This exercise instead makes the July paper's feature-pair decomposition, parallel heuristics, and fixed-attention analysis choice inspectable.

The first action removes a key-side earlier-context cue from Mira in “Aunt Mira met Leo in the garden. Later, Aunt …”. Three candidate words, route shares, original outlines, and a query destination remain visible. Selecting a candidate opens its signed score contributions. Optional details expose fixed versus recomputed routing, the nine feature-pair terms, a strength slider, vectors, and the qualitative source comparison.

## Source boundary

Primary source: [Kamath et al., Tracing Attention Computation Through Feature Interactions, 31 July 2025](https://transformer-circuits.pub/2025/attention-qk/index.html).

Checked the source HTML on 24 October 2026, specifically “The problem”, “QK attributions”, “Induction”, “Multiple parallel QK interactions”, and “Future work”. Root independently inspected the primary source in the browser. The page does not expose section IDs for these headings; the interface links to the original root URL without invented anchors.

Source-backed qualitative claims: earlier attribution graphs fixed attention; QK scores decompose into feature-pair interactions; the selected induction cases combine earlier-context matching with broader name-related interactions; the Aunt Sally case includes key-side feature interventions within selected QK circuits; head contributions and unresolved inhibitory/long-path issues remain part of the research. These observations do not establish complete causal understanding of a final answer.

Every toy score, vector, matrix, contribution, strength, routing percentage, prompt and candidate set is authored. No published numerical result is reproduced. The explicit “other” components are invented remainder vectors, not measured reconstruction errors. The toy starts after the context cue is supplied, excludes all other tokens, positions, normalization, values and later layers, and predicts no final next-token probabilities. The “fixed” view is an intentionally frozen inspection approximation, not a second forward pass or a reproduction of the paper's causal intervention.

## Exact calculation and independent verification

Query residual components sum to `(1.1, 0.9)`. The disclosed matrix is `[[1, 0.15], [-0.1, 1]]`; each candidate has three disclosed key-side components. Editing scales only Mira's first key component. All nine pairwise terms are calculated as `qᵢᵀ W kⱼ`; all terms, including negative terms and remainder interactions, enter each score. Softmax is recomputed jointly across the three scores unless fixed routing is selected.

At full strength, scores are `[3.2925, 1.0035, 0.31125]` and Mira's share is about `86.8%`. After removal, Mira's score is `1.01175` and share about `40.2%`; Leo has about `39.9%`, garden `19.9%`. These are toy routing shares. The grouped contribution from Mira's context cue is `2.28075`; its name cue contributes `1.0595`, and its other component `-0.04775`. Small nonzero contributions retain their sign when formatted; displayed numbers are rounded.

Fresh command, pinned Node 22, `login:false`:

```sh
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --experimental-strip-types --test src/observatory/attention-qk-model.test.ts
```

Result: 5 tests pass. The independent oracle first aggregates the query/key vectors, directly multiplies the explicit matrix, and normalizes exponentials, rather than reusing the feature-pair helper. It checks all 21 strength settings; targeted edit isolation; preserved name interaction; monotonic Mira share; frozen route invariance despite edited scores; signed terms; softmax translation/stability; finite-input bounds; deterministic resets; unchanged source arrays; and formatting.

TSX and CSS also pass in-memory esbuild syntax transforms. This agent did not run a full build, source typecheck, or browser automation; root owns those integration and browser checks.

## Browser acceptance for root

1. At desktop, 390px and 320px, open the full dossier. Confirm no horizontal overflow, clipped candidate names, or action controls; take initial and removed-cue views.
2. Remove the cue: Mira `86.8% → 40.2%`; context contribution becomes zero while name contribution remains positive. Select Leo/garden and inspect their score decompositions.
3. Open the fixed-attention comparison and select “Keep original routes fixed”. Scores stay edited while original `86.8%` routing returns. Return to recomputed routing and reset.
4. Use native Tab/Enter/Space on buttons and details. Open the pair calculation; test slider Home/End and arrow keys. Check table wrapping and visible focus at both phone sizes.
5. Inspect reduced motion: the only animation is a CSS bar-width transition, explicitly disabled by the media query. There are no effects, timers, observers, audio, requests, subscriptions or animation-frame loops; unmount has no resources to release.

## Storage and manifest

New source: `AttentionQKLab.tsx`, `attention-qk.css`, `attention-qk-model.ts`, `attention-qk-model.test.ts`. Integration: only one import and one noncompact branch in `ResearchVisual.tsx`. Evidence: this note.

No dependencies, jobs, paid services, downloads, screenshots, build trees, temporary scripts or generated persistent test artifacts were created by this agent. Source HTML was parsed in memory. Existing project output belongs to concurrent work and was left untouched; root owns final session cleanup.
