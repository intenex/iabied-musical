import {useId,useState} from 'react';
import {OTHELLO_EXAMPLE,OTHELLO_PAPER,OTHELLO_RULES,OTHELLO_TRANSCRIPT,othelloBrackets,othelloIndex,othelloIntervention,othelloSquare,type OthelloBoard} from './othello-intervention-model.ts';
import './othello-intervention.css';

const ORIGINAL=OTHELLO_EXAMPLE.board,PLAYER=OTHELLO_EXAMPLE.player;
const OCCUPIED=ORIGINAL.flatMap((cell,i)=>cell?[i]:[]);
const colorName=(cell:number)=>cell===1?'black':cell===-1?'white':'empty';
const center=(index:number)=>({x:66+(index%8)*44,y:66+Math.floor(index/8)*44});

function Board({board,tile,flipped,added,removed,legal,line,uid}:{board:OthelloBoard;tile:number;flipped:boolean;added:number[];removed:number[];legal:number[];line:number[];uid:string}){
 const points=line.map(index=>{const p=center(index);return `${p.x},${p.y}`;}).join(' ');
 return <svg className="oi-board" viewBox="0 0 440 440" role="img" aria-labelledby={`${uid}-board-title ${uid}-board-desc`}>
  <title id={`${uid}-board-title`}>{flipped?'Edited internal board':'Original internal board'} · Black to move</title>
  <desc id={`${uid}-board-desc`}>{board.flatMap((cell,i)=>cell?[`${othelloSquare(i)} ${colorName(cell)}`]:[]).join('; ')}. {othelloSquare(tile)} is the selected tile. Current legal moves: {legal.map(othelloSquare).join(', ')}.{flipped?` Added: ${added.map(othelloSquare).join(', ')||'none'}. Removed: ${removed.map(othelloSquare).join(', ')||'none'}.`:''} The highlighted line explains move {othelloSquare(line[0])}.</desc>
  <defs>
   <linearGradient id={`${uid}-frame`} x2=".7" y2="1"><stop stopColor="#8891a3"/><stop offset=".22" stopColor="#1f242e"/><stop offset=".65" stopColor="#0d121b"/><stop offset="1" stopColor="#566a60"/></linearGradient>
   <radialGradient id={`${uid}-felt`} cx="30%" cy="15%" r="100%"><stop stopColor="#39465f"/><stop offset="1" stopColor="#151a23"/></radialGradient>
   <radialGradient id={`${uid}-black`} cx="30%" cy="22%" r="80%"><stop stopColor="#948d7f"/><stop offset=".18" stopColor="#3a4252"/><stop offset=".65" stopColor="#081118"/><stop offset="1" stopColor="#02070c"/></radialGradient>
   <radialGradient id={`${uid}-white`} cx="30%" cy="22%" r="85%"><stop stopColor="#fffdf0"/><stop offset=".5" stopColor="#e2e6d6"/><stop offset="1" stopColor="#979fae"/></radialGradient>
  </defs>
  <rect className="oi-board-shadow" x="29" y="34" width="382" height="380" rx="12"/>
  <rect x="30" y="30" width="380" height="380" rx="10" fill={`url(#${uid}-frame)`} stroke="#747f93" strokeWidth="1"/>
  <rect x="43" y="43" width="354" height="354" rx="2" fill={`url(#${uid}-felt)`} stroke="#a0b2a0" strokeOpacity=".4"/>
  {Array.from({length:8},(_,i)=><g key={i} className="oi-coordinates"><text x={66+i*44} y="22" textAnchor="middle">{String.fromCharCode(65+i)}</text><text x="20" y={72+i*44} textAnchor="middle">{i+1}</text></g>)}
  {Array.from({length:64},(_,index)=>{const p=center(index);return <rect key={index} x={p.x-22} y={p.y-22} width="44" height="44" fill={(Math.floor(index/8)+index%8)%2?'#c0d6ad':'#020c10'} fillOpacity=".035" stroke="#a4c6ad" strokeOpacity=".13"/>;})}
  {[162,338].flatMap(x=>[162,338].map(y=><circle key={`${x}-${y}`} cx={x} cy={y} r="2.5" fill="#90ad99" fillOpacity=".45"/>))}
  <polyline className="oi-rule-path" points={points} data-valid={flipped} />
  {board.map((cell,index)=>{if(!cell)return null;const p=center(index);return <g key={index} className={index===tile?'oi-disc oi-selected-disc':'oi-disc'} data-color={colorName(cell)}>
   <ellipse cx={p.x} cy={p.y+4} rx="17" ry="17" fill="#020a0f" fillOpacity=".7"/>
   <circle cx={p.x} cy={p.y} r="17" fill={`url(#${uid}-${colorName(cell)})`} stroke={cell===1?'#82979b':'#f0f0d9'} strokeWidth=".8"/>
   <path d={`M${p.x-10} ${p.y-11}q10-7 20 0`} fill="none" stroke={cell===1?'#ccdcd8':'#fffdf0'} strokeOpacity=".55" strokeWidth="1"/>
  </g>;})}
  {legal.map(index=>{const p=center(index),isAdded=added.includes(index);return <g key={index} className="oi-legal-mark" data-added={isAdded}><circle cx={p.x} cy={p.y} r={isAdded?13:8}/>{isAdded?<path d={`M${p.x-5} ${p.y}h10M${p.x} ${p.y-5}v10`}/>:null}</g>;})}
  {removed.map(index=>{const p=center(index);return <g key={index} className="oi-removed-mark"><circle cx={p.x} cy={p.y} r="13"/><path d={`M${p.x-5} ${p.y-5}l10 10m0-10-10 10`}/></g>;})}
  {(()=>{const p=center(tile);return <g className="oi-selected-square"><rect x={p.x-21} y={p.y-21} width="42" height="42" rx="4"/><path d={`M${p.x-21} ${p.y-13}v-8h8m26 0h8v8m0 26v8h-8m-26 0h-8v-8`}/></g>;})()}
 </svg>;
}

function MoveSet({moves,added=[],removed=[]}:{moves:number[];added?:number[];removed?:number[]}){
 return <div className="oi-move-set">{moves.map(move=><span key={move} className={added.includes(move)?'oi-move-added':removed.includes(move)?'oi-move-removed':''}><i aria-hidden="true">{added.includes(move)?'+':removed.includes(move)?'×':'○'}</i>{othelloSquare(move)}{added.includes(move)?<span className="oi-sr"> newly legal</span>:removed.includes(move)?<span className="oi-sr"> no longer legal on the edited board</span>:null}</span>)}</div>;
}

export function OthelloInterventionLab(){
 const uid=`oi-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const [tile,setTile]=useState(othelloIndex('D4')),[flipped,setFlipped]=useState(false);
 const current=othelloIntervention(ORIGINAL,PLAYER,tile,flipped),preview=othelloIntervention(ORIGINAL,PLAYER,tile,true);
 const witness=preview.added[0],line=othelloBrackets(preview.edited,witness,PLAYER)[0];
 const beforeName=colorName(ORIGINAL[tile]),afterName=colorName(preview.edited[tile]);
 const lineValid=othelloBrackets(current.edited,witness,PLAYER).length>0;
 const ruleReason=lineValid?'Black at both ends: the white disc'+(line.length>3?'s are':' is')+' bracketed.':current.edited[line[1]]===PLAYER?`The adjacent disc at ${othelloSquare(line[1])} is already black. There is no white disc to trap along this line.`:`No closing black disc at ${othelloSquare(line[line.length-1])}: the line does not bracket white.`;
 return <section className="oi-lab" data-study="othello-world-model" data-flipped={flipped} data-tile={othelloSquare(tile)} aria-labelledby={`${uid}-title`}>
  <header><p className="oi-kicker">Othello-GPT · test an internal explanation</p><h2 id={`${uid}-title`}>Reading the board<br/><em>is only the first question.</em></h2><p>If a predictor uses the board it represents, changing that board should change its answer. Try one tile.</p></header>
  <p className="oi-boundary">Authored toy hypotheses · exact game rules · no AI running</p>
  <div className="oi-transcript"><span><b>Input stays fixed</b><small>Black, then White</small></span><ol aria-label="Unchanged move transcript">{OTHELLO_TRANSCRIPT.map((move,i)=><li key={move}><i className={i===0?'oi-black-token':'oi-white-token'} aria-hidden="true"/>{move}</li>)}</ol><span className="oi-locked" aria-label="Transcript is unchanged">Same two moves</span></div>
  <div className="oi-action"><button type="button" className="oi-flip" aria-pressed={flipped} onClick={()=>setFlipped(value=>!value)}><span>{flipped?`Restore ${othelloSquare(tile)}`:`Flip internal tile ${othelloSquare(tile)}`}</span><span aria-hidden="true">{flipped?'↶':`${ORIGINAL[tile]===1?'●':'○'} → ${ORIGINAL[tile]===1?'○':'●'}`}</span></button><p>{othelloSquare(tile)}: <b>{flipped?afterName:beforeName}</b>{flipped?` · originally ${beforeName}`:' · the outlined disc below'}. This edit is not a legal game move.</p></div>
  <div className="oi-bench">
   <figure className="oi-board-panel"><figcaption><span>01 / Internal board · Black to move</span><strong>{flipped?'After the color flip':'Before the color flip'}</strong></figcaption><Board board={current.edited} tile={tile} flipped={flipped} added={current.added} removed={current.removed} legal={current.after} line={line} uid={uid}/><div className="oi-board-key"><span><i>○</i> Legal now</span>{flipped?<><span className="oi-added-key"><i>⊕</i> Newly legal</span><span className="oi-removed-key"><i>⊗</i> No longer legal</span></>:<span className="oi-tile-key"><i>□</i> Selected tile</span>}</div></figure>
   <div className="oi-hypotheses"><div className="oi-hypothesis-heading"><span>02 / Two toy hypotheses</span><p>These outputs follow two rules we wrote. They are <strong>not Othello-GPT predictions.</strong></p></div>
    <article className="oi-hypothesis oi-readout"><div className="oi-hypothesis-top"><span>A</span><h3>Board is only a readout</h3><b>{current.before.length}<small>moves</small></b></div><MoveSet moves={current.before} removed={current.removed}/><p>Keep the original output. The board edit has no route to the answer in this toy.</p></article>
    <article className="oi-hypothesis oi-causal"><div className="oi-hypothesis-top"><span>B</span><h3>Board drives the answer</h3><b>{current.after.length}<small>moves</small></b></div><MoveSet moves={current.after} added={current.added}/><p>Recompute legal moves from the current board. {flipped?'This toy follows your edit.':'Both hypotheses agree before the edit.'}</p></article>
    <p className="oi-verdict" role="status" aria-live="polite" aria-atomic="true">{flipped?<><strong>{current.added.length} newly legal · {current.removed.length} no longer legal</strong>The two toy outputs now differ. The real experiment asks which pattern a trained model follows.</>:<><strong>Same input. Same initial output.</strong>Flip the outlined disc to separate the two hypotheses.</>}</p>
   </div>
  </div>
  <div className="oi-rule"><div><p className="oi-kicker">One line explains a new move</p><h3>Why {othelloSquare(witness)} {lineValid?'becomes legal':'is not legal yet'}</h3><p>A black disc must trap at least one white disc against another black disc, along a straight line.</p></div><div className="oi-bracket-example" data-valid={lineValid}><div className="oi-bracket-cells">{line.map((index,i)=><div key={index}><span className={`oi-rule-disc ${i===0?'oi-proposed':current.edited[index]===1?'oi-rule-black':'oi-rule-white'}`}>{i===0?<span aria-hidden="true">+</span>:null}</span><b>{othelloSquare(index)}</b><small>{i===0?'Place black':index===tile?`${colorName(current.edited[index])} · ${flipped?'edited':'selected'} tile`:colorName(current.edited[index])}</small></div>)}</div><p>{ruleReason}</p></div></div>
  <details className="oi-options"><summary>Try a different internal tile</summary><div><label htmlFor={`${uid}-tile`}>Choose an occupied square<select id={`${uid}-tile`} value={tile} onChange={event=>{setTile(Number(event.target.value));setFlipped(false);}}>{OCCUPIED.map(index=><option key={index} value={index}>{othelloSquare(index)} · {colorName(ORIGINAL[index])}</option>)}</select></label><p>Choosing a tile restores the original board. Flip it to test another counterfactual. Only the chosen color changes; no extra move enters the transcript.</p></div></details>
  <details className="oi-receipt"><summary>What did the actual model do?</summary><div><p className="oi-kicker">Published experiment · separate from this toy</p><p>The researchers changed activations so a probe reported one altered board tile, then checked the model’s move predictions against the altered board’s legal moves. Predictions shifted toward the altered state, including positions unreachable through legal play.</p><p>They intervened across successive layers: an edit at only one layer could be corrected by later computation. This supports a causal role for the representation in this controlled game; it does not establish general language understanding or a complete model explanation.</p><p className="oi-receipt-limit">Our board starts from an authored replay of a rules example. We calculate legality, not model probabilities or activations. Hypothesis A freezes the original move set; hypothesis B runs the rules again. Their perfect behavior is built into this exercise.</p><a href={`${OTHELLO_PAPER}#S4.SS1`} target="_blank" rel="noreferrer">The paper · §4.1 intervention technique ↗</a><a href={`${OTHELLO_PAPER}#S4.SS2`} target="_blank" rel="noreferrer">§4.2 predictions and ground-truth checks ↗</a><a href={OTHELLO_RULES} target="_blank" rel="noreferrer">World Othello Federation · rules and opening example ↗</a></div></details>
 </section>;
}
