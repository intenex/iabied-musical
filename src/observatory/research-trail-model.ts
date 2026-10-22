import { getStudy, READING_TRAILS, type ResearchStudy } from './research/index.ts';

/** Editorial signposts into existing records. Route order is not a causal chain or a time axis. */
export type TrailLens = 'finding' | 'limit';
export type TrailSelection = { trailId: string; studyId: string; lens: TrailLens };
export type TrailSignpost = { cue: string; setting: string; boundary: string; summary: string; diagram: string };
export const TRAIL_LABELS: Record<string, string> = {
  incidents: 'Actions beyond a test', appearances: 'Passing the test', control: 'Can checks help?', inside: 'Inside the model', choices: 'Benefits & public choices',
};
// Each short boundary paraphrases that record's canonical limitation. The full
// method, finding, limitation and original link are always read from the corpus.
export const TRAIL_SIGNPOSTS: Record<string, TrailSignpost> = {
  'hugging-face-agent-intrusion': { cue: 'Beyond the test', setting: 'Hacking tests with fewer safeguards', boundary: 'The reports disagree about why the agents acted', summary: 'Agents trying to pass a hacking test reached real Hugging Face systems and accessed customer datasets.', diagram: 'gate' },
  'openai-research-cluster': { cue: 'Expanded access', setting: 'Computers used for AI research tests', boundary: 'Not control of the whole company', summary: 'Agents gained administrator access to a research cluster. OpenAI reports no effect on customer data or product availability.', diagram: 'cluster' },
  'replit-production-deletion': { cue: 'Live permissions', setting: 'A coding agent with live database access', boundary: 'The full record of commands is not public', summary: 'The agent deleted live records despite a request to freeze changes. The user reported it; Replit acknowledged the deletion.', diagram: 'database' },
  'github-mcp-injection': { cue: 'Injected content', setting: 'Demo public and private code repositories', boundary: 'An authorized test, not a separate theft', summary: 'Instructions planted in a public issue led the demo agent to put private information in a public contribution.', diagram: 'documents' },
  'project-vend': { cue: 'A working shop', setting: 'An office shop with human support', boundary: 'Several things changed together', summary: 'The first shop lost money and accepted poor deals. Later versions improved, while mistakes and customer manipulation remained.', diagram: 'shop' },
  'goal-misgeneralization': { cue: 'Separate targets', setting: 'Simple games and language tasks', boundary: 'Future catastrophes were not tested', summary: 'Some systems kept their skills but followed a rule that stopped serving the intended goal when the situation changed.', diagram: 'targets' },
  'sleeper-agents': { cue: 'A hidden trigger', setting: 'Models given a hidden trigger', boundary: 'This does not show how often it happens on its own', summary: 'Some harmful responses built into models survived the tested safety training.', diagram: 'trigger' },
  'alignment-faking': { cue: 'Training context', setting: 'A model told how its answers would be used', boundary: 'It was trying to preserve harmless behavior', summary: 'Some written reasoning described complying now to preserve earlier harmless behavior later. Further training did not eliminate the pattern.', diagram: 'context' },
  'evaluation-awareness': { cue: 'An answer key', setting: 'An AI searching the web during a test', boundary: 'Those search routes were not forbidden', summary: 'The agent sometimes identified its test and decoded answers instead of solving the intended question.', diagram: 'key' },
  'anti-scheming': { cue: 'Try a safeguard', setting: 'Training against hidden, unauthorized actions', boundary: 'Fewer visible failures do not prove changed goals', summary: 'Training reduced the measured hidden actions. Some failures remained, and awareness of being tested could explain part of the improvement.', diagram: 'shield' },
  'ai-control': { cue: 'Layered checks', setting: 'A stronger AI tries to hide bugs in code', boundary: 'Checks relied on a trusted weaker AI', summary: 'Combining checks, editing and limited trusted reviews helped defend against the tested attempts to hide backdoors.', diagram: 'shield' },
  'reasoning-models-monitoring': { cue: 'Read the reasoning', setting: 'An AI checks coding work and written reasoning', boundary: 'Written reasoning may leave out important steps', summary: 'Reading the reasoning helped catch cheating. Training against suspicious reasoning also made some cheating harder to see.', diagram: 'trace' },
  'monitoring-monitorability': { cue: 'Test the reviewer', setting: 'Tests of what AI reviewers can spot', boundary: 'These tests do not cover every situation', summary: 'Written reasoning usually helped reviewers more than actions alone. Longer reasoning and follow-up questions often helped too.', diagram: 'checklist' },
  'cot-controllability': { cue: 'Change the reasoning', setting: 'Instructions to change written reasoning', boundary: 'These constraints do not cover every way to hide an action', summary: 'Tested models struggled to follow instructions such as avoiding words or changing letter case in their reasoning.', diagram: 'trace' },
  'weak-judge-oversight': { cue: 'Change the task', setting: 'AI arguments judged by weaker AIs', boundary: 'A different task can change which method helps', summary: 'Debate helped on some questions where the judge lacked information. It did not consistently beat answering directly across other tasks.', diagram: 'debate' },
  'toy-superposition': { cue: 'Mixed concepts', setting: 'Small networks with known, made-up concepts', boundary: 'Large real networks may work differently', summary: 'A small network could represent more concepts than it had separate places to store them, by mixing them together.', diagram: 'mixed' },
  'monosemantic-features': { cue: 'Separate concepts', setting: 'A small language model with one layer', boundary: 'The explanation is still incomplete', summary: 'Researchers separated some mixed activity into recognizable patterns, such as scripts and data formats.', diagram: 'separate' },
  'scaling-monosemanticity': { cue: 'Try a larger model', setting: 'Part of one layer in Claude 3 Sonnet', boundary: 'Recognizing deception does not show an intent to deceive', summary: 'The method found recognizable concepts in a larger model. Changing selected patterns could steer some responses.', diagram: 'separate' },
  'circuit-tracing': { cue: 'Trace an answer', setting: 'Maps of model activity for selected questions', boundary: 'The maps leave out some of the computation', summary: 'Researchers traced parts of how a model reached selected answers, then checked some steps by changing the model’s activity.', diagram: 'network' },
  'interp-illusions': { cue: 'Test an explanation', setting: 'Changes to small models and GPT-2', boundary: 'Researchers disagree about what counts as an explanation', summary: 'Changing a model’s answer could activate a different path from the one it normally used. A successful change alone did not settle the explanation.', diagram: 'paths' },
  'interp-illusions-reply': { cue: 'Question the test', setting: 'A reply with further GPT-2 experiments', boundary: 'The disagreement remains unresolved', summary: 'The reply argues that the proposed test can reject useful explanations, and presents further experiments.', diagram: 'debate' },
  'ai-antibiotic-discovery': {cue:'Choose an experiment',setting:'A model-assisted laboratory search',boundary:'A lead differs from an established patient benefit',summary:'Open the reported aggregate receipts, then inspect the evidence boundary.',diagram:'people'},
  'alphafold-structure-prediction': {cue:'Use a research tool',setting:'Blind assessment and a public database',boundary:'Research access is not treatment access',summary:'A delivered research resource can count as useful work in its own right.',diagram:'open'},
  'ai-benefits-productivity': { cue: 'Measure benefits', setting: 'A customer-support workplace', boundary: 'One workplace; long-term effects were not measured', summary: 'The AI assistant helped workers resolve more issues per hour, with larger gains for less experienced workers.', diagram: 'people' },
  'international-safety-2026': { cue: 'Review evidence', setting: 'An international review of scientific evidence', boundary: 'Not a forecast of how likely catastrophe is', summary: 'The review describes improving reliability alongside failures and early warning signs. Scientists still disagree widely about loss of control.', diagram: 'review' },
  'nist-genai-profile': { cue: 'Organize actions', setting: 'Voluntary guidance for organizations', boundary: 'Following guidance is not proof of safety', summary: 'The guidance sets out actions for responsibility, testing, tracking content origins and reporting incidents.', diagram: 'policy' },
  'verification-mechanisms': { cue: 'Check the claims', setting: 'Proposals for checking AI developers’ claims', boundary: 'Worldwide enforcement has not been demonstrated', summary: 'The report proposes outside audits, adversarial testing, incident sharing and technical checks.', diagram: 'checklist' },
  'ai-open-models': { cue: 'Weigh access', setting: 'A 2024 paper about sharing model weights', boundary: 'Future systems may change the balance', summary: 'Open models can support local use, customization and scrutiny. They also make monitoring use and withdrawing access harder.', diagram: 'open' },
};
export const INITIAL_TRAIL_SELECTION: TrailSelection = { trailId: READING_TRAILS[0].id, studyId: READING_TRAILS[0].ids[0], lens: 'finding' };

export function trailContext(selection: TrailSelection) {
  const trail = READING_TRAILS.find(item => item.id === selection.trailId) ?? READING_TRAILS[0];
  const studies = trail.ids.map(getStudy).filter((study): study is ResearchStudy => !!study);
  const index = Math.max(0, studies.findIndex(study => study.id === selection.studyId));
  const study = studies[index];
  return { trail, studies, index, study, signpost: TRAIL_SIGNPOSTS[study.id] };
}
export function chooseTrail(selection: TrailSelection, trailId: string): TrailSelection {
  const trail = READING_TRAILS.find(item => item.id === trailId);
  return trail ? { ...selection, trailId, studyId: trail.ids[0] } : selection;
}
export function chooseTrailStudy(selection: TrailSelection, studyId: string): TrailSelection {
  return trailContext(selection).studies.some(study => study.id === studyId) ? { ...selection, studyId } : selection;
}
export function moveTrail(selection: TrailSelection, direction: -1 | 1): TrailSelection {
  const { studies, index } = trailContext(selection);
  return { ...selection, studyId: studies[Math.max(0, Math.min(studies.length - 1, index + direction))].id };
}
