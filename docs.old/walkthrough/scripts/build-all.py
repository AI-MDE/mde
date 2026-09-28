#!/usr/bin/env python3
"""Generate every walkthrough section in one go.

Finds every section spec (a *.json under steps/, excluding the top-level
walkthrough.json/toc) and runs refresh.py on each — capturing evidence, building
the interactive .html, and recording the animated .webp. New sections are picked
up automatically just by dropping a <name>.json in a step folder.

Usage (workbench running):
    python .mde/docs/walkthrough/scripts/build-all.py

    python .mde/docs/walkthrough/scripts/build-all.py --skip-capture   # rebuild only
    python .mde/docs/walkthrough/scripts/build-all.py --no-webp        # skip webp
    python .mde/docs/walkthrough/scripts/build-all.py --only ba        # one section by name
"""
from __future__ import annotations
import argparse, subprocess, sys
from pathlib import Path

HERE = Path(__file__).parent
WALKTHROUGH = HERE.parent          # .mde/docs/walkthrough
STEPS = WALKTHROUGH / "steps"
# JSONs that are NOT section specs (the viewer's TOC etc.)
IGNORE_NAMES = {"walkthrough.json", "toc.json"}


def section_jsons() -> list[Path]:
    out = []
    for p in sorted(STEPS.rglob("*.json")):
        if p.name in IGNORE_NAMES:
            continue
        # a section spec has a `steps` array — cheap check to skip stray json
        try:
            import json
            if "steps" not in json.loads(p.read_text(encoding="utf-8")):
                continue
        except Exception:
            continue
        out.append(p)
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-capture", action="store_true")
    ap.add_argument("--no-webp", action="store_true")
    ap.add_argument("--only", help="only sections whose json stem contains this text")
    ap.add_argument("--pace", type=float, default=3.0)
    ap.add_argument("--fps", type=int, default=8)
    ap.add_argument("--width", type=int, default=1000)
    args = ap.parse_args()

    jsons = section_jsons()
    if args.only:
        jsons = [j for j in jsons if args.only.lower() in j.stem.lower()]
    if not jsons:
        print("No section .json files found under steps/."); return 1

    print(f"Building {len(jsons)} walkthrough section(s):")
    for j in jsons:
        print(f"  - {j.relative_to(WALKTHROUGH)}")
    print()

    failures = []
    for j in jsons:
        print(f"=== {j.relative_to(WALKTHROUGH)} " + "=" * 20)
        cmd = [sys.executable, str(HERE / "refresh.py"), str(j),
               "--pace", str(args.pace), "--fps", str(args.fps), "--width", str(args.width)]
        if args.skip_capture:
            cmd.append("--skip-capture")
        if args.no_webp:
            cmd.append("--no-webp")
        rc = subprocess.call(cmd)
        if rc:
            failures.append(j.relative_to(WALKTHROUGH))
        print()

    if failures:
        print(f"[FAIL] {len(failures)} failed: " + ", ".join(str(f) for f in failures))
        return 1
    print(f"[OK] all {len(jsons)} section(s) built.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
