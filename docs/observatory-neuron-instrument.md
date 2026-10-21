# First-neuron instrument

The first Neural Workshop lesson now places its complete calculation beside the control that changes it. The two weighted inputs converge on a bias-inclusive total, followed by the actual sigmoid curve and output. On phones, the entire mechanism and initial weight slider fit the first viewport at the reviewed 390×844 and 320×844 sizes. The previous diagram required sideways scrolling and placed that weight control more than 1,000 pixels below the mechanism.

Five native controls remain available through the parameter selector: two inputs in −1…1, two weights in −3…3 and bias in −2…2, all with 0.05 steps. Changing a control stops tracing. Reset restores the original inputs, weights, bias and final stage. Neither inspection nor manipulation writes progress; the existing transfer checkpoint remains responsible for assessed learning records.

Every rendered number and curve point comes from `sigmoid(x₁w₁ + x₂w₂ + b)`. Signed contribution bars share the −3…+3 scale. Both sigmoid plots span the complete reachable total, −8…+8, with output 0…1. Values are rounded for display only. The output is a signal, not a calibrated confidence estimate. These weights are hand-adjusted, not trained in this instrument.

The optional walkthrough keeps all four stages, exact arithmetic and a larger curve available. Explicit tracing advances at 2.6 seconds per stage and stops at Output. Pause, manual stage selection, control changes, reset, closing the walkthrough and route unmount cancel the timer. Phone stage selection and Play start reveal the complete instrument; Pause does not move the viewport. There is no automatic decorative motion.

Implementation: `src/observatory/neural/NeuronDemo.tsx` and `neuron.css`, re-exported through `learning-demos.tsx`. The other learning demonstrations and numerical model are unchanged.

Manual local verification:

```sh
npx tsx tools/observatory/neuron-browser-test.ts
```

The browser suite checks four viewport widths, 60 native keyboard parameter cases, two ways to cancel the total, exact numerical readouts, signed bar geometry, both calculation and slider visibility, tracing lifecycle, and unchanged local storage. CSS percentage serialization is compared within 0.0001 percentage points; the arithmetic and SVG point checks use much tighter numerical tolerances. The suite opens an isolated Chromium context, blocks external/API/non-GET requests, and always closes its browser. It is not a physical-device, assistive-technology, or novice comprehension study.

Independent visual and arithmetic review receipts are under `out/observatory-qa/twelfth-neuron-review/`. The reviewer inspected actual screenshots and native controls, independently recomputed the sum and sigmoid, and checked every plotted curve sample. Review found and prompted fixes for the missing visible bend, phone trace handoff, extreme negative total fit, and ambiguous rounded arithmetic. The broader release receipt records final source hashes and production checks.
