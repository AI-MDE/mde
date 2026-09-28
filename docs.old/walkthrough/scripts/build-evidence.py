#!/usr/bin/env python3
"""Bake a self-playing walkthrough into an evidence HTML file.

Takes a captured evidence page + its steps JSON and injects a compact animation
engine + the steps, producing ONE self-contained HTML file that PLAYS the
walkthrough on open (scroll / highlight / caption / bubble / cursor, with
Play/Prev/Next controls). No server, no external files — GitHub-ready.

Usage:
    python wt/scripts/build-evidence.py --steps wt/BA/ba.json
    # -> writes the self-playing file next to the evidence, e.g. wt/BA/ba.html
    # (the `evidence` field in the JSON names the captured page to animate over)

    # or be explicit:
    python wt/scripts/build-evidence.py \
        --evidence wt/BA/ba-evidence1.html --steps wt/BA/ba.json --out wt/BA/ba.html
"""
from __future__ import annotations
import argparse, html as _html, json, re
from pathlib import Path


def md_to_html(md: str) -> str:
    """Markdown -> HTML. Uses python-markdown if available, else a tiny fallback."""
    try:
        import markdown
        return markdown.markdown(md, extensions=["extra", "sane_lists"])
    except Exception:
        # minimal fallback: headings, bold, italics, links, paragraphs
        out = []
        for block in md.split("\n\n"):
            b = block.strip()
            if not b:
                continue
            m = re.match(r"^(#{1,6})\s+(.*)$", b)
            if m:
                lvl = len(m.group(1)); out.append(f"<h{lvl}>{_inline(m.group(2))}</h{lvl}>")
            elif all(l.strip().startswith(("- ", "* ")) for l in b.splitlines()):
                items = "".join(f"<li>{_inline(l.strip()[2:])}</li>" for l in b.splitlines())
                out.append(f"<ul>{items}</ul>")
            else:
                out.append(f"<p>{_inline(b)}</p>")
        return "\n".join(out)


def _inline(s: str) -> str:
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)
    s = re.sub(r"`(.+?)`", r"<code>\1</code>", s)
    s = re.sub(r"\[(.+?)\]\((.+?)\)", r'<a href="\2">\1</a>', s)
    return s


PROSE_CSS = r"""
<style id="wt-prose-css">
.wt-prose{max-width:820px;margin:0 auto 8px;padding:8px 4px 24px;border-bottom:1px solid #2a2f3d;
  font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1b2030}
.wt-prose h1{font-size:28px;margin:.2em 0 .4em} .wt-prose h2{font-size:20px;margin:1.2em 0 .4em}
.wt-prose h3{font-size:16px;margin:1em 0 .3em} .wt-prose p{margin:.6em 0}
.wt-prose ul{margin:.4em 0 .8em 1.2em} .wt-prose li{margin:.2em 0}
.wt-prose code{background:#f0f2f8;border:1px solid #dde2ee;border-radius:5px;padding:1px 5px;font-size:.9em}
.wt-prose a{color:#2f6bff}
.wt-prose{border-bottom:none}
/* Evidence card — a distinct boxed panel so the captured output reads as separate. */
.wt-evbox{max-width:900px;margin:8px auto 40px;border:1px solid #d3d9e6;border-radius:14px;
  background:#fff;box-shadow:0 6px 24px rgba(20,26,45,.08);overflow:hidden}
.wt-evbar{display:flex;align-items:center;gap:10px;padding:11px 16px;
  background:linear-gradient(90deg,#eef3ff,#f6f8ff);border-bottom:1px solid #e0e6f2;
  font:600 13px system-ui;color:#2f3a52}
.wt-evbar .dot{width:9px;height:9px;border-radius:50%;background:#5b9dff;box-shadow:0 0 0 3px #dbe7ff}
.wt-evbar .tag{margin-left:auto;font:600 11px system-ui;letter-spacing:.08em;text-transform:uppercase;
  color:#7a86a0;background:#fff;border:1px solid #e0e6f2;border-radius:999px;padding:2px 10px}
.wt-evbody{padding:20px 22px}
.wt-ev[hidden]{display:none}
.wt-ev #doc,.wt-ev .doc-view,.wt-ev .dashboard-main{max-width:100%!important;margin:0!important;padding:0!important}
@media (prefers-color-scheme:dark){
  .wt-prose{color:#e6e9ef} .wt-prose code{background:#1e222e;border-color:#2a2f3d}
  .wt-evbox{background:#141821;border-color:#2a2f3d;box-shadow:0 6px 24px rgba(0,0,0,.35)}
  .wt-evbar{background:linear-gradient(90deg,#1a2030,#141821);border-color:#2a2f3d;color:#c7d0e0}
  .wt-evbar .tag{background:#1e222e;border-color:#2a2f3d;color:#9aa3b2}
}
</style>
"""

ENGINE_CSS = r"""
<style id="wt-engine-css">
:root{--wt-accent:#5b9dff;--wt-hi:#ffd24a;--wt-panel:#171a23;--wt-border:#2a2f3d;--wt-text:#e6e9ef}
.wt-spot{position:fixed;pointer-events:none;z-index:2147483000;border-radius:10px;opacity:0;
  box-shadow:0 0 0 3px var(--wt-hi),0 0 0 9999px rgba(6,8,14,.55);transition:all .5s cubic-bezier(.22,.61,.36,1)}
.wt-spot.on{opacity:1}
.wt-cap{position:fixed;z-index:2147483001;left:50%;bottom:84px;transform:translateX(-50%) translateY(12px);
  max-width:min(560px,82vw);background:var(--wt-panel);color:var(--wt-text);border:1px solid var(--wt-border);
  border-radius:14px;padding:14px 18px;box-shadow:0 12px 40px rgba(0,0,0,.4);opacity:0;pointer-events:none;
  transition:opacity .35s,transform .35s;font:15px/1.5 system-ui,sans-serif}
.wt-cap.on{opacity:1;transform:translateX(-50%) translateY(0)}
.wt-cap b{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--wt-accent);margin-bottom:4px}
.wt-bub{position:fixed;z-index:2147483001;max-width:280px;background:var(--wt-accent);color:#fff;border-radius:12px;
  padding:11px 14px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);opacity:0;
  transform:translateY(6px) scale(.96);pointer-events:none;transition:opacity .3s,transform .3s,left .4s,top .4s}
.wt-bub.on{opacity:1;transform:none}
.wt-bub .tail{position:absolute;width:14px;height:14px;background:var(--wt-accent);transform:rotate(45deg);border-radius:2px}
.wt-bub[data-side=top] .tail{bottom:-6px;left:50%;margin-left:-7px}
.wt-bub[data-side=bottom] .tail{top:-6px;left:50%;margin-left:-7px}
.wt-bub[data-side=left] .tail{right:-6px;top:50%;margin-top:-7px}
.wt-bub[data-side=right] .tail{left:-6px;top:50%;margin-top:-7px}
.wt-cur{position:fixed;z-index:2147483002;width:22px;height:22px;pointer-events:none;opacity:0;
  transition:transform .7s cubic-bezier(.22,.61,.36,1),opacity .3s;filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))}
.wt-cur.on{opacity:1}
.wt-bar{position:fixed;z-index:2147483003;left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:8px;
  align-items:center;background:var(--wt-panel);border:1px solid var(--wt-border);border-radius:12px;padding:8px 12px;
  box-shadow:0 8px 30px rgba(0,0,0,.4);font:13px system-ui,sans-serif}
.wt-bar button{background:#1e222e;color:var(--wt-text);border:1px solid var(--wt-border);border-radius:8px;
  padding:7px 12px;font-weight:600;cursor:pointer}
.wt-bar button:hover{border-color:var(--wt-accent)}
.wt-bar .p{background:var(--wt-accent);color:#fff;border-color:transparent}
.wt-bar .c{color:#9aa3b2;min-width:44px;text-align:center}
</style>
"""

ENGINE_JS = r"""
<script id="wt-engine-js">
(function(){
  const STEPS = __STEPS__;
  // Multiple evidences share ONE box (.wt-evbody); only the active one is shown.
  // Selectors resolve INSIDE the active evidence, so #domain never matches the prose
  // above or a different evidence.
  const EVS = [...document.querySelectorAll('.wt-ev')];
  let activeEv = EVS[0] || null;
  function showEv(id){
    if(!EVS.length) return;
    const target = EVS.find(e=>e.dataset.evId===id) || EVS[0];
    EVS.forEach(e=>e.hidden = (e!==target));
    activeEv = target;
    const label = document.querySelector('.wt-evbar .title');
    if(label) label.textContent = target.dataset.evTitle || '';
  }
  const scope = () => activeEv || document.querySelector('.doc-view, #doc, .dashboard-main, main') || document;
  const q=(s)=>scope().querySelector(s) || document.querySelector(s);
  const spot=document.createElement('div');spot.className='wt-spot';document.body.appendChild(spot);
  const cap=document.createElement('div');cap.className='wt-cap';cap.innerHTML='<b></b><span></span>';document.body.appendChild(cap);
  const bub=document.createElement('div');bub.className='wt-bub';bub.innerHTML='<span></span><div class="tail"></div>';document.body.appendChild(bub);
  const cur=document.createElement('div');cur.className='wt-cur';
  cur.innerHTML='<svg width=22 height=22 viewBox="0 0 22 22"><path d="M2 2 L2 17 L6.5 12.5 L9.5 19 L12 18 L9 11.5 L15 11.5 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  document.body.appendChild(cur);
  const bar=document.createElement('div');bar.className='wt-bar';
  bar.innerHTML='<button id="wtPrev">‹</button><button class="p" id="wtPlay">▶ Play</button><button id="wtNext">›</button><span class="c" id="wtC"></span>';
  document.body.appendChild(bar);

  const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
  const rect=(s)=>{const e=s?q(s):null;return e?{e,r:e.getBoundingClientRect()}:null;};
  function setCap(t,st){cap.querySelector('span').textContent=t||'';cap.querySelector('b').textContent=st||'';cap.classList.toggle('on',!!(t||st));}
  function hi(s,pad){pad=pad||8;const h=rect(s);if(!h)return;const r=h.r;spot.style.left=(r.left-pad)+'px';spot.style.top=(r.top-pad)+'px';spot.style.width=(r.width+pad*2)+'px';spot.style.height=(r.height+pad*2)+'px';spot.classList.add('on');}
  function clearHi(){spot.classList.remove('on');}
  function scrollTo(s){const e=q(s);if(e)e.scrollIntoView({behavior:'smooth',block:'center'});}
  function curTo(s){const h=rect(s);if(!h)return;const r=h.r;cur.classList.add('on');cur.style.transform='translate('+(r.left+Math.min(r.width*.5,24))+'px,'+(r.top+Math.min(r.height*.5,18))+'px)';}
  function bubTo(s,text,side){const h=s?rect(s):null;bub.querySelector('span').textContent=text||'';bub.classList.add('on');
    if(!h){bub.dataset.side='top';bub.style.left='50%';bub.style.top='40%';return;}
    const r=h.r,bw=bub.offsetWidth||260,bh=bub.offsetHeight||60,g=14;
    let sd=side&&side!=='auto'?side:(r.top>bh+g+8?'top':(innerHeight-r.bottom>bh+g+8?'bottom':(r.left>bw+g+8?'left':'right')));
    let l,t;if(sd==='top'){l=r.left+r.width/2-bw/2;t=r.top-bh-g;}else if(sd==='bottom'){l=r.left+r.width/2-bw/2;t=r.bottom+g;}
    else if(sd==='left'){l=r.left-bw-g;t=r.top+r.height/2-bh/2;}else{l=r.right+g;t=r.top+r.height/2-bh/2;}
    l=Math.max(8,Math.min(l,innerWidth-bw-8));t=Math.max(8,Math.min(t,innerHeight-bh-8));
    bub.dataset.side=sd;bub.style.left=l+'px';bub.style.top=t+'px';}
  function hideBub(){bub.classList.remove('on');}
  const sel=(a)=>a.selector||a.target||null;

  let i=0,playing=false,token=0;
  function sync(){q('#wtC').textContent=(i+1)+' / '+STEPS.length;}
  async function run(idx){const my=++token;const st=STEPS[idx];if(!st)return;
    const actions=Array.isArray(st)?st:(st.actions||[]);
    if(st.caption&&!actions.some(a=>a.type==='caption'))setCap(st.caption,st.title);
    for(const a of actions){if(my!==token)return;
      switch(a.type){
        case 'evidence':showEv(a.id);clearHi();hideBub();await sleep(300);break;
        case 'caption':setCap(a.text,a.step||st.title);await sleep(150);break;
        case 'bubble':bubTo(sel(a),a.text,a.side);await sleep(400);break;
        case 'hideBubble':hideBub();await sleep(150);break;
        case 'scroll':case 'scrollTo':scrollTo(sel(a));await sleep(550);break;
        case 'cursor':curTo(sel(a));await sleep(750);break;
        case 'cursorXY':cur.classList.add('on');cur.style.transform='translate('+a.x+'px,'+a.y+'px)';await sleep(750);break;
        case 'highlight':hi(sel(a),a.pad);await sleep(550);break;
        case 'clearHighlight':clearHi();await sleep(200);break;
        case 'click':await sleep(400);break;
        case 'wait':await sleep(a.ms||500);break;
      }
    }
  }
  async function go(idx){i=Math.max(0,Math.min(idx,STEPS.length-1));sync();clearHi();hideBub();await run(i);}
  async function next(){if(i>=STEPS.length-1){pause();return false;}await go(i+1);return true;}
  function prev(){pause();if(i>0)go(i-1);}
  async function play(){if(playing)return;playing=true;q('#wtPlay').textContent='❚❚ Pause';await run(i);
    while(playing){await sleep(2000);if(!playing)break;if(!(await next()))break;}}
  function pause(){playing=false;q('#wtPlay').textContent='▶ Play';}
  q('#wtPrev').onclick=prev;q('#wtNext').onclick=()=>{pause();next();};q('#wtPlay').onclick=()=>playing?pause():play();
  addEventListener('keydown',e=>{if(e.key==='ArrowRight'){pause();next();}else if(e.key==='ArrowLeft')prev();else if(e.key===' '){e.preventDefault();playing?pause():play();}});
  addEventListener('resize',()=>{clearHi();hideBub();});
  sync();go(0);
})();
</script>
"""


def slugify(s: str) -> str:
    s = re.sub(r"^file:", "", str(s)); s = re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-").lower()
    return s or "ev"


def sanitize_css(css: str) -> str:
    """Make CSS safe to embed in a <style> block: strip CSS comments (they can carry
    stray `<body>`/`</style>`-like text the HTML parser mis-reads) and defuse any
    literal end-tag sequence."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.DOTALL)   # drop /* ... */ comments
    css = css.replace("</style", "<\\/style").replace("</STYLE", "<\\/STYLE")
    return css


def split_capture(html: str) -> tuple[str, str]:
    """From a captured file, return (sanitized_css, body_inner_html).

    Pull the body from the REAL </head><body> boundary — never a "<body>" that
    appears inside a CSS comment (that mis-match leaked CSS text into the body)."""
    css = "\n".join(re.findall(r"<style[^>]*>(.*?)</style>", html, re.DOTALL | re.IGNORECASE))
    # Cut everything up to and including </head> first, so a <body> in the CSS can't match.
    after_head = re.split(r"</head>", html, maxsplit=1, flags=re.IGNORECASE)
    tail = after_head[1] if len(after_head) > 1 else html
    m = re.search(r"<body[^>]*>(.*)</body>", tail, re.DOTALL | re.IGNORECASE)
    body = m.group(1) if m else re.sub(r"^.*?<body[^>]*>", "", tail, flags=re.DOTALL | re.IGNORECASE)
    return sanitize_css(css), body


def resolve_evidences(spec: dict, steps_path: Path) -> list[dict]:
    """Normalize the JSON's evidence into [{id,title,file(Path)}]."""
    section = steps_path.parent
    raw = spec.get("evidence")
    out = []
    if isinstance(raw, list):
        for i, e in enumerate(raw):
            eid = e.get("id") or f"ev{i+1}"
            f = e.get("file") or f".build/{steps_path.stem}-{slugify(eid)}.html"
            out.append({"id": eid, "title": e.get("title") or eid, "file": section / f})
    else:
        f = raw if isinstance(raw, str) else f".build/{steps_path.stem}-evidence1.html"
        out.append({"id": "main", "title": spec.get("title") or steps_path.stem, "file": section / f})
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", required=True, help="the section's <name>.json steps file")
    ap.add_argument("--out", help="output self-playing file (default: <steps-stem>.html next to steps)")
    ap.add_argument("--prose", help="prose .md to embed at the top (default: <steps-stem>.md next to steps)")
    ap.add_argument("--no-prose", action="store_true", help="don't embed the .md prose")
    args = ap.parse_args()

    steps_path = Path(args.steps)
    spec = json.loads(steps_path.read_text(encoding="utf-8"))
    steps = spec.get("steps", spec if isinstance(spec, list) else [])

    evidences = resolve_evidences(spec, steps_path)
    all_css, ev_divs = [], []
    for e in evidences:
        if not e["file"].exists():
            print(f"! evidence file missing: {e['file']} — run refresh.py (capture) first."); return 1
        css, body = split_capture(e["file"].read_text(encoding="utf-8"))
        all_css.append(css)
        hidden = "" if e is evidences[0] else " hidden"
        ev_divs.append(
            f'<div class="wt-ev" data-ev-id="{_html.escape(e["id"])}" '
            f'data-ev-title="{_html.escape(e["title"])}"{hidden}>{body}</div>')

    out = Path(args.out) if args.out else steps_path.with_suffix(".html")

    # Prose (the section .md), rendered. Find it by convention so this works in the
    # existing steps/<name>/ folders too: <stem>.md, then step.md, then the first *.md.
    prose_html = ""
    if not args.no_prose:
        if args.prose:
            candidates = [Path(args.prose)]
        else:
            d = steps_path.parent
            candidates = [steps_path.with_suffix(".md"), d / "step.md"]
            candidates += sorted(p for p in d.glob("*.md") if p.name.lower() != "readme.md")
        md_path = next((c for c in candidates if c.exists()), None)
        if md_path:
            prose_html = f'<div class="wt-prose">{md_to_html(md_path.read_text(encoding="utf-8"))}</div>'
        else:
            print(f"  (no prose .md found next to {steps_path.name}; building without it)")

    title = _html.escape(spec.get("title") or steps_path.stem.title())
    # De-dup the inlined workbench CSS (all captures share it) — keep one copy.
    merged_css = "\n".join(dict.fromkeys(all_css))  # preserves order, drops exact dups
    engine_js = ENGINE_JS.replace("__STEPS__", json.dumps(steps))

    # Build ONE clean page: shell + css + prose + a single evidence box holding all
    # evidences (only the first shown; the `evidence` action swaps them in place).
    result = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>{title}</title>
<style id="wt-capture-css">
{merged_css}
</style>
{PROSE_CSS}
{ENGINE_CSS}
</head>
<body>
{prose_html}
<div class="wt-evbox">
  <div class="wt-evbar"><span class="dot"></span><span class="title">{_html.escape(evidences[0]['title'])}</span><span class="tag">captured evidence</span></div>
  <div class="wt-evbody">
{''.join(ev_divs)}
  </div>
</div>
{engine_js}
</body></html>
"""

    out.write_text(result, encoding="utf-8")
    portable = not any(s in result for s in ['href="/', 'src="/', 'href="http', "<link "])
    print(f"Wrote {out}  ({len(result)//1024} KB, {len(steps)} steps, {len(evidences)} evidence)  "
          f"self-contained: {portable}")
    print("Open it directly (file:// works) or serve — it self-plays.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
