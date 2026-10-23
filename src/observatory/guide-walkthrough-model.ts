import { ARGUMENT_CLAIMS } from './content.ts';
import { LEARNING_QUESTIONS } from './learning-questions.ts';

export function preparedLearningQuestion(id?: string): string {
  return id && Object.hasOwn(LEARNING_QUESTIONS, id) ? LEARNING_QUESTIONS[id] : '';
}

export type WalkthroughApproach = 'explain' | 'challenge' | 'evidence';
export type WalkthroughStep = 'claim' | 'premise' | 'challenge' | 'evidence';
export const WALKTHROUGH_APPROACHES = [
  { id: 'explain', label: 'Make it clear', hint: 'Start with the claim.' },
  { id: 'challenge', label: 'Test the argument', hint: 'Start with the strongest challenge.' },
  { id: 'evidence', label: 'What would change it?', hint: 'Start with evidence to look for.' },
] as const;
const sequences: Record<WalkthroughApproach, readonly WalkthroughStep[]> = {
  explain: ['claim', 'premise', 'challenge', 'evidence'],
  challenge: ['challenge', 'premise', 'claim', 'evidence'],
  evidence: ['evidence', 'claim', 'premise', 'challenge'],
};
export function walkthroughSteps(approach: WalkthroughApproach) { return sequences[approach]; }
export function walkthroughIndex(index: number, direction: -1 | 1) { return Math.max(0, Math.min(3, index + direction)); }

/** Explicit bridges: these are related argument questions, never substitute lessons in the calculation. */
export const NEURAL_WALKTHROUGH_CONTEXTS: Record<string, { label: string; chapter: string; claimId: string }> = {
  'neural-neuron': { label: 'One neuron', chapter: 'neuron', claimId: 'opacity' },
  'neural-network': { label: 'Connected neurons', chapter: 'network', claimId: 'opacity' },
  'neural-training': { label: 'Training a network', chapter: 'training', claimId: 'opacity' },
  'neural-generalization': { label: 'Rules and shortcuts', chapter: 'generalization', claimId: 'generalization' },
  'neural-text-loop': { label: 'The language-model loop', chapter: 'text-loop', claimId: 'opacity' },
  'neural-attention': { label: 'Attention', chapter: 'attention', claimId: 'opacity' },
  'neural-transformer': { label: 'A transformer block', chapter: 'transformer', claimId: 'opacity' },
  'neural-superposition': { label: 'Shared representations', chapter: 'superposition', claimId: 'opacity' },
  'neural-dictionary': { label: 'A learned dictionary', chapter: 'dictionary', claimId: 'opacity' },
  'neural-interventions': { label: 'Causal interventions', chapter: 'interventions', claimId: 'opacity' },
};
export function walkthroughContext(id?: string) {
  const neural = id && Object.hasOwn(NEURAL_WALKTHROUGH_CONTEXTS, id) ? NEURAL_WALKTHROUGH_CONTEXTS[id] : undefined;
  const claim = ARGUMENT_CLAIMS.find(item => item.id === (neural?.claimId ?? id));
  return { claim, neural, unknown: Boolean(id && !claim) };
}
/** An explicit surface switch may carry a chosen topic, never overwrite an established live context. */
export function walkthroughLiveClaim({ currentClaim, selectedClaim, hasConversation, draftEdited, contextEdited }: {
  currentClaim: string; selectedClaim?: string; hasConversation: boolean; draftEdited: boolean; contextEdited: boolean;
}) {
  if (hasConversation || draftEdited || contextEdited) return currentClaim;
  return ARGUMENT_CLAIMS.some(claim => claim.id === selectedClaim) ? selectedClaim! : currentClaim;
}
export const WALKTHROUGH_STARTERS = [
  { id: 'generalization', question: 'What did it actually learn?' },
  { id: 'values', question: 'Does understanding us mean caring?' },
  { id: 'conclusion', question: 'How much follows from the warning signs?' },
] as const;
export const WALKTHROUGH_DESTINATIONS: Record<string, { href: string; label: string }> = {
  'beyond-human': { href: '#/research/international-safety-2026', label: 'Inspect the scientific overview' },
  feedback: { href: '#/research', label: 'Explore the research collection' },
  opacity: { href: '#/learn/interventions', label: 'Test a small explanation yourself' },
  agency: { href: '#/learn/generalization', label: 'Try a rule in a changed setting' },
  generalization: { href: '#/mirror', label: 'Design a test that separates rules' },
  values: { href: '#/wish', label: 'Try specifying what you care about' },
  resources: { href: '#/deployment', label: 'Try boundaries on an agent’s actions' },
  power: { href: '#/research/ai-control', label: 'Inspect a bounded control experiment' },
  'testing-gap': { href: '#/deployment', label: 'Try a reversible deployment decision' },
  research: { href: '#/research/weak-to-strong', label: 'Inspect one supervision experiment' },
  race: { href: '#/treaty', label: 'Try changing the incentives' },
  policy: { href: '#/court', label: 'Build a case that counts alternatives' },
  conclusion: { href: '#/objections/certainty', label: 'Examine the strongest doubt about certainty' },
};
