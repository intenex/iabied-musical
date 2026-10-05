import type { Clock } from '../../motion/video.ts';
import { CLEAR, INK, Picture, type Ink } from './sd-cards-picture.ts';
import { NATIONS, NATIONS_SPREAD, NATION_COUNT } from './sd-seals.ts';

/**
 * THE COUNT's MAP (No. 18 "Shut It Down"; builder B owns it; A's v1, B's choruses, C's scoreboard and E's chorus 3
 * use it). The world at seat resolution, drawn by the card section: recognisable continents in land green on sea
 * blue; 24 clusters of AI chips in chip blue; on each chorus's "see it" a group of clusters slides into a few known
 * sites and an observer ring closes round each, seat by seat, in four or five nations' seal colours (A's seals:
 * never two); the scoreboard's UNWATCHED drops a step on the crowd's next "down!)". The clusters are the ones drawn
 * on this map, not real datacenters (SHARED.count): they sit on every continent, and the last three, the hardest to
 * find, are on three small islands of no real country (chorus 2 finds the Indian Ocean one by its power draw and
 * sends it the letter; chorus 3 rings all three).
 *
 * API (stable; it only grows):
 *   const T = countTimes(clock)          the COUNT's word times from the timing (see / hang per chorus; override any)
 *   unwatchedAt(t, T)                    24 → 12 at chorus 1's hang, → 3 at chorus 2's, → 0 at chorus 3's (sd-c's
 *                                        board.count(t => unwatchedAt(t, T), …))
 *   paintWorld(p, rect?, o?)             sea, land and ice into a picture (rect in cells; default the whole picture);
 *                                        o: { lon0, lon1, lat0, lat1 } the window, { sea, land, ice } inks
 *   paintCount(p, t, T, o?)              world + clusters (sliding in on each "see") + rings (closing) + the hidden
 *                                        island's pulse and its red circle; o: { rect, redUntil? (the unwatched
 *                                        clusters' halos red until then), only?: 1|2|3 (stop the story after that
 *                                        chorus), earth? (no chips, no rings), flash? (clusters flash white) }
 *   mapLayer(region, picture)            convenience for cards.update layers: (t) => Picture, with a per-frame cache
 *   CLUSTERS, SITES, WORLD               the data (lon/lat), siteOf(cluster), chorusOf(cluster)
 *   ringInks(site)                       the nations' inks round a site's ring (≥ 4, all different)
 *
 * Projection: Miller cylindrical over lon −180..180, lat 76 N..−55 S (no Antarctica): the northern continents,
 * where most clusters sit, get more rows than a plate carrée would give them.
 */

// ---------------------------------------------------------------- the coastlines (lon, lat; simplified by hand)
const P = (s: string): [number, number][] =>
  s
    .trim()
    .split(/\s+/)
    .map((q) => q.split(',').map(Number) as [number, number]);

export const WORLD = {
  land: [
    // North America (with Hudson Bay and the Gulf of Mexico)
    P(`-166,68 -157,71 -141,70 -128,70 -110,68 -95,69 -87,67 -82,69 -80,63 -94,59 -92,57 -82,55 -79,52 -77,56 -78,62 -72,62 -65,60 -62,57 -56,53 -59,48 -66,45 -70,42 -74,40.5 -76,37 -76,35 -80,32 -81,29 -80,25.5 -82,26.5 -83,29 -85,30 -89,30 -94,29.5 -97,27 -97.5,22 -96,19 -94,18.5 -91,18.5 -90,21 -87,21.5 -88,16 -84,15.5 -83.5,11 -81,9 -79,9.5 -77.5,8 -79,7.5 -82,8 -85.5,10 -87.5,13 -92,14.5 -96,15.7 -101,17.5 -105,20 -105.5,23 -109,25.5 -112,30 -114.5,31.5 -112.5,27 -110,23 -112,25 -115,28 -117,32.5 -120.5,34.5 -122.5,37.5 -124,40.5 -124,46 -124.5,48.5 -127,50.5 -130,54.5 -134,58 -139,59.5 -146,60.5 -152,59 -154,57.5 -158,57 -162,55 -164,54.5 -158,58.5 -162,60 -165,62 -164,64.5 -168,65.5`),
    // Greenland
    P(`-73,78 -60,82 -35,83.5 -20,82 -18,77 -22,70 -32,68 -40,65 -43,60 -48,61 -52,65 -54,69 -57,74 -66,76.5`),
    // the Canadian Arctic islands (Baffin; the western islands; Ellesmere)
    P(`-80,73.5 -68,70.5 -62,66.5 -66,62 -73,64 -78,64.5 -90,70`),
    P(`-125,72 -112,74 -95,74 -85,74 -95,77 -115,77.5 -122,75.5`),
    P(`-90,80 -75,83 -62,82 -75,79 -85,77`),
    // Cuba, Hispaniola
    P(`-85,21.8 -80,23.1 -75,20.1 -77.7,19.8 -81,22 -84.9,21.8`),
    P(`-74.4,18.5 -68.4,18.6 -70,19.7 -72.8,19.9`),
    // South America
    P(`-77.5,8 -75,11 -71.5,12.5 -68,10.5 -63,10.7 -60,8.5 -57,6 -52,5 -50,1.5 -48.5,-1 -44,-2.5 -39,-3.5 -35,-5.5 -35,-9 -37.5,-12.5 -39,-17 -40.5,-21.5 -44,-23 -48.5,-26 -49,-29 -51.5,-31.5 -53.5,-34 -57,-35 -58,-38.5 -62,-39 -65,-41 -64,-43 -66,-45.5 -68,-50 -69,-52 -68.5,-54.5 -71.5,-53.5 -74,-51 -75.5,-46 -74,-42.5 -73.5,-37 -71.5,-31 -71.5,-24 -70.5,-18.5 -75.5,-15 -78,-10 -81,-5.5 -80.5,-1.5 -80,1 -78.5,2.5`),
    // Eurasia (with Arabia, India, Indochina, Korea, Kamchatka)
    P(`-9,37 -9,43 -1.5,43.5 -1.5,46.5 -4.5,48 -1.5,48.7 1.5,50 4,51.5 8,53.5 8.5,55.5 10.5,57.5 10.5,54.5 14,54 19,54.5 21,55.5 21,57 23.5,59.5 28,60 23,60 21.5,61 25,65.5 21.5,63.5 17.5,61 18.5,59.5 16.5,57 14,55.5 12.5,56.5 11,59 8,58 5.5,59 5,62 10,64 14,67 18,69.5 23,71 28,71 31,70 33,69 41,67 44,68.5 53,68.5 60,69 68,70.5 73,72.5 80,73.5 87,75 98,76.5 104.5,77.7 113,73.5 125,73.5 140,72.5 150,71.5 160,70 170,70 180,68.5 180,65 178,64.5 172,60 163,59.5 162,56 156,51 156.5,57.5 160,61 154,59.2 143,59.3 137,54 141,52.5 140,48 135,43.5 131,42.5 129.5,40.5 128,38.5 129.5,35.5 126.5,34.5 126.5,37.5 125,39.5 121.5,39 121.5,40.8 118,39 119,37.2 122.5,37 120.5,36 119,34.5 121,32 122,30 119.5,25.5 116,22.8 111,21.5 110,20.3 108,21.5 106,20 105.5,18.5 108.5,15 109.3,12 107,10.5 105,8.6 104.8,10.5 103,10.5 100.8,13.5 99.2,10 100.3,7 103.5,3.5 104.2,1.4 101,2.9 98.5,8 98.2,10 98.5,13 97.6,16.5 94.5,16 94.2,19.5 92,21.5 90,22 87,21.5 86.5,20 84,18 80.3,15.5 80.2,13 79.8,10.3 77.5,8 76.5,8.9 74.8,13 73.4,16 72.8,19 72.6,21.5 70.5,21 68.5,23.5 67,24.7 61.6,25.2 57.3,25.7 56.4,26.4 56,24.9 58.7,23.6 59.8,22.4 57.7,19 55,17 52.2,15.6 48.5,14 45,12.8 43.3,12.7 42.6,16.5 40.5,19.5 39,21.5 37.2,24.5 35,28 34.6,28.1 34.2,31.3 35.1,33 35.9,35.6 36.2,36.6 32,36.2 29,36.5 27.2,37.5 26.2,39.5 26.5,40.5 28.5,41 26,40.8 23.5,40.2 22.7,37 21.5,37 20.2,39.6 19.4,41.8 16,43.5 13.6,45.7 12.3,45.3 12.4,44 14,42.2 16,41.3 18.5,40.2 16,38 15.6,40 12.5,41.8 10.2,43.9 8.7,44.4 6.5,43.1 3.2,43.2 3.2,41.8 0.8,41 -0.3,39.4 0.2,38.7 -0.7,37.6 -2.1,36.7 -5.4,36.1 -6.3,36.8 -7.4,37.2`),
    // Africa (with Sinai)
    P(`-17,21 -16,24.5 -13,27.7 -9.8,29.8 -9.5,32.5 -6.8,34 -5.9,35.8 -2,35.1 1,36.5 4.5,36.9 8.6,37 10,37.3 11.1,36.8 10.2,34.6 11.5,33.1 15.2,32.3 19.8,30.6 20,32.1 23,32.6 25.2,31.6 29,30.9 32.3,31.3 34.2,31.2 34.9,29.5 34,27.8 35.5,24 37.2,21 38.4,18 39.7,15.3 41.6,13.3 43.3,11.9 44.5,10.4 51.2,11.8 51,10.5 47.7,4.2 43.2,-0.1 40,-3.2 39.2,-6.5 39.6,-10.2 40.6,-15.5 36.5,-19 35.4,-23 32.8,-26 32.4,-28.8 30,-31.3 27,-33.8 22.5,-34 20,-34.8 18.4,-34.2 17.9,-31.5 16.5,-28.6 15,-26.5 14.4,-22.9 11.8,-17.3 13.6,-11.8 12.2,-6 9.4,-1 9.6,3.9 8.5,4.6 5.8,4.3 4.5,6.3 1.6,6.2 -2,4.8 -7.6,4.4 -11.5,6.9 -13.3,8.8 -15.1,10.9 -16.7,12.5 -17.5,14.7 -16.5,16.2 -16.1,19.5`),
    // Madagascar
    P(`49.3,-12 50.5,-15.5 49.5,-17.5 47,-25 45,-25.5 43.3,-22 44.4,-16.3 47,-15`),
    // Great Britain, Ireland, Iceland
    P(`-5.7,50 1.4,51.2 1.7,52.7 0.2,53.4 -0.6,54.5 -2,55.8 -1.8,57.5 -4,58.6 -5.1,58.6 -6.2,57.3 -5.6,56 -4.9,54.8 -3.2,54.2 -3,53.3 -4.6,52.8 -4.2,51.6`),
    P(`-6,52.2 -6,54 -7.5,55.3 -10,54.2 -10.3,51.8 -8,51.6`),
    P(`-24,65.5 -22,66.4 -16,66.5 -13.6,65.2 -15,64.2 -19,63.4 -22.5,63.8`),
    // Novaya Zemlya
    P(`52,71.5 57,75.5 68,76.8 60,74.5 55,72.5`),
    // Japan (Honshu with Kyushu and Shikoku folded in; Hokkaido)
    P(`130,31.5 131.5,31.4 132,33.8 135,33.5 136.8,34.2 139.8,35 140.9,36.9 141.5,38.3 142,40 141.4,41.4 140,40.5 139.8,38.5 138.5,37.4 136.7,37.2 135.5,35.6 133,35.5 131,34.4 130,33.3`),
    P(`140,41.5 141.5,42.6 143.3,42 145.5,43.3 142,45.4 141.6,43.5 140.3,43.2`),
    // Sri Lanka, Taiwan
    P(`79.8,6.1 81.8,7 81.2,8.7 80,9.8 79.7,8.2`),
    P(`120.2,22.6 121,22 121.9,25 121.5,25.3 120.1,23.6`),
    // the Philippines (Luzon, Mindanao)
    P(`120.5,18.5 122.2,18.5 122,16 124,13.8 121.5,13.8 120.6,14.5 119.8,16.3`),
    P(`122,7 125.5,6 126.6,7.3 125.5,9.7 123.6,8.6`),
    // Indonesia (Sumatra, Borneo, Java, Sulawesi) and New Guinea
    P(`95.3,5.6 97.5,5.2 100.3,2.3 104,-1 106,-3 105.8,-5.8 104.5,-5.9 102.3,-4 100.8,-2 98.7,1.7`),
    P(`109,1.5 110.7,-2.5 114.5,-3.8 116.5,-2 118,0.8 119,5 117,7 115.4,5 113,3.2 111,2`),
    P(`105.2,-6.8 108.3,-6.2 111,-6.4 114.5,-7.7 114.4,-8.7 110,-8.1 106.5,-7.4`),
    P(`119.5,-5.5 120.5,-2 121,1 124.9,1.5 122.5,-1 123.3,-4.8 121.5,-4.5 120.4,-5.6`),
    P(`131,-1.5 134,-1 138,-1.6 141,-2.6 145.5,-5 147.8,-6.5 150,-10.4 147,-10 144,-7.8 141,-9 138.5,-8.3 137.5,-5 134,-4 132,-2.8`),
    // Australia, Tasmania, New Zealand
    P(`113.5,-22 114,-26 115,-34 118,-35 123,-34 126,-32.2 131,-31.5 134,-32.8 137.8,-35.5 140,-37.8 143.5,-38.8 146.5,-39 150,-37.5 151.3,-33.8 153.5,-28 153,-25 150.5,-22.5 146,-18.8 145.3,-15 142.5,-10.7 141.6,-12.8 141.5,-17 139.5,-17.5 136.7,-15.8 136.8,-12.2 133,-11.5 130.3,-12.4 129.5,-14.9 126.2,-14 122.3,-17 121.2,-19.5 117,-20.6`),
    P(`144.6,-40.7 148.3,-40.9 148,-43.2 146,-43.6 145,-42.2`),
    P(`172.7,-34.5 174.6,-36.5 176,-37.6 178.5,-37.7 177,-39.5 175.2,-41.6 174.6,-39.9 173.8,-39.2 174.6,-37`),
    P(`172.8,-40.5 174.3,-41.7 173,-43.7 171.2,-44.4 169.3,-46.6 166.5,-46 168.3,-44 171.3,-41.9`),
  ],
  /** inland seas cut back out of the land */
  sea: [
    // the Black Sea, the Caspian
    P(`28,41.2 28.6,43.4 29.7,45.3 31.5,46.6 33.5,44.6 36.6,45.2 39.5,44 41.5,41.5 37,41.1 33,42 29.2,41.2`),
    P(`47,44 49,46.5 52,46.8 53.5,45 51.2,44.5 52.7,42 54,40.8 53.9,37.3 50.5,37 49,38.5 49.5,40.3 48,42.3`),
  ],
};

// ---------------------------------------------------------------- the count's clusters and sites (lon, lat)
/**
 * The 24 clusters of AI chips on this map (fictional dots, on every continent; never one country). `site` = the
 * watched site it slides into, `chorus` = which chorus brings it in (1: 12 of them, 2: 9, 3: the last 3 islands).
 */
export const CLUSTERS: { lon: number; lat: number; site: number; chorus: 1 | 2 | 3 }[] = [
  { lon: -121, lat: 38, site: 0, chorus: 1 },
  { lon: -96, lat: 33, site: 0, chorus: 1 },
  { lon: -79, lat: 40, site: 0, chorus: 1 },
  { lon: -73, lat: 47, site: 0, chorus: 2 },
  { lon: -100, lat: 21, site: 0, chorus: 2 },
  { lon: -47, lat: -16, site: 4, chorus: 2 },
  { lon: -66, lat: -33, site: 4, chorus: 2 },
  { lon: -2, lat: 53, site: 1, chorus: 1 },
  { lon: 9, lat: 50, site: 1, chorus: 1 },
  { lon: 18, lat: 61, site: 1, chorus: 2 },
  { lon: -3, lat: 40, site: 1, chorus: 1 },
  { lon: 26, lat: -27, site: 5, chorus: 2 },
  { lon: 36, lat: 0, site: 5, chorus: 2 },
  { lon: 47, lat: 25, site: 3, chorus: 1 },
  { lon: 77, lat: 15, site: 3, chorus: 1 },
  { lon: 86, lat: 25, site: 3, chorus: 1 },
  { lon: 114, lat: 40, site: 2, chorus: 1 },
  { lon: 112, lat: 25, site: 2, chorus: 1 },
  { lon: 127, lat: 37, site: 2, chorus: 1 },
  { lon: 139, lat: 37, site: 2, chorus: 2 },
  { lon: 145, lat: -32, site: 6, chorus: 2 },
  // the last three: small islands of no real country
  { lon: -32, lat: 31, site: 7, chorus: 3 },
  { lon: 71, lat: -31, site: 8, chorus: 3 },
  { lon: -150, lat: -14, site: 9, chorus: 3 },
];
/** the hidden datacenter found by its power draw in chorus 2 (UNEXPLAINED POWER DRAW; the letter): the Indian Ocean
 *  island (it sits well inside the money shot's frame; the map's ±180° edges run off it) */
export const HIDDEN = 22;
/** where the clusters are gathered and watched (the islands are watched where they are) */
export const SITES: { lon: number; lat: number }[] = [
  { lon: -95, lat: 38 },
  { lon: 6, lat: 48 },
  { lon: 117, lat: 33 },
  { lon: 72, lat: 22 },
  { lon: -58, lat: -22 },
  { lon: 28, lat: -8 },
  { lon: 140, lat: -26 },
  { lon: -32, lat: 31 },
  { lon: 71, lat: -31 },
  { lon: -150, lat: -14 },
];
export const siteOf = (c: number) => CLUSTERS[c].site;
export const chorusOf = (c: number) => CLUSTERS[c].chorus;

/** the inks of the nations ringing a site: five nations spread round the list, each a different field colour */
const FIELD_INK: Record<string, Ink> = { cardGold: INK.gold, cardGreen: INK.green, cardOrange: INK.orange, cardViolet: INK.violet, cardWhite: INK.white };
export function ringInks(site: number): Ink[] {
  const out: Ink[] = [];
  for (let k = 0; k < NATION_COUNT && out.length < 5; k++) {
    const n = NATIONS_SPREAD(NATION_COUNT, site * 5)[k];
    const ink = FIELD_INK[NATIONS[n].fieldKey] ?? INK.white;
    if (!out.includes(ink)) out.push(ink);
  }
  return out;
}

// ---------------------------------------------------------------- the count's times (from the sung words)
export interface CountTimes {
  /** "see" of "Every AI chip where we can see it", chorus 1, 2, 3: the clusters slide in */
  see: [number, number, number];
  /** the crowd's "down!)" of each chorus's second chant: the operator hangs the next plate */
  hang: [number, number, number];
  /** chorus 2: the hidden island's pulse starts (the crowd's "down!)" of its second chant) */
  pulse: number;
  /** chorus 2: circled red (the third chant's last "down!)") */
  circle: number;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
/** the take's own seconds, only if the aligner lost a word (public/timing/shut-it-down.json) */
const FB: CountTimes = { see: [56.32, 108.22, 161.76], hang: [57.84, 109.72, 163.26], pulse: 109.72, circle: 118.66 };

export function countTimes(clock: Clock, over: Partial<CountTimes> = {}): CountTimes {
  const word = (id: string, line: string, w: string, nth = 0, k = 0, fb = 0) => {
    const l = clock.linesIn(id).filter((x) => norm(x.text) === norm(line))[nth];
    return l?.words.filter((x) => norm(x.text) === norm(w))[k]?.t0 ?? fb;
  };
  const chip = 'Every AI chip where we can see it';
  const chant2 = 'Shut it down! (Shut it down!)';
  const chant3 = 'Shut it down! (Shut it down!) (Shut it down!)';
  const T: CountTimes = {
    see: [word('chorus1', chip, 'see', 0, 0, FB.see[0]), word('chorus2', chip, 'see', 0, 0, FB.see[1]), word('chorus3', chip, 'see', 0, 0, FB.see[2])],
    // the second "Shut it down! (Shut it down!)" of each chorus; its echo's "down!)" is the second "down"
    hang: [word('chorus1', chant2, 'down', 1, 1, FB.hang[0]), word('chorus2', chant2, 'down', 1, 1, FB.hang[1]), word('chorus3', chant2, 'down', 1, 1, FB.hang[2])],
    pulse: word('chorus2', chant2, 'down', 1, 1, FB.pulse),
    circle: word('chorus2', chant3, 'down', 0, 2, FB.circle),
  };
  return { ...T, ...over };
}

/** UNWATCHED on the scoreboard: 24, then 12 after chorus 1's hang, 3 after chorus 2's, 0 after chorus 3's */
export function unwatchedAt(t: number, T: CountTimes = FB) {
  return t < T.hang[0] ? 24 : t < T.hang[1] ? 12 : t < T.hang[2] ? 3 : 0;
}

// ---------------------------------------------------------------- painting
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface WorldOpts {
  lon0?: number;
  lon1?: number;
  lat0?: number;
  lat1?: number;
  sea?: Ink;
  land?: Ink;
  /** the polar caps (Greenland's ice and the far north) */
  ice?: Ink;
}
const LAT0 = 76,
  LAT1 = -55;

/** Miller's cylindrical y for a latitude (degrees): the north gets the rows its clusters need */
const miller = (lat: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * THREE_DEG * lat));
const THREE_DEG = Math.PI / 180;

/** lon/lat → cells in a rect (Miller cylindrical over the window) */
export function project(lon: number, lat: number, r: Rect, o: WorldOpts = {}): [number, number] {
  const l0 = o.lon0 ?? -180,
    l1 = o.lon1 ?? 180,
    a0 = miller(o.lat0 ?? LAT0),
    a1 = miller(o.lat1 ?? LAT1);
  return [r.x + ((lon - l0) / (l1 - l0)) * r.w, r.y + ((miller(lat) - a0) / (a1 - a0)) * r.h];
}

/** sea, land (and ice) into a picture's rect (default: all of it) */
export function paintWorld(p: Picture, rect?: Rect, o: WorldOpts = {}) {
  const r = rect ?? { x: 0, y: 0, w: p.w, h: p.h };
  p.rect(r.x, r.y, r.x + r.w, r.y + r.h, o.sea ?? INK.sea);
  const draw = (polys: [number, number][][], ink: Ink) =>
    p.shape(
      (c, _W, _H, kx, ky) => {
        c.beginPath();
        // a window past ±180 (the Earth round the whole bowl) wraps: draw the world again either side
        for (const off of [-360, 0, 360])
          for (const poly of polys) {
            poly.forEach(([lon, lat], i) => {
              const [x, y] = project(lon + off, lat, r, o);
              if (i) c.lineTo(x * kx, y * ky);
              else c.moveTo(x * kx, y * ky);
            });
            c.closePath();
          }
        c.fill();
      },
      ink,
      0.45,
    );
  draw(WORLD.land, o.land ?? INK.land);
  draw(WORLD.sea, o.sea ?? INK.sea);
  if (o.ice !== undefined) {
    // Greenland's ice sheet
    draw([WORLD.land[1]], o.ice);
  }
  return p;
}

export interface CountOpts {
  rect?: Rect;
  world?: WorldOpts;
  /** stop the story after this chorus (A's v1: 0 = the bare world before any chorus) */
  only?: 0 | 1 | 2 | 3;
  /** the Earth breathing: no chips, no rings */
  earth?: boolean;
  /** the unwatched clusters glow red round their edges (the stop colour: "these are the ones to watch") until this
   *  time ("And let the whole world breathe": the red flips off the map) */
  redUntil?: number;
  /** the clusters flash white from this time for FLASH s (chorus "chip": every AI chip on the map) */
  flash?: number;
}
export const FLASH = 0.32;

/** the slide into a site (s after "see") and the ring's closing */
export const SLIDE = { lead: -0.05, dur: 0.55, ringAt: 0.35, ringDur: 0.7 };

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/**
 * A cluster of chips: a block of chip-blue cards with white pin cards along its sides (the datacenter chip's
 * pictogram at seat scale: it reads as a chip, not a dot). `sc` scales it with the map; big = a gathered site.
 */
function chip(p: Picture, x: number, y: number, sc: number, big = false) {
  const w = Math.max(3, Math.round((big ? 6 : 4) * sc)),
    h = Math.max(2, Math.round((big ? 4 : 3) * sc));
  const x0 = Math.round(x - w / 2),
    y0 = Math.round(y - h / 2);
  // a white frame (the package round the die; its corners left off), then the chip-blue die: it reads apart from the sea
  const under = [p.get(x0 - 1, y0 - 1), p.get(x0 + w, y0 - 1), p.get(x0 - 1, y0 + h), p.get(x0 + w, y0 + h)];
  p.rect(x0 - 1, y0 - 1, x0 + w + 1, y0 + h + 1, INK.white);
  p.set(x0 - 1, y0 - 1, under[0]).set(x0 + w, y0 - 1, under[1]).set(x0 - 1, y0 + h, under[2]).set(x0 + w, y0 + h, under[3]);
  p.rect(x0, y0, x0 + w, y0 + h, INK.chip);
}

/** the whole COUNT at time t into a picture */
export function paintCount(p: Picture, t: number, T: CountTimes, o: CountOpts = {}) {
  const r = o.rect ?? { x: 0, y: 0, w: p.w, h: p.h };
  paintWorld(p, r, o.world);
  if (o.earth) return p;
  const only = o.only ?? 3;
  const sc = Math.max(0.7, r.h / 75);
  const ringR = 6.2 * sc;
  // which clusters are in, sliding or still out at t
  const sites = new Map<number, number>();
  CLUSTERS.forEach((c, i) => {
    const see = T.see[c.chorus - 1] + SLIDE.lead + (i % 3) * 0.06;
    const k = c.chorus > only ? 0 : smooth((t - see) / SLIDE.dur);
    const [x0, y0] = project(c.lon, c.lat, r, o.world);
    const s = SITES[c.site];
    const [x1, y1] = project(s.lon, s.lat, r, o.world);
    const x = x0 + (x1 - x0) * k,
      y = y0 + (y1 - y0) * k;
    if (k >= 1) sites.set(c.site, Math.max(sites.get(c.site) ?? 0, see + SLIDE.dur));
    else {
      if (o.redUntil !== undefined && t < o.redUntil) p.ring(x, y, 3.2 * sc, 4.3 * sc, () => INK.red);
      chip(p, x, y, sc);
      if (o.flash !== undefined && t >= o.flash && t < o.flash + FLASH) p.swap(INK.chip, INK.white);
      // the hidden island: its power draw pulses (one beat on, one off) from the pulse
      if (i === HIDDEN && t >= T.pulse && !(only < 2)) {
        const on = Math.floor((t - T.pulse) * 2) % 2 === 0;
        if (on) p.ring(x, y, 3.2 * sc, 4.4 * sc, () => INK.gold);
        if (t >= T.circle && (o.redUntil === undefined || t < o.redUntil)) p.ring(x, y, ringR * 1.25, ringR * 1.25 + 1.2 * sc, () => INK.red);
      }
    }
  });
  // gathered: a big chip at each site, and its ring of watchers closing seat by seat
  for (const [site, at] of sites) {
    const s = SITES[site];
    const [x, y] = project(s.lon, s.lat, r, o.world);
    chip(p, x, y, sc, true);
    const k = smooth((t - (at - SLIDE.dur + SLIDE.ringAt)) / SLIDE.ringDur);
    if (k <= 0) continue;
    const inks = ringInks(site);
    const end = k * Math.PI * 2;
    p.ring(x, y, ringR, ringR + 1.6 * sc, (a) => {
      // from the top, clockwise
      const aa = (a + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
      if (aa > end) return CLEAR;
      return inks[Math.floor((aa / (Math.PI * 2)) * inks.length) % inks.length];
    });
  }
  return p;
}

/**
 * A map picture for a card layer: (t) => Picture over `base` (a blank picture sized for the region: cards.picture(R)),
 * redrawn per frame time (only the cells that change flip).
 */
export function mapLayer(base: Picture, T: CountTimes, o: CountOpts = {}) {
  let lastT = NaN;
  let last: Picture = base;
  return (t: number) => {
    if (t === lastT) return last;
    lastT = t;
    last = paintCount(base.clone(), t, T, o);
    return last;
  };
}
