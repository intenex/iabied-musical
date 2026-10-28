# now-songs: What Now at dawn (WP-E) and the Songs index (WP-G)

Builder: `now-songs`. The brief is [docs/site-builders.md](../site-builders.md); the plan is [docs/site-review.md](../site-review.md) sections 2, 3.6, WP-E and WP-G.

## RESUME HERE

- **Branch `site-now`**, worktree `/Users/intenex/code/iabied-musical/out/wt-now` (from main 42fb3a61), pushed to origin. Not merged, not deployed.
- **State:** both pages built and reviewed at 1440x900, 1024x768 and 390x844, with reduced motion and the keyboard. Typecheck passes.
- **Next:**
  1. Review and merge `site-now`. It touches `App.tsx` (the now/act route only) and adds an optional `seen` prop to the kit's `SongTile`; the rest is new files or files this package owns.
  2. After the merge, delete `ActPage` from `views.tsx` and the `.actpage` / `.sheet` CSS it uses (left unrouted on purpose), and drop `.actpage` from `SCROLLERS` in `kit/Header.tsx`.
  3. Click `IfAnyoneBuildsIt.com/act` and `/march` once by hand: the book's site sits behind a bot checkpoint, so they couldn't be checked automatically (they're the links the book prints in Chapter 14).
  4. When WP-H moves to real paths, change `shareUrl` in `src/site/now/share.ts` (one function) so shared song links use `/song/<id>`.
  5. Nice to have: a `#/trailer` deep link (the homepage opening its trailer) would let the picker's trailer link start the trailer, not just the homepage.
- **Commands:**
  - dev (port 5273): `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3 ./node_modules/.bin/vite --port 5273 --strictPort --host 127.0.0.1` (the media server: `python3 /Users/intenex/code/iabied-musical/tools/trailer/serve.py 8790`)
  - typecheck: `npx tsc --noEmit -p .`
  - screenshots (Chrome for Testing), from the worktree: `npx tsx ../now-songs/shoot.ts <outDir> http://127.0.0.1:5273 <spec.json>` (shots, `vp` d / t / m, `keys`, `js`, `after`, `storage`); `npx tsx ../now-songs/strip.ts <outDir> <base> '#/now' d|m <name> [reduced]` (a page as a strip of screens); `npx tsx ../now-songs/a11y.ts <base>` (headings, the accessibility tree of the tools, tab order, the trailer dialog). All in `/Users/intenex/code/iabied-musical/out/now-songs/` (gitignored).

## What Now (`#/now`, also `#/act`)

Files: `src/site/now/NowPage.tsx`, `SharePicker.tsx`, `share.ts`, `now.css`; every word in `src/site/copy/now.ts`.

- **The opening** sits at the homepage's last light (`--dawn: 1`) and repeats its last words as the headline, "Where there's life, there's hope.", with "If you believe even a quarter of it, here's what helps." as the deck. Kicker: "7:03 AM · After the curtain" (the curtain call is at 7:02). The book's one ask in plain words, then an index of the five actions (they scroll to each action and set `#/now/<action>`, which also works as a deep link).
- **Five things that help**, each with one concrete next step. Nothing on the page sends or submits anything:
  1. **Tell your representatives:** a calm note (a greeting, three sentences, a sign-off with [brackets] to fill in), **Copy the note**, then the book's help page (`/act`), and "Nothing is sent from this page."
  2. **Vote with it in mind:** one question for every candidate, **Copy the question**; the book's primaries advice is labelled "In countries with primaries, like the US".
  3. **Show up, lawfully:** "Never violence." set large, the book's reason (violence and damage don't work and make the treaty harder), and **Sign up for a march** (`/march`; marches that only happen at critical mass).
  4. **Talk about it:** "Send one song to someone who'd disagree": nine mini film tiles, each labelled with what the other person would say (the trailer first, then eight songs keyed to the catalog's doubts). A radio group (Tab in, arrows choose). **Share** (the device's share sheet, where there is one) and **Copy link**, plus Watch it first (the trailer dialog, or the song). The send bar floats at the bottom of the screen while the picks are in view.
  5. **Read the book:** the title and a large button to IfAnyoneBuildsIt.com.
- **Live well.** The book's advice once you've done your part (Chapter 14, after C. S. Lewis, paraphrased).
- **The sunrise** (the page's one orchestrated moment): the last section pins while you scroll it and the sun rises over a horizon carrying the book's last line, "Rise to the occasion, humanity, and win.", in night ink, with the authors' prayer paraphrased above it and Watch the finale / Start the night again (from the overture, `#/show/book-00`) on the water below. Through the five actions the night lifts (`--morning`), so the light moves the whole way down. Reduced motion: the morning is up and the sun has risen, nothing pins.
- **Faithfulness:** written from chapters 13, 14 and the Closing Words, read in full. No partisan words, no living person named; the long closing quotation was cut to the book's last line (seven words) plus a paraphrase. "Superintelligence" is said as "AI smarter than us".

## Songs (`#/songs`)

Files: `src/site/songs/SongsPage.tsx`, `RunningOrder.tsx`, `songs.css`; words in `src/site/copy/songs-index.ts`.

- **The cover:** the title beside the whole running order, as a printed programme lists its musical numbers: number, title and hour of the night for all nineteen, the acts and the intermission, each line opening its song. The whole night fits on the first screen at 1440x900.
- **The filter by the six ideas** (`IDEAS` in `home/programme.ts`): a radio group of seven pills (All nineteen, then the six steps with short labels). A step lights its songs in the running order (the rest dim), shows only its films below, and announces its sentence and count ("Step 4 of 6 · A mind far smarter than us wouldn't need a fair fight to win. Five songs make this step."). Every song sits under the one step its chapter argues (`IDEA_FILTERS` in the copy file), so each step lists all its songs. The step is kept in the address, `#/songs/<slug>`, and survives Back.
- **Seen marks in amber, labelled:** "Seen" on the tile's film and beside the title in the running order, and "You've seen 4 of 19. They're marked in amber." under the title.
- **The programme feel:** the intermission between the acts (2:51 AM), sticky act heads with their hours, the sky warming as you scroll, and a curtain at dawn ("Curtain · 7:02 AM · That's the night.") with Watch the whole night and What now.

## Changes outside this package's files

- `src/site/App.tsx`: the `act` route renders `NowPage` and keeps its own sky (`ownSky`); the old `act` line in `dawnFor` is gone. `ActPage` is no longer imported (still in `views.tsx`, unrouted).
- `src/site/kit/SongTile.tsx` + `kit.css`: an optional `seen` label on the tile, drawn as an amber footlight pill on the film (`.k-tile-seen`). The homepage doesn't pass it, so it renders as before.

## Checks (`/Users/intenex/code/iabied-musical/out/now-songs/`)

- The note, the question and a song link reach the clipboard (read back in the browser); the picker's arrows move the choice; the index links focus their action; `#/now/march` lands on it; the trailer dialog takes focus and gives it back on Esc; no console errors (`a11y.ts`).
- The Songs filter by keyboard: arrows choose a step, the address and the tiles follow, the caption is announced.
- Screens: `final/` (both pages at 1440x900 and 390x844, keyboard states, the sunrise mid-rise and risen, reduced motion; 960 px copies in `final/small/`), `m1/` (phone strips of both pages), `tablet-1024.png` (1024x768), `base/` (the old Act page, the first Songs page and the homepage's dawn, before).

## Sources read

- Book: chapters 13, 14 and the Closing Words in full (`ref/book/chapters/`, not committed).
- Briefs: `docs/book/18-shut-it-down.md`, `docs/book/19-where-theres-life.md`.
