"""Run locally. No render job, network request or access to a song."""
import argparse
from contextlib import nullcontext
import csv
import json
from pathlib import Path
import subprocess

import numpy as np

from bench import CACHE, VIEWS, Measure, performance, check_sources, crop_rgb, engine, photographs
from fit import register
from profiles import rendered
from score import compare, measure_frame, summarize


def save_rgb(path, rgb):
    h, w, _ = rgb.shape
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-pix_fmt', 'rgb24',
                    '-f', 'rawvideo', '-s', f'{w}x{h}', '-i', '-', '-frames:v', '1',
                    '-update', '1', path], input=rgb.tobytes(), check=True)


def csv_measures(path, results):
    with path.open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['role', 'view', 'frame_24', 'mark', 'reference_x', 'reference_y',
                         'rig_x', 'rig_y', 'error_px'])
        for k, data in results.items():
            for name, v in data['landmarks'].items():
                writer.writerow([data['role'], k, data['frame'], name, *v['observed'],
                                 *v['projected'], round(v['distance'], 5)])
            for v in data.get('nostrils', []):
                if v['distance'] is not None:
                    writer.writerow([data['role'], k, data['frame'], 'nostril_'+str(v['side']),
                                     *v['observed'], *v['projected'], round(v['distance'], 5)])


def csv_profiles(path, results):
    with path.open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['role', 'view', 'frame_24', 'profile', 'sample', 'side', 'angle_deg',
                         'reference_x', 'reference_y', 'rig_x', 'rig_y', 'error_px'])
        for key, data in results.items():
            for name, marks in data['profiles'].items():
                for i, v in enumerate(marks):
                    writer.writerow([data['role'], key, data['frame'], name, i, v.get('side'), v.get('degrees'),
                                     *v['observed'], *(v['projected'] or [None, None]), v['distance']])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=CACHE/'audit')
    parser.add_argument('--basis', action='store_true', help='Use the neutral fitting basis and original registration')
    parser.add_argument('--register', action='store_true', help='Re-fit camera and expression to landmarks')
    parser.add_argument('--clips', type=Path, help='Folder containing four local reference videos')
    parser.add_argument('--images', action='store_true', help='Render the 36 views even without local videos')
    parser.add_argument('--samples', type=int, default=20)
    args = parser.parse_args()
    root = args.output
    root.mkdir(parents=True, exist_ok=True)
    files = check_sources(args.clips) if args.clips else None
    make_images = bool(files or args.images)
    if make_images:
        (root/'images').mkdir(exist_ok=True)
    views = VIEWS if args.basis else performance()
    results = {}
    with engine('measure') as session, (photographs(samples=args.samples, principal=not args.basis) if make_images else nullcontext()) as render:
        probe = Measure(session, principal=not args.basis)
        for key, original in views.items():
            view = register(key, original, probe) if args.register else original
            frame = int(np.ceil(view['time']*24-1.e-4))
            result = dict(role=view['role'], frame=frame, clip=view['file'], crop=view['crop'],
                          **measure_frame(key, view, probe))
            if make_images:
                photo, uv = render(view)
                if files:
                    ref = crop_rgb(files[view['file']], view)
                    result.update(compare(view, ref, photo, uv))
                    result['profiles'].update(rendered(key, view, ref, photo, uv))
                    photo = np.hstack([ref, photo])
                save_rgb(root/'images'/(key+'.png'), photo)
            results[key] = result
    summary = summarize(results)
    report = dict(model="basis" if args.basis else "principal",
                  registration='refit' if args.register else 'fixed', reference_pixels=bool(files),
                  samples=args.samples if make_images else None, summary=summary, views=results)
    csv_measures(root/'landmarks.csv', results)
    csv_profiles(root/'profiles.csv', results)
    (root/'metrics.json').write_text(json.dumps(report, indent=2, allow_nan=False)+'\n')
    for role, row in summary.items():
        print(role, 'median offset in the original 1280 × 720 frame')
        for feature, values in row.items():
            if 'median' in values:
                print('  %12s   %3d    %5.2f px     p90 %5.2f px' %
                      (feature, values['n'], values['median'], values['p90']))
            elif 'mae' in values:
                print('  %12s   %3d    %5.2f mean absolute channel difference' %
                      (feature, values['views'], values['mae']))


if __name__ == '__main__':
    main()
