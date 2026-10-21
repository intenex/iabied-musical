import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { completeExperiment, resetNotebook, updateReflection, useDurableNotebook, useNotebook } from './notebook-store.ts';
import { notebookText } from './notebook-model.ts';
import { WorkshopInvitation } from './WorkshopInvitation.tsx';
import { navigate, parseRoute, type Section } from './routing.ts';

const Experiments = lazy(() => import('./Experiments.tsx').then(m => ({ default: m.Experiments })));
const ArgumentAtlas = lazy(() => import('./ArgumentAtlas.tsx').then(m => ({ default: m.ArgumentAtlas })));
const Guide = lazy(() => import('./Guide.tsx').then(m => ({ default: m.Guide })));
const ResearchRoom = lazy(() => import('./ResearchRoom.tsx').then(m => ({ default: m.ResearchRoom })));
const FrontierRooms = lazy(() => import('./FrontierRooms.tsx').then(m => ({ default: m.FrontierRooms })));
const ReflectionRooms = lazy(() => import('./ReflectionRooms.tsx').then(m => ({ default: m.ReflectionRooms })));
const NeuralWorkshop = lazy(() => import('./NeuralWorkshop.tsx').then(m => ({ default: m.NeuralWorkshop })));
const LearningProgress = lazy(() => import('./LearningProgress.tsx').then(m => ({ default: m.LearningProgress })));
const routeTitles: Record<Section, string> = { home: 'The Observatory', wish: 'The Wish Machine', deployment: 'The Decision Room', map: 'The Argument Atlas', objections: 'The Skeptic’s Desk', notebook: 'Your Field Notes', sources: 'The Reading Room', guide: 'The Dialogue Room', research:'The Evidence Observatory', mirror:'The Training Mirror', treaty:'The Treaty Table',court:'The Court of Possible Futures',future:'A Letter from Tomorrow',learn:'The Neural Workshop',progress:'Your Learning Constellation' };

class RoomBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <section className="ob-panel ob-error"><h1>This room couldn’t open.</h1><p>Your field notes are still on this device. Try opening the room again.</p><button className="ob-button" onClick={() => location.reload()}>Reload this room</button></section> : this.props.children; }
}

export function App() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  const main = useRef<HTMLElement>(null);
  const initial = useRef(true);
  useEffect(() => {
    const changed = () => setRoute(parseRoute(location.hash));
    addEventListener('hashchange', changed);
    return () => removeEventListener('hashchange', changed);
  }, []);
  useEffect(() => {
    document.title = `${routeTitles[route.section]} · IABIED`;
    if (initial.current) { initial.current = false; return; }
    window.scrollTo({ top: 0, behavior: 'instant' });
    main.current?.focus({ preventScroll: true });
  }, [route.section, route.id]);
  return <div className="ob-app">
    <a href="#ob-main" className="ob-skip" onClick={e => { e.preventDefault(); main.current?.focus(); }}>Skip to the experience</a>
    <header className="ob-header">
      <a className="ob-brand" href="#/" aria-label="The Observatory home"><span className="ob-mark" aria-hidden="true">◎</span><span>THE OBSERVATORY<span className="ob-brand-sub">An IABIED companion</span></span></a>
      <nav className="ob-nav" aria-label="Explore the Observatory">
        {([['home', 'Explore'], ['learn','Learn AI'], ['research','Research'], ['map', 'The argument'], ['objections', 'Your doubts'], ['guide', 'Dialogue'], ['progress', 'Your learning'], ['notebook', 'Field notes']] as const).map(([s, title]) => <a href={s === 'home' ? '#/' : `#/${s}`} key={s} aria-current={route.section === s ? 'page' : undefined}>{title}</a>)}
      </nav>
      <a className="ob-show-link" href="/#/show">The musical <span aria-hidden="true">↗</span></a>
    </header>
    <main ref={main} id="ob-main" tabIndex={-1} className={route.section === 'home' ? 'ob-main ob-home' : 'ob-main ob-room'}>
      <RoomBoundary key={`${route.section}/${route.id ?? ''}`}>
        <Suspense fallback={<div className="ob-loading" role="status">Opening the room…</div>}>
          {route.section === 'home' && <Home />}
          {(route.section === 'wish' || route.section === 'deployment') && <Experiments key={route.section} initial={route.section} onComplete={completeExperiment} onNavigate={navigate} />}
          {(route.section === 'map' || route.section === 'objections') && <ArgumentAtlas mode={route.section} initialId={route.id} onNavigate={navigate} />}
          {route.section === 'learn' && <NeuralWorkshop initialId={route.id} />}
          {route.section === 'progress' && <LearningProgress />}
          {route.section === 'notebook' && <Notebook />}
          {route.section === 'sources' && <ReadingRoom />}
          {route.section === 'guide' && <Guide initialClaim={route.id} />}
          {route.section === 'research' && <ResearchRoom initialId={route.id} />}
          {(route.section === 'mirror'||route.section === 'treaty') && <FrontierRooms initial={route.section} onComplete={completeExperiment} />}
          {(route.section === 'court'||route.section === 'future') && <ReflectionRooms initial={route.section} />}
        </Suspense>
      </RoomBoundary>
    </main>
    <footer className="ob-footer"><span>Stay curious. Keep your right to disagree.</span><div><a href="#/research">Research collection</a><a href="#/sources">Sources &amp; method</a><a href="#/notebook">Your private notes</a><a href="/#/">Back to the musical ↗</a></div></footer>
  </div>;
}

function Orrery() {
  const [lens, setLens] = useState(0);
  const lenses = [
    { name: 'Capability', question: 'What could it do?', text: 'Intelligence changes which futures a system can reach.', target: 'map' },
    { name: 'Objectives', question: 'What would it pursue?', text: 'Getting better at a task does not tell us which task matters.', target: 'wish' },
    { name: 'Control', question: 'Could we still intervene?', text: 'A safeguard matters when it still works under pressure.', target: 'deployment' },
  ];
  return <div className="ob-orrery">
    <div className="ob-instrument-label"><span>INSTRUMENT 00</span><span>THREE QUESTIONS · ONE FUTURE</span></div>
    <svg viewBox="0 0 520 440" role="img" aria-label={`An orbital diagram of capability, objectives and control. Selected: ${lenses[lens].name}.`}>
      <defs><radialGradient id="ob-glow"><stop stopColor="#8ed8cb" stopOpacity=".12" /><stop offset="1" stopColor="#8ed8cb" stopOpacity="0" /></radialGradient><pattern id="ob-grid" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#6f8586" opacity=".35" /></pattern></defs>
      <rect width="520" height="440" fill="url(#ob-grid)" />
      <circle cx="260" cy="220" r="210" fill="url(#ob-glow)" />
      <g fill="none" stroke="#344247" strokeWidth="1"><circle cx="260" cy="220" r="184" /><circle cx="260" cy="220" r="143" strokeDasharray="2 7" /><path d="M30 220h460M260 10v420" strokeDasharray="3 8" />{[0, 60, 120].map((angle, i) => <ellipse key={angle} cx="260" cy="220" rx="180" ry="63" transform={`rotate(${angle} 260 220)`} stroke={lens === i ? '#e3b56c' : '#6b7f7e'} strokeWidth={lens === i ? 1.6 : .8} />)}</g>
      <g fill="#b6c6c2">{Array.from({length: 36}, (_, i) => { const a = i * Math.PI / 18; return <circle key={i} cx={260 + 184 * Math.cos(a)} cy={220 + 184 * Math.sin(a)} r={i % 3 ? 1 : 2} />; })}</g>
      <circle cx="260" cy="220" r="40" fill="#101c22" stroke="#8ed8cb" strokeWidth="1.5" /><circle cx="260" cy="220" r="28" fill="none" stroke="#8ed8cb" opacity=".4" /><path d="M244 220h32m-16-16v32" stroke="#e3b56c" />
      {[[430, 239], [181, 62], [171, 373]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={lens === i ? 12 : 7} fill={lens === i ? '#e3b56c' : '#8ed8cb'} /><circle cx={x} cy={y} r="19" fill="none" stroke={lens === i ? '#e3b56c' : '#344247'} /></g>)}
      <g fill="#a8b4b5" fontSize="9" fontFamily="monospace" letterSpacing="2"><text x="272" y="28">POSSIBILITY</text><text x="19" y="212">01</text><text x="477" y="212">03</text><text x="272" y="428">HUMAN AGENCY</text></g>
    </svg>
    <div className="ob-lenses" role="group" aria-label="Choose a question">{lenses.map((l, i) => <button key={l.name} aria-pressed={lens === i} onClick={() => setLens(i)}><span>0{i + 1}</span>{l.name}</button>)}</div>
    <div className="ob-instrument-answer" aria-live="polite"><h3>{lenses[lens].question}</h3><p>{lenses[lens].text}</p><button onClick={() => navigate(lenses[lens].target)}>Investigate this question <span aria-hidden="true">↗</span></button></div>
  </div>;
}

function Home() {
  const [entry, setEntry] = useState('curious');
  const paths: Record<string, {label: string; text: string; section: string; button: string}> = {
    curious: {label: 'I’m new to this', text: 'Start with a garden. Give it one simple goal. Then find out what you forgot to ask for.', section: 'wish', button: 'Try the Wish Machine'},
    skeptical: {label: 'I’m not convinced', text: 'Good. Start with the strongest version of your objection, then inspect the reply and what it leaves unresolved.', section: 'objections', button: 'Open the Skeptic’s Desk'},
    technical: {label: 'Show me the reasoning', text: 'Trace the argument premise by premise. Mark the links you accept, question, or reject.', section: 'map', button: 'Unpack the argument'},
    overwhelmed: {label: 'This feels like a lot', text: 'You don’t have to solve the future today. Take one small question at your own pace, or return to the music.', section: 'notebook', button: 'Make a little space'},
  };
  const path = paths[entry];
  return <>
    <section className="ob-hero">
      <div className="ob-hero-copy"><p className="ob-kicker"><span className="ob-live-dot" /> A place to think beyond the curtain</p><h1>The future isn’t<br />a <em>spectator</em><br />sport.</h1><p className="ob-hero-lede">The music makes you feel it.<br />Here, you get to take it apart.</p><p className="ob-hero-description">Build a wish. Break an assumption. Put the argument on trial. An interactive field guide to the ideas behind <i>If Anyone Builds It, Everyone Dies.</i></p><div className="ob-hero-actions"><a className="ob-button ob-button-primary" href="#/wish">Try your first experiment <span aria-hidden="true">↗</span></a><a className="ob-text-link" href="#/objections">Bring your strongest doubt →</a></div><p className="ob-small ob-muted">No background needed. No timer. No required conclusion.</p></div>
      <Orrery />
    </section>
    <WorkshopInvitation />
    <section className="ob-entry" aria-labelledby="ob-start-title"><div><p className="ob-kicker">Find your way in</p><h2 id="ob-start-title">Where are you<br /><em>starting from?</em></h2></div><div className="ob-entry-options"><div className="ob-entry-tabs" role="group" aria-label="Choose your starting point">{Object.entries(paths).map(([id, p]) => <button key={id} aria-pressed={id === entry} onClick={() => setEntry(id)}>{p.label}</button>)}</div><div className="ob-entry-recommendation" aria-live="polite"><p>{path.text}</p><button className="ob-text-link" onClick={() => navigate(path.section)}>{path.button} ↗</button></div></div></section>
    <section className="ob-rooms" aria-labelledby="ob-rooms-title"><div className="ob-section-heading"><div><p className="ob-kicker">Follow your curiosity.</p><h2 id="ob-rooms-title">Don’t just read the idea.<br /><em>Do something with it.</em></h2></div><p>Every room starts with a question.<br />Every conclusion comes with its assumptions.</p></div>
      <div className="ob-room-grid">
        <RoomCard number="01" kind="A playable thought experiment" title="The Wish Machine" description="You asked for a beautiful garden. The machine heard a number. How precisely can you say what you mean?" time="About 4 minutes" href="#/wish" mark="✳" />
        <RoomCard number="02" kind="A decision under uncertainty" title="The Decision Room" description="The system passed its tests. The launch is yours to approve. Which safeguards would change your decision?" time="About 6 minutes" href="#/deployment" mark="⌁" />
        <RoomCard number="03" kind="An argument you can challenge" title="The Argument Atlas" description="No leap from ‘AI is clever’ to ‘everyone dies.’ Inspect each link, its support, and where you disagree." time="Go as deep as you like" href="#/map" mark="⋈" />
        <RoomCard number="04" kind="The strongest case against" title="The Skeptic’s Desk" description="‘Why not unplug it?’ ‘What about the benefits?’ Your objections deserve a serious hearing, not a dismissal." time="Start with one question" href="#/objections" mark="?" />
        <RoomCard number="05" kind="Design the revealing test" title="The Training Mirror" description="Four rules. The same perfect score. Choose a new test and discover what the model might actually have learned." time="About 5 minutes" href="#/mirror" mark="◈" />
        <RoomCard number="06" kind="Change the incentives" title="The Treaty Table" description="A promise is easy. Cooperation is harder. Build a verification system and see which choices your rules reward." time="About 6 minutes" href="#/treaty" mark="⚖" />
        <RoomCard number="07" kind="Build both sides of the case" title="The Court of Possible Futures" description="Take the argument into your own hands. Assemble the strongest case, its best challenge, and the evidence that would change your mind." time="The verdict is yours" href="#/court" mark="⋇" />
        <RoomCard number="08" kind="A future worth describing" title="A Letter from Tomorrow" description="Step into a possible future. Notice what made it fragile or hopeful. Write a letter about what you want to preserve." time="Make room to imagine" href="#/future" mark="✉" />
      </div>
    </section>
    <section className="ob-dialogue-invite ob-research-invite"><div><p className="ob-kicker">43 studies &amp; reports · 6 fields of inquiry</p><h2>Behind every claim,<br/><em>a trail of evidence.</em></h2><p>Explore the experiments, breakthroughs, failures, and unresolved questions. Visual explanations first. Original sources always one step away.</p></div><a className="ob-button" href="#/research">Enter the Evidence Observatory ↗</a></section>
    <section className="ob-dialogue-invite"><div><p className="ob-kicker">A question with no button for it?</p><h2>Pull up a chair.</h2><p>Ask the guide to explain, challenge, or help you discover the premise your disagreement turns on.</p></div><a className="ob-button" href="#/guide">Enter the Dialogue Room ↗</a></section>
    <section className="ob-promise"><span className="ob-kicker">Our part of the bargain</span><p>We’ll show you the argument, the strongest objections, and the limits of what we know. A toy model is a toy model. A scenario is a scenario. <em>Your conclusions belong to you.</em></p><a className="ob-text-link" href="#/sources">How this companion uses the book →</a></section>
  </>;
}

function RoomCard({number, kind, title, description, time, href, mark}: {number:string; kind:string; title:string; description:string; time:string; href:string; mark:string}) {
  return <a className="ob-room-card" href={href}><div className="ob-card-top"><span className="ob-kicker">Room {number}</span><span aria-hidden="true">↗</span></div><div className="ob-card-art" aria-hidden="true"><span>{mark}</span><i /><i /></div><p className="ob-kicker">{kind}</p><h3>{title}</h3><p className="ob-card-description">{description}</p><span className="ob-card-time">{time}</span></a>;
}

function Notebook() {
  const notebook = useNotebook();
  const durable = useDurableNotebook();
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState('');
  const titles = Object.fromEntries(ARGUMENT_CLAIMS.map(c => [c.id, c.title]));
  function download() {
    const url = URL.createObjectURL(new Blob([notebookText(notebook, titles)], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'observatory-field-notes.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); setNotice('Your notes have been exported as a text file.');
  }
  return <div className="ob-notebook"><p className="ob-kicker">A record of your thinking, not your agreement</p><h1>Your <em>field notes.</em></h1><p className="ob-room-lede">What surprised you? What still doesn’t follow? What would change your mind?</p><div className="ob-note-privacy"><span aria-hidden="true">◎</span><p>{durable ? 'Saved in this browser on this device. These notes are never sent to the dialogue guide or an AI provider.' : 'This browser is blocking storage. Your notes will last only for this open page; export them to keep a copy.'} Browser data can be cleared; an export is yours to keep.</p></div><div className="ob-note-grid"><section className="ob-panel"><label htmlFor="ob-reflection">Leave yourself a thought</label><textarea id="ob-reflection" maxLength={12000} rows={12} value={notebook.reflections} onChange={e => updateReflection(e.target.value)} placeholder="The premise I’m least sure about is…" /><div className="ob-note-actions"><span className="ob-small ob-muted">{notebook.reflections.length.toLocaleString()} / 12,000 characters</span><button className="ob-button" onClick={download}>Export my notes ↓</button></div></section><section className="ob-panel"><p className="ob-kicker">Your current positions</p><h2>Still a work<br /><em>in progress.</em></h2>{Object.entries(notebook.positions).length ? <ul className="ob-position-list">{Object.entries(notebook.positions).map(([id, p]) => <li key={id}><a href={`#/map/${encodeURIComponent(id)}`}>{titles[id] ?? id}</a><span>{p}</span></li>)}</ul> : <p>No positions recorded. In the Argument Atlas, mark a claim as persuasive, uncertain, or unconvincing. Changing your mind is always allowed.</p>}<a className="ob-text-link" href="#/map">Return to the argument →</a><p className="ob-small ob-muted ob-completed">{notebook.completed.length} room activities explored. There is no agreement score.</p></section></div><div className="ob-reset">{confirm ? <><p>Erase only your Observatory notes, positions and activity history from this browser?</p><button className="ob-button" onClick={() => { resetNotebook(); setConfirm(false); setNotice('Your Observatory notes have been erased from this browser.'); }}>Yes, erase these notes</button><button className="ob-text-link" onClick={() => setConfirm(false)}>Keep my notes</button></> : <button className="ob-text-link" onClick={() => setConfirm(true)}>Erase my Observatory notes</button>}</div><p role="status">{notice}</p></div>;
}

function ReadingRoom() {
  const locators = [...new Set(ARGUMENT_CLAIMS.flatMap(c => c.locators.map(l => `${l.chapter}${l.section ? ` · ${l.section}` : ''}`)))];
  return <div className="ob-reading"><p className="ob-kicker">The Reading Room</p><h1>Show your<br /><em>working.</em></h1><p className="ob-room-lede">This is a companion to a forceful argument. Understanding it includes understanding where someone can reasonably disagree.</p><div className="ob-reading-grid"><section className="ob-panel"><h2>The source</h2><p><i>If Anyone Builds It, Everyone Dies</i> (2025). The arguments here are original summaries grounded in the supplied book, with chapter locators inside the Atlas and Skeptic’s Desk.</p><p>Part I develops the argument. Part II tells an illustrative scenario. Part III addresses safety, incentives, and the authors’ proposed response. The scenario’s specific events are not forecasts.</p><p>This companion is an adaptation, not an official edition or a substitute for the book. It covers the central argument and major objections, not every possible view.</p></section><section className="ob-panel"><h2>Four different kinds of claim</h2><dl><dt>Observed findings</dt><dd>Results from a particular study, under particular conditions. They do not establish every future behavior.</dd><dt>Arguments and inferences</dt><dd>Conclusions that depend on premises. The premises and objections remain visible.</dd><dt>Analogies and scenarios</dt><dd>Tools for making an idea understandable. Neither is evidence that the same sequence will occur.</dd><dt>Interactive toy models</dt><dd>Rules we wrote so you can examine a mechanism. Their numbers are not measured AI risk estimates.</dd></dl></section><section className="ob-panel"><h2>What the guide can know</h2><p>The dialogue guide receives selected, authored summaries and source locators, plus the conversation you choose to send. It does not receive your field notes, the full copyrighted book, or a live view of the world.</p><p>AI answers can be mistaken. A displayed source is material supplied to the guide, not proof that every sentence in its answer is supported. Open the original reference and inspect the argument yourself.</p><a className="ob-text-link" href="#/guide">Ask a question →</a></section><section className="ob-panel"><h2>No forced conclusion</h2><p>There is no persuasion score, psychological profile, or penalty for disagreement. Your positions and reflections are stored in your browser; export or erase them whenever you like.</p><p>The musical tells a story. These rooms let you inspect the case behind it, including benefits, uncertainty, safety proposals, and the costs of the authors’ policy recommendations.</p><a className="ob-text-link" href="#/objections">Read the strongest objections →</a></section></div><section className="ob-panel ob-locators"><p className="ob-kicker">Follow the argument into the book</p><h2>Chapter &amp; section locators</h2><ul>{locators.map(l => <li key={l}>{l}</li>)}</ul><p>External primary research links appear alongside the relevant claims in the Argument Atlas, with a note explaining their limits.</p><a className="ob-button" href="#/map">Open the source-linked argument ↗</a></section></div>;
}
