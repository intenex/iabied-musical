"""Combing controls for the June and Felix high detail model."""
from functools import lru_cache
import struct

import numpy as np
from scipy.linalg import cholesky_banded, cho_solve_banded
from scipy.sparse import diags

from bench import binary, engine, line

FIELD = (16, 17, 16, 3)  # Z, Y, X, displacement XYZ


@lru_cache(maxsize=2)
def stations(role):
    """Columns give lock, knot, segment count, family, custom, XYZ, radius and flatness."""
    with engine('comb') as worker:
        worker.stdin.write(line([('June', 'Felix').index(role)]))
        worker.stdin.flush()
        count, = struct.unpack('<I', binary(worker, 4))
        if not 0 < count <= 32768:
            raise ValueError('Invalid number of stations')
        raw = binary(worker, 40 * count)
        return np.frombuffer(raw, '<f4').reshape(count, 10)


def style_inputs(view, styled):
    if 'offsets' not in view:
        if 'roots' in view:
            raise ValueError('A field needs the matching cut')
        return [0] if styled else []
    if not styled:
        raise ValueError('Enable styled photographs to use a cut')
    offsets = np.asarray(view['offsets'], dtype=float)
    roots = np.asarray(view['roots'], dtype=float) if 'roots' in view else np.zeros(FIELD)
    if offsets.shape != (len(stations(view['role'])), 4) or roots.shape != FIELD:
        raise ValueError('Incompatible comb')
    for delta in (offsets, roots):
        if not np.isfinite(delta).all() or np.max(np.linalg.norm(delta[..., :3], axis=-1)) > 80:
            raise ValueError('Invalid guide displacement')
    if np.any(np.abs(offsets[:, 3]) > 1.5):
        raise ValueError('Invalid log radius')
    return np.concatenate(([len(offsets)], offsets.ravel(), roots.ravel()))


class Locks:
    """Keep an edit smooth in rest arc length without welding neighbouring locks."""

    def __init__(self, role):
        rest = stations(role).astype(float)
        self.size = n = len(rest)
        j = np.flatnonzero(np.diff(rest[:, 0]) == 0)
        span = np.linalg.norm(np.diff(rest[:, 5:8], axis=0)[j], axis=1).clip(.03)
        step = diags([-1., 1.], [0, 1], shape=(n-1, n), format='csr')[j]
        self.d = d = diags(1/span) @ step
        middle = np.flatnonzero(np.diff(j) == 1)
        length = .5 * (span[middle] + span[middle+1])
        curve = diags(1/length) @ (d[middle+1] - d[middle])
        self.stretch = d.T @ diags(span) @ d
        self.bend = curve.T @ diags(length) @ curve
        self.mass = diags(.85 + .062 * np.bincount(j, weights=span, minlength=n))

    def strain(self, offsets):
        return np.linalg.norm(self.d @ offsets[:, :3], axis=1)

    def settle(self, offsets, limit=.5, stretch=.5, bend=12., penalty=11., steps=36):
        """Resist stretch and curvature change. Leave the radii untouched.

        Split the relative tangent constraint from the smoothness penalty
        with ADMM. All three coordinates share one band factorization.
        Check strain() on the result when using a small iteration count.
        """
        if not 0 < limit < 1 or steps < 1 or min(stretch, bend, penalty) < 0:
            raise ValueError('Invalid elastic settings')
        out = np.array(offsets, dtype=float)
        if out.shape != (self.size, 4) or not np.isfinite(out).all():
            raise ValueError('Invalid hair stations')
        d = self.d
        h = self.mass + stretch*self.stretch + bend*self.bend + penalty*(d.T @ d)
        bands = np.vstack([np.pad(h.diagonal(-i), (0, i)) for i in range(3)])
        factor = cholesky_banded(bands, lower=True)

        def constrain(v):
            length = np.maximum(np.linalg.norm(v, axis=1, keepdims=True), limit)
            return v * (limit/length)

        x = out[:, :3]
        rhs = self.mass @ x
        v = constrain(d @ x)
        residual = np.zeros_like(v)
        for _ in range(steps):
            b = rhs + penalty * (d.T @ (v - residual))
            x = cho_solve_banded((factor, True), b)
            slope = d @ x
            v = constrain(slope + residual)
            residual += slope - v
        out[:, :3] = x
        return out
