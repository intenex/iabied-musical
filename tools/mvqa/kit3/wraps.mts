// mv-kit3: dump how every sung lead line wraps on screen (the rows the read-along lays out), for one film and aspect.
//   npx tsx tools/mvqa/kit3/wraps.mts --video world-3d --base http://127.0.0.1:5297 [--portrait] > rows.jsonl
// Draws each line once, at the middle of its sung words, at a tiny size (the layout is in design units, so the
// size doesn't change it) and reads the rows the kit records when the page defines window.__lyricRows
// (kit/lyrics.ts, QA hook). Compare two versions with tools/mvqa/kit3/wrapdiff.py.
import { readFileSync } from 'node:fs';
import { launch, openRenderPage } from '../../../render/browser.ts';

const arg = (k: string, d = '') => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const DIRS: Record<string, string> = {
  'easy-3d': '01-easy-call', 'andyet-3d': '02-and-yet', 'grown-3d': '03-grown-not-crafted', 'gohard-3d': '04-go-hard',
  'icecream-3d': '05-ice-cream', 'nest-3d': '06-correct-nest', 'hopes-3d': '07-hopes-and-copes', 'stick-3d': '08-point-a-stick',
  'quiz-3d': '09-could-a-superintelligence-do-that', 'sixteen-3d': '10-sixteen-hours', 'mini-3d': '11-sable-mini',
  'world-3d': '12-the-world-doesnt-end-when-you-die', 'try-3d': '13-first-try', 'pc-3d': '14-prompt-critical',
  'gold-3d': '15-lead-into-gold', 'alarm-3d': '16-i-dont-want-to-be-alarmist', 'ladder-3d': '17-ladder-in-the-dark',
  'shut-3d': '18-shut-it-down', 'life-3d': '19-where-theres-life',
};
const video = arg('video');
const portrait = process.argv.includes('--portrait');
const base = arg('base', 'http://127.0.0.1:5297');
type W = { text: string; t0: number; t1: number };
type L = { words: W[]; detected?: boolean; voice?: string };
const timing = JSON.parse(readFileSync(new URL(`../../../songs/${DIRS[video]}/timing.json`, import.meta.url), 'utf8')) as { lines: L[] };
const lines = timing.lines.filter((l) => l.detected !== false && l.words.length);
const browser = await launch();
const [w, h] = portrait ? [216, 384] : [384, 216];
const { page } = await openRenderPage(browser, base, video, w, h);
await page.evaluate(() => ((window as unknown as { __lyricRows: unknown[] }).__lyricRows = []));
const seen = new Set<string>();
for (const l of lines) {
  const a = l.words[0].t0;
  const b = l.words[l.words.length - 1].t1;
  const t = Math.round(((a + b) / 2) * 30) / 30;
  const recs = (await page.evaluate(async (tt) => {
    const win = window as unknown as { __lyricRows: unknown[]; __render: (t: number) => Promise<void> };
    win.__lyricRows = [];
    await win.__render(tt);
    return win.__lyricRows;
  }, t)) as { line: string; rows: string[]; w: number[]; max: number; voice: string }[];
  for (const r of recs) {
    const k = `${r.line}|${r.rows.join('/')}`;
    if (seen.has(k)) continue;
    seen.add(k);
    console.log(JSON.stringify({ t, ...r }));
  }
}
await browser.close();
