import test from "node:test";
import assert from "node:assert/strict";
import { ExtensionPoint } from "../src/core/server/extensions/ExtensionPoint.ts";
import { ServerExtensions } from "../src/core/server/extensions/ServerExtensions.ts";
import { ExtensionPoint as ClientExtensionPoint } from "../public/workbench/core/extensions/ExtensionPoint.js";
import { ClientExtensions } from "../public/workbench/core/extensions/ClientExtensions.js";
import { EventBus } from "../public/workbench/core/extensions/EventBus.js";
import { WorkbenchEvent } from "../public/workbench/core/extensions/WorkbenchEvent.js";

// The core's extension points (specs/architecture/workbench.md): components plug
// in through these, and the core never names a component.

test("extension point: contributions in order, by owner; an owner removed contributes nothing", () => {
  for (const Point of [ExtensionPoint, ClientExtensionPoint]) {
    const point = new Point("things");
    point.register("annotations", "a1");
    point.register("review", "r1");
    point.register("annotations", "a2");
    assert.deepEqual(point.contributions(), ["a1", "r1", "a2"]);
    assert.deepEqual(point.owners(), ["annotations", "review"]);
    point.removeOwner("annotations");
    assert.deepEqual(point.contributions(), ["r1"]);
    assert.throws(() => point.register("", "x"), /needs its owner/);
  }
});

test("server extensions: a request goes to the first component's routes that answer it", async () => {
  const extensions = new ServerExtensions();
  const seen = [];
  extensions.routes.register("review", { handle: async (_req, _res, url) => { seen.push("review"); return url.pathname.startsWith("/api/reviews"); } });
  extensions.routes.register("ai-assist", { handle: async (_req, _res, url) => { seen.push("ai-assist"); return url.pathname.startsWith("/ai/"); } });
  assert.equal(await extensions.handleRoute({}, {}, new URL("http://x/ai/models")), true);
  assert.deepEqual(seen, ["review", "ai-assist"]);
  assert.equal(await extensions.handleRoute({}, {}, new URL("http://x/other")), false, "no component answers: the core goes on");
});

test("server extensions: enhancers chain on the documents they apply to; validators and resolvers answer for their own files", () => {
  const extensions = new ServerExtensions();
  extensions.documentEnhancers.register("method-documents", { appliesTo: (p) => p.endsWith("goal.md"), enhance: (d) => ({ ...d, html: `<aside>Goal</aside>${d.html}` }) });
  extensions.documentEnhancers.register("review", { appliesTo: () => true, enhance: (d) => ({ ...d, html: `${d.html}<footer/>` }) });
  const doc = { path: "work/goal.md", file: "/p/work/goal.md", raw: "# Goal", html: "<h1>Goal</h1>" };
  assert.equal(extensions.enhance(doc).html, "<aside>Goal</aside><h1>Goal</h1><footer/>");
  assert.equal(extensions.enhance({ ...doc, path: "README.md" }).html, "<h1>Goal</h1><footer/>");

  extensions.saveValidators.register("method-documents", { appliesTo: (f) => f.endsWith(".entity.json"), validate: (_f, c) => (c.includes('"type":"entity"') ? null : { status: 400, message: "Invalid entity artifact" }) });
  assert.deepEqual(extensions.validateSave("/p/order.entity.json", "{}"), { status: 400, message: "Invalid entity artifact" });
  assert.equal(extensions.validateSave("/p/order.entity.json", '{"type":"entity"}'), null);
  assert.equal(extensions.validateSave("/p/notes.md", "anything"), null, "no validator owns it");

  extensions.pathResolvers.register("method-documents", { resolve: (a) => (a.startsWith("entity:") ? `/p/${a.slice(7)}.md` : null) });
  assert.equal(extensions.resolvePath("entity:Order"), "/p/Order.md");
  assert.equal(extensions.resolvePath("docs/x.md"), null);
});

test("client extensions: tree decorations come from the components that registered them", () => {
  const extensions = new ClientExtensions();
  const node = { badges: [] };
  extensions.treeDecorations.register("review", { decorate: (path, n) => { if (path === "a.md") n.badges.push("changed"); } });
  extensions.treeDecorations.register("annotations", { decorate: () => { throw new Error("broken"); } });
  const errors = console.error; console.error = () => {};
  try { extensions.decorateTreeNode("a.md", node); } finally { console.error = errors; }
  assert.deepEqual(node.badges, ["changed"], "a failing decoration does not stop the others");
});

test("event bus: handlers in order, unsubscribe, and a failing handler does not stop the others", () => {
  const bus = new EventBus();
  const got = [];
  const off = bus.on(WorkbenchEvent.DocumentSelected, ({ path }) => got.push(`one:${path}`));
  bus.on(WorkbenchEvent.DocumentSelected, () => { throw new Error("broken"); });
  bus.on(WorkbenchEvent.DocumentSelected, ({ path }) => got.push(`three:${path}`));
  const errors = console.error; console.error = () => {};
  try {
    bus.emit(WorkbenchEvent.DocumentSelected, { path: "a.md" });
    off();
    bus.emit(WorkbenchEvent.DocumentSelected, { path: "b.md" });
  } finally { console.error = errors; }
  assert.deepEqual(got, ["one:a.md", "three:a.md", "three:b.md"]);
  assert.ok(Object.isFrozen(WorkbenchEvent));
});
