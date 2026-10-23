import {cloneTextModel, TEXT_HIDDEN_SIZE, TEXT_LEARNING_RATE, TEXT_TRAINING_EXAMPLES, TEXT_VOCAB, textForward, textGradient, textObservedCounts, type TextContext, type TextExample, type TextModel} from './text-loop-model.ts';

export const EMBEDDING_EDIT_MAX_RATE = TEXT_LEARNING_RATE * 4;
const tokenId = (word: string) => TEXT_VOCAB.indexOf(word as typeof TEXT_VOCAB[number]);
const contextOf = (words: string): TextContext => words.split(' ').map(tokenId) as TextContext;
export const EMBEDDING_SHARING_EXAMPLES = ['the key', 'the bird', 'the red'].map(words => {
  const context = contextOf(words);
  const target = words === 'the key' ? tokenId('opens') : words === 'the bird' ? tokenId('sings') : tokenId('key');
  return TEXT_TRAINING_EXAMPLES.find(example => example.context.every((id, slot) => id === context[slot]) && example.target === target)!;
});

const sameContext = (a: TextContext, b: TextContext) => a.every((id, slot) => id === b[slot]);
const preferredContexts = ['the key', 'red key', 'key opens', 'the bird', 'the red', 'red bird', 'bird visits', 'the blue', 'opens the'].map(contextOf);
const contexts = [...preferredContexts, ...TEXT_TRAINING_EXAMPLES.map(example => example.context)]
  .filter((context, index, all) => all.findIndex(other => sameContext(context, other)) === index);

/** Each position's loss derivative arrives at its lookup row; repeated IDs add both routes. */
export function embeddingPositionGradients(model: TextModel, example: TextExample) {
  const trace = textForward(model, example.context);
  const dPre = Array.from({length: TEXT_HIDDEN_SIZE}, (_, unit) => {
    const dHidden = trace.probabilities.reduce((sum, probability, id) => sum + (id === 0 ? 0 : (probability - Number(id === example.target)) * model.output[id][unit]), 0);
    return dHidden * (1 - trace.hidden[unit] ** 2);
  });
  return ([0, 1] as const).map(slot => [0, 1].map(coordinate => dPre.reduce((sum, slope, unit) => sum + slope * model.hidden[unit][slot * 2 + coordinate], 0)));
}

export type SharingProbeKind = 'source' | 'same-position' | 'other-position' | 'control';
export function embeddingSharingPreview(model: TextModel, example: TextExample, token: number, requestedRate = TEXT_LEARNING_RATE) {
  if (!example.context.includes(token)) throw new Error('The edited embedding must occur in the teaching context.');
  if (!Number.isInteger(example.target) || example.target <= 0 || example.target >= TEXT_VOCAB.length) throw new Error('Invalid next-token target.');
  const rate = Math.min(EMBEDDING_EDIT_MAX_RATE, Math.max(0, Number.isFinite(requestedRate) ? requestedRate : 0));
  const gradient = textGradient(model, [example]).embedding[token];
  const before = [...model.embedding[token]];
  const after = before.map((value, coordinate) => value - rate * gradient[coordinate]);
  const edited = cloneTextModel(model);
  edited.embedding[token] = after;
  const sourceSlot = example.context.indexOf(token);
  const samePosition = contexts.find(context => !sameContext(context, example.context) && context[sourceSlot] === token);
  const otherPosition = contexts.find(context => !sameContext(context, example.context) && context[1 - sourceSlot] === token && context[sourceSlot] !== token);
  const control = contexts.find(context => !context.includes(token));
  const selected: {kind: SharingProbeKind; context: TextContext}[] = [{kind: 'source', context: example.context}];
  if (samePosition) selected.push({kind: 'same-position', context: samePosition});
  if (otherPosition) selected.push({kind: 'other-position', context: otherPosition});
  if (control) selected.push({kind: 'control', context: control});
  const probes = selected.map(probe => {
    const counts = textObservedCounts(probe.context).counts;
    const target = probe.kind === 'source' ? example.target : counts.indexOf(Math.max(...counts));
    const oldRun = textForward(model, probe.context), newRun = textForward(edited, probe.context);
    const movement = oldRun.probabilities.reduce((sum, value, id) => sum + Math.abs(newRun.probabilities[id] - value), 0) / 2;
    return {...probe, target, before: oldRun.probabilities, after: newRun.probabilities, delta: newRun.probabilities[target] - oldRun.probabilities[target], movement, unchanged: oldRun.probabilities.every((value, id) => value === newRun.probabilities[id])};
  });
  const original = textForward(model, example.context), changed = textForward(edited, example.context);
  return {token, rate, before, after, gradient, positionGradients: embeddingPositionGradients(model, example), probes,
    beforeLoss: -original.logProbabilities[example.target], afterLoss: -changed.logProbabilities[example.target], edited};
}
