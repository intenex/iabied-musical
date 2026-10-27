const finiteTime = (value: number) => Number.isFinite(value) ? Math.max(0, value) : 0;
const HELD_RESOURCE_TIME = 5.2;

export type ResourceClockSelection = { chapter: number; worldTime: number; authoredElapsed: number; continueFromResource: boolean };

/** Water alone retains its resource-sequence offset across the human request.
 * The renderer's world time and family/request elapsed clocks remain untouched.
 * Selecting a chapter directly is a canonical seek, while a natural 2→3 entry
 * continues the exact already-submitted resource instant. No timer is owned. */
export function createHomeResourceClock() {
  let chapter = 0, offset = 0, retained = false;
  return {
    select(next: ResourceClockSelection) {
      const now = finiteTime(next.worldTime), authored = finiteTime(next.authoredElapsed);
      if (next.chapter === 2) { offset = authored - now; retained = true; }
      else if (next.chapter === 3) {
        if (!(chapter === 2 && next.continueFromResource && retained)) offset = HELD_RESOURCE_TIME - now;
        retained = true;
      } else { offset = 0; retained = false; }
      chapter = next.chapter;
    },
    sample(current: { chapter: number; worldTime: number; authoredElapsed: number }) {
      const now = finiteTime(current.worldTime);
      if (current.chapter === 2) {
        const authored = finiteTime(current.authoredElapsed);
        // Re-anchor on the submitted authored instant, including paused and
        // out-of-order seeks, before any later natural chapter handoff.
        offset = authored - now; retained = true;
        return authored;
      }
      if (current.chapter === 3) return retained ? Math.max(0, now + offset) : HELD_RESOURCE_TIME;
      return current.chapter >= 4 ? HELD_RESOURCE_TIME : 0;
    },
  };
}
