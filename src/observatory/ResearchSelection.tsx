import { useRef } from 'react';
import type { ResearchStudy } from './research/types.ts';
import './research-selection.css';

/** A small, inspectable selection tray; it does not save or score reading. */
export function ResearchSelection({ studies, onRemove, onClear, onCompare }: {
  studies: ResearchStudy[];
  onRemove: (id: string) => void;
  onClear: () => void;
  onCompare: () => void;
}) {
  const summary = useRef<HTMLElement>(null);
  if (!studies.length) return null;
  return <aside className="ob-compare-dock research-selection" aria-label="Sources selected for comparison">
    <details className="research-selection-list">
      <summary ref={summary}>
        <span><strong>{studies.length} of 2 sources selected</strong><span className="research-selection-hint">{studies.length === 1 ? 'Choose one more · review selection' : 'Review or change your pair'}</span></span>
        <span className="research-selection-chevron" aria-hidden="true">⌃</span>
      </summary>
      <ul>{studies.map((study, index) => <li key={study.id}>
        <span className="research-selection-letter" aria-hidden="true">{index === 0 ? 'A' : 'B'}</span>
        <span>{study.shortTitle}</span>
        <button type="button" aria-label={`Remove ${study.shortTitle} from comparison`} onClick={() => {
          onRemove(study.id);
          requestAnimationFrame(() => summary.current?.focus({ preventScroll: true }));
        }}><span aria-hidden="true">×</span></button>
      </li>)}</ul>
    </details>
    <div className="research-selection-actions">
      <button type="button" className="ob-button ob-button-primary" disabled={studies.length !== 2} onClick={onCompare}>Compare sources <span aria-hidden="true">↗</span></button>
      <button type="button" className="ob-text-link" onClick={onClear}>Clear selection</button>
    </div>
  </aside>;
}
