# al-d working note (No. 16, builder D: v3 + today + bridge; the press)

Brief: `docs/progress/16-i-dont-want-to-be-alarmist-briefs.md` › Every builder + al-d. Edit map: `src/cinema/songs/alarm/EDIT.md` › D.

## Done
- **al-press v0 (shared hero)** committed 4edcbe5: Newspaper (halftone in the shader, fold, spin-in), LanternSlide (dyes stray and pool, mask, projected plane, plate), PrintedCard (doily, transcript, pass, calendar; rubber stamps). Used by al-b (chorus slides) and al-a (v1-art).
- **v3, today, bridge first passes** (b31d698, f4f2fbf): every shot keyed to words (`d-time.ts`), all words in copy.ts (PRESS, D_V3, D_TODAY, D_BRIDGE), both aspects composed (desk and tea re-lay their props for 9:16; the cartoon is bigger in 9:16).
- Lighting pass for contrast (one key with falloff, dark walls); the Ferris wheel against the station's plume; the studio recomposed; the test-box photo repainted.

## Next (in order)
1. Review rounds 2–3 at full size in both aspects against docs/img/bar and ref/styles (11 newspaper, 16 pencil line): score every rubric row.
2. Town: richer foreground (a bench, the park's bumper-car pavilion), the glow brighter on "blew".
3. Wedding: C's sculpted figures when they land; warmer room light pool; more visible specks.
4. Bridge: cleaner metamorphoses (galaxy → sea), the dark house's smoke (spread, less flat orange on the walls).
5. al-press polish for the peers: the slide's glass light (uneven lamp, fringe at the mask edge), stronger dye pooling.
6. qa-fit both aspects; qa-contact on the stamp and the sweep.

## Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
SP=<scratchpad>/al-d
npx vite build --outDir $SP/dist --emptyOutDir && npx vite preview --outDir $SP/dist --port 5214 --strictPort --host 127.0.0.1 &
npx tsx render/frames.ts --video alarm-3d --base http://127.0.0.1:5214 --at <times> --out $SP/rN --sheet   # + --w 1080 --h 1920
```
