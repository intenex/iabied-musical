import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { songById } from '../content/catalog.ts';
import { songClock } from '../site/kit/night.ts';
import { SameAnswerExperiment } from './SameAnswerExperiment.tsx';
import { ExhibitFrom } from './BackstageBar.tsx';
import { BACKSTAGE, EXHIBITS, HOME, ROOMS, exhibitAt, exhibitHref, type Exhibit } from './copy/backstage.ts';
import { prefetchRoom } from './room-loaders.ts';
import type { Section } from './routing.ts';
import './backstage-home.css';

// the thirty-second versions load only when someone opens one
const HomeRouteIllustration = lazy(() => import('./HomeRouteIllustration.tsx').then(m => ({ default: m.HomeRouteIllustration })));

const FIRST = exhibitAt('home', 'try')!;
const PROGRAMME = EXHIBITS.filter(e => e !== FIRST);
const ALSO: Section[] = ['objections', 'guide', 'journey', 'progress', 'notebook', 'sources'];

/**
 * Backstage's start page: the promise and the first exhibit to try at once (two minutes), then every exhibit
 * in the order of the night, each under its song and its hour, with a small version you can open in place.
 */
export function ObservatoryHome({ startAtExperiment = false }: { startAtExperiment?: boolean }) {
  const firstExperiment = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!startAtExperiment) return;
    // Let the route's own scroll reset finish before honoring this explicit entry.
    const frame = requestAnimationFrame(() => {
      firstExperiment.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      firstExperiment.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [startAtExperiment]);

  return <div className="bs-home">
    <section className="bs-hero" aria-labelledby="bs-title">
      <div className="bs-hero-copy">
        <h1 id="bs-title">{HOME.title} <em>{HOME.titleEm}</em></h1>
        <p className="bs-lede">{HOME.lede}</p>
        <p className="bs-facts">{HOME.facts}</p>
        <div className="bs-start">
          <p className="bs-start-kicker">{HOME.startKicker}</p>
          <h2>{HOME.startTitle} <em>{HOME.startTitleEm}</em></h2>
          <ExhibitFrom exhibit={FIRST} />
          <a className="bs-start-all" href="#bs-exhibits" onClick={event => {
            event.preventDefault();
            const list = document.getElementById('bs-exhibits');
            list?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
            list?.focus({ preventScroll: true });
          }}>{HOME.toAll}</a>
        </div>
      </div>
      <section ref={firstExperiment} className="bs-first" id="oh-first-experiment" aria-label={FIRST.name} tabIndex={-1}>
        <SameAnswerExperiment />
      </section>
    </section>

    <section className="bs-programme" id="bs-exhibits" aria-labelledby="bs-programme-title" tabIndex={-1}>
      <header className="bs-programme-head">
        <h2 id="bs-programme-title">{HOME.programmeTitle}</h2>
        <p>{HOME.programmeLine}</p>
      </header>
      <ol className="bs-programme-list">
        {PROGRAMME.map(e => <ProgrammeRow key={exhibitHref(e)} exhibit={e} />)}
      </ol>
    </section>

    <section className="bs-also" aria-labelledby="bs-also-title">
      <h2 id="bs-also-title">{HOME.alsoTitle}</h2>
      <ul>
        {ALSO.map(section => <li key={section}><a href={`#/${section}`}><span>{ROOMS[section]!.name}</span><span>{ROOMS[section]!.doing}</span></a></li>)}
      </ul>
    </section>
  </div>;
}

/** One exhibit on the programme: its song and hour, its name, the line, and (for some) a small version to try in place. */
function ProgrammeRow({ exhibit }: { exhibit: Exhibit }) {
  const song = songById(exhibit.song)!;
  const [open, setOpen] = useState(false);
  const href = exhibitHref(exhibit);
  const id = `bs-try-${exhibit.section}`;
  return <li className="bs-row">
    <a className="bs-row-link" href={href} onPointerEnter={() => prefetchRoom(exhibit.section)} onFocus={() => prefetchRoom(exhibit.section)}>
      <span className="bs-row-meta"><span className="bs-row-hour">{songClock(song.id)}</span><span className="bs-row-no">{BACKSTAGE.songNo(song.n)}</span> <cite>{song.title}</cite></span>
      <span className="bs-row-name">{exhibit.name}</span>
      <span className="bs-row-line">{exhibit.line.charAt(0).toUpperCase() + exhibit.line.slice(1)}</span>
      <span className="bs-row-open" aria-hidden="true">{HOME.open}</span>
    </a>
    {exhibit.preview && <>
      <button type="button" className="bs-row-try" aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}>{open ? HOME.tryHereClose : HOME.tryHere}</button>
      {open && <div className="bs-row-preview" id={id}>
        <Suspense fallback={<div className="bs-row-preview-wait" aria-hidden="true" />}><HomeRouteIllustration kind={exhibit.preview} /></Suspense>
      </div>}
    </>}
  </li>;
}
