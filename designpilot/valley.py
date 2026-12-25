"""A single authored valley, in Blender's Z-up coordinate system. Seeded for the three viewers."""
from collections import defaultdict
from math import cos, sin, tau, exp, sqrt
from random import Random
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
R = Random(737)
u, pick = R.uniform, R.choice
Z = Vector((0,0,1))
batches = defaultdict(lambda: ([], []))
surface = {}
def horiz(a):
    return Vector((cos(a),sin(a),0))

def batch(name, points, faces):
    v,f=batches[name]
    n=len(v)
    v.extend(points)
    f.extend(tuple(n+i for i in face) for face in faces)

def mat(name, rgb, rough=.88, metal=0, texture=None, scale=1, emission=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    for key,value in [('Base Color',(*rgb,1)),('Roughness',rough),('Metallic',metal),('Emission Strength',emission),('Emission Color',(*rgb,1))]:
        p.inputs[key].default_value=value
    if texture:
        for i,key in enumerate(['Diffuse','nor_gl']):
            t=m.node_tree.nodes.new('ShaderNodeTexImage')
            t.image=bpy.data.images.load(str(ROOT/'assets'/f'{texture}_{key}.jpg'),check_existing=True)
            out=t.outputs[0]
            if i:
                t.image.colorspace_settings.name='Non-Color'
                norm=m.node_tree.nodes.new('ShaderNodeNormalMap')
                norm.inputs[0].default_value=.63
                m.node_tree.links.new(out,norm.inputs['Color'])
                out=norm.outputs[0]
            m.node_tree.links.new(out,p.inputs['Normal' if i else 'Base Color'])
    surface[name]=(m,scale if texture else 0)
    return m

def planar(data,scale):
    # Project onto the dominant plane. UV seams stay on corners, never across a triangle.
    n=len(data.loops)
    v=np.empty(len(data.vertices)*3,np.float32)
    data.vertices.foreach_get('co',v)
    idx=np.empty(n,np.int32)
    data.loops.foreach_get('vertex_index',idx)
    p=v.reshape(-1,3)[idx]/scale
    norm=np.empty(len(data.polygons)*3,np.float32)
    data.polygons.foreach_get('normal',norm)
    sizes=np.empty(len(data.polygons),np.int32)
    data.polygons.foreach_get('loop_total',sizes)
    axis=np.repeat(abs(norm.reshape(-1,3)).argmax(axis=1), sizes)
    uv=np.stack([np.where(axis==0,p[:,1],p[:,0]),np.where(axis==2,p[:,1],p[:,2])],axis=1)
    layer=data.uv_layers.new(name='SurfaceUV')
    layer.data.foreach_set('uv',uv.ravel())
    data.uv_layers.active=layer

def flush():
    for key,(verts,faces) in batches.items():
        data=bpy.data.meshes.new(key)
        data.from_pydata(verts,[],faces)
        data.update()
        obj=bpy.data.objects.new(key,data)
        bpy.context.collection.objects.link(obj)
        m,scale=surface[key]
        data.materials.append(m)
        if scale:
            planar(data,scale)
    batches.clear()

def stain_machine(obj):
    m=obj.data.materials[0]
    if m.name not in ['IF_Orange_Enamel','IF_Graphite','IF_Cast_Steel','IF_Machined_Steel']:
        return
    p=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    p.inputs['Metallic'].default_value *= .71 if 'Orange' in m.name else .88
    # Tileable wear in material space, shared between all panels of a finish.
    N=768
    rng=np.random.default_rng(550)
    y,x=np.mgrid[0:N,0:N]
    grit=rng.standard_normal((N,N))*.045
    for _ in range(24):
        freq=rng.integers(1,24,2)
        grit+=.013*np.sin((freq[0]*x+freq[1]*y)*tau/N+u(0,6))
    chip=np.zeros((N,N))
    for _ in range(780):
        a,b=rng.integers(0,N,2)
        k=rng.integers(2,34)
        t=np.arange(k)
        tilt=u(-1,1)
        chip[(b+(t*tilt).astype(int))%N,(a+t)%N]=u(.07,.53)
    rgb=np.array(p.inputs['Base Color'].default_value[:3])
    if 'Orange' in m.name:
        rgb=np.array([.865,.229,.016])
    rgb=rgb*(1+grit[:,:,None])+(np.array([.32,.30,.24])-rgb)*chip[:,:,None]
    im=bpy.data.images.new(m.name+'_patina',width=N,height=N,alpha=False)
    col=np.ones((N,N,4),np.float32)
    col[:,:,:3]=np.clip(rgb,.001,1)**(1/2.2)
    im.pixels.foreach_set(col.ravel())
    im.pack()
    t=m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image=im
    m.node_tree.links.new(t.outputs[0],p.inputs['Base Color'])
    planar(obj.data,1.42)

def machines():
    import machines as kit
    kit.build()
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=next(o for o in bpy.context.scene.objects if o.type=='MESH')
    bpy.ops.object.convert(target='MESH')
    groups=defaultdict(list)
    for o in list(bpy.context.scene.objects):
        groups[o.data.materials[0].name].append(o)
    for name,group in groups.items():
        with bpy.context.temp_override(active_object=group[0],selected_editable_objects=group):
            if len(group)>1:
                bpy.ops.object.join()
        ob=group[0]
        ob.name=name
        ob.data.transform(ob.matrix_world)
        ob.matrix_world.identity()
        stain_machine(ob)

def block(name,x,y,z,w,d,h):
    batch(name,[(x+i*w/2,y+j*d/2,z+k*h/2) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],
          [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

def rod(a,b,r,s,name,sides=6):
    axis=(b-a).normalized()
    x=axis.orthogonal().normalized()
    y=axis.cross(x)
    ring=[x*cos(i*tau/sides)+y*sin(i*tau/sides) for i in range(sides)]
    batch(name,[a+r*q for q in ring]+[b+s*q for q in ring],
          [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]+[tuple(range(sides,2*sides))])

def h(x,y):
    # A gentle stream bends behind a level, elevated factory pad.
    bank=y-.65*sin(.37*x)-.18*cos(x)
    water=max(0,min(1,(bank-3.1)/1.9,(10.6-bank)/2.65))
    dist=max(0,abs(x-3.85)-6.42,abs(y+.43)-2.73)
    rolling=(.14*sin(x*.93)*cos(y*.67)+.085*sin(y*1.7+x*.4)+.034*sin(x*3+y*2.7))
    hill=max(0,y-9)*(.155+.125*cos(x*.23+y*.17)) + max(0,abs(x-2)-10)*.18
    hill*=1-.76*exp(-((x+.05*y)/6.7)**2)*min(1,max(0,(y-16)/8))
    return -.068 + min(1,dist*.85)*rolling -1.02*water + hill*min(1,max(0,(bank-8)/4))

def terrain():
    mat('Highlands',(.4,.4,.4),texture='rocky_terrain_02',scale=14)
    mat('Cliff',(.28,.28,.27),texture='rock_face_03',scale=5)
    mat('Scree',(.18,.16,.13),texture='rock_face_03',scale=1.45)
    mat('Silt',(.21,.17,.13),texture='brown_mud_03',scale=4)
    mat('Pavers',(.3,.3,.3),texture='concrete_floor_02',scale=4.5)
    mat('Seams',(.051,.052,.044))
    mat('Stream',(.027,.185,.217),.18,.27)
    mat('Ripple',(.38,.66,.68),.2,.15)
    for name,col in [('Meadow',(.135,.212,.032)),('Moss',(.075,.137,.025)),('Bracken',(.255,.285,.047)),('Gold',(.48,.39,.09)),
                     ('Twig',(.097,.059,.028)),('Leaf0',(.025,.069,.014)),('Leaf1',(.055,.122,.021)),('Leaf2',(.124,.221,.039)),
                     ('Leaf3',(.225,.318,.053)),('Scarlet',(.62,.061,.019)),('Rust',(.36,.023,.013)),('Ivory',(.9,.77,.45)),('Sun',(.94,.48,.035))]:
        if name=='Twig':
            mat(name,col,texture='bark_brown_02',scale=1.94)
        else:
            mat(name,col,emission=.075 if name.startswith('Leaf') else .035)
    axes=[np.r_[np.arange(-65,-14,1),np.arange(-14,20,.25),np.arange(20,66,1)],
          np.r_[np.arange(-25,-8,1),np.arange(-8,14,.25),np.arange(14,79,1)]]
    xvals,yvals=axes
    for j,y in enumerate(yvals[:-1]):
        for i,x in enumerate(xvals[:-1]):
            nx,ny=xvals[i+1],yvals[j+1]
            vs=[(a,b,h(a,b)) for a,b in [(x,y),(nx,y),(nx,ny),(x,ny)]]
            name='Silt' if (abs(x-3.8)<6.65+.42*sin(x*2) and abs(y+.6)<3.15+.37*cos(x*2)) or vs[0][2]<-.36 else 'Highlands'
            batch(name,vs,[(0,1,2),(0,2,3)])
    block('Seams',4,-.40,-.091,12.6,5.08,.146)
    for i in range(8):
        for j in range(4):
            block('Pavers',-1.6+i*1.6,-2.36+1.30*j,-.079,1.584,1.287,.157)
    batch('Stream',[(-20,2.1,-.493),(20,2.1,-.493),(20,12,-.493),(-20,12,-.493)],[(0,1,2,3)])
    for i in range(1350):
        x,y=u(-23,25),u(3.9,9.3)
        w=u(.032,.42)
        batch('Ripple',[(x,y,-.487),(x+w,y+u(-.02,.02),-.486),(x+w*.59,y+u(.003,.023),-.484)],[(0,1,2)])

def boulder(name,x,y,z,w,d,height,mesa=False,cap=False):
    sides=R.randint(9,15) if mesa else 7
    radii=[u(.78,1.17) for _ in range(sides)]
    phase=u(0,6)
    tilt=u(-.15,.18)
    pts=[]
    levels=[(-.23,1.09),(.18,1.06),(.23,.94),(.53,.97),(.56,1.015),(.88,.9),(.969,.78),(1,.68)] if mesa else [(-.23,.86),(.34,1),(.85,.65),(1,.33)]
    for t,r in levels:
        for j in range(sides):
            a=phase+tau*j/sides
            rad=r*radii[j]*u(.95,1.04)
            pts.append((x+w*(rad*cos(a)+tilt*t),y+d*rad*sin(a),z+height*(t+sin(2*a)*.045+u(-.054,.054))))
    for j in range(len(levels)-1):
        for i in range(sides):
            a,b=j*sides+i,j*sides+(i+1)%sides
            batch(name,[pts[a],pts[b],pts[b+sides],pts[a+sides]],[(0,1,2),(0,2,3)])
    batch('Highlands' if cap else name,pts[-sides:],[tuple(range(sides))])
    if mesa:
        state=R.getstate()
        # Smaller fractured ledges and moss break up the bare crowns.
        for j in range(sides):
            a=Vector(pts[(len(levels)-2)*sides+j])
            b=Vector(pts[(len(levels)-1)*sides+j])
            c=Vector(pts[(len(levels)-2)*sides+(j+1)%sides])
            for k in range(4):
                p=a.lerp(c,u(0,1))+u(.06,.68)*(b-a)
                size=min(1.05,w*u(.05,.155))
                boulder('Scree' if k<2 else 'Highlands',*p,size,size*.94,size*u(.55,1.08))
        R.setstate(state)

def basalt():
    # b_nealie's beach outcrop: collapse the five scan chunks, simplify once and instance.
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets'/'basalt.glb'),import_shading='NORMALS')
    added=[o for o in bpy.data.objects if o not in before]
    rocks=[o for o in added if o.type=='MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in rocks: o.select_set(True)
    ob=rocks[0]
    bpy.context.view_layer.objects.active=ob
    bpy.ops.object.join()
    ob.data.transform(ob.matrix_world.copy())
    ob.parent=None
    ob.matrix_world.identity()
    for o in added:
        if o not in rocks: bpy.data.objects.remove(o,do_unlink=True)
    lo,hi=np.min(ob.bound_box,axis=0),np.max(ob.bound_box,axis=0)
    print('Basalt bounds',lo,hi,flush=True)
    ob.data.transform(__import__('mathutils').Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])))
    dec=ob.modifiers.new('Game mesh','DECIMATE')
    dec.ratio=.041
    bpy.ops.object.modifier_apply(modifier=dec.name)
    ob.name='Basalt · b_nealie'
    for i,(x,y,w,rotation,zscale) in enumerate([(-5.4,1.1,5,.25,1.5),(13,1.5,6,1.1,1.35),
            (1,-5.7,1.77,2.4,.95),(9.5,-4.2,2.2,-.4,1.0),(-3.3,6,4.6,-1.7,1.7),(6.1,9.1,3.8,.15,1.55)]):
        rock=ob if i==0 else ob.copy()
        if i: bpy.context.collection.objects.link(rock)
        rock.rotation_euler=(0,0,rotation)
        rock.location=(x,y,h(x,y)-w*.037)
        f=w/(hi[0]-lo[0])
        rock.scale=(f,f,f*zscale)

def ridge():
    for i in range(25):
        x=-60+i*5.25
        y=u(36,47)+12*exp(-((x-2)/11)**2)
        high=u(9,16)+4*sin(.31*x)-7*exp(-((x-4)/8)**2)
        boulder('Cliff',x,y,-.5,u(6,10),u(5,9),high,True,True)
    # A natural bridge between broken shoulders of the ridge.
    for i in range(19):
        t=i/18
        x=-10+17*t
        z=3.0+8.15*sqrt(max(0,1-(2*t-1)**2))
        boulder('Cliff',x,30+.6*cos(t*5),z-1.22,u(1.3,2.1),2.1,u(1.9,2.5),True,True)
    for x in [-13,-11,6.4,8.5]:
        boulder('Cliff',x,30,0,3.6,4.8,8.9,True,True)
    for side in (-1,1):
        for i in range(13):
            x=3+side*u(14,27)
            y=u(12,30)
            boulder('Cliff',x,y,h(x,y)-1,u(3,6),u(3,7),u(4,11),True,True)
    for _ in range(205):
        x,y=u(-27,29),u(14,32)
        r=u(.34,1.3)
        boulder('Scree',x,y,h(x,y)-r*.3,r,r*.79,r*.89,cap=R.random()<.48)
    for i in range(580):
        x,y=u(-16,22),u(-7,18)
        if abs(x-4)<6.7 and abs(y+.5)<2.78: continue
        r=u(.04,.44)*(1 if y>3.1 else .59)
        boulder('Scree',x,y,h(x,y)-.12*r,r,r*u(.6,1),r*u(.6,1.8))
    for i in range(175):
        x,y=u(-15,21),pick([u(3.3,4.75),u(8.2,10.4)])
        r=u(.11,.84)
        boulder('Scree',x,y,h(x,y)-.09,r,r*.75,r*1.24)


def tree(x,y,size,near=False):
    base=Vector((x,y,h(x,y)-.12))
    mid=base+size*Vector((u(-.066,.066),u(-.065,.065),.29))
    rod(base,mid,size*.054,size*.033,'Twig',9)
    for i in range(7):
        a=i*2.39
        stem=mid+size*(horiz(a)*u(.086,.203)+Z*u(.11,.29))
        rod(mid,stem,size*.035,size*.018,'Twig')
        for k in range(3):
            end=stem+size*(horiz(a+u(-1.35,1.35))*u(.087,.245)+Z*u(.09,.234))
            rod(stem,end,size*.018,size*.006,'Twig',5)
            if near:
                rod(end, end+horiz(a)*.11*size+Z*.089*size,size*.007,size*.002,'Twig',4)
            radius=size*u(.148,.227)
            boulder(pick(['Leaf0','Leaf1','Leaf1']),end.x,end.y,end.z-.04*size,
                    radius*.67,radius*.60,radius*.61)
            for _ in range(345 if near else 84):
                p=u(0,tau)
                r=R.random()**.48
                t=sqrt(1-r*r)
                t*=(-.58 if R.random()<.31 else 1)
                c=end+radius*(horiz(p)*r*1.07+Z*(.72*t+.073+u(-.23,.23)))
                d=horiz(p+u(-.75,1.35))*radius*u(.065,.19)
                q=Vector((-d.y,d.x,d.length*u(.07,1.0)))
                k=min(3,max(0,int(t*2+u(.21,2.4))))
                batch('Leaf'+str(k),[c-d,c-q*.65,c+d+Z*d.length*.33,c+q*.65],[(0,1,2),(0,2,3)])
    for a in range(7):
        rod(base+Z*size*.089,base+horiz(a)*size*.109,size*.039,.013,'Twig',5)

def planting():
    for x,y,size in [(-6.3,-1.7,7.6),(13.65,2.7,8.5),(-8.1,7.9,6.4),(12,11,5.1),(-3.8,11.8,5.6),(5,14,4.0)]:
        tree(x,y,size,True)
    for i in range(27):
        x=u(-23,27)
        tree(x,u(14,32),u(1.7,3.2) if -6<x<6 else u(2.6,6.2))
    for _ in range(14750):
        x,y=u(-9,15),u(-10,6)
        if abs(x-4)<6.57 and abs(y+.4)<2.78 or h(x,y)<-.42: continue
        band=sin(x*1.7+y*.8)+cos(y*2.6-x*1.4)
        if u(-1.95,.4)>band: continue
        base=Vector((x,y,h(x,y)-.032))
        length=u(.083,.30)*(1+band*.18)
        for i in range(7):
            a=u(0,tau)
            root=base+horiz(a)*u(.01,.105)
            blade=length*u(.46,1.23)
            up=Z*blade
            s=horiz(a+1.57)*u(.006,.019)
            bend=(horiz(a)*u(.25,1)+Vector((.29,0,0)))*blade
            mid=root+up*.58+bend*.23
            col=pick(['Moss','Bracken','Bracken','Meadow','Meadow','Gold'])
            batch(col,[root-s,root+s,mid+s*.64,mid-s*.64,root+up+bend*.7],[(0,1,2,3),(3,2,4)])
        if u(0,1)<.088:
            top=base+Z*length*1.52
            rod(base,top,.005,.003,'Moss',3)
            for a in range(5):
                d=horiz(a*tau/5)*u(.029,.053)
                p=Vector((-d.y,d.x,.01))
                batch('Ivory',[top,top+d*.75-p*.4,top+1.2*d+Z*.017,top+d*.75+p*.4],[(0,1,2,3)])
            batch('Sun',[top+Z*.006+horiz(i*1.257)*.015 for i in range(5)],[(0,1,2,3,4)])
    for x,y in [(-3,-2.86),(-2.2,-4.7),(.75,-5.24),(8.2,-4.6),(9,-5.15),(11.3,-2.6),(6.1,-7.72),(-3.5,2.72),(10.75,3.54),(1.2,3.8)]:
        root=Vector((x,y,h(x,y)-.06))
        for i in range(16):
            d=horiz(i*2.4)
            s=Vector((-d.y,d.x,0))*u(.043,.106)
            l=u(.34,.89)
            mid=root+Z*l*.52+d*u(.07,.38)
            tip=root+d*u(.11,.68)+Z*l
            batch(pick(['Scarlet','Rust']),[root,mid+s,mid+Z*.04,mid-s,tip],[(0,1,2),(0,2,3),(3,2,4),(2,1,4)])
            rod(root,mid+Z*.041,.007,.003,'Gold',3)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    machines()
    terrain()
    ridge()
    planting()
    flush()
    basalt()
    import horizon
    horizon.build()
    print('Complete meshes',len([o for o in bpy.context.scene.objects if o.type=='MESH']),flush=True)
