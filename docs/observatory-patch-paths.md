# Two successful patches

`PatchPathsDemo` is an advanced local instrument for the interventions chapter, after the introductory causal patching demo. It compares two internal interventions that restore the same output through different neuron contributions. It uses a fixed three-neuron linear network, with no training, provider call, new dependency, hosted job or persistent state. Predictions do not change the learning log.

The worked calculation is absent until the visitor makes a prediction or explicitly selects “Skip prediction: reveal the worked answer and research.” That alternative permits direct study without answering; its feedback describes a worked comparison rather than grading a prediction. Reset closes the explanation and removes the worked answer. The fixed A = B = 1 comparison is labeled as a full-strength comparison, independently of the live amount slider.

For every ordinary input, h = (x, 0, x), and y = 0h1 + 2h2 + h3 = x. The reference input is 1; the altered input is 0. The intervention is h′ = hc + αv[vᵀ(hr − hc)], with v normalized and 0 ≤ α ≤ 1.

- A uses v = (0, 0, 1), giving h′ = (0, 0, 1) at full strength, with contributions (0, 0, 1).
- B uses v = (1, 1, 0)/√2, giving h′ = (½, ½, 0), with contributions (0, 1, 0).
- Both outputs are 1. Both states also lie outside the ordinary line (x, 0, x); the UI states this for both, rather than treating off-manifold status as sufficient to reject B.
- The angle slider uses v(θ) = (sin θ/√2, sin θ/√2, cos θ). At θ = 45° and α = 1, y = 1 + 3/(2√2) ≈ 2.061. The amount slider scales the computed intervention; zero amount restores the untouched altered run.

Primary sources inspected on 21 October 2026: [Makelov et al., §3.3](https://arxiv.org/html/2311.17030v2#S3.SS3) for the construction and its basis caveat; [Wu et al., §3](https://arxiv.org/html/2401.12631v1#S3) for the reply concerning the illusion criterion and multiple causal abstractions. The instrument preserves this disagreement. It does not claim that activation patching generally fails or measure the prevalence of a failure in language models.

The model tests cover ordinary runs, stable normalization, projection replacement and orthogonal-complement preservation, endpoint contributions, sign and scale invariance, known interpolation values, patch amount, ordinary-state distance and invalid controls.

Manual browser verification runs with `npx tsx tools/observatory/patch-paths-browser-test.ts`. The default target is `http://127.0.0.1:5188/explore/#/learn/interventions`; `PATCH_PATHS_QA_URL` can point to an isolated temporary harness before integration. It uses fresh browser storage and blocks all `/api/**` requests. Artifacts go under `out/observatory-qa/patchpaths/`. Screenshots and interaction results demonstrate local browser behavior, not learning effectiveness or physical-device acceptance.

Verification on 21 October 2026: all six model tests passed. The manual browser suite passed on the integrated interventions route at 1440, 768, 390 and 320 CSS pixels, opening its advanced disclosure and checking prediction gating, both endpoint contributions, keyboard rotation to 45°, zero/full patch amount, mathematical/source disclosure, reset focus, touch-control height, text fit and no persistent writes. It recorded no page errors or API requests. The connected circuit was visually inspected at 1440 and 320 pixels; it separates reference-edit routes from ordinary input routes and scales outgoing edges by computed contributions. A compact live output sits beside the phone controls. This is local Chromium evidence; independent product review and physical-device or learner acceptance are separate checks.
