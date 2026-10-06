import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { workflowSteps, workflowSvg } from "../src/services/workflow-diagram.ts";
import { FileService } from "../src/services/FileService.ts";

const SPEC = [
  "---", "type: workflow", "title: Service request", "---", "", "# Service request", "", "## Steps", "",
  "| Step | Role | Does | Reaches |", "|---|---|---|---|",
  "| Log the request | [Dispatcher](../../../roles/dispatcher.md) | [Log Service Request](../use-cases/log-service-request.md) | [Submitted](../../../diagrams/state.md) |",
  "| Review it | [Dispatcher](../../../roles/dispatcher.md) | [Review](../use-cases/review.md), [Cancel](../sr/sr.md#operations) | Accepted |",
  "| Do the work | [Technician](../../../roles/technician.md) | [Perform Service Work](../use-cases/perform.md) | |",
  "", "## Related Rules", "", "None.", "",
].join("\n");

test("workflow: the Steps table gives each step's label, role, what it does, and the state it reaches", () => {
  const steps = workflowSteps(SPEC);
  assert.equal(steps.length, 3);
  assert.deepEqual(steps[0], { label: "Log the request", role: { text: "Dispatcher", href: "../../../roles/dispatcher.md" }, does: [{ text: "Log Service Request", href: "../use-cases/log-service-request.md" }], reaches: { text: "Submitted", href: "../../../diagrams/state.md" } });
  assert.deepEqual(steps[1].does.map((d) => d.text), ["Review", "Cancel"]);
  assert.deepEqual(steps[1].reaches, { text: "Accepted", href: null });
  assert.equal(steps[2].reaches, null);
  assert.deepEqual(workflowSteps("# No steps\n\n## Steps\n\n1. Prose only.\n"), [], "prose steps draw nothing");
});

test("workflow: the diagram has a lane per role and links every item to what its cell links", () => {
  const svg = workflowSvg(SPEC);
  assert.equal((svg.match(/<a href="\.\.\/\.\.\/\.\.\/roles\/dispatcher\.md">/g) || []).length, 1, "one lane per role, however many steps it has");
  assert.match(svg, /<a href="\.\.\/\.\.\/\.\.\/roles\/technician\.md"><title>Role: Technician<\/title>/);
  assert.match(svg, /<a href="\.\.\/use-cases\/log-service-request\.md"><title>Log Service Request<\/title><rect/, "the step's box opens its use case");
  assert.match(svg, /<a href="\.\.\/sr\/sr\.md#operations">/, "an operation link keeps its anchor");
  assert.match(svg, /<a href="\.\.\/\.\.\/\.\.\/diagrams\/state\.md"><title>State: Submitted<\/title>/);
  assert.match(svg, />Accepted</, "an unlinked state is still shown");
  assert.equal((svg.match(/marker-end="url\(#wf-arrow\)"/g) || []).length, 2, "an arrow between consecutive steps");
  assert.equal(workflowSvg("# No table\n"), null);
});

test("getFile: a workflow spec shows its diagram under its title, sanitized; any other spec does not", () => {
  const appConfigDir = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-workflow-"));
  try {
    const rel = "specs/requirements/capabilities/srm/workflows/service-request.md";
    fs.mkdirSync(path.dirname(path.join(appConfigDir, rel)), { recursive: true });
    fs.writeFileSync(path.join(appConfigDir, rel), SPEC.replace("../use-cases/perform.md", "javascript:alert(1)"));
    const m = new Map(); m.sourceFiles = new Map();
    const service = new FileService({ root: appConfigDir, appConfigDir, entities: m, useCases: m, rolesFile: path.join(appConfigDir, "roles.json") });
    const page = service.getFile(rel);
    assert.match(page.html, /<\/h[12]><span class="doc-svg workflow-diagram"><svg id="svg-[0-9a-f]{8}"/);
    assert.doesNotMatch(page.html, /javascript:/, "the diagram goes through the SVG sanitizer");
    fs.writeFileSync(path.join(appConfigDir, rel), SPEC.replace("type: workflow", "type: use-case"));
    assert.doesNotMatch(service.getFile(rel).html, /workflow-diagram/);
  } finally {
    fs.rmSync(appConfigDir, { recursive: true, force: true });
  }
});

test("getFile: a capability overview draws the workflows and the data model it links, under those headings", () => {
  const appConfigDir = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-capability-"));
  try {
    const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(appConfigDir, rel)), { recursive: true }); fs.writeFileSync(path.join(appConfigDir, rel), text); };
    write("specs/requirements/capabilities/srm/workflows/service-request.md", SPEC);
    write("specs/requirements/diagrams/erd-srm.md", "# Data model\n\n```mermaid\nerDiagram\n  A ||--o{ B : has\n```\n");
    write("specs/requirements/capabilities/srm/overview.md", ["---", "type: capability", "title: SRM", "---", "", "# SRM", "",
      "## Workflows", "", "- [Service request](workflows/service-request.md)", "",
      "## Conceptual Data Model", "", "[Data model](../../diagrams/erd-srm.md)", "", "## Use Cases", "", "None.", ""].join("\n"));
    const m = new Map(); m.sourceFiles = new Map();
    const service = new FileService({ root: appConfigDir, appConfigDir, entities: m, useCases: m, rolesFile: path.join(appConfigDir, "roles.json") });
    const html = service.getFile("specs/requirements/capabilities/srm/overview.md").html;
    assert.match(html, /id="workflows">Workflows<\/h\d><span class="doc-svg workflow-diagram">/);
    assert.match(html, /<a href="use-cases\/log-service-request\.md">/, "the workflow's links resolve from the overview's folder");
    assert.match(html, /id="conceptual-data-model">Conceptual Data Model<\/h\d><pre><code class="language-mermaid">erDiagram/);
    assert.doesNotMatch(fs.readFileSync(path.join(appConfigDir, "specs/requirements/capabilities/srm/overview.md"), "utf8"), /mermaid|<svg/, "nothing is written into the overview");
  } finally {
    fs.rmSync(appConfigDir, { recursive: true, force: true });
  }
});
