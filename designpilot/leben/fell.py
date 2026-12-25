"""Fine detail for the animals: creases at joints, veins, warts, and hair, moss or tentacles as tapered strips."""
from koerper import *

N3 = lambda *a: np.array(a, float)


def adern(p, freq, width=.09):
    """1 on thin branching lines."""
    return 1 - ramp(np.abs(noise(p, freq, 3)), width * .35, width)
