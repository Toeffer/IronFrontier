"""Read-only acceptance checks. Use the existing lab Python with Pillow and NumPy."""
import hashlib
import json
from pathlib import Path
import struct
import sys
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent / (sys.argv[1] if len(sys.argv) > 1 else '.')
OUT = ROOT / 'out'
def data(path):
    return path.read_text(encoding="utf-8").strip()

def verify():
    model=(ROOT/'valley.glb').read_bytes()
    signature=hashlib.sha256(model).hexdigest()
    magic,version,size,length,kind=struct.unpack_from('<4sIII4s',model)
    assert magic==b'glTF' and version==2 and size==len(model) and kind==b'JSON'
    gltf=json.loads(model[20:20+length])
    assert not any('uri' in entry for entry in gltf['buffers']+gltf['images'])
    assert not gltf.get('cameras') and 'KHR_lights_punctual' not in gltf['extensionsUsed']
    assert {'KHR_materials_unlit','KHR_materials_emissive_strength'} <= set(gltf['extensionsUsed'])
    tris=sum(gltf['accessors'][prim['indices']]['count']//3 for node in gltf['nodes'] if 'mesh' in node
             for prim in gltf['meshes'][node['mesh']]['primitives'])
    print(f'{size:,} bytes / {tris:,} triangles incl. instances / {len(gltf["materials"])} materials / SHA256 {signature}')
    cfg=json.loads(data(ROOT/'views.json'))
    ids=[v['id'] for v in cfg['views']]
    assert ids[:3]==['hero','detail','valley']
    results={}
    for renderer in ('cycles','babylon','godot'):
        report=json.loads(data(OUT/(renderer+'.json')))
        assert report['glb_sha256']==signature, f'Stale model: {renderer}'
        assert [row['id'] for row in report['views']]==ids
        if renderer!='cycles':
            assert (report['width'],report['height'])==(cfg['width'],cfg['height'])
            assert report['warmup_frames']==45 and report['sample_count']==90
        frames=[]
        for row in report['views']:
            img=OUT/f"{renderer}-{row['id']}.png"
            assert img.stat().st_mtime >= max((ROOT/'views.json').stat().st_mtime,(ROOT/'valley.glb').stat().st_mtime), f'Stale {img}'
            with Image.open(img) as im:
                assert im.size==(cfg['width'],cfg['height']) and im.format=='PNG'
                gray=np.asarray(im.convert('L'),dtype=np.float32)
                assert gray.std()>20 and 25<gray.mean()<228, img
                frames.append(gray)
            if renderer=='cycles':
                assert row['seconds']>0 and report['samples']>=32
            else:
                assert 0<row['median_frame_ms']<=row['p95_frame_ms'] and row['samples']==90
                if renderer=='babylon': assert row['mean_drained_ms']>0
        assert min(np.abs(a-b).mean() for a,b in zip(frames,frames[1:]))>15,renderer
        results[renderer]=frames
    for name in ('babylon','godot'):
        # Catch mirrored or stale views. Correlation is a smoke test, not a quality score.
        for view,a,b in zip(ids,results['cycles'],results[name]):
            correlation=np.corrcoef(a.ravel(),b.ravel())[0,1]
            print(f"{name}/{view}: luminance correlation to Cycles {correlation:.3f}")
            assert correlation>.48, f'Check camera alignment: {name}/{view}'
    for logfile in ('godot-run.log','godot-run.err.log','godot-engine.log'):
        assert 'ERROR:' not in data(OUT/logfile)
    print(f'PASS: common local GLB, {3*len(ids)} distinct renders, cameras, samples and Godot logs.')

if __name__=='__main__':
    verify()
