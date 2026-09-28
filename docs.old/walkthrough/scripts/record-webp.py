#!/usr/bin/env python3
"""Record a self-playing walkthrough (<name>.html) into an animated WebP/GIF.

The interactive .html can't animate inside a rendered .md on github.com (scripts
are stripped). An animated image CAN — `![](name.webp)` plays inline in the README.
This opens the .html headless, plays it through, screenshots frames, and encodes
an animated WebP (and optionally a GIF).

Usage:
    python wt/scripts/record-webp.py wt/BA/ba.html
    # -> wt/BA/ba.webp

    python wt/scripts/record-webp.py wt/BA/ba.html --gif --fps 8 --width 1000

Then embed in the .md:
    ![BA walkthrough](ba.webp)
    [Open the interactive walkthrough](ba.html)

Requires: playwright + Pillow (both present in this repo's env).
"""
from __future__ import annotations
import argparse, sys, time
from pathlib import Path


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("html", help="the self-playing <name>.html to record")
    ap.add_argument("--out", help="output image (default: <name>.webp next to the html)")
    ap.add_argument("--fps", type=int, default=8, help="capture frames per second (default 8)")
    ap.add_argument("--pace", type=float, default=3.0,
                    help="slow the ANIMATION itself while recording (3 = 3x slower, smooth). "
                         "This is the speed knob — raise it if the WebP feels too fast. Default 3.")
    ap.add_argument("--slow", type=float, default=1.0,
                    help="(advanced) stretch encoded frame duration; prefer --pace for smooth slowdown.")
    ap.add_argument("--width", type=int, default=1000, help="output width px (height scaled)")
    ap.add_argument("--max-seconds", type=int, default=90, help="safety cap on recording length")
    ap.add_argument("--gif", action="store_true", help="also write a .gif")
    ap.add_argument("--quality", type=int, default=72, help="WebP quality 0-100")
    ap.add_argument("--show-controls", action="store_true",
                    help="keep the Play/Prev/Next bar in the recording (hidden by default)")
    ap.add_argument("--with-prose", action="store_true",
                    help="include the .md prose + evidence box (default: capture content only)")
    args = ap.parse_args()

    import shutil, subprocess, tempfile
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        print("need playwright:", e); return 1
    if not shutil.which("ffmpeg"):
        print("need ffmpeg on PATH for reliable animated-image encoding."); return 1

    html = Path(args.html).resolve()
    if not html.exists():
        print(f"not found: {html}"); return 1
    out = Path(args.out) if args.out else html.with_suffix(".webp")

    interval = 1.0 / max(1, args.fps)
    tmp = Path(tempfile.mkdtemp(prefix="wtrec-"))
    n = 0

    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": args.width, "height": int(args.width * 0.78)},
                        device_scale_factor=1)
        # Slow the ANIMATION itself: patch setTimeout to multiply delays BEFORE the
        # engine (which runs on load) schedules its steps. Gives smooth, genuinely
        # slower motion — captured at normal fps.
        if args.pace and args.pace != 1.0:
            pg.add_init_script(f"""
              (() => {{ const P={args.pace}; const st=window.setTimeout;
                window.setTimeout=(fn,ms,...a)=>st(fn,(ms||0)*P,...a); }})();
            """)
        pg.goto(html.as_uri(), wait_until="domcontentloaded")
        pg.wait_for_timeout(600)
        # Record the CAPTURE ONLY: hide the prose (it already lives in the .md) and the
        # evidence-box chrome, and let the captured content fill the frame. The animation
        # (highlight/caption/bubble/cursor) still plays over it.
        if not args.with_prose:
            pg.add_style_tag(content=(
                ".wt-prose,.wt-evbar{display:none!important}"
                ".wt-evbox{border:none!important;box-shadow:none!important;margin:0!important;border-radius:0!important}"
                ".wt-evbody{padding:16px!important}"
            ))
        # Play, then hide the control bar so it isn't in the recording.
        try:
            pg.click("#wtPlay", timeout=3000)
        except Exception:
            print("  (no #wtPlay control found — recording static view)")
        if not args.show_controls:
            pg.add_style_tag(content=".wt-bar{display:none!important}")

        start = time.time()
        while time.time() - start < args.max_seconds:
            pg.screenshot(path=str(tmp / f"f{n:04d}.png"), type="png"); n += 1
            label = pg.eval_on_selector("#wtPlay", "el => el.textContent").strip() \
                if pg.query_selector("#wtPlay") else ""
            if n > 3 and "Play" in label and (time.time() - start) > 2:
                for _ in range(2):
                    pg.wait_for_timeout(int(interval * 1000))
                    pg.screenshot(path=str(tmp / f"f{n:04d}.png"), type="png"); n += 1
                break
            pg.wait_for_timeout(int(interval * 1000))
        b.close()

    if n == 0:
        print("no frames captured"); shutil.rmtree(tmp, ignore_errors=True); return 1

    # Encode with ffmpeg. The OUTPUT fps sets playback speed: capture fps / slow.
    out_fps = max(0.5, args.fps / max(0.1, args.slow))
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["ffmpeg", "-y", "-framerate", str(args.fps), "-i", str(tmp / "f%04d.png"),
           "-vf", f"fps={out_fps}", "-loop", "0", "-q:v", str(max(1, 100 - args.quality)),
           str(out)]
    rc = subprocess.call(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if rc == 0:
        print(f"Wrote {out}  ({out.stat().st_size // 1024} KB, {n} frames, "
              f"~{round(n/out_fps,1)}s playback @ {out_fps:g}fps)")
    else:
        print("ffmpeg webp encode failed"); shutil.rmtree(tmp, ignore_errors=True); return 1

    if args.gif:
        gif = out.with_suffix(".gif")
        pal = tmp / "pal.png"
        subprocess.call(["ffmpeg", "-y", "-i", str(tmp / "f%04d.png"),
                         "-vf", f"fps={out_fps},palettegen", str(pal)],
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.call(["ffmpeg", "-y", "-framerate", str(args.fps), "-i", str(tmp / "f%04d.png"),
                         "-i", str(pal), "-lavfi", f"fps={out_fps}[x];[x][1:v]paletteuse",
                         "-loop", "0", str(gif)],
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if gif.exists():
            print(f"Wrote {gif}  ({gif.stat().st_size // 1024} KB)")

    shutil.rmtree(tmp, ignore_errors=True)

    print(f"\nEmbed in the .md:\n    ![walkthrough]({out.name})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
