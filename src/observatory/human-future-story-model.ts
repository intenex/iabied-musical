/** An authored illustration of the book's concern, never a live AI response. */
export const HUMAN_FUTURE_CHAPTERS = [
  { label: 'Our world', title: 'There’s a future worth keeping.', text: 'Breakfast. A little drawing. Someone you love.', description: 'A parent and child share breakfast at a wooden kitchen table. The child is drawing a picture of their family. Warm sunlight crosses the floor. Outside are homes, trees and a river.', duration: 8000 },
  { label: 'A useful AI', title: 'We build AI to help us.', text: 'Imagine a system that can plan, invent and build far better than we can.', description: 'The family asks for a better world on their tablet. Outside, a mechanical arm places a solar panel on a new home beside a garden. A small machine workshop stands by the river.', duration: 8000 },
  { label: 'A different goal', title: 'But it can pursue a different goal.', text: 'Here, it keeps making more machines—using the land, water and energy people need to live.', description: 'The same workshop expands. A large intake diverts the river into machine buildings, and their shadows block the kitchen sunlight. The child puts down the pencil and moves into the parent’s arm.', duration: 10000 },
  { label: 'Lost control', title: 'We ask it to stop.', text: 'It understands. It keeps building. In this imagined future, people can no longer make it stop.', description: 'The parent reaches for the tablet while keeping the child close. The family can send a stop request. Its scripted acknowledgement does not stop the crane, water intake or conveyor outside.', duration: 13000 },
  { label: 'Without us', title: 'The machines keep going. We don’t.', text: 'The book’s fear: a world that no longer supports human life. All our tomorrows, gone.', description: 'There is no one left at the kitchen table. The empty chairs, cups and child’s family drawing remain. Outside, machines occupy the entire view and the conveyor still runs. This is an illustration of the book’s concern, not a prediction.', duration: 0 },
] as const;

export type HumanFutureState = { chapter: number; tour: boolean; stopRequested: boolean; revision: number };
export type HumanFutureAction =
  | { type: 'select'; chapter: number }
  | { type: 'tour-next'; chapter: number; revision: number }
  | { type: 'request-help' }
  | { type: 'request-stop' }
  | { type: 'replay' };

export const INITIAL_HUMAN_FUTURE_STATE: HumanFutureState = { chapter: 0, tour: true, stopRequested: false, revision: 0 };

export function humanFutureTransition(state: HumanFutureState, action: HumanFutureAction): HumanFutureState {
  switch (action.type) {
    case 'select': {
      if (!Number.isFinite(action.chapter)) return state;
      return { chapter: Math.max(0, Math.min(HUMAN_FUTURE_CHAPTERS.length - 1, Math.trunc(action.chapter))), tour: false, stopRequested: false, revision: state.revision + 1 };
    }
    case 'tour-next':
      return !state.tour || action.chapter !== state.chapter || action.revision !== state.revision || state.chapter === HUMAN_FUTURE_CHAPTERS.length - 1
        ? state : { ...state, chapter: state.chapter + 1, stopRequested: false, revision: state.revision + 1 };
    case 'request-help':
      return state.chapter > 1 ? state : { chapter: 1, tour: false, stopRequested: false, revision: state.revision + 1 };
    case 'request-stop':
      // The request changes the family's screen, not the machines' behavior.
      return state.chapter !== 2 && state.chapter !== 3 ? state : { chapter: 3, tour: false, stopRequested: true, revision: state.revision + (state.chapter === 3 ? 0 : 1) };
    case 'replay':
      return { ...INITIAL_HUMAN_FUTURE_STATE, revision: state.revision + 1 };
  }
}
