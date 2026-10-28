"""Serve out/trailer/site with CORS and range requests, so a local dev server can play the trailer
before it's on the films site:  python3 tools/trailer/serve.py 8790  (then VITE_TRAILER_BASE=http://127.0.0.1:8790/r1).
Another folder: python3 tools/trailer/serve.py 8791 out/i18n/films  (the clean cuts, docs/progress/i18n.md)."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'out/trailer/site'


class H(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Range')
        self.send_header('Access-Control-Expose-Headers', 'Content-Length, Content-Range')
        self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def send_head(self):  # minimal Range support for video seeking
        rng = self.headers.get('Range')
        path = Path(self.translate_path(self.path))
        if not rng or not path.is_file():
            return super().send_head()
        size = path.stat().st_size
        a, _, b = rng.replace('bytes=', '').partition('-')
        start = int(a) if a else size - int(b)
        end = int(b) if a and b else size - 1
        f = open(path, 'rb'); f.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(str(path)))
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        self._left = end - start + 1
        return f

    def copyfile(self, src, dst):
        left = getattr(self, '_left', None)
        if left is None: return super().copyfile(src, dst)
        while left > 0:
            chunk = src.read(min(1 << 16, left))
            if not chunk: break
            dst.write(chunk); left -= len(chunk)


if __name__ == '__main__':
    if len(sys.argv) > 2:
        ROOT = Path(sys.argv[2]).resolve()
    ROOT.mkdir(parents=True, exist_ok=True)
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
    ThreadingHTTPServer(('127.0.0.1', port), partial(H, directory=str(ROOT))).serve_forever()
