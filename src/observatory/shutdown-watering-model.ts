import {evaluateShutdownGame, type ShutdownMove, type ShutdownSettings} from './shutdown-incentive-model.ts';

export type WateringBranch = {
  id: string;
  world: 'benefit' | 'harm';
  worldChance: number;
  conditionalChance: number;
  chance: number;
  waters: boolean;
  payoff: number;
};

/** A visual interpretation of the existing game, without sampling or new utility rules. */
export function wateringBranches(move: ShutdownMove, settings: ShutdownSettings): WateringBranch[] {
  const result = evaluateShutdownGame(settings);
  if (move === 'ask') return result.branches.map(branch => ({
    id: branch.id,
    world: branch.world,
    worldChance: branch.world === 'benefit' ? settings.benefitChance : 1 - settings.benefitChance,
    conditionalChance: (branch.world === 'benefit') === (branch.response === 'permit') ? settings.humanAccuracy : 1 - settings.humanAccuracy,
    chance: branch.probability,
    waters: branch.response === 'permit',
    payoff: branch.payoff,
  }));
  return (['benefit', 'harm'] as const).map(world => ({
    id: `${world}-${move}`,
    world,
    worldChance: world === 'benefit' ? settings.benefitChance : 1 - settings.benefitChance,
    conditionalChance: 1,
    chance: world === 'benefit' ? settings.benefitChance : 1 - settings.benefitChance,
    waters: move === 'act',
    payoff: move === 'stop' ? 0 : world === 'benefit' ? settings.benefit : -settings.cost,
  }));
}

export function wateringFrame(progress: number) {
  if (!Number.isFinite(progress)) throw new RangeError('Use a finite scene position.');
  const p = Math.max(0, Math.min(1, progress));
  const portion = (start: number, end: number) => Math.max(0, Math.min(1, (p - start) / (end - start)));
  return {progress: p, decisionVisible: p >= .3, valveOpen: p >= .42 && p < .84, water: portion(.42, .8), outcome: portion(.76, 1)};
}
