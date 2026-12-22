# Follow one update

`BackpropDemo` is a no-props, local instrument for the training chapter's optional “Follow one update” disclosure. It does not add a chapter, checkpoint, saved prediction, API call, dependency, or hosted job.

The learner follows a real forward graph, manually reveals the backward loss derivatives, predicts a parameter's adjustment direction, selects a step size, and applies one coordinate update. All nine weights and biases are selectable by native menu or keyboard/pointer graph labels. Every backward route terminates at its selected parameter: input weights multiply by the input, output weights by the hidden activation, and biases by one. The after view deliberately shows forward values without the old backward labels; the before view retains the derivatives that produced the update. Replay and full reset are explicit. There is no timer or autoplay.

## Fully specified computation

The example has inputs `[0.8, -0.6]`, hidden weights `[[0.7, -0.4], [-0.5, 0.8]]`, hidden biases `[0.1, -0.2]`, tanh hidden bends, output weights `[-1.6, 0.6]`, output bias `0.6`, and a sigmoid output. It fits a real-valued target `0.50` with half squared error, `L = 0.5 * (p - target)^2`. The output is a bounded signal, with no calibration claim. This differs explicitly from the classifier's cross-entropy objective above the panel.

The default parameter is `w11`. Its positive gradient means a sufficiently small decrease reduces this example's loss. Step size 16 improves the fit; step size 128 actually overshoots and raises loss. Neither a local derivative nor a better fit to one example establishes generalization.

The loss chart samples 161 complete forward computations, holding the other eight parameters fixed. The proposed endpoint is separately recomputed exactly. The dashed line is the starting tangent, not a prediction of the full nonlinear curve. The optional depth view compares the analytic derivative with a central difference at epsilon `0.001`, lists every starting parameter and gradient, and explains accumulation when a node feeds several paths.

## Source scope

- [Goodfellow, Bengio, Courville, Deep Learning, chapter 6 §6.5](https://www.deeplearningbook.org/contents/mlp.html): computation graphs, the chain rule, and backward derivative accumulation. This panel is an authored numerical example.
- [TensorFlow Playground](https://playground.tensorflow.org/): design reference for a connected inspectable network; this panel uses its own existing local model math and no Playground code.
- [Distill, The Building Blocks of Interpretability](https://distill.pub/2018/building-blocks/): design reference for linked inspection of internal values and their effects. This panel does not reproduce the paper's GoogLeNet experiments or make claims about learned semantic features.

## Verification

Use Node 22. No root Git commands: the parent repository metadata is known to be corrupt, and unrelated music/video work is active.

```sh
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --import tsx --test src/observatory/neural/backprop-model.test.ts
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node node_modules/typescript/bin/tsc -p tsconfig.observatory.json --noEmit
/Users/intenex/.nvm/versions/node/v22.23.0/bin/node --import tsx tools/observatory/backprop-browser-test.ts
```

The browser script defaults to the real training route at port 5188. It launches Playwright's `chromium` channel with `NO_APP_COPY`, blocks `/api/**`, uses fresh browser contexts and reduced motion, and checks 320/390/768/1440px. It exercises forward/backward phases, keyboard prediction and reveal, a wrong answer, finite differences, actual overshoot, a one-update guard, before/after, all nine terminal parameter routes and their local factors, reset, overflow, runtime errors, and unchanged browser storage. It also enforces a graph width of at least 280px and actual rendered numerical text of at least 11px in both the graph and loss curve. Screenshots and a JSON result go to ignored `out/observatory-qa/backprop/`. Its synthetic browser evidence does not replace voluntary first-play learning observation.
