import { MonitorLab } from './MonitorLab.tsx';
import { ResearchComparison } from './ResearchComparison.tsx';
import { ResearchTrailExplorer } from './ResearchTrailExplorer.tsx';
import { INITIAL_TRAIL_SELECTION } from './research-trail-model.ts';
import { ResearchConnections, type ResearchConnectionsVisit } from './ResearchConnections.tsx';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { RESEARCH_CATEGORIES, RESEARCH_STUDIES, findStudies, getStudy, type ResearchStudy } from './research/index.ts';
import { ResearchVisual } from './ResearchVisual.tsx';
import './research.css';
import './research-search.css';
import {RESEARCH_SEARCH_PATHS,suggestedResearchPaths,type ResearchSearchPath} from './research-search-paths.ts';
import { evidenceLabel, evidenceExplanation, EVIDENCE_METHOD_LABELS } from './research-labels.ts';
import './research-settings.css';
import { ResearchChallenge } from './ResearchChallenge.tsx';
import { IncidentEntrance, INITIAL_INCIDENT_ENTRANCE } from './IncidentEntrance.tsx';
import { IncidentOverview } from './IncidentOverview.tsx';
import { IncidentPatterns } from './IncidentPatterns.tsx';
import type { IncidentPatternSelection } from './incident-pattern-content.ts';
import { ResearchBridge } from './ResearchBridge.tsx';
import { INFERENCE_INCIDENT, incidentInferenceHref, type IncidentInferenceContext } from './incident-inference-model.ts';

const signalNames={concern:'Evidence of a failure mode',progress:'Evidence of progress',mixed:'A mixed result',framework:'A framework for thinking'};
const depthNames={'full-paper':'Full paper','paper-sections':'Selected paper sections',abstract:'Abstract only','official-summary':'Official research summary','primary-report':'Primary incident / security report'};
export function ResearchRoom({initialId,incidentContext,questionId}:{initialId?:string;incidentContext?:IncidentInferenceContext;questionId?:string}) {
  const [category,setCategory]=useState('all'),[signal,setSignal]=useState('all'),[evidence,setEvidence]=useState('all'),[query,setQuery]=useState(''),[sort,setSort]=useState('editorial');
  const [comparison,setComparison]=useState<string[]>([]),[comparing,setComparing]=useState(false);
  const [visibleCount,setVisibleCount]=useState(12);
  const [searchPath,setSearchPath]=useState<string|undefined>();
  const [featured,setFeatured]=useState(INITIAL_INCIDENT_ENTRANCE);
  const [incidentPattern,setIncidentPattern]=useState<IncidentPatternSelection>({id:'containment',route:'reported'});
  const [trailSelection,setTrailSelection]=useState(INITIAL_TRAIL_SELECTION);
  const atlasVisit=useRef<ResearchConnectionsVisit | undefined>(undefined);
  useEffect(()=>{if(!initialId)atlasVisit.current=undefined;},[initialId]);
  useEffect(()=>setVisibleCount(12),[category,signal,evidence,query,sort]);
  const compareRef=useRef<HTMLElement>(null);
  const collectionRef=useRef<HTMLDivElement>(null);
  const previousRecord=useRef(initialId);
  const returnTarget=useRef<{id:string;area:'featured'|'patterns'|'trail'|'comparison'|'collection';trail?:string} | undefined>(undefined);
  useEffect(()=>{
    const returning=previousRecord.current&&!initialId;
    previousRecord.current=initialId;
    if(!returning)return;
    const frame=requestAnimationFrame(()=>{
      const root=collectionRef.current, target=returnTarget.current;
      const origin=target?.area==='featured'?root?.querySelector('.ob-incident-featured')
        :target?.area==='patterns'?root?.querySelector('.ip-patterns')
        :target?.area==='trail'?[...root?.querySelectorAll<HTMLElement>('[data-research-trail]')??[]].find(trail=>trail.dataset.researchTrail===target.trail)
        :target?.area==='comparison'?root?.querySelector('.ob-research-comparison')
        :root?.querySelector('.ob-research-grid');
      const destination=(target&&[...origin?.querySelectorAll<HTMLAnchorElement>('a[href]')??[]].find(link=>link.getAttribute('href')===`#/research/${target.id}`))
        ||root?.querySelector<HTMLElement>('#research-results');
      // A reading trail is a native disclosure; reopen its path before restoring
      // focus so the returning link is actually visible, not inside closed content.
      for(let parent=destination?.parentElement;parent&&parent!==root;parent=parent.parentElement){
        if(parent instanceof HTMLDetailsElement)parent.open=true;
      }
      destination?.focus({preventScroll:true});
      destination?.scrollIntoView({behavior:'instant',block:'start'});
    });
    return()=>cancelAnimationFrame(frame);
  },[initialId]);
  const study=initialId?getStudy(initialId):undefined;
  const questionPaths=suggestedResearchPaths(query);
  const chosenPath=RESEARCH_SEARCH_PATHS.find(path=>path.id===searchPath);
  const matches=findStudies({query,category,signal,evidence,sort});
  const first=chosenPath&&sort==='editorial'?matches.find(study=>study.id===chosenPath.startWith):undefined;
  const results=first?[first,...matches.filter(study=>study.id!==first.id)]:matches;
  const filterCount=Number(category!=='all')+Number(signal!=='all')+Number(evidence!=='all');
  function startFromQuestion(path:ResearchSearchPath){
    // A visible, deliberate starting point resets previous filters; it is not an AI answer.
    setQuery(path.query);setCategory(path.category??'all');setEvidence(path.evidence??'all');setSignal('all');setSort('editorial');setSearchPath(path.id);
    requestAnimationFrame(()=>{const result=document.getElementById('research-results');result?.focus({preventScroll:true});result?.scrollIntoView({block:'start',behavior:'instant'});});
  }
  function searchPaths(paths:readonly ResearchSearchPath[]){return <div className="ob-search-paths">{paths.map(path=><button key={path.id} type="button" onClick={()=>startFromQuestion(path)}><span><strong>{path.question}</strong><small>{path.detail} · starts a fresh search</small></span><b aria-hidden="true">↗</b></button>)}</div>;}
  function resetFilters(){setCategory('all');setSignal('all');setEvidence('all');setSearchPath(undefined);}
  function focusSearch(){requestAnimationFrame(()=>collectionRef.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus());}


  function toggleCompare(id:string){setComparison(old=>old.includes(id)?old.filter(x=>x!==id):old.length<2?[...old,id]:old);}
  function chooseField(id:string){setCategory(id);setSearchPath(undefined);requestAnimationFrame(()=>{const results=document.getElementById('research-results');results?.focus({preventScroll:true});results?.scrollIntoView({behavior:'instant',block:'start'});});}
  function showMore(all=false){setVisibleCount(all?results.length:visibleCount+12);requestAnimationFrame(()=>{const first=document.querySelectorAll<HTMLAnchorElement>('.ob-study-title')[visibleCount];first?.focus({preventScroll:true});first?.scrollIntoView({behavior:'instant',block:'start'});});}
  if(initialId==='connections')return <ResearchConnections visit={atlasVisit.current} onStudyVisit={visit=>{atlasVisit.current=visit;}} onBrowseCollection={()=>{atlasVisit.current=undefined;}}/>;
  if(study)return <StudyDossier key={`${study.id}:${incidentContext?.inference ?? ''}:${incidentContext?.evidence ?? ''}`} study={study} incidentContext={incidentContext} questionId={questionId}/>;
  return <div className="ob-research" ref={collectionRef} onClickCapture={event=>{
    const link=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href^="#/research/"]'):null;
    const id=link?.getAttribute('href')?.split('/').at(-1);
    if(!link||!id||!getStudy(id))return;
    const trail=link.closest<HTMLElement>('[data-research-trail]');
    returnTarget.current={id,area:trail?'trail':link.closest('.ip-patterns')?'patterns':link.closest('.ob-incident-featured')?'featured':link.closest('.ob-research-comparison')?'comparison':'collection',trail:trail?.dataset.researchTrail};
  }}>
    {initialId&&<p role="status" className="ob-research-notice">That study isn’t in this edition of the library. Explore the collection below.</p>}
    <section className="ob-research-hero ob-research-hero-play"><div><div className="ob-research-entryline"><p className="ob-kicker">The Evidence Observatory</p><span>{RESEARCH_STUDIES.length} source-backed records · papers, tests &amp; incidents</span></div><div className="ob-research-shortcuts"><a className="ob-text-link" href="#research-collection" onClick={e=>{e.preventDefault();const collection=document.getElementById('research-collection');collection?.scrollIntoView({behavior:'instant'});collection?.focus({preventScroll:true});}}>Go to the collection ↓</a><a className="ob-text-link ob-research-map-link" href="#/research/connections">Explore the connections →</a></div></div></section>
    <IncidentEntrance selection={featured} onSelect={setFeatured} onBrowse={()=>{setSearchPath(undefined);setEvidence('incident');setCategory('all');setSignal('all');setQuery('');requestAnimationFrame(()=>{document.getElementById('research-collection')?.scrollIntoView({behavior:'instant'});document.getElementById('research-collection')?.focus({preventScroll:true});});}}/><IncidentPatterns selection={incidentPattern} onSelect={setIncidentPattern}/><details className="ob-research-lab-disclosure"><summary>Try it yourself: can an AI judge miss a problem?</summary><MonitorLab/></details>
    <details className="ob-research-field-map"><summary>Explore the six research fields</summary><EvidenceInstrument category={category} onChoose={chooseField}/></details>
    <ResearchTrailExplorer selection={trailSelection} onSelect={setTrailSelection}/>
    <section id="research-collection" tabIndex={-1} className="ob-research-collection" aria-labelledby="ob-collection-title"><div className="ob-section-heading"><div><p className="ob-kicker">The living collection · edition 23 October 2026</p><h2 id="ob-collection-title">Open the <em>evidence.</em></h2></div><p>Curated for explanatory importance.<br/>A reading order, not a risk ranking.</p></div>
      <div className="ob-research-search-line"><label className="ob-research-search"><span>Search research & incidents</span><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setSearchPath(undefined);}} placeholder="Try Hugging Face, shutdown, deception…" /></label></div>
      {query.trim()&&questionPaths.length>0&&!chosenPath&&<section className="ob-search-suggestion" aria-label="Related research starting points"><p>{results.length?'Looking for the wider question?':'No exact text match? Try a research starting point.'}</p>{searchPaths(questionPaths)}</section>}
      {!chosenPath&&<details className="ob-question-search"><summary>Not sure what to search? Start with a question</summary><div>{searchPaths(RESEARCH_SEARCH_PATHS)}</div></details>}
      {chosenPath&&<div className="ob-search-choice"><p><strong>{chosenPath.question}</strong><span>{chosenPath.detail}. Start with the suggested record, then compare the others. They do not all reach the same conclusion.</span></p><button type="button" aria-label="Clear question starting point" onClick={()=>{setSearchPath(undefined);setQuery('');resetFilters();focusSearch();}}>×</button></div>}
      <details className="ob-search-refine"><summary>Refine results <span>{filterCount?`${filterCount} active ${filterCount===1?'filter':'filters'}`:'All subjects & evidence'} · {sort==='editorial'?'Key results':sort==='newest'?'Newest first':'Foundations first'} ＋</span></summary><div className="ob-research-controls"><label><span>What kind of result?</span><select value={signal} onChange={e=>{setSignal(e.target.value);setSearchPath(undefined);}}><option value="all">All findings</option><option value="concern">Failure modes</option><option value="progress">Progress</option><option value="mixed">Mixed results</option><option value="framework">Frameworks</option></select></label><label><span>Evidence type</span><select value={evidence} onChange={e=>{setEvidence(e.target.value);setSearchPath(undefined);}}><option value="all">All settings &amp; methods</option><optgroup label="Reported events"><option value="incident">Real-world incidents</option><option value="authorized-demonstration">Authorized security tests</option><option value="controlled-evaluation">Controlled trials</option></optgroup><optgroup label="Research methods">{(['experiment','benchmark','theory','review','policy'] as const).map(x=><option key={x} value={x}>{EVIDENCE_METHOD_LABELS[x]}</option>)}</optgroup></select></label><label><span>Reading order</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="editorial">Start with key results</option><option value="newest">Newest first</option><option value="oldest">Foundations first</option></select></label></div>
      <div className="ob-research-categories" role="group" aria-label="Research subject"><button aria-pressed={category==='all'} onClick={()=>{setCategory('all');setSearchPath(undefined);}}>All subjects</button>{RESEARCH_CATEGORIES.map(c=><button key={c.id} aria-pressed={category===c.id} onClick={()=>{setCategory(c.id);setSearchPath(undefined);}}><i style={{background:c.color}}/>{c.label}</button>)}</div>{filterCount>0&&<button type="button" className="ob-search-reset" onClick={()=>{resetFilters();requestAnimationFrame(()=>collectionRef.current?.querySelector<HTMLElement>('.ob-search-refine>summary')?.focus());}}>Clear filters · keep search words</button>}</details>
      <div id="research-results" tabIndex={-1} className="ob-research-count" role="status"><span>{category==='all'?'All subjects':RESEARCH_CATEGORIES.find(item=>item.id===category)?.label} · {results.length} of {RESEARCH_STUDIES.length} records · {Math.min(visibleCount,results.length)} shown</span><span>Choose two to compare methods &amp; limits</span></div>
      {!results.length&&<div className="ob-panel"><h3>No records match these filters.</h3><button className="ob-button" onClick={()=>{setQuery('');setCategory('all');setSignal('all');setEvidence('all');setSearchPath(undefined);focusSearch();}}>Reset search &amp; filters</button></div>}
      <div className="ob-research-grid">{results.slice(0,visibleCount).map(s=><StudyCard key={s.id} study={s} selected={comparison.includes(s.id)} disabled={comparison.length===2&&!comparison.includes(s.id)} onCompare={()=>toggleCompare(s.id)}/>)}</div>
    {visibleCount<results.length&&<div className="ob-research-more"><button className="ob-button" onClick={()=>showMore()}>Show {Math.min(12,results.length-visibleCount)} more records ↓</button><button className="ob-text-link" onClick={()=>showMore(true)}>Show all {results.length} matching records</button></div>}
    </section>
    {comparison.length>0&&<div className="ob-compare-dock"><div><span className="ob-kicker">Put the methods side by side</span><strong>{comparison.length} / 2 selected</strong></div><button className="ob-button ob-button-primary" disabled={comparison.length!==2} onClick={()=>{setComparing(true);setTimeout(()=>{compareRef.current?.scrollIntoView({behavior:'instant'});compareRef.current?.focus({preventScroll:true});},0);}}>Compare studies ↗</button><button className="ob-text-link" onClick={()=>{setComparison([]);setComparing(false);}}>Clear</button></div>}
    {comparing&&comparison.length===2&&<section className="ob-research-comparison" ref={compareRef} tabIndex={-1}><header className="ob-compare-entry"><h2>Can this finding travel?</h2><p>Choose a source, then try applying its finding to a different setting.</p></header><ResearchComparison studies={comparison.map(id=>getStudy(id)).filter((s):s is ResearchStudy=>!!s)}/></section>}
    <section className="ob-research-method ob-panel"><p className="ob-kicker">How to read this collection</p><h2>What does each<br/><em>source show?</em></h2><div className="ob-research-reading-notes"><p><strong>Start with the setting.</strong> A real incident affected people or systems. An authorized security test demonstrates a weakness with permission. A controlled trial is a deliberately bounded test.</p><p><strong>Keep the result in its setting.</strong> “Progress” means a method helped in that test. A “failure mode” is a way something went wrong. Neither tells us exactly what a future AI will do.</p><p><strong>Check how we know.</strong> Every card links to its source and says how much was reviewed. Illustrations explain the idea; only explicitly labeled measurements are research data.</p></div><details className="ob-research-selection-note"><summary>How we choose and order the records</summary><p>This is a selected library, not a complete review of AI safety. We put records first when they help explain the questions in this companion. The order is not a danger score, citation ranking or scientific consensus. Sources may change after this edition.</p></details><a className="ob-text-link" href="#/sources">Book, sources &amp; editorial method →</a></section>
  </div>;
}

function StudyCard({study:s,selected,disabled,onCompare}:{study:ResearchStudy;selected:boolean;disabled:boolean;onCompare:()=>void}) {
  const category=RESEARCH_CATEGORIES.find(c=>c.id===s.category)!;
  return <article className={`ob-study-card signal-${s.signal}`} style={{'--study-color':category.color} as CSSProperties}><div className="ob-study-meta"><span>{category.label}</span><span>{s.year}</span></div><a href={`#/research/${s.id}`} className="ob-study-title"><h3>{s.shortTitle}</h3><span aria-hidden="true">↗</span></a><p className="ob-study-setting" data-setting={s.incident?.classification??s.evidence}>{evidenceLabel(s)}</p><p className="ob-study-takeaway">{s.takeaway}</p><details className="ob-study-preview"><summary>Open visual summary &amp; evidence limit <span aria-hidden="true">+</span></summary><p className="ob-study-setting-explanation">{evidenceExplanation(s)}</p><ResearchVisual study={s} compact/><div className="ob-study-limit"><span>Read with this limit</span><p>{s.limitation}</p></div></details><div className="ob-study-bottom"><span className={`ob-signal ${s.signal}`}>{signalNames[s.signal]}</span><span>{depthNames[s.readingDepth]}</span></div><div className="ob-study-actions"><a href={s.source.url} target="_blank" rel="noreferrer">Original source ↗</a><button aria-pressed={selected} aria-label={`${selected?'Remove':'Compare'} ${s.shortTitle}`} disabled={disabled} onClick={onCompare}>{selected?'✓ Selected':'+ Compare'}</button></div></article>;
}

function EvidenceInstrument({category,onChoose}:{category:string;onChoose:(id:string)=>void}) {
  return <div className="ob-evidence-instrument"><div className="ob-instrument-label"><span>FIELD MAP / 06 DOMAINS</span><span>SELECT A LENS</span></div><svg viewBox="0 0 500 390" role="img" aria-label="Six fields of AI safety research arranged around a central observatory. Positions are illustrative, not measurements."><defs><radialGradient id="research-glow"><stop stopColor="#98d8c7" stopOpacity=".14"/><stop offset="1" stopColor="#98d8c7" stopOpacity="0"/></radialGradient></defs><circle cx="250" cy="195" r="190" fill="url(#research-glow)"/><g fill="none" stroke="#33444a"><circle cx="250" cy="195" r="156"/><circle cx="250" cy="195" r="112" strokeDasharray="2 7"/><circle cx="250" cy="195" r="60"/>{Array.from({length:48},(_,i)=>{const a=i*Math.PI/24;return <line key={i} x1={250+164*Math.cos(a)} y1={195+164*Math.sin(a)} x2={250+(i%4?167:173)*Math.cos(a)} y2={195+(i%4?167:173)*Math.sin(a)}/>;})}</g>{RESEARCH_CATEGORIES.map((c,i)=>{const a=(i*60-90)*Math.PI/180,x=250+138*Math.cos(a),y=195+138*Math.sin(a),active=category==='all'||category===c.id,count=RESEARCH_STUDIES.filter(s=>s.category===c.id).length;return <g key={c.id} opacity={active?1:.25}><path d={`M250 195 Q${250+60*Math.cos(a+.6)} ${195+60*Math.sin(a+.6)} ${x} ${y}`} fill="none" stroke={c.color} strokeOpacity=".5"/><circle cx={x} cy={y} r="28" fill="#101d24" stroke={c.color}/><text x={x} y={y+5} textAnchor="middle" fill={c.color} fontSize="16" fontFamily="monospace">{String(count).padStart(2,'0')}</text>{Array.from({length:count},(_,n)=>{const t=n/count*Math.PI*2;return <circle key={n} cx={x+36*Math.cos(t)} cy={y+36*Math.sin(t)} r="1.7" fill={c.color}/>;})}</g>;})}<circle cx="250" cy="195" r="48" fill="#0c171d" stroke="#c2d3ca" strokeOpacity=".4"/><text x="250" y="197" textAnchor="middle" fill="#f0e9da" fontSize="31" fontFamily="Georgia">{RESEARCH_STUDIES.length}</text><text x="250" y="214" textAnchor="middle" fill="#8fa5a7" fontSize="7" fontFamily="monospace" letterSpacing="2">RECORDS</text></svg><div className="ob-instrument-domains">{RESEARCH_CATEGORIES.map((c,i)=><button key={c.id} aria-pressed={category===c.id} onClick={()=>onChoose(category===c.id?'all':c.id)}><span style={{color:c.color}}>0{i+1}</span>{c.label}</button>)}</div><p className="ob-small ob-muted">A map of this collection. Layout is illustrative.</p></div>;
}

function StudyDossier({study:s,incidentContext,questionId}:{study:ResearchStudy;incidentContext?:IncidentInferenceContext;questionId?:string}) {
  const [activeIncident,setActiveIncident]=useState<IncidentInferenceContext>(incidentContext ?? {incident:INFERENCE_INCIDENT,inference:'bounded',evidence:'adaptation'});
  const isInferenceIncident=s.id===INFERENCE_INCIDENT;
  const category=RESEARCH_CATEGORIES.find(c=>c.id===s.category)!;
  const reasoning = ['theory','policy','review'].includes(s.evidence);
  const related=[...new Set([...(s.relatedIds??[]),...RESEARCH_STUDIES.filter(r=>r.category===s.category&&r.id!==s.id).map(r=>r.id)])].map(getStudy).filter((v):v is ResearchStudy=>!!v).slice(0,4);
  return <article className="ob-dossier" style={{'--study-color':category.color} as CSSProperties}><a href="#/research" className="ob-text-link">← The research collection</a><header><p className="ob-kicker">{category.label} / {s.year} / {evidenceLabel(s)}</p><h1>{s.shortTitle}</h1><p className="ob-dossier-takeaway">{s.takeaway}</p><div className="ob-dossier-byline"><span>{s.authors}</span><span className={`ob-signal ${s.signal}`}>{signalNames[s.signal]}</span></div></header><IncidentOverview study={s}/><div className="ob-dossier-grid"><div><ResearchVisual study={s}/><section className="ob-dossier-finding"><p className="ob-kicker">{s.incident?'What was observed':reasoning?'What the source says':'What the researchers found'}</p><h2>{reasoning?<>What does it <em>say?</em></>:<>What <em>happened?</em></>}</h2><p>{s.finding}</p></section><section className="ob-dossier-limit"><p className="ob-kicker">Where the evidence stops</p><h2>What doesn’t<br/><em>this tell us?</em></h2><p>{s.limitation}</p></section></div><aside><section className="ob-panel"><p className="ob-kicker">{s.incident?'The facts behind the headline':reasoning?'The reasoning behind the headline':'The experiment behind the headline'}</p><dl><dt>Question</dt><dd>{s.question}</dd><dt>Method</dt><dd>{s.method}</dd><dt>Why it matters here</dt><dd>{s.whyItMatters}</dd></dl></section><section className="ob-panel ob-original"><p className="ob-kicker">Go to the source</p><h3>{s.title}</h3><a className="ob-button ob-button-primary" href={s.source.url} target="_blank" rel="noreferrer">Read the original ↗</a><p>{s.source.label}</p>{s.additionalSources?.map(link=><a className="ob-text-link" key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}<div className="ob-source-depth"><span>Summary based on</span><strong>{depthNames[s.readingDepth]}</strong><span>Source checked {s.reviewedOn}</span></div></section></aside></div><ResearchChallenge study={s} questionId={questionId}/>{isInferenceIncident&&<div className="ii-dossier-entry"><ResearchBridge connection={{kind:'premise-relevance',studyId:INFERENCE_INCIDENT,claimId:'agency'}} incidentContext={activeIncident} onIncidentContextChange={setActiveIncident}/></div>}<section className="ob-dossier-connections"><div><p className="ob-kicker">Where it enters the argument</p><h2>One result.<br/><em>Several questions.</em></h2><p>A research finding can inform a premise without establishing the book’s whole conclusion.</p></div><ul>{s.claimIds.map(id=>ARGUMENT_CLAIMS.find(c=>c.id===id)).filter(Boolean).map(c=><li key={c!.id}><a href={isInferenceIncident&&c!.id==='agency'?incidentInferenceHref(`#/map/${c!.id}`,activeIncident):`#/map/${c!.id}`}>{c!.title}<span>Inspect the premise →</span></a></li>)}</ul></section><section className="ob-dossier-next"><p className="ob-kicker">Follow the thread</p><div>{related.map(r=><a className="ob-panel" key={r.id} href={`#/research/${r.id}`}><span className="ob-small ob-muted">{r.year} · {evidenceLabel(r)}</span><h3>{r.shortTitle}</h3><p>{r.takeaway}</p><span className="ob-text-link">Inspect this result →</span></a>)}</div></section></article>;
}
