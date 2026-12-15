"""Play both cameras in the saved project and compare the exported CSVs."""
import csv
from contextlib import ExitStack
import json
from pathlib import Path
import sys

import bpy
import numpy as np

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from tracks import FIELDS
from mathutils import Matrix, Vector


def camera_errors(scene,row):
    data=scene.camera.data
    ob=scene.camera
    eye=Vector(row[3:6])
    aim=Vector(row[6:9])
    back=(eye-aim).normalized()
    side=Vector((0.,0.,1.)).cross(back).normalized()
    frame=Matrix((side,back.cross(side),back)).transposed()
    basis=frame @ Matrix.Rotation(row[9],3,'Z')
    plane=ob.data.view_frame(scene=scene)
    width=abs((plane[0].x-plane[2].x)/plane[0].z)
    if (row[10]!=36. or data.sensor_width!=36. or data.sensor_fit!='HORIZONTAL' or
            not data.dof.use_dof or scene.render.fps!=30 or scene.render.fps_base!=1):
        raise ValueError('Camera format changed on '+scene.name)
    return [1000.*(eye-ob.matrix_world.translation).length,
            np.max(np.abs(np.array(basis)-np.array(ob.matrix_world.to_3x3()))),
            abs(data.lens-row[11]),1000.*abs(data.dof.focus_distance-row[12]),
            abs(width*row[11]/36.-1),abs(data.dof.aperture_fstop-row[13])]


def check(root,work,name):
    bpy.ops.wm.open_mainfile(filepath=str(root/'stage'/(name+'.blend')),load_ui=False,use_scripts=False)
    script=json.loads((root/'stage'/(name+'.json')).read_text())
    views=[bpy.data.scenes[v] for v in ('Landscape','Portrait')]
    bpy.context.window.scene=views[0]
    peaks=np.zeros(6)
    frames=cuts=0
    for scene in script['scenes']:
        key=scene['id']
        with ExitStack() as opened:
            files=[]
            for view in views:
                file=work/view.name.lower()/('book-'+key+'.csv')
                records=csv.reader(opened.enter_context(file.open(encoding='utf-8',newline='')))
                if tuple(next(records))!=FIELDS:
                    raise ValueError('Camera headings changed')
                shots=[p for p in script['edits'][view.name] if p['id']==key]
                cuts+=len(shots)
                files.append((view,records,shots))
            for i in range(scene['frames']):
                tick=scene['start']+i
                views[0].frame_set(tick)
                frames+=1
                for view,records,shots in files:
                    r=tuple(map(float,next(records)))
                    if len(r)!=len(FIELDS) or r[:2]!=(i,tick) or not np.isfinite(r).all():
                        raise ValueError('Bad samples in '+key)
                    index=int(r[2])-1
                    if not (0<=index<len(shots) and r[2]==index+1
                            and shots[index]['in']<=i<shots[index]['out']):
                        raise ValueError('Bad camera cut in '+key)
                    err=np.asarray(camera_errors(view,r))
                    if not np.all(err<[.04,.00004,.001,.15,.0001,.003]):
                        raise ValueError(f'{name} {view.name} {tick} error {err}')
                    peaks=np.maximum(peaks,err)
                if tick%1200==1:
                    print('Registered through',tick,flush=True)
            if any(next(stream,None) is not None for _,stream,_ in files):
                raise ValueError('Samples beyond picture')
    fields=('position_mm','basis','lens_mm','focus_mm','angle_ratio','fstop')
    result=dict(frames=frames,cuts=cuts,maxima=dict(zip(fields,peaks.tolist())))
    print(name,result,flush=True)
    (work/(name+'.json')).write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':
    base,folder,title=sys.argv[sys.argv.index('--')+1:]
    check(Path(base),Path(folder),title)
