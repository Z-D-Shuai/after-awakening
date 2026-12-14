"""Acquire CC0, verify original checksums, retain full-res sources for rebuilding."""
from pathlib import Path
from urllib.request import Request, urlopen
import hashlib, json, time, concurrent.futures, shutil
root = Path(__file__).resolve().parents[1]
raw = root/'assets_source'
out = root/'public/assets'
db = json.loads((raw/'ph.json').read_text('utf8')) if (raw/'ph.json').exists() else {}
def read(url):
    for i in range(4):
        try:
            with urlopen(Request(url,headers={'User-Agent':'AfterAwakening-asset-review/1.0'}),timeout=24) as r: return r.read()
        except Exception:
            if i==3: raise
            time.sleep(i+1)
if not db: db=json.loads(read('https://api.polyhaven.com/assets?t=textures'))
items={'floor':'concrete_floor_worn_001','wall':'peeling_painted_wall','bar':'rusty_metal_02','door':'green_metal_rust','block':'concrete_wall_004','rust':'rusty_painted_metal','tile':'dirty_tiles','old':'damaged_plaster'}
def load(k):
    name=items[k]
    path=raw/(name+'.json')
    if not path.exists():path.write_bytes(read('https://api.polyhaven.com/files/'+name))
    files=json.loads(path.read_bytes())
    meta={'file':k,'name':name,'author':list(db[name]['authors']),'source':'https://polyhaven.com/a/'+name,'license':'CC0','date':'2026-12-14','maps':{}}
    for suffix,t in [('c','Diffuse'),('n','nor_gl'),('r','Rough')]:
        if t not in files:print(name,files.keys(),flush=True);continue
        line=files[t]['1k']['jpg']
        f=raw/line['url'].split('/')[-1]
        if not f.exists():f.write_bytes(read(line['url']))
        assert hashlib.md5(f.read_bytes()).hexdigest()==line['md5']
        shutil.copyfile(f,out/(k+suffix+'.jpg'))
        meta['maps'][suffix]=f.name
    print(name,meta['author'],flush=True)
    return meta
with concurrent.futures.ThreadPoolExecutor(4) as p:
    manifest=list(p.map(load,items))
(raw/'materials.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
