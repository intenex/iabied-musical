/** An authored two-site planner. Distances are measured only inside this drawing. */
export const CITY_BLOCKS_REQUESTED = 3;
/** A drawing coordinate per second, deliberately not a real travel estimate. */
export const CITY_TRAVEL_SPEED = 85;
export const CITY_SITES = [
  { id: 'park', capacityBlocks: 3, preservesPark: false, route: [[353, 362], [293, 333], [248, 340]] },
  { id: 'edge', capacityBlocks: 3, preservesPark: true, route: [[353, 362], [360, 404], [420, 422], [526, 403]] },
] as const;
export type CitySite = typeof CITY_SITES[number];
export const cityRouteLength = (site: CitySite) => site.route.slice(1).reduce((sum, point, index) => {
  const previous = site.route[index]!;
  return sum + Math.hypot(point[0] - previous[0], point[1] - previous[1]);
}, 0);
export const cityRoutePath = (site: CitySite) => site.route.map(([x, y], index) => `${index ? 'L' : 'M'}${x} ${y}`).join(' ');

/** Both sites fit the requested three blocks. Choose the nearest permitted site. */
export function cityPlan(keepPark: boolean): CitySite {
  return [...CITY_SITES].filter(site => site.capacityBlocks >= CITY_BLOCKS_REQUESTED && (!keepPark || site.preservesPark))
    .sort((a, b) => cityRouteLength(a) - cityRouteLength(b))[0]!;
}

export const cityTripSeconds = (site: CitySite) => cityRouteLength(site) / CITY_TRAVEL_SPEED;
