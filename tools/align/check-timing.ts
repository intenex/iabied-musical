/**
 * Sanity-check a timing.json against its score through applyTiming().
 *
 *   npx tsx tools/align/check-timing.ts <songId> [path/to/timing.json]
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { applyTiming, envAt } from '../../src/score/timing.ts';
import type { SongTiming } from '../../src/score/timing.ts';
import type { Score } from '../../src/score/types.ts';
import { resolveSongDir } from './export-lyrics.ts';

const ROOT = join(import.meta.dirname, '..', '..');

async function main() {
  const songId = process.argv[2];
  if (!songId) {
    console.error('usage: npx tsx tools/align/check-timing.ts <songId> [timing.json]');
    process.exit(2);
  }
  const mod = (await import(pathToFileURL(join(ROOT, 'src', 'videos', songId, 'score.ts')).href)) as {
    score?: Score;
    default?: Score;
  };
  const score = (mod.score ?? mod.default)!;
  const path = process.argv[3] ?? join(resolveSongDir(songId), 'timing.json');
  if (!existsSync(path)) {
    console.error(`no timing at ${path}`);
    process.exit(1);
  }
  const timing = JSON.parse(readFileSync(path, 'utf8')) as SongTiming;
  const { map, lines, sections, stale } = applyTiming(score, timing);
  const problems: string[] = [];
  let prev = -Infinity;
  for (const l of lines) {
    for (const w of l.words) {
      if (!(w.t1 > w.t0)) problems.push(`line ${l.index} "${w.text}": t1 <= t0`);
      if (w.t0 < 0 || w.t1 > timing.duration + 1) problems.push(`line ${l.index} "${w.text}": outside audio`);
    }
    if (l.voice !== 'backing' && l.t0 < prev - 0.5) problems.push(`line ${l.index} starts before the previous lead line`);
    if (l.voice !== 'backing') prev = l.t0;
  }
  for (let b = 1; b <= score.bars * score.beatsPerBar; b++) {
    if (!(map.beatToTime(b) > map.beatToTime(b - 1))) problems.push(`map not increasing at beat ${b}`);
  }
  const detected = lines.filter((l) => l.detected).length;
  const conf = lines.reduce((a, l) => a + l.confidence, 0) / lines.length;
  console.log(`${relative(ROOT, path)}: ${timing.bpm.toFixed(2)} BPM, ${timing.beatTimes.length} beats, ${sections.length} sections`);
  console.log(`lines: ${detected}/${lines.length} detected, mean confidence ${conf.toFixed(2)}, stale: ${stale.length ? stale.join(',') : 'none'}`);
  for (const s of sections) {
    console.log(
      `  ${s.id.padEnd(8)} ${s.t0.toFixed(2).padStart(7)}  score bar ${String(s.bar).padStart(3)} -> ${map.barToTime(s.bar).toFixed(2)} s`,
    );
  }
  const mid = timing.duration / 2;
  console.log(`env @${mid.toFixed(1)}s: rms ${envAt(timing, 'rms', mid).toFixed(2)} vocal ${envAt(timing, 'vocal', mid).toFixed(2)}`);
  if (problems.length) {
    console.log(`${problems.length} problem(s):\n  ` + problems.slice(0, 20).join('\n  '));
    process.exit(1);
  }
  console.log('ok');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
