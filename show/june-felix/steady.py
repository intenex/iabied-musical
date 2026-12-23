"""steady.py ENGINE W H SAMPLES pair ID START COUNT PORTRAIT_FD : film both cameras, and go on after an interruption.
steady.py ENGINE W H SAMPLES scene ID START COUNT : the same for one camera.

The graphics chip sometimes drops a render because of something else on the Mac. This passes the engine's frames on to the
encoders. If the engine stops, it is started again LEAD frames earlier and only the frames that are still missing are
passed on. Before it draws, the engine hangs the clothes from the last cut on, so they fall as they did. The last frame
already filmed is made again and has to look the same (dB, in the scene's log); if it doesn't, the scene is played from its
first frame up to the break instead.

An engine from before 23 December 2026 hangs them from only 26 frames back. A build of the same source with that one change
can stand next to it as `stage-steady`: it is used for the frames after an interruption.
"""
import math
import os
from pathlib import Path
from queue import Queue
import subprocess
import sys
from threading import Thread
import time

LEAD = 2        # frames drawn again before the break
SAME = 42       # dB between the frame filmed before the break and the same frame made again
TRIES = 6       # interruptions in a row without one new frame before giving up
PAUSE = float(os.environ.get('JF_PAUSE', 20))


def likeness(a, b):
    """PSNR over every 61st byte (all four channels take turns)."""
    x, y = a[::61], b[::61]
    err = sum((p-q)**2 for p, q in zip(x, y))/len(x)
    return 99. if not err else 10*math.log10(255*255/err)


def frames(pipe, size, queue):
    """Whole frames only. None ends the stream."""
    while True:
        data = pipe.read(size)
        if len(data) != size:
            break
        queue.put(data)
    queue.put(None)
    pipe.close()


def run(command, *outs):
    engine, w, h, samples, mode, name, start, count = command[:8]
    start, count, size = int(start), int(count), int(w)*int(h)*4
    if {'pair': 2, 'scene': 1}.get(mode) != len(outs) or count < 1:
        raise ValueError(__doc__)
    done, stuck, lead, last = 0, 0, LEAD, None
    again = Path(engine).with_name('stage-steady')
    while done < count:
        # A film of fewer than ten frames hangs its clothes like a still.
        first = max(0, min(done-lead, count-10)) if done else 0
        if first and mode == 'pair' and again.exists():
            engine = str(again)
        command = [engine, w, h, samples, mode, name, str(start+first), str(count-first)]
        if mode == 'pair':
            r, wfd = os.pipe()
            draw = subprocess.Popen(command+[str(wfd)], stdout=subprocess.PIPE, pass_fds=(wfd,))
            os.close(wfd)
            pipes = draw.stdout, os.fdopen(r, 'rb')
        else:
            draw = subprocess.Popen(command, stdout=subprocess.PIPE)
            pipes = draw.stdout,
        queues = [Queue(3) for _ in pipes]
        for pipe, queue in zip(pipes, queues):
            Thread(target=frames, args=(pipe, size, queue), daemon=True).start()
        k, new, differs = first, 0, False
        while True:
            shot = [queue.get() for queue in queues]
            if None in shot:
                break
            if k == done-1 and not differs:
                match = min(likeness(a, b) for a, b in zip(shot, last))
                differs = match < SAME and first > 0
                print(f'{name} frame {start+k} again: {match:.1f} dB' + (', from the start then' if differs else ''),
                      file=sys.stderr, flush=True)
                if differs:
                    break
            if k >= done:
                for out, data in zip(outs, shot):
                    out.write(data)
                last = shot
                done += 1
                new += 1
            k += 1
        if differs:
            lead = count
            draw.terminate()
        # A reader may still be waiting to hand over a frame nobody wants.
        for queue in queues:
            while draw.poll() is None or not queue.empty():
                try:
                    queue.get(timeout=.2)
                except Exception:
                    pass
        code = draw.wait()
        if done == count:
            if code:
                raise RuntimeError(f'{name} ended with {code} after its last frame')
            break
        if differs:
            continue
        stuck = 0 if new else stuck+1
        print(f'{name} stopped ({code}) at frame {start+done}, {time.strftime("%H:%M:%S")}', file=sys.stderr, flush=True)
        if stuck >= TRIES:
            raise RuntimeError(f'{name} stops at frame {start+done} every time')
        time.sleep(PAUSE)
    for out in outs:
        out.flush()


if __name__ == '__main__':
    if sys.argv[5:6] == ['pair']:
        with os.fdopen(int(sys.argv[-1]), 'wb') as portrait:
            run(sys.argv[1:], sys.stdout.buffer, portrait)
    else:
        run(sys.argv[1:], sys.stdout.buffer)
