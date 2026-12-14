"""Reversible packing of the native vertex, motion and camera records.

Every word is kept, including the low bits of each float. Arrange changes
in adjacent samples together for compression, then check every decoded
file's length and SHA-256 before handing it to the Blender importers.
"""
from contextlib import ExitStack
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_LZMA

import numpy as np

BOOK='Apartment.zip'
ENDING='Send-off.zip'
ALLOWED=re.compile(r'(?:edition|programme\.json|scene\.json|objects/[a-zA-Z0-9 .-]+\.jfm|'
                   r'pages/\d+\.rgba|motion/[0-9a-z~-]+\.(?:layout|raw|npy)|'
                   r'curves/(?:june|felix|ada|okafor)/20\.jfa|studio/[a-z]+-bind\.rig)')


def encode(payload,width):
    """Delta by column, then store each byte plane contiguously."""
    a=np.frombuffer(payload,dtype='<u4').reshape(-1,width)
    values=np.empty_like(a)
    values[0]=a[0]
    np.subtract(a[1:],a[:-1],out=values[1:])
    return values.view('u1').T.tobytes()


def decode(payload,width):
    planes=np.frombuffer(payload,dtype='u1').reshape(4*width,-1)
    values=planes.T.copy().view('<u4')
    np.cumsum(values,axis=0,dtype='<u4',out=values)
    return values.tobytes()


def layout(path):
    return sum(int(row.split('\t')[1]) for row in path.read_text().splitlines())


def transform(key,data,width,reverse=False):
    run=decode if reverse else encode
    if key.endswith('.jfm'):
        finish=16+64*int.from_bytes(data[4:8],'little')
        return data[:16]+run(data[16:finish],16)+run(data[finish:],1)
    if key.endswith('.jfa'):
        return data[:28]+run(data[28:],420)
    if key.endswith('.raw'):
        return run(data,width)
    return data


def manifest(archive):
    index=json.loads(archive.read('index.json'))
    if index['version']!=1 or index['edition']!='Standard':
        raise ValueError('Unsupported production format')
    return index


def write(archive,key,data):
    member=ZipInfo(key)
    member.compress_type=ZIP_LZMA
    member.create_system=3
    member.external_attr=0o100644<<16
    archive.writestr(member,data)


def pack(target,assets,casts,sounds,base=None):
    """For the send-off, refer back to identical apartment props and pages."""
    index=dict(version=1,edition='Standard',files={},cast=casts,audio=sounds)
    shared={}
    if base:
        with ZipFile(base) as parent:
            shared=manifest(parent)['files']
    with ZipFile(target,'x') as archive:
        for name,path in sorted(assets.items()):
            if not ALLOWED.fullmatch(name):
                raise ValueError('Unexpected input '+name)
            data=path.read_bytes()
            width=layout(path.with_suffix('.layout')) if name.endswith('.raw') else 0
            info=dict(bytes=len(data),sha256=sha256(data).hexdigest(),width=width)
            if info==shared.get(name):
                info['shared']=True
            else:
                encoded=transform(name,data,width)
                write(archive,name,encoded)
                if len(encoded)>512*1024:
                    print(name,len(data),archive.getinfo(name).compress_size,flush=True)
            index['files'][name]=info
        write(archive,'index.json',json.dumps(index,ensure_ascii=False,sort_keys=True,indent=2).encode())
    return index


def restore(archive,folder,base=None,ids=None):
    """Reconstruct a new source folder without extracting arbitrary paths."""
    folder.mkdir(parents=True,exist_ok=False)
    with ExitStack() as scope:
        package=scope.enter_context(ZipFile(archive))
        parent=scope.enter_context(ZipFile(base)) if base else None
        index=manifest(package)
        for name,info in index['files'].items():
            if not ALLOWED.fullmatch(name):
                raise ValueError('Unexpected record '+name)
            file=folder/name
            if ids and name.startswith('motion/') and file.stem not in ids:
                continue
            src=parent if info.get('shared') else package
            if not src or not 0<info['bytes']<=128*1024**2 or src.getinfo(name).file_size!=info['bytes']:
                raise ValueError('Mismatched size for '+name)
            data=transform(name,src.read(name),info['width'],True)
            if len(data)!=info['bytes'] or sha256(data).hexdigest()!=info['sha256']:
                raise ValueError('Damaged record '+name)
            file.parent.mkdir(exist_ok=True,parents=True)
            file.write_bytes(data)
        if (folder/'edition').read_text()!='Standard':
            raise ValueError('Wrong stage edition')
        return index
