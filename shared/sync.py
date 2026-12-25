"""Copy shared sources into both apps and verify SHA-256 after copying (no absolute paths stored anywhere).

shared/assets/*.glb  -> godot/assets/, babylon/public/assets/
shared/world/world.json -> godot/data/, babylon/public/world/
Writes shared/SHA256SUMS.txt. Exit 1 on any mismatch.  Run: python -I shared/sync.py
"""
import hashlib
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)


def sha(p):
    with open(p, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def main():
    jobs = [(os.path.join(HERE, "assets", n), ["godot/assets", "babylon/public/assets"])
            for n in sorted(os.listdir(os.path.join(HERE, "assets"))) if n.endswith(".glb")]
    jobs.append((os.path.join(HERE, "world", "world.json"), ["godot/data", "babylon/public/world"]))
    lines, bad = [], 0
    for src, dests in jobs:
        h = sha(src)
        lines.append(f"{h}  {os.path.relpath(src, HERE).replace(os.sep, '/')}")
        for d in dests:
            dst_dir = os.path.join(LAB, d)
            os.makedirs(dst_dir, exist_ok=True)
            dst = os.path.join(dst_dir, os.path.basename(src))
            shutil.copyfile(src, dst)
            if sha(dst) != h:
                print("MISMATCH", dst)
                bad += 1
    with open(os.path.join(HERE, "SHA256SUMS.txt"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print(f"synced {len(jobs)} files to 2 apps, {bad} mismatches")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
