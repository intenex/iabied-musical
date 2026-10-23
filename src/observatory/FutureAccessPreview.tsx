import { useId, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import './future-access-preview.css';

const NEIGHBORS = [
  { x: 48, y: 226, coat: '#719caf' }, { x: 107, y: 249, coat: '#ad858c' },
  { x: 176, y: 264, coat: '#b4a17b' }, { x: 247, y: 264, coat: '#829f96' },
  { x: 315, y: 249, coat: '#9a90b5' }, { x: 374, y: 226, coat: '#bb9778' },
] as const;

/** An authored access choice, not a prediction about AI or public policy. */
export function FutureAccessPreview() {
  const id = `future-access-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [shared, setShared] = useState(false);
  const [changed, setChanged] = useState(false);
  const motion = useHomeMotion<HTMLDivElement>();
  function choose(value: boolean) { if (value !== shared) { setShared(value); setChanged(true); } }
  return <div className="home-route-art future-access" ref={motion.ref} data-access={shared ? 'neighborhood' : 'household'} data-motion={motion.running ? 'running' : 'paused'}>
    <p className="future-access-heading">The same books. <strong>Who has a key?</strong></p>
    <svg viewBox="0 0 420 292" role="img" aria-label={`The same small library and six neighbors. ${shared ? 'All six neighbors have a key and a lit path to the door.' : 'One neighbor has a key and a lit path to the door. Five neighbors do not have access.'}`}>
      <defs>
        <linearGradient id={`${id}-roof`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e4cda8"/><stop offset=".36" stopColor="#a1b9c0"/><stop offset="1" stopColor="#324b60"/></linearGradient>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#607982"/><stop offset=".48" stopColor="#283f50"/><stop offset="1" stopColor="#172e3c"/></linearGradient>
        <linearGradient id={`${id}-window`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#e8c58c" stopOpacity=".29"/><stop offset="1" stopColor="#b2bfc0" stopOpacity=".06"/></linearGradient>
        <radialGradient id={`${id}-light`}><stop stopColor="#e8bb7e" stopOpacity=".18"/><stop offset="1" stopColor="#e8bb7e" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="210" cy="150" rx="205" ry="137" fill={`url(#${id}-light)`}/>
      <circle cx="331" cy="37" r="17" fill="#e9cba1" opacity=".68"/><path d="M43 122q57-42 111-10t116-1 115 14" fill="none" stroke="#668284" strokeOpacity=".24"/>
      <path d="m20 188 178-71 201 72-181 82Z" fill="#142c32" stroke="#849e9644"/>
      <path d="m20 188 198 76 181-75v9l-181 78-198-79Z" fill="#0c202b" stroke="#91a4a629"/>
      <ellipse cx="207" cy="191" rx="98" ry="15" fill="#07131c" opacity=".8"/>
      <g className="future-access-library">
        <path d="M101 105 211 60l111 45v81l-111 46-110-46Z" fill={`url(#${id}-wall)`} stroke="#b4c9cb" strokeWidth=".8"/>
        <path d="m211 60 111 45v81l-111 46Z" fill="#193344"/>
        <path d="m90 103 121-53 123 52-123 53Z" fill={`url(#${id}-roof)`} stroke="#d8dfd4" strokeWidth=".8"/>
        <path d="m90 103 121 52 123-53v8l-123 54-121-53Z" fill="#365564" stroke="#acc4c4" strokeWidth=".6"/>
        <path d="m111 121 62 26v45l-62-26Z" fill="#172c35" stroke="#c2c8af" strokeWidth=".8"/>
        <g transform="matrix(1,.42,0,1,115,125)">
          {[0,1,2].map(row => <g key={row} transform={`translate(0 ${row * 13})`}>
            {[0,1,2,3,4,5,6].map(book => <rect key={book} x={book * 7.5} y={book % 2 ? 1 : 3} width="5" height={book % 2 ? 10 : 8} rx=".5" fill={['#c8a580','#97b4b6','#ba947e','#bcb78b'][book % 4]}/>)}
            <path d="M-1 12h57" stroke="#d5c29e" strokeWidth="1.2"/>
          </g>)}
        </g>
        <path d="m111 121 62 26v45l-62-26Z" fill={`url(#${id}-window)`} stroke="#dbd2b2" strokeWidth=".7"/>
        <path d="m124 128v42m25-32v42" stroke="#acbcb2" strokeWidth="1"/>
        <path d="m237 145 65-28v44l-65 28Z" fill={`url(#${id}-window)`} stroke="#b0c2bc" strokeWidth=".7"/>
        <path d="m258 136v44m22-53v44m-42-9 63-27" stroke="#829e9e" strokeWidth="1"/>
        <path d="m184 159 27 12v54l-27-12Z" fill="#dcc18c" fillOpacity=".17" stroke="#e5d2a6" strokeWidth=".8"/>
        <path d="m190 167 15 6v40l-15-6Z" fill="#cba778" fillOpacity=".35"/><circle cx="202" cy="193" r="1.8" fill="#ffe5a8"/>
        <path d="m176 213 35 15 15-6 13 6-28 13-48-21Z" fill="#718a8b" stroke="#b4c5b7" strokeWidth=".6"/>
        <path d="m163 220 48 21 28-13v5l-28 13-48-21Z" fill="#314c55"/>
      </g>
      <g fill="none" strokeLinecap="round">
        {NEIGHBORS.map(({x,y}, i) => <path key={i} d={`M210 239 Q${x} 202 ${x} ${y - 22}`} stroke="#79999d" strokeOpacity=".2" strokeWidth="2"/>)}
        <g key={String(shared)} className={changed ? 'future-access-reveal' : undefined}>
          {NEIGHBORS.map(({x,y}, i) => (shared || i === 0) && <path key={i} className="future-access-lit-path" d={`M210 239 Q${x} 202 ${x} ${y - 22}`} pathLength="1" stroke="#edd19b" strokeWidth="2"/>)}
        </g>
      </g>
      {NEIGHBORS.map(({x,y,coat}, i) => <g key={i} transform={`translate(${x} ${y})`} data-neighbor={i + 1} data-has-key={shared || i === 0}>
        <ellipse cy="8" rx="12" ry="4" fill="#07151c"/>
        <path d="m-4 0-2 8m10-8 2 8" stroke="#bbc1b9" strokeWidth="2.3" strokeLinecap="round"/>
        <path d="M-6 1v-11q6-5 12 0V1Z" fill={coat} stroke="#d3d2be" strokeWidth=".6"/>
        <path d="m-6-9-5 8m17-8 5 8" stroke={coat} strokeWidth="2.8" strokeLinecap="round"/>
        <circle cy="-19" r="5" fill={i % 2 ? '#c89f83' : '#e1bea0'}/>
        <path d="M-5-20q0-7 6-5 5 1 4 7" fill={i % 3 ? '#324454' : '#715b4b'}/>
        <g className="future-access-key" data-visible={shared || i === 0} aria-hidden="true"><circle cx="17" cy="-21" r="9" fill="#142e36" stroke="#e9ce98" strokeWidth=".7"/><circle cx="15" cy="-23" r="2.2" fill="none" stroke="#ffe2a3" strokeWidth="1.5"/><path d="m16.5-21.5 4 4m-2-2 1.5-1.5" stroke="#ffe2a3" strokeWidth="1.5"/></g>
      </g>)}
      <g fill="#6d9984" stroke="#bdc9a1" strokeWidth=".6"><path d="M47 160q-15-19 0-41 17 22 0 41Z"/><path d="M364 163q-17-22 0-48 19 26 0 48Z"/></g>
      <path d="M47 151v23m317-22v25" stroke="#baa68b" strokeWidth="2"/>
    </svg>
    <fieldset className="future-access-choice"><legend>Who can use the library?</legend><div>
      <label><input type="radio" name={`${id}-choice`} checked={!shared} onChange={() => choose(false)}/><span>One household</span></label>
      <label><input type="radio" name={`${id}-choice`} checked={shared} onChange={() => choose(true)}/><span>The neighborhood</span></label>
    </div></fieldset>
    <p className="future-access-receipt" aria-live="polite" aria-atomic="true">{shared ? <><strong>Six neighbors have a key.</strong> Everyone shown can use the books.</> : <><strong>One neighbor has a key.</strong> The other five cannot use the books.</>}</p>
    <details className="future-access-about"><summary>About this little scene <span aria-hidden="true">+</span></summary><p>This is an invented example of access, not a forecast. The library and its books stay the same; you only change who has a key. Real libraries also need people, funding, and opening hours.</p></details>
  </div>;
}
