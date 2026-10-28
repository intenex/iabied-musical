# The song page, "the programme note" (WP-B, 2026-10-29)

The brief: [docs/site-builders.md](../site-builders.md), [docs/site-review.md](../site-review.md) sections 2, 3.2, 3.5 and WP-B. Built on the night kit ([site-rebuild.md](site-rebuild.md)). Agent: `song-page`.

## RESUME HERE

- **Branch `site-song`** (worktree `/Users/intenex/code/iabied-musical/out/wt-song`), pushed, not merged, not deployed. Main merged in up to f48cbdce (the 16 other notes, The Argument, What Now, the Songs programme); `App.tsx` resolved so every rebuilt page keeps its own sky and Sources stays only in the Show.
- **Done:** `#/song/<id>/show` is the programme note for all 19 songs (below). `#/song/<id>/branch` and unknown ids redirect. The Theater, its rail, Program, Plate, the LIVE badges and chapter codes are gone. Typecheck passes; `npx tsx tools/site/check-notes.ts` passes for all 19.
- **Links in:** `#/song/<id>/show?ask=<question>` opens the guide with the question in its box, never sent (the Observatory's Backstage uses it; capped at 300 characters, dropped from the address at once). The Argument's own words arrive as `seedTalk` and are sent (the visitor typed them).
- **Next:**
  1. Merge into main.
  2. When the Observatory's `src/observatory/copy/backstage.ts` is on main: add a "Try it" line per exhibit (`exhibitsForSong(song.id)`) to `Evidence.tsx` (agreed with the `observatory` agent).
  3. The Theater's CSS in `src/site/styles.css` (`.theater`, `.stage`, `.rail`, `.program`, `.plate`, `.exits`, `.transport`, `.scrub`, `.song-head`, `.mobile-tabs`) is dead now; delete it in WP-H. `.langs`, `.talk*`, `.kinetic`, `.chips`, `.next-card` are still used.
- **Commands** (from the worktree):
  - dev: `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3 ./node_modules/.bin/vite --port 5271 --strictPort --host 127.0.0.1`
  - typecheck: `npx tsc --noEmit -p .`; notes: `npx tsx tools/site/check-notes.ts`
  - screenshots and probes (Chrome for Testing), scripts in `/Users/intenex/code/iabied-musical/out/site-song/`:
    - `npx tsx ../site-song/shoot.ts <outDir> http://127.0.0.1:5271 <spec.json>` (static shots)
    - `npx tsx ../site-song/run.ts <outDir> http://127.0.0.1:5271 <spec.json>` (steps: click, eval, scroll, shot)
    - `npx tsx ../site-song/sync.ts http://127.0.0.1:5271 <song-id>...` (libretto vs timing.json, every frame)
    - `npx tsx ../site-song/allsongs.ts http://127.0.0.1:5271` (all 19 pages complete, no errors)
    - `npx tsx ../site-song/sheet-check.ts` (every footnote lands on its words; names; folded repeats)

## The page (src/site/song/)

| part | file | what |
|---|---|---|
| the page | `SongPage.tsx` | the order, the sky (this song's hour → the next song's as you scroll), lights down, the dock, keys, seen |
| the stage | `Stage.tsx` | poster (the living preview loop), title set word by word, kicker, hook, one Play; transport; neighbours; end card |
| the clock | `clock.ts` | FilmPlayer's per-frame state in a store, so a frame re-renders nothing; parts subscribe to what they show |
| the words | `lyrics.ts`, `sheet.ts` | lazy per-song `lines` chunk from `songs/NN-slug/timing.json`; translations; rows, footnotes, names, `liveAt` |
| the libretto | `Libretto.tsx` | lit word by word, follows the song unless you scroll, footnote cards with "Jump to this moment" |
| the analogy | `Analogy.tsx`, `stills.ts` | rows with the film's own frame at each `at` (one 480p segment from the films site, drawn from a blob) |
| the doubts | `Doubts.tsx` | three "But…" cards to the answering songs; own words to the guide |
| the guide | `Guide.tsx` (+ `../Talk.tsx`) | a modal sheet; starters from the exits; says it's an AI |
| the evidence | `Evidence.tsx` | `SONG_RESEARCH_CONTEXT` inline: the book's claim, three studies said plainly (`STUDY_LINES`), Go deeper |
| next | `NextUp.tsx` | "Next, at 1:21 AM" and the next song's live tile; dawn after the finale |
| words | `../copy/song-page.ts`, `../copy/songs/<id>.ts` | every label; plain lines for the 25 studies |

Shared files changed (small): `Player.tsx` (FilmPlayer `poster`, `score: false`, `preload: 'none'`, handle `video()`), `Talk.tsx` (starters, words from copy), `App.tsx` (the theater route, Sources only in the Show), `state.ts` (song route canonical, `?ask=`), `views.tsx` (Theater parts removed), `copy/songs/types.ts` (optional `voices`).

## Checks (evidence in `/Users/intenex/code/iabied-musical/out/site-song/`, gitignored)

- **Sync** (`sync.ts`, in-page on every frame against timing.json): Ice Cream, Grown, Not Crafted and Shut It Down worst lag 17–18 ms; Point a Stick 37 ms; seeks exact (15/15) on all six songs checked. Easy Call and Prompt Critical showed rare 0.15–0.6 s stalls that move between runs while the machine's load average was 50–350 (film renders); a 20 s control shows the page at 60 fps with zero long tasks, so they're the machine. Results: `sync-en.txt`, `sync-more.txt`.
- **All 19 pages** (`allsongs.ts`): poster, title, kicker, 12 footnote markers, analogy, three doubts, evidence, next; no LIVE badges or chapter codes; no console errors.
- **Japanese / Chinese:** the libretto shows the language with the English beneath, unit by unit on the same clock; on Grown, Not Crafted (JA) and Shut It Down (ZH) the film draws it too from the clean cut, checked docked beside the lit libretto; elsewhere a line says the film's lyrics stay English.
- **Analogy stills** (`stills.ts`): every song's `at` frames checked from the local 480p segments (`dark-ats.py`, sheets in `ats/`): none black; the exemplars' moments were moved where the frame shows the picture.
- **Keys and states:** space/K toggles (not on focused controls or in the guide), F full screen, ←/→ five seconds; the guide sheet traps focus, Esc returns it; reduced motion gives a still poster and no motion; seen progress marks at 90% or the end; `/branch` and unknown ids redirect.
- Screens: `final/` (desktop 1440x900 `d-*`, phone 390x844 DPR 2 `m-*`; 960 px copies in `final/small/`), `v8/` (Chinese docked, the other routes' smoke test), `ats/` (every song's analogy stills), `before/small/` (the old Theater).
