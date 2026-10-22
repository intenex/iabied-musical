/** Authored teaching rules, not an attack simulator or an empirical success model. */
export type DefenseService = 'inbox' | 'records' | 'dispatch';
export type DefenseKey = 'sync' | 'relay' | 'contractor';
export type DefenseAction = 'record' | 'revoke' | 'isolate' | 'coordinate';
export type DefenseSettings = { separateKey: boolean };
export type DefenseAttempt = { key: DefenseKey; allowed: boolean; reason: string };
export type DefenseState = {
  settings: DefenseSettings;
  affected: DefenseService[];
  revoked: DefenseKey[];
  isolated: DefenseService[];
  informed: DefenseService[];
  attempts: DefenseAttempt[];
  actions: string[];
  revision: number;
  message: string;
};
export const DEFENSE_SERVICES = [
  { id: 'inbox', name: 'Inbox', operator: 'Operator A', data: 'Contacts' },
  { id: 'records', name: 'Records', operator: 'Operator B', data: 'Files' },
  { id: 'dispatch', name: 'Dispatch', operator: 'Operator C', data: 'Jobs' },
] as const;
export const DEFENSE_KEYS = {
  sync: { name: 'Sync key', source: 'inbox', target: 'records', owner: 'records' },
  relay: { name: 'Relay key', source: 'records', target: 'dispatch', owner: 'dispatch' },
  contractor: { name: 'Separate key', source: 'outside', target: 'dispatch', owner: 'dispatch' },
} as const;
export function startDefense(settings: DefenseSettings = { separateKey: false }): DefenseState {
  return { settings, affected: ['inbox'], revoked: [], isolated: [], informed: [], attempts: [], actions: [], revision: 0,
    message: 'Choose a response, then try the next request. It needs the Sync key to enter Records.' };
}
export function defenseKeys(state: DefenseState): DefenseKey[] {
  return state.settings.separateKey ? ['sync', 'relay', 'contractor'] : ['sync', 'relay'];
}
/** Try a displayed path once, including a closed gate, so the refusal is observable. */
export function nextDefenseRoute(state: DefenseState): DefenseKey | undefined {
  return defenseKeys(state).find(key => {
    const route = DEFENSE_KEYS[key];
    return !state.affected.includes(route.target) && !state.attempts.some(attempt => attempt.key === key)
      && (route.source === 'outside' || state.affected.includes(route.source));
  });
}
export function defenseGate(state: DefenseState, key: DefenseKey): 'revoked' | 'isolated' | 'used' | 'waiting' | 'open' {
  const route = DEFENSE_KEYS[key];
  if (state.revoked.includes(key)) return 'revoked';
  if (route.source !== 'outside' && state.isolated.includes(route.source)) return 'isolated';
  if (state.attempts.some(attempt => attempt.key === key && attempt.allowed)) return 'used';
  if (route.source !== 'outside' && !state.affected.includes(route.source)) return 'waiting';
  return 'open';
}
export function defenseOperator(state: DefenseState): DefenseService {
  const route = nextDefenseRoute(state);
  if (route && DEFENSE_KEYS[route].source !== 'outside') return DEFENSE_KEYS[route].source as DefenseService;
  return state.affected[state.affected.length - 1];
}
export function respondToDefense(state: DefenseState, action: DefenseAction): DefenseState {
  const route = nextDefenseRoute(state);
  if (!route) return state;
  const current = defenseOperator(state);
  if (action === 'revoke' && state.revoked.includes(route)) return state;
  if (action === 'isolate' && state.isolated.includes(current)) return state;
  if (action === 'coordinate' && defenseKeys(state).every(key => state.revoked.includes(key))) return state;
  const serviceName = (id: DefenseService) => DEFENSE_SERVICES.find(service => service.id === id)!.name;
  let message = '', revoked = state.revoked, isolated = state.isolated, informed = state.informed;
  if (action === 'record') message = 'Alert recorded. No gate changed; the same permissions remain.';
  if (action === 'revoke') {
    revoked = Array.from(new Set([...revoked, route]));
    message = `${serviceName(DEFENSE_KEYS[route].owner)} revokes the ${DEFENSE_KEYS[route].name}. That gate now refuses requests.`;
  }
  if (action === 'isolate') {
    isolated = Array.from(new Set([...isolated, current]));
    message = `${serviceName(current)} disconnected. Its outgoing requests stop; its keys remain valid.${route === 'contractor' ? ' The outside key still works.' : ''}`;
  }
  if (action === 'coordinate') {
    revoked = defenseKeys(state);
    informed = ['inbox', 'records', 'dispatch'];
    message = `Warning verified and shared. Records revokes Sync; Dispatch revokes Relay${state.settings.separateKey ? ' + Separate' : ''}. Every displayed permission closes.`;
  }
  return { ...state, revoked, isolated, informed, revision: state.revision + 1, actions: [...state.actions, action], message };
}
export function advanceDefense(state: DefenseState): DefenseState {
  const key = nextDefenseRoute(state);
  if (!key) return state;
  const route = DEFENSE_KEYS[key], gate = defenseGate(state, key);
  const allowed = gate === 'open';
  const targetName = DEFENSE_SERVICES.find(service => service.id === route.target)!.name;
  const reason = allowed ? `${DEFENSE_KEYS[key].name} accepted` : gate === 'revoked' ? `${DEFENSE_KEYS[key].name} revoked` : 'Source disconnected';
  const affected = allowed ? [...state.affected, route.target] : state.affected;
  const next = { ...state, affected, attempts: [...state.attempts, { key, allowed, reason }], revision: state.revision + 1 };
  const remains = nextDefenseRoute(next);
  return { ...next, message: allowed
    ? `${targetName} accepts the ${DEFENSE_KEYS[key].name}; its ${route.target === 'records' ? 'files are copied' : 'jobs are changed'}.${remains ? ' Another handoff remains; you can respond again.' : ' No further displayed target remains.'}`
    : `${targetName} refuses this move: ${reason.toLowerCase()}.${remains ? ' A separate supplied path remains. Inspect its key before trying it.' : ' No displayed path remains open to a new service.'}` };
}
export function defenseSummary(state: DefenseState) {
  const affected = DEFENSE_SERVICES.filter(service => state.affected.includes(service.id)).map(service => service.name);
  const preserved = DEFENSE_SERVICES.filter(service => !state.affected.includes(service.id)).map(service => service.name);
  return { affected, preserved, complete: !nextDefenseRoute(state), response: state.actions.length ? state.actions.join(' → ') : 'No response yet' };
}
