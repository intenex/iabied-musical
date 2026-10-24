/** An authored world, not a map or a real AI planner. These are its only two proposals. */
export const DECIDE_PROPOSALS = [
  { id: 'near', label: 'Near the square', blocks: 3, steps: 2, keepsPark: false },
  { id: 'far', label: 'Beyond the bridge', blocks: 3, steps: 4, keepsPark: true },
] as const;
export const DECIDE_MAX_STEPS = 4;
export type DecideConditions = { keepPark: boolean; maxSteps: number };
export type DecideFailure = 'park' | 'journey';
export const DECIDE_TRACE_STAGES = [
  { id: 'start', label: 'Both sites' },
  { id: 'park', label: 'Park' },
  { id: 'journey', label: 'Journey' },
  { id: 'nearest', label: 'Nearest' },
] as const;
export function inspectDecideRequest(conditions: DecideConditions) {
  const proposals = DECIDE_PROPOSALS.map(proposal => ({ ...proposal, failures: [
    ...(conditions.keepPark && !proposal.keepsPark ? ['park' as const] : []),
    ...(proposal.steps > conditions.maxSteps ? ['journey' as const] : []),
  ] as DecideFailure[] }));
  // The toy rule chooses the nearest proposal that satisfies every condition.
  const chosen = proposals.filter(proposal => proposal.failures.length === 0).sort((a,b) => a.steps-b.steps)[0]?.id ?? null;
  // An inspectable order for the same checks. An excluded site never returns;
  // distance ranks only the survivors after both conditions have been checked.
  const stages = DECIDE_TRACE_STAGES.map((stage, index) => ({
    ...stage,
    sites: proposals.map(proposal => ({
      id: proposal.id,
      removedBy: index >= 1 && proposal.failures.includes('park') ? 'park' as const
        : index >= 2 && proposal.failures.includes('journey') ? 'journey' as const : null,
      chosen: stage.id === 'nearest' && chosen === proposal.id,
    })),
  }));
  return { proposals, chosen, stages };
}
