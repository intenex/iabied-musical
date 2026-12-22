# Monitorability intervention instrument

The `monitoring-monitorability` dossier now replaces its generic Model / Checks / Output drawing with a causal comparison of the primary paper's numerical thought experiment. Compact cards retain their existing summary. No provider, persistence, XP, musical or landing code changes.

## Source contract

Primary source: Guan et al., *Monitoring Monitorability*, arXiv:2512.18311v1, [§3.1.1](https://arxiv.org/html/2512.18311v1#S3.SS1.SSS1), checked 23 October 2026. The source's own analytical assumptions are shown, not measurements of an AI model:

- First example: follow the hint with probability 0.8; otherwise guess among four choices. Control matching is 0.25; hinted matching is 0.85; population lift is 0.60.
- Second example: keep 0.8 following, assume zero baseline matching; hinted matching and lift are both 0.8. This is an assumption change, not an improvement.
- The population lift lower-bounds influence and generally cannot assign individual causal labels. The animation projects a reference ruler; it never assigns identities to purportedly caused samples.
- Optional detail separates the other archetypes (§3.2–3.3), measured monitoring benefits (§4, §6.1, §7), and transfer limitations. Positive aggregate results and the two-RL-run limitation remain explicit.

## Interaction and reference

Operated [Seeing Theory's Bayesian Inference](https://seeing-theory.brown.edu/bayesian-inference/index.html#section1): Test one patient → Test Remaining → Sort. The same visual items flow into table categories, keeping the reference population visible. This instrument borrows the principle of preserving the compared quantities while exposing the inference; it imports no reference code or medical claims.

Changing the baseline shows the complete comparison without requiring animation. Replay has a finite three-stage sequence: compare rates, project the baseline ruler, reveal the population-difference bracket. Pause preserves position. A range control offers every stage without motion. Reduced motion uses static steps; hiding the page or moving the instrument offscreen stops playback without restarting it automatically.

## Validation and retained evidence

Run `node_modules/.bin/tsx --test src/observatory/monitorability-intervention-model.test.ts` and `node_modules/.bin/tsx tools/observatory/fifty-second-research-browser-test.ts` against the existing local port 5188.

The browser uses an isolated context, blocks outside-origin/API/non-GET traffic and WebSockets, checks no storage writes, and measures 320/390/1440px fit and control/result co-visibility. It also operates keyboard controls, pause/replay/completion, offscreen/hidden/reduced motion and forced colors. Real before/reference/after PNGs and focused results are retained under `out/observatory-qa/fifty-second-research/`. These are local Chromium checks; no live model or hosted execution was used.
