import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { songById } from '../content/catalog.ts';
import { Sky } from '../site/kit/parts.tsx';
import { dawnAt, songClock } from '../site/kit/night.ts';
import { BACKSTAGE, EXHIBITS, MENU, ROOMS, exhibitAt, exhibitHref, nameAt, type Exhibit } from './copy/backstage.ts';
import { prefetchRoom } from './room-loaders.ts';
import type { Route, Section } from './routing.ts';

/**
 * The bar under the site's header: where you are backstage ("Backstage · The wish machine") and the way to
 * every other exhibit. It scrolls away with the page; the header above it stays.
 */
export function BackstageBar({ route }: { route: Route }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const here = route.section === 'home' && route.id !== 'try' ? null : nameAt(route.section, route.id);
  useEffect(() => {
    const close = () => setOpen(false);
    addEventListener('hashchange', close);
    return () => removeEventListener('hashchange', close);
  }, []);
  return <>
    <nav className="bs-bar" aria-label={BACKSTAGE.barLabel}>
      <p className="bs-bar-where">
        <a className="bs-bar-home" href="#/" aria-label={BACKSTAGE.home} aria-current={here ? undefined : 'page'}>{BACKSTAGE.name}</a>
        {here && <span className="bs-bar-here" aria-current="page">{here}</span>}
      </p>
      <button ref={button} type="button" className="k-btn k-btn-ghost k-btn-small bs-bar-all" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {BACKSTAGE.allExhibits}
      </button>
    </nav>
    {open && <ExhibitsMenu route={route} onClose={() => { setOpen(false); button.current?.focus({ preventScroll: true }); }} />}
  </>;
}

/** "No. 03 · From Grown, Not Crafted: nobody writes an AI's rules by hand. Try teaching one." */
export function ExhibitFrom({ exhibit }: { exhibit: Exhibit }) {
  const song = songById(exhibit.song);
  if (!song) return null;
  return <p className="bs-from">
    <span className="bs-from-no" aria-hidden="true">{BACKSTAGE.songNo(song.n)}</span>
    <span>{BACKSTAGE.from} <a href={`/#/song/${song.id}/show`} aria-label={`${song.title}: ${BACKSTAGE.watch(song.title)}`}><cite>{song.title}</cite></a>: {exhibit.line}</span>
  </p>;
}

/** --dawn for a route: an exhibit's sky sits at its song's hour, the start page just after midnight */
export function dawnFor(section: Section, id?: string): number {
  const exhibit = exhibitAt(section, id);
  if (!exhibit || (section === 'home' && id !== 'try')) return 0.04;
  return Math.min(0.62, dawnAt(songClock(exhibit.song)) * 0.7);
}

const OTHER_ROOMS: Section[] = ['objections', 'guide', 'journey', 'progress', 'notebook', 'sources'];

/** Backstage's programme over the night sky: every exhibit at its song's hour, then the other rooms. A modal. */
function ExhibitsMenu({ route, onClose }: { route: Route; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const current = exhibitAt(route.section, route.id);
  useEffect(() => {
    const el = box.current;
    el?.querySelector<HTMLElement>('.k-menu-close')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !el) return;
      const f = [...el.querySelectorAll<HTMLElement>('a[href], button')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    addEventListener('keydown', key);
    document.documentElement.classList.add('bs-menu-open');
    return () => { removeEventListener('keydown', key); document.documentElement.classList.remove('bs-menu-open'); };
  }, [onClose]);
  return <div ref={box} className="k-menu bs-menu" role="dialog" aria-modal="true" aria-label={MENU.label} style={{ '--dawn': current ? dawnFor(current.section, current.id) : 0.06 } as CSSProperties}>
    <Sky />
    <div className="k-menu-top">
      <p className="bs-menu-name">{BACKSTAGE.name}</p>
      <button className="k-menu-close" onClick={onClose}>{MENU.close}<span aria-hidden="true" className="k-menu-x" /></button>
    </div>
    <div className="k-menu-body bs-menu-body">
      <h2 className="bs-menu-title">{MENU.title}</h2>
      <p className="bs-menu-line">{MENU.line}</p>
      <ol className="bs-menu-list">
        {EXHIBITS.map((e, i) => {
          const song = songById(e.song)!;
          const here = current === e;
          return <li key={exhibitHref(e)} style={{ '--i': i } as CSSProperties}>
            <a href={exhibitHref(e)} aria-current={here ? 'page' : undefined} onClick={onClose} onFocus={() => prefetchRoom(e.section)} onPointerEnter={() => prefetchRoom(e.section)}>
              <span className="bs-menu-hour">{songClock(e.song)}</span>
              <span className="bs-menu-name-t">{e.name}</span>
              <span className="bs-menu-song"><span className="bs-menu-no">{BACKSTAGE.songNo(song.n)}</span> <cite>{song.title}</cite> · {e.doing}</span>
            </a>
          </li>;
        })}
      </ol>
      <h3 className="bs-menu-more-title">{MENU.more}</h3>
      <ul className="bs-menu-more">
        {OTHER_ROOMS.map(section => <li key={section}>
          <a href={`#/${section}`} aria-current={route.section === section ? 'page' : undefined} onClick={onClose} onFocus={() => prefetchRoom(section)} onPointerEnter={() => prefetchRoom(section)}>
            <span>{ROOMS[section]!.name}</span><span>{ROOMS[section]!.doing}</span>
          </a>
        </li>)}
      </ul>
    </div>
  </div>;
}
