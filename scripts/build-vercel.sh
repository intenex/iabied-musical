#!/usr/bin/env bash
# Build a prebuilt Vercel deployment (Build Output API v3):
#   static site from Vite + /api/talk as a streaming Node function, and every real path the app answers
#   (/song/<id>, /show, /songs, /argument, /now) with its own link-preview head (scripts/share-pages.ts).
# Check it locally before deploying: npx tsx scripts/preview-vercel.ts (serves .vercel/output as Vercel would).
set -euo pipefail
cd "$(dirname "$0")/.."
npx vite build --outDir dist --emptyOutDir
rm -rf .vercel/output
mkdir -p .vercel/output/static .vercel/output/functions/api/talk.func
cp -R dist/. .vercel/output/static/
rm -f .vercel/output/static/audio/*.wav
# scratch-era files the site no longer uses (keeps the deploy under the 100 MB CLI limit)
rm -f .vercel/output/static/audio/*.scratch.* .vercel/output/static/audio/*.events.json
# films are large: only ship the cuts the catalog points at
mkdir -p .vercel/output/static/films
npx esbuild server/vercel.ts --bundle --platform=node --format=esm --target=node22 \
  --outfile=.vercel/output/functions/api/talk.func/index.mjs \
  --banner:js="import { createRequire } from 'module'; const require = createRequire(import.meta.url);"
mkdir -p .vercel/output/functions/api/observatory.func
npx esbuild server/observatory/vercel.ts --bundle --platform=node --format=esm --target=node22 \
  --outfile=.vercel/output/functions/api/observatory.func/index.mjs
cat > .vercel/output/functions/api/observatory.func/.vc-config.json <<'JSON'
{ "runtime": "nodejs24.x", "handler": "index.mjs", "launcherType": "Nodejs", "supportsResponseStreaming": true, "maxDuration": 60 }
JSON
cat > .vercel/output/functions/api/talk.func/.vc-config.json <<'JSON'
{ "runtime": "nodejs24.x", "handler": "index.mjs", "launcherType": "Nodejs", "supportsResponseStreaming": true, "maxDuration": 60 }
JSON
# hashed bundles and fonts never change once built: let browsers and the CDN keep them for a year;
# the share cards change only with a song's title or poster
cat > .vercel/output/config.json <<'JSON'
{ "version": 3, "routes": [
  { "src": "/assets/(.*)", "headers": { "cache-control": "public, max-age=31536000, immutable" }, "continue": true },
  { "src": "/fonts/(.*)", "headers": { "cache-control": "public, max-age=31536000, immutable" }, "continue": true },
  { "src": "/og/(.*)", "headers": { "cache-control": "public, max-age=86400" }, "continue": true },
  { "handle": "filesystem" } ] }
JSON
# each page's own head, and the routes that serve the app at its real paths (after the filesystem)
npx tsx scripts/share-pages.ts .vercel/output
du -sh .vercel/output
