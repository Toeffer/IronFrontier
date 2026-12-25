"""spiel_paket.py <game folder> [kinds ...]: takes the exports in spiel/ over into the game.

Halves the textures, rounds the coordinates to half a millimetre so that they pack well, and packs every GLB with gzip
(.glbz; the ending is our own because web servers would unpack .gz themselves). Writes the table of all models as well."""
import gzip
import io
import json
import struct
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

SOURCE, GAME = Path(__file__).resolve().parent / 'spiel', Path(sys.argv[1])
STEPS = {'POSITION': 2048, 'NORMAL': 128, 'TEXCOORD_0': 8192}


def pack(f):
    d = f.read_bytes()
    n = struct.unpack('<I', d[12:16])[0]
    j, old, new = json.loads(d[20:20 + n]), d[28 + n:], b''
    pictures = {i['bufferView'] for i in j['images']}
    step = {j['accessors'][a]['bufferView']: STEPS[k] for m in j['meshes'] for p in m['primitives'] for k, a in p['attributes'].items() if k in STEPS}
    for i, v in enumerate(j['bufferViews']):
        c = old[v.get('byteOffset', 0):][:v['byteLength']]
        if i in pictures:
            image = Image.open(io.BytesIO(c))
            if image.width > 64:
                o = io.BytesIO()
                image.resize((image.width // 2, image.height // 2), Image.LANCZOS).save(o, 'WEBP', quality=84, method=6)
                c = o.getvalue()
        elif i in step:
            c = (np.round(np.frombuffer(c, '<f4') * step[i]) / step[i]).astype('<f4').tobytes()
        new += b'\0' * (-len(new) % 4)
        v['byteOffset'], v['byteLength'] = len(new), len(c)
        new += c
    new += b'\0' * (-len(new) % 4)
    j['buffers'][0]['byteLength'] = len(new)
    for a in {a for m in j['meshes'] for p in m['primitives'] for k, a in p['attributes'].items() if k == 'POSITION'}:
        q = j['accessors'][a]
        q['min'], q['max'] = ([round(c * 2048) / 2048 for c in q[k]] for k in ('min', 'max'))
    head = json.dumps(j, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    whole = struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(new)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(new), b'BIN\0') + new
    out = GAME / 'public/models/labor' / (f.stem + '.glbz')
    out.write_bytes(gzip.compress(whole, 9, mtime=0))
    return f.stem, len(d), out.stat().st_size


if __name__ == '__main__':
    kinds = sys.argv[2:] or [f.stem for f in sorted(SOURCE.glob('*.glb'))]
    with ProcessPoolExecutor(8) as pool:
        sizes = list(pool.map(pack, [SOURCE / (k + '.glb') for k in kinds]))
    print(len(sizes), 'Modelle', round(sum(a for _, a, _ in sizes) / 1e6, 1), 'MB ->', round(sum(b for *_, b in sizes) / 1e6, 1), 'MB')
    rows = []
    for f in sorted(SOURCE.glob('*.json')):
        i = json.loads(f.read_text())
        rows.append(f'  "{i["kind"]}": ' + json.dumps(dict(file=i['kind'] + '.glbz', lamp=i['lamp'], moving=i.get('moving', []), show=i.get('show', []), head=i.get('head', [])), separators=(',', ':')))
    (GAME / 'src/rendering/lab-models.json').write_text('{\n' + ',\n'.join(rows) + '\n}\n', encoding='utf-8', newline='\n')
