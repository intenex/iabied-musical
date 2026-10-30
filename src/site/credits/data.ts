import MODELS_JSON from '../../../assets/models.json';
import { songById } from '../../content/catalog.ts';

/** An assets/models.json entry with the fields the credits page reads (docs/models.md › Adding a model). The
 * models' own loader (src/cinema/kit/models.ts) reads the same file for `file` and `credit`. */
export type ModelCredit = {
  title: string;
  url: string;
  license: string;
  kind?: 'samples';
  /** what it is, in plain words ("A tiger") */
  what?: string;
  /** the name to credit, as the source page shows it */
  by?: string;
  /** the maker's page */
  profile?: string;
  /** every film it's in: the catalog's song id and the shot in plain words; empty (or absent): not on the page */
  appears?: { song: string; where: string }[];
  /** what the film changed (CC BY asks us to say) */
  changes?: string;
  /** the work it's itself built on, credited too */
  basedOn?: { title: string; by: string; url: string; license: string };
  /** a note for editors: why it's off the page, a removed source, a NoAI tag */
  status?: string;
};

export const MODEL_CREDITS = MODELS_JSON as unknown as Record<string, ModelCredit>;

/** the films that use models, in running order, each with its models (the entries whose `appears` names it) */
export function filmsWithModels() {
  /** `k`: which of the model's `appears` this is (a translation's `where` lines follow them: copy/credits.ts MODEL_WORDS) */
  const films = new Map<string, { id: string; model: ModelCredit; where: string; k: number }[]>();
  for (const [id, m] of Object.entries(MODEL_CREDITS)) {
    (m.appears ?? []).forEach((a, k) => {
      const list = films.get(a.song) ?? [];
      list.push({ id, model: m, where: a.where, k });
      films.set(a.song, list);
    });
  }
  return [...films.entries()]
    .flatMap(([id, items]) => {
      const song = songById(id);
      return song ? [{ song, items }] : [];
    })
    .sort((a, b) => a.song.n - b.song.n);
}

/** a source page we know is gone (its `status` starts "Source gone"): still credited and linked for the record, marked */
export const sourceGone = (m: ModelCredit) => /^Source gone/i.test(m.status ?? '');
