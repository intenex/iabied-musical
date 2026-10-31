# Credits and rights (branch credits-r1, 2026-10-30)

The ask: before the public launch, build the separate credit screen that CLAUDE.md promises ("no credits inside the films… a separate credit screen"), audit every credit, deal with the 3D model whose page said "personal use only", and give the user a rights checklist. This note is the record and the checklist. Nothing here is legal advice: it states what was found and what to ask.

## RESUME HERE (2026-10-31)

- **`/credits` is live.** `credits-r1` was merged into main (4f337abd, 2026-10-30) and deployed. The CC BY models now carry their attribution in public, and the page is in Japanese and Chinese too (i18n-notes, b408dd82).
- **The sparrow swap (§2) is done, option A.**
  - No. 06's moon flock is the film's bullfinch (2ea9cec4), live as correct-nest r5 on 2026-10-30, and r6 now.
  - The hero loop moved to r6 with the bullfinch (890ad6b1), and No. 06's clean cut was re-cut (r2, then r3).
  - `assets/models.json` marks `bird` replaced with `appears: []`, so `/credits` no longer lists it. Nothing live uses the model.
- **Waiting on the user:** §3's questions (the ❓ items). Edit the page's words in `src/site/copy/credits.ts` to match their answers, and the Japanese and Chinese lines in `src/site/copy/lang/<lang>/`.
- **When a model is added or dropped,** update `assets/models.json` (its `appears` and `status`) and docs/models.md: /credits reads them. Data checks: `npx tsx --test src/site/credits/credits.test.ts`.

## The branch at its end (2026-10-30; merged since, history)

- **State:** branch `credits-r1` (worktree `out/wt-credits`, now removed), pushed, **not merged or deployed**. The main session reviews, merges and deploys.
  - `/credits` is built and checked at phone and desktop sizes (below).
  - The model audit is in `assets/models.json` and `docs/models.md`.
  - This checklist is waiting on the user (§3), and the sparrow swap on the director (§2).
- **Review it:** `./node_modules/.bin/vite --port <port> --strictPort --host 127.0.0.1` in a checkout of the branch, then open `/credits`.
  - Data checks: `npx tsx --test src/site/credits/credits.test.ts`.
  - Browser checks: `npx tsx tools/site/credits-qa.ts http://127.0.0.1:<port> <outDir>`.
- **Next, in order:**
  1. Merge credits-r1 and deploy, so the CC BY models finally carry their attribution somewhere public. Today they have none: the films carry no credits, by design.
  2. The director picks a sparrow option (§2). The recommendation, option A, is a one-line change plus re-renders of No. 06 and the hero loop.
  3. The user answers §3's questions. Edit the page's words in `src/site/copy/credits.ts` to match: for example, how the authors want to be credited.
- **Merging next to the other branches:** credits-r1 touches shared files only in small, additive ways:
  - one `Route` case, one `parseParts` case, one `pathFor` case and the `APP_PATH` regex in `state.ts`;
  - one import, one `metaFor` case and one render line in `App.tsx`;
  - `PAGES.credits` (and its `PageKey`) in `copy/site.ts`;
  - `MAIN` plus one route in `scripts/share-pages.ts`;
  - two keys at the end of `NAV` in `copy/nav.ts`;
  - one `<li>` in the menu's "More" list in `kit/Header.tsx`, and one footer `<a>` in `home/Home.tsx`.
  - launch-r1 adds `/credits` to the sitemap from `state.ts`. i18n-show will want the new words: `copy/credits.ts`, `NAV.creditsLabel` and `NAV.creditsLine`.

## 1. The page

**Where:** `/credits`, a real route. It has its own share head and its own Vercel route (`scripts/share-pages.ts`), and its tab title is "Credits · If Anyone Builds It: The Musical". It's linked from the homepage footer and from the phone menu's "More" list (the menu is shared, so Backstage's header has it too).

**The look:** the last page of a printed programme, on the night kit, with one idea throughout: each credit is set as *what it is*, a row of dots, *who made it*.
- The cover pairs the title with a contents list in the same dot-leader style. Each section's count is computed from the data.
- As you scroll, the sky warms from night to first light (0.12 to 0.62). It stops short of the sunrise, which belongs to the show's end.
- On phones the maker drops under the credit.

**What it lists**, in order:
1. **The book** (title, subtitle, authors, publisher, year, its site), credited as the source of the adaptation.
2. **In the films:** the 20 models that are in released films, grouped by film (No. 05, 06, 07). Each row gives:
   - what it is;
   - who made it (linked to their page);
   - the shot it's in;
   - its title, linked to its source;
   - its licence, linked to the licence text;
   - what the film changed (CC BY 4.0 asks us to say);
   - the upstream credit, for the three models built on other artists' models.
3. **Music and voices:**
   - Suno (the songs);
   - ElevenLabs (the scenes' stock voices, sound effects and room tone; the trailer's voice isolation and one cloned line);
   - Eleven Music (the trailer's score).
4. **Type:** Fraunces, Inter Tight, Martian Mono and Big Shoulders Display (self-hosted), plus Noto Serif and Sans JP/SC and M PLUS 1 Code (Google Fonts, for the other languages). All are under the SIL Open Font License 1.1.
5. **Code and data:**
   - the libraries the site ships: React (MIT), three.js (MIT), hls.js (Apache 2.0) and troika-three-text (MIT);
   - the CMU Pronouncing Dictionary (BSD 2-Clause; the lip-sync);
   - the AlphaFold Protein Structure Database (CC BY 4.0; Backstage's protein).
6. **How it was made:** Whisper with torchaudio's aligner and librosa, Demucs, Playwright, FFmpeg, and Vite.
7. **Licence notices:** links to the full text of every licence the page names, and the CMU dictionary's notice in full. Its BSD licence asks for the notice with binary copies, and the lexicon ships inside the films' renderer (`/studio/` is part of the site build).

**Built from data:**
- The models come from `assets/models.json`, through each entry's fields: `what`, `by`, `profile`, `appears`, `changes`, `basedOn` and `status`. `docs/models.md` › Adding a model explains each one.
  - A model shows up once its `appears` names a song.
  - The five unused models and the three sample libraries have an empty `appears` and a `status` that says why.
- Everything else, and every word on the page, is in `src/site/copy/credits.ts`.
- `src/site/credits/credits.test.ts` checks:
  - every model in a film has a full credit;
  - every library in `package.json` `dependencies` has a row, under the licence its own package declares;
  - every font in `public/fonts/fonts.json` and `src/i18n/langs.ts` has a row;
  - every licence and song id exists.
- Files: `src/site/credits/{CreditsPage.tsx, credits.css, data.ts, credits.test.ts}`, `src/site/copy/credits.ts`.

**Checked (Chrome for Testing, through `render/browser.ts`, with `tools/site/credits-qa.ts`):** desktop at 1440x900 and phone at 390x844 (DPR 2, touch), plus reduced motion.
- No horizontal overflow at either size: the page's `scrollWidth` equals the window, also with the notice open.
- The keyboard reaches everything in order: skip link, header, the contents, then every credit link. Every stop shows the focus ring, and the notice opens with Enter.
- Every `#` anchor resolves. A deep link like `/credits#no-06` lands under the header on a fresh load, after the fonts settle.
- The homepage footer link and the phone menu link both open the page at its top.
- No console errors.
- Links:
  - All 27 non-Sketchfab external links answer 200 except two. The book's site gives scripted requests a 429, though it's live and already linked from What Now. Big Shoulders' Google Fonts page moved to `/specimen/Big+Shoulders` and is fixed.
  - Every Sketchfab model and upstream link was checked through the public API. The sparrow's page is gone, so the page names it without a link.
- The screenshots were in the session scratchpad, which is cleaned up at the end. To make new ones with a dev server up, run `npx tsx tools/site/credits-qa.ts http://127.0.0.1:<port> <outDir>`. It writes the screenshots and a JSON report of every check above.

**Weak or open:**
- The song pages for Nos. 05, 06 and 07 could link "credits for this film" to `/credits#no-05` (and #no-06, #no-07). Those anchors exist, but the song pages are outside this branch.
- The copy is a draft for the user. In particular:
  - check the book line ("its parables and its story of an AI called Sable");
  - the public mention of the cloned trailer line (§3, item 4).

## 2. The "personal use only" model: the sparrow

**What:** "Animated Sparrow – 3D Animal Model" by AnimalMesh 3D. Its id is `bird` and its file is `assets/models/sparrow/`.

**Where it appears:**
- **No. 06 Correct Nest, the opening, shot B, about 0:08.8 to 0:11.4.** This is the flock of 15 sparrows that crosses the moon in silhouette on "there lived a people of birds", then glides down to the hill.
  - Code: `src/cinema/songs/nest/sections/intro.ts`, `new Flock(FLOCK_N, { env, model: 'bird' })`. The flock is visible only in shot B.
  - Every other bird in the film is the bullfinch (`dove`, FourthGreen, CC BY 4.0). That includes the two bird-people, the elder, the festival crowd and the v3 flocks, because `cn-birds.ts` defaults to it.
- It's in every release of No. 06, in both aspects, and in the Show (/show), which plays the same film.
- **The homepage hero loop:** `tools/trailer/hero.json` shot `moon` takes No. 06 from 8.9 s at 0.317x speed, which is the flock crossing the moon. This is live as hero r5 (`HERO_REV`); the r4 rollback has it too.
- The No. 06 clean cut, once it goes live (it isn't yet in `CLEAN_LIVE`).
- **It is not in** trailer r5 (its No. 06 shots are at 49.8 s and 171.4 s), the song page's stills (the first is at 11.62 s, the bullfinch), or No. 06's share card or tile preview (both at 49.7 s).

**The licence, as found:**
- The download's `license.txt` (2026-10-01) says "CC-BY-4.0 … Author must be credited. Commercial use is allowed".
- The model page's description, recorded in docs/models.md at download time, said "personal use only; commercial use only for versions purchased on Fab or Patreon".
- The user decided on 2026-10-01 that the musical is free and non-commercial, so the free version was fine.
- **New, 2026-10-30:** the model page and the author's account are gone from Sketchfab. The API answers 404 for the model, for a search of the author's name, and for the account. The terms can no longer be re-checked, and the credit's source link is dead.

**Is it usable for a public, free, non-commercial site?** These are the facts, not a ruling:
- CC BY 4.0 allows public and even commercial use with credit. The licence says it can't be revoked for copies already received.
- But the author's own note contradicts the licence they picked. "Personal use" is narrower than "non-commercial": it doesn't plainly cover showing the model to the public on a website.
- A careful reading is that the author meant "free for personal use; buy it on Fab or Patreon for anything else". Our use is free, but public.
- With the page gone, nobody can confirm which they meant. It's the one model in the films whose terms are ambiguous, which is why we replace it.

![The sparrow now, and the options](../img/credits/sparrow-options.jpg)

(`docs/img/credits/sparrow-options.jpg`: frames from the live No. 06 r4, and the candidates' Sketchfab thumbnails.)

**Options:**

- **A. The bullfinch already in the film (recommended).** "Dove Bird Rigged" by FourthGreen ([page](https://sketchfab.com/3d-models/dove-bird-rigged-6b91be2a28fb4404a2d57d5ca98bd4dc), CC BY 4.0, a clean page, already credited).
  - It needs no download and no new credit.
  - The bird-people are bullfinches everywhere else in the film, so the opening flock would finally match its heroes: the lyric is "a people of birds", and that flock *is* them.
  - `Flock` already flies, glides and lands the bullfinch, since No. 06's other flocks use it by default.
- **B. A real sparrow: "Song Sparrow – in Flight" by OSU Multimedia** (Oregon State University Ecampus; [page](https://sketchfab.com/3d-models/song-sparrow-in-flight-1617172435ed42cbbf2d410450398f85), CC BY 4.0, 3.4k faces, one flight animation, no extra terms in its description). Its perched twin is ["Song Sparrow"](https://sketchfab.com/3d-models/song-sparrow-05d4e213db934c4eb8aba87316dee89e) (CC BY 4.0).
  - It's the same subject, from an institution.
  - It needs the user to sign in and download it (we never do), a new `RIG` entry in `cn-birds.ts` (its bone and clip names, its facing) and a look check in silhouette.
- **C. "Purple Finch – in Flight" by OSU Multimedia** ([page](https://sketchfab.com/3d-models/purple-finch-in-flight-e72d22542a7c4caa83389c9d6dbd3556), CC BY 4.0). It's a finch rather than a sparrow, with the same costs as B.
- **Ruled out:**
  - "Sparrow Raven 9 animations" (prizrakh) is marked CC BY, but its description says "free use only with unreal engine" (an Epic Paragon asset): the same kind of conflict we're escaping.
  - "Sparrow – Quirky Series" (Omabuarts Studio, CC BY 4.0) is a cartoon, the wrong look.
  - No CC0 animated sparrow turned up on Sketchfab (searched with `license=cc0`), in Smithsonian Open Access 3D (no songbirds) or on the web. Kenney's and similar packs are stylized.

**The swap, for option A** (the director's call; it needs a film re-render, so it wasn't done here):
1. In `src/cinema/songs/nest/sections/intro.ts`, change `const flock = new Flock(FLOCK_N, { env, model: 'bird' });` to `const flock = new Flock(FLOCK_N, { env });`. Also fix the header comment that says "cn-birds.ts (the real sparrow model)".
2. Check shot B (about 8.5 to 11.6 s) at full size in both aspects: the crossing, the glide and the landing.
3. Re-release No. 06, following the handoff's pattern: `ONLY="06" nohup bash tools/mvqa/releasesome.sh <sha> > /dev/null 2>&1 &`.
4. Rebuild the hero (`tools/trailer/hero.py` with `hero.json`, a new `HERO_REV` in `src/site/home/media.ts`), and re-cut No. 06's clean cut before it joins `CLEAN_LIVE`.
5. In `assets/models.json`, set `bird.appears` to `[]` and its `status` to the release that replaced it. `/credits` then drops the sparrow by itself.

For option B or C, after the user's download: add the model's entry to `assets/models.json` (with `appears` and `changes`) and a row to docs/models.md, add its rig to `cn-birds.ts`, set the intro flock's `model` to the new id, and then follow steps 2 to 5.

## 3. Rights checklist

Each item has the evidence found and the question for the user. ✅ means clear as found. ❓ needs the user's confirmation. ℹ️ is for information.

### Clear as found

1. ✅ **3D models in the films:** 20 models, all free and none paid, all CC BY 4.0.
   - Checked against each download's `license.txt` and the Sketchfab API on 2026-10-30.
   - `/credits` gives each one the title, the creator (under the name they publish as), the source link, the licence link and what changed. It adds the upstream credits CC BY asks us to keep, for the wolf, Labrador and cat, which kenchoo built on "Grey Wolf" and "Dog" by all of life and on "3d modelling my cat: Fripouille" by guillaume bolis.
   - The model files are never redistributed: they're gitignored and served only to local renders (`vite.config.ts` `modelsDir`). Only rendered pictures go out.
   - **Gap until the merge:** the films carry no credits by design, so today these models have no attribution anywhere public. `/credits` closes that.
2. ✅ **Unused downloads:** `ape`, `redwood`, `sperm-whale`, `scorpion` and `scorpion-detail` were downloaded for No. 02 but never loaded by any film, so they need no credit. docs/models.md said "No. 02"; that's corrected.
3. ✅ **Fonts:** all are under the SIL Open Font License 1.1.
   - The four self-hosted families keep their copyright and licence in the font files' metadata, as the OFL allows, and `/credits` credits them.
   - The Japanese and Chinese families load from Google Fonts.
   - A few shots in the book films' set textures fall back to macOS system fonts as rendered pixels (Chalkboard SE, Marker Felt and others in `look/toy/set-tex.ts`). That's ordinary use of fonts that come with the Mac, and they need no credit.
4. ✅ **Libraries the site ships:** React, three.js and troika (MIT) and hls.js (Apache 2.0), credited with their copyright holders and licences. The build tools (Vite, TypeScript, esbuild) and Playwright aren't distributed.
5. ✅ **Data:**
   - The CMU Pronouncing Dictionary (BSD 2-Clause): its full notice is in the source (`src/show/cmu-lexicon.ts`) and now on `/credits`.
   - AlphaFold DB (CC BY 4.0): credited in its Backstage exhibit and on `/credits`.
   - The orrery's masses are public facts (the NASA fact sheet).
6. ✅ **Images on the site:** none are third-party. Posters, tiles and share cards are frames of our own films, and Backstage's diagrams are drawn in code.
7. ✅ **Long quotations:** none on the site. A search of `src/site` and `src/observatory` for curly-quoted passages of 25 words or more found none. Research is summarized and linked.

### Needs the user's confirmation

1. ❓ **Permission to adapt the book.**
   - The facts:
     - The copyright page reads "Copyright © 2025 by Eliezer Yudkowsky and Nate Soares", published by Little, Brown and Company, a division of Hachette Book Group. Its printed contact for permission to use material is permissions@hbgusa.com.
     - The musical adapts the book's argument chapter by chapter, its parables (the bird-aliens of No. 06, among others) and its Part II story of Sable.
     - It uses the book's title as its own name, and four chapter titles as song titles: "Grown, Not Crafted", "I Don't Want to Be Alarmist", "Shut It Down" and "Where There's Life".
     - It plans to move to the domain everyonewilldie.com.
     - The site calls itself "an independent, non-commercial adaptation" (homepage, menu, What Now, the Show's cards and `/credits`).
     - No record of permission was found in the repo or the docs.
   - Ask the authors (or their agent: dramatic and adaptation rights usually sit with the authors) and/or the publisher:
     - Are they happy with an adaptation as a free musical?
     - Is the use of the title, and of the domain, OK?
     - How do they want the source to be credited? `/credits` says "Based on *If Anyone Builds It, Everyone Dies: Why Superhuman AI Would Kill Us All* by Eliezer Yudkowsky and Nate Soares (Little, Brown and Company, 2025)".
     - Do they want a disclaimer of endorsement worded a particular way?
2. ❓ **Quotations from the book.**
   - The site quotes:
     - the book's last line on What Now ("Rise to the occasion, humanity, and win.", 7 words);
     - about 20 short phrases of 1 to 8 words in the song notes (for example "devilish lie" and "alchemy phase"), always attributed.
   - The films' cards cite the book ("SOURCE: IF ANYONE BUILDS IT, EVERYONE DIES · CH. 12").
   - Short attributed quotation is common practice. Fold it into the ask in item 1.
3. ❓ **Suno: which plan made each song.** Suno's Terms (last revised 2026-08-10, effective 2026-09-03), read 2026-10-30, say:
   - Free or Basic outputs may be used only for "lawful, personal and non-commercial purposes", and there's no transfer of ownership. Suno's help pages add that free songs "can be shared using your Suno link".
   - Pro and Premier: Suno assigns you its rights in what you make while subscribed. Commercial use is limited to downloads your tier allows, and it's perpetual after you cancel.
   - Remixes of someone else's song are jointly owned and non-commercial only, on any plan.
   - Suno "makes no representation… that any copyright will vest in any Output".
   - Showing the songs to the public on a website is more than "personal" use, so **ask: was every one of the 19 takes (and anything cut into the overture and curtain-call medleys) generated while on Pro or Premier?** Were any made with Cover or Remix from audio that wasn't yours?
   - The songs' own stems are reused under the book scenes and in the trailer. That's fine if you hold the rights to the takes.
4. ❓ **The trailer's cloned narrator.**
   - The facts:
     - `tools/trailer/vo/numbers.mp3` ("Nobody knows how the numbers make it talk") is an ElevenLabs Instant Voice Clone of No. 10's narrator, made from the Suno take ("IABIED trailer narrator (sixteen)", docs/progress/trailer.md).
     - No. 05's narrator was cloned too, but isn't used.
     - No real person's voice or consent is involved: the voice is Suno's synthetic singer.
     - But Suno's Terms (User Conduct) bar using "any Output… to power, enable or train other artificial intelligence and machine learning models", and making a voice model from a Suno output plausibly falls under that.
     - ElevenLabs' Terms (updated 2026-10-09, §4(b) and 4(g)) ask that you upload only voices you're authorized to share and inputs you have all the rights to.
     - Lower risk, but the same clause's wording: Suno outputs were also run through ElevenLabs' voice isolator (the trailer's narration), an OpenAI audio model (to pick takes) and local Whisper and Demucs (the lyric timing). None of these trains a model.
   - **Ask:** Suno support, whether a voice clone made from your own Suno output is allowed on your plan. Or decide now: re-voice the line with an ElevenLabs stock voice, or cut it. Delete the unused clones in the ElevenLabs account. `/credits` currently says the line "is an ElevenLabs voice made from the narrator of No. 10"; edit `SOUND` in `copy/credits.ts` if that changes.
5. ❓ **ElevenLabs: the plan.**
   - The terms (2026-10-09) allow commercial use on paid plans and non-commercial use only on Free. ElevenLabs' help centre says free-plan content must always be attributed.
   - The project used the API for music and for an instant voice clone, which need a paid plan, so it was probably on one.
   - **Confirm** a paid plan covered every generation: the book scenes' voices since 2026-10-07, sound effects, music and the clone. `/credits` credits ElevenLabs either way.
6. ❓ **Eleven Music (the trailer's score).**
   - The facts:
     - The trailer's score was made with ElevenLabs' music model `music_v2_5` (`tools/trailer/score.py`).
     - Eleven Music's model-specific terms (updated 2026-10-09) give every self-serve plan "online and offline commercial use, excluding film, TV, radio, Studio Games". Only "Enterprise Music" lists no exclusions.
     - The Free plan also requires attribution ("denote Eleven Music when distributing").
     - The page doesn't name the v2 family.
   - **Ask ElevenLabs:**
     - Is a web trailer for a free online musical "film" in their sense?
     - Does that table govern `music_v2_5`?
     - Which plan covers it?
   - If it's unclear, the trailer could run on the songs alone.
7. ❓ **The sparrow:** pick an option in §2. A is recommended.
8. ❓ **Names on `/credits`:**
   - The house rule is "no real living people named in lyrics or visuals". `/credits` is the one exception:
     - it names the book's two authors, as the adaptation credit;
     - it names the asset creators by the names they publish under, as their licences require (for example Matthew Collings, Robin Butler, Bohdan Lvov, Jason Johnston).
   - Confirm this is wanted.

### For information

1. ℹ️ **The orrery has Sketchfab's NoAI tag.** Sketchfab's terms (since 2023-03-23) bar using NoAI uploads "in datasets for, in the development of, or as inputs to generative AI programs".
   - The film renders it in three.js, which isn't generative AI.
   - But if character shots are ever replaced with generated video (docs/progress/trailer.md), keep No. 07's orrery shots (v4 B) out of anything fed to a video model.
2. ℹ️ **The lyric-timing models:**
   - Whisper (MIT) and Demucs (MIT) are fine for any use.
   - torchaudio's MMS forced-alignment weights are CC BY-NC 4.0 (torchaudio's docs), which is fine for a non-commercial project. If the project ever earns money, ask whether timings made with it are affected.
3. ℹ️ **The scene-score samples:**
   - The Salamander Grand Piano is CC BY 3.0 and needs credit. Sneakybass and the bigcat cello are CC0.
   - They're in no released film yet: cues A and F are tests sent to the user.
   - When a cue ships, add its film to those entries' `appears` in `assets/models.json`, and they appear on `/credits` with their licences (CC BY 3.0 and CC0 are already in `LICENSES`).
4. ℹ️ **The "gentleman" model** (abauerenator, 2026) was noted at download as an AI-generated-looking figure.
   - Sketchfab's terms ask creators to tag generative-AI uploads `CreatedWithAI`, and it isn't tagged.
   - It's credited as CC BY 4.0 like the rest.
   - Nothing to do unless its page changes.

## Sources (read 2026-10-30)

- Sketchfab public API, `https://api.sketchfab.com/v3/models/<uid>`, for every model and upstream model. Each download's `license.txt` in `assets/models/<id>/`.
- Suno Terms of Service, <https://suno.com/terms>. Suno help, "What rights do I have with the free plan?", <https://help.suno.com/en/articles/9601601>.
- ElevenLabs Terms of Use, <https://elevenlabs.io/terms-of-use>. ElevenLabs help, "Can I publish the content I generate on the platform?", <https://help.elevenlabs.io/hc/en-us/articles/13313564601361>. Eleven Music model-specific terms, <https://elevenlabs.io/eleven-music-model-specific-terms>.
- Sketchfab's NoAI tag: <https://sketchfab.com/blogs/community/introducing-the-noai-createdwithai-tags/>; CG Channel's report of the terms, <https://www.cgchannel.com/?p=144119>.
- torchaudio `MMS_FA` documentation, in the aligner venv's `torchaudio/pipelines/_wav2vec2/impl.py`.
- The book's copyright page, in the epub at `ref/book/` (gitignored).
