import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { HomeCityWalk } from './HomeCityWalk.tsx';
import { CITY_BLOCKS_REQUESTED, CITY_SITES, cityPlan, cityTripSeconds, cityRoutePath, cityWalkAt } from './home-city-model.ts';
import { CITY_STORY_DURATION, cityStoryAt, type CityStoryChange } from './home-city-story.ts';
import './luminous-field.css';

function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <ellipse cy="5" rx="19" ry="7" fill="#081f22" opacity=".55"/>
    <path d="M0 4v-33m0 17-9-9m9 4 9-10" fill="none" stroke="#b99969" strokeWidth="2.8"/>
    <path d="M-19-22q-7-15 7-22 0-14 14-14 14 0 16 14 14 8 7 22-11 15-27 0Z" fill="#2c7057" stroke="#8fb794" strokeWidth=".7"/>
    <path d="M-18-29q-7-13 8-17 4-14 17-9-14 7-10 19-10-2-15 7Z" fill="#80a970"/>
    <path d="M-3-33q4-19 17-12 12 4 10 16-13-5-27-4Z" fill="#508a61"/>
    <path d="M-15-23q13-8 29-2-9 10-17 6Z" fill="#3d815e"/>
    <path d="m-10-45 5-5m6-2 6 1" fill="none" stroke="#c0d59b" strokeWidth="1.4" strokeLinecap="round"/>
  </g>;
}
function Lamp({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}><ellipse cy="2" rx="10" ry="4" fill="#ead49d" opacity=".13"/><path d="M0 0v-32l-7-3" fill="none" stroke="#c6bd9b" strokeWidth="1.4"/><path d="m-11-36 8 3-2 4-8-3Z" fill="#ffe5ac"/><path d="m-12-30-8 24 30 7-15-28Z" fill="#f3d59b" opacity=".045"/></g>;
}
function Cyclist() {
  return <g><ellipse cy="4" rx="17" ry="5" fill="#102a2b" opacity=".5"/><g fill="none" stroke="#d6d7ba" strokeWidth="1.3"><ellipse cx="-10" cy="-2" rx="6" ry="7"/><ellipse cx="11" cy="-2" rx="6" ry="7"/><path d="m-10-2 5-11 7 11h-12l10-9 11 9-4-15h-4"/></g><path d="m-1-22-4 8 9 3-5 10m-1-20 8 5" fill="none" stroke="#dfb887" strokeWidth="2.8" strokeLinecap="round"/><path d="m-2-23-4 9 8 2 4-9Z" fill="#d49d70"/><circle cx="2" cy="-29" r="3.7" fill="#ebcfa7"/></g>;
}
function Home({ x, y, height = 58, id, proposed = false }: { x: number; y: number; height?: number; id: string; proposed?: boolean }) {
  return <g transform={`translate(${x} ${y})`} className={proposed ? 'future-plan-home' : 'future-lived-home'}>
    <ellipse cy="8" rx="35" ry="11" fill="#03101b" opacity=".65"/>
    <path d={`M-27 0v-${height}l29-14 28 15v${height}L0 15Z`} fill={`url(#${id}-${proposed ? 'plan' : 'home'})`} stroke={proposed ? '#b6e7fa' : '#d1b897'} strokeWidth=".8"/>
    <path d={`M-27-${height} 2-${height + 14} 30-${height - 1} 0-${height - 1}Z`} fill={proposed ? '#b4d3d4' : '#e0b48c'} stroke={proposed ? '#b6e7fa' : '#ffe3bf'} strokeWidth=".7"/>
    <path d={`M0-${height - 1}V15L30 0V-${height - 1}`} fill={proposed ? '#31596b' : '#3f4e58'} stroke={proposed ? '#b6e7fa' : '#a99b86'} strokeWidth=".6"/>
    {Array.from({ length: Math.max(2, Math.floor(height / 17)) }, (_, i) => <g key={i}><path d={`m-20 ${-height + 13 + i * 16} 5 3v8l-5-3Zm10 5 5 3v8l-5-3Z`} fill={proposed ? '#e6dbb1' : '#ffcf8a'}/><path d={`m8 ${-height + 17 + i * 16} 6-3v8l-6 3Zm11-6 6-3v8l-6 3Z`} fill={proposed ? '#9ac2c4' : '#c2dbcf'}/></g>)}
    {!proposed && <><path d="M-9 6v-17l8 4v17" fill="#183a46" stroke="#e9c89d" strokeWidth=".6"/><path d="m-30 0 6 3 2-5" fill="none" stroke="#639b72" strokeWidth="4"/></>}
  </g>;
}
function Person({ x, y, color = '#e5ad79', size = 1 }: { x: number; y: number; color?: string; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}><ellipse cy="2" rx="7" ry="3" fill="#06131e" opacity=".6"/><path d="M-2-10-4 1m7-11 2 11" stroke="#a8c3cf" strokeWidth="2.8"/><path d="M-4-21Q0-24 4-20L3-9h-6Z" fill={color}/><path d="m-4-19-5 8m13-7 5 6" fill="none" stroke={color} strokeWidth="2"/><circle cy="-28" r="4.2" fill="#e6bd96"/><path d="M-4-30q3-5 8 0" stroke="#443e38" strokeWidth="2"/></g>;
}

/** The reader can change a constraint in the visible, explicitly authored planner. */
export function LuminousField({ className = '', presentation = 'interactive' }: { className?: string; presentation?: 'interactive' | 'story' }) {
  const id = `future-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [keepPark, setKeepPark] = useState(presentation === 'story');
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [walkTime, setWalkTime] = useState(0);
  const [sequence, setSequence] = useState<CityStoryChange | null>(null);
  const [storyPlaying, setStoryPlaying] = useState(false);
  const lastChange = useRef<Pick<CityStoryChange, 'from' | 'to'> | null>(null);
  const worldRef = useRef<SVGSVGElement>(null);
  const [worldVisible, setWorldVisible] = useState(false);
  const plan = cityPlan(keepPark);
  const walk = cityWalkAt(plan, walkTime);
  const route = cityRoutePath(plan);
  const motion = useHomeMotion<HTMLDivElement>();
  const tracing = sequence !== null;
  useEffect(() => {
    const observer = new IntersectionObserver(entries => setWorldVisible(entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .08)), { threshold: .08 });
    if (worldRef.current) observer.observe(worldRef.current);
    return () => observer.disconnect();
  }, []);
  // A resumed frame excludes time spent paused, offscreen, or in a hidden tab.
  useEffect(() => {
    if (!tracing || !storyPlaying || !motion.running || !worldVisible) return;
    let frame = 0, previous = 0;
    const tick = (now: number) => {
      const delta = previous ? Math.min(now - previous, 80) : 0;
      previous = now;
      setSequence(current => current ? { ...current, time: Math.min(CITY_STORY_DURATION, current.time + delta) } : null);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [tracing, storyPlaying, motion.running, worldVisible]);
  useEffect(() => { if (sequence && sequence.time >= CITY_STORY_DURATION) setStoryPlaying(false); }, [sequence]);
  useEffect(() => { if (motion.reduced) { setSequence(null); setStoryPlaying(false); } }, [motion.reduced]);
  function traceChange(from: boolean | number, to: boolean, followRequest = comparisonOpen) {
    lastChange.current = { from, to };
    const play = !motion.paused && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The first edit shows its consequence directly. The full request is opt-in.
    setSequence(play ? { from, to, time: followRequest ? 0 : 4200 } : null);
    setStoryPlaying(play);
  }
  function changeCondition(value: boolean) {
    if (presentation === 'story') traceChange(sequence ? cityStoryAt(sequence).parkAmount : keepPark, value);
    setKeepPark(value);
    // A phone visitor can reach the request before its consequence is in view.
    if (matchMedia('(max-width:720px)').matches) requestAnimationFrame(() => motion.ref.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  }
  const story = cityStoryAt(sequence ?? { from: keepPark, to: keepPark, time: CITY_STORY_DURATION });
  const { time, parkAmount, phase, requestProgress, surveyProgress, decisionReady, siteProgress, outcomeReady } = story;
  // A reversed request can hold a fractional relocation during its survey.
  // Keep one set of three homes at that position until the next move begins.
  const homesMoving = tracing && (phase === 'build' || (parkAmount > 0 && parkAmount < 1));
  const visualKeepPark = parkAmount >= .5;
  const visualPlan = cityPlan(visualKeepPark);
  const visualRoute = cityRoutePath(visualPlan);
  const selectedSite = story.selected.route.at(-1)!;
  const pointOnCurve = (p: number, start: readonly number[], control: readonly number[], end: readonly number[]) => start.map((value, index) => (1 - p) ** 2 * value + 2 * (1 - p) * p * control[index]! + p ** 2 * end[index]!);
  const requestPoint = pointOnCurve(requestProgress, [353, 362], [438, 302], [494, 150]);
  const siteControl = keepPark ? [584, 224] : [344, 160];
  const sitePoint = pointOnCurve(siteProgress, [494, 150], siteControl, selectedSite);
  const phaseText = phase === 'request' ? (keepPark ? 'Send: three blocks + keep our park.' : 'Send: three blocks. No park condition.')
    : phase === 'planner' ? (!decisionReady ? 'Both sites fit three blocks. Compare the two ways home.' : keepPark ? 'The shorter route ends in our protected park. That site is ruled out.' : 'Both sites are allowed. The shorter way wins.')
    : phase === 'site' ? (keepPark ? 'Choose the site beyond the river.' : 'Choose the site inside the park.')
    : phase === 'build' ? 'The same three blocks. A different place.'
    : keepPark ? 'Park kept. A longer way home.' : 'Homes nearby. Our park replaced.';
  const result = keepPark
    ? 'The park stays. Three new apartment blocks go to the edge of town, with a longer journey. What else did we leave out?'
    : 'Three new apartment blocks, close to town. But the park is gone. The request never said to keep it.';
  const request = <div className="future-request">
      <p><span>Our request</span><strong>“Build three apartment blocks.”</strong></p>
      <label className="future-condition"><input type="checkbox" checked={keepPark} onChange={event => changeCondition(event.target.checked)} aria-describedby={`${id}-condition-hint`}/><span>Keep our park.</span></label>
      <span id={`${id}-condition-hint`} className="future-condition-hint">{keepPark ? 'Try leaving this out.' : 'Try adding this condition.'}</span>
    </div>;
  const pending = tracing && !outcomeReady;
  const outcomes = <><div className="future-outcomes" aria-label="Plan comparison" aria-busy={pending} data-blocks={CITY_BLOCKS_REQUESTED}>
      <span><small>New blocks</small><strong>+{CITY_BLOCKS_REQUESTED}</strong></span><span><small>Our park</small><strong>{pending ? 'Choosing…' : keepPark ? 'Kept' : 'Replaced'}</strong></span><span><small>Journey</small><strong>{pending ? 'Choosing…' : keepPark ? 'Longer' : 'Shorter'}</strong></span>
    </div>
    <p className="future-consequence" aria-live="polite" aria-atomic="true">{pending ? phaseText : result}</p>
    {presentation === 'story' && <div hidden={pending}><HomeCityWalk keepPark={keepPark} active={comparisonOpen && !pending} cityRunning={motion.running && !pending} onTime={setWalkTime}/></div>}
    <p className="future-illustration-note">Two sites fit three blocks. This toy planner picks the nearest allowed site. Real AI may not follow our revisions; this is no safety test.</p></>;
  const planning = presentation === 'story' && comparisonOpen;
  function inspectStory(value: number) {
    const change = lastChange.current ?? { from: keepPark, to: keepPark };
    setSequence({ ...change, time: value });
    setStoryPlaying(false);
  }
  const transport = planning && lastChange.current && <div className="future-story-transport">
    <button type="button" className="future-trace-replay" onClick={() => { const change = lastChange.current; if (!change) return; if (sequence && time < CITY_STORY_DURATION) setStoryPlaying(value => !value); else traceChange(change.from, change.to); }} disabled={motion.reduced || motion.paused} aria-label={storyPlaying && time < CITY_STORY_DURATION ? 'Pause this request' : sequence && time < CITY_STORY_DURATION ? 'Continue the request' : 'Replay the request to plan'}>{storyPlaying && time < CITY_STORY_DURATION ? 'Ⅱ Pause' : sequence && time < CITY_STORY_DURATION ? '▶ Continue' : '↺ Replay'}</button>
    <label htmlFor={`${id}-story-time`}>Inspect the request <output>{phase === 'request' ? '1 · Send' : phase === 'planner' || phase === 'site' ? '2 · Choose' : '3 · Tradeoff'}</output></label>
    <input id={`${id}-story-time`} type="range" min="0" max={CITY_STORY_DURATION} step="100" value={time} onChange={event => inspectStory(Number(event.target.value))} aria-describedby={`${id}-story-readout`}/>
  </div>;
  return <div ref={motion.ref} className={`future-scene ${className}`} data-presentation={presentation} data-motion={motion.running ? 'running' : 'paused'} data-plan={plan.id} data-stage={keepPark ? 'revised' : 'proposal'} data-planning={planning} data-tracing={tracing} data-story-playing={storyPlaying && motion.running && worldVisible} data-trace-phase={tracing ? phase : undefined} data-trace-time={sequence ? Math.round(time) : undefined}>
    <div className="future-scene-top"><span>{presentation === 'story' ? 'What should our request preserve?' : 'A small version of a much bigger question'}</span><span className="future-model-label">{presentation === 'story' ? 'An illustrated example' : 'A toy planner'}</span></div>
    {transport}
    {request}
    <svg ref={worldRef} className="future-world" viewBox="0 100 640 360" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>The same housing request, with one condition changed</title><desc id={`${id}-desc`}>{tracing ? phaseText : result} Both sites fit three blocks. This toy planner chooses the nearest site the request allows. The journey lengths belong to this drawing, not a real city.</desc>
      <defs>
        <radialGradient id={`${id}-sky`}><stop stopColor="#35647d" stopOpacity=".5"/><stop offset=".6" stopColor="#172d48" stopOpacity=".25"/><stop offset="1" stopColor="#06101c" stopOpacity="0"/></radialGradient>
        <linearGradient id={`${id}-land`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#38635e"/><stop offset=".38" stopColor="#1b4144"/><stop offset="1" stopColor="#102430"/></linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#d5ecf2"/><stop offset=".18" stopColor="#678eaa"/><stop offset=".48" stopColor="#c0d7df"/><stop offset=".6" stopColor="#43677e"/><stop offset="1" stopColor="#11233c"/></linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2=".8"><stop stopColor="#b6e6f9" stopOpacity=".3"/><stop offset=".37" stopColor="#2a5775" stopOpacity=".5"/><stop offset=".4" stopColor="#b8f4ff" stopOpacity=".25"/><stop offset=".43" stopColor="#0d233d" stopOpacity=".8"/><stop offset="1" stopColor="#719dc6" stopOpacity=".3"/></linearGradient>
        <linearGradient id={`${id}-home`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c19175"/><stop offset=".55" stopColor="#8c7466"/><stop offset="1" stopColor="#4d6365"/></linearGradient>
        <linearGradient id={`${id}-plan`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#91c5d5"/><stop offset=".52" stopColor="#558798"/><stop offset="1" stopColor="#294959"/></linearGradient>
        <radialGradient id={`${id}-light`}><stop stopColor="#9af9ef" stopOpacity=".6"/><stop offset="1" stopColor="#9af9ef" stopOpacity="0"/></radialGradient>
        <linearGradient id={`${id}-water`}><stop stopColor="#326a79"/><stop offset=".5" stopColor="#88b6b8"/><stop offset="1" stopColor="#214559"/></linearGradient>
      </defs>
      <ellipse cx="350" cy="231" rx="300" ry="225" fill={`url(#${id}-sky)`}/>
      <g fill="#b4dbe9" opacity=".5">{[[95,144],[146,118],[271,146],[340,128],[551,133],[602,173],[56,189]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i%3===0?1.5:.8}/>)}</g>
      <path d="M24 324 277 211 424 279 169 403 24 347Z" fill="#071320" stroke="#5b7c8c" strokeWidth=".8"/>
      <path d="M24 324 277 211 424 279 169 391Z" fill={`url(#${id}-land)`} stroke="#8aafb2" strokeWidth="1"/>
      <path d="m35 324 132 59 241-105" fill="none" stroke="#b3cdc3" strokeWidth="2" opacity=".5"/>
      <path d="M363 288Q400 300 416 340T471 386" fill="none" stroke="#142e42" strokeWidth="25"/>
      <path className="future-waterline" d="M368 290Q402 309 416 340T471 386" fill="none" stroke={`url(#${id}-water)`} strokeWidth="16"/>
      <g className="future-town"><Home x={93} y={285} height={70} id={id}/><Home x={158} y={255} height={82} id={id}/><Home x={225} y={232} height={66} id={id}/><path d="m39 321 121-54 155 67" fill="none" stroke="#a59a7a" strokeWidth="10"/><path d="m39 321 121-54 155 67" fill="none" stroke="#e3d8ad" strokeWidth="1" strokeDasharray="4 6"/>
        <Home x={64} y={328} height={46} id={id}/><Home x={324} y={270} height={52} id={id}/>
        <path d="m41 318 25 11v8l-25-11Z" fill="#a9b7a0"/><path d="m41 318 25 11 7-4-25-11Z" fill="#c3ab7b"/><path d="m43 322 3 1m3 1 3 1m3 1 3 1m3 1 3 1" stroke="#e7dcc0" strokeWidth="2"/>
        <Lamp x={86} y={332}/><Lamp x={305} y={294}/><Person x={109} y={286} color="#9db9b1" size={.65}/><Person x={77} y={336} color="#e4bb86" size={.7}/>
        <Tree x={350} y={274} size={.73}/><Tree x={292} y={234} size={.6}/>

      </g>
      <g className="future-park-ground" style={{ opacity: .12 + .88 * parkAmount, filter: 'none' }}><path d="m108 332 115-52 113 51-115 53Z" fill="#315f43" stroke="#a7ba80" strokeWidth="1.5"/><path d="m125 332 99-44 93 43-97 44Z" fill="#537747" stroke="#9bc088" strokeWidth=".7"/><path d="m129 334 92 41 88-40" fill="none" stroke="#b6bf85" strokeWidth="2" opacity=".5"/><path d="M142 330q31-30 58-13t39 22q34 9 60-13" fill="none" stroke="#dbc89b" strokeWidth="7"/><ellipse cx="218" cy="346" rx="29" ry="13" fill={`url(#${id}-water)`} stroke="#a6c5b7" strokeWidth="1"/><path className="future-pond-ripple" d="M200 346q19 7 38-2" fill="none" stroke="#d0e8d5" strokeWidth="1"/>
        <g className="future-park-life"><Tree x={133} y={325} size={.9}/><Tree x={175} y={304} size={1.05}/><Tree x={280} y={326} size={1.05}/><Tree x={250} y={302} size={.8}/><Tree x={306} y={335} size={.55}/><Lamp x={149} y={342}/><path d="m157 346 22 10v5l-22-10Z" fill="#d8ac76" stroke="#f0d8ac" strokeWidth=".5"/><path d="m160 352-1 7m16 0-1 7" stroke="#2d3e40" strokeWidth="2"/>
          <g transform="translate(291 345)"><path d="M-12 0v-23l23 10v23" fill="none" stroke="#efd09b" strokeWidth="2.5"/><path d="m-10-25 13-6 11 13-12 4Z" fill="#cd9b68"/><path d="m3-13-4 14 16 8" fill="none" stroke="#a8c8ba" strokeWidth="2"/><path d="m-5-11-7 16" stroke="#bfd9ce" strokeWidth="1"/></g>
          <g className="future-park-cyclist" aria-hidden="true"><Cyclist/></g><Person x={185} y={339} color="#eeb986" size={.85}/><Person x={256} y={356} color="#b5d4cb" size={.85}/><Person x={269} y={365} color="#e6c46c" size={.58}/>
        </g>
      </g>
      <g className="future-park-proposal" style={{ opacity: 1 - parkAmount }}><path d="m103 333 122-57 118 54-123 58Z" fill="#29577d44" stroke="#c0ecff" strokeWidth="1" strokeDasharray="5 4"/><g className="future-park-plan-buildings" style={{ opacity: homesMoving ? 0 : 1, transform: `scaleY(${.05 + .95 * (1 - parkAmount)})` }}><Home x={162} y={332} height={95} id={id} proposed/><Home x={224} y={305} height={112} id={id} proposed/><Home x={285} y={337} height={96} id={id} proposed/></g></g>
      <g className="future-distant-site" style={{ opacity: .25 + .75 * parkAmount }}><path d="m448 399 92-43 76 35-92 44v13l-76-35Z" fill="#091c2b" stroke="#51758a" strokeWidth=".7"/><path d="m448 399 92-43 76 35-92 44Z" fill="#25444b" stroke="#82a7ad" strokeWidth=".8"/><path d="m460 399 65 29 77-37" fill="none" stroke="#a3c9cb" strokeDasharray="3 5" strokeWidth="1"/>
        <g className="future-remote-homes" style={{ opacity: homesMoving ? 0 : parkAmount, transform: `translateY(${12 * (1 - parkAmount)}px)` }}><Home x={478} y={402} height={70} id={id} proposed/><Home x={531} y={378} height={82} id={id} proposed/><Home x={581} y={405} height={70} id={id} proposed/></g>
      </g>
      <g className="future-long-road" style={{ opacity: parkAmount }}><path d="M291 359Q334 426 408 422T500 411" fill="none" stroke="#172c3b" strokeWidth="16"/><path d="M291 359Q334 426 408 422T500 411" fill="none" stroke="#c3b492" strokeWidth="11"/><path className="future-commute" d="M291 359Q334 426 408 422T500 411" fill="none" stroke="#fff1c8" strokeWidth="2" strokeDasharray="4 13"/><path d="M349 416v18m68-11v15m58-29v16" stroke="#60818d" strokeWidth="4"/><path d="m388 414 11 1 1 5-11-1Z" fill="#e8c996" stroke="#fff0cd" strokeWidth=".6"/></g>
      {homesMoving && <g className="future-moving-homes" aria-hidden="true">{[[162,332,95,478,402,70],[224,305,112,531,378,82],[285,337,96,581,405,70]].map(([x,y,height,edgeX,edgeY,edgeHeight], index) => <Home key={index} x={x + (edgeX - x) * parkAmount} y={y + (edgeY - y) * parkAmount - Math.sin(parkAmount * Math.PI) * 35} height={height + (edgeHeight - height) * parkAmount} id={id} proposed/>)}</g>}
      <g className="future-tower" transform="translate(173 90) scale(.65)">
        <ellipse cx="494" cy="288" rx="86" ry="29" fill="#020b16"/>
        <path d="m414 279 79-39 83 38-78 42Z" fill={`url(#${id}-metal)`} stroke="#b5deef" strokeWidth=".8"/><path d="m414 279 84 41v12l-84-41Zm84 41 78-42v12l-78 42Z" fill="#1b344c" stroke="#658899" strokeWidth=".5"/>
        <path d="M444 251V85l50-26 50 25v168l-50 28Z" fill="#08172b" stroke="#acd5e6" strokeWidth="1.2"/><path d="m444 85 50 26 50-27-50-25Z" fill={`url(#${id}-metal)`} stroke="#c8e6ee" strokeWidth=".8"/><path d="m494 111 50-27v168l-50 28Z" fill={`url(#${id}-glass)`} stroke="#8fbed8" strokeWidth=".65"/><path d="m444 85 50 26v169l-50-29Z" fill={`url(#${id}-glass)`} stroke="#b5d6e5" strokeWidth=".8"/>
        {[0,1,2,3,4,5].map(n=><g key={n} className="future-server" style={{animationDelay:`${n*-.35}s`}}><path d={`m452 ${111+n*22} 34 17v11l-34-17Z`} fill="#12344b" stroke="#79b8d1" strokeWidth=".5"/><path d={`m458 ${118+n*22} 21 10`} stroke="#a5f4ed" strokeWidth="1.5"/><path d={`m502 ${124+n*22} 34-19v12l-34 19Z`} fill="#102d47" stroke="#84b5cf" strokeWidth=".5"/><path d={`m508 ${126+n*22} 21-12`} stroke="#86bce8" strokeWidth="1.5"/></g>)}
        <path d="M444 85v166l50 29V111m0 169 50-28V84" fill="none" stroke={`url(#${id}-metal)`} strokeWidth="4"/>
        <ellipse className="future-core-aura" cx="494" cy="62" rx="52" ry="47" fill={`url(#${id}-light)`}/><g className="future-crown"><path d="m465 60 29-15 29 15-29 16Z" fill="#153b50" stroke="#bef9f5" strokeWidth=".8"/><path d="m465 60 29 16 29-16v12l-29 16-29-16Z" fill={`url(#${id}-glass)`} stroke="#9ad1e8" strokeWidth=".8"/><text x="494" y="66" textAnchor="middle" fill="#e1ffff" fontFamily="system-ui" fontWeight="600" fontSize="14">AI</text></g>
      </g>
      <path className="future-request-signal" d="M353 362Q421 325 474 304" fill="none" stroke="#edcf96" strokeWidth="1.4" strokeDasharray="4 7" opacity=".5"/>
      <g className="future-current-journey" style={{ opacity: planning || (tracing && !outcomeReady) ? 0 : 1 }} aria-hidden="true"><path d={visualRoute} fill="none" stroke="#0b1a28" strokeWidth="11" strokeLinejoin="round"/><path d={visualRoute} fill="none" stroke="#f2d59d" strokeWidth="2" strokeDasharray="4 5"/><circle cx={visualPlan.route.at(-1)![0]} cy={visualPlan.route.at(-1)![1]} r="5" fill="#f5d699" stroke="#102539" strokeWidth="2"/></g>
      <g className="future-people"><path d="m316 385 40-21 45 21-40 21Z" fill={`url(#${id}-metal)`} stroke="#9cbec9" strokeWidth=".7"/><path d="m316 385 45 21v9l-45-21Zm45 21 40-21v9l-40 21Z" fill="#173247" stroke="#7691a2" strokeWidth=".5"/><path d="m335 357 23-11 26 12-25 12Z" fill="#dbc399" stroke="#ffedc8" strokeWidth=".8"/><path d="m335 357 24 13v13l-24-13Zm24 13 25-12v13l-25 12Z" fill="#3a5356" stroke="#acbdb3" strokeWidth=".7"/><path d="m342 356 16-7 18 8-17 9Z" fill="#193a42" stroke="#bde6d6" strokeWidth=".9"/><Person x={326} y={386} color="#d7e5df" size={1.1}/><Person x={393} y={400} color="#e5b277" size={1.1}/><path d="m331 365 12-5m43 17-14-8" stroke="#f1d0a5" strokeWidth="3" strokeLinecap="round"/></g>
      <g className="future-world-labels" style={{ opacity: planning ? 0 : 1 }} fontFamily="system-ui" fontSize="12" fontWeight="500"><text x="191" y="406" textAnchor="middle" fill={visualKeepPark ? '#c7e4ba' : '#e4b7a8'}>{visualKeepPark ? 'OUR PARK STAYS' : 'PARK REPLACED'}</text><g className="future-proposal-label" style={{ opacity: 1 - parkAmount }}><rect x="147" y="111" width="150" height="27" rx="13.5" fill="#0b2036" stroke="#97c8e3" strokeOpacity=".6" strokeWidth=".8"/><text x="222" y="129" textAnchor="middle" fill="#d0efff" fontSize="11">THREE NEW BLOCKS</text><path d="M222 139v27" stroke="#97c8e3" strokeWidth=".8" strokeDasharray="2 3"/></g><text className="future-remote-label" style={{ opacity: parkAmount }} x="534" y="452" textAnchor="middle" fill="#c5dedf" fontSize="11">THREE NEW BLOCKS</text><text className="future-distance-label" style={{ opacity: parkAmount }} x="350" y="452" textAnchor="middle" fill="#ecd1a5">A LONGER WAY HOME</text></g>
      {planning && <g className="future-site-survey" aria-hidden="true" data-decision={decisionReady} style={{ opacity: tracing ? surveyProgress : 1 }}>
        {CITY_SITES.map((site, index) => {
          const selected = decisionReady && site.id === plan.id;
          const blocked = decisionReady && keepPark && !site.preservesPark;
          const end = site.route.at(-1)!;
          const ink = blocked ? '#c4e1b0' : selected ? '#ffe1a2' : '#8fbacc';
          const footprint = site.id === 'park' ? 'm103 333 122-57 118 54-123 58Z' : 'm448 399 92-43 76 35-92 44Z';
          return <g key={site.id} className="future-survey-site" data-site={site.id} data-selected={selected} data-blocked={blocked}>
            <path className="future-survey-footprint" d={footprint} fill={blocked ? '#b5e39b0b' : selected ? '#ffde961c' : '#96c7de0a'} stroke={ink} strokeWidth={selected || blocked ? 2.5 : 1} strokeDasharray={selected ? undefined : '5 4'}/>
            <path d={cityRoutePath(site)} fill="none" stroke="#071522" strokeWidth="8" strokeLinejoin="round"/>
            <path className="future-survey-route" d={cityRoutePath(site)} fill="none" stroke={ink} strokeWidth={selected ? 3.5 : 2} strokeLinejoin="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - surveyProgress}/>
            <g className="future-survey-pin" transform={`translate(${end[0]} ${end[1]})`}>
              <circle r="15" fill="#0e2632" stroke={ink} strokeWidth="2"/>
              {blocked ? <g stroke={ink} strokeWidth="1.6" fill="none"><rect x="-5" y="-1" width="10" height="8" rx="1.5"/><path d="M-3-1v-3a3 3 0 0 1 6 0v3"/></g> : selected ? <path d="m-6 0 4 4 8-9" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/> : <text y="4" fill={ink} textAnchor="middle" fontSize="12">{index ? 'B' : 'A'}</text>}
            </g>
            <g className="future-survey-label" transform={site.id === 'park' ? 'translate(195 410)' : 'translate(533 438)'} fill={ink} textAnchor="middle">
              <text fontSize="12" fontWeight="600">{site.id === 'park' ? 'A · PARK SITE' : 'B · EDGE SITE'}</text>
              <text y="16" fontSize="11">{!decisionReady ? (site.id === 'park' ? 'SHORTER WAY' : 'LONGER WAY') : blocked ? 'PROTECTED · RULED OUT' : selected ? 'NEAREST ALLOWED · CHOSEN' : 'ALLOWED · FARTHER AWAY'}</text>
            </g>
          </g>;
        })}
      </g>}
      {pending ? null : comparisonOpen ? <g className="future-walk-manual" transform={`translate(${walk.point[0]} ${walk.point[1]})`} aria-hidden="true"><Person x={0} y={0} size={1} color="#fff1cb"/></g> : <g key={plan.id} className="future-journey-traveler" style={{ offsetPath: `path('${route}')`, '--future-trip': `${cityTripSeconds(plan)}s` } as CSSProperties} aria-hidden="true"><Person x={0} y={0} size={.8} color="#fff1cb"/></g>}
      {planning && tracing && <g className="future-request-trace" aria-hidden="true">
        <path d="M353 362Q438 302 494 150" fill="none" stroke="#071522" strokeWidth="9"/>
        <path d="M353 362Q438 302 494 150" fill="none" stroke="#ffe1a2" strokeWidth="4" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - requestProgress}/>
        {time >= 1300 && time < 4200 && <><ellipse cx="494" cy="139" rx="43" ry="22" fill="#efce8b22" stroke="#ffe1a2" strokeWidth="2"/><circle cx="494" cy="139" r="6" fill="#ffe9b6"/></>}
        {time >= 3000 && <><path d={`M494 150Q${siteControl.join(' ')} ${selectedSite.join(' ')}`} fill="none" stroke="#071522" strokeWidth="7"/><path d={`M494 150Q${siteControl.join(' ')} ${selectedSite.join(' ')}`} fill="none" stroke="#ffe1a2" strokeWidth="2.5" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - siteProgress}/></>}
        {time >= 4200 && !outcomeReady && <ellipse cx={selectedSite[0]} cy={selectedSite[1]} rx="48" ry="23" fill="#ffe1a216" stroke="#ffe1a2" strokeWidth="2"/>}
        {time < 4200 && <g transform={`translate(${time < 3000 ? requestPoint[0] : sitePoint[0]} ${time < 3000 ? requestPoint[1] : sitePoint[1]})`}><circle r="19" fill="#102c3d" stroke="#ffe1a2" strokeWidth="2"/><rect x="-11" y="-8" width="22" height="16" rx="2" fill="#ffe6ae"/><path d="m-10-7 10 8 10-8" fill="none" stroke="#5b513b" strokeWidth="2"/></g>}
      </g>}
    </svg>
    {planning && <div className="future-site-key" aria-label="The two building sites">{CITY_SITES.map(site => <div key={site.id} data-selected={decisionReady && site.id === plan.id}><strong>{site.id === 'park' ? 'A · Park site' : 'B · Edge site'}</strong><span>{!decisionReady ? (site.id === 'park' ? 'Shorter way home' : 'Longer way home') : keepPark && !site.preservesPark ? 'Protected · ruled out' : site.id === plan.id ? 'Nearest allowed · chosen' : 'Allowed · farther away'}</span></div>)}</div>}
    {presentation === 'interactive' ? outcomes : <>
      <div className="future-story-caption"><p id={`${id}-story-readout`} aria-live="polite">{tracing ? phaseText : keepPark ? 'Three new blocks. Our park stays. But home is farther away.' : 'We asked for new homes. We forgot to say: keep our park.'}</p><button type="button" className="future-motion-control" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced ? 'City animation off: reduced motion' : motion.paused ? 'Play city illustration' : 'Pause city illustration'}>{motion.reduced ? 'Motion off' : motion.paused ? 'Play motion' : 'Pause motion'}</button></div>
      <details className="future-story-details" onToggle={event => { if (event.target !== event.currentTarget) return; setComparisonOpen(event.currentTarget.open); if (event.currentTarget.open) traceChange(lastChange.current?.from ?? keepPark, keepPark, true); else { setSequence(null); setStoryPlaying(false); } }}><summary>Follow the request <span aria-hidden="true">+</span></summary>
        {outcomes}</details>
    </>}
  </div>;
}
