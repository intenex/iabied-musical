/** The credits page's data: npx tsx --test src/site/credits/credits.test.ts
 * Keeps /credits honest as the show changes: every model in a film carries a full credit, every library the site
 * ships and every font it loads has a row, and every licence and song named exists. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { songById } from '../../content/catalog.ts';
import { CODE, DATA, FONTS, LICENSES, SOUND, TOOLS, type LicenseId } from '../copy/credits.ts';
import { filmsWithModels, MODEL_CREDITS } from './data.ts';

const ROOT = join(import.meta.dirname, '..', '..', '..');
const isLicense = (id: string): id is LicenseId => id in LICENSES;
const isUrl = (u: string | undefined) => !!u && /^https:\/\/[^\s]+$/.test(u);

test('every model in a film has a full credit: what, who, where, source, licence and changes', () => {
  for (const [id, m] of Object.entries(MODEL_CREDITS)) {
    if (!m.appears?.length) continue;
    assert.ok(m.what, `${id}: what`);
    assert.ok(m.by, `${id}: by`);
    assert.ok(isUrl(m.url), `${id}: url`);
    assert.ok(isLicense(m.license), `${id}: licence "${m.license}" is not in LICENSES`);
    if (m.license !== 'CC0') assert.ok(m.changes, `${id}: changes (CC BY asks us to say what changed)`);
    if (m.profile) assert.ok(isUrl(m.profile), `${id}: profile`);
    for (const a of m.appears) {
      assert.ok(songById(a.song), `${id}: unknown song "${a.song}"`);
      assert.ok(a.where.length > 10, `${id}: where`);
    }
    if (m.basedOn) {
      assert.ok(isUrl(m.basedOn.url) && m.basedOn.by && m.basedOn.title, `${id}: basedOn`);
      assert.ok(isLicense(m.basedOn.license), `${id}: basedOn licence`);
    }
  }
});

test('a model kept off the page says why', () => {
  for (const [id, m] of Object.entries(MODEL_CREDITS)) {
    if (!m.appears?.length) assert.ok(m.status, `${id}: no appears and no status`);
  }
});

test('the films with models run in order', () => {
  const films = filmsWithModels();
  assert.deepEqual(films.map((f) => f.song.n), [...films.map((f) => f.song.n)].sort((a, b) => a - b));
  assert.ok(films.length >= 1);
});

test('every library the site ships has a row, under its own licence', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
  for (const name of Object.keys(pkg.dependencies)) {
    const row = CODE.find((l) => l.packages.includes(name));
    assert.ok(row, `package.json dependency "${name}" has no row in CODE (copy/credits.ts)`);
    const own = JSON.parse(readFileSync(join(ROOT, 'node_modules', name, 'package.json'), 'utf8')) as { license?: string };
    assert.equal(own.license, row.license, `${name}: its package says ${own.license}`);
  }
});

test('every font the site loads has a row', () => {
  const families = (JSON.parse(readFileSync(join(ROOT, 'public/fonts/fonts.json'), 'utf8')) as { family: string }[]).map((f) => f.family);
  const langs = readFileSync(join(ROOT, 'src/i18n/langs.ts'), 'utf8');
  for (const m of langs.matchAll(/family=([A-Za-z0-9+]+)/g)) families.push(m[1].replace(/\+/g, ' '));
  for (const fam of new Set(families)) {
    assert.ok(FONTS.some((f) => f.family.split(' and ').includes(fam)), `font "${fam}" has no row in FONTS (copy/credits.ts)`);
  }
});

test('every credit names a known licence and a real link', () => {
  for (const c of [...SOUND, ...CODE, ...DATA, ...TOOLS]) {
    assert.ok(isUrl(c.url), `${c.who}: url`);
    if (c.license) assert.ok(isLicense(c.license), `${c.who}: licence`);
  }
  for (const f of FONTS) assert.ok(isUrl(f.url) && isLicense(f.license), f.family);
});
