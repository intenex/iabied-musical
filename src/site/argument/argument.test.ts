/** The Argument's structure: npx tsx --test src/site/argument/argument.test.ts */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, songById } from '../../content/catalog.ts';
import { DOUBTS, GROUPS, SECTIONS, type DoubtId } from '../copy/argument.ts';
import { THREAD, THREAD_SONGS } from './data.ts';

const ids = Object.keys(DOUBTS) as DoubtId[];
/** sentences: a stop, then a space and a capital or an opening quote */
const sentences = (s: string) => s.split(/[.!?][”’"]?\s+(?=[A-Z“"])/).filter(Boolean).length;

test('every doubt sits in exactly one group of the cloud and under exactly one step', () => {
  for (const id of ids) {
    assert.equal(GROUPS.filter((g) => g.doubts.includes(id)).length, 1, `${id} in groups`);
    assert.equal(SECTIONS.filter((s) => s.doubts.includes(id)).length, 1, `${id} in sections`);
  }
  assert.equal(GROUPS.flatMap((g) => g.doubts).length, ids.length);
  assert.equal(SECTIONS.flatMap((s) => s.doubts).length, ids.length);
  assert.equal(ids.length, 18);
});

test('the address can name every doubt and every step without a clash', () => {
  const sections = SECTIONS.map((s) => s.id);
  for (const id of sections) assert.ok(!ids.includes(id as DoubtId), `${id} is both a step and a doubt`);
  for (const reserved of ['map', 'ask']) assert.ok(!sections.includes(reserved) && !ids.includes(reserved as DoubtId), `${reserved} is reserved`);
  assert.equal(new Set(sections).size, sections.length);
});

test('all nineteen songs are on the thread once, in running order', () => {
  assert.deepEqual(THREAD_SONGS.map((s) => s.id), [...SONGS].sort((a, b) => a.n - b.n).map((s) => s.id));
  assert.equal(THREAD.length, 7);
  for (const s of THREAD) assert.ok(s.line && s.gloss, `${s.id} has words`);
});

test('every doubt has all its parts, two-sentence answers and real songs', () => {
  for (const id of ids) {
    const d = DOUBTS[id];
    for (const k of ['label', 'strongest', 'answer', 'open', 'source'] as const) assert.ok(d[k].trim(), `${id}.${k}`);
    assert.ok(songById(d.song), `${id}.song ${d.song}`);
    if (d.also) {
      assert.ok(songById(d.also), `${id}.also ${d.also}`);
      assert.notEqual(d.also, d.song, `${id}.also repeats the song`);
    }
    assert.ok(sentences(d.answer) <= 2, `${id}.answer has ${sentences(d.answer)} sentences`);
  }
});

test('no doubt answers itself with a song twice, and every song answers something', () => {
  const answering = new Set(ids.flatMap((id) => [DOUBTS[id].song, DOUBTS[id].also].filter(Boolean)));
  for (const s of SONGS) assert.ok(answering.has(s.id), `${s.id} answers no doubt`);
});
