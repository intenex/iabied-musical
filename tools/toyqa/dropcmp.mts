// cmp.mts: every drop/give in every film: the mark its prop lands at now (the blocking at t + 0.01) and from the blocking as it
// stood when it left the hand (the events up to it only)
import { readFileSync, readdirSync } from 'node:fs';
const R = process.env.REPO ?? new URL('../..', import.meta.url).pathname;
const { parseScript } = await import(R + '/src/show/script.ts');
const { Blocking } = await import(R + '/src/show/stage/blocking.ts');
const T = (x: string) => JSON.parse(readFileSync(`${R}/public/show/timing/${x}.json`, 'utf8'));
const films = readdirSync(R + '/public/show/timing').map((x) => x.replace('.json', ''));
let n = 0, diff = 0;
for (const v of films) {
  const [, id, side] = v.match(/^book-([0-9]+b?)(?:~(.+))?$/)!;
  const f = readdirSync(R + '/show/book').find((x) => x.startsWith(id + '-'));
  if (!f) continue;
  const script = parseScript(readFileSync(R + '/show/book/' + f, 'utf8'), f);
  let timing = T(v);
  if (side) {
    const first = script.items.find((it: any) => it.side === side);
    if (!first) continue;
    const parent = T(`book-${id}`);
    const before = parent.lines.filter((l: any) => l.src < first.src);
    const anchor = before.length ? before[before.length - 1].t1 : 0;
    const seed = parent.events.filter((e: any) => (e.kind === 'do' || e.kind === 'set') && e.src < first.src && !/^\S+\s+(look|gesture)\b/.test(e.text)).map((e: any) => ({ ...e, t: 0, line: 0 }));
    timing = { ...timing, events: [...seed, ...timing.events] };
  }
  const speakers = new Set<string>(timing.lines.map((l: any) => l.speaker));
  const cast = [...speakers];
  for (const e of timing.events) if (e.kind === 'do' && !cast.includes(e.text.split(/\s+/)[0])) cast.push(e.text.split(/\s+/)[0]);
  const full = new Blocking(timing, cast, {});
  timing.events.forEach((e: any, i: number) => {
    const w = e.text.trim().split(/\s+/);
    if (e.kind !== 'do' || !(w[1] === 'drop' || w[1] === 'give')) return;
    n++;
    const a = full.at(e.t + 0.01).actors[w[0]];
    const b = new Blocking({ events: timing.events.slice(0, i + 1) }, cast, {}).at(e.t + 0.01).actors[w[0]];
    const o = a ? a.to : 'table', nw = b ? b.to : 'table';
    if (o !== nw) { diff++; console.log('DIFF', v, e.t.toFixed(2), e.text, 'now', o, '-> then', nw); }
  });
}
console.log('drops', n, 'differ', diff);
