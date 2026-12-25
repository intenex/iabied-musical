/**
 * Where the homepage's trailer and song previews live. Production streams from the films site
 * (Cloudflare Pages, out/films-site/trailer/<rev>); set VITE_TRAILER_BASE (and VITE_HERO_BASE) in
 * .env.development.local to test against a local copy (e.g. tools/trailer/serve.py 8790 -> http://127.0.0.1:8790/<rev>).
 * Made by tools/trailer (see tools/trailer/README.md).
 */
export const TRAILER_REV = 'r12';
/** the trailer's running time, shown on the play button (change it with the rev) */
export const TRAILER_LENGTH = '2:30';
/** the hero loop's own rev (its HLS, poster and MP4 fallbacks), so a new hero can ship ahead of the next trailer */
export const HERO_REV = 'r12';
const FILMS = 'https://iabied-films.pages.dev/trailer';
export const TRAILER_BASE: string = (import.meta.env?.VITE_TRAILER_BASE as string | undefined) ?? `${FILMS}/${TRAILER_REV}`; // ?.: scripts/share-pages.ts reads this in Node
export const HERO_BASE: string = (import.meta.env?.VITE_HERO_BASE as string | undefined) ?? `${FILMS}/${HERO_REV}`;

export const trailer = {
  hls: { landscape: `${TRAILER_BASE}/landscape/master.m3u8`, portrait: `${TRAILER_BASE}/portrait/master.m3u8` },
  mp4: { landscape: `${TRAILER_BASE}/trailer-1280x720.mp4`, portrait: `${TRAILER_BASE}/trailer-720x1280.mp4` },
  /** the hero loop as one light MP4: the fallback for slow connections and failed streams */
  loop: { landscape: `${HERO_BASE}/loop-1280x720.mp4`, portrait: `${HERO_BASE}/loop-720x1280.mp4` },
  /** the trailer's own first frame, shown in the player before it starts */
  still: { landscape: `${TRAILER_BASE}/trailer-1920x1080.jpg`, portrait: `${TRAILER_BASE}/trailer-1080x1920.jpg` },
};

/** The languages the trailer is also cut in (tools/trailer build2.py --lang): the same picture and sound, its captions
 * and cards translated, under <rev>/<lang>/ beside the English. List only languages TRAILER_REV has (r4 had none;
 * r5 to r12 have 'ja' and 'zh-Hans'): the player offers exactly these. */
export const TRAILER_LANGS: string[] = ['ja', 'zh-Hans'];

/** the trailer's streams, fallbacks and stills in a language (English unless it's one of TRAILER_LANGS) */
export function trailerIn(lang: string) {
  const b = TRAILER_LANGS.includes(lang) ? `${TRAILER_BASE}/${lang}` : TRAILER_BASE;
  return {
    hls: { landscape: `${b}/landscape/master.m3u8`, portrait: `${b}/portrait/master.m3u8` },
    mp4: { landscape: `${b}/trailer-1280x720.mp4`, portrait: `${b}/trailer-720x1280.mp4` },
    still: { landscape: `${b}/trailer-1920x1080.jpg`, portrait: `${b}/trailer-1080x1920.jpg` },
  };
}

/** The hero: lyric-free renders of the films as adaptive HLS (480p to 1080p, 854p to 1920p on tall screens; r5 is
 * the 1080p pass, the 4K ladder comes back with the final render). */
export const hero = {
  hls: { landscape: `${HERO_BASE}/hero/landscape/master.m3u8`, portrait: `${HERO_BASE}/hero/portrait/master.m3u8` },
  poster: { landscape: `${HERO_BASE}/hero/hero-landscape.jpg`, portrait: `${HERO_BASE}/hero/hero-portrait.jpg` },
};

/** Songs whose tile and poster come with the song's own release (tools/site/tile.sh), not with the trailer: id -> rev. */
export const PREVIEWS_MOVED: Record<string, string> = {
  'hopes-and-copes': 'r1',
  'could-a-superintelligence-do-that': 'r1',
  'i-dont-want-to-be-alarmist': 'r1',
};
const previewBase = (songId: string) => (PREVIEWS_MOVED[songId] ? `https://iabied-${songId}.pages.dev/tile/${PREVIEWS_MOVED[songId]}` : `${TRAILER_BASE}/previews`);

/** The programme tiles: a small and a large cut of each film; `large` when the tile's real pixel width needs it. */
export const preview = (songId: string, large = false) => ({
  video: `${previewBase(songId)}/${songId}${large ? '' : '-sm'}.mp4`,
  poster: `${previewBase(songId)}/${songId}${large ? '' : '-sm'}.jpg`,
});

/** True when the visitor asked to save data or is on a slow connection (Network Information API, where it exists). */
export function lowBandwidth(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || ['slow-2g', '2g', '3g'].includes(c.effectiveType ?? ''));
}

/** The connection's own estimate of bandwidth in bits per second, to start the hero at a sensible quality. */
export function bandwidthGuess(): number {
  const c = (navigator as Navigator & { connection?: { downlink?: number } }).connection;
  return c?.downlink ? c.downlink * 1e6 * 0.8 : 4e6;
}
