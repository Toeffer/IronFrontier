"""Contact sheet: bogen.py <out.jpg> <columns> <width> <images...>"""
import sys
from PIL import Image
out, cols, w, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in files]
h = round(w * ims[0].height / ims[0].width)
S = Image.new('RGB', (cols * w, -(-len(ims) // cols) * h))
for i, m in enumerate(ims):
    S.paste(m.resize((w, h), Image.LANCZOS), (i % cols * w, i // cols * h))
S.save(out, quality=88)
