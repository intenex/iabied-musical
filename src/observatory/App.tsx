import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { completeExperiment, resetNotebook, updateReflection, useDurableNotebook, useNotebook } from './notebook-store.ts';
import { notebookText } from './notebook-model.ts';
import { ObservatoryHome } from './ObservatoryHome.tsx';
import { ObservatoryNavigation } from './ObservatoryNavigation.tsx';
import { RoomAtmosphere } from './room-atmosphere.tsx';
import { TrailContinuation } from './TrailContinuation.tsx';
import { journeyContext } from './journey-context.ts';
import { journeyHref, navigate, parseRoute, type Section } from './routing.ts';

const Experiments = lazy(() => import('./Experiments.tsx').then(m => ({ default: m.Experiments })));
const ArgumentAtlas = lazy(() => import('./ArgumentAtlas.tsx').then(m => ({ default: m.ArgumentAtlas })));
const Guide = lazy(() => import('./Guide.tsx').then(m => ({ default: m.Guide })));
const ResearchRoom = lazy(() => import('./ResearchRoom.tsx').then(m => ({ default: m.ResearchRoom })));
const FrontierRooms = lazy(() => import('./FrontierRooms.tsx').then(m => ({ default: m.FrontierRooms })));
const ReflectionRooms = lazy(() => import('./ReflectionRooms.tsx').then(m => ({ default: m.ReflectionRooms })));
const NeuralWorkshop = lazy(() => import('./NeuralWorkshop.tsx').then(m => ({ default: m.NeuralWorkshop })));
const Journey = lazy(() => import('./Journey.tsx').then(m => ({ default: m.Journey })));
const LearningProgress = lazy(() => import('./LearningProgress.tsx').then(m => ({ default: m.LearningProgress })));
const routeTitles: Record<Section, string> = { home: 'The Observatory', journey: 'Your Learning Trail', wish: 'The Wish Machine', deployment: 'The Decision Room', map: 'The Argument Atlas', objections: 'The Skeptic’s Desk', notebook: 'Your Field Notes', sources: 'The Reading Room', guide: 'The Dialogue Room', research:'The Evidence Observatory', mirror:'The Training Mirror', treaty:'The Treaty Table',court:'The Court of Possible Futures',future:'A Letter from Tomorrow',learn:'The Neural Workshop',progress:'Your Learning Constellation' };

class RoomBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <section className="ob-panel ob-error"><h1>This room couldn’t open.</h1><p>Your field notes are still on this device. Try opening the room again.</p><button className="ob-button" onClick={() => location.reload()}>Reload this room</button></section> : this.props.children; }
}

export function App() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  const main = useRef<HTMLElement>(null);
  const initial = useRef(true);
  function followRoute(section: string, id?: string) {
    const context = journeyContext(route);
    navigate(section, id, context ? { journey: context.journey.id, stop: context.stop.id } : undefined);
  }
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
  }, [route.section, route.id, route.journey, route.stop]);
  return <div className="ob-app" data-theme="optical" data-route={route.section}>
    {route.section !== 'home' ? <RoomAtmosphere room={route.section} /> : null}
    <a href="#ob-main" className="ob-skip" onClick={e => { e.preventDefault(); main.current?.focus(); }}>Skip to the experience</a>
    <header className="ob-header">
      <a className="ob-brand" href="#/" aria-label="The Observatory home"><span className="ob-mark" aria-hidden="true"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="19"/><circle cx="22" cy="22" r="13.5"/><path d="M22 1v7m0 28v7M1 22h7m28 0h7M8.5 8.5l5 5m17 17 5 5M8.5 35.5l5-5m17-17 5-5"/><path className="ob-mark-aperture" d="m22 13 8 4.5v9L22 31l-8-4.5v-9Z"/><circle className="ob-mark-core" cx="22" cy="22" r="3"/></svg></span><span>THE OBSERVATORY<span className="ob-brand-sub">An IABIED companion</span></span></a>
      <ObservatoryNavigation section={route.section} routeId={route.id}/>
      <a className="ob-show-link" href="/#/show">The musical <span aria-hidden="true">↗</span></a>
    </header>
    <main ref={main} id="ob-main" tabIndex={-1} className={route.section === 'home' ? 'ob-main ob-home' : 'ob-main ob-room'} onClick={event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const context = journeyContext(route);
      const anchor = event.target instanceof Element ? event.target.closest('a') : null;
      const target = anchor?.getAttribute('href');
      if (!context || !anchor || !target?.startsWith('#/') || anchor.target || anchor.dataset.leaveTrail || anchor.dataset.trailNext || target.startsWith('#/journey')) return;
      event.preventDefault(); location.hash = journeyHref(target, context.journey.id, context.stop.id);
    }}>
      <TrailContinuation route={route} compact/>
      <RoomBoundary key={route.section === 'research' ? 'research' : `${route.section}/${route.id ?? ''}`}>
        <Suspense fallback={<div className="ob-loading" role="status">Opening the room…</div>}>
          {route.section === 'home' && <ObservatoryHome />}
          {(route.section === 'wish' || route.section === 'deployment') && <Experiments key={route.section} initial={route.section} onComplete={completeExperiment} onNavigate={followRoute} />}
          {(route.section === 'map' || route.section === 'objections') && <ArgumentAtlas mode={route.section} initialId={route.id} onNavigate={followRoute} />}
          {route.section === 'learn' && <NeuralWorkshop initialId={route.id} />}
          {route.section === 'progress' && <LearningProgress />}
          {route.section === 'journey' && <Journey key={`${route.id}/${route.stop ?? ''}`} initialId={route.id} initialStopId={route.stop} />}
          {route.section === 'notebook' && <Notebook />}
          {route.section === 'sources' && <ReadingRoom />}
          {route.section === 'guide' && <Guide initialClaim={route.id} />}
          {route.section === 'research' && <ResearchRoom initialId={route.id} />}
          {(route.section === 'mirror'||route.section === 'treaty') && <FrontierRooms initial={route.section} onComplete={completeExperiment} />}
          {(route.section === 'court'||route.section === 'future') && <ReflectionRooms initial={route.section} />}
        </Suspense>
      </RoomBoundary>
      <TrailContinuation route={route}/>
    </main>
    <footer className="ob-footer"><span>Stay curious. Keep your right to disagree.</span><div><a href="#/research">Research collection</a><a href="#/sources">Sources &amp; method</a><a href="#/notebook">Your private notes</a><a href="/#/">Back to the musical ↗</a></div></footer>
  </div>;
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
