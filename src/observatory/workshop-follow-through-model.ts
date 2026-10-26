import { journeyContext } from './journey-context.ts';
import { contextualRoomHref } from './navigation-context.ts';
import { journeyHref, type Route } from './routing.ts';

/** A workshop handoff advances a matching trail stop; other lessons remain detours. */
export function workshopFollowThroughHref(route: Route, target: string) {
  const context = journeyContext(route);
  const next = context?.next;
  const destination = context && next?.href === target
    ? journeyHref(target, context.journey.id, next.id)
    : target;
  return contextualRoomHref(route, destination);
}
