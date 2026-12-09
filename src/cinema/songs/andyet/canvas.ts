/**
 * THE FILM'S 2D CANVASES, DRAWN ON THE CPU (sweep 10, round 6).
 *
 * Every card face, medallion, tile and map in this film is a 2D canvas used as a texture. Chrome draws a 2D canvas on
 * the GPU when it can, and that rasterizer does not give the same pixels on every page load: of the film's 120 canvas
 * textures, three to nine came out different from one load to the next (the engraved cards mostly, once a medallion:
 * a cluster of pixels up to 20 levels off at 113.167 s). Drawn on the CPU they are the same on every load (four loads,
 * all 120 alike; the same test with Chrome's --disable-accelerated-2d-canvas).
 *
 * `cpuCanvases()` runs once before any section builds (video.ts `shared`): from then on a 2D context asked for on this
 * page is a CPU one (`willReadFrequently`, the web's own switch for it). The renderer's HUD canvas is made before the
 * film loads and stays as it was. `?canvas=gpu` shows the before.
 */
export function cpuCanvases() {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (type: string, opts?: object) => unknown; __cpu2d?: boolean };
  if (proto.__cpu2d) return;
  const get = proto.getContext;
  proto.getContext = function (this: HTMLCanvasElement, type: string, opts?: object) {
    return type === '2d' ? get.call(this, type, { willReadFrequently: true, ...opts }) : get.call(this, type, opts);
  };
  proto.__cpu2d = true;
}
