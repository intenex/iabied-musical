import { useId, useRef, useState } from 'react';
import { DoubtStarter } from './DoubtStarter.tsx';
import './layered-control-example.css';

/** Reuse the parcel experiment on the guided objection without a second copy on the index. */
export function LayeredControlExample() {
  const [open, setOpen] = useState(false);
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  function reveal() {
    setOpen(true);
    requestAnimationFrame(() => {
      const heading = content.current?.querySelector<HTMLElement>('h3');
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  function close() {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  }
  return <div className="ob-layered-example">
    <p>Two checks can help. But what if both read the same mistaken record? Send a parcel and change what the second check sees.</p>
    <button ref={opener} className="ob-button" type="button" aria-expanded={open} aria-controls={id} onClick={open ? close : reveal}>
      {open ? 'Close the parcel example' : 'Try two checks on one mistake'}
    </button>
    {open && <div ref={content} id={id} className="ob-layered-example-content">
      <DoubtStarter embedded/>
      <button className="ob-text-link" type="button" onClick={close}>Close example and return to the discussion ↑</button>
    </div>}
  </div>;
}
