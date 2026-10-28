import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { songById } from '../../content/catalog.ts';
import { DEEPER, DOORS, NAV, type Door } from '../copy/nav.ts';
import { SITE } from '../copy/site.ts';
import { indexOfItem, ORDER, readPos } from '../ShowData.tsx';
import type { Route } from '../state.ts';
import { dawnAt, itemClock, SCENES } from './night.ts';
import { Sky } from './parts.tsx';
import './header.css';

/** which door a route sits behind */
export function doorOf(r: Route): Door | null {
  if (r.view === 'show') return 'show';
  if (r.view === 'songs' || r.view === 'theater') return 'songs';
  if (r.view === 'doubt' || r.view === 'map') return 'argument';
  if (r.view === 'act') return 'now';
  return null;
}

/** the page scrollers whose movement turns the header solid (the homepage has its own rule in home.css) */
const SCROLLERS = '.k-page, .doubt, .actpage';

/**
 * The site's header: the wordmark, four doors and "Go deeper", and on a phone a Menu button that opens the
 * programme over the night sky. Transparent at the top of a page, blurred with a hairline once it scrolls;
 * the Show fades it while a film plays (show.css). `extra` sits at the right (the Sources fold on song pages).
 * Outside the musical's app (Go deeper's exhibits at /explore/), pass `current` for the lit door and
 * `base="/"` so the doors lead back into the musical; the page itself may scroll the document.
 */
export function Header({ route, current, base = '', extra }: { route?: Route; current?: Door | 'deeper'; base?: string; extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const door = current ?? (route ? doorOf(route) : null);

  useEffect(() => {
    const on = (e: Event) => {
      const t = e.target;
      if (t instanceof Element && t.matches(SCROLLERS)) setScrolled(t.scrollTop > 24);
      else if (t === document) setScrolled(scrollY > 24);
    };
    document.addEventListener('scroll', on, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', on, { capture: true });
  }, []);
  useEffect(() => setScrolled(false), [route?.view]);
  useEffect(() => {
    const close = () => setOpen(false);
    addEventListener('hashchange', close);
    return () => removeEventListener('hashchange', close);
  }, []);

  return (
    <>
      <header className={'topbar k-head' + (scrolled ? ' is-scrolled' : '')}>
        <a className="k-mark" href={base + '#/'} aria-label={NAV.homeLabel}>
          <span className="k-mark-title">{SITE.markTitle}</span>
          <span className="k-mark-sub">{SITE.markSub}</span>
        </a>
        <nav className="k-nav" aria-label={NAV.navLabel}>
          {DOORS.map((d) => (
            <a key={d.id} href={base + d.href} aria-current={door === d.id ? 'page' : undefined}>{d.label}</a>
          ))}
          {door === 'deeper'
            ? <a className="k-nav-out" href={DEEPER.href} aria-current="page">{DEEPER.label}</a>
            : <a className="k-nav-out" href={DEEPER.href}>{DEEPER.label}<span aria-hidden="true"> ↗</span></a>}
        </nav>
        {extra}
        <button ref={menuBtn} className="k-menu-btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <span className="k-menu-lines" aria-hidden="true"><i /><i /></span>
          {NAV.menu}
        </button>
      </header>
      {open && <Menu door={door} base={base} onClose={() => { setOpen(false); menuBtn.current?.focus({ preventScroll: true }); }} />}
    </>
  );
}

const ROMAN = ['I', 'II', 'III', 'IV'];

/** where a saved place in the show is: "No. 07, Hopes and Copes" and its story hour */
function savedPlace(): { what: string; clock: string } | null {
  const p = readPos();
  const it = p ? ORDER[indexOfItem(p.id)] : undefined;
  if (!p || !it || (indexOfItem(p.id) === 0 && p.t < 10)) return null;
  const what = it.kind === 'song' ? `No. ${String(songById(it.id)?.n ?? 0).padStart(2, '0')}, ${songById(it.id)?.title ?? ''}` : it.kind === 'break' ? 'the intermission' : (SCENES[it.id]?.title ?? it.title);
  return { what, clock: itemClock(it) };
}

/** The programme over the night sky (phones and narrow windows). A modal dialog: focus stays inside, Esc closes. */
function Menu({ door, base, onClose }: { door: Door | 'deeper' | null; base: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [place] = useState(savedPlace);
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
    return () => removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div ref={box} className="k-menu" role="dialog" aria-modal="true" aria-label={NAV.menuLabel}
      style={{ '--dawn': place ? dawnAt(place.clock) * 0.9 : 0.04 } as CSSProperties}>
      <Sky />
      <div className="k-menu-top">
        <a className="k-mark" href={base + '#/'} aria-label={NAV.homeLabel} onClick={onClose}>
          <span className="k-mark-title">{SITE.markTitle}</span>
          <span className="k-mark-sub">{SITE.markSub}</span>
        </a>
        <button className="k-menu-close" onClick={onClose}>{NAV.close}<span aria-hidden="true" className="k-menu-x" /></button>
      </div>
      <div className="k-menu-body">
        <p className="k-kicker">{NAV.menuKicker}</p>
        <ol className="k-menu-doors">
          {DOORS.map((d, i) => (
            <li key={d.id} style={{ '--i': i } as CSSProperties}>
              <a href={base + d.href} aria-current={door === d.id ? 'page' : undefined} onClick={onClose}>
                <span className="k-menu-n" aria-hidden="true">{ROMAN[i]}</span>
                <span className="k-menu-t">{d.label}</span>
                <span className="k-menu-d">{d.line}</span>
              </a>
            </li>
          ))}
        </ol>
        {place && (
          <a className="k-menu-resume" href={base + '#/show'} onClick={onClose}>
            <span className="k-kicker">{NAV.resumeKicker}</span>
            <span className="k-menu-resume-t">{NAV.resume(place.what)}</span>
            <span className="k-menu-resume-c">{NAV.resumeAt(place.clock)}</span>
          </a>
        )}
        <ul className="k-menu-more" aria-label={NAV.more}>
          <li><a href={DEEPER.href} aria-current={door === 'deeper' ? 'page' : undefined} onClick={onClose}><span>{DEEPER.label}{door !== 'deeper' && <span aria-hidden="true"> ↗</span>}</span><span>{DEEPER.line}</span></a></li>
          <li><a href={base + '#/map'} onClick={onClose}><span>{NAV.mapLabel}</span><span>{NAV.mapLine}</span></a></li>
        </ul>
        <p className="k-menu-credit">{SITE.credit}</p>
      </div>
    </div>
  );
}
