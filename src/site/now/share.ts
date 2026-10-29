import { useEffect, useRef, useState } from 'react';
import { siteUrl } from '../origin.ts';

/**
 * The links What Now hands out: a song's page (/song/<id>, whose link preview shows that song's own card), or
 * the homepage (the trailer is its first button). Always on the site's own origin (src/site/origin.ts), so a link
 * copied from a preview deployment or a local server still works for whoever receives it.
 */
export function shareUrl(songId?: string): string {
  return siteUrl(songId ? `/song/${songId}` : '/');
}

/** True where the browser has a share sheet (phones, Safari, Edge, recent Chrome). */
export const canShare = (): boolean => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

/** Copy text: the async clipboard where it's allowed, else a hidden textarea and execCommand. Never throws. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* blocked: try the old way */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    Object.assign(ta.style, { position: 'fixed', top: '0', left: '0', opacity: '0', pointerEvents: 'none' });
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export type CopyState = 'idle' | 'copied' | 'failed';

/** A copy button's state: idle, then copied (or failed) for a few seconds. */
export function useCopy(hold = 7000) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text: string) => {
    const ok = await copyText(text);
    setState(ok ? 'copied' : 'failed');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), hold);
    return ok;
  };
  return { state, copy, reset: () => setState('idle') };
}

/** Select an element's text, so a visitor can copy it by hand when the clipboard is out of reach. */
export function selectText(el: HTMLElement | null) {
  if (!el) return;
  const r = document.createRange();
  r.selectNodeContents(el);
  const s = getSelection();
  s?.removeAllRanges();
  s?.addRange(r);
}
