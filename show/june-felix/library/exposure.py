"""Expose each shot without interpolating across the adjoining cut.

Cycles can offset its time samples at the edges of an edit. Give the first
picture the closing half of the exposure and the last picture the opening
half. All the settings remain ordinary, editable scene action curves.
"""

import bpy
import numpy as np

from actions import Curves
from street import smooth
from timeline import VIEWS

TIME = 'render.motion_blur_shutter'
ANCHOR = 'render.motion_blur_position'


def timing(scene, t, exterior):
    view = scene.name
    pose = t[view]
    labels = scene.render.bl_rna.properties['motion_blur_position'].enum_items
    length = np.full(t.n, .42, 'f4')
    if exterior:
        # The birds pass close to the camera. Match Flight::flyby and
        # render.hpp's shutter ramp over the water.
        seconds = t['Seconds in scene']
        flyby = smooth(67.481, 68.23, seconds) * smooth(70.836, 69.619, seconds)
        length *= 1. - .317*flyby
    start = np.zeros(t.n, bool)
    end = np.zeros(t.n, bool)
    start[t.cuts(view)] = True
    end[:-1] = start[1:]
    end[-1] = True

    # Guard abrupt lens moves inside a cue as in Playback::prepare.
    # Width is measured at the target in stage millimetres.
    width = 36.*t[view+' distance']/t[view+' lens']
    eye = np.linalg.norm(np.diff(pose[:,1:4], axis=0), axis=1)
    turn = np.sum(pose[1:,10:13] * pose[:-1,10:13], axis=1)
    for flags, origin, other in ((start[1:],width[1:],width[:-1]),
                                 (end[:-1],width[:-1],width[1:])):
        flags |= (turn < .966) | (eye > .14*origin) | (np.abs(other/origin-1.) > .075)

    anchor = np.full(t.n, labels['CENTER'].value, 'i4')
    anchor[start & ~end] = labels['START'].value
    anchor[end & ~start] = labels['END'].value
    length[start | end] *= .5
    length[start & end] = 0.
    return length, anchor


def expose(t, *, exterior=False):
    original=bpy.context.window.scene
    for view in VIEWS:
        scene=bpy.data.scenes[view]
        # Build both graphs explicitly, including the inactive portrait
        # scene. Its RenderSettings must be live on the first preview.
        bpy.context.window.scene=scene
        bpy.context.evaluated_depsgraph_get()
        if scene.animation_data and scene.animation_data.action:
            raise ValueError('Unexpected existing scene action on '+view)
        duration,anchor=timing(scene,t,exterior)
        curves=Curves(scene,view+' · Shutter')
        curves.add('Timing',TIME,duration,0.,step=True)
        curves.add('Timing',ANCHOR,anchor,0.,step=True)
        for curve in curves.bag.fcurves:
            curve.update_autoflags(scene)
        data=scene.animation_data_create()
        data.action=curves.action
        data.action_slot=curves.action.slots[0]
        scene.render.use_motion_blur=True
        scene.frame_set(scene.frame_current)
    bpy.context.window.scene=original


def check(t, counts, *, exterior=False):
    """Check the saved curves for every frame, including both sides of each cut."""
    for view in VIEWS:
        scene=bpy.data.scenes[view]
        if not scene.render.use_motion_blur:
            raise ValueError('Motion blur is disabled in '+view)
        data=scene.animation_data
        bag=data.action.layers[0].strips[0].channelbag(data.action_slot)
        curves={f.data_path:f for f in bag.fcurves}
        for path,expected in zip((TIME,ANCHOR),timing(scene,t,exterior),strict=True):
            curve=curves[path]
            if any(p.interpolation!='CONSTANT' for p in curve.keyframe_points):
                raise ValueError('Shutter must change exactly on the cut in '+view)
            got=np.fromiter((curve.evaluate(i+1) for i in range(t.n)),float)
            if not np.allclose(got,expected,rtol=0,atol=1e-6):
                raise ValueError('Changed shutter on '+view+' at '+
                                 str(1+int(np.argmax(np.abs(got-expected)))))
            if path==TIME:
                duration=got
            else:
                anchor=got
        # Check the actual time interval against the edit independently
        # of the curve construction, including a possible single picture.
        labels=scene.render.bl_rna.properties['motion_blur_position'].enum_items
        time=np.arange(t.n)
        center=time+duration*.5*((anchor==labels['START'].value).astype(float)
                                -(anchor==labels['END'].value).astype(float))
        for shot in t.ranges(view):
            a,b=shot['first']-1,shot['last']-1
            if center[a]-.5*duration[a]<a-1e-6 or center[b]+.5*duration[b]>b+1e-6:
                raise ValueError('Exposure crosses a cut on '+view+' at '+str(a+1))
        counts['shutter_'+view.lower()]=len(duration)
