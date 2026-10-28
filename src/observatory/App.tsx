import { Component, Suspense, lazy, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Header } from '../site/kit/Header.tsx';
import { Sky } from '../site/kit/parts.tsx';
import { setPageMeta } from '../site/kit/page.ts';
import { pageTitle } from '../site/copy/site.ts';
import { ARGUMENT_CLAIMS } from './content.ts';
import { completeExperiment, resetNotebook, updateReflection, useDurableNotebook, useNotebook } from './notebook-store.ts';
import { notebookText } from './notebook-model.ts';
import { ObservatoryHome } from './ObservatoryHome.tsx';
import { BackstageBar, ExhibitFrom, dawnFor } from './BackstageBar.tsx';
import { RoomSkeleton } from './RoomSkeleton.tsx';
import { BACKSTAGE, ERROR, FOOTER, STUDY_LINE, STUDY_SONG, exhibitAt, nameAt } from './copy/backstage.ts';
import { TrailContinuation } from './TrailContinuation.tsx';
import { PracticeReturn } from './PracticeReturn.tsx';
import { journeyContext } from './journey-context.ts';
import { navigate, parseRoute } from './routing.ts';
import { contextualRoomHref } from './navigation-context.ts';
import {incidentInferenceContext} from './incident-inference-model.ts';
import { InferenceVisitContext, type InferenceVisit } from './inference-visit.ts';
import { loadAtlas, loadAudit, loadExperiments, loadFrontier, loadGuide, loadJourney, loadProgress, loadReading, loadReflection, loadResearch, loadWorkshop, prefetchRoom, prefetchWhenIdle, sectionOfHref } from './room-loaders.ts';

const Experiments = lazy(() => loadExperiments().then(m => ({ default: m.Experiments })));
const ArgumentAtlas = lazy(() => loadAtlas().then(m => ({ default: m.ArgumentAtlas })));
const Guide = lazy(() => loadGuide().then(m => ({ default: m.Guide })));
const ResearchRoom = lazy(() => loadResearch().then(m => ({ default: m.ResearchRoom })));
const ReadingRoom = lazy(() => loadReading().then(m => ({ default: m.ReadingRoom })));
const FrontierRooms = lazy(() => loadFrontier().then(m => ({ default: m.FrontierRooms })));
const ReflectionRooms = lazy(() => loadReflection().then(m => ({ default: m.ReflectionRooms })));
const NeuralWorkshop = lazy(() => loadWorkshop().then(m => ({ default: m.NeuralWorkshop })));
const AuditSelectionLab = lazy(() => loadAudit().then(m => ({ default: m.AuditSelectionLab })));
const Journey = lazy(() => loadJourney().then(m => ({ default: m.Journey })));
const LearningProgress = lazy(() => loadProgress().then(m => ({ default: m.LearningProgress })));

class RoomBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <section className="ob-error"><h1>{ERROR.title}</h1><p>{ERROR.body}</p><p className="ob-error-links"><a href="#/notebook">{ERROR.notes}</a><a href="#/progress">{ERROR.practice}</a></p><button className="k-btn k-btn-primary" onClick={() => location.reload()}>{ERROR.reload}</button></section> : this.props.children; }
}

export function App() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  const main = useRef<HTMLElement>(null);
  const initial = useRef(true);
  const inferenceVisit = useRef<InferenceVisit | null>(null);
  function followRoute(section: string, id?: string) {
    const context = journeyContext(route);
    navigate(section, id, { ...(context ? { journey: context.journey.id, stop: context.stop.id } : {}), practice: route.practice });
  }
  useEffect(() => {
    const changed = () => setRoute(parseRoute(location.hash));
    addEventListener('hashchange', changed);
    return () => removeEventListener('hashchange', changed);
  }, []);
  useEffect(() => {
    const exhibit = exhibitAt(route.section, route.id);
    const name = nameAt(route.section, route.id);
    setPageMeta({ title: pageTitle(name === BACKSTAGE.name ? BACKSTAGE.name : `${name} · ${BACKSTAGE.name}`), description: exhibit ? `${exhibit.doing}. ${BACKSTAGE.promise}` : BACKSTAGE.description });
    if (initial.current) { initial.current = false; return; }
    window.scrollTo({ top: 0, behavior: 'instant' });
    main.current?.focus({ preventScroll: true });
  }, [route.section, route.id, route.journey, route.stop, route.practice, route.question, route.incident, route.inference, route.evidence]);
  useEffect(() => {
    const returningInference = inferenceVisit.current?.hash === location.hash;
    const incidentDestination=route.incident && ((route.section==='research'&&route.id===route.incident)||(route.section==='map'&&route.id==='agency'));
    if ((!returningInference && !route.question && !incidentDestination) || !main.current) return;
    let frame = 0;
    // Lazy rooms and optional exercises can appear after the route has changed.
    // Reveal an authored URL destination or the in-memory source-return bookmark.
    // Neither navigation records an attempt or writes browser storage.
    const reveal = () => {
      const target = returningInference
        ? main.current?.querySelector<HTMLElement>('[data-inference-dossier]')
        : route.question
        ? Array.from(main.current?.querySelectorAll<HTMLElement>('[data-challenge-id]') ?? []).find(node => node.dataset.challengeId === route.question)
        : main.current?.querySelector<HTMLElement>('[data-incident-inference]');
      if (!target) return false;
      for (let parent = target.parentElement; parent && parent !== main.current; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
      }
      frame = requestAnimationFrame(() => {
        target.scrollIntoView({block:returningInference ? 'center' : 'start',behavior:'instant'});
        target.focus({preventScroll:true});
        if (returningInference) inferenceVisit.current = null;
      });
      return true;
    };
    if (reveal()) return () => cancelAnimationFrame(frame);
    const observer = new MutationObserver(() => { if (reveal()) observer.disconnect(); });
    observer.observe(main.current, {childList:true,subtree:true,attributes:true,attributeFilter:['data-challenge-id']});
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [route.section, route.id, route.question, route.incident, route.inference, route.evidence]);
  const exhibit = exhibitAt(route.section, route.id);
  const prefetchFrom = (target: EventTarget) => {
    const anchor = target instanceof Element ? target.closest('a') : null;
    const section = sectionOfHref(anchor?.getAttribute('href') ?? null);
    if (section) prefetchRoom(section);
  };
  return <InferenceVisitContext.Provider value={inferenceVisit}><div className="ob-app" data-theme="night" data-route={route.section}
    style={{ '--dawn': dawnFor(route.section, route.id) } as CSSProperties}
    onPointerOver={event => prefetchFrom(event.target)} onFocus={event => prefetchFrom(event.target)} onClick={event => {
    // Header, footer and room detours all keep the same question and return path.
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a') : null;
    const target = anchor?.getAttribute('href');
    if (!anchor || !target?.startsWith('#/') || anchor.target) return;
    const href = contextualRoomHref(route, target, { leaveTrail: anchor.hasAttribute('data-leave-trail'), trailNext: anchor.hasAttribute('data-trail-next') });
    if (href !== target) { event.preventDefault(); location.hash = href; }
  }}>
    <Sky />
    <a href="#ob-main" className="ob-skip" onClick={e => { e.preventDefault(); main.current?.focus(); }}>{BACKSTAGE.skip}</a>
    <Header current="deeper" base="/" />
    <BackstageBar route={route} />
    <main ref={main} id="ob-main" tabIndex={-1} className={route.section === 'home' ? 'ob-main ob-home' : 'ob-main ob-room'}>
      <TrailContinuation route={route} compact/>
      <PracticeReturn route={route}/>
      {exhibit && route.section !== 'home' && route.section !== 'research' && <ExhibitFrom exhibit={exhibit} />}
      {route.section === 'research' && route.id && STUDY_SONG[route.id] && <ExhibitFrom exhibit={{ section: 'research', name: '', doing: '', song: STUDY_SONG[route.id], line: STUDY_LINE }} />}
      <RoomBoundary key={route.section === 'research' ? 'research' : `${route.section}/${route.id ?? ''}`}>
        <Suspense fallback={<RoomSkeleton route={route} />}>
          <IdlePrefetch />
          {route.section === 'home' && <ObservatoryHome startAtExperiment={route.id === 'try'} />}
          {(route.section === 'wish' || route.section === 'deployment') && <Experiments key={route.section} initial={route.section} onComplete={completeExperiment} onNavigate={followRoute} />}
          {(route.section === 'map' || route.section === 'objections') && <ArgumentAtlas mode={route.section} initialId={route.id} onNavigate={followRoute} incidentContext={incidentInferenceContext(route)} questionId={route.question} />}
          {route.section === 'learn' && (route.id === 'audit' ? <AuditSelectionLab /> : <NeuralWorkshop initialId={route.id} />)}
          {route.section === 'progress' && <LearningProgress key={route.id??'all'} initialId={route.id} practiceId={route.practice} journeyId={route.journey} stopId={route.stop}/>}
          {route.section === 'journey' && <Journey key={`${route.id}/${route.stop ?? ''}`} initialId={route.id} initialStopId={route.stop} />}
          {route.section === 'notebook' && <Notebook />}
          {route.section === 'sources' && <ReadingRoom />}
          {route.section === 'guide' && <Guide initialClaim={route.id} />}
          {route.section === 'research' && <ResearchRoom initialId={route.id} incidentContext={incidentInferenceContext(route)} questionId={route.question} />}
          {(route.section === 'mirror'||route.section === 'treaty') && <FrontierRooms initial={route.section} onComplete={completeExperiment} />}
          {(route.section === 'court'||route.section === 'future') && <ReflectionRooms initial={route.section} initialId={route.id} />}
        </Suspense>
      </RoomBoundary>
      <TrailContinuation route={route}/>
    </main>
    <footer className="ob-footer">
      <p>{FOOTER.credit}</p>
      <nav aria-label={FOOTER.navLabel}>
        <a href="/#/">{FOOTER.musical}</a>
        <a href="/#/argument">{FOOTER.argument}</a>
        <a href={contextualRoomHref(route, '#/sources')}>{FOOTER.sources}</a>
        <a href={contextualRoomHref(route, '#/notebook')}>{FOOTER.notes}</a>
      </nav>
    </footer>
  </div></InferenceVisitContext.Provider>;
}

/** Renders inside the room's Suspense, so it mounts only once the room has arrived: then, when the browser is idle,
 * fetch the likely next rooms (heavy ones only on a hover, a focus or a tap), never competing with the room itself. */
function IdlePrefetch() {
  useEffect(() => { prefetchWhenIdle(['wish', 'mirror', 'map', 'court', 'treaty', 'deployment', 'future', 'learn', 'research']); }, []);
  return null;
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
