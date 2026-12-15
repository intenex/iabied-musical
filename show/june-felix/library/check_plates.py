"""Check the empty exposures against the saved production cameras."""
import json
from pathlib import Path
import sys

import bpy
import numpy as np

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from rigging import up


def compare(ob,camera,scene):
    eye=np.array(camera['eye'])
    delta=eye-camera['aim']
    distance=np.linalg.norm(delta)
    back=delta/distance
    x=np.cross([0.,1.,0.],back)
    x/=np.linalg.norm(x)
    y=np.cross(back,x)
    a=camera['roll']
    right=x*np.cos(a)+y*np.sin(a)
    axes=up(np.stack([right,np.cross(back,right),back]),1.).T
    lens=36.*distance/camera['width']
    aperture=2.*max(camera['radius'],.01)*max(camera['focus']-lens,1.)
    stop=np.clip(lens*distance/aperture,.38,96.)
    plane=np.array(ob.data.view_frame(scene=scene))
    return np.array([
        1000.*np.linalg.norm(np.asarray(ob.location)-up(eye)),
        np.max(np.abs(np.array(ob.matrix_world)[:3,:3]-axes)),
        abs(ob.data.lens-lens),
        abs(ob.data.dof.focus_distance*1000.-camera['focus']),
        abs((np.ptp(plane[:,0])/abs(plane[0,2]))/(36./lens)-1),
        abs(ob.data.dof.aperture_fstop-stop)])


def check(root,folder,name):
    project=root/'stage'/(name+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(project),load_ui=False,use_scripts=False)
    scene=bpy.data.scenes['Landscape']
    bpy.context.window.scene=scene
    peak=np.zeros(6)
    views={}
    for view in ('landscape','portrait'):
        doc=json.loads((folder/(name+'-'+view+'.json')).read_text())
        angle=bpy.data.scenes[view.title()]
        ob=angle.camera
        if ob.name!=view.title() or not ob.data.dof.use_dof:
            raise ValueError('Wrong camera in '+name)
        for row in doc['rows']:
            scene.frame_set(row['stage'])
            errors=compare(ob,doc['cams'][row['plate']],angle)
            if not np.all(errors<[.04,.00004,.001,.15,.0001,.003]):
                raise ValueError(f"{row['plate']} framing or focus mismatch {errors}")
            peak=np.maximum(peak,errors)
        views[view]=len(doc['rows'])
    fields=('position_mm','basis','lens_mm','focus_mm','angle_ratio','fstop')
    result=dict(views=views,maxima=dict(zip(fields,peak.tolist())))
    print('Registration',name,result,flush=True)
    (folder/(name+'-check.json')).write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':
    root,folder,*stages=sys.argv[sys.argv.index('--')+1:]
    for name in stages:
        check(Path(root).resolve(),Path(folder).resolve(),name)
