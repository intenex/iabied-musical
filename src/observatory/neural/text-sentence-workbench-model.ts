import { cloneTextModel, MAX_GENERATED_TOKENS, TEXT_END, TEXT_START, TEXT_TRAINING_EXAMPLES, TEXT_TRAINING_SENTENCES, textContext, textEncode, type TextContext, type TextModel } from './text-loop-model.ts';
import { nextTextDraw, textTokenPick, type TextPickMode, type TextTokenPick } from './text-token-picker-model.ts';

export type TextWritingStep = {
  context: TextContext; token: number; probability: number; probabilities: number[];
  draw: number; mode: TextPickMode; position: number;
};
export type TextWriting = {
  model: TextModel; trainedAt: number; prompt: string; tokens: number[]; seed: number;
  added: number; steps: TextWritingStep[];
};
export type TextSentenceFrame = {
  tokens: number[]; context: TextContext; position: number; target: number;
  kind: 'training' | 'next' | 'recorded' | 'ended' | 'limited'; probability?: number;
  probabilities?: number[]; draw?: number; pickMode?: TextPickMode; stepIndex?: number;
};

/** The complete authored sentence is visible; only the two preceding IDs enter the model. */
export function textTeachingFrame(exampleIndex: number): TextSentenceFrame {
  const example = TEXT_TRAINING_EXAMPLES[exampleIndex];
  if (!example) throw new Error('Choose an actual training target.');
  return { tokens: [...textEncode(TEXT_TRAINING_SENTENCES[example.sentence]), TEXT_END], context: [...example.context], position: example.position, target: example.target, kind: 'training' };
}

export function createTextWriting(model: TextModel, trainedAt: number, prompt: string): TextWriting {
  return { model: cloneTextModel(model), trainedAt, prompt, tokens: textEncode(prompt), seed: 991, added: 0, steps: [] };
}

/** Commit one real choice once. Inspection later reads this receipt and never draws again. */
export function commitTextWriting(previous: TextWriting, mode: TextPickMode, drawOverride: number | null = null): TextWriting {
  if (previous.tokens.at(-1) === TEXT_END || previous.added >= MAX_GENERATED_TOKENS) return previous;
  const seeded = nextTextDraw(previous.seed);
  const pick = textTokenPick(previous.model, previous.tokens, mode, drawOverride ?? seeded.draw);
  const step: TextWritingStep = { context: [...pick.context], token: pick.token, probability: pick.probability, probabilities: [...pick.probabilities], draw: pick.draw, mode: pick.mode, position: previous.tokens.length };
  return { ...previous, tokens: [...previous.tokens, pick.token], seed: seeded.seed, added: previous.added + 1, steps: [...previous.steps, step] };
}

/** A historical frame has no mutable continuation state and consumes no randomness. */
export function textWritingFrame(writing: TextWriting, pick: TextTokenPick, inspectedStep: number | null): TextSentenceFrame {
  const ended = writing.tokens.at(-1) === TEXT_END;
  const stopped = ended || writing.added >= MAX_GENERATED_TOKENS;
  const index = inspectedStep ?? (stopped ? writing.steps.length - 1 : null);
  if (index !== null) {
    const step = writing.steps[index];
    if (!step) throw new Error('Choose an actual committed word.');
    return { tokens: [...writing.tokens], context: [...step.context], position: step.position, target: step.token, kind: inspectedStep === null ? ended ? 'ended' : 'limited' : 'recorded', probability: step.probability, probabilities: [...step.probabilities], draw: step.draw, pickMode: step.mode, stepIndex: index };
  }
  return { tokens: [...writing.tokens], context: [...pick.context], position: writing.tokens.length, target: pick.token, kind: 'next', probability: pick.probability, probabilities: [...pick.probabilities], draw: pick.draw, pickMode: pick.mode };
}

export function textFrameInputPositions(frame: Pick<TextSentenceFrame, 'position'>): [number, number] {
  return [frame.position - 2, frame.position - 1];
}

/** Positions, rather than word values, keep repeated words distinct. Negative places are start padding. */
export function textFrameTokenRole(frame: Pick<TextSentenceFrame, 'position'>, position: number): 'input' | 'target' | 'outside' {
  return position === frame.position ? 'target' : position >= frame.position - 2 && position < frame.position ? 'input' : 'outside';
}

export function textFrameContextFromTape(frame: Pick<TextSentenceFrame, 'tokens' | 'position'>): TextContext {
  return textContext(frame.tokens.slice(0, frame.position));
}

export function textStartPadding(frame: Pick<TextSentenceFrame, 'position'>): number[] {
  return textFrameInputPositions(frame).filter(position => position < 0).map(() => TEXT_START);
}
