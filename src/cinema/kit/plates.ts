import type { Cinema } from '../cinema.ts';

/**
 * PLATES: a song staged with June and Felix is rendered natively, frame by frame (show/numbers/, docs/numbers.md), and
 * the Cinema page only lays the read-along lyrics over the finished picture. This hands the page those frames.
 *
 *   out/plates/<song>/<look>/<frame>.jpg      look = wide | tall, plus -<lang> for a film in another language
 *
 * made by show/numbers/plates.sh and served at /plates/ by the dev and preview servers (vite.config.ts). A frame is a
 * pure function of its number, so stills, patches and parallel release workers all read the same picture.
 */
export class Plates {
  private at = -1;
  private bitmap: ImageBitmap | null = null;
  private ahead = new Map<number, Promise<ImageBitmap>>();

  constructor(
    readonly song: string,
    readonly fps = 30,
  ) {}

  private url(cin: Cinema, i: number) {
    const lang = new URLSearchParams(location.search).get('lang');
    const look = (cin.H > cin.W ? 'tall' : 'wide') + (lang && lang !== 'en' && !lang.endsWith('-probe') ? `-${lang}` : '');
    return `/plates/${this.song}/${look}/${String(i).padStart(5, '0')}.jpg`;
  }

  private get(cin: Cinema, i: number): Promise<ImageBitmap> {
    let p = this.ahead.get(i);
    if (!p) {
      const url = this.url(cin, i);
      p = fetch(url).then(async (r) => {
        if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`no picture for frame ${i} (${url}): run show/numbers/plates.sh`);
        return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      });
      p.catch(() => this.ahead.delete(i));
      this.ahead.set(i, p);
    }
    return p;
  }

  /** in a section's prepare(): fetch the frame for time t (and start on the next few) */
  async load(cin: Cinema, t: number) {
    const i = Math.max(0, Math.round(t * this.fps));
    if (i !== this.at) {
      const next = await this.get(cin, i);
      this.bitmap = next;
      this.at = i;
      for (const k of this.ahead.keys()) if (k < i - 1 || k > i + 8) {
        const old = this.ahead.get(k)!;
        this.ahead.delete(k);
        void old.then((b) => b !== this.bitmap && b !== cin.plate && b.close(), () => {});
      }
    }
    for (let k = 1; k <= 3; k++) void this.get(cin, i + k).catch(() => {});
  }

  /** in a section's update(): put the picture on screen */
  show(cin: Cinema) {
    cin.plate = this.bitmap;
    // it's graded already: the page's own black must be black, or its lift lies over the picture as a blue haze
    Object.assign(cin.grade, { grain: 0, lift: [0, 0, 0], contrast: 1 });
  }
}
