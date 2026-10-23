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

/** Sample the drawn polyline by distance, so both walkers cover equal ground per tick. */
export function cityWalkAt(site: CitySite, elapsed: number) {
  const length = cityRouteLength(site);
  const distance = Math.min(length, Math.max(0, Number.isFinite(elapsed) ? elapsed : 0) * CITY_TRAVEL_SPEED);
  let remaining = distance;
  let point: readonly [number, number] = site.route[0];
  for (let i = 1; i < site.route.length; i++) {
    const from = site.route[i - 1]!, to = site.route[i]!;
    const segment = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (remaining <= segment) {
      const fraction = segment ? remaining / segment : 0;
      point = [from[0] + (to[0] - from[0]) * fraction, from[1] + (to[1] - from[1]) * fraction];
      break;
    }
    remaining -= segment;
    point = to;
  }
  return { point, distance, progress: distance / length, arrived: distance >= length };
}
