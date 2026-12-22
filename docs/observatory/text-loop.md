# Text Loop: learned words, visible numbers

`TextLoopDemo` is a standalone named React export with no props. The parent chapter can render `<TextLoopDemo />`; it supplies its own compact accessible lab label, training/generation controls, numerical instrument, optional mechanism/data inspection and primary references. It does not register practice IDs, change routing, call a provider, or write browser storage. Parent-authored checkpoints remain separate.

The purpose is to connect the existing classifier-training chapter to attention and transformer chapters: text becomes IDs; IDs look up learned vectors; a small network produces next-token probabilities; a chosen token changes the next context. The model is a feedforward neural language model, not a transformer.

## Computation and provenance

- A fixed word-level tokenizer accepts the authored lower-case words, spaces and full stops. Unknown words or unsupported characters are rejected by the model API. It does not implement BPE or reproduce a production tokenizer.
- There are 13 token IDs: 12 output candidates plus a context-only `<start>` marker. `<end>` stops generation. Context is always the last two token IDs, padded with start markers when needed.
- Two learned 2D embedding rows are concatenated in order; an 8-unit tanh layer transforms the four coordinates; a learned linear readout and stable log-softmax produce the distribution. There is no attention, position encoding, pretrained knowledge or instruction tuning.
- Twelve authored training sentences (six unique texts, with intentional repetition) produce 84 next-token targets. For example, `the red` precedes `key` three times and `bird` once; `the blue` has the reverse frequencies. Counts and model probabilities are separate readouts because parameters are shared across contexts.
- Two distinct whole sentences produce 14 held-out targets. Many two-token fragments overlap training. These targets are measured only and never enter the fixed training update path; they are not 14 independent novel contexts or a broad language-generalization test.
- Each update averages the exact analytic cross-entropy gradient over all training targets. The fixed learning rate is 0.65. A seeded run is capped at 800 updates; continuous training performs four updates per 80 ms timer tick and stops on pause, generation mode or unmount.
- Generation clones the current model into a frozen snapshot. Selecting a likely token or taking a seeded sample only changes the generated sequence and its context. A sentence stops at `<end>` or 24 generated tokens. The terminal view preserves the context that produced the end marker.
- Displayed values are rounded. Embedding bars use a fixed −3 to +3 range and clip outside it; the numerical readout remains available. Hidden bars show the actual tanh range −1 to +1. The initial output view contains the selected candidate and four strongest alternatives; all 12 candidates and their total probability can be inspected.

The model, data and pure functions live in `src/observatory/neural/text-loop-model.ts`. `TextLoopDemo.tsx` and `text-loop.css` own the view. React state lasts for the mounted session and clears on a full reload; no input or trained weights are sent to any service.

## Primary sources and scope

Primary sources were checked on 21 October 2026:

- [Bengio et al., A Neural Probabilistic Language Model (2003)](https://www.jmlr.org/papers/volume3/bengio03a/bengio03a.pdf): reference for jointly learning word representations and next-word probabilities with a feedforward network. The present dimensions, optimization choices and corpus are classroom choices, not a reproduction of its experimental results.
- [Vaswani et al., Attention Is All You Need, §§3–3.4 (2017)](https://arxiv.org/html/1706.03762v7): connects learned embeddings, output scores, next-token probabilities and autoregressive feedback within a transformer. The Text Loop intentionally omits that architecture; the next workshop chapters examine attention and residual blocks.
- [Sennrich et al., Neural Machine Translation of Rare Words with Subword Units (2016)](https://aclanthology.org/P16-1162.pdf): explains a practical subword-tokenization method. Our word-level splitter is deliberately simpler and is labeled accordingly.

A falling loss shows better prediction of this small corpus under this objective. It does not establish general language understanding, calibrated truthfulness, alignment, safety, or mastery by a learner. There is no agreement score or risk estimate. These three references are selected foundations, not an exhaustive survey.

## Verification

`text-loop-model.test.ts` checks central finite differences for every parameter against the full training dataset, repeated context embedding accumulation, stable normalized softmax, exact lookup contributions, actual loss improvement and context-frequency learning, update bounds, held-out exclusion, and generation that leaves all parameters unchanged. Seed 73 reaches training loss about 0.327 after 300 updates, from about 2.494; this is synthetic local evidence.

`tools/observatory/text-loop-browser-test.ts` targets the integrated `#/learn/text-loop` route by default. `TEXT_LOOP_QA_URL` selects another preview. Before integration, `TEXT_LOOP_QA_HARNESS=1` creates an ignored, temporary `out/observatory-qa/text-loop/harness.html` and `.tsx`; it never changes a shared route or source entrypoint. The script uses Chromium with `NO_APP_COPY`, isolated browser data and blocked API endpoints. It covers 1440, 768, 390 and 320 pixel layouts, actual training and pause, token/hidden-unit inspection, prompt counts, frozen generation/context feedback, terminal behavior, sources/data disclosures and horizontal fit. Screenshots and the machine-readable result are written under `out/observatory-qa/text-loop/`.

These checks demonstrate local numerical and browser behavior. They do not establish production availability or acceptance by novice users.
