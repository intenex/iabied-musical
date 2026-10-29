"""Shared helpers for the animation pass's probes (anim-r1, 2026-10-30): read tools/toyanim/animprobe.mts's JSON, project
world points into the shot's frame, split shots at cuts. Python 3 standard library only (math, json)."""
from __future__ import annotations

import json
import math

W_LAND, H_LAND = 1920, 1080
W_PORT, H_PORT = 1080, 1920


def load(path: str) -> dict:
    with open(path) as f:
        return json.load(f)


def qrot(q, v):
    """rotate v by the quaternion q = [x, y, z, w]"""
    x, y, z, w = q
    vx, vy, vz = v
    # t = 2 q x v; v' = v + w t + q x t
    tx = 2 * (y * vz - z * vy)
    ty = 2 * (z * vx - x * vz)
    tz = 2 * (x * vy - y * vx)
    return (vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx))


def project(cam: dict, p, port: bool):
    """a world point into the shot's frame (px from the top left at 1920x1080 or 1080x1920) and its depth; None behind"""
    W, H = (W_PORT, H_PORT) if port else (W_LAND, H_LAND)
    x, y, z, w = cam['quat']
    d = (p[0] - cam['pos'][0], p[1] - cam['pos'][1], p[2] - cam['pos'][2])
    c = qrot((-x, -y, -z, w), d)
    if c[2] > -1e-4:
        return None
    th = math.tan(math.radians(cam['fov']) / 2)
    asp = cam.get('aspect') or (W / H)
    nx = (c[0] / -c[2]) / (th * asp)
    ny = (c[1] / -c[2]) / th
    return ((nx + 1) / 2 * W, (1 - ny) / 2 * H, -c[2])


def cam_jump(a: dict, b: dict) -> bool:
    """a cut (or a jump of the camera) between two frames"""
    if a['shot'] != b['shot']:
        return True
    dp = math.dist(a['pos'], b['pos'])
    dq = 1 - abs(sum(x * y for x, y in zip(a['quat'], b['quat'])))
    return dp > 0.05 or dq > 1e-3 or abs(a['fov'] - b['fov']) > 0.5


def head_px(cam: dict, act: dict, port: bool):
    """the head's height on screen (px): the head's world point and one 0.2 m above it"""
    h = act['hw']
    a = project(cam, h, port)
    b = project(cam, (h[0], h[1] + 0.2, h[2]), port)
    if not a or not b:
        return 0.0
    return abs(a[1] - b[1])


def on_screen(cam: dict, p, port: bool, margin=0.0) -> bool:
    W, H = (W_PORT, H_PORT) if port else (W_LAND, H_LAND)
    s = project(cam, p, port)
    return bool(s) and -margin <= s[0] <= W + margin and -margin <= s[1] <= H + margin
