import { MonitorLab } from './MonitorLab.tsx';
import {creditOf} from './research/credits.ts';
import { ResearchComparison } from './ResearchComparison.tsx';
import { isShutdownComparison, SHUTDOWN_COMPARISON_IDS } from './shutdown-comparison-model.ts';
import { ResearchSelection } from './ResearchSelection.tsx';
import { ResearchEvidenceLandscape } from './ResearchEvidenceLandscape.tsx';
import { ResearchTrailExplorer } from './ResearchTrailExplorer.tsx';
import { INITIAL_TRAIL_SELECTION } from './research-trail-model.ts';
import { ResearchConnections, type ResearchConnectionsVisit } from './ResearchConnections.tsx';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { RESEARCH_CATEGORIES, RESEARCH_STUDIES, findStudies, getStudy, type ResearchStudy } from './research/index.ts';
import { ResearchVisual } from './ResearchVisual.tsx';
import './research.css';
import './research-search.css';
import './research-collection.css';
import {RESEARCH_SEARCH_PATHS,suggestedResearchPaths,type ResearchSearchPath} from './research-search-paths.ts';
import { evidenceLabel, evidenceExplanation, EVIDENCE_METHOD_LABELS, READING_DEPTH_LABELS as depthNames } from './research-labels.ts';
import './research-settings.css';
import { ResearchChallenge } from './ResearchChallenge.tsx';
import { IncidentEntrance, INITIAL_INCIDENT_ENTRANCE } from './IncidentEntrance.tsx';
import { IncidentOverview } from './IncidentOverview.tsx';
import { IncidentPatterns } from './IncidentPatterns.tsx';
import type { IncidentPatternSelection } from './incident-pattern-content.ts';
import { ResearchBridge } from './ResearchBridge.tsx';
import { INFERENCE_INCIDENT, incidentInferenceHref, type IncidentInferenceContext } from './incident-inference-model.ts';
import { ResearchStartingPoints, INITIAL_RESEARCH_STARTING_POINT } from './ResearchStartingPoints.tsx';

const signalNames={concern:'Evidence of a failure mode',progress:'Evidence of progress',mixed:'A mixed result',framework:'A framework for thinking'};
export function ResearchRoom({initialId,incidentContext,questionId}:{initialId?:string;incidentContext?:IncidentInferenceContext;questionId?:string}) {
  const [category,setCategory]=useState('all'),[signal,setSignal]=useState('all'),[evidence,setEvidence]=useState('all'),[query,setQuery]=useState(''),[sort,setSort]=useState('editorial');
  const [comparison,setComparison]=useState<string[]>([]),[comparing,setComparing]=useState(false);
  const [visibleCount,setVisibleCount]=useState(12);
  const [searchPath,setSearchPath]=useState<string|undefined>();
  const [featured,setFeatured]=useState(INITIAL_INCIDENT_ENTRANCE);
  const [startingPoint,setStartingPoint]=useState(INITIAL_RESEARCH_STARTING_POINT);
  const [incidentPattern,setIncidentPattern]=useState<IncidentPatternSelection>({id:'containment',route:'reported'});
  const [trailSelection,setTrailSelection]=useState(INITIAL_TRAIL_SELECTION);
  const atlasVisit=useRef<ResearchConnectionsVisit | undefined>(undefined);
  useEffect(()=>{if(!initialId)atlasVisit.current=undefined;},[initialId]);
  useEffect(()=>setVisibleCount(12),[category,signal,evidence,query,sort]);
  const compareRef=useRef<HTMLElement>(null);
  const collectionRef=useRef<HTMLDivElement>(null);
  const previousRecord=useRef(initialId);
  const returnTarget=useRef<{id:string;area:'starting'|'featured'|'patterns'|'trail'|'comparison'|'collection';trail?:string} | undefined>(undefined);
  useEffect(()=>{
    const returning=previousRecord.current&&!initialId;
    previousRecord.current=initialId;
    if(!returning)return;
    const frame=requestAnimationFrame(()=>{
      const root=collectionRef.current, target=returnTarget.current;
      const origin=target?.area==='starting'?root?.querySelector('.rsp-starting-points')
        :target?.area==='featured'?root?.querySelector('.ob-incident-featured')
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
  const subjectMatches=findStudies({query,signal,evidence});
  const evidenceMatches=findStudies({query,category,signal});
  const first=chosenPath&&sort==='editorial'?matches.find(study=>study.id===chosenPath.startWith):undefined;
  const results=first?[first,...matches.filter(study=>study.id!==first.id)]:matches;
  const filterCount=Number(category!=='all')+Number(signal!=='all')+Number(evidence!=='all');
  function startFromQuestion(path:ResearchSearchPath){
    // A visible, deliberate starting point resets previous filters; it is not an AI answer.
    setQuery(path.query);setCategory(path.category??'all');setEvidence(path.evidence==='incident'?'real-world-incident':path.evidence??'all');setSignal('all');setSort('editorial');setSearchPath(path.id);
    requestAnimationFrame(()=>{const result=document.getElementById('research-results');result?.focus({preventScroll:true});result?.scrollIntoView({block:'start',behavior:'instant'});});
  }
  function searchPaths(paths:readonly ResearchSearchPath[]){return <div className="ob-search-paths">{paths.map(path=><button key={path.id} type="button" onClick={()=>startFromQuestion(path)}><span><strong>{path.question}</strong><small>{path.detail} · starts a fresh search</small></span><b aria-hidden="true">↗</b></button>)}</div>;}
  function resetFilters(){setCategory('all');setSignal('all');setEvidence('all');setSearchPath(undefined);}
  function focusSearch(){requestAnimationFrame(()=>collectionRef.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus());}


  function openShutdownComparison(){setComparison([...SHUTDOWN_COMPARISON_IDS]);setComparing(true);requestAnimationFrame(()=>{compareRef.current?.scrollIntoView({behavior:'instant',block:'start'});compareRef.current?.focus({preventScroll:true});});}
  function toggleCompare(id:string){setComparing(false);setComparison(old=>old.includes(id)?old.filter(x=>x!==id):old.length<2?[...old,id]:old);}
  function chooseField(id:string){setCategory(id);setSearchPath(undefined);}
  function showMore(all=false){setVisibleCount(all?results.length:visibleCount+12);requestAnimationFrame(()=>{const first=document.querySelectorAll<HTMLAnchorElement>('.ob-study-title')[visibleCount];first?.focus({preventScroll:true});first?.scrollIntoView({behavior:'instant',block:'start'});});}
  if(initialId==='connections')return <ResearchConnections visit={atlasVisit.current} onStudyVisit={visit=>{atlasVisit.current=visit;}} onBrowseCollection={()=>{atlasVisit.current=undefined;}}/>;
  if(study)return <StudyDossier key={`${study.id}:${incidentContext?.inference ?? ''}:${incidentContext?.evidence ?? ''}`} study={study} incidentContext={incidentContext} questionId={questionId}/>;
  return <div className="ob-research" ref={collectionRef} onClickCapture={event=>{
    const link=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href^="#/research/"]'):null;
    const id=link?.getAttribute('href')?.split('/').at(-1);
    if(!link||!id||!getStudy(id))return;
    const trail=link.closest<HTMLElement>('[data-research-trail]');
    returnTarget.current={id,area:link.closest('.rsp-starting-points')?'starting':trail?'trail':link.closest('.ip-patterns')?'patterns':link.closest('.ob-incident-featured')?'featured':link.closest('.ob-research-comparison')?'comparison':'collection',trail:trail?.dataset.researchTrail};
  }}>
    {initialId&&<p role="status" className="ob-research-notice">That study isn’t in this edition of the library. Explore the collection below.</p>}
    <section className="ob-research-hero ob-research-hero-play"><div><div className="ob-research-entryline"><p className="ob-kicker">The Evidence Observatory</p><span>{RESEARCH_STUDIES.length} source-backed records · papers, tests &amp; incidents</span></div></div></section>
    <ResearchStartingPoints selection={startingPoint} onSelect={setStartingPoint}/>
    {startingPoint==='stop'&&<aside className="scc-curated" aria-label="Compare two shutdown studies"><div><p className="scc-curated-label">Take the next step · experiment × math</p><h2>What do two shutdown studies show?</h2><p>Test four claims. See where script access and human choice change the answer.</p></div><button type="button" onClick={openShutdownComparison}>Compare the two studies →</button></aside>}
    <div className="ob-research-shortcuts"><a className="ob-text-link" href="#research-collection" onClick={e=>{e.preventDefault();const collection=document.getElementById('research-collection');collection?.scrollIntoView({behavior:'instant'});collection?.focus({preventScroll:true});}}>Go to the collection ↓</a><a className="ob-text-link ob-research-map-link" href="#/research/connections">Explore the connections →</a></div>
    <IncidentEntrance selection={featured} onSelect={setFeatured} onBrowse={()=>{setSearchPath(undefined);setEvidence('real-world-incident');setCategory('all');setSignal('all');setQuery('');requestAnimationFrame(()=>{document.getElementById('research-collection')?.scrollIntoView({behavior:'instant'});document.getElementById('research-collection')?.focus({preventScroll:true});});}}/><IncidentPatterns selection={incidentPattern} onSelect={setIncidentPattern}/><details className="ob-research-lab-disclosure"><summary>Try it yourself: can an AI judge miss a problem?</summary><MonitorLab/></details>
    <ResearchTrailExplorer selection={trailSelection} onSelect={setTrailSelection}/>
    <section id="research-collection" tabIndex={-1} className="ob-research-collection" aria-labelledby="ob-collection-title"><div className="ob-section-heading"><div><p className="ob-kicker">The living collection · edition 23 October 2026</p><h2 id="ob-collection-title">Open the <em>evidence.</em></h2></div><p>Curated for explanatory importance.<br/>A reading order, not a risk ranking.</p></div>
      <div className="ob-research-search-line"><label className="ob-research-search"><span>Search research & incidents</span><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setSearchPath(undefined);}} placeholder="Try Hugging Face, shutdown, deception…" /></label></div>
      <CollectionSubjects category={category} studies={subjectMatches} filtered={!!query.trim()||signal!=='all'||evidence!=='all'} onChoose={chooseField}/>
      {query.trim()&&questionPaths.length>0&&!chosenPath&&<section className="ob-search-suggestion" aria-label="Related research starting points"><p>{results.length?'Looking for the wider question?':'No exact text match? Try a research starting point.'}</p>{searchPaths(questionPaths)}</section>}
      {!chosenPath&&<details className="ob-question-search"><summary>Not sure what to search? Start with a question</summary><div>{searchPaths(RESEARCH_SEARCH_PATHS)}</div></details>}
      {chosenPath&&<div className="ob-search-choice"><p><strong>{chosenPath.question}</strong><span>{chosenPath.detail}. Start with the suggested record, then compare the others. They do not all reach the same conclusion.</span></p><button type="button" aria-label="Clear question starting point" onClick={()=>{setSearchPath(undefined);setQuery('');resetFilters();focusSearch();}}>×</button></div>}
      <ResearchEvidenceLandscape studies={evidenceMatches} evidence={evidence} filtered={!!query.trim()||category!=='all'||signal!=='all'} onChoose={kind=>{setEvidence(kind);setSearchPath(undefined);}}/>
      <details className="ob-search-refine"><summary>Refine results <span>{filterCount?`${filterCount} active ${filterCount===1?'filter':'filters'}`:'All subjects & evidence'} · {sort==='editorial'?'Key results':sort==='newest'?'Newest first':'Foundations first'} ＋</span></summary><div className="ob-research-controls"><label><span>What kind of result?</span><select value={signal} onChange={e=>{setSignal(e.target.value);setSearchPath(undefined);}}><option value="all">All findings</option><option value="concern">Failure modes</option><option value="progress">Progress</option><option value="mixed">Mixed results</option><option value="framework">Frameworks</option></select></label><label><span>Evidence type</span><select value={evidence} onChange={e=>{setEvidence(e.target.value);setSearchPath(undefined);}}><option value="all">All settings &amp; methods</option><optgroup label="Reported accounts"><option value="real-world-incident">Real-world incidents</option><option value="authorized-demonstration">Authorized security tests</option><option value="controlled-evaluation">Controlled trials</option></optgroup><optgroup label="Research methods">{(['experiment','benchmark','theory','review','policy'] as const).map(x=><option key={x} value={x}>{EVIDENCE_METHOD_LABELS[x]}</option>)}</optgroup></select></label><label><span>Reading order</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="editorial">Start with key results</option><option value="newest">Newest first</option><option value="oldest">Foundations first</option></select></label></div>
      {filterCount>0&&<button type="button" className="ob-search-reset" onClick={()=>{resetFilters();requestAnimationFrame(()=>collectionRef.current?.querySelector<HTMLElement>('.ob-search-refine>summary')?.focus());}}>Clear filters · keep search words</button>}</details>
      <div id="research-results" tabIndex={-1} className="ob-research-count" role="status"><span>{category==='all'?'All subjects':RESEARCH_CATEGORIES.find(item=>item.id===category)?.label} · {results.length} of {RESEARCH_STUDIES.length} records · {Math.min(visibleCount,results.length)} shown</span><span>Choose two to compare methods &amp; limits</span></div>
      {!results.length&&<div className="ob-panel"><h3>No records match these filters.</h3><button className="ob-button" onClick={()=>{setQuery('');setCategory('all');setSignal('all');setEvidence('all');setSearchPath(undefined);focusSearch();}}>Reset search &amp; filters</button></div>}
      <div className="ob-research-grid">{results.slice(0,visibleCount).map(s=><StudyCard key={s.id} study={s} selected={comparison.includes(s.id)} disabled={comparison.length===2&&!comparison.includes(s.id)} onCompare={()=>toggleCompare(s.id)}/>)}</div>
    {visibleCount<results.length&&<div className="ob-research-more"><button className="ob-button" onClick={()=>showMore()}>Show {Math.min(12,results.length-visibleCount)} more records ↓</button><button className="ob-text-link" onClick={()=>showMore(true)}>Show all {results.length} matching records</button></div>}
    </section>
    <ResearchSelection studies={comparison.map(id=>getStudy(id)).filter((s):s is ResearchStudy=>!!s)} onRemove={id=>{toggleCompare(id);if(comparison.length===1)focusSearch();}} onClear={()=>{setComparison([]);setComparing(false);focusSearch();}} onCompare={()=>{setComparing(true);requestAnimationFrame(()=>{compareRef.current?.scrollIntoView({behavior:'instant'});compareRef.current?.focus({preventScroll:true});});}}/>
    {comparing&&comparison.length===2&&<section className="ob-research-comparison" ref={compareRef} tabIndex={-1}>{!isShutdownComparison(comparison)&&<header className="ob-compare-entry"><h2>Can this finding travel?</h2><p>Choose a source, then try applying its finding to a different setting.</p></header>}<ResearchComparison studies={comparison.map(id=>getStudy(id)).filter((s):s is ResearchStudy=>!!s)}/></section>}
    <section className="ob-research-method ob-panel"><p className="ob-kicker">How to read this collection</p><h2>What does each<br/><em>source show?</em></h2><div className="ob-research-reading-notes"><p><strong>Start with the setting.</strong> A real incident affected people or systems. An authorized security test demonstrates a weakness with permission. A controlled trial is a deliberately bounded test.</p><p><strong>Keep the result in its setting.</strong> “Progress” means a method helped in that test. A “failure mode” is a way something went wrong. Neither tells us exactly what a future AI will do.</p><p><strong>Check how we know.</strong> Every card links to its source and says how much was reviewed. Illustrations explain the idea; only explicitly labeled measurements are research data.</p></div><details className="ob-research-selection-note"><summary>How we choose and order the records</summary><p>This is a selected library, not a complete review of AI safety. We put records first when they help explain the questions in this companion. The order is not a danger score, citation ranking or scientific consensus. Sources may change after this edition.</p></details><a className="ob-text-link" href="#/sources">Book, sources &amp; editorial method →</a></section>
  </div>;
}

function StudyCard({study:s,selected,disabled,onCompare}:{study:ResearchStudy;selected:boolean;disabled:boolean;onCompare:()=>void}) {
  const category=RESEARCH_CATEGORIES.find(c=>c.id===s.category)!;
  return <article className={`ob-study-card signal-${s.signal}`} style={{'--study-color':category.color} as CSSProperties}><div className="ob-study-meta"><span>{category.label}</span><span>{s.year}</span></div><a href={`#/research/${s.id}`} className="ob-study-title"><h3>{s.shortTitle}</h3><span aria-hidden="true">↗</span></a><p className="ob-study-setting" data-setting={s.incident?.classification??s.evidence}>{evidenceLabel(s)}</p><p className="ob-study-takeaway">{s.takeaway}</p><details className="ob-study-preview"><summary>Open visual summary &amp; evidence limit <span aria-hidden="true">+</span></summary><p className="ob-study-setting-explanation">{evidenceExplanation(s)}</p><ResearchVisual study={s} compact/><div className="ob-study-limit"><span>Read with this limit</span><p>{s.limitation}</p></div></details><div className="ob-study-bottom"><span className={`ob-signal ${s.signal}`}>{signalNames[s.signal]}</span><span>{depthNames[s.readingDepth]}</span></div><div className="ob-study-actions"><a href={s.source.url} target="_blank" rel="noreferrer">Original source ↗</a><button aria-pressed={selected} aria-label={`${selected?'Remove':'Compare'} ${s.shortTitle}`} disabled={disabled} onClick={onCompare}>{selected?'✓ Selected':'+ Compare'}</button></div></article>;
}

function CollectionSubjects({category,studies,filtered,onChoose}:{category:string;studies:ResearchStudy[];filtered:boolean;onChoose:(id:string)=>void}) {
  const subjects=RESEARCH_CATEGORIES.map(field=>({...field,count:studies.filter(study=>study.category===field.id).length}));
  const largest=Math.max(1,...subjects.map(field=>field.count));
  const selected=subjects.find(field=>field.id===category);
  return <section className="ob-collection-subjects" aria-labelledby="ob-subject-title" aria-describedby="ob-subject-note">
    <header><h3 id="ob-subject-title">Which question brings you here?</h3><button type="button" aria-pressed={category==='all'} onClick={()=>onChoose('all')}>All subjects <span>{studies.length}</span></button></header>
    <div className="ob-subject-grid" role="group" aria-label="Choose a research subject">{subjects.map(field=><button key={field.id} type="button" aria-pressed={category===field.id} onClick={()=>onChoose(field.id)} style={{'--subject-color':field.color,'--subject-share':`${field.count/largest*100}%`} as CSSProperties}>
      <span className="ob-subject-question">{field.question}</span>
      <span className="ob-subject-meta"><span>{field.label}</span><span><b>{field.count}</b> {field.count===1?'record':'records'}</span></span>
      <span className="ob-subject-bar" aria-hidden="true"><i/></span>
    </button>)}</div>
    <div className="ob-subject-context"><p id="ob-subject-note">{filtered?'Counts match your search and result filters, across all subjects.':'Counts show records in the whole collection.'} Longest bar = largest matching subject. Counts do not measure risk or evidence strength.</p><a href="#research-results" onClick={event=>{event.preventDefault();const results=document.getElementById('research-results');results?.focus({preventScroll:true});results?.scrollIntoView({behavior:'instant',block:'start'});}}>See {selected?.count??studies.length} {selected?'matching':'available'} {(selected?.count??studies.length)===1?'record':'records'} ↓</a></div>
  </section>;
}

function StudyDossier({study:s,incidentContext,questionId}:{study:ResearchStudy;incidentContext?:IncidentInferenceContext;questionId?:string}) {
  const [activeIncident,setActiveIncident]=useState<IncidentInferenceContext>(incidentContext ?? {incident:INFERENCE_INCIDENT,inference:'bounded',evidence:'adaptation'});
  const isInferenceIncident=s.id===INFERENCE_INCIDENT;
  const category=RESEARCH_CATEGORIES.find(c=>c.id===s.category)!;
  const reasoning = ['theory','policy','review'].includes(s.evidence);
  const related=[...new Set([...(s.relatedIds??[]),...RESEARCH_STUDIES.filter(r=>r.category===s.category&&r.id!==s.id).map(r=>r.id)])].map(getStudy).filter((v):v is ResearchStudy=>!!v).slice(0,4);
  return <article className="ob-dossier" style={{'--study-color':category.color} as CSSProperties}><a href="#/research" className="ob-text-link">← The research collection</a><header><p className="ob-kicker">{category.label} / {s.year} / {evidenceLabel(s)}</p><h1>{s.shortTitle}</h1><p className="ob-dossier-takeaway">{s.takeaway}</p><div className="ob-dossier-byline"><span>{creditOf(s)}</span><span className={`ob-signal ${s.signal}`}>{signalNames[s.signal]}</span></div></header><IncidentOverview study={s}/><div className="ob-dossier-grid"><div><ResearchVisual study={s}/><section className="ob-dossier-finding"><p className="ob-kicker">{s.incident?'What was observed':reasoning?'What the source says':'What the researchers found'}</p><h2>{reasoning?<>What does it <em>say?</em></>:<>What <em>happened?</em></>}</h2><p>{s.finding}</p></section><section className="ob-dossier-limit"><p className="ob-kicker">Where the evidence stops</p><h2>What doesn’t<br/><em>this tell us?</em></h2><p>{s.limitation}</p></section></div><aside><section className="ob-panel"><p className="ob-kicker">{s.incident?'The facts behind the headline':reasoning?'The reasoning behind the headline':'The experiment behind the headline'}</p><dl><dt>Question</dt><dd>{s.question}</dd><dt>Method</dt><dd>{s.method}</dd><dt>Why it matters here</dt><dd>{s.whyItMatters}</dd></dl></section><section className="ob-panel ob-original"><p className="ob-kicker">Go to the source</p><h3>{s.title}</h3><a className="ob-button ob-button-primary" href={s.source.url} target="_blank" rel="noreferrer">Read the original ↗</a><p>{s.source.label}</p>{s.additionalSources?.map(link=><a className="ob-text-link" key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}<div className="ob-source-depth"><span>Summary based on</span><strong>{depthNames[s.readingDepth]}</strong><span>Source checked {s.reviewedOn}</span></div></section></aside></div><ResearchChallenge study={s} questionId={questionId}/>{isInferenceIncident&&<div className="ii-dossier-entry"><ResearchBridge connection={{kind:'premise-relevance',studyId:INFERENCE_INCIDENT,claimId:'agency'}} incidentContext={activeIncident} onIncidentContextChange={setActiveIncident}/></div>}<section className="ob-dossier-connections"><div><p className="ob-kicker">Where it enters the argument</p><h2>One result.<br/><em>Several questions.</em></h2><p>A research finding can inform a premise without establishing the book’s whole conclusion.</p></div><ul>{s.claimIds.map(id=>ARGUMENT_CLAIMS.find(c=>c.id===id)).filter(Boolean).map(c=><li key={c!.id}><a href={isInferenceIncident&&c!.id==='agency'?incidentInferenceHref(`#/map/${c!.id}`,activeIncident):`#/map/${c!.id}`}>{c!.title}<span>Inspect the premise →</span></a></li>)}</ul></section><section className="ob-dossier-next"><p className="ob-kicker">Follow the thread</p><div>{related.map(r=><a className="ob-panel" key={r.id} href={`#/research/${r.id}`}><span className="ob-small ob-muted">{r.year} · {evidenceLabel(r)}</span><h3>{r.shortTitle}</h3><p>{r.takeaway}</p><span className="ob-text-link">Inspect this result →</span></a>)}</div></section></article>;
}
