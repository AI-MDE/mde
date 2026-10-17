import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadCapabilities } from "../src/meta/requirements/capability.ts";
import { entityDescription } from "../src/meta/requirements/entity-markdown.ts";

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

// ABEs: every folder in a capability but use-cases/, business-rules/, and events/ is an ABE,
// named after its Primary Entity; the capability's entities are its ABEs', Primary Entity first.
test("loadCapabilities: ABE folders give a capability its entities, each ABE with its Primary Entity", async () => {
  const { abeFolders } = await import("../src/meta/requirements/capability.ts");
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "mde-abes-"));
  const req = path.join(project, "specs", "requirements");
  write(req, "capabilities/scheduling/overview.md", "---\ntype: capability\ntitle: Scheduling\n---\n");
  write(req, "capabilities/scheduling/use-cases/assign.md", "---\ntype: use-case\ntitle: Assign\n---\n");
  write(req, "capabilities/scheduling/events/x.md", "---\ntype: business-event\n---\n");
  const resource = write(req, "capabilities/scheduling/resource/resource.md", "---\ntype: entity\ntitle: Resource\n---\n");
  const availability = write(req, "capabilities/scheduling/resource/availability.md", "---\ntype: entity\ntitle: Availability\n---\n");
  const qualification = write(req, "capabilities/scheduling/resource/qualification.md", "---\ntype: entity\ntitle: Qualification\n---\n");
  write(req, "diagrams/erd-resource.md", "# Resource\n");

  assert.deepEqual(abeFolders(req).map((a) => [a.capability, a.abe]), [["scheduling", "resource"]], "use-cases/ and events/ are not ABEs");
  const files = new Map([["Resource", resource], ["Availability", availability], ["Qualification", qualification]]);
  const [cap] = loadCapabilities(req, files, project);
  assert.deepEqual(cap.abes, [{ id: "resource", primary: "Resource", entities: ["Resource", "Availability", "Qualification"], dataModel: "specs/requirements/diagrams/erd-resource.md" }]);
  assert.deepEqual(cap.entities, ["Resource", "Availability", "Qualification"]);
});
