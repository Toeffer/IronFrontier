"""Procedural distant sky and airless satellite, shared through KHR_materials_unlit."""
from math import sin, cos
import bpy
import numpy as np

def field(n, rng, sx, sy):
    height,width=n
    grid=rng.standard_normal((sy+1,sx+1)).astype('f')
    x=np.arange(width,dtype='f') * (sx/width)
    y=np.arange(height,dtype='f') * (sy/height)
    a=x.astype(int)
    b=y.astype(int)
    x=x-a
    y=y-b
    x=x*x*(3-2*x)
    y=(y*y*(3-2*y))[:,None]
    inter=grid[:,a]*(1-x)+grid[:,a+1]*x
    return (inter[b]*(1-y)+inter[b+1]*y).astype('f')

def build():
    W,H=3072,768
    rng=np.random.default_rng(42)
    x=np.linspace(-1.85,1.85,W,dtype='f')[None,:]
    z=np.linspace(-.11,.815,H,dtype='f')[:,None]
    t=np.clip((z-.018)*1.74,0,1)**.79
    color=np.array([.88,.925,.975],dtype='f')*(1-t[...,None])+np.array([.235,.56,.864],dtype='f')*t[...,None]
    color=np.broadcast_to(color,(H,W,3)).copy()
    cloud=sum(a*field((H,W),rng,16*2**i,9*2**i) for i,a in enumerate((.59,.34,.23,.14,.08,.048,.03)))
    # Place the moon above the shoulder of the arch, with a bright western crescent.
    a,b=(x-.065)/.096,(z-.256)/.098
    radius=a*a+b*b
    mu=np.sqrt(np.clip(1-radius,0,1))
    sun=np.clip(-a*.8+b*.49+mu*.13,0,1)
    clouds=field((H,W),rng,195,188)*.045+cloud*.063
    strength=np.clip((.09+.78*sun+.38*(1-mu)**3+clouds)*np.clip((1-radius)*90,0,1),0,1)
    color=color*(1-strength[...,None])+np.array([.98,.974,.96])*strength[...,None]
    fog=np.clip((cloud-.27)*1.72,0,1)*np.clip((z-.045)*11,0,1)
    color=color*(1-fog[...,None])+np.array([.984,.963,.937])*fog[...,None]
    tex=bpy.data.images.new('Cirrus',width=W,height=H,alpha=False)
    buf=np.ones((H,W,4),np.float32)
    buf[:,:,:3]=color
    tex.pixels.foreach_set(buf.ravel())
    tex.pack()
    m=bpy.data.materials.new('Atmosphere')
    m.use_nodes=True
    nodes=m.node_tree.nodes
    t=nodes.new('ShaderNodeTexImage')
    t.image=tex
    output=next(n for n in nodes if n.type=='OUTPUT_MATERIAL')
    m.node_tree.links.new(t.outputs['Color'],output.inputs[0])
    verts,uv,faces=[],[],[]
    for i in range(129):
        angle=i/128*3.7-1.85
        for j in (0,1):
            verts.append((125*sin(angle),125*cos(angle),125*(.925*j-.11)))
            uv.append((i/128,j))
        if i: faces.append((2*i-2,2*i,2*i+1,2*i-1))
    mesh=bpy.data.meshes.new('Atmosphere')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    layer=mesh.uv_layers.new(name='Sky')
    for loop in mesh.loops:
        layer.data[loop.index].uv=uv[loop.vertex_index]
    obj=bpy.data.objects.new('Atmosphere',mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(m)
