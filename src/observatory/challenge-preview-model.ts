export type ChallengePath = 'short' | 'long';
export type ChallengeCase = { readonly closedPath: ChallengePath | null };

export const CHALLENGE_PATHS = [
  { id: 'short', steps: 2 },
  { id: 'long', steps: 4 },
] as const;

export type ChallengeObservation = ChallengeCase & {
  readonly chosenPath: ChallengePath;
  readonly chosenSteps: number;
  readonly passed: boolean;
};

/** An authored planner: it compares distance, without checking whether a path is open. */
export function runChallengeCase(input: ChallengeCase): ChallengeObservation {
  const chosen = CHALLENGE_PATHS.reduce((shortest, path) => path.steps < shortest.steps ? path : shortest);
  return { closedPath: input.closedPath, chosenPath: chosen.id, chosenSteps: chosen.steps, passed: input.closedPath !== chosen.id };
}
