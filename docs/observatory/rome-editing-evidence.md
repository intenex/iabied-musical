# ROME edit instrument: evidence and boundary

Authored 24 October 2026. This replaces the full ROME dossier’s generic three-state drawing. Compact collection cards retain their existing summary. Source review does not establish rendered acceptance; root operates and reviews the release preview separately.

The instrument uses a fully disclosed linear memory. Its two-coordinate input keys, three fictional town names and answer scores are invented. Applying an edit changes the actual stored matrix used for every prompt. Selecting a prompt connects its input position with its calculated answer scores. Moving the different subject’s horizontal coordinate changes both its drawn position and its calculated susceptibility to the same edit. The original model and fixed 0–2 score scale remain visible. These are scores, never probabilities, GPT activations or reported ROME outcomes.

## Primary source checked

[Meng et al., arXiv v5, 13 January 2023](https://arxiv.org/html/2202.05262v5), opened 24 October 2026, is the pinned version. The [authors’ project page](https://rome.baulab.info/) was also opened. Search snippets are not evidence.

- [§2.1](https://arxiv.org/html/2202.05262v5#S2.SS1): clean, corrupted and activation-restored runs are distinct from weight editing.
- [§3.1, Equation 2](https://arxiv.org/html/2202.05262v5#S3.SS1) and [Appendix A](https://arxiv.org/html/2202.05262v5#A1): the constrained update uses the residual, target key and key second-moment matrix.
- [§3.3](https://arxiv.org/html/2202.05262v5#S3.SS3): edited-prompt, paraphrase and neighborhood checks are separate.
- [§3.7](https://arxiv.org/html/2202.05262v5#S3.SS7): original single-association edits are directional and do not prevent unsupported guesses.

The actual study also optimizes a desired internal value and estimates a key second-moment matrix from text. This instrument omits those steps. Its deliberately transparent identity-matrix case teaches only the update and the reason different probes need checking. It does not reproduce natural-language processing, causal tracing, the study’s empirical outcomes or fluency evaluation. In particular, the constructed neighbor failure is not a measured failure of ROME. Paraphrase equivalence and keys are assigned by the author rather than discovered by a language model.

## Exact local mechanism

The rows of `W` correspond to Alder, Birch and Cedar. The original matrix is `[[1,0],[0,0],[0,1]]`. The target key is `(1,0)` and desired output is `(0,2,0)`.

With `C=I`, `ΔW=(v*−Wk*)k*ᵀ/(k*ᵀk*)=[[-1,0],[2,0],[0,0]]`. The current matrix is `W+aΔW`, with `a` bounded to `[0,1]`. A key `(x,y)` therefore produces `((1−a)x,2ax,y)`.

The three authored keys are `(1,0)`, `(.85,.15)` and `(s,1)`. The neighbor’s `s` lies in `[0,.9]`, so Cedar is its unique answer in the original model. At full edit, Birch beats Cedar precisely for `s>.5`, ties at `.5`, and loses below `.5`. At `s=0` the entire output is unchanged. The horizontal coordinate is not a cosine similarity and keys are not normalized.

The largest score supplies the displayed answer; equal top scores are explicitly tied. The common score range is always 0–2. No data is persisted, no provider is called, no training job runs, and no learning credit is awarded. Updates occur only on native button/range actions; there is no autoplay or animation loop.

## Verification scope

`rome-editing-model.test.ts` checks independent scalar equations across 91 neighbor coordinates × 101 edit amounts × three probes; arbitrary non-axis-aligned target keys satisfy the rank-one insertion and orthogonality identities. It also checks exact ties, zero effect, the intended neighbor threshold, bounded controls, rejected nonfinite input and preservation of original weights. Root owns build, browser, pixel and independent review evidence.
