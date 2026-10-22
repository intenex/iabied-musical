import { RoomCheckpoint } from './RoomCheckpoint.tsx';
import {useEffect,useRef,useState} from 'react';
import {SourcePeek} from './SourcePeek.tsx';
import {SourceReader} from './SourceReader.tsx';
import type {GuideSource} from './guide-stream.ts';
import {getStudy} from './research/index.ts';
import {updateReflection, useDurableNotebook, useNotebook} from './notebook-store.ts';
import './reflection-rooms.css';
import {CourtInstrument} from './CourtInstrument.tsx';
import {CourtInference} from './CourtInference.tsx';
import {emptyCourtReading,courtRecord,type CourtReading,type CourtRecord} from './court-inference-model.ts';
import {getCourtExhibit} from './court-exhibits.tsx';
import './court-desk.css';
import {FutureWorkbench,FUTURE_CONDITIONS,type FutureConditions} from './FutureWorkbench.tsx';

type Lane = 'case' | 'challenge' | 'change';
type Premise = {id: string; title: string; label: string; summary: string; assumption: string; question: string; sources: string[]};
export const COURT_PREMISES: Premise[] = [
  {id:'visible-behavior',title:'A good score can hide a different rule',label:'Observed in constructed tests',summary:'In constructed tests, systems can pass training but later follow the wrong goal or a deliberately planted hidden rule. How the failure was created and tested matters.',assumption:'The failure mode must persist under the training, access, and safeguards of the system being considered.',question:'What would distinguish a robust objective from a shortcut that happens to pass today’s tests?',sources:['goal-misgeneralization','sleeper-agents']},
  {id:'strategic-action',title:'An agent can recognize an opportunity',label:'Behavior produced in a test',summary:'Models have taken covert actions in simulations with explicit goals, conflicts, and oversight information.',assumption:'Eliciting a behavior in a stressful simulation does not establish how often a deployed system would choose it.',question:'What changes when benign alternatives, independent monitoring, or narrower permissions are available?',sources:['in-context-scheming','agentic-misalignment']},
  {id:'reward-transfer',title:'A narrow training change can spread',label:'Observed with important controls',summary:'Further training on some coding examples changes answers on unrelated topics. Presenting those examples as educational, and other safeguards, can change the result.',assumption:'Broad changes in answers do not by themselves establish a stable, long-term malicious objective.',question:'Which controls separate semantic framing, surface imitation, and a persistent change in what the system pursues?',sources:['emergent-misalignment','reward-hacking-generalization']},
  {id:'layered-control',title:'Defenses can work even against subversion',label:'Positive experimental evidence',summary:'In coding tests with deliberate attacks, combining monitoring, editing, and trusted review improves safety, while reducing some useful work.',assumption:'Results depend on the tested attacks, task, trusted model, and opportunities available to the stronger system.',question:'Would the defense still work against a more capable attacker, a new task, or colluding components?',sources:['ai-control','anti-scheming']},
  {id:'understanding',title:'Researchers can explain some internal calculations',label:'Progress with substantial gaps',summary:'Researchers can identify some patterns inside models and trace calculations that affect their answers. These explanations cover only parts of a model and need testing.',assumption:'A readable feature or a successful intervention is not automatically a faithful, complete explanation.',question:'Can an explanation predict a new failure and guide a correction that survives independent testing?',sources:['circuit-tracing','attention-qk','interp-illusions']},
  {id:'oversight',title:'A weaker AI can sometimes help guide a stronger one',label:'Promising, conditional progress',summary:'Tests of training and debate show ways a weaker AI can help supervise stronger work. Success depends on the task and how the test is set up.',assumption:'Small-model analogies and source-grounded questions may differ from supervising strategic superhuman systems.',question:'Which difference between these tests and much more capable AI would most weaken your confidence in this method?',sources:['weak-to-strong','weak-judge-oversight']},
  {id:'uncertainty',title:'Warning signs do not settle the forecast',label:'International scientific synthesis',summary:'The 2026 report describes early relevant capabilities, below levels enabling loss of control, and wide disagreement about its likelihood.',assumption:'Neither uncertain danger nor the absence of a completed catastrophe establishes a calibrated risk estimate.',question:'Which observable capability or safeguard result would move your assessment, and in which direction?',sources:['international-safety-2026']},
  {id:'benefits',title:'The alternatives also have consequences',label:'Benefits and policy tradeoffs',summary:'Scientific tools can produce useful research leads and public resources. Some workplace deployments produce real gains. Open models offer local adaptation and scrutiny alongside monitoring and revocation difficulties.',assumption:'Benefits in one deployment do not settle the net value of every development path; restrictions have costs and abuse risks too.',question:'Which benefits could be preserved under your preferred safeguards, and who bears the remaining costs?',sources:['ai-antibiotic-discovery','alphafold-structure-prediction','ai-benefits-productivity','ai-open-models']},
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

function NoteActions({text,filename,enabled,onClear,clearLabel='Clear this draft',contextInNewTab=false}:{text:string;filename:string;enabled:boolean;onClear:()=>void;clearLabel?:string;contextInNewTab?:boolean}) {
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
    <p className="ob-reflection-local">Saving is your choice. Writing stays in this browser; this room makes no AI requests and sends no letter. <a href="#/notebook" {...(contextInNewTab?{target:"_blank",rel:"noopener noreferrer"}:{})}>Manage saved copies in Field Notes{contextInNewTab?" in a new tab":""} →</a></p>
    <p className="ob-reflection-status" role="status">{status==='saved' && savedText!==text ? 'Your draft has changed since the last save.' : status ? messages[status] : ''}</p>
  </div>;
}

function Court({initialId}:{initialId?:string}) {
  const scienceEntry=initialId==='benefits';
  const inspector = useRef<HTMLElement>(null);
  const shelf = useRef<HTMLElement>(null);
  const sourceTrigger = useRef<HTMLAnchorElement|null>(null);
  const [source,setSource] = useState<GuideSource|null>(null);
  function openSource(study:NonNullable<ReturnType<typeof getStudy>>,trigger:HTMLAnchorElement) {
    sourceTrigger.current=trigger;
    setSource({id:`R:${study.id}`,title:study.title,researchId:study.id});
  }
  function closeSource() {
    setSource(null);
    requestAnimationFrame(()=>{if(sourceTrigger.current?.isConnected)sourceTrigger.current.focus({preventScroll:true});});
  }
  function inspect(id:string) { setSelected(id); requestAnimationFrame(()=>{inspector.current?.scrollIntoView({block:'start',behavior:'instant'});inspector.current?.focus({preventScroll:true});}); }
  function returnToShelf() { const card=shelf.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]'); card?.scrollIntoView({block:'center',behavior:'instant'});card?.focus({preventScroll:true}); }
  useEffect(()=>{if(scienceEntry)requestAnimationFrame(()=>{const target=inspector.current?.querySelector<HTMLElement>('.sb-exhibit');target?.scrollIntoView({block:'start',behavior:'instant'});});},[scienceEntry]);
  const [selected,setSelected] = useState(scienceEntry?'benefits':COURT_PREMISES[0].id);
  const [board,setBoard] = useState<Record<Lane,string[]>>({case:[],challenge:[],change:[]});
  const [notes,setNotes] = useState<Record<Lane,string>>({case:'',challenge:'',change:''});
  const [readings,setReadings] = useState<Record<string,CourtReading>>({});
  const [records,setRecords] = useState<Record<Lane,Record<string,CourtRecord>>>({case:{},challenge:{},change:{}});
  const [announcement,setAnnouncement] = useState('');
  const active = COURT_PREMISES.find(card=>card.id===selected)!;
  const definition=getCourtExhibit(active.id);
  function place(lane: Lane,id: string) {
    const included=board[lane].includes(id);
    setBoard(current=>({...current,[lane]:included?current[lane].filter(item=>item!==id):[...current[lane],id]}));
    const exhibit=getCourtExhibit(id);
    if(exhibit) setRecords(current=>{const next={...current,[lane]:{...current[lane]}};if(included)delete next[lane][id];else next[lane][id]=courtRecord(readings[id]??emptyCourtReading(exhibit.evidence[0].id),exhibit);return next;});
    setAnnouncement(`${included?'Removed from':'Added to'} ${LANES.find(item=>item.id===lane)!.title.toLowerCase()}.`);
  }
  const hasWork = LANES.some(lane=>board[lane.id].length || notes[lane.id].trim());
  const exportText=['COURT OF POSSIBLE FUTURES','A personal evidence board, not an automated verdict.','',...LANES.flatMap(lane=>[lane.title.toUpperCase(),...board[lane.id].map(id=>{const card=COURT_PREMISES.find(item=>item.id===id)!,record=records[lane.id][id];return `• ${card.title}\n${card.summary}\nQuestion: ${card.question}${record?`\nInterpretation examined: ${record.interpretation}\nExamined source: ${record.sourceLabel}\n${record.sourceUrl}\nMy reason / evidence request: ${record.note.trim()||'(Still open.)'}\nA further test to consider: ${record.request}`:''}`;}),notes[lane.id]||'(My reflection is still open.)','']),'SOURCES',sourceLines(LANES.flatMap(lane=>board[lane.id].flatMap(id=>COURT_PREMISES.find(card=>card.id===id)!.sources)))].join('\n');
  return <div className="ob-reflection-room ob-court" onClick={event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    const link=(event.target as Element).closest<HTMLAnchorElement>('a');
    if(!link||link.target==='_blank')return;
    const url=new URL(link.href);
    if(url.origin!==location.origin||url.pathname!==location.pathname)return;
    const match=/^#\/research\/([^?]+)(?:\?.*)?$/.exec(url.hash);
    const study=match?getStudy(decodeURIComponent(match[1])):undefined;
    if(study){event.preventDefault();openSource(study,link);}
  }}>
    <header className="ob-reflection-hero cd-hero"><div><p className="ob-kicker">The Court of Possible Futures · Your judgment</p><h1>Does the evidence<br /><em>support the warning?</em></h1></div><p className="ob-reflection-intro">Choose a claim about AI. Read its evidence and limits, then add it to the case for concern, the challenge to that case, or what would change your mind.</p></header>
    <section className="ob-court-workspace" aria-label="Select and examine evidence">
      <article className="ob-court-inspector" ref={inspector} tabIndex={-1} id="court-inspector" aria-label="Cross-examination of selected premise">
        <div className="cd-active-premise">
          <div className="cd-select"><label htmlFor="court-premise-select">Choose a claim to examine</label><select id="court-premise-select" value={selected} onChange={event=>setSelected(event.target.value)}>{COURT_PREMISES.map((card,i)=><option key={card.id} value={card.id}>{String(i+1).padStart(2,'0')} · {card.title}</option>)}</select></div>
          <p className="cd-exhibit-label"><span>EXHIBIT {String(COURT_PREMISES.indexOf(active)+1).padStart(2,'0')}</span>{active.label}</p>
          <h2>{active.title}</h2><p className="ob-court-premise">{active.summary}</p>
          {definition&&<CourtInference key={active.id} definition={definition} number={COURT_PREMISES.indexOf(active)+1} reading={readings[active.id]??emptyCourtReading(definition.evidence[0].id)} onChange={next=>setReadings(current=>({...current,[active.id]:next}))}/>}
          <CourtInstrument withInference={Boolean(definition)} number={COURT_PREMISES.indexOf(active)+1} placed={{case:board.case.includes(active.id),challenge:board.challenge.includes(active.id),change:board.change.includes(active.id)}} onPlace={lane=>place(lane,active.id)}/>
        </div>
        <aside className="cd-cross-examination" aria-label="Test the selected premise"><p className="ob-kicker">Check what the claim depends on</p><div className="ob-court-assumption"><span>What must also be true</span><p>{active.assumption}</p></div><div className="ob-court-question"><span>A question to test</span><p>{active.question}</p></div><SourcePeek ids={active.sources} title="Inspect the sources" compact contextInNewTab onStudyOpen={openSource}/><a className="ob-text-link" href="#/map" target="_blank" rel="noopener noreferrer">Trace the full argument in a new tab ↗</a><button className="ob-text-link ob-court-return" onClick={returnToShelf}>Choose another claim ↓</button></aside>
      </article>
    </section>
    <p className="ob-reflection-sr" role="status">{announcement}</p>
    <div className="cd-board-heading"><div><p className="ob-kicker">Your working board</p><h2>Keep both sides in view.</h2></div><p>{new Set(Object.values(board).flat()).size} of {COURT_PREMISES.length} claims placed · no automatic verdict</p></div>
    <section className="ob-court-board" aria-label="Your evidence board">
      {LANES.map((lane,i)=><div className={`ob-court-lane lane-${lane.id}`} key={lane.id}><span className="ob-court-lane-number">0{i+1} <span>{board[lane.id].length} placed</span></span><h2>{lane.title}</h2><p>{lane.question}</p><div className="ob-court-pinned">{board[lane.id].length ? board[lane.id].map(id=>{const card=COURT_PREMISES.find(item=>item.id===id)!;return <div className="ob-court-pin" key={id}><button onClick={()=>inspect(id)} aria-pressed={selected===id}>{card.title}<span aria-hidden="true">↗</span></button><button className="ob-court-remove" aria-label={`Remove ${card.title} from ${lane.title.toLowerCase()}`} onClick={()=>place(lane.id,id)}>×</button>{records[lane.id][id]&&<div className="cd-pin-record"><p><span>Interpretation examined:</span> {records[lane.id][id].interpretation}</p><a href={records[lane.id][id].sourceUrl} target="_blank" rel="noreferrer">{records[lane.id][id].sourceLabel} ↗</a><p><span>My reason / evidence request:</span> {records[lane.id][id].note.trim()||'Still open.'}</p><details><summary>Edit this placement’s reason</summary><label htmlFor={`court-record-${lane.id}-${id}`}>Your words for this side</label><textarea id={`court-record-${lane.id}-${id}`} rows={2} maxLength={600} value={records[lane.id][id].note} onChange={event=>{const note=event.target.value;setRecords(current=>({...current,[lane.id]:{...current[lane.id],[id]:{...current[lane.id][id],note}}}));}}/></details></div>}</div>;}) : <p className="ob-court-empty">{lane.empty}</p>}</div><details className="cd-lane-note"><summary>Add your own reasoning</summary><label htmlFor={`court-note-${lane.id}`}>In my own words</label><textarea id={`court-note-${lane.id}`} value={notes[lane.id]} maxLength={1000} rows={3} onChange={event=>setNotes(current=>({...current,[lane.id]:event.target.value}))} placeholder={lane.id==='change'?'I would update my view if…':'What matters most to me here…'} /></details></div>)}
    </section>
    <section className="ob-court-shelf" ref={shelf} aria-label="All nine premises"><p className="ob-kicker">Choose another claim</p><div className="cd-shelf-heading"><h2>Nine claims<br /><em>you can examine.</em></h2><p>A claim can support more than one side. Each card summarizes an idea and links to research; the summaries are written for this site, not quoted from the studies.</p></div><div className="ob-court-cards">{COURT_PREMISES.map((card,i)=><button key={card.id} className={`ob-court-card${selected===card.id?' is-selected':''}`} aria-pressed={selected===card.id} aria-controls="court-inspector" onClick={()=>inspect(card.id)}><span>EXHIBIT {String(i+1).padStart(2,'0')}</span><strong>{card.title}</strong><span>{card.label}</span></button>)}</div></section>
    <div className="ob-court-record"><div><p className="ob-kicker">Keep an unfinished conclusion</p><h2>A useful position can<br />begin with <em>“I’m unsure.”</em></h2><p>You can save this board, return to a claim, or leave the question open. Your selections are held in this room until you explicitly save or export them.</p></div><NoteActions text={exportText} filename="my-evidence-board.txt" enabled={hasWork} onClear={()=>{setBoard({case:[],challenge:[],change:[]});setNotes({case:'',challenge:'',change:''});setReadings({});setRecords({case:{},challenge:{},change:{}});setAnnouncement('The current board draft is clear.');}} clearLabel="Clear this board draft" /></div>
    <RoomCheckpoint room="court"/>
    <a className="ob-reflection-next" href="#/future"><span>Another way to think</span><strong>Write a letter from tomorrow <span aria-hidden="true">→</span></strong></a>
    {source&&<SourceReader key={source.id} source={source} onClose={closeSource} notice="Read the evidence, then return to your own judgment. Opening this source does not save or change your board." status="Your board and writing are still here."/>}
  </div>;
}

function FutureLetter() {
  const sourceTrigger=useRef<HTMLAnchorElement|null>(null);
  const [source,setSource]=useState<GuideSource|null>(null);
  function openSource(study:NonNullable<ReturnType<typeof getStudy>>,trigger:HTMLAnchorElement) {
    sourceTrigger.current=trigger;
    setSource({id:`R:${study.id}`,title:study.title,researchId:study.id});
  }
  function closeSource() {
    setSource(null);
    requestAnimationFrame(()=>{if(sourceTrigger.current?.isConnected)sourceTrigger.current.focus({preventScroll:true});});
  }
  const [conditions,setConditions] = useState<FutureConditions>({oversight:true,benefits:true,cooperation:true});
  const [recipient,setRecipient] = useState('');
  const [letter,setLetter] = useState('');
  const letterTitle = useRef<HTMLHeadingElement>(null);
  function goToLetter() { letterTitle.current?.scrollIntoView({block:'start',behavior:'instant'});letterTitle.current?.focus({preventScroll:true}); }
  const sourceIds=FUTURE_CONDITIONS.map(condition=>conditions[condition.id]?condition.heldSource:condition.thinSource);
  const exportText=['LETTER FROM TOMORROW','A personal, fictional reflection — not a forecast.','',recipient.trim()?`To ${recipient.trim()},`:'To tomorrow,','',letter.trim(),'','IMAGINED CONDITIONS',...FUTURE_CONDITIONS.map(condition=>`• ${conditions[condition.id]?condition.held:condition.thin}`),'','RESEARCH THAT INFORMED THE QUESTIONS',sourceLines(sourceIds)].join('\n');
  return <div className="ob-reflection-room ob-future">
    <header className="ob-reflection-hero fw-hero"><div><p className="ob-kicker">Room 08 · A private act of imagination</p><h1>A Letter<br />from <em>Tomorrow.</em></h1></div><div><p className="ob-reflection-intro">Imagine a future with different AI safeguards, benefits, and international cooperation. Change those conditions below, then write a private letter to someone living with the results. This is imagination, not a prediction.</p><button className="fw-hero-link" onClick={goToLetter}>Go to your private letter <span aria-hidden="true">↓</span></button></div></header>
    <FutureWorkbench conditions={conditions} onChange={setConditions} onWrite={goToLetter} onStudyOpen={openSource}/>
    <section className="ob-future-writing" aria-labelledby="future-letter-title"><aside className="ob-future-prompts"><p className="ob-kicker">Your words, your future</p><h2 id="future-letter-title" ref={letterTitle} tabIndex={-1}>What do you hope<br />they can <em>still enjoy?</em></h2><p>A person. A community. A future version of you. You choose who this letter is for.</p><div><span>A place to begin</span><p>What ordinary thing do you hope they will still be able to enjoy?</p><p>What uncertainty do you want to be honest about?</p><p>What is one choice you can make without pretending to control the whole future?</p></div><span className="ob-future-private"><span aria-hidden="true">◇</span> Private by default<br /><span>No AI generation. No automatic save or sharing.</span></span></aside><div className="ob-future-paper"><div className="ob-future-paper-heading"><span>PERSONAL CORRESPONDENCE</span><span aria-hidden="true">✳</span></div><p className="fw-letter-context">Your letter will include these imagined conditions when you save or export it.</p><ul className="fw-letter-conditions" aria-label="Conditions included with your letter">{FUTURE_CONDITIONS.map(condition=><li key={condition.id}>{condition.label}: {conditions[condition.id]?condition.heldShort:condition.thinShort}</li>)}</ul><label htmlFor="future-recipient">To</label><input id="future-recipient" value={recipient} maxLength={80} autoComplete="off" placeholder="Someone I care about, or my future self" onChange={event=>setRecipient(event.target.value)}/><label htmlFor="future-letter">Your letter</label><textarea id="future-letter" value={letter} maxLength={6000} rows={13} placeholder={'Dear tomorrow,\n\nI hope…'} onChange={event=>setLetter(event.target.value)} aria-describedby="future-draft-note"/><div className="ob-future-paper-footer"><span id="future-draft-note">Current draft · save a copy below</span><span>{letter.length.toLocaleString()} / 6,000</span></div><NoteActions text={exportText} filename="my-letter-from-tomorrow.txt" enabled={Boolean(letter.trim())} onClear={()=>{setRecipient('');setLetter('');}} clearLabel="Clear this letter draft" contextInNewTab /></div></section>
    <RoomCheckpoint room="future"/>
    <SourcePeek ids={sourceIds} title="Questions grounded in research" compact contextInNewTab onStudyOpen={openSource}/>
    <a className="ob-reflection-next" href="#/court" target="_blank" rel="noopener noreferrer"><span>Bring your assumptions with you</span><strong>Open the Court of Possible Futures in a new tab <span aria-hidden="true">↗</span></strong></a>
    {source&&<SourceReader key={source.id} source={source} onClose={closeSource} notice="Read the evidence, then return to the future you are imagining. Opening this source does not save or send your letter." status="Your letter and chosen conditions are still here."/>}
  </div>;
}

export function ReflectionRooms({initial,initialId}:{initial:'court'|'future';initialId?:string}) {
  return initial==='court'?<Court key={initialId??'default'} initialId={initialId}/>:<FutureLetter/>;
}
