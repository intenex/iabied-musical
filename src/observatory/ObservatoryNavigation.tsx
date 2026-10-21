import { useEffect, useRef } from 'react';
import type { Section } from './routing.ts';
import './observatory-navigation.css';

const mainLinks = [
  ['home', 'Explore'], ['journey', 'Find a path'], ['learn', 'Learn AI'],
  ['research', 'Research'], ['map', 'The argument'], ['objections', 'Your doubts'],
  ['guide', 'Dialogue'], ['progress', 'Your learning'], ['notebook', 'Field notes'],
] as const;
const roomGroups: { title: string; rooms: [Section, string, string][] }[] = [
  { title: 'Learn and explore', rooms: [
    ['home', 'The Observatory', 'Start with a small experiment'],
    ['journey', 'Find a path', 'Follow a question through five stops'],
    ['learn', 'Neural Workshop', 'Build, train, and inspect a model'],
    ['research', 'Research', 'Open the evidence and its limits'],
  ] },
  { title: 'Play and test', rooms: [
    ['wish', 'Wish Machine', 'What did your objective leave out?'],
    ['mirror', 'Training Mirror', 'Which clue did the system learn?'],
    ['deployment', 'Decision Room', 'Choose safeguards and test a deployment'],
    ['treaty', 'Treaty Table', 'Change incentives between two labs'],
  ] },
  { title: 'Question and reflect', rooms: [
    ['map', 'Argument Atlas', 'Inspect the premises and connections'],
    ['objections', 'Your doubts', 'Take the strongest objections seriously'],
    ['court', 'Court of Possible Futures', 'Put the premises on your board'],
    ['future', 'A Letter from Tomorrow', 'Explore the future you want'],
  ] },
  { title: 'Keep going', rooms: [
    ['guide', 'Dialogue', 'Ask a question in your own words'],
    ['progress', 'Your learning', 'Practice and inspect your local record'],
    ['notebook', 'Field notes', 'Keep, export, or erase private notes'],
    ['sources', 'Sources and method', 'See where the material comes from'],
  ] },
];
const href = (section: Section) => section === 'home' ? '#/' : `#/${section}`;

export function ObservatoryNavigation({ section, routeId }: { section: Section; routeId?: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const current = roomGroups.flatMap(group => group.rooms).find(room => room[0] === section)?.[1] ?? 'The Observatory';
  useEffect(() => { if (menu.current) menu.current.open = false; }, [section, routeId]);
  function followRoom() {
    if (menu.current) menu.current.open = false;
    requestAnimationFrame(() => {
      document.getElementById('ob-main')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }
  return <>
    <nav className="ob-nav" aria-label="Explore the Observatory">
      {mainLinks.map(([id, label]) => <a key={id} href={href(id)} aria-current={section === id ? 'page' : undefined}>{label}</a>)}
    </nav>
    <details className="ob-room-menu" ref={menu} onKeyDown={event => {
      if (event.key === 'Escape' && menu.current?.open) {
        event.preventDefault(); event.stopPropagation(); menu.current.open = false; trigger.current?.focus();
      }
    }}>
      <summary ref={trigger}><span className="ob-room-current">{current}</span><span className="ob-room-menu-label">All rooms <span aria-hidden="true">+</span></span></summary>
      <nav aria-label="All Observatory rooms" className="ob-room-menu-grid">
        {roomGroups.map(group => <section key={group.title}><h2>{group.title}</h2><ul>{group.rooms.map(([id, label, description]) => <li key={id}><a href={href(id)} aria-current={section === id ? 'page' : undefined} onClick={followRoom}><span>{label}<i aria-hidden="true">{section === id ? '●' : '↗'}</i></span><small>{description}</small></a></li>)}</ul></section>)}
      </nav>
      <a className="ob-room-menu-musical" href="/#/show">Enter the musical <span aria-hidden="true">↗</span></a>
    </details>
  </>;
}
