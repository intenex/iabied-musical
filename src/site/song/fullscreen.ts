import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Full screen for the stage (the film plus its own fading controls). Where the browser refuses element full
 * screen (iPhone Safari, embedded webviews), the stage fills the window instead, with the same controls and the
 * live lyrics still drawn; Esc leaves either.
 */
export function useStageFullscreen(stage: RefObject<HTMLElement | null>) {
  const [real, setReal] = useState(false);
  const [pseudo, setPseudo] = useState(false);
  useEffect(() => {
    const on = () => setReal(!!stage.current && document.fullscreenElement === stage.current);
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPseudo(false);
    };
    document.addEventListener('fullscreenchange', on);
    addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('fullscreenchange', on);
      removeEventListener('keydown', esc);
    };
  }, []);
  const fs = real || pseudo;
  const toggle = () => {
    if (fs) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      setPseudo(false);
    } else if (stage.current?.requestFullscreen) {
      const el = stage.current;
      void el.requestFullscreen().catch(() => setPseudo(true));
      // some webviews resolve the request without going full screen: fill the window instead
      setTimeout(() => {
        if (document.fullscreenElement !== el) setPseudo(true);
      }, 300);
    } else setPseudo(true);
  };
  return { fs, pseudo, toggle };
}

/** true while the pointer is still (after `ms`), so controls and cursor can fade away */
export function useIdle(active: boolean, ms = 2500) {
  const [idle, setIdle] = useState(false);
  const timer = useRef(0);
  const wake = () => {
    setIdle(false);
    clearTimeout(timer.current);
    // (never out from under a mouse resting on the transport)
    const hide = () => {
      if (matchMedia('(hover: hover)').matches && document.querySelector('.sp-frame .sp-bar:hover')) timer.current = window.setTimeout(hide, 1000);
      else setIdle(true);
    };
    if (active) timer.current = window.setTimeout(hide, ms);
  };
  useEffect(() => {
    wake();
    return () => clearTimeout(timer.current);
  }, [active]);
  return { idle: active && idle, wake };
}
