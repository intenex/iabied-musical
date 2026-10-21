import { useEffect, useId, useRef, useState } from 'react';
import './specimen-instrument.css';

type Shape = 'star' | 'circle';
type Material = 'gold' | 'teal';
type Collector = { letter: string; color: string; choice: Shape; material: Material };
const STAR = Array.from({ length: 10 }, (_, i) => {
  const angle = (i * 36 - 90) * Math.PI / 180, radius = i % 2 ? 24 : 53;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
});
const outline = (scale = 1) => STAR.map(([x, y]) => `${(x * scale).toFixed(2)},${(y * scale).toFixed(2)}`).join(' ');
const materials = {
  gold: { light: '#fff0c1', pale: '#ffe0a0', face: '#f5c67b', mid: '#dca449', shade: '#996121', dark: '#573414', glow: '#ffbb55', facets: ['#fff1be','#e4ac54','#bd7e2b','#70471c','#e1ac56','#ffe2a3','#c78b37','#9b6228','#f7cb81','#ffedb7'] },
  teal: { light: '#d9fff8', pale: '#b1fff0', face: '#65e5e0', mid: '#38b6b6', shade: '#197476', dark: '#0a3e47', glow: '#52e6df', facets: ['#d4fff5','#79ece0','#30a4a5','#135b65','#3dc1b8','#a0f8e5','#299b9e','#1e727f','#78e5dd','#c2fff0'] },
};

function MaterialDefinitions({ uid }: { uid: string }) {
  return <>
    {(Object.keys(materials) as Material[]).map(name => {
      const m = materials[name];
      return <g key={name}>
        <linearGradient id={`${uid}-${name}-face`} x1=".13" y1=".02" x2=".9" y2="1"><stop stopColor={m.pale}/><stop offset=".28" stopColor={m.face}/><stop offset=".58" stopColor={m.mid}/><stop offset=".76" stopColor={m.face}/><stop offset="1" stopColor={m.shade}/></linearGradient>
        <linearGradient id={`${uid}-${name}-rim`} x1="0" y1="0" x2=".82" y2="1"><stop stopColor={m.light}/><stop offset=".2" stopColor={m.pale}/><stop offset=".44" stopColor={m.shade}/><stop offset=".64" stopColor={m.light}/><stop offset=".78" stopColor={m.mid}/><stop offset="1" stopColor={m.dark}/></linearGradient>
        <linearGradient id={`${uid}-${name}-side`} x1="0" y1="0" x2="1" y2=".8"><stop stopColor={m.dark}/><stop offset=".25" stopColor={m.shade}/><stop offset=".5" stopColor={m.mid}/><stop offset=".7" stopColor={m.dark}/><stop offset="1" stopColor={m.shade}/></linearGradient>
        <radialGradient id={`${uid}-${name}-light`} cx=".28" cy=".2" r=".7"><stop stopColor={m.light} stopOpacity=".8"/><stop offset=".38" stopColor={m.pale} stopOpacity=".08"/><stop offset="1" stopColor={m.face} stopOpacity="0"/></radialGradient>
        <radialGradient id={`${uid}-${name}-bloom`}><stop stopColor={m.glow} stopOpacity=".2"/><stop offset=".45" stopColor={m.glow} stopOpacity=".06"/><stop offset="1" stopColor={m.glow} stopOpacity="0"/></radialGradient>
      </g>;
    })}
    <linearGradient id={`${uid}-titanium`} x1="0" y1="0" x2=".2" y2="1"><stop stopColor="#b5c9db"/><stop offset=".08" stopColor="#314352"/><stop offset=".42" stopColor="#0c1521"/><stop offset=".74" stopColor="#536779"/><stop offset=".82" stopColor="#101a28"/><stop offset="1" stopColor="#070d16"/></linearGradient>
    <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#0d1826" stopOpacity="0"/><stop offset=".45" stopColor="#102330" stopOpacity=".65"/><stop offset="1" stopColor="#050811"/></linearGradient>
    <linearGradient id={`${uid}-reflection`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="white" stopOpacity=".45"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
    <mask id={`${uid}-floor-mask`}><rect x="0" y="164" width="540" height="64" fill={`url(#${uid}-reflection)`}/></mask>
    <filter id={`${uid}-soft`} x="-40%" y="-100%" width="180%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id={`${uid}-glint`} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.7"/></filter>
    <clipPath id={`${uid}-star-clip`}><polygon points={outline(.88)}/></clipPath>
    <clipPath id={`${uid}-disc-clip`}><circle r="39"/></clipPath>
  </>;
}

function MaterialObject({ shape, material, uid, miniature = false }: { shape: Shape; material: Material; uid: string; miniature?: boolean }) {
  const m = materials[material];
  return shape === 'star' ? <g className="specimen-solid specimen-star-solid" data-material={material}>
    <polygon points={outline()} transform="translate(0 7)" fill={`url(#${uid}-${material}-side)`} stroke={m.dark} strokeWidth="1"/>
    <polygon points={outline()} fill={`url(#${uid}-${material}-rim)`} stroke={m.pale} strokeWidth=".65"/>
    {STAR.map(([x, y], i) => {
      const [nx, ny] = STAR[(i + 1) % STAR.length];
      return <polygon key={i} points={`${x},${y} ${nx},${ny} ${nx * .88},${ny * .88} ${x * .88},${y * .88}`} fill={m.facets[i]} opacity={i < 5 ? .9 : .72}/>;
    })}
    <polygon points={outline(.88)} fill={`url(#${uid}-${material}-face)`}/>
    {STAR.map(([x, y], i) => {
      const [nx, ny] = STAR[(i + 1) % STAR.length];
      return <polygon key={i} points={`-4,-7 ${x * .88},${y * .88} ${nx * .88},${ny * .88}`} fill={m.facets[(i + 2) % 10]} opacity={i % 3 === 0 ? .55 : .28}/>;
    })}
    <polygon points={outline(.88)} fill={`url(#${uid}-${material}-light)`}/>
    {!miniature && <g clipPath={`url(#${uid}-star-clip)`} opacity=".12" stroke={m.pale} strokeWidth=".35">{Array.from({ length: 17 }, (_, i) => <path key={i} d={`M-60 ${-45 + i * 6}l120-24`}/>)}</g>}
    <path d="M0-53 14-19 50-16M-50-16-16-19 0-53M0-46l-4 39 22 39" fill="none" stroke={m.light} strokeWidth=".9" opacity=".8"/>
    <path d="M-16-19-50-16-23 7M-25 40-20 13" fill="none" stroke={m.light} strokeWidth="1.4" opacity=".75"/>
  </g> : <g className="specimen-solid specimen-disc-solid" data-material={material}>
    <circle r="44" transform="translate(0 7)" fill={`url(#${uid}-${material}-side)`} stroke={m.dark} strokeWidth="1"/>
    <circle r="44" fill={`url(#${uid}-${material}-rim)`} stroke={m.pale} strokeWidth=".7"/>
    <circle r="39.5" fill={`url(#${uid}-${material}-face)`}/>
    <g clipPath={`url(#${uid}-disc-clip)`}>
      {[0,1,2,3,4,5].map(i => {
        const a = (i * 60 - 110) * Math.PI / 180, b = a + Math.PI / 3;
        return <path key={i} d={`M-5-7  ${Math.cos(a)*57} ${Math.sin(a)*57} A57 57 0 0 1 ${Math.cos(b)*57} ${Math.sin(b)*57}Z`} fill={m.facets[(i + 2) % 10]} opacity={i % 2 ? .17 : .34}/>;
      })}
      {!miniature && Array.from({ length: 12 }, (_, i) => <circle key={i} r={9 + i * 3.2} fill="none" stroke={m.light} strokeWidth=".35" opacity=".16"/>)}
      <path d="M-50-28Q-12-7 46-17L47-7Q-12 5-50-14Z" fill={m.light} opacity=".13"/>
    </g>
    <circle r="39" fill={`url(#${uid}-${material}-light)`}/>
    <path d="M-37 14A40 40 0 0 1 20-35" fill="none" stroke={m.light} strokeWidth="1.6" opacity=".84"/>
    <path d="M28 30A41 41 0 0 1-28 30" fill="none" stroke={m.pale} strokeWidth="1" opacity=".55"/>
    <path d="M-40-16A44 44 0 0 1-17-40" fill="none" stroke={m.light} strokeWidth="2" opacity=".9"/>
  </g>;
}

function Dock({ x, material, uid }: { x: number; material: Material; uid: string }) {
  const m = materials[material];
  return <g className="specimen-dock" transform={`translate(${x} 153)`}>
    <ellipse cy="13" rx="82" ry="23" fill="#00040a" opacity=".9"/>
    <path d="M-77 0v10a77 23 0 0 0 154 0V0Z" fill={`url(#${uid}-titanium)`} stroke="#425365" strokeWidth=".65"/>
    <ellipse cy="9" rx="77" ry="23" fill="none" stroke="#8697a6" strokeOpacity=".28" strokeWidth=".8"/>
    <ellipse rx="78" ry="24" fill={`url(#${uid}-titanium)`} stroke="#839aa9" strokeWidth=".7"/>
    <ellipse rx="72" ry="20" fill="#09121e" stroke="#34475b" strokeWidth="1"/>
    <ellipse rx="64" ry="17" fill="#11222b" stroke={m.pale} strokeWidth=".8" strokeOpacity=".55"/>
    <ellipse rx="60" ry="15" fill={m.dark} fillOpacity=".4"/>
    <ellipse rx="59" ry="15" fill="none" stroke={m.face} strokeWidth="1.3"/>
    <ellipse cy="-1" rx="57" ry="13" fill={m.glow} fillOpacity=".09" filter={`url(#${uid}-soft)`}/>
    {Array.from({ length: 28 }, (_, i) => {
      const angle = i * Math.PI / 14, major = i % 7 === 0;
      return <path key={i} d={`M${Math.cos(angle)*69} ${Math.sin(angle)*18.5}L${Math.cos(angle)*(major?74:72)} ${Math.sin(angle)*(major?21:20)}`} stroke={major ? '#b9c9d5' : '#647a8a'} strokeWidth={major ? .8 : .5}/>;
    })}
    <path d="M-73 1Q-52-20 4-20" fill="none" stroke="#d4e2ea" strokeWidth="1" opacity=".65"/>
    <path d="M-44 26h18m7 0h11m6 0H18" stroke={m.face} strokeWidth="1.5" opacity=".7"/>
  </g>;
}

function CollectorHousing({ index, color, uid }: { index: number; color: string; uid: string }) {
  return <>
    <ellipse cy="29" rx="40" ry="9" fill="#00040b" opacity=".9"/>
    {index === 0 ? <><circle cy="3" r="33" fill={`url(#${uid}-titanium)`} stroke="#53687e"/><circle r="29" fill="#07111e" stroke={color} strokeOpacity=".6"/>{[0,1,2,3,4,5].map(i => <path key={i} transform={`rotate(${i*60})`} d="M-12-26h22l8 8" fill="none" stroke="#6b8698" strokeWidth=".8"/>)}</> : index === 1 ? <><path d="m-30-17 15-14h30l15 14v38L15 35h-30l-15-14Z" fill={`url(#${uid}-titanium)`} stroke="#5a6e82"/><path d="m-26-18 13-11h26l13 11v32L13 26h-26l-13-12Z" fill="#07111e" stroke={color} strokeOpacity=".65"/><path d="M-34-8v17m68-17v17" stroke={color} strokeWidth="2" opacity=".7"/></> : <><rect x="-32" y="-29" width="64" height="66" rx="12" fill={`url(#${uid}-titanium)`} stroke="#627488"/><rect x="-27" y="-27" width="54" height="54" rx="8" fill="#07111e" stroke={color} strokeOpacity=".6"/>{[-19,0,19].map(x => <path key={x} d={`M${x}-33v4m0 57v5`} stroke={color} strokeWidth="1.5"/>)}</>}
    <circle r="22" fill="#101d2a" stroke="#c3d1de" strokeOpacity=".12"/>
    <path d="M-17-25H8" fill="none" stroke="#e0ebf0" strokeOpacity=".6" strokeWidth=".8"/>
  </>;
}

export function SpecimenInstrument({ places, colors, draft, collectors, runSequence, label }: {
  places: boolean; colors: boolean; draft: boolean; collectors: Collector[]; runSequence: number; label: string;
}) {
  const uid = `specimen-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const svg = useRef<SVGSVGElement>(null), inView = useRef(true);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => { inView.current = entry.isIntersecting; if (!entry.isIntersecting) setRunning(false); });
    if (svg.current) observer.observe(svg.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (!runSequence || draft || document.hidden || reduced.matches || !inView.current) { setRunning(false); return; }
    setRunning(true);
    const stop = () => { if (document.hidden || reduced.matches) setRunning(false); };
    const timer = window.setTimeout(() => setRunning(false), 1250);
    document.addEventListener('visibilitychange', stop); reduced.addEventListener('change', stop);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', stop); reduced.removeEventListener('change', stop); };
  }, [runSequence, draft]);
  const starX = places ? 374 : 166, circleX = places ? 166 : 374;
  const starMaterial: Material = colors ? 'teal' : 'gold', circleMaterial: Material = colors ? 'gold' : 'teal';
  return <svg ref={svg} className="oh-shortcut-scene specimen-scene" viewBox="0 0 540 345" role="img" aria-label={label} data-running={running} data-draft={draft} data-run={runSequence}>
    <defs><MaterialDefinitions uid={uid}/></defs>
    <path d="M0 109Q270 40 540 109V345H0Z" fill={`url(#${uid}-floor)`}/>
    <g className="specimen-stage-lines" fill="none" stroke="#547189" strokeWidth=".5"><ellipse cx="270" cy="151" rx="247" ry="68"/><ellipse cx="270" cy="151" rx="233" ry="60"/><path d="M22 205Q270 164 518 205M35 230Q270 198 505 230M270 126v120" strokeOpacity=".35"/>{[-2,-1,0,1,2].map(i => <path key={i} d={`M${270+i*55} 138 ${270+i*130} 247`} strokeOpacity=".25"/>)}</g>
    {[{ x: starX, shape: 'star' as const, material: starMaterial }, { x: circleX, shape: 'circle' as const, material: circleMaterial }].map(item => <g key={item.shape}>
      <ellipse cx={item.x} cy="110" rx="116" ry="105" fill={`url(#${uid}-${item.material}-bloom)`}/>
      <ellipse cx={item.x} cy="149" rx="43" ry="9" fill={materials[item.material].glow} opacity=".14" filter={`url(#${uid}-soft)`}/>
      <Dock x={item.x} material={item.material} uid={uid}/>
      <g mask={`url(#${uid}-floor-mask)`} className="specimen-reflection"><g transform={`translate(${item.x} 177) scale(.86 -.34)`}><MaterialObject shape={item.shape} material={item.material} uid={uid} miniature/></g></g>
    </g>)}
    {[166,374].map((x,i) => <g key={x} className="specimen-position-mark"><path d={`M${x-21} 28h42`} stroke="#536a7f" strokeWidth=".65"/><text x={x} y="20" textAnchor="middle">{i ? 'RIGHT' : 'LEFT'}</text></g>)}
    {!draft && collectors.map((collector, i) => {
      const targetX = collector.choice === 'star' ? starX : circleX, nodeX = 100 + i * 170;
      const path = `M${targetX} 180C${targetX} 215 ${nodeX} 211 ${nodeX} 247`;
      return <g className={`oh-choice-wire specimen-signal specimen-signal-${i}`} key={`${collector.letter}-${runSequence}`}>
        <path d={path} stroke={collector.color} strokeWidth="6" opacity=".045" fill="none"/>
        <path d={path} stroke={collector.color} strokeWidth=".95" opacity=".52" fill="none"/>
        {running && <><path className="specimen-signal-packet specimen-packet-bloom" d={path} stroke={collector.color} strokeWidth="5" fill="none"/><path className="specimen-signal-packet" d={path} stroke="#f4ffff" strokeWidth="1.5" fill="none"/></>}
        <circle cx={targetX} cy="180" r="2.4" fill={collector.color}/>
        <circle cx={targetX} cy="180" r="5.5" fill={collector.color} opacity=".18" filter={`url(#${uid}-glint)`}/>
      </g>;
    })}
    <g className="oh-object specimen-floating-object" transform={`translate(${starX} 98)`} data-shape="star" data-color={starMaterial}><MaterialObject shape="star" material={starMaterial} uid={uid}/></g>
    <g className="oh-object specimen-floating-object" transform={`translate(${circleX} 98)`} data-shape="circle" data-color={circleMaterial}><MaterialObject shape="circle" material={circleMaterial} uid={uid}/></g>
    <g className="specimen-labels"><text className="oh-object-label" x={starX} y="201" textAnchor="middle">{colors ? 'TEAL STAR' : 'GOLD STAR'}</text><text className="oh-object-label" x={circleX} y="201" textAnchor="middle">{colors ? 'GOLD CIRCLE' : 'TEAL CIRCLE'}</text></g>
    {collectors.map((collector, i) => {
      const x = 100 + i * 170;
      return <g key={collector.letter} className={`specimen-collector specimen-collector-${collector.letter.toLocaleLowerCase()}`} transform={`translate(${x} 280)`}>
        <CollectorHousing index={i} color={collector.color} uid={uid}/>
        {draft ? <text className="specimen-unknown" y="8" textAnchor="middle">?</text> : <g transform="translate(0 -1) scale(.25)"><MaterialObject shape={collector.choice} material={collector.material} uid={uid} miniature/></g>}
        <circle cx="0" cy="-35" r="2" fill={draft ? '#5b7085' : collector.color}/>
        <text className="oh-program-label" y="52" textAnchor="middle" fill={collector.color}>PROGRAM {collector.letter}</text>
      </g>;
    })}
  </svg>;
}
