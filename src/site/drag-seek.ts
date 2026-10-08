import type React from 'react';

/**
 * A scrub bar's drag: seek where it's pressed, follow the pointer while the button is held, and stop
 * on release wherever that happens. The bar captures the pointer, so a parent that stops pointerup
 * (the show's chrome does, to keep taps off the stage) or a release outside the window can't leave
 * the drag running, with every later mouse move seeking.
 */
export function dragSeek(e: React.PointerEvent<HTMLElement>, seekAt: (clientX: number) => void) {
  if (e.button !== 0) return;
  const el = e.currentTarget;
  seekAt(e.clientX);
  try {
    el.setPointerCapture(e.pointerId);
  } catch {
    // the pointer is already gone: the press seeks and that's all
    return;
  }
  const move = (ev: PointerEvent) => (ev.buttons & 1 ? seekAt(ev.clientX) : end());
  const end = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', end);
    el.removeEventListener('lostpointercapture', end);
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}
