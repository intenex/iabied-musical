/** An authored world, not a map or a real AI planner. These are its only two proposals. */
export const DECIDE_PROPOSALS = [
  { id: 'near', label: 'Near the square', blocks: 3, steps: 2, keepsPark: false },
  { id: 'far', label: 'Beyond the bridge', blocks: 3, steps: 4, keepsPark: true },
] as const;
export const DECIDE_MAX_STEPS = 4;
export type DecideConditions = { keepPark: boolean; maxSteps: number };
export type DecideFailure = 'park' | 'journey';
export function inspectDecideRequest(conditions: DecideConditions) {
  const proposals = DECIDE_PROPOSALS.map(proposal => ({ ...proposal, failures: [
    ...(conditions.keepPark && !proposal.keepsPark ? ['park' as const] : []),
    ...(proposal.steps > conditions.maxSteps ? ['journey' as const] : []),
  ] as DecideFailure[] }));
  // The toy rule chooses the nearest proposal that satisfies every condition.
  const chosen = proposals.filter(proposal => proposal.failures.length === 0).sort((a,b) => a.steps-b.steps)[0]?.id ?? null;
  return { proposals, chosen };
}
