"""Conveyors in use: both belt speeds with bends, splitter and merger, lift to an upper storey. Parts: ../bauteile.py."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import bauteile as B
from bauteile import *

finishes = T.finishes
PORTS = {'Baender': dict(n=3, h=2.6, cam=.92), 'Weichen': dict(n=3, h=3.2, cam=.92), 'Foerderlift': dict(n=3, h=8.4, cam=.95)}


def belts_both():
    """Slow belt along the front and up the right side, fast belt inside it."""
    grid([(belt, -4, -4, 0, 0, dict(load=[(-1.2, 'ingot'), (.7, 'ingot')])), (belt, 0, -4, 0, 0, dict(load=[(-1.2, 'copper'), (.8, 'crate')])),
          (curve, 4, -4, 0, 0, dict(load=[(38, 'red')])), (belt, 4, 0, 90, 0, dict(load=[(-1.1, 'plastic'), (1.0, 'crate')])), (belt, 4, 4, 90, 0, dict(load=[(.1, 'dark')])),
          (belt, -4, 0, 0, 0, dict(mk2=True, load=[(-1.4, 'dark'), (-.3, 'crate'), (.9, 'red')])), (curve, 0, 0, 0, 0, dict(mk2=True, load=[(20, 'crate'), (68, 'dark')])),
          (belt, 0, 4, 90, 0, dict(mk2=True, load=[(-1.0, 'crate'), (.4, 'plastic'), (1.5, 'crate')]))])


def junctions():
    """One line is split into three and merged again."""
    grid([(splitter, -4, 0, 0, 0, dict(load=[(-1.55, 0, 'crate'), (0, 0, 'red'), (0, 1.55, 'crate')])), (belt, 0, 0, 0, 0, dict(load=[(-1.0, 'crate'), (.9, 'red')])),
          (merger, 4, 0, 0, 0, dict(load=[(0, 0, 'crate'), (1.6, 0, 'red'), (0, -1.6, 'crate')])),
          (curve, -4, 4, 180, 0, dict(load=[(45, 'crate')])), (belt, 0, 4, 0, 0, dict(load=[(-.6, 'crate'), (1.1, 'crate')])), (curve, 4, 4, 90, 0, dict(load=[(45, 'red')])),
          (curve, -4, -4, -90, 0, dict(load=[(40, 'red')])), (belt, 0, -4, 0, 0, dict(load=[(-1.0, 'red'), (.5, 'crate')])), (curve, 4, -4, 0, 0, dict(load=[(30, 'crate')]))])


def storeys():
    """The lift carries goods to a belt on the platform; stairs lead up, a wall closes the rear."""
    grid([(belt, -4, 0, 0, 0, dict(load=[(-1.3, 'crate'), (-.1, 'red'), (1.2, 'crate')])), (lift, 0, 0, 0, 0, {}),
          (platform_deck, 4, 0, 0, 0, dict(rails='b')),
          (belt, 4, 0, 0, 1, dict(load=[(-1.0, 'crate'), (.8, 'dark')])),
          (stairs, 4, -4, 0, 0, {}), (wall_panel, -4, 4, 0, 0, {}), (wall_panel, 0, 4, 0, 0, {}), (wall_panel, 4, 4, 0, 0, {}), (hand_cart, -.6, -4.1, 24, 0, {})])


T.scene(globals(), HERE, PORTS, ['Baender', 'Weichen', 'Foerderlift'], {'Baender': belts_both, 'Weichen': junctions, 'Foerderlift': storeys}, None)
STANDS = {k: ([(0, 90)], .35) for k in PORTS}      # no landing feet below these; ground() needs one, so it lies far outside

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
