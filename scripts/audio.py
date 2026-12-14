from pathlib import Path
from zipfile import ZipFile
import json
root=Path(__file__).resolve().parents[1]
index={}
def pack(path,ids,author,slug,license):
    with ZipFile(root/'assets_source'/path) as z:
        for key,n in ids.items():
            name=z.namelist()[n]
            assert name.endswith(('.mp3','.wav'))
            dest=key+Path(name).suffix
            (root/'public/assets'/dest).write_bytes(z.read(name))
            index[dest]={'author':author,'license':license,'url':'https://opengameart.org/content/'+slug,'original':path+' / '+name,'date':'2026-12-14','modified':False}
pack('Horror%20Sound%20Library.zip',dict(air=12,night=10,drip=15,drop=21,crack=29,exhale=34,pant=36,gasp=41,machine=54,gate=55,deep=67,scream=71,host0=77,host1=78,host2=79,host3=81,hostRush=80,strain=37),'Little Robot Sound Factory','horror-sound-effects-library','CC BY 3.0')
pack('horror_hit_soundpack_1.zip',dict(hitCrash=8,hitTurn=21,hitBars=42,hitPull=59),'psychhead_','horror-hit-soundpack-1','CC0')
pack('monster_sfx_pack.zip',dict(growl=17,snarl=21),'Ogrebane','monster-sound-effects-pack','CC0')
ward=root/'assets_source/ward'
def cue(dest,data,author,page,source):
    (root/'public/assets'/dest).write_bytes(data)
    index[dest]={'author':author,'license':'CC0','url':'https://opengameart.org/content/'+page,'original':source,'date':'2026-12-14','modified':False}
with ZipFile(ward/'sfx.zip') as z:
    for key,sample in {
        'heel1':'footstep_01','heel2':'footstep_02','wet1':'footstep_wet_01','wet2':'footstep_wet_02','wet3':'footstep_wet_03',
        'clang':'metal_hit_01','shut':'metal_hit_02','scrape':'metal_02','whine':'metal_04','creak':'door_03','hinge':'door_01','pryMetal':'metal_05',
        'seep':'loop_water_02','fan':'loop_machine_02','draft':'loop_ambient_02',
    }.items():
        source='sfx100v2_'+sample+'.ogg'
        cue(key+'.ogg',z.read(source),'rubberduck','100-cc0-sfx-2','sfx.zip / '+source)
for dest,source in [('clank','clank1.wav'),('rattle','rattle1.wav'),('latch','mechanical2.wav')]:
    cue(dest+'.wav',(ward/source).read_bytes(),'Brian MacIntosh (BMacZero)','mechanical-sounds',source)
source='dark_cavern_ambient_002.ogg'
cue('hollow.ogg',(ward/source).read_bytes(),'Paul Wortmann','dark-cavern-ambient',source)
(root/'assets_source/audio.json').write_text(json.dumps(index,indent=2),encoding='utf8')
