#!/usr/bin/env node
// Captures a walkthrough of one part of the Workbench tree as a single self-contained HTML page.
// It opens a running Workbench on a project folder, expands the named tree node, opens the node and
// every file and folder under it in tree order, screenshots each, and packs the screenshots, with
// their titles and paths, into one HTML file that needs no server.
//
//   node scripts/workbench-walkthrough.mjs --folder <project> --node <tree node> [options]
//
//   --folder  the project folder the Workbench shows (e.g. C:/mde/ws/samples/HR-Prototype)
//   --node    the tree node, as its path of labels from the top (e.g. "Specs/requirements/use-cases")
//   --url     the running Workbench (default http://127.0.0.1:3091)
//   --out     the HTML file to write (default ./walkthrough-<node>.html)
//   --title   the page title (default "<project> — <node>")
//   --depth   how many folder levels below the node to open (default: all)
//   --skip    file endings to leave out, comma-separated (e.g. ".dot,.svg")
//   --width, --height  the browser window (default 1440 × 900)
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith("--") ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []));
if (!args.folder || !args.node) {
  // Windows PowerShell drops a bare -- before npm sees it, so npm takes the flags as its own settings.
  if (process.env.npm_config_folder || process.env.npm_config_skip) console.error(`npm took the --flags as its own settings (PowerShell drops a bare --). Quote it: npm run walkthrough '--' --folder ... , or run: node scripts/workbench-walkthrough.mjs --folder ...`);
  console.error('Usage: node scripts/workbench-walkthrough.mjs --folder <project> --node "<Area/sub/folder>" [--url ..] [--out ..] [--title ..] [--depth n] [--skip ".dot,.svg"]');
  process.exit(2);
}
const base = (args.url || "http://127.0.0.1:3091").replace(/\/$/, "");
const folder = path.resolve(args.folder).replace(/\\/g, "/");
const nodeId = args.node.replace(/^\/+|\/+$/g, "");
const maxDepth = args.depth === undefined ? Infinity : Number(args.depth);
const out = path.resolve((args.out || `walkthrough-${nodeId.replace(/[^\w-]+/g, "-").toLowerCase()}`).replace(/(\.html?)?$/i, (ext) => ext || ".html"));
const title = args.title || `${path.basename(folder)} — ${nodeId.split("/").pop()}`;
const viewport = { width: Number(args.width || 1440), height: Number(args.height || 900) };
const skip = (args.skip || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

const steps = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport });
page.setDefaultTimeout(8_000); // a Workbench page opens in well under a second; waiting longer only hides a stuck click
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

const header = (id) => page.locator(`.folder-toggle[data-node-id="${id}"]`).first();
const childrenOf = (id) => header(id).locator("xpath=following-sibling::div[contains(@class,'folder-children')][1]");
const isOpen = async (id) => (await header(id).locator(".chevron").textContent()) === "▾";

// A file is shown once the address names it and the document has rendered; a folder's view, once
// the title has changed.
const strip = (p) => String(p || "").replace(/^\.\//, "");
async function settled(previousTitle, filePath) {
  await page.waitForFunction(([prev, want]) => {
    const t = document.querySelector("#docTitle")?.textContent?.trim();
    if (!t || t === "Select a file") return false;
    if (!want) return t !== prev;
    const at = (new URL(location.href).searchParams.get("path") || "").replace(/^\.\//, "");
    return at === want && document.querySelector("#doc")?.childElementCount > 0;
  }, [previousTitle, filePath ? strip(filePath) : ""], { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(400); // diagrams and highlighting finish drawing
}
const docTitle = async () => (await page.locator("#docTitle").textContent())?.trim() || "";
async function capture(label, where) {
  const file = `${String(steps.length + 1).padStart(2, "0")}.png`;
  const png = await page.screenshot();
  steps.push({ title: (await docTitle()) || label, where, src: `data:image/png;base64,${png.toString("base64")}` });
  console.log(`${file}  ${where}`);
}

const hasView = async (id) => (await header(id).getAttribute("class"))?.split(/\s+/).includes("folder-has-view");
// Opens a folder, and captures its view or README when it has one (clicking a folder opens it).
async function enterFolder(id, { shoot }) {
  if (await isOpen(id)) await header(id).click(); // close it, so the next click opens it and its view
  const before = await docTitle();
  await header(id).click();
  if (!(await hasView(id))) return;
  await settled(before);
  if (shoot && (await docTitle()) !== before) await capture(id, id);
}

// The Workbench redraws its tree when files change, which can close folders and replace elements;
// so every item is found again by its path just before it is clicked, with its folders reopened.
async function ensureOpen(id) {
  const parts = id.split("/");
  for (let n = 1; n <= parts.length; n++) {
    const at = parts.slice(0, n).join("/");
    for (let tries = 0; tries < 3 && !(await isOpen(at)); tries++) { await header(at).click(); await page.waitForTimeout(150); }
  }
}

async function walk(id, depth) {
  await ensureOpen(id);
  const kids = childrenOf(id);
  // Files first, then folders, as the tree lists them.
  const files = await kids.locator(":scope > .file-row a.file-link").evaluateAll((as) => as.map((a) => a.dataset.path));
  const folders = await kids.locator(":scope > div > .folder-toggle").evaluateAll((hs) => hs.map((h) => h.dataset.nodeId));
  for (const filePath of files) {
    if (skip.some((ext) => filePath.toLowerCase().endsWith(ext))) continue;
    await attempt(strip(filePath), async () => {
      await ensureOpen(id);
      const link = childrenOf(id).locator(`:scope > .file-row a.file-link[data-path="${filePath}"]`).first();
      const before = await docTitle();
      await link.click({ timeout: 8_000 });
      await settled(before, filePath);
      await capture(await link.innerText().catch(() => filePath), strip(filePath));
    });
  }
  if (depth >= maxDepth) return;
  for (const subId of folders) {
    const entered = await attempt(subId, async () => { await ensureOpen(id); await enterFolder(subId, { shoot: true }); });
    if (entered) await walk(subId, depth + 1);
  }
}

// One item that will not open (the tree redrawn under the click, a slow page) is tried once more,
// then left out with a note, rather than ending the whole walkthrough.
const missed = [];
async function attempt(what, fn) {
  for (let tries = 1; ; tries++) {
    try { await fn(); return true; } catch (e) {
      if (tries < 2) { await page.waitForTimeout(500); continue; }
      missed.push(what);
      console.warn(`skipped  ${what}  (${e.message.split("\n")[0]})`);
      return false;
    }
  }
}

try {
  await page.goto(`${base}/?folder=${encodeURIComponent(folder)}`);
  await page.locator("#tree .folder-toggle").first().waitFor({ timeout: 15_000 });
  // Expand each ancestor of the node, then the node itself.
  const parts = nodeId.split("/");
  for (let i = 1; i < parts.length; i++) {
    const id = parts.slice(0, i).join("/");
    if ((await header(id).count()) && !(await isOpen(id))) await enterFolder(id, { shoot: false });
  }
  if (!(await header(nodeId).count())) {
    const known = await page.locator("#tree .folder-toggle:visible").evaluateAll((els) => els.map((e) => e.dataset.nodeId));
    console.error(`No tree node "${nodeId}". Nodes showing: ${known.join(", ")}`);
    process.exitCode = 1;
  } else {
    await enterFolder(nodeId, { shoot: true });
    await walk(nodeId, 1);
  }
} finally {
  await browser.close();
}
if (process.exitCode) process.exit();
if (!steps.length) { console.error(`Nothing to capture under "${nodeId}".`); process.exit(1); }
if (errors.length) console.warn(`Page errors while capturing:\n${errors.join("\n")}`);
if (missed.length) console.warn(`Left out, after two tries: ${missed.join(", ")}`);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{--bg:#f6f5f1;--panel:#fff;--ink:#1d2622;--muted:#5d6862;--line:#dcdcd4;--accent:#1f4b3b;--accent-ink:#fff;--sel:#e6ece6}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#141816;--panel:#1d2320;--ink:#e8ece9;--muted:#9aa59f;--line:#2f3833;--accent:#8fbfa6;--accent-ink:#10201a;--sel:#26302b}}
:root[data-theme="dark"]{--bg:#141816;--panel:#1d2320;--ink:#e8ece9;--muted:#9aa59f;--line:#2f3833;--accent:#8fbfa6;--accent-ink:#10201a;--sel:#26302b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
header{padding:24px 16px 8px;max-width:1280px;margin:0 auto}header h1{margin:0;font-size:22px;font-weight:600}header p{margin:4px 0 0;color:var(--muted)}
main{max-width:1280px;margin:0 auto;padding:16px;display:grid;grid-template-columns:280px 1fr;gap:24px}
ol{list-style:none;margin:0;padding:0;border-right:1px solid var(--line);max-height:80vh;overflow:auto}
ol button{all:unset;display:flex;gap:10px;width:100%;padding:7px 12px;border-radius:6px 0 0 6px;cursor:pointer;color:var(--muted);box-sizing:border-box}
ol button span{font-variant-numeric:tabular-nums;min-width:22px}ol button[aria-current="step"]{background:var(--sel);color:var(--ink);font-weight:600}
ol button:focus-visible{outline:2px solid var(--accent)}
figure{margin:0;min-width:0}figure h2{margin:0 0 2px;font-size:20px}figure p{margin:0 0 14px;color:var(--muted);font-family:ui-monospace,Consolas,monospace;font-size:13px;overflow-wrap:anywhere}
.frame{background:var(--panel);border:1px solid var(--line);border-radius:8px;overflow:hidden}.frame img{display:block;width:100%;height:auto}
nav{display:flex;align-items:center;gap:12px;margin-top:14px}nav .count{color:var(--muted);margin-right:auto;font-variant-numeric:tabular-nums}
nav button{border:1px solid var(--accent);background:var(--accent);color:var(--accent-ink);padding:8px 18px;border-radius:6px;font:inherit;cursor:pointer}
nav button.ghost{background:transparent;color:var(--ink);border-color:var(--line)}nav button:disabled{opacity:.4;cursor:default}
@media (max-width:760px){main{grid-template-columns:1fr}ol{display:none}}
#editbar{display:none;max-width:1280px;margin:0 auto;padding:10px 16px;gap:12px;align-items:center;border:1px dashed var(--accent);border-radius:8px;color:var(--muted)}
.editing #editbar{display:flex}#editbar span{margin-right:auto}
#editbar button,ol .rm{border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:6px 14px;border-radius:6px;font:inherit;cursor:pointer}
#editbar button.save{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}#editbar button:disabled{opacity:.4;cursor:default}
ol li{display:flex;align-items:center}ol .rm{display:none;padding:2px 8px;margin-right:6px;font-size:13px}.editing ol .rm{display:block}
</style></head><body>
<header><h1>${esc(title)}</h1><p>A walkthrough of the MDE Workbench. Use ← → to step through.</p></header>
<div id="editbar"><span id="editnote"></span><button id="undo">Undo</button><button class="save" id="save">Save edited copy</button></div>
<main><ol id="list"></ol>
<figure><h2 id="title"></h2><p id="where"></p><div class="frame"><img id="shot" alt=""></div>
<nav><span class="count" id="count"></span><button class="ghost" id="prev">Previous</button><button id="next">Next</button></nav></figure></main>
<script type="application/json" id="steps">${JSON.stringify(steps).replace(/</g, "\\u003c")}</script>
<script>
// Open this page with ?edit to remove steps (✕ or Delete) and save an edited copy.
const steps=JSON.parse(document.getElementById('steps').textContent);
const editing=new URLSearchParams(location.search).has('edit');const removed=[];
let i=0;const $=id=>document.getElementById(id);const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
if(editing)document.body.classList.add('editing');
function list(){$('list').innerHTML=steps.map((s,k)=>'<li><button class="rm" data-rm="'+k+'" title="Remove this step">✕</button><button data-k="'+k+'"><span>'+(k+1)+'</span>'+esc(s.title)+'</button></li>').join('');
 $('editnote').textContent=removed.length?removed.length+' removed, '+steps.length+' left. Save to keep the changes.':'Edit mode: ✕ or Delete removes a step.';$('undo').disabled=!removed.length;}
function show(k){if(!steps.length){$('title').textContent='No steps left';$('shot').removeAttribute('src');return;}
 i=Math.max(0,Math.min(steps.length-1,k));const s=steps[i];$('title').textContent=s.title;$('where').textContent=s.where;$('shot').src=s.src;$('shot').alt=s.title;
 $('count').textContent=(i+1)+' of '+steps.length;$('prev').disabled=i===0;$('next').disabled=i===steps.length-1;
 document.querySelectorAll('#list button[data-k]').forEach(b=>b.removeAttribute('aria-current'));const cur=document.querySelector('#list button[data-k="'+i+'"]');cur.setAttribute('aria-current','step');cur.scrollIntoView({block:'nearest'});
 try{history.replaceState(null,'',location.search+'#'+(i+1));}catch{}}
function remove(k){removed.push({k,step:steps.splice(k,1)[0]});list();show(Math.min(k,steps.length-1));}
$('undo').onclick=()=>{const r=removed.pop();if(!r)return;steps.splice(r.k,0,r.step);list();show(r.k);};
$('save').onclick=()=>{const copy=document.documentElement.cloneNode(true);
 copy.querySelector('#steps').textContent=JSON.stringify(steps).replace(/</g,'\\\\u003c');
 for(const id of ['list','title','where','count','editnote'])copy.querySelector('#'+id).textContent='';copy.querySelector('#shot').removeAttribute('src');copy.querySelector('body').classList.remove('editing');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['<!doctype html>\\n'+copy.outerHTML],{type:'text/html'}));
 a.download=decodeURIComponent(location.pathname.split('/').pop()||'walkthrough.html').replace(/(\\.html?)?$/i,'-edited.html');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('list').onclick=e=>{const rm=e.target.closest('[data-rm]');if(rm)return remove(+rm.dataset.rm);const b=e.target.closest('button[data-k]');if(b)show(+b.dataset.k);};
$('prev').onclick=()=>show(i-1);$('next').onclick=()=>show(i+1);
addEventListener('keydown',e=>{if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1);if(editing&&e.key==='Delete'&&steps.length)remove(i);});
list();const fromHash=()=>show((parseInt(location.hash.slice(1))||1)-1);addEventListener('hashchange',fromHash);fromHash();
</script></body></html>`;
fs.writeFileSync(out, html);
console.log(`${steps.length} steps → ${out} (${(html.length / 1024 / 1024).toFixed(2)} MB)`);
