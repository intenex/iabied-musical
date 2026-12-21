"""Fit the film's nonlinear speech motion onto editable Blender keys.

The input is the same set of meridians in both editions. Learn a small
basis of residual shapes from the native meshes, after the animator's
ordinary jaw, lip and expression controls. All fitting happens offline.
The distributed rigs just have shape keys and single-property drivers.
"""
import json
import subprocess
from types import SimpleNamespace

import numpy as np

FIELD='Lip calibration'
PREFIX='lipDetail'
RINGS=208
POINTS=41
EMPHASIS=28.
COUNT=42


def opening(rings):
    """Signed aperture at 41 points from cheek to cheek, in millimetres."""
    radius=2*POINTS
    return rings[:,radius:2*radius:2]-rings[:,:radius:2]


def sound(c):
    """Cues for motion behind the pads, where the seam alone is ambiguous."""
    j,seal,press,purse,funnel,tuck,stretch,lift,lower,side,tongue,th,smile,wry,frown = c.face[:,:15].T
    r=np.clip(purse+.69*funnel,0,1)
    return np.column_stack((c.speech,c.hiss,j,seal,press,purse,funnel,tuck,stretch,
        lift,lower,side,tongue,th,smile,wry,frown,c.hiss*j,c.hiss*r,
        r*r*(1-.76*seal)*(1-.63*tuck),th*(1-seal)*(1-tuck),tongue*(1-th),
        tongue*j,smile*seal,r*seal)).astype('f8')


def table(folder):
    labels=['Basis',*(folder/'faces.txt').read_text().splitlines()]
    samples=np.fromfile(folder/'lips.raw','<f4').reshape(len(labels),1+RINGS).astype('f8')
    samples[1:]-=samples[:1]
    measures={name:float(x) for name,x in zip(labels,samples[:,0])}
    return measures,dict(zip(labels,samples[:,1:]))


def design(clip,values):
    return np.column_stack((np.ones(len(clip.face)),*values.values())).astype('f8')


def learn(clip,values,reference,count):
    # Weight separation independently. A small gap error is most visible
    # at the end of a bilabial or at the turning edge of a rounded vowel.
    weight=design(clip,values)
    shapes=np.stack([reference[k] for k in ('Basis',*values)])
    delta=clip.rings-project(weight,shapes)
    oral=sound(clip)
    data=np.column_stack((delta,EMPHASIS*opening(delta),6.*oral))
    _,basis=np.linalg.eigh(project(data.T,data))
    basis=basis[:,-count:][:,::-1]
    # Fold the primary keys and the extra gap samples into one projection.
    # Only this thin matrix travels with the rig. Make signs unambiguous
    # so a standard and a close-up rig share the very same acting curves.
    lip=basis[:RINGS].copy()
    correction=EMPHASIS*basis[RINGS:RINGS+POINTS]
    lip[:2*POINTS:2]-=correction
    lip[2*POINTS:4*POINTS:2]+=correction
    matrix=np.vstack((lip,-project(shapes,lip),6.*basis[RINGS+POINTS:]))
    raw=project(np.column_stack((clip.rings,weight,oral)),matrix)
    pivot=raw[np.argmax(abs(raw),axis=0),np.arange(count)]
    if np.any(abs(pivot)<1.e-12):raise ValueError('Empty lip calibration mode')
    matrix/=pivot*1.08
    codes=raw/(pivot*1.08)
    return matrix,codes,weight[:,1:],delta


def choose(codes,count):
    """Keep a spread of actual poses, including rare consonants."""
    if len(codes)<=count:
        return np.arange(len(codes))
    scaled=codes/np.maximum(1.e-8,np.linalg.norm(codes,axis=0))
    leverage=np.sum(scaled*scaled,axis=1)
    # Always include the extremes. Pick the rest in proportion to their
    # influence on the solve, without taking the same frame twice.
    peaks=np.unique(np.r_[np.argmax(codes,axis=0),np.argmin(codes,axis=0)])
    leverage[peaks]=0
    sample=np.random.default_rng(37).choice(len(codes),count-len(peaks),replace=False,
                                            p=leverage/leverage.sum())
    return np.sort(np.r_[peaks,sample])


def examples(folder):
    from transfer import Clip
    rows=[]
    for src in sorted(folder.glob('*.jfa')):
        c=Clip(folder.name,src)
        if c.measured:
            rows.append(np.column_stack((c.face,c.speech,c.hiss,c.upper,c.lower,c.rings))[c.visible>0])
    if not rows:return None
    data=np.concatenate(rows)
    return SimpleNamespace(name=folder.name,face=data[:,:27],speech=data[:,27],hiss=data[:,28],
                           upper=data[:,29],lower=data[:,30],rings=data[:,31:])


def drive(clip,rig,controls):
    info=rig.data.get(FIELD)
    if not info:
        if clip.measured:raise ValueError('Use a calibrated performance copy for '+clip.name)
        return controls(clip)
    cal=json.loads(info)
    count=cal['count']
    if clip.measured:
        values=controls(clip,cal['heights'])
        if list(values)!=cal['keys']:raise ValueError('Different expression controls')
        weights=design(clip,values)
        raw=np.column_stack((clip.rings,weights,sound(clip)))
        output=limit(project(raw,cal['projection']),project(weights,cal['base']),
                     opening(clip.rings),cal)
    else:
        values=controls(clip)
        output=np.zeros((len(clip.face),count))
    for i,weight in enumerate(output.T):
        values[f'{PREFIX}{i+1:02d}']=weight
    from lip_edges import corrections
    values.update(corrections(clip,rig,values))
    return values


def project(poses,field):
    # Keep these short reductions in the same order on different BLAS
    # backends, including Blender's embedded NumPy.
    result=np.einsum('ij,jk->ik',poses,np.asarray(field))
    if not np.isfinite(result).all():
        raise ValueError('Non-finite lip projection')
    return result


def inverse(codes):
    """Use the same reduction for the final product of the thin SVD."""
    if not np.isfinite(codes).all():raise ValueError('Non-finite lip codes')
    u,s,vt=np.linalg.svd(codes,full_matrices=False)
    keep=s>1.e-5*s.max(initial=0.)
    if not keep.any():raise ValueError('Empty lip calibration')
    return project(vt[keep].T/s[keep],u[:,keep].T)


def boundary(fields):
    """Displacement that changes one gap while preserving the others."""
    g=opening(fields)
    metric=project(fields,fields.T)+10*project(g,g.T)+5*np.eye(len(g))
    axis=np.linalg.solve(metric,g)
    return axis.T/np.maximum(.005,np.sum(axis*g,axis=0)[:,None])


def limit(w,base,target,cal):
    # A new take can exceed the extrema in the original calibration.
    # Start from weights the rig can actually play. Otherwise a sample
    # that already meets the gap bounds skips the update below and gets
    # clamped only on playback, after its neighbouring keys were fitted.
    w=np.clip(w,-1.,1.)
    # A rounded mouth may taper to zero between two sample points.
    # Resolve only the overshoot near contact. Keep the interior of
    # the vowel, where there is room between the lips, undisturbed.
    axis=np.array(cal['boundary'])
    gaps=np.array(cal['detail'])
    active=np.arange(len(w))
    for _ in range(9):
        g=base[active]+project(w[active],gaps)
        lo=np.minimum(target[active],0.)-.09
        hi=target[active]+np.where(target[active]<.12,.125,1.15)
        diff=np.where(g<lo,lo-g,np.minimum(0,hi-g))
        col=abs(diff).argmax(axis=1)
        v=diff[np.arange(len(diff)),col]
        use=abs(v)>.003
        active=active[use]
        if not len(active):break
        update=v[use,None]*axis[col[use]]
        w[active]=np.clip(w[active]+update,-1.,1.)
    return w


def calibrate(clip,folder):
    from transfer import controls
    heights,reference=table(folder)
    values=controls(clip,heights)
    matrix,codes,weights,delta=learn(clip,values,reference,COUNT)
    selected=choose(codes,640)
    fit=inverse(codes[selected])
    fields=project(fit,delta[selected])
    shapes=np.stack([reference[k] for k in ('Basis',*values)])
    cal=dict(count=COUNT,keys=list(values),heights=heights,
             projection=matrix.tolist(),boundary=boundary(fields).tolist(),
             base=opening(shapes).tolist(),detail=opening(fields).tolist())
    return cal,selected,fit,weights[selected]


def poses(actor,work,sampler,clip,selected):
    # The two surface resolutions have different vertices. Re-evaluate the
    # same representative expressions on each mesh instead of resampling
    # one set of vertex deltas onto the other face.
    motion=np.column_stack((clip.face,clip.speech,clip.hiss))
    motion[selected].astype('<f4').tofile(work/'expressions.bin')
    subprocess.run([sampler,'--samples',actor,work],check=True)
    mask=np.fromfile(work/'support.bin',dtype=[('i','<u4'),('weight','<f4')])
    native=np.memmap(work/'surfaces.bin',dtype='<f4',mode='r').reshape(len(selected),len(mask),3)
    return mask['i'],mask['weight'],native


def sculpt(face,rig,where,work,sampler):
    from rigging import up
    from transfer import CACHE
    actor=where.name
    clip=examples(where)
    if clip is None:return
    folder=(CACHE/'studio'/('detail' if rig.get('Detail')=='Close-up' else ''))/actor
    cal,selected,fit,weights=calibrate(clip,folder)
    ids,falloff,native=poses(actor,work,sampler,clip,selected)
    keys=face.data.shape_keys.key_blocks
    base=np.empty((len(face.data.vertices),3),dtype='f4')
    keys['Basis'].data.foreach_get('co',base.ravel())
    original=np.empty((len(cal['keys']),len(ids),3),dtype='f4')
    scratch=np.empty_like(base)
    for name,part in zip(cal['keys'],original):
        keys[name].data.foreach_get('co',scratch.ravel())
        part[:]=scratch[ids]-base[ids]
    # Solve in blocks. No per-frame mesh cache is needed for playback.
    detail=np.empty((len(fit),len(ids),3),dtype='f4')
    for start in range(0,len(ids),4096):
        r=slice(start,start+4096)
        target=up(native[:,r]).reshape(len(selected),-1)
        offset=project(weights,original[:,r].reshape(len(original),-1))
        detail[:,r]=project(fit,target-offset).reshape(len(fit),-1,3)
    detail*=falloff[None,:,None]
    if not np.isfinite(detail).all():raise ValueError('Invalid lip shape on '+actor)
    rig.data[FIELD]=json.dumps(cal,separators=(',',':'))
    scratch[:]=base
    for i,d in enumerate(detail):
        key=face.shape_key_add(name=f'{PREFIX}{i+1:02d}',from_mix=False)
        key.slider_min=-1.
        key.slider_max=1.
        scratch[ids]=base[ids]+np.round(d,6)
        key.data.foreach_set('co',scratch.ravel())
    print(f'{actor}: {len(detail)} detail shapes from {len(selected)} native poses, '
          f'{len(clip.face)} measured frames',flush=True)
