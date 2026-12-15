"""Find the corrective poses for Ada’s facing and shoulder straps."""
import numpy as np


def poses(path,n):
    # Express the measured motion with the same corrective keys in both
    # editions. Pivot on the largest remaining error over all vertices.
    residual=np.fromfile(path,'<f4').reshape(-1,n*3)
    base=residual[0].copy()
    residual-=base
    for j in range(24):
        frame,k=np.unravel_index(np.argmax(np.abs(residual)),residual.shape)
        peak=float(abs(residual[frame,k]))
        if peak<.02:
            print('Facing',j,'poses, peak residual',round(peak,5),'mm',flush=True)
            return
        direction=residual[frame].copy()
        mix=residual[:,k]/direction[k]
        for start in range(0,len(mix),64):
            ix=slice(start,start+64)
            residual[ix]-=mix[ix,None]*direction[None,:]
        yield (base+direction).reshape(n,3),mix
    raise ValueError('Unexpected shoulder deformation')


def store(folder,output):
    with (folder/'objects/Ada facing.jfm').open('rb') as stream:
        n=int.from_bytes(stream.read(8)[4:],'little')
    keys,weights=zip(*poses(folder/'motion/facing.raw',n))
    np.save(output/'poses.npy',np.stack(keys),allow_pickle=False)
    np.save(output/'weights.npy',np.stack(weights),allow_pickle=False)


def read(folder,n,count):
    if not (folder/'poses.npy').exists():
        if (folder/'facing.raw').stat().st_size!=count*n*3*4:
            raise ValueError('Incomplete shoulder motion')
        yield from poses(folder/'facing.raw',n)
        return
    keys=np.load(folder/'poses.npy',allow_pickle=False)
    weights=np.load(folder/'weights.npy',allow_pickle=False)
    if (keys.shape!=(len(keys),n,3) or weights.shape!=(len(keys),count)
            or not 0<len(keys)<24 or not np.isfinite(keys).all() or not np.isfinite(weights).all()):
        raise ValueError('Invalid shoulder pose library')
    yield from zip(keys,weights)
