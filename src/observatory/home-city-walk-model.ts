import { CITY_SITES, cityPlan, cityRouteLength, cityTripSeconds, cityWalkAt } from './home-city-model.ts';

export const CITY_WALK_CHECKPOINTS = [
  { id: 'leave', label: 'Leave together', time: 0 },
  { id: 'nearby', label: 'Nearby home', time: cityTripSeconds(CITY_SITES[0]) },
  { id: 'both', label: 'Both home', time: cityTripSeconds(CITY_SITES[1]) },
] as const;
export const CITY_WALK_DURATION = CITY_WALK_CHECKPOINTS[2].time;
export type CityWalkPlace = 'town' | 'park' | 'edge';

/** Distances belong only to the existing SVG polylines, never a real city. */
export function cityWalkComparison(time: number) {
  const elapsed = Number.isFinite(time) ? Math.max(0, Math.min(CITY_WALK_DURATION, time)) : 0;
  const routes = CITY_SITES.map(site => {
    const walk = cityWalkAt(site, elapsed);
    const length = cityRouteLength(site);
    return { site, ...walk, length, remaining: Math.max(0, length - walk.distance) };
  });
  return { elapsed, routes, distanceRatio: routes[1]!.length / routes[0]!.length };
}

export function inspectCityWalkPlace(place: CityWalkPlace, keepPark: boolean) {
  if (place === 'town') return {
    title: 'Town · the same starting point',
    description: 'Both walkers leave the junction together and cover the same drawn distance each tick. Each proposed site fits the same three apartment blocks.',
    status: 'Only the park condition changes which site is allowed.',
  };
  const site = CITY_SITES.find(candidate => candidate.id === place)!;
  const chosen = cityPlan(keepPark).id === place;
  const blocked = keepPark && !site.preservesPark;
  return {
    title: place === 'park' ? 'A · Park site' : 'B · Edge site',
    description: `Three new blocks. ${site.preservesPark ? 'Keeps the park.' : 'Replaces the park.'} The route measures ${cityRouteLength(site).toFixed(1)} drawing units.`,
    status: blocked ? 'Ruled out: your request protects the park.' : chosen ? 'Chosen: the nearest site your request allows.' : 'Allowed, but the park site is nearer.',
  };
}
