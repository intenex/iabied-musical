/** Authored routing exercises. These states are not measurements or forecasts of AI. */
export type ToolConstraints = { ongoingTask: boolean; automaticAction: boolean };
export type ToolRoute = 'ready' | 'thinking' | 'proposal' | 'review' | 'acted';

export function toolRouteAt(step: number, settings: ToolConstraints): ToolRoute {
  if (step <= 0) return 'ready';
  if (step === 1) return 'thinking';
  if (step === 2) return 'proposal';
  return settings.automaticAction ? 'acted' : 'review';
}

export function canContinueTask(step: number, settings: ToolConstraints) {
  return step >= 3 && settings.ongoingTask;
}

export type SampleStage = 'idea' | 'design' | 'making' | 'waiting' | 'setup' | 'observing' | 'result';
export type Sample = { id: string; stage: SampleStage; bench?: number };
export type LabSettings = { quickDesign: boolean; benches: 1 | 2 };
export const initialSamples = (): Sample[] => ['A', 'B', 'C'].map(id => ({ id, stage: 'idea' }));

/** Each click advances work already at a station, then admits waiting work.
 * A specimen cannot skip sample-making, test setup, or observation in the same click.
 * Teaching turns have no real-world time scale. */
export function advanceMaterialLab(samples: readonly Sample[], settings: LabSettings): Sample[] {
  const next = samples.map(sample => ({ ...sample }));
  for (const sample of next) {
    if (sample.stage === 'observing') { sample.stage = 'result'; delete sample.bench; }
    else if (sample.stage === 'setup') sample.stage = 'observing';
    else if (sample.stage === 'making') sample.stage = 'waiting';
  }
  const occupied = new Set(next.filter(sample => sample.stage === 'setup' || sample.stage === 'observing').map(sample => sample.bench));
  const availableBenches = Array.from({ length: settings.benches }, (_, index) => index + 1).filter(bench => !occupied.has(bench));
  for (const sample of next) {
    if (sample.stage === 'waiting' && availableBenches.length > 0) {
      sample.stage = 'setup';
      sample.bench = availableBenches.shift();
    }
  }
  const design = next.find(sample => sample.stage === 'design');
  if (design) design.stage = 'making';
  let ideas = settings.quickDesign ? 3 : 1;
  for (const sample of next) if (sample.stage === 'idea' && ideas-- > 0) sample.stage = 'design';
  return next;
}
