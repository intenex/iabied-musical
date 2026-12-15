"""Finish a character-only Blender GLB and check its deformation data."""

import json
import struct
import numpy as np


def roots(data):
    # Blender puts each skinned part below an identity armature. Hoist
    # those mesh nodes so the transforms of all 50 bones stay unambiguous.
    root = data['scenes'][data.get('scene',0)]['nodes']
    for index in list(root):
        arm = data['nodes'][index]
        mesh = [k for k in arm.get('children',[]) if 'skin' in data['nodes'][k]]
        if mesh:
            if any(k in arm for k in ('translation','rotation','scale','matrix')):
                raise ValueError('Non-identity parent for a skinned mesh')
            arm['children'] = [k for k in arm['children'] if k not in mesh]
            root.extend(mesh)


def vectors(data,buffer,accessor,dims):
    a = data['accessors'][accessor]
    view = data['bufferViews'][a['bufferView']]
    if a['componentType']!=5126 or a['type']!='VEC'+str(dims) or 'sparse' in a:
        raise ValueError('Expected full float vertex attributes')
    offset = view.get('byteOffset',0)+a.get('byteOffset',0)
    return np.ndarray((a['count'],dims),buffer=buffer,dtype='<f4',offset=offset,
                      strides=(view.get('byteStride',4*dims),4))


def finish_primitives(data,binary):
    if 'animations' in data or len(data['skins'])!=1 or len(data['skins'][0]['joints'])!=50:
        raise ValueError('Unexpected skeleton or animation')
    expressions = 0
    for mesh in data['meshes']:
        names = mesh.get('extras',{}).get('targetNames',[])
        if names:
            expressions += 1
            if len(names)!=53 or len(set(names))!=53:
                raise ValueError('Incomplete expression library')
        for p in mesh['primitives']:
            if len(p.get('targets',[]))!=len(names):
                raise ValueError('Shape keys missing on '+mesh['name'])
            attr = p['attributes']
            need = {'POSITION','NORMAL','JOINTS_0','WEIGHTS_0','COLOR_0'}
            if not need.issubset(attr):
                raise ValueError('Missing vertex data: '+str(need-set(attr)))
            weights = vectors(data,binary,attr['WEIGHTS_0'],4)
            if np.any(weights<0) or not np.allclose(weights.sum(axis=1),1,atol=1.e-5):
                raise ValueError('Invalid GLB weights')
            m = data['materials'][p['material']]
            if 'normalTexture' not in m:
                attr.pop('TANGENT',None)
                if 'baseColorTexture' not in m.get('pbrMetallicRoughness',{}):
                    attr.pop('TEXCOORD_0',None)
                continue
            if 'TEXCOORD_0' not in attr:
                raise ValueError('Missing UVs on '+mesh['name'])
            # At a collapsed pole or a strand tip, UV derivatives vanish.
            # Supply the perpendicular of the least-aligned cardinal axis.
            tan = vectors(data,binary,attr['TANGENT'],4)
            norm = vectors(data,binary,attr['NORMAL'],3)
            bad = np.abs(np.linalg.norm(tan[:,:3],axis=1)-1)>.0001
            if np.any(bad):
                normal = norm[bad]
                axis = np.eye(3,dtype=np.float32)[np.abs(normal).argmin(axis=1)]
                direction = np.cross(axis,normal)
                tan[bad,:3] = direction/np.linalg.norm(direction,axis=1,keepdims=True)
                tan[bad,3] = np.where(tan[bad,3]<0,-1,1)
            if not np.isfinite(tan).all():
                raise ValueError('Non-finite tangents')
    if expressions!=1:
        raise ValueError('Expected a single face mesh')


def renumber(data,field,references):
    before = data[field]
    ordered = sorted({obj[key] for obj,key in references})
    data[field] = [before[i] for i in ordered]
    remap = {prev:i for i,prev in enumerate(ordered)}
    for obj,key in references:
        obj[key] = remap[obj[key]]


def pack(data,binary):
    """Drop only attributes unreferenced after the material pass. Preserve
    sparse morph values, joint bindings, images and primitive ordering.
    """
    uses = [(s,'inverseBindMatrices') for s in data['skins']]
    for m in data['meshes']:
        for p in m['primitives']:
            uses.append((p,'indices'))
            for record in [p['attributes'],*p.get('targets',[])]:
                uses.extend((record,key) for key in record)
    renumber(data,'accessors',uses)
    views = [(image,'bufferView') for image in data['images']]
    for accessor in data['accessors']:
        if 'bufferView' in accessor:
            views.append((accessor,'bufferView'))
        if 'sparse' in accessor:
            views += [(accessor['sparse'][s],'bufferView') for s in ('indices','values')]
    renumber(data,'bufferViews',views)
    result = bytearray()
    for view in data['bufferViews']:
        at,n = view.get('byteOffset',0),view['byteLength']
        if view['buffer'] or at+n>len(binary):
            raise ValueError('Bad binary view')
        view['byteOffset'] = len(result)
        result.extend(memoryview(binary)[at:at+n])
        result.extend(b'\0'*(-len(result)%4))
    data['buffers'] = [{'byteLength':len(result)}]
    return result


def finish(path):
    with path.open('rb') as stream:
        magic,version,size,n,kind = struct.unpack('<4s3I4s',stream.read(20))
        if magic!=b'glTF' or version!=2 or kind!=b'JSON' or size!=path.stat().st_size:
            raise ValueError('Malformed GLB header')
        data = json.loads(stream.read(n))
        count,btype = struct.unpack('<I4s',stream.read(8))
        binary = bytearray(stream.read())
        if btype!=b'BIN\0' or len(binary)!=count:
            raise ValueError('Malformed data section')
    roots(data)
    finish_primitives(data,binary)
    tail = pack(data,binary)
    text = json.dumps(data,ensure_ascii=False,separators=(',',':')).encode('utf8')
    text += b' '*(-len(text)%4)
    temp = path.with_suffix('.glb.part')
    with temp.open('wb') as stream:
        stream.write(struct.pack('<4s3I4s',magic,version,28+len(text)+len(tail),len(text),kind))
        stream.write(text)
        stream.write(struct.pack('<I4s',len(tail),btype))
        stream.write(tail)
    temp.replace(path)
