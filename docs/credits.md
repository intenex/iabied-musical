# Credits and rights

The site's credits page is **/credits**. It reads `assets/models.json`: a model appears there once its entry lists where it `appears`. This note holds how the page works and the rights checklist (researched 2026-10-30; nothing here is legal advice).

- **When a model is added or dropped,** update `assets/models.json` (`appears`, `status`) and [models.md](models.md). Check with `npx tsx --test src/site/credits/credits.test.ts`.
- **Waiting on the user:** the ❓ items in the checklist. Put the answers in `src/site/copy/credits.ts` and its translations in `src/site/copy/lang/<lang>/`.
- **The sparrow model (`bird`) is out of use.** Its page said "personal use only", so No. 06 flies the bullfinch (`dove`) instead. Don't bring it back.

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

## 2. Rights checklist

Each item has the evidence found and the question for the user. ✅ means clear as found. ❓ needs the user's confirmation. ℹ️ is for information.

### Clear as found

1. ✅ **3D models in the films:** 20 models, all free and none paid, all CC BY 4.0.
   - Checked against each download's `license.txt` and the Sketchfab API on 2026-10-30.
   - `/credits` gives each one the title, the creator (under the name they publish as), the source link, the licence link and what changed. It adds the upstream credits CC BY asks us to keep, for the wolf, Labrador and cat, which kenchoo built on "Grey Wolf" and "Dog" by all of life and on "3d modelling my cat: Fripouille" by guillaume bolis.
   - The model files are never redistributed: they're gitignored and served only to local renders (`vite.config.ts` `modelsDir`). Only rendered pictures go out.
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
     - `tools/trailer/vo/numbers.mp3` ("Nobody knows how the numbers make it talk") is an ElevenLabs Instant Voice Clone of No. 10's narrator, made from the Suno take ("IABIED trailer narrator (sixteen)", tools/trailer/README.md).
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
8. ❓ **Names on `/credits`:**
   - The house rule is "no real living people named in lyrics or visuals". `/credits` is the one exception:
     - it names the book's two authors, as the adaptation credit;
     - it names the asset creators by the names they publish under, as their licences require (for example Matthew Collings, Robin Butler, Bohdan Lvov, Jason Johnston).
   - Confirm this is wanted.

### For information

1. ℹ️ **The orrery has Sketchfab's NoAI tag.** Sketchfab's terms (since 2023-03-23) bar using NoAI uploads "in datasets for, in the development of, or as inputs to generative AI programs".
   - The film renders it in three.js, which isn't generative AI.
   - But if character shots are ever replaced with generated video (tools/trailer/README.md), keep No. 07's orrery shots (v4 B) out of anything fed to a video model.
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
