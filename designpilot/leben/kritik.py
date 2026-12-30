"""Everything the critic gets to see, always the same way.
python kritik.py zufall [seed]  -> probe.json: views from places drawn by lot, at eye height, nobody chose them
python kritik.py boegen         -> out/kritik/*.jpg: all pictures, twelve stills per film, the views drawn by lot"""
import json
import random
import sys
from math import cos, pi, radians, sin
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

here = Path(__file__).parent
ZIEL = here / 'out/kritik'
ORTE = 24
# seconds the twelve stills of a film cover: one step, one turn, one wave; None: the whole film
SPANNE = dict(stapfer=2.8, straehne=5, fluss=3, brandung=6, wasserfall=3, lava=6, wind=4, wald=4, kreisel=4, nadelschwarm=4, haende=5, hammer=2, bohrer=6, kabel=3,
              schwimmen=3, figur=3, sandschreiber=6, ringauge=6, harfe=4, jakob=5, kugelkette=6, spanschwarm=8, faeden=8)


def zufall(seed):
    import bilder as b
    r, orte = random.Random(seed), []
    while len(orte) < ORTE:
        z, a = r.uniform(-1, 1), r.uniform(-pi, pi)
        d = np.array(((1 - z * z) ** .5 * sin(a), z, (1 - z * z) ** .5 * cos(a)))
        if b.boden(d) < .3 or (b.GROSS @ d).max() > cos(2.5 / b.R):      # on land, not inside a trunk
            continue
        i = len(orte)
        orte.append(dict(id=f'zufall-{i + 1:02}', lat=round(float(np.degrees(np.arcsin(z))), 4), lon=round(float(np.degrees(a)), 4), kurs=r.randrange(360), nick=2, hoehe=1.75, fov=60, stunde=(10, 14.5, 18.2, 22.5)[i % 4]))
    (here / 'probe.json').write_text(json.dumps(orte, indent=1))


def bogen(name, bilder, spalten, breite):
    f, hoch = ImageFont.truetype('segoeui.ttf', 20), round(breite * 9 / 16)
    o = Image.new('RGB', (breite * spalten, hoch * -(-len(bilder) // spalten)))
    g = ImageDraw.Draw(o)
    for i, (text, im) in enumerate(bilder):
        x, y = i % spalten * breite, i // spalten * hoch
        o.paste(im.convert('RGB').resize((breite, hoch), Image.LANCZOS), (x, y))
        g.text((x + 8, y + 4), text, font=f, fill='white', stroke_width=2, stroke_fill='black')
    o.save(ZIEL / f'{name}.jpg', quality=88)


def film(id, sek):
    v = cv2.VideoCapture(str(here / f'abnahme/{id}.webm'))
    alle = []
    while (q := v.read())[0]:
        alle.append(cv2.resize(q[1], (480, 270), interpolation=cv2.INTER_AREA))
    n = len(alle) if sek is None else min(len(alle), round(sek * 30))
    a = (len(alle) - n) // 2
    return [Image.fromarray(alle[a + round(k * (n - 1) / 11)][:, :, ::-1]) for k in range(12)], n / 30


def boegen():
    ZIEL.mkdir(parents=True, exist_ok=True)
    for q in ZIEL.glob('*.jpg'):
        q.unlink()
    ids = [s['id'] for s in json.loads((here / 'bilder.json').read_text())]
    gruppe = lambda i: i.split('-')[0] if i.split('-')[0] in ('land', 'tier', 'pflanze', 'fels') else 'figur' if i.split('-')[0] in ('figur', 'hand', 'volk') or i == 'sand-hammer' else 'ort'
    for g in ('land', 'ort', 'tier', 'pflanze', 'fels', 'figur'):
        teil = [i for i in ids if gruppe(i) == g]
        for k in range(0, len(teil), 12):
            bogen(f'{g}{k // 12}', [(i, Image.open(here / f'abnahme/{i}.jpg')) for i in teil[k:k + 12]], 3, 640)
    for s in json.loads((here / 'clips.json').read_text()):
        im, sek = film(s['id'], SPANNE.get(s['id'][5:]))
        bogen(s['id'], [(f'{k + 1}  {k * sek / 11:.1f} s', q) for k, q in enumerate(im)], 4, 480)
    for k in range(0, ORTE, 12):
        bogen(f'zufall{k // 12}', [(p.stem, Image.open(p)) for p in sorted((here / 'out').glob('zufall-*.jpg'))[k:k + 12]], 3, 640)
    print(*sorted(q.name for q in ZIEL.glob('*.jpg')))


if __name__ == '__main__':
    zufall(int(sys.argv[2])) if sys.argv[1] == 'zufall' else boegen()
