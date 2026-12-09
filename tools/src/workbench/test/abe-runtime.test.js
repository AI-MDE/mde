// An application organized by ABE, end to end through the Workbench server: the runtime reads
// entities from the ABE folders and from the legacy requirements/entities/, resolves a relationship
// that crosses between ABEs, reads the Relationships table, describes each entity, lists the
// capability's ABEs, and the tree marks the ABE folder and lists its Primary Entity first.
import test from "node:test";
import assert from "node:assert/strict";
import { makeTestApp, startTestServer } from "./support/test-server.js";
import { writeAbeProject } from "./support/abe-fixture.js";

async function boot() {
  const app = makeTestApp({ withGit: false });
  writeAbeProject(app.appDir);
  const server = await startTestServer(app.appDir);
  const get = async (p) => { const res = await fetch(`${server.baseUrl}${p}`, { headers: { "x-mde-bypass-authorization": "1" } }); return { status: res.status, body: await res.json() }; };
  return { app, server, get, async close() { await server.close(); app.cleanup?.(); } };
}

test("the runtime reads entities from ABE folders and from requirements/entities/", async () => {
  const wb = await boot();
  try {
    const { status, body: model } = await wb.get("/model");
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(model).sort(), ["Availability", "LegacyThing", "Location", "Resource"]);
  } finally { await wb.close(); }
});

test("a relationship across ABEs resolves, and the table's role, kind, and cascade are kept", async () => {
  const wb = await boot();
  try {
    const { body: model } = await wb.get("/model");
    assert.deepEqual(model.Resource.attributes.location, { type: "reference", entity: "Location" }, "Location lives in another ABE folder");
    assert.equal(model.Availability.attributes.resource.required, true, "a `1` row is a required reference");
    const toAvailability = Object.values(model.Resource.relationships).find((r) => r.entity === "Availability");
    assert.equal(toAvailability.role, "has availability");
    assert.equal(toAvailability.kind, "composition");
    assert.deepEqual(toAvailability.cascade, { delete: "cascade" });
    assert.ok(Object.values(model.Location.relationships || {}).some((r) => r.entity === "Resource"), "Location knows the resources located at it");
    assert.equal(model.Resource.description, "A person or piece of equipment that can be scheduled.");
  } finally { await wb.close(); }
});

test("the seed loads across ABEs, references included", async () => {
  const wb = await boot();
  try {
    const { body: resources } = await wb.get("/api/Resource");
    assert.equal(resources.length, 1);
    assert.equal(resources[0].location, "loc-1");
  } finally { await wb.close(); }
});

test("/capabilities lists the capability's ABEs, each with its Primary Entity first", async () => {
  const wb = await boot();
  try {
    const { body: caps } = await wb.get("/capabilities");
    assert.equal(caps.length, 1);
    const [cap] = caps;
    assert.equal(cap.title, "Scheduling");
    assert.deepEqual(cap.abes.map((a) => [a.id, a.primary, a.entities]), [["location", "Location", ["Location"]], ["resource", "Resource", ["Resource", "Availability"]]]);
    assert.equal(cap.abes.find((a) => a.id === "resource").dataModel, "specs/requirements/diagrams/erd-resource.md");
    assert.equal(cap.dataModel, "specs/requirements/diagrams/erd.md", "no erd-scheduling.md: the conceptual model");
  } finally { await wb.close(); }
});

test("the tree lists an entity's folder with that entity first, gives the folder no type, and gives concept files their type and icon", async () => {
  const wb = await boot();
  try {
    const { body } = await wb.get("/api/tree?menu=knowledge");
    const find = (nodes, name) => { for (const n of nodes) { if (n.name === name) return n; const r = find(n.folders || [], name); if (r) return r; } };
    const resource = find(body.tree, "resource");
    assert.equal(resource.type, undefined, "a folder never has a type (Method 0.7.0)");
    assert.deepEqual(resource.files.map((f) => [f.title, Boolean(f.primary)]), [["Resource", true], ["Availability", false]], "the entity the folder is named after first, then its parts");
    assert.equal(find(body.tree, "use-cases").type, undefined);
    assert.ok(resource.files.every((f) => f.type === "entity" && f.icon));
    const types = Object.fromEntries(body.types.map((t) => [t.type, t.count]));
    assert.equal(types.entity, 4);
    assert.equal(types.capability, 1);
  } finally { await wb.close(); }
});
