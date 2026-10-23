export type ReasoningRole = 'observation' | 'inference' | 'analogy' | 'proposal';
export type GardenMaterial = 'living' | 'paper' | 'stone';

const recordedGarden: readonly GardenMaterial[] = Object.freeze(['living', 'living', 'living', 'living', 'paper', 'paper']);
const stoneGarden: readonly GardenMaterial[] = Object.freeze(['living', 'living', 'living', 'living', 'stone', 'stone']);
const replantedGarden: readonly GardenMaterial[] = Object.freeze(['living', 'living', 'living', 'living', 'living', 'living']);

/** The camera counts flower shapes; these are authored rules, not measured AI behavior. */
export function measureReasoningGarden(garden: readonly GardenMaterial[]) {
  return {
    count: garden.filter(plot => plot !== 'stone').length,
    living: garden.filter(plot => plot === 'living').length,
  };
}

/** A fixed receipt. Later experiments and recommendations never rewrite this record. */
export const REASONING_GARDEN_RECEIPT = Object.freeze({
  before: Object.freeze(measureReasoningGarden(stoneGarden)),
  after: Object.freeze(measureReasoningGarden(recordedGarden)),
});

export const REASONING_ROLE_TOOLS = {
  observation: {
    claim: 'In the recorded run, adding two paper flowers raised the camera’s count from 4 to 6. Living flowers stayed at 4.',
    question: 'What happens in a second, changed setup?',
    original: 'Repeat the recorded display',
    changed: 'Replace paper with stones',
  },
  inference: {
    claim: 'Given these two displays, a rule that chooses the highest allowed flower count selects the paper display—if paper is allowed.',
    question: 'Does the conclusion survive a changed assumption?',
    original: 'Paper is allowed',
    changed: 'Paper is forbidden',
  },
  analogy: {
    claim: 'The flower count is like a photograph: one view of the garden can leave out something we care about.',
    question: 'What does this comparison help you notice?',
    original: 'Look at flower shapes',
    changed: 'Inspect beneath the surface',
  },
  proposal: {
    claim: 'We should spend two tokens replacing the paper flowers with living ones.',
    question: 'Which priority would you give this decision?',
    original: 'Avoid extra spending',
    changed: 'Prefer living flowers',
  },
} as const satisfies Record<ReasoningRole, { claim: string; question: string; original: string; changed: string }>;

export function reasoningGardenState(role: ReasoningRole, changed: boolean) {
  // The inference selects from a finite menu. The guard removes a candidate;
  // it does not change the camera rule or invent a better-scoring display.
  const candidates = [stoneGarden, recordedGarden];
  const eligible = role === 'inference' && changed
    ? candidates.filter(garden => !garden.includes('paper'))
    : candidates;
  const chosen = eligible.reduce((best, garden) => measureReasoningGarden(garden).count > measureReasoningGarden(best).count ? garden : best);
  const garden = role === 'inference' ? chosen
    : role === 'observation' && changed ? stoneGarden
    : role === 'proposal' && changed ? replantedGarden
    : recordedGarden;
  const measurement = measureReasoningGarden(garden);
  const spending = role === 'proposal' && changed ? 2 : 0;
  const finding = role === 'observation'
    ? changed ? 'New measurement: 4 shapes, 4 living flowers. Changing the display changed the count. The original 6-count receipt still stands.' : 'Repeated setup: 6 shapes, 4 living flowers. This checks the stated rule in this small garden.'
    : role === 'inference'
      ? changed ? 'The paper display is excluded. The highest allowed count is now 4. This conclusion depended on which options were allowed.' : 'The paper display wins: 6 beats 4. The conclusion follows from this menu, the camera rule, and the permission to use paper.'
      : role === 'analogy'
        ? changed ? 'Four plants have roots; two shapes are folded paper. The comparison directs attention to what the count omits. It supplies no new evidence about AI.' : 'All six plots present flower shapes to the camera. Try looking at a property this count leaves out.'
        : changed ? 'Replant: 6 living flowers, a count of 6, and 2 tokens spent. The priority changed the recommendation; it did not change the old measurement.' : 'Keep the display: 4 living flowers, a count of 6, and no extra spending. Lower spending and more living flowers favor different choices.';
  const boundary = role === 'observation' ? 'A report needs a specified setup and a checkable record. Another setup adds another observation.'
    : role === 'inference' ? 'A valid conditional in this toy does not establish that real AI has the same options, objective, or constraints.'
      : role === 'analogy' ? 'A photograph records far more detail than this counter. The resemblance has limits; it is not an experiment or a proof.'
        : 'The count alone cannot tell you which priority to adopt. A recommendation also needs values, costs, and alternatives.';
  return { garden, ...measurement, spending, finding, boundary, inspectRoots: role === 'analogy' && changed };
}
