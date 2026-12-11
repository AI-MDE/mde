// mde verify's design-coverage check (src/cli/design-coverage.ts): what a design leaves people unable to see or find,
// and the shapes a reverse-engineered model brings (a reverse view as a relationship, a parent kept as a number).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DesignCoverage } from "../../cli/design-coverage.ts";

const METHOD = fileURLToPath(new URL("../../../../method/", import.meta.url));

/** A project with the Method's schema and catalog, one capability design, its Authorization, ui.json and pages. */
function project({ entities, authorization, navigation, pages = {} }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "coverage-"));
  for (const f of ["metamodel/design/model/capability-design.schema.json", "optional-features/catalog.json"]) {
    fs.mkdirSync(path.join(root, "method", path.dirname(f)), { recursive: true });
    fs.copyFileSync(path.join(METHOD, f), path.join(root, "method", f));
  }
  const design = path.join(root, "specs", "design");
  fs.mkdirSync(path.join(design, "capabilities", "registry"), { recursive: true });
  fs.mkdirSync(path.join(design, "pages"), { recursive: true });
  fs.writeFileSync(path.join(design, "capabilities", "registry", "design.json"), JSON.stringify({
    type: "capability-design", capability: "registry", realizes: "specs/requirements/capabilities/registry/overview.md",
    entities, rules: {}, useCases: {}, pages: {},
  }));
  fs.writeFileSync(path.join(design, "authorization.json"), JSON.stringify({ roles: { clerk: { title: "Clerk" } }, ...authorization }));
  fs.writeFileSync(path.join(design, "ui.json"), JSON.stringify({ version: 1, navigation }));
  for (const [id, page] of Object.entries(pages)) fs.writeFileSync(path.join(design, "pages", `${id}.json`), JSON.stringify(page));
  return path.join(root, "specs");
}
const entity = (name, attributes = {}, relationships = {}) => ({
  realizes: `specs/requirements/capabilities/registry/${name.toLowerCase()}.md`, title: name, description: `A ${name} of the registry.`, storage: { table: name.toLowerCase() },
  attributes: { id: { title: "Id", businessType: "uuid", column: "id", type: "uuid", nullable: false, key: "primary" },
    name: { title: "Name", businessType: "string", column: "name", type: "text", nullable: false }, ...attributes },
  relationships, label: ["name"], states: null, operations: { read: { inputs: [], outputs: "record" } },
});
const ref = (to, column) => ({ title: to, column, references: to, nullable: true, onDelete: "restrict", index: true });

test("@holds:coverage-reported design coverage: entities nobody may read or find, pages nothing draws, reverse views, parents as numbers", () => {
  const specs = project({
    entities: {
      Agency: entity("Agency", { parentAgencyId: { title: "Parent agency id", businessType: "number", column: "parent_agency_id", type: "numeric", nullable: true } }),
      Office: entity("Office", {}, { desk: ref("Desk", "desk_id") }),
      Desk: entity("Desk", {}, { office: ref("Office", "office_id") }),
      Note: entity("Note"),
      Code: entity("Code"),
    },
    authorization: { Agency: { read: ["clerk"] }, Office: { read: ["clerk"] }, Desk: { read: ["clerk"] }, Note: { read: ["clerk"] }, Code: { read: [] } },
    navigation: { clerk: { landing: "agency", menu: ["agency", "office", "plan"] } },
    pages: { plan: { $schema: "@omnibuilder/runtime/schemas/ui.schema.json#/$defs/pageFile", page: { kind: "page", title: "Plan", roles: ["clerk"] } } },
  });
  const found = new DesignCoverage(specs).check();
  assert.ok(found, "the design loads");
  assert.deepEqual(found.unreadable, ["Code"], "no role may read it: its page is hidden, its API closed");
  assert.deepEqual(found.unreachable, ["Note"], "readable, but no menu leads to it (Desk is found from Office's page)");
  assert.deepEqual(found.undrawn, ["plan"], "a page with no panels, which the framework draws nothing for");
  assert.deepEqual(found.mutual, ["Desk and Office"], "each references the other with a column of its own: one is a reverse view");
  assert.deepEqual(found.flatTree, ["Agency"], "a parent kept as a number is no tree");
});

test("@holds:coverage-clean design coverage: a design that reaches every entity reports nothing", () => {
  const specs = project({
    entities: { Agency: entity("Agency", {}, { parentAgency: ref("Agency", "parent_agency_id") }), Office: entity("Office", {}, { agency: ref("Agency", "agency_id") }) },
    authorization: { Agency: { read: ["clerk"] }, Office: { read: ["clerk"] } },
    navigation: { clerk: { landing: "agency", menu: ["agency"] } },
  });
  assert.deepEqual(new DesignCoverage(specs).check(), { entities: 2, unreadable: [], unreachable: [], undrawn: [], mutual: [], flatTree: [] });
});
