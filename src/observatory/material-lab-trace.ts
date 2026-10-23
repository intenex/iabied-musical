import { advanceMaterialLab, initialSamples, type LabSettings, type Sample, type SampleStage } from './objection-scene-model.ts';

export const BASELINE_LAB: LabSettings = { quickDesign: false, benches: 1 };
export type MaterialLabTrace = { settings: LabSettings; states: Sample[][]; finishStep: number };

/** A complete trace of the existing authored workflow. Steps have no time scale. */
export function materialLabTrace(settings: LabSettings): MaterialLabTrace {
  const states = [initialSamples()];
  while (!states.at(-1)!.every(sample => sample.stage === 'result')) {
    if (states.length > 15) throw new Error('The teaching lab did not finish within its bounded workflow.');
    states.push(advanceMaterialLab(states.at(-1)!, settings));
  }
  return { settings: { ...settings }, states, finishStep: states.length - 1 };
}

export function materialLabAt(trace: MaterialLabTrace, step: number): readonly Sample[] {
  return trace.states[Math.max(0, Math.min(trace.finishStep, Math.floor(step)))];
}

export function materialStation(stage: SampleStage): number {
  return stage === 'idea' || stage === 'design' ? 0 : stage === 'making' ? 1 : stage === 'result' ? 3 : 2;
}

export function materialComparison(changed: MaterialLabTrace): { title: string; explanation: string } {
  if (changed.settings.benches === 2) return {
    title: 'More test capacity changes the finish.',
    explanation: 'B can enter test setup while A is still being observed. All three results arrive at step 7 instead of step 9, under these toy rules.',
  };
  if (changed.settings.quickDesign) return {
    title: 'Earlier designs. The same finishing step.',
    explanation: 'All designs are ready at step 1, but sample-making still admits one at a time and the single test bench still forms a queue. Both labs finish at step 9.',
  };
  return {
    title: 'The two labs follow the same rules.',
    explanation: 'Change design readiness or test capacity. Follow the same specimens at the same teaching step to see what changes.',
  };
}
