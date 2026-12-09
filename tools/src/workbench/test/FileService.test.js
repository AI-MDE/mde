import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FileService } from "../src/services/FileService.ts";

function emptyMap() {
  const m = new Map();
  m.sourceFiles = new Map();
  return m;
}

function makeAppDir(prefix = "mdex-fileservice-") {
  const appConfigDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const root = appConfigDir; // single-directory app, root === appConfigDir, matches the common case
  const service = new FileService({ root, appConfigDir, entities: emptyMap(), useCases: emptyMap(), rolesFile: path.join(appConfigDir, "roles.json") });
  return { appConfigDir, root, service, cleanup: () => fs.rmSync(appConfigDir, { recursive: true, force: true }) };
}

function write(dir, relPath, content) {
  const full = path.join(dir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  return full;
}

test("getFile: review documents show progress, findings, links, and escaped source", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  const raw = JSON.stringify({ id: "review-1", title: "<script>bad</script>", scope: ["requirements"], pages: {
    "specs/requirements/employee.md": { status: "Needs change", changed: true, note: "Fix <b>rule</b>" },
  } });
  try {
    write(appConfigDir, "work/reviews/review-1.json", raw);
    write(appConfigDir, "specs/requirements/employee.md", "# Employee\n");
    const result = service.getFile("work/reviews/review-1.json");
    assert.match(result.html, /1 of 1 pages assessed/);
    assert.match(result.html, /data-review-document-open="review-1"/);
    assert.match(result.html, /data-review-complete="review-1">Mark review complete/);
    assert.match(result.html, /<h3 class="review-document-answer" data-answer="Needs change">Needs change \(1\)<\/h3>/);
    assert.match(result.html, /data-workbench-file="specs\/requirements\/employee.md"/);
    assert.match(result.html, /Fix &lt;b&gt;rule&lt;\/b&gt;/);
    assert.doesNotMatch(result.html, /<script>/);
    assert.equal(result.mode, "json");
    write(appConfigDir, "other.json", raw);
    assert.doesNotMatch(service.getFile("other.json").html, /class="review-document"/);
  } finally { cleanup(); }
});

test("getFile: renders a plain markdown file with no special blocks", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "doc.md", "# Title\n\nHello world.\n");
  try {
    const result = service.getFile("doc.md");
    assert.equal(result.mode, "markdown");
    assert.match(result.html, /Hello world\./);
  } finally { cleanup(); }
});

test("getFile: 404s for a missing file, 400s for a path escaping the repository", () => {
  const { service, cleanup } = makeAppDir();
  try {
    assert.equal(service.getFile("does-not-exist.md").error, 404);
    assert.equal(service.getFile("../../../etc/passwd").error, 400);
  } finally { cleanup(); }
});

test("{{list:type}} lists matching concept files by frontmatter type, sorted by title", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "specs/requirements/entities/zeta.md", "---\ntype: entity\ntitle: Zeta\ndescription: Last alphabetically.\n---\n\n# Zeta\n");
  write(appConfigDir, "specs/requirements/entities/alpha.md", "---\ntype: entity\ntitle: Alpha\n---\n\n# Alpha\n");
  write(appConfigDir, "specs/requirements/use-cases/unrelated.md", "---\ntype: use-case\ntitle: Unrelated\n---\n\n# Unrelated\n");
  write(appConfigDir, "view.md", "# View\n\n{{list:entity}}\n");
  try {
    const result = service.getFile("view.md");
    const zetaIndex = result.html.indexOf("Zeta");
    const alphaIndex = result.html.indexOf("Alpha");
    assert.ok(alphaIndex >= 0 && zetaIndex >= 0 && alphaIndex < zetaIndex, "Alpha sorts before Zeta");
    assert.match(result.html, /list-block-count">2</);
    assert.doesNotMatch(result.html, /Unrelated/, "a use-case must not appear in an entity list");
  } finally { cleanup(); }
});

test("{{diagram:type}} embeds the Mermaid block of the file declaring that type, with a link to open it", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "specs/requirements/diagrams/erd.md", "---\ntype: conceptual-data-model-diagram\ntitle: Conceptual Data Model\n---\n\n# Conceptual Data Model\n\n```mermaid\nflowchart LR\n  Client -->|sponsors| Engagement\n```\n\n## Reading\n\nNot embedded.\n");
  write(appConfigDir, "view.md", "# View\n\n{{diagram:conceptual-data-model-diagram}}\n\n{{diagram:use-case-diagram}}\n");
  try {
    const result = service.getFile("view.md");
    assert.match(result.html, /<div class="diagram-block" data-diagram-type="conceptual-data-model-diagram"><pre><code class="language-mermaid">flowchart LR\n  Client --&gt;\|sponsors\| Engagement\n<\/code><\/pre>/);
    assert.match(result.html, /data-workbench-file="specs\/requirements\/diagrams\/erd.md">Conceptual Data Model</);
    assert.doesNotMatch(result.html, /Not embedded/, "only the diagram, not the rest of the file");
    assert.match(result.html, /Not drawn yet: no use-case-diagram in this project/);
    assert.doesNotMatch(result.html, /DIAGRAMBLOCK/);
  } finally { cleanup(); }
});

test("{{list:type}} renders an empty-state message, with no warning, when nothing of that type exists anywhere", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "view.md", "# View\n\n{{list:entity}}\n");
  try {
    const result = service.getFile("view.md");
    assert.match(result.html, /No entity files found/);
    assert.doesNotMatch(result.html, /list-block-warning/);
  } finally { cleanup(); }
});

test("{{list:type}} surfaces a warning for a file in that type's canonical folder with missing/wrong frontmatter, without hiding the real matches", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "specs/requirements/entities/good.md", "---\ntype: entity\ntitle: Good\n---\n\n# Good\n");
  write(appConfigDir, "specs/requirements/entities/broken.md", "# Broken\n\nNo frontmatter at all.\n");
  write(appConfigDir, "view.md", "# View\n\n{{list:entity}}\n");
  try {
    const result = service.getFile("view.md");
    assert.match(result.html, /list-block-warning/);
    assert.match(result.html, /broken\.md/);
    assert.match(result.html, /missing frontmatter type/);
    // The real match must still render alongside the warning.
    assert.match(result.html, /Good/);
    assert.match(result.html, /list-block-count">1</);
  } finally { cleanup(); }
});

test("{{list:type}} does not warn about a file OUTSIDE that type's canonical folder that simply isn't that type", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  // A README sitting elsewhere, with no type at all — this is not an authoring gap, just an
  // unrelated file, and must not be reported as one.
  write(appConfigDir, "README.md", "# Not a concept file\n");
  write(appConfigDir, "view.md", "# View\n\n{{list:entity}}\n");
  try {
    const result = service.getFile("view.md");
    assert.doesNotMatch(result.html, /list-block-warning/);
  } finally { cleanup(); }
});

test("{{workstatus:folder}} with no goal.md renders the no-active-work-package message", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "view.md", "# View\n\n{{workstatus:work}}\n");
  try {
    const result = service.getFile("view.md");
    assert.match(result.html, /No goal\.md/);
  } finally { cleanup(); }
});

test("{{workstatus:folder}} renders the Goal summary line from the ## Goal section, collapsed with the rest as detail", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "work/goal.md", "# Work Package\n\n## Goal\n\nShip the thing.\n\n## Scope\n\nJust this feature.\n");
  write(appConfigDir, "view.md", "# View\n\n{{workstatus:work}}\n");
  try {
    const result = service.getFile("view.md");
    assert.match(result.html, /<summary><strong>Goal<\/strong> — <span class="workstatus-goal-text">Ship the thing\.<\/span><\/summary>/);
    assert.match(result.html, /Just this feature\./, "the rest of goal.md is rendered inside the collapsible detail");
  } finally { cleanup(); }
});

// The Method's goal.md: frontmatter, "# Goal", then the sentence. The goal leads the summary; the
// frontmatter is never shown; with nothing more to say there is no box to open.
test("{{workstatus:folder}} leads with the goal of a Method goal.md, its frontmatter left out", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "work/goal.md", "---\ntype: goal\ntitle: serviceProvider\n---\n\n# Goal\n\nBuild the initial serviceProvider application from requirements.\n");
  write(appConfigDir, "view.md", "# View\n\n{{workstatus:work}}\n");
  try {
    const html = service.getFile("view.md").html;
    assert.match(html, /<p class="workstatus-goal"><strong>Goal<\/strong> — <span class="workstatus-goal-text">Build the initial serviceProvider application from requirements\.<\/span><\/p>/);
    assert.doesNotMatch(html, /type: goal|title: serviceProvider|— ---/, "no frontmatter");
    assert.doesNotMatch(html, /<details class="workstatus-goal">/, "nothing more to open");

    write(appConfigDir, "work/goal.md", "---\ntype: goal\n---\n\n# Goal\n\nShip it.\n\n## Constraints\n\nBy Friday.\n");
    const more = service.getFile("view.md").html;
    assert.match(more, /<summary><strong>Goal<\/strong> — <span class="workstatus-goal-text">Ship it\.<\/span><\/summary>/);
    assert.match(more, /By Friday\./);
    assert.doesNotMatch(more, /<p>Ship it\.<\/p>/, "the goal sentence is not repeated in the detail");
  } finally { cleanup(); }
});

test("{{workstatus:folder}} shows the open-questions link only while a question is genuinely unanswered", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "work/goal.md", "# Work Package\n\n## Goal\n\nDo the thing.\n");
  write(appConfigDir, "view.md", "# View\n\n{{workstatus:work}}\n");

  write(appConfigDir, "work/questions.md", "# Questions\n\nNo open questions.\n");
  try {
    assert.doesNotMatch(service.getFile("view.md").html, /Questions are waiting/);

    write(appConfigDir, "work/questions.md", "# Questions\n\n**Q:** Ship now or later?\n\n**Answer:**\n\n**Default:** now\n");
    assert.match(service.getFile("view.md").html, /Questions are waiting/);

    write(appConfigDir, "work/questions.md", "# Questions\n\n**Q:** Ship now or later?\n\n**Answer:**\nNow.\n");
    assert.doesNotMatch(service.getFile("view.md").html, /Questions are waiting/, "an answered question must not keep nagging");
  } finally { cleanup(); }
});

test("{{workstatus:folder}} reads open questions from work/current/questions.md, in the format method/metamodel/work/progress/questions.md documents", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "work/goal.md", "# Work Package\n\n## Goal\n\nDo the thing.\n");
  write(appConfigDir, "view.md", "# View\n\n{{workstatus:work}}\n");
  try {
    write(appConfigDir, "work/current/questions.md", "# Questions\n\nNo open questions.\n");
    assert.doesNotMatch(service.getFile("view.md").html, /Questions are waiting/);

    // Exactly the documented entry shape: Q, blank Answer, Default — no blank lines between.
    write(appConfigDir, "work/current/questions.md", "# Questions\n\n## Leave management\n\n**Q:** Which leave types are in scope?\n**Answer:**\n**Default:** Annual, sick.\n");
    const html = service.getFile("view.md").html;
    assert.match(html, /Questions are waiting/);
    assert.match(html, /work\/current\/questions\.md/, "links to the questions file at its Method-defined location");

    write(appConfigDir, "work/current/questions.md", "# Questions\n\n## Leave management\n\n**Q:** Which leave types are in scope?\n**Answer:**\nAnnual and sick.\n**Default:** Annual, sick.\n");
    assert.doesNotMatch(service.getFile("view.md").html, /Questions are waiting/);
  } finally { cleanup(); }
});

test("{{workstatus:folder}} shows work/current/status.md under a Status heading, without its frontmatter or title", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "work/goal.md", "# Work Package\n\n## Goal\n\nDo the thing.\n");
  write(appConfigDir, "view.md", "# View\n\n{{workstatus:work}}\n");
  try {
    assert.doesNotMatch(service.getFile("view.md").html, /workstatus-current/, "no status.md -> no Status section");

    write(appConfigDir, "work/current/status.md", "---\ntype: status\n---\n\n# Status\n\n## Progress\n\nRequirements drafted.\n\n## Next\n\nReview the open questions.\n");
    const html = service.getFile("view.md").html;
    assert.match(html, /workstatus-current/);
    assert.match(html, /Requirements drafted\./);
    assert.match(html, /Review the open questions\./);
    assert.match(html, /data-workbench-file="work\/current\/status\.md"/, "the heading links to the file");
    assert.doesNotMatch(html, /type: status/, "frontmatter is not rendered");
    assert.doesNotMatch(html, /<h1[^>]*>Status<\/h1>/, "the file's own H1 is replaced by the section heading");
  } finally { cleanup(); }
});

test("{{workstatus:folder}} shows only the latest 'next' record, and caps 'progress' rows at 5 most recent with a caption", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "work/goal.md", "# Work Package\n\n## Goal\n\nDo the thing.\n");
  const records = [];
  for (let i = 1; i <= 7; i++) records.push({ type: "progress", at: `2026-01-0${Math.min(i, 9)}T00:00:00Z`, text: `Progress ${i}` });
  records.push({ type: "next", text: "Older next", at: "2026-01-01T00:00:00Z" });
  records.push({ type: "next", text: "Current next", at: "2026-01-08T00:00:00Z" });
  write(appConfigDir, "work/status.jsonl", records.map((r) => JSON.stringify(r)).join("\n") + "\n");
  write(appConfigDir, "view.md", "# View\n\n{{workstatus:work}}\n");
  try {
    const html = service.getFile("view.md").html;
    assert.match(html, /Current next/);
    assert.doesNotMatch(html, /Older next/, "only the LAST next record shows, earlier ones are superseded");
    assert.match(html, /Progress 7/);
    assert.match(html, /Progress 3/, "5 most recent of 7 means Progress 3..7");
    assert.doesNotMatch(html, />Progress 1</, "Progress 1 falls outside the 5 most recent");
    assert.match(html, /Showing 5 most recent of 7/);
  } finally { cleanup(); }
});

test("{{workstatus:folder}} skips malformed JSON lines in status.jsonl rather than failing the whole block", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  write(appConfigDir, "work/goal.md", "# Work Package\n\n## Goal\n\nDo the thing.\n");
  write(appConfigDir, "work/status.jsonl", '{"type":"progress","text":"Good line","at":"2026-01-01T00:00:00Z"}\nnot valid json\n\n');
  write(appConfigDir, "view.md", "# View\n\n{{workstatus:work}}\n");
  try {
    const html = service.getFile("view.md").html;
    assert.match(html, /Good line/);
  } finally { cleanup(); }
});

test("putFile writes only the project's own files; the MDE tools' files are read-only", () => {
  const tools = fs.mkdtempSync(path.join(os.tmpdir(), "mde-tools-"));
  const appConfigDir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-app-"));
  fs.writeFileSync(path.join(tools, "shared.md"), "# Shared\n");
  fs.writeFileSync(path.join(appConfigDir, "own.md"), "# Own\n");
  const service = new FileService({ root: tools, appConfigDir, entities: emptyMap(), useCases: emptyMap(), rolesFile: path.join(appConfigDir, "roles.json") });
  const toolsRel = path.relative(appConfigDir, path.join(tools, "shared.md")).split(path.sep).join("/");
  const shared = service.getFile(toolsRel);
  assert.equal(shared.mode, "markdown", "the tools' file is readable");
  assert.equal(service.putFile(toolsRel, "# Changed\n", shared.version).error, 403);
  assert.equal(fs.readFileSync(path.join(tools, "shared.md"), "utf8"), "# Shared\n");
  const own = service.getFile("own.md");
  assert.ok(!("error" in service.putFile("own.md", "# Own, edited\n", own.version)));
  assert.equal(fs.readFileSync(path.join(appConfigDir, "own.md"), "utf8"), "# Own, edited\n");
});

test("getFile: a review's page lists the feedback by answer in reading order, keeps removed pages with findings, and offers Reopen once complete", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  const doc = { id: "r2", title: "Business", purpose: "Does the model match how we work?", scope: ["requirements"], lifecycleStatus: "closed", closedAt: "2026-10-06T10:00:00Z", pages: {
    "specs/requirements/roles/clerk.md": { status: "Looks correct", note: "" },
    "specs/requirements/domain.md": { status: "Needs clarification", note: "Which regions?" },
    "specs/requirements/gone.md": { status: "Needs change", note: "Was wrong" },
    "specs/requirements/gone-quiet.md": { status: "Not reviewed", note: "" },
  } };
  try {
    write(appConfigDir, "specs/requirements/domain.md", "# Domain\n");
    write(appConfigDir, "specs/requirements/roles/clerk.md", "# Clerk\n");
    write(appConfigDir, "work/reviews/r2.json", JSON.stringify(doc));
    const html = service.getFile("work/reviews/r2.json").html;
    assert.match(html, /class="review-document-purpose">Does the model match how we work\?/);
    assert.match(html, />Complete<\/span> 3 of 3 pages assessed · completed 2026-10-06/, "a removed page counts only while it holds a finding");
    assert.match(html, /data-review-reopen="r2">Reopen review/);
    assert.doesNotMatch(html, /data-review-complete=/);
    assert.ok(html.indexOf("Needs change (1)") < html.indexOf("Needs clarification (1)") && html.indexOf("Needs clarification (1)") < html.indexOf("Looks correct (1)"));
    assert.match(html, /gone<\/span> <span class="review-document-removed">\(removed\)/);
    assert.doesNotMatch(html.split("<details>")[0], /gone-quiet/, "a removed page without a finding is not listed (the JSON source below still has it)");
  } finally { cleanup(); }
});

test("putFile refuses any file under a dot-folder: .git/config can make git run a command", () => {
  const { appConfigDir, service, cleanup } = makeAppDir();
  try {
    write(appConfigDir, ".git/config", "[core]\n");
    write(appConfigDir, ".github/workflows/ci.yml", "on: push\n");
    write(appConfigDir, "docs/.hidden-ok.md", "# A dot-file in a normal folder\n");
    const refused = service.putFile(".git/config", "[core]\n\tfsmonitor = calc.exe\n", "any");
    assert.equal(refused.error, 403);
    assert.equal(fs.readFileSync(path.join(appConfigDir, ".git", "config"), "utf8"), "[core]\n", "unchanged");
    assert.equal(service.putFile(".github/workflows/ci.yml", "on: pull_request\n", "any").error, 403);
    const dotFile = service.getFile("docs/.hidden-ok.md");
    assert.ok(!("error" in service.putFile("docs/.hidden-ok.md", "# Edited\n", dotFile.version)), "a dot-file outside a dot-folder is the project's own");
  } finally { cleanup(); }
});
