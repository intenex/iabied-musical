// usage: [ASP=port] R=<repo> npx tsx regtimes.mts NN [side]  -> JSON: the shot list, the do-events and 8-12 key times (shot midpoints, staged moments, the last shot)
// ASP=port: the 9:16 list, with the script's `@shot port …` cuts (director.ts PORT_SHOT); else the 16:9 one
import { readFileSync, readdirSync } from 'node:fs';
const R = process.env.R ?? new URL('../..', import.meta.url).pathname;
const { parseScript } = await import(R + '/src/show/script.ts');
const { Director } = await import(R + '/src/show/director.ts');
const [id, side] = process.argv.slice(2);
const f = readdirSync(R + '/show/book').find((x) => x.startsWith(id + '-'))!;
const script = parseScript(readFileSync(R + '/show/book/' + f, 'utf8'), f);
const T = (v: string) => JSON.parse(readFileSync(`${R}/public/show/timing/${v}.json`, 'utf8'));
let timing = T(side ? `book-${id}~${side}` : `book-${id}`);
if (side) {
  const first = script.items.find((it: any) => it.side === side);
  const parent = T(`book-${id}`);
  const before = parent.lines.filter((l: any) => l.src < first.src);
  const anchor = before.length ? before[before.length - 1].t1 : 0;
  const seed = parent.events.filter((e: any) => (e.kind === 'do' || e.kind === 'set') && e.src < first.src && !/^\S+\s+(look|gesture)\b/.test(e.text)).map((e: any) => ({ ...e, t: 0, line: 0 }));
  timing = { ...timing, events: [...seed, ...timing.events] };
}
const speakers = new Set<string>(timing.lines.map((l: any) => l.speaker));
const d = new Director(script, timing, [...speakers]);
d.portrait = process.env.ASP === 'port';
const dur = timing.duration;
const shots = d.shots.map((s: any) => ({ t0: +s.t0.toFixed(3), t1: +Math.min(s.t1, dur).toFixed(3), kind: s.kind, subject: s.subject ?? '', other: s.other ?? '' }));
const events = timing.events.filter((e: any) => e.kind === 'do' || e.kind === 'set').map((e: any) => ({ t: +e.t.toFixed(3), text: e.text }));
const snap = (t: number) => Math.round(Math.max(0, Math.min(dur - 0.05, t)) * 30) / 30;
let mids = shots.map((s: any, k: number) => ({ t: snap((s.t0 + s.t1) / 2), why: `shot ${k + 1} ${s.kind} ${s.subject}`.trim() }));
if (mids.length > 9) {
  const keep = new Set<number>();
  for (let k = 0; k < 9; k++) keep.add(Math.round((k * (mids.length - 1)) / 8));
  mids = mids.filter((_: any, k: number) => keep.has(k));
}
const staged = events.filter((e: any) => e.t > 0.3 && /^(\S+) (go|sit|stand|hold|drop|open|close|switch|at)\b/.test(e.text) || (e.t > 0.3 && /^(phone|letter|kettle|lamp|door|window|freezer|blackout)\b/.test(e.text)));
const picks = [...mids];
for (const e of staged) {
  if (picks.length >= 12) break;
  const t = snap(e.t + 0.6);
  if (picks.every((p) => Math.abs(p.t - t) > 0.7)) picks.push({ t, why: `after ${e.text}` });
}
picks.sort((a, b) => a.t - b.t);
console.log(JSON.stringify({ id: side ? `book-${id}~${side}` : `book-${id}`, asp: d.portrait ? 'port' : 'land', dur, shots, events, times: picks }));
