# contact sheet: python out/blatt.py ziel.jpg breite spalten bild...
import sys
from PIL import Image
z,b,s=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);im=[Image.open(p).convert('RGB') for p in sys.argv[4:]]
im=[i.resize((b,round(i.height*b/i.width)),Image.LANCZOS) for i in im];h=max(i.height for i in im);n=-(-len(im)//s)
o=Image.new('RGB',(b*s,h*n))
for k,i in enumerate(im):o.paste(i,(k%s*b,k//s*h))
o.save(z,quality=86)
