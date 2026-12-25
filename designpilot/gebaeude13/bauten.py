"""Pipes, signals and traffic in use. Parts: ../bauteile.py."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent)]
import bauteile as B
from bauteile import *

finishes = T.finishes
PORTS = {'Rohrnetz': dict(n=3, h=5.6, cam=.95), 'Regelung': dict(n=2, h=3.4, cam=.85), 'Verkehr': dict(n=3, h=3.6, cam=.92)}


def pipes():
    """Valve, straight pipe and branch; one arm returns along the front, the other rises to the platform."""
    grid([(pipe_valve, -4, 0, 0, 0, {}), (pipe, 0, 0, 0, 0, {}), (pipe_tee, 4, 0, 0, 0, {}),
          (pipe_curve, 4, -4, 0, 0, {}), (pipe, 0, -4, 0, 0, {}), (pipe_valve, -4, -4, 0, 0, {}),
          (pipe_riser, 4, 4, 90, 0, {}), (platform_deck, 4, 0, 0, 0, dict(rails='r')), (platform_deck, 0, 0, 0, 0, dict(rails='l')),
          (pipe_curve, 4, 0, 0, 1, {}), (pipe, 0, 0, 0, 1, {})])


def control():
    """The measuring point counts goods on the belt, the controller switches by its rule."""
    grid([(belt, -2, -2, 0, 0, dict(load=[(-1.0, 'crate'), (.6, 'red')])), (belt, 2, -2, 0, 0, dict(load=[(-1.0, 'crate'), (1.0, 'ingot')])),
          (signal_sensor, -2, .9, 0, 0, {}), (signal_controller, 1.9, 1.5, 0, 0, {})])


def traffic():
    """Track with signal, level crossing and road plates."""
    grid([(rail_track, -4, 0, 0, 0, {}), (rail_crossing, 0, 0, 0, 0, {}), (rail_signal, 4, 0, 0, 0, {}),
          (road, 0, -4, 0, 0, {}), (road, 0, 4, 0, 0, {}), (road, -4, -4, 0, 0, {}), (road, 4, -4, 0, 0, {}), (hand_cart, -3.4, -4.2, 0, 0, {})])


T.scene(globals(), HERE, PORTS, ['Rohrnetz', 'Regelung', 'Verkehr'], {'Rohrnetz': pipes, 'Regelung': control, 'Verkehr': traffic}, None)
STANDS = {k: ([(0, 90)], .35) for k in PORTS}      # no landing feet below these; ground() needs one, so it lies far outside

if __name__ == '__main__':
    g.export(sys.argv[-1], PARTS, HERE)
