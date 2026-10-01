#!/usr/bin/env python3
"""
Convert a glTF that requires KHR_materials_pbrSpecularGlossiness (three.js
dropped support for it in r147, and GLTFLoader refuses a file that requires
it) to plain metallic-roughness, in place. The original is kept beside it as
scene.orig.gltf.

    python3 tools/models/fix-specgloss.py assets/models/neanderthal/scene.gltf

diffuseTexture -> baseColorTexture, diffuseFactor -> baseColorFactor,
metallic 0, roughness = 1 - glossinessFactor (the specular-glossiness map is
dropped: its gloss channel isn't a roughness map). Normal, occlusion and
emissive maps carry over unchanged. Needed for: neanderthal (docs/models.md).
"""
import json, shutil, sys
from pathlib import Path

EXT = 'KHR_materials_pbrSpecularGlossiness'
p = Path(sys.argv[1])
g = json.loads(p.read_text())
orig = p.with_name('scene.orig.gltf')
if not orig.exists():
    shutil.copy(p, orig)
n = 0
for m in g.get('materials', []):
    sg = (m.get('extensions') or {}).pop(EXT, None)
    if sg is None:
        continue
    n += 1
    pbr = m.setdefault('pbrMetallicRoughness', {})
    if 'diffuseTexture' in sg:
        pbr['baseColorTexture'] = sg['diffuseTexture']
    if 'diffuseFactor' in sg:
        pbr['baseColorFactor'] = sg['diffuseFactor']
    pbr['metallicFactor'] = 0.0
    pbr['roughnessFactor'] = round(1.0 - float(sg.get('glossinessFactor', 0.3)), 3)
    if not m['extensions']:
        del m['extensions']
for key in ('extensionsUsed', 'extensionsRequired'):
    if key in g:
        g[key] = [e for e in g[key] if e != EXT]
        if not g[key]:
            del g[key]
p.write_text(json.dumps(g))
print(f'{p}: converted {n} material(s)')
