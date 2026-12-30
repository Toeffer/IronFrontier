"""Light versions of the big stones for the distance.  leise.sh stufen.py -- <kind> ...   -> modelle/<kind>_1.glb, _2.glb (shape only, the viewer reuses the material)"""
import sys
from pathlib import Path

import bpy

M = Path(__file__).parent / 'modelle'
for kind in sys.argv[sys.argv.index('--') + 1:]:
    for level, share in ((1, .20), (2, .045)):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(M / f'{kind}.glb'))
        for o in [o for o in bpy.data.objects if o.type == 'MESH']:
            bpy.context.view_layer.objects.active = o
            o.data.materials.clear()
            bpy.ops.object.mode_set(mode='EDIT')                 # the file has split seams: join them, or the thinning tears holes
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.remove_doubles(threshold=1e-4)
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
            bpy.ops.mesh.faces_shade_smooth()
            bpy.ops.object.mode_set(mode='OBJECT')
            m = o.modifiers.new('weniger', 'DECIMATE')
            m.ratio = max(share, min(1, ((260, 60) if kind == 'fels_schutt' else (900, 260))[level - 1] / max(1, len(o.data.polygons))))
            bpy.ops.object.modifier_apply(modifier=m.name)
            if kind.startswith(('fels_bank', 'fels_pfeiler', 'fels_schutt', 'fels_kuppe', 'fels_findling')):   # broken stone keeps its edges far away too
                o.select_set(True)
                bpy.ops.object.shade_smooth_by_angle(angle=.7)
        bpy.ops.export_scene.gltf(filepath=str(M / f'{kind}_{level}.glb'), export_format='GLB', export_materials='NONE', export_animations=False, export_apply=True)
        print('ok', kind, level, sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
