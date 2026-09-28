# Walkthrough scripts

Tooling to build **self-contained, animated walkthrough sections** from a section JSON.
Each section folder holds:

```
<section>/
  <name>.md      # your prose (renders on GitHub)
  <name>.json    # the section spec: evidence sources + animation steps
  <name>.html    # GENERATED — self-playing (prose + captured evidence + animation)
  <name>.webp    # GENERATED — animated capture, embeds inline in the .md on GitHub
  .build/        # temp captured evidence (gitignored)
```

The scripts take the **JSON path** as their argument and derive the section folder from it,
so a walkthrough can live in **any folder** — run the same scripts against
`BA/ba.json`, `Design/design.json`, etc.

## Capturing screens — prerequisites

Capture snapshots the **running workbench**, so before any capture:

1. **Start the workbench against the app you want to capture** (it must serve on `:8081`):
   ```bash
   mde start-workbench C:\mde\hrdemo      # the app whose screens you're capturing
   ```
2. **`playwright` must be installed** in the Python you run these with (dashboard capture drives a
   headless browser; `file:` captures don't need it).
3. The section **JSON's `project`** decides which app is captured (e.g. `"project": "C:\\mde\\hrdemo"`);
   `--folder` on the command overrides it.

**What can be captured** (the `capture:` source in each evidence entry):

| source | captures |
|---|---|
| `file:<repo/rel/path.md>` | a rendered spec/doc page (via `/api/file`, no browser) |
| `dashboard` | the dashboard's default view |
| `dashboard:<Tab>` | a specific dashboard tab — `Business`, `Design`, `Tests`, `UI`, … (clicks it first) |

Each capture is written as a **self-contained HTML snapshot** (inlined CSS + base64 images — opens
standalone, GitHub-ready).

### Just one screen (a single screenshot/evidence file)

```bash
python <this>/capture-evidence.py \
  --source "dashboard:Business" \
  --out    <section>/<name>-business.html \
  --folder "C:\mde\hrdemo"
```

### Every walkthrough section at once

```bash
python <this>/build-all.py                 # every steps/*.json under the walkthrough
python <this>/build-all.py --only ba       # one section by name
python <this>/build-all.py --skip-capture --no-webp
```

> Two copies of these scripts exist: `.mde/docs/walkthrough/scripts/` (canonical — use this) and
> `wt/scripts/` (older sandbox).

## Commands

```bash
# one command: (re)capture evidence + build the self-playing .html
python <this>/refresh.py <section>/<name>.json --folder "<project-root>"

# rebuild the .html only (steps/prose changed, evidence unchanged) — no workbench needed
python <this>/refresh.py <section>/<name>.json --skip-capture

# record the animated WebP (embeds inline in the .md on GitHub)
python <this>/record-webp.py <section>/<name>.html --pace 3 --fps 8 --width 1000
```

Individual steps (usually you just use `refresh.py`):

- `capture-evidence.py --source <dashboard|file:path> --out <.build/x.html>` — snapshot one
  workbench page as self-contained HTML.
- `build-evidence.py --steps <name>.json` — bake prose + evidence(s) + engine into `<name>.html`.
- `record-webp.py <name>.html` — record the playing `.html` into `<name>.webp` (+ `--gif`).

## Section JSON

```json
{
  "title": "Business Analysis",
  "autoplayMs": 2200,
  "evidence": [
    { "id": "overview",   "title": "Business Overview", "capture": "file:specs/business/business-overview.md" },
    { "id": "capability", "title": "Employee Records",  "capture": "dashboard" }
  ],
  "steps": [
    { "title": "Overview", "actions": [
      { "type": "evidence",  "id": "overview" },
      { "type": "caption",   "text": "...", "step": "Step 1" },
      { "type": "scroll",    "target": "#domain" },
      { "type": "highlight", "target": "#domain", "pad": 8 },
      { "type": "bubble",    "text": "...", "target": "#goals", "side": "right" }
    ]}
  ]
}
```

- **`evidence`** — one or more captures (dashboard, or `file:<repo/rel/path>`). Multiple
  captures share ONE box; the `evidence` action swaps which one is shown, in place.
- **step actions**: `evidence` (switch capture) · `caption` · `bubble` · `scroll` · `highlight`
  · `cursor` · `cursorXY` · `click` · `wait` · `clearHighlight` · `hideBubble`.
- `target` is a CSS selector resolved **inside the active evidence**.

## Embed in the .md

```markdown
![walkthrough](<name>.webp)          <!-- animates inline on github.com -->

[▶ interactive version](<name>.html)  <!-- link; runs on GitHub Pages / locally -->
```

## WebP speed

`record-webp.py --pace N` slows the **animation itself** (smooth). Default `--pace 3`
(~3× slower). Raise for calmer, lower for faster. `--fps` controls smoothness;
`--width` the output size; `--gif` also writes a GIF fallback.
