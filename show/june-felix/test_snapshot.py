"""The release includes both cameras, and an update can only add to old media."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import snapshot


def remux(folder, target, _spec):
    target.parent.mkdir(exist_ok=True)
    target.write_bytes((folder/'master.m3u8').read_bytes())


class Snapshot(unittest.TestCase):
    def setUp(self):
        work = TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.source = self.root/'adaptive'
        self.source.mkdir()
        (self.source/'_headers').write_text('headers')
        self.old, self.new = self.root/'first', self.root/'second'
        self.a, self.b = 'jf-111111111111', 'jf-222222222222'
        for name, value in [('inventory', self.inventory), ('master', lambda *a: (None, {})), ('film_copy', remux)]:
            replacement = patch.object(snapshot, name, value)
            replacement.start()
            self.addCleanup(replacement.stop)
        self.rev = self.a
        self.initial = snapshot.assemble(self.root, self.old)

    def inventory(self, _root):
        files = {'_headers': snapshot.describe(self.source/'_headers')}
        for view in snapshot.ORIENTATIONS:
            key = f'book-01~why-quit/{self.rev}/{view}/master.m3u8'
            source = self.source/key
            source.parent.mkdir(parents=True, exist_ok=True)
            if not source.exists():
                source.write_text(view+self.rev)
            files[key] = snapshot.describe(source)
        return {'book-01~why-quit': self.rev}, files

    def test_history_and_rebuild(self):
        self.rev = self.b
        out = snapshot.assemble(self.root, self.new, self.old)
        self.assertEqual(len(out['files']), 10)
        self.assertEqual(out, snapshot.assemble(self.root, self.new, self.old, verify=True))
        for name, stamp in self.initial['files'].items():
            if name != 'current.json':
                self.assertEqual(out['files'][name], stamp)
        for view in snapshot.ORIENTATIONS:
            f = self.new/'media/play'/f'book-01~why-quit-{self.b}-{view}.mp4'
            self.assertEqual(f.read_text(), view+self.b)
        with patch.object(snapshot, 'film_copy', side_effect=AssertionError):
            self.assertEqual(out, snapshot.assemble(self.root, self.root/'again', self.new))

    def test_discovery(self):
        self.rev = self.b
        out = snapshot.assemble(self.root, self.new, self.old)
        def read(folder):
            return json.loads((folder/'media/current.json').read_bytes())['films']['book-01~why-quit']
        self.assertEqual(read(self.old), dict(revision=self.a, replaces=[], backup=True))
        self.assertEqual(read(self.new), dict(revision=self.b, replaces=[self.a], backup=True))
        self.assertIn('/current.json\n  Cache-Control: no-store', (self.new/'media/_headers').read_text())
        # A new page must reject a stale, self-consistent index.
        path = self.new/'media/current.json'
        path.write_bytes((self.old/'media/current.json').read_bytes())
        out['files']['current.json'] = snapshot.describe(path)
        (self.new/'manifest.json').write_text(json.dumps(out))
        with self.assertRaisesRegex(ValueError, 'Stale release metadata'):
            snapshot.assemble(self.root, self.new, self.old, verify=True)

    def test_legacy_snapshot(self):
        # Older Pages folders have neither the lookup nor its header rule.
        media = self.old/'media'
        (media/'current.json').unlink()
        self.initial['files'].pop('current.json')
        (media/'_headers').write_text('headers')
        self.initial['files']['_headers'] = snapshot.describe(media/'_headers')
        (self.old/'manifest.json').write_text(json.dumps(self.initial))
        self.rev = self.b
        snapshot.assemble(self.root, self.new, self.old)
        newer = self.new/'media/current.json'
        self.assertEqual(json.loads(newer.read_bytes())['films']['book-01~why-quit']['replaces'], [self.a])
        self.assertEqual((media/'_headers').read_text(), 'headers')

    def test_collision(self):
        (self.source/f'book-01~why-quit/{self.a}/portrait/master.m3u8').write_bytes(b'change')
        with self.assertRaisesRegex(ValueError, 'existing streaming URL'):
            snapshot.assemble(self.root, self.new, self.old)

    def test_missing_or_changed_file(self):
        p = next((self.old/'media/play').glob('*.mp4'))
        p.write_bytes(b'unrelated')
        with self.assertRaisesRegex(ValueError, 'Different media'):
            snapshot.assemble(self.root, self.old, verify=True)
        p.unlink()
        with self.assertRaisesRegex(ValueError, 'Missing media'):
            snapshot.assemble(self.root, self.new, self.old)

    def test_dont_publish_extras(self):
        f = self.old/'media/_redirects'
        f.write_text('extra')
        with self.assertRaisesRegex(ValueError, 'Unexpected upload'):
            snapshot.assemble(self.root, self.new, self.old)
        f.unlink()
        f.symlink_to(self.source/'_headers')
        with self.assertRaisesRegex(ValueError, 'Unexpected link'):
            snapshot.assemble(self.root, self.new, self.old)

    def test_receipt_is_outside_the_upload(self):
        receipt = self.old/'manifest.json'
        data = json.loads(receipt.read_text())
        data['revisions']['book-01~why-quit'] = self.b
        receipt.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, 'does not match'):
            snapshot.assemble(self.root, self.old, verify=True)


if __name__ == '__main__':
    unittest.main()
