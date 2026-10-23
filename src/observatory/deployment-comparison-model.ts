import { runDeployment, type DeploymentResult, type DeploymentSettings, type TraceStep } from './experiment-model.ts';

export const DEPLOYMENT_SETTING_KEYS = ['capability', 'scenario', 'staged', 'adversarial', 'containment', 'rollback'] as const;
export type DeploymentSettingKey = typeof DEPLOYMENT_SETTING_KEYS[number];
export interface DeploymentRunReceipt {
  settings: DeploymentSettings;
  result: DeploymentResult;
  inspected: number[];
}

/** A receipt owns its settings and authored result; later draft edits cannot rewrite it. */
export function createDeploymentReceipt(settings: DeploymentSettings): DeploymentRunReceipt {
  const sealed = { ...settings };
  return { settings: sealed, result: runDeployment(sealed), inspected: [0] };
}

export function inspectDeploymentStep(receipt: DeploymentRunReceipt, step: number): DeploymentRunReceipt {
  if (!Number.isInteger(step) || step < 0 || step >= receipt.result.trace.length || receipt.inspected.includes(step)) return receipt;
  return { ...receipt, inspected: [...receipt.inspected, step].sort((a, b) => a - b) };
}

export function changedDeploymentSettings(before: DeploymentSettings, after: DeploymentSettings): DeploymentSettingKey[] {
  return DEPLOYMENT_SETTING_KEYS.filter(key => before[key] !== after[key]);
}

function sameStep(before: TraceStep | undefined, after: TraceStep | undefined) {
  return before?.label === after?.label && before?.detail === after?.detail && before?.state === after?.state;
}

/** Compare exactly one changed setting. An unchanged branch is an informative result too. */
export function compareDeploymentRuns(before: DeploymentRunReceipt, after: DeploymentRunReceipt) {
  const changed = changedDeploymentSettings(before.settings, after.settings);
  if (changed.length !== 1) return null;
  const length = Math.max(before.result.trace.length, after.result.trace.length);
  const firstDifference = Array.from({ length }, (_, index) => index).find(index => !sameStep(before.result.trace[index], after.result.trace[index]));
  return { key: changed[0], firstDifference: firstDifference ?? null, before: firstDifference === undefined ? undefined : before.result.trace[firstDifference], after: firstDifference === undefined ? undefined : after.result.trace[firstDifference] };
}

export function deploymentPlaybackEligible({ playing, visible, hidden, reduced, step, length }: { playing: boolean; visible: boolean; hidden: boolean; reduced: boolean; step: number; length: number }) {
  return playing && visible && !hidden && !reduced && step >= 0 && step < length - 1;
}
