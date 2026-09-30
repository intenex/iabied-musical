import { Compositor, defaultPost, type PostParams } from './post.ts';
import { rgbf } from './palette.ts';

/**
 * Stage: the drawing surface every scene receives.
 *
 * Design units: the SHORT side of the frame is always 1080 units. A 16:9
 * frame is 1920×1080 units; a 9:16 phone frame is 1080×1920. Scenes lay out
 * against W/H/cx/cy and look native at any aspect ratio; the backing
 * resolution follows the device.
 */

export interface Layer {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D;
}

export class Stage {
  W = 1920;
  H = 1080;
  /** backing pixels per design unit */
  scale = 1;
  pxW = 1920;
  pxH = 1080;
  readonly out: HTMLCanvasElement;
  readonly post: Compositor;
  readonly ink: Layer;
  readonly glow: Layer;
  readonly hud: Layer;
  P: PostParams = defaultPost();
  /** current time (s) */
  t = 0;
  /** export-time grain multiplier (grain is costly to encode) */
  grainScale = 1;
  /** free-form per-frame info for debugging overlays */
  debug: Record<string, unknown> = {};

  constructor(out: HTMLCanvasElement, opts: { preserve?: boolean } = {}) {
    this.out = out;
    this.post = new Compositor(out, !!opts.preserve);
    const mk = (): Layer => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { alpha: true })!;
      return { canvas, ctx };
    };
    this.ink = mk();
    this.glow = mk();
    this.hud = mk();
  }

  get aspect() {
    return this.W / this.H;
  }
  get portrait() {
    return this.H > this.W;
  }
  get cx() {
    return this.W / 2;
  }
  get cy() {
    return this.H / 2;
  }
  /** 1% of the short side, handy for relative sizes */
  get u() {
    return Math.min(this.W, this.H) / 100;
  }

  /** set backing size in device pixels */
  resize(pxW: number, pxH: number) {
    pxW = Math.max(2, Math.round(pxW));
    pxH = Math.max(2, Math.round(pxH));
    if (pxW === this.pxW && pxH === this.pxH && this.ink.canvas.width === pxW) return;
    this.pxW = pxW;
    this.pxH = pxH;
    const short = Math.min(pxW, pxH);
    this.scale = short / 1080;
    this.W = pxW / this.scale;
    this.H = pxH / this.scale;
    for (const l of [this.ink, this.glow, this.hud]) {
      l.canvas.width = pxW;
      l.canvas.height = pxH;
    }
    this.post.resize(pxW, pxH);
  }

  begin(t: number) {
    this.t = t;
    this.P = defaultPost();
    this.P.time = t;
    this.P.seed = Math.floor(t * 30);
    for (const l of [this.ink, this.glow, this.hud]) {
      const c = l.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, this.pxW, this.pxH);
      c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.textBaseline = 'alphabetic';
      c.filter = 'none';
    }
    this.glow.ctx.globalCompositeOperation = 'lighter';
  }

  setPaper(hex: string) {
    this.P.paper = rgbf(hex);
  }

  setPaperRGB(rgb: [number, number, number]) {
    this.P.paper = rgb;
  }

  end() {
    this.P.grain *= this.grainScale;
    this.post.render(
      this.ink.canvas as HTMLCanvasElement,
      this.glow.canvas as HTMLCanvasElement,
      this.hud.canvas as HTMLCanvasElement,
      this.P,
    );
  }
}
