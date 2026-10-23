import { useId, type CSSProperties } from 'react';
import type { ResearchStudy } from './research/types.ts';
import { evidenceLandscape, RESEARCH_EVIDENCE_KINDS, type ResearchEvidenceKind } from './research-evidence-model.ts';
import './research-evidence-landscape.css';

export function ResearchEvidenceLandscape({ studies, evidence, filtered, onChoose }: {
  studies: ResearchStudy[]; evidence: string; filtered: boolean; onChoose: (kind: string) => void;
}) {
  const uid = `rel-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const landscape = evidenceLandscape(studies);
  const selectedId = evidence === 'incident' ? 'real-world-incident' : evidence;
  const selected = RESEARCH_EVIDENCE_KINDS[selectedId as ResearchEvidenceKind];
  return <details className="rel-landscape">
    <summary aria-describedby={`${uid}-summary`}>
      <span className="rel-title">How do we know?<small id={`${uid}-summary`}>{selected?.label ?? 'Explore the kinds of evidence'} · {landscape.total} {landscape.total === 1 ? 'record' : 'records'} before this filter</small></span>
      <span className="rel-overview" aria-hidden="true">{landscape.groups.map(group => <i key={group.id} style={{ flexGrow: group.count, background: group.color }} />)}</span>
      <b className="rel-disclosure" aria-hidden="true">＋</b>
    </summary>
    <div className="rel-content">
      <header><p>Choose a kind to filter the collection. Each record appears once; reported settings take priority over research methods.</p><button type="button" aria-pressed={evidence === 'all'} onClick={() => onChoose('all')}>All kinds <span>{landscape.total}</span></button></header>
      <div className="rel-groups">{landscape.groups.map(group => <section key={group.id} style={{ '--rel-color': group.color } as CSSProperties} aria-labelledby={`${uid}-${group.id}`}>
        <h3 id={`${uid}-${group.id}`}>{group.label}<span>{group.count}</span></h3>
        <div role="group" aria-label={group.label}>{group.kinds.map(kind => <button type="button" key={kind.id} aria-pressed={selectedId === kind.id} aria-controls={`${uid}-reading`} onClick={() => onChoose(kind.id)}>
          <span className="rel-kind"><span>{kind.label}</span><strong>{kind.count}</strong></span>
          <span className="rel-bar" aria-hidden="true"><i style={{ width: `${kind.barShare}%` }} /></span>
        </button>)}</div>
      </section>)}</div>
      <p id={`${uid}-reading`} className="rel-reading" role="status" aria-live="polite" aria-atomic="true">{selected ? <><strong>{selected.label}.</strong> {selected.meaning} <span>{selected.limit}</span></> : 'Choose a kind to see what its evidence can tell you, then read the matching records below.'}</p>
      <footer><p>{filtered ? 'Counts keep your search words, subject and finding filters.' : 'Counts describe this selected library.'} They ignore only the evidence-kind filter. Bars share one count scale; neither counts nor lengths measure frequency, risk or evidence strength.</p><a href="#research-results" onClick={event => { event.preventDefault(); const results = document.getElementById('research-results'); results?.focus({ preventScroll: true }); results?.scrollIntoView({ behavior: 'instant', block: 'start' }); }}>Read matching records ↓</a></footer>
    </div>
  </details>;
}
