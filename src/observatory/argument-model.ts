import { ARGUMENT_CLAIMS } from './content.ts';

export type ArgumentConnection = { from: string; to: string; key: string };
export type ArgumentConnectionContext = { from: string; to: string; intervention: 'ordinary' | 'premise-aside' | 'connection-questioned' };

/** The authored arrows touching a selected claim, in their existing content order. */
export function argumentConnections(id: string, direction: 'support' | 'consequences'): ArgumentConnection[] {
  return ARGUMENT_CLAIMS.flatMap(claim => claim.dependsOn
    .filter(parent => direction === 'support' ? claim.id === id : parent === id)
    .map(parent => ({ from: parent, to: claim.id, key: `${parent}:${claim.id}` })));
}

/** Reopens an authored route; it never removes a claim or evaluates its truth. */
export function questionArgumentConnection(from: string, to: string) {
  const connection = argumentConnections(to, 'support').find(link => link.from === from);
  const claims = connection ? traceClaims(to, 'consequences') : new Map<string, number>();
  const laterConnections = ARGUMENT_CLAIMS.flatMap(claim => claim.dependsOn
    .filter(parent => claims.has(parent))
    .map(parent => `${parent}:${claim.id}`));
  return { connection, claims, laterConnections: new Set(laterConnections) };
}

/** Editorial dependency reachability; never a truth or probability calculation. */
export function traceClaims(id: string, direction: 'support' | 'consequences') {
  const distances = new Map<string, number>([[id, 0]]);
  const queue = [id];
  for (let n = 0; n < queue.length; n++) {
    const current = queue[n];
    const next = direction === 'support'
      ? ARGUMENT_CLAIMS.find(c => c.id === current)?.dependsOn ?? []
      : ARGUMENT_CLAIMS.filter(c => c.dependsOn.includes(current)).map(c => c.id);
    for (const target of next) if (!distances.has(target)) {
      distances.set(target, distances.get(current)! + 1);
      queue.push(target);
    }
  }
  return distances;
}
