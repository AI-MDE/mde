#!/usr/bin/env python3
"""Refresh a section's self-playing walkthrough in one command.

Reads a section's steps JSON, (re)captures its evidence to a temp .build/ file,
then bakes the self-playing <name>.html. The evidence file is an intermediate —
you never edit or ship it; this regenerates it.

The JSON declares its own sources:
    {
      "capture":  "file:specs/business/business-overview.md",   # what to snapshot
      "evidence": ".build/ba-evidence1.html",                    # temp file (gitignored)
      "steps":    [ ... ]
    }

Usage (workbench running):
    python wt/scripts/refresh.py wt/BA/ba.json --folder "C:\\mde\\dev"
    # -> (re)captures .build/ba-evidence1.html, writes wt/BA/ba.html

    python wt/scripts/refresh.py wt/BA/ba.json --skip-capture   # rebuild only (steps changed)

You author:  <name>.md (prose) + <name>.json (steps).
You ship:    <name>.html (self-playing, self-contained).
"""
from __future__ import annotations
import argparse, json, subprocess, sys
from pathlib import Path

HERE = Path(__file__).parent


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("steps", help="a section's <name>.json")
    ap.add_argument("--folder", default=None,
                    help="the PROJECT the evidence is captured from. Overrides the JSON's "
                         "`project` field; defaults to the JSON's `project`, else the cwd.")
    ap.add_argument("--url", default="http://localhost:8081")
    ap.add_argument("--skip-capture", action="store_true",
                    help="only rebuild the .html from existing evidence (steps changed)")
    ap.add_argument("--no-webp", action="store_true", help="skip recording the .webp")
    ap.add_argument("--pace", type=float, default=3.0, help="webp animation slowdown (default 3)")
    ap.add_argument("--fps", type=int, default=8, help="webp frames per second (default 8)")
    ap.add_argument("--width", type=int, default=1000, help="webp width px (default 1000)")
    args = ap.parse_args()

    import re as _re
    def slug(s):
        s = _re.sub(r"^file:", "", str(s)); s = _re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-").lower()
        return s or "ev"

    steps_path = Path(args.steps)
    spec = json.loads(steps_path.read_text(encoding="utf-8"))
    section = steps_path.parent

    # Which project to capture evidence from: --folder wins, else the JSON's `project`,
    # else the current directory. This lets each walkthrough section name its own project.
    folder = args.folder or spec.get("project") or str(Path.cwd())
    if not args.skip_capture:
        print(f"project (evidence source): {folder}")

    # Normalize evidence to a list of {id, capture, file}. Supports:
    #   evidence: [ {id, capture, title}, ... ]     (multi)
    #   capture: "file:..."  (+ optional evidence:"path")   (single, legacy)
    ev_list = []
    raw = spec.get("evidence")
    if isinstance(raw, list):
        for i, e in enumerate(raw):
            eid = e.get("id") or f"ev{i+1}"
            ev_list.append({"id": eid, "capture": e.get("capture"),
                            "project": e.get("project"),   # optional per-evidence project override
                            "interact": e.get("interact"), # optional pre-capture steps (open a test, expand rows)
                            "file": f".build/{steps_path.stem}-{slug(eid)}.html"})
    else:
        cap = spec.get("capture")
        f = raw if isinstance(raw, str) else f".build/{steps_path.stem}-evidence1.html"
        ev_list.append({"id": "main", "capture": cap, "project": None,
                        "interact": spec.get("interact"), "file": f})

    if not args.skip_capture:
        missing = [e for e in ev_list if not e["capture"]]
        if missing:
            print(f"! {steps_path.name}: evidence without a `capture` source — add capture: \"file:<path>\" "
                  f"or run --skip-capture.")
            return 1
        for n, e in enumerate(ev_list, 1):
            out = section / e["file"]; out.parent.mkdir(parents=True, exist_ok=True)
            ev_folder = e.get("project") or folder   # per-evidence project, else section project
            print(f"[{n}/{len(ev_list)}] capturing {e['capture']} ({ev_folder}) -> {out}")
            cmd = [sys.executable, str(HERE / "capture-evidence.py"),
                   "--source", e["capture"], "--out", str(out),
                   "--folder", ev_folder, "--url", args.url]
            if e.get("interact"):
                cmd += ["--interact", json.dumps(e["interact"])]
            rc = subprocess.call(cmd)
            if rc:
                return rc

    for e in ev_list:
        if not (section / e["file"]).exists():
            print(f"! evidence not found: {section / e['file']} (run without --skip-capture first)")
            return 1

    print(f"building self-playing {steps_path.with_suffix('.html').name}")
    rc = subprocess.call([sys.executable, str(HERE / "build-evidence.py"), "--steps", str(steps_path)])
    if rc:
        return rc

    # Record the animated WebP too (the .md-embeddable version) unless told not to.
    if not args.no_webp:
        html_path = steps_path.with_suffix(".html")
        print(f"recording {html_path.with_suffix('.webp').name}")
        rc = subprocess.call([sys.executable, str(HERE / "record-webp.py"), str(html_path),
                              "--pace", str(args.pace), "--fps", str(args.fps),
                              "--width", str(args.width)])
        if rc:
            return rc

    print(f"\n[done] {steps_path.stem}.html (interactive) + {steps_path.stem}.webp (for the .md)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
