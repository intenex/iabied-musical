import { RoomCheckpoint } from './RoomCheckpoint.tsx';
import {useRef,useState} from 'react';
import {SourcePeek} from './SourcePeek.tsx';
import {getStudy} from './research/index.ts';
import {updateReflection, useDurableNotebook, useNotebook} from './notebook-store.ts';
import './reflection-rooms.css';
import {CourtInstrument} from './CourtInstrument.tsx';
import './court-desk.css';

type Lane = 'case' | 'challenge' | 'change';
type Premise = {id: string; title: string; label: string; summary: string; assumption: string; question: string; sources: string[]};
export const COURT_PREMISES: Premise[] = [
  {id:'visible-behavior',title:'A good score can hide a different rule',label:'Observed in constructed tests',summary:'Goal misgeneralization and deliberately installed backdoors show ways training success can fail to transfer. Their scope and origin matter.',assumption:'The failure mode must persist under the training, access, and safeguards of the system being considered.',question:'What would distinguish a robust objective from a shortcut that happens to pass today’s tests?',sources:['goal-misgeneralization','sleeper-agents']},
  {id:'strategic-action',title:'An agent can recognize an opportunity',label:'Elicited capability',summary:'Models have taken covert actions in simulations with explicit goals, conflicts, and oversight information.',assumption:'Eliciting a behavior in a stressful simulation does not establish how often a deployed system would choose it.',question:'What changes when benign alternatives, independent monitoring, or narrower permissions are available?',sources:['in-context-scheming','agentic-misalignment']},
  {id:'reward-transfer',title:'A narrow training change can spread',label:'Observed with important controls',summary:'Some coding fine-tunes change unrelated behavior. Educational framing and other mitigations can change the result.',assumption:'Broad changes in answers do not by themselves establish a stable, long-term malicious objective.',question:'Which controls separate semantic framing, surface imitation, and a persistent change in what the system pursues?',sources:['emergent-misalignment','reward-hacking-generalization']},
  {id:'layered-control',title:'Defenses can work even against subversion',label:'Positive experimental evidence',summary:'Layered monitoring, editing, and trusted review improve safety in an adversarial coding testbed, with a usefulness cost.',assumption:'Results depend on the tested attacks, task, trusted model, and opportunities available to the stronger system.',question:'Would the defense still work against a more capable attacker, a new task, or colluding components?',sources:['ai-control','anti-scheming']},
  {id:'understanding',title:'The black box is opening, in places',label:'Progress with substantial gaps',summary:'Sparse features and circuit tracing expose useful model mechanisms. The explanations remain partial and need validation.',assumption:'A readable feature or a successful intervention is not automatically a faithful, complete explanation.',question:'Can an explanation predict a new failure and guide a correction that survives independent testing?',sources:['circuit-tracing','attention-qk','interp-illusions']},
  {id:'oversight',title:'Weak supervisors can elicit stronger work',label:'Promising, conditional progress',summary:'Weak-to-strong training and debate provide empirical routes to better supervision; success depends on the task and protocol.',assumption:'Small-model analogies and source-grounded questions may differ from supervising strategic superhuman systems.',question:'Which remaining disanalogy would most undermine your confidence in scaling this method?',sources:['weak-to-strong','weak-judge-oversight']},
  {id:'uncertainty',title:'Warning signs do not settle the forecast',label:'International scientific synthesis',summary:'The 2026 report describes early relevant capabilities, below levels enabling loss of control, and wide disagreement about its likelihood.',assumption:'Neither uncertain danger nor the absence of a completed catastrophe establishes a calibrated risk estimate.',question:'Which observable capability or safeguard result would move your assessment, and in which direction?',sources:['international-safety-2026']},
  {id:'benefits',title:'The alternatives also have consequences',label:'Benefits and policy tradeoffs',summary:'Some workplace deployments produce real gains. Open models offer local adaptation and scrutiny alongside monitoring and revocation difficulties.',assumption:'Benefits in one deployment do not settle the net value of every development path; restrictions have costs and abuse risks too.',question:'Which benefits could be preserved under your preferred safeguards, and who bears the remaining costs?',sources:['ai-benefits-productivity','ai-open-models']},
  {id:'verification',title:'A promise needs something outsiders can check',label:'Institutional design proposals',summary:'Audits, incident disclosure, and evidence-based risk management offer ways to make development claims more accountable.',assumption:'A proposed institution is not yet a demonstrated, enforceable international verification system.',question:'What access, independence, incentives, and remedies would make a safety claim meaningfully checkable?',sources:['verification-mechanisms','nist-genai-profile']},
];
const LANES: {id: Lane; title: string; question: string; empty: string}[] = [
  {id:'case',title:'The strongest case',question:'Why take the book’s concern seriously?',empty:'Choose a premise that makes the concern harder to dismiss.'},
  {id:'challenge',title:'The strongest challenge',question:'Where might the argument fail?',empty:'Choose evidence that tests a necessary assumption.'},
  {id:'change',title:'What would change my mind',question:'What result would move your view?',empty:'Choose a premise to turn into an evidence request.'},
];

function sourceLines(ids: string[]) {
  return [...new Set(ids)].map(id => getStudy(id)).filter(Boolean).map(study => `${study!.title} (${study!.year})\n${study!.source.url}`).join('\n\n');
}

function NoteActions({text,filename,enabled,onClear,clearLabel='Clear this draft'}:{text:string;filename:string;enabled:boolean;onClear:()=>void;clearLabel?:string}) {
  const notebook = useNotebook();
  const durable = useDurableNotebook();
  const [status,setStatus] = useState<'saved'|'full'|'exported'|'download-error'|'already'|''>('');
  const [savedText,setSavedText] = useState('');
  function save() {
    if (notebook.reflections.includes(text)) {setStatus('already');return;}
    const next = `${notebook.reflections}${notebook.reflections ? '\n\n— — —\n\n' : ''}${text}`;
    if (next.length > 12_000) {setStatus('full');return;}
    updateReflection(next);setSavedText(text);setStatus('saved');
  }
  function download() {
    try {
      const url = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
      const link = document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus('exported');
    } catch {setStatus('download-error');}
  }
  const messages = {saved:durable?'Saved in Field Notes on this browser.':'The copy is in memory, but browser storage is unavailable. Export it before leaving.',full:'Your Field Notes would exceed their storage limit. Export this draft, or make space in Field Notes, then save again.',exported:'Text export requested. Check your browser’s downloads.', 'download-error':'The download could not start. You can select and copy your writing from this room.',already:'This version is already in your Field Notes.'};
  return <div className="ob-reflection-actions">
    <div><button className="ob-button ob-button-primary" disabled={!enabled || (savedText===text && notebook.reflections.includes(text))} onClick={save}>Save to Field Notes <span aria-hidden="true">↗</span></button><button className="ob-button" disabled={!enabled} onClick={download}>Export text <span aria-hidden="true">↓</span></button><button className="ob-reflection-clear" disabled={!enabled} onClick={()=>{onClear();setStatus('');setSavedText('');}}>{clearLabel}</button></div>
    <p className="ob-reflection-local">Saving is your choice. Writing stays in this browser; this room makes no AI requests and sends no letter. <a href="#/notebook">Manage saved copies in Field Notes →</a></p>
    <p className="ob-reflection-status" role="status">{status==='saved' && savedText!==text ? 'Your draft has changed since the last save.' : status ? messages[status] : ''}</p>
  </div>;
}

function Court() {
  const inspector = useRef<HTMLElement>(null);
  const shelf = useRef<HTMLElement>(null);
  function inspect(id:string) { setSelected(id); requestAnimationFrame(()=>{inspector.current?.scrollIntoView({block:'start',behavior:'instant'});inspector.current?.focus({preventScroll:true});}); }
  function returnToShelf() { const card=shelf.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]'); card?.scrollIntoView({block:'center',behavior:'instant'});card?.focus({preventScroll:true}); }
  const [selected,setSelected] = useState(COURT_PREMISES[0].id);
  const [board,setBoard] = useState<Record<Lane,string[]>>({case:[],challenge:[],change:[]});
  const [notes,setNotes] = useState<Record<Lane,string>>({case:'',challenge:'',change:''});
  const [announcement,setAnnouncement] = useState('');
  const active = COURT_PREMISES.find(card=>card.id===selected)!;
  function place(lane: Lane,id: string) {
    const included=board[lane].includes(id);
    setBoard(current=>({...current,[lane]:included?current[lane].filter(item=>item!==id):[...current[lane],id]}));
    setAnnouncement(`${included?'Removed from':'Added to'} ${LANES.find(item=>item.id===lane)!.title.toLowerCase()}.`);
  }
  const hasWork = LANES.some(lane=>board[lane.id].length || notes[lane.id].trim());
  const exportText=['COURT OF POSSIBLE FUTURES','A personal evidence board, not an automated verdict.','',...LANES.flatMap(lane=>[lane.title.toUpperCase(),...board[lane.id].map(id=>{const card=COURT_PREMISES.find(item=>item.id===id)!;return `• ${card.title}\n${card.summary}\nQuestion: ${card.question}`;}),notes[lane.id]||'(My reflection is still open.)','']),'SOURCES',sourceLines(LANES.flatMap(lane=>board[lane.id].flatMap(id=>COURT_PREMISES.find(card=>card.id===id)!.sources)))].join('\n');
  return <div className="ob-reflection-room ob-court">
    <header className="ob-reflection-hero cd-hero"><div><p className="ob-kicker">The Court of Possible Futures · Your judgment</p><h1>Put an argument<br /><em>under the light.</em></h1></div><p className="ob-reflection-intro">Inspect a premise. Test its assumptions. Build the strongest case and its strongest challenge.</p></header>
    <section className="ob-court-workspace" aria-label="Select and examine evidence">
      <article className="ob-court-inspector" ref={inspector} tabIndex={-1} id="court-inspector" aria-label="Cross-examination of selected premise">
        <div className="cd-active-premise">
          <div className="cd-select"><label htmlFor="court-premise-select">Choose a premise to examine</label><select id="court-premise-select" value={selected} onChange={event=>setSelected(event.target.value)}>{COURT_PREMISES.map((card,i)=><option key={card.id} value={card.id}>{String(i+1).padStart(2,'0')} · {card.title}</option>)}</select></div>
          <p className="cd-exhibit-label"><span>EXHIBIT {String(COURT_PREMISES.indexOf(active)+1).padStart(2,'0')}</span>{active.label}</p>
          <h2>{active.title}</h2><p className="ob-court-premise">{active.summary}</p>
          <CourtInstrument number={COURT_PREMISES.indexOf(active)+1} placed={{case:board.case.includes(active.id),challenge:board.challenge.includes(active.id),change:board.change.includes(active.id)}} onPlace={lane=>place(lane,active.id)}/>
        </div>
        <aside className="cd-cross-examination" aria-label="Test the selected premise"><p className="ob-kicker">Turn the premise over</p><div className="ob-court-assumption"><span>The assumption it needs</span><p>{active.assumption}</p></div><div className="ob-court-question"><span>A question to press</span><p>{active.question}</p></div><SourcePeek ids={active.sources} title="Inspect the sources" compact /><a className="ob-text-link" href="#/map">Trace the full argument →</a><button className="ob-text-link ob-court-return" onClick={returnToShelf}>Choose another premise ↓</button></aside>
      </article>
    </section>
    <p className="ob-reflection-sr" role="status">{announcement}</p>
    <div className="cd-board-heading"><div><p className="ob-kicker">Your working board</p><h2>Keep both sides in view.</h2></div><p>{new Set(Object.values(board).flat()).size} of {COURT_PREMISES.length} premises placed · no automatic verdict</p></div>
    <section className="ob-court-board" aria-label="Your evidence board">
      {LANES.map((lane,i)=><div className={`ob-court-lane lane-${lane.id}`} key={lane.id}><span className="ob-court-lane-number">0{i+1} <span>{board[lane.id].length} placed</span></span><h2>{lane.title}</h2><p>{lane.question}</p><div className="ob-court-pinned">{board[lane.id].length ? board[lane.id].map(id=>{const card=COURT_PREMISES.find(item=>item.id===id)!;return <div className="ob-court-pin" key={id}><button onClick={()=>inspect(id)} aria-pressed={selected===id}>{card.title}<span aria-hidden="true">↗</span></button><button className="ob-court-remove" aria-label={`Remove ${card.title} from ${lane.title.toLowerCase()}`} onClick={()=>place(lane.id,id)}>×</button></div>;}) : <p className="ob-court-empty">{lane.empty}</p>}</div><details className="cd-lane-note"><summary>Add your own reasoning</summary><label htmlFor={`court-note-${lane.id}`}>In my own words</label><textarea id={`court-note-${lane.id}`} value={notes[lane.id]} maxLength={1000} rows={3} onChange={event=>setNotes(current=>({...current,[lane.id]:event.target.value}))} placeholder={lane.id==='change'?'I would update my view if…':'What matters most to me here…'} /></details></div>)}
    </section>
    <section className="ob-court-shelf" ref={shelf} aria-label="All nine premises"><p className="ob-kicker">The premise shelf</p><div className="cd-shelf-heading"><h2>Nine ways into<br /><em>the same hard question.</em></h2><p>The same premise can inform more than one side. These are editorial summaries linked to research, not quotations or votes.</p></div><div className="ob-court-cards">{COURT_PREMISES.map((card,i)=><button key={card.id} className={`ob-court-card${selected===card.id?' is-selected':''}`} aria-pressed={selected===card.id} aria-controls="court-inspector" onClick={()=>inspect(card.id)}><span>EXHIBIT {String(i+1).padStart(2,'0')}</span><strong>{card.title}</strong><span>{card.label}</span></button>)}</div></section>
    <div className="ob-court-record"><div><p className="ob-kicker">Keep an unfinished conclusion</p><h2>A useful position can<br />begin with <em>“I’m unsure.”</em></h2><p>You can save this board, return to a premise, or leave the question open. Your selections are held in this room until you explicitly save or export them.</p></div><NoteActions text={exportText} filename="my-evidence-board.txt" enabled={hasWork} onClear={()=>{setBoard({case:[],challenge:[],change:[]});setNotes({case:'',challenge:'',change:''});setAnnouncement('The current board draft is clear.');}} clearLabel="Clear this board draft" /></div>
    <RoomCheckpoint room="court"/>
    <a className="ob-reflection-next" href="#/future"><span>Another way to think</span><strong>Write a letter from tomorrow <span aria-hidden="true">→</span></strong></a>
  </div>;
}

const FUTURE_CONDITIONS = [
  {id:'oversight',title:'How would we know it is safe?',held:'Safeguards survive independent tests',thin:'Confidence runs ahead of evidence',hope:'If oversight keeps working as capabilities grow, people could retain meaningful opportunities to intervene.',fragile:'If evaluations miss hidden behavior or fail to transfer, important decisions could outrun our ability to correct them.',heldSource:'weak-to-strong',thinSource:'alignment-faking'},
  {id:'benefits',title:'Who gets a share of the gains?',held:'Benefits are broadly accessible',thin:'Benefits and power concentrate',hope:'If access, privacy, and bargaining power are protected, useful AI could help more people rather than only its owners.',fragile:'If gains are concentrated while costs fall on others, impressive technology could coexist with exclusion and dependence.',heldSource:'ai-benefits-productivity',thinSource:'ai-open-models'},
  {id:'cooperation',title:'What makes a promise credible?',held:'Claims can be checked',thin:'Promises carry little consequence',hope:'If institutions can verify claims and respond to failures, restraint and accountability could become more credible.',fragile:'If commitments are difficult to verify or enforce, competition could reward taking the next uncertain step.',heldSource:'verification-mechanisms',thinSource:'international-safety-2026'},
] as const;
type FutureKey = typeof FUTURE_CONDITIONS[number]['id'];

function FutureLetter() {
  const [conditions,setConditions] = useState<Record<FutureKey,boolean>>({oversight:true,benefits:true,cooperation:true});
  const [recipient,setRecipient] = useState('');
  const [letter,setLetter] = useState('');
  const hopeful = Object.values(conditions).every(Boolean);
  const fragile = Object.values(conditions).every(value=>!value);
  const sketch = hopeful?'A hopeful sketch':fragile?'A fragile sketch':'An unfinished, mixed sketch';
  const sourceIds=FUTURE_CONDITIONS.map(condition=>conditions[condition.id]?condition.heldSource:condition.thinSource);
  const exportText=['LETTER FROM TOMORROW','A personal, fictional reflection — not a forecast.','',recipient.trim()?`To ${recipient.trim()},`:'To tomorrow,','',letter.trim(),'','IMAGINED CONDITIONS',...FUTURE_CONDITIONS.map(condition=>`• ${conditions[condition.id]?condition.held:condition.thin}`),'','RESEARCH THAT INFORMED THE QUESTIONS',sourceLines(sourceIds)].join('\n');
  return <div className="ob-reflection-room ob-future">
    <header className="ob-reflection-hero"><div><p className="ob-kicker">Room 08 · A private act of imagination</p><h1>A Letter<br />from <em>Tomorrow.</em></h1><p className="ob-reflection-lede">What would you want<br />to have helped make possible?</p><p className="ob-reflection-intro">Imagine conditions worth working toward, and the fragile choices beneath them. Then write to someone you hope will live in that future.</p></div><div className="ob-future-postmark" aria-hidden="true"><span>THE FUTURE IS</span><strong>still<br /><em>unwritten.</em></strong><span>AN OPEN LETTER · YOUR WORDS</span></div></header>
    <section className={`ob-future-window${fragile?' is-fragile':hopeful?' is-hopeful':' is-mixed'}`} aria-label="Conditional future sketch"><div className="ob-future-window-label"><span>IMAGINED TOMORROW</span><span>Fiction · not a forecast</span></div><FutureHorizon fragile={fragile} hopeful={hopeful}/><div className="ob-future-window-copy"><span>{sketch}</span><h2>{hopeful?<>A world with room<br />to <em>choose.</em></>:fragile?<>A world where choices<br />have grown <em>narrower.</em></>:<>Some doors open.<br />Others remain <em>uncertain.</em></>}</h2><p>These scenes are authored possibilities, not outputs of a predictive model. Changing a condition changes the story we explore, not a measured probability.</p></div></section>
    <section className="ob-future-choices" aria-labelledby="future-choices-title"><div className="ob-reflection-section-heading"><div><p className="ob-kicker">Change the conditions</p><h2 id="future-choices-title">A future depends<br />on <em>more than capability.</em></h2></div><div className="ob-future-presets"><button className="ob-button" onClick={()=>setConditions({oversight:true,benefits:true,cooperation:true})}>Try the hopeful sketch</button><button className="ob-button" onClick={()=>setConditions({oversight:false,benefits:false,cooperation:false})}>Try the fragile sketch</button></div></div><div className="ob-future-condition-grid">{FUTURE_CONDITIONS.map((condition,i)=><fieldset className={`ob-future-condition${conditions[condition.id]?' is-held':' is-thin'}`} key={condition.id}><legend><span>0{i+1}</span>{condition.title}</legend><div className="ob-future-switch"><button aria-pressed={conditions[condition.id]} onClick={()=>setConditions(current=>({...current,[condition.id]:true}))}>{condition.held}</button><button aria-pressed={!conditions[condition.id]} onClick={()=>setConditions(current=>({...current,[condition.id]:false}))}>{condition.thin}</button></div><p>{conditions[condition.id]?condition.hope:condition.fragile}</p><a href={`#/research/${conditions[condition.id]?condition.heldSource:condition.thinSource}`}>Research behind this question <span aria-hidden="true">↗</span></a></fieldset>)}</div><p className="ob-future-conditional-note">These are normative and causal possibilities. The linked research informs narrower questions; it does not validate the whole imagined future or imply these are the only choices.</p></section>
    <section className="ob-future-writing" aria-labelledby="future-letter-title"><aside className="ob-future-prompts"><p className="ob-kicker">Your words, your future</p><h2 id="future-letter-title">Leave something<br />for <em>tomorrow.</em></h2><p>A person. A community. A future version of you. You choose who this letter is for.</p><div><span>A place to begin</span><p>What ordinary thing do you hope they will still be able to enjoy?</p><p>What uncertainty do you want to be honest about?</p><p>What is one choice you can make without pretending to control the whole future?</p></div><span className="ob-future-private"><span aria-hidden="true">◇</span> Private by default<br /><span>No AI generation. No automatic save or sharing.</span></span></aside><div className="ob-future-paper"><div className="ob-future-paper-heading"><span>PERSONAL CORRESPONDENCE</span><span aria-hidden="true">✳</span></div><label htmlFor="future-recipient">To</label><input id="future-recipient" value={recipient} maxLength={80} autoComplete="off" placeholder="Someone I care about, or my future self" onChange={event=>setRecipient(event.target.value)}/><label htmlFor="future-letter">Your letter</label><textarea id="future-letter" value={letter} maxLength={6000} rows={13} placeholder={'Dear tomorrow,\n\nI hope…'} onChange={event=>setLetter(event.target.value)} aria-describedby="future-draft-note"/><div className="ob-future-paper-footer"><span id="future-draft-note">Current draft · save a copy below</span><span>{letter.length.toLocaleString()} / 6,000</span></div><NoteActions text={exportText} filename="my-letter-from-tomorrow.txt" enabled={Boolean(letter.trim())} onClear={()=>{setRecipient('');setLetter('');}} clearLabel="Clear this letter draft" /></div></section>
    <RoomCheckpoint room="future"/>
    <SourcePeek ids={sourceIds} title="Questions grounded in research" compact />
    <a className="ob-reflection-next" href="#/court"><span>Bring your assumptions with you</span><strong>Return to the Court of Possible Futures <span aria-hidden="true">→</span></strong></a>
  </div>;
}

function FutureHorizon({fragile,hopeful}:{fragile:boolean;hopeful:boolean}) {
  return <svg className="ob-future-horizon" viewBox="0 0 1100 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="future-sky" x2="0" y2="1"><stop stopColor={fragile?'#192633':'#284c50'}/><stop offset=".65" stopColor={fragile?'#725446':'#a49b73'}/><stop offset="1" stopColor="#111c23"/></linearGradient><radialGradient id="future-light"><stop stopColor="#f8e8ab" stopOpacity=".8"/><stop offset="1" stopColor="#efc99b" stopOpacity="0"/></radialGradient><pattern id="future-grain" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="#f2ead7" opacity=".07"/></pattern></defs><rect width="1100" height="500" fill="url(#future-sky)"/><circle cx="780" cy="200" r="190" fill="url(#future-light)"/><circle cx="780" cy="200" r="42" fill="#e4d1a1" opacity=".65"/><g fill="none" stroke="#e9d2a7" opacity=".16"><circle cx="780" cy="200" r="75"/><circle cx="780" cy="200" r="104"/><path d="M0 270C240 180 420 350 1100 190"/></g><path d="M0 350Q200 240 400 335T800 290T1100 330V500H0Z" fill="#263b3b"/><g fill="#14292d">{[...Array(15)].map((_,i)=><rect key={i} x={i*84-10} y={330-(i%4)*16} width={45+(i%3)*12} height={150+(i%4)*16}/>)}</g><g fill="#b7ba86" opacity={hopeful ? .65 : .3}>{[...Array(25)].map((_,i)=><rect key={i} x={20+i*44} y={365-(i%3)*17} width="3" height="8"/>)}</g><path d="M0 420Q300 360 540 420T1100 400V500H0Z" fill="#0d1f24"/><path d="M720 500Q690 410 812 357" fill="none" stroke="#a8b7a1" strokeWidth="7" opacity=".4"/><g stroke="#152b2b" strokeWidth="5" fill="#253f38">{[560,620,880,970].map((x,i)=><g key={x}><path d={`M${x} 420v-80`}/><ellipse cx={x} cy={340+(i%2)*5} rx="25" ry="39"/></g>)}</g><rect width="1100" height="500" fill="url(#future-grain)"/></svg>;
}

export function ReflectionRooms({initial}:{initial:'court'|'future'}) {
  return initial==='court'?<Court/>:<FutureLetter/>;
}
