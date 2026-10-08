# The Show: live checklist

Read first: [docs/16-the-show.md](../16-the-show.md), the plan and the scene engine.

## Done

- **The book: 22 scenes, pass 2** (`show/book/`), with `@do`/`@set` staging in every scene.
- **Voices:** every scene voiced with Eleven v4. Sarah plays June, Roger plays Felix, Bill plays Okafor. Clips are in `show/voice/`; audio and timing are in `public/show/`.
- **`#/show` player:** a radio play until a scene's film exists.
- **Scene engine:** `src/show/stage/` plus `src/show/director.ts`. Grey preview: `?look=preview`.
- **The user's look decision (2026-10-08):** Designer Toy for the kitchen, Lumen for Act II (whenever the lamp is off).

## Released

- **book-11 and book-12, r1 (Lumen), 2026-10-08.** Rendered from 7f914020.
  - Streams: `iabied-films.pages.dev/book-1{1,2}/r1`. Live in `#/show`, verified in the browser.
  - Phone cuts: `out/scenes/*_540p.mp4`, sent to the user.
  - **Re-release 11 and 12 as r2 from Lumen commit a948ae70 or later.** It fixes the box (now on the floor), the props and June's eye-line, for continuity. Batch it with the first release of 10 and 13.

## In progress (builders, 2026-10-08)

- **toy-set:** the kitchen set, its props, the night-to-dawn light rig and the lamp transitions.
  - Files: `src/cinema/look/toy/set*.ts`, `src/cinema/labs/look-toy-set.ts`.
- **look-toy:** production characters (June, Felix, Okafor, Ada), animation and the integration.
  - Files: `src/cinema/look/toy/look.ts` and the character files.
  - Order: `book-01` first, then 02…09, 09b, the toy halves of 10 and 13, then 14…19.
- **look-lumen:** Act II.
  - Files: `src/cinema/look/lumen/*`.
  - Round 2 is approved: the switch in 10, the lines in 11 and 12, and the 13 flare.
  - It will say when 11 and 12 are final.

## Next steps

1. **Release a scene** (done this way for 11 and 12). Render it from a clean worktree at the release commit:
   1. `git worktree add --detach out/wtshow HEAD`
   2. Symlink `node_modules`.
   3. `vite build`, then `vite preview --port 5182`.
   4. `bash render/scene.sh book-11 r1 http://127.0.0.1:5182`, and the same for `book-12`.
   5. Add the scenes to `src/show/scene-films.ts`.
   6. `wrangler pages deploy out/films-site` (never `--force`).
   7. Site deploy as in 13-handoff.md step 9.
2. **Review book-01** from look-toy at full size, in both 16:9 and 9:16. Then release scenes in order as they pass.
3. **Overture and curtain call** (`book-00`, `book-20`): a city exterior, the titles, and the stem medleys. Not started; offer it to toy-set after the kitchen.
4. **Play-along polish:** side-question clips need renders too, or they stay radio plays.

## If a session ends mid-way

- Builders from a dead session don't carry over.
- Re-brief new ones from this file and from 16-the-show.md › The scene engine.
- Check `git log --oneline -20` for what each builder last pushed.
