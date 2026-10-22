/** Tiny routing allowlist. Keep question text, answers and room implementations lazy. */
const chapters = ['neuron', 'network', 'training', 'generalization', 'text-loop', 'attention', 'transformer', 'superposition', 'dictionary', 'interventions'];
export const RECEIPT_QUESTION_IDS: readonly string[] = [
  'drill-signal', 'drill-gradient', 'drill-data', 'drill-shift', 'drill-goal', 'drill-vector',
  'drill-superposition', 'drill-attention', 'drill-attention-cause', 'drill-causal', 'drill-denominator',
  'drill-patching', 'drill-monitor', 'drill-permission', 'drill-proxy', 'drill-preferences', 'drill-premise', 'drill-counterexample',
  'research-permission-refund', 'research-permission-public-patch', 'research-permission-scope',
  'research-alignment-faking', 'research-sleeper-agents', 'research-agentic-misalignment', 'research-agentic-misalignment-2026',
  'research-goal-misgeneralization', 'research-weak-to-strong', 'research-rlhf-preferences', 'research-constitutional-ai',
  'research-ai-debate', 'research-debate-stronger', 'research-weak-judge-oversight', 'research-toy-superposition',
  'research-interp-illusions', 'research-learned-optimization',
  ...chapters.map(chapter => `neural-concept-${chapter}`), ...chapters.map(chapter => `neural-${chapter}`),
  'experiment-wish-proxy', 'experiment-deployment-controls', 'room-mirror-transfer', 'room-treaty-incentives',
  'room-court-evidence', 'room-future-conditions',
  'reasoning-camera', 'reasoning-resources', 'reasoning-plant', 'reasoning-gateway', 'reasoning-certainty', 'reasoning-test',
];
const ids = new Set(RECEIPT_QUESTION_IDS);
/** This selects an authored question; it never registers a question or supplies a URL. */
export const isReceiptQuestionId = (id: string | undefined): id is string => id !== undefined && ids.has(id);
