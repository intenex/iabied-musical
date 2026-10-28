import {useId, type CSSProperties} from 'react';

type Lane = 'case' | 'challenge' | 'change';
const sockets: {id:Lane;title:string;hint:string;color:string;x:number}[] = [
  {id:'case',title:'The strongest case',hint:'What supports the concern?',color:'#f5c67b',x:100},
  {id:'challenge',title:'The strongest challenge',hint:'What tests an assumption?',color:'#e6decc',x:300},
  {id:'change',title:'What would change my mind',hint:'What evidence would move you?',color:'#b4ceff',x:500},
];

/** The connections encode the visitor's placements only; there is no score. */
export function CourtInstrument({number,placed,onPlace,withInference=false}:{number:number;placed:Record<Lane,boolean>;onPlace:(lane:Lane)=>void;withInference?:boolean}) {
  const id=useId().replace(/:/g,'');
  return <section className={`cd-instrument${withInference?' cd-placement-only':''}`} aria-label="Place the selected premise on your evidence board">
    <div className="cd-instrument-caption"><span>{withInference?'2 · Keep your reading':'Your placements'}</span><span>One claim can count on more than one side</span></div>
    {!withInference&&<><CourtOptics id={`${id}-wide`} number={number} placed={placed}/><CourtOptics id={`${id}-narrow`} number={number} placed={placed} compact/></>}

    <fieldset className="ob-court-place cd-sockets"><legend>Add this claim to your board</legend>{sockets.map(socket=><button key={socket.id} aria-pressed={placed[socket.id]} onClick={()=>onPlace(socket.id)} style={{'--cd-accent':socket.color} as CSSProperties}><span className="cd-socket-status" aria-hidden="true">{placed[socket.id]?'✓':'+'}</span><strong>{socket.title}</strong><span className="cd-socket-hint">{placed[socket.id]?'On your board · select to remove':socket.hint}</span></button>)}</fieldset>
    <p className="cd-placement-boundary">{withInference?'Adding a side keeps your current reading and your words with this exhibit. You can edit each reason on the board, use several sides, or remove a placement.':'The lit connections show where you placed this premise. They do not weigh evidence or decide a verdict.'}</p>
  </section>;
}

function CourtOptics({id,number,placed,compact=false}:{id:string;number:number;placed:Record<Lane,boolean>;compact?:boolean}) {
  const cx=compact?180:300;
  const views=sockets.map((socket,index)=>({...socket,x:compact?[56,180,304][index]:socket.x}));
  return (
    <svg className={`cd-optics ${compact?'cd-optics-mobile':'cd-optics-desktop'}`} viewBox={`0 0 ${compact?360:600} 226`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-plate`} x2=".8" y2="1"><stop stopColor="#5b6579"/><stop offset=".42" stopColor="#1a1f29"/><stop offset="1" stopColor="#080c15"/></linearGradient>
        <linearGradient id={`${id}-glass`} x2="1" y2="1"><stop stopColor="#e6eefe" stopOpacity=".8"/><stop offset=".3" stopColor="#958f81" stopOpacity=".13"/><stop offset="1" stopColor="#121720" stopOpacity=".7"/></linearGradient>
        <radialGradient id={`${id}-ambient`}><stop stopColor="#6d85b2" stopOpacity=".19"/><stop offset="1" stopColor="#6d85b2" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx={cx} cy="112" rx="265" ry="106" fill={`url(#${id}-ambient)`}/>
      <path d="M30 209H570M60 188H540M90 167H510M100 226L244 95M300 226V95M500 226L356 95" stroke="#cac4b5" strokeOpacity=".06" fill="none"/>
      {views.map(socket=><g key={socket.id} className={placed[socket.id]?'cd-route is-connected':'cd-route'} style={{color:socket.color}}>
        <path d={`M${cx} 108V126Q${cx} 139 ${socket.x===cx?cx:socket.x<cx?cx-33:cx+33} 139H${socket.x}V183`} className="cd-track"/>
        <path d={`M${cx} 108V126Q${cx} 139 ${socket.x===cx?cx:socket.x<cx?cx-33:cx+33} 139H${socket.x}V183`} className="cd-beam"/>
        <ellipse cx={socket.x} cy="199" rx="48" ry="12" fill="#000" opacity=".45"/>
        <path d={`M${socket.x-39} 181L${socket.x} 164L${socket.x+39} 181V192L${socket.x} 209L${socket.x-39} 192Z`} fill={`url(#${id}-plate)`} stroke="#7c7668" strokeOpacity=".55"/>
        <path d={`M${socket.x-39} 181L${socket.x} 198L${socket.x+39} 181M${socket.x} 198V209`} fill="none" stroke="#d4cebe" strokeOpacity=".3"/>
        <path d={`M${socket.x-27} 179L${socket.x} 168L${socket.x+27} 179L${socket.x} 190Z`} fill="currentColor" className="cd-socket"/>
        <path d={`M${socket.x-18} 180L${socket.x} 172L${socket.x+18} 180L${socket.x} 188Z`} fill="none" stroke="currentColor" strokeOpacity=".6"/>
        <path d={`M${socket.x-4} 179L${socket.x} 182L${socket.x+8} 176`} fill="none" stroke="#f7ffff" strokeWidth="2" className="cd-mark"/>
      </g>)}
      <g transform={`translate(${cx-300} 0)`}><path d="M233 89L300 112L367 89V99L300 123L233 99Z" fill="#060912" stroke="#868071" strokeOpacity=".3"/>
      <path d="M233 77L300 49L367 77V89L300 117L233 89Z" fill={`url(#${id}-plate)`} stroke="#bbb5a6" strokeOpacity=".6"/>
      <path d="M233 77L300 104L367 77M300 104V117" fill="none" stroke="#d0dbee" strokeOpacity=".4"/>
      <path d="M258 31L324 14L347 76L281 94Z" fill={`url(#${id}-glass)`} stroke="#eae3d4" strokeOpacity=".65"/>
      <path d="M265 37L319 23M270 49L326 34M274 60L312 50M278 72L316 62" fill="none" stroke="#d8e4fb" strokeOpacity=".35"/>
      <text x="327" y="77" fill="#e7f3ff" fontSize="12" fontFamily="monospace" transform="rotate(-15 327 77)">{String(number).padStart(2,'0')}</text></g>
    </svg>
  );
}
