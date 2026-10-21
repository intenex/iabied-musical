import type { Chapter } from '../NeuralWorkshop.tsx';

export const TEXT_LOOP_CHAPTER: Chapter = {
  id: 'text-loop', short: 'Teach a text model', title: 'A prediction becomes the next input.',
  question: 'How do examples become generated text?',
  intro: 'This small language model learns from twelve invented sentences. Its tokenizer separates words and punctuation, then looks up a learned pair of numbers for each token. Two tokens supply the context for its next prediction. Train the numbers, freeze them, and build a sentence one choice at a time.',
  mechanism: <p>An <strong>embedding</strong> is a learned row of numbers, not a definition attached to a word. Here, two embedding rows feed eight hidden neurons. The output scores become a distribution over twelve possible next tokens. A <strong>target</strong> is the next token in a training example. Cross-entropy penalizes assigning it low probability. During generation, the chosen token joins the context; the model’s weights stay fixed. This is a small feedforward language model with a two-token window, not a transformer.</p>,
  math: <><p className="nw-formula">h = tanh(W[E[a]; E[b]] + b)<br/>p = softmax(Uh + c)<br/>L = mean[−log p(target)]</p><p>The two embedding rows are concatenated. Training differentiates through the whole calculation. The start marker supplies context only; it cannot be generated. Withheld sentences never supply a gradient, though many of their short contexts also occur in training.</p></>,
  sources: [{ title: 'Bengio et al. · A Neural Probabilistic Language Model (2003)', url: 'https://www.jmlr.org/papers/v3/bengio03a.html', scope: 'Learned word representations and neural next-word modeling; our tiny synthetic model is an original teaching example.' }],
  challenge: 'Generate another token. Which inputs changed, which parameters stayed fixed, and what would make the parameters change?',
  next: 'A fixed two-token window is limited. Attention lets token positions route information to each other.',
};

export const DICTIONARY_CHAPTER: Chapter = {
  id: 'dictionary', short: 'Discover features', title: 'Can you learn the hidden directions?',
  question: 'How do researchers search for features they did not label?',
  intro: 'The previous chapter gave you the feature directions. Here, a separate network has to learn useful directions from mixed activations. Train a small sparse autoencoder, compare its reconstruction with its activity, then reveal the synthetic generator. A plausible-looking direction is a hypothesis to test.',
  mechanism: <p>An <strong>autoencoder</strong> transforms an input into intermediate activations and reconstructs the input from them. A sparsity penalty encourages fewer or weaker intermediate activations. Each decoder direction contributes its activation times that direction to the reconstruction. These inputs have three coordinates; the chart shows a selected two-coordinate projection. Matching the known generator is possible here because we made it. In a real language model, the underlying features are not supplied as an answer key.</p>,
  math: <><p className="nw-formula">z = ReLU(Wₑh + bₑ)<br/>ĥ = Dz + bᵈ<br/>L = mean[⅓‖h − ĥ‖² + λ∑z]</p><p>Decoder columns are normalized after each update. The reconstruction and sparsity terms can trade off. Good reconstruction, an aligned direction, and a useful causal explanation are different tests. Inactivity on this finite dataset does not prove a latent can never activate.</p></>,
  sources: [{ title: 'Gao et al. · Scaling and evaluating sparse autoencoders (2024)', url: 'https://arxiv.org/html/2406.04093v1', scope: 'ReLU baseline in §2.2 and feature-quality evaluation in §4. This lesson does not reproduce the paper’s TopK experiments.' }, { title: 'Elhage et al. · Toy Models of Superposition (2022)', url: 'https://transformer-circuits.pub/2022/toy_model/index.html', scope: 'Representation geometry and interference in trained toy networks.' }],
  research: 'scaling-monosemanticity',
  challenge: 'If reconstruction improves while a learned direction remains unlike every generating feature, what have you established—and what is still missing?',
  next: 'Test a proposed feature’s role by changing an internal signal. Then examine what that intervention leaves uncertain.',
};
