import { ARGUMENT_CLAIMS } from './content.ts';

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
