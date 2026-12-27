"""Wie leicht lassen sich zwei Umrisse verwechseln? python umriss_mass.py <umrisse.jpg> <Liste der Arten> ...
Je Umriss der ähnlichste andere: gemeinsame Fläche durch Gesamtfläche, beide auf gleiche Höhe gebracht (1 = gleich)."""
import sys
import numpy as np
from PIL import Image

for sheet, names in zip(sys.argv[1::2], sys.argv[2::2]):
    names = open(names).read().split()
    image, shapes = np.array(Image.open(sheet).convert('L')), []
    for i in range(len(names)):
        cell = image[i // 7 * 170 + 2:i // 7 * 170 + 168, i % 7 * 270 + 2:i % 7 * 270 + 268].copy()
        cell[:20, :34] = 255                     # the number
        ys, xs = np.where(cell < 90)
        part = Image.fromarray(np.uint8(cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1] < 90) * 255)
        w = round(part.width * 100 / part.height)
        full = np.zeros((100, 400), bool)
        full[:, 200 - w // 2:200 - w // 2 + w] = np.array(part.resize((w, 100))) > 127
        shapes.append(full)
    near = [max((((a & b).sum() / (a | b).sum()), names[j]) for j, b in enumerate(shapes) if j != i) for i, a in enumerate(shapes)]
    value = np.array([v for v, _ in near])
    print(f'{sheet}: ähnlichster anderer Umriss im Mittel {value.mean():.2f}, über 0,75 sind {(value > .75).sum()} von {len(names)}')
    print('  ', ', '.join(f'{names[i]} ~ {near[i][1]} {near[i][0]:.2f}' for i in np.argsort(-value)[:6]))
