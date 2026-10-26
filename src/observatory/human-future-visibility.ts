type VisibilityEvent = 'resize' | 'pageshow' | 'scroll';
type PictureBounds = { left: number; right: number; top: number; bottom: number; width: number; height: number };
type PictureElement = { getBoundingClientRect(): PictureBounds };
type PictureClip = { left: number; right: number; top: number; bottom: number; x: boolean; y: boolean };

export type PictureVisibilityRuntime = {
  viewport(): { width: number; height: number };
  requestFrame(callback: () => void): number;
  cancelFrame(frame: number): void;
  listen(event: VisibilityEvent, callback: () => void, capture?: boolean): () => void;
  clippingBounds?(element: PictureElement): readonly PictureClip[];
  observe?: (element: PictureElement, callback: () => void) => () => void;
};

function browserRuntime(): PictureVisibilityRuntime {
  return {
    viewport: () => ({ width: window.innerWidth, height: window.innerHeight }),
    requestFrame: callback => window.requestAnimationFrame(callback),
    cancelFrame: frame => window.cancelAnimationFrame(frame),
    listen(event, callback, capture = false) {
      window.addEventListener(event, callback, { passive: true, capture });
      return () => window.removeEventListener(event, callback, capture);
    },
    clippingBounds(element) {
      const clips: PictureClip[] = [];
      for (let ancestor = (element as Element).parentElement; ancestor; ancestor = ancestor.parentElement) {
        const style = window.getComputedStyle(ancestor);
        const paintClip = /\b(paint|strict|content)\b/.test(style.contain);
        const x = paintClip || /^(auto|scroll|hidden|clip|overlay)$/.test(style.overflowX);
        const y = paintClip || /^(auto|scroll|hidden|clip|overlay)$/.test(style.overflowY);
        if (!x && !y) continue;
        const bounds = ancestor.getBoundingClientRect();
        const scaleX = ancestor instanceof HTMLElement && ancestor.offsetWidth > 0 ? bounds.width / ancestor.offsetWidth : 1;
        const scaleY = ancestor instanceof HTMLElement && ancestor.offsetHeight > 0 ? bounds.height / ancestor.offsetHeight : 1;
        // Overflow clips at the padding box, inside borders and scrollbars.
        const left = bounds.left + ancestor.clientLeft * scaleX;
        const top = bounds.top + ancestor.clientTop * scaleY;
        clips.push({ left, right: left + ancestor.clientWidth * scaleX, top, bottom: top + ancestor.clientHeight * scaleY, x, y });
      }
      return clips;
    },
    observe: typeof IntersectionObserver === 'undefined' ? undefined : (element, callback) => {
      const observer = new IntersectionObserver(callback, { threshold: .2 });
      observer.observe(element as Element);
      return () => observer.disconnect();
    },
  };
}

/** Event-driven recovery for an intersection notification missed during layout. */
export function observeHumanFuturePictureVisibility(
  element: PictureElement,
  report: (visible: boolean) => void,
  runtime: PictureVisibilityRuntime = browserRuntime(),
) {
  let active = true;
  let frame: number | null = null;
  const sample = () => {
    if (!active) return;
    const bounds = element.getBoundingClientRect(), viewport = runtime.viewport();
    // Keep partial visibility, including within the app's nested scroller.
    // Sample current clipping boxes so an old IO notification cannot win.
    let left = Math.max(0, bounds.left), right = Math.min(viewport.width, bounds.right);
    let top = Math.max(0, bounds.top), bottom = Math.min(viewport.height, bounds.bottom);
    for (const clip of runtime.clippingBounds?.(element) ?? []) {
      if (clip.x) { left = Math.max(left, clip.left); right = Math.min(right, clip.right); }
      if (clip.y) { top = Math.max(top, clip.top); bottom = Math.min(bottom, clip.bottom); }
    }
    report(bounds.width > 0 && bounds.height > 0 && right > left && bottom > top);
  };
  const schedule = () => {
    if (!active || frame !== null) return;
    frame = runtime.requestFrame(() => { frame = null; sample(); });
  };
  // Explicit visitor actions need fresh eligibility in their React update
  // batch, before replay chooses a moving opening or a completed still.
  const refresh = () => {
    if (!active) return;
    if (frame !== null) runtime.cancelFrame(frame);
    frame = null;
    sample();
  };
  const stopResize = runtime.listen('resize', schedule);
  const stopPageShow = runtime.listen('pageshow', schedule);
  const stopObserving = runtime.observe?.(element, schedule);
  // Browsers without IO retain the same offscreen saving on scroll.
  const stopScroll = runtime.observe ? undefined : runtime.listen('scroll', schedule, true);
  schedule();
  return {
    refresh,
    disconnect() {
      active = false;
      stopResize(); stopPageShow(); stopObserving?.(); stopScroll?.();
      if (frame !== null) runtime.cancelFrame(frame);
      frame = null;
    },
  };
}
