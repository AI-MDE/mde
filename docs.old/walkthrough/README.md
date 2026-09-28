# MDE Walkthrough

TOC:

Walkthrough A: (fast track)

1.  BA
      deep-dive:  Spec: Business
2.  Design & Build Prototype
      deep-dive:  Spec: Design, Trace
3.  Review Prototype - Annotate
      deep-dive:  Docs: Architecture
4.  Rebuild Prototype with changes
5.  Build Final App



This package is organized as a **method simulator**.

Each step is now a folder:

```text
steps/<step-id>/step.md
```

The walkthrough teaches MDE by replaying a recorded scenario step by step:

```text
Discovery → Evaluation → Execution → Verification → Release
```

## Structure

```text
walkthrough/
  README.md
  toc.md
  walkthrough.json
  walkthrough-design.md
  index.html
  build_walkthrough.py
  serve.py
  open-walkthrough.bat
  steps/
    00-overview/step.md
    01-setup-fresh-install/step.md
    ...
  assets/
  example-chats/
```

## Generate it

`index.html` is generated from `walkthrough.json`, `toc.md`, and the Markdown step files. It embeds the step content, so it can be opened directly from disk or served from GitHub Pages without a Workbench server.

```bash
python build_walkthrough.py
```

`walkthrough.json` can be hierarchical:

```json
{
  "sections": [
    {
      "id": "business-analysis",
      "title": "BA",
      "steps": [
        { "id": "ba-start", "title": "Start", "file": "steps/04-business-analysis/step.md" },
        { "id": "ba-evaluate", "title": "Evaluate", "file": "steps/04-business-analysis/step.md" },
        { "id": "ba-go", "title": "Go", "file": "steps/04-business-analysis/step.md" }
      ]
    }
  ]
}
```

The generator still accepts the old flat `steps` array and converts it into one default section.

## Open it

Open `index.html` directly, or publish the walkthrough folder as static files.

### Windows

Double-click:

```text
open-walkthrough.bat
```

### Any platform

From the `walkthrough` folder:

```bash
python build_walkthrough.py --repo-root C:\mde.demo --watch --serve
```

Then open:

```text
http://127.0.0.1:8080
```

## Editing

- Edit `toc.md` to change the table of contents.
- Edit `steps/<step-id>/step.md` to change a step.
- Put screenshots under `assets/`.
- Reference screenshots from a step with `../../assets/<file>.png`.
- Run `python build_walkthrough.py --watch --serve` while editing to regenerate `index.html` and reload the browser on changes.
- On Windows, you can also run `open-walkthrough.bat --repo-root C:\mde.demo`.

### Page Tabs

Tabs are controlled explicitly inside the step Markdown file:

```md
::: tabs
::: tab User
What the user typed.
::: tab AI
What the AI answered.
:::
```

MkDocs-style tabs also work:

```md
=== "User"
    What the user typed.

=== "AI"
    What the AI answered.
```

### Git Diffs

Use `$show diff` inside a Markdown step to embed a static diff panel:

```md
$show diff 001-started 001-done
$show diff "Commit title before" "Commit title after" -- specs/business
```

Build with `--repo-root` pointing at the source Git repo:

```powershell
python build_walkthrough.py --repo-root C:\mde.demo
```

Refs can be commit hashes, tags, branches, or exact commit titles. The full diff is written under `artifacts/diffs/` and linked from the generated page.

### Repository Files

Use `$show path` inside a Markdown step to embed a file tree from the repo:

```md
$show path plans/002-Select-Technology.md
$show path plans/002-Select-Technology.md 002-done
```

The optional third argument is a commit hash, tag, branch, commit title, or walkthrough alias. If omitted, the path is read from the current working tree. Files are shown in a tree and open in a popup. Markdown files render as formatted Markdown, HTML files render as HTML, images render as images, and other files render as text.

## Design Rule

Every walkthrough step should answer:

```text
What is happening?
Why is it happening?
What did the user say?
What did the AI do?
What changed?
What did we learn?
```
