"""Blender background build. Uniform metre units, rest pivots from MakeHuman CC0 data.
Run blender -b -t 4 -P scripts/actors.py -- sample for a single local proof."""
import bpy, json, sys, math, random
from pathlib import Path
from mathutils import Vector
from math import sin,cos,exp,pi
R=Path(__file__).resolve().parents[1]
src=R/'assets_source'
dst=R/'public/assets'
rig=json.loads((src/'rig.json').read_bytes())
weights=json.loads((src/'weights.json').read_bytes())['weights']
lines=(src/'base.obj').read_text().splitlines()
xyz=[Vector(map(float,s.split()[1:4])) for s in lines if s.startswith('v ')]
faces=[]
body=False
for l in lines:
    if l.startswith('g '):body=l=='g body'
    if body and l.startswith('f '):faces.append(tuple(int(t.split('/')[0])-1 for t in l.split()[1:]))
def v3(x,y,z):return Vector((x,-z,y))
def cv(p):return v3(p[0],p[1]+8.1676,p[2])*.105
def pivot(name):
    a=rig['joints'][rig['bones'][name]['head']]
    return sum((xyz[n] for n in a),Vector())/len(a)
links={'root':None,'spine05':'root','spine02':'spine05','neck01':'spine02','head':'neck01','jaw':'head'}
for side in ['.L','.R']:
    for k,p in [('upperarm01','spine02'),('lowerarm01','upperarm01'),('wrist','lowerarm01'),('upperleg01','root'),('lowerleg01','upperleg01'),('foot','lowerleg01')]:
        links[k+side]=p if p in ('spine02','root') else p+side
    for i in range(1,6):
        links['finger%d-1'%i+side]='wrist'+side
        links['finger%d-2'%i+side]='finger%d-1'%i+side
influence=[{} for _ in range(13380)]
for k,group in weights.items():
    target=k
    if k.startswith('metacarpal'):target='wrist'+k[-2:]
    while target not in links:target=rig['bones'][target]['parent']
    for i,w in group:
        if i<len(influence):influence[i][target]=influence[i].get(target,0)+w
def norm(d):
    top=sorted(d.items(),key=lambda a:-a[1])[:4]
    return {k:w/sum(t[1] for t in top) for k,w in top} or {'root':1.}
influence=list(map(norm,influence))
def clamp(n):return max(0,min(n,1))
def srgb(c,k=1):return tuple(max(.0003,min(1,((x/255)**2.2)*k)) for x in c)+(1,)
def dist(x,y,z,a,b,c,rx,ry,rz):
    return exp(-((x-a)/rx)**2-((y-b)/ry)**2-((z-c)/rz)**2)
def build(name,style):
    big=style==2
    pov=style==0
    rng=random.Random(650+style)
    vs=[];cols=[];wt=[];fs=[]
    def dot(pt,c,bone):
        vs.append(pt);cols.append(c);wt.append({bone:1.} if isinstance(bone,str) else bone)
    def ball(pos,scale,col,bone,n=9,m=6):
        start=len(vs)
        for i in range(m+1):
            a=math.pi*(i/m-.5)
            for j in range(n):
                b=2*pi*j/n
                dot(cv(pos+Vector((scale[0]*cos(b)*cos(a),scale[1]*sin(a),scale[2]*sin(b)*cos(a)))),srgb(col,.86+.12*sin(a)),bone)
                if i>0:
                    u=start+(i-1)*n+j;w=start+(i-1)*n+(j+1)%n
                    fs.append((u,u+n,w+n,w))
    def deform(pt):
        x,y,z=pt
        if big:
            t=clamp((y-1.3)*.32)*clamp((6.6-y)*1.25)
            s=clamp((abs(x)-1.8)*2)*clamp((6.0-y)*2)
            x*=1+.52*t+.28*s
            z*=1+t*.68+.19*s
            y+=.33*t+clamp((x-1)*.6)*t*.58
            z+=clamp(y-5)*.43
            x-=clamp(y-6.0)*.33
            h=clamp((y-6.05)*1.6)
            x+=(x+.28)*h*.195
            y+=(y-6.2)*h*.094
            z+=(z-.9)*h*.14
        return Vector((x,y,z))
    for i,pt in enumerate(xyz[:13380]):
        x,y,z=pt; a=abs(x)
        w=influence[i]; dom=max(w,key=w.get)
        arm='arm' in dom or 'wrist' in dom or 'finger' in dom
        hand='wrist' in dom or 'finger' in dom
        # Dress the whole torso, legs and feet. Scrub layers with a ragged sleeve edge.
        top=not arm and y<5.69 and y>.26
        trousers=y<=.26 and not arm
        boot=y< -6.93
        sleeve=arm and y>(2.57 if pov else (4.12 if not big else 4.95))+.07*sin(12*z)
        cloth=top or trousers or sleeve
        collar=not arm and y>5.27 and a<(.52+.55*(y-5.27))
        if collar:cloth=False
        mott=sin(4.7*x+sin(3.1*y))*sin(3.8*y+sin(z*4.5))*cos(3.9*z+1.5*x)
        small=sin(x*19+y*11)*sin(y*16-z*7)*cos(x*6+z*11)
        wash=clamp(.67+mott*.29+small*.17+rng.random()*.17)
        p=deform(pt)
        if cloth:
            color=(123,132,120) if style==1 else (86,100,99) if pov else (103,76,51)
            if trousers:color=(65,69,68) if not big else (58,47,41)
            if boot:color=(39,32,29)
            if top and (y<.64 or (abs(y-3.75)<.23 and not pov)):color=(61,55,45)
            if top and z>0 and (a<.08 or (big and abs(a-y*.31)<.27)):color=(48,42,37)
            if sleeve and y<2.93:color=(218,207,174) if x>0 else (49,55,50)
            if not arm:
                # Extend fabric away from anatomical detail, gathered cuffs and folds.
                wrinkle=.045*sin(y*14+x*2+z*4)+.029*sin(y*20-z*3)
                p.z+=(.098+wrinkle)*clamp(z*3)-.06*clamp(-z*4)
                if 1.1<y<4.55 and z>.62:p.z=max(p.z*.56+(.94 if not big else 1.69)*.44,1.05+wrinkle)
                p.x*=1.095+.035*sin(y*7+z*4)
                if y< -7.28 and y>-7.98:p.y-=.055
            else:
                p.z+=.055*sin(y*9+x*4)
            if z>0 and -.5<y<4.66 and (mott>.19 or abs(x-.61+.17*sin(y*3))<.16):
                color=(91,33,23) if not pov else (65,61,52)
        else:
            color=(151,125,111) if pov else (169,150,132) if big else (163,153,133)
            if hand and not pov:color=(129,94,78)
            if not pov:
                if arm:
                    p.z+=.021*small
                    if big and not hand:
                        centroid=deform(Vector(((1 if x>0 else -1)*(1.68+max(0,5.25-y)*.89),y,.13+max(0,3.49-y)*1.54)))
                        p+=Vector(((p.x-centroid.x)*.19,0,(p.z-centroid.z)*.43))
                if mott>.3 or (small>.28 and mott>0):color=(109,57,48)
                if not arm and y>5.7:
                    eye=dist(a,y,z,.318,7.28,1.44,.285,.233,.40)
                    mouth=dist(x,y,z,0,6.53,1.47,.42,.25,.45)
                    rot=dist(x,y,z,-.46 if big else .55,6.96,1.32,.52 if big else .24,.79,.55)
                    wash*=max(.07,1-1.76*eye-1.24*mouth)
                    if mouth>.24 or rot>.38 or (z>1.15 and y<6.55 and a<.36):color=(102,27,18)
                    if rot>.19:p.z-=rot*(.47 if big else .19)*(.9+small*.36)
                    if rot>.45 and small>.04:color=(42,13,10)
                    if y<6.54 and z>1.03:p.y-=clamp((6.54-y)*9)*.19
                    if 7.42<y<7.76:p.z+=eye*.18
            elif hand:
                wash=.86+.09*mott+.035*small
                if small>.25 and mott>.22:color=(123,84,70)
        dot(cv(p),srgb(color,wash),w)
    # Cull the surface entirely under the padded tunic. Retain arms, neckline and hem.
    def hidden(i):
        v=xyz[i]
        k=max(influence[i], key=influence[i].get)
        return .29<v.y<5.18 and not ('arm' in k or 'wrist' in k or 'finger' in k) and abs(v.x)<1.82
    fs.extend(f for f in faces if not all(hidden(i) for i in f))
    # Separate layered padded tunic with offset centre zip, two restraint belts and high collar.
    def tunic(rows,tone,ridges=.02):
        n=56
        start=len(vs)
        for i,(y,rx,rz,cz) in enumerate(rows):
            for j in range(n):
                a=2*pi*j/n
                billow=sin(11*a+y*.6)+.59*sin(16*a-2*y)+.8*sin(6*a+3*y)
                off=ridges*billow
                x=(rx+off)*sin(a);z=cz+(rz+off)*cos(a)
                p=deform(Vector((x,y,z)))
                if big:
                    p.x=x*(1.39+clamp((y-2)*.5)*.17)
                    p.z=z*1.60+.25*clamp(y-5)
                    p.y=y+.28*clamp(y-2)+x*.086*clamp(y-3.6)
                tint=tone
                if ridges>.03:
                    if (j==1 or j==2):tint=(58,49,39)
                    if j in (4,5,6) and 3.0<y<4.0:tint=(185,166,132)
                    if not pov and (j>48 and sin(a*13+y*2)+sin(y*5-a*2)>.05 or y<1.42 and sin(a*8+y*7)>.11):tint=(89,36,27)
                elif (j in (2,3,4) and i in (1,len(rows)-2)) or (j in (2,4) and 0<i<len(rows)-1):tint=(175,160,135)
                k=clamp((y-1.4)/2.2)
                dot(cv(p),srgb(tint,(.78+.11*billow+rng.random()*.12)*(.6 if i==0 or i==len(rows)-1 else 1)),{'spine02':k,'spine05':1-k})
                if i>0:
                    u=start+(i-1)*n+j;w=start+(i-1)*n+(j+1)%n
                    fs.append((u,w,w+n,u+n))
    jacket=(119,127,116) if style==1 else (107,73,49) if big else (72,84,82)
    tunic([(-.24,1.84,1.16,.16),(-.19,1.94,1.22,.16),(.26,1.88,1.22,.13),(.5,1.82,1.22,.12),(.69,1.83,1.26,.12),(.83,1.8,1.24,.1),(1.18,1.74,1.2,.1),(1.66,1.58,1.14,.15),(1.93,1.61,1.11,.19),(2.23,1.65,1.12,.22),(2.55,1.68,1.11,.27),(2.92,1.77,1.14,.32),(3.28,1.86,1.16,.36),(3.71,1.95,1.18,.35),(3.92,1.97,1.15,.38),(4.23,2.01,1.10,.36),(4.67,2.01,1.0,.35),(5.15,1.96,.87,.29),(5.41,1.81,.81,.29),(5.69,.89,.68,.3),(5.74,.62,.61,.3)],jacket,.073)
    for h,rx,rz,o in [(.83,1.95,1.38,.12),(4.08,2.13,1.27,.36),(5.97,.77,.79,.34)]:
        if pov and h>4:continue
        dh=.10 if h>5 else .17
        tunic([(h+dy,rx+dr,rz+dr,o) for dy,dr in [(-dh,-.11),(-dh,0),(-dh+.03,.02),(0,.018),(dh-.03,.02),(dh,0),(dh,-.1)]],(61,46,34),.009)
    if not pov:
        for s in [-1,1]:
            if s<0 and big:continue
            pt=deform(Vector((s*.313,7.28,1.332)))
            ball(pt,(.106,.069,.095),(158,154,127),'head',14,8)
            ball(pt+Vector((.007,.002,.082)),(.027,.031,.015),(63,64,47),'head')
        ball(deform(Vector((0,6.48,1.342))),(.295,.177,.121),(31,8,5),'head')
        for j in range(-4,5):
            ball(deform(Vector((j*.05,6.548+abs(j)*.006,1.50-j*j*.005))),(.027,.05+rng.random()*.038,.038),(176,154,112),'head',6,4)
        for j in range(84 if big else 17):
            i=rng.randrange(13380)
            for _ in range(100):
                if (xyz[i].y>6.3 and xyz[i].x<-.17) or (big and xyz[i].x>1.51 and xyz[i].y>4.16):break
                i=rng.randrange(13380)
            if xyz[i].y<4:continue
            size=rng.uniform(.064,.29 if big else .115)
            pos=Vector((vs[i].x,vs[i].z,-vs[i].y))/.105-Vector((0,8.1676,0))
            ball(pos,(size,size*1.24,size),rng.choice([(99,49,41),(133,73,51),(76,35,31),(174,131,88)]),wt[i],7,5)
    else:
        # Only the body below the neckline is visible to the first person camera.
        fs[:]=[f for f in fs if max(vs[j].z for j in f)<1.435]
    me=bpy.data.meshes.new(name+'Surface')
    me.from_pydata(vs,[],fs);me.update()
    for p in me.polygons:p.use_smooth=True
    cs=me.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for i,c in enumerate(cols):cs.data[i].color=c
    obj=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(obj)
    mat=bpy.data.materials.new(name+'Fabric')
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    vtx=nodes.new('ShaderNodeVertexColor');vtx.layer_name='Color'
    bs=next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
    mat.node_tree.links.new(vtx.outputs[0],bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.68
    me.materials.append(mat)
    data=bpy.data.armatures.new(name+'Skeleton')
    arm=bpy.data.objects.new(name+'Rig',data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active=arm
    bpy.ops.object.mode_set(mode='EDIT')
    for k,par in links.items():
        b=data.edit_bones.new(k)
        b.head=cv(deform(pivot(k)));b.tail=b.head+Vector((0,0,.066))
        if par:b.parent=data.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    vg={k:obj.vertex_groups.new(name=k) for k in links}
    for i,w in enumerate(wt):
        for k,f in w.items():vg[k].add([i],f,'REPLACE')
    obj.parent=arm
    obj.modifiers.new('Deformation','ARMATURE').object=arm
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True);arm.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(dst/(name+'.glb')),use_selection=True,export_format='GLB',export_animations=False,export_all_vertex_colors=True)
    print('BUILT',name,len(me.vertices),len(me.polygons),len(data.bones),tuple(obj.dimensions))
    return arm
bpy.ops.wm.read_factory_settings(use_empty=True)
a=build('Host',1)
sample='sample' in sys.argv
if not sample:
    build('Patient',0).location.x=-1.7
    beast=build('Warden',2);beast.location.x=1.99;beast.scale=(1.48,)*3
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=5
scene.render.resolution_x=640;scene.render.resolution_y=640
scene.render.resolution_percentage=100
world=bpy.data.worlds.new('Isolation');scene.world=world;world.color=(.044,.055,.056)
def look(o,point):o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()
for pos,energy,color in [((-2,-2,3),180,(1,.88,.75)),((1,1,3),260,(.62,.86,1))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object;look(lamp,(0,0,1.4));lamp.data.energy=energy;lamp.data.color=color;lamp.data.size=2
bpy.ops.object.camera_add(location=(.4,-1.68,1.55) if sample else (.12,-8.61,1.56))
cam=scene.camera=bpy.context.object;look(cam,(0,0,1.28) if sample else (.28,0,1.38))
if not sample:
    scene.render.resolution_x=1056;scene.render.resolution_y=560
    bpy.ops.wm.save_as_mainfile(filepath=str(src/'Isolation.blend'))
scene.render.filepath=str(R/'artifacts'/('host-proof.png' if sample else 'cast.png'))
bpy.ops.render.render(write_still=True)
