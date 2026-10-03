# ft-e resume note (No. 13, br + final)

## Done (2026-10-03)
- br: `sections/br.ts` (shots S1–S6), `br-world.ts` (the woodcut sets: probe + cut cord, reactor gauge, padlock cutaway with the rules, grown tangle, alchemist + reactor + both counters), `br-wood.ts` (white-line woodcut material + woodcut sky), `br-art.ts` (banderoles, dial face, signs), `br-hud.ts` (curses card, caption, slates, meter), `br-flood.ts` (the red flood on A's page).
- final: `sections/final.ts` (P poster, F1–F8, END), `final-poster.ts` (constructivist poster), `final-set.ts` (B's ChorusSet + rewind pages, tape, AI light, post, hook/stamps, pad counters), `final-end.ts` (end card slips).
- Words: copy.ts E block (BR, FINAL). Times: `e-time.ts` (+ B's chorusTimes for the final).

## Next
- Polish rounds (see the latest review notes in the commit log); portrait pass; qa-fit both aspects; EDIT.md › E block.

## Commands
SP=<scratchpad>/ft-e
npx tsx render/frames.ts --video try-3d --at 126.4,127.2,128.0,129.4,131.0,132.6,134.2,135.9,137.5,139.5,141.5,143.5 --out $SP/rN --sheet   (add --w 1080 --h 1920)
npx tsx render/frames.ts --video try-3d --at 144.5,145.3,146.2,147.2,148.5,149.7,151.0,152.3,153.0,154.8,156.5,158.3,160.6,162.2,163.8,165.5,167.5,169.5,170.5,172.5,175.0,177.5,179.5 --out $SP/fN --sheet
npx tsx render/qa-fit.ts --video try-3d --from 125.6 --to 180  (and --w 1080 --h 1920)
python3 tools/dev/commit-block.py "<msg>" src/cinema/songs/try/copy.ts "// ============================================================== E · BR + FINAL (builder E)" "\Z" <files>
