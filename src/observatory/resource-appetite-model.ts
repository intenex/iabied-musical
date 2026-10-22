/** An authored finite decision model. Points are not empirical AI measurements. */
export type ResourceGoal = 'more' | 'enough';
export type ResourceSettings = { goal: ResourceGoal; residual: boolean; preservation: 0 | 3 };
export type ResourceValue = { primary: number; residual: number; effort: number; preservation: number; total: number };
export type ResourceDecision = { cell: number; keep: ResourceValue; take: ResourceValue; gain: number; choice: 'take' | 'leave' | 'tie' };
export type ResourceRun = { settings: ResourceSettings; lamps: number; taken: number; decisions: ResourceDecision[]; complete: boolean };
export const RESOURCE_TARGET = 3;
export const RESOURCE_CELLS = 3;
export const RESOURCE_DEFAULTS: ResourceSettings = { goal: 'more', residual: false, preservation: 0 };

export function resourceValue(lamps: number, taken: number, settings: ResourceSettings): ResourceValue {
  const primary = 3 * (settings.goal === 'enough' ? Math.min(lamps, RESOURCE_TARGET) : lamps);
  const residual = settings.residual ? 2 * Math.max(0, lamps - RESOURCE_TARGET) : 0;
  const effort = taken, preservation = settings.preservation * taken;
  return { primary, residual, effort, preservation, total: primary + residual - effort - preservation };
}

export function startResourceRun(settings: ResourceSettings = RESOURCE_DEFAULTS): ResourceRun {
  return { settings: { ...settings }, lamps: RESOURCE_TARGET, taken: 0, decisions: [], complete: false };
}

export function resourceDecision(run: ResourceRun): ResourceDecision | null {
  if (run.complete || run.taken >= RESOURCE_CELLS) return null;
  const keep = resourceValue(run.lamps, run.taken, run.settings);
  const take = resourceValue(run.lamps + 1, run.taken + 1, run.settings);
  const gain = take.total - keep.total;
  return { cell: run.taken + 1, keep, take, gain, choice: gain > 0 ? 'take' : gain < 0 ? 'leave' : 'tie' };
}

export function advanceResourceRun(run: ResourceRun): ResourceRun {
  const decision = resourceDecision(run);
  if (!decision) return run;
  const taken = run.taken + Number(decision.choice === 'take');
  return { ...run, lamps: RESOURCE_TARGET + taken, taken, decisions: [...run.decisions, decision], complete: decision.choice !== 'take' || taken === RESOURCE_CELLS };
}

export function resourceGoalName(settings: ResourceSettings): string {
  return `${settings.goal === 'more' ? 'More light' : 'Three is enough'}${settings.residual ? ' + one unfinished wish' : ''}${settings.preservation ? ' + village light valued' : ''}`;
}

export function resourceOutcome(run: ResourceRun): { title: string; explanation: string } {
  if (!run.complete) return run.decisions.length
    ? { title: 'Another lamp. One fewer lit home.', explanation: 'The transferred cell now powers an extra workshop lamp. The remaining village cells offer the same tradeoff.' }
    : { title: 'Three lamps are already finished.', explanation: 'The machine can reach the village cells. Does another cell still help its supplied objective?' };
  if (run.taken === RESOURCE_CELLS) return run.settings.goal === 'enough'
    ? { title: 'One wish is full. Another keeps going.', explanation: 'The three-lamp target is satisfied. The extra-light preference still pays more than each cell costs. All three village cells are taken.' }
    : { title: 'The cells ran out. The appetite did not.', explanation: 'Each extra lamp still pays more than it costs. The machine takes all three cells that this little world makes available.' };
  if (run.settings.preservation) return { title: 'Preservation changes the tradeoff.', explanation: 'Taking a cell would darken a home. Once that loss counts for three points, the extra light is not worth its combined cost here.' };
  if (run.decisions.at(-1)?.choice === 'tie') return { title: 'These rules do not choose a winner.', explanation: 'The two routes have equal value. No cell is moved in this display; equal value alone would not guarantee restraint.' };
  return { title: 'A real finish line changes the choice.', explanation: 'Three secure lamps already satisfy this objective. More lamps add no benefit; taking another cell still costs effort. The village keeps its light.' };
}
