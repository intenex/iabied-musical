import type { Chapter } from '../NeuralWorkshop.tsx';

export const TEXT_LOOP_CHAPTER: Chapter = {
  id: 'text-loop', short: 'Teach a text model', title: 'Build a sentence one predicted word at a time.',
  question: 'How does learning from examples lead to new text?',
  intro: 'Choose a word in the teaching sentence. Its two preceding tokens enter the model; the next token in the sentence supplies the answer. Every update learns from twelve authored sentences, including repeats. Then switch to writing: the model chooses a token, adds it, and reads the new last two tokens with the same frozen weights. Words and full stops are separate tokens here.',
  mechanism: <p>An <strong>embedding</strong> is a learned row of numbers, not a definition attached to a word. Here, two embedding rows feed eight hidden neurons. The output scores become a distribution over twelve possible next tokens. A <strong>target</strong> is the next token in a training example. Cross-entropy penalizes assigning it low probability. During generation, the chosen token joins the context; the model’s weights stay fixed. This is a small feedforward language model with a two-token window, not a transformer.</p>,
  math: <><p className="nw-formula">h = tanh(W[E[a]; E[b]] + b)<br/>p = softmax(Uh + c)<br/>L = mean[−log p(target)]</p><p>The two embedding rows are concatenated. Training differentiates through the whole calculation. The start marker supplies context only; it cannot be generated. Withheld sentences never supply a gradient, though many of their short contexts also occur in training.</p></>,
  sources: [{ title: 'Bengio et al. · A Neural Probabilistic Language Model (2003)', url: 'https://www.jmlr.org/papers/v3/bengio03a.html', scope: 'Learned word representations and neural next-word modeling; our tiny synthetic model is an original teaching example.' }],
  challenge: 'Add another word or full stop. Which old token leaves the two input slots? Choose an earlier added word to inspect the input that produced it. What stayed fixed inside the model, and what would make those numbers change?',
  next: 'A fixed two-token window is limited. Attention lets token positions route information to each other.',
};

export const DICTIONARY_CHAPTER: Chapter = {
  id: 'dictionary', short: 'Find hidden patterns', title: 'Can a network discover the patterns we hid?',
  question: 'How can researchers find patterns inside a network?',
  intro: 'Each dot here mixes several patterns we invented. A separate network tries to rebuild the dots using only a few learned patterns at once. This is called a sparse autoencoder. Train it, inspect a learned pattern, then reveal how we made the dots. A pattern that looks right still needs testing.',
  mechanism: <p>An <strong>autoencoder</strong> transforms an input into intermediate activations and reconstructs the input from them. A sparsity penalty encourages fewer or weaker intermediate activations. Each decoder direction contributes its activation times that direction to the reconstruction. These inputs have three coordinates; the chart shows a selected two-coordinate projection. Matching the known generator is possible here because we made it. In a real language model, the underlying features are not supplied as an answer key.</p>,
  math: <><p className="nw-formula">z = ReLU(Wₑh + bₑ)<br/>ĥ = Dz + bᵈ<br/>L = mean[⅓‖h − ĥ‖² + λ∑z]</p><p>Decoder columns are normalized after each update. The reconstruction and sparsity terms can trade off. Good reconstruction, an aligned direction, and a useful causal explanation are different tests. Inactivity on this finite dataset does not prove a latent can never activate.</p></>,
  sources: [{ title: 'Gao et al. · Scaling and evaluating sparse autoencoders (2024)', url: 'https://arxiv.org/html/2406.04093v1', scope: 'ReLU baseline in §2.2 and feature-quality evaluation in §4. This lesson does not reproduce the paper’s TopK experiments.' }, { title: 'Elhage et al. · Toy Models of Superposition (2022)', url: 'https://transformer-circuits.pub/2022/toy_model/index.html', scope: 'Representation geometry and interference in trained toy networks.' }],
  research: 'scaling-monosemanticity',
  challenge: 'The rebuilt dots get closer to the originals, but a learned pattern still differs from every pattern we used to make them. What did the network improve? What has it yet to discover?',
  next: 'Test a proposed feature’s role by changing an internal signal. Then examine what that intervention leaves uncertain.',
};
