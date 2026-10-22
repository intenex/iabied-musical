import { LEARNING_DRILLS, RESEARCH_CHALLENGES, type Challenge, type LearningRecord, type LearningTopic } from './learning-model.ts';
import { NEURAL_CONCEPT_CHECKS } from './neural-concept-checks.ts';
export { isReceiptQuestionId } from './receipt-question-ids.ts';

/** Authored display information, never titles or destinations read from browser storage. */
export type ChallengeMetadata = { id: string; topic: LearningTopic; title: string; distinction: string; href: string };
const metadata = new Map<string, ChallengeMetadata>();
const exact = (href: string, id: string) => `${href}?question=${encodeURIComponent(id)}`;
function addChallenge(challenge: Challenge, title: string, href: string) {
  metadata.set(challenge.id, { id: challenge.id, topic: challenge.topic, title, href,
    distinction: challenge.choices.find(choice => choice.id === challenge.correctId)?.explanation ?? '' });
}
for (const challenge of LEARNING_DRILLS) addChallenge(challenge, challenge.title, `#/progress/${challenge.id}`);
const incidentTitles: Record<string, string> = {
  'research-permission-refund': 'Recommend a refund. Who can issue it?',
  'research-permission-public-patch': 'A public patch without private code',
  'research-permission-scope': 'What did the blocked route establish?',
};
for (const challenge of RESEARCH_CHALLENGES) {
  const source = challenge.sourceIds?.[0];
  if (source) addChallenge(challenge, incidentTitles[challenge.id] ?? challenge.title, exact(`#/research/${source}`, challenge.id));
}
const chapters: Record<string, string> = {
  neuron: 'A new reading or a learned rule?', network: 'What changes when a connection changes?',
  training: 'What does training change?', generalization: 'Why test new examples?',
  'text-loop': 'What does the next prediction read?', attention: 'Follow the requested color',
  transformer: 'What remains without the attention addition?', superposition: 'Five signals, two numbers',
  dictionary: 'Rebuilding versus understanding', interventions: 'One restored answer. What next?',
};
for (const [chapter, challenge] of Object.entries(NEURAL_CONCEPT_CHECKS)) {
  addChallenge(challenge, chapters[chapter] ?? challenge.question, exact(`#/learn/${chapter}`, challenge.id));
}
const deeper: [string, LearningTopic, string, string][] = [
  ['neuron', 'signals', 'When contributions cancel', 'The activation function transforms the sum. A zero sum gives a sigmoid output of 0.5.'],
  ['network', 'representations', 'Many layers, no bends', 'Stacking affine calculations still gives one affine score. Depth alone cannot separate XOR’s opposite corners.'],
  ['training', 'learning', 'Which examples supply the gradient?', 'Training examples change the weights. Held-out examples test generalization; repeatedly tuning to them needs a final untouched test.'],
  ['generalization', 'generalization', 'A perfect score that does not transfer', 'A learned correlation can fail after a shift. This classifier does not establish intention or a hidden goal.'],
  ['text-loop', 'representations', 'New context, frozen weights', 'Appending a token changes the input for the next prediction. Generation with frozen weights does not train the model.'],
  ['attention', 'attention', 'A route is not its content', 'An immediate attention contribution is weight × value. A large weight alone is not a causal share of the final answer.'],
  ['transformer', 'representations', 'Remove the write. Keep the stream.', 'Zeroing an attention contribution leaves the original residual vector available to later computation.'],
  ['superposition', 'interpretability', 'One neuron, several responses', 'Mixed responses motivate hypotheses. Activations, directions and interventions help test what the representation does.'],
  ['dictionary', 'interpretability', 'A close reconstruction is one test', 'Reconstruction quality, feature meaning and causal usefulness require different evidence.'],
  ['interventions', 'evidence', 'Test the patch with controls', 'Other copied numbers, inputs and explanations test the scope of a successful intervention.'],
];
for (const [chapter, topic, title, distinction] of deeper) {
  const id = `neural-${chapter}`;
  metadata.set(id, { id, topic, title, distinction, href: exact(`#/learn/${chapter}`, id) });
}
const rooms: [string, LearningTopic, string, string, string][] = [
  ['experiment-wish-proxy', 'incentives', 'Delivery: did the parcel arrive?', 'An independent check of intact parcels reaching recipients tests whether the delivery counter still matches the goal.', 'wish'],
  ['experiment-deployment-controls', 'control', 'Which control blocks the action?', 'An enforced permission gateway addresses an attempted external action. An earlier test or a later backup cannot do the same job.', 'deployment'],
  ['room-mirror-transfer', 'generalization', 'Separate shape from color', 'A new example is informative when the candidate rules predict different answers.', 'mirror'],
  ['room-treaty-incentives', 'incentives', 'The fine is only half the rule', 'With 25% detection, an 8-credit fine has an expected cost of 2. A 6-credit gain still leaves 4 extra toy credits.', 'treaty'],
  ['room-court-evidence', 'arguments', 'The missing policy comparison', 'A risk claim does not select a policy by itself. Compare feasible alternatives, harms and benefits.', 'court'],
  ['room-future-conditions', 'evidence', 'A story suggests a hypothesis', 'An authored future is not an independent observation. A real effect needs evidence about mechanism, context and alternatives.', 'future'],
];
for (const [id, topic, title, distinction, room] of rooms) metadata.set(id, { id, topic, title, distinction, href: exact(`#/${room}`, id) });
const reasoning: [string, string, string][] = [
  ['camera', 'The camera’s count: what kind of claim?', 'An outcome in one invented garden is an observation in that setting. Generalizing it requires another step.'],
  ['resources', 'The resource argument: what kind of claim?', 'A conditional inference connects assumptions to a possible consequence. Its premises still need evidence in the particular case.'],
  ['plant', 'The plant comparison: what kind of claim?', 'An analogy can make indirect design intuitive. It is not an experiment or a proof.'],
  ['gateway', 'The action gateway: what kind of claim?', 'A proposal recommends a choice. Assessing it needs evidence and judgments about costs, benefits and alternatives.'],
  ['certainty', 'From one failure to every future system?', 'An inference can exceed its evidence. Identifying its kind does not establish that it is justified.'],
  ['test', 'Four rules fit: what kind of claim?', 'Agreement on the original examples is an observation in the toy task. It does not identify the rule a real model learned.'],
];
for (const [card, title, distinction] of reasoning) {
  const id = `reasoning-${card}`;
  metadata.set(id, { id, topic: 'arguments', title, distinction, href: exact('#/map', id) });
}

export const CHALLENGE_METADATA: readonly ChallengeMetadata[] = [...metadata.values()];
export function getChallengeMetadata(id: string, topic?: LearningTopic) {
  const item = metadata.get(id);
  return item && (topic === undefined || item.topic === topic) ? item : undefined;
}
export function practiceReceipts(records: readonly LearningRecord[]) {
  return [...records].sort((a, b) => b.lastAttemptAt - a.lastAttemptAt || a.id.localeCompare(b.id))
    .map(record => ({ record, metadata: getChallengeMetadata(record.id, record.topic) }));
}
