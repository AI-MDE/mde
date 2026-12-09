import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { CurrentPage } from "../public/workbench/core/CurrentPage.js";
import { EventBus } from "../public/workbench/core/extensions/EventBus.js";
import { WorkbenchEvent } from "../public/workbench/core/extensions/WorkbenchEvent.js";

// The current page, as every component names it (specs/architecture/workbench.md):
// annotations, review and the running app ask this one service instead of each other.

test("current page: the document's path; the embedded page only while its view is showing", () => {
  const bus = new EventBus();
  let navigation = "specs/order.md";
  const page = new CurrentPage(bus, () => navigation);
  assert.equal(page.pagePath(), "specs/order.md");
  page.setEmbedded("app", "app:/employees");
  assert.equal(page.pagePath(), "specs/order.md", "the app view isn't showing yet");
  navigation = "app";
  assert.equal(page.pagePath(), "app:/employees");
  navigation = "docs/readme.md";
  assert.equal(page.pagePath(), "docs/readme.md", "leaving the app view leaves its page");
});

test("current page: an embedded page change is announced, unless told not to; leaving it is announced once", () => {
  const bus = new EventBus();
  const heard = [];
  bus.on(WorkbenchEvent.EmbeddedPageChanged, ({ pagePath }) => heard.push(pagePath));
  const page = new CurrentPage(bus, () => "app");
  page.setEmbedded("app", "app:/a");
  page.setEmbedded("app", "app:/b", { announce: false });
  assert.equal(page.pagePath(), "app:/b");
  page.clearEmbedded();
  page.clearEmbedded();
  assert.deepEqual(heard, ["app:/a", null]);
});

// The annotations component calls no other component: it reaches the running app and review only
// through the core's events and CurrentPage.
test("annotations imports no other component, and the running app and review import no annotations", () => {
  const read = (rel) => fs.readFileSync(fileURLToPath(new URL(`../public/workbench/${rel}`, import.meta.url)), "utf8");
  const imports = (source) => [...source.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].map((m) => m[1]);
  for (const own of ["families/annotations/annotations.js", "families/annotations/AnnotationsChrome.js"]) {
    const annotations = imports(read(own));
    assert.deepEqual(annotations.filter((p) => !/^\.\.\/\.\.\/(services|core)\//.test(p) && !/^\.\/\w+\.js$/.test(p) && p !== "/annotation-core.mjs"), [], `${own} imports only the core, its own folder and annotation-core.mjs`);
  }
  for (const other of ["views/app-host.js", "views/review.js"]) {
    const source = read(other);
    assert.deepEqual(imports(source).filter((p) => /annotation/.test(p)), [], `${other} imports no annotations module`);
    assert.doesNotMatch(source, /getAnnotationState|scheduleAnnotationsRender|getAnnotationApi|openAnnotationEditor|handleAppPositions|getAppFrameContext/, `${other} calls no annotations function`);
  }
  const app = read("app.js");
  assert.doesNotMatch(app, /let (annotationState|fetchAnnotations|renderAnnotationsForPage|scheduleAnnotationsRender|initAnnotations|annotationPagePath|getAnnotationApi)\b/, "the shell holds no annotations placeholder");
});
