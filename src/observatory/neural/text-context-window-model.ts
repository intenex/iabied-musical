import { textEncode, textContext, textForward, type TextModel } from './text-loop-model.ts';

/** Controlled inference probes. Older edits never change positions in the two input slots. */
export function compareTextWindows(model: TextModel, olderBlue: boolean, visibleOpens: boolean) {
  const baseline = textEncode('the red bird visits the');
  const edited = textEncode(`the ${olderBlue ? 'blue' : 'red'} bird ${visibleOpens ? 'opens' : 'visits'} the`);
  const contexts = [textContext(baseline), textContext(edited)] as const;
  const probabilities = contexts.map(context => textForward(model, context).probabilities);
  const sameInput = contexts[0].every((token, index) => token === contexts[1][index]);
  // A common ranking and denominator for both columns; the remainder is retained.
  const shown = probabilities[0].map((_, id) => id).slice(1).sort((a, b) => Math.max(probabilities[0][b], probabilities[1][b]) - Math.max(probabilities[0][a], probabilities[1][a])).slice(0, 2);
  const rows = [...shown.map(id => ({ id, label: id.toString(), a: probabilities[0][id], b: probabilities[1][id] })), {
    id: -1, label: 'other 10', a: probabilities[0].reduce((sum, p, id) => sum + (shown.includes(id) ? 0 : p), 0), b: probabilities[1].reduce((sum, p, id) => sum + (shown.includes(id) ? 0 : p), 0),
  }];
  return { baseline, edited, contexts, probabilities, sameInput, rows };
}
