"""Rebuild the editable book performances from the calibrated cast and fresh film poses."""
from pathlib import Path
import argparse
import sys

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from actions import build, pack_detail
import lip_edges
from portable import portable
from transfer import ACTORS, Clip


def save(dest):
    guide = bpy.data.texts.get('Cast and performances')
    if guide:
        guide.from_string((HERE/'REPERTORY.md').read_text())
    portable(dest.name)
    bpy.context.preferences.filepaths.save_version = 0
    dest.parent.mkdir(parents=True,exist_ok=True)
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,
                                                    relative_remap=False):
        raise ValueError('Could not save '+str(dest))


def channels(action):
    if len(action.slots) != 1 or len(action.layers) != 1 or len(action.layers[0].strips) != 1:
        raise ValueError('Expected the original single performance layer on '+action.name)
    bag = action.layers[0].strips[0].channelbag(action.slots[0])
    curves = {(f.data_path, f.array_index): f for f in bag.fcurves}
    if not curves or len(curves) != len(bag.fcurves):
        raise ValueError('Missing or repeated channels on '+action.name)
    return curves


def samples(points):
    xy = np.empty(2*len(points), dtype='f4')
    modes = np.empty(len(points), dtype='i4')
    points.foreach_get('co', xy)
    points.foreach_get('interpolation', modes)
    return xy, modes


def replace(take, new):
    # Keep the existing ID, thumbnail, tags, slot, groups and channel order.
    # A changed cast or new edit length calls for a new library build.
    for field in ('Actor', 'Clip', 'Title', 'Frames', 'Entrance', 'Exit'):
        if take[field] != new[field]:
            raise ValueError(f'{take.name} has a different {field}')
    src, dst = channels(new), channels(take)
    # An older library has the full base performance and 42 detail
    # shapes. Add the new array channels to its existing group.
    bag = take.layers[0].strips[0].channelbag(take.slots[0])
    for path, index in sorted(src.keys()-dst.keys()):
        if path == lip_edges.PATH:
            curve = bag.fcurves.new(data_path=path, index=index)
            curve.group = bag.groups['Lip detail']
            dst[path,index] = curve
    if src.keys() != dst.keys():
        raise ValueError('Changed rig on '+take.name)
    changed = 0
    for key, f in dst.items():
        xy, modes = samples(src[key].keyframe_points)
        if not np.isfinite(xy).all() or np.any(np.diff(xy[::2]) <= 0):
            raise ValueError(f'Invalid keys on {take.name} {key}')
        points = f.keyframe_points
        if len(points) == len(modes):
            before, old_modes = samples(points)
            if np.array_equal(xy, before) and np.array_equal(modes, old_modes):
                continue
        points.clear()
        points.add(len(modes))
        points.foreach_set('co', xy)
        points.foreach_set('interpolation', modes)
        f.update()
        changed += 1
    return changed


def upgrade(source, curves, dest):
    """Add contact shapes to an existing portable actor without altering its look."""
    name = dest.stem
    actor = name.lower()
    if dest.exists() or name not in ('June','Felix','Okafor') or dest.suffix!='.blend':
        raise ValueError('Choose a new calibrated actor file')
    bpy.ops.wm.open_mainfile(filepath=str(source/dest.name), load_ui=True, use_scripts=False)
    rig, face = bpy.data.objects[name], bpy.data.objects['Face']
    take = rig.animation_data.action
    if take['Clip']!='study' or len(bpy.data.actions)!=1 or not face.data.shape_keys.key_blocks.get('Lip reference'):
        raise ValueError('Expected the portable studio rig')
    if not lip_edges.equip(rig,face,curves/actor):
        raise ValueError('No dense lip recording for '+name)
    clip = Clip(actor,curves/actor/'study.jfa')
    new = build(clip,rig,take['Title'])
    replace(take,new)
    bpy.data.actions.remove(new)
    bpy.context.scene.frame_set(1)
    save(dest)


def refresh(cast, curves, dest):
    if dest.exists() or dest.name != 'Performances.blend':
        raise ValueError('Choose a new Performances.blend outside the source library')
    bpy.ops.wm.open_mainfile(filepath=str(cast/dest.name), load_ui=True, use_scripts=False)
    takes = list(bpy.data.actions)
    expected = {(actor, path.stem) for actor in ACTORS for path in (curves/actor).glob('*.jfa')
                if path.stem != 'study'}
    if (len(takes) != 74 or bpy.data.objects or
            {(a['Actor'], a['Clip']) for a in takes} != expected or len(expected) != len(takes)):
        raise ValueError('Need all 74 performances and the unmodified asset library')
    count = changed = 0
    for actor in ACTORS:
        name = actor.title()
        with bpy.data.libraries.load(str(cast/(name+'.blend')), link=False) as (_, dst):
            dst.objects = [name]
        rig = dst.objects[0]
        if not rig or rig.type != 'ARMATURE' or len(rig.data.bones) != 50:
            raise ValueError('Missing calibrated rig for '+name)
        for take in takes:
            if take['Actor'] != actor:
                continue
            clip = Clip(actor, curves/actor/(take['Clip']+'.jfa'))
            new = build(clip, rig, take['Title'])
            changed += replace(take, new)
            bpy.data.actions.remove(new)
            count += 1
        data = rig.data
        studio = rig.animation_data.action
        if studio['Clip'] != 'study':
            raise ValueError('Expected the original studio action for '+name)
        bpy.data.objects.remove(rig, do_unlink=True)
        bpy.data.armatures.remove(data)
        bpy.data.actions.remove(studio)
    if count != len(takes) or set(takes) != set(bpy.data.actions) or bpy.data.objects:
        raise ValueError('Unexpected actions or objects after rebuilding the library')
    for take in takes:
        pack_detail(take)
    save(dest)
    print(f'Checked {count} takes, replaced {changed} curves', flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('curves', type=Path)
    cli.add_argument('dest', type=Path)
    cli.add_argument('--cast', type=Path, default=HERE.parent/'review/actors')
    cli.add_argument('--upgrade-actor',action='store_true',
                     help='Upgrade a single portable actor before rebuilding its actions')
    args = cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    (upgrade if args.upgrade_actor else refresh)(args.cast.resolve(), args.curves.resolve(), args.dest.resolve())
