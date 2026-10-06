// A review, printable (GET /api/reviews/<id>/print) and as a PDF (GET /api/reviews/<id>/pdf):
//
//   kind=findings  the cover, a table of contents, then the feedback by answer, each with its note;
//   kind=full      the cover, a table of contents, then every page of the review in reading order,
//                  each as the Workbench shows it (diagrams included), followed by its finding.
//
// The PDF is printed by a Chromium-family browser already on the machine (Chrome or Edge, or
// MDE_PDF_BROWSER), headless, from the print page this server serves; nothing is bundled. Without
// one, the client opens the print page for the browser's own Save as PDF.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile, execFileSync } from "node:child_process";

export type PrintKind = "findings" | "full";
interface Page { title: string; html: string }
interface Review { id: string; title?: string; purpose?: string; scope?: string[]; createdAt?: string; lifecycleStatus?: string; closedAt?: string | null; pages: Record<string, { status?: string; note?: string }>; order: string[] }

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const ANSWERS = ["Needs change", "Needs clarification", "Looks correct", "Not applicable"];
const where = (file: string) => file.match(/capabilities\/([^/]+)/)?.[1]?.replace(/-/g, " ") || file.split("/").slice(1, -1).join(" / ");
const label = (file: string) => file.split("/").pop()?.replace(/\.[^.]+$/, "").replace(/-/g, " ") || file;

const STYLE = `
  @page { size: A4; margin: 18mm 16mm 18mm 16mm; }
  body { font: 11pt/1.5 "Segoe UI", Helvetica, Arial, sans-serif; color: #1f2d3d; margin: 0; }
  h1 { font-size: 24pt; margin: 0 0 6pt; } h2 { font-size: 16pt; } h3 { font-size: 13pt; }
  a { color: #1d5fa8; text-decoration: none; }
  .cover { padding: 30mm 0 10mm; border-bottom: 2px solid #1f3a5f; margin-bottom: 8mm; }
  .cover .kind { text-transform: uppercase; letter-spacing: .08em; font-size: 9pt; color: #5b6b7f; }
  .cover .purpose { font-size: 14pt; color: #3d5066; margin: 4pt 0 10pt; }
  .cover .facts { color: #5b6b7f; font-size: 10pt; }
  .counts { display: flex; gap: 14pt; margin: 10pt 0 0; padding: 0; list-style: none; }
  .counts strong { font-size: 16pt; margin-right: 3pt; }
  .toc { page-break-after: always; }
  .toc ol { padding-left: 18pt; } .toc li { margin: 2pt 0; }
  .toc .where, .item .where { color: #5b6b7f; font-size: 9pt; margin-left: 6pt; }
  .badge { display: inline-block; font-size: 8.5pt; padding: 1pt 6pt; border-radius: 8pt; background: #e8eef6; color: #3d5066; margin-left: 6pt; white-space: nowrap; }
  .badge.needs-change { background: #fde7e5; color: #b42318; } .badge.needs-clarification { background: #fef0e1; color: #b54708; }
  .badge.looks-correct { background: #e4f4ea; color: #23794a; }
  .page { page-break-before: always; }
  .page-head { border-bottom: 1px solid #d5dee8; margin-bottom: 8pt; padding-bottom: 4pt; }
  .page-head .num { color: #5b6b7f; font-size: 10pt; }
  .finding { border-left: 4px solid #1d5fa8; background: #f6f8fb; padding: 6pt 10pt; margin: 8pt 0 12pt; }
  .finding.needs-change { border-color: #b42318; } .finding.needs-clarification { border-color: #b54708; }
  .finding .note { white-space: pre-wrap; margin: 4pt 0 0; }
  .group h2 { margin-top: 16pt; } .item { margin: 6pt 0 10pt; }
  .content table { border-collapse: collapse; } .content th, .content td { border: 1px solid #d5dee8; padding: 3pt 6pt; vertical-align: top; }
  .content pre { white-space: pre-wrap; background: #f6f8fb; padding: 6pt; font-size: 9pt; }
  .content svg { max-width: 100%; height: auto; } .content img { max-width: 100%; }
  .content .doc-frontmatter { display: none; }
  .mermaid { margin: 6pt 0; }
`;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The review as one printable HTML page. `page(path)` renders a spec as the Workbench shows it. */
export function renderReviewPrint(review: Review, kind: PrintKind, page: (file: string) => Page | null): string {
  const order = review.order || [];
  const status = (f: string) => review.pages[f]?.status || "Not reviewed";
  const note = (f: string) => (review.pages[f]?.note || "").trim();
  const badge = (f: string) => `<span class="badge ${slug(status(f))}">${esc(status(f))}</span>`;
  const counts = [...ANSWERS, "Not reviewed"].map((a) => `<li><strong>${order.filter((f) => status(f) === a).length}</strong> ${esc(a)}</li>`).join("");
  const anchor = new Map(order.map((f, i) => [f, `p-${i + 1}`]));
  const titles = new Map<string, string>();
  const titleOf = (f: string) => titles.get(f) || label(f);

  // Links between specs point inside the document when the target is one of its pages; others
  // become plain text (a PDF has no Workbench to open them in).
  const relink = (html: string, file: string) => html.replace(/<a ([^>]*?)href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (whole, pre, href: string, post, text) => {
    if (/^(https?:|mailto:|#)/i.test(href)) return whole;
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), href.split("#")[0].replace(/&amp;/g, "&")));
    const id = anchor.get(target);
    return id ? `<a ${pre}href="#${id}"${post}>${text}</a>` : `<span>${text}</span>`;
  });

  // An unanswered page needs no box: its badge already says Not reviewed.
  const finding = (f: string) => status(f) === "Not reviewed" && !note(f)
    ? ""
    : `<div class="finding ${slug(status(f))}"><strong>Finding:</strong> ${esc(status(f))}${note(f) ? `<p class="note">${esc(note(f))}</p>` : ""}</div>`;

  let toc = "", body = "";
  if (kind === "full") {
    const sections = order.map((f, i) => {
      const rendered = page(f);
      // The page's own first heading is its title in the print (it is not repeated under it).
      const heading = rendered?.html.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/);
      const headingText = heading ? heading[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim() : "";
      const title = headingText || rendered?.title;
      if (title) titles.set(f, title);
      const content = rendered ? (heading ? rendered.html.replace(heading[0], "") : rendered.html) : "";
      return `<section class="page" id="${anchor.get(f)}">
        <div class="page-head"><span class="num">${i + 1} of ${order.length} · ${esc(where(f))}</span><h2>${esc(titleOf(f))} ${badge(f)}</h2></div>
        ${finding(f)}
        <div class="content">${rendered ? relink(content, f) : "<p><em>This page could not be shown.</em></p>"}</div>
      </section>`;
    });
    toc = `<nav class="toc"><h2>Contents</h2><ol>${order.map((f) => `<li><a href="#${anchor.get(f)}">${esc(titleOf(f))}</a><span class="where">${esc(where(f))}</span>${badge(f)}</li>`).join("")}</ol></nav>`;
    body = sections.join("");
  } else {
    const groups = ANSWERS.map((a) => ({ a, files: order.filter((f) => status(f) === a) })).filter((g) => g.files.length);
    toc = `<nav class="toc"><h2>Contents</h2><ol>${groups.map((g) => `<li><a href="#g-${slug(g.a)}">${esc(g.a)} (${g.files.length})</a><ol>${g.files.map((f) => `<li><a href="#${anchor.get(f)}">${esc(titleOf(f))}</a><span class="where">${esc(where(f))}</span></li>`).join("")}</ol></li>`).join("")}</ol></nav>`;
    body = groups.length
      ? groups.map((g) => `<section class="group" id="g-${slug(g.a)}"><h2>${esc(g.a)} (${g.files.length})</h2>${g.files.map((f) => `<div class="item" id="${anchor.get(f)}"><strong>${esc(titleOf(f))}</strong><span class="where">${esc(where(f))} · ${esc(f)}</span>${note(f) ? `<div class="finding ${slug(g.a)}"><p class="note">${esc(note(f))}</p></div>` : ""}</div>`).join("")}</section>`).join("")
      : "<p>No feedback yet.</p>";
  }

  const done = order.filter((f) => status(f) !== "Not reviewed").length;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(review.title || review.id)} — ${kind === "full" ? "review" : "findings"}</title>
<style>${STYLE}</style>
<script src="/vendor/mermaid.min.js"></script>
</head><body>
<header class="cover">
  <div class="kind">${kind === "full" ? "Review, with findings" : "Review findings"}</div>
  <h1>${esc(review.title || review.id)}</h1>
  ${review.purpose ? `<p class="purpose">${esc(review.purpose)}</p>` : ""}
  <p class="facts">${esc((review.scope || []).join(", "))} · ${done} of ${order.length} pages assessed · ${review.lifecycleStatus === "closed" ? `complete ${esc(String(review.closedAt || "").slice(0, 10))}` : "in progress"} · printed ${new Date().toISOString().slice(0, 10)}</p>
  <ul class="counts">${counts}</ul>
</header>
${toc}
${body}
<script>
  // Mermaid diagrams (a capability's data model) drawn before printing; the page says when it is ready.
  (async () => {
    const blocks = [...document.querySelectorAll("pre code.language-mermaid")];
    if (blocks.length && window.mermaid) {
      for (const code of blocks) { const div = document.createElement("div"); div.className = "mermaid"; div.textContent = code.textContent; code.parentElement.replaceWith(div); }
      try { mermaid.initialize({ startOnLoad: false, securityLevel: "strict" }); await mermaid.run({ querySelector: ".mermaid" }); } catch (e) { console.warn(e); }
    }
    document.body.dataset.ready = "1";
  })();
</script>
</body></html>`;
}

// A Chromium-family browser on this machine that can print to PDF: MDE_PDF_BROWSER, else Chrome
// or Edge where they are usually installed, else one on PATH. Null when there is none.
let browserFound: string | null | undefined;
export function pdfBrowser(): string | null {
  if (browserFound !== undefined) return browserFound;
  const candidates = [process.env.MDE_PDF_BROWSER || ""];
  if (process.platform === "win32") {
    const roots = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean) as string[];
    for (const r of roots) candidates.push(path.join(r, "Google", "Chrome", "Application", "chrome.exe"), path.join(r, "Microsoft", "Edge", "Application", "msedge.exe"));
  } else if (process.platform === "darwin") {
    candidates.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Chromium.app/Contents/MacOS/Chromium");
  } else {
    for (const name of ["google-chrome", "chromium", "chromium-browser", "microsoft-edge"]) {
      try { candidates.push(execFileSync("which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 3000 }).trim()); } catch { /* not installed */ }
    }
  }
  browserFound = candidates.find((c) => c && fs.existsSync(c)) || null;
  return browserFound;
}

/** Prints `url` (this server's print page) to a PDF with the machine's browser; null when there is no browser. */
export function printPdf(url: string): Promise<Buffer | null> {
  const browser = pdfBrowser();
  if (!browser) return Promise.resolve(null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-review-pdf-"));
  const out = path.join(dir, "review.pdf");
  // Asynchronous: the browser fetches the print page from this same server while it runs.
  const args = ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${path.join(dir, "profile")}`,
    "--no-pdf-header-footer", "--virtual-time-budget=20000", `--print-to-pdf=${out}`, url];
  return new Promise((resolve, reject) => {
    execFile(browser, args, { timeout: 120_000 }, (err) => {
      try {
        if (fs.existsSync(out)) resolve(fs.readFileSync(out));
        else reject(err || new Error("The browser printed no PDF"));
      } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* the browser may still hold its profile; the OS cleans temp */ }
      }
    });
  });
}
