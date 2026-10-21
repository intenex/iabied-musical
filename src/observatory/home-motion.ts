import { useEffect, useRef, useState } from 'react';

/** Home illustrations run only while visible, with the visitor's motion preference. */
export function useHomeMotion<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [paused, setPaused] = useState(false);
  const [eligible, setEligible] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const update = () => {
      setReduced(preference.matches);
      setEligible(visible && !document.hidden && !preference.matches);
    };
    const observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      update();
    }, { threshold: .08 });
    if (ref.current) observer.observe(ref.current);
    preference.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return { ref, paused, reduced, running: eligible && !paused, toggle: () => setPaused(value => !value) };
}
