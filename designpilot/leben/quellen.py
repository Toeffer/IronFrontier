"""Fetch the CC0 ground scans and skies used by land.py from Poly Haven. No account, no key; checksums are verified."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

DIR = Path(__file__).resolve().parent / 'quellen'
GROUND = ['leafy_grass', 'forest_ground_04', 'brown_mud_leaves_01', 'gravelly_sand', 'coast_sand_rocks_02', 'rocky_gravel', 'mossy_rock', 'snow_02', 'cliff_side', 'dry_river_pebbles']
SKIES = {'kloofendal_48d_partly_cloudy_puresky': '4k', 'qwantani_dusk_2_puresky': '4k'}


def read(url):
    with urlopen(Request(url, headers={'User-Agent': 'DesignLabor/1.0'}), timeout=60) as r:
        return r.read()


def save(item, path):
    data = path.read_bytes() if path.exists() else read(item['url'])
    assert item['url'].startswith('https://dl.polyhaven.org/file/ph-assets/'), item['url']
    assert hashlib.md5(data).hexdigest() == item['md5'], path.name
    if not path.exists():
        path.write_bytes(data)
    print(path.name, len(data) // 1000, 'kB', flush=True)
    return item['url']


def fetch(name):
    files = json.loads(read('https://api.polyhaven.com/files/' + name))
    who = json.loads(read('https://api.polyhaven.com/info/' + name))['authors']
    if name in SKIES:
        got = {f'{name}.hdr': save(files['hdri'][SKIES[name]]['hdr'], DIR / f'{name}.hdr')}
    else:
        got = {f'{name}_{k}.jpg': save(files[key]['1k']['jpg'], DIR / f'{name}_{k}.jpg') for k, key in (('d', 'Diffuse'), ('n', 'nor_gl'))}
    return dict(license='CC0', url='https://polyhaven.com/a/' + name, authors=who, files=got)


if __name__ == '__main__':
    DIR.mkdir(exist_ok=True)
    names = GROUND + list(SKIES)
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        out = dict(zip(names, pool.map(fetch, names)))
    alt = json.loads((DIR / 'quellen.json').read_text(encoding='utf-8')) if (DIR / 'quellen.json').exists() else {}   # pictures from elsewhere were entered by hand
    (DIR / 'quellen.json').write_text(json.dumps(alt | out, indent=1), encoding='utf-8')
