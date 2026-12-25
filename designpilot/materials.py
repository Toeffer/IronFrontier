"""Fetch just the CC0 maps used by the local valley. No account or API key."""
import concurrent.futures
import json
import hashlib
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent / "assets"
def read(url):
    with urlopen(Request(url, headers={"User-Agent": "IronFrontier-DesignLabor/1.0"}),timeout=45) as r:
        return r.read()

def fetch(name):
    api = "https://api.polyhaven.com/"
    info = json.loads(read(api+"info/"+name))
    metadata = json.loads(read(api+"files/"+name))
    entry = dict(license="CC0", url="https://polyhaven.com/a/"+name, authors=info["authors"], files={})
    for key in ["Diffuse", "nor_gl"]:
        item = metadata[key]["1k"]["jpg"]
        if not item["url"].startswith("https://dl.polyhaven.org/file/ph-assets/Textures/"):
            raise ValueError(item["url"])
        path = ROOT / (name+"_"+key+".jpg")
        data = path.read_bytes() if path.exists() else read(item["url"])
        if hashlib.md5(data).hexdigest()!=item["md5"]:
            raise ValueError(f"{name} checksum")
        if not path.exists():
            path.write_bytes(data)
        entry["files"][path.name]=item["url"]
        print(path.name,len(data),flush=True)
    return entry

if __name__=="__main__":
    ROOT.mkdir(exist_ok=True)
    names=["rock_face_03","rocky_terrain_02","brown_mud_03","concrete_floor_02","bark_brown_02"]
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        entries=dict(zip(names,pool.map(fetch,names)))
    (ROOT/"polyhaven.json").write_text(json.dumps(entries,indent=2),encoding="utf-8")
