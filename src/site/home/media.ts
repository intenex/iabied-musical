/**
 * Where the homepage's trailer and song previews live. Production streams from the films site
 * (Cloudflare Pages, out/films-site/trailer/<rev>); set VITE_TRAILER_BASE in .env.development.local
 * to test against a local copy (public/trailer-local -> out/films-site/trailer/<rev>).
 * Made by tools/trailer (see tools/trailer/README.md).
 */
export const TRAILER_REV = 'r1';
export const TRAILER_BASE: string =
  (import.meta.env.VITE_TRAILER_BASE as string | undefined) ?? `https://iabied-films.pages.dev/trailer/${TRAILER_REV}`;

export const trailer = {
  hls: { landscape: `${TRAILER_BASE}/landscape/master.m3u8`, portrait: `${TRAILER_BASE}/portrait/master.m3u8` },
  mp4: { landscape: `${TRAILER_BASE}/trailer-1280x720.mp4`, portrait: `${TRAILER_BASE}/trailer-720x1280.mp4` },
  loop: { landscape: `${TRAILER_BASE}/loop-1920x1080.mp4`, portrait: `${TRAILER_BASE}/loop-720x1280.mp4` },
  poster: { landscape: `${TRAILER_BASE}/loop-1920x1080.jpg`, portrait: `${TRAILER_BASE}/loop-720x1280.jpg` },
  /** the trailer's own first frame, shown in the player before it starts */
  still: { landscape: `${TRAILER_BASE}/trailer-1920x1080.jpg`, portrait: `${TRAILER_BASE}/trailer-1080x1920.jpg` },
};

export const preview = (songId: string) => ({ video: `${TRAILER_BASE}/previews/${songId}.mp4`, poster: `${TRAILER_BASE}/previews/${songId}.jpg` });
