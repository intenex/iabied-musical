"""steady.py ENGINE W H SAMPLES pair ID START COUNT PORTRAIT_FD : film both cameras, and go on after an interruption.

The graphics chip sometimes drops a render because of something else on the Mac. This passes the engine's frames on to the
two encoders. If the engine stops, it is started again LEAD frames earlier, so the clothes hang as they did, and only the
frames that are still missing are passed on. The last frame already filmed is made again and has to look the same (dB, in
the scene's log); if it doesn't, the scene is played from its first frame up to the break instead.
"""
import math
import os
from queue import Queue
import subprocess
import sys
from threading import Thread
import time

LEAD = 150      # frames played again before the break: five seconds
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


def run(command, out, other):
    engine, w, h, samples, mode, name, start, count, _ = command
    start, count, size = int(start), int(count), int(w)*int(h)*4
    if mode != 'pair' or count < 1:
        raise ValueError(__doc__)
    done, stuck, lead, last = 0, 0, LEAD, None
    while done < count:
        first = max(0, done-lead) if done else 0
        r, wfd = os.pipe()
        draw = subprocess.Popen([engine, w, h, samples, mode, name, str(start+first), str(count-first), str(wfd)],
                                stdout=subprocess.PIPE, pass_fds=(wfd,))
        os.close(wfd)
        pipes = draw.stdout, os.fdopen(r, 'rb')
        queues = [Queue(3), Queue(3)]
        for pipe, queue in zip(pipes, queues):
            Thread(target=frames, args=(pipe, size, queue), daemon=True).start()
        k, new, differs = first, 0, False
        while True:
            pair = queues[0].get(), queues[1].get()
            if None in pair:
                break
            if k == done-1 and not differs:
                match = min(likeness(a, b) for a, b in zip(pair, last))
                differs = match < SAME and first > 0
                print(f'{name} frame {start+k} again: {match:.1f} dB' + (', from the start then' if differs else ''),
                      file=sys.stderr, flush=True)
                if differs:
                    break
            if k >= done:
                out.write(pair[0])
                other.write(pair[1])
                last = pair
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
    out.flush()
    other.flush()


if __name__ == '__main__':
    with os.fdopen(int(sys.argv[-1]), 'wb') as portrait:
        run(sys.argv[1:], sys.stdout.buffer, portrait)
