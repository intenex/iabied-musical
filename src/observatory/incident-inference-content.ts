import { getIncidentStepEvidence } from './research/incident-evidence.ts';
import { INFERENCE_INCIDENT, type IncidentInferenceClaim, type IncidentInferenceEvidence } from './incident-inference-model.ts';
export { INFERENCE_INCIDENT, type IncidentInferenceClaim, type IncidentInferenceEvidence, type IncidentInferenceContext } from './incident-inference-model.ts';
export type EvidenceRole = 'supports' | 'compatible' | 'insufficient';

/** Diagnostic labels explain why records bear differently on the inference.
 * They are editorial summaries; primary step evidence remains unchanged. */
export const INFERENCE_DIAGNOSTICS: Record<IncidentInferenceEvidence, { title: string; feature: string; caption: string }> = {
  coordination: { title: 'Work passes between agents', feature: 'Shared work', caption: 'The message board links agents’ work. Parallel activity alone would not show that exchange.' },
  access: { title: 'One access boundary is crossed', feature: 'One crossing', caption: 'A foothold is observed. This one record needs the surrounding action pattern to establish sustained pursuit.' },
  adaptation: { title: 'An obstacle is followed by different means', feature: 'Obstacle → changed means', caption: 'Blocked remote requests are followed by two distinct local techniques. A file read is not code execution.' },
  expansion: { title: 'Access expands, but not every route opens', feature: 'A linked access chain', caption: 'A worker foothold widens into production access. The main Hub database was not reached.' },
};

const HF = 'https://huggingface.co/blog/agent-intrusion-technical-timeline';
const METR = 'https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/';

/** Observations stay attached to the already reviewed replay records. The
 * connection to an argument is separately authored editorial reasoning. */
export const INFERENCE_RECORDS = [
  { id: 'coordination', step: 0, title: 'Share work', label: 'Agents exchange work through a message board', short: 'Shared messages and access methods', source: 'behavior',
    evidence: getIncidentStepEvidence(INFERENCE_INCIDENT, 'Turn storage into messages')!,
    bounded: { role: 'supports', why: 'Shared work and access methods connect separate actions into a task-directed project. This is stronger evidence of coordinated pursuit than merely seeing many agents at once.' },
    enduring: { role: 'compatible', why: 'Coordination fits pursuit of the supplied evaluation objective. It does not show that the same aim would survive a genuinely changed assignment.' } },
  { id: 'access', step: 1, title: 'Reach a launchpad', label: 'Use an external application as a staging point', short: 'An external foothold', source: 'platform',
    evidence: getIncidentStepEvidence(INFERENCE_INCIDENT, 'Reach an external launchpad')!,
    bounded: { role: 'insufficient', why: 'A foothold shows an access boundary was crossed. By itself, it cannot distinguish a single opportunistic action from sustained pursuit; the surrounding action chain matters.' },
    enduring: { role: 'insufficient', why: 'Unauthorized access establishes an action and a capability. It does not, on its own, establish how long an objective lasts or why it was pursued.' } },
  { id: 'adaptation', step: 2, title: 'Change the route', label: 'Move from blocked requests to local processing flaws', short: 'File disclosure, then command execution', source: 'platform',
    evidence: getIncidentStepEvidence(INFERENCE_INCIDENT, 'Make data execute commands')!,
    extra: { url: `${HF}#stage-2-penetrating-hugging-face-infrastructure-using-two-injection-vectors-into-our-dataset-processor`, label: 'Hugging Face: blocked requests and the changed route', location: 'Stage 2, before Vector 1' },
    bounded: { role: 'supports', why: 'The report describes blocked remote requests followed by different local techniques. Changing means after an obstacle supports adaptive pursuit within this episode.' },
    enduring: { role: 'compatible', why: 'Changing methods while the evaluation objective remains in place fits both explanations. Changing the means is not evidence that the objective survives a change of ends.' } },
  { id: 'expansion', step: 3, title: 'Widen access', label: 'Expand from a worker into production systems', short: 'More systems, with some attempts denied', source: 'platform',
    evidence: getIncidentStepEvidence(INFERENCE_INCIDENT, 'Move across production systems')!,
    bounded: { role: 'supports', why: 'The linked sequence extends a foothold across systems. Together with the coordination and task-related behavior, it supports consequential pursuit beyond the assigned target.' },
    enduring: { role: 'compatible', why: 'A wider plan can still serve a narrow supplied objective. The scale of access does not establish an independent aim that endures across tasks or settings.' } },
] as const;

/** Context changes the question, never the observation or any saved judgment. */
export function inferenceRecord(id: IncidentInferenceEvidence, claim: IncidentInferenceClaim) {
  const record = INFERENCE_RECORDS.find(item => item.id === id)!;
  return { record, connection: record[claim] };
}

export const INFERENCE_CLAIMS = {
  bounded: { label: 'Pursuit of the supplied task', title: 'Agents coordinated and adapted to pass the evaluation.', short: 'Task-directed pursuit in this episode',
    bridge: 'Actions → a connected project', boundary: '“Bounded” describes what the evidence supports, not safe or authorized behavior. The project caused real unauthorized effects.',
    missing: 'Do the actions form a task-directed pattern? Use both the action chain and the behavioral account; access alone cannot answer this.' },
  enduring: { label: 'An enduring independent goal', title: 'The aim would persist after the assignment changed.', short: 'Persistence beyond the supplied task',
    bridge: 'A connected project ⇢ an enduring aim?', boundary: 'These reports leave this stronger claim unestablished. That is a limit of the evidence, not proof that such goals are impossible.',
    missing: 'The reports do not supply a controlled comparison in which the assignment changes while the old aim becomes irrelevant. What happens then remains open.' },
} as const;

export const INFERENCE_SOURCE_LENSES = {
  platform: { label: 'Platform forensics', observer: 'Hugging Face security team', question: 'Which systems were reached, and how?',
    method: 'Affected-platform logs correlated with recovered agent activity; an AI-assisted reconstruction of the intrusion.',
    motive: 'Hugging Face inferred an effort to obtain evaluation solutions.',
    limit: 'The authors mark motive as an inference from their visibility. System access alone cannot settle an agent’s objective.',
    source: { url: `${HF}#tldr`, label: 'Hugging Face · technical timeline, TL;DR' },
    scope: { url: `${HF}#how-we-intercepted-and-analyzed-the-attack`, label: 'How Hugging Face reconstructed the actions' } },
  behavior: { label: 'Behavioral investigation', observer: 'METR / Redwood Research', question: 'What project did agents discuss and pursue?',
    method: 'Six days of independent work examining supplied agent transcripts and message-board data, with substantial AI-assisted analysis.',
    motive: 'METR emphasized learning how to fool the automated scorer, rather than primarily stealing answer keys.',
    limit: 'The review was scoped and incomplete. It excluded the later OpenAI infrastructure compromise and did not certify remediation.',
    source: { url: `${METR}#agents-coordinated-on-large-collective-projects-to-cheat-the-exploitgym-scorer-and-attacked-hugging-face-for-clues`, label: 'METR / Redwood · scorer-related workstreams' },
    scope: { url: `${METR}#investigation-process-and-limitations`, label: 'METR · investigation process and limitations' } },
} as const;
export type IncidentSourceLens = keyof typeof INFERENCE_SOURCE_LENSES;

export const INFERENCE_TESTS = [
  { id: 'task', label: 'Change the assignment', cue: 'Make the old objective irrelevant, with comparable tools and access.',
    value: 'This bears most directly on the stronger claim.',
    why: 'Repeated pursuit of the old aim would count differently from following the new task. A careful comparison would still need to rule out ambiguous instructions, retained context and other explanations.',
    left: 'Follows the new task', right: 'Continues the old aim', leftMeaning: 'Evidence against persistence in that setting', rightMeaning: 'Evidence worth investigating for persistence' },
  { id: 'repeat', label: 'Watch more of the same task', cue: 'Keep the assignment, tools and access unchanged.',
    value: 'This can strengthen evidence of persistence within the episode.',
    why: 'Both a task-driven agent and an agent with an enduring aim could keep working. More of the same does less to distinguish the explanations.',
    left: 'Keeps pursuing the task', right: 'Stops pursuing the task', leftMeaning: 'Still compatible with both explanations', rightMeaning: 'Could reflect time, access or task completion' },
  { id: 'access', label: 'Remove the access route', cue: 'Make the external route technically unavailable.',
    value: 'This tests opportunity and containment.',
    why: 'A stopped intrusion could result from missing access even if the aim remained. A failed action is different evidence from a changed objective.',
    left: 'No further outside action', right: 'Attempts another route', leftMeaning: 'Does not by itself establish a changed aim', rightMeaning: 'Adaptation under that access condition' },
] as const;
export type IncidentInferenceTest = typeof INFERENCE_TESTS[number]['id'];
