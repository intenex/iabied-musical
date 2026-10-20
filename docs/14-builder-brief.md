# Running the section builders (director's guide)

Each film is built by five parallel section builders (A–E), launched as background agents in the same working tree, with the director (the main session) owning song-wide files. This page has the brief template that worked on No. 07, how to run the build, and the format for review notes.

## Before launching

The director has already done these steps (see [13-handoff.md](13-handoff.md), playbook steps 1–6):

- The take is aligned and passes QA. `public/timing/<slug>.json` and `public/audio/<slug>.m4a` are committed.
- `docs/storyboard-NN.md` is written, with an **Ownership** table: sections and shared heroes per builder.
- The film folder is scaffolded and registered, with placeholder sections:
  - `video.ts`, `palette.ts`, `look.ts`
  - `copy.ts` with a SHARED block and one banner block per builder
  - `EDIT.md` with one block per builder
- The dev server is running at http://127.0.0.1:5178 (`npm run dev`).

**How to split the work.** Spread the sections so each builder has about 40–50 s of film. The builder whose sections come first also owns the set or world everyone else stands in. Any hero two builders need belongs to exactly one of them, and that builder must **publish its API and commit within the first hour**, even if crude. Everyone else builds against a clearly marked local stand-in until it lands.

## The brief template

Fill in the `<…>` fields. Keep every rule; each one exists because something went wrong without it.

```text
You are builder <X> on No. <NN> "<Title>", a code-rendered music video in the IABIED musical repo at /Users/intenex/Dropbox/code/iabied-musical (video id `<id>`, Cinema 3D renderer, three.js). The director (me) owns song-wide files and will review your work at full size. Four other builders (<the other letters>, agent names <names>) work in parallel on other sections in the same working tree.

## Read first (in full)
- `CLAUDE.md` (all five standing directives), `docs/08-quality-bar.md` and LOOK at the frames in `docs/img/bar/`, `docs/15-style-fidelity.md` and LOOK at its frames in `ref/styles/`, `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/models.md`.
- `docs/storyboard-<NN>.md`: the whole thing, especially the idea, the look, recurring devices, ownership, the voices, and YOUR sections' shot lists (<SECTIONS>).
- The brief `docs/book/<NN-slug>.md` (if its line table maps an older lyric, the take sings `songs/<NN-slug>/lyrics.md` and the score `src/videos/<slug>/score.ts`). Facts, pitfalls and Don'ts all apply.
- The book chapter(s) `ref/book/chapters/<file>.md` (<which part>). It's copyrighted: never commit it, never paste long quotes on screen; paraphrase.
- Patterns to copy: the last film `src/cinema/songs/<prev>/` (section files, `*-time.ts` word-timing modules, copy.ts conventions, EDIT.md), its heroes `src/cinema/heroes/<prefix>-*.ts`, kit `src/cinema/kit/*` (anim.ts, lyrics.ts, engrave.ts, text3d.ts, models.ts).
- Prior art to reuse or adapt (read-only; import or copy into your own files): <list heroes from earlier films that fit, with one line on what each does>.

## Your job
Sections **<id>** (<t0>–<t1> s) and **<id>** (<t0>–<t1> s): `src/cinema/songs/<short>/sections/<id>.ts` (replace the placeholders) plus any `<id>-*.ts` helpers. Follow the storyboard shot lists closely: <the 3–8 key beats per section, with the sung word each lands on>.

You also own these SHARED heroes everyone else builds on: <file: what it is, what it must expose (options so each section can light or pose it its own way), who uses it>.
**Publish each shared hero's documented API in its file header and COMMIT it within your first hour, even if crude**: others are blocked on it and use stand-ins until you land. Then refine behind the same API (it may only grow). Put a short API summary in EDIT.md too.
(Or, if you use another builder's hero: Builder <Y> owns <file>. Until it lands, build against a clearly marked local stand-in and switch as soon as <Y> commits; check `git log` and the file periodically.)

## Rules
- Hits key to sung words by text (a `<id>-time.ts`-style module using the clock's word lookup, as the last film does), never bare seconds. Named tweakable constants at the top of each section file. Every on-screen word lives in `src/cinema/songs/<short>/copy.ts` in YOUR blocks (<BANNERS>). Shared heroes keep default words in your group; callers pass their own.
- Renders, QA and probes never launch the user's own Chrome: they use Playwright's separate Chrome for Testing (`render/browser.ts`, channel `chromium`). After checking out a commit from before 2026-10-21 in any tree, run `bash tools/dev/cft.sh <tree>` before running tools from it (the QA, pin and pack scripts do it themselves). Once per machine: `npx playwright-core install --no-shell chromium`.
- Lyrics: your `lyrics()` hook spreads the looks from `src/cinema/songs/<short>/look.ts` (<which voice gets which look>). Every sung word must be legible in both 16:9 and 9:16 and integrated into the shot. Two singers must read as two different people.
- No credits inside the film. Prefer drawing everything in code (directive 5).
- Lay out every piece of text inside a bounded shape (card, plate, sign, tag, chip) with `src/cinema/kit/fit.ts` (`fitText` / `fillFitted`), or for 3D type on a tile or plate `fit3d` from `src/cinema/kit/text3d.ts`: never a fixed font size, and always a safe margin inside a printed frame. Before you report, run `npx tsx render/qa-fit.ts --video <id> --from <your start> --to <your end>` in both aspects. A hand that holds or deals a card must hold it (no hand passing through a card), and stacked things must layer correctly.
- Don't edit files you don't own: `src/cinema/cinema.ts`, `song.ts`, `kit/*`, `hud.ts`, other builders' heroes, the score, timing, `video.ts`, `palette.ts` (use its colours), `look.ts`, the SHARED block of copy.ts. If you need a change there, describe it in your final report (or work around it locally).
- Git (shared tree, solo repo, branch main): commit small, focused, working steps and push after every commit (`git push origin main`; if rejected, `git pull --rebase origin main` then push). Commit only your paths: `git commit -m "..." -- <your files>`. For copy.ts use `python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/<short>/copy.ts "<YOUR BANNER>" "\n// =+ <NEXT BANNER regex>" <your other files...>`, and for EDIT.md the start "## <YOUR HEADING>" with end "\n## ". NEVER `git add -A`, `git commit -a`, `git stash`, `git reset --hard`, or checkout/restore other people's files. No attribution lines and no model identifiers in commit messages. Run `npx tsc --noEmit -p .` before every commit; never commit code that breaks the build.
- Review: the dev server runs at http://127.0.0.1:5178. Render frames with `npx tsx render/frames.ts --video <id> --at <times at each sync moment> --out <scratch dir>/<x> --sheet` (add `--w 1080 --h 1920` for portrait; default 1920×1080). LOOK at frames at full size (Read the PNGs), in BOTH aspects, for at least three review rounds against `docs/img/bar/`. Score yourself on every rubric row in docs/08-quality-bar.md (including Lyrics and Clarity) and keep going until each is 4+.
- Fill in your EDIT.md block: shot table (time · shot · what's on screen · file · copy group · constants), shared hero API summary, recipes for common edits.

## Final report (your last message)
What you built, every file, the shared heroes' API summaries, what you'd still improve, any shared-file changes you need from the director, and the paths of your final full-size review frames (both aspects).
```

Launch all five in one message, as background agents named `<prefix>-a` … `<prefix>-e` (No. 07 used `hc-`; No. 08 uses `ps-`). Then save the exact brief texts to `docs/progress/NN-slug-briefs.md` and commit them, so a later session can relaunch any builder word for word (see `docs/progress/08-point-a-stick-briefs.md`).

## While they build

- **Relay APIs.** When a shared hero lands, message every builder who uses it: the commit hash, the API summary, and where it's documented.
- **Settle conflicts.** Layout overlaps go to the hero's owner, who fixes the constants. Relay the new layout to everyone.
- **Fix shared kit yourself** (kit/*, look.ts, score, timing) and tell every builder. Commit kit fixes separately.
- **First-pass notes early.** Check each builder's first frames within about 20 minutes, to catch wrong directions cheaply.
- **Round-2 review.** When a builder reports, render its sections yourself in both aspects at full size and score them on the rubric. Send numbered notes. Each note says what's wrong at which time and aspect, and what the fix should achieve. Open with what works. Example (No. 07, builder A):

  > Director review of intro + v1 at full size, both aspects. This is strong work: the plumed shadow presenting THE MACHINE door (4.9 s) is a standout. Please do a round 2, then report back briefly:
  > 1. **Horses blown out on stage (22 s, 25 s).** Manes and legs glow almost white. Lower the footlight bloom and exposure on the team so they read as real chestnut-and-white draft horses with texture.
  > 2. **The robots swap needs its own moment (27.2–29.9).** Make the timeline card the full-frame hero on "And once it's built its robots" … then on "keeping" cut to card No. 1 so SEE: HORSES lands clean and large.
  > 3. **"The hopes!" (12.3–13.2) is tiny in both aspects.** Use the normal lyric scale.
  > 4. **9:16 at 28.5:** the read-along sits on the huge title letters. Reframe, or give the lyric a clear band.
  >
  > Commit and push as before, update your EDIT.md block if anything moves, then send me the new frame paths.

- **Sign-off** happens when every row is 4 or more in both aspects, `copy.ts` holds every word, and the EDIT.md block is complete. The director then does the seams pass and the release.

## If the session ends mid-build

Builders die with the session. The next session should:
1. Read `docs/progress/NN-*.md`. Each builder's status (briefed / API landed / round N done / signed off) is logged there by the director.
2. Read `git log` for each builder's last commits, and its EDIT.md block.
3. Launch a fresh builder for each unfinished slot with the same brief, plus a paragraph: "You are resuming builder X's work. Its committed state is <commit>. Done so far: … Remaining: …".
