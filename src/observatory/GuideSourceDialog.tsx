import {Component, Suspense, lazy, useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {ARGUMENT_CLAIMS, OBJECTIONS} from './content.ts';
import {getStudy} from './research/index.ts';
import {evidenceLabel} from './research-labels.ts';
import type {GuideSource} from './guide-stream.ts';

const SourceVisual = lazy(() => import('./SourcePeekVisual.tsx'));

class VisualBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<p>The visual couldn’t open. The source summary and original link are still available.</p>:this.props.children;}
}

/** A temporary source reader. Neither opening it nor closing it sends a request. */
export function GuideSourceDialog({source,busy,onClose,onStop}:{source:GuideSource;busy:boolean;onClose:()=>void;onStop:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null),closeButton=useRef<HTMLButtonElement>(null);
  const titleId=useId();
  const [visualOpen,setVisualOpen]=useState(false);
  const study=source.researchId?getStudy(source.researchId):undefined;
  const objection=source.objectionId?OBJECTIONS.find(item=>item.id===source.objectionId):undefined;
  const claim=source.claimId?ARGUMENT_CLAIMS.find(item=>item.id===source.claimId):undefined;
  const contextHref=study?`#/research/${encodeURIComponent(study.id)}`:objection?`#/objections/${encodeURIComponent(objection.id)}`:claim?`#/map/${encodeURIComponent(claim.id)}`:undefined;
  const links=study?[study.source,...(study.additionalSources??[])]:objection?.sources??claim?.sources??(source.url?.startsWith('https://')?[{label:'Original source',url:source.url}]:[]);
  useEffect(()=>{
    const element=dialog.current;
    const overflow=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';
    element?.showModal();
    closeButton.current?.focus({preventScroll:true});
    return()=>{element?.close();document.documentElement.style.overflow=overflow;};
  },[]);
  return <dialog className="ob-guide-source-dialog" ref={dialog} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onClose();}}>
    <header className="ob-guide-source-top"><span>Behind this citation</span><button ref={closeButton} type="button" onClick={onClose}>Close source <span aria-hidden="true">×</span></button></header>
    <div className="ob-guide-source-content">
      <p className="ob-kicker">{study?`${evidenceLabel(study)} · ${study.year}`:objection?'An objection to the book':claim?'A claim in the book’s argument':'Supplied source reference'}</p>
      <h2 id={titleId}>{study?.shortTitle??objection?.title??claim?.title??source.title}</h2>
      <p className="ob-guide-source-note">This source was supplied to the guide. A citation alone doesn’t verify the guide’s claim.</p>
      {source.locator&&<p className="ob-guide-source-locator">{source.locator}</p>}
      {study?<>
        <p className="ob-guide-source-lead">{study.takeaway}</p>
        <section><h3>What the source reports</h3><p>{study.finding}</p></section>
        <section className="ob-guide-source-limit"><h3>What it doesn’t establish</h3><p>{study.limitation}</p></section>
        <details className="ob-guide-source-visual" onToggle={event=>setVisualOpen(event.currentTarget.open)}><summary>Explore the visual explanation</summary>{visualOpen&&<div className="ob-source-peek"><div className="ob-source-peek-body"><VisualBoundary><Suspense fallback={<p role="status">Opening the visual explanation…</p>}><SourceVisual study={study}/></Suspense></VisualBoundary></div></div>}</details>
        <details><summary>How this result was obtained</summary><p>{study.method}</p><p className="ob-guide-source-note">{study.authors} · Source checked {study.reviewedOn}</p></details>
      </>:objection?<>
        <section><h3>The strongest objection</h3><p>{objection.steelman}</p></section>
        <details><summary>The reply</summary><p>{objection.reply}</p></details>
        <section className="ob-guide-source-limit"><h3>What remains uncertain</h3><p>{objection.uncertainty}</p></section>
      </>:claim?<>
        <p className="ob-guide-source-lead">{claim.summary}</p>
        <section><h3>The claim</h3><p>{claim.claim}</p></section>
        <section className="ob-guide-source-limit"><h3>What remains uncertain</h3><p>{claim.uncertainty}</p></section>
        <details><summary>What could change this argument?</summary><p>{claim.evidenceWouldChange}</p></details>
      </>:<p>There isn’t a local summary for this reference. Use its original link or locator to check the passage directly.</p>}
      <div className="ob-guide-source-links">
        {contextHref&&<a href={contextHref} target="_blank" rel="noopener noreferrer">Full context in a new tab ↗</a>}
        {links.filter(link=>link.url.startsWith('https://')).map(link=><a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗<span className="ob-sr-only"> (opens in a new tab)</span></a>)}
      </div>
    </div>
    <footer className="ob-guide-source-bottom"><span role="status">{busy?'The answer is still arriving.':'Your conversation is still here.'}</span>{busy&&<button type="button" onClick={()=>{onStop();closeButton.current?.focus({preventScroll:true});}}>Stop answering</button>}</footer>
  </dialog>;
}
