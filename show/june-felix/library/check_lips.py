"""Measure the mouth on the reopened rig, independently of the fit."""
import numpy as np
from lip_fit import opening,POINTS
from rigging import basis


class LipSeam:
    def __init__(self,keys,clip,labels):
        # Read the exact edges on the saved rig, in head-local mm.
        # Native latitudes 54 and 55 are the lower and upper boundaries.
        # The first two bands of both head meshes use 328 spans. Measure
        # along the head axis, including Mr Okafor's slightly tipped bind.
        _,axes,_=basis(clip.studio/clip.name,'bind')
        direction=axes[4,1]*(1000/(1.22 if clip.name=='june' else 1.26))
        low=54*329+164+4*(np.arange(POINTS)-POINTS//2)
        def read(key):
            v=key.data
            edges=np.array([np.asarray(v[int(i)+329].co)-np.asarray(v[int(i)].co) for i in low])
            return edges@direction
        self.rest=read(keys['Basis'])
        self.change=np.stack([read(keys[name])-(self.rest if keys[name].relative_key==keys['Basis']
                                                else read(keys[name].relative_key)) for name in labels])
        self.ranges=np.array([(keys[label].slider_min,keys[label].slider_max) for label in labels])
        self.target=opening(clip.rings)
        self.seal=(clip.upper-clip.lower)<.015

    def test_action(self,channels,expected,clip,report):
        """Play the saved F-curves on the saved shapes, including short closures."""
        curves={f.data_path:f for f in channels.fcurves if f.array_index==0}
        weights=np.empty((clip.n,len(expected)))
        for j,label in enumerate(expected):
            curve=curves[f'["face_{label}"]']
            weights[:,j]=np.fromiter((curve.evaluate(i) for i in range(1,clip.n+1)),
                                     dtype=float,count=clip.n)
        np.clip(weights,*self.ranges.T,out=weights)
        source=np.column_stack(list(expected.values()))
        for i in np.flatnonzero(clip.visible):
            report.frame=int(i)+1
            report.test('face',abs(weights[i]-source[i]),.0011,clip.id,len(expected))
            self.test(weights[i],i,report,clip.id)
        if report.counts:
            print(f'{clip.name} {clip.id}: {report.counts["lip_centre_mm"]} lip poses, '
                  f'peak separation error {report.maxima["lip_gap_mm"]:.5f} mm, '
                  f'centre {report.maxima["lip_centre_mm"]:.5f} mm',flush=True)

    def test(self,weights,i,report,name):
        actual=self.rest+weights@self.change
        error=abs(actual-self.target[i])
        report.test('lip_gap_mm',error,.98,name,len(actual))
        report.test('lip_centre_mm',error[POINTS//2],.18,name)
        report.test('lip_inversion_mm',np.maximum(0,-actual),.28,name,len(actual))
        if self.seal[i]:report.test('lip_seal_mm',abs(actual),.22,name,len(actual))
