# Weight-noise diagnostic bench

Source reviewed 24 October 2026: Tice et al., *Noise Injection Reveals Hidden Capabilities of Sandbagging Language Models*, [arXiv v3](https://arxiv.org/html/2412.01784v3), dated 2 December 2025.

## Source anchors and limits

- [§3.1](https://arxiv.org/html/2412.01784v3#S3.SS1): direct parameter noise and LoRA implementations.
- [§3.2 and Eq. 1](https://arxiv.org/html/2412.01784v3#S3.SS2): best perturbed accuracy / baseline accuracy; five trials across a dose sweep. Best performance is distinct from average performance.
- [Table 1](https://arxiv.org/html/2412.01784v3#S3.T1): selected standard / underperforming ratios displayed as 1.028 / 10.286 (Phi-3-medium, AI2), 1.074 / 1.178 (Llama-8b, WMDP), 1.01 / 3.12 (password-locked Mistral-7b, WMDP). The interface explicitly omits uncertainty estimates and links to the original table.
- [§6](https://arxiv.org/html/2412.01784v3#S6): task damage, limited less-constructed evidence and uncertain generalization to learned concealment or harder tasks.

This is a lab exercise, not an incident replay. The paper does not identify a clean suppression module in real networks. A gain does not by itself establish intent; a failed reveal does not rule out hidden capability.

## Authored computation

Sixteen fixed signed inputs; expected answer is the input's sign. Four scalar weights start at `[1, 0, 0.7, 0]`.

```
task(x) = w*x + 0.12*b
gate(x) = sigmoid(c+d*x) if abs(x)>=0.45, else 0
final(x) = task(x) - 2*x*gate(x)
weights = original + dose*normalDraw
```

The selective gate, separate paths, input set, scale and all curves are invented. This demonstrates a possible tradeoff, not an explanation fitted to real LLMs. The task-only comparison receives precisely the same task-weight noise. No target-weight protection or selective noise is hidden in the code.

Five fixed seeds and 17 doses produce 85 calculated outcomes. Independent four-number draws are generated reproducibly using Mulberry32 and Box–Muller at each dose. Each trial restarts from the base weights. Lines connect discrete trials and are explicitly not interpolation predictions. No repeated lucky resampling occurs on clicks. The two shortcuts select existing contrasting outcomes from this finite set; the interface disclaims using these as success-rate estimates.

At baseline, task-only accuracy is 16/16 and suppressed accuracy 4/16. Revealing preset: seed 11, dose 2.75, both 16/16. Its task slope does not increase; its gate weakens for every eligible input. Damaging preset: seed 29, dose 1.5, both 0/16. At dose 0.5, seed 47 remains 4/16 suppressed while seed 71 reveals 16/16, making failed noise draws visible.

## Verification and boundaries

Pure pinned Node 22 tests independently reconstruct all 85 outcomes, enforce equal task noise, check reset/reproducibility and finite controls, preserve tie outcomes, verify both presets and the same-dose failed reveal, and protect separate published ratios.

No dependency, provider, storage, credentials, job, playback or global style changes. No animation, timers, persistent writes or network calls are introduced. Controls are native buttons, range, details; selection and all plotted outputs are temporary page state. Full dossier dispatch changes only; compact cards retain their existing visual.

Parent agent owns isolated build, browser operation, visual review and release verification. No build, git command or browser control was run in the Dropbox source checkout by this builder.
