import { useEffect, useId, useState } from 'react';
import { cityRoutePath } from './home-city-model.ts';
import { CITY_WALK_CHECKPOINTS, CITY_WALK_DURATION, cityWalkComparison, inspectCityWalkPlace, type CityWalkPlace } from './home-city-walk-model.ts';
import { useHomeMotion } from './home-motion.ts';
import './home-city-walk.css';

const duration = CITY_WALK_DURATION;
// Slow the illustrative clock down so the difference can be followed. Never real walk minutes.
const playbackRate = .22;

function Walker({ color, distance, arrived }: { color: string; distance: number; arrived: boolean }) {
  // A footfall every 9 drawing units: scrubbing and replay share the same pose.
  const phase = distance / 9 * Math.PI;
  const stride = arrived || distance === 0 ? 0 : Math.sin(phase) * 5;
  const lift = arrived || distance === 0 ? 0 : Math.max(0, Math.cos(phase)) * 2;
  const otherLift = arrived || distance === 0 ? 0 : Math.max(0, -Math.cos(phase)) * 2;
  const bob = arrived ? 0 : -Math.abs(stride) * .12;
  return <g data-gait={arrived ? 'rest' : stride}>
    <ellipse cy="3" rx="9" ry="3" fill="#070b13" opacity=".7"/>
    <g transform={`translate(0 ${bob})`}>
      <path d={`M-2-10Q${-3 + stride * .6} -5 ${-3 + stride} ${1 - lift}m0 0h-2M2-10Q${3 - stride * .6} -5 ${4 - stride} ${1 - otherLift}m0 0h2`} fill="none" stroke="#e0e6de" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="m-4-22 8 1 1 12h-9Z" fill={color} stroke="#eef7df" strokeWidth=".6"/>
      <path d={`M-4-19Q${-7 - stride * .5} -15 ${-7 - stride * .8} -10M4-19Q${7 + stride * .5} -15 ${7 + stride * .8} -11`} fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round"/>
      <circle cy="-28" r="4" fill="#f1d2ae"/><path d="M-4-29q3-6 8 0" stroke="#59473c" strokeWidth="1.5"/>
    </g>
  </g>;
}
function WalkHome({ x, y, height = 34, warm = false }: { x: number; y: number; height?: number; warm?: boolean }) {
  return <g transform={`translate(${x} ${y})`}>
    <ellipse cy="4" rx="16" ry="5" fill="#080b14" opacity=".5"/>
    <path d={`M-12 0v-${height}l13-6 13 6v${height}L0 6Z`} fill={warm ? '#ae8a70' : '#7c8caa'} stroke="#bfd0c4" strokeWidth=".6"/>
    <path d={`m-12-${height} 13-6 13 6-14 6Z`} fill={warm ? '#ddba94' : '#c1c7d3'} stroke="#d8e7dc" strokeWidth=".5"/>
    <path d={`M0-${height - 6}V6l14-6v-${height}Z`} fill={warm ? '#545d6e' : '#455470'} stroke="#aab2c0" strokeWidth=".5"/>
    {[0, 1, 2].map(row => <g key={row}><path d={`m-9 ${-height + 8 + row * 8} 3 1.5v4l-3-1.5Zm5 2.5 3 1.5v4l-3-1.5Z`} fill="#f6cd91"/><path d={`m4 ${-height + 12 + row * 8} 3-1.5v4l-3 1.5Zm5-2.5 3-1.5v4l-3 1.5Z`} fill="#c8decf"/></g>)}
    <path d="M-5 3v-8l4 2v8" fill="#1a1f28" stroke="#decca9" strokeWidth=".5"/><path d="m-15 1 4 2" stroke="#84ad7b" strokeWidth="2.8"/>
  </g>;
}
function WalkTree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}><ellipse cy="2" rx="10" ry="3" fill="#0d111a" opacity=".55"/><path d="M0 2v-24m0 13-5-5m5 1 5-5" stroke="#bdad7f" strokeWidth="1.6"/><path d="M-10-12q-6-10 2-15 0-9 9-9 9 0 9 8 9 6 4 15-8 9-14 1-6 5-10 0Z" fill="#3f805e" stroke="#9abf8f" strokeWidth=".5"/><path d="M-9-21q-2-10 9-11-4 6-3 14Z" fill="#88ad75"/><path d="M3-27q10-3 10 9l-13 1Z" fill="#689c70"/></g>;
}
/** An optional shared clock, using the exact same two polylines as the city above. */
export function HomeCityWalk({ keepPark, active, cityRunning, onTime }: {
  keepPark: boolean; active: boolean; cityRunning: boolean; onTime: (elapsed: number) => void;
}) {
  const id = `city-walk-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const motion = useHomeMotion<HTMLDivElement>();
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [place, setPlace] = useState<CityWalkPlace>('town');
  const comparison = cityWalkComparison(elapsed);
  const nearby = comparison.routes[0]!;
  const farther = comparison.routes[1]!;
  const inspection = inspectCityWalkPlace(place, keepPark);
  const readout = elapsed === 0 ? 'Both leave town together.' : !nearby.arrived ? 'Same pace. The nearby homes are closer.' : !farther.arrived ? 'Nearby: already home. Park kept: still walking.' : 'Both home. Keeping the park meant a longer walk.';
  useEffect(() => { onTime(elapsed); }, [elapsed, onTime]);
  useEffect(() => {
    // Closing the comparison or pausing its city needs a fresh, explicit Play.
    if (!active || !cityRunning || !motion.running) setPlaying(false);
  }, [active, cityRunning, motion.running]);
  useEffect(() => {
    if (!playing || !active || !cityRunning || !motion.running) return;
    let frame = 0, last: number | null = null;
    const advance = (now: number) => {
      if (last !== null) setElapsed(value => Math.min(duration, value + Math.min(.1, (now - last!) / 1000) * playbackRate));
      last = now;
      frame = requestAnimationFrame(advance);
    };
    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [playing, active, cityRunning, motion.running]);
  useEffect(() => { if (elapsed >= duration) setPlaying(false); }, [elapsed]);
  function changeTime(value: number) { setPlaying(false); setElapsed(value); }
  function play() { if (elapsed >= duration) setElapsed(0); setPlaying(value => !value); }
  const checkpoint = CITY_WALK_CHECKPOINTS.find(point => Math.abs(point.time - elapsed) < 1e-8)?.id ?? 'between';
  const selected = keepPark ? 'edge' : 'park';
  return <div ref={motion.ref} className="city-walk" data-playing={playing && active && cityRunning && motion.running} data-elapsed={elapsed} data-selected={selected} data-checkpoint={checkpoint} data-inspection={place}>
    <header><h3 id={`${id}-title`}>Walk both ways home.</h3><p>Same pace. Same starting point.</p></header>
    <svg viewBox="8 178 626 284" role="img" aria-labelledby={`${id}-title ${id}-description`}>
      <desc id={`${id}-description`}>The park, edge site and routes keep their positions from the city above. Two alternative plans are overlaid, not built at once. A is the park site; B is the edge site; T is the town junction. {readout} Inspecting {inspection.title}. {inspection.status}</desc>
      <defs><linearGradient id={`${id}-ground`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#37435b"/><stop offset="1" stopColor="#131720"/></linearGradient></defs>
      <g aria-hidden="true">
        <path d="M24 324 277 211 424 279 169 403 24 347Z" fill="#090e16" stroke="#697792" strokeWidth=".8"/>
        <path d="M24 324 277 211 424 279 169 391Z" fill={`url(#${id}-ground)`} stroke="#9ea7b9"/>
        <path d="m35 324 132 59 241-105" fill="none" stroke="#bfc6d5" strokeWidth="1.5" opacity=".5"/>
        <path d="M363 288Q400 300 416 340T471 386" fill="none" stroke="#1e222c" strokeWidth="25"/>
        <path d="M368 290Q402 309 416 340T471 386" fill="none" stroke="#8395b6" strokeWidth="14" opacity=".7"/>
        <WalkHome x={158} y={255} height={40} warm/><WalkHome x={225} y={232} height={33} warm/><WalkHome x={324} y={270} height={32} warm/>
        <path d="m103 333 122-57 118 54-123 58Z" fill="#416d48" stroke={place === 'park' ? '#f4d19e' : '#a7ba80'} strokeWidth={place === 'park' ? 2.5 : 1}/>
        <path d="M142 330q31-30 58-13t39 22q34 9 60-13" fill="none" stroke="#c1b687" strokeWidth="4"/>
        <ellipse cx="218" cy="346" rx="24" ry="10" fill="#8293b4"/>
        <WalkTree x={133} y={325} size={.85}/><WalkTree x={175} y={304} size={.9}/><WalkTree x={280} y={326} size={.9}/><WalkTree x={306} y={335} size={.5}/>
        <g className="city-walk-site-homes" data-selected={selected === 'park'}><WalkHome x={162} y={332} height={48}/><WalkHome x={224} y={305} height={57}/><WalkHome x={285} y={337} height={48}/></g>
        <path d="m448 399 92-43 76 35-92 44v13l-76-35Z" fill="#131721" stroke="#7988a3"/>
        <path d="m448 399 92-43 76 35-92 44Z" fill={`url(#${id}-ground)`} stroke={place === 'edge' ? '#d1ebcd' : '#9ea7b9'} strokeWidth={place === 'edge' ? 2.5 : 1}/>
        <g className="city-walk-site-homes" data-selected={selected === 'edge'}><WalkHome x={478} y={402} height={35}/><WalkHome x={531} y={378} height={41}/><WalkHome x={581} y={405} height={35}/></g>
        <path d="m316 385 40-21 45 21-40 21Z" fill="#434e62" stroke={place === 'town' ? '#e3e8db' : '#9ea7b9'} strokeWidth={place === 'town' ? 2.5 : 1}/>
        {comparison.routes.map((walk, index) => {
          const color = index ? '#b9dfbf' : '#f1c28e';
          const chosen = walk.site.id === selected;
          const end = walk.site.route.at(-1)!;
          return <g key={walk.site.id} className="city-walk-route" data-route={walk.site.id} data-selected={chosen} data-focused={place === walk.site.id} data-distance={walk.distance} data-arrived={walk.arrived}>
            <path d={cityRoutePath(walk.site)} fill="none" stroke="#0d111a" strokeWidth="11" strokeLinejoin="round"/>
            <path d={cityRoutePath(walk.site)} fill="none" stroke={color} strokeWidth={chosen ? 2.8 : 2} strokeDasharray={chosen ? undefined : '4 4'} opacity=".6" strokeLinejoin="round"/>
            <path d={cityRoutePath(walk.site)} fill="none" stroke={color} strokeWidth="4" pathLength="1" strokeDasharray={`${walk.progress} 1`} strokeLinecap="round" strokeLinejoin="round"/>
            <circle cx={end[0]} cy={end[1]} r="5" fill={color} stroke="#131721" strokeWidth="2"/>
            <g className="city-walk-person" transform={`translate(${walk.point[0]} ${walk.point[1]})`}><Walker color={color} distance={walk.distance} arrived={walk.arrived}/></g>
            <path d={`M${end[0]} ${end[1]+9}v14`} stroke={color} strokeWidth="1"/>
            <g transform={`translate(${end[0]} ${end[1]+33})`}><circle r="11" fill="#131721" stroke={color} strokeWidth="1.5"/><text y="5" textAnchor="middle" fill={color} fontSize="16" fontFamily="system-ui">{index ? 'B' : 'A'}</text></g>
          </g>;
        })}
        <circle cx="353" cy="362" r="3" fill="#e0e7dd"/><path d="M353 376v26" stroke="#c5ccd9"/>
        <g transform="translate(353 413)"><circle r="11" fill="#131721" stroke="#c5ccd9" strokeWidth="1.5"/><text y="5" textAnchor="middle" fill="#dce7df" fontSize="16" fontFamily="system-ui">T</text></g>
      </g>
    </svg>
    <div className="city-walk-checkpoints" role="group" aria-label="Jump to a moment in both walks">{CITY_WALK_CHECKPOINTS.map(point => <button key={point.id} type="button" aria-pressed={checkpoint === point.id} onClick={() => changeTime(point.time)}>{point.label}</button>)}</div>
    <div className="city-walk-controls"><button type="button" onClick={play} disabled={motion.reduced || !cityRunning} aria-label={playing ? 'Pause both walks' : elapsed >= duration ? 'Replay both walks' : 'Play both walks'}><span aria-hidden="true">{playing ? 'Ⅱ' : '▷'}</span>{playing ? 'Pause' : elapsed >= duration ? 'Replay' : 'Play'}</button><label htmlFor={`${id}-clock`} className="city-walk-clock"><span>Move through both walks</span><input id={`${id}-clock`} type="range" min="0" max="1000" step="1" value={Math.round(elapsed / duration * 1000)} onChange={event => changeTime(Number(event.target.value) / 1000 * duration)} aria-valuetext={`${Math.round(elapsed / duration * 100)} percent through both walks. ${readout}`} /></label></div>
    <p className="city-walk-readout" role="status" aria-live="polite">{readout}</p>
    <div className="city-walk-distances" aria-label="Distance walked, in drawing units"><p>Distance walked <span>Drawing units · same scale</span></p>{comparison.routes.map((walk, index) => <div key={walk.site.id} className="city-walk-distance" data-route={walk.site.id} data-chosen={walk.site.id === selected}>
      <div><strong>{index ? 'B · Edge site' : 'A · Park site'}{walk.site.id === selected && <span>Chosen</span>}</strong><span>{walk.distance.toFixed(1)} / {walk.length.toFixed(1)} <small>{walk.arrived ? 'Home' : elapsed ? 'Walking' : 'Ready'}</small></span></div>
      <div className="city-walk-distance-scale" aria-hidden="true"><div style={{ width: `${walk.length / comparison.routes[1]!.length * 100}%` }}><i style={{ width: `${walk.progress * 100}%` }}/></div></div>
    </div>)}</div>
    <div className="city-walk-places" role="group" aria-label="Inspect a place">{(['town', 'park', 'edge'] as const).map(value => <button key={value} type="button" aria-pressed={place === value} aria-controls={`${id}-place`} onClick={() => setPlace(value)}>{value === 'town' ? 'T · Town' : value === 'park' ? 'A · Park site' : 'B · Edge site'}</button>)}</div>
    <div id={`${id}-place`} className="city-walk-inspection" aria-live="polite" aria-atomic="true"><h4>{inspection.title}</h4><p>{inspection.description}</p><p>{inspection.status}</p></div>
    <p className="city-walk-note">Two alternative plans, overlaid. The edge route is {comparison.distanceRatio.toFixed(2)}× as far in this drawing. These are not real walking times.{motion.reduced ? ' Motion is off; use the checkpoints or slider.' : ' Playback stops when this comparison leaves view; press Play to continue.'}</p>
  </div>;
}
