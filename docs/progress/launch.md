# Launch hardening (round 1, 2026-10-30)

The ask: make the site "extremely polished in every regard and ready for launch", without redesigning anything. Six items, in order of value: SEO and sharing basics, the site's origin in one place (for the move to everyonewilldie.com), performance, robustness, accessibility, and every page at phone, tablet and desktop sizes.

## RESUME HERE

- **Branch `launch-r1`** (from origin/main 79e36fcd), pushed to origin, not merged, not deployed. Worktree: `/Users/intenex/code/iabied-musical/out/wt-launch` (node_modules symlinked from the main tree).
- **State:** starting. Baseline Lighthouse taken (below).
- **Next:** SEO (robots.txt, sitemap.xml, canonical links, JSON-LD), then the origin constant, then performance.
- **Commands** (from the worktree):
  - typecheck: `npx tsc --noEmit -p .`
  - build as Vercel serves it: `bash scripts/build-vercel.sh`, then `npx tsx scripts/preview-vercel.ts --port 5322`
  - Lighthouse (Chrome for Testing, never the user's Chrome): the scratch script `lh.sh <url> <mobile|desktop> <name>` (lighthouse 12.8.2 from the npx cache, `CHROME_PATH` set to Playwright's Chrome for Testing)

## Baseline (origin/main 79e36fcd, local production build, `vite preview`)

The machine was under heavy load from film renders (load average 85 to 130 on 18 cores), so single runs are noisy; numbers are medians of the runs listed.

| Page | Form | Perf | FCP | LCP | TBT | CLS | Bytes |
|---|---|---|---|---|---|---|---|
| / | mobile | 64, 74 | 4.2 s | 10.9 s, 4.5 s | 5 ms | 0.00-0.05 | 5.8 MB |
| / | desktop | 68, 93 | 0.9-1.2 s | 1.6-6.3 s | 0 ms | 0.035 | 3.8 MB |
| /song/ice-cream | mobile | 45 | 4.3 s | 6.1 s | 939 ms | 0 | 6.6 MB |
| /song/ice-cream | desktop | 90 | 0.9 s | 1.4 s | 155 ms | 0 | 6.6 MB |

Accessibility 100, best practices 100, SEO 92 on all four (`robots-txt` fails: /robots.txt answers with the app's HTML).
