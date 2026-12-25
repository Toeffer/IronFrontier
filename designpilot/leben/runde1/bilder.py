"""Writes the list of acceptance pictures (bilder.json) from the views of the scenes."""
import json
from pathlib import Path
here = Path(__file__).parent
B = []
p = lambda id, szene, zeit='tag', **k: B.append(dict(id=id, szene=szene, zeit=zeit, **{**dict(eye=[0, 3, 10], target=[0, 1, 0], fov=34, t=6), **k}))
for n in ('grasland', 'wald', 'gebirge', 'wueste', 'kueste'):
    for v in json.loads((here / 'szenen' / (n + '.json')).read_text())['views']:
        for z in ('tag', 'abend'):
            if v['id'] == 'weite' or z == v.get('zeit', 'tag'):
                p(f"land-{n}-{v['id']}-{z}", n, z, eye=v['eye'], target=v['target'], fov=v['fov'], t=v.get('t', 6))
# animals alone in their landscape: folge -1 = the added one, von = [compass angle of the camera, elevation, distance, height of the aim]
t = lambda id, szene, kind, clip, x, z, h, von, zeit='tag', **k: p('tier-' + id, szene, zeit, extra=[dict(kind=kind, clip=clip, x=x, z=z, heading=h, **{q: k.pop(q) for q in ('scale', 'phase', 'lift') if q in k})], leer=True, folge=-1, fest=True, von=von, **{'t': 0, **k})
t('moosruecken', 'grasland', 'moosruecken', 'Gehen', -3, 11.5, -.95, [-8, 5, 8.6, 1.35], phase=.2, fov=36)
t('moosruecken-kopf', 'grasland', 'moosruecken', 'Gehen', -3, 11.5, -1.15, [-24, 3, 6.4, 1.35], phase=.1, fov=30)
t('kullerling', 'grasland', 'kullerling', 'Schnuppern', 7, 7.6, -.8, [-6, 14, 1.35, .13], phase=.3)
t('kullerling-kugel', 'grasland', 'kullerling_kugel', None, 7, 7.6, -.8, [-6, 14, 1.35, .0], lift=.165)
t('gratlaeufer', 'gebirge', 'gratlaeufer', 'Gehen', -1.0, 12.6, -.9, [-8, 4, 5.6, 1.0], phase=.1)
t('gratlaeufer-kopf', 'gebirge', 'gratlaeufer', 'Gehen', -1.0, 12.6, -1.0, [-4, 1, 2.9, 1.42], phase=.3)
t('uferstelzer', 'kueste', 'uferstelzer', 'Fischen', -7.2, -1.5, .5, [16, 3, 7.4, 1.45], phase=.1)
t('segelrochen', 'kueste', 'segelrochen', 'Gleiten', -7, 0, .9, [6, -10, 7.5, .1], phase=.2, lift=7)
t('duenenpflug', 'wueste', 'duenenpflug', 'Waermen', -3, 11.0, -.75, [-6, 13, 4.9, .3], phase=.5)
t('glimmer', 'wald', 'glimmer', 'Flattern', 5.5, 11, -.4, [10, 14, .62, 0], 'abend', phase=.2, lift=1.2)
p('tier-glimmer-schwarm', 'wald', 'abend', eye=[6.5, 2.2, 14], target=[3, 1.1, 4], fov=40, t=3)
# plants: pflanze = kind, nr = which one of the scene
def near(szene, kind, x, z):                                   # the plant of a scene that stands closest to a point
    q = json.loads((here / 'szenen' / (szene + '.json')).read_text())['items'][kind]
    return min(range(len(q)), key=lambda i: (q[i][0] - x) ** 2 + (q[i][2] - z) ** 2)


def free(szene, kind, d):                                      # number and compass angle with nothing big between camera and plant
    from math import cos, sin, radians, hypot
    items = json.loads((here / 'szenen' / (szene + '.json')).read_text())['items']
    big = [(q[0], q[2]) for k in ('federturm', 'kelchbaum', 'rutenholz1', 'rutenholz2', 'fels_wand', 'fels_platte') for q in items.get(k, [])]
    best = None
    for i, q in enumerate(items[kind]):
        for az in range(-30, 31, 6):
            if abs(q[0]) < 45 and -45 < q[2] < 4:
                ax, az_ = sin(radians(az)), cos(radians(az))
                gap = min((abs((x - q[0]) * az_ - (z - q[2]) * ax) - .13 * abs(d - ((x - q[0]) * ax + (z - q[2]) * az_)) for x, z in big if 1 < (x - q[0]) * ax + (z - q[2]) * az_ < d + 3), default=9)
                best = max(best or (-99,), (min(gap, 3) - .01 * hypot(q[0], q[2] + 10), i, az))
    return best[1:]


for id, szene, zeit, at, az, el, d, up in (
        ('schirmkrone', 'grasland', 'tag', (31, -10), -10, 2, 15, 3.4), ('kelchbaum', 'wald', 'tag', (3.8, -3.5), 20, 2, 13, 3.0), ('federturm', 'wald', 'tag', None, 0, 0, 19, 5.4),
        ('windfaecher', 'gebirge', 'tag', (12.5, -3.5), -14, 3, 8.5, 2.1), ('tonnenbaum', 'wueste', 'tag', (8.8, -1.5), 20, 3, 9, 1.8), ('stelzwurz', 'kueste', 'tag', (4.6, -6.5), 20, 3, 13, 2.6),
        ('flammenaloe', 'wueste', 'tag', (-5, 6), -10, 9, 3.0, .45), ('leuchtfarn', 'wald', 'abend', (7, 2), 10, 14, 3.0, .35), ('polsterstern', 'gebirge', 'tag', (4, 6), -15, 16, 2.6, .12)):
    nr, az = (near(szene, id, *at), az) if at else free(szene, id, d)
    p('pflanze-' + id, szene, zeit, pflanze=id, nr=nr, von=[az, el, d, up])
p('pflanze-laternenschilf', 'kueste', 'abend', eye=[4.6, 1.9, 10.6], target=[-.2, .9, 2.0], fov=40)
p('pflanze-graeser', 'grasland', eye=[-4.2, 1.25, 17.2], target=[-5.0, 1.02, 14.2], fov=46)
p('pflanze-niederwald', 'wald', eye=[4.4, 2.0, 12.6], target=[11.0, 1.5, 6.0], fov=44)
# player
f = lambda kind, clip, x, z, h, **k: dict(kind=kind, clip=clip, x=x, z=z, heading=h, **k)
p('figur-a', 'grasland', eye=[6.6, 2.1, 12.8], target=[7.3, 1.85, 6], fov=34, leer=True, extra=[f('figur_a', 'Stehen', 6.4, 7.6, -.25), f('figur_a', 'Stehen', 8.1, 7.6, 2.6, phase=.3)], t=1)
p('figur-b', 'grasland', eye=[6.6, 2.1, 12.8], target=[7.3, 1.85, 6], fov=34, leer=True, extra=[f('figur_b', 'Stehen', 6.4, 7.6, -.25), f('figur_b', 'Stehen', 8.1, 7.6, 2.6, phase=.3)], t=1)
p('figur-nah', 'grasland', eye=[5.9, 2.65, 9.7], target=[6.42, 2.45, 7.6], fov=30, leer=True, extra=[f('figur_a', 'Stehen', 6.4, 7.6, -.35)], t=1)
p('figur-gang', 'grasland', eye=[5.4, 2.2, 13.2], target=[7.6, 1.65, 6.5], fov=40, leer=True, extra=[f('figur_a', 'Gehen', 4.6, 7.4, 1.0), f('figur_b', 'Laufen', 7.4, 6.8, 1.0), f('figur_a', 'Anzeige', 9.6, 7.8, -.9)], t=.35)
p('hand-bohren', 'gebirge', eye=[-4.0, 0, 13.2], ground=1.75, target=[-5.2, 1.6, 9.2], fov=64, haende='bohren')
p('hand-bohrer', 'grasland', eye=[8.4, 0, 7.4], ground=1.75, target=[10.2, 2.0, 1.2], fov=64, haende='leer')
p('hand-kabel', 'grasland', eye=[4.0, 0, 3.8], ground=1.75, target=[6.3, 3.0, -4.0], fov=64, haende='kabel')
p('hand-abend', 'wald', 'abend', eye=[4.6, 0, 13.0], ground=1.75, target=[6.5, 1.8, 4.0], fov=64, haende='leer')
(here / 'bilder.json').write_text(json.dumps(B, indent=0))
