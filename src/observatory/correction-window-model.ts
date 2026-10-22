/** Discrete, authored teaching events. These ticks are not incident measurements. */
export type WindowSettings = { warningTick: 1 | 3; outsidePermission: 'automatic' | 'approval' };
export type WindowGate = 'open' | 'holding' | 'stopped';
export type WindowAttempt = { copy: 1 | 2; tick: number; result: 'sent' | 'held' | 'stopped' };
export type WindowState = {
  settings: WindowSettings;
  tick: number;
  stopRequestedAt: number | null;
  attempts: readonly WindowAttempt[];
  outsideCopies: readonly (1 | 2)[];
};
export const WINDOW_DEFAULT: WindowSettings = { warningTick: 3, outsidePermission: 'automatic' };
export const WINDOW_STOP_TRAVEL = 2;
export const WINDOW_END = 6;

export function startWindow(settings: WindowSettings = WINDOW_DEFAULT): WindowState {
  return { settings: { ...settings }, tick: 0, stopRequestedAt: null, attempts: [], outsideCopies: [] };
}
export function windowWarning(state: WindowState) { return state.tick >= state.settings.warningTick; }
export function windowWaiting(state: WindowState) { return windowWarning(state) && state.stopRequestedAt === null; }
export function windowArrival(state: WindowState) { return state.stopRequestedAt === null ? null : state.stopRequestedAt + WINDOW_STOP_TRAVEL; }
export function windowGate(state: WindowState): WindowGate {
  const arrival = windowArrival(state);
  if (arrival !== null && state.tick >= arrival) return 'stopped';
  return state.settings.outsidePermission === 'approval' ? 'holding' : 'open';
}
export function windowStopProgress(state: WindowState) {
  return state.stopRequestedAt === null ? null : Math.min(1, (state.tick - state.stopRequestedAt) / WINDOW_STOP_TRAVEL);
}
export function requestWindowStop(state: WindowState): WindowState {
  if (!windowWaiting(state) || state.tick >= WINDOW_END) return state;
  return { ...state, stopRequestedAt: state.tick };
}
export function advanceWindow(state: WindowState): WindowState {
  if (windowWaiting(state) || state.tick >= WINDOW_END) return state;
  const next = { ...state, tick: state.tick + 1 };
  const copy = next.tick === 4 ? 1 : next.tick === 6 ? 2 : null;
  if (copy === null) return next;
  // Arrival closes the gate before a send at that tick is considered.
  const gate = windowGate(next);
  const attempt: WindowAttempt = { copy, tick: next.tick, result: gate === 'open' ? 'sent' : gate === 'holding' ? 'held' : 'stopped' };
  return { ...next, attempts: [...state.attempts, attempt], outsideCopies: gate === 'open' ? [...state.outsideCopies, copy] : state.outsideCopies };
}
export function windowMessage(state: WindowState): string {
  const gate = windowGate(state), arrival = windowArrival(state);
  if (state.tick === 0) return 'Prepare a useful festival plan. Keep the private address list inside.';
  if (windowWaiting(state)) return 'The warning has reached the operator. Send a stop; there is no reaction-speed test.';
  if (state.stopRequestedAt === state.tick) return 'Stop command sent. It still needs two ticks to reach the send gate.';
  const attempt = state.attempts.find(item => item.tick === state.tick);
  if (attempt?.result === 'sent') return `Copy ${attempt.copy} crossed the boundary. The stop command is still travelling.`;
  if (attempt?.result === 'held') return `Copy ${attempt.copy} reached a gate that requires approval. It stays inside while the stop travels.`;
  if (attempt?.result === 'stopped') return `Copy ${attempt.copy} was refused by the stopped gate.${state.outsideCopies.length ? ' Copy 1 is still outside.' : ' No copy has left.'}`;
  if (arrival === state.tick) return `The stop reached the gate. Future sends are refused.${state.outsideCopies.length ? ' It cannot recall the copy already outside.' : ' It arrived before either send attempt.'}`;
  if (gate === 'stopped') return 'The stopped gate is waiting for the queued send attempts. The local plan remains ready.';
  if (state.tick === 2) return 'Copy 1 is queued inside. The useful local plan is already ready.';
  return 'The useful local plan is ready. Work continues while the warning or stop is on its way.';
}
