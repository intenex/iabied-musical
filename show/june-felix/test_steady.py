"""python3 -B -m unittest test_steady : steady.py against a stand-in engine that breaks where it is told to."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

W, H, N = 160, 90, 400
SIZE = W*H*4
ENGINE = '''#!/usr/bin/env python3
import os, sys
w, h, _, _, name, start, count, fd = sys.argv[1:]
size, start, count, other = int(w)*int(h)*4, int(start), int(count), os.fdopen(int(fd), 'wb')
plan = os.path.join(os.path.dirname(__file__), 'breaks')
stops = open(plan).read().split()
for i in range(start, start+count):
    c = i*7%211 + (40 if name == 'drift' and start else 0)
    if stops and i == int(stops[0]):
        open(plan, 'w').write(' '.join(stops[1:]))
        sys.stdout.buffer.write(bytes(1000)); sys.stdout.buffer.flush(); os._exit(1)
    sys.stdout.buffer.write(bytes([c])*size); other.write(bytes([c+1])*size)
other.close()
'''


class Steady(unittest.TestCase):
    def film(self, name, breaks):
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            engine = d/'engine.py'
            engine.write_text(ENGINE)
            engine.chmod(0o755)
            (d/'breaks').write_text(breaks)
            with (d/'l').open('wb') as l, (d/'p').open('wb') as p:
                r = subprocess.run([sys.executable, '-B', Path(__file__).with_name('steady.py'), engine, str(W), str(H),
                                    '40', 'pair', name, '0', str(N), str(p.fileno())], stdout=l, stderr=subprocess.PIPE,
                                   text=True, pass_fds=(p.fileno(),), env=dict(os.environ, JF_PAUSE='.05'))
            return r, (d/'l').read_bytes(), (d/'p').read_bytes()

    def whole(self, name, breaks):
        r, l, p = self.film(name, breaks)
        self.assertEqual(r.returncode, 0, r.stderr)
        for data, plus in ((l, 0), (p, 1)):
            self.assertEqual(len(data), N*SIZE)
            self.assertEqual([data[i*SIZE] for i in range(N)], [i*7 % 211+plus for i in range(N)])
        return r.stderr

    def test_undisturbed(self):
        self.assertEqual(self.whole('plain', ''), '')

    def test_goes_on_after_each_break(self):
        self.assertEqual(self.whole('plain', '10 200 201 201 399').count('stopped'), 5)

    def test_plays_from_the_start_when_the_clothes_differ(self):
        self.assertIn('from the start then', self.whole('drift', '300'))

    def test_gives_up(self):
        r, l, _ = self.film('plain', ' '.join(['5']*12))
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('every time', r.stderr)


if __name__ == '__main__':
    unittest.main()
