// The jaw's peak per word over the show (lipsyncAt, no browser), and how often a word opens to the top:
//   npx tsx tools/toyface/jawpeaks.mts <worktree> [films...]   (env WORDS=stack,traps,... prints those words' peaks)
// Per word: the highest jaw from its start - 0.05 s to its end, with the line's tag class (lipsync.ts tagGain's words).
// pixar-face, run 7 (review r9's "quiet lines open as wide as shouts").
import { readFileSync, readdirSync } from 'node:fs';
const R = process.argv[2].replace(/\/$/, '');
const filmsA = process.argv.slice(3);
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const WORDS = new Set((process.env.WORDS ?? '').split(',').filter(Boolean));
const cls = (tags: string) => (/whisper|hush|barely|murmur/.test(tags) ? 'hushed' : /quiet|soft|tired|weary|exhaust|gentl|sleep|low\b|flat/.test(tags) ? 'quiet' : /intense|urgent|angry|sharp|loud|shout|excit|insist|desperate|plead|frustrat|triumph/.test(tags) ? 'intense' : 'base');
const by: Record<string, number[]> = {};
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as Parameters<typeof lipsyncAt>[0];
  for (const l of timing.lines ?? []) {
    const tt: { tag: string; at: number }[] = l.tagTimes ?? [];
    let ci = 0;
    for (const w of l.words ?? []) {
      let tag = (l.tags ?? []).join(' ');
      if (tt.length) { tag = tt[0].tag; for (const x of tt) if (x.at <= (w.at ?? ci)) tag = x.tag; }
      ci += (w.text?.length ?? 0) + 1;
      let pk = 0;
      for (let t = w.t0 - 0.05; t <= w.t1; t += 0.01) pk = Math.max(pk, lipsyncAt(scene, l.speaker, t).jaw);
      const c = cls(tag);
      (by[c] ??= []).push(pk);
      const bare = w.text.toLowerCase().replace(/[^a-z']/g, '');
      if (WORDS.has(bare)) console.log(`  ${film} ${w.t0.toFixed(2)} ${l.speaker} ${w.text} [${tag}] (${c}) jaw ${pk.toFixed(2)}`);
    }
  }
}
const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
for (const [c, a] of Object.entries(by)) console.log(`${c.padEnd(8)} words ${a.length}: jaw peak median ${q(a, 0.5).toFixed(2)}, p90 ${q(a, 0.9).toFixed(2)}, max ${q(a, 1).toFixed(2)}; at 0.9+ ${(a.filter((x) => x >= 0.9).length / a.length * 100).toFixed(1)}%, 0.75+ ${(a.filter((x) => x >= 0.75).length / a.length * 100).toFixed(1)}%`);
