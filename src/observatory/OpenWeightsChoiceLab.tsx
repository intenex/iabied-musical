import {useEffect,useId,useRef,useState} from 'react';
import {OPEN_WEIGHTS_BOOKS,OPEN_WEIGHTS_FEATURES,OPEN_WEIGHTS_PARAMETERS,OPEN_WEIGHTS_PAPER,OPEN_WEIGHTS_RESEARCH_NOTE,OPEN_WEIGHTS_SHELVES,openWeightsAccess,openWeightsBook,openWeightsFrame,type OpenWeightsBookId} from './open-weights-choice-model.ts';
import './open-weights-choice.css';

function LibraryPerson({local}:{local:boolean}){
 return <g className={`ow-person${local?' ow-person-local':''}`}>
  <path className="ow-person-body" d="M43 154q19-11 38 0l8 52H37Z"/>
  <path className="ow-limbs" d="M48 166l-13 25M78 165l22 14 17-9M51 206l-2 22m25-22 7 22"/>
  <path className="ow-head" d="M42 124c0-30 43-33 45-3 2 21-12 29-23 29-14 0-22-11-22-26Z"/>
  <path className="ow-hair" d={local?'M40 119q-4-29 23-29 29 0 28 31l-13-16q-17 13-38 14Z':'M41 115q-3-28 22-28 28 0 28 27l-17-10-13 9Z'}/>
  <path className="ow-face" d="M53 124v2m21-2v2M61 136q6 3 12-1"/>
 </g>;
}
function TinyBook({x,y,output=false}:{x:number;y:number;output?:boolean}){
 return <g transform={`translate(${x} ${y})`} className={`ow-book${output?' ow-label-book':''}`}><path d="M-13-22H9l7 6v38h-29Z"/><path d="M-8-14H7M-8-6H8M-8 3H7M-8 12H3"/>{output&&<path className="ow-book-check" d="m-7 2 5 5 10-12"/>}</g>;
}
function LibraryLane({local,withdrawn,progress,bookId,uid}:{local:boolean;withdrawn:boolean;progress:number;bookId:OpenWeightsBookId;uid:string}){
 const frame=openWeightsFrame(progress,withdrawn),access=openWeightsAccess(withdrawn,bookId),blocked=withdrawn&&!local,result=access.classification.shelf,earlierLabel=access.previousOutputs[local?'local':'hosted'];
 const request=local?frame.request:frame.hostedRequest,requestX=109+request*107,outputX=255+frame.output*100;
 const stage=frame.complete?(blocked?'No new label':`${result} label made`):blocked&&frame.hostedBlocked?'Request stopped':frame.progress<1.4?'Book words travel':frame.progress<2.2?'Add the word weights':'Return a shelf label';
 return <article className={`ow-lane${local?' ow-lane-local':' ow-lane-hosted'}`} data-blocked={blocked} aria-labelledby={`${uid}-${local?'local':'hosted'}-title`}>
  <header><span className="ow-lane-number">{local?'02':'01'}</span><div><h5 id={`${uid}-${local?'local':'hosted'}-title`}>{local?'A copy already at the library':'Access through a service'}</h5><p>{local?'The volunteer holds the parameters.':'The provider holds the parameters.'}</p></div></header>
  <svg className="ow-drawing" viewBox="0 0 420 260" role="img" aria-labelledby={`${uid}-${local?'local':'hosted'}-art-title ${uid}-${local?'local':'hosted'}-art-desc`}>
   <title id={`${uid}-${local?'local':'hosted'}-art-title`}>{local?'A library volunteer uses the held model copy':'A library volunteer requests the hosted model'}</title>
   <desc id={`${uid}-${local?'local':'hosted'}-art-desc`}>{stage}. {blocked?'Provider access is withdrawn. The new request does not reach its sorter.':'The model adds fixed word weights to choose a shelf.'} Old labels on the shelf remain.</desc>
   <path className="ow-ground" d="M22 229q109-3 181 0t193 0"/>
   <path className="ow-route" d="M109 169H216M257 169H350"/>
   <path className="ow-route-fill" d={`M109 169H${109+request*107}`}/>
   {!blocked&&frame.progress>2.2&&<path className="ow-route-fill" d={`M257 169H${257+frame.output*93}`}/>}
   {local&&<path className="ow-local-boundary" d="M21 69q186-10 376 0v174H21Z"/>}
   {!local&&<><path className="ow-provider-boundary" d="M188 66h102v155H188Z"/><text x="239" y="51" className="ow-art-small" textAnchor="middle">PROVIDER</text></>}
   {local&&<text x="213" y="51" className="ow-art-small" textAnchor="middle">LIBRARY COMPUTER · COPY HELD</text>}
   <LibraryPerson local={local}/>
   <g className="ow-sorter" transform="translate(238 144)">
    <path className="ow-machine-case" d="M-33-37q34-7 67 0l3 91h-73Z"/>
    <rect className="ow-machine-window" x="-23" y="-24" width="46" height="35" rx="4"/>
    {[0,1,2].map(i=><g key={i} className={`ow-weight${!blocked&&frame.computing>i/3?' ow-weight-lit':''}`} transform={`translate(${-14+i*14} -7)`}><rect x="-5" y="-7" width="10" height="13" rx="2"/><path d="M-2-3h4m-4 5h4"/></g>)}
    <path className="ow-machine-slot" d="M-18 27h36M-25 54v12m50-12v12"/>
    <circle className={blocked?'ow-led-off':'ow-led-on'} cx="22" cy="40" r="4"/>
    {local&&<g className="ow-held-tag"><path d="M-26 76h53v21h-53Z"/><text x="0" y="91" textAnchor="middle">MY COPY</text></g>}
   </g>
   <g className="ow-shelf" transform="translate(362 137)"><path d="M-27 14v76m56-76v76M-31 33H32M-31 73H32"/><path className="ow-old-book" d="M-21 2h12v30h-12Zm17-6H8v36H-4Zm17 8h10v28H13Z"/><path className="ow-old-label" d="M-23 45h46v15h-46Z"/><text x="0" y="56" textAnchor="middle">SPACE</text></g>
   {(frame.progress<1.7||blocked)&&<TinyBook x={requestX} y={169-Math.sin(request*Math.PI)*12}/>}
   {!local&&<g className="ow-access-gate" transform="translate(162 163)"><path d="M-3-35v61m-9 0h18"/>{blocked?<><path className="ow-gate-arm" d="M-3-31v55"/><circle cx="-3" cy="-2" r="13"/><path d="m-8-7 10 10m0-10L-8 3"/></>:<path className="ow-gate-arm ow-gate-open" d="M-3-31 20-49"/>}</g>}
   {!blocked&&frame.progress>=2.2&&<TinyBook x={outputX} y={169-Math.sin(frame.output*Math.PI)*12} output/>}
   {blocked&&frame.hostedBlocked&&<g className="ow-blocked-mark"><path d="m130 201 8 8m0-8-8 8"/><text x="146" y="210">no new run</text></g>}
   {frame.complete&&!blocked&&<g className="ow-result-tag"><path d="M311 91h94v28h-94Z"/><text x="358" y="110" textAnchor="middle">{result.toUpperCase()}</text></g>}
  </svg>
  <p className="ow-kept-label">Earlier label: <strong>{earlierLabel} · kept</strong></p>
  <div className="ow-lane-result"><span>This new request</span><strong>{stage}</strong></div>
  <div className="ow-observation"><span className="ow-observation-icon" aria-hidden="true">{local?'⌂':'↗'}</span><p>{local?'This toy sends no request to the provider.':'When open, the provider receives the request.'}</p></div>
 </article>;
}

export function OpenWeightsChoiceLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const [withdrawn,setWithdrawn]=useState(false),[bookId,setBookId]=useState<OpenWeightsBookId>('garden'),[progress,setProgress]=useState(4),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false),[acted,setActed]=useState(false);
 const root=useRef<HTMLElement>(null),scene=useRef<HTMLDivElement>(null),pendingPlay=useRef(false),uid=`ow-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const access=openWeightsAccess(withdrawn,bookId),book=openWeightsBook(bookId),frame=openWeightsFrame(progress,withdrawn),contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const change=()=>{setReduced(media.matches);if(media.matches){pendingPlay.current=false;setPlaying(false);setProgress(4);}};change();media.addEventListener('change',change);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(entry.isIntersecting)pendingPlay.current=false;else if(!pendingPlay.current)setPlaying(false);},{threshold:.12});if(scene.current)observer.observe(scene.current);
  const hide=()=>{if(document.hidden){pendingPlay.current=false;setPlaying(false);}};document.addEventListener('visibilitychange',hide);
  const pauseForDepth=(event:Event)=>{if(event.target instanceof HTMLDetailsElement&&event.target.open){pendingPlay.current=false;setPlaying(false);}};const element=root.current;element?.addEventListener('toggle',pauseForDepth,true);
  return()=>{media.removeEventListener('change',change);observer.disconnect();document.removeEventListener('visibilitychange',hide);element?.removeEventListener('toggle',pauseForDepth,true);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let id=0,last=0;const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(last)setProgress(value=>Math.min(4,value+Math.min(60,now-last)/850));last=now;id=requestAnimationFrame(tick);};id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id);
 },[playing,visible,reduced]);
 useEffect(()=>{if(progress>=4){pendingPlay.current=false;setPlaying(false);}},[progress]);
 function run(){scene.current?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});const animate=!reduced&&!document.hidden;pendingPlay.current=animate&&!visible;setProgress(animate?0:4);setPlaying(animate);}
 function changeAccess(){setWithdrawn(value=>!value);setActed(true);run();}
 function chooseBook(id:OpenWeightsBookId){setBookId(id);run();}
 function play(){if(playing){pendingPlay.current=false;setPlaying(false);return;}scene.current?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});if(reduced||document.hidden){pendingPlay.current=false;setProgress(4);return;}pendingPlay.current=!visible;if(progress>=4)setProgress(0);setPlaying(true);}
 return <figure ref={root} className={`ow-lab${compact?' ow-compact':''}`} data-study="ai-open-models" data-withdrawn={withdrawn} data-playing={playing} data-progress={frame.stage} aria-labelledby={`${uid}-title`}>
  <header className="ow-heading"><p className="ow-kicker">A service door. A model copy.</p><h4 id={`${uid}-title`}>Close the door.<br/><em>Recall the copy?</em></h4><p className="ow-intro">Two library volunteers use the same tiny sorter. One sends book words to a provider. One already has a copy at the library.</p></header>
  <div className="ow-task"><span className="ow-task-icon" aria-hidden="true">▤</span><div><span>Today’s donated book · {book.label}</span><strong>{book.words.split(' ').join(' · ')}</strong></div><span className="ow-toy-stamp">Invented<br/>working toy</span></div>
  <div ref={scene} className="ow-scene">
   <div className="ow-provider-status"><span className={`ow-status-dot${withdrawn?' ow-status-closed':''}`} aria-hidden="true"/><span>Provider access <strong>{withdrawn?'withdrawn':'open'}</strong></span><span>New downloads <strong>{withdrawn?'closed':'open'}</strong></span></div>
   <div className="ow-lanes"><LibraryLane local={false} withdrawn={withdrawn} progress={progress} bookId={bookId} uid={uid}/><LibraryLane local withdrawn={withdrawn} progress={progress} bookId={bookId} uid={uid}/></div>
   {playing&&<div className="ow-scene-controls"><button type="button" onClick={()=>{pendingPlay.current=false;setPlaying(false);}}>Pause request <span aria-hidden="true">Ⅱ</span></button></div>}
  </div>
  <div className="ow-action"><p>{withdrawn?'The provider has closed its service and download page. A new request now takes these two routes.':'The library’s local copy was downloaded earlier. Now the provider closes access.'}</p><button className="ow-primary" type="button" aria-pressed={withdrawn} onClick={changeAccess}>{withdrawn?'Restore provider access':'Withdraw provider access'}<span aria-hidden="true">{withdrawn?'↶':'⊣'}</span></button></div>
  <div className="ow-transport">{!reduced&&<button type="button" aria-pressed={playing} onClick={play}>{playing?'Pause':progress>0&&progress<4?'Continue':'Watch this request'}<span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}<button type="button" onClick={()=>{pendingPlay.current=false;setPlaying(false);setProgress(4);}}>Show the result <span aria-hidden="true">→</span></button></div>
  <div className="ow-reading" role="status" aria-live="polite" aria-atomic="true"><h5>{!frame.complete?withdrawn?'The service is closed.':'Both routes can run.':withdrawn?'The held copy keeps working.':acted?'Both routes are available again.':'Both volunteers get a useful shelf label.'}</h5><p>{!frame.complete?withdrawn?'This is a new request. The service cannot return a label here; the held copy can still calculate one.':'This new request uses identical word weights in both machines. Follow it to compare the labels.':withdrawn?'The hosted volunteer cannot get a new label here. The other volunteer still computes it from the held parameters. Closing the download page did not change that copy.':'Each machine adds exactly the same word weights and returns the same shelf. Try withdrawing provider access, then follow a new request.'}</p><p className="ow-kept-output"><span aria-hidden="true">▰</span> The earlier Space label stays on both shelves.</p></div>
  <p className="ow-boundary">This benign task shows control over a route. If someone misused a held copy, this provider switch would not stop that computation. Receiving a request does not guarantee detecting misuse. This scene does not measure how often misuse occurs or which release is safer.</p>
  <details className="ow-depth"><summary>Try another book · inspect the actual toy</summary><div>
   <p>This exercise runs a fixed word-weight classifier in your browser. It is not a foundation model. A matching word adds its weight once; the highest total chooses the shelf. A tie or no matches leaves the book unsorted.</p>
   <div className="ow-books" role="group" aria-label="Choose the words for the next book">{OPEN_WEIGHTS_BOOKS.map(item=><button key={item.id} type="button" aria-pressed={bookId===item.id} onClick={()=>chooseBook(item.id)}>{item.label}</button>)}</div>
   <div className="ow-weights-scroll"><table className="ow-weights"><caption>Identical parameters in the service and the held copy</caption><thead><tr><th scope="col">Shelf</th>{OPEN_WEIGHTS_FEATURES.map(word=><th key={word} scope="col" data-active={book.words.split(' ').includes(word)}>{word}</th>)}<th scope="col">Total</th></tr></thead><tbody>{OPEN_WEIGHTS_SHELVES.map(shelf=><tr key={shelf} data-chosen={access.classification.shelf===shelf}><th scope="row">{shelf}</th>{OPEN_WEIGHTS_PARAMETERS[shelf].map((weight,i)=><td key={i} data-active={access.classification.features[i]===1}>{weight}</td>)}<td>{access.classification.scores.find(item=>item.shelf===shelf)?.score}</td></tr>)}</tbody></table></div>
   <p className="ow-small">The old Space label was made from Moon atlas before this request. For this toy we assume a retained copy, compatible software, sufficient hardware and power; no required online check, telemetry or remote kill switch. Withdrawal works exactly at the provider. We model no mirrors or alternative providers. All old outputs persist. These are scenario assumptions.</p>
   <p className="ow-small">Open weights describe parameter access; they can also be hosted. Our two deployments are chosen to isolate what happens to a copy already held.</p>
  </div></details>
  <details className="ow-depth ow-sources"><summary>Research, tradeoffs and the limits of this scene</summary><div>
   {OPEN_WEIGHTS_RESEARCH_NOTE.map(note=><p key={note}>{note}</p>)}
   <nav aria-label="Source sections for the open weights exercise"><a href={`${OPEN_WEIGHTS_PAPER}#S3`} target="_blank" rel="noreferrer">§3 · release properties ↗</a><a href={`${OPEN_WEIGHTS_PAPER}#S4`} target="_blank" rel="noreferrer">§4 · benefits and caveats ↗</a><a href={`${OPEN_WEIGHTS_PAPER}#S5.SS1`} target="_blank" rel="noreferrer">§5.1 · misuse comparison and limits ↗</a></nav>
   <p className="ow-small">Selected reading: §§2–4 and §5.1, including its final scope limits and §5’s takeover exclusion. The librarians, books, parameters and access switch are authored teaching mechanics. No empirical risk score, abuse detector or policy verdict is produced.</p>
  </div></details>
  <figcaption>Local calculation · no actual model download · no provider call · nothing saved</figcaption>
  {compact&&<a className="ow-full-link" href="#/research/ai-open-models" {...contextLink}>Open the source and argument{contextInNewTab?' in a new tab':''} →</a>}
 </figure>;
}
