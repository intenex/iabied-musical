import { useEffect, useId, useRef, useState } from 'react';
import './specimen-instrument.css';
import { SpecimenOptics } from './specimen-optics.tsx';

type Shape = 'star' | 'circle';
type Material = 'gold' | 'teal';
type Collector = { letter: string; color: string; choice: Shape; material: Material };
const STAR = Array.from({ length: 10 }, (_, i) => {
  const angle = (i * 36 - 90) * Math.PI / 180, radius = i % 2 ? 25 : 57;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
});
const roundedStar = STAR.map(([x, y], i) => {
  const previous = STAR[(i + 9) % 10], next = STAR[(i + 1) % 10], round = i % 2 ? .12 : .1;
  const before = `${x + (previous[0] - x) * round},${y + (previous[1] - y) * round}`;
  const after = `${x + (next[0] - x) * round},${y + (next[1] - y) * round}`;
  return `${i ? 'L' : 'M'}${before}Q${x},${y} ${after}`;
}).join(' ') + 'Z';
const materials = {
  gold: { light: '#fff8e4', pale: '#ffe1a8', face: '#ddab62', mid: '#a57538', dark: '#372316', glow: '#edb870' },
  teal: { light: '#eaffff', pale: '#e2ecff', face: '#8fa9da', mid: '#536fa7', dark: '#2d3648', glow: '#95b0e5' },
};

function MaterialDefinitions({ uid }: { uid: string }) {
  return <>
    {(Object.keys(materials) as Material[]).map(name => {
      const m = materials[name];
      return <g key={name}>
        <linearGradient id={`${uid}-${name}-body`} x1=".13" y1=".05" x2=".78" y2=".94"><stop stopColor={m.light}/><stop offset=".12" stopColor={m.pale}/><stop offset=".3" stopColor={m.face}/><stop offset=".48" stopColor={m.dark}/><stop offset=".68" stopColor={m.mid}/><stop offset=".85" stopColor={m.face}/><stop offset="1" stopColor={m.light}/></linearGradient>
        <linearGradient id={`${uid}-${name}-edge`} x1="0" y1="0" x2=".8" y2="1"><stop stopColor={m.light}/><stop offset=".35" stopColor={m.face}/><stop offset=".55" stopColor={m.dark}/><stop offset=".8" stopColor={m.pale}/><stop offset="1" stopColor={m.mid}/></linearGradient>
        <radialGradient id={`${uid}-${name}-orb`} cx=".29" cy=".21" r=".85"><stop stopColor={m.light}/><stop offset=".07" stopColor={m.pale}/><stop offset=".24" stopColor={m.face}/><stop offset=".53" stopColor={m.dark}/><stop offset=".75" stopColor={m.mid}/><stop offset=".88" stopColor={m.face}/><stop offset="1" stopColor={m.dark}/></radialGradient>
        <radialGradient id={`${uid}-${name}-bloom`}><stop stopColor={m.glow} stopOpacity=".26"/><stop offset=".45" stopColor={m.glow} stopOpacity=".08"/><stop offset="1" stopColor={m.glow} stopOpacity="0"/></radialGradient>
        <radialGradient id={`${uid}-${name}-caustic`}><stop stopColor={m.pale} stopOpacity=".23"/><stop offset=".3" stopColor={m.glow} stopOpacity=".1"/><stop offset="1" stopColor={m.glow} stopOpacity="0"/></radialGradient>
      </g>;
    })}
    <linearGradient id={`${uid}-orbit`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b2cdff" stopOpacity="0"/><stop offset=".3" stopColor="#dad3c4" stopOpacity=".12"/><stop offset=".5" stopColor="#ebf2ff" stopOpacity=".65"/><stop offset=".7" stopColor="#bfcee8" stopOpacity=".1"/><stop offset="1" stopColor="#b2cdff" stopOpacity="0"/></linearGradient>
    <linearGradient id={`${uid}-readout`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#d9d2c3" stopOpacity=".09"/><stop offset=".5" stopColor="#7790c1" stopOpacity=".02"/><stop offset="1" stopColor="#b0cbff" stopOpacity=".06"/></linearGradient>
    <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="white" stopOpacity=".8"/><stop offset=".45" stopColor="white" stopOpacity=".04"/><stop offset=".7" stopColor="white" stopOpacity="0"/></linearGradient>
    <clipPath id={`${uid}-star-clip`}><path d={roundedStar}/></clipPath>
    <clipPath id={`${uid}-circle-clip`}><circle r="49"/></clipPath>
  </>;
}

function MaterialObject({ shape, material, uid }: { shape: Shape; material: Material; uid: string }) {
  const m = materials[material];
  return <g className={`specimen-solid specimen-${shape}-solid`} data-material={material}>
    {shape === 'star' ? <g transform="rotate(-5) scale(.96 1)">
      <path d={roundedStar} fill={m.dark} fillOpacity=".1" stroke={`url(#${uid}-${material}-edge)`} strokeWidth="8.8" strokeLinejoin="round"/>
      <path d={roundedStar} transform="scale(.88)" fill={`url(#${uid}-${material}-body)`} fillOpacity=".13" stroke={m.pale} strokeWidth=".45" strokeOpacity=".4"/>
      <g clipPath={`url(#${uid}-star-clip)`}>
        <path d="M-60-38C-28-51-13-5 7-3S40-21 59-12L70-34V-70H-70Z" fill={`url(#${uid}-sheen)`} opacity=".13"/>
        <path d="M-51-17Q-26-20-12-18L0-51" stroke={m.light} fill="none" strokeWidth="1.2" strokeLinecap="round" opacity=".8"/>
        <path d="M5 16Q13 24 30 39" stroke={m.pale} fill="none" strokeWidth="1" strokeLinecap="round" opacity=".6"/>
      </g>
    </g> : <>
      <circle r="49" fill={`url(#${uid}-${material}-orb)`} stroke={m.pale} strokeWidth=".6"/>
      <g clipPath={`url(#${uid}-circle-clip)`}>
        <path d="M8-43C28-27 19-6-5 6S-22 30-9 42L3 37C-6 22 3 15 18 7S36-22 19-39Z" fill={m.dark} opacity=".8"/>
        <path d="M12-38C30-18 6-3-5 5S-17 24-11 32" fill="none" stroke={`url(#${uid}-sheen)`} strokeWidth="2.6" opacity=".75"/>
        <path d="M-43-32C-25-53-3-39 0-15S17 16 39 17" fill="none" stroke={`url(#${uid}-sheen)`} strokeWidth="8" strokeLinecap="round" opacity=".7"/>
        <path d="M-35 26Q-10 49 29 32" fill="none" stroke={m.pale} strokeWidth="1.6" opacity=".8"/>
        <ellipse cx="-15" cy="-30" rx="11" ry="3" fill={m.light} opacity=".7" transform="rotate(-33 -15 -30)"/>
      </g>
    </>}
  </g>;
}

export function SpecimenInstrument({ places, colors, draft, collectors, runSequence, label }: {
  places: boolean; colors: boolean; draft: boolean; collectors: Collector[]; runSequence: number; label: string;
}) {
  const uid = `specimen-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const svg = useRef<SVGSVGElement>(null), inView = useRef(true);
  const [running, setRunning] = useState(false);
  const [threeReady, setThreeReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      const allowed = inView.current && !document.hidden && !reduced.matches;
      setMotionAllowed(allowed);
      if (!allowed) setRunning(false);
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      inView.current = entry.isIntersecting;
      sync();
    });
    if (svg.current) observer?.observe(svg.current);
    document.addEventListener('visibilitychange', sync); reduced.addEventListener('change', sync); sync();
    return () => { observer?.disconnect(); document.removeEventListener('visibilitychange', sync); reduced.removeEventListener('change', sync); };
  }, []);
  useEffect(() => {
    if (!runSequence || draft || !motionAllowed || paused) { setRunning(false); return; }
    setRunning(true);
    const timer = window.setTimeout(() => setRunning(false), 1250);
    return () => clearTimeout(timer);
  }, [runSequence, draft]);
  useEffect(() => {
    if (paused || !motionAllowed) setRunning(false);
  }, [paused, motionAllowed]);
  const starX = places ? 378 : 162, circleX = places ? 162 : 378;
  const starMaterial: Material = colors ? 'teal' : 'gold', circleMaterial: Material = colors ? 'gold' : 'teal';
  return <div className={`specimen-assembly${threeReady ? ' has-optics' : ''}`} data-draft={draft} data-motion={motionAllowed && !paused} data-paused={paused}>
    <svg ref={svg} className="oh-shortcut-scene specimen-scene" viewBox="0 0 540 356" role="img" aria-label={label} data-running={running} data-draft={draft} data-run={runSequence}>
      <defs><MaterialDefinitions uid={uid}/></defs>
      <g className="specimen-atmosphere" aria-hidden="true">
        <ellipse cx={starX} cy="112" rx="145" ry="120" fill={`url(#${uid}-${starMaterial}-bloom)`}/>
        <ellipse cx={circleX} cy="112" rx="145" ry="120" fill={`url(#${uid}-${circleMaterial}-bloom)`}/>
        <ellipse cx="270" cy="140" rx="256" ry="64" transform="rotate(-14 270 140)" fill="none" stroke={`url(#${uid}-orbit)`} strokeWidth=".6"/>
        <ellipse cx="270" cy="126" rx="239" ry="46" transform="rotate(17 270 126)" fill="none" stroke={`url(#${uid}-orbit)`} strokeWidth=".4" opacity=".55"/>
        <path d="M270 42V207" stroke="#c9d4e9" strokeWidth=".5" strokeOpacity=".12" strokeDasharray="1 6"/>
        {[{ x: starX, material: starMaterial }, { x: circleX, material: circleMaterial }].map(item => <g key={item.material}>
          <ellipse cx={item.x} cy="181" rx="85" ry="12" fill={`url(#${uid}-${item.material}-caustic)`}/>
          <path d={`M${item.x - 39} 182Q${item.x} 186 ${item.x + 39} 182`} stroke={materials[item.material].pale} strokeWidth=".6" strokeOpacity=".25" fill="none"/>
        </g>)}
      </g>
      {[162, 378].map((x, i) => <g key={x} className="specimen-position-mark"><path d={`M${x - 37} 30h12m50 0h12`} stroke="#bab4a5" strokeOpacity=".35" strokeWidth=".5"/><text x={x} y="33" textAnchor="middle">{i ? 'RIGHT' : 'LEFT'}</text></g>)}
      <g className="oh-object specimen-floating-object" style={{ transform: `translate(${starX}px, 111px)` }} data-shape="star" data-color={starMaterial}><MaterialObject shape="star" material={starMaterial} uid={uid}/></g>
      <g className="oh-object specimen-floating-object" style={{ transform: `translate(${circleX}px, 111px)` }} data-shape="circle" data-color={circleMaterial}><MaterialObject shape="circle" material={circleMaterial} uid={uid}/></g>
      <g className="specimen-labels"><text className="oh-object-label" x={starX} y="202" textAnchor="middle">{colors ? 'TEAL STAR' : 'GOLD STAR'}</text><text className="oh-object-label" x={circleX} y="202" textAnchor="middle">{colors ? 'GOLD CIRCLE' : 'TEAL CIRCLE'}</text></g>
      {!draft && collectors.map((collector, i) => {
        const targetX = collector.choice === 'star' ? starX : circleX, nodeX = 93 + i * 177;
        const path = `M${targetX} 214C${targetX} 238 ${nodeX} 226 ${nodeX} 252`;
        return <g className={`oh-choice-wire specimen-signal specimen-signal-${i}`} key={`${collector.letter}-${runSequence}`}>
          <path d={path} stroke={collector.color} strokeWidth=".65" opacity=".4" fill="none"/>
          {running && <><path className="specimen-signal-packet specimen-packet-bloom" d={path} pathLength="100" stroke={collector.color} strokeWidth="5" fill="none"/><path className="specimen-signal-packet" d={path} pathLength="100" stroke="#f4ffff" strokeWidth="1.5" fill="none"/></>}
          <circle cx={targetX} cy="214" r="1.5" fill={collector.color}/>
        </g>;
      })}
      {collectors.map((collector, i) => <g key={collector.letter} className={`specimen-collector specimen-collector-${collector.letter.toLowerCase()}`} transform={`translate(${93 + i * 177} 290)`}>
        <rect x="-68" y="-34" width="136" height="81" rx="13" fill={`url(#${uid}-readout)`} stroke="#cdc6b7" strokeOpacity=".18" strokeWidth=".6"/>
        <path d="M-54-34H-28" stroke={collector.color} strokeWidth="1.4" strokeOpacity={draft ? .2 : .8}/>
        <text className="oh-program-label" y="-16" textAnchor="middle" fill={collector.color}>PROGRAM {collector.letter}</text>
        {draft ? <text className="specimen-unknown" y="22" textAnchor="middle">?</text> : <g className="specimen-output" key={`${collector.choice}-${collector.material}-${runSequence}`} transform="translate(0 18) scale(.32)"><MaterialObject shape={collector.choice} material={collector.material} uid={uid}/></g>}
        <circle cy="-38" r="1.6" fill={draft ? '#857f71' : collector.color}/>
      </g>)}
      <g className="specimen-readout-divider" stroke="#cdc6b7" strokeOpacity=".1" strokeWidth=".5"><path d="M20 234h28m444 0h28"/></g>
    </svg>
    <SpecimenOptics places={places} colors={colors} paused={paused} onReady={setThreeReady}/>
    <button type="button" className="specimen-motion-toggle" onClick={() => setPaused(value => !value)} aria-pressed={paused} aria-label={paused ? 'Resume specimen motion' : 'Pause specimen motion'} title={paused ? 'Resume specimen motion' : 'Pause specimen motion'}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">{paused ? <path d="m4 2 8 5-8 5Z" fill="currentColor"/> : <path d="M4 2v10M10 2v10" stroke="currentColor" strokeWidth="1.5"/>}</svg>
    </button>
  </div>;
}
