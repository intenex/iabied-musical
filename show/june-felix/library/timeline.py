"""Read film camera, prop and cue samples in the exported modelling frame."""

import json
from pathlib import Path
import numpy as np

VIEWS = ('Landscape', 'Portrait')
CAST = ('June','Felix','Okafor','Ada')
FRAMING = ('Establishing','Wide','Two shot','Single','Close','Over shoulder','Insert')


class Timeline:
    def __init__(self, folder, programme, ids=None):
        films = json.loads(Path(programme).read_text())['items']
        self.items = [f for f in films if ids is None or f['id'] in ids]
        if not self.items or (ids and len(self.items)!=len(ids)):
            raise ValueError('Check the requested scene list')
        keys = {}
        poses = []
        self.n = 0
        for f in self.items:
            fn = Path(folder)/'motion'/f['id']
            lines = fn.with_suffix('.layout').read_text().splitlines()
            fields = dict((k,int(n)) for k,n in (row.split('\t') for row in lines))
            if keys and fields!=keys:
                raise ValueError('Mismatched schema in '+str(fn))
            keys = fields
            samples = np.fromfile(fn.with_suffix('.raw'),dtype='<f4')
            if len(samples)!=f['frames']*sum(keys.values()) or not np.isfinite(samples).all():
                raise ValueError('Invalid motion in '+str(fn))
            poses.append(samples.reshape(f['frames'],-1))
            f['start'] = 1+self.n
            self.n += f['frames']
            f['end'] = self.n
        merged = np.concatenate(poses)
        i=0
        self.data={}
        for key,n in keys.items():
            self.data[key] = merged[:,i:i+n] if n>1 else merged[:,i]
            i+=n

    def __getitem__(self,key):
        return self.data[key]

    def cuts(self,view):
        shots = self[view+' shot']
        # An insert can start at the beginning of its parent cue, so the
        # return to the wide still reads 0 seconds (the pour in 16).
        kind = self[view+' kind']
        changed = np.r_[True,(shots[:-1]!=shots[1:]) | (kind[:-1]!=kind[1:])]
        for film in self.items:
            changed[film['start']-1] = True
        return np.flatnonzero(changed)

    def ranges(self,view):
        cuts = self.cuts(view)
        item=0
        for first,last in zip(cuts,np.r_[cuts[1:],self.n]):
            if first>=self.items[item]['end']:
                item+=1
            film=self.items[item]
            role = int(self[view+' lead'][first])
            kind = int(self[view+' kind'][first])
            yield {
                'id':film['id'], 'first':int(first)+1, 'last':int(last),
                'in':int(first)+1-film['start'], 'out':int(last)+1-film['start'],
                'framing':FRAMING[kind], 'lead':CAST[role] if 0<=role<len(CAST) else '',
            }
