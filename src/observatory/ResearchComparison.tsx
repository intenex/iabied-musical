import { useId, useRef, useState } from 'react';
import { ResearchVisual } from './ResearchVisual.tsx';
import type { ResearchStudy } from './research/types.ts';
import { evidenceLabel } from './research-labels.ts';
import { comparisonSetting, comparisonTransfer, type ComparisonDestination } from './research-comparison-model.ts';
import './research-comparison.css';
import { ShutdownComparisonChallenge } from './ShutdownComparisonChallenge.tsx';
import { isShutdownComparison } from './shutdown-comparison-model.ts';

const lenses = [
  { key: 'question', title: 'Question', prompt: 'Are these sources trying to answer the same question?' },
  { key: 'method', title: 'Method', prompt: 'What changed, what was held fixed, and what was actually examined?' },
  { key: 'finding', title: 'Finding', prompt: 'What does each source establish or argue? Keep its scope attached.' },
  { key: 'limitation', title: 'Limit', prompt: 'Which conclusion would go beyond the evidence in each source?' },
] as const;

export function ResearchComparison({ studies }: { studies: ResearchStudy[] }) {
  // Reset the experiment when the selected pair changes. Comparison interactions
  // are ephemeral and never write to the learning store.
  return <ComparisonBench key={studies.map(study => study.id).join(':')} studies={studies}/>;
}

function ComparisonBench({ studies }: { studies: ResearchStudy[] }) {
  const [sourceIndex, setSourceIndex] = useState(0);
  const [destination, setDestination] = useState<ComparisonDestination>('own');
  const [lens, setLens] = useState<(typeof lenses)[number]['key']>('method');
  const [mechanismsOpen, setMechanismsOpen] = useState(false);
  const uid = useId();
  const transferRef = useRef<HTMLElement>(null);
  const destinationRefs = useRef<Partial<Record<ComparisonDestination, HTMLButtonElement | null>>>({});
  function chooseDestination(value: ComparisonDestination, moveFocus = false) {
    setDestination(value);
    requestAnimationFrame(() => {
      if (moveFocus) destinationRefs.current[value]?.focus({preventScroll:true});
      transferRef.current?.scrollIntoView({block:'start', behavior:'instant'});
    });
  }
  const pair = studies.slice(0, 2);
  const source = pair[sourceIndex] ?? pair[0];
  if (!source) return null;
  const other = pair[sourceIndex === 0 ? 1 : 0];
  const sourceLetter = sourceIndex === 0 ? 'A' : 'B';
  const otherLetter = sourceIndex === 0 ? 'B' : 'A';
  const targetLetter = destination === 'own' ? sourceLetter : destination === 'other' ? otherLetter : '∞';
  const transfer = comparisonTransfer(source, destination, other);
  const active = lenses.find(item => item.key === lens)!;
  const isOwn = transfer.kind === 'within';
  const shutdownPair = isShutdownComparison(studies.map(study => study.id));

  return <div className="ob-paired-research rcomp" aria-label="Evidence transfer bench">
    {shutdownPair ? <ShutdownComparisonChallenge/> : <>
    <fieldset className="rcomp-source-picker">
      <legend><span>1</span> Choose a source to examine</legend>
      <div className="rcomp-pair">{pair.map((study, index) => <div className={`rcomp-source ${sourceIndex === index ? 'is-selected' : ''}`} key={study.id} data-comparison-study={study.id}>
        <button type="button" aria-pressed={sourceIndex === index} onClick={() => setSourceIndex(index)}>
          <span className="rcomp-letter" aria-hidden="true">{index === 0 ? 'A' : 'B'}</span>
          <span><span className="rcomp-record-title">{study.shortTitle}</span><span className="rcomp-evidence-type">{study.year} · {evidenceLabel(study)}</span></span>
          <span className="rcomp-choice-mark" aria-hidden="true">{sourceIndex === index ? '●' : '○'}</span>
        </button>
        <div className="rcomp-source-links"><a href={study.source.url} target="_blank" rel="noreferrer">Original source ↗<span className="rcomp-sr">: {study.shortTitle}</span></a><a href={`#/research/${study.id}`}>Full research card →<span className="rcomp-sr">: {study.shortTitle}</span></a></div>
      </div>)}</div>
    </fieldset>

    <section className={`rcomp-transfer is-${transfer.kind}`} data-transfer-kind={transfer.kind} aria-label="What happens to the evidence connection" ref={transferRef}>
    <fieldset className="rcomp-destinations">
      <legend><span>2</span> Where would you apply it?</legend>
      <div role="group" aria-label="Where to apply the selected finding">
        <button type="button" ref={node => {destinationRefs.current.own = node;}} aria-pressed={destination === 'own'} onClick={() => chooseDestination('own')}><span aria-hidden="true">{sourceLetter} → {sourceLetter}</span>Its own setting</button>
        {other && <button type="button" ref={node => {destinationRefs.current.other = node;}} aria-pressed={destination === 'other'} onClick={() => chooseDestination('other')}><span aria-hidden="true">{sourceLetter} → {otherLetter}</span>The other setting</button>}
        <button type="button" ref={node => {destinationRefs.current.everywhere = node;}} aria-pressed={destination === 'everywhere'} onClick={() => chooseDestination('everywhere')}><span aria-hidden="true">{sourceLetter} → ∞</span>Everywhere</button>
      </div>
    </fieldset>


      <div className="rcomp-journey">
        <div className="rcomp-payload"><p className="rcomp-eyebrow">Takeaway from {sourceLetter}</p><p>{source.takeaway}</p><span className="rcomp-attached">Setting attached: {comparisonSetting(source)}</span></div>
        <div className="rcomp-connector" key={`${source.id}:${destination}`} aria-hidden="true">
          <svg viewBox="0 0 180 116" focusable="false"><path className="rcomp-route-track" d="M10 58H170"/>
            <path className="rcomp-route-lit" d={isOwn ? 'M10 58H166' : 'M10 58H61'}/>
            {!isOwn && <><path className="rcomp-route-unknown" d="M117 58H166"/><path className="rcomp-gap" d="m89 34 24 24-24 24-24-24Z"/><text x="89" y="65" textAnchor="middle">?</text></>}
            <path className="rcomp-arrow" d="m158 49 9 9-9 9"/>
            <circle className={`rcomp-traveller ${isOwn ? 'can-reach' : ''}`} cx="13" cy="58" r="6"/>
          </svg>
          <span>{isOwn ? 'Within this source’s scope' : 'Connecting evidence needed'}</span>
        </div>
        <div className="rcomp-target"><span className="rcomp-target-symbol" aria-hidden="true">{targetLetter}</span><p className="rcomp-eyebrow">Destination</p><p>{transfer.setting}</p><span className="rcomp-target-note">{isOwn ? 'Read with the source’s stated limits.' : destination === 'other' ? 'A different source, with its own evidence.' : 'A much wider claim than either source.'}</span></div>
      </div>
      <div className="rcomp-verdict" role="status" aria-live="polite" aria-atomic="true">
        <span className="rcomp-verdict-symbol" aria-hidden="true">{isOwn ? '↳' : '?'}</span>
        <div><h4>{transfer.heading}</h4><p>{transfer.explanation}</p></div>
        {(other || !isOwn) && <button type="button" className="rcomp-try" onClick={() => chooseDestination(isOwn ? 'other' : 'own', true)}>{isOwn ? `Try carrying ${sourceLetter} to ${otherLetter}` : 'Put the setting back'} <span aria-hidden="true">{isOwn ? '→' : '↩'}</span></button>}
      </div>
      {!isOwn && <div className="rcomp-boundary" key={`${source.id}:${destination}`}>
        <p className="rcomp-eyebrow">Read the boundary before making the leap</p>
        <p>{source.limitation}</p>
        {destination === 'other' && other && <details><summary>What does {otherLetter}’s own source report?</summary><p>{other.finding}</p><p className="rcomp-other-limit"><strong>Its limit:</strong> {other.limitation}</p></details>}
      </div>}
      <p className="rcomp-diagram-note">A map of the argument, not a simulation of either study. The gap means “not established here,” not “false.”</p>
    </section>
    </>}

    <details className="rcomp-depth"><summary>Compare the exact questions, methods, findings &amp; limits <span aria-hidden="true">+</span></summary>
      <div className="rcomp-depth-inner">
        <div className="ob-comparison-lenses" role="group" aria-label="Compare one research dimension at a time">{lenses.map((item,i)=><button type="button" key={item.key} aria-pressed={lens===item.key} onClick={()=>setLens(item.key)} aria-controls={`${uid}-evidence`}><span>0{i+1}</span>{item.title}</button>)}</div>
        <p className="ob-comparison-prompt" aria-live="polite">{active.prompt}</p>
        <div className="ob-comparison-columns" id={`${uid}-evidence`}>{pair.map((study,i)=><article className="ob-panel" key={study.id}><span className="ob-comparison-letter">{i===0?'A':'B'}</span><h3>{study.shortTitle}</h3><p className="ob-kicker">{study.year} · {evidenceLabel(study)}</p><dl><div><dt>{active.title}</dt><dd>{study[lens]}</dd></div></dl><div className="ob-comparison-sources"><a href={study.source.url} target="_blank" rel="noreferrer">Original source ↗</a><a href={`#/research/${study.id}`}>Full research card →</a></div></article>)}</div>
      </div>
    </details>
    <details className="ob-comparison-mechanisms rcomp-mechanisms" onToggle={event => setMechanismsOpen(event.currentTarget.open)}><summary>Open both visual mechanisms</summary>{mechanismsOpen && <><p>These illustrations explain different mechanisms. Their geometry is not a shared score or scale.</p><div>{pair.map(study=><section key={study.id}><h3>{study.shortTitle}</h3><ResearchVisual study={study}/></section>)}</div></>}</details>
    <div className="ob-comparison-reflect"><span aria-hidden="true">↳</span><p>What would have to stay true for one finding to travel to the other setting?</p><a href="#/notebook">Keep a private note →</a></div>
  </div>;
}
