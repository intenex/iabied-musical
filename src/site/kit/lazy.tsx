import { Component, lazy, type ComponentType, type ReactNode } from 'react';
import { LOAD_ERROR } from '../copy/site.ts';
import { Sky } from './parts.tsx';

/**
 * Pages that load when they're opened (App.tsx), and what happens when one can't.
 *
 * A deploy replaces every hashed file, so a visitor still holding the old page asks for chunks that no longer exist
 * (Vercel answers 404). When a chunk fails to load, the page reloads once to fetch the new build. If it fails again
 * within a minute (offline, or the site is down), the error reaches PageBoundary instead, which says so and offers
 * to try again: never a reload loop.
 */
const RELOADED = 'iabied.chunkReload';

/** Reload the page to pick up a new build, unless that was just tried. True when the reload is under way. */
export function reloadForNewBuild(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(RELOADED, String(Date.now()));
  } catch {
    // no storage, so no way to tell a second failure from the first: don't risk a loop
    return false;
  }
  location.reload();
  return true;
}

/** A page component loaded on first use. `preload()` starts loading it early (a link the pointer rests on). */
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>): T & { preload: () => Promise<unknown> } {
  let started: Promise<{ default: T }> | null = null;
  // a failed load is retried on the next use (Try again), not kept
  const get = (): Promise<{ default: T }> => (started ??= load().catch((err: unknown) => {
    started = null;
    throw err;
  }));
  const Page = lazy<T>(() => get().catch((err: unknown): Promise<{ default: T }> => {
    if (reloadForNewBuild()) return new Promise(() => {}); // the reload takes over
    throw err;
  }));
  return Object.assign(Page, { preload: () => get().catch(() => {}) }) as unknown as T & { preload: () => Promise<unknown> };
}

/** While a page's code arrives: the night, quietly (it's usually a moment; the page's own head preloads it). */
export function PageLoading() {
  return (
    <main id="main" className="k-page k-loading" aria-busy="true">
      <Sky />
    </main>
  );
}

/** Catches a page that couldn't load (or crashed): says so plainly and offers to try again. */
export class PageBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error(err);
  }
  componentDidUpdate(prev: { resetKey: string }) {
    // another page: give it its own chance
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main id="main" className="k-page k-failed">
        <Sky />
        <div className="k-failed-box" role="alert">
          <h1 className="k-display">{LOAD_ERROR.title}</h1>
          <p>{LOAD_ERROR.line}</p>
          <div className="k-failed-actions">
            <button type="button" className="k-btn k-btn-primary" onClick={() => location.reload()}>{LOAD_ERROR.retry}</button>
            <a className="k-btn k-btn-ghost" href="/">{LOAD_ERROR.home}</a>
          </div>
        </div>
      </main>
    );
  }
}

/** Around an optional part loaded on its own (a song page's evidence): if it can't load, the page goes on without it. */
export class Quietly extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
