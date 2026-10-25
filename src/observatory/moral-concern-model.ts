/** Supplied programs and invented library outcomes. No learning or AI motives are modeled. */
export type LibraryPriority = 'quick-placement' | 'reader-receives';
export type LibraryPlanId = 'upstairs' | 'downstairs';
export type LibraryPoint = Readonly<{ x: number; y: number }>;
export type LibraryPlan = Readonly<{
  id: LibraryPlanId;
  label: string;
  minutes: number;
  readerReceives: boolean;
}>;

export const LIBRARY_PRIORITIES: readonly Readonly<{ id: LibraryPriority; label: string; explanation: string }>[] = [
  { id: 'quick-placement', label: 'Place the book sooner', explanation: 'Choose the desk that takes the assistant less time.' },
  { id: 'reader-receives', label: 'Make sure the reader gets it', explanation: 'Choose a desk the reader can reach, even if that takes longer.' },
];

/** Both programs receive exactly this same accurate outcome table. */
export function libraryForecast(busy: boolean): readonly LibraryPlan[] {
  return [
    { id: 'upstairs', label: 'Upstairs desk', minutes: 1, readerReceives: false },
    { id: 'downstairs', label: 'Downstairs desk', minutes: busy ? 6 : 3, readerReceives: true },
  ];
}

/** One priority minimizes placement time; the other first requires receipt by the reader. */
export function chooseLibraryPlan(priority: LibraryPriority, busy: boolean): LibraryPlan {
  const plans = libraryForecast(busy);
  return plans.reduce((chosen, plan) => {
    if (priority === 'reader-receives' && plan.readerReceives !== chosen.readerReceives) return plan.readerReceives ? plan : chosen;
    return plan.minutes < chosen.minutes ? plan : chosen;
  });
}

/** The carrier's foot support point relative to the book held at its hands. */
export const LIBRARY_CARRIER_FOOT_OFFSET: LibraryPoint = { x: 32, y: 44 };
/** Visible horizontal stair treads, shared by the drawing and the walking route. */
export const LIBRARY_STAIRS: readonly Readonly<{ x: number; y: number; width: number }>[] = [
  { x: 140, y: 140, width: 29 },
  { x: 169, y: 153, width: 20 },
  { x: 189, y: 166, width: 20 },
  { x: 209, y: 179, width: 20 },
  { x: 229, y: 192, width: 28 },
  { x: 257, y: 205, width: 20 },
];
const UPSTAIRS_ROUTE: readonly LibraryPoint[] = [{ x: 65, y: 96 }, { x: 360, y: 96 }];
const DOWNSTAIRS_ROUTE: readonly LibraryPoint[] = [
  { x: 65, y: 96 },
  ...LIBRARY_STAIRS.map(tread => ({ x: tread.x + tread.width / 2 - LIBRARY_CARRIER_FOOT_OFFSET.x, y: tread.y - LIBRARY_CARRIER_FOOT_OFFSET.y })),
  { x: 260, y: 190 },
  { x: 360, y: 249 },
];
export const libraryRoute = (plan: LibraryPlanId): readonly LibraryPoint[] => plan === 'upstairs' ? UPSTAIRS_ROUTE : DOWNSTAIRS_ROUTE;

function boundedProgress(progress: number): number {
  if (!Number.isFinite(progress)) throw new RangeError('Delivery progress must be finite');
  return Math.max(0, Math.min(1, progress));
}

/** Distance-based interpolation keeps the same physical route under either priority. */
export function libraryBookAt(plan: LibraryPlanId, progress: number): LibraryPoint {
  const route = libraryRoute(plan), p = boundedProgress(progress);
  const distances = route.slice(1).map((point, index) => Math.hypot(point.x - route[index].x, point.y - route[index].y));
  let remaining = p * distances.reduce((total, distance) => total + distance, 0);
  for (let index = 0; index < distances.length; index++) {
    if (remaining <= distances[index]) {
      const fraction = remaining / distances[index], start = route[index], end = route[index + 1];
      return { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction };
    }
    remaining -= distances[index];
  }
  return { ...route[route.length - 1] };
}

/** Animation time is illustration time, unrelated to the invented delivery minutes. */
export function advanceLibraryDelivery(progress: number, elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new RangeError('Elapsed delivery time must be finite and nonnegative');
  return boundedProgress(boundedProgress(progress) + elapsedMs / 4800);
}
