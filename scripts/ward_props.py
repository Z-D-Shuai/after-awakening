"""Bundle the reviewed CC0 glTF files, including their exact local image bytes."""
import json, struct, shutil
from pathlib import Path
from hashlib import md5
root = Path(__file__).resolve().parents[1]
src = root/'assets_source/ward'
dst = root/'public/assets'

def block(data, tag, pad):
    data += pad * (-len(data)%4)
    return struct.pack('<I',len(data))+tag+data

for name in ('wheelchair_01','tool_cart','medical_box','industrial_wall_lamp'):
    source=json.loads((src/(name+'.json')).read_bytes())['files']
    def read(key):
        desc=source if key.endswith('.gltf') else source['include'][key]
        b=(src/Path(key).name).read_bytes()
        assert md5(b).hexdigest()==desc['md5'], key
        return b
    g=json.loads(read(name+'.gltf'))
    buf=g['buffers'][0]
    binary=read(buf.pop('uri'))
    for img in g['images']:
        data=read(img.pop('uri'))
        binary+=b'\0'*(-len(binary)%4)
        img.update(bufferView=len(g['bufferViews']),mimeType='image/jpeg')
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(data)))
        binary+=data
    if name=='industrial_wall_lamp':
        # Avoid a scene-wide refraction pass for a small light diffuser.
        for mat in g['materials']: mat.pop('extensions',None)
        g.pop('extensionsUsed',None)
        g['materials'][1]['pbrMetallicRoughness']['baseColorFactor']=[.8,.82,.77,.33]
    buf['byteLength']=len(binary)
    chunks=block(json.dumps(g,separators=(',',':')).encode(),b'JSON',b' ')+block(binary,b'BIN\0',b'\0')
    (dst/(name+'.glb')).write_bytes(b'glTF'+struct.pack('<II',2,12+len(chunks))+chunks)
for name in ['hospital-privacy-screen','adjustable-hospital-bed','hospital-patient-monitor']:
    shutil.copyfile(src/(name+'.glb'),dst/(name+'.glb'))
print('Verified 4 Poly Haven bundles and copied 3 Mint GLBs')
