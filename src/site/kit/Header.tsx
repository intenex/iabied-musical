import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { songById } from '../../content/catalog.ts';
import { DEEPER, DOORS, LANG_UI, NAV, type Door } from '../copy/nav.ts';
import { PLAYER } from '../copy/show.ts';
import { SITE } from '../copy/site.ts';
import { chooseLang } from '../copy/i18n.ts';
import { LangMenu, LangSwitch, useLang } from '../LangSwitch.tsx';
import { indexOfItem, ORDER, readPos, sceneTitle } from '../ShowData.tsx';
import type { Route } from '../state.ts';
import { dawnAt, itemClock } from './night.ts';
import { Sky } from './parts.tsx';
import './header.css';

/** which door a route sits behind */
export function doorOf(r: Route): Door | null {
  if (r.view === 'show') return 'show';
  if (r.view === 'songs' || r.view === 'theater') return 'songs';
  if (r.view === 'doubt') return 'argument';
  if (r.view === 'act') return 'now';
  return null;
}

/**
 * The site's header: the wordmark, four doors and "Go deeper" (Backstage), and on a phone a Menu button that opens the
 * programme over the night sky. Transparent at the top of a page, blurred with a hairline once it scrolls;
 * the Show fades it while a film plays (show.css). `extra` sits at the right (the Sources fold on song pages).
 * Outside the musical's app (Backstage's exhibits at /explore/), pass `current` for the lit door; the doors are
 * real paths, so they lead back into the musical from anywhere.
 */
export function Header({ route, current, extra }: { route?: Route; current?: Door | 'deeper'; extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const door = current ?? (route ? doorOf(route) : null);

  // solid once the page has moved (the homepage has its own rule in home.css)
  useEffect(() => {
    const on = () => setScrolled(scrollY > 24);
    on();
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  useEffect(() => setScrolled(scrollY > 24), [route]);
  useEffect(() => {
    const close = () => setOpen(false);
    addEventListener('hashchange', close);
    addEventListener('routechange', close);
    return () => { removeEventListener('hashchange', close); removeEventListener('routechange', close); };
  }, []);

  return (
    <>
      <header className={'topbar k-head' + (scrolled ? ' is-scrolled' : '') + (extra ? ' k-head-extra' : '')}>
        <a className="k-mark" href="/" aria-label={NAV.homeLabel}>
          <span className="k-mark-title">{SITE.markTitle}</span>
          <span className="k-mark-sub">{SITE.markSub}</span>
        </a>
        <nav className="k-nav" aria-label={NAV.navLabel}>
          {DOORS.map((d) => (
            <a key={d.id} href={d.href} aria-current={door === d.id ? 'page' : undefined}>{d.label}</a>
          ))}
          <a className="k-nav-out" href={DEEPER.href} aria-current={door === 'deeper' ? 'page' : undefined}>{DEEPER.label}</a>
        </nav>
        {extra}
        {/* the site's language (inside the musical's app; Backstage's exhibits are English) */}
        {route && <LangMenu />}
        <button ref={menuBtn} className="k-menu-btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <span className="k-menu-lines" aria-hidden="true"><i /><i /></span>
          <span className="k-menu-word">{NAV.menu}</span>
        </button>
      </header>
      {open && <Menu door={door} inApp={!!route} onClose={() => { setOpen(false); menuBtn.current?.focus({ preventScroll: true }); }} />}
    </>
  );
}

const ROMAN = ['I', 'II', 'III', 'IV'];

/** where a saved place in the show is: "No. 07, Hopes and Copes" and its story hour (as shown, and as the clock reads) */
function savedPlace(): { what: string; clock: string; at: string } | null {
  const p = readPos();
  const it = p ? ORDER[indexOfItem(p.id)] : undefined;
  if (!p || !it || (indexOfItem(p.id) === 0 && p.t < 10)) return null;
  const what = it.kind === 'song' ? PLAYER.placeSong(String(songById(it.id)?.n ?? 0).padStart(2, '0'), songById(it.id)?.title ?? '') : it.kind === 'break' ? PLAYER.placeBreak : sceneTitle(it.id, it.title);
  return { what, clock: SITE.clock(itemClock(it)), at: itemClock(it) };
}

/** The programme over the night sky (phones and narrow windows). A modal dialog: focus stays inside, Esc closes. */
function Menu({ door, inApp, onClose }: { door: Door | 'deeper' | null; inApp: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [place] = useState(savedPlace);
  const lang = useLang();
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
      style={{ '--dawn': place ? dawnAt(place.at) * 0.9 : 0.04 } as CSSProperties}>
      <Sky />
      <div className="k-menu-top">
        <a className="k-mark" href="/" aria-label={NAV.homeLabel} onClick={onClose}>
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
              <a href={d.href} aria-current={door === d.id ? 'page' : undefined} onClick={onClose}>
                <span className="k-menu-n" aria-hidden="true">{ROMAN[i]}</span>
                <span className="k-menu-t">{d.label}</span>
                <span className="k-menu-d">{d.line}</span>
              </a>
            </li>
          ))}
        </ol>
        {place && (
          <a className="k-menu-resume" href="/show" onClick={onClose}>
            <span className="k-kicker">{NAV.resumeKicker}</span>
            <span className="k-menu-resume-t">{NAV.resume(place.what)}</span>
            <span className="k-menu-resume-c">{NAV.resumeAt(place.clock)}</span>
          </a>
        )}
        {inApp && (
          <div className="k-menu-langs">
            <p className="k-kicker">{LANG_UI.label}</p>
            <LangSwitch value={lang} onChange={(id) => void chooseLang(id)} available label={LANG_UI.label} />
          </div>
        )}
        <ul className="k-menu-more" aria-label={NAV.more}>
          <li><a href={DEEPER.href} aria-current={door === 'deeper' ? 'page' : undefined} onClick={onClose}><span>{DEEPER.label}</span><span>{DEEPER.line}</span></a></li>
          <li><a href="/map" onClick={onClose}><span>{NAV.mapLabel}</span><span>{NAV.mapLine}</span></a></li>
          <li><a href="/credits" onClick={onClose}><span>{NAV.creditsLabel}</span><span>{NAV.creditsLine}</span></a></li>
        </ul>
        <p className="k-menu-credit">{SITE.credit}</p>
      </div>
    </div>
  );
}
