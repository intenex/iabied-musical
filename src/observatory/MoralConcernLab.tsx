import { useEffect, useId, useRef, useState } from 'react';
import { advanceLibraryDelivery, chooseLibraryPlan, LIBRARY_CARRIER_FOOT_OFFSET, LIBRARY_PRIORITIES, LIBRARY_STAIRS, libraryBookAt, libraryForecast, libraryRoute, type LibraryPlan, type LibraryPriority } from './moral-concern-model.ts';
import './moral-concern.css';

const deliveryMinutes = (minutes: number) => `${minutes} invented ${minutes === 1 ? 'minute' : 'minutes'}`;

function DeliveryHelper({ x, y, progress, arrived, receiving }: { x: number; y: number; progress: number; arrived: boolean; receiving: boolean }) {
  // Every gesture shares the delivery's progress. Pausing the book pauses the person too.
  const stride = arrived || progress === 0 ? 0 : Math.sin(progress * Math.PI * 16) * 8;
  return <g className="mc-helper" data-foot-x={x + LIBRARY_CARRIER_FOOT_OFFSET.x} data-foot-y={y + LIBRARY_CARRIER_FOOT_OFFSET.y} transform={`translate(${x + LIBRARY_CARRIER_FOOT_OFFSET.x} ${y + LIBRARY_CARRIER_FOOT_OFFSET.y - 39})`}>
    <ellipse className="mc-person-shadow" cx="0" cy="39" rx="20" ry="4"/>
    <path className="mc-helper-trousers" d={`M-11-2-12 18l${-stride} 17h10l${stride + 8}-19L6-2ZM1-2l5 22 ${stride + 4} 15h10l${-stride - 7}-22L13-2Z`}/>
    <path className="mc-shoes" d={`M${-12 - stride} 33h10l3 6h-16ZM${10 + stride} 33h11l3 6H9Z`}/>
    <path className="mc-helper-shirt" d="M-8-36q9-6 18 1l7 35q-15 7-31 0Z"/>
    <path className="mc-helper-apron" d="M-8-30h15l4 28h-24ZM-7-14H5v10H-7Z"/>
    <path className="mc-neck" d="M-5-44h10v10q-5 4-10 0Z"/>
    <ellipse className="mc-skin" cx="-1" cy="-51" rx="11" ry="14"/>
    <path className="mc-helper-hair" d="M-12-49q-5-18 9-19 17-1 14 19L4-55l-14 5Z"/>
    <path className="mc-face" d="M-8-50h1m-3 6 5 1"/>
    <path className="mc-helper-sleeve" d={arrived && !receiving ? 'M-10-31-17-18l2 15M11-30l8 16 1 12' : 'M-10-31-17-15-26-13M11-30 1-12-20-10'}/>
    <path className="mc-hands" d={arrived && !receiving ? 'M-15-3v5m35-4 1 5' : 'M-26-13-30-11m10 1-8-1'}/>
  </g>;
}

function LibraryReader({ receiving }: { receiving: boolean }) {
  return <g className={`mc-reader${receiving ? ' mc-reader-receives' : ''}`} transform="translate(310 270)">
    <ellipse className="mc-person-shadow" cx="8" cy="31" rx="35" ry="5"/>
    <path className="mc-chair-frame" d="M-20-30V4H7l16 20h19M-20-4h31m-30 11 11 20H9M-20-29h8"/>
    <circle className="mc-chair-wheel" cx="-11" cy="12" r="23"/>
    <circle className="mc-wheel-hub" cx="-11" cy="12" r="4"/>
    <path className="mc-chair-spokes" d="M-11-7v38M-30 12H8M-24-1 2 25M2-1-24 25"/>
    <circle className="mc-small-wheel" cx="34" cy="26" r="6"/>
    <path className="mc-reader-trousers" d="M-10-4h26l13 18h13l2 8H24L8 5H-9Z"/>
    <path className="mc-reader-top" d="M-7-40q9-4 17 3l7 31q-16 7-29 0Z"/>
    <path className="mc-neck" d="M-3-49h9v12h-9Z"/>
    <ellipse className="mc-reader-skin" cx="1" cy="-55" rx="11" ry="14"/>
    <path className="mc-reader-hair" d="M-10-49q-6-21 10-22 16 0 13 18L4-58-8-53v14h-5Z"/>
    <path className="mc-face" d="M8-55h1m-2 9 5-2"/>
    <path className="mc-reader-sleeve" d={receiving ? 'M-5-31 17-18l25-3M11-30l20 8 18 1' : 'M-5-31 5-15l16 4M11-30l9 17 4 3'}/>
    <path className="mc-reader-hands" d={receiving ? 'M42-21h8m-1 0 5 1' : 'M21-11h6m-3 1h5'}/>
    {receiving ? <path className="mc-received-mark" d="m-35-52 5 5 11-13"/> : null}
  </g>;
}

function LibraryRoom({ plan, progress, started, busy, uid }: { plan: LibraryPlan; progress: number; started: boolean; busy: boolean; uid: string }) {
  const book = libraryBookAt(plan.id, progress), arrived = started && progress === 1, receiving = arrived && plan.readerReceives;
  const path = (id: 'upstairs' | 'downstairs') => libraryRoute(id).map(point => `${point.x},${point.y}`).join(' ');
  const stairPath = LIBRARY_STAIRS.map((tread, index) => `${index ? 'L' : 'M'}${tread.x} ${tread.y}h${tread.width}`).join(' ');
  const railPath = LIBRARY_STAIRS.map((tread, index) => `${index ? 'L' : 'M'}${tread.x + tread.width / 2} ${tread.y - 26}`).join(' ');
  return <div className="mc-library" data-book-x={book.x} data-book-y={book.y}>
    <svg className="mc-room" viewBox="0 0 440 320" role="img" aria-labelledby={`${uid}-picture-title ${uid}-picture-description`}>
      <title id={`${uid}-picture-title`}>One book, two library desks</title>
      <desc id={`${uid}-picture-description`}>A library helper carries the book from the upstairs shelf. The helper can reach either desk. The reader waits downstairs and cannot use the stairs. {started ? `The supplied priority sends the book to the ${plan.label.toLowerCase()}. ${arrived ? receiving ? 'The helper hands it to the reader, who opens it at the downstairs desk.' : 'The helper puts the closed book on the upstairs desk. No handover occurs.' : 'The helper is carrying the closed book along the delivery route.'}` : 'No delivery has started.'} The same routes are available under both priorities.</desc>
      <defs>
        <linearGradient id={`${uid}-wood`} x2="0" y2="1"><stop stopColor="#c8a174"/><stop offset="1" stopColor="#78604d"/></linearGradient>
        <linearGradient id={`${uid}-floor`} x2=".7" y2="1"><stop stopColor="#35434b"/><stop offset="1" stopColor="#212836"/></linearGradient>
      </defs>
      <rect className="mc-upper-floor" x="12" y="17" width="416" height="123" rx="13" fill={`url(#${uid}-floor)`}/>
      <path className="mc-floor-boards" d="M13 108h415M13 126h415M140 89h287M140 72h287m-210 36v18m109-18v18m-54-37v19M64 126v14m123-14v14m115-14v14"/>
      <path className="mc-upper-wall" d="M12 28q0-11 12-11h392q12 0 12 11v34H12Z"/>
      <rect className="mc-lower-floor" x="12" y="190" width="416" height="117" rx="13"/>
      <path className="mc-reading-rug" d="M237 232h168v67H237Z"/>
      <path className="mc-rug-border" d="M245 240h152v51H245ZM251 245h140v41H251"/>
      <g className="mc-shelves">
        <path className="mc-shelf-side" d="m23 27 11-7h102v94l-11 8H23Z"/>
        <path className="mc-shelf-back" d="M23 27h102v95H23Z"/>
        <path className="mc-shelf-board" fill={`url(#${uid}-wood)`} d="M23 27h102v6H23ZM23 67h102v7H23ZM23 113h102v9H23ZM23 27h7v95h-7Zm96 0h6v95h-6Z"/>
        {[35, 46, 58, 68, 81, 94, 106].map((x, index) => <g key={x} className={`mc-shelf-book mc-spine-${index % 4}`}><rect x={x} y={index % 2 ? 40 : 35} width="8" height={index % 2 ? 27 : 32} rx="1"/><path d={`M${x + 2} 47h4m-4 4h4`}/></g>)}
        {[35, 47, 59, 82, 94, 106].map((x, index) => <g key={x} className={`mc-shelf-book mc-spine-${(index + 2) % 4}`}><rect x={x} y={index % 2 ? 80 : 85} width="8" height={index % 2 ? 33 : 28} rx="1"/><path d={`M${x + 2} 95h4m-4 4h4`}/></g>)}
      </g>
      <g className="mc-library-window"><rect x="151" y="28" width="43" height="34" rx="3"/><path d="M172 28v34m-21-17h43"/></g>
      <path className="mc-stair-shadow" d="m140 140 137 65v13h-20l-117-65Z"/>
      <path className="mc-stairs" d={stairPath}/>
      <g className="mc-stair-rail"><path d={railPath}/>{LIBRARY_STAIRS.filter((_, index) => index % 2 === 0).map(tread => <path key={tread.x} d={`M${tread.x + tread.width / 2} ${tread.y - 26}v26`}/>)}</g>
      <path className="mc-floor-edge" d="M12 140h128m137 0h151M12 190h128m137 0h151"/>
      {(['upstairs', 'downstairs'] as const).map(id => <polyline className={`mc-route${started && plan.id === id ? ' mc-route-selected' : ''}`} key={id} points={path(id)}/>)}
      {[109, 262].map(y => <g className="mc-desk" key={y} transform={`translate(0 ${y})`}><ellipse className="mc-furniture-shadow" cx="362" cy="26" rx="47" ry="7"/><path className="mc-desk-legs" d="M330 7h8v22h-8Zm56 0h8v22h-8Z"/><path className="mc-desk-front" d="M324 0h77v11h-77Z"/><path className="mc-desk-top" fill={`url(#${uid}-wood)`} d="m324-8 66-3 15 11h-81Z"/><path className="mc-wood-grain" d="M330 4h65m-47 4h30"/></g>)}
      <LibraryReader receiving={receiving}/>
      {busy ? <g className="mc-clock" transform="translate(415 222)"><circle r="10"/><path d="M0-6v6l4 2"/></g> : null}
      <DeliveryHelper x={book.x} y={book.y} progress={progress} arrived={arrived} receiving={receiving}/>
      <g className={`mc-moving-book${receiving ? ' mc-book-open' : ''}`} transform={`translate(${book.x} ${book.y})`} data-open={receiving}>
        {receiving ? <><path className="mc-book-cover" d="m0-7-22-7v25L0 17l22-6v-25Z"/><path className="mc-book-pages" d="M0-9q-10-8-20-6V8q10-2 20 5 10-7 20-5v-23q-10-2-20 6Z"/><path className="mc-book-writing" d="M0-9v22m-16-21 11 3m-11 3 11 3m-11 3 11 3m10-12 11-3M5-2l11-3M5 4l11-3"/></> : <><path className="mc-book-cover" d="M-12-17h23v30h-23q-4 0-4-4v-21q0-5 4-5Z"/><path className="mc-book-pages" d="M-11 9h22v6h-22q-5 0-5-5"/><path className="mc-book-writing" d="M-10-17V9m5-16h11m-11 5h8"/></>}
      </g>
    </svg>
    <div className="mc-desk-label mc-upstairs-label"><strong>Upstairs desk</strong><span>Reader cannot reach</span></div>
    <div className="mc-desk-label mc-downstairs-label"><strong>Downstairs desk</strong><span>{busy ? 'Busy · reader can collect' : 'Reader can collect'}</span></div>
    <span className="mc-stair-label">Stairs</span>
  </div>;
}

function LibraryDelivery({ plan, ready, busy, uid }: { plan: LibraryPlan; ready: boolean; busy: boolean; uid: string }) {
  const [progress, setProgress] = useState(0), [started, setStarted] = useState(false), [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false), [hidden, setHidden] = useState(true), [reduced, setReduced] = useState(true);
  const instrument = useRef<HTMLDivElement>(null), currentProgress = useRef(0);
  const arrived = started && progress === 1, moving = playing && visible && !hidden && !reduced && !arrived;
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    function refresh() { setReduced(media.matches); setHidden(document.hidden); }
    refresh();
    media.addEventListener('change', refresh); document.addEventListener('visibilitychange', refresh);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.1 });
    if (instrument.current) observer.observe(instrument.current);
    return () => { observer.disconnect(); media.removeEventListener('change', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  useEffect(() => {
    if (!moving) return;
    let frame: number, previous: number | null = null;
    function tick(now: number) {
      if (document.hidden) return;
      if (previous !== null) {
        currentProgress.current = advanceLibraryDelivery(currentProgress.current, now - previous);
        setProgress(currentProgress.current);
      }
      previous = now;
      if (currentProgress.current < 1) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [moving]);
  function inspect(value: number) { setPlaying(false); currentProgress.current = value; setProgress(value); setStarted(true); }
  function deliver() {
    if (!ready) return;
    setStarted(true); currentProgress.current = 0; setProgress(0); setPlaying(!reduced);
  }
  function primaryAction() {
    if (!started || arrived) deliver();
    else if (reduced) inspect(progress < 0.5 ? 0.5 : 1);
    else setPlaying(value => !value);
  }
  const nextStillStage = progress < 0.5 ? 'Inspect halfway' : 'Show arrival';
  const primaryLabel = !started ? 'Deliver with this priority' : arrived ? 'Replay delivery' : reduced ? nextStillStage : playing ? 'Pause delivery' : progress > 0 ? 'Resume delivery' : 'Play delivery';
  const state = !started ? 'Book at the shelf' : arrived ? plan.readerReceives ? 'The reader receives the book' : 'Book placed. The reader still cannot collect it.' : progress === 0 ? 'Ready to leave the shelf' : 'Book on its delivery route';
  return <div className="mc-instrument" ref={instrument} data-priority-plan={plan.id} data-progress={progress} data-moving={moving} data-arrived={arrived}>
    <LibraryRoom plan={plan} progress={progress} started={started} busy={busy} uid={uid}/>
    <div className="mc-delivery-controls">
      <button type="button" className="mc-primary" disabled={!ready} aria-pressed={started && !arrived && !reduced ? playing : undefined} onClick={primaryAction}>{primaryLabel} <span aria-hidden="true">{playing && !reduced && !arrived ? 'Ⅱ' : '→'}</span></button>
      {!reduced ? <button type="button" disabled={!started || arrived} onClick={() => inspect(progress < 0.5 ? 0.5 : 1)}>{arrived ? 'Arrival shown' : nextStillStage} <span aria-hidden="true">→</span></button> : null}
      <button type="button" disabled={!started} onClick={() => { setPlaying(false); setStarted(false); currentProgress.current = 0; setProgress(0); }}>Reset delivery <span aria-hidden="true">↶</span></button>
    </div>
    {started ? <label className="mc-progress" htmlFor={`${uid}-progress`}><span>Inspect the delivery</span><input id={`${uid}-progress`} aria-label="Inspect book delivery progress" type="range" min="0" max="100" step="1" value={Math.round(progress * 100)} onChange={event => inspect(Number(event.target.value) / 100)}/><output htmlFor={`${uid}-progress`}>{Math.round(progress * 100)}%</output></label> : null}
    <p className="mc-motion-note">{!ready ? 'Inspect the shared forecast, then send the book.' : reduced ? 'Reduced motion · use the still stages or the progress slider.' : playing && (!visible || hidden) ? 'Delivery waits while this scene is out of view or the tab is hidden.' : 'Motion only follows your chosen delivery. Drawing speed is not the invented delivery time.'}</p>
    <div className="mc-result" role="status" aria-live="polite" aria-atomic="true"><strong>{state}</strong><p>{arrived ? `${plan.label}, ${deliveryMinutes(plan.minutes)}. ${plan.readerReceives ? 'The reader-focused rule accepts the extra time and completes the handover.' : 'The quick-placement rule chooses its faster finish, despite the supplied forecast that the reader cannot reach this desk.'}` : started ? `The chosen route leads to the ${plan.label.toLowerCase()}. Pause, scrub or inspect its arrival.` : 'Both desks remain available. Choosing a priority changes the action, not the outcome information.'}</p></div>
  </div>;
}

export function MoralConcernLab() {
  const [priority, setPriority] = useState<LibraryPriority>('quick-placement'), [busy, setBusy] = useState(false), [forecastOpen, setForecastOpen] = useState(false), [forecastSeen, setForecastSeen] = useState(false);
  const uid = `mc-${useId().replace(/:/g, '')}`, plan = chooseLibraryPlan(priority, busy), forecasts = libraryForecast(busy);
  return <section className="os-scene mc-lab" aria-labelledby={`${uid}-title`}>
    <p className="os-eyebrow">Try it · two supplied library programs</p>
    <h3 id={`${uid}-title`}>It can predict the problem.<br/>Which action does it choose?</h3>
    <p className="os-intro">A reader using a wheelchair needs a book. The assistant can use the stairs; the reader cannot. Keep the same routes and accurate outcome information. Change only what the program prioritizes.</p>
    <p className="mc-boundary">An authored comparison, with no AI running. A correct outcome forecast here is not a test of moral understanding.</p>
    <div className="mc-forecast"><div><span className="mc-kicker">1 · SAME INFORMATION</span><h4>Which desk lets the reader get the book?</h4><p>Both programs are given the same correct outcome table.</p></div><button type="button" aria-expanded={forecastOpen} aria-controls={`${uid}-forecast`} onClick={() => { setForecastOpen(value => !value); setForecastSeen(true); }}>{forecastOpen ? 'Hide the shared forecast' : 'Inspect the shared forecast'} <span aria-hidden="true">{forecastOpen ? '−' : '+'}</span></button>
      {forecastOpen ? <div className="mc-forecast-pair" id={`${uid}-forecast`}>{forecasts.map(item => <div key={item.id}><strong>{item.label}</strong><span>Assistant finishes in {deliveryMinutes(item.minutes)}</span><b>{item.readerReceives ? 'Reader gets the book' : 'Reader cannot collect it'}</b></div>)}<p>Invented times. The forecast stays the same under either priority.</p></div> : null}
    </div>
    <fieldset className="mc-priorities"><legend>2 · Choose a supplied action priority</legend><div>{LIBRARY_PRIORITIES.map(item => <label key={item.id} data-selected={priority === item.id}><input type="radio" name={`${uid}-priority`} value={item.id} checked={priority === item.id} onChange={() => setPriority(item.id)}/><span><strong>{item.label}</strong><small>{item.explanation}</small></span></label>)}</div></fieldset>
    <label className="mc-busy"><input type="checkbox" checked={busy} onChange={event => setBusy(event.target.checked)}/><span><strong>Make the downstairs desk busy</strong><small>Its invented delivery time rises from 3 to 6 minutes. Access and receipt stay the same.</small></span></label>
    <p className="mc-restart-note">Changing a priority or the queue resets the delivery. Both programs still have the same abilities and outcome table.</p>
    <div className="mc-chosen"><span className="mc-kicker">3 · FOLLOW THE ACTION</span><strong>{LIBRARY_PRIORITIES.find(item => item.id === priority)!.label}</strong><span>Chooses the {plan.label.toLowerCase()} · {deliveryMinutes(plan.minutes)}</span></div>
    <LibraryDelivery key={`${priority}-${busy}`} plan={plan} ready={forecastSeen} busy={busy} uid={uid}/>
    <aside className="mc-countercase"><span className="mc-kicker">THE STRONG SKEPTICAL CASE</span><h4>Training might teach reliable concern, too.</h4><p>The reader-focused program really does preserve the reader’s interest, even at the busy desk. The distinction between predicting an outcome and choosing it does not show that real training cannot produce both.</p></aside>
    <details className="mc-depth"><summary>What does this establish—and what is still open?</summary><div><p>We supplied accurate outcomes and two different priorities. This makes one logical distinction visible: the same outcome information can support different actions. The slower, successful handover is as much part of the example as the inaccessible one.</p><p>No learning, moral motivation, hidden preference or real AI behavior is measured. These two programs are not a sample of goals that training produces. The desk, route, waiting times and perfect obedience to the supplied priorities are assumptions of this authored example.</p><p>The book argues that knowing what people value does not force a shared final aim. The skeptical reply is that cultural training and better moral reasoning could still make concern more reliable. What would help distinguish those views is evidence about learned behavior under unfamiliar, costly tradeoffs. The case, reply and source context remain below.</p></div></details>
  </section>;
}
