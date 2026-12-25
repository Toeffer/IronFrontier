"""Same scene builder as ../gebaeude, fed by the bauten.py in this folder."""
import runpy
from pathlib import Path

build = runpy.run_path(str(Path(__file__).resolve().parent.parent / 'gebaeude' / 'variant.py'))['build']
