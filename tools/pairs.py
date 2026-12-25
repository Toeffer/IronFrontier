"""Side-by-side pair images (Godot left, Babylon right) plus mean luminance per image: python tools/pairs.py results/<run>/shots"""
import sys, pathlib
from PIL import Image, ImageStat
d = pathlib.Path(sys.argv[1])
for g in sorted(d.glob("*_godot.png")):
    b = g.with_name(g.name.replace("_godot", "_babylon"))
    if not b.exists():
        continue
    ig, ib = Image.open(g).convert("RGB"), Image.open(b).convert("RGB")
    lum = [round(ImageStat.Stat(i.convert("L")).mean[0], 1) for i in (ig, ib)]
    pair = Image.new("RGB", (1920, 540))
    pair.paste(ig.resize((960, 540)), (0, 0)); pair.paste(ib.resize((960, 540)), (960, 0))
    pair.save(d / g.name.replace("_godot.png", "_pair.jpg"), quality=85)
    print(g.name.replace("_godot.png", ""), "luminance godot/babylon", lum)
