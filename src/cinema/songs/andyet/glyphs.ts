// @ts-expect-error troika ships JS only
import { preloadFont } from 'troika-three-text';
import { FONT, type FontKey } from '../../kit/text3d.ts';
import { filmChars, text3dFace } from '../../kit/i18n.ts';

/**
 * THE 3D TYPE'S GLYPH ATLAS, IN ONE FIXED ORDER (sweep 10, round 6).
 *
 * troika keeps the glyphs of every 3D text in one shared atlas and gives a glyph its place when its font's layout comes
 * back from the worker. Fonts load at their own pace, so the places changed from one page load to the next (a cold cache
 * against a warm one put the display face before or after the mono face), and a glyph's place sets the last bit of its
 * texture coordinate: the same frame came out one level off in a few pixels, anywhere in the picture (the bloom spreads
 * it). Seen at 113.167 s (the power wheel's two captions) and at 59.5 s (the board's tile numerals).
 *
 * `fixGlyphAtlas()` runs once before any section builds (video.ts `shared`): it lays out every face this film's 3D type
 * uses, one after the other, with every character it may draw. Each glyph's place is then the same on every page load,
 * and whatever frame a page draws first.
 *
 * A NEW FACE OR SIGN: add the face to GLYPH_FACES (at the end: the order is the atlas) or the sign to GLYPH_SIGNS.
 * A glyph that isn't listed still draws; it just takes its place when it first appears, as before.
 * Check: `window.__glyphAtlas.warm` is the count laid out here; no 3D text should hold an atlas index at or above it.
 */
/** the faces this film's 3D type uses (kit/text3d.ts FONT keys), in atlas order */
export const GLYPH_FACES: FontKey[] = ['display', 'monoMed', 'serifBold', 'serifItalic'];
/** the film's signs beyond printable ASCII (every face above has them) */
export const GLYPH_SIGNS = '·×÷≈’';
/** letter runs a face may join into one glyph (laid out as words, so the joined glyph has its place too) */
const GLYPH_JOINS = ['ff', 'fi', 'fl', 'ffi', 'ffl', 'fj', 'ft', 'tt', 'Th'];
/** kit/text3d.ts lays every text out at this glyph size (one atlas per size) */
const GLYPH_SIZE = 128;
/** a face that never answers must not hold the film: give up on it after this long (ms) and say so */
const GLYPH_WAIT = 30_000;

const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));

export async function fixGlyphAtlas(): Promise<number> {
  let warm = 0;
  // one face at a time: the next is asked for only when this one's glyphs have their places
  const lay = async (font: string, characters: string[]) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      new Promise<void>((res) =>
        preloadFont({ font, characters, sdfGlyphSize: GLYPH_SIZE }, (info: { glyphAtlasIndices: ArrayLike<number> }) => {
          for (let i = 0; i < info.glyphAtlasIndices.length; i++) warm = Math.max(warm, info.glyphAtlasIndices[i] + 1);
          res();
        }),
      ),
      new Promise<void>((res) => (timer = setTimeout(() => (console.warn(`[glyphs] ${font}: no layout after ${GLYPH_WAIT / 1000} s; its glyphs take their places as they come`), res()), GLYPH_WAIT))),
    ]).finally(() => clearTimeout(timer));
  };
  // each character on its own line (no pair joins by chance), then the joins as words
  const latin = [...ASCII, ...GLYPH_SIGNS, ...GLYPH_JOINS];
  for (const key of GLYPH_FACES) await lay(FONT[key], latin);
  // another language (?lang=): its own faces for the same keys, with every character its translations use
  const extra = filmChars();
  const faces = new Set<string>();
  for (const key of GLYPH_FACES) {
    const face = text3dFace(key, extra[0] ?? 'A');
    if (face && !faces.has(face)) {
      faces.add(face);
      await lay(face, [...ASCII, ...GLYPH_SIGNS, ...extra]);
    }
  }
  (globalThis as { __glyphAtlas?: { warm: number } }).__glyphAtlas = { warm };
  return warm;
}
