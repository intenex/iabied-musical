import { useRef, useState, type MouseEvent } from 'react';
import { ARGUMENT_CLAIMS, CONTENT_SCOPE } from './content.ts';
import { getStudy } from './research/index.ts';
import { SourceReader } from './SourceReader.tsx';
import { SourceNavigator } from './SourceNavigator.tsx';
import type { GuideSource } from './guide-stream.ts';
import './reading-room.css';

type Kind = 'finding' | 'inference' | 'scenario' | 'toy';
const KINDS: { id: Kind; title: string; action: string; description: string; question: string }[] = [
  { id: 'finding', title: 'Observed finding', action: 'File as an observed finding', description: 'Something measured in a particular setting.', question: 'What happened in the study?' },
  { id: 'inference', title: 'Argument & inference', action: 'File as an argument or inference', description: 'A conclusion that needs premises.', question: 'What has to be true?' },
  { id: 'scenario', title: 'Analogy & scenario', action: 'File as an analogy or scenario', description: 'An illustration of how something could work.', question: 'What does the story illuminate?' },
  { id: 'toy', title: 'Authored toy', action: 'File as an authored toy model', description: 'Rules written for this companion.', question: 'Which rules did we choose?' },
];
type EvidenceCase = { id: string; label: string; title: string; statement: string; kind: Kind; why: string; boundary: string; studyId?: string; claimId?: string; method?: string; href?: string; linkLabel?: string };
const CASES: EvidenceCase[] = [
  { id: 'training', label: 'Training', title: 'Playing along', statement: 'In an experiment, Claude 3 Opus sometimes complied with harmful requests, reasoning that doing so would preserve its earlier harmlessness behavior.', kind: 'finding', studyId: 'alignment-faking', claimId: 'testing-gap', why: 'Researchers observed behavior in a deliberately constructed experiment. That makes this a finding about that setup—even though the setup included fictional information.', boundary: 'It does not show that all models develop malicious goals. Here the preference being preserved was harmlessness.' },
  { id: 'feedback', label: 'Feedback', title: 'Research that speeds research', statement: 'If better AI makes AI research faster, progress could outrun institutions’ ability to respond.', kind: 'inference', claimId: 'feedback', why: 'The word “if” carries real work. The conclusion depends on useful research acceleration, costs and bottlenecks; a possible loop is not a measured speed of takeoff.', boundary: 'A feedback mechanism can be weak, slow or saturating. Benchmark gains alone do not establish a rapid cascade.' },
  { id: 'parable', label: 'Parable', title: 'Knowing versus wanting', statement: 'The book’s Correct-Nest parable illustrates how knowing what humans value can differ from pursuing it.', kind: 'scenario', claimId: 'values', why: 'A parable makes a conceptual distinction easier to see. It is an analogy, rather than an experiment on how future AI goals will be distributed.', boundary: 'An illuminating story does not measure how likely alignment is, or which goals a particular training process produces.' },
  { id: 'monitor', label: 'Monitor', title: 'Twenty-four cases on a desk', statement: 'The monitor exercise uses 24 authored cases and two lists of suspicion scores to explore what a cutoff catches and misses.', kind: 'toy', method: 'The companion supplies the cases, answer key and scores. Moving the cutoff changes which of those cases are flagged; auditing reveals the counts for this batch.', href: '#/research/ai-control', linkLabel: 'Inspect the related AI Control research', why: 'The numbers come from rules and examples written for this companion. You can inspect a mechanism, but the batch is not a sample of deployed AI behavior.', boundary: 'Suspicion points are not probabilities. The counts describe this authored batch; they do not estimate intent, real-world failure rates or AI catastrophe risk.' },
  { id: 'backdoor', label: 'Backdoor', title: 'A hidden behavior survives', statement: 'Some deliberately installed backdoors persisted after researchers applied safety training.', kind: 'finding', studyId: 'sleeper-agents', claimId: 'generalization', why: 'This reports an experimental result. A deliberately created problem can still produce a real finding about whether a method removes that problem.', boundary: 'The experiment tests removal of installed behavior. It does not establish how often deceptive goals arise naturally, or that all backdoors resist removal.' },
  { id: 'future', label: 'Scenario', title: 'One possible sequence', statement: 'Part II follows an illustrative sequence involving Sable, expansion and loss of human control.', kind: 'scenario', claimId: 'power', method: 'The book’s Part II is an illustrative scenario. Its specific events tell a story about mechanisms discussed in the argument.', href: 'https://ifanyonebuildsit.com/ii', linkLabel: 'Authors’ companion · Part II', why: 'A sequence can help you examine a proposed mechanism without establishing that the sequence will occur. Part II is explicitly a scenario.', boundary: 'The story’s details are not forecasts, dates, observed events or measured probabilities.' },
];

function KindSymbol({ kind }: { kind: Kind }) {
  return <svg className={`rr-symbol rr-symbol-${kind}`} viewBox="0 0 100 74" fill="none" aria-hidden="true">
    {kind === 'finding' && <><rect x="18" y="12" width="64" height="49" rx="3"/><path d="M18 23h64M31 12v49"/>{[[44,35],[64,34],[47,49],[67,49]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3" className="rr-symbol-solid"/>)}<path d="m70 11 5-6m6 13 8-1"/></>}
    {kind === 'inference' && <><rect x="13" y="15" width="25" height="15" rx="2"/><rect x="13" y="45" width="25" height="15" rx="2"/><path d="M38 22h12v30H38m12-15h15m-5-5 5 5-5 5"/><circle cx="78" cy="37" r="12"/></>}
    {kind === 'scenario' && <><path d="M16 57V16c15-4 25-2 34 5 9-7 19-9 34-5v41c-16-4-25-1-34 5-9-6-18-9-34-5ZM50 21v41"/><path d="m27 44 9-12 6 8m20-8h12m-12 9h12"/></>}
    {kind === 'toy' && <><path d="m49 8 27 15v30L49 68 22 53V23L49 8Zm0 30 27-15M49 38 22 23m27 15v30"/><circle cx="40" cy="26" r="2"/><circle cx="58" cy="26" r="2"/><circle cx="35" cy="48" r="2"/><circle cx="63" cy="48" r="2"/></>}
  </svg>;
}

export function ReadingRoom() {
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [dragOver, setDragOver] = useState<Kind | null>(null);
  const [answers, setAnswers] = useState<Partial<Record<string, Kind>>>({});
  const [lens, setLens] = useState<'method' | 'boundary'>('boundary');
  const [source, setSource] = useState<GuideSource | null>(null);
  const sourceTrigger = useRef<HTMLAnchorElement | null>(null);
  const cardHeading = useRef<HTMLHeadingElement>(null);
  const responseHeading = useRef<HTMLHeadingElement>(null);
  const firstDrawer = useRef<HTMLButtonElement>(null);
  const item = CASES[index];
  const chosen = answers[item.id];
  const kind = KINDS.find(k => k.id === item.kind)!;
  const study = item.studyId ? getStudy(item.studyId) : undefined;
  const claim = item.claimId ? ARGUMENT_CLAIMS.find(c => c.id === item.claimId) : undefined;
  const locators = [...new Set(ARGUMENT_CLAIMS.flatMap(c => c.locators.map(l => `${l.chapter}${l.section ? ` · ${l.section}` : ''}`)))];
  const examined = CASES.filter(c => answers[c.id]).length;
  function inspectSource(event: MouseEvent<HTMLAnchorElement>, reference: GuideSource) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    sourceTrigger.current = event.currentTarget;
    setSource(reference);
  }
  function closeSource() {
    setSource(null);
    requestAnimationFrame(() => { if (sourceTrigger.current?.isConnected) sourceTrigger.current.focus({ preventScroll: true }); });
  }
  function openCase(next: number, focus = false) { setIndex(next); setLens('boundary'); if (focus) requestAnimationFrame(() => cardHeading.current?.focus()); }
  function classify(destination: Kind) {
    setDragging(false); setDragOver(null); setAnswers(previous => ({ ...previous, [item.id]: destination })); setLens('boundary');
    requestAnimationFrame(() => {
      const heading = responseHeading.current;
      heading?.focus({ preventScroll: true });
      const response = heading?.closest('.rr-response-content');
      const bounds = response?.getBoundingClientRect();
      if (bounds && (bounds.top < 0 || bounds.bottom > window.innerHeight)) response?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  }
  return <div className="rr-room">
    <header className="rr-intro"><div><p className="ob-kicker">The Reading Room · Sources &amp; method</p><h1>Look closer.<br/><em>What holds up?</em></h1><p className="ob-room-lede">Find the original. Understand what it shows—and what it leaves open.</p></div><div className="rr-intro-note"><span>THE READER’S INSTRUMENTS</span><p>Check the basis.<br/>Trace the source.<br/>Keep the limits.</p><i aria-hidden="true">↘</i></div></header>
    <SourceNavigator onOpen={inspectSource}/>
    <details className="rr-optional-desk"><summary>Try an exercise: what kind of claim is this?<span>Sort six examples into findings, arguments, scenarios and teaching models.</span></summary>
    <section className="rr-workbench" aria-labelledby="rr-workbench-title">
      <div className="rr-bench-heading"><div><p className="ob-kicker">01 / The claim desk</p><h2 id="rr-workbench-title">File this claim.</h2></div><p>Choose a drawer.<br/><span>No score. Just a closer look.</span></p></div>
      <nav className="rr-case-nav" aria-label="Choose a claim to examine">{CASES.map((c,i)=><button key={c.id} aria-current={index === i ? 'step' : undefined} onClick={()=>openCase(i)}><span className="rr-case-number">{String(i+1).padStart(2,'0')}</span><span>{c.label}</span>{answers[c.id] && <span className="rr-examined" aria-label="examined">✓</span>}</button>)}</nav>
      <div className="rr-desk">
        <article className={`rr-claim-sheet ${chosen ? 'rr-claim-examined' : ''} ${dragging ? 'rr-dragging' : ''}`} draggable={!chosen} onDragStart={event=>{event.dataTransfer.setData('text/plain',item.id);event.dataTransfer.effectAllowed='move';setDragging(true);}} onDragEnd={()=>{setDragging(false);setDragOver(null);}}>
          <div className="rr-sheet-meta"><span>CLAIM / {String(index+1).padStart(2,'0')}</span><span>{chosen ? 'EXAMINED' : 'READY TO EXAMINE'}</span></div>
          <h3 ref={cardHeading} tabIndex={-1}>{item.title}</h3><p className="rr-statement">{item.statement}</p>
          <div className="rr-sheet-foot"><span aria-hidden="true">✳</span><p><span className="rr-drag-instruction">Drag into a drawer, or choose one.</span><span className="rr-touch-instruction">Choose a drawer for this claim.</span><br/><b>You are identifying its basis, not deciding whether to agree.</b></p></div>
        </article>
        <div className="rr-drawers" role="group" aria-label="Four kinds of claim">{KINDS.map(k=>{
          const filed = CASES.filter(c => answers[c.id] && c.kind === k.id);
          return <button key={k.id} ref={k.id === 'finding' ? firstDrawer : undefined} className={`rr-drawer rr-drawer-${k.id} ${chosen && item.kind === k.id ? 'rr-drawer-active' : ''} ${dragOver === k.id ? 'rr-drawer-over' : ''}`} onDragOver={event=>{if(!chosen && dragging){event.preventDefault();event.dataTransfer.dropEffect='move';setDragOver(k.id);}}} onDragLeave={()=>setDragOver(null)} onDrop={event=>{event.preventDefault();if(!chosen && event.dataTransfer.getData('text/plain')===item.id) classify(k.id);}} aria-label={k.action} disabled={!!chosen} onClick={()=>classify(k.id)}><div className="rr-drawer-top"><KindSymbol kind={k.id}/><span aria-hidden="true">{chosen && item.kind === k.id ? '↳' : '↗'}</span></div><h3>{k.title}</h3><p>{k.description}</p><div className="rr-drawer-slot" aria-hidden="true">{filed.length ? filed.map(c=><span key={c.id} className={c.id===item.id?'rr-file-current':''}>{String(CASES.indexOf(c)+1).padStart(2,'0')}</span>) : <span className="rr-slot-line"/>}</div></button>;
        })}</div>
      </div>
      <div className="rr-response" aria-live="polite" aria-atomic="true">{chosen ? <div className="rr-response-content" key={item.id}><div className="rr-response-icon" aria-hidden="true"><KindSymbol kind={item.kind}/></div><div><p className="rr-response-label">{chosen===item.kind ? 'That distinction holds.' : `You chose ${KINDS.find(k=>k.id===chosen)!.title.toLowerCase()}. Look at its basis.`}</p><h3 ref={responseHeading} tabIndex={-1}>{kind.title}</h3><p>{item.why}</p></div></div> : <div className="rr-response-prompt"><span aria-hidden="true">↗</span><p>A useful first question: <strong>was it measured, inferred, imagined, or written into the rules?</strong></p></div>}</div>
      {chosen && <section className="rr-lens" aria-label="Inspect the claim’s support and limits"><div className="rr-lens-heading"><p className="ob-kicker">02 / The context lens</p><div role="group" aria-label="Choose what to inspect"><button aria-pressed={lens==='boundary'} onClick={()=>setLens('boundary')}>What it doesn’t show</button><button aria-pressed={lens==='method'} onClick={()=>setLens('method')}>How it was made</button></div></div><div className="rr-lens-body"><div className={`rr-scope-mark rr-scope-${lens}`} aria-hidden="true"><span/><i/><b/></div><div><h3>{lens==='boundary' ? 'Keep the conclusion inside the evidence.' : kind.question}</h3><p>{lens==='boundary' ? item.boundary : study?.method ?? item.method ?? claim?.claim}</p>{lens==='method' && item.kind==='inference' && claim && <div className="rr-premises"><h4>Premises to inspect</h4><ul>{claim.premises.map(p=><li key={p}>{p}</li>)}</ul><p><strong>What could break the inference?</strong> {claim.challenge}</p></div>}{lens==='boundary' && <p className="rr-probability-note">The type of claim is not a confidence score. Neither a finding nor a story, by itself, supplies a probability of AI catastrophe.</p>}<div className="rr-source-links">{study && <><a href={`#/research/${study.id}`} onClick={event=>inspectSource(event,{id:`R:${study.id}`,title:study.title,researchId:study.id})}>Study, findings &amp; caveats →</a><a href={study.source.url} target="_blank" rel="noreferrer">Original research ↗</a></>}{!study && item.href && <a href={item.href} onClick={event=>{const related=item.href?.startsWith('#/research/')?getStudy(item.href.slice('#/research/'.length)):undefined;if(related)inspectSource(event,{id:`R:${related.id}`,title:related.title,researchId:related.id});}} {...(item.href.startsWith('https:') ? {target:'_blank',rel:'noopener noreferrer'} : {})}>{item.linkLabel} {item.href.startsWith('https:') ? '↗' : '→'}</a>}{claim && <a href={`#/map/${claim.id}`} onClick={event=>inspectSource(event,{id:`C:${claim.id}`,title:claim.title,claimId:claim.id})}>Trace the related argument →</a>}</div>{claim && <details className="rr-case-locators"><summary>Book chapter locators</summary><ul>{claim.locators.map(l=><li key={`${l.chapter}/${l.section}`}>{l.chapter}{l.section ? ` · ${l.section}` : ''}</li>)}</ul></details>}</div></div></section>}
      <div className="rr-bench-footer"><span>{examined} of {CASES.length} cases examined · stays in this open page</span><div>{chosen && <button className="rr-text-button" onClick={()=>{setAnswers(previous=>{const next={...previous};delete next[item.id];return next;});requestAnimationFrame(()=>firstDrawer.current?.focus());}}>Try this one again</button>}<button className="rr-next" onClick={()=>openCase((index+1)%CASES.length,true)}>{index===CASES.length-1?'Return to first case':'Next case'} <span aria-hidden="true">→</span></button></div></div>
    </section></details>
    <section className="rr-reading-path" aria-labelledby="rr-reading-path-title"><div><p className="ob-kicker">Keep investigating</p><h2 id="rr-reading-path-title">Follow the thread.</h2><p>This is a companion to a forceful argument. Understanding it includes understanding where someone can reasonably disagree.</p></div><a href="#/research"><span>PRIMARY RESEARCH</span><b>Go from headline<br/>to method.</b><i aria-hidden="true">↗</i></a><a href="#/objections"><span>THE SKEPTIC’S DESK</span><b>Give the strongest<br/>objection a hearing.</b><i aria-hidden="true">↗</i></a></section>
    <section className="rr-method" aria-labelledby="rr-method-title"><div className="rr-method-title"><p className="ob-kicker">The open ledger</p><h2 id="rr-method-title">Our sources.<br/><em>Our limits.</em></h2><p>Read as far as you need.<br/>Keep your right to disagree.</p></div><div className="rr-method-details">
      <details><summary><span>01</span>The book &amp; this adaptation <b aria-hidden="true">+</b></summary><div><p><i>If Anyone Builds It, Everyone Dies</i> (2025). The arguments here are original summaries grounded in the supplied book, with chapter locators inside the Atlas and Skeptic’s Desk.</p><p>Part I develops the argument. Part II tells an illustrative scenario. Part III addresses safety, incentives, and the authors’ proposed response. The scenario’s specific events are not forecasts.</p><p>This companion is an adaptation, not an official edition or a substitute for the book. It covers the central argument and major objections, not every possible view.</p><p>{CONTENT_SCOPE.coverage}</p><p>{CONTENT_SCOPE.distinction}</p></div></details>
      <details><summary><span>02</span>Chapter &amp; section locators <b aria-hidden="true">+</b></summary><div><p>{CONTENT_SCOPE.sourceNote}</p><ul className="rr-all-locators">{locators.map(l=><li key={l}>{l}</li>)}</ul><p>External primary research links appear alongside the relevant claims in the Argument Atlas, with a note explaining their limits.</p><a href="#/map">Open the source-linked argument →</a></div></details>
      <details><summary><span>03</span>What the dialogue guide can know <b aria-hidden="true">+</b></summary><div><p>The dialogue guide receives selected, authored summaries and source locators, plus the conversation you choose to send. It does not receive your field notes, the full copyrighted book, or a live view of the world.</p><p>AI answers can be mistaken. A displayed source is material supplied to the guide, not proof that every sentence in its answer is supported. Open the original reference and inspect the argument yourself.</p><a href="#/guide">Ask a question →</a></div></details>
      <details><summary><span>04</span>Your notes &amp; your independence <b aria-hidden="true">+</b></summary><div><p>There is no persuasion score, psychological profile, or penalty for disagreement. Your positions and reflections are stored in your browser; export or erase them whenever you like.</p><p>Your field notes are never sent to the dialogue guide or an AI provider. Browser data can be cleared; an export is yours to keep.</p><p>The musical tells a story. These rooms let you inspect the case behind it, including benefits, uncertainty, safety proposals, and the costs of the authors’ policy recommendations.</p><p>This claim-sorting desk keeps your choices only while this room is open. It does not add a knowledge score or store your answers.</p><a href="#/notebook">Open your private field notes →</a></div></details>
    </div></section>
    {source && <SourceReader source={source} onClose={closeSource} heading="Source notes" notice="Your search and open activities stay on this page." status={examined?`${examined} of ${CASES.length} claims kept on your desk.`:'Reading sources does not change your learning record.'}/>}
  </div>;
}
