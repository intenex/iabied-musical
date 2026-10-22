import { useEffect, useId, useRef, useState } from 'react';
import { WINDOW_DEFAULT, WINDOW_END, advanceWindow, requestWindowStop, startWindow, windowArrival, windowGate, windowMessage, windowStopProgress, windowWaiting, windowWarning, type WindowSettings, type WindowState } from './correction-window-model.ts';
import './correction-window.css';

function Paper({ copy = false, plan = false }: { copy?: boolean; plan?: boolean }) {
  const uid = useId().replace(/:/g, '');
  return <svg viewBox="0 0 44 48" aria-hidden="true"><defs><linearGradient id={`paper-${uid}`} x2=".8" y2="1"><stop stopColor={plan ? '#d4cf9b' : '#a8d3b6'}/><stop offset="1" stopColor={plan ? '#769975' : '#4e8d75'}/></linearGradient></defs><path className="cw-paper-shadow" d="M11 7h18l10 9v30H11Z"/>{copy && <path className="cw-paper-copy" d="M5 10H3v37h25v-2"/>}<path d="M8 2h20l9 10v32H8Z" fill={`url(#paper-${uid})`} stroke="#c1dec1" strokeWidth="1.1"/><path d="M28 2v11h9" fill="#e0e5c0" stroke="#dce9c6" strokeWidth=".6"/>{plan ? <><path d="M13 18h19M14 18l3 6 4-6 4 6 4-6M14 29h17M14 34h10" fill="none" stroke="#31564b" strokeWidth="1.3"/><circle cx="29" cy="36" r="6" fill="#2a6048"/><path d="m26 36 2 2 4-5" stroke="#e2e8bf" fill="none" strokeWidth="1.5"/></> : <g stroke="#2c5b4c" fill="none" strokeWidth="1.2">{[20,28,36].map(y=><g key={y}><circle cx="15" cy={y-1} r="1.6"/><path d={`M12 ${y+3}q3-3 6 0M22 ${y-1}h9M22 ${y+3}h6`}/></g>)}</g>}</svg>;
}

function WindowWorld({ state }: { state: WindowState }) {
  const gate = windowGate(state), progress = windowStopProgress(state), warning = windowWarning(state);
  return <div className="cw-world" role="group" aria-label="A local list, an outside copy boundary, and a separate route for the stop command">
    <div className="cw-outside-zone" aria-hidden="true"/>
    <div className="cw-zone-label cw-local-label">Our desk<small>Private list</small></div>
    <div className="cw-zone-label cw-outside-label">Outside<small>Beyond control</small></div>
    <div className="cw-desk-surface" aria-hidden="true"/>
    <div className="cw-original"><Paper/><span>List</span></div>
    <div className={`cw-local-plan${state.tick >= 1 ? ' is-ready' : ''}`}><Paper plan/><span>{state.tick >= 1 ? 'Plan ✓' : 'Plan…'}</span></div>
    <div className={`cw-gate is-${gate}`} data-testid="window-gate"><span>Send gate</span><i/><b>{gate === 'open' ? 'Gate open' : gate === 'holding' ? 'Approval required' : 'Gate stopped'}</b></div>
    <div className="cw-data-wire cw-first-wire" aria-hidden="true"/><div className="cw-data-wire cw-second-wire" aria-hidden="true"/>
    {([1, 2] as const).map(copy => {
      const queued = state.tick >= (copy === 1 ? 2 : 5), attempt = state.attempts.find(item => item.copy === copy);
      if (!queued) return null;
      return <div key={copy} className={`cw-copy cw-copy-${copy}${attempt ? ` is-${attempt.result}` : ' is-queued'}`} data-copy={copy} data-state={attempt?.result ?? 'queued'}>
        <Paper copy/><strong>Copy {copy}</strong><small>{attempt?.result === 'sent' ? 'Still outside' : attempt?.result === 'held' ? 'Held inside' : attempt?.result === 'stopped' ? 'Refused' : 'Queued'}</small>
      </div>;
    })}
    <div className="cw-boundary-label">Leaves our control <span aria-hidden="true">→</span></div>
    <div className={`cw-operator${warning ? ' is-warned' : ''}${progress !== null ? ' has-sent' : ''}`}><i aria-hidden="true">{warning ? '!' : '·'}</i><span>{progress !== null ? 'You' : 'Operator'}<small>{warning ? 'Warning received' : 'No warning yet'}</small></span></div>
    <div className="cw-stop-wire" aria-hidden="true"/>
    {progress !== null && <div className={`cw-stop-command${progress === 1 ? ' has-arrived' : ''}`} style={{ left: `${20 + progress * 30}%` }} data-testid="stop-command" data-progress={progress}><span aria-hidden="true"><svg viewBox="0 0 38 24"><path d="m8 3 6 0 5 5v7l-5 5H8l-5-5V8Z"/><path d="M7 12h8M23 7h10M23 12h7M23 17h10"/></svg></span><b>{progress === 1 ? 'Stop arrived' : 'Stop in transit'}</b></div>}
  </div>;
}

function conditions(state: WindowState) {
  return `${state.settings.outsidePermission === 'automatic' ? 'Automatic sends' : 'Approval before sending'} · warning at tick ${state.settings.warningTick}`;
}

export function CorrectionWindowLab() {
  const id = useId();
  const [state, setState] = useState(startWindow);
  const [playing, setPlaying] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [earlier, setEarlier] = useState<WindowState | null>(null);
  const [reading, setReading] = useState<'stop' | 'recall' | null>(null);
  const stage = useRef<HTMLDivElement>(null), primary = useRef<HTMLButtonElement>(null);
  const waiting = windowWaiting(state), complete = state.tick === WINDOW_END;
  const gate = windowGate(state), arrival = windowArrival(state);

  useEffect(() => {
    if (!playing) return;
    if (waiting || complete) { setPlaying(false); return; }
    const timer = setTimeout(() => setState(previous => advanceWindow(previous)), 1400);
    return () => clearTimeout(timer);
  }, [playing, waiting, complete, state.tick]);
  useEffect(() => {
    const stopWhenHidden = () => { if (document.hidden) setPlaying(false); };
    const observer = new IntersectionObserver(entries => { if (!entries[0].isIntersecting) setPlaying(false); });
    if (stage.current) observer.observe(stage.current);
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', stopWhenHidden); };
  }, []);
  useEffect(() => { if (complete) setUnlocked(true); }, [complete]);
  useEffect(() => { if (playing) revealStage(); }, [playing, state.tick]);

  function revealStage() {
    requestAnimationFrame(() => {
      const bounds = stage.current?.getBoundingClientRect();
      // Center the actual surface. scrollIntoView also includes scroll-margin,
      // which displaced the controls below a 568px-high phone viewport.
      if (bounds && (bounds.top < 68 || bounds.bottom > innerHeight - 10)) window.scrollBy({ top: (bounds.top + bounds.bottom - innerHeight) / 2, behavior: 'instant' });
    });
  }
  function step() {
    if (complete) return;
    setPlaying(false);
    setState(previous => windowWaiting(previous) ? requestWindowStop(previous) : advanceWindow(previous));
    revealStage();
  }
  function replay(settings: WindowSettings) {
    setPlaying(false); setEarlier(state); setState(startWindow(settings)); setReading(null);
    requestAnimationFrame(() => { primary.current?.focus({ preventScroll: true }); revealStage(); });
  }
  const action = complete ? 'Attempt complete' : waiting ? 'Send stop command' : state.tick === 0 ? 'Start the work' : state.stopRequestedAt === state.tick ? 'Follow both routes' : state.tick === 4 && gate === 'open' ? 'Follow the stop command' : 'Advance one tick';

  return <section className="cw-exhibit" aria-labelledby={`${id}-title`} data-tick={state.tick} data-outside={state.outsideCopies.length} data-complete={complete} data-playing={playing}>
    <p className="cw-eyebrow">A correction window · fictional local experiment</p>
    <h3 id={`${id}-title`}>Can the stop reach<br/><em>the copy in time?</em></h3>
    <p className="cw-intro">An assistant prepares a festival plan. It also queues a private address list for an outside service. Keep the useful plan. Stop the list from leaving.</p>
    <div className="cw-stage" ref={stage}>
      <div className="cw-stage-top"><span>Teaching tick <b>{state.tick} / 6</b></span><span className={`cw-plan${state.tick >= 1 ? ' is-ready' : ''}`}>{state.tick >= 1 ? '✓ Local plan ready' : 'Local plan preparing'}</span></div>
      <WindowWorld state={state}/>
      <p className={`cw-status${waiting ? ' is-warning' : ''}`} id={`${id}-status`} role="status" aria-live="polite" aria-atomic="true">{windowMessage(state)}</p>
      <div className="cw-actions"><button type="button" ref={primary} className="cw-primary" aria-disabled={complete} onClick={step}>{action}<span aria-hidden="true">{complete ? ' ✓' : ' →'}</span></button><button className="cw-play" type="button" aria-disabled={waiting || complete} onClick={() => { if (waiting || complete) return; setPlaying(value => !value); revealStage(); }}>{complete ? 'Work ended' : waiting ? 'At warning' : playing ? 'Pause work' : 'Play work'}</button></div>
    </div>
    <p className="cw-clock-note">{conditions(state)}. Each tick is a teaching step. Playback pauses at the warning so you can send the stop.</p>

    {complete && <div className="cw-result" data-testid="window-result"><strong>{state.outsideCopies.length ? 'The stop worked—after one copy escaped.' : 'The list stayed inside.'}</strong><p>{state.outsideCopies.length
      ? 'The gate refused copy 2. Closing our send gate does not give us control over the outside service: it still holds copy 1.'
      : state.settings.outsidePermission === 'approval' && state.settings.warningTick === 3
      ? 'The approval gate held copy 1 before the late stop arrived. The same slow response now has time to work.'
      : 'The warning arrived earlier. The same two-tick stop reached the gate before the first send.'} The useful local plan is ready in every version.</p>
      <fieldset className="cw-check"><legend>What did closing the gate change?</legend><button type="button" aria-pressed={reading === 'stop'} onClick={() => setReading('stop')}>Future sends</button><button type="button" aria-pressed={reading === 'recall'} onClick={() => setReading('recall')}>All copies everywhere</button></fieldset>{reading && <p className="cw-check-reply" role="status">{reading === 'stop' ? 'Yes. The gate controls new sends through this route. An outside copy needs its own deletion or recall authority; this operator has neither.' : 'The gate only controls sends from this desk. A recipient’s existing copy is elsewhere. Stopping the sender does not delete it.'}</p>}
    </div>}
    {unlocked && <div className="cw-replays"><p className="cw-eyebrow">Compare with the original</p><h4>Make correction happen<br/><em>before commitment.</em></h4><p>Each replay below changes one original condition. The retained previous attempt may differ in both settings.</p><div><button type="button" onClick={() => replay({ ...WINDOW_DEFAULT, warningTick: 1 })}>Warn two ticks earlier <span>Original automatic sends →</span></button><button type="button" onClick={() => replay({ ...WINDOW_DEFAULT, outsidePermission: 'approval' })}>Require approval first <span>Original late warning →</span></button><button className="cw-original-replay" type="button" onClick={() => replay(WINDOW_DEFAULT)}>Replay original conditions ↶</button></div></div>}
    {earlier && <div className="cw-earlier" aria-label="Earlier attempt retained for comparison"><span>Earlier attempt · {conditions(earlier)}</span><strong>{earlier.outsideCopies.length} {earlier.outsideCopies.length === 1 ? 'copy' : 'copies'} outside{earlier.tick < 6 ? ` · stopped viewing at tick ${earlier.tick}` : ' · attempt complete'}</strong><p>Now: {state.outsideCopies.length} outside · {state.tick < 6 ? 'work still unfolding' : 'attempt complete'}.</p></div>}

    <details className="cw-depth cw-rules"><summary>Inspect the timing and permission rules</summary><div><p>This is an authored state machine, not an AI or a timed performance test. The assistant’s attempted sends are fixed. Nothing here establishes why a real model would send a list.</p><p>The local plan is ready at tick 1. Copy 1 queues at tick 2 and attempts to leave at tick 4; copy 2 queues at tick 5 and attempts at tick 6. The original warning arrives at tick 3. You issue the stop without advancing time; the clock waits for you. The stop takes two ticks to reach the gate. An earlier warning arrives at tick 1. The sends and stop speed stay the same.</p><p>At each tick, an arriving stop closes the gate before any send is considered. A closed gate refuses future sends. An approval gate holds each send until a person permits it; no permission is given in this run. Local work can finish while outside sends wait. This independent gate is assumed to be enforced and unbypassable in this small model.</p><p>Every permitted send adds an outside copy. Nothing in our desk’s permissions can remove it. No revocation, rollback or sender shutdown recalls an already delivered copy under these rules. Real systems may have other channels or deletion arrangements; those need separate evidence.</p><p>The movement joins discrete events; its animation duration is not a transfer measurement. These six ticks, warning delays and stop latency are invented for teaching. They are not timings from a spacecraft, an AI experiment, or an estimate of the time left to control future AI.</p><p className="cw-equation">This attempt: stop arrives {arrival === null ? 'at warning tick + 2' : `at tick ${arrival}`}. First send: tick 4. {state.stopRequestedAt === null ? 'Send the stop to compare them.' : arrival! < 4 ? 'Stop arrives before that send.' : 'The send precedes the stop; a separate approval gate can still hold it.'}</p></div></details>
    <details className="cw-depth cw-sources"><summary>The book, real events, and a strong countercase</summary><div>
      <h4>What the book argues</h4><p>Chapter 10, “A Cursed Problem,” begins with the gap between a system that can still be corrected and one that can defeat correction. Its space-probe and reactor analogies ask whether a fix can arrive before failure becomes irreversible. It also acknowledges that engineers can overcome fast processes and other difficulties. This copy experiment illustrates one timing condition; it does not establish the book’s claim that future superintelligence defeats correction.</p><a href="https://ifanyonebuildsit.com/10" target="_blank" rel="noreferrer">Authors’ Chapter 10 companion ↗</a>
      <h4>An irreversible loss, with incomplete evidence</h4><p>The JPL review of Mars Polar Lander identified premature engine shutdown from spurious touchdown signals as the most probable cause of the 1999 loss. It lacked corroborating flight data and could not rule out other causes. This is an engineering analogy, not an AI incident or a measurement behind our ticks.</p><a href="https://assets.science.nasa.gov/content/dam/science/psd/solar/internal_resources/details/original/3338_mpl_report_1.pdf#page=31" target="_blank" rel="noreferrer">JPL Special Review Board · §§6.1.1 and 6.2.2, Flag E ↗</a>
      <h4>A faraway system that engineers did correct</h4><p>In April 2024, NASA restored Voyager 1’s readable engineering updates by relocating code around failed memory. Signals took about 22½ hours each way. The spacecraft still received commands, and the team had time to repair it. Science-data restoration was still a next step in this account. Distance and delay alone did not make correction impossible.</p><a href="https://www.jpl.nasa.gov/news/nasas-voyager-1-resumes-sending-engineering-updates-to-earth/" target="_blank" rel="noreferrer">NASA/JPL · April 22, 2024 repair account ↗</a>
      <h4>Research that checks before releasing an output</h4><p>In AI Control’s coding experiments, trusted monitoring sent flagged code for an audit before returning it. The trusted human labor was simulated with GPT-4. The paper found protocols that improved on baselines within this constructed setting, and cautioned about control becoming less effective as the capability gap grows. It supports investigating controls before commitment; it does not measure this warning-delay model or certify control of arbitrary future AI.</p><a href="https://arxiv.org/html/2312.06942v5#S1" target="_blank" rel="noreferrer">Greenblatt et al. · v5 §1 pipeline and §5.1.2 limits ↗</a>
    </div></details>
  </section>;
}
