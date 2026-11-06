/**
 * The Show's media elements: a few <video> elements made once and reused for every item (films and radio plays
 * alike), so a hand-off never has to start a brand-new element.
 *
 * Why: phones and Safari let a page start media with sound, or even fetch it, only from an element a tap has
 * "unlocked". A new <video> per item meant every hand-off on an iPhone either waited for the item to start loading
 * when its turn came (a hidden, locked element fetches nothing ahead) or stopped on "Tap to play". The first tap
 * anywhere in the Show unlocks every element in the pool (`unlock`), so the next item buffers while the current one
 * plays and starts on its own the instant it's due. Chrome and Firefox allow both after any tap on the page; the
 * pool costs them nothing.
 *
 * `take` hands out an idle element (making one if all are busy); `give` stops it, frees its buffers and takes it
 * out of the page. The player never needs more than four at once: the item on stage, the next one preloading, and
 * a scene waiting while one of its side questions plays (plus one spare).
 */
export class MediaPool {
  private idle: HTMLVideoElement[] = [];
  private all: HTMLVideoElement[] = [];
  private open = new WeakSet<HTMLVideoElement>();

  constructor(n = 4) {
    for (let i = 0; i < n; i++) this.idle.push(this.make());
  }

  private make() {
    const v = document.createElement('video');
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    // AirPlay and remote playback stay open (Safari's own HLS player); no element here sets disableRemotePlayback
    v.setAttribute('x-webkit-airplay', 'allow');
    v.preload = 'auto';
    this.all.push(v);
    return v;
  }

  take(): HTMLVideoElement {
    return this.idle.pop() ?? this.make();
  }

  give(v: HTMLVideoElement) {
    v.pause();
    if (v.hasAttribute('src')) {
      v.removeAttribute('src');
      v.load();
    }
    v.removeAttribute('poster');
    delete v.dataset.stream;
    v.remove();
    if (!this.idle.includes(v)) this.idle.push(v);
  }

  /**
   * Inside a tap or a key press: let every element that isn't playing play with sound (and load) later, without a
   * tap of its own (iOS and Safari unlock an element that's asked to play during a user gesture). A paused element
   * is asked and stopped in the same moment, so nothing plays or moves.
   */
  unlock() {
    for (const v of this.all) {
      if (this.open.has(v) || !v.paused) continue;
      this.open.add(v);
      try {
        const p = v.play();
        v.pause();
        p?.catch(() => {});
      } catch {
        /* an element with no source may refuse outright: it's unlocked all the same */
      }
    }
  }
}
