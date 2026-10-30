/**
 * The Argument's shape, built from its copy (src/site/copy/argument.ts), the homepage's six ideas (IDEAS) and
 * the catalog: the thread's sections in order, each with its songs in running order, and lookups for doubts.
 */
import { songById, type Song } from '../../content/catalog.ts';
import { DOUBTS, SECTIONS, type DoubtId } from '../copy/argument.ts';
import { IDEAS } from '../home/programme.ts';

export type Section = {
  id: string;
  /** its name on the chain at the top */
  short: string;
  /** "The claim" for the first section; the six steps show their number instead */
  label: string | null;
  /** the step's number, 1..6 (null for the claim) */
  n: number | null;
  line: string;
  gloss: string;
  songs: Song[];
  doubts: DoubtId[];
};

// the words are read when the page draws (getters over the copy's tables, which a language switch rewrites in place);
// the shape (ids, songs, doubts) is fixed
export const THREAD: Section[] = SECTIONS.map((s) => {
  const idea = s.idea === undefined ? undefined : IDEAS[s.idea];
  const ids = [...new Set([...(idea?.songs ?? []), ...s.songs])];
  const songs = ids.map((id) => songById(id)).filter((x): x is Song => !!x).sort((a, b) => a.n - b.n);
  return {
    id: s.id,
    get short() { return s.short; },
    get label() { return s.label ?? null; },
    n: s.idea === undefined ? null : s.idea + 1,
    get line() { return s.line ?? idea?.line ?? ''; },
    get gloss() { return s.gloss; },
    songs,
    doubts: s.doubts,
  };
});

/** every song on the thread, top to bottom */
export const THREAD_SONGS: Song[] = THREAD.flatMap((s) => s.songs);

export const isDoubt = (id: string | undefined): id is DoubtId => !!id && Object.prototype.hasOwnProperty.call(DOUBTS, id);
export const sectionOfDoubt = (id: DoubtId) => THREAD.find((s) => s.doubts.includes(id));

/** a step named in the address: its id (/argument/no-fair-fight), step-<n> (/argument/step-4) or 'claim' */
export function sectionOfSlug(slug: string): Section | undefined {
  const n = /^step-(\d)$/.exec(slug);
  return n ? THREAD.find((s) => s.n === Number(n[1])) : THREAD.find((s) => s.id === slug);
}

/** DOM ids, so deep links (/argument/<doubt>) and the cloud can find a card */
export const cardId = (id: DoubtId) => `ag-doubt-${id}`;
export const chipId = (id: DoubtId) => `ag-chip-${id}`;
export const sectionDomId = (id: string) => `ag-step-${id}`;
