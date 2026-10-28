/**
 * Export each film's read-along looks for lyrics drawn live over a clean film (public/lyrics/README.md):
 * public/lyrics/looks/<song-id>.json holds the English timed lines exactly as the film's lyric layer reads
 * them (clock.lines), the section kinds, and per aspect, frame by frame (30 fps), the section on screen and
 * the LyricLook each nearby section gives its lines (song.ts lyricLooks, the same call frame(t) draws with).
 *
 *   npx tsx tools/i18n/looks.ts [song-id ...] [--base http://127.0.0.1:5260] [--aspects landscape,portrait]
 *
 * Needs a dev server for this tree (npx vite --port 5260 --strictPort). Uses Chrome for Testing
 * (render/browser.ts). Loads each film once per aspect and samples without rendering (about 1-3 min a film).
 * Re-run it for a film whenever a section's lyrics() hook, a section's timing or the take's timing changes.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openRenderPage } from '../../render/browser.ts';
import { SONGS } from '../../src/content/catalog.ts';

const root = join(import.meta.dirname, '..', '..');
const argv = process.argv.slice(2);
const opt = (k: string, d: string) => (argv.indexOf(k) >= 0 ? argv[argv.indexOf(k) + 1] : d);
const base = opt('--base', 'http://127.0.0.1:5260');
const aspects = opt('--aspects', 'landscape,portrait').split(',') as ('landscape' | 'portrait')[];
const ids = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
const FPS = 30;
/** looks only matter while a line can be on screen: sample from this long before a line's start to after its end */
const PAD = 2;

const songs = SONGS.filter((s) => s.film?.score && (!ids.length || ids.includes(s.id)));
const outDir = join(root, 'public/lyrics/looks');
mkdirSync(outDir, { recursive: true });
const browser = await launch();
for (const song of songs) {
  const video = song.film!.score!;
  const out = join(outDir, `${song.id}.json`);
  const doc: Record<string, unknown> = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};
  for (const aspect of aspects) {
    const [w, h] = aspect === 'landscape' ? [1920, 1080] : [1080, 1920];
    const t0 = Date.now();
    const { page, duration } = await openRenderPage(browser, base, video, w, h, '&lyrics=0');
    // tsx names the arrow functions it compiles with an __name helper the page doesn't have
    await page.evaluate('globalThis.__name = (f) => f');
    const res = await page.evaluate(
      async ([dur, fps, pad]) => {
        const d = window.__lyricData!();
        type L = { index: number; section: string; voice?: string; detected?: boolean; text: string; t0: number; t1: number; words: { text: string; t0: number; t1: number }[] };
        const lines = (d.lines as L[]).map((l) => ({
          index: l.index,
          section: l.section,
          voice: l.voice,
          detected: l.detected,
          text: l.text,
          t0: l.t0,
          t1: l.t1,
          words: l.words.map((w) => ({ text: w.text, t0: +w.t0.toFixed(4), t1: +w.t1.toFixed(4) })),
        }));
        const N = Math.ceil(dur * fps);
        const live = (f: number) => lines.some((l) => f / fps > l.t0 - pad && f / fps < l.t1 + pad);
        const table: string[] = [];
        const idx = new Map<string, number>();
        const runs: Record<string, [number, number][]> = {};
        const pulse: Record<string, [number, number][]> = {};
        const onScreen: [number, string][] = [];
        const last: Record<string, number> = {};
        const lastP: Record<string, number> = {};
        let lastId = '';
        for (let f = 0; f < N; f++) {
          if (!live(f)) {
            for (const sid of Object.keys(last)) if (last[sid] !== -1) (runs[sid].push([f, -1]), (last[sid] = -1));
            continue;
          }
          const r = await window.__looks!(f / fps);
          if (r.id !== lastId) onScreen.push([f, (lastId = r.id)]);
          const seen = new Set<string>();
          for (const [sid, look] of r.looks) {
            seen.add(sid);
            const { pulse: p, ...rest } = look as { pulse?: number };
            const key = JSON.stringify(rest);
            let k = idx.get(key);
            if (k === undefined) idx.set(key, (k = table.push(key) - 1));
            if (last[sid] !== k) ((runs[sid] ??= []).push([f, k]), (last[sid] = k));
            const pv = p ? Math.round(p * 100) : 0;
            if ((lastP[sid] ?? 0) !== pv) ((pulse[sid] ??= []).push([f, pv]), (lastP[sid] = pv));
          }
          for (const sid of Object.keys(last)) if (!seen.has(sid) && last[sid] !== -1) (runs[sid].push([f, -1]), (last[sid] = -1));
        }
        return { lines, sections: d.sections, mods: d.mods, W: d.W, H: d.H, frames: N, onScreen, looks: table.map((s) => JSON.parse(s)), runs, pulse };
      },
      [duration, FPS, PAD] as const,
    );
    await page.close();
    const { lines, sections, mods, ...track } = res;
    Object.assign(doc, { song: song.id, video, fps: FPS, duration, sections, mods, lines });
    doc[aspect] = track;
    console.log(`${song.id} ${aspect}: ${track.looks.length} looks, ${Object.keys(track.runs).length} sections, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  writeFileSync(out, JSON.stringify(doc) + '\n');
}
await browser.close();
