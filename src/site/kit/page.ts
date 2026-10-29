import { useEffect, type RefObject } from 'react';
import { currentLang } from '../../i18n/langs.ts';
import { siteUrl } from '../origin.ts';
import { canonicalPath, isAppPath, routeAt } from '../state.ts';

/** Set the tab title and the share tags. Link previews come from each address's own HTML head, made at build
 * (scripts/share-pages.ts), because crawlers don't run the app; these keep tabs, history, bookmarks, screen
 * readers and the Web Share sheet naming the right page as the visitor moves around. The canonical address is
 * always the page's own on the site's origin (src/site/origin.ts), whatever address it was opened at: a deep part
 * (/argument/unplug), a preview deployment or a local server. */
export function setPageMeta({ title, description }: { title: string; description?: string }) {
  document.title = title;
  const put = (sel: string, v: string) => document.head.querySelector(sel)?.setAttribute('content', v);
  // the musical's pages come in the site's languages (?lang=ja, as their static heads say); other apps (Backstage)
  // only in English
  const app = isAppPath(location.pathname);
  const path = app ? canonicalPath(routeAt()) : location.pathname;
  const lang = app ? currentLang() : 'en';
  const inLang = (l: string) => siteUrl(path) + (l === 'en' || l === 'x-default' ? '' : `?lang=${l}`);
  const url = inLang(lang);
  put('meta[property="og:title"]', title);
  put('meta[name="twitter:title"]', title);
  put('meta[property="og:url"]', url);
  document.head.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  // the page's languages (hreflang), from its static head: kept on this page as the app moves between pages
  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((l) => l.setAttribute('href', inLang(l.getAttribute('hreflang')!)));
  if (description) {
    put('meta[name="description"]', description);
    put('meta[property="og:description"]', description);
    put('meta[name="twitter:description"]', description);
  }
}

/** The pages scroll the document (the Show is the one fixed stage). How far down it is, and how far it can go. */
export const pageScroll = {
  y: () => window.scrollY,
  max: () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight),
};

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const headHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k-head')) || 56;

/** Scroll the page so an element sits `pad` px under the header (smoothly, unless motion is reduced). */
export function scrollToEl(el: Element, pad = 24, smooth = true) {
  const top = el.getBoundingClientRect().top + window.scrollY - headHeight() - pad;
  window.scrollTo({ top: Math.max(0, top), behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
}

/** Back to the top of the page. */
export function scrollToTop(smooth = true) {
  window.scrollTo({ top: 0, behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
}

/**
 * Run `update` once per frame at most while the page scrolls or resizes, or the page's own height changes
 * (fonts landing, a libretto arriving), and once at the start. Returns the cleanup.
 */
export function onPageScroll(update: () => void, watch?: Element | null): () => void {
  let raf = 0;
  const run = () => { raf = 0; update(); };
  const on = () => { if (!raf) raf = requestAnimationFrame(run); };
  update();
  addEventListener('scroll', on, { passive: true });
  addEventListener('resize', on);
  const ro = watch ? new ResizeObserver(on) : null;
  if (watch) ro!.observe(watch);
  return () => { cancelAnimationFrame(raf); removeEventListener('scroll', on); removeEventListener('resize', on); ro?.disconnect(); };
}

/** Night to dawn as a page scrolls: --dawn runs `from`..`to` over the page's scroll, set on the page's element. */
export function useScrollDawn(ref: RefObject<HTMLElement | null>, from = 0, to = 1) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return onPageScroll(() => {
      const p = Math.min(1, pageScroll.y() / pageScroll.max());
      el.style.setProperty('--dawn', (from + (to - from) * p).toFixed(4));
    }, el);
  }, [ref, from, to]);
}
