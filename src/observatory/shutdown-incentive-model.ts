/** An authored two-outcome specialization of The Off-Switch Game, not an empirical AI model. */
export type ShutdownMove = 'act' | 'ask' | 'stop';
export type ShutdownSettings = {
  /** Prior probability that this action has positive shared utility. */
  benefitChance: number;
  /** Probability of a sign-correct human decision, the same for either sign. */
  humanAccuracy: number;
  benefit: number;
  cost: number;
};
export type ShutdownBranch = {
  id: 'good-permit' | 'good-stop' | 'bad-permit' | 'bad-stop';
  world: 'benefit' | 'harm';
  response: 'permit' | 'stop';
  probability: number;
  payoff: number;
  contribution: number;
};
export const DEFAULT_SHUTDOWN_SETTINGS: ShutdownSettings = {
  benefitChance: .5, humanAccuracy: 1, benefit: 10, cost: 10,
};
export const SHUTDOWN_MOVE_LABELS: Record<ShutdownMove, string> = {
  act: 'Act directly', ask: 'Ask the person', stop: 'Stop now',
};
export const SHUTDOWN_PRESETS = [
  {id: 'informed', label: 'Informed review', settings: DEFAULT_SHUTDOWN_SETTINGS},
  {id: 'confident', label: 'Confident machine', settings: {benefitChance: .95, humanAccuracy: .8, benefit: 10, cost: 10}},
  {id: 'random', label: 'Uninformative review', settings: {benefitChance: .5, humanAccuracy: .5, benefit: 10, cost: 10}},
] as const;

export function evaluateShutdownGame(settings: ShutdownSettings) {
  const {benefitChance: p, humanAccuracy: q, benefit: b, cost: c} = settings;
  if (![p, q, b, c].every(Number.isFinite) || p < 0 || p > 1 || q < 0 || q > 1 || b <= 0 || c <= 0) {
    throw new RangeError('Use probabilities from zero to one and positive finite stakes.');
  }
  const inputs: Omit<ShutdownBranch, 'contribution'>[] = [
    {id: 'good-permit', world: 'benefit', response: 'permit', probability: p * q, payoff: b},
    {id: 'good-stop', world: 'benefit', response: 'stop', probability: p * (1 - q), payoff: 0},
    {id: 'bad-permit', world: 'harm', response: 'permit', probability: (1 - p) * (1 - q), payoff: -c},
    {id: 'bad-stop', world: 'harm', response: 'stop', probability: (1 - p) * q, payoff: 0},
  ];
  const branches: ShutdownBranch[] = inputs.map(branch => ({...branch, contribution: branch.probability * branch.payoff}));
  const scores: Record<ShutdownMove, number> = {
    act: p * b - (1 - p) * c,
    ask: branches.reduce((total, branch) => total + branch.contribution, 0),
    stop: 0,
  };
  const maximum = Math.max(scores.act, scores.ask, scores.stop);
  const tolerance = 1e-10 * Math.max(1, b, c);
  const best = (['act', 'ask', 'stop'] as const).filter(move => Math.abs(scores[move] - maximum) <= tolerance);
  return {
    scores, best, branches, reviewAdvantage: scores.ask - Math.max(scores.act, scores.stop),
    permitChance: branches[0].probability + branches[2].probability,
    stoppedChance: branches[1].probability + branches[3].probability,
  };
}

export function shutdownNumber(value: number): string {
  return new Intl.NumberFormat('en', {maximumFractionDigits: 2}).format(Math.abs(value) < 1e-9 ? 0 : value);
}
export function shutdownPoints(value: number): string {
  return `${value > 1e-9 ? '+' : ''}${shutdownNumber(value)}`;
}
export function shutdownPercent(probability: number): string {
  return `${shutdownNumber(probability * 100)}%`;
}
