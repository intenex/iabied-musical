// A short, manually selected studio close-up. One film frame is in
// flight at a time. Keep the original edit clock across speaker changes.
import { strict as assert } from 'node:assert';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, linkSync, mkdirSync, mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { acquire, pace, polite, release, state } from '../../render/load.ts';

type Cut = [end: number, actor: 'June' | 'Felix', yaw: number, width: number,
            height: number, anchor: number, prop?: number, pan?: number, elevation?: number];
type Line = { scene: string, first: number, size: number } & (
  { framing?: undefined, cuts: Cut[] } |
  { framing: 'portrait' | 'landscape', cuts: [end: number, subject: 'June' | 'Felix' | 'Both' | 'Pour' | 'Letter'][] }
);
const sandwich = 4, spoon = 6, tea = 9, laptop = 10;
const lines = new Map<string, Line>([
  ['Quiet', {scene: '01', first: 14, size: 672, cuts: [
    [160, 'Felix', -13, 524, -24, 53],
  ]}],
  ['Fleece-vest', {scene: '01', first: 614, size: 616, cuts: [
    [673, 'Felix', -12, 433, -10, 657], [731, 'June', 15, 464, -6, 696],
    [851, 'Felix', -13, 440, -9, 766],
  ]}],
  ['Waiting', {scene: '01', first: 1320, size: 672, cuts: [
    [1471, 'June', 12, 505, -44, 1420, -1, -12],
  ]}],
  ['Everyone', {scene: '01', first: 2041, size: 672, cuts: [
    [2143, 'Felix', -12, 495, -7, 2120], [2246, 'June', 12, 459, -9, 2182],
  ]}],
  ['Years', {scene: '02', first: 634, size: 672, cuts: [
    [724, 'June', 12, 480, -15, 665], [785, 'Felix', -12, 470, -14, 750],
  ]}],
  ['Tonight', {scene: '02', first: 784, size: 584, cuts: [
    [944, 'June', 3, 445, 0, 861], [994, 'Felix', -12, 440, 8, 951],
  ]}],
  ['Scroll', {scene: '02', first: 1203, size: 616, cuts: [
    [1280, 'June', -30, 219, -13, 1240, laptop, -52, 53],
    [1341, 'Felix', -12, 482, -9, 1313],
  ]}],
  ['Typing', {scene: '03', first: 6, size: 616, cuts: [
    [62, 'June', -28, 209, 23, 40, laptop, -44, 48],
    [112, 'Felix', -13, 530, -29, 88, sandwich],
  ]}],
  ['Thermostat', {scene: '04', first: 210, size: 672, cuts: [
    [304, 'June', 11, 464, -4, 266], [349, 'Felix', -13, 465, -6, 329],
  ]}],
  ['Time', {scene: '03', first: 1447, size: 672, cuts: [
    [1511, 'June', 16, 548, -29, 1475], [1555, 'Felix', -15, 640, -70, 1524, sandwich],
    [1666, 'June', 12, 472, -7, 1602],
  ]}],
  ['Ow', {scene: '06', first: 588, size: 672, cuts: [
    [683, 'Felix', -17, 535, -15, 630],
  ]}],
  ['Every', {scene: '09', first: 541, size: 672, cuts: [
    [674, 'June', 12, 495, -11, 591],
  ]}],
  ['Live', {scene: '09', first: 866, size: 672, cuts: [
    [950, 'June', 12, 635, -37, 920, spoon, 18], [1014, 'Felix', -14, 565, -7, 978],
  ]}],
  ['Knock', {scene: '09b', first: 9, size: 768, cuts: [
    [40, 'Both'], [76, 'June'], [127, 'Felix'], [157, 'Both'],
  ], framing: 'landscape'}],
  ['Idea', {scene: '10', first: 442, size: 672, cuts: [
    [553, 'Felix', -9, 660, -76, 527, -1, -65],
  ]}],
  ['English', {scene: '10', first: 1784, size: 672, cuts: [
    [1897, 'Felix', -10, 500, -13, 1833], [1928, 'June', 10, 478, -9, 1911],
  ]}],
  ['End', {scene: '12', first: 1410, size: 672, cuts: [
    [1475, 'Felix', -12, 503, -18, 1456], [1531, 'June', 14, 469, -11, 1495],
  ]}],
  ['Technology', {scene: '13', first: 246, size: 672, cuts: [
    [321, 'Felix', -12, 449, -10, 255],
  ]}],
  ['Engineering', {scene: '13', first: 321, size: 768, cuts: [
    [542, 'Felix', -11, 915, -125, 435, -1, -84],
  ]}],
  ['Tea', {scene: '14', first: 252, size: 768, cuts: [
    [258, 'Felix'], [309, 'June'], [384, 'Felix'], [441, 'June'],
  ], framing: 'landscape'}],
  ['Teakettle', {scene: '15', first: 104, size: 672, cuts: [
    [231, 'Felix', -13, 505, -17, 166],
  ]}],
  ['Alchemist', {scene: '15', first: 1701, size: 672, cuts: [
    [1761, 'Felix', -13, 448, -10, 1730], [1804, 'June', 16, 462, -8, 1787],
    [1876, 'Felix', -14, 430, -9, 1830],
  ]}],
  ['Plane', {scene: '16', first: 1100, size: 672, cuts: [
    [1344, 'June', 9, 432, 3, 1240],
  ]}],
  ['Pour', {scene: '16', first: 0, size: 768, cuts: [
    [59, 'Pour'], [185, 'Both'],
  ], framing: 'landscape'}],
  ['Teacup', {scene: '16', first: 1212, size: 616, cuts: [
    [1283, 'June', 139, 243, 65, 1238, tea, 19, 26],
  ]}],
  ['Silver', {scene: '17', first: 915, size: 768, cuts: [
    [966, 'Felix'], [1023, 'June'],
  ], framing: 'landscape'}],
  ['Offer', {scene: '17', first: 1023, size: 768, cuts: [
    [1057, 'Letter'], [1139, 'Felix'], [1190, 'Both'],
  ], framing: 'landscape'}],
  ['Treaty', {scene: '18', first: 479, size: 672, cuts: [
    [703, 'June', 14, 457, 3, 558, -1, -29],
  ]}],
  ['Prize', {scene: '04~real-case', first: 291, size: 672, cuts: [
    [406, 'June', 15, 585, -46, 355, laptop, 12],
  ]}],
  ['Cope', {scene: '05', first: 846, size: 768, cuts: [
    [913, 'June'], [995, 'Felix'],
  ], framing: 'landscape'}],
  ['Making', {scene: '07', first: 360, size: 672, cuts: [
    [415, 'June', 14, 460, -9, 378], [501, 'Felix', -12, 510, -25, 456],
    [541, 'June', 12, 472, -7, 516],
  ]}],
  ['Point', {scene: '08', first: 492, size: 768, cuts: [
    [543, 'June'], [586, 'Felix'],
  ], framing: 'portrait'}],
  ['Our', {scene: '11', first: 672, size: 672, cuts: [
    [719, 'Felix', -13, 477, -11, 691], [753, 'June', 14, 454, -10, 729],
    [839, 'Felix', -12, 540, -34, 791],
  ]}],
  ['Ada', {scene: '16', first: 822, size: 768, cuts: [
    [882, 'June'], [960, 'Felix'],
  ], framing: 'landscape'}],
  ['First', {scene: '19', first: 1350, size: 672, cuts: [
    [1419, 'June', 14, 449, -9, 1391], [1504, 'Felix', -22, 610, -24, 1454, -1, 92],
  ]}],
]);

const root = 'out/june-felix';
const executable = join(root, 'stage-standard');

async function room(slot: string) {
  for (;;) {
    await pace(slot);
    const {mode, gpu, gpuOther, other, ws} = state();
    // Yield even an admitted slot's GPU time if there is little margin.
    if ((mode === 'away' || mode === 'present') && gpu < 55 && gpuOther < 40 && other < 550 && ws < 84)
      return (mode === 'away' ? 220 : 430) + 15*Math.max(0, gpu-33);
    if (mode === 'busy' && gpu < 32 && gpuOther < 26 && other < 275 && ws < 52) return 950;
    await pause(1800);
  }
}

async function completed(child: ChildProcess) {
  const [code, signal] = await once(child, 'close');
  if (code !== 0) throw Error(child.spawnfile+' stopped ('+(signal ?? code)+')');
}

async function rehearse(line: Line, file: string, slot: string) {
  const {scene, first, size, cuts, framing} = line;
  const w = framing === 'portrait' ? size * 9 / 16 : size;
  const h = framing === 'landscape' ? size * 9 / 16 : size;
  assert(Number.isInteger(w) && Number.isInteger(h) && w % 2 === 0 && h % 2 === 0);
  const count = cuts.at(-1)![0]-first;
  const sound = 'public/show/audio/book-'+scene+'.m4a';
  assert(count > 0 && count <= 258 && size <= 768);
  assert(existsSync(executable) && existsSync(join(root,'poses/book-'+scene+'.pose')) && existsSync(sound),
    'Build the standard cast and bake book-'+scene+' first');
  await room(slot);
  const native = spawn(executable, [String(w), String(h), '5', framing ? 'blocking' : 'rehearsal'],
    {env: {...process.env, JF_GI: '0'}, stdio: ['pipe','pipe','inherit']});
  // An AAC packet can need the overlap from its predecessor. Decode the
  // lead-in, then cut at 1,470 samples per frame on the 44.1 kHz master.
  const trim = `atrim=start_sample=${first*1470}:end_sample=${(first+count)*1470},asetpts=PTS-STARTPTS`;
  const video = spawn('ffmpeg', ['-nostdin','-v','error','-filter_threads','1',
    '-f','rawvideo','-pixel_format','rgba','-s',w+'x'+h,'-framerate','30','-i','-',
    '-threads','1','-i',sound,'-af',trim,
    '-map','0:v','-map','1:a','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v','libx264','-preset','veryfast','-crf','14','-color_primaries','bt709','-colorspace','bt709',
    '-color_trc','bt709','-threads','2','-c:a','aac','-b:a','256k','-movflags','+faststart','-n',file],
    {stdio: ['pipe','ignore','inherit']});
  // Closing either end of the pipe aborts the temporary output.
  native.stdin.on('error', e => native.stdout.destroy(e));
  async function* frames() {
    const raw = native.stdout[Symbol.asyncIterator]();
    let frame = first;
    for (const cut of cuts) {
      const [end, actor] = cut;
      assert(frame < end);
      const view = [];
      if (cut.length > 2) {
        const [, , yaw, width, height, anchor, prop = -1, pan = 0, elevation = 0] = cut as Cut;
        assert(anchor >= frame && anchor < end);
        view.push(Number(actor==='Felix'), yaw, width, height, anchor, prop, pan, elevation);
      }
      for (; frame < end; frame++) {
        const interval = await room(slot);
        const request = [scene, frame, ...view];
        const limit = setTimeout(() => native.kill('SIGKILL'), 30_000);
        try {
          native.stdin.write(request.join(' ')+'\n');
          let bytes = w*h*4;
          while (bytes > 0) {
            const chunk = await raw.next();
            assert(!chunk.done && chunk.value.length <= bytes, 'Bad studio frame '+frame);
            bytes -= chunk.value.length;
            yield chunk.value as Buffer;
          }
        } finally {
          clearTimeout(limit);
        }
        if ((frame-first+1)%60 === 0) console.log('Checked', frame-first+1, 'of', count, 'frames');
        await pause(interval);
      }
    }
    native.stdin.end();
    assert((await raw.next()).done, 'Unexpected trailing pixels');
  }
  try {
    await Promise.all([completed(native), completed(video), pipeline(frames(), video.stdin)]);
  } finally {
    for (const child of [native, video]) if (child.exitCode === null && !child.signalCode) child.kill();
  }
  const [picture, audio] = JSON.parse(execFileSync('ffprobe',
    ['-v','error','-show_streams','-of','json',file],{encoding:'utf8'})).streams;
  assert(picture.codec_type === 'video' && audio.codec_type === 'audio' &&
    picture.width === w && picture.height === h && +picture.nb_frames === count && picture.avg_frame_rate === '30/1' &&
    +picture.start_time === 0 && +audio.start_time === 0 && +audio.sample_rate === 44100 &&
    Math.abs(+audio.duration-count/30) < .005);
}

const [name, output, extra] = process.argv.slice(2);
if (name === '--json') {
  console.log(JSON.stringify(Object.fromEntries(lines)));
} else if (name === '--list') {
  for (const [label, line] of lines) console.log(label, 'book-'+line.scene, line.first, 'to', line.cuts.at(-1)![0]-1);
} else {
  const line = lines.get(name);
  if (!line || extra) throw Error('Use --list or choose one rehearsal and an optional new .mp4 path');
  const target = output ?? join(root,'review',name+'.mp4');
  if (!target.endsWith('.mp4') || existsSync(target)) throw Error('Choose a new .mp4 file');
  polite();
  const slot = await acquire();
  if (!slot) throw Error('This preview needs the load gate');
  try {
    mkdirSync(dirname(target),{recursive:true});
    const work = mkdtempSync(join(dirname(target),'.rehearsal-'));
    const file = join(work,'take.mp4');
    try {
      await rehearse(line, file, slot);
      linkSync(file, target); // Never replace an earlier review.
      console.log(target);
    } finally {
      rmSync(file, {force:true});
      rmdirSync(work);
    }
  } finally {
    release(slot);
  }
}
