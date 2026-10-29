import { useEffect, type RefObject } from 'react';

/**
 * While a modal is open, everything outside it is inert: Tab, clicks and screen readers stay inside it, the way a
 * native modal dialog keeps them (the trailer's player, whose native video controls a hand-made Tab trap can't see).
 * Walks up from the modal and marks each ancestor's other children; puts them back on close.
 */
export function useInertOutside(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const made: HTMLElement[] = [];
    for (let node: HTMLElement = el; node.parentElement && node !== document.body; node = node.parentElement) {
      for (const sib of Array.from(node.parentElement.children) as HTMLElement[]) {
        if (sib !== node && !sib.inert && !(sib instanceof HTMLScriptElement)) {
          sib.inert = true;
          made.push(sib);
        }
      }
    }
    return () => made.forEach((s) => { s.inert = false; });
  }, [ref]);
}
