"""Procedural, exportable industrial machinery for the Iron Frontier design pilot."""

import math
import random

import bpy
from mathutils import Vector


X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))
M = {}
RNG = random.Random(42)
FIXINGS = {}


def material(key, color, metallic=0.0, roughness=0.5, emission=0.0):
    mat = bpy.data.materials.new('IF_' + key)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*color, 1)
        bsdf.inputs['Emission Strength'].default_value = emission
    M[key] = mat


def materials():
    material('Orange_Enamel', (.52, .121, .025), .58, .36)
    material('Orange_Dark', (.30, .055, .012), .65, .42)
    material('Graphite', (.055, .065, .075), .63, .42)
    material('Cast_Steel', (.16, .18, .19), .84, .37)
    material('Machined_Steel', (.34, .38, .41), .92, .28)
    material('Chrome', (.62, .68, .71), .95, .19)
    material('Black_Iron', (.018, .022, .025), .68, .56)
    material('Rubber', (.018, .021, .023), 0.06, .78)
    material('Safety_Yellow', (.8, .39, .012), .32, .40)
    material('Lettering', (.71, .72, .67), .12, .55)
    material('Cyan', (.014, .64, .88), .18, .24, 4.1)
    material('Glass_Cyan', (.028, .21, .29), .35, .23, .6)
    material('Furnace_Red', (.67, .047, .003), .23, .55, 2.2)
    material('Furnace_Orange', (1, .19, .005), .12, .36, 3.2)
    material('Furnace_Yellow', (1, .57, .025), .13, .33, 4.8)
    material('Furnace_Ember', (.48, .035, .003), .23, .62, .85)
    material('Refractory_Brick', (.082, .026, .012), .12, .86)
    material('Molten_Crust', (.19, .032, .008), .45, .55)
    material('Ore_Rock', (.105, .093, .082), .14, .8)
    material('Ore_Slate', (.19, .21, .23), .20, .74)
    material('Ore_Crystal', (.027, .27, .49), .45, .27)
    material('Ore_Crystal_Light', (.092, .49, .72), .42, .25, .15)


def mesh(name, verts, faces, mat, bevel=0, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(v) for v in verts], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(M[mat])
    if smooth:
        for polygon in data.polygons:
            polygon.use_smooth = len(polygon.vertices) == 4
    if bevel:
        mod = obj.modifiers.new('Machined edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 1 if bevel <= .012 else 2
        mod.limit_method = 'ANGLE'
    return obj


def axis_frame(axis):
    w = Vector(axis).normalized()
    reference = Y if abs(w.dot(Z)) > .9 else Z
    u = reference.cross(w).normalized()
    return u, w.cross(u).normalized(), w


def box(name, center, size, mat='Graphite', bevel=.025, axes=(X, Y, Z)):
    c = Vector(center)
    u, v, w = [Vector(a) for a in axes]
    u *= size[0] / 2
    v *= size[1] / 2
    w *= size[2] / 2
    verts = [c + a*u + b*v + d*w for d in (-1, 1)
             for a, b in ((-1,-1), (1,-1), (1,1), (-1,1))]
    faces = [(3,2,1,0),(4,5,6,7),(0,1,5,4),
             (1,2,6,5),(2,3,7,6),(3,0,4,7)]
    if u.cross(v).dot(w) < 0:
        faces = [tuple(reversed(f)) for f in faces]
    return mesh(name, verts, faces, mat, bevel)


def cutrect(width, height, cut):
    w, h = width / 2, height / 2
    return [(-w + cut,-h), (w-cut,-h), (w,-h+cut), (w,h-cut),
            (w-cut,h), (-w+cut,h), (-w,h-cut), (-w,-h+cut)]


def plate(name, center, points, depth, mat, u=X, v=Z, bevel=.015):
    c, u, v = Vector(center), Vector(u), Vector(v)
    n = u.cross(v).normalized()
    area = sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(points,points[1:]+points[:1]))
    if area < 0:
        points = list(reversed(points))
    count = len(points)
    verts = [c+a*u+b*v+d*n for d in (-depth/2, depth/2) for a,b in points]
    faces = [tuple(reversed(range(count))), tuple(range(count, 2*count))]
    faces.extend((i, (i+1)%count, (i+1)%count+count, i+count) for i in range(count))
    return mesh(name, verts, faces, mat, bevel)


def ring(name, center, outer, inner, depth, mat, u=X, v=Z, bevel=.017):
    c, u, v = Vector(center), Vector(u), Vector(v)
    n = u.cross(v).normalized()
    count = len(outer)
    verts = [c+a*u+b*v+d*n for d in (-depth/2,depth/2)
             for outline in (outer,inner) for a,b in outline]
    faces = []
    for i in range(count):
        j = (i+1)%count
        faces.extend([(i,j,j+2*count,i+2*count),
                      (i+count,i+3*count,j+3*count,j+count),
                      (i,i+count,j+count,j),
                      (i+2*count,j+2*count,j+3*count,i+3*count)])
    return mesh(name, verts, faces, mat, bevel)


def beam(name, a, b, width, depth, mat, bevel=.025):
    a, b = Vector(a), Vector(b)
    axes = axis_frame(b-a)
    return box(name, (a+b)/2, (width, depth, (b-a).length), mat, bevel, axes)


def cylinder_data(a, b, r1, r2, sides):
    a, b = Vector(a), Vector(b)
    u, v, _ = axis_frame(b-a)
    verts = [c + r*(u*math.cos(2*math.pi*i/sides) + v*math.sin(2*math.pi*i/sides))
             for c,r in ((a,r1),(b,r2)) for i in range(sides)]
    faces = [tuple(reversed(range(sides))), tuple(range(sides,2*sides))]
    faces.extend((i, (i+1)%sides, (i+1)%sides+sides, i+sides) for i in range(sides))
    return verts, faces


def cyl(name, a, b, radius, mat, radius2=None, sides=24, bevel=.008):
    verts, faces = cylinder_data(a,b,radius,radius if radius2 is None else radius2,sides)
    return mesh(name, verts, faces, mat, bevel, smooth=sides >= 16)


def bolt(center, normal, size=.032, mat='Machined_Steel'):
    c, n = Vector(center), Vector(normal).normalized()
    verts, faces = cylinder_data(c-n*.003,c+n*.018,size,size*.84,6)
    master_verts, master_faces = FIXINGS.setdefault(mat, ([],[]))
    offset = len(master_verts)
    master_verts.extend(verts)
    master_faces.extend(tuple(offset + i for i in f) for f in faces)


def panel_bolts(c, width, height, u=X, v=Z, normal=None, count=3, size=.026):
    c, u, v = Vector(c), Vector(u), Vector(v)
    n = u.cross(v) if normal is None else Vector(normal)
    for sign in (-1,1):
        for i in range(count):
            bolt(c+u*((width-.16)*(i/(count-1)-.5))+v*sign*(height/2-.085), n, size)


def label(text, center, size=.09, u=X, v=Z):
    from mathutils import Matrix
    data = bpy.data.curves.new(text, type='FONT')
    data.body = text
    data.align_x = 'CENTER'
    data.align_y = 'CENTER'
    data.size = size
    data.space_character = 1.15
    data.resolution_u = 4
    obj = bpy.data.objects.new(text, data)
    bpy.context.collection.objects.link(obj)
    obj.location = center
    u, v = Vector(u), Vector(v)
    obj.rotation_euler = Matrix((u,v,u.cross(v))).transposed().to_euler()
    data.materials.append(M['Lettering'])
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)


def light_strip(name, center, width=.43, height=.1, u=X, v=Z):
    c, u, v = Vector(center), Vector(u), Vector(v)
    n = u.cross(v)
    plate(name+' bezel', c, cutrect(width+.12,height+.095,.035), .08, 'Cast_Steel',u,v)
    plate(name+' recess', c+n*.049, cutrect(width+.035,height+.025,.018), .025, 'Black_Iron',u,v,.005)
    plate(name+' lens', c+n*.063, cutrect(width,height,.018), .014, 'Cyan',u,v,.003)


def vent(name, center, width, height, u=X, v=Z, hot=False, rows=6):
    c, u, v = Vector(center),Vector(u),Vector(v)
    n = u.cross(v)
    plate(name+' cavity', c, cutrect(width,height,.08), .08,'Black_Iron',u,v,.009)
    ring(name+' trim', c+n*.04, cutrect(width+.07,height+.07,.08),
         cutrect(width-.12,height-.12,.04),.11,'Cast_Steel',u,v,.009)
    for i in range(rows):
        b = -height/2+.1+(height-.2)*i/max(1,rows-1)
        if hot:
            box(name+' refractory glow',c+v*b-n*.015,(width-.17,.04,.055),
                'Furnace_Orange',.006,(u,n,v))
        bevel_normal = (v*.23+n).normalized()
        blade_up = bevel_normal.cross(u)
        box(name+' louvre', c + v*b+n*.065,(width-.18,.10,.043),
            'Graphite' if i%2 else 'Cast_Steel',.008,(u,bevel_normal,blade_up))
    panel_bolts(c+n*.105,width+.035,height+.04,u,v,count=2,size=.021)


def clip_polygon(poly, threshold, keep_above):
    result = []
    for a,b in zip(poly, poly[1:]+poly[:1]):
        va, vb = a[0]+a[1]-threshold, b[0]+b[1]-threshold
        ina, inb = (va >= 0, vb >= 0) if keep_above else (va <= 0, vb <= 0)
        if ina:
            result.append(a)
        if ina != inb:
            t = va/(va-vb)
            result.append((a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])))
    return result


def warning(c, width, height, u=X, v=Z, stripe=.13):
    c,u,v = Vector(c),Vector(u),Vector(v)
    n = u.cross(v)
    p = cutrect(width,height,.025)
    plate('Hazard backing',c,p,.013,'Black_Iron',u,v,.002)
    limit = (width+height)/2
    t = -limit
    while t < limit:
        clipped = clip_polygon(clip_polygon(p,t,True),t+stripe,False)
        if len(clipped) >= 3:
            mesh('Safety stripe',[c+a*u+b*v+n*.0075 for a,b in clipped],
                 [tuple(range(len(clipped)))],'Safety_Yellow')
        t += 2*stripe


def tapered_base(name, x, y, width, depth, h=.34):
    verts = []
    for z,scale in ((.035,1),(.1,1),(h,.83)):
        verts.extend((x+a,y+b,z) for a,b in cutrect(width*scale,depth*scale,.09))
    faces = [tuple(reversed(range(8))),tuple(range(16,24))]
    for j in (0,8):
        faces.extend((j+i,j+(i+1)%8,j+(i+1)%8+8,j+i+8) for i in range(8))
    mesh(name+' cast footing',verts,faces,'Cast_Steel',.018)
    box(name+' foundation collar',(x,y,h+.065),(width*.79,depth*.79,.135),'Orange_Enamel',.025)
    light_strip(name+' floor light',(x,y-depth/2-.008,.155),width*.40,.065)
    for a in (-1,1):
        for b in (-1,1):
            bolt((x+a*width*.34,y+b*depth*.34,h+.137),Z,.037)


def hose(name, points, radius, mat='Rubber', rib=False):
    # Interpolate Catmull-Rom spans and construct circular sections along the route.
    p = [Vector(x) for x in points]
    extended = [p[0],*p,p[-1]]
    samples = []
    for i in range(len(p)-1):
        a,b,c,d = extended[i:i+4]
        for j in range(8):
            t = j/8
            samples.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
    samples.append(p[-1])
    sides = 10
    verts = []
    u = None
    for i, center in enumerate(samples):
        direction = (samples[min(i+1,len(samples)-1)]-samples[max(0,i-1)]).normalized()
        if u is None:
            u,v,_ = axis_frame(direction)
        else:
            u = (u-direction*u.dot(direction)).normalized()
            v = direction.cross(u).normalized()
        r = radius*(1.13 if rib and i%2 == 0 else 1.0)
        verts.extend(center+r*(u*math.cos(2*math.pi*j/sides)+v*math.sin(2*math.pi*j/sides)) for j in range(sides))
    faces = [tuple(reversed(range(sides))),tuple(range(len(verts)-sides,len(verts)))]
    for k in range(len(samples)-1):
        faces.extend((k*sides+j,k*sides+(j+1)%sides,(k+1)*sides+(j+1)%sides,(k+1)*sides+j) for j in range(sides))
    mesh(name,verts,faces,mat,smooth=True)
    for a,b in ((p[0],p[1]),(p[-1],p[-2])):
        forward = (b-a).normalized()
        cyl(name+' union',a,a+forward*radius*2.7,radius*1.43,'Machined_Steel',sides=12,bevel=.004)


def hydraulic(name, bottom, top, radius=.14):
    a,b = Vector(bottom),Vector(top)
    d = (b-a).normalized()
    length = (b-a).length
    cyl(name+' chromed piston',a+d*.07,b-d*.08,radius*.61,'Chrome',sides=24)
    cyl(name+' barrel',a+d*.14,a+d*length*.58,radius,'Orange_Enamel')
    for dist in (.15,length*.58-.04):
        cyl(name+' barrel cap',a+d*dist,a+d*(dist+.08),radius*1.1,'Machined_Steel')
    for c in (a,b):
        cyl(name+' bearing',c-X*radius,c+X*radius,radius*1.15,'Graphite')
        cyl(name+' pin',c-X*(radius+.025),c+X*(radius+.025),radius*.5,'Machined_Steel',sides=16)


def rail_platform(name, x1,x2,y,z, depth=.42):
    x = (x1+x2)/2
    box(name+' grating',(x,y,z),(x2-x1,depth,.12),'Graphite',.02)
    box(name+' fascia',(x,y-depth/2,z),(x2-x1,.11,.14),'Cast_Steel',.02)
    for i in range(round((x2-x1)/.13)+1):
        xx = x1+.04+i*.12
        if xx < x2-.02:
            box(name+' tread section',(xx,y,z+.064),(.075,depth-.08,.018),'Machined_Steel',.005)
    for t in (0,.5,1):
        xx = x1+.045+(x2-x1-.09)*t
        cyl(name+' upright',(xx,y-depth/2,z+.065),(xx,y-depth/2,z+.46),.023,'Safety_Yellow',sides=10,bevel=.003)
        bolt((xx,y-depth/2,z+.074),Z,.034)
    for zz in (z+.25,z+.46):
        cyl(name+' horizontal guard',(x1+.04,y-depth/2,zz),(x2-.04,y-depth/2,zz),.023,'Safety_Yellow',sides=10,bevel=.003)
        for xx in (x1+.045,x2-.045):
            cyl(name+' end guard',(xx,y-depth/2,zz),(xx,y+depth/2,zz),.022,'Safety_Yellow',sides=10,bevel=.003)
    for xx in (x1+.13,x2-.13):
        beam(name+' cantilever brace',(xx,y-depth/2,z-.05),(xx,y+depth/2,z-.47),.09,.12,'Cast_Steel',.009)
    light_strip(name+' landing light',(x,y-depth/2-.061,z-.035),min(.45,x2-x1-.12),.065)


def cabinet(name, c, width=.59, height=.77, u=X, v=Z):
    c,u,v = Vector(c),Vector(u),Vector(v)
    n = u.cross(v)
    plate(name+' case',c,cutrect(width,height,.065),.16,'Graphite',u,v,.022)
    plate(name+' service panel',c+n*.091,cutrect(width-.1,height-.11,.037),.035,'Cast_Steel',u,v,.007)
    panel_bolts(c+n*.11,width-.05,height-.07,u,v,count=2,size=.022)
    plate(name+' latch',c+u*(width*.31)+n*.116,cutrect(.055,.15,.015),.02,'Black_Iron',u,v,.005)
    label('SERVICE',c+v*.14+n*.115,.045,u,v)
    light_strip(name+' status',c+v*(height*.31)+n*.115,width*.31,.030,u,v)


def antenna(x,y,z,height):
    cyl('Antenna foot',(x,y,z),(x,y,z+.10),.095,'Cast_Steel',sides=12)
    cyl('Antenna mast',(x,y,z+.10),(x,y,z+height),.026,'Graphite',sides=12,bevel=.003)
    for h in (.18,.44):
        if h < height-.08:
            cyl('Mast collar',(x,y,z+h),(x,y,z+h+.065),.046,'Machined_Steel',sides=12)
    cyl('Mast safety tip',(x,y,z+height-.10),(x,y,z+height+.02),.034,'Orange_Enamel',sides=12)


def chimney(x,y,z,h,r):
    for lo,hi,rad,mat in ((0,.12,r*1.23,'Cast_Steel'),(.12,h,r,'Graphite'),
                          (.20,.30,r*1.08,'Orange_Enamel'),(h-.28,h-.225,r*1.04,'Cyan'),
                          (h-.19,h-.12,r*1.1,'Machined_Steel'),(h-.09,h+.01,r*1.17,'Cast_Steel')):
        cyl('Exhaust stack',(x,y,z+lo),(x,y,z+hi),rad,mat,sides=28)
    cyl('Open flue',(x,y,z+h+.011),(x,y,z+h+.02),r*.81,'Black_Iron',sides=28,bevel=0)
    for i in range(8):
        t = i*math.tau/8
        bolt((x+r*1.04*math.cos(t),y+r*1.04*math.sin(t),z+.29),(math.cos(t),math.sin(t),0),.024)


def rock(center, size, crystal=False):
    c = Vector(center)
    sides = RNG.choice((5,6,7))
    sx,sy,sz = size
    verts = []
    offset = RNG.uniform(0,math.tau)
    for height,scale in ((0,.70),(.46,1),(.90,.70)):
        for i in range(sides):
            angle = offset+i*math.tau/sides
            verts.append(c+Vector((math.cos(angle)*sx*scale*RNG.uniform(.81,1.14),
                                   math.sin(angle)*sy*scale*RNG.uniform(.81,1.14),
                                   sz*(height+RNG.uniform(-.07,.07)))))
    verts.append(c+Vector((sx*.15,sy*.10,sz)))
    faces = [tuple(reversed(range(sides)))]
    for j in (0,sides):
        for i in range(sides):
            ni=(i+1)%sides
            faces.extend(((j+i,j+ni,j+ni+sides),(j+i,j+ni+sides,j+i+sides)))
    faces.extend((2*sides+i,2*sides+(i+1)%sides,3*sides) for i in range(sides))
    mat = RNG.choice(('Ore_Crystal','Ore_Crystal_Light')) if crystal else RNG.choice(('Ore_Slate','Ore_Rock','Ore_Rock'))
    return mesh('Crystalline ore' if crystal else 'Run of mine ore',verts,faces,mat)


def ore_cluster(center, radius, crystal=True):
    """Keep the protruding mineral crystal's root inside its host rock."""
    c=Vector(center)
    rock(c,(radius,radius*.81,radius*.94))
    if not crystal:
        return
    for i in range(1 if radius < .13 else 2):
        r=radius*RNG.uniform(.25,.36)
        a=c+Vector((RNG.uniform(-.24,.24)*radius,RNG.uniform(-.24,.24)*radius,radius*.21))
        direction=Vector((RNG.uniform(-.35,.35),RNG.uniform(-.35,.35),1)).normalized()
        b=a+direction*radius*RNG.uniform(.69,1.08)
        verts,faces=cylinder_data(a,b,r,r*.79,6)
        top=b+direction*r*.72
        verts.append(top)
        faces.pop(1)
        faces.extend((6+j,6+(j+1)%6,12) for j in range(6))
        crystal_obj=mesh('Embedded mineral prism',verts,faces,'Ore_Crystal')
        crystal_obj.data.materials.append(M['Ore_Crystal_Light'])
        for polygon in crystal_obj.data.polygons:
            if polygon.index%4 == 2:
                polygon.material_index=1


def miner_left_service():
    """Service-side coolant valve bank, pipework and bolted armored skin."""
    u=-Y
    n=-X
    c=Vector((-1.503,.66,2.21))
    plate('Miner service side armored hatch',c,cutrect(1.46,1.14,.12),.11,'Orange_Enamel',u,Z,.018)
    plate('Miner side hatch recessed steel panel',c+n*.071,cutrect(1.25,.95,.09),.055,'Graphite',u,Z,.012)
    vent('Miner side extraction louvres',c+n*.108+Z*.13,1.09,.59,u,Z,False,6)
    panel_bolts(c+n*.068,1.40,1.07,u,Z,count=4,size=.031)
    plate('Miner side identification',c+n*.110-Z*.36,cutrect(.74,.13,.025),.018,'Black_Iron',u,Z,.005)
    label('PUMP / FILTER',c+n*.121-Z*.36,.075,u,Z)
    # Large return and supply elbows, fully connected at the flange ends.
    for y,z,r in ((-.31,2.68,.083),(.00,2.83,.069)):
        points=[(-1.59,y,z),(-1.72,y,z+.03),(-1.80,y+.15,z+.21),
                (-1.80,y+.38,z+.25),(-1.79,y+.65,z+.20),
                (-1.73,y+.78,z+.09),(-1.63,y+.81,z+.04)]
        for xx,yy,zz in (points[0],points[-1]):
            cyl('Hydraulic side welded flange',(-1.43,yy,zz),(xx-.018,yy,zz),r*1.72,'Cast_Steel',sides=16)
            cyl('Hydraulic orange adapter',(xx-.018,yy,zz),(xx-.064,yy,zz),r*1.3,'Orange_Enamel',sides=16)
            for i in range(4):
                t=i*math.tau/4
                bolt((xx-.021,yy+r*1.33*math.cos(t),zz+r*1.33*math.sin(t)),n,.019)
        # A compact retaining band on each straight hose span.
        hose('Shielded hydraulic return',points,r,'Rubber',True)
        p=Vector(points[3]); d=(Vector(points[4])-Vector(points[2])).normalized()
        cyl('Retaining clamp',p-d*.042,p+d*.042,r*1.22,'Machined_Steel',sides=16,bevel=.004)
        beam('Clamp mounting bracket',(p.x+.035,p.y,p.z-.055),(-1.48,p.y,p.z-.055),.10,.06,'Cast_Steel',.008)
    # Low pressure circuit and a bolted removable inspection cover.
    cc=Vector((-1.515,-.32,1.25))
    plate('Miner pump inspection cover',cc,cutrect(.57,.84,.075),.15,'Cast_Steel',u,Z,.02)
    ring('Miner pump housing face',cc+n*.087,cutrect(.45,.70,.065),cutrect(.36,.57,.055),.035,'Graphite',u,Z,.009)
    panel_bolts(cc+n*.078,.54,.79,u,Z,count=2,size=.024)
    for z in (1.11,1.28,1.45):
        cyl('Miner pump casing boss',(-1.58,-.32,z),(-1.64,-.32,z),.086,'Machined_Steel',sides=12,bevel=.006)
        bolt((-1.645,-.32,z),n,.047,'Graphite')
    hose('Miner pump transfer tube',[(-1.58,-.32,1.65),(-1.72,-.32,1.78),(-1.73,-.30,1.96),
         (-1.72,-.28,2.25),(-1.64,-.26,2.36)],.043,'Machined_Steel')
    plate('Miner lower skid marking panel',(-1.50,.27,.68),cutrect(.91,.23,.03),.105,'Cast_Steel',u,Z,.008)
    warning((-1.561,.27,.68),.85,.18,u,Z,stripe=.105)


def gantry_skin(x):
    """Raised reinforcing skins sit on both visible faces of the angled girder."""
    a,b=Vector((x,-1.19,1.37)),Vector((x,-.38,3.67))
    u,v,w=axis_frame(b-a)
    c=(a+b)/2
    for normal,across,width,offset in ((-v,u,.28,.249),(-u,-v,.35,.19),(u,v,.35,.19)):
        p=c+normal*offset
        plate('Gantry bolted wear plate',p,cutrect(width,1.91,.067),.038,'Graphite',across,w,.01)
        for f in (-1,1):
            box('Gantry reinforcement ridge',p+across*f*(width/2-.039)+normal*.034,
                (.044,.037,1.74),'Machined_Steel',.007,(across,normal,w))
        for f in (-.79,-.41,0,.41,.79):
            for sign in (-1,1):
                bolt(p+w*f+across*sign*(width/2-.048)+normal*.058,normal,.027)
        plate('Gantry service marker',p+w*.04+normal*.028,cutrect(width*.64,.30,.037),.020,
              'Orange_Enamel',across,w,.008)
        label('01',p+normal*.045+w*.04,.085,across,w)


def drill():
    top = Vector((-.59,-.60,3.55))
    bottom = Vector((-.59,-1.85,.16))
    direction = (top-bottom).normalized()
    u,v,_ = axis_frame(direction)
    def at(t):
        return bottom+direction*t
    cyl('Drill core',at(0),at(1.48),.035,'Machined_Steel',radius2=.37,sides=28)
    cyl('Drill main shank',at(.88),at(1.78),.30,'Cast_Steel',sides=32)
    # A true tapered screw flight with thickness and two radial edges.
    verts,faces = [],[]
    steps = 190
    for i in range(steps+1):
        f = i/steps
        t = f*1.57
        a = f*math.tau*4.05
        d = u*math.cos(a)+v*math.sin(a)
        radius = .045+.39*min(1,f*1.85)
        inner = max(.035,.67*radius)
        verts.extend((at(t)+d*inner-direction*.022,at(t)+d*radius-direction*.022,
                      at(t)+d*radius+direction*.022,at(t)+d*inner+direction*.022))
    for i in range(steps):
        k=i*4
        for j in range(4):
            faces.append((k+j,k+(j+1)%4,k+4+(j+1)%4,k+4+j))
    faces.extend([(3,2,1,0),tuple(range(steps*4,steps*4+4))])
    mesh('Helical cutting flight',verts,faces,'Machined_Steel',.006)
    for t1,t2,r,mat in ((1.48,1.66,.48,'Cast_Steel'),(1.66,1.73,.47,'Cyan'),
                        (1.73,1.85,.51,'Machined_Steel'),(1.85,2.4,.51,'Graphite'),
                        (2.40,2.55,.56,'Orange_Enamel'),(2.55,2.78,.53,'Graphite'),
                        (2.78,2.88,.55,'Orange_Enamel'),(2.88,3.49,.33,'Chrome')):
        cyl('Drill rotary coupling',at(t1),at(t2),r,mat,sides=32)
    for i in range(12):
        a=i*math.tau/12
        radial = u*math.cos(a)+v*math.sin(a)
        tangent = direction.cross(radial)
        box('Motor stator armor',at(2.12)+radial*.5,(.16,.11,.43),'Cast_Steel',.016,(tangent,radial,direction))
        bolt(at(2.27)+radial*.565,radial,.036)
        bolt(at(1.775)+radial*.515,radial,.026)
    for s in (-1,1):
        x = -.59+s*.55
        hydraulic('Drill feed ram',(x,-1.52,1.25),(x,-.74,3.48),.145)
        hose('Hydraulic return',[(x,-.71,3.40),(x+s*.2,-.44,3.65),
             (x+s*.27,.14,3.44),(x+s*.18,.28,2.88)],.037,rib=True)


def miner():
    # Compact processing plant with an open, load-bearing drilling gantry.
    box('Miner chassis',(0,.30,.34),(3.42,2.87,.42),'Graphite',.07)
    for x,y in ((-1.42,-1.36),(.46,-1.36),(-1.36,1.25),(1.36,1.25),(1.40,-.31)):
        tapered_base('Miner',x,y,.78,.85)
    profile = [(-.72,.52),(1.71,.52),(1.71,2.95),(1.38,3.63),(.40,3.85),(-.28,3.63),(-.72,2.89)]
    plate('Miner main casting',(0,0,0),profile,2.90,'Graphite',Y,Z,.055)
    for x in (-1.35,1.35):
        plate('Miner side armor',(x,0,0),[(-.77,2.44),(-.15,3.66),(.43,3.91),(1.39,3.67),(1.72,3.0),(1.72,2.72),(1.45,2.72),
              (1.19,3.36),(.44,3.64),(.07,3.40),(-.43,2.44)],.24,'Orange_Enamel',Y,Z,.025)
        cabinet('Miner maintenance',(x*1.1,.94,1.13),.71,.92,Y if x > 0 else -Y,Z)
    # Front service face and fan banks behind the drilling bridge.
    plate('Miner control housing',(1.03,-.784,2.53),cutrect(.91,1.07,.12),.15,'Orange_Enamel')
    vent('Miner heat exchanger',(1.03,-.884,2.58),.74,.65,rows=6)
    light_strip('Miner control status',(1.03,-.902,2.11),.50,.075)
    cabinet('Miner service door',(1.02,-.81,1.11),.65,.83)
    # Pylon feet, angled truss arms and head carriage.
    for x in (-1.42,.46):
        beam('Drill gantry column',(x,-1.36,.40),(x,-1.19,1.37),.39,.38,'Graphite',.045)
        beam('Drill gantry girder',(x,-1.19,1.37),(x,-.38,3.67),.36,.48,'Cast_Steel',.045)
        beam('Drill girder inset',(x,-1.30,1.42),(x,-.49,3.62),.19,.065,'Graphite',.015)
        gantry_skin(x)
        warning((x,-1.57,.82),.30,.62,stripe=.105)
        hydraulic('Gantry stabilizer',(x,-1.30,1.02),(x,-.64,3.21),.12)
        plate('Gantry hub flank',(x,-.51,3.42),cutrect(.49,.69,.10),.28,'Orange_Enamel',Y,Z,.03)
        cyl('Gantry rotary axle',(x-.24,-.51,3.42),(x+.24,-.51,3.42),.30,'Cast_Steel')
        cyl('Gantry bearing cap',(x+.24,-.51,3.42),(x+.27,-.51,3.42),.20,'Machined_Steel')
        for z,y in ((1.48,-1.33),(2.01,-1.14),(2.48,-.98),(2.96,-.82),(3.36,-.67)):
            bolt((x+.187,y,z),X,.041)
            bolt((x-.187,y,z),-X,.041)
    box('Miner crosshead',(-.49,-.54,3.57),(2.22,.69,.63),'Graphite',.065)
    plate('Miner crosshead front',(-.49,-.934,3.57),cutrect(1.97,.49,.09),.12,'Cast_Steel')
    light_strip('Drill headlamp',(-.49,-1.003,3.56),.81,.12)
    panel_bolts((-.49,-1.002,3.57),1.9,.45,count=5,size=.032)
    box('Drill gearbox',(-.52,-.30,4.0),(1.56,1.14,.70),'Graphite',.15)
    plate('Drill gearbox face',(-.52,-.88,4.02),cutrect(1.49,.63,.1),.115,'Orange_Enamel')
    vent('Drill gearbox intake',(-.52,-.954,4.02),1.15,.42,rows=4)
    for x in (-1.10,.06):
        bolt((x,-.951,4.25),-Y,.03)
        bolt((x,-.951,3.79),-Y,.03)
    drill()
    # Ore discharge on the east wall, aligned to the connecting conveyor.
    out = (1.49,-.55,1.32)
    plate('Discharge extension',out,cutrect(1.21,.94,.13),.25,'Black_Iron',Y,Z)
    ring('Discharge collar',(1.65,-.55,1.32),cutrect(1.34,1.05,.14),cutrect(.99,.75,.10),.24,'Orange_Enamel',Y,Z)
    ring('Discharge wear liner',(1.788,-.55,1.32),cutrect(1.04,.80,.10),cutrect(.91,.67,.085),.075,'Machined_Steel',Y,Z,.009)
    panel_bolts((1.782,-.55,1.32),1.29,1.00,Y,Z,count=3)
    light_strip('Discharge work light',(1.80,-.55,1.72),.48,.065,Y,Z)
    vent('Miner right flank',(1.505,.74,2.68),1.37,.78,Y,Z,rows=6)
    miner_left_service()
    label('EXCAVATOR 01',(1.505,.70,3.24),.108,Y,Z)
    rail_platform('Miner front landing',.68,1.57,-1.0,1.68,.37)
    box('Miner roof controls',(.72,.80,3.92),(1.12,1.10,.45),'Cast_Steel',.09)
    light_strip('Miner roof beacon',(.72,.204,3.94),.67,.08)
    antenna(.36,.92,4.14,.46)
    antenna(.77,1.18,4.14,.61)
    chimney(1.08,1.42,3.66,.94,.17)
    hose('Miner roof supply line',[(.20,.34,4.15),(.47,.35,4.22),(.68,.30,4.06),
         (1.13,.37,4.01),(1.35,.43,3.70)],.062,'Rubber',True)
    for i in range(22):
        xx = -.57+RNG.uniform(-.43,.44)
        yy = -1.92+RNG.uniform(-.31,.32)
        size = RNG.uniform(.080,.183)
        ore_cluster((xx,yy,-.011),size,crystal=i%3!=1)


def smelter():
    x = 8.0
    box('Smelter basal frame',(x,.13,.36),(3.53,3.2,.51),'Graphite',.07)
    for dx in (-1.48,1.48):
        for y in (-1.42,1.29):
            tapered_base('Smelter',x+dx,y,.83,.88)
    profile = [(-.83,.56),(1.72,.56),(1.72,2.93),(1.34,3.67),(.37,3.85),(-.20,3.65),(-.83,2.98)]
    plate('Smelter main refractory casing',(x,0,0),profile,3.20,'Graphite',Y,Z,.055)
    for dx in (-1.49,1.49):
        plate('Smelter shoulder armor',(x+dx,0,0),[(-1.25,2.66),(-.47,3.63),(.35,3.95),(1.36,3.73),(1.70,3.10),(1.72,2.80),
              (1.47,2.8),(1.15,3.43),(.36,3.65),(-.34,3.39),(-.96,2.66)],.25,'Orange_Enamel',Y,Z,.031)
    # Physical front furnace opening, refractory wall and hot chamber lining.
    c = Vector((x,-1.32,2.12))
    ring('Furnace outer portal',c,cutrect(2.97,1.89,.25),cutrect(2.39,1.40,.19),.54,'Cast_Steel',bevel=.058)
    c2=c+Vector((0,-.30,0))
    ring('Furnace orange casting',c2,cutrect(2.85,1.79,.24),cutrect(2.47,1.43,.19),.12,'Orange_Enamel',bevel=.025)
    ring('Furnace wear rim',c2+Vector((0,-.07,0)),cutrect(2.51,1.47,.19),cutrect(2.27,1.25,.16),.10,'Black_Iron',bevel=.02)
    panel_bolts(c2+Vector((0,-.07,0)),2.78,1.72,count=7,size=.03)
    for dx in (-1.315,1.315):
        for z in (1.63,1.87,2.12,2.37,2.62):
            bolt((x+dx,-1.702,z),-Y,.03)
    plate('Refractory chamber back',(x,-.91,2.12),cutrect(2.39,1.40,.14),.12,'Molten_Crust')
    # Individual brick courses convey depth in the lining, with heat strongest below.
    for row in range(5):
        z=1.77+row*.207
        for j in range(7):
            dx=(j-3)*.318+(row%2-.5)*.09
            width=.29 if j not in (0,6) else .23
            mat = RNG.choice(('Furnace_Ember','Molten_Crust')) if row < 2 else RNG.choice(('Refractory_Brick','Molten_Crust'))
            box('Refractory brick lining',(x+dx,-1.005,z),(width,.08,.185),mat,.012)
    for dx in (-.83,-.28,.28,.83):
        box('Furnace back wall support rib',(x+dx,-1.068,2.14),(.067,.07,1.11),'Molten_Crust',.009)
    for dx in (-1.15,1.15):
        box('Heat soaked chamber wall',(x+dx,-1.285,2.12),(.055,.64,1.19),'Furnace_Ember',.008)
    box('Crucible refractory hearth',(x,-1.325,1.55),(2.34,.72,.125),'Black_Iron',.07)
    box('Molten steel surface',(x,-1.328,1.63),(2.16,.62,.045),'Furnace_Orange',.018)
    # Faceted islands of floating dross and exposed molten seams.
    for i in range(76):
        xx=x+RNG.uniform(-1.03,1.03)
        yy=RNG.uniform(-1.62,-1.045)
        r=RNG.uniform(.055,.16)
        height=RNG.uniform(.07,.20)*(1+(yy+1.62)*.7)
        obj=rock((xx,yy,1.64),(r,r*.70,height))
        obj.data.materials[0]=M[RNG.choice(('Furnace_Ember','Furnace_Orange','Molten_Crust','Furnace_Red','Molten_Crust'))]
        if i%3 == 0:
            skin=rock((xx+r*.10,yy-r*.12,1.64+height*.48),(r*.49,r*.39,height*.64))
            skin.data.materials[0]=M[RNG.choice(('Furnace_Orange','Furnace_Yellow','Furnace_Red'))]
    for dx in (-.73,0,.73):
        cyl('Plasma torch upper casing',(x+dx,-1.24,2.72),(x+dx,-1.24,2.52),.145,'Graphite',sides=20)
        cyl('Plasma torch hot collar',(x+dx,-1.24,2.52),(x+dx,-1.24,2.47),.13,'Furnace_Orange',sides=20)
        cyl('Plasma torch nozzle',(x+dx,-1.24,2.47),(x+dx,-1.24,2.32),.065,'Furnace_Yellow',radius2=.025,sides=12)
    for dx in (-.65,.65):
        box('Hot hood emitter',(x+dx,-1.41,2.735),(.44,.16,.025),'Furnace_Orange',.013)
    # Angled cooling banks above the furnace opening.
    u=X
    v=Vector((0,.48,.877)).normalized()
    center=Vector((x,-.80,3.14))
    plate('Smelter upper orange cowl',center,cutrect(3.04,.86,.14),.21,'Orange_Enamel',u,v,.037)
    for dx in (-.96,0,.96):
        vent('Hot radiator',center+X*dx+u.cross(v)*.13,.79,.58,u,v,True,5)
    for dx in (-1.38,1.38):
        for j in (-.27,.27):
            bolt(center+X*dx+v*j+u.cross(v)*.116,u.cross(v),.03)
    plate('Smelter upper identification plate',(x,-1.6915,2.958),cutrect(1.45,.104,.018),.027,'Graphite',bevel=.006)
    label('THERMAL PROCESSOR 02',(x,-1.709,2.958),.075)
    # Lower furnace doors, structural apron, spillway and casting bed.
    cabinet('Smelter power controls',(x-.93,-.95,.94),.64,.77)
    cabinet('Smelter coolant controls',(x+.93,-.95,.94),.64,.77)
    plate('Furnace spillway surround',(x,-1.47,1.25),cutrect(.92,.66,.095),.29,'Graphite')
    ring('Spillway mouth',(x,-1.65,1.25),cutrect(.81,.52,.09),cutrect(.56,.34,.06),.11,'Cast_Steel')
    box('Molten pouring lip',(x,-1.71,1.27),(.51,.28,.10),'Furnace_Orange',.026)
    beam('Molten pour stream',(x,-1.75,1.24),(x,-2.16,.85),.25,.12,'Furnace_Yellow',.026)
    box('Casting table',(x,-2.12,.62),(1.10,.83,.22),'Graphite',.035)
    for dx in (-.46,.46):
        box('Casting bed side rail',(x+dx,-2.12,.78),(.10,.82,.16),'Cast_Steel',.02)
        beam('Casting bed support',(x+dx,-2.31,.13),(x+dx,-2.26,.57),.16,.15,'Graphite',.015)
        box('Casting bed anchor',(x+dx,-2.30,.095),(.24,.28,.17),'Cast_Steel',.02)
    for yy,mat in ((-1.87,'Furnace_Orange'),(-2.14,'Furnace_Red'),(-2.41,'Machined_Steel')):
        box('Cast metal ingot',(x,yy,.78),(.69,.20,.12),mat,.045)
    rail_platform('Smelter left service deck',x-1.66,x-.64,-1.48,1.20,.38)
    rail_platform('Smelter right service deck',x+.64,x+1.66,-1.48,1.20,.38)
    # Separate inlet and discharge systems with visible crusher rollers.
    u=-Y
    inlet=(6.31,-.55,1.73)
    plate('Inlet darkness',inlet,cutrect(1.20,.97,.13),.14,'Black_Iron',u,Z)
    ring('Inlet throat',(6.25,-.55,1.73),cutrect(1.45,1.14,.15),cutrect(1.08,.82,.11),.28,'Orange_Enamel',u,Z,.03)
    panel_bolts((6.10,-.55,1.73),1.38,1.08,u,Z,count=3)
    for z in (1.61,1.90):
        cyl('Ore crusher roller',(6.095,-1.0,z),(6.095,-.10,z),.11,'Cast_Steel',sides=20)
        for yy in (-.90,-.73,-.56,-.39,-.22):
            cyl('Crusher roller ring',(6.095,yy,z),(6.095,yy+.065,z),.135,'Machined_Steel',sides=12)
    vent('Smelter left wall intake',(6.36,.77,2.64),1.46,.72,u,Z,rows=6)
    vent('Smelter right wall radiator',(9.66,.70,2.51),1.53,.81,Y,Z,rows=6)
    light_strip('Smelter side running light',(9.66,.70,1.98),.82,.095,Y,Z)
    cabinet('Smelter flank service hatch',(9.66,.6,1.12),.78,.84,Y,Z)
    # Top recovery unit, exhaust stacks and hard plumbing with metal collars.
    box('Smelter roof plenum',(8.08,.70,3.92),(1.73,1.24,.42),'Cast_Steel',.075)
    vent('Smelter roof intake',(8.08,.025,3.92),1.24,.29,rows=3)
    light_strip('Smelter roof status',(8.08,-.035,4.115),.83,.065)
    chimney(7.06,1.14,3.64,1.01,.22)
    chimney(9.12,1.20,3.63,.88,.25)
    antenna(7.78,.78,4.13,.51)
    antenna(8.27,1.02,4.13,.61)
    hose('Left exhaust header',[(7.06,1.14,3.92),(6.65,1.14,3.87),(6.40,.98,3.62),
         (6.34,.98,3.24),(6.34,.72,3.07)],.117,'Cast_Steel')
    hose('Right heat recovery pipe',[(9.12,1.20,3.85),(9.58,1.2,3.82),(9.73,1.11,3.56),
         (9.73,1.11,2.93),(9.73,.9,2.76)],.108,'Machined_Steel')
    for x0,y0 in ((6.68,-.65),(9.32,-.65)):
        cyl('Compressed coolant accumulator',(x0,y0,1.45),(x0,y0,2.25),.15,'Cast_Steel')
        for z in (1.53,1.86,2.13):
            cyl('Accumulator clamp',(x0,y0,z),(x0,y0,z+.07),.161,'Orange_Enamel')
        cyl('Accumulator shoulder',(x0,y0,2.25),(x0,y0,2.35),.15,'Machined_Steel',radius2=.086)
        hose('Coolant regulator feed',[(x0,y0,2.35),(x0,y0,2.49),(x0,y0+.25,2.6),(x0,y0+.43,2.53)],.044,'Rubber',True)


def conveyor():
    y = -.55
    a = Vector((1.74,y,1.06))
    b = Vector((6.12,y,1.58))
    length=(b-a).length
    d=(b-a).normalized()
    normal=d.cross(Y).normalized()
    def at(t):
        return a+d*t
    box('Conveyor structural bed',(a+b)/2,(length,.96,.20),'Graphite',.025,(d,Y,normal))
    for i in range(34):
        t=(i+.5)*length/34
        c=at(t)+normal*.12
        box('Conveyor tread segment',c,(length/34-.007,.80,.06),'Black_Iron' if i%3 else 'Graphite',.008,(d,Y,normal))
        box('Conveyor cleat',c+normal*.037,(.020,.77,.026),'Rubber',.003,(d,Y,normal))
    for sign in (-1,1):
        v=Y*sign
        box('Conveyor outer stringer',(a+b)/2+v*.48,(length,.15,.37),'Cast_Steel',.027,(d,Y,normal))
        box('Conveyor wear rail',(a+b)/2+v*.463+normal*.205,(length,.10,.08),'Machined_Steel',.016,(d,Y,normal))
        for i in range(5):
            c=at(.43+i*.87)+v*.563
            u=d if sign<0 else -d
            warning(c,.54,.19,u,normal,stripe=.09)
            for dx in (-.33,.33):
                bolt(c+d*dx+normal*.116,v,.024)
        for t in (.20,1.18,2.19,3.20,4.20):
            c=at(t)+v*.568
            u=d if sign<0 else -d
            plate('Conveyor gusset',c,cutrect(.16,.42,.045),.11,'Orange_Enamel',u,normal,.014)
            for z in (-.13,.13):
                bolt(c+normal*z+v*.067,v,.034)
    for t in (.57,2.18,3.90):
        c=at(t)
        for sy in (-1,1):
            yy=y+sy*.41
            xx=c.x
            tapered_base('Conveyor trestle',xx,yy,.39,.39,.155)
            beam('Conveyor column',(xx,yy,.28),(xx,yy,c.z-.13),.18,.19,'Graphite',.018)
            beam('Conveyor raking brace',(xx-.32,yy,.31),(xx,yy,c.z-.22),.10,.09,'Cast_Steel',.01)
        beam('Conveyor crossmember',(c.x,y-.57,c.z-.18),(c.x,y+.57,c.z-.18),.16,.15,'Cast_Steel',.015)
    for t in (.06,length-.06):
        c=at(t)-normal*.025
        cyl('Conveyor head pulley',c-Y*.49,c+Y*.49,.14,'Machined_Steel',sides=24)
        cyl('Conveyor axle housing',c-Y*.60,c-Y*.48,.18,'Orange_Enamel',sides=16)
    for i in range(30):
        t=RNG.uniform(.13,length-.15)
        c=at(t)+Y*RNG.uniform(-.31,.31)+normal*.165
        r=RNG.uniform(.073,.158)
        ore_cluster(c-normal*.016,r,crystal=i%2==0)


def build():
    """Build static mesh objects at world scale, with no scene or I/O changes."""
    M.clear()
    FIXINGS.clear()
    RNG.seed(42)
    materials()
    # Conversion of font objects should never act on existing objects.
    bpy.ops.object.select_all(action='DESELECT')
    miner()
    smelter()
    conveyor()
    for mat,(verts,faces) in FIXINGS.items():
        mesh('Machined fastener heads',verts,faces,mat)
