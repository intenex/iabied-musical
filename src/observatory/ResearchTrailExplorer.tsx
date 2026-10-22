import { useId, type CSSProperties } from 'react';
import { READING_TRAILS, RESEARCH_CATEGORIES } from './research/index.ts';
import { evidenceLabel } from './research-labels.ts';
import { ResearchVisual } from './ResearchVisual.tsx';
import { chooseTrail, chooseTrailStudy, moveTrail, trailContext, TRAIL_LABELS, TRAIL_SIGNPOSTS, type TrailSelection } from './research-trail-model.ts';
import './research-trail.css';

function EvidenceGlyph({ kind }: { kind: string }) {
  return <svg viewBox="0 0 72 72" aria-hidden="true">
    {kind === 'gate' ? <><path d="M11 16h24v40H11M35 13v46M42 13v46M18 36h43m-8-8 8 8-8 8"/><path d="M49 15h12v42H49"/></>
      : kind === 'cluster' ? <><rect x="9" y="13" width="19" height="39" rx="3"/><rect x="43" y="13" width="19" height="39" rx="3"/><path d="M14 23h9M14 31h9M48 23h9M48 31h9M19 53v8h33v-8"/><circle cx="36" cy="34" r="5"/><path d="M36 39v12m0-5h6"/></>
      : kind === 'database' ? <><ellipse cx="36" cy="16" rx="22" ry="8"/><path d="M14 16v36c0 11 44 11 44 0V16M14 32c0 11 44 11 44 0"/><path d="m26 38 20 20m0-20L26 58"/></>
      : kind === 'documents' ? <><path d="M11 12h26v34H11ZM39 26h23v34H39M17 22h14M17 29h10M25 40h27m-6-6 6 6-6 6M45 52h11"/></>
      : kind === 'shop' ? <><path d="m12 25 5-13h38l5 13M15 29v32h42V29M12 25c0 9 12 9 12 0 0 9 12 9 12 0 0 9 12 9 12 0 0 9 12 9 12 0M24 38h24v13H24M33 51v10"/></>
      : kind === 'targets' ? <><circle cx="23" cy="25" r="13"/><circle cx="23" cy="25" r="5"/><circle cx="51" cy="48" r="13"/><circle cx="51" cy="48" r="5"/><path d="M13 59 35 38m-9 0h9v9M37 15h20"/></>
      : kind === 'trigger' ? <><rect x="11" y="14" width="50" height="20" rx="10"/><circle cx="23" cy="24" r="6"/><path d="M23 34v10H13v15M23 44h31v15M8 59h10m31 0h10M39 24h14"/></>
      : kind === 'context' ? <><path d="M9 13h29v24H21l-9 8v-8H9ZM37 39h26v21H51l-8 7v-7h-6M17 21h13M17 28h8M44 47h12M44 54h7"/></>
      : kind === 'key' ? <><circle cx="25" cy="27" r="14"/><circle cx="25" cy="27" r="5"/><path d="m35 37 24 24m-7-7 6-6m-14-2 6-6M10 52h17M10 59h10"/></>
      : kind === 'shield' ? <><path d="m36 9 23 10v19c0 13-23 25-23 25S13 51 13 38V19ZM23 35l9 9 18-20"/><path d="M8 19v20M64 19v20"/></>
      : kind === 'trace' ? <><path d="M11 15h35M11 24h27M11 33h22M11 42h16M11 51h21M35 48q14-20 29 0-15 20-29 0Z"/><circle cx="50" cy="48" r="4"/></>
      : kind === 'debate' ? <><path d="M7 11h24v21H19l-7 7v-7H7ZM41 11h24v21H53l-7 7v-7h-5M19 47l17 14 17-14M36 43v18"/><circle cx="36" cy="47" r="5"/></>
      : kind === 'mixed' ? <><path d="M12 13h48v46H12ZM12 36h48M28 13v46M44 13v46"/><circle cx="24" cy="30" r="11"/><circle cx="40" cy="30" r="11"/><path d="m20 48 8-8 8 8 8-8 8 8"/></>
      : kind === 'separate' ? <><circle cx="18" cy="21" r="11"/><circle cx="29" cy="21" r="11"/><path d="M44 21h17m-6-6 6 6-6 6M18 36v13M12 43l6 6 6-6"/><rect x="9" y="53" width="15" height="12" rx="2"/><rect x="31" y="53" width="15" height="12" rx="2"/><rect x="53" y="53" width="11" height="12" rx="2"/></>
      : kind === 'network' ? <><path d="m13 17 22 18 24-19M13 54l22-19 24 20M35 35v27M13 17v37"/>{[[13,17],[35,35],[59,16],[13,54],[59,55],[35,62]].map(([x,y])=><circle key={`${x}-${y}`} cx={x} cy={y} r="5"/>)}</>
      : kind === 'paths' ? <><path d="M9 36h13q7-23 17-23h23M22 36q7 23 17 23h23M22 36h40M55 7l7 6-7 6M55 30l7 6-7 6M55 53l7 6-7 6"/><circle cx="14" cy="36" r="4"/></>
      : kind === 'people' ? <><circle cx="22" cy="18" r="7"/><circle cx="50" cy="18" r="7"/><path d="M10 48V37c0-12 24-12 24 0v11M38 48V37c0-12 24-12 24 0v11M10 56h52M18 56v9M54 56v9M23 41h27"/></>
      : kind === 'open' ? <><path d="M23 31v-9a13 13 0 0 1 25-5M16 31h40v30H16Z"/><circle cx="36" cy="43" r="4"/><path d="M36 47v6M8 42H3M64 42h5M36 9V3"/></>
      : kind === 'policy' ? <><path d="m10 24 26-13 26 13ZM13 60h46M18 30v23M30 30v23M42 30v23M54 30v23"/></>
      : kind === 'review' ? <><path d="M36 22c-7-7-16-8-25-5v38c9-3 18-2 25 5 7-7 16-8 25-5V17c-9-3-18-2-25 5Zm0 0v38M18 27h10M18 35h10M44 27h10M44 35h10"/></>
      : <><rect x="13" y="14" width="45" height="45" rx="4"/>{[0,1,2].map(i=><g key={i}><path d={`m21 ${24+i*12} 3 3 5-6M35 ${24+i*12}h15`}/></g>)}</>}
  </svg>;
}

export function ResearchTrailExplorer({ selection, onSelect }: { selection: TrailSelection; onSelect: (selection: TrailSelection) => void }) {
  const { trail, studies, index, study, signpost } = trailContext(selection);
  const limit = selection.lens === 'limit';
  const uid = `rt-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const color = RESEARCH_CATEGORIES.find(category => category.id === study.category)!.color;
  return <section className="ob-research-trails rt-section">
    <details className="rt-explorer">
      <summary><div><span className="ob-kicker">Follow a question</span><h2>A route through <em>the evidence.</em></h2></div><span className="rt-summary-hint">Five short journeys <b aria-hidden="true">＋</b></span></summary>
      <div className="rt-content" data-research-trail={trail.id} style={{ '--rt-color': color } as CSSProperties}>
        <div className="rt-questions" role="group" aria-label="Choose a research journey">{READING_TRAILS.map(item => <button key={item.id} aria-pressed={item.id === trail.id} onClick={() => onSelect(chooseTrail(selection, item.id))}>{TRAIL_LABELS[item.id]}</button>)}</div>
        <header className="rt-heading"><h3>{trail.title}</h3><p>{trail.description}</p></header>
        <figure className={`rt-map ${limit ? 'is-limit' : ''}`}>
          <figcaption><span>Choose a source station</span><span>Reading order · separate evidence settings</span></figcaption>
          <ol className="rt-stations" style={{ '--rt-stations': studies.length } as CSSProperties}>{studies.map((item, i) => <li key={item.id} data-active={item.id === study.id}>
            <button aria-pressed={item.id === study.id} aria-label={`Inspect source ${i+1} of ${studies.length}: ${item.shortTitle}`} aria-controls={`${uid}-source`} onClick={() => onSelect(chooseTrailStudy(selection, item.id))}>
              <span className="rt-node"><EvidenceGlyph kind={TRAIL_SIGNPOSTS[item.id].diagram}/><span>{i+1}</span></span><strong>{TRAIL_SIGNPOSTS[item.id].cue}</strong><small>{evidenceLabel(item)}</small>
              <span className="rt-stop" aria-hidden="true">{limit ? '┴' : '·'}</span>
            </button>
          </li>)}</ol>
          <p className="rt-map-note">An editorial reading route, not a causal chain, timeline or scale of risk.</p>
        </figure>
        <div className="rt-lenses" role="group" aria-label="Read the selected source"><button aria-pressed={!limit} aria-controls={`${uid}-source`} onClick={() => onSelect({ ...selection, lens: 'finding' })}>What it shows</button><button aria-pressed={limit} aria-controls={`${uid}-source`} onClick={() => onSelect({ ...selection, lens: 'limit' })}>Where it stops <span aria-hidden="true">┴</span></button></div>
        <article className={`rt-source ${limit ? 'is-limit' : ''}`} id={`${uid}-source`} data-study-id={study.id}>
          <header><div><span className="rt-source-kind">{evidenceLabel(study)} · {study.year}</span><h4>{study.shortTitle}</h4></div><div className="rt-stepper"><button aria-label="Previous source in this journey" disabled={index === 0} onClick={() => onSelect(moveTrail(selection,-1))}>←</button><span>{index+1} / {studies.length}</span><button aria-label="Next source in this journey" disabled={index === studies.length-1} onClick={() => onSelect(moveTrail(selection,1))}>→</button></div></header>
          <div className="rt-scope-strip"><p><span>What was examined</span><strong>{signpost.setting}</strong></p><p className="rt-scope-stop"><span>What this does not settle</span><strong>{signpost.boundary}</strong></p></div>
          <p className="rt-summary" role="status">{signpost.summary}</p>
          <div className="rt-live-mechanism"><ResearchVisual study={study} compact/></div>
          {limit && <div className="rt-full-limit"><span>Keep this source’s full limit</span><p>{study.limitation}</p></div>}
          <details className="rt-method" key={`${study.id}-${selection.lens}`}><summary>Inspect the full question, method, finding &amp; limit</summary><dl><dt>Question</dt><dd>{study.question}</dd><dt>Method</dt><dd>{study.method}</dd><dt>Finding</dt><dd>{study.finding}</dd><dt>Limit</dt><dd>{study.limitation}</dd></dl></details>
          <footer><a className="ob-text-link rt-dossier-link" href={`#/research/${study.id}`}>Open the full dossier ↗</a><a className="rt-original" href={study.source.url} target="_blank" rel="noreferrer">Original source ↗</a></footer>
        </article>
      </div>
    </details>
  </section>;
}
