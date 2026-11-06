import { clamp01, smooth, easeOutBack, hash } from '../../../kit/anim.ts';
import { MN } from '../palette.ts';
import { V2 } from '../copy.ts';
import type { V2Times } from './v2-time.ts';
import { renderBarn } from './v2-barn-gl.ts';
import { rrect, rgba, label, statusBar, captionCard, MONO, PT_W, PT_H, noiseTile, type C2 } from './v2-ui.ts';

/**
 * M3 (builder C): "Now there's six robots in his barn, and he never asks what for".
 *
 *   drawCam(c, t, T)         a home security camera app: BARN · CAM 2, live, night vision. The feed is
 *                            rendered as the real medium: a low-resolution infrared picture (monochrome,
 *                            the illuminator's hotspot and falloff, the work light blown out, sensor noise
 *                            that crawls every frame, a wide lens's barrel distortion, the burnt-in on-
 *                            screen display in a mono face with the seconds ticking). In it, the barn from
 *                            a high corner: board walls, posts and beams, the hayloft, bales, a workbench, a
 *                            tractor tyre, and six capable robots standing idle under one hanging work
 *                            light, heads bowed, cables plugged in, status LEDs slowly blinking. Nothing
 *                            moves. The app's detector boxes them one by one on "six … robots"; its summary
 *                            reads 6 robots · idle; on "what" it adds purpose: — . Caption: no plan for them yet.
 *
 * Draws in phone points into the phone's screen canvas. Words: copy.ts V2.cam.
 */

// ---------------------------------------------------------------- tweakables
/** the feed's own resolution (CCTV is soft; the remap and upscale soften it like the real thing); `ss` = how much larger
 *  the raymarched still is rendered before it's scaled down to it */
const FEED = { w: 960, h: 720, ss: 2 };
/** the feed's px per 640-wide design px (the burnt-in display and the detector's labels) */
const FK = FEED.w / 640;
/** the barrel distortion strength */
const BARREL = 0.16;
/** the detector boxes pop this far apart (s), starting on "six" */
const BOX_GAP = 0.09;
/** the barn camera: position, look-at (metres), focal length (px at FEED size) */
const CAM = { pos: [2.55, 2.75, 3.55], at: [-0.7, 1.22, 8.7], f: 470 * FK };

type V3 = [number, number, number];
let feed: HTMLCanvasElement | null = null;
let scene: HTMLCanvasElement | null = null;
let warped: HTMLCanvasElement | null = null;
let sceneDrawn = false;

// a tiny pinhole camera (no three.js: this picture is a 2D painting with correct perspective)
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const FWD = nrm(sub(CAM.at as V3, CAM.pos as V3));
const RIGHT = nrm(cross(FWD, [0, 1, 0]));
const UP = cross(RIGHT, FWD);
function P(p: V3): [number, number, number] {
  const d = sub(p, CAM.pos as V3);
  const z = dot(d, FWD);
  const x = dot(d, RIGHT);
  const y = dot(d, UP);
  return [FEED.w / 2 + (x / z) * CAM.f, FEED.h / 2 - (y / z) * CAM.f, z];
}
/** the robots: where they stand (x, z metres), how they're turned, how far the head is bowed */
const ROBOTS = [
  { x: -3.35, z: 6.85, turn: 0.1, bow: 0.42 },
  { x: -2.35, z: 7.6, turn: -0.06, bow: 0.5 },
  { x: -1.33, z: 8.32, turn: 0.04, bow: 0.38 },
  { x: -0.34, z: 9.03, turn: -0.08, bow: 0.55 },
  { x: 0.68, z: 9.72, turn: 0.07, bow: 0.44 },
  { x: 1.68, z: 10.42, turn: -0.03, bow: 0.5 },
];
const LIGHT: V3 = [-0.4, 2.86, 7.7];

function robotBox(r: (typeof ROBOTS)[number]) {
  const a = P([r.x, 0, r.z]);
  const b = P([r.x, 1.82, r.z]);
  const h = a[1] - b[1];
  return { x: a[0] - h * 0.24, y: b[1] - h * 0.02, w: h * 0.48, h: h * 1.04 };
}

/** the barrel distortion of a wide CCTV lens: a feed point → the warped picture */
function barrel(x: number, y: number) {
  const nx = (x / FEED.w) * 2 - 1;
  const ny = (y / FEED.h) * 2 - 1;
  const r2 = nx * nx * 0.75 + ny * ny * 0.75;
  const k = 1 / (1 + BARREL * r2);
  return [((nx * k + 1) / 2) * FEED.w, ((ny * k + 1) / 2) * FEED.h] as const;
}

function ensure() {
  if (!scene) {
    scene = document.createElement('canvas');
    scene.width = FEED.w;
    scene.height = FEED.h;
    feed = document.createElement('canvas');
    feed.width = FEED.w;
    feed.height = FEED.h;
    warped = document.createElement('canvas');
    warped.width = FEED.w;
    warped.height = FEED.h;
  }
  if (!sceneDrawn) {
    // the still: raymarched once at load, scaled down (v2-barn-gl.ts), then the barrel
    const still = renderBarn({ w: FEED.w * FEED.ss, h: FEED.h * FEED.ss, cam: { pos: CAM.pos, fwd: FWD, right: RIGHT, up: UP, f: CAM.f * FEED.ss }, light: LIGHT, robots: ROBOTS });
    {
      const sg = scene.getContext('2d')!;
      sg.imageSmoothingEnabled = true;
      sg.imageSmoothingQuality = 'high';
      sg.drawImage(still, 0, 0, FEED.w, FEED.h);
      still.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    }
    // the barrel remap, once (the picture is static; the live parts are drawn on top in feed space)
    const src = scene.getContext('2d')!.getImageData(0, 0, FEED.w, FEED.h);
    const dst = warped!.getContext('2d')!.createImageData(FEED.w, FEED.h);
    for (let y = 0; y < FEED.h; y++) {
      for (let x = 0; x < FEED.w; x++) {
        // inverse map: for each output pixel, where it came from (expand from the centre)
        const nx = (x / FEED.w) * 2 - 1;
        const ny = (y / FEED.h) * 2 - 1;
        const r2 = nx * nx * 0.75 + ny * ny * 0.75;
        const k = 1 + BARREL * r2 * 1.05;
        const sx = Math.round(((nx * k + 1) / 2) * FEED.w);
        const sy = Math.round(((ny * k + 1) / 2) * FEED.h);
        const o = (y * FEED.w + x) * 4;
        if (sx < 0 || sy < 0 || sx >= FEED.w || sy >= FEED.h) {
          dst.data[o + 3] = 255;
          continue;
        }
        const i = (sy * FEED.w + sx) * 4;
        dst.data[o] = src.data[i];
        dst.data[o + 1] = src.data[i + 1];
        dst.data[o + 2] = src.data[i + 2];
        dst.data[o + 3] = 255;
      }
    }
    warped!.getContext('2d')!.putImageData(dst, 0, 0);
    sceneDrawn = true;
  }
}

export function drawCam(c: C2, t: number, T: V2Times) {
  ensure();
  const frame = Math.floor(t * 30);
  // compose the live feed: the warped barn, the LEDs, the sensor noise, the OSD
  const f = feed!.getContext('2d')!;
  f.globalCompositeOperation = 'source-over';
  f.drawImage(warped!, 0, 0);
  // status LEDs (hot dots in IR), each blinking on its own slow phase
  ROBOTS.forEach((r, i) => {
    const on = Math.sin(t * 2.2 + i * 1.7) > 0.2;
    if (!on) return;
    const p = P([r.x + 0.07, 1.36, r.z - 0.19]);
    const [x, y] = barrel(p[0], p[1]);
    const g = f.createRadialGradient(x, y, 0, x, y, 4 * FK);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    f.fillStyle = g;
    f.fillRect(x - 4 * FK, y - 4 * FK, 8 * FK, 8 * FK);
  });
  // sensor noise, crawling every frame (low light: strong)
  f.save();
  f.globalCompositeOperation = 'overlay';
  f.globalAlpha = 0.42;
  const tile = noiseTile();
  const ox = Math.floor(hash(frame * 1.31) * 256);
  const oy = Math.floor(hash(frame * 2.17 + 4) * 256);
  for (let yy = -oy; yy < FEED.h; yy += 256) for (let xx = -ox; xx < FEED.w; xx += 256) f.drawImage(tile, xx, yy);
  f.restore();
  // the IR monochrome's faint green cast
  f.save();
  f.globalCompositeOperation = 'multiply';
  f.fillStyle = '#D8E6D6';
  f.fillRect(0, 0, FEED.w, FEED.h);
  f.restore();
  // a faint scan roll (an interlace bar drifting down)
  {
    const yb = ((t * 40 * FK) % (FEED.h + 80 * FK)) - 40 * FK;
    const gb = f.createLinearGradient(0, yb - 30 * FK, 0, yb + 30 * FK);
    gb.addColorStop(0, 'rgba(255,255,255,0)');
    gb.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    gb.addColorStop(1, 'rgba(255,255,255,0)');
    f.fillStyle = gb;
    f.fillRect(0, yb - 30 * FK, FEED.w, 60 * FK);
  }
  // the detector: a box round each robot, one after another from "six"
  ROBOTS.forEach((r, i) => {
    const k = clamp01((t - (T.six + i * BOX_GAP)) / 0.12);
    if (k <= 0) return;
    const b = robotBox(r);
    const [x0, y0] = barrel(b.x, b.y);
    const [x1, y1] = barrel(b.x + b.w, b.y + b.h);
    const pop = 1 + (1 - easeOutBack(k, 2)) * 0.25;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const w = (x1 - x0) * pop;
    const h = (y1 - y0) * pop;
    f.strokeStyle = `rgba(255,214,10,${0.95 * k})`;
    f.lineWidth = 1.6 * FK;
    f.strokeRect(cx - w / 2, cy - h / 2, w, h);
    f.fillStyle = `rgba(255,214,10,${0.95 * k})`;
    f.font = `600 ${10 * FK}px "${MONO}"`;
    const s = V2.cam.detect;
    const tw = f.measureText(s).width + 6 * FK;
    f.fillRect(cx - w / 2, cy - h / 2 - 13 * FK, tw, 13 * FK);
    f.fillStyle = '#111';
    f.textBaseline = 'middle';
    f.textAlign = 'left';
    f.fillText(s, cx - w / 2 + 3 * FK, cy - h / 2 - 6 * FK);
  });
  // the burnt-in OSD: white mono with a dark edge, the seconds ticking
  {
    const secs = 37 + Math.floor(t - T.now);
    const stamp = V2.cam.stamp.replace(/\d\d$/, String(((secs % 60) + 60) % 60).padStart(2, '0'));
    f.font = `500 ${15 * FK}px "${MONO}"`;
    f.textBaseline = 'top';
    const osd = (s: string, x: number, y: number, align: CanvasTextAlign) => {
      f.textAlign = align;
      f.lineWidth = 3 * FK;
      f.strokeStyle = 'rgba(0,0,0,0.8)';
      f.strokeText(s, x, y);
      f.fillStyle = 'rgba(240,240,240,0.95)';
      f.fillText(s, x, y);
    };
    osd(V2.cam.name, 16 * FK, 14 * FK, 'left');
    osd(stamp, FEED.w - 16 * FK, 14 * FK, 'right');
    osd(V2.cam.ir, 16 * FK, FEED.h - 30 * FK, 'left');
    if (Math.floor(t * 1.5) % 2 === 0) {
      f.fillStyle = '#FF453A';
      f.beginPath();
      f.arc(FEED.w - 24 * FK, FEED.h - 22 * FK, 6 * FK, 0, Math.PI * 2);
      f.fill();
    }
  }

  // ---------------------------------------------------------------- the app around the feed
  c.save();
  const ph = PT_H;
  c.fillStyle = '#0C0C0E';
  c.fillRect(0, 0, PT_W, ph);
  statusBar(c);
  label(c, V2.cam.app, 20, 70, 300, { id: 'mini/v2/cam/app', size: 26, weight: 750, color: MN.uiWhite });
  // the feed: full width, 4:3, a thin live tag
  const fy = 96;
  const fh = (PT_W * FEED.h) / FEED.w;
  c.save();
  rrect(c, 0, fy, PT_W, fh, 0);
  c.clip();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(feed!, 0, fy, PT_W, fh);
  c.restore();
  // LIVE in the header
  rrect(c, PT_W - 66, 58, 50, 22, 6);
  c.fillStyle = MN.alert;
  c.fill();
  label(c, V2.cam.live, PT_W - 41, 69, 40, { id: 'mini/v2/cam/live', size: 12, weight: 800, color: '#FFFFFF', align: 'center' });
  // the caption right under the feed (on "never")
  const kcap = clamp01((t - (T.never1 - 0.1)) / 0.4);
  captionCard(c, V2.cam.caption, { x: 16, y: fy + fh + 10, w: 358, h: 54 }, kcap, { id: 'mini/v2/cam/caption' });
  // the summary (left column; the RESOURCES widget floats on the right): the count lands with the last box, purpose on "what"
  const rowY = fy + fh + 76;
  const kc = clamp01((t - (T.six + ROBOTS.length * BOX_GAP)) / 0.25);
  if (kc > 0) {
    c.save();
    c.globalAlpha = smooth(kc);
    rrect(c, 16, rowY, 200, 42, 12);
    c.fillStyle = 'rgba(255,214,10,0.12)';
    c.fill();
    label(c, V2.cam.count, 30, rowY + 21, 176, { id: 'mini/v2/cam/count', size: 17, weight: 700, color: '#FFD60A' });
    c.restore();
  }
  const kp = clamp01((t - (T.what - 0.05)) / 0.25);
  if (kp > 0) {
    c.save();
    c.globalAlpha = smooth(kp);
    label(c, V2.cam.purpose, 30, rowY + 64, 186, { id: 'mini/v2/cam/purpose', size: 17, weight: 600, color: MN.uiWhite });
    c.restore();
  }
  label(c, V2.cam.motion, 30, rowY + 94, 190, { id: 'mini/v2/cam/motion', size: 13, weight: 450, color: MN.uiGrey });
  // the motion timeline: flat (nothing has moved), the playhead at the right end
  c.fillStyle = 'rgba(255,255,255,0.08)';
  rrect(c, 16, rowY + 120, 358, 26, 8);
  c.fill();
  c.fillStyle = MN.alert;
  c.fillRect(366, rowY + 116, 2, 34);
  c.restore();
}
