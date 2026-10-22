type NeuronRoomResultProps = {daylight:number;presence:number;output:number;active:boolean};

/** The trace keeps its actual consequence nearby; this preview uses the full calculation. */
export function NeuronRoomResult({daylight,presence,output,active}:NeuronRoomResultProps){
  const percent=Math.round(output*100);
  return <figure className="nn-trace-result" data-active={active} data-output={output}>
    <svg viewBox="0 0 180 100" role="img" aria-label={`The same room. Daylight ${Math.round(daylight*100)} percent. ${presence?'Someone is here':'The room is empty'}. Lamp brightness ${percent} percent.`}>
      <path d="M0 0H180V83H0Z" fill="#142334"/><path d="M0 83H180V100H0Z" fill="#080f19"/>
      <path d="M0 0H180V83H0Z" fill="#c6e4f0" opacity={daylight*.22}/>
      <path d="M12 19H53V64H12Z" fill="#071120" stroke="#577a90" strokeWidth="3"/>
      <path d="M14 21H51V62H14Z" fill="#c0e9f3" opacity={.08+daylight*.92}/>
      <circle cx="42" cy="30" r="5" fill="#ffe8a5" opacity={daylight}/>
      <path d="M33 20V63M13 43H52" stroke="#53758a" strokeWidth="2"/>
      <path d="M53 64L82 83H12V64" fill="#d3e6ed" opacity={daylight*.16}/>
      <g className="nn-trace-lamp-glow" opacity={output}>
        <ellipse cx="133" cy="62" rx="39" ry="32" fill="#ffe0a0" opacity=".09"/>
        <ellipse cx="133" cy="65" rx="29" ry="25" fill="#ffe0a0" opacity=".1"/>
        <path d="M117 38H149L165 83H101Z" fill="#ffe0a0" opacity=".32"/>
        <ellipse cx="133" cy="83" rx="32" ry="5" fill="#ffdf96" opacity=".28"/>
      </g>
      <path d="M133 0V24" stroke="#8ba1ac" strokeWidth="2"/>
      <path d="M123 24H143L151 38H115Z" fill="#c5c0a5" stroke="#ddd9bb"/>
      <ellipse cx="133" cy="38" rx="17" ry="2.5" fill="#ffe3a3" opacity={.12+output*.88}/>
      <path d="M110 81H162V85H110Z" fill="#74766c"/><path d="M116 85V99M156 85V99" stroke="#555e66" strokeWidth="2"/>
      <g opacity={presence}>
        <circle cx="81" cy="53" r="6" fill="#a8c8d5"/>
        <path d="M76 62Q81 59 86 62L90 76H72Z" fill="#659fba"/>
        <path d="M76 75L74 87M86 75L88 87" stroke="#92b5c5" strokeWidth="3.5" strokeLinecap="round"/>
      </g>
    </svg>
    <figcaption><span>The same room</span><strong><output aria-label="Trace lamp brightness">{percent}%</output> lamp brightness</strong><small>{active?'This is the light the calculation sets.':'Result preview · uses all four steps.'}</small></figcaption>
  </figure>;
}
