import {useId,useRef,useState,type MouseEvent} from 'react';
import {creditOf} from './research/credits.ts';
import {ARGUMENT_CLAIMS,BOOK_CHAPTERS} from './content.ts';
import {RESEARCH_STUDIES,findStudies} from './research/index.ts';
import {evidenceLabel} from './research-labels.ts';
import type {GuideSource} from './guide-stream.ts';
import './source-navigator.css';

type OpenSource=(event:MouseEvent<HTMLAnchorElement>,source:GuideSource)=>void;
const suggestions=[['Hugging Face','Hugging Face'],['Safety checks','monitoring'],['Inside a model','interpretability'],['Benefits','benefits']] as const;

/** A local index of this companion's citations, not a search over the whole web. */
export function SourceNavigator({onOpen}:{onOpen:OpenSource}){
 const [kind,setKind]=useState<'research'|'book'>('research');
 const [researchSearch,setResearchSearch]=useState({query:'',limit:4}),[bookQuery,setBookQuery]=useState('');
 const query=kind==='research'?researchSearch.query:bookQuery,limit=researchSearch.limit;
 const inputRef=useRef<HTMLInputElement>(null);
 const id=useId(),terms=query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
 const studies=findStudies({query}),chapters=BOOK_CHAPTERS.filter(chapter=>{
  if(/^\d+$/.test(query.trim()))return chapter.number===Number(query.trim());
  const related=ARGUMENT_CLAIMS.filter(claim=>claim.locators.some(locator=>locator.chapter.startsWith(`Chapter ${chapter.number}:`)));
  return terms.every(term=>`${chapter.number} ${chapter.title} ${related.map(claim=>`${claim.title} ${claim.summary}`).join(' ')}`.toLocaleLowerCase().includes(term));
 });
 function search(value:string){if(kind==='research')setResearchSearch({query:value,limit:4});else setBookQuery(value);}
 function clear(){search('');inputRef.current?.focus();}
 function choose(next:'research'|'book'){setKind(next);}
 return <section className="sn-finder" aria-labelledby={`${id}-title`}>
  <div className="sn-heading"><h2 id={`${id}-title`}>Start with the source.</h2><p>Find a study, an incident, or a chapter. Open its summary, then follow the original.</p></div>
  <div className="sn-kinds" role="group" aria-label="Which sources to search"><button type="button" aria-pressed={kind==='research'} onClick={()=>choose('research')}>Research &amp; incidents <span>{RESEARCH_STUDIES.length}</span></button><button type="button" aria-pressed={kind==='book'} onClick={()=>choose('book')}>Book chapters <span>{BOOK_CHAPTERS.length}</span></button></div>
  <label className="sn-search" htmlFor={`${id}-search`}><span>{kind==='research'?'Search this collection':'Find a book chapter'}</span><div><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input ref={inputRef} id={`${id}-search`} type="search" value={query} onChange={event=>search(event.target.value)} placeholder={kind==='research'?'Topic, author, title or year':'Chapter number, title or idea'}/>{query&&<button type="button" aria-label="Clear source search" onClick={clear}>×</button>}</div></label>
  {kind==='research'?<>
   <div className="sn-suggestions" aria-label="Try a topic">{suggestions.map(([label,value])=><button key={value} type="button" aria-pressed={query===value} onClick={()=>search(value)}>{label}</button>)}</div>
   <p className="sn-count" role="status">{studies.length?`${Math.min(limit,studies.length)} of ${studies.length} ${query?'matching':'curated'} sources`:'No sources match yet.'}{!query&&<span> · editorial starting points</span>}</p>
   <div className="sn-results">{studies.slice(0,limit).map(study=><article className="sn-source" key={study.id} data-source-id={study.id}>
    <div className="sn-citation"><span className="sn-year">{study.year}</span><span>{evidenceLabel(study)}</span></div>
    <h3><a href={`#/research/${study.id}`} aria-haspopup="dialog" onClick={event=>onOpen(event,{id:`R:${study.id}`,title:study.title,researchId:study.id})}>{study.shortTitle}<span aria-hidden="true">→</span></a></h3>
    <p>{study.takeaway}</p>
    <div className="sn-source-bottom"><span>{creditOf(study)}</span><a href={study.source.url} target="_blank" rel="noopener noreferrer">Original source <span aria-hidden="true">↗</span></a></div>
   </article>)}</div>
   {studies.length>limit&&<button type="button" className="sn-more" onClick={()=>setResearchSearch(value=>({...value,limit:value.limit+6}))}>Show {Math.min(6,studies.length-limit)} more sources <span aria-hidden="true">↓</span></button>}
   {!studies.length&&<p className="sn-empty">Try a shorter phrase, an author’s name, or <button type="button" onClick={clear}>show the collection</button>.</p>}
   <div className="sn-foot"><p>This is a selected collection, not every AI-safety publication. A source can support one result without proving the book’s whole argument.</p><a href="#/research">Explore the full research library →</a></div>
  </>:<>
   <p className="sn-book-note">Chapter titles match the book. The links below open the authors’ public background pages; they are not the full chapters. Our related explanations are original summaries.</p>
   <p className="sn-count" role="status">{chapters.length} of {BOOK_CHAPTERS.length} chapters</p>
   <div className="sn-chapters">{chapters.map(chapter=>{
    const claims=ARGUMENT_CLAIMS.filter(claim=>claim.locators.some(locator=>locator.chapter.startsWith(`Chapter ${chapter.number}:`)));
    return <details key={chapter.number}><summary><span>{String(chapter.number).padStart(2,'0')}</span><strong>{chapter.title}</strong><i aria-hidden="true">+</i></summary><div className="sn-chapter-content"><p className="sn-part">Part {chapter.part} · {chapter.part==='I'?'The argument':chapter.part==='II'?'An imagined scenario':'Safety, incentives and response'}</p><a className="sn-original-book" href={chapter.source.url} target="_blank" rel="noopener noreferrer">{chapter.number===14?'Authors’ resource index':chapter.part==='II'?'Authors’ Part II background':'Authors’ chapter background'} ↗</a>{chapter.part==='II'&&<p>Chapters 7–9 share a background page. Their story illustrates a possible sequence; it is not a prediction.</p>}{chapter.number===14&&<p>The public index has no separate chapter 14 appendix.</p>}<h4>Related ideas in this companion</h4>{claims.map(claim=><a className="sn-related" key={claim.id} href={`#/map/${claim.id}`} aria-haspopup="dialog" onClick={event=>onOpen(event,{id:`C:${claim.id}`,title:claim.title,claimId:claim.id})}>{claim.title}<span aria-hidden="true">→</span></a>)}</div></details>;
   })}</div>
   {!chapters.length&&<p className="sn-empty">Try a chapter number or <button type="button" onClick={clear}>show all chapters</button>.</p>}
   <div className="sn-foot"><p>Introduction, Coda, closing words and notes are outside this numbered-chapter index. The supplied book remains the full source.</p><a href="https://ifanyonebuildsit.com/resources" target="_blank" rel="noopener noreferrer">Authors’ complete resource index ↗</a></div>
  </>}
 </section>;
}
