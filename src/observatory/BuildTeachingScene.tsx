import { ENTRY_EXAMPLE } from './entry-neuron-model.ts';
import './build-teaching-scene.css';

type BuildTeachingSceneProps = {
  id: string;
  weight: number;
  water: number;
  replaying: boolean;
  progress: number;
};

/** A measured batch, not simulated plant health. Geometry uses the unrounded model output. */
export function BuildTeachingScene({ id, weight, water, replaying, progress }: BuildTeachingSceneProps) {
  const bottom = 248;
  const targetY = 124;
  const surface = bottom - water / ENTRY_EXAMPLE.target * (bottom - targetY);
  const missing = ENTRY_EXAMPLE.target - water;
  const pouring = replaying && progress > 0 && progress < 1;
  const knobAngle = -75 + weight / 3 * 150;

  return <figure className="entry-watering-scene" data-water={water} data-shortfall={missing} data-water-surface={surface}>
    <svg viewBox="0 0 400 284" role="img" aria-label={`An invented watering task. Two seedlings wait beside a dispensing machine. A person's hand sets the fixed gold mark at 6 water measures. ${replaying ? 'Replaying one learned adjustment: the setting turns and the measured water rises toward that mark.' : `The machine dispenses exactly ${water} water measures, leaving ${missing} measures below the chosen mark.`} The picture shows water quantity, not plant health.`}>
      <defs>
        <linearGradient id={`${id}-nursery-body`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#727f98"/><stop offset=".2" stopColor="#42506b"/><stop offset=".72" stopColor="#1b2029"/><stop offset="1" stopColor="#11161f"/></linearGradient>
        <linearGradient id={`${id}-nursery-edge`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d4dfba"/><stop offset=".3" stopColor="#8d9a75"/><stop offset=".65" stopColor="#435d4f"/><stop offset="1" stopColor="#9eac87"/></linearGradient>
        <linearGradient id={`${id}-nursery-water`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#dae7ff" stopOpacity=".85"/><stop offset=".45" stopColor="#95abd6" stopOpacity=".68"/><stop offset="1" stopColor="#5f7cb4" stopOpacity=".48"/></linearGradient>
        <linearGradient id={`${id}-nursery-glass`} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#bfcde8" stopOpacity=".2"/><stop offset=".23" stopColor="#bfcde8" stopOpacity=".025"/><stop offset=".79" stopColor="#bfcde8" stopOpacity=".04"/><stop offset="1" stopColor="#bfcde8" stopOpacity=".22"/></linearGradient>
        <linearGradient id={`${id}-nursery-pot`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c58a68"/><stop offset=".45" stopColor="#935c44"/><stop offset="1" stopColor="#55382d"/></linearGradient>
        <linearGradient id={`${id}-nursery-leaf`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#d0e3a3"/><stop offset=".5" stopColor="#8dbb83"/><stop offset="1" stopColor="#556a92"/></linearGradient>
        <linearGradient id={`${id}-nursery-skin`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e4b48f"/><stop offset="1" stopColor="#ad795d"/></linearGradient>
        <radialGradient id={`${id}-nursery-light`}><stop stopColor="#b8d6a2" stopOpacity=".12"/><stop offset="1" stopColor="#b8d6a2" stopOpacity="0"/></radialGradient>
        <clipPath id={`${id}-nursery-vessel`}><path d="M260 111H332V248Q296 263 260 248Z"/></clipPath>
        <clipPath id={`${id}-nursery-water-boundary`} clipPathUnits="userSpaceOnUse"><rect x="260" y={surface} width="72" height={bottom - surface + 10}/></clipPath>
      </defs>

      <ellipse cx="190" cy="156" rx="186" ry="129" fill={`url(#${id}-nursery-light)`}/>
      <path d="M18 261H375" className="entry-watering-bench"/>
      <path d="m19 261 12 9h333l11-9" fill="#1e232c" opacity=".45"/>
      <ellipse cx="124" cy="258" rx="95" ry="10" fill="#020b10" opacity=".7"/>
      <ellipse cx="298" cy="258" rx="50" ry="9" fill="#020b10" opacity=".7"/>

      {/* The device has one adjustable setting; its needle follows the same update as the water. */}
      <path d="M41 60 58 47h140l14 12v119l-15 12H42Z" fill="#1a1f28" stroke="#829d884d"/>
      <rect x="41" y="60" width="157" height="130" rx="17" fill={`url(#${id}-nursery-body)`} stroke="#abc3a06b"/>
      <path d="M57 63h123" stroke="#c6ddbd" strokeOpacity=".33" strokeWidth="2"/>
      <path d="M198 78h63q25 0 25 24v3" fill="none" stroke="#10151e" strokeWidth="20" strokeLinecap="round"/>
      <path d="M198 75h63q25 0 25 24v6" fill="none" stroke={`url(#${id}-nursery-edge)`} strokeWidth="12" strokeLinecap="round"/>
      <path d="M199 71h61q26 0 30 24" fill="none" stroke="#dbe5c3" strokeOpacity=".28" strokeWidth="2"/>
      <ellipse cx="286" cy="105" rx="7" ry="3" fill="#161a24" stroke="#98a889"/>
      <rect x="58" y="186" width="14" height="12" rx="3" fill="#11151e"/>
      <rect x="169" y="186" width="14" height="12" rx="3" fill="#11151e"/>
      <circle cx="120" cy="119" r="37" fill="#131721" stroke="#b9cba252" strokeWidth="2"/>
      <path d="M89 102a35 35 0 0 1 62 0" fill="none" stroke="#b9cba2" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="120" cy="119" r="27" fill={`url(#${id}-nursery-edge)`} stroke="#d6dec0" strokeOpacity=".45"/>
      <circle cx="120" cy="119" r="22" fill="#3e4b64" stroke="#161b24"/>
      <g transform={`rotate(${knobAngle} 120 119)`}><path d="M120 102v12" stroke="#f0edc4" strokeWidth="3" strokeLinecap="round"/><circle cx="120" cy="119" r="4" fill="#c9d4ad"/></g>
      <path d="M59 169h121" stroke="#adc5a1" strokeOpacity=".2"/>
      <text x="120" y="173" textAnchor="middle" className="entry-watering-machine-label">ONE SETTING</text>

      {/* Both seedlings are the fixed teaching input, not a model-health score. */}
      {[76, 150].map((x, index) => <g key={x} transform={`translate(${x} 0)`}>
        <path d="M-21 224h42l-5 31q-16 8-32 0Z" fill={`url(#${id}-nursery-pot)`} stroke="#d09d774d"/>
        <ellipse cy="224" rx="23" ry="7" fill="#a67151" stroke="#ca96706b"/>
        <ellipse cy="223" rx="18" ry="4.5" fill="#231c15"/>
        <path d={index ? 'M0 222q-3-20 3-38' : 'M0 222q3-21-3-37'} fill="none" stroke="#9bc490" strokeWidth="3" strokeLinecap="round"/>
        <path d="M0 207q-24-1-23-23 22-2 23 23Z" fill={`url(#${id}-nursery-leaf)`} stroke="#c0dba344"/>
        <path d={index ? 'M1 198q2-24 27-23-3 22-27 23Z' : 'M1 199q1-24 26-23-4 22-26 23Z'} fill={`url(#${id}-nursery-leaf)`} stroke="#c0dba344"/>
        <path d="m-17 191 15 13m21-21-16 13" fill="none" stroke="#e4efbf" strokeOpacity=".3"/>
      </g>)}

      {/* A six-measure vessel: the unfilled gold region is the exact remaining quantity. */}
      <path d="M259 111v137q37 16 74 0V111" fill={`url(#${id}-nursery-glass)`} stroke="#c9d2e5" strokeOpacity=".55" strokeWidth="1.5"/>
      <g clipPath={`url(#${id}-nursery-vessel)`}>
        <rect x="260" y={targetY} width="72" height={surface - targetY} fill="#e4bb78" opacity=".07"/>
        {/* Clip the meniscus too: its bright upper half must not erase a positive shortfall. */}
        <g clipPath={`url(#${id}-nursery-water-boundary)`}>
          <rect x="260" y={surface} width="72" height={bottom - surface + 10} fill={`url(#${id}-nursery-water)`}/>
          <ellipse cx="296" cy={surface} rx="36" ry="4.5" fill="#cfe0ff" fillOpacity=".62" stroke="#dcffe5" strokeOpacity=".65"/>
        </g>
        <path d="M266 116v129" stroke="#e0f8e6" strokeOpacity=".18" strokeWidth="3"/>
      </g>
      <ellipse cx="296" cy="111" rx="37" ry="7" fill="none" stroke="#d4def0" strokeOpacity=".6"/>
      <path d="M260 248q36 16 72 0" fill="none" stroke="#d6e0f2" strokeOpacity=".7" strokeWidth="2"/>
      {[1, 2, 3, 4, 5].map(measure => <path key={measure} d={`M321 ${bottom - measure / ENTRY_EXAMPLE.target * (bottom - targetY)}h11`} stroke="#dcf0de" strokeOpacity=".4"/>) }
      {/* The target stroke ends at the mark; it cannot extend down into the shortfall. */}
      <path d={`M249 ${targetY - 1}H343`} stroke="#efc98c" strokeWidth="2" strokeDasharray="3 4"/>
      <path d={`M348 ${targetY}h7M352 ${targetY}V${surface}m-4 0h7`} fill="none" stroke="#edc88f" strokeOpacity=".8" strokeWidth="1.5"/>
      <rect x="337" y="113" width="31" height="22" rx="5" fill="#eed09a" stroke="#fff0bb" strokeOpacity=".5"/>
      <text x="352.5" y="129" textAnchor="middle" className="entry-watering-target-number">6</text>

      {/* A person places the target; the learner cannot move it. */}
      <path d="m400 69-28 1-24 12q-7 3-7 10v15l-7 9q-4 7 1 11 5 3 9-2l10-11 1-13 12-5 5 13q3 6 9 4l19-7Z" fill={`url(#${id}-nursery-skin)`} stroke="#e6b993" strokeOpacity=".5"/>
      <path d="m354 100 6-10 12-3m-17 14 4 10" fill="none" stroke="#855b48" strokeOpacity=".5" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="m399 64-18 2 5 49 14-3" fill="#a2b4a1" stroke="#d4dbbc" strokeOpacity=".5"/>
      <path d="m386 69 5 40" stroke="#e7e9d2" strokeOpacity=".4"/>

      {pouring ? <g className="entry-watering-pour"><path d={`M286 107V${surface}`} stroke="#e9f1ff" strokeWidth="3" strokeLinecap="round" opacity=".8"/><path d={`M291 111V${surface}`} stroke="#aec4ec" strokeWidth="1" strokeDasharray="3 7" opacity=".7"/><g clipPath={`url(#${id}-nursery-water-boundary)`}><ellipse cx="286" cy={surface} rx={4 + Math.sin(progress * Math.PI) * 9} ry="2.5" fill="none" stroke="#d7ffe6" strokeOpacity=".7"/></g></g> : null}
      <text x="112" y="280" textAnchor="middle" className="entry-watering-object-label">2 seedlings</text>
      <text x="296" y="280" textAnchor="middle" className="entry-watering-object-label">The measured batch</text>
    </svg>
    <figcaption className="entry-watering-result">
      <p>Machine dispenses<strong>{replaying ? 'Water rising…' : <>{water} <small>{water === 1 ? 'measure' : 'measures'}</small></>}</strong></p>
      <p>Your mark stays at 6<strong>{replaying ? 'Closing the gap…' : <>{missing} <small>still missing</small></>}</strong></p>
    </figcaption>
  </figure>;
}
