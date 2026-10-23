import { useEffect, useId, useState } from 'react';
import { CITY_SITES, cityRoutePath, cityTripSeconds, cityWalkAt } from './home-city-model.ts';
import { useHomeMotion } from './home-motion.ts';
import './home-city-walk.css';

const duration = Math.max(...CITY_SITES.map(cityTripSeconds));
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
    <ellipse cy="3" rx="9" ry="3" fill="#030e19" opacity=".7"/>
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
    <ellipse cy="4" rx="16" ry="5" fill="#03101b" opacity=".5"/>
    <path d={`M-12 0v-${height}l13-6 13 6v${height}L0 6Z`} fill={warm ? '#ae8a70' : '#69949d'} stroke="#bfd0c4" strokeWidth=".6"/>
    <path d={`m-12-${height} 13-6 13 6-14 6Z`} fill={warm ? '#ddba94' : '#b5cdca'} stroke="#d8e7dc" strokeWidth=".5"/>
    <path d={`M0-${height - 6}V6l14-6v-${height}Z`} fill={warm ? '#4a6168' : '#36596b'} stroke="#9bb8bb" strokeWidth=".5"/>
    {[0, 1, 2].map(row => <g key={row}><path d={`m-9 ${-height + 8 + row * 8} 3 1.5v4l-3-1.5Zm5 2.5 3 1.5v4l-3-1.5Z`} fill="#f6cd91"/><path d={`m4 ${-height + 12 + row * 8} 3-1.5v4l-3 1.5Zm5-2.5 3-1.5v4l-3 1.5Z`} fill="#c8decf"/></g>)}
    <path d="M-5 3v-8l4 2v8" fill="#18343e" stroke="#decca9" strokeWidth=".5"/><path d="m-15 1 4 2" stroke="#84ad7b" strokeWidth="2.8"/>
  </g>;
}
function WalkTree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}><ellipse cy="2" rx="10" ry="3" fill="#071c21" opacity=".55"/><path d="M0 2v-24m0 13-5-5m5 1 5-5" stroke="#bdad7f" strokeWidth="1.6"/><path d="M-10-12q-6-10 2-15 0-9 9-9 9 0 9 8 9 6 4 15-8 9-14 1-6 5-10 0Z" fill="#3f805e" stroke="#9abf8f" strokeWidth=".5"/><path d="M-9-21q-2-10 9-11-4 6-3 14Z" fill="#88ad75"/><path d="M3-27q10-3 10 9l-13 1Z" fill="#689c70"/></g>;
}
function Destination({ x, y, selected }: { x: number; y: number; selected: boolean }) {
  return <g className="city-walk-destination" transform={`translate(${x} ${y})`} data-selected={selected}>
    <path d="m-28-10 28-14 35 17-28 14Z" fill="#20434a" stroke="#b9d1c3" strokeWidth=".7" strokeDasharray={selected ? undefined : '2 3'}/>
    <WalkHome x={-17} y={-10} height={29}/><WalkHome x={5} y={-20} height={38}/><WalkHome x={26} y={-7} height={30}/>
    <path d="m-26-5 27 13 31-14" fill="none" stroke="#a9c0ae" strokeWidth="1"/>
    <g transform="translate(11 1) scale(.35)"><Walker color="#eab681" distance={0} arrived/></g>
  </g>;
}

/** An optional shared clock, using the exact same two polylines as the city above. */
export function HomeCityWalk({ keepPark, active, cityRunning, onTime }: {
  keepPark: boolean; active: boolean; cityRunning: boolean; onTime: (elapsed: number) => void;
}) {
  const id = `city-walk-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const motion = useHomeMotion<HTMLDivElement>();
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const nearby = cityWalkAt(CITY_SITES[0], elapsed), farther = cityWalkAt(CITY_SITES[1], elapsed);
  const readout = elapsed === 0 ? 'Both leave town together.' : !nearby.arrived ? 'Same pace. The nearby homes are closer.' : !farther.arrived ? 'Nearby: already home. Park kept: still walking.' : 'Both home. Keeping the park meant a longer walk.';
  useEffect(() => { onTime(elapsed); }, [elapsed, onTime]);
  useEffect(() => {
    // Closing the comparison or pausing its city needs a fresh, explicit Play.
    if (!active || !cityRunning || motion.reduced) setPlaying(false);
  }, [active, cityRunning, motion.reduced]);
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
  return <div ref={motion.ref} className="city-walk" data-playing={playing && active && cityRunning && motion.running} data-elapsed={elapsed} data-selected={keepPark ? 'edge' : 'park'}>
    <header><h3 id={`${id}-title`}>Walk both ways home.</h3><span>Same pace. Same starting point.</span></header>
    <svg viewBox="202 246 386 219" role="img" aria-labelledby={`${id}-title ${id}-description`}>
      <desc id={`${id}-description`}>Two alternative plans are overlaid; the brighter buildings are the selected plan. Two possible walks from town to the new homes. {readout} The routes are taken from the city drawing above.</desc>
      <defs><linearGradient id={`${id}-ground`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#284b44"/><stop offset="1" stopColor="#112533"/></linearGradient></defs>
      <path d="m218 337 121-57 232 111-120 60v9L218 346Z" fill="#071723" stroke="#557784" strokeWidth=".6"/>
      <path d="m218 337 121-57 232 111-120 60Z" fill={`url(#${id}-ground)`} stroke="#98bfba" strokeWidth=".8"/>
      <path d="m227 338 223 105 112-52" fill="none" stroke="#b2cbb0" strokeWidth="1.2" opacity=".45"/>
      <path d="M393 307l19 9q-21 38-3 63l36 45-12 8-38-45q-22-36-2-80Z" fill="#254d62" stroke="#81a4ad" strokeWidth=".8"/>
      <path d="m397 332 8-4m-12 20 9-4m-6 23 11-4m10 39 10-3" stroke="#a6c8c3" strokeWidth=".8" opacity=".45"/>
      <path d="m386 406 44 12-3 10-44-13Z" fill="#b0a78a" stroke="#ead4ac" strokeWidth=".7"/>
      <path d="m386 406 44 12m-47-3 44 13" stroke="#d1cfb0" strokeWidth="1.8"/><path d="m389 409-2 13m16-8-2 13m17-9-2 13" stroke="#637e84" strokeWidth="1.3"/>
      <g className="city-walk-park" data-kept={keepPark}><path d="m224 337 37-18 51 24-37 18Z" fill="#486d47" stroke="#b6c28d" strokeWidth=".8"/><path d="m234 340 22-10 28 12" fill="none" stroke="#d7bf8f" strokeWidth="3"/><WalkTree x={277} y={337} size={.6}/><WalkTree x={296} y={345} size={.5}/></g>
      <g className="city-walk-town"><path d="m310 347 34-16 40 19-34 17Z" fill="#416061" stroke="#9caf9c" strokeWidth=".8"/><WalkHome x={325} y={345} height={31} warm/><WalkHome x={350} y={333} height={36} warm/><path d="m320 353 30 14 26-12" fill="none" stroke="#c1b495" strokeWidth="3"/><WalkTree x={308} y={350} size={.55}/><g transform="translate(370 354) scale(.4)"><Walker color="#d9e6dd" distance={0} arrived/></g></g>
      {CITY_SITES.map((site, index) => {
        const walk = index ? farther : nearby, color = index ? '#b9dfbf' : '#f1c28e';
        const selected = site.preservesPark === keepPark;
        const end = site.route.at(-1)!;
        return <g key={site.id} className="city-walk-route" data-route={site.id} data-selected={selected} data-distance={walk.distance} data-arrived={walk.arrived}>
          <path d={cityRoutePath(site)} fill="none" stroke="#081a29" strokeWidth="9" strokeLinejoin="round"/>
          <path d={cityRoutePath(site)} fill="none" stroke={color} strokeWidth="1.6" strokeDasharray="2 4" opacity=".5"/>
          <path d={cityRoutePath(site)} fill="none" stroke={color} strokeWidth="3" pathLength="1" strokeDasharray={`${walk.progress} 1`} strokeLinecap="round" className="city-walk-trace"/>
          <Destination x={end[0]} y={end[1]} selected={selected}/>
          <g className="city-walk-person" transform={`translate(${walk.point[0]} ${walk.point[1]})`}><Walker color={color} distance={walk.distance} arrived={walk.arrived}/></g>
          <text x={index ? 523 : 263} y={index ? 445 : 264} textAnchor="middle" fill={color} fontSize="17">{index ? 'Park kept' : 'Park replaced'}</text>
          <text x={index ? 523 : 263} y={index ? 462 : 282} textAnchor="middle" fill="#a4becd" fontSize="16">{walk.arrived ? 'home' : index ? 'farther homes' : 'nearby homes'}</text>
        </g>;
      })}
      <circle cx="353" cy="362" r="3" fill="#d5e6e6"/><text x="339" y="390" textAnchor="middle" fill="#b9d0da" fontSize="16">Town</text>
    </svg>
    <div className="city-walk-controls"><button type="button" onClick={play} disabled={motion.reduced || !cityRunning} aria-label={playing ? 'Pause both walks' : elapsed >= duration ? 'Replay both walks' : 'Play both walks'}><span aria-hidden="true">{playing ? 'Ⅱ' : '▷'}</span>{playing ? 'Pause' : elapsed >= duration ? 'Replay' : 'Play'}</button><label htmlFor={`${id}-clock`} className="city-walk-clock"><span>Move through the walk</span><input id={`${id}-clock`} type="range" min="0" max="1000" step="1" value={Math.round(elapsed / duration * 1000)} onChange={event => changeTime(Number(event.target.value) / 1000 * duration)} aria-valuetext={`${Math.round(elapsed / duration * 100)} percent through both walks. ${readout}`} /></label><button type="button" onClick={() => changeTime(0)} aria-label="Restart both walks">↺<span className="city-walk-restart-label"> Restart</span></button></div>
    <p className="city-walk-readout" role="status" aria-live={playing ? 'off' : 'polite'}>{readout}</p>
    <p className="city-walk-note">Two alternative plans, overlaid. Brighter homes show your choice. Same routes as above; these are not real walking times.{motion.reduced ? ' Motion is off; move the slider to compare.' : ''}</p>
  </div>;
}
