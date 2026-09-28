#!/usr/bin/env python3
"""Build a SEQUENCED-SCROLL walkthrough — chatPRD-style.

A second player style (alongside build-evidence.py's auto-play player). Same
inputs (the section JSON + captured `.build/` evidence), different presentation:

    ONE product window (rail | LEFT conversation | RIGHT workbench capture).
    As you SCROLL, a timeline plays, SEQUENCED per stage:
        1. the LEFT conversation scrolls/reveals first (message by message),
        2. THEN the RIGHT capture scrolls to reveal its output,
        3. then the next stage begins.
    The window stays pinned while the timeline plays; scrolling is the driver.

Left = the conversation that PRODUCED the output (intent / MDE Q&A / decision).
Right = the real workbench capture of what that conversation produced.
Skin: the mde-json-demo look (navy ink + indigo accent, rounded product frame).

Usage (after refresh.py has captured the evidence into .build/):
    python .mde/docs/walkthrough/scripts/build-scroll.py --steps wt/BA/ba.json
    # -> wt/BA/ba.scroll.html   (self-contained)
"""
from __future__ import annotations
import argparse, html as _html, json
from pathlib import Path
import importlib.util as _ilu

_be_path = Path(__file__).parent / "build-evidence.py"
_spec = _ilu.spec_from_file_location("build_evidence", _be_path)
_be = _ilu.module_from_spec(_spec); _spec.loader.exec_module(_be)  # type: ignore
md_to_html, split_capture, resolve_evidences = _be.md_to_html, _be.split_capture, _be.resolve_evidences

import re as _re


def scope_css(css: str, scope: str) -> str:
    """Prefix every selector in a captured stylesheet with `scope` so the capture's
    global rules (body, html, h1, .card, ...) can't leak out and restyle the player
    shell. `body`/`html`/`:root` rules are re-targeted at the capture container itself.
    Leaves @-rules (@media, @keyframes, @font-face) intact but scopes their inner rules.
    """
    out, i, n = [], 0, len(css)
    while i < n:
        # copy @font-face / @keyframes blocks verbatim (their inner selectors aren't page selectors)
        m = _re.match(r'@(font-face|keyframes|-webkit-keyframes)\b[^{]*\{', css[i:], _re.I)
        if m:
            depth = 0; j = i + m.end() - 1
            while j < n:
                if css[j] == '{': depth += 1
                elif css[j] == '}':
                    depth -= 1
                    if depth == 0: j += 1; break
                j += 1
            out.append(css[i:j]); i = j; continue
        # @media (and similar) — keep the wrapper, scope the body recursively
        m = _re.match(r'(@media[^{]*|@supports[^{]*)\{', css[i:], _re.I)
        if m:
            depth = 0; j = i + m.end() - 1
            while j < n:
                if css[j] == '{': depth += 1
                elif css[j] == '}':
                    depth -= 1
                    if depth == 0: break
                j += 1
            inner = css[i + m.end(): j]
            out.append(css[i:i + m.end()] + scope_css(inner, scope) + '}')
            i = j + 1; continue
        # a normal rule: selectors { ... }
        b = css.find('{', i)
        if b == -1: out.append(css[i:]); break
        e = css.find('}', b)
        if e == -1: e = n
        sels = css[i:b]
        body = css[b+1:e]
        scoped = []
        for s in sels.split(','):
            s = s.strip()
            if not s: continue
            low = s.lower()
            if low in ('body', 'html', ':root') or low.startswith(('body ', 'html ', ':root ')):
                # global page selector -> re-target at the capture container
                rest = s.split(None, 1)
                scoped.append(scope if len(rest) == 1 else f"{scope} {rest[1]}")
            elif low.startswith(('body>', 'html>', ':root>')):
                scoped.append(f"{scope} {s.split('>',1)[1].strip()}")
            else:
                scoped.append(f"{scope} {s}")
        out.append(", ".join(scoped) + "{" + body + "}")
        i = e + 1
    return "".join(out)


SKIN = """
:root{--ink:#172038;--muted:#6b7285;--line:#dfe4ee;--panel:#fff;--soft:#f6f7fb;
  --accent:#6558ff;--accent-soft:#efedff;--success:#2f9b68}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;overflow:hidden;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
  color:var(--ink);background:radial-gradient(circle at 50% 0%,#fff 0%,#f6f7fb 60%,#eef1f7 100%);
  height:100vh;display:flex;flex-direction:column}
.hero{text-align:center;padding:14px 16px 10px;flex:0 0 auto}
.eyebrow{color:var(--accent);font-size:11px;letter-spacing:.14em;font-weight:800;margin:0 0 4px}
.hero h1{margin:0;font-size:clamp(20px,2.4vw,30px);letter-spacing:-.03em}
.stage-nav{text-align:center;margin:10px 0 0}
.stage-nav button{display:inline-block;border:0;background:transparent;color:#4f5870;margin:0 3px;padding:6px 12px;border-radius:999px;cursor:pointer;font:inherit;font-size:13px}
.stage-nav button.active{background:var(--accent-soft);color:var(--accent);font-weight:800}

/* one fixed window that fills what's left of the viewport — page never scrolls */
.pin{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:10px 16px 16px}
.frame{width:min(1380px,96vw);height:100%;display:grid;grid-template-columns:64px 36% 1fr;
  border:2px solid #202941;border-radius:22px;overflow:hidden;background:var(--panel);
  box-shadow:0 28px 70px rgba(38,44,72,.16)}

.rail{background:linear-gradient(180deg,#202a4b,#172039);color:#fff;display:flex;flex-direction:column;
  align-items:center;padding:14px 0;gap:12px}
.brand{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;
  background:linear-gradient(145deg,#5a4bff,#8a7dff);font-size:20px}
.rail button{border:0;background:transparent;color:#d8dded;width:36px;height:36px;border-radius:10px;font:inherit}
.rail .sp{flex:1}
.rail .avatar{width:36px;height:36px;border-radius:50%;background:#fff;color:#24304f;display:grid;place-items:center;font-weight:800;font-size:12px}

/* LEFT — one contiguous conversation panel */
.left{min-width:0;display:flex;flex-direction:column;border-right:1px solid var(--line);background:#fbfbfd}
.left .head{min-height:64px;padding:14px 18px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center}
.left .head strong{font-size:14px}.left .head small{display:block;color:var(--muted);margin-top:2px}
.pill{border-radius:999px;padding:5px 10px;background:#ebf7ef;color:var(--success);font-size:12px;font-weight:800;white-space:nowrap}
.convo{flex:1;overflow:hidden;padding:16px 16px 8px;display:flex;flex-direction:column;gap:11px}
.msg{border:1px solid #e6e9f0;background:#fff;padding:12px 14px;border-radius:15px;box-shadow:0 6px 16px rgba(32,41,65,.05);
  opacity:0;transform:translateY(10px);transition:opacity .4s,transform .4s}
.msg.in{opacity:1;transform:none}
.msg.user{margin-left:22px;background:#f1f0ff;border-color:#dedaff}
.msg .who{font-weight:800;font-size:11px;letter-spacing:.05em;text-transform:uppercase;margin-bottom:5px;color:var(--accent)}
.msg.user .who{color:#3a3f57}
.msg p{margin:0;line-height:1.5;color:#323a50;font-size:14px}
.msg .choices{margin-top:8px;display:grid;gap:6px}
.msg .choices span{padding:7px 10px;border:1px solid #dfe3ec;border-radius:9px;background:#fff;font-size:13px}
.msg .choices span.sel{border-color:var(--accent);color:var(--accent);background:var(--accent-soft);font-weight:700}

/* RIGHT — the workbench capture */
.right{min-width:0;display:flex;flex-direction:column}
.right .head{min-height:64px;padding:14px 18px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center}
.right .head h2{margin:0;font-size:18px}.right .head small{display:block;color:var(--muted)}
.frames{position:relative;flex:1;overflow:hidden}
.cap{position:absolute;inset:0;overflow:hidden;opacity:0;transition:opacity .4s;pointer-events:none}
.cap.show{opacity:1;pointer-events:auto}
.cap .scroller{position:absolute;left:0;right:0;top:0;padding:18px;transition:transform .55s ease}
/* transitions between two captures (navigate): --tp is 0..1 progress */
.cap.tr-crossfade.show{opacity:var(--tp,1)}
.cap.tr-fade.show{opacity:var(--tp,1)}
.cap.tr-slide.show{transform:translateX(calc((1 - var(--tp,1)) * 40px));opacity:var(--tp,1)}
.wt-hl{position:absolute;border:2px solid var(--accent);border-radius:8px;box-shadow:0 0 0 9999px rgba(23,32,56,.30);transition:all .35s;pointer-events:none;z-index:5}
/* annotation callout pinned to a highlighted region */
.wt-note{position:absolute;background:var(--ink);color:#fff;font:600 12.5px/1.4 Inter,system-ui;
  padding:8px 11px;border-radius:10px;max-width:230px;box-shadow:0 10px 24px rgba(23,32,56,.35);z-index:7}
.wt-note::after{content:"";position:absolute;width:10px;height:10px;background:var(--ink);transform:rotate(45deg)}
.note-right{left:calc(100% + 12px);top:50%;margin-top:-16px}.note-right::after{left:-4px;top:14px}
.note-left{right:calc(100% + 12px);top:50%;margin-top:-16px}.note-left::after{right:-4px;top:14px}
.note-top{bottom:calc(100% + 12px);left:50%;transform:translateX(-50%)}.note-top::after{bottom:-4px;left:50%;margin-left:-5px}
.note-bottom{top:calc(100% + 12px);left:50%;transform:translateX(-50%)}.note-bottom::after{top:-4px;left:50%;margin-left:-5px}
/* hover pointer */
.wt-cursor{position:absolute;width:22px;height:22px;margin:-4px 0 0 -4px;z-index:8;pointer-events:none;
  background:no-repeat center/contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M4 2l7 18 2.5-7L21 10.5z' fill='%23202941' stroke='white' stroke-width='1.4'/%3E%3C/svg%3E");
  transition:left .4s,top .4s}

.progress{position:absolute;left:0;top:0;height:3px;background:var(--accent);width:0;z-index:30;transition:width .2s linear}

/* control bar under the frame */
.controls{flex:0 0 auto;display:flex;align-items:center;gap:12px;justify-content:center;padding:0 16px 14px}
.controls .btn{border:0;width:40px;height:40px;border-radius:50%;background:var(--accent);color:#fff;
  font-size:15px;cursor:pointer;display:grid;place-items:center;box-shadow:0 6px 16px rgba(101,88,255,.35)}
.controls .scrub{-webkit-appearance:none;appearance:none;flex:1;max-width:620px;height:5px;border-radius:999px;
  background:var(--line);cursor:pointer}
.controls .scrub::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;border-radius:50%;background:var(--accent)}
.controls .scrub::-moz-range-thumb{width:15px;height:15px;border:0;border-radius:50%;background:var(--accent)}
.controls .stage-label{font-size:12px;color:var(--muted);min-width:150px}
@media (max-width:900px){.frame{grid-template-columns:52px 1fr;height:auto}
  .right{grid-column:2}.left{grid-column:2;border-right:0;border-bottom:1px solid var(--line)}
  .rail{grid-row:1/span 2}.pin{height:auto;position:relative}}
"""

# Timeline engine. Each STAGE = phase A (reveal left messages one by one) then
# phase B (scroll the right capture). Scroll progress t in [0,1] maps across all
# phases; the pinned window plays them in order.
ENGINE = """
const STAGES = window.__STAGES__;
// The right-scroll gets extra weight so the capture scrolls SLOWLY & visibly,
// instead of whipping past in a single beat. RIGHT_BEATS = how many message-beats
// the right-scroll is worth.
const RIGHT_BEATS = window.__RIGHT_BEATS__ || 4;
// build a weighted beat track: each message = weight 1, each right-scroll = RIGHT_BEATS
const beats = []; // {stage, kind:'msg'|'right', idx, w}
STAGES.forEach((s,si)=>{ for(let m=0;m<s.msgs;m++) beats.push({stage:si,kind:'msg',idx:m,w:1});
                         beats.push({stage:si,kind:'right',w:RIGHT_BEATS}); });
const N = beats.length;
const totalW = beats.reduce((a,b)=>a+b.w,0);
const cumW = []; let _acc=0; beats.forEach(b=>{cumW.push(_acc); _acc+=b.w;}); // start-weight of each beat
function beatAt(tw){ // tw in [0,totalW) -> {index, frac within beat}
  let i=0; while(i<N-1 && cumW[i+1]<=tw) i++;
  return {i, frac:Math.min(1,(tw-cumW[i])/beats[i].w)};
}
const convos=[...document.querySelectorAll('.convo')];
const caps=Object.fromEntries([...document.querySelectorAll('.cap')].map(c=>[c.dataset.ev,c]));
const navBtns=[...document.querySelectorAll('.stage-nav button')];
const prog=document.getElementById('prog');
let curStage=-1;

function navActive(si){ navBtns.forEach((b,i)=>b.classList.toggle('active',i===si)); }
function revealMsgs(si,upto){
  const msgs=convos[si].querySelectorAll('.msg');
  msgs.forEach((m,i)=>m.classList.toggle('in', i<=upto));
}
function q(cap,sel){ try{ return sel ? cap.querySelector(sel) : null; }catch(e){ return null; } }
function scrollInto(cap,el){ // scroll the capture so el is centered; returns nothing
  const sc=cap.querySelector('.scroller'); if(!sc) return;
  const over=Math.max(0, sc.scrollHeight - cap.clientHeight);
  let y=0;
  if(el){ const top=el.offsetTop - cap.clientHeight/2 + el.offsetHeight/2; y=Math.min(over,Math.max(0,top)); }
  sc.style.transform='translateY(' + (-y) + 'px)';
}
function place(cap,el,cls,pad){ // draw a spotlight box over el
  const cr=cap.getBoundingClientRect(), r=el.getBoundingClientRect();
  const d=document.createElement('div'); d.className=cls;
  d.style.left=(r.left-cr.left-pad)+'px'; d.style.top=(r.top-cr.top-pad)+'px';
  d.style.width=(r.width+pad*2)+'px'; d.style.height=(r.height+pad*2)+'px';
  cap.appendChild(d); return d;
}
function clearOverlays(){ document.querySelectorAll('.wt-hl,.wt-note,.wt-cursor').forEach(e=>e.remove()); }

// PLAY THE RIGHT-PANEL TRACK for a stage. phaseFrac 0..1 spans the whole track;
// state is a pure function of phaseFrac so the scrubber stays correct.
function playTrack(si, phaseFrac){
  const st=STAGES[si], track=st.track||[];
  clearOverlays();
  // determine the ACTIVE evidence at this point: last 'evidence' op reached
  let ev=st.ev, opsDone=0;
  const K=Math.max(1, track.length);
  const cur=Math.min(K-1, Math.floor(phaseFrac*K));      // current op index
  const localFrac=(phaseFrac*K)-cur;                     // progress within current op
  for(let k=0;k<=cur;k++){ if(track[k] && track[k].op==='evidence') ev=track[k].id; }
  // show only the active capture; apply the transition on the freshest evidence swap
  const tr=(track[cur]&&track[cur].op==='evidence')?track[cur].transition:null;
  for(const key in caps){
    const c=caps[key], on=(key===ev);
    c.classList.toggle('show',on);
    c.classList.remove('tr-fade','tr-slide','tr-crossfade');
    if(on && tr){ c.classList.add('tr-'+tr); c.style.setProperty('--tp', localFrac.toFixed(3)); }
  }
  const cap=caps[ev]; if(!cap) return;
  // apply overlay ops that are at/behind the current op (declarative rebuild)
  for(let k=0;k<=cur;k++){
    const a=track[k]; if(!a) continue;
    if(a.op==='scroll'){ scrollInto(cap, q(cap,a.target)); }
    if(k===cur){
      if(a.op==='highlight'){ const el=q(cap,a.target); if(el){ scrollInto(cap,el); place(cap,el,'wt-hl',a.pad||8);} }
      if(a.op==='cursor'){ const el=q(cap,a.target); if(el){ scrollInto(cap,el);
        const cr=cap.getBoundingClientRect(), r=el.getBoundingClientRect();
        const c=document.createElement('div'); c.className='wt-cursor';
        c.style.left=(r.left-cr.left+r.width*0.5)+'px'; c.style.top=(r.top-cr.top+r.height*0.5)+'px'; cap.appendChild(c);} }
      if(a.op==='annotate'){ const el=q(cap,a.target);
        if(el){ scrollInto(cap,el); const box=place(cap,el,'wt-hl',6);
          const note=document.createElement('div'); note.className='wt-note note-'+(a.side||'right');
          note.textContent=a.text||''; box.appendChild(note); } }
    }
  }
}
function play(t){ // t in [0,1] across the whole (weighted) timeline
  const {i:bi, frac} = beatAt(t*totalW);
  const b=beats[bi]; navActive(b.stage);
  convos.forEach((c,i)=>c.style.display = i===b.stage ? 'flex' : 'none');
  let msgUpto=-1;
  for(let k=0;k<=bi;k++){ if(beats[k].stage===b.stage && beats[k].kind==='msg') msgUpto=beats[k].idx; }
  revealMsgs(b.stage, b.kind==='right' ? STAGES[b.stage].msgs-1 : msgUpto);
  // during the message phase, hold the track at 0; during the right phase, play it out
  playTrack(b.stage, b.kind==='right' ? frac : 0);
  prog.style.width=(t*100)+'%';
}

// auto-play: advance t over time. Each weight-unit gets BEAT_MS; run = totalW*BEAT_MS.
const BEAT_MS = window.__BEAT_MS__ || 2200;
const btn=document.getElementById('playBtn');
const scrub=document.getElementById('scrub');
const stageLbl=document.getElementById('stageLbl');
let t=0, playing=true, last=performance.now();
function setBtn(){ btn.textContent = t>=1 ? '↺' : (playing ? '❚❚' : '▶'); }
function render(){
  play(t);
  scrub.value = Math.round(t*1000);
  const si=beats[beatAt(t*totalW).i].stage;
  stageLbl.textContent = 'Stage ' + (si+1) + ' / ' + STAGES.length + ' — ' + STAGES[si].label;
  setBtn();
}
function tick(now){
  const dt=now-last; last=now;
  if(playing){ t += dt/(totalW*BEAT_MS); if(t>=1){ t=1; playing=false; } render(); }
  requestAnimationFrame(tick);
}
function jumpToStage(i){
  let bi=0; for(let k=0;k<beats.length;k++){ if(beats[k].stage===i){bi=k;break;} }
  t=cumW[bi]/totalW; playing=true; last=performance.now(); render();
}
navBtns.forEach((b,i)=>b.addEventListener('click',()=>jumpToStage(i)));
btn.addEventListener('click',()=>{ if(t>=1){t=0;} playing=!playing || t===0; last=performance.now(); render(); });
scrub.addEventListener('input',()=>{ t=scrub.value/1000; playing=false; last=performance.now(); render(); });
render(); requestAnimationFrame(tick);
"""


def stage_messages(step: dict) -> list[dict]:
    """Derive left-panel messages from a step (placeholder until authored).

    Uses the step's captions/bubbles as assistant lines. When the JSON later
    carries a real `messages` array, that is used directly.
    """
    if isinstance(step.get("messages"), list):
        return step["messages"]
    msgs = []
    for a in step.get("actions", []):
        if a.get("type") in ("caption", "bubble") and a.get("text"):
            msgs.append({"role": "assistant", "text": a["text"]})
    if not msgs and step.get("title"):
        msgs.append({"role": "assistant", "text": step["title"]})
    return msgs


def stage_track(step: dict, default_ev: str):
    """Build the RIGHT-panel playback track for a step: an ordered list of ops the
    engine runs across phase B. Supported ops (the build-evidence.py vocabulary +
    transitions between captures):
        {op:'evidence', id, transition}   swap the capture (optional slide/fade)
        {op:'highlight', target, pad}     spotlight a region
        {op:'annotate',  target, text, side}  callout note pinned to a target
        {op:'cursor',    target}          move a pointer to a target (hover)
        {op:'scroll',    target}          scroll a region into view
        {op:'clear'}                      clear highlight + notes
    The step's first/implicit evidence is `default_ev` unless an evidence op sets it.
    """
    track, first_ev = [], None
    for a in step.get("actions", []):
        ty = a.get("type")
        if ty == "evidence" and a.get("id"):
            if first_ev is None and not track:
                first_ev = a["id"]                     # opening evidence, not a mid-step move
            track.append({"op": "evidence", "id": a["id"], "transition": a.get("transition", "crossfade")})
        elif ty == "highlight":
            track.append({"op": "highlight", "target": a.get("target", ""), "pad": a.get("pad", 8)})
        elif ty in ("annotate", "bubble", "note"):
            track.append({"op": "annotate", "target": a.get("target", ""),
                          "text": a.get("text", ""), "side": a.get("side", "right")})
        elif ty in ("cursor", "hover"):
            track.append({"op": "cursor", "target": a.get("target", "")})
        elif ty in ("scroll", "scrollTo"):
            track.append({"op": "scroll", "target": a.get("target", "")})
        elif ty in ("clearHighlight", "clear", "hideBubble"):
            track.append({"op": "clear"})
    return (first_ev or default_ev), track


def render_msg(m: dict, base: Path) -> str:
    role = "user" if m.get("role") == "user" else "assistant"
    who = "You" if role == "user" else "MDE"
    raw = m.get("text", "")
    if isinstance(raw, list):          # array-of-lines -> joined with newlines
        raw = "\n".join(raw)
    # a message body can be authored in a .md file: {"file": "ba/plan.md"}
    # or inline as {"text": "file:ba/plan.md"} — same as evidence's file: source
    src = m.get("file") or (raw[5:].strip() if isinstance(raw, str) and raw.startswith("file:") else None)
    if src:
        mdp = (base / src).resolve()
        raw = mdp.read_text(encoding="utf-8") if mdp.exists() else f"_missing: {src}_"
    text = md_to_html(raw) if raw else ""
    choices = ""
    if isinstance(m.get("choices"), list):
        chips = "".join(
            f'<span class="{"sel" if c.get("selected") else ""}">{_html.escape(c.get("label",""))}</span>'
            for c in m["choices"])
        choices = f'<div class="choices">{chips}</div>'
    return f'<div class="msg {role}"><div class="who">{who}</div>{text}{choices}</div>'


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", required=True)
    ap.add_argument("--out")
    ap.add_argument("--no-evidence", action="store_true",
                    help="preview the LEFT panel only; right panel shows a placeholder (no captures needed)")
    args = ap.parse_args()

    steps_path = Path(args.steps)
    spec = json.loads(steps_path.read_text(encoding="utf-8"))
    steps = spec.get("steps", [])
    title = spec.get("title") or steps_path.stem

    evidences = resolve_evidences(spec, steps_path)
    default_ev = evidences[0]["id"] if evidences else "main"
    all_css, cap_divs = [], []
    for e in evidences:
        if args.no_evidence or not e["file"].exists():
            if not args.no_evidence:
                print(f"! evidence missing: {e['file']} — run refresh.py first, "
                      f"or use --no-evidence to preview the left panel only."); return 1
            body = (f'<div style="display:grid;place-items:center;height:100%;color:#9aa1b2;'
                    f'font:600 14px system-ui;text-align:center;padding:40px">'
                    f'<div>Right panel<br><small style="font-weight:400">'
                    f'capture: {_html.escape(e.get("capture",""))}</small></div></div>')
            all_css.append("")
        else:
            css, body = split_capture(e["file"].read_text(encoding="utf-8"))
            # scope the capture's CSS to its own container so it can't restyle the shell
            all_css.append(scope_css(css, f'.cap[data-ev="{e["id"]}"]'))
        cap_divs.append(
            f'<div class="cap" data-ev="{_html.escape(e["id"])}">'
            f'<div class="scroller">{body}</div></div>')

    convo_divs, nav_btns, stage_meta = [], [], []
    for i, step in enumerate(steps):
        msgs = stage_messages(step)
        ev, track = stage_track(step, default_ev)
        label = step.get("title") or f"Step {i+1}"
        style = "flex" if i == 0 else "none"
        convo_divs.append(
            f'<div class="convo" style="display:{style}">' + "".join(render_msg(m, steps_path.parent) for m in msgs) + '</div>')
        nav_btns.append(f'<button data-stage="{i}">{i+1} &nbsp; {_html.escape(label)}</button>')
        stage_meta.append({"ev": ev, "track": track, "msgs": max(1, len(msgs)), "label": label})

    # --no-evidence writes to a *separate* preview file so it never clobbers the
    # real (capture-embedded) build.
    if args.out:
        out = Path(args.out)
    elif args.no_evidence:
        out = steps_path.with_suffix(".preview.html")
    else:
        out = steps_path.with_suffix(".scroll.html")
    beat_ms = int(spec.get("beatMs") or spec.get("autoplayMs") or 1400)
    right_beats = int(spec.get("rightBeats") or 4)   # how long the right-scroll lingers
    page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{_html.escape(title)} — walkthrough</title>
<style>{SKIN}</style>
<style>{chr(10).join(all_css)}</style>
</head><body>
<header class="hero">
  <p class="eyebrow">MDE WALKTHROUGH</p>
  <h1>{_html.escape(title)}</h1>
  <nav class="stage-nav">{''.join(nav_btns)}</nav>
</header>
<div class="pin"><div class="frame">
    <aside class="rail"><div class="brand">✦</div>
      <button>▦</button><button>▤</button><button>&lt;/&gt;</button><button>◇</button>
      <span class="sp"></span><button>⚙</button><div class="avatar">MDE</div></aside>
    <section class="left">
      <div class="head"><div><strong>MDE</strong><small>AI Engineering Director</small></div><span class="pill">Working</span></div>
      <div class="convo-wrap" style="flex:1;overflow:hidden;position:relative">
        <div class="progress" id="prog"></div>{''.join(convo_divs)}</div>
    </section>
    <section class="right">
      <div class="head"><div><small>Workbench</small><h2>{_html.escape(title)}</h2></div><span class="pill">Live</span></div>
      <div class="frames">{''.join(cap_divs)}</div>
    </section>
</div></div>
<div class="controls">
  <button class="btn" id="playBtn" title="Play / pause">❚❚</button>
  <input class="scrub" id="scrub" type="range" min="0" max="1000" value="0" title="Scrub">
  <span class="stage-label" id="stageLbl"></span>
</div>
<script>window.__STAGES__ = {json.dumps(stage_meta)}; window.__BEAT_MS__ = {beat_ms}; window.__RIGHT_BEATS__ = {right_beats};</script>
<script>{ENGINE}</script>
</body></html>
"""
    out.write_text(page, encoding="utf-8")
    portable = 'src="/' not in page and 'href="/' not in page
    print(f"Wrote {out}  ({len(page)//1024} KB, {len(steps)} stages, {len(evidences)} captures)  self-contained: {portable}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
