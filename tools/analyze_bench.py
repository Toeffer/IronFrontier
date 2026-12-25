"""G5 analysis, same rules for both apps: python tools/analyze_bench.py results/<run>/bench [more dirs...]

Per run: frame time = difference of consecutive timestamps inside the 60 s window, n = number of frame times,
FPS = n / measured seconds, p95 = sorted frame time at index ceil(0.95*n) (1-based), slow = frames > 50 ms.
Per app+scene: median of the runs. Targets were fixed in IRON_FRONTIER_GODOT_TESTS.md before measuring.
Writes bench_summary.json and bench_summary.md into the first directory.
"""
import csv, json, math, pathlib, re, statistics, sys

TARGETS = {"S1": (60, 20), "S300": (60, 20), "S1000": (30, 40)}  # min FPS, max p95 ms; S0 has none
ROOT = pathlib.Path(__file__).resolve().parents[1]


def run_stats(path):
    r = json.loads(path.read_text(encoding="utf-8"))
    ts = r["frame_timestamps_us"]
    dt = [(b - a) / 1000 for a, b in zip(ts, ts[1:])]
    n = len(dt)
    assert n > 10, f"{path.name}: only {n} frames"
    s = sorted(dt)
    secs = (ts[-1] - ts[0]) / 1e6
    samples = r.get("samples", [])
    draw = [x["draw_calls"] for x in samples if "draw_calls" in x]
    return {
        "fps": n / secs, "p95_ms": s[math.ceil(0.95 * n) - 1], "slow_frames": sum(d > 50 for d in dt),
        "max_ms": s[-1], "frames": n, "seconds": secs, "draw_calls_median": statistics.median(draw) if draw else None,
        "load_ms": r.get("load_ms_to_first_frame"), "adapter": r.get("adapter"), "backend": r.get("backend", r.get("driver")),
        "viewport": r.get("viewport"),
    }


def visible_instances(scene, world):
    """Offline frustum count along the benchmark flight (bounding sphere r = 3 m), sampled every 0.5 s."""
    spec = world["scenes"][scene]
    if "field" not in spec:
        return None
    cols, rows = spec["field"]
    sp = world["field"]["spacing"]
    pts = [((c - (cols - 1) / 2) * sp, 1.5, (r - (rows - 1) / 2) * sp) for r in range(rows) for c in range(cols)]
    keys = world["flights"][spec["flight"]]
    fov = math.radians(world["render"]["fov_v_deg"]); aspect = 16 / 9
    ty = math.tan(fov / 2); tx = ty * aspect
    counts = []
    for k in range(121):
        t = k * 0.5
        for a, b in zip(keys, keys[1:]):
            if a["t"] <= t <= b["t"]:
                u = (t - a["t"]) / max(1e-6, b["t"] - a["t"])
                pos = [p + (q - p) * u for p, q in zip(a["pos"], b["pos"])]
                tgt = [p + (q - p) * u for p, q in zip(a["target"], b["target"])]
                break
        f = [q - p for p, q in zip(pos, tgt)]; fl = math.hypot(*f); f = [v / fl for v in f]
        rt = [f[2], 0, -f[0]]; rl = math.hypot(*rt); rt = [v / rl for v in rt]
        up = [rt[1] * f[2] - rt[2] * f[1], rt[2] * f[0] - rt[0] * f[2], rt[0] * f[1] - rt[1] * f[0]]
        n = 0
        for p in pts:
            d = [p[i] - pos[i] for i in range(3)]
            z = sum(d[i] * f[i] for i in range(3)); x = sum(d[i] * rt[i] for i in range(3)); y = sum(d[i] * up[i] for i in range(3))
            r = 3.0
            if z < -r or z > world["render"]["far"] + r:
                continue
            if abs(x) - r * math.sqrt(1 + tx * tx) > z * tx or abs(y) - r * math.sqrt(1 + ty * ty) > z * ty:
                continue
            n += 1
        counts.append(n)
    return {"created": cols * rows, "visible_mean": round(statistics.mean(counts), 1), "visible_max": max(counts),
            "visible_min": min(counts)}


def main(dirs):
    dirs = [pathlib.Path(d) for d in dirs]
    world = json.loads((ROOT / "shared" / "world" / "world.json").read_text(encoding="utf-8"))
    mem = {}
    for d in dirs:
        m = d / "process_memory.csv"
        if m.exists():
            for row in csv.DictReader(m.open(encoding="utf-8-sig")):
                mem.setdefault((row["app"], row["scene"]), []).append(float(row["peak_private_mb"]))  # private bytes: the working set swings with Windows trimming
    runs = {}
    for d in dirs:
        for f in sorted(d.glob("*.json")):
            m = re.fullmatch(r"(S\d+)_(godot|babylon(?:-webgl2)?)_(\d+)\.json", f.name)
            if m:
                runs.setdefault((m[2], m[1]), []).append({"run": int(m[3]), "file": f.name, **run_stats(f)})
    summary = []
    for (app, scene), rs in sorted(runs.items(), key=lambda kv: (kv[0][1], kv[0][0])):
        med = lambda k: statistics.median(r[k] for r in rs if r[k] is not None) if any(r[k] is not None for r in rs) else None
        row = {"app": app, "scene": scene, "runs": len(rs), "fps": med("fps"), "p95_ms": med("p95_ms"),
               "slow_frames": med("slow_frames"), "draw_calls": med("draw_calls_median"), "load_ms": med("load_ms"),
               "peak_private_mb": statistics.median(mem[(app, scene)]) if (app, scene) in mem else None,
               "adapter": rs[0]["adapter"], "backend": rs[0]["backend"], "viewport": rs[0]["viewport"], "per_run": rs}
        tgt = TARGETS.get(scene)
        row["target"] = None if not tgt else f">= {tgt[0]} FPS, p95 <= {tgt[1]} ms"
        row["pass"] = None if not tgt else (row["fps"] >= tgt[0] and row["p95_ms"] <= tgt[1] and len(rs) >= 3)
        summary.append(row)
    vis = {s: visible_instances(s, world) for s in world["scenes"]}
    out = dirs[0]
    (out / "bench_summary.json").write_text(json.dumps({"rows": summary, "visible": vis}, indent=1), encoding="utf-8")
    fmt = lambda v, d=1: "–" if v is None else f"{v:.{d}f}"
    lines = ["| Szene | App | Läufe | FPS (Median) | p95 ms | Frames > 50 ms | Draw Calls | Laden ms | Privat-Speicher MB | Ziel | Ergebnis |",
             "|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in summary:
        verdict = "–" if r["pass"] is None else ("bestanden" if r["pass"] else "nicht bestanden")
        lines.append(f"| {r['scene']} | {r['app']} | {r['runs']} | {fmt(r['fps'])} | {fmt(r['p95_ms'], 2)} | {fmt(r['slow_frames'], 0)} | "
                     f"{fmt(r['draw_calls'], 0)} | {fmt(r['load_ms'], 0)} | {fmt(r['peak_private_mb'], 0)} | {r['target'] or '–'} | {verdict} |")
    lines += ["", "Einzelläufe:", "", "| Datei | FPS | p95 ms | > 50 ms | max ms | Frames |", "|---|---|---|---|---|---|"]
    for r in summary:
        for x in r["per_run"]:
            lines.append(f"| {x['file']} | {x['fps']:.1f} | {x['p95_ms']:.2f} | {x['slow_frames']} | {x['max_ms']:.1f} | {x['frames']} |")
    lines += ["", "Sichtbare Instanzen entlang des Flugs (offline, Kugel r = 3 m, alle 0,5 s):", ""]
    lines += [f"- {s}: {v}" for s, v in vis.items() if v]
    (out / "bench_summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main(sys.argv[1:])
