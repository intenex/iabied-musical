/**
 * Run `fn` once the page has settled: it has painted and its own files are in (the load event), and the browser has
 * a free moment; or after `max` ms, whichever comes first. The heavy media that only decorates a page (the hero's
 * stream, a song's living poster) waits for this, so it never competes with the page's code, type and first picture
 * on a slow connection. On a page reached inside the app (already loaded), it runs almost at once.
 * Returns a cancel function.
 */
export function whenSettled(fn: () => void, max = 3000): () => void {
  let done = false;
  let idle = 0;
  const ric = typeof requestIdleCallback === 'function' ? requestIdleCallback : null;
  const run = () => {
    if (done) return;
    done = true;
    stop();
    fn();
  };
  const loaded = () => {
    if (done) return;
    idle = ric ? ric(run, { timeout: 800 }) : window.setTimeout(run, 120);
  };
  const timer = window.setTimeout(run, max);
  function stop() {
    clearTimeout(timer);
    removeEventListener('load', loaded);
    if (idle) {
      if (ric) cancelIdleCallback(idle);
      else clearTimeout(idle);
    }
  }
  if (document.readyState === 'complete') loaded();
  else addEventListener('load', loaded, { once: true });
  return () => {
    done = true;
    stop();
  };
}
