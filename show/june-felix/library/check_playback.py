"""Check evaluated NLA playback against the native performance, one film at a time."""
import bpy
import numpy as np

from timeline import CAST
from transfer import Clip,face_values,targets
from check_lips import LipSeam


def check_enamel():
    """Measure the actual gaps at the two sides and the lid in the saved mesh."""
    mesh=bpy.data.objects['Kitchen'].data
    points=np.empty((len(mesh.vertices),3),'f4')
    mesh.vertices.foreach_get('co',points.ravel())
    p=abs(points-(1.95,2.087,.936))
    for axis,edge in ((0,.334),(2,.9275)):
        other=2-axis
        run=(points[:,1]>1.9)&(abs(p[:,other]-(.302 if other==0 else .8955))<1e-6)
        flange=p[run & (abs(p[:,axis]-edge)<.001),axis]
        if len(flange)!=8 or not np.allclose(edge-flange,.00036,atol=.000001,rtol=0.):
            raise ValueError('Fridge casing must clear both the side panels and the lid')


def check_leaves(names):
    # Check the reopened normals, independently of the mesh writer.
    for name in names:
        mesh=bpy.data.objects[name].data
        slots={s for s,m in enumerate(mesh.materials) if m.name in ('Set · Foliage','Morning · Leaves')}
        surface=np.empty(len(mesh.polygons),dtype=np.int32)
        mesh.polygons.foreach_get('material_index',surface)
        indices=np.flatnonzero(np.isin(surface,list(slots)))
        if not len(indices):
            raise ValueError('Missing foliage on '+name)
        geometric=np.empty((len(mesh.polygons),3),dtype=np.float32)
        mesh.polygons.foreach_get('normal',geometric.ravel())
        shade=np.empty((len(mesh.loops),3),dtype=np.float32)
        mesh.corner_normals.foreach_get('vector',shade.ravel())
        first=np.empty(len(mesh.polygons),dtype=np.int32)
        mesh.polygons.foreach_get('loop_start',first)
        size=np.empty(len(mesh.polygons),dtype=np.int32)
        mesh.polygons.foreach_get('loop_total',size)
        if np.any(size[indices]!=4):
            raise ValueError('Unexpected leaf topology in '+name)
        normals=shade[first[indices,None]+np.arange(4)].mean(axis=1)
        if np.any(np.einsum('ij,ij->i',geometric[indices],normals)<-.3):
            raise ValueError('Leaf normals face inward on '+name)


class Measures:
    def __init__(self):
        self.counts={}
        self.maxima={}
        self.where={}
        self.frame=0

    def test(self,label,error,limit,name,count=1):
        value=float(np.max(error))
        if not np.isfinite(value) or value>limit:
            raise ValueError(f'{name} frame {self.frame} {label} {value:.7g} exceeds {limit}')
        if value>=self.maxima.get(label,-1.):
            self.maxima[label]=value
            self.where[label]=[self.frame,name]
        self.counts[label]=self.counts.get(label,0)+count


class Acting:
    """Hold a single actor's reference motion in the armature's bone order."""

    def __init__(self,actor,rig,face,clip):
        self.name=actor
        self.rig=rig
        self.bones=rig.pose.bones
        self.names=self.bones.keys()
        self.visible=clip.visible
        self.matrix=np.empty((len(self.names),4,4),'f4')
        self.tail=np.empty((len(self.names),3),'f4')
        frames=targets(clip,rig)
        goal=np.stack([frames[name] for name in self.names],axis=1)
        self.origin=goal[:,:,:3,3]
        self.roll=goal[:,:,:3,2]
        lengths=np.array([b.bone.length for b in self.bones])[:,None]
        self.tip=self.origin+goal[:,:,:3,1]*lengths
        morphs=face_values(clip,rig)
        keys=face.data.shape_keys.key_blocks
        self.controls=list(morphs)
        self.keys=[keys[key] for key in self.controls]
        self.expected=np.column_stack(list(morphs.values()))
        self.lips=LipSeam(keys,clip,self.controls) if clip.measured else None

    def check(self,i,m):
        if abs(self.rig['On stage']-self.visible[i])>.01:
            raise ValueError(f'Acting strip visibility changed on {self.name} at {m.frame}')
        if not self.visible[i]:return
        # Blender stores matrix columns together. Read the whole pose
        # before checking lengths, so the last finger joint is included.
        self.bones.foreach_get('matrix',self.matrix.ravel())
        self.bones.foreach_get('tail',self.tail.ravel())
        head=np.linalg.norm(self.matrix[:,3,:3]-self.origin[i],axis=1)
        tail=np.linalg.norm(self.tail-self.tip[i],axis=1)
        roll=np.linalg.norm(self.matrix[:,2,:3]-self.roll[i],axis=1)
        weights=np.array([key.value for key in self.keys])
        if self.lips is not None:self.lips.test(weights,i,m,self.name)
        for label,error,limit,names in (
                ('joint_mm',1000.*np.maximum(head,tail),.48,self.names),
                ('roll_degrees',np.degrees(2.*np.arcsin(np.minimum(1.,roll*.5))),.32,self.names),
                ('face',abs(weights-self.expected[i]),.0015,self.controls)):
            j=int(np.argmax(error))
            m.test(label,error[j],limit,self.name+' '+names[j],len(names))


class Playback:
    def __init__(self,folder,t):
        self.edition=(folder/'edition').read_text()
        if self.edition not in ('Standard','Close-up'):raise ValueError('Unknown cast detail')
        self.source=folder/'curves'
        self.t=t
        self.film=None
        self.actors={}
        self.active={}
        for name in CAST:
            if not np.any(t[name]):continue
            rig=bpy.data.objects[name]
            face=bpy.data.objects[name+' · Face']
            if rig.get('Detail')!=self.edition or len(rig.pose.bones)!=50:
                raise ValueError('Unexpected skeleton or detail for '+name)
            if not face.data.shape_keys.animation_data or len(face.data.shape_keys.animation_data.drivers)<20:
                raise ValueError('Missing facial drivers for '+name)
            tracks=rig.animation_data.nla_tracks
            strips=[(s.frame_start,s.frame_end,s.action['Clip']) for track in tracks for s in track.strips]
            expected=[(f['start'],f['end'],f['id']) for f in t.items if t[name][f['start']-1:f['end']].any()]
            if strips!=expected or len(tracks)!=1 or tracks[0].mute:
                raise ValueError('Acting strips changed on '+name)
            self.actors[name]=(rig,face)

    def load(self,i):
        self.active.clear()
        self.film=f=next(f for f in self.t.items if f['start']<=i+1<=f['end'])
        for name,(rig,face) in self.actors.items():
            visible=self.t[name][f['start']-1:f['end']]
            if not visible.any():continue
            actor=name.lower()
            clip=Clip(actor,self.source/actor/(f['id']+'.jfa'))
            if clip.n!=f['frames'] or not np.array_equal(clip.visible,visible):
                raise ValueError('Motion disagrees with blocking for '+name+' in '+f['id'])
            self.active[name]=Acting(name,rig,face,clip)

    def check(self,i,m):
        if self.film is None or not self.film['start']<=i+1<=self.film['end']:
            self.load(i)
        for name,(_,face) in self.actors.items():
            present=bool(self.t[name][i])
            if face.hide_render==present or face.hide_viewport==present:
                raise ValueError(f'{name} entrance or exit changed at {i+1}')
            if name in self.active:
                self.active[name].check(i+1-self.film['start'],m)
