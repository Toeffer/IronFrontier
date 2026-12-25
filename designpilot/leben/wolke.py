"""Tileable cloud volume for the sky: R = billowy shape, G = soft weather.  wolke.py (any Python with NumPy)"""
import numpy as np
from pathlib import Path
n = 96
rng = np.random.default_rng(3)
g = (np.stack(np.meshgrid(*[np.arange(n)] * 3, indexing='ij'), -1) + .5) / n


def worley(k):
    pts = rng.random((k, k, k, 3))
    c = np.floor(g * k).astype(int)
    d = np.full((n, n, n), 9.)
    for o in np.ndindex(3, 3, 3):
        q = c + np.array(o) - 1
        p = q + pts[tuple(np.moveaxis(q % k, -1, 0))]
        d = np.minimum(d, ((g * k - p) ** 2).sum(-1))
    return 1 - np.clip(np.sqrt(d), 0, 1)


def smooth_noise(k):
    v = rng.random((k, k, k))
    q = g * k - .5
    i = np.floor(q).astype(int)
    f = q - i
    f = f * f * (3 - 2 * f)
    out = 0
    for o in np.ndindex(2, 2, 2):
        w = np.prod(np.where(np.array(o), f, 1 - f), -1)
        out = out + w * v[tuple(np.moveaxis((i + np.array(o)) % k, -1, 0))]
    return out


def level(a):
    lo, hi = np.percentile(a, (1, 99.5))
    return np.clip((a - lo) / (hi - lo), 0, 1)


soft = level(smooth_noise(4) * .5 + smooth_noise(8) * .3 + smooth_noise(16) * .2)
bill = level(worley(5) * .55 + worley(11) * .28 + worley(22) * .17)
shape = level(bill * (.55 + .45 * soft))
out = np.stack([shape, level(smooth_noise(3) * .5 + smooth_noise(6) * .3 + smooth_noise(12) * .2)], -1)
(Path(__file__).parent / 'planet' / 'wolke.bin').write_bytes((out * 255).astype(np.uint8).tobytes())
print('wolke', out.shape, shape.mean().round(2))
