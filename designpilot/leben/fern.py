"""How a planet looks from the other one: colour, relief and water of its real ground as three pictures of six faces.
leise.sh fern.py -- 1|2      reads planet/ or planet2/, writes fern_farbe.jpg, fern_relief.jpg, fern_wasser.jpg there (3 x 2 faces of 1024)"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from koerper import F, HERE, bpy, hexrgb, mix, noise, ramp, say, srgb, vec

ID = int(sys.argv[-1])
DIR = HERE / ('planet' if ID == 1 else 'planet2')
J = json.loads((DIR / 'planet.json').read_text('utf8'))
R, N, M, S = J['R'], J['N'], J['M'], 1024
BIO = J['biome']
import planet as p1

LAGE = np.linspace(0, 1, S * 2 + 1)[1::2]


def gitter(face):
    a, b, c = (np.array(q, float) for q in J['faces'][face])
    t = np.tan((LAGE - .5) * np.pi / 2)
    d = c + t[None, :, None] * a + t[:, None, None] * b
    return (d / np.linalg.norm(d, axis=-1, keepdims=True)).astype(F)


def holen(img, n):
    """Mean over the samples under each pixel."""
    x = LAGE * (n - 1)
    out, k = 0, np.linspace(-.5, .5, 3) * (n - 1) / S
    for dy in k:
        for dx in k:
            u, v = np.clip(x + dx, 0, n - 1.001), np.clip(x + dy, 0, n - 1.001)
            i, j = u.astype(int), v.astype(int)
            f, g = (u - i)[None, :], (v - j)[:, None]
            out = out + (img[np.ix_(j, i)] * (1 - f) + img[np.ix_(j, i + 1)] * f) * (1 - g) + (img[np.ix_(j + 1, i)] * (1 - f) + img[np.ix_(j + 1, i + 1)] * f) * g
    return (out / 9).astype(F)


def farben1(d, h, w, b1, b2, b3):
    """Skins of oxide, combed along the lines of the field, on a wine-red sea: what the ground shader of planet 1 shows from high above."""
    m = d @ vec(p1.MAG)
    a = np.arctan2(d @ vec(p1.MAG_N), d @ vec(p1.MAG_O))
    kamm = noise(np.stack([np.cos(a) * 26, np.sin(a) * 26, m * 5], -1), 1, 3, seed=3) + .6 * noise(np.stack([np.cos(a) * 90, np.sin(a) * 90, m * 8], -1), 1, 2, seed=4)
    ton = dict(grasland='#b98a4a', wald='#8fb2c4', gebirge='#c39a55', wueste='#5f83b4', himmel='#7f8fb0', moor='#8b86a8', glut='#b4502c', kristall='#a9bfd4', steinwald='#c3a257', eis='#d9cdbd', kueste='#a08a8a', riff='#5a1f2c', tief='#24101c', see='#4a1824')
    c = sum(w[k][..., None] * hexrgb(v) for k, v in ton.items()) * np.clip(1 + .75 * kamm, .35, 1.8)[..., None]
    return c * np.clip(.85 + .004 * h, .6, 1.5)[..., None], mix(hexrgb('#5a2030'), hexrgb('#1c0a16'), ramp(-h + 10 * b1, 3, 46)) * np.clip(1 + .3 * kamm, .6, 1.5)[..., None]


def farben2(d, h, w, b1, b2, b3):
    ton = dict(anger='#6f9a35', forst='#2c5a31', hochland='#7c8f5a', marsch='#5b7a49', steppe='#c4a35c', heide='#6d5482', firn='#eef3f8', kueste='#cbb98a', lagune='#39b6ae', see='#0d3c66')
    c = sum(w[k][..., None] * hexrgb(v) for k, v in ton.items())
    ring = ramp(np.cos(p1.away(d, (0, 0, 1)) / 79 * 6.28318 + 3 * noise(d * R, 1 / 70, 3, seed=362)), .15, .75) * w['anger']
    c = mix(c, hexrgb('#a9bd4e'), .55 * ring)
    c = mix(c, hexrgb('#8b8477'), ramp(h, 48, 80) * (1 - w['firn']))
    c = mix(c, hexrgb('#f2f5f8'), ramp(h + 14 * b2, 86, 102))
    c = c * np.clip(1 + .34 * b2 + .25 * b3, .5, 1.6)[..., None]
    tief = mix(mix(hexrgb('#4fc7bd'), hexrgb('#1b7a9c'), ramp(-h, .6, 6)), hexrgb('#0b2f5e'), ramp(-h, 5, 24))
    return c, tief


farbe, relief, wasser = (np.zeros((2 * S, 3 * S, k), F) for k in (3, 3, 1))
for face in range(6):
    d = gitter(face)
    H = np.fromfile(DIR / f'hoehe_{face}.bin', '<u2').reshape(N, N) * J['hstep'] + J['hmin']
    B = np.fromfile(DIR / f'boden_{face}.bin', np.uint8).reshape(M, M, 4)
    h = holen(H, N)
    w = {k: holen((B[..., 2] == i).astype(F), M) for i, k in enumerate(BIO)}
    P = d * R
    b1, b2, b3 = noise(P, 1 / 150, 3, seed=1), noise(P, 1 / 46, 4, seed=2), noise(P, 1 / 15, 2, seed=5)
    land, see = (farben1 if ID == 1 else farben2)(d, h, w, b1, b2, b3)
    # rivers
    nah = holen(((B[..., 3] < 24) & (B[..., 2] < BIO.index('kueste') + 1) & (h.mean() > -1e9)).astype(F), M) * (h > .3)
    nass = np.clip(ramp(h, .25, -.25) + .8 * nah, 0, 1)
    c = mix(land, see, nass)
    q = np.maximum(h, 0) * 2.4                                   # hills are drawn higher than they are, or nothing of them would show
    E = P * (1 + q / R)[..., None]
    n = np.cross(np.gradient(E, axis=1), np.gradient(E, axis=0))
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    n *= np.sign((n * d).sum(-1, keepdims=True))
    sl = (slice((face // 3) * S, (face // 3 + 1) * S), slice(face % 3 * S, (face % 3 + 1) * S))
    farbe[sl], relief[sl], wasser[sl] = c, n * .5 + .5, nass[..., None]
    say('fern', ID, face)
for name, a in dict(farbe=srgb(farbe), relief=relief, wasser=np.repeat(wasser, 3, -1)).items():
    im = bpy.data.images.new(name, 3 * S, 2 * S)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([np.clip(a, 0, 1), np.ones((2 * S, 3 * S, 1), F)], -1)[::-1].astype(F).ravel())
    sc = bpy.context.scene
    sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 88
    im.filepath_raw, im.file_format = str(DIR / f'fern_{name}.jpg'), 'JPEG'
    im.save(quality=88) if 'quality' in im.bl_rna.functions['save'].parameters else im.save()
say('fertig')
