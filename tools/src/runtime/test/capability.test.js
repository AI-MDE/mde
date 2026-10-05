import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadCapabilities } from "../src/meta-model/capability.ts";
import { entityDescription } from "../src/meta-model/entity-markdown.ts";

function write(root, rel, text) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

// The Entity Data window groups entities by capability and leads each group with its logical
// data model: the capability's own erd-<capability>.md when the model is split, else erd.md.
test("loadCapabilities: each capability's entities, from its ## Entities links, and its data model page", () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "mde-capabilities-"));
  const req = path.join(project, "specs", "requirements");
  const customer = write(req, "entities/customer.md", "---\ntype: entity\ntitle: Customer\n---\n");
  const request = write(req, "entities/service-request.md", "---\ntype: entity\ntitle: Service Request\n---\n");
  write(req, "capabilities/sales/overview.md", "---\ntype: capability\ntitle: Sales\n---\n\n# Sales\n\n## Purpose\n\nSell things\nto customers.\n\n## Entities\n\n- [Customer](../../entities/customer.md)\n- [Missing](../../entities/missing.md)\n");
  write(req, "capabilities/service/overview.md", "---\ntype: capability\ntitle: Service\n---\n\n## Entities\n\n- [Service Request](../../entities/service-request.md)\n- [Customer](../../entities/customer.md#relationships)\n");
  write(req, "diagrams/erd-sales.md", "# Sales data model\n");
  write(req, "diagrams/erd.md", "# Data model\n");

  const caps = loadCapabilities(req, new Map([["Customer", customer], ["ServiceRequest", request]]), project);
  assert.deepEqual(caps.map((c) => [c.id, c.title, c.entities, c.dataModel]), [
    ["sales", "Sales", ["Customer"], "specs/requirements/diagrams/erd-sales.md"],
    ["service", "Service", ["ServiceRequest", "Customer"], "specs/requirements/diagrams/erd.md"],
  ]);
  assert.equal(caps[0].description, "Sell things to customers.");
  assert.deepEqual(loadCapabilities(path.join(project, "nowhere"), new Map(), project), [], "no capabilities folder: none");
});

test("entityDescription: the frontmatter description, else the first paragraph of Purpose, as plain text", () => {
  assert.equal(entityDescription("---\ntype: entity\ndescription: A paying customer.\n---\n\n## Purpose\n\nIgnored.\n"), "A paying customer.");
  assert.equal(entityDescription("---\ntype: entity\n---\n\n# Customer\n\n## Purpose\n\nA business whose [equipment](equipment.md)\nis **serviced**.\n\nMore detail.\n\n## Attributes\n"), "A business whose equipment is serviced.");
  assert.equal(entityDescription("---\ntype: entity\n---\n\n# Customer\n\n## Attributes\n"), "");
});
