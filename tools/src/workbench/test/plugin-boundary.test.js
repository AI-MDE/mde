// The Workbench's core/plugin boundary (families.json; work/workbench enhancements.md, section 3.1).
// Every client module and route file belongs to exactly one family, and the import rules hold:
//   - the core never imports a plugin module;
//   - a plugin module imports only the core or its own family.
// The shell loads core modules itself (services/shell-modules.js); services/plugins.js lists
// plugin modules only. The core dispatcher imports only core routes; each family's server plugin
// (family-plugins/) imports only its own family's routes or the core's.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const workbench = path.resolve(here, "..");
const clientRoot = path.join(workbench, "public", "workbench");
const routesDir = path.join(workbench, "src", "routes");
const { FamilyManifest } = await import("../src/server/families.ts");
const manifest = FamilyManifest.load();

// The module paths a contract list (services/plugins.js or services/shell-modules.js) names.
function contractPathsIn(file) {
  const source = fs.readFileSync(path.join(clientRoot, "services", file), "utf8");
  return [...source.matchAll(/path:\s*"\.\.\/([^"]+)"/g)].map((match) => match[1]);
}

const serverDir = path.join(workbench, "src", "server");
const familyPluginsDir = path.join(serverDir, "family-plugins");
// family-plugins/ files that belong to no single family: the contract and the ordered registry.
const FAMILY_PLUGIN_INFRASTRUCTURE = ["index.ts", "server-plugin.ts"];

// The route files a server module imports, by file name.
function routeImportsOf(file) {
  const source = fs.readFileSync(file, "utf8");
  return [...source.matchAll(/from\s+"(?:\.\.\/)+routes\/([^"]+)"/g)].map((match) => match[1]);
}

function listFiles(dir, extensions) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && extensions.includes(path.extname(entry.name)))
    .map((entry) => entry.name);
}

function clientModules() {
  const found = [];
  for (const dir of ["components", "views", "services"]) {
    for (const name of listFiles(path.join(clientRoot, dir), [".js", ".mjs"])) found.push(`${dir}/${name}`);
  }
  for (const name of listFiles(clientRoot, [".js", ".mjs"])) found.push(name);
  return found.sort();
}

// The relative or root-absolute specifiers a client module imports, statically or by a literal
// dynamic import(), resolved to client-root-relative POSIX paths. A non-literal import(x) is not
// a dependency this scan can see (services/plugins.js's loader is the one place that uses it).
function importsOf(modulePath) {
  const source = fs.readFileSync(path.join(clientRoot, modulePath), "utf8");
  const specifiers = [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g)].map((match) => match[1]);
  const resolved = [];
  for (const specifier of specifiers) {
    if (specifier.startsWith("/")) resolved.push(specifier.slice(1));
    else if (specifier.startsWith(".")) resolved.push(path.posix.normalize(path.posix.join(path.posix.dirname(modulePath), specifier)));
  }
  return resolved;
}

test("the manifest is well formed: known classes, no module or route in two families", () => {
  assert.deepEqual(manifest.problems(), []);
});

test("every client module belongs to a family, and every listed module exists", () => {
  const onDisk = clientModules();
  const listed = manifest.allClientModules().sort();
  assert.deepEqual(onDisk.filter((m) => !listed.includes(m)), [], "client modules in no family");
  assert.deepEqual(listed.filter((m) => !onDisk.includes(m)), [], "manifest modules that do not exist");
});

test("every page (public/workbench/*.html) belongs to a family, and every listed page exists", () => {
  const onDisk = listFiles(clientRoot, [".html"]).sort();
  const listed = manifest.allPages().sort();
  assert.deepEqual(onDisk.filter((p) => !listed.includes(p)), [], "pages in no family");
  assert.deepEqual(listed.filter((p) => !onDisk.includes(p)), [], "manifest pages that do not exist");
});

test("every route file belongs to a family, and every listed route exists", () => {
  const onDisk = listFiles(routesDir, [".ts"]).sort();
  const listed = manifest.allRoutes().sort();
  assert.deepEqual(onDisk.filter((r) => !listed.includes(r)), [], "route files in no family");
  assert.deepEqual(listed.filter((r) => !onDisk.includes(r)), [], "manifest routes that do not exist");
});

test("every server plugin belongs to a family, and every listed plugin exists", () => {
  const source = fs.readFileSync(path.join(workbench, "src", "server", "plugins.ts"), "utf8");
  const defined = [...source.matchAll(/^ {2}(\w+): \{\s*\n\s+name: "(\w+)"/gm)].map((match) => match[2]).sort();
  const listed = manifest.allServerPlugins().sort();
  assert.ok(defined.length > 0, "the scan found no server plugins in plugins.ts");
  assert.deepEqual(defined.filter((n) => !listed.includes(n)), [], "server plugins in no family");
  assert.deepEqual(listed.filter((n) => !defined.includes(n)), [], "manifest plugins that do not exist");
});

test("import rules: the core never imports a plugin module, a plugin imports only the core or its own family", () => {
  const violations = [];
  for (const modulePath of manifest.allClientModules()) {
    const from = manifest.familyOfClientModule(modulePath);
    for (const target of importsOf(modulePath)) {
      const to = manifest.familyOfClientModule(target);
      if (!to || to.id === from.id || manifest.isCore(to)) continue;
      violations.push(`${modulePath} (${from.id}) imports ${target} (${to.id})`);
    }
  }
  assert.deepEqual(violations, []);
});

test("services/plugins.js lists plugin modules only", () => {
  const listed = contractPathsIn("plugins.js");
  assert.ok(listed.length > 0, "the scan found no contracts in plugins.js");
  assert.deepEqual(listed.filter((modulePath) => manifest.isCore(manifest.familyOfClientModule(modulePath))), []);
});

test("services/shell-modules.js lists core modules only", () => {
  const listed = contractPathsIn("shell-modules.js");
  assert.ok(listed.length > 0, "the scan found no contracts in shell-modules.js");
  assert.deepEqual(listed.filter((modulePath) => !manifest.isCore(manifest.familyOfClientModule(modulePath))), []);
});

test("the family ids in code (FamilyId) are the ids in the manifest", async () => {
  const { FamilyId } = await import("../src/server/families.ts");
  assert.deepEqual(Object.values(FamilyId).sort(), manifest.families.map((family) => family.id).sort());
});

test("every family server module exists and is listed, and nothing else sits in family-plugins/", () => {
  const onDisk = listFiles(familyPluginsDir, [".ts"]).filter((name) => !FAMILY_PLUGIN_INFRASTRUCTURE.includes(name)).sort();
  const listed = manifest.families.map((family) => family.serverModule).filter(Boolean).sort();
  assert.deepEqual(onDisk, listed);
});

test("the core dispatcher imports only core routes; plugin routes reach it through family-plugins/", () => {
  const imported = routeImportsOf(path.join(serverDir, "dispatch.ts"));
  assert.ok(imported.length > 0, "the scan found no route imports in dispatch.ts");
  const pluginRoutes = imported.filter((route) => !manifest.isCore(manifest.familyOfRoute(route)));
  assert.deepEqual(pluginRoutes, []);
});

test("a family server module imports only its own family's routes or the core's", () => {
  const violations = [];
  for (const family of manifest.families.filter((f) => f.serverModule)) {
    for (const route of routeImportsOf(path.join(familyPluginsDir, family.serverModule))) {
      const owner = manifest.familyOfRoute(route);
      if (owner?.id === family.id || manifest.isCore(owner)) continue;
      violations.push(`${family.serverModule} (${family.id}) imports routes/${route} (${owner?.id ?? "no family"})`);
    }
  }
  assert.deepEqual(violations, []);
});

test("chrome tagged data-family names a plugin family, and style.css hides every plugin family when it is off", () => {
  const html = fs.readFileSync(path.join(clientRoot, "index.html"), "utf8");
  const tagged = [...new Set([...html.matchAll(/data-family="([^"]+)"/g)].map((match) => match[1]))];
  assert.deepEqual(tagged.filter((id) => !manifest.get(id) || manifest.isCore(manifest.get(id))), [], "data-family must name a plugin family");
  const css = fs.readFileSync(path.join(clientRoot, "style.css"), "utf8");
  const hidden = [...css.matchAll(/body\[data-families-off~="([^"]+)"\]/g)].map((match) => match[1]);
  const pluginFamilies = manifest.families.filter((family) => !manifest.isCore(family)).map((family) => family.id);
  assert.deepEqual(pluginFamilies.filter((id) => !hidden.includes(id)), [], "plugin families with no hiding rule in style.css");
});

test("the family plugin registry imports no routes of its own", () => {
  assert.deepEqual(routeImportsOf(path.join(familyPluginsDir, "index.ts")), []);
});

test("every family server module is in the registry's switchable list", async () => {
  const source = fs.readFileSync(path.join(familyPluginsDir, "index.ts"), "utf8");
  const { FamilyId } = await import("../src/server/families.ts");
  const registered = [...source.matchAll(/family: FamilyId\.(\w+)/g)].map((match) => FamilyId[match[1]]).sort();
  const withModule = manifest.families.filter((family) => family.serverModule).map((family) => family.id).sort();
  assert.deepEqual(registered, withModule);
});
