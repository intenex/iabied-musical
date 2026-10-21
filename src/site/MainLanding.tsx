import { useId, useState, type CSSProperties } from 'react';
import { SONGS } from '../content/catalog.ts';
import './main-landing.css';

const doors = [
  { id: 'feel', eyebrow: '01 · The story', title: 'Feel the question.', label: 'The musical', detail: 'A theatrical journey through nonhuman minds, possible futures, and the choices still ours to make.', action: 'Take your seat', href: '#/show', tag: 'Songs · scenes · a continuous show', color: '#e9b66e' },
  { id: 'play', eyebrow: '02 · The playground', title: 'Put your hands on it.', label: 'Try an experiment', detail: 'Give a machine a goal. Change what it can see. Discover where your expectations and its rules part ways.', action: 'Play the Wish Machine', href: '/explore/#/wish', tag: 'Playable ideas · no background needed', color: '#8cddcd' },
  { id: 'question', eyebrow: '03 · Your own path', title: 'Follow the loose thread.', label: 'Learn at your pace', detail: 'Start with one neuron or your strongest doubt. Follow a guided trail into the mechanisms, arguments, and original research.', action: 'Find your learning trail', href: '/explore/#/journey', tag: 'Small first steps · room to go deeper', color: '#aebdff' },
] as const;

function WorldStage({ selected, onPreview }: { selected: number; onPreview: (index: number) => void }) {
  const uid = useId().replace(/:/g, '');
  const color = doors[selected].color;
  return <svg className="ml-world" viewBox="0 0 680 570" aria-label="Three entrances to the experience">
    <defs>
      <radialGradient id={`${uid}-aura`}><stop stopColor={color} stopOpacity=".17" /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>
      <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
      <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#283040" /><stop offset="1" stopColor="#0b111e" /></linearGradient>
      <pattern id={`${uid}-dots`} width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".75" fill="#a5b0c4" opacity=".25" /></pattern>
    </defs>
    <rect width="680" height="570" fill={`url(#${uid}-dots)`} />
    <circle cx="340" cy="280" r="278" fill={`url(#${uid}-aura)`} />
    <g fill="none" stroke="#697387" opacity=".42"><circle cx="340" cy="277" r="248" strokeDasharray="2 12" /><path d="M45 270H635M340 18V536" strokeDasharray="4 11" /><path d="M110 394Q340 518 570 394M84 418Q340 568 596 418" /></g>
    <ellipse cx="340" cy="414" rx="242" ry="88" fill={`url(#${uid}-floor)`} stroke="#687283" strokeWidth="1.5" />
    <ellipse cx="340" cy="410" rx="219" ry="72" fill="none" stroke="#a9b4c7" strokeOpacity=".3" />
    <path d="M340 42L136 420Q340 480 544 420Z" fill={`url(#${uid}-beam)`} />
    <g stroke={color} fill="none"><path d="M110 224Q340 27 570 224" strokeWidth="1.5" opacity=".5" /><path d="M133 225Q340 66 547 225" strokeDasharray="2 6" opacity=".6" /></g>
    {[{ x: 170, y: 245 }, { x: 340, y: 202 }, { x: 510, y: 245 }].map(({ x, y }, index) => <a className={`ml-portal ${selected === index ? 'is-selected' : ''}`} key={index} href={doors[index].href} aria-label={`Enter ${doors[index].label}: ${doors[index].action}`} onFocus={() => onPreview(index)} onPointerEnter={() => onPreview(index)} style={{ opacity: selected === index ? 1 : .65 }}>
      <rect className="ml-portal-target" x={x - 67} y={y - 38} width="134" height="220" rx="60" fill="transparent" />
      <ellipse cx={x} cy={y + 167} rx="66" ry="23" fill={doors[index].color} opacity={selected === index ? .2 : .06} />
      <path d={`M${x - 57} ${y + 160}V${y + 10}Q${x} ${y - 53} ${x + 57} ${y + 10}V${y + 160}`} fill="#0b121e" stroke={doors[index].color} strokeWidth={selected === index ? 2 : 1} />
      <path d={`M${x - 46} ${y + 155}V${y + 15}Q${x} ${y - 35} ${x + 46} ${y + 15}V${y + 155}`} fill="none" stroke={doors[index].color} opacity=".3" />
      {index === 0 ? <g fill="none" stroke={doors[index].color} strokeWidth="2"><path d={`M${x - 22} ${y + 49}V${y + 111}M${x + 20} ${y + 37}V${y + 99}M${x - 22} ${y + 49}L${x + 20} ${y + 37}`} /><ellipse cx={x - 30} cy={y + 112} rx="8" ry="5" fill={doors[index].color} /><ellipse cx={x + 12} cy={y + 100} rx="8" ry="5" fill={doors[index].color} /></g> : index === 1 ? <g fill="none" stroke={doors[index].color}><ellipse cx={x} cy={y + 80} rx="35" ry="16" transform={`rotate(-45 ${x} ${y + 80})`} /><ellipse cx={x} cy={y + 80} rx="35" ry="16" transform={`rotate(45 ${x} ${y + 80})`} /><circle cx={x} cy={y + 80} r="8" fill={doors[index].color} /><circle cx={x + 23} cy={y + 57} r="5" fill={doors[index].color} /></g> : <g fill="none" stroke={doors[index].color} strokeWidth="1.5"><path d={`M${x - 29} ${y + 59}L${x} ${y + 44}L${x + 27} ${y + 73}L${x + 10} ${y + 105}L${x - 23} ${y + 98}Z M${x} ${y + 44}L${x + 10} ${y + 105}M${x - 29} ${y + 59}L${x + 27} ${y + 73}M${x - 23} ${y + 98}L${x + 27} ${y + 73}`} />{[[-29, 59], [0, 44], [27, 73], [10, 105], [-23, 98]].map(([dx, dy]) => <circle key={dx} cx={x + dx} cy={y + dy} r="5" fill={doors[index].color} />)}</g>}
      <text x={x} y={y + 143} textAnchor="middle" fill={doors[index].color} fontFamily="monospace" fontSize="11" letterSpacing="3">0{index + 1}</text>
    </a>)}
    <g fill={color}><circle cx="340" cy="43" r="5" /><circle cx="340" cy="43" r="12" fill="none" stroke={color} strokeOpacity=".5" />{Array.from({ length: 14 }, (_, i) => <circle key={i} cx={75 + (i * 137) % 530} cy={65 + (i * 73) % 390} r={i % 3 ? 1.2 : 2} opacity=".65" />)}</g>
    <text x="340" y="538" textAnchor="middle" fill="#9da8bb" fontFamily="monospace" fontSize="10" letterSpacing="3">THREE WAYS IN · YOUR CONCLUSIONS ARE YOURS</text>
  </svg>;
}

export function MainLanding() {
  const [selected, setSelected] = useState(0);
  const door = doors[selected];
  return <main className="ml-landing" aria-labelledby="ml-title">
    <div className="ml-shell">
      <div className="ml-edition"><span>A musical about the future of intelligence</span><span>{SONGS.length} songs · A world of questions</span></div>
      <section className="ml-hero">
        <div className="ml-title-block">
          <p className="ml-kicker">Come for the music.<br />Stay for the question.</p>
          <h1 id="ml-title">If anyone<br />builds it,<br /><em>everyone</em><br />dies<span className="ml-period">.</span></h1>
          <p className="ml-intro">An extraordinary claim deserves more than a chorus. Experience the story. Play with the ideas. Decide what you think.</p>
          <a className="ml-primary" href="#/show"><span aria-hidden="true">▶</span> Watch the musical <span aria-hidden="true">↗</span></a>
          <div className="ml-quick-paths"><a href="/explore/#/wish">Play an idea ↗</a><a href="/explore/#/journey">Find a learning trail ↗</a></div>
          <p className="ml-credit">Inspired by the book <i>If Anyone Builds It, Everyone Dies.</i><br /><a href="/explore/#/sources">About the book and this adaptation →</a></p>
        </div>
        <div className="ml-interactive" style={{ '--door-color': door.color } as CSSProperties}>
          <WorldStage selected={selected} onPreview={setSelected} />
          <nav className="ml-door-switch" aria-label="Choose your way into the experience">{doors.map((entry, i) => <a key={entry.id} href={entry.href} onFocus={() => setSelected(i)} onPointerEnter={() => setSelected(i)} className={selected === i ? 'is-previewed' : ''}><span>0{i + 1} <b aria-hidden="true">↗</b></span>{entry.label}</a>)}</nav>
          <div className="ml-door-description" aria-live="polite"><span className="ml-kicker">{door.eyebrow}</span><h2>{door.title}</h2><p>{door.detail}</p><a href={door.href}>{door.action} <span aria-hidden="true">↗</span></a><small>{door.tag}</small></div>
        </div>
      </section>
      <section className="ml-invitation" aria-labelledby="ml-invitation-title"><div><p className="ml-kicker">Bring your curiosity. Keep your skepticism.</p><h2 id="ml-invitation-title">You don’t have to arrive<br /><em>with an answer.</em></h2></div><div className="ml-invitation-links"><a href="/explore/#/learn"><span>How does a neural network learn?</span><small>Build one and see ↗</small></a><a href="/explore/#/objections"><span>What if the argument is wrong?</span><small>Start with your strongest doubt ↗</small></a><a href="/explore/#/research"><span>What have researchers actually found?</span><small>Inspect the evidence ↗</small></a></div></section>
      <footer className="ml-footer"><span>No background required. No required conclusion.</span><a href="/explore/#/journey">Find a place to begin →</a></footer>
    </div>
  </main>;
}
