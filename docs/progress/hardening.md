# Hardening and sharing (WP-H), 2026-10-29

The site rebuild's last package ([docs/site-review.md](../site-review.md) 3.8 and WP-H; the shared brief is [docs/site-builders.md](../site-builders.md)), done by the `hardening` agent after the homepage, the Show, Songs, the song pages, The Argument, What Now and Backstage were merged.

## RESUME HERE

- **Branch `site-hardening`**, pushed to origin, not merged, not deployed. Worktree: `/Users/intenex/code/iabied-musical/out/wt-hard` (from main 27aea92e).
- **Done:** dead code deleted; the rebuilt pages scroll the document; real paths with the old `#/` links still landing; per-song share cards and per-path link-preview heads with their Vercel routes.
- **In progress:** the Backstage follow-ups, the accessibility and motion audit, the polish pass.
- **Commands** (from the worktree):
  - dev (port 5275): `VITE_TRAILER_BASE=http://127.0.0.1:8790/r3 ./node_modules/.bin/vite --port 5275 --strictPort --host 127.0.0.1` (media: `python3 /Users/intenex/code/iabied-musical/tools/trailer/serve.py 8790`)
  - typecheck: `npx tsc --noEmit -p .`; tests: `node --import tsx --test $(find src/observatory server/observatory src/site -name '*.test.ts' | sort)`
  - the built site as Vercel serves it: `bash scripts/build-vercel.sh`, then `npx tsx scripts/preview-vercel.ts --port 5276`, then `curl -s http://127.0.0.1:5276/song/ice-cream | grep og:`
  - share cards: `npx tsx scripts/og-cards.ts --posters /Users/intenex/code/iabied-musical/out/trailer/site/r4/previews` (writes `public/og/`)
  - probes (Chrome for Testing), in `/Users/intenex/code/iabied-musical/out/hard/` (gitignored): `npx tsx ../hard/routes.ts <base> [m]` (every route and old link, console errors), `npx tsx ../hard/nav.ts <base> [m]` (the router end to end), `npx tsx ../hard/shoot.ts <outDir> <base> <spec.json>` (screenshots)
