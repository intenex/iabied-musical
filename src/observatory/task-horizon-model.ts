import { HORIZON_AGENTS, type HorizonAgentId, type HorizonRequirement, type HorizonTask } from './task-horizon-data.ts';
export const HORIZON_AXIS = { min: .25, max: 4096 } as const;
export const HORIZON_TICKS = [1, 15, 60, 240, 960, 3840] as const;
export function horizonPosition(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes <= 0) throw new RangeError('Human time must be positive and finite.');
  return Math.max(0, Math.min(100, Math.log(minutes / HORIZON_AXIS.min) / Math.log(HORIZON_AXIS.max / HORIZON_AXIS.min) * 100));
}
export function horizonEstimate(agent: HorizonAgentId, requirement: HorizonRequirement) { return HORIZON_AGENTS[agent].horizons[requirement]; }
/** Display interpolation of the published P50 and P80 quantiles, with the same
 * logistic-in-log-time shape. No fitting to our six selected task examples. */
export function horizonCurve(agent: HorizonAgentId, minutes: number): number {
  if (!Number.isFinite(minutes) || minutes <= 0) throw new RangeError('Human time must be positive and finite.');
  const q = HORIZON_AGENTS[agent].horizons;
  const slope = Math.log(4) / Math.log(q[50].estimate / q[80].estimate);
  return 1 / (1 + Math.exp(slope * Math.log(minutes / q[50].estimate)));
}
export function reportedTaskRate(task: HorizonTask, agent: HorizonAgentId): number { const a = task.attempts[agent]; return a.successes / a.runs; }
export function humanTime(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) throw new RangeError('Invalid duration.');
  if (minutes < 1) return `${Math.round(minutes * 60)} sec`;
  if (minutes >= 120) return `${Number((minutes / 60).toFixed(1))} hr`;
  return `${Number(minutes.toFixed(1))} min`;
}
export function humanInterval(low: number, high: number): string {
  return high >= 120 ? `${Number((low / 60).toFixed(1))}–${Number((high / 60).toFixed(1))} hr` : `${humanTime(low)}–${humanTime(high)}`;
}
export function attemptReading(task: HorizonTask, agent: HorizonAgentId): string {
  const { successes, runs } = task.attempts[agent];
  return `${successes} of ${runs} attempts passed. ${successes === runs ? 'Every recorded attempt passed; a small sample is not a guarantee.' : successes === 0 ? 'None of these recorded attempts passed; that does not establish impossibility.' : 'This task sometimes succeeded and sometimes failed.'}`;
}
