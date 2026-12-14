"""Rebind the licensed character meshes in Blender. No network or external add-ons.
blender -b -t 6 --python-exit-code 1 -P scripts/ward.py [-- sample]
"""
from pathlib import Path
from math import sin, cos, exp, pi
import bpy, sys, mathutils
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets_source"
WARD = SRC / "ward"
OUT = ROOT / "public/assets"
SAMPLE = 'sample' in sys.argv
PROOF = ROOT / 'artifacts/ward'
PROOF.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 6
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('Grey')
scene.world.color = (.051,.066,.071)

def xyz(x,h,z):
    return Vector((x,-z,h))

def ramp(x):
    t = max(0,min(x,1))
    return t*t*(3-2*t)

def export(arm, obj, name):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),use_selection=True,
        export_format='GLB',export_animations=False,export_all_vertex_colors=False,
        export_vertex_color='ACTIVE',export_image_format='AUTO')
    print('CAST', name, len(obj.data.vertices),len(obj.data.polygons),len(arm.data.bones),
          'unweighted',sum(not v.groups for v in obj.data.vertices),flush=True)

# Landmarks on each source, in metres from its centre plane. Y is height
# as a fraction of the scan, X and Z are in source metres. All rigs face +Z in GLTF.
profiles = {
 'Host': ('realistic-zombie-man', 1.77, .015, 0,
   [(0.2,.776,-.028),(.305,.638,-.049),(.385,.492,.048),(.39,.437,.07)],
   [(.10,.485,0),(.136,.273,-.035),(.162,.058,-.079)],(.842,.001,.885,.02),(.352,.817)),
 'Orderly': ('zombie-office-worker',1.82, -.048,.0164,
   [(.21,.767,.106),(.348,.65,.047),(.418,.575,.224),(.43,.533,.319)],
   [(.105,.495,.044),(.168,.275,.009),(.19,.081,-.078)],(.825,.164,.867,.213),(.46,.817)),
 'Veil': ('zombie-woman-character',1.72,.112,0,
   [(.185,.789,-.105),(.34,.696,-.078),(.415,.754,.122),(.439,.78,.206)],
   [(.102,.494,-.105),(.125,.26,-.107),(.13,.064,-.114)],(.838,-.121,.882,-.09),(.655,.856)),
 'Warden': ('scary-monster-creature',1.825,.112,0,
   [(.216,.793,-.08),(.363,.635,-.118),(.51,.43,.03),(.481,.36,.069)],
   [(.119,.515,-.138),(.227,.294,.024),(.258,.072,-.149)],(.845,.012,.865,.129),(.214,.878)),
}

def rig(name):
    file,height,offset,cut,arm_marks,leg_marks,head,band = profiles[name]
    beast = name=='Warden'
    veil = name=='Veil'
    bpy.ops.import_scene.gltf(filepath=str(WARD/(file+'.glb')))
    obj=next(o for o in bpy.context.selected_objects if o.type=='MESH')
    obj.name=name
    me=obj.data
    me.name=name+'Surface'
    if cut:
        # Discard the little presentation plinth under the orderly.
        import bmesh
        bm=bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z<-.95+cut*1.9],context='VERTS')
        bm.to_mesh(me)
        bm.free()
    def warp(x,h,z):
        u=(h-cut)/(1-cut)
        y=u*height
        a=abs(x)
        z+=offset
        if beast:
            # The restraint has pulled the collar and head off centre. The
            # patient's left deltoid and forearm have swollen out of proportion.
            trunk=ramp((h-.44)/.28)*(1-ramp((h-.79)/.145))
            bulk=ramp((x-.035)/.235)*ramp((h-.35)/.4)
            skull=ramp((h-.821)/.081)*(1-ramp((a-.091)/.07))
            socket=exp(-((x-.067)/.054)**2-((h-.917)/.04)**2)*ramp((z-.23)/.12)
            x=x*(1.08+.19*trunk)+.067*bulk-.054*skull
            z=(z-.035)*(1+.33*trunk+.59*bulk)+.035+.053*skull-.047*socket
            y+=.113*bulk-.05*skull-.029*socket-.026*ramp((a-.32)/.1)*ramp(h/.22)
        return xyz(x,y,z)
    joints={}
    parents={}
    def bone(k,parent,x,h,z):
        joints[k]=warp(x,h,z)
        parents[k]=parent
    bone('root',None,0,.474,leg_marks[0][2])
    bone('spine05','root',0,.53,leg_marks[0][2])
    bone('spine02','spine05',0,.662,arm_marks[0][2])
    bone('neck01','spine02',0,head[0],head[1])
    bone('head','neck01',0,head[2],head[3])
    bone('jaw','head',0,head[2]+.001,head[3]+.035)
    for s,suffix in ((1,'.L'),(-1,'.R')):
        for ks,marks,parent in [(['upperarm01','lowerarm01','wrist','finger2-1'],arm_marks,'spine02'),
                                 (['upperleg01','lowerleg01','foot'],leg_marks,'root')]:
            for k,(x,h,z) in zip(ks,marks):
                bone(k+suffix,parent,x*s,h,z)
                parent=k+suffix
    data=bpy.data.armatures.new(name+'Skeleton')
    arm=bpy.data.objects.new(name+'Rig',data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active=arm
    bpy.ops.object.mode_set(mode='EDIT')
    for k,loc in joints.items():
        b=data.edit_bones.new(k)
        b.head=loc
        b.tail=b.head+Vector((0,0,.06))
        if parents[k]: b.parent=data.edit_bones[parents[k]]
    bpy.ops.object.mode_set(mode='OBJECT')
    groups={k:obj.vertex_groups.new(name=k) for k in joints}
    for attr in list(me.color_attributes): me.color_attributes.remove(attr)
    colors=me.color_attributes.new(name='Wash',type='FLOAT_COLOR',domain='POINT')
    me.color_attributes.active_color_index=0
    weights=[]
    adj={}
    keys=[]
    for v in me.vertices:
        x,nz,y=v.co
        h=(y+.95)/1.9
        z=-nz
        a=abs(x)
        suf='.R' if x<0 else '.L'
        key=tuple(round(e,5) for e in v.co)
        keys.append(key)
        adj[key]=set()
        side=-1 if x<0 else 1
        # Separate arm silhouette from torso at the underarm, even where
        # their projections overlap. A loose skirt stays weighted across both legs.
        edge=.224+max(.7-h,0)*.21
        if veil: edge=.183+.22*max(.732-h,0)
        if beast: edge=.204+.51*max(.735-h,0)
        if name=='Orderly': edge=.191+.32*max(.716-h,0)
        arm_weight=ramp((a-edge+.045)/.059)*ramp((band[1]-h)/.053)*ramp((h-band[0])/.034)
        if veil and a>.301: arm_weight=1
        if beast and h<.56 and a<.328: arm_weight=0
        if beast and .21<h<.64 and a>.336: arm_weight=1
        if name=='Orderly' and a>.30 and .44<h<.62: arm_weight=1
        if name=='Host' and a>.285 and .343<h<.58: arm_weight=1
        w={}
        def blend(k,amount):
            if amount>0: w[k]=w.get(k,0)+amount
        if arm_weight:
            def boundary(i,span):
                before=Vector(arm_marks[i-1])
                ref=Vector(arm_marks[i])
                along=Vector(arm_marks[min(i+1,3)])-before
                return ramp(.5+(Vector((a,h,z))-ref).dot(along.normalized())/span)
            palm=boundary(2,.08)
            elbow=boundary(1,.108)
            curl=boundary(3,.074)
            blend('upperarm01'+suf, arm_weight*(1-elbow))
            blend('lowerarm01'+suf, arm_weight*elbow*(1-palm))
            blend('wrist'+suf,arm_weight*elbow*palm*(1-curl))
            blend('finger2-1'+suf,arm_weight*elbow*palm*curl)
        upper=ramp((h-.491)/.091)
        thorax=ramp((h-.584)/.102)
        neck=ramp((h-head[0]+.046)/.062)*(1-ramp((a-.09)/.10))
        skull=ramp((h-head[2]+.028)/.034)
        if h>.855 and a<.15: neck=1
        if h>.878: neck=skull=1
        jaw=skull*ramp((head[2]+.038-h)/.026)*ramp((z-head[3]-.027)/.056)*(1-ramp((a-.052)/.036))
        t=1-arm_weight
        blend('jaw',t*jaw*neck)
        blend('head',t*(skull-jaw)*neck)
        blend('neck01',t*(1-skull)*neck)
        blend('spine02',t*upper*thorax*(1-neck))
        blend('spine05',t*upper*(1-thorax))
        legs=ramp((leg_marks[0][1]+.016-h)/.099)
        blend('root',t*(1-upper)*(1-legs))
        # Keep the long garment out of a split stride; only the feet part.
        for s,suffix in [(1,'.L'),(-1,'.R')]:
            leg=t*(1-upper)*legs*ramp(.5+s*x/(.41 if veil else .087))
            knee=ramp(.5+(leg_marks[1][1]-h)/.093)
            foot=ramp(.5+(leg_marks[2][1]-h)/.05)
            blend('upperleg01'+suffix,leg*(1-knee))
            blend('lowerleg01'+suffix,leg*knee*(1-foot))
            blend('foot'+suffix,leg*foot)
        weights.append(w)
        # A subdued, irregular oxide wash, modulated by the original PBR atlas.
        patch=sin(x*33+sin(47*h+z*48))*sin(27*z-h*24+cos(37*x))
        stain=exp(-((x-.045)/.09)**2-((h-.827)/.162)**2)*ramp((z-head[3]+.025)/.145)
        stain+=.66*ramp((.22-h)/.185)+.68*arm_weight*ramp((.645-h)/.156)
        stain+=.46*max(0,patch)
        if beast:
            rot=exp(-((x-.073)/.071)**2-((h-.915)/.086)**2)
            stain+=1.6*rot+.47*ramp((x-.18)/.28)
        shade=.72+.19*patch+.075*sin(h*112+x*67+z*37)
        if beast: shade*=1-.91*rot
        stain=min(1,max(0,stain*(.96+.39*patch)))
        colors.data[v.index].color=(shade*(1.12-.34*stain),shade*(1-.865*stain),shade*(.91-.79*stain),1)
        v.co=warp(x,h,z)
    # Smooth weights along the actual mesh. Share values across UV island seams.
    for e in me.edges:
        a,b=e.vertices
        adj[keys[a]].add(b)
        adj[keys[b]].add(a)
    for _ in range(3):
        new=[]
        for i,key in enumerate(keys):
            w={k:v*.55 for k,v in weights[i].items()}
            ns=adj[key]
            for j in ns:
                for k,v in weights[j].items():
                    w[k]=w.get(k,0)+v*.45/len(ns)
            new.append(w)
        weights=new
    for i,wt in enumerate(weights):
        top=sorted(wt.items(),key=lambda kv:-kv[1])[:4]
        total=sum(v for _,v in top)
        if not total: raise ValueError((i,name))
        for k,v in top: groups[k].add([i],v/total,'REPLACE')
    me.update()
    obj.parent=arm
    obj.modifiers.new('Pose','ARMATURE').object=arm
    export(arm,obj,name)
    # Preview the same tint in the .blend. Runtime receives it as COLOR_0.
    nt=me.materials[0].node_tree
    bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    tone=nt.nodes.new('ShaderNodeVertexColor')
    tone.layer_name='Wash'
    mul=nt.nodes.new('ShaderNodeMixRGB')
    mul.blend_type='MULTIPLY'
    mul.inputs[0].default_value=1
    nt.links.new(bs.inputs['Base Color'].links[0].from_socket,mul.inputs[1])
    nt.links.new(tone.outputs[0],mul.inputs[2])
    nt.links.new(mul.outputs[0],bs.inputs['Base Color'])
    return arm

def patient():
    # Preserve the project's first-person rig, including all five digit chains.
    with bpy.data.libraries.load(str(SRC/'Isolation.blend'),link=False) as (_,selected):
        selected.objects=['Patient']
    obj=selected.objects[0]
    arm=obj.parent
    for o in (arm,obj): scene.collection.objects.link(o)
    arm.location=(0,0,0)
    me=obj.data
    texcoords=[]
    by_face={}
    for line in (SRC/'base.obj').read_text().splitlines():
        if line.startswith('vt '): texcoords.append(tuple(map(float,line.split()[1:3])))
        elif line.startswith('f '):
            inds=[tuple(int(i)-1 for i in token.split('/')[:2]) for token in line.split()[1:]]
            by_face[tuple(i for i,_ in inds)]=[texcoords[uv] for _,uv in inds]
    uv=me.uv_layers.new(name='PatientUV')
    skin=bpy.data.materials.new('PatientSkin')
    skin.use_nodes=True
    nt=skin.node_tree
    bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    img=nt.nodes.new('ShaderNodeTexImage')
    img.image=bpy.data.images.load(str(WARD/'middleage_lightskinned_male_diffuse2.png'))
    img.image.pack()
    nt.links.new(img.outputs['Color'],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=.65
    me.materials.append(skin)
    cols=me.color_attributes['Color']
    count=0
    for p in me.polygons:
        ids=tuple(p.vertices)
        coords=by_face.get(ids)
        if coords and abs(p.center.x)>.283 and p.center.z<1.205 and p.center.z>.76:
            p.material_index=1
            count+=1
            for j,li in enumerate(p.loop_indices):
                uv.data[li].uv=coords[j]
                x,y,z=me.vertices[ids[j]].co
                dirt=(.5+.5*sin(y*89+x*127+sin(z*123)))*(.5+.5*sin(x*158+z*101))
                blend=ramp((1.041-z)/.108)*dirt
                vein=.09*sin(61*x+37*z+sin(175*y))
                cols.data[ids[j]].color=(.71-.44*blend+vein,.56-.49*blend+vein,.49-.42*blend+vein,1)
        else:
            for li in p.loop_indices:
                x,y,z=me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv=(x*5+y*2,z*6+y)
    assert count>900,count
    print('Skin faces',count)
    export(arm,obj,'Patient')
    return arm

a=rig('Host')
if not SAMPLE:
    patient().location.x=-1.15
    rig('Orderly').location.x=1.18
    rig('Veil').location.x=-2.26
    w=rig('Warden')
    w.location.x=2.78
    w.scale=(1.44,1.52,1.46)
for pos,energy,tint in [((-2,-3,3.6),300,(1,.88,.76)),((2,1,3.5),465,(.61,.87,1)),((4,-2,3.1),185,(.82,.95,1))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    lamp.rotation_euler=(Vector((.4,0,1.33))-lamp.location).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy=energy
    lamp.data.color=tint
    lamp.data.size=2
bpy.ops.object.camera_add(location=(.24,-1.27,1.5) if SAMPLE else (.7,-10,1.56))
cam=scene.camera=bpy.context.object
cam.rotation_euler=(Vector((0,0,1.39) if SAMPLE else (.53,0,1.4))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x,scene.render.resolution_y=(636,636) if SAMPLE else (1408,636)
scene.render.filepath=str(PROOF/('host.png' if SAMPLE else 'cast.png'))
if not SAMPLE:
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(SRC/'Ward.blend'))
bpy.ops.render.render(write_still=True)
