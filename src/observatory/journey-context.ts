import { JOURNEYS } from './journey-model.ts';
import { journeyHref, type Route } from './routing.ts';

export function journeyContext(route: Route) {
  if (!route.journey || !route.stop || route.section === 'journey') return undefined;
  const journey = JOURNEYS.find(item => item.id === route.journey);
  const index = journey?.stops.findIndex(stop => stop.id === route.stop) ?? -1;
  if (!journey || index < 0) return undefined;
  const stop = journey.stops[index];
  const next = journey.stops[index + 1];
  const currentPath = `#/${route.section}${route.id ? `/${encodeURIComponent(route.id)}` : ''}`;
  const detour = currentPath !== stop.href;
  return { journey, stop, index, next, currentPath, detour, resumeHref: journeyHref(stop.href, journey.id, stop.id), returnHref: `#/journey/${journey.id}?stop=${stop.id}`,
    nextHref: next ? journeyHref(next.href, journey.id, next.id) : undefined };
}
