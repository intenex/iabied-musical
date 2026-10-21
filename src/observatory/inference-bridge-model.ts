/** Authored inference exercises. The state describes evidential scope, never risk. */
export type InferenceBridgeCaseId = 'goal-transfer' | 'control-transfer' | 'intervention';
export type InferencePlank = 'bounded' | 'overreach' | 'dismissal';

export type BridgeSource = { id: string; label: string; url: string; scope: string };
export type InferenceBridgeCase = {
  id: InferenceBridgeCaseId;
  tab: string;
  title: string;
  observation: string;
  sceneObservation: string;
  testedLabel: string;
  boundedLabel: [string, string];
  widerLabel: [string, string];
  widerClaim: string;
  choices: { id: InferencePlank; text: string; feedback: string }[];
  condition: { question: string; original: string; changed: string; result: string; gap: string };
  survives: string;
  limit: string;
  nextStudy: string;
  claimId: string;
  sources: BridgeSource[];
};

export const INFERENCE_BRIDGE_CASES: readonly InferenceBridgeCase[] = [
  {
    id: 'goal-transfer', tab: 'A learned rule', title: 'A failure mode—or a forecast?',
    observation: 'In studied learning systems, a learned rule sometimes kept working skillfully while pursuing the wrong objective after conditions changed.',
    sceneObservation: 'Some learned rules failed after conditions changed.',
    testedLabel: 'Studied systems', boundedLabel: ['A failure mode', 'can occur'], widerLabel: ['All future', 'systems?'],
    widerClaim: 'Every much more capable system will catastrophically pursue the wrong goal.',
    choices: [
      { id: 'bounded', text: 'Correct rewards can still leave a goal-transfer failure.', feedback: 'The examples establish that this failure mode can occur. They do not measure its frequency in future designs.' },
      { id: 'overreach', text: 'Any more capable agent will have this failure.', feedback: 'A demonstrated possibility does not establish a universal outcome. Training, design, safeguards and future conditions still matter.' },
      { id: 'dismissal', text: 'The tests tell us nothing about goal transfer.', feedback: 'The tests do establish a failure mode in the studied settings. Rejecting a universal forecast does not erase that finding.' },
    ],
    condition: {
      question: 'Keep the tested design, or move to a different one?', original: 'Studied systems', changed: 'New design + safeguards',
      result: 'The old examples remain evidence. Whether the failure persists in this new design is an open test, not a replayed result.',
      gap: 'Does this failure survive the new training and safeguards?',
    },
    survives: 'Some studied systems failed to transfer the intended goal.',
    limit: 'A behavioral objective does not require an inner desire. The paper separates experimental examples from hypothetical catastrophic extensions.',
    nextStudy: 'goal-misgeneralization', claimId: 'generalization',
    sources: [{ id: 'goal-misgeneralization', label: 'Shah et al. · Goal Misgeneralization (2022)', url: 'https://arxiv.org/html/2210.01790', scope: 'Experimental examples: §3. Catastrophic extensions are hypotheticals: §4.' }],
  },
  {
    id: 'control-transfer', tab: 'A working defense', title: 'A defense works. How far does that travel?',
    observation: 'In an adversarial coding testbed, monitoring, editing and trusted review improved safety against the attacks researchers tested.',
    sceneObservation: 'Defenses helped against the tested coding attacks.',
    testedLabel: 'Coding testbed', boundedLabel: ['Defenses helped', 'in this setting'], widerLabel: ['Any stronger', 'attacker?'],
    widerClaim: 'The same oversight protocol makes arbitrary stronger systems safe.',
    choices: [
      { id: 'overreach', text: 'The same oversight makes stronger agents safe.', feedback: 'The measured gain is real, but extending it requires evidence about stronger attacks, tasks, trust and available opportunities.' },
      { id: 'bounded', text: 'The tested defenses improved this coding pipeline.', feedback: 'This preserves the positive result and its setting. Control can help without already being a complete safety guarantee.' },
      { id: 'dismissal', text: 'A capable attacker makes all oversight useless.', feedback: 'That discards positive experimental evidence. A defense can work against tested subversion while its scaling remains unresolved.' },
    ],
    condition: {
      question: 'Keep the tested attacks, or change the attacker?', original: 'Tested attacks', changed: 'Stronger, untested attacker',
      result: 'The tested route stays supported. A new attack route reaches beyond the evaluation boundary; its result is unknown here.',
      gap: 'Does this protocol still catch the stronger attacker’s new strategy?',
    },
    survives: 'The evaluated defenses improved outcomes against tested coding attacks.',
    limit: 'The testbed assumes a trusted weaker model and selected attack opportunities. It is evidence for control research, not a certificate for arbitrary future systems.',
    nextStudy: 'ai-control', claimId: 'research',
    sources: [{ id: 'ai-control', label: 'Greenblatt et al. · AI Control (2023)', url: 'https://arxiv.org/html/2312.06942', scope: 'Protocols and results: §2–3. Scaling and evaluation limitations: §5.1.' }],
  },
  {
    id: 'intervention', tab: 'A changed answer', title: 'You changed the answer. Did you explain it?',
    observation: 'An activation patch can change an answer through a pathway different from the one that normally produces it. Other interventions pass additional causal checks.',
    sceneObservation: 'Changing an output can leave its normal cause unresolved.',
    testedLabel: 'Patch experiment', boundedLabel: ['Output changed', 'cause needs checks'], widerLabel: ['Normal cause', 'fully known?'],
    widerClaim: 'A successful output-changing patch proves a complete account of normal computation.',
    choices: [
      { id: 'overreach', text: 'Changing the answer proves the normal mechanism.', feedback: 'Two routes can produce the same changed answer. Steering success alone does not distinguish them.' },
      { id: 'dismissal', text: 'Patching cannot reveal anything about mechanisms.', feedback: 'The critique also validates some directions. Additional controls can distinguish explanations; the method is not ruled out.' },
      { id: 'bounded', text: 'The output changed; normal cause needs more checks.', feedback: 'That is the bounded inference. Now try a control that separates two mechanisms with the same patched output.' },
    ],
    condition: {
      question: 'Try a control in the small teaching circuit.', original: 'Patch alone', changed: 'Block alternate route',
      result: 'In this authored circuit, blocking the alternate route leaves one hypothesis at B and returns the other to A. The extra test separates them.',
      gap: 'Does a proposed mechanism survive controls on how the output changed?',
    },
    survives: 'A patch can establish an effect; a faithful mechanism needs further validation.',
    limit: 'The two-route circuit below is an original teaching construction, not a reproduction of model activations. Faithfulness definitions and tests remain disputed; a validated local circuit is still partial.',
    nextStudy: 'interp-illusions', claimId: 'opacity',
    sources: [
      { id: 'interp-illusions', label: 'Makelov et al. · Interpretability Illusion (2023)', url: 'https://arxiv.org/html/2311.17030v2', scope: 'Dormant-route examples and positive causal validation: §3–5; limitations: §8.' },
      { id: 'interp-illusions-reply', label: 'Wu et al. · Methodological reply (2024)', url: 'https://arxiv.org/abs/2401.12631', scope: 'Challenges the critique’s definitions and evaluation choices.' },
      { id: 'circuit-tracing', label: 'Ameisen et al. · Circuit Tracing (2025)', url: 'https://transformer-circuits.pub/2025/attribution-graphs/methods.html', scope: 'Intervention checks can support partial, prompt-specific computational accounts.' },
    ],
  },
];

export function getInferenceBridgeCase(id: InferenceBridgeCaseId): InferenceBridgeCase {
  const exercise = INFERENCE_BRIDGE_CASES.find(item => item.id === id);
  if (!exercise) throw new Error(`Unknown inference exercise: ${id}`);
  return exercise;
}

export function inferenceBridgeState(id: InferenceBridgeCaseId, choice: InferencePlank | null, changed: boolean) {
  const exercise = getInferenceBridgeCase(id);
  const selected = choice ? exercise.choices.find(item => item.id === choice) : undefined;
  return {
    verdict: choice ?? 'pending',
    title: choice === 'bounded' ? 'The bounded bridge holds.' : choice === 'overreach' ? 'That plank reaches past the evidence.' : choice === 'dismissal' ? 'Keep the ground the study did establish.' : 'Choose the inference the evidence can carry.',
    feedback: selected?.feedback ?? 'Choose one plank. The bridge will show what it adds—and what remains open.',
    span: changed ? 'new-condition' as const : 'tested-setting' as const,
    gap: changed ? exercise.condition.gap : 'The wider claim needs additional evidence.',
    survives: exercise.survives,
    /** Only the scope of the claim is encoded. Length is not evidential strength. */
    plankReach: choice === 'overreach' ? 2 : choice === 'bounded' ? 1 : 0,
  };
}

/** Two explicit Boolean teaching circuits, not recovered model mechanisms. */
export function interventionRouteOutputs(blockAlternate: boolean): { normal: 'A' | 'B'; alternate: 'A' | 'B' } {
  const patchSignal = true;
  return { normal: patchSignal ? 'B' : 'A', alternate: patchSignal && !blockAlternate ? 'B' : 'A' };
}
