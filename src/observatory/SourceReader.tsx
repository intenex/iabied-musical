import {Component, Suspense, lazy, useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {creditOf} from './research/credits.ts';
import {ARGUMENT_CLAIMS, OBJECTIONS} from './content.ts';
import {getStudy} from './research/index.ts';
import {evidenceLabel, READING_DEPTH_LABELS, READING_DEPTH_EXPLANATIONS} from './research-labels.ts';
import type {GuideSource} from './guide-stream.ts';
import './source-reader.css';

const SourceVisual = lazy(() => import('./SourcePeekVisual.tsx'));

class VisualBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<p>The visual couldn’t open. The source summary and original link are still available.</p>:this.props.children;}
}

/** A temporary source reader. Opening it never calls an AI provider or saves a draft. */
export function SourceReader({source,onClose,notice,status,heading='Behind this source',action}:{source:GuideSource;onClose:()=>void;notice:string;status:string;heading?:string;action?:{label:string;onClick:()=>void}}) {
  const dialog=useRef<HTMLDialogElement>(null),closeButton=useRef<HTMLButtonElement>(null);
  const overview=useRef<HTMLDivElement>(null),visual=useRef<HTMLDetailsElement>(null),sourceLinks=useRef<HTMLDivElement>(null);
  const jumpFrame=useRef(0);
  const titleId=useId();
  const [visualOpen,setVisualOpen]=useState(false);
  const study=source.researchId?getStudy(source.researchId):undefined;
  const objection=source.objectionId?OBJECTIONS.find(item=>item.id===source.objectionId):undefined;
  const claim=source.claimId?ARGUMENT_CLAIMS.find(item=>item.id===source.claimId):undefined;
  const contextHref=study?`#/research/${encodeURIComponent(study.id)}`:objection?`#/objections/${encodeURIComponent(objection.id)}`:claim?`#/map/${encodeURIComponent(claim.id)}`:undefined;
  const links=study?[study.source,...(study.additionalSources??[])]:objection?.sources??claim?.sources??(source.url?.startsWith('https://')?[{label:'Original source',url:source.url}]:[]);
  const bookLocators=study?[]:objection?.locators??claim?.locators??[];
  const hasBookBackground=links.some(link=>link.url.startsWith('https://ifanyonebuildsit.com/'));
  useEffect(()=>{
    const element=dialog.current;
    const overflow=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';
    element?.showModal();
    closeButton.current?.focus({preventScroll:true});
    return()=>{cancelAnimationFrame(jumpFrame.current);element?.close();document.documentElement.style.overflow=overflow;};
  },[]);
  function reveal(section:'summary'|'visual'|'sources') {
    cancelAnimationFrame(jumpFrame.current);
    if(section==='visual'&&visual.current){visual.current.open=true;setVisualOpen(true);}
    // Keep the originating room and its draft mounted; move only this reader.
    jumpFrame.current=requestAnimationFrame(()=>{
      const target=section==='visual'?visual.current:section==='sources'?sourceLinks.current:overview.current;
      target?.scrollIntoView({block:'start',behavior:'instant'});
      const focus=section==='visual'?visual.current?.querySelector('summary'):section==='sources'?sourceLinks.current?.querySelector('a'):overview.current;
      focus?.focus({preventScroll:true});
    });
  }
  return <dialog className="ob-guide-source-dialog" ref={dialog} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onClose();}}>
    <header className="ob-guide-source-top"><div className="ob-guide-source-heading"><span>{heading}</span><button ref={closeButton} type="button" onClick={onClose}>Close source <span aria-hidden="true">×</span></button></div>
      <nav className="ob-guide-source-jumps" aria-label="Move around this source"><button type="button" onClick={()=>reveal('summary')}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5h12M4 10h12M4 15h7"/></svg>In brief</button>{study&&<button type="button" onClick={()=>reveal('visual')}><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="4" cy="10" r="2"/><circle cx="16" cy="4" r="2"/><circle cx="16" cy="16" r="2"/><path d="m6 9 8-4M6 11l8 4"/></svg>Visual</button>}<button type="button" onClick={()=>reveal('sources')}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h7l3 3v11H5ZM11 3v4h4M8 10h4M8 13h4"/></svg>Sources</button></nav>
    </header>
    <div className="ob-guide-source-content">
      <div className="ob-guide-source-overview" ref={overview} tabIndex={-1}><p className="ob-kicker">{study?`${evidenceLabel(study)} · ${study.year}`:objection?'An objection to the book':claim?'A claim in the book’s argument':'Supplied source reference'}</p>
      <h2 id={titleId}>{study?.shortTitle??objection?.title??claim?.title??source.title}</h2>
      </div>
      {source.locator&&<p className="ob-guide-source-locator">{source.locator}</p>}
      {bookLocators.length>0&&<details className="ob-guide-book-locations"><summary>Find this in the book</summary><p className="ob-guide-source-note">Use these chapter titles and topics to find the passages in your copy. The explanations here are our summaries.</p><ul>{bookLocators.map(locator=><li key={`${locator.chapter}:${locator.section??''}`}><strong>{locator.chapter}</strong>{locator.section&&<span>{locator.section}</span>}</li>)}</ul></details>}
      {study?<>
        <p className="ob-guide-source-lead">{study.takeaway}</p>
        <p className="ob-guide-source-provenance"><span>Summary based on <strong>{READING_DEPTH_LABELS[study.readingDepth]}</strong></span><span>Source checked {study.reviewedOn}</span></p>
        <section><h3>What the source reports</h3><p>{study.finding}</p></section>
        <section className="ob-guide-source-limit"><h3>What it doesn’t establish</h3><p>{study.limitation}</p></section>
        <details ref={visual} className="ob-guide-source-visual" onToggle={event=>setVisualOpen(event.currentTarget.open)}><summary>Explore the visual explanation</summary>{visualOpen&&<div className="ob-source-peek"><div className="ob-source-peek-body"><VisualBoundary><Suspense fallback={<p role="status">Opening the visual explanation…</p>}><SourceVisual study={study} contextInNewTab/></Suspense></VisualBoundary></div></div>}</details>
        <details><summary>How this result was obtained</summary><p>{study.method}</p><p className="ob-guide-source-note">{creditOf(study)}</p></details>
      </>:objection?<>
        <section><h3>The strongest objection</h3><p>{objection.steelman}</p></section>
        <details><summary>The reply</summary><p>{objection.reply}</p></details>
        <section className="ob-guide-source-limit"><h3>What remains uncertain</h3><p>{objection.uncertainty}</p></section>
      </>:claim?<>
        <p className="ob-guide-source-lead">{claim.summary}</p>
        <section><h3>The claim</h3><p>{claim.claim}</p></section>
        <details className="ob-guide-claim-reasoning"><summary>How this claim is argued</summary><h3>The steps behind it</h3><ol>{claim.premises.map(premise=><li key={premise}>{premise}</li>)}</ol><h3>A challenge to those steps</h3><p>{claim.challenge}</p></details>
        <section className="ob-guide-source-limit"><h3>What remains uncertain</h3><p>{claim.uncertainty}</p></section>
        <details><summary>What could change this argument?</summary><p>{claim.evidenceWouldChange}</p></details>
      </>:<p>There isn’t a local summary for this reference. Use its original link or locator to check the passage directly.</p>}
      <div className="ob-guide-source-links" ref={sourceLinks}><h3>Check the original sources</h3>
        {study&&<p className="ob-guide-source-note">{READING_DEPTH_EXPLANATIONS[study.readingDepth]}</p>}
        {hasBookBackground&&<p className="ob-guide-source-note">The authors’ book website offers public background and references. These links do not open the full chapter text.{bookLocators.length>0?' Use “Find this in the book” above to locate passages in your copy.':''}</p>}
        {links.filter(link=>link.url.startsWith('https://')).map(link=><a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗<span className="ob-sr-only"> (opens in a new tab)</span></a>)}
        {contextHref&&<a href={contextHref} target="_blank" rel="noopener noreferrer">Full context in a new tab ↗</a>}
      </div>
      <p className="ob-guide-source-note ob-guide-source-place">{notice}</p>
    </div>
    <footer className="ob-guide-source-bottom"><span role="status">{status}</span>{action&&<button type="button" onClick={()=>{action.onClick();closeButton.current?.focus({preventScroll:true});}}>{action.label}</button>}</footer>
  </dialog>;
}
