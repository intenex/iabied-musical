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

## Built, waiting to release

- **book-00 (overture, 44 s) and book-20 (curtain call, 105 s)**, by the "overture" builder.
  - Code: `src/cinema/look/exterior/` (EDIT.md, copy.ts). Music: `tools/voice/medley.ts`.
  - Before release, the user should listen to both medleys.
  - Open: the overture's final frame should match the prologue's first shot. That waits on look-toy exporting `openingCam(scene, portrait, aspect)` from `toy/look.ts`; the overture picks it up automatically once it exists.
- **Lumen 10, 11 r2, 12 r2 and 13:** render together from Lumen a948ae70 or later, once look-toy's toy halves of 10 and 13 pass review.

## In progress (builders, 2026-10-08)

- **toy-scenes** (from 14:10 UTC): took over from look-toy and toy-set, and owns all of `src/cinema/look/toy/*`.
  - First: book-01 round 2 (notes below), plus the look-side ghosting at 0.0.
  - Then 02…09, 09b, the toy halves of 10 and 13, then 14…19. It sends sheets per scene and moves on; the director reviews and sends notes.
  - Resume note: `docs/progress/show-notes/look-toy.md`.
- **look-lumen, toy-set, look-toy, overture:** done. Their sessions have ended.
- **Overture/curtain previews** were sent to the user to hear the medleys: `out/scenes/book-{00,20}_preview_540p.mp4`.
  - The curtain roll no longer carries model credits (f806f488).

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

## book-01: review round 2 (2026-10-08, from the r2 preview and full-size stills)

- Preview sent to the user: `out/scenes/book-01_preview-r2_540p.mp4` (9.5 MB).
- The overture now ends on the prologue's first frame (d3e00520).
- Notes for the toy builder:
  1. **Reading close-up (9–20 s):** Felix's head pitches so far down that the close-up shows the crown of his head. Cap the head's share of the reading pitch (eyes do the rest), and keep the letter in frame.
  2. **Portrait close-ups are too tight** (9, 20 and 38 s at 1080×1920): the head fills the frame and the top is cut off. In 9:16 a close-up should be a medium close: headroom above the hair, eyes on the upper third, down to mid-chest. Size by height, not width.
  3. **Portrait entrance (2 s):** June is half out of the frame at the left edge. Re-aim the portrait opener so both she and the box are fully in frame, or let it follow her.
  4. **June's hair:** the hair cap stops high on the sides and back, so the side of her head reads as bald behind the ear (38, 56 and 80 s). Pulled-back hair should cover the sides down to the nape.
  5. **Landscape OTS slivers (8–20 s):** the near "sliver" there is the open box flap, a bright beige wedge. When the near shoulder is out of frame, keep props out of the edge, or let the sliver be June's shoulder or hair.

## Resume here (after the usage window resets)

1. Read `docs/progress/show-notes/look-toy.md` if it exists: look-toy's resume note.
2. Run `git log --oneline -30`.
3. Re-brief a production-toy builder from that note, or continue look-toy if it's still alive. The round-1 notes on book-01 are in the note.
4. Review book-01 at full size in both aspects, plus the preview MP4 if look-toy rendered one into the scratchpad. Send the user the preview.
5. Release scenes in order once they pass (step 1 of Next steps).
6. After book-01, release 00 and 20 too, once the user has heard the medleys.

## If a session ends mid-way

- Builders from a dead session don't carry over.
- Re-brief new ones from this file and from 16-the-show.md › The scene engine.
- Check `git log --oneline -20` for what each builder last pushed.
