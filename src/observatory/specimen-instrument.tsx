import { useEffect, useId, useRef, useState } from 'react';
import './specimen-instrument.css';
import { SpecimenOptics } from './specimen-optics.tsx';

type Shape = 'star' | 'circle';
type Material = 'gold' | 'teal';
type Collector = { letter: string; color: string; choice: Shape; material: Material };
const STAR = Array.from({ length: 10 }, (_, i) => {
  const angle = (i * 36 - 90) * Math.PI / 180, radius = i % 2 ? 23 : 53;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
});
const outline = (scale = 1) => STAR.map(([x, y]) => `${(x * scale).toFixed(2)},${(y * scale).toFixed(2)}`).join(' ');
const materials = {
  gold: { light: '#fff6dc', pale: '#ffe2a0', face: '#e9b75a', mid: '#9d681f', shade: '#6e3d0c', dark: '#2d1b0b', glow: '#ffd080', facets: ['#fff0bc','#c48b3d','#825324','#b97d24','#ffe6a8','#80501c','#ffd787','#ab742e','#e8ac4d','#fff0bc'] },
  teal: { light: '#e1fffb', pale: '#a7fff5', face: '#65e5e0', mid: '#147f89', shade: '#0a515c', dark: '#082c37', glow: '#74fff1', facets: ['#d5fff9','#33aeb2','#0d656f','#3ed3d0','#b1fff4','#0c5765','#7feae2','#1e94a5','#46c7c1','#d2fff6'] },
};

function MaterialDefinitions({ uid }: { uid: string }) {
  return <>
    {(Object.keys(materials) as Material[]).map(name => {
      const m = materials[name];
      return <g key={name}>
        <linearGradient id={`${uid}-${name}-face`} x1=".1" y1="0" x2=".85" y2="1"><stop stopColor={m.light} stopOpacity=".76"/><stop offset=".18" stopColor={m.face} stopOpacity=".6"/><stop offset=".46" stopColor={m.dark} stopOpacity=".9"/><stop offset=".72" stopColor={m.face} stopOpacity=".66"/><stop offset="1" stopColor={m.shade}/></linearGradient>
        <linearGradient id={`${uid}-${name}-rim`} x1=".1" y1="0" x2=".8" y2="1"><stop stopColor={m.light}/><stop offset=".18" stopColor={m.face}/><stop offset=".39" stopColor={m.dark}/><stop offset=".54" stopColor={m.light}/><stop offset=".69" stopColor={m.face}/><stop offset="1" stopColor={m.dark}/></linearGradient>
        <linearGradient id={`${uid}-${name}-side`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={m.dark}/><stop offset=".32" stopColor={m.shade}/><stop offset=".46" stopColor={m.light}/><stop offset=".56" stopColor={m.mid}/><stop offset="1" stopColor={m.dark}/></linearGradient>
        <radialGradient id={`${uid}-${name}-light`} cx=".18" cy=".12" r=".85"><stop stopColor={m.light} stopOpacity=".78"/><stop offset=".28" stopColor={m.pale} stopOpacity=".14"/><stop offset=".7" stopColor={m.face} stopOpacity="0"/></radialGradient>
        <radialGradient id={`${uid}-${name}-bloom`}><stop stopColor={m.glow} stopOpacity=".2"/><stop offset=".4" stopColor={m.glow} stopOpacity=".04"/><stop offset="1" stopColor={m.glow} stopOpacity="0"/></radialGradient>
      </g>;
    })}
    <linearGradient id={`${uid}-titanium`} x1="0" y1="0" x2=".35" y2="1"><stop stopColor="#d9eaf3"/><stop offset=".09" stopColor="#688096"/><stop offset=".21" stopColor="#152330"/><stop offset=".46" stopColor="#0a121c"/><stop offset=".73" stopColor="#526e85"/><stop offset=".8" stopColor="#b1c3cc"/><stop offset=".86" stopColor="#172638"/><stop offset="1" stopColor="#080e16"/></linearGradient>
    <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#a6d9f0" stopOpacity=".16"/><stop offset=".4" stopColor="#15384b" stopOpacity=".3"/><stop offset=".43" stopColor="#d0f2ff" stopOpacity=".13"/><stop offset=".45" stopColor="#15384b" stopOpacity=".2"/><stop offset="1" stopColor="#020812" stopOpacity=".7"/></linearGradient>
    <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#102435" stopOpacity="0"/><stop offset=".5" stopColor="#0c1c2c" stopOpacity=".7"/><stop offset="1" stopColor="#030913"/></linearGradient>
    <linearGradient id={`${uid}-reflection`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="white" stopOpacity=".3"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
    <mask id={`${uid}-floor-mask`}><rect x="0" y="163" width="540" height="45" fill={`url(#${uid}-reflection)`}/></mask>
    <clipPath id={`${uid}-star-clip`}><polygon points={outline(.91)}/></clipPath>
    <clipPath id={`${uid}-disc-clip`}><circle r="38"/></clipPath>
  </>;
}

function MaterialObject({ shape, material, uid, miniature = false }: { shape: Shape; material: Material; uid: string; miniature?: boolean }) {
  const m = materials[material];
  return shape === 'star' ? <g className="specimen-solid specimen-star-solid" data-material={material}>
    <polygon points={outline()} transform="translate(3 6)" fill={`url(#${uid}-${material}-side)`} stroke={m.dark}/>
    <polygon points={outline()} fill={`url(#${uid}-${material}-face)`} stroke={`url(#${uid}-${material}-rim)`} strokeWidth="1.3"/>
    {STAR.map(([x, y], i) => {
      const [nx, ny] = STAR[(i + 1) % STAR.length];
      return <g key={i}><polygon points={`${x},${y} ${nx},${ny} ${nx * .89},${ny * .89} ${x * .89},${y * .89}`} fill={m.facets[i]} opacity={i % 2 ? .45 : .9}/><polygon points={`-5,-7 ${x * .89},${y * .89} ${nx * .89},${ny * .89}`} fill={m.facets[(i + 3) % 10]} opacity={i % 3 === 0 ? .6 : .13}/></g>;
    })}
    <polygon points={outline(.62)} fill="none" stroke={m.light} strokeWidth=".45" opacity=".45"/>
    <polygon points={outline(.25)} transform="rotate(36)" fill={m.dark} fillOpacity=".6" stroke={m.pale} strokeWidth=".5"/>
    {!miniature && <g clipPath={`url(#${uid}-star-clip)`} fill="none" stroke={m.pale} strokeWidth=".3" opacity=".24">{Array.from({ length: 11 }, (_, i) => <path key={i} d={`M-60 ${-26 + i * 6}l120-39`}/>)}<path d="M-53-16 50-16M-31 43 0-53 31 43M-50-16 29 41M50-16-29 41" strokeWidth=".7"/></g>}
    <polygon points={outline()} fill={`url(#${uid}-${material}-light)`}/>
    <path d="M-50-16-16-19 0-53 14-19 50-16M-25 40-20 13" fill="none" stroke={m.light} strokeWidth="1.5" opacity=".94"/>
    <path d="M0-46-5-7 29 38M-5-7-47-15M-5-7 47-15" fill="none" stroke={m.light} strokeWidth=".7" opacity=".7"/>
  </g> : <g className="specimen-solid specimen-disc-solid" data-material={material}>
    <circle r="44" transform="translate(3 6)" fill={`url(#${uid}-${material}-side)`} stroke={m.dark}/>
    <circle r="44" fill={`url(#${uid}-${material}-rim)`} stroke={m.pale} strokeWidth=".6"/>
    <circle r="41" fill={`url(#${uid}-${material}-face)`} stroke={m.dark} strokeWidth="1.3"/>
    <g clipPath={`url(#${uid}-disc-clip)`}>
      <circle r="37.5" fill={m.face} opacity=".19"/>
      {[31,27,20].map((radius,i) => <circle key={radius} r={radius} fill={i===2 ? m.dark : 'none'} fillOpacity=".48" stroke={m.pale} strokeWidth={i===1 ? 3 : .55} strokeOpacity={i===1 ? .2 : .7}/>)}
      {Array.from({length:12},(_,i)=><path key={i} d="M0-34v4" transform={`rotate(${i*30})`} stroke={m.light} strokeWidth={i%3===0 ? 1.6 : .65} opacity=".7"/>)}
      <path d="M-35-28 29 35M-29-35 35 28M-40 10 10-40" stroke={m.light} strokeWidth=".45" opacity=".3"/>
      <path d="M-27-20A34 34 0 0 1 30 15" fill="none" stroke={m.light} strokeWidth="2" opacity=".7"/>
      <path d="M-18 8 0-15 18 8 0 19Z" fill={m.face} fillOpacity=".55" stroke={m.pale} strokeWidth=".7"/>
      <path d="M-18 8H18M0-15v34" stroke={m.light} strokeWidth=".5" opacity=".7"/>
      {!miniature && <path d="M-45-24 40-8v12L-45-12Z" fill={m.light} opacity=".17"/>}
    </g>
    <circle r="40" fill={`url(#${uid}-${material}-light)`}/>
    <path d="M-40-17A44 44 0 0 1 19-40" fill="none" stroke={m.light} strokeWidth="2.2"/>
    <path d="M-28 31A42 42 0 0 0 35 22" fill="none" stroke={m.pale} strokeWidth="1" opacity=".9"/>
  </g>;
}

function Containment({ x, material, uid }: { x: number; material: Material; uid: string }) {
  const m = materials[material];
  return <g className="specimen-containment" transform={`translate(${x} 99)`}>
    <circle r="66" fill={`url(#${uid}-glass)`} stroke="#6e96ad" strokeWidth=".45" strokeOpacity=".4"/>
    <circle r="63" fill="none" stroke={`url(#${uid}-titanium)`} strokeWidth="3" strokeDasharray="133 19 33 19 133 59" transform="rotate(-62)"/>
    <circle r="59" fill="none" stroke={m.pale} strokeOpacity=".24" strokeWidth=".5" strokeDasharray="1 5"/>
    <path d="M-53-46A70 70 0 0 1 57 41M-57 41A70 70 0 0 1-64-28" fill="none" stroke="#abcedb" strokeOpacity=".5" strokeWidth=".7"/>
    <ellipse cy="21" rx="76" ry="22" transform="rotate(-23 0 21)" fill="none" stroke={`url(#${uid}-titanium)`} strokeWidth="3"/>
    <ellipse cy="21" rx="76" ry="22" transform="rotate(-23 0 21)" fill="none" stroke={m.pale} strokeOpacity=".45" strokeWidth=".5"/>
    {[-1,1].map(side => <g key={side} transform={`translate(${side*65} 0)`}><path d="M-5-11h9l4 5V9l-4 4h-9Z" fill={`url(#${uid}-titanium)`} stroke="#9bb5c9" strokeWidth=".4"/><path d="M-1-5v13" stroke={m.pale} strokeWidth="1.5"/></g>)}
    <path d="M-35 54v5h70v-5" fill="none" stroke="#4b687f" strokeWidth=".6"/>
  </g>;
}

function Dock({ x, material, uid }: { x: number; material: Material; uid: string }) {
  const m = materials[material];
  return <g className="specimen-dock" transform={`translate(${x} 162)`}>
    <ellipse cy="9" rx="79" ry="17" fill="#00040a" opacity=".9"/>
    <path d="M-72-2v7c0 19 144 19 144 0v-7Z" fill={`url(#${uid}-titanium)`} stroke="#3e5b73" strokeWidth=".6"/>
    <ellipse cy="-2" rx="72" ry="15" fill="#0b1826" stroke="#7f9bab" strokeWidth=".7"/>
    <ellipse cy="-3" rx="64" ry="11" fill="none" stroke={m.face} strokeWidth="1" opacity=".7"/>
    <ellipse cy="-3" rx="58" ry="9" fill={`url(#${uid}-${material}-bloom)`} stroke="#91b2c5" strokeWidth=".4" strokeOpacity=".25"/>
    {[-1,1].map(side=><path key={side} d={`M${side*48}-13v-7h${side*-12}`} fill="none" stroke="#acc7d7" strokeWidth="1.5" opacity=".8"/>)}
    <path d="M-19 14h38" stroke={m.pale} strokeWidth="1.2"/>
    {[-46,-34,34,46].map(dx=><path key={dx} d={`M${dx} 10v3`} stroke="#7193ab" strokeWidth="2"/>)}
  </g>;
}

function CollectorHousing({ color, uid }: { color: string; uid: string }) {
  return <>
    <path d="M-55-23-48-30h103v54l-7 6H-55Z" transform="translate(0 4)" fill="#01060d"/>
    <path d="M-55-23-48-30h103v54l-7 6H-55Z" fill={`url(#${uid}-glass)`} stroke="#7c9fb5" strokeWidth=".6"/>
    <path d="M-53-21v-2l7-5h31M53 7v15l-6 6H25" fill="none" stroke="#d1e5ef" strokeOpacity=".65" strokeWidth=".7"/>
    <path d="M-46-13v23" stroke={color} strokeWidth="1.5"/>
    <path d="M-40 20h16m54-40h13" stroke="#7393a9" strokeWidth=".6"/>
    <circle r="23" fill="#081622" stroke={color} strokeWidth=".45" strokeOpacity=".32"/>
  </>;

}

export function SpecimenInstrument({ places, colors, draft, collectors, runSequence, label }: {
  places: boolean; colors: boolean; draft: boolean; collectors: Collector[]; runSequence: number; label: string;
}) {
  const uid = `specimen-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const svg = useRef<SVGSVGElement>(null), inView = useRef(true);
  const [running, setRunning] = useState(false);
  const [threeReady, setThreeReady] = useState(false);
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
  return <div className={`specimen-assembly${threeReady ? ' has-optics' : ''}`}><svg ref={svg} className="oh-shortcut-scene specimen-scene" viewBox="0 0 540 345" role="img" aria-label={label} data-running={running} data-draft={draft} data-run={runSequence}>
    <defs><MaterialDefinitions uid={uid}/></defs>
    <path d="M0 84Q270 10 540 84V345H0Z" fill={`url(#${uid}-floor)`}/>
    <g className="specimen-stage-lines" fill="none" stroke="#6e9ab9" strokeWidth=".5"><path d="M26 54V28h35M479 28h35v26M32 214h32m412 0h32" strokeOpacity=".5"/><path d="M270 37v162M36 189H504" strokeDasharray="2 5" strokeOpacity=".3"/>{[-2,-1,0,1,2].map(i=><path key={i} d={`M${270+i*40} 142 ${270+i*116} 222`} strokeOpacity=".2"/>)}</g>
    {[{x:starX,shape:'star' as const,material:starMaterial},{x:circleX,shape:'circle' as const,material:circleMaterial}].map(item=><g key={item.shape}>
      <ellipse cx={item.x} cy="101" rx="115" ry="100" fill={`url(#${uid}-${item.material}-bloom)`}/>
      <Containment x={item.x} material={item.material} uid={uid}/>
      <Dock x={item.x} material={item.material} uid={uid}/>
      <g mask={`url(#${uid}-floor-mask)`} className="specimen-reflection"><g transform={`translate(${item.x} 174) scale(.82 -.3)`}><MaterialObject shape={item.shape} material={item.material} uid={uid} miniature/></g></g>
    </g>)}
    {[166,374].map((x,i)=><g key={x} className="specimen-position-mark"><path d={`M${x-62} 20h24m76 0h24`} stroke="#59798e" strokeWidth=".7"/><text x={x} y="23" textAnchor="middle">{i ? 'RIGHT' : 'LEFT'}</text></g>)}
    {!draft && collectors.map((collector,i)=>{
      const targetX=collector.choice==='star'?starX:circleX,nodeX=100+i*170;
      const path=`M${targetX} 180V207C${targetX} 226 ${nodeX} 220 ${nodeX} 243`;
      return <g className={`oh-choice-wire specimen-signal specimen-signal-${i}`} key={`${collector.letter}-${runSequence}`}><path d={path} stroke={collector.color} strokeWidth="5" opacity=".035" fill="none"/><path d={path} stroke={collector.color} strokeWidth=".8" opacity=".65" fill="none"/>{running&&<><path className="specimen-signal-packet specimen-packet-bloom" d={path} stroke={collector.color} strokeWidth="5" fill="none"/><path className="specimen-signal-packet" d={path} stroke="#f4ffff" strokeWidth="1.5" fill="none"/></>}<circle cx={targetX} cy="180" r="2" fill={collector.color}/></g>;
    })}
    <g className="oh-object specimen-floating-object" transform={`translate(${starX} 95)`} data-shape="star" data-color={starMaterial}><MaterialObject shape="star" material={starMaterial} uid={uid}/></g>
    <g className="oh-object specimen-floating-object" transform={`translate(${circleX} 95)`} data-shape="circle" data-color={circleMaterial}><MaterialObject shape="circle" material={circleMaterial} uid={uid}/></g>
    <g className="specimen-labels"><text className="oh-object-label" x={starX} y="202" textAnchor="middle">{colors?'TEAL STAR':'GOLD STAR'}</text><text className="oh-object-label" x={circleX} y="202" textAnchor="middle">{colors?'GOLD CIRCLE':'TEAL CIRCLE'}</text></g>
    {collectors.map((collector,i)=><g key={collector.letter} className={`specimen-collector specimen-collector-${collector.letter.toLowerCase()}`} transform={`translate(${100+i*170} 280)`}>
      <CollectorHousing color={collector.color} uid={uid}/>
      {draft?<text className="specimen-unknown" y="8" textAnchor="middle">?</text>:<g transform="translate(0 -1) scale(.35)"><MaterialObject shape={collector.choice} material={collector.material} uid={uid} miniature/></g>}
      <circle cy="-36" r="2" fill={draft?'#5b7085':collector.color}/><text className="oh-program-label" y="51" textAnchor="middle" fill={collector.color}>PROGRAM {collector.letter}</text>
    </g>)}
  </svg><SpecimenOptics places={places} colors={colors} onReady={setThreeReady}/></div>;
}
