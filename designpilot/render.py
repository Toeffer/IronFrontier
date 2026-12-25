"""Build the common GLB, or render that exact GLB through local Cycles."""
import json, sys, time, math, hashlib
from pathlib import Path
import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
sys.dont_write_bytecode=True
DATA=ROOT/next((a[6:] for a in sys.argv if a.startswith('--dir=')),'.')
cfg=json.loads((DATA/'views.json').read_text())
out=DATA/'out'
out.mkdir(exist_ok=True)
glb=DATA/'valley.glb'
args=sys.argv[sys.argv.index('--')+1:]
start=time.monotonic()

def convert(v):
    x,y,z=v
    return Vector((x,-z,y))

if 'build' in args:
    if DATA!=ROOT: sys.path.insert(0,str(DATA))
    import valley
    if (DATA/'variant.py').exists():
        import variant
        variant.build()
    else:
        valley.build()
    res=bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_apply=True,
         export_materials='EXPORT',export_cameras=False,export_lights=False,export_yup=True,export_animations=False,
         export_image_format='AUTO',export_extras=False)
    if 'FINISHED' not in res: raise RuntimeError('GLB export failed')
    print('GLB',glb.stat().st_size, round(time.monotonic()-start,2),flush=True)

if 'cycles' in args:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb),import_shading='NORMALS')
    scene=bpy.context.scene
    distant=scene.objects['Atmosphere']
    distant.visible_shadow=False
    distant.visible_diffuse=False
    distant.visible_glossy=False
    distant.visible_volume_scatter=False
    # Match the emission level of the sky to the filmic view transform.
    sky_mat=distant.data.materials[0]
    tree=sky_mat.node_tree
    tex=next(n for n in tree.nodes if n.type=='TEX_IMAGE')
    emission=tree.nodes.new('ShaderNodeEmission')
    emission.inputs[1].default_value=1.36
    tree.links.new(tex.outputs[0],emission.inputs[0])
    tree.links.new(emission.outputs[0],next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL').inputs[0])
    scene.render.engine='CYCLES'
    prefs=bpy.context.preferences.addons['cycles'].preferences
    if prefs.get_devices_for_type('OPTIX'):
        prefs.compute_device_type='OPTIX'
        for d in prefs.devices: d.use=(d.type=='OPTIX')
        scene.cycles.device='GPU'
    scene.cycles.samples=6 if 'quick' in args else 40
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=4
    scene.cycles.diffuse_bounces=2
    scene.cycles.sample_clamp_indirect=4
    scene.render.resolution_x=cfg['width']
    scene.render.resolution_y=cfg['height']
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=.35
    scene.world=bpy.data.worlds.new('Open sky')
    scene.world.use_nodes=True
    world=scene.world.node_tree
    bg=next(n for n in world.nodes if n.type=='BACKGROUND')
    bg.inputs[1].default_value=.56
    env=world.nodes.new('ShaderNodeTexEnvironment')
    env.image=bpy.data.images.load(str(ROOT.parent/'shared/blender/cache/industrial_sunset_puresky_1k.hdr'))
    sky=world.nodes.new('ShaderNodeTexSky')
    sky.sky_type='NISHITA' if 'NISHITA' in [item.identifier for item in sky.bl_rna.properties['sky_type'].enum_items] else 'MULTIPLE_SCATTERING'
    if hasattr(sky,'sun_disc'): sky.sun_disc=False
    if hasattr(sky,'sun_elevation'): sky.sun_elevation=.75
    if hasattr(sky,'sun_rotation'): sky.sun_rotation=.6
    mix=world.nodes.new('ShaderNodeMixRGB')
    mix.inputs[0].default_value=.22
    world.links.new(env.outputs[0],mix.inputs[1])
    world.links.new(sky.outputs[0],mix.inputs[2])
    world.links.new(mix.outputs[0],bg.inputs[0])
    sun=bpy.data.lights.new('Sunlight','SUN')
    sun.energy=6
    sun.angle=.047
    sun.color=(1,.834,.65)
    lamp=bpy.data.objects.new('Sunlight',sun)
    scene.collection.objects.link(lamp)
    lamp.rotation_euler=(-convert(cfg['sun'])).to_track_quat('-Z','Y').to_euler()
    # Leaves let part of the sunlight through.
    leaves=bpy.data.materials.get('Laub')
    if leaves:
        tree=leaves.node_tree
        p=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
        thin=tree.nodes.new('ShaderNodeBsdfTranslucent')
        tree.links.new(p.inputs['Base Color'].links[0].from_socket,thin.inputs['Color'])
        both=tree.nodes.new('ShaderNodeMixShader')
        both.inputs[0].default_value=.35
        clear=tree.nodes.new('ShaderNodeBsdfTransparent')
        cut=tree.nodes.new('ShaderNodeMixShader')
        tree.links.new(p.inputs['Alpha'].links[0].from_socket,cut.inputs[0])
        tree.links.remove(p.inputs['Alpha'].links[0])
        p.inputs['Alpha'].default_value=1
        tree.links.new(p.outputs[0],both.inputs[1]); tree.links.new(thin.outputs[0],both.inputs[2])
        tree.links.new(clear.outputs[0],cut.inputs[1]); tree.links.new(both.outputs[0],cut.inputs[2])
        tree.links.new(cut.outputs[0],next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL').inputs['Surface'])
    # Optically thin air supplies aerial perspective over the furthest ridge.
    bpy.ops.mesh.primitive_cube_add(size=170,location=(0,12,8))
    air=bpy.context.object
    fog=bpy.data.materials.new('Aerial perspective')
    fog.use_nodes=True
    nodes=fog.node_tree.nodes
    output=next(n for n in nodes if n.type=='OUTPUT_MATERIAL')
    fog.node_tree.links.remove(output.inputs['Surface'].links[0])
    scatter=nodes.new('ShaderNodeVolumeScatter')
    scatter.inputs['Density'].default_value=.0032
    scatter.inputs['Color'].default_value=(.55,.76,1,1)
    fog.node_tree.links.new(scatter.outputs[0],output.inputs['Volume'])
    air.data.materials.append(fog)
    cam=bpy.data.objects.new('Comparison',bpy.data.cameras.new('Comparison'))
    scene.collection.objects.link(cam)
    cam.data.sensor_fit='VERTICAL'
    scene.camera=cam
    meta={'engine':bpy.app.version_string,'device':scene.cycles.device,'samples':scene.cycles.samples,
         'glb_sha256':hashlib.sha256(glb.read_bytes()).hexdigest(),'views':[]}
    for v in cfg['views']:
        if 'hero-only' in args and v['id']!='hero': continue
        cam.location=convert(v['eye'])
        cam.rotation_euler=(convert(v['target'])-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=cam.data.sensor_height/(2*math.tan(math.radians(v['vfov'])/2))
        prefix='preview' if 'quick' in args else 'cycles'
        scene.render.filepath=str(out/f"{prefix}-{v['id']}.png")
        before=time.monotonic()
        result=bpy.ops.render.render(write_still=True)
        if 'FINISHED' not in result: raise RuntimeError(v['id'])
        meta['views'].append({'id':v['id'],'seconds':round(time.monotonic()-before,3)})
        print('RENDER',meta['views'][-1],flush=True)
    (out/(prefix+'.json')).write_text(json.dumps(meta,indent=2))
