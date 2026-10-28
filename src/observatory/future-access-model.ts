/** A small authored access example. These coordinates are drawing units, not travel estimates. */
export const LIBRARY_NEIGHBORS = [
  { id: 1, x: 48, y: 226, coat: '#8395b7' }, { id: 2, x: 107, y: 249, coat: '#ad858c' },
  { id: 3, x: 151, y: 264, coat: '#b4a17b' }, { id: 4, x: 269, y: 264, coat: '#8c98ae' },
  { id: 5, x: 315, y: 249, coat: '#99968f' }, { id: 6, x: 374, y: 226, coat: '#bb9778' },
] as const;
export type LibraryVisitor = typeof LIBRARY_NEIGHBORS[number]['id'];
export const LIBRARY_CHECKPOINT = { x: 201, y: 250 } as const;
export const LIBRARY_DOOR = { x: 201, y: 227 } as const;
export const LIBRARY_VISIT_MS = 1800;
const APPROACH_FRACTION = .78;

export const libraryHasKey = (visitor: LibraryVisitor, shared: boolean) => shared || visitor === 1;
export const libraryVisitOutcome = (visitor: LibraryVisitor, shared: boolean) => libraryHasKey(visitor, shared) ? 'borrowed' : 'locked';

/** All visitors approach the same step. Only a key permits the final walk to the door. */
export function libraryVisitPoint(visitor: LibraryVisitor, shared: boolean, progress: number) {
  const from = LIBRARY_NEIGHBORS.find(neighbor => neighbor.id === visitor)!;
  const fraction = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const t = Math.min(1, fraction / APPROACH_FRACTION), remaining = 1 - t;
  if (t < 1) return {
    x: remaining * remaining * from.x + 2 * remaining * t * from.x + t * t * LIBRARY_CHECKPOINT.x,
    y: remaining * remaining * from.y + 2 * remaining * t * 232 + t * t * LIBRARY_CHECKPOINT.y,
  };
  const finalStep = libraryHasKey(visitor, shared) ? (fraction - APPROACH_FRACTION) / (1 - APPROACH_FRACTION) : 0;
  return { x: LIBRARY_CHECKPOINT.x, y: LIBRARY_CHECKPOINT.y + (LIBRARY_DOOR.y - LIBRARY_CHECKPOINT.y) * finalStep };
}

export type LibraryVisitObservation = { readonly visitor: LibraryVisitor; readonly shared: boolean; readonly outcome: ReturnType<typeof libraryVisitOutcome> };
export type LibraryVisitState = { visitor: LibraryVisitor; shared: boolean; phase: 'ready' | 'walking' | 'finished'; elapsed: number; observations: readonly LibraryVisitObservation[] };
export type LibraryVisitAction = { type: 'visitor'; visitor: LibraryVisitor } | { type: 'access'; shared: boolean }
  | { type: 'begin' } | { type: 'finish' } | { type: 'tick'; milliseconds: number; running: boolean };
export const newLibraryVisit = (): LibraryVisitState => ({ visitor: 2, shared: false, phase: 'ready', elapsed: 0, observations: [] });

export const libraryObservedVisit = (state: LibraryVisitState, shared: boolean) => state.observations.find(observation => observation.visitor === state.visitor && observation.shared === shared);

function finishLibraryVisit(state: LibraryVisitState): LibraryVisitState {
  const observation: LibraryVisitObservation = { visitor: state.visitor, shared: state.shared, outcome: libraryVisitOutcome(state.visitor, state.shared) };
  return { ...state, phase: 'finished', elapsed: LIBRARY_VISIT_MS,
    observations: [...state.observations.filter(previous => previous.visitor !== state.visitor || previous.shared !== state.shared), observation] };
}

/** Selection changes prepare a fresh visit. Only completed visits enter the bounded comparison. */
export function libraryVisitReducer(state: LibraryVisitState, action: LibraryVisitAction): LibraryVisitState {
  if (action.type === 'visitor') return action.visitor === state.visitor ? state : { ...state, visitor: action.visitor, phase: 'ready', elapsed: 0 };
  if (action.type === 'access') return action.shared === state.shared ? state : { ...state, shared: action.shared, phase: 'ready', elapsed: 0 };
  if (action.type === 'begin') return { ...state, phase: 'walking', elapsed: 0 };
  if (state.phase !== 'walking') return state;
  if (action.type === 'finish') return finishLibraryVisit(state);
  if (!action.running || !Number.isFinite(action.milliseconds)) return state;
  const elapsed = Math.min(LIBRARY_VISIT_MS, state.elapsed + Math.max(0, Math.min(100, action.milliseconds)));
  return elapsed === LIBRARY_VISIT_MS ? finishLibraryVisit(state) : { ...state, elapsed };
}
