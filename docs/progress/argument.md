# The Argument (WP-D): Doubt and Map merged into one page (2026-10-29)

The site rebuild's work package WP-D ([docs/site-review.md](../site-review.md) 3.4 and WP-D; the shared brief is [docs/site-builders.md](../site-builders.md)), built by the `argument` agent on the night kit ([site-rebuild.md](site-rebuild.md)).

## RESUME HERE

- **Branch `site-argument`**, pushed to origin, not merged, not deployed. Worktree: `/Users/intenex/code/iabied-musical/out/wt-argument` (from main 42fb3a61).
- **State:** the page is built and reviewed at 1440x900 and 390x844 (DPR 2, touch), with reduced motion. Typecheck and the structure test pass.
- **Next:**
  1. Review and merge `site-argument` into main. It touches only its own files plus the argument/doubt/map lines of `src/site/App.tsx` and `src/site/state.ts` (see "Outside the package" below).
  2. On merge, delete `DoubtPicker` and `Constellation` from `src/site/views.tsx` (now unrouted) and their CSS in `styles.css` (`.doubt*`, `.map*`); `PAGES.map` in `copy/site.ts` is then unused.
  3. WP-F: point the Observatory's Skeptic's Desk and Argument Atlas here (`#/argument`, `#/argument/<doubt-id>`, `#/map`).
- **Commands** (from the worktree):
  - dev: `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3 ./node_modules/.bin/vite --port 5272 --strictPort --host 127.0.0.1` (media server: `python3 tools/trailer/serve.py 8790` from the main checkout)
  - typecheck: `npx tsc --noEmit -p .`
  - structure test: `npx tsx --test src/site/argument/argument.test.ts`
  - screenshots (Chrome for Testing): `npx tsx ../argument/shoot.ts <outDir> http://127.0.0.1:5272 <spec.json>`; interaction checks: `npx tsx ../argument/flow.ts http://127.0.0.1:5272` (both in `out/argument/`, gitignored)

## What it is

`#/argument` (also `#/doubt`; `#/map` lands at the thread; `#/argument/<doubt-id>` opens that doubt's answer and is what the address shows while one is open):

- **"Which part don't you *buy*?"** The title sets itself word by word; the lede states the book's claim in one sentence.
- **The chain** (`Chain.tsx`): the argument at a glance under the claim. The claim, the six steps and dawn as links on one golden line (each scrolls to its step and focuses its sentence), every song a dot between them, lit amber once watched. It draws itself once as the page opens. Hovering or focusing a doubt below lights the step that doubt pushes back on.
- **The doubts:** eighteen, in five kinds: *It won't happen. It's just a tool. It'll be on our side. We'd keep it in check. There's no stopping it.* Each carries the number of the step it pushes back on, as on the chain. Picking one opens its answer in place and brings it into view (with the step's sentence when it fits), moving focus to the answer.
- **In your own words:** the text goes to the guide (App.tsx's seed, as `DoubtPicker` did: the song page opens with the Talk rail answering).
- **The thread** (`Thread.tsx`): the claim, then the homepage's six ideas as the six steps, top to bottom, all nineteen songs on it in running order. Desktop: each step is a spread on either side of the thread, its sentence, gloss and "Don't buy it?" doubts on the left, its songs (the kit's `SongTile`, laid flat) on the right, its number on the spine above. Under 980px (where the header folds into Menu): one column, the thread down the left, songs laid flat on tablets and standing up on phones (under 560px). The thread is SVG over DOM, measured from the markers and films; between songs it is the catalog's `dependsOn` link (a link that skips along the thread would draw as an ink arc). The gold draws itself down the page as you read, a glowing needle at its head, and lights each step's number as it reaches it; under reduced motion it is all there, still. Watched songs are lit amber on the thread, the chain and in the count under the thread's title.
- **Deep links** (they work from outside and while you're on the page):
  - `#/argument/<doubt-id>` opens that answer (the catalog's `DOUBTS` ids, plus `no-motive`): `prediction`, `timelines`, `alarmist`, `autocomplete`, `we-control-it`, `no-wants`, `train-it-nice`, `smart-is-kind`, `keep-us`, `no-motive`, `unplug`, `how-exactly`, `iterate`, `experts`, `race`, `benefits`, `cant-stop`, `hopeless`;
  - `#/argument/<step>` goes to a step and focuses its sentence: `claim`, `grown`, `wanting`, `not-kind`, `no-fair-fight`, `one-try`, `stop-it` (the Songs page's `#/songs/<slug>` names), or `#/argument/step-1` .. `step-6`;
  - `#/argument/ask/<question>` puts a question in the guide's box and focuses it (the visitor still sends it);
  - `#/map` goes to the thread; `#/argument` (the header's door) goes back to the top.
- **Each answer card** (`DoubtCard.tsx`): the doubt at its strongest, the book's answer in two sentences, "In fairness" (what the book concedes or leaves open), the song that answers it (its still, title and hook), sometimes a second song, and the chapters it comes from. Esc or Close shuts it and returns focus to its chip.
- **The end:** the thread ends in a sunrise: "It hasn't been built yet." with What Now and the whole musical.
- The sky warms from midnight to dawn as you scroll (`useScrollDawn`).

## Files

- `src/site/copy/argument.ts`: every word (the page's lines, the five kinds, the seven sections with their glosses, short names and songs, the eighteen doubts). The six steps' sentences are `IDEAS` in `home/programme.ts`, so the homepage and this page always agree.
- `src/site/argument/`: `ArgumentPage.tsx`, `Chain.tsx`, `Thread.tsx`, `DoubtCard.tsx`, `data.ts` (the thread's shape), `argument.css`, `argument.test.ts` (each doubt in one kind and one step, all nineteen songs once in running order, two-sentence answers, every song answers some doubt).

## The content

Written from a full read of the book (`ref/book/chapters/`, all chapters) and the song briefs. Each doubt cites its chapters. Choices worth knowing:
- An eighteenth doubt was added ("Why would it want us dead? It doesn't hate us.", answered by No. 12 from Ch. 5 and 9), so every song answers at least one doubt. The catalog's `DOUBTS` (17, used by the guide's offline mode in `server/talk.ts`) is unchanged.
- "Unplug" is answered by No. 08 Point a Stick ("Are you trapped inside your skull?"), also No. 11; "the cures" by No. 15 Lead Into Gold (the alchemist's promise to feed the town).
- The concessions are the book's own: it can't say when or how (Intro, Ch. 6, Coda); it takes no side on machine feelings (Ch. 3); today's AIs mostly behave and seem shallow (Intro, Ch. 4); an AI that cared could leave Earth alone, and crafted minds could value joy (Ch. 5); some engineering curses have been beaten (Ch. 10); interpretability researchers are heroes and many in the field are sincere (Ch. 11, 12); the authors aren't treaty experts, a halt only buys time, and it might not happen in time (Ch. 13, 14); its killing us on purpose is a bet (Ch. 9).
- No living people are named; quotes are paraphrased.

## Outside the package

- `src/site/App.tsx`: the `doubt` and `map` routes render `ArgumentPage` (on its own sky), both titled "The Argument"; `DoubtPicker` and `Constellation` are no longer imported.
- `src/site/state.ts`: `{ view: 'doubt'; focus?: string }` (`#/argument/<doubt|step|ask/...>`), and `#/map` now parses as `{ view: 'doubt', focus: 'map' }`; `hashFor` writes both back. The `{ view: 'map' }` variant stays in the type (the header's `doorOf` and `views.tsx` use it), so no kit file changed.
- `src/site/App.tsx` was rewritten against main's newer App.tsx (What Now) so the merge is clean: `git merge-tree --write-tree main site-argument` reports no conflict, and the merged tree typechecks, passes the structure test and renders (checked in a temporary worktree, since removed). After the merge, `{route.view === 'map' && <Constellation />}` and the `DoubtPicker`/`Constellation` imports are dead code to delete with the components.
- **Site consistency to settle on merge:** main's Songs page (`IDEA_FILTERS` in `copy/songs-index.ts`) files some songs under different steps: Easy Call under "A way to stop it" and And Yet under "No fair fight" (here both set up the claim), Sixteen Hours under "It learns to want" (here with the rest of the Act Two story under "No fair fight"), I Don't Want to Be Alarmist and Ladder in the Dark under "Only one try" (here under "A way to stop it"). This page's thread needs each step's songs to run in order (it draws the `dependsOn` chain), and the book's Part II story is its answer to "how could it win?" (the end of Ch. 6), so the mapping here follows that; the step names and slugs already match. One canonical mapping (one of the two) would be better.
- Main's `SongTile` gained a `seen` label (the Songs page's amber "Seen"); after the merge, pass it here too (`seen={watched.has(song.id) ? SONGS_PAGE.seen : undefined}` or a word in `copy/argument.ts`).

## Evidence (`/Users/intenex/code/iabied-musical/out/argument/`, gitignored)

- Before: `before/small/` (doubt-d, map-d, home-d-ideas, home-d-prog).
- After, `v10/`: `d-top.png`, `m-top.png` (the opening), `d-strip-sheet.jpg` and `m-strip-sheet-1/2.jpg` (the whole page, top to bottom, with four songs watched; frames in `small/`), `overview-d.jpg` (the whole desktop page in one frame), `d-card.png`, `m-card.png` (an answer opened by link), `d-reduced.png`, `m-reduced.png` (reduced motion, at `#/map`).
- `v8/`: in-between widths (1024, 1100, 900). `reg/`: the other routes after the route change (home, songs, now, a song, the phone menu).
- Interaction checks (`flow.ts`): keyboard order, a doubt picked by keyboard (focus to the answer, the address becomes `#/argument/<id>`), Esc returns focus to the chip, the chain's links, hover lighting a step, the own-words box reaching the guide, `#/doubt`, `#/map`, `#/argument/<id>` on a phone, no sideways overflow.
