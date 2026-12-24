"""Read a performance off a video clip: heads, faces, shoulders and hands, frame by frame.

    ~/.venvs/iabied-capture/bin/python tools/capture/track.py CLIP.mp4 [CLIP.mp4 ...]

Writes out/capture/raw/<folder>-<clip>.npz. Nothing of the picture is kept, only the numbers.
Every person found on a frame is one row; `people.py` decides who is who.
"""
import os
import sys
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / 'out/capture/models'
RAW = ROOT / 'out/capture/raw'
ZOOM = 1.6      # the crop round a face, in face heights each way
FACE = 640      # that crop is read at this size, so a small face is not read off a few pixels

vision = mp.tasks.vision
base = lambda name: mp.tasks.BaseOptions(model_asset_path=str(MODELS / name))


def finder():
    return vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=base('face_landmarker.task'), num_faces=3, running_mode=vision.RunningMode.IMAGE,
        min_face_detection_confidence=.3, output_face_blendshapes=True, output_facial_transformation_matrixes=True))


def image(rgb):
    return mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb))


def read(clip):
    out = RAW / f'{clip.parent.parent.name}-{clip.stem}.npz'
    if out.exists():
        return print('have', out.name, flush=True)
    film = cv2.VideoCapture(str(clip))
    fps = film.get(cv2.CAP_PROP_FPS)
    w, h = int(film.get(3)), int(film.get(4))
    faces = finder()
    bodies = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
        base_options=base('pose_landmarker_heavy.task'), num_poses=2, running_mode=vision.RunningMode.VIDEO))
    hands = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=base('hand_landmarker.task'), num_hands=4, running_mode=vision.RunningMode.VIDEO))
    face_rows, body_rows, hand_rows, shapes = [], [], [], None
    i, seen = 0, []
    while True:
        ok, bgr = film.read()
        if not ok:
            break
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        ms = int(round(i * 1000 / fps))
        # look at the whole frame now and then, and otherwise where the faces just were
        if i % 6 == 0 or not seen:
            whole = faces.detect(image(rgb)).face_landmarks
            for f in whole:
                p = np.array([(q.x * w, q.y * h) for q in f])
                c, s = (p.min(0) + p.max(0)) / 2, np.ptp(p, 0).max()
                if not any(np.hypot(*(c - d)) < .6 * s for d, _ in seen):
                    seen.append((c, s))
        now = []
        for c, s in seen:
            r = s * ZOOM / 2 * 1.25
            x0, y0 = c - r
            m = np.float32([[FACE / (2 * r), 0, -x0 * FACE / (2 * r)], [0, FACE / (2 * r), -y0 * FACE / (2 * r)]])
            crop = cv2.warpAffine(rgb, m, (FACE, FACE), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            got = faces.detect(image(crop))
            if not got.face_landmarks:
                continue
            p = np.array([(q.x, q.y, q.z) for q in got.face_landmarks[0]]) * 2 * r
            p[:, 0] += x0
            p[:, 1] += y0
            c1, s1 = (p[:, :2].min(0) + p[:, :2].max(0)) / 2, np.ptp(p[:, :2], 0).max()
            if any(np.hypot(*(c1 - d)) < .5 * s1 for d, _ in now):
                continue
            now.append((c1, .7 * s + .3 * s1))
            b = got.face_blendshapes[0]
            shapes = shapes or [q.category_name for q in b]
            face_rows.append((i, p, np.array([q.score for q in b]), np.array(got.facial_transformation_matrixes[0])))
        seen = now
        got = bodies.detect_for_video(image(rgb), ms)
        for a, b in zip(got.pose_landmarks, got.pose_world_landmarks):
            body_rows.append((i, np.array([(q.x * w, q.y * h, q.z * w, q.visibility) for q in a]),
                              np.array([(q.x, q.y, q.z) for q in b])))
        got = hands.detect_for_video(image(rgb), ms)
        for a, b, k in zip(got.hand_landmarks, got.hand_world_landmarks, got.handedness):
            hand_rows.append((i, np.array([(q.x * w, q.y * h, q.z * w) for q in a]),
                              np.array([(q.x, q.y, q.z) for q in b]), k[0].category_name == 'Right', k[0].score))
        i += 1
    RAW.mkdir(parents=True, exist_ok=True)
    column = lambda rows, k, shape: np.array([r[k] for r in rows]) if rows else np.zeros((0, *shape))
    part = out.with_suffix('.part.npz')
    np.savez_compressed(
        part, fps=fps, frames=i, size=(w, h), clip=str(clip), shapes=np.array(shapes or []),
        face_at=column(face_rows, 0, ()), face=column(face_rows, 1, (478, 3)).astype('f4'),
        shape=column(face_rows, 2, (52,)).astype('f4'), head=column(face_rows, 3, (4, 4)).astype('f4'),
        body_at=column(body_rows, 0, ()), body=column(body_rows, 1, (33, 4)).astype('f4'),
        world=column(body_rows, 2, (33, 3)).astype('f4'),
        hand_at=column(hand_rows, 0, ()), hand=column(hand_rows, 1, (21, 3)).astype('f4'),
        hand_world=column(hand_rows, 2, (21, 3)).astype('f4'), hand_right=column(hand_rows, 3, ()),
        hand_score=column(hand_rows, 4, ()))
    part.rename(out)
    print(out.name, i, 'frames', len(face_rows), 'faces', len(body_rows), 'bodies', len(hand_rows), 'hands', flush=True)


if __name__ == '__main__':
    os.nice(10)
    cv2.setNumThreads(2)
    for name in sys.argv[1:]:
        read(Path(name).resolve())
