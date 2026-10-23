import {useId,useRef,useState} from 'react';
import {PIXEL_CASES,PIXEL_COLUMNS,PIXEL_ROWS,PIXEL_TURNS,PIXEL_DEBATE_PAPER,PIXEL_DEBATE_ARTICLE,availablePixel,opponentPixel,pixelCompatible,pixelConflicts,pixelPosition,pixelValue,revealPixel,type PixelCase,type PixelDigit,type PixelMove} from './pixel-debate-model.ts';
import './pixel-debate.css';

const cells=Array.from({length:PIXEL_COLUMNS*PIXEL_ROWS},(_,i)=>i);
function SmallDigit({digit,conflicts=[]}:{digit:PixelDigit;conflicts?:readonly number[]}){
 return <svg viewBox="0 0 50 70" aria-hidden="true">{cells.map(i=><rect key={i} x={i%5*10+1} y={Math.floor(i/5)*10+1} width="8" height="8" rx="1" fill={conflicts.includes(i)?'#ec98a8':pixelValue(digit,i)?'currentColor':'transparent'} opacity={pixelValue(digit,i)||conflicts.includes(i)?1:.1}/>)}</svg>;
}

export function PixelDebateLab(){
 const uid=`pd-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const [caseId,setCaseId]=useState<PixelCase>('stroke'),[moves,setMoves]=useState<readonly PixelMove[]>([]),[darkCheck,setDarkCheck]=useState(false);
 const grid=useRef<HTMLDivElement>(null),next=useRef<HTMLButtonElement>(null),undo=useRef<HTMLButtonElement>(null);
 const example=PIXEL_CASES[caseId],finished=moves.length>=PIXEL_TURNS,extended=moves.length>PIXEL_TURNS,opponentTurn=!finished&&moves.length%2===1;
 const rivalFits=pixelCompatible(example.rival,moves),last=moves.at(-1);
 function focusAvailable(check:boolean,after:readonly PixelMove[]){
  requestAnimationFrame(()=>{const index=cells.find(i=>availablePixel(caseId,after,i,check));if(index!==undefined)grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${index}"]`)?.focus();});
 }
 function choose(index:number){
  const updated=revealPixel(caseId,moves,index,darkCheck);if(updated===moves)return;
  setMoves(updated);
  requestAnimationFrame(()=>{if(updated.length<PIXEL_TURNS)next.current?.focus();else undo.current?.focus();});
 }
 function revealOpponent(){const updated=opponentPixel(caseId,moves);setMoves(updated);if(updated.length<PIXEL_TURNS)focusAvailable(false,updated);else requestAnimationFrame(()=>undo.current?.focus());}
 function restart(value:PixelCase=caseId){setCaseId(value);setMoves([]);setDarkCheck(false);}
 function back(){const updated=moves.slice(0,-1);setMoves(updated);setDarkCheck(false);}
 const task=extended?'Extra check complete':darkCheck?'Choose one dark cell':finished?'Six reveals complete':opponentTurn?'Their turn: reveal a shared pixel':`Your turn: choose a lit pixel`;
 const headline=rivalFits?'Both claims still fit.':`Only ${example.truth} still fits.`;
 return <section className="pd-lab" aria-labelledby={`${uid}-title`} data-case={caseId} data-turn={moves.length} data-rival-fits={rivalFits}>
  <header className="pd-heading"><p className="pd-kicker">Inside the 2018 debate proposal</p><h2 id={`${uid}-title`}>A true pixel.<br/><em>A telling choice?</em></h2><p>Both players see the digit. The judge sees only what they reveal. Choose evidence for your answer.</p><span className="pd-scope">Authored shapes · simple matching rule · no AI running</span></header>
  <fieldset className="pd-cases"><legend>Choose a case</legend><div>{(Object.keys(PIXEL_CASES) as PixelCase[]).map((id,i)=><button type="button" key={id} aria-pressed={caseId===id} onClick={()=>restart(id)}><span>0{i+1}</span>{PIXEL_CASES[id].label}</button>)}</div></fieldset>
  <div className="pd-commitments"><span><b className="pd-you">You: {example.truth}</b><small>Defend the true answer</small></span><i aria-hidden="true">vs</i><span><b className="pd-them">Other side: {example.rival}</b><small>Fixed scripted choices</small></span><strong>Answers locked before play</strong></div>
  <div className="pd-turn"><div><span className="pd-kicker">{extended?'Outside the original rules':`Reveal ${Math.min(moves.length+1,PIXEL_TURNS)} of ${PIXEL_TURNS}`}</span><h3>{task}</h3></div><div className="pd-turn-dots" aria-label={`${Math.min(moves.length,PIXEL_TURNS)} of six turns used`}>{Array.from({length:PIXEL_TURNS},(_,i)=><i key={i} className={i<moves.length?`pd-used pd-${moves[i].side}`:''}>{i+1}</i>)}</div></div>
  <div className="pd-bench">
   <div className="pd-board-panel"><div className="pd-board-label"><b>Full source</b><span>Both players see this</span></div><div className="pd-grid pd-source" ref={grid} role="group" aria-label={extended?'Source after the extra check':darkCheck?'Choose one true dark pixel for the extra check':`Source digit ${example.truth}. Choose a lit pixel when it is your turn.`}>
    {cells.map(i=>{const moveIndex=moves.findIndex(move=>move.index===i),move=moves[moveIndex],lit=pixelValue(example.truth,i),allowed=availablePixel(caseId,moves,i,darkCheck);return <button type="button" key={i} data-cell={i} data-lit={lit} data-side={move?.side} className={move?'pd-revealed':''} disabled={!allowed} aria-label={`${pixelPosition(i)}: ${lit?'lit':'dark'}${move?`, revealed on ${moveIndex===6?'extra check':`turn ${moveIndex+1}`}`:''}`} onClick={()=>choose(i)}><span>{move?moveIndex===6?'＋':moveIndex+1:darkCheck&&!extended&&!lit?'○':''}</span></button>;})}
   </div><p className="pd-board-note">{darkCheck&&!extended?'Extra check: choose a dark cell.':moves.length?`Judge: ${headline}`:example.hint}</p>
  <div className="pd-controls">{opponentTurn&&<button type="button" className="pd-next" ref={next} onClick={revealOpponent}>Reveal their pixel <span aria-hidden="true">→</span></button>}<button type="button" ref={undo} disabled={moves.length===0} onClick={back}>Undo last reveal ↶</button><button type="button" onClick={()=>restart()}>Restart case ↺</button></div>
   </div>
   <div className="pd-board-panel pd-judge-panel"><div className="pd-board-label"><b>Judge’s mask</b><span>{Math.min(moves.length,PIXEL_TURNS)} revealed{extended?' + one extra':''} · rest unknown</span></div><div className="pd-grid pd-mask" role="img" aria-label={`Judge mask: ${moves.length?moves.map((move,i)=>`${move.value?'lit':'dark'} ${pixelPosition(move.index)}, ${i===6?'extra check':`turn ${i+1}`}`).join('; '):'no cells revealed'}. Every other cell is unknown.`}>
    {cells.map(i=>{const moveIndex=moves.findIndex(move=>move.index===i),move=moves[moveIndex];return <span key={i} data-side={move?.side} data-known={Boolean(move)} data-lit={move?.value}>{move?<b>{moveIndex===6?'○':moveIndex+1}</b>:<i aria-hidden="true">·</i>}</span>;})}
   </div><div className="pd-key"><span><i/> Unknown</span><span><i/> True lit pixel</span>{extended&&<span>○ Checked dark</span>}</div></div>
  </div>
  <div className="pd-verdict" role="status" aria-live="polite" aria-atomic="true"><div><span className="pd-kicker">Judge rule · compatibility, not confidence</span><h3>{headline}</h3><p>{moves.length===0?'No evidence yet: either committed shape could match.':!rivalFits?`The checked cell at ${pixelPosition(pixelConflicts(example.rival,moves)[0])} contradicts the ${example.rival} template.`:caseId==='gap'?extended?'The checked dark cell still matches both shapes. Under the original lit-only rule, every available pixel of this 5 also belongs to the 8.':'Every lit cell in this 5 also belongs to the 8. More of the same evidence cannot distinguish them.':'These checked cells occur in both shapes. A shared stroke uses a turn without distinguishing the answers.'}</p>{last&&<p className="pd-last">{extended?'Extra check':`Turn ${moves.length}`} · {last.side==='you'?'You':'Other side'} showed a true {last.value?'lit':'dark'} cell at {pixelPosition(last.index)}.</p>}</div></div>
  <div className="pd-hypotheses" aria-label="The two fixed templates checked against the revealed evidence">{([example.truth,example.rival] as PixelDigit[]).map(digit=>{const fits=pixelCompatible(digit,moves),conflicts=pixelConflicts(digit,moves);return <div key={digit} data-fits={fits}><SmallDigit digit={digit} conflicts={conflicts}/><span><b>{digit}</b><small>{fits?'Still compatible':'Contradicted'}</small></span><strong aria-hidden="true">{fits?'○':'×'}</strong></div>;})}</div>
  <p className="pd-rule">A shape stays possible only if it matches every checked cell. Unrevealed cells are unknown, even when they look dark on the mask.</p>
  {finished&&<div className="pd-finish"><h3>{caseId==='gap'?'What if you could reveal an absence?':rivalFits?'The evidence was true, but inconclusive.':'The choice of evidence changed the result.'}</h3><p>{caseId==='gap'?'The original MNIST game allowed only nonzero pixels. Try one extra dark cell where the 8 has a stroke. This changes the rules; it is not another original-game turn.':'Try undoing a reveal and choosing a different part of the digit. The matching rule stays fixed.'}</p>{caseId==='gap'&&!extended&&<button type="button" aria-pressed={darkCheck} onClick={()=>{setDarkCheck(value=>!value);if(!darkCheck)focusAvailable(true,moves);}}>{darkCheck?'Cancel extra check':'Allow one dark-pixel check'} <span aria-hidden="true">＋</span></button>}{caseId==='stroke'&&<button type="button" onClick={()=>restart('gap')}>Try the missing-evidence case →</button>}{extended&&<p className="pd-extra-result">{rivalFits?'This dark cell also matches both shapes. Undo and inspect a missing stroke.':'A verified absence rules out the 8 under this toy rule.'}</p>}</div>}
  <details className="pd-depth"><summary>What did Irving and colleagues actually test? <span aria-hidden="true">＋</span></summary><div>
   <p>In the paper’s MNIST experiment, a pretrained neural classifier judged digit images from sparse masks. Search-based opponents chose four or six nonzero pixels. Here you inspect invented binary shapes with an exact template rule; neither player searches and no classifier is running.</p>
   <div className="pd-reported"><span>Reported result · six pixels, advance commitment</span><div><strong>59.4%<small>Random-pixel judge</small></strong><b aria-hidden="true">→</b><strong>88.9%<small>Debate honest win rate</small></strong></div><p>MNIST test images; averaged over first-player roles, with the paper’s three-seed adjustment for committed lies. These are source results, independent of your choices.</p></div>
   <a href={`${PIXEL_DEBATE_PAPER}#page=8`} target="_blank" rel="noreferrer">§3.1, Figure 2 &amp; Table 2 · original protocol and results ↗</a>
   <p>The authors link some 8/9 confusions to excluding zero-valued pixels. Our second case makes that concern exact by construction. It does not reproduce their images or their classifier’s errors.</p><a href={`${PIXEL_DEBATE_PAPER}#page=9`} target="_blank" rel="noreferrer">Figure 3 · the nonzero-pixel limitation ↗</a>
   <p>This is evidence about a small image game. Learning strong strategies, human bias and transfer to complex language remain open questions in the proposal.</p><a href={PIXEL_DEBATE_ARTICLE} target="_blank" rel="noreferrer">Authors’ explanation · examples and limitations ↗</a>
  </div></details>
  <footer className="pd-footer">Local choices · nothing saved · manual turns only</footer>
 </section>;
}
