import {useEffect,useId,useRef,useState} from 'react';
import {SAE_AXES,SAE_CLASSIFIER_WEIGHTS,SAE_DICTIONARIES,SAE_REVIEWS,SAE_SEPARATION_MANIFEST,SAE_SEPARATION_PAPER,SAE_SEPARATION_RESEARCH_NOTE,evaluateSaeReview,saeReview,saeSeparationFrame,saeTestTray,type SaeDictionaryId,type SaeReviewId,type SaeVector} from './sae-separation-model.ts';
import './sae-separation.css';

function BookIcon({x=0,y=0}:{x?:number;y?:number}){
 return <g transform={`translate(${x} ${y})`} className="ss-book-icon"><path d="M-10-15H8l4 5V15H-10Z"/><path d="M-5-9H6M-5-2H6M-5 5H3"/></g>;
}
function CdIcon({x=0,y=0}:{x?:number;y?:number}){
 return <g transform={`translate(${x} ${y})`} className="ss-cd-icon"><circle r="14"/><circle r="4"/><path d="m-8-8 3-2m12 17 3-3"/></g>;
}
function FeelingIcon({x=0,y=0,liked}:{x?:number;y?:number;liked:boolean}){
 return <g transform={`translate(${x} ${y})`} className="ss-feeling-icon"><circle r="13"/><path d="M-5-4v1m10-1v1"/><path d={liked?'M-6 3q6 8 12 0':'M-6 7q6-8 12 0'}/></g>;
}
function PieceIcon({vector}:{vector:SaeVector}){
 const product=vector[0]+vector[1]>0,feeling=vector[2]+vector[3]>0,both=product&&feeling;
 return <g transform={`scale(${both?.72:.86})`}>
  {vector[0]>0&&<BookIcon x={both?-14:0}/>}{vector[1]>0&&<CdIcon x={both?-14:0}/>}
  {feeling&&<FeelingIcon x={both?17:0} liked={vector[2]>0}/>}
 </g>;
}
function SorterDrawing({dictionary,removed,reviewId,progress,uid}:{dictionary:SaeDictionaryId;removed:boolean;reviewId:SaeReviewId;progress:number;uid:string}){
 const result=evaluateSaeReview(saeReview(reviewId).text,dictionary,removed),frame=saeSeparationFrame(progress),atoms=SAE_DICTIONARIES[dictionary].atoms;
 const outX=result.classification.shelf==='Books'?104:result.classification.shelf==='CDs'?332:220;
 const tokenX=220+(outX-220)*frame.output,tokenY=205+frame.output*59;
 return <svg className="ss-drawing" viewBox="0 0 440 330" role="img" aria-labelledby={`${uid}-art-title ${uid}-art-desc`}>
  <title id={`${uid}-art-title`}>A review sorter with {SAE_DICTIONARIES[dictionary].label.toLowerCase()}</title>
  <desc id={`${uid}-art-desc`}>{removed?`${result.selectedCount} known feature types containing sentiment are set to zero; ${result.activeRemovedCount} is active for this review.`:'All feature types are available.'} {frame.complete?`The reconstructed information produces score ${result.classification.score} and sends the unchanged review to ${result.classification.shelf}.`:'Follow removal, reconstruction and sorting.'} This is an authored toy.</desc>
  <path className="ss-table" d="M18 295q89-3 190 0t214 0"/>
  <path className="ss-input-route" d="M76 123H145M219 186V209M219 209 104 264M219 209 332 264"/>
  <g className="ss-review-paper" transform="translate(54 123)"><path d="M-23-38H12l13 13V38H-23Z"/><path d="M12-38v13h13M-13 22H14M-13 29H6"/>{result.input[0]>0?<BookIcon y={-6}/>:<CdIcon y={-6}/>}</g>
  <text className="ss-art-label" x="54" y="192" textAnchor="middle">Review</text>
  <g className="ss-cabinet"><path d="M141 64q78-10 158 0l-3 123H144Z"/><path d="M155 75H284V174H155Z"/><path d="M163 187v13m114-13v13"/></g>
  <text className="ss-art-label" x="220" y="43" textAnchor="middle">Feature tray</text>
  {atoms.map((piece,index)=>{
   const x=184+index%2*71,y=101+Math.floor(index/2)*49,active=result.activations[index]>0;
   const leaving=removed&&result.selected[index]&&active?frame.removal:0;
   return <g key={piece.id}>
    <rect className="ss-piece-slot" x={x-29} y={y-21} width="58" height="42" rx="5"/>
    <g className={`ss-piece${active?' ss-piece-active':''}${result.selected[index]?' ss-piece-sentiment':''}`} transform={`translate(${x+leaving*(361-x)} ${y+leaving*(143-y)-Math.sin(leaving*Math.PI)*31}) rotate(${leaving*12})`} opacity={active?1:removed&&result.selected[index]? .08:.2}>
     <title>{piece.label}: activation {removed&&result.selected[index]&&frame.removal===1?0:result.activations[index]}</title>
     <rect x="-27" y="-19" width="54" height="38" rx="5"/><PieceIcon vector={piece.vector}/>
    </g>
   </g>;
  })}
  <g className="ss-removal-basket" opacity={removed?1:.4}><path d="M335 142h54l-6 42h-42Z"/><path d="M343 139v-10q17-14 34 0v10M348 151l3 23m13-23v23m13-23-3 23"/></g>
  <text className="ss-art-small" x="362" y="208" textAnchor="middle">Set to 0</text>
  <g className="ss-sorter"><rect x="182" y="205" width="76" height="29" rx="5"/><text x="220" y="225" textAnchor="middle">SORT</text></g>
  {frame.output>0&&<path className="ss-output-route" d={`M220 232L${tokenX} ${tokenY+16}`}/>}
  <g className={`ss-shelf${frame.complete&&result.classification.shelf==='Books'?' ss-shelf-selected':''}`} transform="translate(104 280)"><path d="M-47-23v33h94v-33M-51-4H51"/><path className="ss-standing-books" d="M-33-43h14v38h-14Zm19-8H1v46h-15Zm21 6 13-3 8 40-13 3Z"/><text x="0" y="34" textAnchor="middle">Books</text></g>
  <g className={`ss-shelf${frame.complete&&result.classification.shelf==='CDs'?' ss-shelf-selected':''}`} transform="translate(332 280)"><path d="M-47-23v33h94v-33M-51-4H51"/><g transform="translate(0 -21)"><CdIcon x={-16}/><CdIcon x={14}/></g><text x="0" y="34" textAnchor="middle">CDs</text></g>
  {frame.output>0&&<g className="ss-moving-review" transform={`translate(${tokenX} ${tokenY})`}><path d="M-10-14H5l6 6v22H-10Z"/><path d="M-5-4H5M-5 2H6M-5 8H2"/></g>}
  {frame.complete&&result.classification.shelf==='Unsorted'&&<g className="ss-unsorted"><path d="M191 287h58"/><text x="220" y="313" textAnchor="middle">Unsorted</text></g>}
 </svg>;
}
const signed=(value:number)=>value>0?`+${value}`:String(value);
export function SaeSeparationLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const [dictionary,setDictionary]=useState<SaeDictionaryId>('separate'),[reviewId,setReviewId]=useState<SaeReviewId>('book-disliked'),[removed,setRemoved]=useState(false);
 const [progress,setProgress]=useState(3),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const root=useRef<HTMLElement>(null),scene=useRef<HTMLDivElement>(null),uid=`ss-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const review=saeReview(reviewId),result=evaluateSaeReview(review.text,dictionary,removed),frame=saeSeparationFrame(progress),tray=saeTestTray(dictionary,removed);
 const inputProduct=result.expected==='Books'?'book':'CD',feeling=result.input[2]>0?'likes':'dislikes',contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>{setReduced(media.matches);if(media.matches){setPlaying(false);setProgress(3);}};motion();media.addEventListener('change',motion);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:0});if(scene.current)observer.observe(scene.current);
  const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);
  const read=(event:Event)=>{if(event.target instanceof HTMLDetailsElement&&event.target.open)setPlaying(false);};const element=root.current;element?.addEventListener('toggle',read,true);
  return()=>{media.removeEventListener('change',motion);observer.disconnect();document.removeEventListener('visibilitychange',hide);element?.removeEventListener('toggle',read,true);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let request=0,last=0;const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(last)setProgress(value=>Math.min(3,value+Math.min(60,now-last)/850));last=now;request=requestAnimationFrame(tick);};request=requestAnimationFrame(tick);return()=>cancelAnimationFrame(request);
 },[playing,visible,reduced]);
 useEffect(()=>{if(progress>=3)setPlaying(false);},[progress]);
 function run(){
  scene.current?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
  const bounds=scene.current?.getBoundingClientRect(),inView=!!bounds&&bounds.bottom>0&&bounds.top<window.innerHeight;
  const animate=!reduced&&!document.hidden&&inView;
  setVisible(inView);setProgress(animate?0:3);setPlaying(animate);
 }
 function toggleRemoval(){setRemoved(value=>!value);run();}
 function chooseDictionary(value:SaeDictionaryId){if(value===dictionary)return;setDictionary(value);setPlaying(false);setProgress(3);}
 function chooseReview(value:SaeReviewId){if(value===reviewId)return;setReviewId(value);setPlaying(false);setProgress(3);}
 function playback(){
  if(playing){setPlaying(false);return;}
  if(progress>=3){run();return;}
  scene.current?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
  const bounds=scene.current?.getBoundingClientRect(),inView=!!bounds&&bounds.bottom>0&&bounds.top<window.innerHeight;
  setVisible(inView);setPlaying(!reduced&&!document.hidden&&inView);
  if(reduced||document.hidden)setProgress(3);
 }
 const stateTitle=!frame.complete?frame.stage===0?removed?'Lift out the selected pieces.':'Return all the feature pieces.':frame.stage===1?'Add the pieces left in the tray.':'Use the same fixed sorter.':result.classification.shelf==='Unsorted'?'No product clue is left.':result.correct?'The review reaches the right shelf.':`The ${inputProduct} review reaches the wrong shelf.`;
 const stateDetail=!frame.complete?'The words on the review stay the same. Only the feature activations passed to the sorter change.':!removed?'The category clue has weight 1; feeling has weight 2. This fixed rule can follow the wrong clue.':result.categoryKept?'The separate product piece remains active. This toy can now sort by product without the feeling pieces.':'Every bundled piece also contains feeling. This removal rule takes the product clue out with it; a zero score stays unsorted.';
 return <figure ref={root} className={`ss-lab${compact?' ss-compact':''}`} data-study="saebench" data-dictionary={dictionary} data-review={reviewId} data-removed={removed} data-playing={playing} data-visible={visible} data-reduced={reduced} data-progress={progress.toFixed(3)} data-shelf={frame.complete?result.classification.shelf:'in-transit'} data-selected-count={result.selectedCount} aria-labelledby={`${uid}-title`}>
  <header className="ss-heading"><p className="ss-kicker">A review. A wrong clue.</p><h4 id={`${uid}-title`}>Keep the product.<br/><em>Remove the feeling?</em></h4><p className="ss-intro">This reader {feeling} a {inputProduct}. Our tiny sorter uses feeling as a stronger clue than product. Try removing the pieces that carry it.</p></header>
  <div ref={scene} className="ss-scene">
   <div className="ss-review"><span className="ss-review-stamp">Invented review<br/>Input unchanged</span><p>“{review.text}”</p><span className="ss-review-product">Product: <strong>{result.expected}</strong></span></div>
   <div className="ss-scene-caption"><span>{SAE_DICTIONARIES[dictionary].label}</span><span>{removed?`${result.selectedCount} feature types set to 0`:'All feature types available'}</span></div>
   <SorterDrawing dictionary={dictionary} removed={removed} reviewId={reviewId} progress={progress} uid={uid}/>
   <div className="ss-sort-result" data-correct={result.correct} data-ready={frame.complete}><span>{frame.complete?'Fixed sorter’s output':'Following the pieces…'}</span><strong>{frame.complete?result.classification.shelf:'—'}{frame.complete&&<small>{result.classification.shelf==='Unsorted'?'No category guessed':result.correct?'Right shelf':'Wrong shelf'}</small>}</strong></div>
  </div>
  <button className="ss-primary" type="button" aria-pressed={removed} onClick={toggleRemoval}>{removed?'Restore the removed pieces':'Remove pieces with sentiment'}<span aria-hidden="true">{removed?'↶':'↗'}</span></button>
  {!reduced&&<div className="ss-transport"><button type="button" aria-pressed={playing} onClick={playback}>{playing?'Pause':progress<3?'Continue the path':'Replay this path'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>{progress<3&&<button type="button" onClick={()=>{setPlaying(false);setProgress(3);}}>Show the result <span aria-hidden="true">→</span></button>}</div>}
  <div className="ss-reading" role="status" aria-live={playing?'off':'polite'} aria-atomic="true"><h5>{stateTitle}</h5><p>{stateDetail}</p></div>
  <p className="ss-boundary">An exact, invented toy: four reviews, two handcrafted dictionaries, one fixed classifier. No model is trained here. “Remove” sets known feature activations to zero; it does not erase a concept from a language model.</p>
  <details className="ss-depth"><summary>Try bundled pieces · test all four reviews</summary><div>
   <p>Both dictionaries rebuild exactly the same four input coordinates before removal. Their pieces package those coordinates differently.</p>
   <div className="ss-dictionaries" role="group" aria-label="Choose the toy feature dictionary">{(['separate','bundled'] as const).map(value=><button type="button" key={value} aria-pressed={dictionary===value} onClick={()=>chooseDictionary(value)}>{SAE_DICTIONARIES[value].label}<small>{value==='separate'?'Product and feeling have their own pieces':'Each piece carries product and feeling'}</small></button>)}</div>
   <div className="ss-dictionary-pieces" aria-label="Declared feature types">{SAE_DICTIONARIES[dictionary].atoms.map((piece,index)=><div key={piece.id} data-selected={result.selected[index]} data-zeroed={removed&&result.selected[index]}><svg viewBox="-32 -22 64 44" aria-hidden="true"><PieceIcon vector={piece.vector}/></svg><span>{piece.label}</span><small>{removed&&result.selected[index]?'Set to 0':result.selected[index]?'Selected by our rule':'Kept by our rule'}</small></div>)}</div>
   <p>Our rule removes <strong>every feature type with a feeling coordinate</strong>: 2 of 4 separate types, or all 4 bundled types. This is a different removal budget, not a fair ranking of real SAE architectures. For the current review, {removed?result.activeRemovedCount:0} active piece is removed.</p>
   <div className="ss-tray-heading"><h5>Four toy reviews. Same fixed sorter.</h5><span>{tray.correct} / {tray.total} right <small>in this toy only</small></span></div>
   <div className="ss-test-tray">{tray.outcomes.map(outcome=><button type="button" key={outcome.review.id} aria-pressed={reviewId===outcome.review.id} onClick={()=>chooseReview(outcome.review.id)}><span>{outcome.review.text}</span><strong>{outcome.classification.shelf}<i aria-hidden="true">{outcome.correct?'✓':outcome.classification.shelf==='Unsorted'?'—':'×'}</i></strong><small>Product: {outcome.expected} · score {signed(outcome.classification.score)}</small></button>)}</div>
   <p className="ss-small">These counts are calculated from the four sentences above. They are not SAEBench results, model accuracy estimates, or evidence that a particular architecture is best.</p>
  </div></details>
  <details className="ss-depth"><summary>Recalculate the toy · inspect its assumptions</summary><div>
   <p>A whole word marks a coordinate once: <strong>novel → Book; album → CD; loved → Liked; hated → Disliked.</strong> These are authored vocabulary rules. The product word supplies the answer used to check the sorter.</p>
   <div className="ss-calculation"><table><caption>Current review · same weights before and after removal</caption><thead><tr><th scope="col">Coordinate</th><th scope="col">Input</th><th scope="col">After pieces added</th><th scope="col">Fixed weight</th><th scope="col">Contribution</th></tr></thead><tbody>{SAE_AXES.map((axis,index)=><tr key={axis}><th scope="row">{axis}</th><td>{result.input[index]}</td><td>{result.reconstruction[index]}</td><td>{signed(SAE_CLASSIFIER_WEIGHTS[index])}</td><td>{signed(result.classification.contributions[index])}</td></tr>)}</tbody><tfoot><tr><th scope="row" colSpan={4}>Sum</th><td>{signed(result.classification.score)}</td></tr></tfoot></table></div>
   <p>Positive sum → Books. Negative sum → CDs. Zero → Unsorted. The weights are chosen by us, not learned from reviews. Dictionaries are hand-declared, and the classifier stays fixed after removal.</p>
   <p>We know the sentiment pieces from their declared coordinates. Selecting them requires no discovery or probe training in this toy. Rebuilding the input means adding each active piece’s four coordinates.</p>
   <div className="ss-calculation"><table><caption>{SAE_DICTIONARIES[dictionary].label} · declared dictionary and current activations</caption><thead><tr><th scope="col">Piece</th><th scope="col">[Book, CD, Liked, Disliked]</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>{SAE_DICTIONARIES[dictionary].atoms.map((piece,index)=><tr key={piece.id}><th scope="row">{piece.label}</th><td>[{piece.vector.join(', ')}]</td><td>{result.activations[index]}</td><td>{result.after[index]}</td></tr>)}</tbody></table></div>
   <p className="ss-small">Frozen teaching specification: {SAE_SEPARATION_MANIFEST.id}. The initial biased examples would be liked books and disliked CDs, but this scene does not fit a classifier to them. No equal-budget comparison, architecture winner or universal removal guarantee follows.</p>
  </div></details>
  <details className="ss-depth ss-sources"><summary>What comes from SAEBench?</summary><div>
   {SAE_SEPARATION_RESEARCH_NOTE.map(note=><p key={note}>{note}</p>)}
   <nav aria-label="Primary source sections for the feature separation exercise">{SAE_SEPARATION_MANIFEST.sourceSections.map(section=><a key={section.anchor} href={`${SAE_SEPARATION_PAPER}#${section.anchor}`} target="_blank" rel="noreferrer">{section.label} ↗</a>)}</nav>
   <p className="ss-small">Selected reading checked {SAE_SEPARATION_MANIFEST.checkedOn}: §3.4, Appendix D’s SCR method and class pairs, and §5. The four reviews, dictionaries, weights, removal rule, drawing and toy outcomes are authored. They replay no trained SAE or published individual review.</p>
  </div></details>
  <figcaption>Local calculation · no AI calls · no saved settings or learner progress</figcaption>
  {compact&&<a className="ss-full-link" href="#/research/saebench" {...contextLink}>Open the source and argument{contextInNewTab?' in a new tab':''} →</a>}
 </figure>;
}
