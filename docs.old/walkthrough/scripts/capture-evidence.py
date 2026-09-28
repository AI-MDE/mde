#!/usr/bin/env python3
"""Capture a workbench page as a self-contained evidence HTML file.

Snapshots one live workbench page (its rendered content + inlined CSS) into a
single portable HTML file — no external references, opens standalone, GitHub-ready.
Drop it into a section folder (wt/BA/, wt/Design/, ...) next to that section's
prose (.md) and steps (.json).

Usage (workbench must be running):
    python wt/scripts/capture-evidence.py \
        --source "file:specs/business/business-overview.md" \
        --out wt/BA/ba-evidence1.html \
        --folder "C:\\mde\\dev"

  --source  what to capture:
              dashboard                 -> the rendered dashboard panel
              file:<repo/rel/path.md>   -> a spec/plan/doc via /api/file
  --out     the evidence file to write.
  --folder  project root (default: cwd).  --url  workbench base (default :8081).

Requires: playwright (for `dashboard`); file: sources use /api/file (no browser).
"""
from __future__ import annotations
import argparse, base64, json, mimetypes, re, sys, urllib.parse, urllib.request
from pathlib import Path


def http_get(url: str) -> str:
    with urllib.request.urlopen(url, timeout=15) as r:
        return r.read().decode("utf-8", "replace")


def inline_images(html: str, base_url: str) -> str:
    """Replace <img src="/..."> (and other non-data src) with base64 data: URIs so the
    capture has zero external references (portable / GitHub-ready)."""
    def repl(m):
        src = m.group(2)
        if src.startswith("data:"):
            return m.group(0)
        full = src if src.startswith("http") else base_url.rstrip("/") + "/" + src.lstrip("/")
        try:
            with urllib.request.urlopen(full, timeout=15) as r:
                raw = r.read()
            mime = mimetypes.guess_type(full)[0] or "image/png"
            b64 = base64.b64encode(raw).decode("ascii")
            return f'{m.group(1)}src="data:{mime};base64,{b64}"'
        except Exception:
            # Can't fetch it — drop the src so it doesn't dangle (leave alt text).
            return f'{m.group(1)}src="" data-missing="{src}"'
    return re.sub(r'(<img\b[^>]*?\s)src="([^"]+)"', repl, html, flags=re.IGNORECASE)


def css_hrefs_and_text(url: str, folder: str) -> str:
    """Fetch the workbench shell to discover stylesheet hrefs, then inline them."""
    import re
    shell = http_get(f"{url}/?folder={urllib.parse.quote(folder)}")
    hrefs = re.findall(r'<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"', shell)
    hrefs += re.findall(r'<link[^>]+href="([^"]+\.css[^"]*)"', shell)
    seen, css = set(), []
    for h in hrefs:
        if h in seen:
            continue
        seen.add(h)
        full = h if h.startswith("http") else f"{url}/{h.lstrip('/')}"
        try:
            css.append(http_get(full))
        except Exception as ex:
            print(f"  (could not inline {h}: {ex})")
    return "\n".join(css)


def capture_file(url: str, folder: str, path: str) -> str:
    """A doc page: fetch rendered {html} from /api/file (no browser needed)."""
    api = f"{url}/api/file?path={urllib.parse.quote(path)}&folder={urllib.parse.quote(folder)}"
    data = json.loads(http_get(api))
    return f'<article id="doc" class="doc-view">{data.get("html","")}</article>'


def _run_interactions(pg, steps):
    """Run a small list of pre-capture interactions so you can OPEN things
    (a test, an expander, a row) before the snapshot. Each step is one of:
        {"click": "<selector-or-text>"}   click it (text= matches by text)
        {"clickAll": "<selector>"}        click every match (e.g. expand all)
        {"wait": 600}                     pause ms
        {"waitFor": "<selector>"}         wait until it appears
        {"scrollTo": "<selector>"}        scroll it into view
    Selectors: a CSS selector, or "text=Some label" to match by visible text.
    """
    def find(sel):
        if sel.startswith("text="):
            label = sel[5:]
            return ("""(t) => { const el=[...document.querySelectorAll('button,a,summary,li,td,th,span,div')]
                       .find(e => e.textContent.trim().toLowerCase().includes(t.toLowerCase()));
                       return el; }""", label)
        return None
    for st in steps or []:
        if "click" in st:
            sel = st["click"]; f = find(sel)
            if f: ok = pg.evaluate(f[0].replace("return el;", "if(el){el.click();return true;}return false;"), f[1])
            else:
                try: pg.click(sel, timeout=3000); ok = True
                except Exception: ok = False
            if not ok: print(f"  (interact click not found: {sel})")
        elif "clickAll" in st:
            n = pg.eval_on_selector_all(st["clickAll"], "els => { els.forEach(e=>e.click()); return els.length; }")
            print(f"  (clicked {n}x {st['clickAll']})")
        elif "waitFor" in st:
            try: pg.wait_for_selector(st["waitFor"], timeout=8000)
            except Exception: print(f"  (waitFor timed out: {st['waitFor']})")
        elif "scrollTo" in st:
            try: pg.eval_on_selector(st["scrollTo"], "el => el.scrollIntoView({block:'center'})")
            except Exception: pass
        elif "wait" in st:
            pg.wait_for_timeout(int(st["wait"]))
        pg.wait_for_timeout(150)


def capture_dashboard(url: str, folder: str, tab: str = "", interact=None) -> str:
    """The dashboard renders client-side; needs a headless browser."""
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        print("playwright needed for --source dashboard:", e); sys.exit(1)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1280, "height": 900})
        pg.goto(f"{url}/?folder={urllib.parse.quote(folder)}", wait_until="domcontentloaded", timeout=15000)
        try: pg.wait_for_selector(".dash-card, .dash-tab", timeout=15000)
        except Exception: pass
        pg.wait_for_timeout(1000)
        # Optional: click a dashboard TAB (Overview | Plans | Business | Design | UI)
        # before capturing, so we snapshot that tab's panel, not the default Overview.
        if tab:
            clicked = pg.evaluate(
                """(name) => { const t=[...document.querySelectorAll('.dash-tab, [role=tab], button')]
                     .find(b => b.textContent.trim().toLowerCase()===name.toLowerCase());
                     if(t){ t.click(); return true; } return false; }""", tab)
            if not clicked:
                print(f"  (tab '{tab}' not found — capturing the default view)")
            pg.wait_for_timeout(900)
        # Optional pre-capture interactions (open a test, expand rows, ...).
        if interact:
            _run_interactions(pg, interact)
        # Prefer the active tab panel if one exists, else the whole dashboard-main.
        for cand in [".dash-tab-panel.active", ".dashboard-main", "main"]:
            if pg.query_selector(cand):
                html = pg.eval_on_selector(cand, "el => el.outerHTML"); break
        else:
            html = pg.eval_on_selector("body", "el => el.innerHTML")
        b.close()
        return html


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", required=True, help="dashboard | file:<path>")
    ap.add_argument("--out", required=True)
    ap.add_argument("--folder", default=str(Path.cwd()))
    ap.add_argument("--url", default="http://localhost:8081")
    ap.add_argument("--interact", help='JSON list of pre-capture steps, e.g. \'[{"click":"text=Employee"},{"wait":400}]\'')
    args = ap.parse_args()

    interact = json.loads(args.interact) if args.interact else None
    css = css_hrefs_and_text(args.url, args.folder)
    # `dashboard` or `dashboard:<Tab>` (Overview | Plans | Business | Design | UI)
    if args.source == "dashboard" or args.source.startswith("dashboard:"):
        tab = args.source.split(":", 1)[1] if ":" in args.source else ""
        body = capture_dashboard(args.url, args.folder, tab, interact)
    elif args.source.startswith("file:"):
        body = capture_file(args.url, args.folder, args.source[5:])
    else:
        print("--source must be 'dashboard', 'dashboard:<Tab>', or 'file:<path>'"); return 1

    # Inline any <img> so the capture has no external references (portable).
    body = inline_images(body, args.url)

    out = Path(args.out); out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        "<!doctype html>\n<html><head><meta charset=\"utf-8\">"
        f"<title>{out.stem} (evidence)</title>\n<style>\n{css}\n"
        "body{margin:0;padding:24px} #doc{max-width:900px;margin:0 auto}\n"
        ".dashboard-main{width:100%!important;max-width:100%!important}\n"
        "</style></head>\n"
        f"<body>{body}</body></html>\n", encoding="utf-8")

    txt = out.read_text(encoding="utf-8")
    portable = not any(s in txt for s in ['href="/', 'src="/', 'href="http', "<link"])
    print(f"Wrote {out}  ({len(txt)//1024} KB)  self-contained: {portable}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
