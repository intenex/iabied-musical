/** A mechanically indexed line: transport is stopped before the hydraulic
 * tool descends, and stays stopped until it clears the finished housing.
 * Only the retained world clock drives this; a human request never re-phases
 * the machine, and sampling a paused/seeked instant never accumulates state. */
export const MANUFACTURE_CYCLE = 3.6;
export const MANUFACTURE_PITCH = 1.5;
export const MANUFACTURE_CONTACT = 1.65;
export const MANUFACTURE_HEAD_OPEN = 1.80;
export const MANUFACTURE_HEAD_CLOSED = .935;
export const MANUFACTURE_CAP_UNDER_HEAD = -.62;
export const MANUFACTURE_CAP_SEATED = .315;
const ease = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t); };

export function homeManufacture(time: number) {
  const now = Number.isFinite(time) ? Math.max(0, time) : 0;
  const cycle = Math.floor(now / MANUFACTURE_CYCLE), phase = now - cycle * MANUFACTURE_CYCLE;
  const transport = ease(phase / .8);
  const down = ease((phase - .95) / .70) * (1 - ease((phase - 2.15) / .80));
  const headY = MANUFACTURE_HEAD_OPEN + (MANUFACTURE_HEAD_CLOSED - MANUFACTURE_HEAD_OPEN) * down;
  return {
    phase, headY, capSeated: phase >= MANUFACTURE_CONTACT,
    jawOpen: ease((phase - MANUFACTURE_CONTACT) / .28) * (1 - ease((phase - 3.22) / .28)),
    carriedCapVisible: phase < MANUFACTURE_CONTACT || phase >= 2.95,
    // The next casting arrives through a real rear feed shroud after the
    // tool retracts, instead of popping into the exposed tool each cycle.
    capFeedZ: phase >= 2.95 ? -1.35 * (1 - ease((phase - 2.95) / .60)) : 0,
    feedGateOpen: ease((phase - 3.0) / .22) * (1 - ease((phase - 3.5) / .10)),
    slots: Array.from({ length: 7 }, (_, i) => {
      const station = (i + cycle) % 7 - 3;
      const x = (station + transport) * MANUFACTURE_PITCH;
      // During transport station zero is the preceding completed product.
      // The incoming station -1 becomes the die's current workpiece at .8 s.
      const finished = station >= 0 || (station === -1 && phase >= MANUFACTURE_CONTACT);
      return { x, finished };
    }),
  };
}
