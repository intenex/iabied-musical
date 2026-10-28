import { useEffect, type RefObject } from 'react';

/** Set the tab title and the share tags. Link previews come from index.html (crawlers don't run the app);
 * these keep tabs, history, bookmarks, screen readers and the Web Share sheet naming the right page. */
export function setPageMeta({ title, description }: { title: string; description?: string }) {
  document.title = title;
  const put = (sel: string, v: string) => document.head.querySelector(sel)?.setAttribute('content', v);
  put('meta[property="og:title"]', title);
  put('meta[property="og:url"]', location.href);
  if (description) {
    put('meta[name="description"]', description);
    put('meta[property="og:description"]', description);
  }
}

/** Night to dawn as a page scrolls: --dawn runs `from`..`to` over the scroller's height (as the homepage's does). */
export function useScrollDawn(ref: RefObject<HTMLElement | null>, from = 0, to = 1) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = Math.max(1, el.scrollHeight - el.clientHeight);
      el.style.setProperty('--dawn', (from + (to - from) * (el.scrollTop / max)).toFixed(4));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    el.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, [ref, from, to]);
}
