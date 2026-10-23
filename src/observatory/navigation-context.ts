import { journeyContext } from './journey-context.ts';
import { journeyHref, parseRoute, practiceHref, type Route } from './routing.ts';

type NavigationIntent = { leaveTrail?: boolean; trailNext?: boolean };

/** Keep a question available on room detours. Explicit trail choices take priority. */
export function contextualRoomHref(route: Route, target: string, intent: NavigationIntent = {}) {
  if (!target.startsWith('#/')) return target;
  const destination = parseRoute(target);
  const context = journeyContext(route);
  let href = target;
  if (context && !intent.leaveTrail && !intent.trailNext && destination.section !== 'journey' && !journeyContext(destination)) {
    href = journeyHref(href, context.journey.id, context.stop.id);
  }
  if (destination.section !== 'progress') href = practiceHref(href, destination.practice ?? route.practice);
  return href;
}
