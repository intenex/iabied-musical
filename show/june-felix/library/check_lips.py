"""Measure the mouth on the reopened rig, independently of the fit."""
from pathlib import Path
import sys

import numpy as np
from lip_fit import opening, POINTS, project
from lip_edges import COUNT, PROFILE, channel, label as edge_label
from rigging import basis

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from check_releases import profile_releases, recorded_cues


class LipSeam:
    def __init__(self,keys,clip,labels):
        # Read the exact edges on the saved rig, in head-local mm.
        # Native latitudes 54 and 55 are the lower and upper boundaries.
        # The first two bands of both head meshes use 328 spans. Measure
        # along the head axis, including Mr Okafor's slightly tipped bind.
        origin,axes,_=basis(clip.studio/clip.name,'bind')
        direction=axes[4,1]*(1000/(1.22 if clip.name=='june' else 1.26))
        self.keys, self.direction = keys, direction
        low=54*329+164+np.arange(COUNT)-COUNT//2
        def read(key):
            v=key.data
            edges=np.array([np.asarray(v[int(i)+329].co)-np.asarray(v[int(i)].co) for i in low])
            return edges@direction
        self.rest=read(keys['Basis'])
        self.change=np.stack([read(keys[name])-(self.rest if keys[name].relative_key==keys['Basis']
                                                else read(keys[name].relative_key)) for name in labels])
        self.ranges=np.array([(keys[label].slider_min,keys[label].slider_max) for label in labels])
        self.target=opening(clip.rings)
        self.edge=clip.edge
        self.seal=(clip.upper-clip.lower)<.015
        self.pressed=self.seal & (clip.face[:,1]>=.85)
        if edge_label(PROFILE) in labels:
            self.profile=(origin[4],axes[4],low[2::4])

    def test_action(self,channels,expected,clip,report):
        """Play the saved F-curves on the saved shapes, including short closures."""
        curves={(f.data_path,f.array_index):f for f in channels.fcurves}
        weights=np.empty((clip.n,len(expected)))
        for j,label in enumerate(expected):
            curve=curves[channel(label)]
            weights[:,j]=np.fromiter((curve.evaluate(i) for i in range(1,clip.n+1)),
                                     dtype=float,count=clip.n)
        np.clip(weights,*self.ranges.T,out=weights)
        source=np.column_stack(list(expected.values()))
        if edge_label(COUNT) in expected:
            self.test_rolls(weights, expected, clip, report)
        if edge_label(PROFILE) in expected and clip.edge is not None:
            self.test_profile(weights, expected, clip, report)
        for i in np.flatnonzero(clip.visible):
            report.frame=int(i)+1
            report.test('face',abs(weights[i]-source[i]),.0011,clip.id,len(expected))
            self.test(weights[i],i,report,clip.id)
        if report.counts:
            print(f'{clip.name} {clip.id}: {report.counts["lip_centre_mm"]} lip poses, '
                  f'peak separation error {report.maxima["lip_gap_mm"]:.5f} mm, '
                  f'centre {report.maxima["lip_centre_mm"]:.5f} mm, '
                  f'inner overlap {report.maxima.get("lip_roll_overlap_mm",0):.5f} mm, '
                  f'profile centre {report.maxima.get("pad_centre_mm",0):.5f} mm, '
                  f'{report.counts.get("release_frames",0)} recorded releases',flush=True)

    def test_profile(self, weights, labels, clip, report):
        """Measure both pads in profile without the shape fitter or its stored rest pose."""
        origin,axes,line = self.profile
        # Invert Pose::skull from the film bind. Its neck joint is below
        # and behind the origin of the head-local measurements in JFA3.
        if clip.name=='june':
            size,offset = 1.22,np.array([84.77,52.82])
        elif clip.name=='felix':
            size,offset = 1.26,1.055*np.array([80.86,53.41])
        else:
            raise ValueError('Unexpected lip profile on '+clip.name)
        ids = np.r_[line,line+329]
        data = np.empty((len(self.keys['Basis'].data),3),'f4')
        def read(key):
            key.data.foreach_get('co',data.ravel())
            return data[ids].astype('f8')
        basis = self.keys['Basis']
        rest = read(basis)
        def offset_key(key):
            ref = rest if key.relative_key == basis else read(key.relative_key)
            return project(read(key)-ref,axes[1:].T).ravel()*(1000./size)
        changes = np.stack([offset_key(self.keys[name]) for name in labels])
        neutral = (1000.*project(rest-origin,axes[1:].T)-offset).ravel()/size
        visible = np.flatnonzero(clip.visible)
        pose = neutral+project(weights[visible],changes)
        err = abs(pose-clip.rings[visible,:4*POINTS]).reshape(-1,2,POINTS,2)
        for label,region,limit in (
                ('pad_centre_mm',err[:,:,POINTS//2],.125),
                ('pad_front_mm',err[:,:,POINTS//2-6:POINTS//2+7],.36),
                ('pad_profile_mm',err,.65)):
            report.frame = int(visible[np.argmax(region.reshape(len(visible),-1).max(axis=1))])+1
            report.test(label,region,limit,clip.id,region.size)
        centre = pose.reshape(-1,2,POINTS,2)[:,:,POINTS//2]
        separation = centre[:,1]-centre[:,0]
        pressure = weights[visible,list(labels).index('lipSeal')]
        track = {i:(max(0.,gap),press) for i,gap,press in zip(visible,separation[:,0],pressure)}
        depth = dict(zip(visible,separation[:,1]))
        cues = recorded_cues(clip.id,clip.name.upper())
        for word,_,sound,at in profile_releases(track,depth,cues):
            report.frame = at+1
            report.test('release_frames',abs(at-sound),1.,word)

    def test_rolls(self, weights, labels, clip, report):
        """Read the actual thirteen rows behind the rim on the reopened mesh."""
        data = np.empty((len(self.keys['Basis'].data),3),dtype='f4')
        self.keys['Basis'].data.foreach_get('co',data.ravel())
        outside = 54*329+164
        same = np.flatnonzero(np.linalg.norm(data-data[outside],axis=1)<1.e-5)
        if len(same)!=2 or same[0]!=outside:
            raise ValueError('Could not locate the inner lip')
        i = same[1] + np.arange(13)[:,None]*187 + np.arange(-93,94)
        rim = outside + np.array([0,329])[:,None] + np.arange(-82,83)
        fold = i[0,11:-11] + np.array([0,13*187])[:,None]
        mm = np.linalg.norm(self.direction)

        def field(key):
            key.data.foreach_get('co',data.ravel())
            gap = (data[i+13*187].astype('f8')-data[i])@self.direction
            join = (data[rim].astype('f8')-data[fold])*mm
            return np.concatenate((gap.ravel(),join.ravel()))

        neutral = field(self.keys['Basis'])
        def offset(key):
            reference = neutral if key.relative_key == self.keys['Basis'] else field(key.relative_key)
            return field(key)-reference
        shape = np.stack([offset(self.keys[name]) for name in labels])
        frames = np.flatnonzero(clip.visible)
        for start in range(0,len(frames),256):
            group = frames[start:start+256]
            values = neutral+project(weights[group],shape)
            gap = values[:,:i.size].reshape(-1,13,187)
            overlap = np.maximum(0.,-gap)
            worst = int(np.argmax(np.max(overlap,axis=(1,2))))
            report.frame = int(group[worst])+1
            report.test('lip_roll_overlap_mm',overlap,.08,clip.id,overlap.size)
            # A shared gap can hide a torn rim when both inner edges
            # move together or one sits forward of the skin.
            difference = np.linalg.norm(values[:,i.size:].reshape(len(group),-1,3),axis=2)
            report.frame = int(group[np.argmax(difference.max(axis=1))])+1
            report.test('lip_roll_rim_mm',difference,.002,clip.id,difference.size)

    def test(self,weights,i,report,name):
        dense=self.rest+np.einsum('i,ij->j',weights,self.change)
        if self.edge is not None:
            report.test('lip_edge_mm',abs(dense-self.edge[i]),.13,name,len(dense))
            report.test('edge_inversion_mm',np.maximum(0.,-dense),.078,name,len(dense))
            if self.seal[i]:
                report.test('edge_seal_mm',abs(dense),.18,name,len(dense))
            if self.pressed[i]:
                report.test('pressed_gap_mm',abs(dense),.0149,name,len(dense))
        actual=dense[2::4]
        error=abs(actual-self.target[i])
        report.test('lip_gap_mm',error,.98,name,len(actual))
        report.test('lip_centre_mm',error[POINTS//2],.18,name)
        report.test('lip_inversion_mm',np.maximum(0,-actual),.28,name,len(actual))
        if self.seal[i]:report.test('lip_seal_mm',abs(actual),.22,name,len(actual))
